import React, { useState, useEffect } from 'react';
import { authState } from '../network.js';

export default function TaiXiuGame({ onClose }) {
  const [betSide, setBetSide] = useState(null); // 'tai' (11-17) or 'xiu' (4-10)
  const [betAmount, setBetAmount] = useState(100);
  const [currentBet, setCurrentBet] = useState({ tai: 0, xiu: 0 });
  const [dices, setDices] = useState([3, 4, 5]);
  const [isShaking, setIsShaking] = useState(false);
  const [bowlOpen, setBowlOpen] = useState(true);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);

  const user = authState.user || { id: 1, nickname: 'ChiếnBinh', coins: 1500 };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const diceSum = dices.reduce((a, b) => a + b, 0);
  const resultSide = diceSum >= 11 ? 'TÀI' : 'XỈU';

  const handlePlaceBet = (side) => {
    if (isShaking || !bowlOpen) return;
    const totalCurrent = currentBet.tai + currentBet.xiu;
    if (totalCurrent + betAmount > (user.coins || 1500)) {
      showToast('⚠️ Bạn không đủ Xu để đặt thêm!');
      return;
    }
    setCurrentBet(prev => ({
      ...prev,
      [side]: prev[side] + betAmount
    }));
  };

  const handleShake = () => {
    if (isShaking) return;
    const totalBet = currentBet.tai + currentBet.xiu;
    if (totalBet === 0) {
      showToast('⚠️ Vui lòng đặt cược cửa TÀI hoặc XỈU trước khi lắc!');
      return;
    }

    setBowlOpen(false);
    setIsShaking(true);

    setTimeout(() => {
      setIsShaking(false);
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      setDices([d1, d2, d3]);
      const sum = d1 + d2 + d3;
      const winSide = sum >= 11 ? 'tai' : 'xiu';

      setTimeout(() => {
        setBowlOpen(true);
        setHistory(prev => [{ sum, side: sum >= 11 ? 'T' : 'X', dices: [d1, d2, d3] }, ...prev.slice(0, 9)]);

        const wonBet = currentBet[winSide];
        const lostBet = currentBet[winSide === 'tai' ? 'xiu' : 'tai'];

        if (wonBet > 0) {
          const profit = wonBet - lostBet;
          user.coins = (user.coins || 1500) + profit;
          showToast(`🎉 KẾT QUẢ: ${sum} điểm (${sum >= 11 ? 'TÀI' : 'XỈU'}). Bạn thắng +${wonBet.toLocaleString()} Xu!`);
        } else {
          user.coins = Math.max(0, (user.coins || 1500) - totalBet);
          showToast(`Rất tiếc! Kết quả: ${sum} điểm (${sum >= 11 ? 'TÀI' : 'XỈU'}). Bạn thua -${totalBet.toLocaleString()} Xu.`);
        }
        setCurrentBet({ tai: 0, xiu: 0 });
      }, 1200);
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#120707] text-white font-sans select-none overflow-hidden"
         style={{ background: 'radial-gradient(circle at 50% 40%, #3d1414 0%, #1a0808 60%, #080202 100%)' }}>
      
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-rose-500/20 bg-black/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-rose-400 flex items-center gap-1.5">
              <span>🎯</span> TÀI XỈU SICBO 3D ONLINE
              <span className="px-2 py-0.2 rounded-full bg-rose-500/20 text-rose-300 text-[10px] border border-rose-500/40 font-mono">
                CÂN CỬA 1:1
              </span>
            </h2>
            <div className="text-[11px] text-rose-200">Xỉu (4 - 10 điểm) • Tài (11 - 17 điểm)</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/50 border border-rose-500/40">
            <span className="text-amber-400 text-xs">💰</span>
            <span className="text-xs font-black text-amber-300 font-mono">{(user.coins || 1500).toLocaleString()} Xu</span>
          </div>
          <span className="text-xs font-bold text-white bg-rose-950/80 px-2.5 py-1 rounded-lg border border-rose-500/40">
            {user.nickname}
          </span>
        </div>
      </div>

      {/* Main Table */}
      <div className="flex-1 flex flex-col items-center justify-around p-4 max-w-4xl mx-auto w-full">
        
        {/* Lịch sử soi cầu */}
        <div className="flex items-center gap-1.5 p-2 rounded-2xl bg-black/40 border border-rose-500/20 overflow-x-auto max-w-full">
          <span className="text-[11px] text-slate-400 font-bold px-2 whitespace-nowrap">Soi Cầu:</span>
          {history.map((h, i) => (
            <span key={i} className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
              h.side === 'T' ? 'bg-rose-600 text-white shadow-md' : 'bg-slate-800 text-slate-300 border border-slate-600'
            }`}>
              {h.side}
            </span>
          ))}
        </div>

        {/* Đĩa Lắc & Xúc Xắc */}
        <div className="relative w-52 h-52 rounded-full bg-gradient-to-b from-rose-800 via-rose-950 to-black p-3 shadow-2xl border-4 border-rose-500/40 flex items-center justify-center">
          <div className="w-full h-full rounded-full bg-[#140606] border-2 border-rose-500/60 shadow-inner flex items-center justify-center gap-3">
            {bowlOpen ? (
              dices.map((d, i) => (
                <div key={i} className="w-11 h-11 rounded-xl bg-white shadow-xl flex items-center justify-center font-black text-2xl text-slate-950 border border-slate-300 animate-fade-in">
                  {d}
                </div>
              ))
            ) : (
              <div className={`text-4xl ${isShaking ? 'animate-bounce' : ''}`}>🎲</div>
            )}
          </div>

          {!bowlOpen && (
            <div className={`absolute inset-2 rounded-full bg-gradient-to-tr from-rose-600 via-red-500 to-rose-700 border-4 border-rose-400 shadow-2xl flex flex-col items-center justify-center ${
              isShaking ? 'animate-[spin_0.3s_linear_infinite]' : ''
            }`}>
              <div className="text-4xl">🏮</div>
              <span className="text-[10px] font-black tracking-widest text-white uppercase mt-1">ĐANG LẮC</span>
            </div>
          )}
        </div>

        {/* 2 Cửa Cược Lớn TÀI & XỈU */}
        <div className="grid grid-cols-2 gap-4 w-full max-w-lg">
          {/* Cửa XỈU */}
          <div 
            onClick={() => handlePlaceBet('xiu')}
            className={`p-6 rounded-3xl border-2 transition cursor-pointer flex flex-col items-center justify-center shadow-xl active:scale-95 ${
              currentBet.xiu > 0 
                ? 'border-blue-400 bg-blue-950/50 shadow-blue-500/30 ring-2 ring-blue-400' 
                : 'border-slate-800 bg-slate-900/60 hover:border-blue-400/50'
            }`}>
            <h3 className="text-3xl font-black text-blue-400 tracking-wider">XỈU</h3>
            <span className="text-xs text-slate-400 mt-1 font-bold">4 - 10 ĐIỂM (1 : 1)</span>
            <div className="mt-3 px-4 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-mono font-black border border-blue-500/30">
              {currentBet.xiu > 0 ? `${currentBet.xiu.toLocaleString()} Xu` : 'Đặt Cược'}
            </div>
          </div>

          {/* Cửa TÀI */}
          <div 
            onClick={() => handlePlaceBet('tai')}
            className={`p-6 rounded-3xl border-2 transition cursor-pointer flex flex-col items-center justify-center shadow-xl active:scale-95 ${
              currentBet.tai > 0 
                ? 'border-rose-500 bg-rose-950/50 shadow-rose-500/30 ring-2 ring-rose-500' 
                : 'border-slate-800 bg-slate-900/60 hover:border-rose-400/50'
            }`}>
            <h3 className="text-3xl font-black text-rose-500 tracking-wider">TÀI</h3>
            <span className="text-xs text-slate-400 mt-1 font-bold">11 - 17 ĐIỂM (1 : 1)</span>
            <div className="mt-3 px-4 py-1 rounded-full bg-rose-500/20 text-rose-300 text-xs font-mono font-black border border-rose-500/30">
              {currentBet.tai > 0 ? `${currentBet.tai.toLocaleString()} Xu` : 'Đặt Cược'}
            </div>
          </div>
        </div>

        {/* Thanh Chọn Chip & Nút Lắc */}
        <div className="flex items-center justify-between w-full max-w-lg p-3 rounded-2xl bg-black/60 border border-rose-500/30">
          <div className="flex items-center gap-1.5">
            {[100, 500, 1000].map((chip) => (
              <button
                key={chip}
                onClick={() => setBetAmount(chip)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-black transition border ${
                  betAmount === chip 
                    ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/40' 
                    : 'bg-slate-900 text-slate-300 border-slate-800'
                }`}>
                {chip}
              </button>
            ))}
          </div>

          <button 
            onClick={handleShake}
            disabled={isShaking || !bowlOpen}
            className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 active:scale-95 transition">
            {isShaking ? 'Đang Lắc...' : '🎲 MỞ BÁT'}
          </button>
        </div>

      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-black/90 border border-rose-400 text-rose-200 text-xs font-bold shadow-2xl animate-bounce">
          {toast}
        </div>
      )}
    </div>
  );
}

