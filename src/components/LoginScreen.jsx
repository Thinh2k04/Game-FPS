import React, { useState } from 'react';
import { loginUser, registerUser } from '../network.js';

export default function LoginScreen({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      let user;
      if (isRegister) {
        user = await registerUser(username, password, nickname);
      } else {
        user = await loginUser(username, password);
      }
      onAuthSuccess?.(user);
    } catch (err) {
      setError(err.message || 'Đã có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-between px-20 bg-gradient-to-r from-black/95 via-black/80 to-black/40 backdrop-blur-md select-none overflow-hidden">
      {/* Background Cinematic Atmosphere */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 right-1/3 w-96 h-96 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Left Column: PUBG Cinematic Branding & Lore */}
      <div className="max-w-xl text-left z-10">
        <div className="flex items-center gap-3 mb-4">
          <span className="px-3.5 py-1 text-xs font-black tracking-widest text-yellow-400 uppercase bg-yellow-400/10 rounded-full border border-yellow-500/30">
            OFFICIAL BATTLEGROUNDS
          </span>
          <span className="text-xs text-zinc-400 tracking-wider font-bold">
            PHIÊN BẢN V2.5 MULTIPLAYER
          </span>
        </div>

        <h1
          className="font-display text-[92px] font-black leading-[.88] text-white uppercase italic tracking-tighter"
          style={{ textShadow: '0 8px 0 #926200, 0 0 60px rgba(245,158,11,0.45)' }}
        >
          SCHOOL<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500">
            ROYALE
          </span>
        </h1>

        <p className="mt-6 text-zinc-300 text-lg leading-relaxed font-medium max-w-lg">
          Trải nghiệm bắn súng sinh tồn chân thực phong cách <b className="text-white">PUBG</b>. Bản đồ Erangel 64km², đồi núi hiểm trở, sông sâu, xe UAZ lái tự do và súng đạn quân dụng PBR chuẩn thi đấu.
        </p>

        {/* Feature Highlights */}
        <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 max-w-lg">
          <div className="text-left">
            <div className="text-yellow-400 font-black text-xl">64 KM²</div>
            <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider mt-0.5">Bản đồ Đồi núi</div>
          </div>
          <div className="text-left">
            <div className="text-yellow-400 font-black text-xl">MULTIPLAYER</div>
            <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider mt-0.5">Realtime Squad</div>
          </div>
          <div className="text-left">
            <div className="text-yellow-400 font-black text-xl">VEHICLES</div>
            <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider mt-0.5">Lái xe tác chiến</div>
          </div>
        </div>
      </div>

      {/* Right Column: Premium Military Login / Register Card */}
      <div className="w-[440px] z-10">
        <div className="relative rounded-3xl border border-white/15 bg-gradient-to-b from-zinc-900/95 to-black/95 p-8 shadow-2xl shadow-yellow-500/10 backdrop-blur-2xl">
          {/* Card Header */}
          <div className="text-left mb-6">
            <div className="text-xs font-black uppercase tracking-widest text-yellow-400 mb-1">
              CỔNG ĐĂNG NHẬP CHIẾN BINH
            </div>
            <h2 className="text-2xl font-black tracking-wide text-white uppercase italic">
              {isRegister ? 'TẠO TÀI KHOẢN MỚI' : 'ĐĂNG NHẬP VÀO SẢNH'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              {isRegister
                ? 'Tạo nhân vật để nhận súng, 1.000 Xu và vào sảnh đội'
                : 'Nhập thông tin tài khoản để kết nối máy chủ'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold flex items-center gap-2.5 animate-shake">
              <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                Tài khoản (Username)
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="VD: pubg_player1"
                className="w-full px-4 py-3.5 rounded-xl bg-zinc-800/80 border border-zinc-700/80 text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 transition text-sm font-medium"
              />
            </div>

            {isRegister && (
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                  Tên nhân vật (Nickname hiển thị trong game)
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="VD: Shroud_VN"
                  className="w-full px-4 py-3.5 rounded-xl bg-zinc-800/80 border border-zinc-700/80 text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 transition text-sm font-medium"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                Mật khẩu (Password)
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-xl bg-zinc-800/80 border border-zinc-700/80 text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 transition text-sm font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 mt-2 rounded-xl font-black uppercase tracking-widest text-black bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-300 active:scale-[0.98] transition shadow-xl shadow-yellow-500/20 disabled:opacity-50 text-sm"
            >
              {loading ? 'ĐANG KẾT NỐI MÁY CHỦ...' : isRegister ? 'HOÀN TẤT ĐĂNG KÝ & VÀO SẢNH' : 'VÀO SẢNH CHỜ (LOBBY)'}
            </button>
          </form>

          {/* Toggle Register / Login */}
          <div className="mt-6 pt-5 border-t border-white/10 text-center text-xs text-zinc-400">
            {isRegister ? (
              <p>
                Đã có tài khoản chiến binh?{' '}
                <button
                  type="button"
                  onClick={() => { setIsRegister(false); setError(null); }}
                  className="font-bold text-yellow-400 hover:underline ml-1"
                >
                  Đăng nhập ngay
                </button>
              </p>
            ) : (
              <p>
                Chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => { setIsRegister(true); setError(null); }}
                  className="font-bold text-yellow-400 hover:underline ml-1"
                >
                  Đăng ký miễn phí
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
