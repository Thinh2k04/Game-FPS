import React, { useRef, useState, useEffect } from 'react';
import { touchMove, touchLook, touchButton } from '../game/engine.js';
import { getSavedLayout } from './MobileCustomizer.jsx';

const capture = (e) => {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch (_) {}
};

function TacticalBtn({ item, active = false, hold = false, labelOverride, onTap }) {
  const [down, setDown] = useState(false);
  if (!item) return null;

  const press = (e) => {
    e.preventDefault();
    e.stopPropagation();
    capture(e);
    setDown(true);
    onTap ? onTap() : touchButton(item.id, true);
  };

  const release = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!down) return;
    setDown(false);
    if (hold || item.id === 'fire' || item.id === 'fireLeft' || item.id === 'nade') {
      touchButton(item.id, false);
    }
  };

  const sz = item.size || 56;
  const op = (item.opacity ?? 85) / 100;

  // Custom colors for modern tactical military styling
  let borderBg = 'border-white/35 bg-black/45 text-white';
  if (item.color === 'red') {
    borderBg = down ? 'border-red-400 bg-red-600/70 text-white' : 'border-red-400/80 bg-red-950/50 text-red-100';
  } else if (item.color === 'blue') {
    borderBg = active || down ? 'border-sky-300 bg-sky-500/70 text-white' : 'border-sky-400/80 bg-sky-950/50 text-sky-100';
  } else if (item.color === 'green') {
    borderBg = down ? 'border-emerald-300 bg-emerald-600/70 text-white' : 'border-emerald-400/80 bg-emerald-950/50 text-emerald-100';
  } else if (item.color === 'amber') {
    borderBg = down ? 'border-amber-300 bg-amber-500/70 text-white' : 'border-amber-400/80 bg-amber-950/50 text-amber-100';
  } else if (active || down) {
    borderBg = 'border-yellow-400 bg-yellow-400/35 text-white';
  }

  return (
    <button
      type="button"
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        left: `${item.x}%`,
        top: `${item.y}%`,
        transform: 'translate(-50%, -50%)',
        width: `${sz}px`,
        height: `${sz}px`,
        opacity: op,
        touchAction: 'none',
        WebkitTapHighlightColor: 'transparent'
      }}
      className={`pointer-events-auto absolute flex select-none flex-col items-center justify-center rounded-full border-2 font-display font-black txt-shadow backdrop-blur-md shadow-xl transition-transform active:scale-90 ${borderBg}`}
    >
      <span className="text-xl sm:text-2xl leading-none drop-shadow">{item.icon}</span>
      <span className="text-[9px] font-bold tracking-tight uppercase opacity-90 mt-0.5 leading-none">
        {labelOverride || item.label}
      </span>
    </button>
  );
}

