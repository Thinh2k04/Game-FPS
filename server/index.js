import { createDeck, canBeat, getCombination, findBotPlay } from './tienlen.js';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { initDb, one, query } from './db.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const JWT_SECRET = process.env.JWT_SECRET || 'school_royale_secret_key_2026';
const PORT = Number(process.env.PORT || 3002);

app.use(cors());
app.use(express.json());

// ========================== AUTH API ==========================
app.post('/api/register', async (req, res) => {
  const { username, password, nickname } = req.body;
  if (!username || !password || !nickname) {
    return res.status(400).json({ error: 'Vui lòng điền đầy đủ tài khoản, mật khẩu và tên nhân vật!' });
  }

  try {
    const existing = await one('SELECT id FROM users WHERE username = $1', [username.trim().toLowerCase()]);
    if (existing) {
      return res.status(400).json({ error: 'Tài khoản này đã tồn tại!' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const user = await one(`
      INSERT INTO users (username, password, nickname)
      VALUES ($1, $2, $3)
      RETURNING id, username, nickname, level, coins, kills, wins, matches
    `, [username.trim().toLowerCase(), hashedPassword, nickname.trim()]);
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user });
  } catch (err) {
    console.error('Lỗi đăng ký:', err);
    res.status(500).json({ error: 'Đăng ký thất bại, vui lòng thử lại sau!' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu!' });
  }

  try {
    const user = await one('SELECT * FROM users WHERE username = $1', [username.trim().toLowerCase()]);
    if (!user) {
      return res.status(400).json({ error: 'Tài khoản hoặc mật khẩu không chính xác!' });
    }

    const isValid = bcrypt.compareSync(password, user.password);
    if (!isValid) {
      return res.status(400).json({ error: 'Tài khoản hoặc mật khẩu không chính xác!' });
    }

    const { password: _, ...userInfo } = user;
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: userInfo });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    res.status(500).json({ error: 'Đăng nhập thất bại!' });
  }
});

app.get('/api/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Chưa xác thực' });

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await one('SELECT id, username, nickname, level, exp, coins, kills, wins, matches FROM users WHERE id = $1', [decoded.id]);
    if (!user) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    res.json({ user });
  } catch {
    res.status(401).json({ error: 'Token không hợp lệ' });
  }
});

// ========================== CAREER / LEADERBOARD API ==========================
function authUser(req) {
  const h = req.headers.authorization;
  if (!h) return null;
  try { return jwt.verify(h.split(' ')[1], JWT_SECRET); } catch { return null; }
}
const levelExp = lvl => 400 + (lvl - 1) * 250; // exp needed to go from lvl to lvl+1

