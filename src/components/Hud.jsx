import React, { useEffect, useRef } from 'react';
import { attachHud } from '../game/engine.js';
import GunIcon from './GunIcon.jsx';

function Crosshair({ ui }) {
  if (ui.phase !== 'ground' || !ui.hasWeapon || ui.scoped) return null;
  const g = ui.spread;
  const tick = 'absolute bg-white shadow-[0_0_3px_#000]';
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-0 w-0">
      <i className={`${tick} h-2 w-[2px] -left-px`} style={{ top: -g - 8 }} />
      <i className={`${tick} h-2 w-[2px] -left-px`} style={{ top: g }} />
      <i className={`${tick} h-[2px] w-2 -top-px`} style={{ left: -g - 8 }} />
      <i className={`${tick} h-[2px] w-2 -top-px`} style={{ left: g }} />
      <i className="absolute -left-px -top-px h-[2px] w-[2px] rounded-full bg-white" />
    </div>
  );
}

function Compass({ yaw }) {
  const deg = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
  const marks = [];
  for (let d = -60; d <= 60; d += 15) {
    const a = Math.round((deg + d) / 15) * 15;
    const off = a - deg;
    if (Math.abs(off) > 60) continue;
    const n = ((a % 360) + 360) % 360;
    const lab = { 0: 'B', 45: 'ĐB', 90: 'Đ', 135: 'ĐN', 180: 'N', 225: 'TN', 270: 'T', 315: 'TB' }[n];
    marks.push(
      <div key={a} className="absolute top-0 -translate-x-1/2 text-center" style={{ left: `${50 + off * (50 / 60)}%`, opacity: 1 - Math.abs(off) / 70 }}>
        <div className={`mx-auto w-px ${lab ? 'h-3 bg-white' : 'h-2 bg-white/50'}`} />
        <div className={`mt-0.5 font-display text-xs font-bold ${lab === 'B' ? 'text-red-400' : 'text-white/90'}`}>{lab || n}</div>
      </div>
    );
  }
  return (
    <div className="relative h-9 w-72 overflow-hidden text-white txt-shadow">
      {marks}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 text-[10px] leading-none text-gold">▼</div>
    </div>
  );
}

function TopBar({ ui }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
      <div className="flex items-center gap-3 font-display">
        <div className="panel slant flex items-center gap-2 px-5 py-1 text-lg"><span className="text-sm tracking-widest text-white/60">CÒN SỐNG</span><b className="text-2xl text-gold">{ui.alive}</b></div>
        <div className="panel slant flex items-center gap-2 px-5 py-1 text-lg"><span className="text-sm tracking-widest text-white/60">HẠ GỤC</span><b className="text-2xl text-red-400">{ui.kills}</b></div>
      </div>
      <Compass yaw={ui.yaw} />
      {ui.zoneText && <div className="panel rounded px-3 py-0.5 font-display text-sm tracking-widest text-sky-300">◉ {ui.zoneText}</div>}
    </div>
  );
}

function Minimap() {
  const mini = useRef(null), wind = useRef(null);
  useEffect(() => { attachHud(mini.current, wind.current); return () => attachHud(null, null); }, []);
  return (
    <>
      <canvas ref={wind} className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
      <div className="pointer-events-none absolute right-4 top-4 z-10">
        <div className="relative rounded-full p-1 shadow-[0_0_20px_rgba(0,0,0,.6)]" style={{ background: 'linear-gradient(135deg,#ffd24a,#6b5200)' }}>
          <canvas ref={mini} width={170} height={170} className="block h-[170px] w-[170px] rounded-full bg-black" />
          <div className="absolute left-1/2 top-1 -translate-x-1/2 font-display text-xs font-bold text-white txt-shadow">N</div>
        </div>
      </div>
    </>
  );
}

