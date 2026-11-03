import React, { useState } from 'react';
import { resumeMatch, leaveToMenu } from '../game/engine.js';
import Settings from './Settings.jsx';

export default function PauseMenu({ onOpenCustomizer }) {
  const [cfg, setCfg] = useState(false);
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-md select-none">
      <h2 className="mb-4 font-display text-5xl sm:text-6xl font-bold tracking-[.3em] text-gold txt-shadow">
        TẠM DỪNG
      </h2>
      <button className="btn-gold !px-14 shadow-lg shadow-yellow-500/30" onClick={resumeMatch}>
        TIẾP TỤC TRẬN ĐẤU
      </button>
      {onOpenCustomizer && (
        <button
          className="btn-ghost !px-14 !border-yellow-400/50 !text-yellow-400 hover:!bg-yellow-400/20"
          onClick={onOpenCustomizer}
        >
          📱 CÀI ĐẶT PHÍM MOBILE
        </button>
      )}
      <button className="btn-ghost !px-14" onClick={() => setCfg(true)}>
        CÀI ĐẶT HỆ THỐNG
      </button>
      <button className="btn-ghost !px-14 !text-red-400 hover:!bg-red-500/20" onClick={leaveToMenu}>
        THOÁT RA MENU
      </button>
      {cfg && <Settings onClose={() => setCfg(false)} onOpenCustomizer={onOpenCustomizer} />}
    </div>
  );
}
