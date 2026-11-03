import React from 'react';
import { applySettings } from '../game/engine.js';
import { useUI } from '../useUI.js';

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between gap-6 py-2.5">
    <span className="font-display text-lg tracking-wide text-white/90">{label}</span>
    {children}
  </div>
);

const Toggle = ({ on, onChange }) => (
  <button
    onClick={() => onChange(!on)}
    className={`relative h-6 w-12 rounded-full transition ${on ? 'bg-gold' : 'bg-white/20'}`}
  >
    <span
      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
        on ? 'left-6' : 'left-0.5'
      }`}
    />
  </button>
);

export default function Settings({ onClose, onOpenCustomizer }) {
  const { settings: s } = useUI();
  const set = (p) => applySettings(p);

  return (
    <div
      className="absolute inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="panel w-[480px] rounded-2xl p-7 border border-yellow-500/30 bg-zinc-950/95 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
          <h2 className="font-display text-3xl font-bold tracking-[.2em] text-gold">CÀI ĐẶT HỆ THỐNG</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white font-bold text-lg">✕</button>
        </div>

        {/* Nút cài đặt tùy biến vị trí phím Mobile HUD */}
        {onOpenCustomizer && (
          <div className="mb-4 p-3 rounded-xl border border-yellow-500/40 bg-yellow-400/10 flex items-center justify-between">
            <div>
              <div className="text-xs font-black text-yellow-400 uppercase tracking-wider">
                BỐ CỤC PHÍM MOBILE
              </div>
              <div className="text-[11px] text-zinc-300">
                Tự do kéo thả, chỉnh to nhỏ, độ mờ các phím bắn, ngắm, di chuyển
              </div>
            </div>
            <button
              onClick={() => {
                onClose();
                onOpenCustomizer();
              }}
              className="px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider transition shadow-md shadow-yellow-500/30 active:scale-95"
            >
              CÀI ĐẶT
            </button>
          </div>
        )}

        <Row label={`Độ nhạy ngắm bắn  ${s.sens.toFixed(1)}`}>
          <input
            type="range"
            min="0.3"
            max="3"
            step="0.1"
            value={s.sens}
            onChange={(e) => set({ sens: +e.target.value })}
            className="w-44 accent-yellow-400"
          />
        </Row>
        <Row label={`Góc nhìn (FOV)  ${s.fov}`}>
          <input
            type="range"
            min="60"
            max="110"
            step="1"
            value={s.fov}
            onChange={(e) => set({ fov: +e.target.value })}
            className="w-44 accent-yellow-400"
          />
        </Row>
        <Row label={`Âm lượng trận đấu  ${Math.round(s.volume * 100)}%`}>
          <input
            type="range"
            min="0"
            max="1.5"
            step="0.05"
            value={s.volume}
            onChange={(e) => set({ volume: +e.target.value })}
            className="w-44 accent-yellow-400"
          />
        </Row>
        <Row label="Hiệu ứng tia sáng Bloom">
          <Toggle on={s.bloom} onChange={(v) => set({ bloom: v })} />
        </Row>
        <Row label="Đổ bóng thời gian thực">
          <Toggle on={s.shadows} onChange={(v) => set({ shadows: v })} />
        </Row>
        <Row label="Đồ họa">
          <div className="flex gap-1.5">
            {[
              ['low', 'Thấp (Mượt)'],
              ['med', 'Vừa'],
              ['high', 'Cao (Đẹp)']
            ].map(([k, n]) => (
              <button
                key={k}
                onClick={() => set({ quality: k })}
                className={`px-3 py-1 font-display font-bold text-xs rounded transition ${
                  s.quality === k ? 'bg-gold text-black shadow-md' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </Row>
        <div className="mt-6 text-center">
          <button className="btn-gold !px-12" onClick={onClose}>
            XONG
          </button>
        </div>
      </div>
    </div>
  );
}
