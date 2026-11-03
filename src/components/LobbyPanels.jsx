import React, { useEffect, useState } from 'react';
import { weaponList } from '../game/engine.js';
import { fetchLeaderboard, fetchCareer, authState } from '../network.js';
import GunIcon from './GunIcon.jsx';

const TYPE_NAME = { pistol: 'Súng lục', smg: 'Tiểu liên', ar: 'Súng trường', shotgun: 'Shotgun', sniper: 'Bắn tỉa' };
const fmtTime = s => s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}p` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Shell({ title, children, right }) {
  return (
    <div className="flex max-h-full min-h-0 w-full max-w-5xl flex-col rounded-3xl border border-white/15 bg-zinc-900/85 p-5 shadow-2xl backdrop-blur-2xl">
      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
        <h2 className="font-display text-xl font-black tracking-widest text-yellow-400">{title}</h2>
        {right}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
    </div>
  );
}
const Bar = ({ v, max, col = 'bg-yellow-400' }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${col}`} style={{ width: `${Math.min(100, v / max * 100)}%` }} /></div>
);

export function Arsenal() {
  const list = weaponList();
  const maxDps = Math.max(...list.map(d => d.dmg * d.pellets / d.rate));
  return (
    <Shell title="KHO VŨ KHÍ" right={<span className="text-xs font-bold tracking-widest text-zinc-400">{list.length} VŨ KHÍ</span>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(d => (
          <div key={d.id} className="rounded-2xl border border-white/10 bg-zinc-950/60 p-4">
            <div className="flex items-center justify-between">
              <div><div className="font-display text-lg font-black text-white">{d.name}</div><div className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{TYPE_NAME[d.type] || d.type}</div></div>
              <GunIcon id={d.id} color="#ffd24a" className="h-8 w-20" />
            </div>
            <div className="mt-3 space-y-1.5 text-[11px] font-bold text-zinc-400">
              <div className="flex items-center gap-2"><span className="w-16">SÁT THƯƠNG</span><Bar v={d.dmg * d.pellets} max={110} /><span className="w-8 text-right text-white">{d.dmg * d.pellets}</span></div>
              <div className="flex items-center gap-2"><span className="w-16">TỐC ĐỘ</span><Bar v={1 / d.rate} max={22} col="bg-sky-400" /><span className="w-8 text-right text-white">{Math.round(60 / d.rate)}</span></div>
              <div className="flex items-center gap-2"><span className="w-16">DPS</span><Bar v={d.dmg * d.pellets / d.rate} max={maxDps} col="bg-red-400" /><span className="w-8 text-right text-white">{Math.round(d.dmg * d.pellets / d.rate)}</span></div>
              <div className="flex items-center gap-2"><span className="w-16">ỔN ĐỊNH</span><Bar v={0.09 - d.recoil} max={0.09} col="bg-emerald-400" /><span className="w-8 text-right text-white">{d.mag}v</span></div>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function Career() {
  const [data, setData] = useState(null), [err, setErr] = useState(null);
  useEffect(() => { if (authState.token) fetchCareer().then(setData).catch(e => setErr(e.message)); }, []);
  if (!authState.token) return <Shell title="THÀNH TÍCH"><div className="text-zinc-400">Đăng nhập để lưu thành tích.</div></Shell>;
  const u = data?.user;
  return (
    <Shell title="THÀNH TÍCH">
      {err && <div className="text-red-300">{err}</div>}
      {!data && !err && <div className="animate-pulse text-zinc-400">Đang tải...</div>}
      {u && <>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-2xl font-black text-black">{u.nickname[0]?.toUpperCase()}</div>
          <div className="flex-1">
            <div className="font-display text-xl font-black text-white">{u.nickname} <span className="ml-1 rounded bg-yellow-400 px-1.5 text-xs text-black">LV.{u.level}</span></div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-400"><Bar v={u.exp} max={data.nextLevelExp} col="bg-sky-400" /><span className="whitespace-nowrap">{u.exp}/{data.nextLevelExp} EXP</span></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['TRẬN', u.matches], ['TOP 1', u.wins], ['HẠ GỤC', u.kills], ['K/D', u.matches ? (u.kills / u.matches).toFixed(2) : '0'],
            ['TỈ LỆ THẮNG', u.matches ? Math.round(u.wins / u.matches * 100) + '%' : '0%'], ['HẠNG CAO NHẤT', data.best?.best_rank ? '#' + data.best.best_rank : '-'], ['HẠ GỤC NHIỀU NHẤT', data.best?.most_kills ?? 0], ['THỜI GIAN CHƠI', fmtTime(+data.best?.total_time || 0)]].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-white/10 bg-zinc-950/60 p-3 text-center"><div className="text-[10px] font-bold tracking-widest text-zinc-500">{k}</div><div className="font-display text-2xl font-black text-yellow-400">{v}</div></div>
          ))}
        </div>
        <h3 className="mb-2 mt-5 text-xs font-black tracking-widest text-zinc-400">TRẬN GẦN ĐÂY</h3>
        {!data.recent.length && <div className="text-sm text-zinc-500">Chưa có trận nào – vào trận đầu tiên thôi!</div>}
        <div className="space-y-1.5">
          {data.recent.map((m, i) => (
            <div key={i} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${m.won ? 'bg-yellow-400/15 text-yellow-300' : 'bg-zinc-950/60 text-zinc-300'}`}>
              <b className="w-12 font-display text-lg">#{m.rank}</b>
              <span className="w-20">☠ {m.kills} hạ gục</span>
              <span className="w-16 text-zinc-400">⏱ {fmtTime(m.survived)}</span>
              <span className="flex-1 text-right text-xs text-zinc-400">+{m.exp_gain} EXP · +{m.coin_gain} xu · {new Date(m.created_at).toLocaleDateString('vi-VN')}</span>
            </div>
          ))}
        </div>
      </>}
    </Shell>
  );
}

export function Leaderboard() {
  const [by, setBy] = useState('wins'), [rows, setRows] = useState(null), [err, setErr] = useState(null);
  useEffect(() => { setRows(null); fetchLeaderboard(by).then(setRows).catch(e => setErr(e.message)); }, [by]);
  const me = authState.user?.id;
  return (
    <Shell title="BẢNG XẾP HẠNG" right={
      <div className="flex gap-1 rounded-xl bg-zinc-950/70 p-1 text-xs font-black">
        {[['wins', 'TOP 1'], ['kills', 'HẠ GỤC'], ['level', 'CẤP ĐỘ']].map(([k, l]) => <button key={k} onClick={() => setBy(k)} className={`rounded-lg px-3 py-1.5 ${by === k ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'}`}>{l}</button>)}
      </div>}>
      {err && <div className="text-red-300">{err}</div>}
      {!rows && !err && <div className="animate-pulse text-zinc-400">Đang tải...</div>}
      {rows && !rows.length && <div className="text-zinc-500">Chưa có người chơi nào.</div>}
      {rows && rows.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] tracking-widest text-zinc-500"><tr><th className="py-1 pl-2">#</th><th>CHIẾN BINH</th><th className="text-right">CẤP</th><th className="text-right">TOP 1</th><th className="text-right">HẠ GỤC</th><th className="pr-2 text-right">K/D</th></tr></thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p.id} className={`border-t border-white/5 ${p.id === me ? 'bg-yellow-400/15' : ''}`}>
                <td className="py-2 pl-2 font-display text-lg font-black">{i < 3 ? ['🥇', '🥈', '🥉'][i] : <span className="text-zinc-500">{i + 1}</span>}</td>
                <td className="font-bold text-white">{p.nickname}{p.id === me && <span className="ml-2 text-[10px] text-yellow-400">(BẠN)</span>}</td>
                <td className="text-right text-zinc-300">{p.level}</td>
                <td className="text-right font-bold text-yellow-400">{p.wins}</td>
                <td className="text-right text-zinc-300">{p.kills}</td>
                <td className="pr-2 text-right text-zinc-300">{p.kd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Shell>
  );
}