function KillFeed({ feed }) {
  return (
    <div className="pointer-events-none absolute right-4 top-[210px] z-10 flex w-72 flex-col items-end gap-1 font-display text-[15px]">
      {feed.map(f => {
        const death = f.text.includes('~');
        const [a, b] = f.text.split(death ? '~' : '|');
        const me = a === 'Bạn';
        return (
          <div key={f.id} className={`animate-slidein flex items-center gap-2 rounded-sm border-r-4 px-3 py-0.5 ${me || b === 'Bạn' ? 'border-gold bg-black/70' : 'border-white/30 bg-black/50'}`}>
            <span className={me ? 'font-bold text-gold' : 'text-white'}>{a}</span>
            <span className={f.head ? 'text-yellow-300' : 'text-red-400'}>{death ? '☠' : f.head ? '◎' : '➜'}</span>
            <span className={b === 'Bạn' ? 'font-bold text-gold' : 'text-white/90'}>{b}</span>
          </div>
        );
      })}
    </div>
  );
}

function Health({ hp }) {
  const col = hp > 50 ? 'from-emerald-300 to-emerald-600' : hp > 25 ? 'from-amber-200 to-amber-500' : 'from-red-400 to-red-700';
  return (
    <div className="pointer-events-none absolute bottom-5 left-5 z-10 w-80 font-display">
      <div className="mb-1 flex items-end gap-2 txt-shadow"><b className="text-4xl leading-none">{hp}</b><span className="mb-1 text-sm tracking-widest text-white/70">MÁU</span></div>
      <div className="panel slant h-4 overflow-hidden p-[3px]">
        <div className={`h-full bg-gradient-to-b ${col} transition-[width] duration-200`} style={{ width: `${hp}%` }} />
      </div>
    </div>
  );
}

function Inventory({ ui }) {
  return (
    <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2 font-display">
      {ui.slots.map((s, i) => {
        const on = i === ui.cur;
        return (
          <div key={i} className={`panel slant relative h-[62px] w-[122px] px-3 pt-1 transition-all ${on ? '-translate-y-2 !bg-slate-700/80' : 'opacity-70'}`} style={{ boxShadow: on && s ? `0 0 16px ${s.col}66` : undefined }}>
            <div className="flex justify-between text-xs"><b className="text-white/60">{i + 1}</b><span className="text-white/80">{s ? `${s.mag}/${s.res}` : ''}</span></div>
            {s ? <GunIcon id={s.id} color={s.col} className="mx-auto h-8" /> : <div className="pt-3 text-center text-xs tracking-widest text-white/30">TRỐNG</div>}
            {s && <div className="text-center text-[11px] font-bold tracking-wider" style={{ color: s.col }}>{s.name}</div>}
            {s && <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: s.col }} />}
          </div>
        );
      })}
    </div>
  );
}

function Ammo({ w }) {
  return (
    <div className="pointer-events-none absolute bottom-5 right-5 z-10 text-right font-display txt-shadow">
      {w ? (
        <>
          <div className="flex items-end justify-end gap-2">
            <b className={`text-6xl leading-none ${w.mag === 0 ? 'text-red-400' : ''}`}>{w.mag}</b>
            <span className="mb-1 text-2xl text-white/60">/ {w.res}</span>
          </div>
          <div className="text-lg font-bold tracking-widest" style={{ color: w.col }}>{w.name} <span className="text-sm text-white/60">· {w.rarName}</span></div>
          {w.reloading && <div className="animate-pulse text-sm tracking-[.3em] text-gold">ĐANG NẠP ĐẠN...</div>}
          {!w.reloading && w.mag === 0 && w.res === 0 && <div className="text-sm tracking-widest text-red-400">HẾT ĐẠN</div>}
        </>
      ) : (
        <div className="panel slant px-5 py-2 text-lg tracking-widest text-gold">TAY KHÔNG – TÌM SÚNG!</div>
      )}
    </div>
  );
}

function Prompt({ p }) {
  if (!p) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-[58%] z-10 -translate-x-1/2">
      <div className="panel slant flex items-center gap-4 px-6 py-2 font-display">
        <kbd className="rounded bg-white px-3 py-0.5 text-lg font-bold text-black shadow-[0_3px_0_#999]">E</kbd>
        <GunIcon id={p.id} color={p.col} className="h-8 w-16" />
        <div className="leading-tight"><div className="text-xl font-bold" style={{ color: p.col }}>{p.name}</div><div className="text-xs tracking-widest text-white/60">{p.rarName.toUpperCase()}</div></div>
      </div>
    </div>
  );
}

