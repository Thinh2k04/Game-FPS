import React, { useState, useEffect } from 'react';

export default function Game2048({ onClose }) {
  const [grid, setGrid] = useState(() => initGrid());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(localStorage.getItem('2048_best') || 0));

  function initGrid() {
    const b = Array(4).fill(null).map(() => Array(4).fill(0));
    addRandom(b);
    addRandom(b);
    return b;
  }

  function addRandom(b) {
    const empty = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (b[r][c] === 0) empty.push([r, c]);
      }
    }
    if (empty.length > 0) {
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      b[r][c] = Math.random() < 0.9 ? 2 : 4;
    }
  }

  const slideRow = (row) => {
    let arr = row.filter(val => val !== 0);
    let pts = 0;
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) {
        arr[i] *= 2;
        pts += arr[i];
        arr[i + 1] = 0;
      }
    }
    arr = arr.filter(val => val !== 0);
    while (arr.length < 4) arr.push(0);
    return { row: arr, pts };
  };

  const move = (dir) => {
    let b = grid.map(r => [...r]);
    let earned = 0;

    if (dir === 'left') {
      for (let r = 0; r < 4; r++) {
        const res = slideRow(b[r]);
        b[r] = res.row;
        earned += res.pts;
      }
    } else if (dir === 'right') {
      for (let r = 0; r < 4; r++) {
        const res = slideRow(b[r].reverse());
        b[r] = res.row.reverse();
        earned += res.pts;
      }
    } else if (dir === 'up') {
      for (let c = 0; c < 4; c++) {
        const col = [b[0][c], b[1][c], b[2][c], b[3][c]];
        const res = slideRow(col);
        for (let r = 0; r < 4; r++) b[r][c] = res.row[r];
        earned += res.pts;
      }
    } else if (dir === 'down') {
      for (let c = 0; c < 4; c++) {
        const col = [b[3][c], b[2][c], b[1][c], b[0][c]];
        const res = slideRow(col);
        for (let r = 0; r < 4; r++) b[r][c] = res.row[3 - r];
        earned += res.pts;
      }
    }

    addRandom(b);
    setGrid(b);
    setScore(prev => {
      const next = prev + earned;
      if (next > bestScore) {
        setBestScore(next);
        localStorage.setItem('2048_best', String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move('left');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move('right');
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move('up');
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move('down');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [grid, bestScore]);

  const tileColor = (val) => {
    switch (val) {
      case 2: return 'bg-slate-700 text-white';
      case 4: return 'bg-amber-800 text-amber-100';
      case 8: return 'bg-amber-600 text-white';
      case 16: return 'bg-orange-600 text-white';
      case 32: return 'bg-rose-600 text-white font-black';
      case 64: return 'bg-red-600 text-white font-black';
      case 128: return 'bg-yellow-500 text-slate-950 font-black shadow-lg shadow-yellow-500/40';
      case 256: return 'bg-yellow-400 text-slate-950 font-black shadow-lg shadow-yellow-400/50';
      case 512: return 'bg-cyan-500 text-slate-950 font-black shadow-lg shadow-cyan-400/50';
      case 1024: return 'bg-purple-600 text-white font-black shadow-lg shadow-purple-500/50';
      case 2048: return 'bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 text-white font-black animate-pulse';
      default: return 'bg-slate-900/60 text-transparent';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0f19] text-white font-sans select-none overflow-hidden">
      <div className="px-6 py-3 flex items-center justify-between border-b border-amber-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">✕</button>
          <h2 className="font-black text-sm text-amber-400">🔢 TRÍ TUỆ 2048 CYBER EDITION</h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs px-3 py-1 rounded-xl bg-slate-800 text-amber-300 font-mono font-bold">Điểm: {score}</span>
          <span className="text-xs px-3 py-1 rounded-xl bg-slate-800 text-emerald-400 font-mono font-bold">Kỷ lục: {bestScore}</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="p-4 rounded-3xl bg-slate-800/90 border border-amber-500/30 shadow-2xl">
          <div className="grid grid-cols-4 gap-3 bg-slate-950/80 p-3 rounded-2xl">
            {grid.map((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl transition-all duration-150 ${tileColor(val)}`}>
                  {val > 0 ? val : ''}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Nút điều khiển di động */}
        <div className="grid grid-cols-3 gap-2 mt-4 max-w-[200px]">
          <div></div>
          <button onClick={() => move('up')} className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black">▲</button>
          <div></div>
          <button onClick={() => move('left')} className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black">◀</button>
          <button onClick={() => move('down')} className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black">▼</button>
          <button onClick={() => move('right')} className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black">▶</button>
        </div>
      </div>
    </div>
  );
}

