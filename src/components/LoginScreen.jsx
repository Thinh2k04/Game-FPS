import React, { useState } from 'react';
import { loginUser, registerUser, guestLogin } from '../network.js';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#090d16] select-none overflow-hidden font-sans">
      {/* Background radial gradient & glowing ambient orbs */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,#1e1b4b_0%,#090d16_60%,#020409_100%)] pointer-events-none" />
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Glassmorphism Card */}
      <div className="relative w-full max-w-[440px] rounded-[32px] bg-[#0c1220]/80 backdrop-blur-2xl border border-white/10 p-7 sm:p-8 shadow-[0_25px_70px_rgba(0,0,0,0.85),0_0_40px_rgba(56,189,248,0.15)] flex flex-col z-10">
        
        {/* App Logo / Brand */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 p-[2px] shadow-lg shadow-cyan-500/25">
              <div className="w-full h-full bg-[#090d16] rounded-[14px] flex items-center justify-center text-2xl">
                🎮
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 rounded-full border-2 border-[#090d16]"></div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-gaming text-2xl font-black tracking-wider text-white">
              NEXUS <span className="text-cyan-400">PLAY VN</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Cổng Game Mobile & Đám Mây Thế Hệ Mới</p>
        </div>

        {/* Tab Switcher: Đăng Nhập / Đăng Ký */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-900/80 border border-slate-800 mb-5">
          <button
            type="button"
            onClick={() => { setIsRegister(false); setError(null); }}
            className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              !isRegister
                ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white'
            }`}>
            <span>🔑</span> Đăng Nhập
          </button>
          <button
            type="button"
            onClick={() => { setIsRegister(true); setError(null); }}
            className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              isRegister
                ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white'
            }`}>
            <span>✨</span> Đăng Ký
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Tài khoản (Username)
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/70 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition text-xs font-medium"
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Tên nhân vật (Nickname hiển thị)
              </label>
              <input
                type="text"
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="VD: MinhTuan_VN..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/70 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition text-xs font-medium"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Mật khẩu (Password)
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/70 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition text-xs font-medium"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 mt-2 rounded-xl font-black uppercase tracking-wider text-slate-950 bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 active:scale-[0.98] transition shadow-lg shadow-cyan-500/25 disabled:opacity-50 text-xs flex items-center justify-center gap-2">
            {loading ? (
              <span>Đang kết nối...</span>
            ) : isRegister ? (
              <span>✨ Hoàn Tất Tạo Tài Khoản</span>
            ) : (
              <span>🚀 Đăng Nhập Vào Cổng Game</span>
            )}
          </button>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-800"></div>
            <span className="flex-shrink mx-3 text-[10px] text-slate-500 font-bold uppercase">Hoặc</span>
            <div className="flex-grow border-t border-slate-800"></div>
          </div>

          <button
            type="button"
            onClick={() => guestLogin()}
            className="w-full py-2.5 rounded-xl font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition text-xs flex items-center justify-center gap-2">
            <span>⚡</span> Chơi Nhanh Bằng Tài Khoản Khách
          </button>
        </form>

        <div className="mt-5 text-center text-[11px] text-slate-500">
          Tài khoản dùng chung đồng bộ cho tất cả các tựa game
        </div>
      </div>
    </div>
  );
}
