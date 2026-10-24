import React, { useRef, useState } from 'react';
import { touchMove, touchLook, touchButton } from '../game/engine.js';

// Landscape touch layout (PUBG-mobile style): floating joystick on the left half,
// drag-to-look on the right half, action buttons around the right thumb.
const R = 58; // joystick radius in px
// keep receiving moves after the finger leaves the element (may throw for synthetic/expired pointers)
const capture = e => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { } };

function Btn({ name, label, className = '', hold = false, size = 'h-14 w-14', onTap }) {
  const [down, setDown] = useState(false);
  const press = e => { e.preventDefault(); e.stopPropagation(); capture(e); setDown(true); onTap ? onTap() : touchButton(name, true); };
  const release = e => { e.preventDefault(); e.stopPropagation(); if (!down) return; setDown(false); if (hold || name === 'fire' || name === 'nade') touchButton(name, false); };
  return (
    <button
      onPointerDown={press} onPointerUp={release} onPointerCancel={release} onContextMenu={e => e.preventDefault()}
      className={`pointer-events-auto absolute flex select-none items-center justify-center rounded-full border-2 font-display font-bold text-white txt-shadow backdrop-blur-sm transition-transform ${size} ${down ? 'scale-90 border-gold bg-white/35' : 'border-white/40 bg-black/35'} ${className}`}
      style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
    >{label}</button>
  );
}

export default function MobileControls({ ui }) {
  const [joy, setJoy] = useState(null); // {bx, by, kx, ky}
  const joyId = useRef(null), lookId = useRef(null), lookLast = useRef(null);

  const onJoyDown = e => {
    if (joyId.current !== null) return;
    e.preventDefault(); joyId.current = e.pointerId; capture(e);
    setJoy({ bx: e.clientX, by: e.clientY, kx: 0, ky: 0 });
  };
  const onJoyMove = e => {
    if (e.pointerId !== joyId.current || !joy) return;
    let dx = e.clientX - joy.bx, dy = e.clientY - joy.by; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    setJoy({ ...joy, kx: dx, ky: dy });
    touchMove(dx / R, -dy / R);
  };
  const onJoyUp = e => { if (e.pointerId !== joyId.current) return; joyId.current = null; setJoy(null); touchMove(0, 0); };

  const onLookDown = e => { if (lookId.current !== null) return; e.preventDefault(); lookId.current = e.pointerId; capture(e); lookLast.current = [e.clientX, e.clientY]; };
  const onLookMove = e => {
    if (e.pointerId !== lookId.current) return;
    const [lx, ly] = lookLast.current; touchLook(e.clientX - lx, e.clientY - ly); lookLast.current = [e.clientX, e.clientY];
  };
  const onLookUp = e => { if (e.pointerId === lookId.current) lookId.current = null; };

  const ground = ui.phase === 'ground', air = ui.phase === 'plane' || ui.phase === 'fall';
  return (
    <div className="pointer-events-none absolute inset-0 z-20" style={{ touchAction: 'none' }}>
      {/* left half: floating joystick */}
      <div className="pointer-events-auto absolute bottom-0 left-0 top-[18%] w-1/2" onPointerDown={onJoyDown} onPointerMove={onJoyMove} onPointerUp={onJoyUp} onPointerCancel={onJoyUp} style={{ touchAction: 'none' }}>
        {!joy && <div className="absolute bottom-[14%] left-[9%] h-32 w-32 rounded-full border-2 border-white/25 bg-white/5" />}
        {joy && (
          <div className="absolute rounded-full border-2 border-white/40 bg-black/25" style={{ left: joy.bx - R, top: joy.by - R, width: R * 2, height: R * 2 }}>
            <div className={`absolute h-14 w-14 rounded-full ${Math.hypot(joy.kx, joy.ky) > R * .95 ? 'bg-gold/80' : 'bg-white/60'}`} style={{ left: R - 28 + joy.kx, top: R - 28 + joy.ky }} />
          </div>
        )}
      </div>
      {/* right half: look */}
      <div className="pointer-events-auto absolute bottom-0 right-0 top-[18%] w-1/2" onPointerDown={onLookDown} onPointerMove={onLookMove} onPointerUp={onLookUp} onPointerCancel={onLookUp} style={{ touchAction: 'none' }} />

      {/* buttons (right thumb cluster) */}
      {ground && <>
        <Btn name="fire" label="🔥" size="h-20 w-20 text-3xl" className="bottom-[16%] right-[6%] border-red-400/70" />
        <Btn name="fire" label="🔥" size="h-14 w-14 text-xl" className="left-[4%] top-[38%] border-red-400/60" />
        <Btn name="ads" label={ui.ads ? '◎' : '⌖'} size="h-14 w-14 text-2xl" className="bottom-[38%] right-[4%]" />
        <Btn name="jump" label="⤒" className="bottom-[6%] right-[20%] text-2xl" />
        <Btn name="reload" label="⟳" className="bottom-[30%] right-[18%] text-2xl" />
        <Btn name="nade" label="💣" className={`bottom-[48%] right-[14%] text-xl ${ui.grenades ? '' : 'opacity-40'}`} />
        <Btn name="scope" label={(ui.scope || 'x1').toUpperCase()} size="h-11 w-11 text-xs" className="bottom-[56%] right-[3%]" />
        <Btn name="heal" label="✚" size="h-12 w-12 text-xl" className="bottom-[4%] right-[34%] border-emerald-400/70 text-emerald-300" />
        {[0, 1, 2].map(i => ui.slots && ui.slots[i] && <Btn key={i} name={'slot' + i} label={i + 1} size="h-10 w-16 rounded-lg text-sm" className={`bottom-[3%] ${['left-[38%]', 'left-[46%]', 'left-[54%]'][i]} ${i === ui.cur ? 'border-gold' : ''}`} onTap={() => touchButton('slot' + i, true)} />)}
        {ui.prompt && <Btn name="pickup" label="NHẶT" size="h-14 w-24 rounded-xl text-sm" className="left-1/2 top-[66%] -translate-x-1/2 border-gold bg-gold/30" />}
      </>}
      {air && <Btn name="jump" label={ui.phase === 'plane' ? 'NHẢY' : 'MỞ DÙ'} size="h-20 w-20 text-sm" className="bottom-[16%] right-[6%] border-gold" />}
      <Btn name="vehicle" label="🚗" size="h-11 w-11 text-lg" className="bottom-[66%] right-[16%]" />
      <Btn name="map" label="🗺" size="h-11 w-11 text-lg" className="right-[28%] top-[3%]" />
    </div>
  );
}