function Hints({ ui }) {
  let t = null;
  if (ui.phase === 'plane') t = <>Nhấn <b className="text-gold">SPACE</b> để nhảy khỏi máy bay · kéo chuột để quan sát map</>;
  else if (ui.phase === 'fall') t = <>Rơi tự do · <b className="text-gold">SPACE</b> mở dù · độ cao <b>{ui.alt}m</b></>;
  else if (ui.phase === 'chute') t = <>Đang lượn dù · tìm cột sáng để hạ cánh · <b>{ui.alt}m</b></>;
  if (!t) return null;
  return <div className="panel slant pointer-events-none absolute left-1/2 top-[22%] z-10 -translate-x-1/2 px-6 py-2 font-display text-lg tracking-wide">{t}</div>;
}

function Effects({ ui }) {
  return (
    <>
      {ui.flash && <div key={ui.flash.id} className="anim-flash pointer-events-none absolute inset-0 z-[5] shadow-[inset_0_0_180px_50px_rgba(255,0,0,.9)]" style={{ opacity: ui.flash.amt }} />}
      {ui.hp < 30 && ui.hp > 0 && <div className="pointer-events-none absolute inset-0 z-[4] animate-pulseRed shadow-[inset_0_0_150px_20px_rgba(255,0,0,.6)]" />}
      {ui.outside && <div className="pointer-events-none absolute inset-0 z-[4] bg-blue-600/10 shadow-[inset_0_0_200px_40px_rgba(60,120,255,.55)]" />}
      {ui.hit && (
        <div key={ui.hit.id} className="anim-hit pointer-events-none absolute left-1/2 top-1/2 z-10 h-10 w-10">
          {[45, -45].map(r => <i key={r} className="absolute left-[19px] top-0 h-10 w-[2px]" style={{ transform: `rotate(${r}deg)`, background: ui.hit.head ? '#ffd24a' : '#fff', boxShadow: `0 0 6px ${ui.hit.head ? '#ff0' : '#f44'}` }} />)}
        </div>
      )}
      {ui.scoped && (
        <div className="pointer-events-none absolute inset-0 z-[6]" style={{ background: 'radial-gradient(circle at center, transparent 0, transparent 30%, #000 31%)' }}>
          <div className="absolute inset-x-0 top-1/2 h-px bg-black" /><div className="absolute inset-y-0 left-1/2 w-px bg-black" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 z-[7] overflow-hidden">
        {ui.nums.map(n => (
          <div key={n.id} className={`absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold txt-shadow ${n.head ? 'text-3xl text-gold' : 'text-xl text-white'}`} style={{ left: n.left, top: n.top, opacity: n.o }}>{n.v}</div>
        ))}
      </div>
    </>
  );
}

export default function Hud({ ui }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <Effects ui={ui} />
      <Minimap />
      <TopBar ui={ui} />
      <KillFeed feed={ui.feed} />
      <Crosshair ui={ui} />
      <Hints ui={ui} />
      <Prompt p={ui.prompt} />
      {ui.phase === 'ground' && <><Health hp={ui.hp} /><Inventory ui={ui} /><Ammo w={ui.weapon} /></>}
      {ui.phase !== 'ground' && <Health hp={ui.hp} />}
      {ui.msg && <div key={ui.msg.id} className="anim-msg absolute left-1/2 top-[16%] z-10 font-display text-2xl font-bold tracking-wide txt-shadow">{ui.msg.text}</div>}
      {ui.outside && <div className="absolute left-1/2 top-[30%] z-10 -translate-x-1/2 animate-pulse font-display text-2xl font-bold tracking-widest text-sky-300 txt-shadow">⚠ BẠN ĐANG Ở NGOÀI VÒNG BO</div>}
      {ui.banner && <div key={ui.banner.id} className="anim-banner absolute left-1/2 top-[64%] z-10 font-display text-3xl font-bold tracking-[.2em] text-gold txt-shadow">{ui.banner.text}</div>}
    </div>
  );
}
