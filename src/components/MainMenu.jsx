import React, { useState, useEffect } from 'react';
import { startMatch, setDefaultView } from '../game/engine.js';
import { Arsenal, Career, Leaderboard } from './LobbyPanels.jsx';
import Settings from './Settings.jsx';
import NexusPortal from './NexusPortal.jsx';
import { socket, authState, logoutUser } from '../network.js';

export default function MainMenu({ onOpenCustomizer, onBackToPortal }) {
  const [cfg, setCfg] = useState(false);
  const [party, setParty] = useState(null);
  const [inviteName, setInviteName] = useState('');
  const [onlineCount, setOnlineCount] = useState(1);
  const [countdown, setCountdown] = useState(null);
  const [notification, setNotification] = useState(null);
  const [invitation, setInvitation] = useState(null);
  const [selectedMap, setSelectedMap] = useState('Erangel 64km²');
  const [selectedPerspective, setSelectedPerspective] = useState(() => localStorage.getItem('sr-view') || 'TPP');
  const [tab, setTab] = useState('play');
  // fit the lobby on short (phone landscape) and narrow screens
  const fit = () => Math.min(1, Math.max(0.5, Math.min(innerHeight / 760, innerWidth / 1280)));
  const [zoom, setZoom] = useState(fit);
  useEffect(() => { const f = () => setZoom(fit()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => { setDefaultView(selectedPerspective); localStorage.setItem('sr-view', selectedPerspective); }, [selectedPerspective]);

  const user = authState.user;

  useEffect(() => {
    socket.on('party:update', setParty);
    socket.on('lobby:online_count', setOnlineCount);
    socket.on('system:notification', (msg) => {
      setNotification(msg);
      setTimeout(() => setNotification(null), 3500);
    });

    socket.on('party:invitation', (inv) => {
      setInvitation(inv);
    });

    socket.on('match:countdown', (data) => {
      setCountdown(data.seconds);
      const iv = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(iv);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    });

    socket.on('match:start', () => {
      setCountdown(null);
      startMatch();
    });

    return () => {
      socket.off('party:update');
      socket.off('lobby:online_count');
      socket.off('system:notification');
      socket.off('party:invitation');
      socket.off('match:countdown');
      socket.off('match:start');
    };
  }, []);

  const handleStartGame = () => {
    if (party) {
      socket.emit('match:find');
    } else {
      startMatch();
    }
  };

  const handleInvite = (e) => {
    e.preventDefault();
    if (!inviteName.trim()) return;
    socket.emit('party:invite', { targetNickname: inviteName.trim() });
    setInviteName('');
  };

  const handleAcceptInvite = () => {
    if (invitation) {
      socket.emit('party:accept', { partyId: invitation.partyId });
      setInvitation(null);
    }
  };

  const isLeader = party?.leaderId === socket.id;

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-t from-black/90 via-transparent to-black/80 p-8 select-none overflow-hidden" style={{ zoom }}>
      {/* Top Header Bar: Tabs & User Stats Profile */}
      <div className="flex items-center justify-between z-10 w-full border-b border-white/10 pb-4">
        {/* Navigation Tabs (PLAY, CUSTOM, CAREER, ARSENAL) */}
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-400 animate-ping" />
            <span className="font-display text-2xl font-black text-white italic tracking-wider">
              SCHOOL<span className="text-yellow-400">ROYALE</span>
            </span>
          </div>

          <nav className="flex items-center gap-6 text-sm font-black tracking-widest uppercase">
            {[['play', 'TRẬN ĐẤU'], ['arsenal', 'KHO VŨ KHÍ'], ['career', 'THÀNH TÍCH'], ['rank', 'BẢNG XẾP HẠNG'], ['nexus', '🎮 CỔNG GAME']].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} className={tab === k ? 'text-yellow-400 border-b-2 border-yellow-400 pb-1' : 'text-zinc-400 hover:text-white transition pb-1'}>{label}</button>
            ))}
          </nav>
        </div>

        {/* User Card Profile & Controls */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black tracking-widest">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>MÁY CHỦ: {onlineCount} ONLINE</span>
          </div>

          {/* Profile Badge */}
          <div className="flex items-center gap-3 bg-zinc-900/90 border border-white/10 rounded-2xl px-4 py-2 backdrop-blur-md shadow-xl">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center font-black text-black text-lg shadow-md">
              {user?.nickname?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="text-left">
              <div className="text-sm font-black text-white flex items-center gap-2">
                <span>{user?.nickname || 'Chiến Binh'}</span>
                <span className="text-[10px] bg-yellow-400 text-black px-1.5 py-0.2 rounded font-black">
                  LV.{user?.level || 1}
                </span>
              </div>
              <div className="text-xs text-yellow-400 font-mono font-bold">
                💰 {user?.coins?.toLocaleString() || '1,000'} Xu
              </div>
            </div>
            <button
              onClick={logoutUser}
              title="Đăng xuất tài khoản"
              className="ml-3 px-2 py-1 rounded bg-zinc-800 text-zinc-400 hover:text-red-400 text-xs font-bold uppercase transition"
            >
              Đăng xuất
            </button>
          </div>

          <button
            onClick={() => setCfg(true)}
            className="p-3 rounded-2xl bg-zinc-900/90 border border-white/10 text-white/80 hover:text-white hover:bg-zinc-800 transition"
          >
            ⚙
          </button>
        </div>
      </div>

      {tab === 'nexus' && <NexusPortal onOpenCustomizer={onOpenCustomizer} onClosePortal={() => setTab('play')} />}
      {tab !== 'play' && (
        <div className="z-10 flex min-h-0 flex-1 items-start justify-center py-6">
          {tab === 'arsenal' ? <Arsenal /> : tab === 'career' ? <Career /> : <Leaderboard />}
        </div>
      )}
      {/* Main Center Area: 3D Atmosphere View & Squad Party */}
      <div className={`flex items-end justify-between w-full z-10 mb-6 ${tab === 'play' ? '' : 'hidden'}`}>
        {/* Left Side: Game Mode Selector & Match Start Button */}
        <div className="flex flex-col items-start gap-4 max-w-lg">
          {/* Map & Perspective Selector */}
          <div className="flex items-center gap-3 bg-zinc-900/80 border border-white/10 p-1.5 rounded-2xl backdrop-blur-md">
            <button
              onClick={() => setSelectedMap('Erangel 64km²')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                selectedMap === 'Erangel 64km²'
                  ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-500/20'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              🗺 ERANGEL 64KM²
            </button>
            <div className="h-4 w-px bg-white/10" />
            <button
              onClick={() => setSelectedPerspective(selectedPerspective === 'FPP' ? 'TPP' : 'FPP')}
              className="px-3 py-2 rounded-xl text-xs font-black text-zinc-300 hover:text-white uppercase transition"
            >
              GÓC NHÌN: <span className="text-yellow-400">{selectedPerspective}</span>
            </button>
          </div>

          {/* Big Start / Ready Button */}
          <button
            onClick={handleStartGame}
            className="group relative px-20 py-6 rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-black font-black text-3xl uppercase tracking-widest shadow-2xl shadow-yellow-500/30 hover:scale-[1.03] active:scale-95 transition-all overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/30 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
            {countdown !== null ? (
              <span>VÀO TRẬN SAU {countdown}S...</span>
            ) : isLeader ? (
              <span>▶ BẮT ĐẦU TRẬN ĐẤU</span>
            ) : (
              <span>SẴN SÀNG CHIẾN ĐẤU</span>
            )}
          </button>

          {!isLeader && (
            <button
              onClick={() => socket.emit('party:toggle_ready')}
              className="px-8 py-2.5 rounded-xl border border-yellow-400/50 bg-yellow-400/10 text-yellow-400 font-bold text-sm tracking-wider uppercase hover:bg-yellow-400/20 transition"
            >
              {party?.members?.find((m) => m.socketId === socket.id)?.ready
                ? '✔ ĐÃ SẴN SÀNG (BẤM ĐỂ HỦY)'
                : 'CHƯA SẴN SÀNG (BẤM SẴN SÀNG)'}
            </button>
          )}
        </div>

        {/* Right Side: PUBG Squad Lineup (4 Team Slots) */}
        <div className="w-[480px]">
          <div className="rounded-3xl border border-white/15 bg-zinc-900/85 backdrop-blur-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-yellow-400 font-black text-base tracking-wider uppercase">
                  ĐỘI HÌNH TÁC CHIẾN
                </span>
                <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-mono font-bold">
                  {party?.members?.length || 1}/4
                </span>
              </div>
              <span className="text-xs text-zinc-400 uppercase tracking-widest font-black">
                {party?.members?.length > 1 ? 'SQUAD MODE' : 'SOLO MODE'}
              </span>
            </div>

            {/* Squad Members 4 Slots */}
            <div className="grid grid-cols-2 gap-3.5 mb-5">
              {[0, 1, 2, 3].map((slotIdx) => {
                const member = party?.members?.[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className={`relative p-4 rounded-2xl border flex flex-col items-center justify-center min-h-[120px] transition ${
                      member
                        ? 'border-yellow-500/50 bg-zinc-800/90 shadow-lg shadow-black/40'
                        : 'border-dashed border-white/10 bg-zinc-950/40'
                    }`}
                  >
                    {member ? (
                      <>
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-zinc-700 to-zinc-600 border-2 border-yellow-400 flex items-center justify-center font-black text-white text-base mb-2 shadow-md">
                          {member.nickname?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="text-xs font-black text-white truncate max-w-[140px]">
                          {member.nickname}
                        </div>
                        <div className="text-[11px] font-bold uppercase mt-1">
                          {member.isLeader ? (
                            <span className="text-yellow-400">★ Chủ phòng</span>
                          ) : member.ready ? (
                            <span className="text-emerald-400">✔ Sẵn sàng</span>
                          ) : (
                            <span className="text-zinc-500">Chờ sẵn sàng</span>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-center text-zinc-600 text-xs font-bold uppercase tracking-wider">
                        + Vị trí trống
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Invite Friend Input */}
            <form onSubmit={handleInvite} className="flex gap-2">
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Nhập tên nhân vật bạn bè để mời..."
                className="flex-1 px-4 py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400 transition"
              />
              <button
                type="submit"
                className="px-5 py-3 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider transition"
              >
                MỜI
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Footer Info */}
      <div className="flex items-center justify-between text-xs text-zinc-500 font-medium z-10 border-t border-white/5 pt-4">
        <div>PUBG Battlegrounds · Bản đồ 64km² · Đồi núi · Sông ngòi · Xe UAZ lái phím [F]</div>
        <div>[WASD] Di chuyển · [Chuột] Bắn/Ngắm · [R] Nạp · [Q] Lựu đạn · [C] Ngồi · [Z] Nằm · [V] FPP/TPP · [M] Bản đồ</div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl bg-zinc-900 border border-yellow-500/50 text-yellow-400 font-bold text-sm shadow-2xl animate-bounce">
          {notification}
        </div>
      )}

      {/* Incoming Party Invitation Modal */}
      {invitation && (
        <div className="fixed bottom-10 right-10 z-50 p-5 rounded-3xl border border-yellow-500/40 bg-zinc-900/95 backdrop-blur-xl shadow-2xl max-w-sm">
          <div className="text-sm font-black text-white mb-1">📩 LỜI MỜI VÀO ĐỘI TÁC CHIẾN</div>
          <p className="text-xs text-zinc-300 mb-4">
            Chiến binh <b className="text-yellow-400">{invitation.fromNickname}</b> mời bạn vào đội cùng tác chiến!
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleAcceptInvite}
              className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase transition"
            >
              ĐỒNG Ý
            </button>
            <button
              onClick={() => setInvitation(null)}
              className="flex-1 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase transition"
            >
              TỪ CHỐI
            </button>
          </div>
        </div>
      )}

      {cfg && <Settings onClose={() => setCfg(false)} onOpenCustomizer={onOpenCustomizer} />}
    </div>
  );
}
