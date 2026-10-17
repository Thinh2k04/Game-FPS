import React from 'react';
import { startMatch, leaveToMenu } from '../game/engine.js';

export default function ResultScreen({ result }) {
  const won = result?.won;
  return (
    <div className={`absolute inset-0 z-40 flex flex-col items-center justify-center backdrop-blur-sm ${won ? 'bg-gradient-to-b from-amber-900/70 to-black/85' : 'bg-gradient-to-b from-red-950/75 to-black/90'}`}>
      <div className="animate-pop text-center">
        <div className="font-display text-sm font-bold tracking-[.6em] text-white/70">{won ? 'WINNER WINNER' : 'ĐÃ BỊ LOẠI'}</div>
        <h1 className={`font-display text-[96px] font-bold leading-none ${won ? 'text-gold' : 'text-red-400'}`} style={{ textShadow: '0 6px 0 rgba(0,0,0,.5), 0 0 50px currentColor' }}>
          {won ? 'CHIẾN THẮNG!' : `HẠNG #${result?.rank ?? '-'}`}
        </h1>
      </div>
      <div className="mt-8 flex gap-4">
        {[['HẠNG', `#${result?.rank ?? '-'}`], ['HẠ GỤC', result?.kills ?? 0]].map(([k, v]) => (
          <div key={k} className="panel slant w-44 py-3 text-center font-display"><div className="text-xs tracking-[.4em] text-white/60">{k}</div><div className="text-5xl font-bold text-gold">{v}</div></div>
        ))}
      </div>
      <div className="mt-10 flex gap-4">
        <button className="btn-gold !px-12" onClick={startMatch}>CHƠI LẠI</button>
        <button className="btn-ghost !px-12" onClick={leaveToMenu}>MENU</button>
      </div>
    </div>
  );
}
