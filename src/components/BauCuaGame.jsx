import React, { useState, useEffect } from 'react';
import { socket, authState } from '../network.js';

const ITEMS = [
  { id: 'bau', name: 'Bầu', icon: '🍐', color: 'from-amber-600 to-yellow-500' },
  { id: 'cua', name: 'Cua', icon: '🦀', color: 'from-rose-600 to-red-500' },
  { id: 'tom', name: 'Tôm', icon: '🦐', color: 'from-orange-600 to-amber-500' },
  { id: 'ca', name: 'Cá', icon: '🐟', color: 'from-cyan-600 to-blue-500' },
  { id: 'ga', name: 'Gà', icon: '🐓', color: 'from-emerald-600 to-teal-500' },
  { id: 'nai', name: 'Nai', icon: '🦌', color: 'from-purple-600 to-indigo-500' }
];

export default function BauCuaGame({ onClose }) {
  const [bets, setBets] = useState({ bau: 0, cua: 0, tom: 0, ca: 0, ga: 0, nai: 0 });
  const [selectedChip, setSelectedChip] = useState(100);
  const [isShaking, setIsShaking] = useState(false);
  const [dices, setDices] = useState([ITEMS[0], ITEMS[1], ITEMS[2]]);
  const [bowlOpen, setBowlOpen] = useState(true);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);

  const user = authState.user || { id: 1, nickname: 'ChiếnBinh', coins: 1500 };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const handlePlaceBet = (itemId) => {
    if (isShaking || !bowlOpen) return;
    if (totalBet + selectedChip > (user.coins || 1500)) {
      showToast('⚠️ Bạn không đủ Xu để đặt thêm!');
      return;
    }
    setBets(prev => ({
      ...prev,
      [itemId]: prev[itemId] + selectedChip
    }));
  };

  const handleClearBets = () => {
    if (isShaking || !bowlOpen) return;
    setBets({ bau: 0, cua: 0, tom: 0, ca: 0, ga: 0, nai: 0 });
  };

  const handleShake = () => {
    if (isShaking) return;
    setBowlOpen(false);
    setIsShaking(true);

    setTimeout(() => {
      setIsShaking(false);
      // Kết quả xúc xắc ngẫu nhiên
      const d1 = ITEMS[Math.floor(Math.random() * 6)];
      const d2 = ITEMS[Math.floor(Math.random() * 6)];
      const d3 = ITEMS[Math.floor(Math.random() * 6)];
      setDices([d1, d2, d3]);
      setHistory(prev => [[d1.icon, d2.icon, d3.icon], ...prev.slice(0, 7)]);

      // Mở bát sau 1.5s
      setTimeout(() => {
        setBowlOpen(true);

        // Tính tiền thắng cược
        let winAmount = 0;
        let returnCapital = 0;

        const results = [d1.id, d2.id, d3.id];
        Object.entries(bets).forEach(([id, bet]) => {
          if (bet > 0) {
            const count = results.filter(r => r === id).length;
            if (count > 0) {
              winAmount += bet * count;
              returnCapital += bet;
            }
          }
        });

        const net = winAmount - (totalBet - returnCapital);
        if (totalBet > 0) {
          if (net > 0) {
            user.coins = (user.coins || 1500) + net;
            showToast(`🎉 CHÚC MỪNG! Bạn trúng cược và nhận được +${net.toLocaleString()} Xu!`);
          } else if (net === 0) {
            showToast('Hòa vốn! Lấy lại tiền cược.');
          } else {
            user.coins = Math.max(0, (user.coins || 1500) - totalBet);
            showToast(`Rất tiếc! Bạn bị thua -${totalBet.toLocaleString()} Xu.`);
          }
        }
      }, 1200);
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#1a0f06] text-white font-sans select-none overflow-hidden"
         style={{ background: 'radial-gradient(circle at 50% 40%, #3b1d0c 0%, #1c0c05 60%, #0a0301 100%)' }}>
      
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-amber-500/20 bg-black/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-amber-300 flex items-center gap-1.5">
              <span>🎲</span> BẦU CUA TÔM CÁ 3D ONLINE
              <span className="px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-400 text-[10px] border border-amber-500/40 font-mono">
                ĐỒNG BỘ XU THẬT
              </span>
            </h2>
            <div className="text-[11px] text-amber-200">Đặt cược cửa trúng x1, x2, x3 số tiền cược</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/50 border border-amber-500/40">
            <span className="text-amber-400 text-xs">💰</span>
            <span className="text-xs font-black text-amber-300 font-mono">{(user.coins || 1500).toLocaleString()} Xu</span>
          </div>
          <span className="text-xs font-bold text-white bg-amber-950/80 px-2.5 py-1 rounded-lg border border-amber-500/40">
            {user.nickname}
          </span>
        </div>
      </div>

      {/* Main Game Area */}
      <div className="flex-1 flex flex-col items-center justify-around p-4 max-w-4xl mx-auto w-full">
        
        {/* Đĩa & Bát Lắc Bầu Cua */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative w-56 h-56 rounded-full bg-gradient-to-b from-amber-700 via-amber-900 to-black p-3 shadow-2xl border-4 border-amber-500/40 flex items-center justify-center">
            {/* Đĩa bạc */}
            <div className="w-full h-full rounded-full bg-[#181109] border-2 border-amber-500/60 shadow-inner flex items-center justify-center gap-3">
              {bowlOpen ? (
                dices.map((d, i) => (
                  <div key={i} className="w-12 h-12 rounded-xl bg-white shadow-xl flex items-center justify-center text-3xl border border-slate-300 animate-fade-in">
                    {d.icon}
                  </div>
                ))
              ) : (
                <div className={`text-4xl ${isShaking ? 'animate-bounce' : ''}`}>
                  🏮
                </div>
              )}
            </div>

            {/* Bát úp lên khi đang lắc */}
            {!bowlOpen && (
              <div className={`absolute inset-2 rounded-full bg-gradient-to-tr from-amber-600 via-yellow-500 to-amber-700 border-4 border-amber-400 shadow-2xl flex flex-col items-center justify-center ${
                isShaking ? 'animate-[spin_0.3s_linear_infinite]' : ''
              }`}>
                <div className="text-4xl">🏺</div>
                <span className="text-[10px] font-black tracking-widest text-slate-950 uppercase mt-1">ĐANG LẮC</span>
              </div>
            )}
          </div>

          {/* Nút Lắc Bát */}
          <div className="mt-4 flex items-center gap-3">
            <button 
              onClick={handleShake}
              disabled={isShaking || !bowlOpen}
              className="px-8 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs shadow-xl shadow-amber-500/30 disabled:opacity-50 transition active:scale-95">
              {isShaking ? 'ĐANG LẮC...' : '🎲 LẮC BẦU CUA'}
            </button>
            {totalBet > 0 && bowlOpen && (
              <button 
                onClick={handleClearBets}
                className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 text-rose-300 font-bold text-xs border border-rose-500/40 transition">
                Hủy Cược
              </button>
            )}
          </div>
        </div>

        {/* Bàn Đặt Cược 6 Cửa (Bầu - Cua - Tôm - Cá - Gà - Nai) */}
        <div className="w-full">
          <div className="grid grid-cols-3 gap-3">
            {ITEMS.map((item) => {
              const currentBet = bets[item.id];
              return (
                <div 
                  key={item.id}
                  onClick={() => handlePlaceBet(item.id)}
                  className={`relative p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col items-center justify-center shadow-lg active:scale-95 ${
                    currentBet > 0 
                      ? 'border-amber-400 bg-amber-950/40 shadow-amber-500/20 ring-1 ring-amber-400' 
                      : 'border-amber-500/20 bg-black/40 hover:border-amber-400/50'
                  }`}>
                  <div className="text-4xl mb-1">{item.icon}</div>
                  <div className="font-black text-xs text-white">{item.name}</div>
                  
                  {/* Số tiền đã cược */}
                  <div className={`mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    currentBet > 0 ? 'bg-amber-400 text-slate-950' : 'bg-black/50 text-slate-400'
                  }`}>
                    {currentBet > 0 ? `${currentBet.toLocaleString()} Xu` : 'Đặt cược'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Thanh chọn mệnh giá Chip cược */}
        <div className="flex items-center justify-between w-full p-3 rounded-2xl bg-black/50 border border-amber-500/20">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-amber-200">Chọn Chip:</span>
            {[100, 200, 500, 1000].map((chip) => (
              <button
                key={chip}
                onClick={() => setSelectedChip(chip)}
                className={`px-3 py-1 rounded-xl text-xs font-mono font-black transition border ${
                  selectedChip === chip 
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/30' 
                    : 'bg-black/60 text-amber-300 border-amber-500/30 hover:bg-black/80'
                }`}>
                {chip} Xu
              </button>
            ))}
          </div>

          <div className="text-right">
            <span className="text-[10px] text-slate-400">Tổng cược:</span>
            <div className="text-sm font-black text-amber-400 font-mono">{totalBet.toLocaleString()} Xu</div>
          </div>
        </div>

      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-black/90 border border-amber-400 text-amber-200 text-xs font-bold shadow-2xl animate-bounce">
          {toast}
        </div>
      )}

    </div>
  );
}