export default function MobileControls({ ui, onOpenCustomizer }) {
  const [layout, setLayout] = useState(getSavedLayout);
  const [joy, setJoy] = useState(null); // {bx, by, kx, ky}
  const joyId = useRef(null), lookId = useRef(null), lookLast = useRef(null);

  useEffect(() => {
    const handleUpdate = () => setLayout(getSavedLayout());
    window.addEventListener('storage', handleUpdate);
    return () => window.removeEventListener('storage', handleUpdate);
  }, []);

  const R = (layout.joystick?.size || 120) / 2;

  const onJoyDown = (e) => {
    if (joyId.current !== null) return;
    e.preventDefault();
    joyId.current = e.pointerId;
    capture(e);
    setJoy({ bx: e.clientX, by: e.clientY, kx: 0, ky: 0 });
  };

  const onJoyMove = (e) => {
    if (e.pointerId !== joyId.current || !joy) return;
    let dx = e.clientX - joy.bx, dy = e.clientY - joy.by;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx *= R / l;
      dy *= R / l;
    }
    setJoy({ ...joy, kx: dx, ky: dy });
    touchMove(dx / R, -dy / R);
  };

  const onJoyUp = (e) => {
    if (e.pointerId !== joyId.current) return;
    joyId.current = null;
    setJoy(null);
    touchMove(0, 0);
  };

  const onLookDown = (e) => {
    if (lookId.current !== null) return;
    e.preventDefault();
    lookId.current = e.pointerId;
    capture(e);
    lookLast.current = [e.clientX, e.clientY];
  };

  const onLookMove = (e) => {
    if (e.pointerId !== lookId.current) return;
    const [lx, ly] = lookLast.current;
    touchLook(e.clientX - lx, e.clientY - ly);
    lookLast.current = [e.clientX, e.clientY];
  };

  const onLookUp = (e) => {
    if (e.pointerId === lookId.current) lookId.current = null;
  };

  const ground = ui.phase === 'ground', air = ui.phase === 'plane' || ui.phase === 'fall';
  const joyConf = layout.joystick || { x: 14, y: 76, size: 120, opacity: 75 };
  const slotsConf = layout.slots || { x: 50, y: 94, opacity: 90 };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden" style={{ touchAction: 'none' }}>
      {/* Top Mobile Setting Toggle Pill */}
      <div className="pointer-events-auto absolute top-3 left-3 z-30 flex items-center gap-2">
        <button
          onClick={onOpenCustomizer}
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-yellow-500/50 bg-black/60 backdrop-blur-md text-yellow-400 font-display text-xs font-black uppercase tracking-wider shadow-lg active:scale-95 transition"
        >
          <span>⚙️</span>
          <span>CHỈNH PHÍM</span>
        </button>
      </div>

      {/* Left half: Touch & Move Joystick Area */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 top-[18%] w-1/2"
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        style={{ touchAction: 'none' }}
      >
        {/* Static Base circle when not dragging */}
        {!joy && (
          <div
            style={{
              left: `${joyConf.x}%`,
              top: `${joyConf.y}%`,
              transform: 'translate(-50%, -50%)',
              width: `${joyConf.size}px`,
              height: `${joyConf.size}px`,
              opacity: (joyConf.opacity ?? 75) / 100
            }}
            className="absolute rounded-full border-2 border-white/30 bg-black/30 backdrop-blur-sm shadow-inner flex items-center justify-center"
          >
            <div className="w-10 h-10 rounded-full bg-white/20 border border-white/40" />
          </div>
        )}

        {/* Dynamic Joy Thumb when touch is active */}
        {joy && (
          <div
            className="absolute rounded-full border-2 border-yellow-400/60 bg-black/40 backdrop-blur-md shadow-2xl"
            style={{ left: joy.bx - R, top: joy.by - R, width: R * 2, height: R * 2 }}
          >
            <div
              className={`absolute h-14 w-14 rounded-full border-2 transition-colors ${
                Math.hypot(joy.kx, joy.ky) > R * 0.9
                  ? 'border-yellow-400 bg-yellow-400 text-black shadow-lg shadow-yellow-400/50'
                  : 'border-white/80 bg-white/70'
              }`}
              style={{ left: R - 28 + joy.kx, top: R - 28 + joy.ky }}
            />
          </div>
        )}
      </div>

      {/* Right half: Touch & Drag Look Rotation Area */}
      <div
        className="pointer-events-auto absolute bottom-0 right-0 top-[18%] w-1/2"
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        style={{ touchAction: 'none' }}
      />

      {/* Action Buttons for Mobile */}
      {ground && (
        <>
          {/* Main Fire button (Right thumb) */}
          <TacticalBtn item={layout.fire} hold />

          {/* Left Thumb secondary fire button (for 3/4 finger claw players) */}
          <TacticalBtn item={layout.fireLeft} hold />

          {/* ADS Scope In Button */}
          <TacticalBtn item={layout.ads} active={ui.ads} />

          {/* Jump Button */}
          <TacticalBtn item={layout.jump} />

          {/* Reload Button */}
          <TacticalBtn item={layout.reload} />

          {/* Grenade Button */}
          <TacticalBtn item={layout.nade} hold />

          {/* Scope Zoom level switcher */}
          <TacticalBtn item={layout.scope} labelOverride={ui.scope?.toUpperCase() || 'X1'} />

          {/* Stances: Crouch and Prone */}
          <TacticalBtn item={layout.crouch} active={ui.stance === 1} />
          <TacticalBtn item={layout.prone} active={ui.stance === 2} />

          {/* Heal / Medkit */}
          <TacticalBtn item={layout.heal} />

          {/* Drop weapon button */}
          <TacticalBtn item={layout.drop} />

          {/* Perspective View switcher */}
          <TacticalBtn item={layout.view} />

          {/* Quick Weapon Slots (PUBG Mobile Bottom Center) */}
          <div
            style={{
              left: `${slotsConf.x}%`,
              top: `${slotsConf.y}%`,
              transform: 'translate(-50%, -50%)',
              opacity: (slotsConf.opacity ?? 90) / 100
            }}
            className="pointer-events-auto absolute z-20 flex items-center gap-2"
          >
            {[0, 1, 2].map(
              (i) =>
                ui.slots &&
                ui.slots[i] && (
                  <button
                    key={i}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      touchButton('slot' + i, true);
                    }}
                    className={`flex items-center justify-center h-10 px-4 rounded-xl border-2 font-display text-xs font-black transition-transform active:scale-95 backdrop-blur-md shadow-lg ${
                      i === ui.cur
                        ? 'border-yellow-400 bg-yellow-400/35 text-white ring-2 ring-yellow-400/40 shadow-yellow-500/20'
                        : 'border-white/30 bg-black/70 text-white/80'
                    }`}
                  >
                    <span>{ui.slots[i].name}</span>
                    <span className="ml-1.5 opacity-60 font-mono text-[10px]">
                      {ui.slots[i].mag}/{ui.slots[i].res}
                    </span>
                  </button>
                )
            )}
          </div>

          {/* Action / Pickup prompt banner button */}
          {ui.prompt && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                touchButton('pickup', true);
              }}
              className="pointer-events-auto absolute left-1/2 top-[58%] -translate-x-1/2 flex items-center gap-2 px-6 py-2.5 rounded-2xl border-2 border-yellow-400 bg-yellow-400/90 text-black font-display font-black text-sm uppercase shadow-2xl shadow-yellow-500/50 active:scale-95 transition"
            >
              <span>✋ NHẶT</span>
              <span>{ui.prompt.name || ''}</span>
            </button>
          )}
        </>
      )}

      {/* Air Phase Buttons: Skydiving / Parachuting */}
      {air && (
        <TacticalBtn
          item={layout.jump}
          labelOverride={ui.phase === 'plane' ? 'NHẢY DÙ' : 'MỞ DÙ'}
          active
        />
      )}

      {/* Vehicle Action Button */}
      <TacticalBtn
        item={layout.vehicle}
        active={ui.carNear || ui.driving}
        labelOverride={ui.driving ? 'XUỐNG' : 'LÊN XE'}
      />

      {/* Map expand/collapse button */}
      <TacticalBtn item={layout.map} />
    </div>
  );
}