// record a finished match and pay out exp/coins (values are clamped server-side)
app.post('/api/match', async (req, res) => {
  const auth = authUser(req);
  if (!auth) return res.status(401).json({ error: 'Chưa đăng nhập' });
  const rank = Math.max(1, Math.min(100, Math.round(Number(req.body.rank) || 99)));
  const kills = Math.max(0, Math.min(60, Math.round(Number(req.body.kills) || 0)));
  const survived = Math.max(0, Math.min(3600, Math.round(Number(req.body.survived) || 0)));
  const won = rank === 1;
  const expGain = 40 + kills * 35 + Math.max(0, 40 - rank) * 6 + Math.floor(survived / 10) + (won ? 300 : 0);
  const coinGain = 20 + kills * 15 + (won ? 250 : rank <= 10 ? 60 : 0);
  try {
    const u = await one('SELECT id, level, exp FROM users WHERE id = $1', [auth.id]);
    if (!u) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    let level = u.level, exp = u.exp + expGain, levelUps = 0;
    while (exp >= levelExp(level)) { exp -= levelExp(level); level++; levelUps++; }
    await one('INSERT INTO matches (user_id, rank, kills, won, survived, exp_gain, coin_gain) VALUES ($1,$2,$3,$4,$5,$6,$7)', [u.id, rank, kills, won, survived, expGain, coinGain]);
    const user = await one(`UPDATE users SET level = $2, exp = $3, coins = coins + $4, kills = kills + $5, wins = wins + $6, matches = matches + 1
      WHERE id = $1 RETURNING id, username, nickname, level, exp, coins, kills, wins, matches`, [u.id, level, exp, coinGain, kills, won ? 1 : 0]);
    res.json({ user, rewards: { exp: expGain, coins: coinGain, levelUps, nextLevelExp: levelExp(level) } });
  } catch (err) {
    console.error('Lỗi lưu trận:', err);
    res.status(500).json({ error: 'Không lưu được kết quả trận' });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  const by = req.query.by === 'kills' ? 'kills' : req.query.by === 'level' ? 'level' : 'wins';
  try {
    const { rows } = await query(`SELECT id, nickname, level, kills, wins, matches,
      CASE WHEN matches > 0 THEN ROUND(kills::numeric / matches, 2) ELSE 0 END AS kd
      FROM users ORDER BY ${by} DESC, kills DESC, id ASC LIMIT 50`);
    res.json({ by, players: rows });
  } catch (err) {
    console.error('Lỗi bảng xếp hạng:', err);
    res.status(500).json({ error: 'Không tải được bảng xếp hạng' });
  }
});

app.get('/api/career', async (req, res) => {
  const auth = authUser(req);
  if (!auth) return res.status(401).json({ error: 'Chưa đăng nhập' });
  try {
    const user = await one('SELECT id, nickname, level, exp, coins, kills, wins, matches, created_at FROM users WHERE id = $1', [auth.id]);
    const { rows: recent } = await query('SELECT rank, kills, won, survived, exp_gain, coin_gain, created_at FROM matches WHERE user_id = $1 ORDER BY created_at DESC LIMIT 15', [auth.id]);
    const best = await one('SELECT MIN(rank) AS best_rank, MAX(kills) AS most_kills, COALESCE(SUM(survived),0) AS total_time FROM matches WHERE user_id = $1', [auth.id]);
    res.json({ user, recent, best, nextLevelExp: levelExp(user.level) });
  } catch (err) {
    console.error('Lỗi thành tích:', err);
    res.status(500).json({ error: 'Không tải được thành tích' });
  }
});


// ========================== FRIENDS & ONLINE USERS API ==========================
app.get('/api/friends', async (req, res) => {
  const auth = authUser(req);
  try {
    // Lấy danh sách người dùng trong hệ thống (thực tế từ database)
    const { rows: dbUsers } = await query('SELECT id, nickname, level, coins, kills, wins, matches FROM users LIMIT 20');
    
    // Ghép với trạng thái online hiện tại từ socket server
    const onlineMap = new Map();
    for (const [sId, u] of onlineUsers.entries()) {
      if (u.userId) onlineMap.set(Number(u.userId), u);
      if (u.nickname) onlineMap.set(u.nickname, u);
    }

    const friends = dbUsers.map(u => {
      const isOnline = onlineMap.has(Number(u.id)) || onlineMap.has(u.nickname);
      const onlineInfo = onlineMap.get(Number(u.id)) || onlineMap.get(u.nickname);
      return {
        id: u.id,
        name: u.nickname,
        level: u.level || 1,
        coins: u.coins || 1000,
        kills: u.kills || 0,
        wins: u.wins || 0,
        isOnline: !!isOnline,
        status: isOnline ? (onlineInfo?.roomCode ? 'Đang trong trận' : 'Sảnh chờ') : 'Ngoại tuyến',
        game: 'Đảo Sinh Tồn (Erangel 64km²)'
      };
    });

    res.json({ friends, totalOnline: onlineUsers.size });
  } catch (err) {
    console.error('Lỗi lấy danh sách bạn bè:', err);
    res.status(500).json({ error: 'Không lấy được danh sách bạn bè' });
  }
});

// ========================== MATCH & LOBBY STATE ==========================
// Squad / Party & Room Management
const parties = new Map(); // partyId -> { leaderId, members: [{ socketId, userId, nickname, ready, isLeader }] }
const onlineUsers = new Map(); // socketId -> { socketId, userId, nickname, partyId, roomCode }
const activeRooms = new Map(); // roomCode -> { code, mode: 'solo'|'squad', players: Map, state: 'waiting'|'playing', planeTime: 0 }

function getOrCreateParty(socket, user) {
  let partyId = 'party_' + socket.id;
  const party = {
    id: partyId,
    leaderId: socket.id,
    mode: 'solo',
    members: [{
      socketId: socket.id,
      userId: user.id,
      nickname: user.nickname,
      ready: true,
      isLeader: true
    }]
  };
  parties.set(partyId, party);
  return party;
}


// ========================== TIẾN LÊN MIỀN NAM ROOMS & SOCKETS ==========================
const tlRooms = new Map(); // roomId -> { id, name, hostId, players: [{ socketId, userId, nickname, coins, cards: [], ready: bool, finishedRank: null }], state: 'waiting'|'playing', turnIdx: 0, lastPlay: null, lastPlayerId: null, passedIds: [] }

function getCleanTlRoom(room) {
  return {
    id: room.id,
    name: room.name,
    hostId: room.hostId,
    state: room.state,
    turnIdx: room.turnIdx,
    currentTurnSocketId: room.players[room.turnIdx]?.socketId || null,
    lastPlay: room.lastPlay,
    lastPlayerName: room.lastPlayerName,
    passedCount: room.passedIds.length,
    players: room.players.map(p => ({
      socketId: p.socketId,
      userId: p.userId,
      nickname: p.nickname,
      coins: p.coins,
      cardCount: p.cards.length,
      ready: p.ready,
      finishedRank: p.finishedRank
    }))
  };
}


function checkAndRunBotTurn(roomId) {
  const room = tlRooms.get(roomId);
  if (!room || room.state !== 'playing') return;

  const currentP = room.players[room.turnIdx];
  if (!currentP || !currentP.isBot || currentP.cards.length === 0) return;

  // Bot suy nghĩ 800ms - 1500ms tạo cảm giác tự nhiên như người thật
  setTimeout(() => {
    const activeRoom = tlRooms.get(roomId);
    if (!activeRoom || activeRoom.state !== 'playing') return;
    const bot = activeRoom.players[activeRoom.turnIdx];
    if (!bot || !bot.isBot || bot.cards.length === 0) return;

    const playCards = findBotPlay(bot.cards, activeRoom.lastPlay);

    if (playCards && playCards.length > 0) {
      // Bot đánh bài
      const cardIds = playCards.map(c => c.id);
      bot.cards = bot.cards.filter(c => !cardIds.includes(c.id));
      activeRoom.lastPlay = playCards;
      activeRoom.lastPlayerId = bot.socketId;
      activeRoom.lastPlayerName = bot.nickname;
      activeRoom.passedIds = [];

      // Kiểm tra bot hết bài
      if (bot.cards.length === 0) {
        const finishedCount = activeRoom.players.filter(p => p.finishedRank !== null).length;
        bot.finishedRank = finishedCount + 1;
        const remaining = activeRoom.players.filter(p => p.finishedRank === null);
        if (remaining.length <= 1) {
          if (remaining.length === 1) remaining[0].finishedRank = activeRoom.players.length;
          activeRoom.state = 'ended';
          broadcastTlRoom(roomId);
          return;
        }
      }

      // Chuyển lượt kế tiếp
      let nextIdx = (activeRoom.turnIdx + 1) % activeRoom.players.length;
      while (activeRoom.players[nextIdx].cards.length === 0) {
        nextIdx = (nextIdx + 1) % activeRoom.players.length;
      }
      activeRoom.turnIdx = nextIdx;
      broadcastTlRoom(roomId);
      checkAndRunBotTurn(roomId);
    } else {
      // Bot bỏ lượt
      if (!activeRoom.passedIds.includes(bot.socketId)) {
        activeRoom.passedIds.push(bot.socketId);
      }

      const activePlayers = activeRoom.players.filter(p => p.cards.length > 0);
      if (activeRoom.passedIds.length >= activePlayers.length - 1) {
        activeRoom.lastPlay = null;
        activeRoom.lastPlayerId = null;
        activeRoom.lastPlayerName = null;
        activeRoom.passedIds = [];
        const lastWinnerIdx = activeRoom.players.findIndex(p => p.socketId === activeRoom.lastPlayerId);
        if (lastWinnerIdx !== -1 && activeRoom.players[lastWinnerIdx].cards.length > 0) {
          activeRoom.turnIdx = lastWinnerIdx;
        }
      } else {
        let nextIdx = (activeRoom.turnIdx + 1) % activeRoom.players.length;
        while (activeRoom.players[nextIdx].cards.length === 0 || activeRoom.passedIds.includes(activeRoom.players[nextIdx].socketId)) {
          nextIdx = (nextIdx + 1) % activeRoom.players.length;
        }
        activeRoom.turnIdx = nextIdx;
      }
      broadcastTlRoom(roomId);
      checkAndRunBotTurn(roomId);
    }
  }, 1000);
}

function broadcastTlRoom(roomId) {
  const room = tlRooms.get(roomId);
  if (!room) return;
  const cleanData = getCleanTlRoom(room);
  
  room.players.forEach(p => {
    const s = io.sockets.sockets.get(p.socketId);
    if (s) {
      s.emit('tl:room_update', {
        ...cleanData,
        myCards: p.cards // Send private cards only to this player
      });
    }
  });
}

// ========================== SOCKET.IO REALTIME ==========================
io.on('connection', (socket) => {
  console.log(`[Socket] Kết nối mới: ${socket.id}`);

  // Khi client đăng nhập vào sảnh lobby
  socket.on('lobby:join', (userData) => {
    onlineUsers.set(socket.id, {
      socketId: socket.id,
      userId: userData.id,
      nickname: userData.nickname,
      partyId: null,
      roomCode: null
    });

    const party = getOrCreateParty(socket, userData);
    onlineUsers.get(socket.id).partyId = party.id;
    socket.emit('party:update', party);
    io.emit('lobby:online_count', onlineUsers.size);
  });


  // -------- TIẾN LÊN: TẠO PHÒNG --------
  socket.on('tl:create_room', ({ name, withBots }) => {
    // Nếu chưa đăng ký onlineUsers thì tự tạo thông tin tạm
    let user = onlineUsers.get(socket.id);
    if (!user) {
      user = { socketId: socket.id, userId: 'user_' + socket.id, nickname: 'ChiếnBinh' };
      onlineUsers.set(socket.id, user);
    }

    const roomId = 'tl_' + Date.now().toString(36);
    const room = {
      id: roomId,
      name: name || 'Bàn Đấu ' + (tlRooms.size + 1),
      hostId: socket.id,
      state: 'waiting',
      players: [{
        socketId: socket.id,
        userId: user.userId,
        nickname: user.nickname || 'ChiếnBinh',
        coins: 1000,
        cards: [],
        ready: true,
        isBot: false,
        finishedRank: null
      }],
      turnIdx: 0,
      lastPlay: null,
      lastPlayerId: null,
      lastPlayerName: null,
      passedIds: []
    };

    // Nếu người chơi chọn Chơi Với Bot: Tự động thêm sẵn 3 bot máy vào phòng!
    if (withBots) {
      const botNames = ['Bot Thần Bài', 'Bot Đại Gia', 'Bot Sát Phạt'];
      botNames.forEach((bName, i) => {
        const bId = 'bot_' + Date.now() + '_' + i;
        room.players.push({
          socketId: bId,
          userId: bId,
          nickname: bName,
          coins: 5000,
          cards: [],
          ready: true,
          isBot: true,
          finishedRank: null
        });
      });
    }

    tlRooms.set(roomId, room);
    socket.join(roomId);
    socket.emit('tl:room_created', roomId);
    broadcastTlRoom(roomId);
  });

  // -------- TIẾN LÊN: VÀO PHÒNG / MỜI BẠN --------
  socket.on('tl:join_room', ({ roomId }) => {
    const user = onlineUsers.get(socket.id);
    if (!user) return;
    const room = tlRooms.get(roomId);
    if (!room) return socket.emit('tl:error', 'Phòng không tồn tại hoặc đã giải tán!');
    if (room.players.length >= 4) return socket.emit('tl:error', 'Phòng đã đủ 4 người chơi!');
    if (room.state !== 'waiting') return socket.emit('tl:error', 'Ván bài đang diễn ra!');

    const exists = room.players.some(p => p.socketId === socket.id);
    if (!exists) {
      room.players.push({
        socketId: socket.id,
        userId: user.userId,
        nickname: user.nickname,
        coins: 1000,
        cards: [],
        ready: false,
        finishedRank: null
      });
    }
    socket.join(roomId);
    broadcastTlRoom(roomId);
  });

  // Mời bạn bè trực tuyến vào phòng đánh bài
  socket.on('tl:invite_friend', ({ targetNickname, roomId }) => {
    const sender = onlineUsers.get(socket.id);
    if (!sender) return;
    for (const [sId, u] of onlineUsers.entries()) {
      if (u.nickname.toLowerCase() === targetNickname.trim().toLowerCase()) {
        const targetSock = io.sockets.sockets.get(sId);
        if (targetSock) {
          targetSock.emit('tl:invitation_received', {
            roomId,
            inviterName: sender.nickname,
            gameName: 'Tiến Lên Miền Nam'
          });
        }
        break;
      }
    }
  });


  // -------- TIẾN LÊN: THÊM BOT MÁY THÔNG MINH --------
  socket.on('tl:add_bot', ({ roomId }) => {
    const room = tlRooms.get(roomId);
    if (!room || room.hostId !== socket.id) return;
    if (room.players.length >= 4) return socket.emit('tl:error', 'Phòng đã đủ 4 người chơi!');
    if (room.state !== 'waiting') return socket.emit('tl:error', 'Ván bài đang diễn ra!');

    const botNames = ['Bot Thần Bài', 'Bot Đại Gia', 'Bot Sát Phạt', 'Bot Pro_VIP'];
    const botName = botNames[room.players.length - 1] || 'Bot AI ' + room.players.length;
    const botId = 'bot_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);

    room.players.push({
      socketId: botId,
      userId: botId,
      nickname: botName,
      coins: 5000,
      cards: [],
      ready: true,
      isBot: true,
      finishedRank: null
    });

    broadcastTlRoom(roomId);
  });

  // -------- TIẾN LÊN: BẮT ĐẦU CHIA BÀI --------
  socket.on('tl:start_game', ({ roomId }) => {
    const room = tlRooms.get(roomId);
    if (!room || room.hostId !== socket.id) return;
    if (room.players.length < 2) return socket.emit('tl:error', 'Cần ít nhất 2 người để bắt đầu!');

    room.state = 'playing';
    room.lastPlay = null;
    room.lastPlayerId = null;
    room.lastPlayerName = null;
    room.passedIds = [];
    room.turnIdx = 0;

    const deck = createDeck();
    room.players.forEach(p => {
      p.cards = deck.splice(0, 13);
      p.finishedRank = null;
    });

    broadcastTlRoom(roomId);
    checkAndRunBotTurn(roomId);
  });

  // -------- TIẾN LÊN: ĐÁNH BÀI --------
  socket.on('tl:play_cards', ({ roomId, cardIds }) => {
    const room = tlRooms.get(roomId);
    if (!room || room.state !== 'playing') return;
    const currentP = room.players[room.turnIdx];
    if (!currentP || currentP.socketId !== socket.id) {
      return socket.emit('tl:error', 'Chưa đến lượt đánh của bạn!');
    }

    const playedCards = currentP.cards.filter(c => cardIds.includes(c.id));
    if (playedCards.length !== cardIds.length) return socket.emit('tl:error', 'Lá bài không hợp lệ!');

    if (!canBeat(playedCards, room.lastPlay)) {
      return socket.emit('tl:error', 'Nước bài không hợp lệ hoặc không đủ lớn để đè!');
    }

    // Trừ bài của người chơi
    currentP.cards = currentP.cards.filter(c => !cardIds.includes(c.id));
    room.lastPlay = playedCards;
    room.lastPlayerId = socket.id;
    room.lastPlayerName = currentP.nickname;
    room.passedIds = [];

    // Kiểm tra hết bài (Về Nhất)
    if (currentP.cards.length === 0) {
      const finishedCount = room.players.filter(p => p.finishedRank !== null).length;
      currentP.finishedRank = finishedCount + 1;
      
      const remaining = room.players.filter(p => p.finishedRank === null);
      if (remaining.length <= 1) {
        // Kết thúc ván bài!
        if (remaining.length === 1) remaining[0].finishedRank = room.players.length;
        room.state = 'ended';
        broadcastTlRoom(roomId);
        return;
      }
    }

    // Chuyển lượt kế tiếp
    let nextIdx = (room.turnIdx + 1) % room.players.length;
    while (room.players[nextIdx].cards.length === 0) {
      nextIdx = (nextIdx + 1) % room.players.length;
    }
    room.turnIdx = nextIdx;
    broadcastTlRoom(roomId);
    checkAndRunBotTurn(roomId);
  });

  // -------- TIẾN LÊN: BỎ LƯỢT --------
  socket.on('tl:pass_turn', ({ roomId }) => {
    const room = tlRooms.get(roomId);
    if (!room || room.state !== 'playing') return;
    if (room.players[room.turnIdx]?.socketId !== socket.id) return;
    if (!room.lastPlay) return socket.emit('tl:error', 'Bạn là người mở vòng, không thể bỏ lượt!');

    if (!room.passedIds.includes(socket.id)) {
      room.passedIds.push(socket.id);
    }

    const activePlayers = room.players.filter(p => p.cards.length > 0);
    // Nếu tất cả người chơi khác đều bỏ lượt -> Reset vòng bài mới!
    if (room.passedIds.length >= activePlayers.length - 1) {
      room.lastPlay = null;
      room.lastPlayerId = null;
      room.lastPlayerName = null;
      room.passedIds = [];
      // Lượt đánh vòng mới thuộc về người đánh bài cuối cùng chưa bỏ lượt
      const lastWinnerIdx = room.players.findIndex(p => p.socketId === room.lastPlayerId);
      if (lastWinnerIdx !== -1 && room.players[lastWinnerIdx].cards.length > 0) {
        room.turnIdx = lastWinnerIdx;
      }
    } else {
      let nextIdx = (room.turnIdx + 1) % room.players.length;
      while (room.players[nextIdx].cards.length === 0 || room.passedIds.includes(room.players[nextIdx].socketId)) {
        nextIdx = (nextIdx + 1) % room.players.length;
      }
      room.turnIdx = nextIdx;
    }

    broadcastTlRoom(roomId);
    checkAndRunBotTurn(roomId);
  });

  // Mời bạn bè vào Đội / Party
  socket.on('party:invite', ({ targetNickname }) => {
    const sender = onlineUsers.get(socket.id);
    if (!sender) return;

    let targetSocket = null;
    for (const [sId, u] of onlineUsers.entries()) {
      if (u.nickname.toLowerCase() === targetNickname.trim().toLowerCase()) {
        targetSocket = io.sockets.sockets.get(sId);
        break;
      }
    }

    if (targetSocket) {
      targetSocket.emit('party:invitation', {
        partyId: sender.partyId,
        fromNickname: sender.nickname
      });
      socket.emit('system:notification', `Đã gửi lời mời tới ${targetNickname}!`);
    } else {
      socket.emit('system:notification', `Không tìm thấy người chơi "${targetNickname}" hoặc người đó đang ngoại tuyến!`);
    }
  });

  // Chấp nhận lời mời vào Party
  socket.on('party:accept', ({ partyId }) => {
    const user = onlineUsers.get(socket.id);
    const party = parties.get(partyId);
    if (!user || !party) return;

    if (party.members.length >= 4) {
      return socket.emit('system:notification', 'Đội này đã đủ 4 người!');
    }

    // Rời party cũ nếu có
    if (user.partyId && parties.has(user.partyId)) {
      const oldParty = parties.get(user.partyId);
      oldParty.members = oldParty.members.filter(m => m.socketId !== socket.id);
      if (oldParty.members.length === 0) parties.delete(user.partyId);
      else {
        if (oldParty.leaderId === socket.id) oldParty.leaderId = oldParty.members[0].socketId;
        io.to(user.partyId).emit('party:update', oldParty);
      }
    }

    user.partyId = partyId;
    party.members.push({
      socketId: socket.id,
      userId: user.userId,
      nickname: user.nickname,
      ready: false,
      isLeader: false
    });
    party.mode = party.members.length > 1 ? 'squad' : 'solo';

    socket.join(partyId);
    io.to(partyId).emit('party:update', party);
    io.to(partyId).emit('system:notification', `${user.nickname} đã tham gia vào đội!`);
  });

  // Chuyển trạng thái Sẵn sàng / Chưa sẵn sàng
  socket.on('party:toggle_ready', () => {
    const user = onlineUsers.get(socket.id);
    if (!user || !user.partyId) return;
    const party = parties.get(user.partyId);
    if (!party) return;

    const member = party.members.find(m => m.socketId === socket.id);
    if (member && !member.isLeader) {
      member.ready = !member.ready;
      io.to(user.partyId).emit('party:update', party);
    }
  });

  // Chủ phòng bấm Bắt đầu trận đấu (Matchmaking / Start Game)
  socket.on('match:find', () => {
    const user = onlineUsers.get(socket.id);
    if (!user || !user.partyId) return;
    const party = parties.get(user.partyId);
    if (!party || party.leaderId !== socket.id) return;

    const notReady = party.members.find(m => !m.ready && !m.isLeader);
    if (notReady) {
      return socket.emit('system:notification', 'Tất cả đồng đội phải Sẵn sàng trước khi vào trận!');
    }

    // Tìm hoặc tạo Room chung cho các người chơi
    let targetRoom = null;
    for (const [code, r] of activeRooms.entries()) {
      if (r.state === 'waiting' && r.players.size + party.members.length <= 20) {
        targetRoom = r;
        break;
      }
    }

    if (!targetRoom) {
      const roomCode = 'ROOM_' + Math.floor(1000 + Math.random() * 9000);
      targetRoom = {
        code: roomCode,
        players: new Map(),
        state: 'waiting',
        startTime: Date.now()
      };
      activeRooms.set(roomCode, targetRoom);
    }

    // Đưa tất cả thành viên trong Party vào Room
    party.members.forEach(member => {
      const memberSocket = io.sockets.sockets.get(member.socketId);
      if (memberSocket) {
        memberSocket.join(targetRoom.code);
        const memData = onlineUsers.get(member.socketId);
        if (memData) memData.roomCode = targetRoom.code;

        targetRoom.players.set(member.socketId, {
          socketId: member.socketId,
          userId: member.userId,
          nickname: member.nickname,
          partyId: party.id,
          x: 0, y: 110, z: 0,
          yaw: 0, pitch: 0,
          hp: 100, alive: true,
          state: 'plane',
          w: null,
          kills: 0
        });
      }
    });

    io.to(targetRoom.code).emit('match:countdown', {
      roomCode: targetRoom.code,
      playerCount: targetRoom.players.size,
      seconds: 5
    });

    setTimeout(() => {
      targetRoom.state = 'playing';
      const playerList = Array.from(targetRoom.players.values());
      io.to(targetRoom.code).emit('match:start', {
        roomCode: targetRoom.code,
        players: playerList
      });
    }, 5000);
  });

  // ========================== IN-GAME REALTIME SYNC ==========================
  // Đồng bộ vị trí, góc xoay, trạng thái người chơi
  socket.on('player:sync', (data) => {
    const user = onlineUsers.get(socket.id);
    if (!user || !user.roomCode) return;
    const room = activeRooms.get(user.roomCode);
    if (!room || room.state !== 'playing') return;

    const p = room.players.get(socket.id);
    if (p) {
      Object.assign(p, data);
      socket.to(user.roomCode).emit('player:moved', {
        socketId: socket.id,
        nickname: p.nickname,
        ...data
      });
    }
  });

  // Bắn súng realtime
  socket.on('player:fire', (fireData) => {
    const user = onlineUsers.get(socket.id);
    if (!user || !user.roomCode) return;
    socket.to(user.roomCode).emit('player:fired', {
      socketId: socket.id,
      ...fireData
    });
  });

  // Gây sát thương / Bị bắn trúng
  socket.on('player:hit', ({ targetId, dmg, head }) => {
    const user = onlineUsers.get(socket.id);
    if (!user || !user.roomCode) return;
    const room = activeRooms.get(user.roomCode);
    if (!room) return;

    const target = room.players.get(targetId);
    const shooter = room.players.get(socket.id);
    if (!target || !target.alive) return;

    target.hp -= dmg;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (shooter) shooter.kills = (shooter.kills || 0) + 1;

      io.to(user.roomCode).emit('player:killed', {
        killerId: socket.id,
        killerName: shooter ? shooter.nickname : 'Vô danh',
        victimId: targetId,
        victimName: target.nickname,
        head
      });

      // Kiểm tra người sống sót cuối cùng
      const alivePlayers = Array.from(room.players.values()).filter(p => p.alive);
      if (alivePlayers.length === 1) {
        io.to(user.roomCode).emit('match:over', {
          winner: alivePlayers[0]
        });
      }
    } else {
      io.to(user.roomCode).emit('player:damaged', {
        targetId,
        hp: target.hp,
        dmg,
        head
      });
    }
  });

  // Khi người chơi thoát / ngắt kết nối
  socket.on('disconnect', () => {
    console.log(`[Socket] Rời kết nối: ${socket.id}`);
    const user = onlineUsers.get(socket.id);
    if (user) {
      // Xử lý Party
      if (user.partyId && parties.has(user.partyId)) {
        const party = parties.get(user.partyId);
        party.members = party.members.filter(m => m.socketId !== socket.id);
        if (party.members.length === 0) {
          parties.delete(user.partyId);
        } else {
          if (party.leaderId === socket.id) party.leaderId = party.members[0].socketId;
          io.to(user.partyId).emit('party:update', party);
        }
      }

      // Xử lý Room
      if (user.roomCode && activeRooms.has(user.roomCode)) {
        const room = activeRooms.get(user.roomCode);
        room.players.delete(socket.id);
        socket.to(user.roomCode).emit('player:left', { socketId: socket.id });
        if (room.players.size === 0) activeRooms.delete(user.roomCode);
      }

      onlineUsers.delete(socket.id);
      io.emit('lobby:online_count', onlineUsers.size);
    }
  });
});

// connect to PostgreSQL (creating the db/tables if needed) before accepting players
initDb().then(() => server.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(`🚀 School Royale Multiplayer Server running at: http://localhost:${PORT}`);
  console.log(`===================================================`);
})).catch(err => {
  console.error('❌ Không kết nối được PostgreSQL – kiểm tra PG_* trong file .env và PostgreSQL đã chạy chưa.', err.message);
  process.exit(1);
});
