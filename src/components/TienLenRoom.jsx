import React, { useState, useEffect } from 'react';
import { socket, authState } from '../network.js';

export default function TienLenRoom({ onClose }) {
  const [roomData, setRoomData] = useState(null);
  const [selectedCards, setSelectedCards] = useState([]);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [inviteNick, setInviteNick] = useState('');
  const [toast, setToast] = useState(null);

  const user = authState.user || { id: 1, nickname: 'ChiếnBinh', coins: 1000 };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }
    // Đảm bảo server nhận diện user
    socket.emit('lobby:join', user);

    socket.on('tl:room_update', (data) => {
      setRoomData(data);
      setSelectedCards([]);
    });

    socket.on('tl:error', (err) => {
      showToast('⚠️ ' + err);
    });

    return () => {
      socket.off('tl:room_update');
      socket.off('tl:error');
    };
  }, []);

  const handleCreateRoom = () => {
    socket.emit('tl:create_room', { name: `Sới Bạc Của ${user.nickname}` });
    showToast('Đã tạo bàn đấu Tiến Lên!');
  };

  const handleJoinRoom = (rId) => {
    const id = rId || roomIdInput.trim();
    if (!id) return;
    socket.emit('tl:join_room', { roomId: id });
  };

  const handleInvite = (e) => {
    e.preventDefault();
    if (!inviteNick.trim() || !roomData) return;
    socket.emit('tl:invite_friend', { targetNickname: inviteNick.trim(), roomId: roomData.id });
    showToast(`Đã gửi lời mời tới ${inviteNick}!`);
    setInviteNick('');
  };

  const handleAddBot = () => {
    if (!roomData) return;
    socket.emit('tl:add_bot', { roomId: roomData.id });
    showToast('Đã thêm 1 Bot đánh bài thông minh vào bàn! 🤖');
  };

  const handleStartGame = () => {
    if (!roomData) return;
    socket.emit('tl:start_game', { roomId: roomData.id });
  };

  const toggleSelectCard = (cId) => {
    if (selectedCards.includes(cId)) {
      setSelectedCards(selectedCards.filter(id => id !== cId));
    } else {
      setSelectedCards([...selectedCards, cId]);
    }
  };

  const handlePlayCards = () => {
    if (selectedCards.length === 0 || !roomData) return;
    socket.emit('tl:play_cards', { roomId: roomData.id, cardIds: selectedCards });
  };

  const handlePass = () => {
    if (!roomData) return;
    socket.emit('tl:pass_turn', { roomId: roomData.id });
  };

  const isMyTurn = roomData && roomData.currentTurnSocketId === socket.id;
  const isHost = roomData && roomData.hostId === socket.id;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#072412] text-white font-sans select-none overflow-hidden"
         style={{ background: 'radial-gradient(circle at 50% 50%, #0d4a22 0%, #062b14 60%, #021409 100%)' }}>
      
      {/* Top Header */}
      <div className="relative z-20 px-6 py-3 flex items-center justify-between border-b border-emerald-500/20 bg-black/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-amber-300 flex items-center gap-1.5">
              <span>🎴</span> TIẾN LÊN MIỀN NAM ONLINE
              <span className="px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] border border-emerald-500/40 font-mono">
                MULTIPLAYER 4 NGƯỜI
              </span>
            </h2>
            <div className="text-[11px] text-emerald-400">
              {roomData ? `Phòng: ${roomData.name} (Mã: ${roomData.id})` : 'Chọn hoặc tạo phòng để vào chơi'}
            </div>
          </div>
        </div>

        {/* Currency & User Info */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/40 border border-amber-500/30">
            <span className="text-amber-400 text-xs">💰</span>
            <span className="text-xs font-black text-amber-300 font-mono">{(user.coins || 1000).toLocaleString()} Xu</span>
          </div>
          <span className="text-xs font-bold text-white bg-emerald-950/80 px-2.5 py-1 rounded-lg border border-emerald-500/40">
            {user.nickname}
          </span>
        </div>
      </div>

      {/* Main Table / Sới Bạc */}
      <div className="relative flex-1 flex flex-col items-center justify-center p-4">
        
        {/* LOBBY: NẾU CHƯA VÀO PHÒNG */}
        {!roomData && (
          <div className="max-w-md w-full p-6 rounded-3xl bg-black/60 border border-emerald-500/40 backdrop-blur-xl shadow-2xl text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 mx-auto flex items-center justify-center text-3xl shadow-xl">
              🃏
            </div>
            <h3 className="font-black text-lg text-white">SẢNH BÀI TIẾN LÊN MIỀN NAM</h3>
            <p className="text-xs text-emerald-200">
              Đồng bộ tài khoản, đặt cược xu, mời bạn bè cùng phòng và tranh tài sát phạt!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button 
                onClick={() => {
                  if (!socket.connected) socket.connect();
                  socket.emit('lobby:join', user);
                  socket.emit('tl:create_room', { name: `Sới Bạc Của ${user.nickname}`, withBots: false });
                  showToast('Đang tạo bàn đấu Tiến Lên...');
                }}
                className="py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 active:scale-95 transition">
                ✨ TẠO BÀN ONLINE MỚI
              </button>
              <button 
                onClick={() => {
                  if (!socket.connected) socket.connect();
                  socket.emit('lobby:join', user);
                  socket.emit('tl:create_room', { name: `Luyện Tập Cùng 3 Bot (${user.nickname})`, withBots: true });
                  showToast('Đang tạo bàn & vào trận cùng 3 Bot máy! 🤖');
                }}
                className="py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/30 active:scale-95 transition flex items-center justify-center gap-1.5">
                <span>🤖</span> CHƠI VỚI BOT (SOLO/OFFLINE)
              </button>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input 
                type="text" 
                value={roomIdInput}
                onChange={(e) => setRoomIdInput(e.target.value)}
                placeholder="Nhập mã phòng bài (VD: tl_xxx)..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-emerald-500/40 text-xs text-white placeholder-slate-400 focus:outline-none"
              />
              <button 
                onClick={() => handleJoinRoom()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition">
                Vào Phòng
              </button>
            </div>
          </div>
        )}

        {/* IN-ROOM: KHI ĐÃ VÀO BÀN ĐẤU */}
        {roomData && (
          <div className="relative w-full h-full flex flex-col justify-between items-center">
            
            {/* Top Other Players (Đang cùng phòng) */}
            <div className="w-full flex items-center justify-center gap-6">
              {roomData.players.filter(p => p.socketId !== socket.id).map((p, idx) => (
                <div key={idx} className="relative flex flex-col items-center p-3 rounded-2xl bg-black/50 border border-emerald-500/30 backdrop-blur-md min-w-[120px]">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center font-black text-white text-sm shadow-md">
                      {p.nickname.slice(0, 2).toUpperCase()}
                    </div>
                    {roomData.currentTurnSocketId === p.socketId && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 animate-ping"></span>
                    )}
                  </div>
                  <span className="font-bold text-xs text-white mt-1.5 truncate max-w-[100px]">{p.nickname}</span>
                  <span className="text-[10px] text-amber-300 font-mono">🎴 {p.cardCount} lá bài</span>
                  {p.finishedRank && (
                    <span className="px-2 py-0.2 rounded-full bg-yellow-400 text-slate-950 text-[9px] font-black mt-1">
                      HẠNG {p.finishedRank}
                    </span>
                  )}
                </div>
              ))}

              {/* Mời bạn bè hoặc Thêm Bot khi còn slot trống */}
              {roomData.players.length < 4 && roomData.state === 'waiting' && (
                <div className="flex flex-col gap-1.5 p-2 rounded-2xl bg-black/40 border border-dashed border-emerald-500/40">
                  <form onSubmit={handleInvite} className="flex items-center gap-1.5">
                    <input 
                      type="text" 
                      value={inviteNick}
                      onChange={(e) => setInviteNick(e.target.value)}
                      placeholder="Tên bạn online..."
                      className="w-24 px-2 py-1 rounded-lg bg-slate-900/80 text-[11px] text-white border border-slate-700 focus:outline-none"
                    />
                    <button type="submit" className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] shadow-sm">
                      Mời
                    </button>
                  </form>
                  {isHost && (
                    <button 
                      type="button" 
                      onClick={handleAddBot}
                      className="w-full py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] shadow-sm flex items-center justify-center gap-1 transition">
                      <span>🤖</span> + Thêm Bot Máy
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Sới Bài Trung Tâm (Lá bài vừa đánh ra bàn) */}
            <div className="flex flex-col items-center justify-center my-auto">
              <div className="text-[11px] font-bold text-emerald-300 mb-2 uppercase tracking-wider">
                {roomData.state === 'playing' 
                  ? (roomData.lastPlayerName ? `Nước bài của ${roomData.lastPlayerName}:` : 'Lượt mở vòng bài mới')
                  : roomData.state === 'ended' ? '🏁 Ván bài đã kết thúc!' : 'Đang đợi chủ phòng bắt đầu...'}
              </div>

              {/* Cards in the center */}
              <div className="flex items-center gap-1.5 min-h-[90px] p-3 rounded-2xl bg-black/30 border border-emerald-500/20">
                {roomData.lastPlay && roomData.lastPlay.length > 0 ? (
                  roomData.lastPlay.map((c, i) => (
                    <div 
                      key={i} 
                      className={`w-12 h-18 sm:w-14 sm:h-20 rounded-xl bg-white flex flex-col justify-between p-1.5 shadow-xl font-bold border border-slate-300 ${
                        c.isRed ? 'text-red-600' : 'text-slate-900'
                      }`}>
                      <div className="text-xs leading-none">{c.rankName}</div>
                      <div className="text-lg text-center leading-none">{c.suitSymbol}</div>
                      <div className="text-xs leading-none text-right">{c.rankName}</div>
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-emerald-400/60 font-medium">Bàn bài trống</span>
                )}
              </div>

              {/* Start button for Host */}
              {isHost && roomData.state === 'waiting' && (
                <button 
                  onClick={handleStartGame}
                  className="mt-4 px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs shadow-xl animate-bounce">
                  ▶ BẮT ĐẦU CHIA BÀI
                </button>
              )}
            </div>

            {/* Bottom: Player's Own Hand & Action Controls */}
            <div className="w-full flex flex-col items-center">
              
              {/* Action Buttons: Đánh bài & Bỏ lượt */}
              {roomData.state === 'playing' && (
                <div className="flex items-center gap-3 mb-3">
                  <button 
                    onClick={handlePlayCards}
                    disabled={!isMyTurn || selectedCards.length === 0}
                    className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 disabled:opacity-40 transition">
                    ĐÁNH BÀI ({selectedCards.length})
                  </button>
                  <button 
                    onClick={handlePass}
                    disabled={!isMyTurn || !roomData.lastPlay}
                    className="px-5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs border border-rose-500/40 disabled:opacity-40 transition">
                    BỎ LƯỢT
                  </button>
                  {isMyTurn && (
                    <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] animate-pulse">
                      ⏰ ĐẾN LƯỢT BẠN
                    </span>
                  )}
                </div>
              )}

              {/* Hand of Cards */}
              <div className="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto max-w-full px-4 pb-2">
                {roomData.myCards && roomData.myCards.map((c) => {
                  const isSelected = selectedCards.includes(c.id);
                  return (
                    <div 
                      key={c.id}
                      onClick={() => toggleSelectCard(c.id)}
                      className={`w-12 h-18 sm:w-14 sm:h-22 rounded-xl bg-white flex flex-col justify-between p-1.5 shadow-2xl font-bold cursor-pointer transition-all duration-200 border ${
                        isSelected 
                          ? '-translate-y-4 border-amber-400 ring-2 ring-amber-400 shadow-amber-400/50' 
                          : 'hover:-translate-y-1 border-slate-300'
                      } ${c.isRed ? 'text-red-600' : 'text-slate-900'}`}>
                      <div className="text-xs sm:text-sm leading-none">{c.rankName}</div>
                      <div className="text-lg sm:text-xl text-center leading-none">{c.suitSymbol}</div>
                      <div className="text-xs sm:text-sm leading-none text-right">{c.rankName}</div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-black/90 border border-amber-400 text-amber-200 text-xs font-bold shadow-2xl animate-bounce">
          {toast}
        </div>
      )}

    </div>
  );
}

