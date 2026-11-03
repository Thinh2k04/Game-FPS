import React, { useEffect, useRef, useState } from 'react';
import { attachHud, lock, IS_TOUCH, touchButton } from '../game/engine.js';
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

function Minimap({ mapOpen, onOpenCustomizer }) {
  const mini = useRef(null), wind = useRef(null), bigMapRef = useRef(null);
  useEffect(() => {
    attachHud(mini.current, wind.current, bigMapRef.current);
    return () => attachHud(null, null, null);
  }, [mapOpen]);

  return (
    <>
      <canvas ref={wind} className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
      {/* Radar minimap in top right corner */}
      <div
        onClick={() => touchButton('map', true)}
        className="pointer-events-auto absolute right-3 top-3 z-10 cursor-pointer transition-transform hover:scale-105 active:scale-95"
        title="Nhấp để phóng to / thu nhỏ bản đồ (hoặc nhấn phím M)"
      >
        <div className={`relative rounded-full p-1 shadow-[0_0_20px_rgba(0,0,0,.6)] transition-all ${mapOpen ? 'ring-2 ring-gold' : ''}`} style={{ background: 'linear-gradient(135deg,#ffd24a,#6b5200)' }}>
          <canvas ref={mini} width={170} height={170} className="block h-[130px] w-[130px] sm:h-[160px] sm:w-[160px] rounded-full bg-black/90 shadow-inner" />
          <div className="absolute left-1/2 top-1 -translate-x-1/2 font-display text-xs font-bold text-white txt-shadow">N</div>
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded bg-black/75 px-1.5 py-0.2 font-display text-[9px] font-bold text-amber-300">
            {mapOpen ? 'ĐÓNG [M]' : 'BẢN ĐỒ [M]'}
          </div>
        </div>
      </div>
      {onOpenCustomizer && (
        <button
          onClick={onOpenCustomizer}
          title="Tùy biến vị trí phím Mobile HUD"
          className="pointer-events-auto absolute right-[145px] sm:right-[180px] top-4 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-yellow-500/50 bg-black/60 backdrop-blur-md text-yellow-400 font-display text-xs font-black uppercase tracking-wider shadow-lg active:scale-95 transition hover:bg-yellow-400 hover:text-black"
        >
          <span>⚙️</span>
          <span className="hidden sm:inline">CÀI PHÍM</span>
        </button>
      )}

      {/* Full Screen Big Map (PUBG Military Map) */}
      {mapOpen && (
        <div
          onClick={() => touchButton('map', true)}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col items-center p-5 rounded-3xl border-2 border-yellow-500/60 bg-zinc-950/95 shadow-2xl max-w-[95vw] max-h-[92vh]"
          >
            {/* Header info bar */}
            <div className="flex items-center justify-between w-full mb-3 border-b border-white/10 pb-2">
              <div className="flex items-center gap-3">
                <span className="text-xl">🗺️</span>
                <div>
                  <h3 className="font-display font-black text-lg text-yellow-400 tracking-wider uppercase">
                    BẢN ĐỒ TÁC CHIẾN ERANGEL (64KM²)
                  </h3>
                  <div className="text-[11px] text-zinc-400">
                    Mũi tên vàng: Bạn · Vòng trắng: Bo hiện tại · Vòng xanh: Bo tiếp theo · Hộp đỏ: Thính Airdrop
                  </div>
                </div>
              </div>
              <button
                onClick={() => touchButton('map', true)}
                className="px-4 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider transition active:scale-95 shadow-md shadow-yellow-500/30"
              >
                ĐÓNG BẢN ĐỒ [M]
              </button>
            </div>

            {/* Tactical High-Resolution Map Canvas */}
            <div className="relative rounded-2xl overflow-hidden border-2 border-white/20 shadow-inner bg-slate-900">
              <canvas
                ref={bigMapRef}
                width={600}
                height={600}
                className="w-[340px] h-[340px] sm:w-[500px] sm:h-[500px] md:w-[560px] md:h-[560px] block"
              />
            </div>
          </div>
        </div>
      )}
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

function TacticalGear({ helmet, vest, backpack, bagWeight = 0, maxCap = 180 }) {
  const helmNames = ['Không mũ', 'Mũ Lv.1 (-30%)', 'Mũ Lv.2 (-40%)', 'Mũ Lv.3 (-55%)'];
  const vestNames = ['Không giáp', 'Giáp Lv.1 (-30%)', 'Giáp Lv.2 (-40%)', 'Giáp Lv.3 (-55%)'];
  const bagNames = ['Túi cơ bản', 'Balo Lv.1 (180)', 'Balo Lv.2 (250)', 'Balo Lv.3 (320)'];

  const pct = Math.min(100, Math.round((bagWeight / maxCap) * 100));

  return (
    <div className="flex flex-col gap-1.5 mb-2">
      {/* 3 Gear Badges */}
      <div className="flex items-center gap-2">
        <div className={`panel slant flex items-center gap-1.5 px-2 py-0.5 text-xs ${helmet > 0 ? 'border-l-2 border-amber-400 bg-slate-900/90' : 'opacity-60'}`}>
          <span className="text-[13px]">🪖</span>
          <span className="font-bold text-white/90">{helmNames[helmet] || helmNames[0]}</span>
        </div>
        <div className={`panel slant flex items-center gap-1.5 px-2 py-0.5 text-xs ${vest > 0 ? 'border-l-2 border-sky-400 bg-slate-900/90' : 'opacity-60'}`}>
          <span className="text-[13px]">🛡️</span>
          <span className="font-bold text-white/90">{vestNames[vest] || vestNames[0]}</span>
        </div>
        <div className={`panel slant flex items-center gap-1.5 px-2 py-0.5 text-xs ${backpack > 0 ? 'border-l-2 border-emerald-400 bg-slate-900/90' : 'opacity-60'}`}>
          <span className="text-[13px]">🎒</span>
          <span className="font-bold text-white/90">{bagNames[backpack] || bagNames[1]}</span>
        </div>
      </div>
      {/* Backpack capacity bar */}
      <div className="flex items-center gap-2 text-[10px] text-white/70">
        <span>Balo: {bagWeight}/{maxCap}</span>
        <div className="h-1.5 w-32 bg-black/60 rounded overflow-hidden">
          <div className={`h-full ${pct > 85 ? 'bg-red-500' : pct > 60 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

function MedicalQuickBar({ meds = {} }) {
  const list = [
    { key: '7', id: 'bandage', name: 'Băng gạc', count: meds.bandage || 0, icon: '🩹', col: 'text-white' },
    { key: '8', id: 'firstaid', name: 'First Aid', count: meds.firstaid || 0, icon: '💉', col: 'text-emerald-400' },
    { key: '9', id: 'medkit', name: 'Medkit', count: meds.medkit || 0, icon: '📦', col: 'text-green-500' },
    { key: '0', id: 'energy', name: 'Tăng lực', count: meds.energy || 0, icon: '⚡', col: 'text-sky-300' }
  ];

  return (
    <div className="flex items-center gap-1.5 mt-2">
      {list.map(m => (
        <div key={m.key} className={`panel slant flex items-center gap-1 px-2 py-0.5 text-xs ${m.count > 0 ? 'bg-black/70' : 'opacity-40'}`}>
          <span className="rounded bg-white/20 px-1 py-0.2 text-[10px] font-bold text-white">{m.key}</span>
          <span className="text-[12px]">{m.icon}</span>
          <span className={`font-bold ${m.col}`}>{m.count}</span>
        </div>
      ))}
    </div>
  );
}

function Health({ hp, helmet, vest, backpack, bagWeight, maxCap, meds }) {
  const col = hp > 50 ? 'from-emerald-300 to-emerald-600' : hp > 25 ? 'from-amber-200 to-amber-500' : 'from-red-400 to-red-700';
  return (
    <div className="pointer-events-none absolute bottom-3 sm:bottom-5 left-3 sm:left-5 z-10 w-64 sm:w-88 font-display">
      <TacticalGear helmet={helmet} vest={vest} backpack={backpack} bagWeight={bagWeight} maxCap={maxCap} />
      <div className="mb-1 flex items-end gap-2 txt-shadow"><b className="text-3xl sm:text-4xl leading-none">{hp}</b><span className="mb-1 text-xs sm:text-sm tracking-widest text-white/70">MÁU</span></div>
      <div className="panel slant h-3.5 sm:h-4 overflow-hidden p-[2px] sm:p-[3px]">
        <div className={`h-full bg-gradient-to-b ${col} transition-[width] duration-200`} style={{ width: `${hp}%` }} />
      </div>
      <MedicalQuickBar meds={meds} />
    </div>
  );
}

function Inventory({ ui }) {
  return (
    <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 flex flex-col items-center gap-1 -translate-x-1/2 font-display">
      <div className="flex gap-2">
        {ui.slots.map((s, i) => {
          const on = i === ui.cur;
          return (
            <div key={i} className={`panel slant relative h-[62px] w-[122px] px-3 pt-1 transition-all ${on ? '-translate-y-2 !bg-slate-700/80 border-t border-gold' : 'opacity-70'}`} style={{ boxShadow: on && s ? `0 0 16px ${s.col}66` : undefined }}>
              <div className="flex justify-between text-xs"><b className="text-white/60">{i + 1}</b><span className="text-white/80">{s ? `${s.mag}/${s.res}` : ''}</span></div>
              {s ? <GunIcon id={s.id} color={s.col} className="mx-auto h-8" /> : <div className="pt-3 text-center text-xs tracking-widest text-white/30">TRỐNG</div>}
              {s && <div className="text-center text-[11px] font-bold tracking-wider" style={{ color: s.col }}>{s.name}</div>}
              {s && <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: s.col }} />}
            </div>
          );
        })}
      </div>
      <div className={`${IS_TOUCH ? 'hidden' : 'flex'} items-center gap-3 text-[11px] text-white/70`}>
        <span>[G] Vứt súng</span>
        <span>•</span>
        <span>[V] Đổi ngắm ({ui.scope?.toUpperCase() || 'X1'})</span>
        <span>•</span>
        <span>[F] Lái xe</span>
      </div>
    </div>
  );
}

function Ammo({ w, scope = 'x1' }) {
  return (
    <div className="pointer-events-none absolute bottom-4 sm:bottom-5 right-4 sm:right-5 z-10 text-right font-display txt-shadow">
      {w ? (
        <>
          <div className="flex items-end justify-end gap-1.5 sm:gap-2">
            <b className={`text-4xl sm:text-6xl leading-none ${w.mag === 0 ? 'text-red-400' : ''}`}>{w.mag}</b>
            <span className="mb-0.5 sm:mb-1 text-lg sm:text-2xl text-white/60">/ {w.res}</span>
          </div>
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 text-sm sm:text-lg font-bold tracking-wider sm:tracking-widest" style={{ color: w.col }}>
            <span>{w.name}</span>
            <span className="rounded bg-black/60 px-1 py-0.2 sm:px-1.5 sm:py-0.5 text-[10px] sm:text-xs text-amber-300 border border-amber-400/40">[{scope.toUpperCase()}]</span>
            <span className="text-xs sm:text-sm text-white/60">· {w.rarName}</span>
          </div>
          {w.reloading && <div className="animate-pulse text-xs sm:text-sm tracking-[.2em] sm:tracking-[.3em] text-gold">ĐANG NẠP ĐẠN...</div>}
          {!w.reloading && w.mag === 0 && w.res === 0 && <div className="text-xs sm:text-sm tracking-widest text-red-400">HẾT ĐẠN</div>}
        </>
      ) : (
        <div className="panel slant px-4 py-1.5 sm:px-5 sm:py-2 text-sm sm:text-lg tracking-widest text-gold">TAY KHÔNG – TÌM SÚNG!</div>
      )}
    </div>
  );
}

function Grenade({ n = 0, aim }) {
  return (
    <>
      <div className="pointer-events-none absolute bottom-[96px] right-5 z-10 flex items-center gap-2 font-display txt-shadow">
        <span className="rounded bg-black/55 px-2 py-0.5 text-xs tracking-widest text-white/70">[Q] LỰU ĐẠN</span>
        <b className={`text-2xl ${n ? 'text-lime-300' : 'text-white/30'}`}>💣 {n}</b>
      </div>
      {aim != null && (
        <div className="pointer-events-none absolute left-1/2 top-[62%] z-10 -translate-x-1/2 text-center font-display txt-shadow">
          <div className={`text-3xl font-bold ${aim < 1.5 ? 'animate-pulse text-red-400' : 'text-orange-300'}`}>{aim.toFixed(1)}s</div>
          <div className="text-xs tracking-widest text-white/80">THẢ ĐỂ NÉM · GIỮ LÂU = NỔ SỚM HƠN</div>
        </div>
      )}
    </>
  );
}

function Vehicle({ ui }) {
  return (
    <>
      {ui.carNear && !ui.prompt && (
        <div className="pointer-events-none absolute left-1/2 top-[58%] z-10 -translate-x-1/2">
          <div className="panel slant flex items-center gap-3 px-5 py-2 font-display">
            <kbd className="rounded bg-white px-3 py-0.5 text-lg font-bold text-black shadow-[0_3px_0_#999]">F</kbd>
            <span className="text-lg font-bold tracking-widest text-sky-300">🚗 LÁI XE</span>
          </div>
        </div>
      )}
      {ui.driving && ui.speed != null && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-10 -translate-x-1/2 text-center font-display txt-shadow">
          <div className="text-6xl font-bold leading-none">{ui.speed}</div>
          <div className="text-xs tracking-[.4em] text-white/70">KM/H</div>
          <div className="mt-1 text-[11px] tracking-widest text-white/60">[W/S] GA · LÙI &nbsp; [A/D] LÁI &nbsp; [SPACE] PHANH &nbsp; [F] XUỐNG</div>
        </div>
      )}
    </>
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

export default function Hud({ ui, onOpenCustomizer }) {
  const [isLocked, setIsLocked] = useState(!!document.pointerLockElement);
  // scale the HUD nicely: for mobile landscape, maintain a clean readable scale without stretching
  const calcScale = () => Math.min(1, Math.max(0.72, innerHeight / (IS_TOUCH ? 500 : 900)));
  const [scale, setScale] = useState(calcScale);
  useEffect(() => { const f = () => setScale(calcScale()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);

  useEffect(() => {
    const handleLockChange = () => {
      setIsLocked(!!document.pointerLockElement);
    };
    document.addEventListener('pointerlockchange', handleLockChange);
    return () => document.removeEventListener('pointerlockchange', handleLockChange);
  }, []);

  return (
    <div className="absolute inset-0 z-10 select-none">
      {/* Click-to-lock full screen overlay when playing but pointer is not locked */}
      {ui.screen === 'playing' && !isLocked && !IS_TOUCH && (
        <div
          onClick={lock}
          className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px] cursor-pointer"
        >
          <div className="panel slant animate-pulse flex flex-col items-center gap-2 border-2 border-gold px-8 py-4">
            <span className="text-3xl">🖱️</span>
            <div className="font-display text-2xl font-bold tracking-widest text-gold txt-shadow">
              NHẤP CHUỘT ĐỂ KHÓA MÀN HÌNH VÀO TRẬN
            </div>
            <div className="text-xs tracking-wider text-white/80">
              (Chuột sẽ ăn theo góc quay nhân vật PUBG · Nhấn [ESC] để mở chuột)
            </div>
          </div>
        </div>
      )}

      {/* cinematic vignette */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.38) 100%)' }} />
      <div className="pointer-events-none absolute inset-0"><Effects ui={ui} /></div>
      <div className="pointer-events-none absolute inset-0" style={{ zoom: scale }}>
        <Minimap mapOpen={ui.mapOpen} onOpenCustomizer={onOpenCustomizer} />
        <TopBar ui={ui} />
        <KillFeed feed={ui.feed} />
        <Crosshair ui={ui} />
        <Hints ui={ui} />
        <Prompt p={ui.prompt} />
        <Vehicle ui={ui} />
        {ui.phase === 'ground' && (
          <>
            <Health
              hp={ui.hp}
              helmet={ui.helmet}
              vest={ui.vest}
              backpack={ui.backpack}
              bagWeight={ui.bagWeight}
              maxCap={ui.maxCap}
              meds={ui.meds}
            />
            <Inventory ui={ui} />
            <Ammo w={ui.weapon} scope={ui.scope} />
            <Grenade n={ui.grenades} aim={ui.nadeAim} />
          </>
        )}
        {ui.phase !== 'ground' && (
          <Health
            hp={ui.hp}
            helmet={ui.helmet}
            vest={ui.vest}
            backpack={ui.backpack}
            bagWeight={ui.bagWeight}
            maxCap={ui.maxCap}
            meds={ui.meds}
          />
        )}
        {ui.msg && <div key={ui.msg.id} className="anim-msg absolute left-1/2 top-[16%] z-10 font-display text-2xl font-bold tracking-wide txt-shadow">{ui.msg.text}</div>}
        {ui.outside && <div className="absolute left-1/2 top-[30%] z-10 -translate-x-1/2 animate-pulse font-display text-2xl font-bold tracking-widest text-sky-300 txt-shadow">⚠ BẠN ĐANG Ở NGOÀI VÒNG BO</div>}
        {ui.banner && <div key={ui.banner.id} className="anim-banner absolute left-1/2 top-[64%] z-10 font-display text-3xl font-bold tracking-[.2em] text-gold txt-shadow">{ui.banner.text}</div>}
      </div>
    </div>
  );
}
