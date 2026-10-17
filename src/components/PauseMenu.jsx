import React, { useState } from 'react';
import { resumeMatch, leaveToMenu } from '../game/engine.js';
import Settings from './Settings.jsx';

export default function PauseMenu() {
  const [cfg, setCfg] = useState(false);
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/60 backdrop-blur-sm">
      <h2 className="mb-4 font-display text-6xl font-bold tracking-[.3em] text-gold txt-shadow">TẠM DỪNG</h2>
      <button className="btn-gold !px-14" onClick={resumeMatch}>TIẾP TỤC</button>
      <button className="btn-ghost !px-14" onClick={() => setCfg(true)}>CÀI ĐẶT</button>
      <button className="btn-ghost !px-14" onClick={leaveToMenu}>THOÁT RA MENU</button>
      {cfg && <Settings onClose={() => setCfg(false)} />}
    </div>
  );
}
