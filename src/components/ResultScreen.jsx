import React, { useEffect, useState } from 'react';
import { startMatch, leaveToMenu } from '../game/engine.js';
import { submitMatch, authState } from '../network.js';

const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function ResultScreen({ result }) {
  const won = result?.won;
  const [reward, setReward] = useState(null);
  const [err, setErr] = useState(null);

  // save the match once per result and show what the server paid out
  useEffect(() => {
    if (!result || !authState.token) return;
    let alive = true;
    submitMatch({ rank: result.rank, kills: result.kills, survived: result.survived || 0 })
      .then(d => alive && d && setReward({ ...d.rewards, user: d.user }))
      .catch(e => alive && setErr(e.message));
    return () => { alive = false; };
  }, [result?.id]);

  const u = reward?.user;
  const expPct = u ? Math.min(100, Math.round(u.exp / reward.nextLevelExp * 100)) : 0;

  return (
    <div className={`absolute inset-0 z-40 flex flex-col items-center justify-center overflow-y-auto p-4 backdrop-blur-sm ${won ? 'bg-gradient-to-b from-amber-900/70 to-black/90' : 'bg-gradient-to-b from-red-950/75 to-black/90'}`}>
      <div className="text-center">
        <div className="font-display text-sm font-bold tracking-[.6em] text-white/70">{won ? 'WINNER WINNER CHICKEN DINNER' : 'ĐÃ BỊ LOẠI'}</div>
        <h1 className={`font-display text-6xl font-bold leading-none sm:text-[96px] ${won ? 'text-gold' : 'text-red-400'}`} style={{ textShadow: '0 6px 0 rgba(0,0,0,.5), 0 0 50px currentColor' }}>
          {won ? 'CHIẾN THẮNG!' : `HẠNG #${result?.rank ?? '-'}`}
        </h1>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {[['HẠNG', `#${result?.rank ?? '-'}`], ['HẠ GỤC', result?.kills ?? 0], ['SỐNG SÓT', fmtTime(result?.survived || 0)]].map(([k, v]) => (
          <div key={k} className="panel slant w-36 py-3 text-center font-display sm:w-44"><div className="text-xs tracking-[.4em] text-white/60">{k}</div><div className="text-4xl font-bold text-gold sm:text-5xl">{v}</div></div>
        ))}
      </div>

      {authState.token && (
        <div className="panel mt-5 w-full max-w-md rounded-xl p-4 font-display">
          {!reward && !err && <div className="animate-pulse text-center text-sm tracking-widest text-white/60">ĐANG LƯU KẾT QUẢ...</div>}
          {err && <div className="text-center text-sm text-red-300">{err}</div>}
          {reward && (
            <>
              <div className="flex justify-around text-center">
                <div><div className="text-xs tracking-widest text-white/60">KINH NGHIỆM</div><div className="text-3xl font-bold text-sky-300">+{reward.exp}</div></div>
                <div><div className="text-xs tracking-widest text-white/60">XU</div><div className="text-3xl font-bold text-gold">+{reward.coins}</div></div>
              </div>
              {reward.levelUps > 0 && <div className="mt-2 animate-bounce text-center text-xl font-bold text-gold">⬆ LÊN CẤP {u.level}!</div>}
              <div className="mt-3 flex items-center gap-2 text-xs text-white/70">
                <b className="text-gold">LV.{u.level}</b>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-1000" style={{ width: `${expPct}%` }} /></div>
                <span>{u.exp}/{reward.nextLevelExp}</span>
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-8 flex gap-4">
        <button className="btn-gold !px-12" onClick={startMatch}>CHƠI LẠI</button>
        <button className="btn-ghost !px-12" onClick={leaveToMenu}>SẢNH CHỜ</button>
      </div>
    </div>
  );
}
