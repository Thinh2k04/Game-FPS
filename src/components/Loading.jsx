import React from 'react';

export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b14] overflow-hidden select-none">
      {/* Ambient background glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Military / Futuristic Tactical Card */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md p-8 rounded-3xl bg-[#0c1220]/80 border border-white/10 backdrop-blur-2xl shadow-2xl">
        
        {/* Animated Radar Spinner */}
        <div className="relative w-20 h-20 mb-6">
          <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
          <div className="absolute inset-2 rounded-full border-2 border-purple-500/20 border-b-purple-400 animate-[spin_1.5s_linear_infinite_reverse]" />
          <div className="w-full h-full flex items-center justify-center text-3xl animate-bounce">
            🪂
          </div>
        </div>

        {/* Title */}
        <div className="text-xs font-black uppercase tracking-[0.25em] text-cyan-400 mb-1">
          BẢN ĐỒ CHIẾN TRƯỜNG 64KM²
        </div>
        <h2 className="text-2xl font-black italic tracking-wider text-white">
          SCHOOL <span className="text-yellow-400">ROYALE</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1 max-w-xs">
          Đang khởi tạo địa hình Erangel, nạp mô hình vũ khí và đồng bộ tọa độ máy chủ...
        </p>

        {/* Progress bar */}
        <div className="mt-6 h-2 w-72 overflow-hidden rounded-full bg-slate-800 p-0.5 border border-slate-700">
          <div 
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500"
            style={{ animation: 'bgmove 1.5s linear infinite', backgroundSize: '200% 100%' }}
          />
        </div>

        <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400 font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>KẾT NỐI MÁY CHỦ SẴN SÀNG</span>
        </div>
      </div>
    </div>
  );
}
