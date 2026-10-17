import React from 'react';
import { applySettings } from '../game/engine.js';
import { useUI } from '../useUI.js';

const Row = ({ label, children }) => <div className="flex items-center justify-between gap-6 py-2.5"><span className="font-display text-lg tracking-wide text-white/90">{label}</span>{children}</div>;
const Toggle = ({ on, onChange }) => (
  <button onClick={() => onChange(!on)} className={`relative h-6 w-12 rounded-full transition ${on ? 'bg-gold' : 'bg-white/20'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-0.5'}`} />
  </button>
);

export default function Settings({ onClose }) {
  const { settings: s } = useUI();
  const set = p => applySettings(p);
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="panel w-[460px] rounded-lg p-7" onClick={e => e.stopPropagation()}>
        <h2 className="mb-3 font-display text-3xl font-bold tracking-[.2em] text-gold">CÀI ĐẶT</h2>
        <Row label={`Độ nhạy chuột  ${s.sens.toFixed(1)}`}><input type="range" min="0.3" max="3" step="0.1" value={s.sens} onChange={e => set({ sens: +e.target.value })} className="w-44" /></Row>
        <Row label={`Góc nhìn (FOV)  ${s.fov}`}><input type="range" min="60" max="110" step="1" value={s.fov} onChange={e => set({ fov: +e.target.value })} className="w-44" /></Row>
        <Row label={`Âm lượng  ${Math.round(s.volume * 100)}%`}><input type="range" min="0" max="1.5" step="0.05" value={s.volume} onChange={e => set({ volume: +e.target.value })} className="w-44" /></Row>
        <Row label="Hiệu ứng Bloom"><Toggle on={s.bloom} onChange={v => set({ bloom: v })} /></Row>
        <Row label="Bóng đổ"><Toggle on={s.shadows} onChange={v => set({ shadows: v })} /></Row>
        <Row label="Chất lượng">
          <div className="flex gap-1">{[['low', 'Thấp'], ['med', 'Vừa'], ['high', 'Cao']].map(([k, n]) => (
            <button key={k} onClick={() => set({ quality: k })} className={`px-3 py-1 font-display font-bold ${s.quality === k ? 'bg-gold text-black' : 'bg-white/10 hover:bg-white/20'}`}>{n}</button>
          ))}</div>
        </Row>
        <div className="mt-5 text-center"><button className="btn-gold" onClick={onClose}>XONG</button></div>
      </div>
    </div>
  );
}
