import React, { useState } from 'react';
import { startMatch } from '../game/engine.js';
import Settings from './Settings.jsx';

const KEYS = [['W A S D', 'Di chuyển'], ['SHIFT', 'Chạy nước rút'], ['SPACE', 'Nhảy / mở dù'], ['E', 'Nhặt súng'], ['CHUỘT TRÁI', 'Bắn'], ['CHUỘT PHẢI', 'Ngắm'], ['R', 'Nạp đạn'], ['1 2 3', 'Đổi súng']];
const RAR = [['Thường', '#cfcfcf'], ['Hiếm', '#4cd964'], ['Tốt', '#3fa9ff'], ['Sử thi', '#b455ff'], ['Huyền thoại', '#ffb02e']];

export default function MainMenu() {
  const [cfg, setCfg] = useState(false);
  return (
    <div className="absolute inset-0 z-40 flex bg-gradient-to-r from-ink/95 via-ink/60 to-transparent">
      <div className="flex w-[560px] flex-col justify-center px-16">
        <div className="font-display text-sm font-bold tracking-[.5em] text-sky-300">BATTLE ROYALE · 20 NGƯỜI</div>
        <h1 className="font-display text-[88px] font-bold leading-[.9] text-gold" style={{ textShadow: '0 5px 0 #8a5a00, 0 0 40px rgba(255,200,60,.45)' }}>SCHOOL<br />ROYALE</h1>
        <p className="mt-4 max-w-sm text-white/80">Nhảy dù xuống ngôi trường, nhặt súng theo cột sáng, bắn hạ đối thủ và là người sống sót cuối cùng.</p>
        <div className="mt-9 flex flex-col items-start gap-3">
          <button className="btn-gold !px-14 !py-4 !text-2xl" onClick={startMatch}>▶ BẮT ĐẦU TRẬN</button>
          <button className="btn-ghost" onClick={() => setCfg(true)}>⚙ CÀI ĐẶT</button>
        </div>
      </div>
      <div className="ml-auto flex w-[380px] flex-col justify-center gap-4 px-10">
        <div className="panel rounded-lg p-5">
          <div className="mb-2 font-display text-lg font-bold tracking-[.3em] text-gold">ĐIỀU KHIỂN</div>
          {KEYS.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between py-1 text-sm"><kbd className="rounded bg-white px-2 py-0.5 font-display text-xs font-bold text-black shadow-[0_2px_0_#999]">{k}</kbd><span className="text-white/80">{d}</span></div>
          ))}
        </div>
        <div className="panel rounded-lg p-5">
          <div className="mb-2 font-display text-lg font-bold tracking-[.3em] text-gold">ĐỘ HIẾM VŨ KHÍ</div>
          <div className="flex flex-wrap gap-2">{RAR.map(([n, c]) => <span key={n} className="rounded-sm border px-2 py-0.5 font-display text-sm font-bold" style={{ color: c, borderColor: c }}>{n}</span>)}</div>
          <div className="mt-3 text-xs text-white/60">Mỗi cột sáng trên bản đồ là một khẩu súng. Nhặt hộp xanh để hồi máu, hộp vàng để lấy đạn.</div>
        </div>
      </div>
      {cfg && <Settings onClose={() => setCfg(false)} />}
    </div>
  );
}
