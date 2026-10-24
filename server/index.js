import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { initDb, one } from './db.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const JWT_SECRET = process.env.JWT_SECRET || 'school_royale_secret_key_2026';
const PORT = Number(process.env.PORT || 3001);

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
