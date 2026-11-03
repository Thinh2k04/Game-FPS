import React, { useState, useEffect, useRef } from 'react';

export default function Snake3DGame({ onClose }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(localStorage.getItem('snake_best') || 0));
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 500;
    canvas.height = 500;

    const GRID = 25;
    const CELL = canvas.width / GRID;

    let snake = [
      { x: 12, y: 12 },
      { x: 11, y: 12 },
      { x: 10, y: 12 }
    ];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let food = { x: 18, y: 12 };
    let localScore = 0;
    let gameInterval;

    const spawnFood = () => {
      food = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID)
      };
    };

    const handleKey = (e) => {
      if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && dir.y === 0) nextDir = { x: 0, y: -1 };
      if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && dir.y === 0) nextDir = { x: 0, y: 1 };
      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && dir.x === 0) nextDir = { x: -1, y: 0 };
      if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && dir.x === 0) nextDir = { x: 1, y: 0 };
    };
    window.addEventListener('keydown', handleKey);

    const update = () => {
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

      // Xuyên tường hoặc đâm tường
      if (head.x < 0) head.x = GRID - 1;
      if (head.x >= GRID) head.x = 0;
      if (head.y < 0) head.y = GRID - 1;
      if (head.y >= GRID) head.y = 0;

      // Tự cắn thân
      for (let segment of snake) {
        if (head.x === segment.x && head.y === segment.y) {
          setGameOver(true);
          clearInterval(gameInterval);
          return;
        }
      }

      snake.unshift(head);

      // Ăn mồi
      if (head.x === food.x && head.y === food.y) {
        localScore += 10;
        setScore(localScore);
        if (localScore > bestScore) {
          setBestScore(localScore);
          localStorage.setItem('snake_best', String(localScore));
        }
        spawnFood();
      } else {
        snake.pop();
      }

      // DRAW
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL); ctx.stroke();
      }

      // Vẽ Mồi Neon
      ctx.fillStyle = '#ec4899';
      ctx.shadowColor = '#ec4899';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Vẽ Rắn Cyber Neon
      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#00f2fe' : '#4facfe';
        ctx.beginPath();
        ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, 6);
        ctx.fill();
      });
    };

    gameInterval = setInterval(update, 110);

    return () => {
      clearInterval(gameInterval);
      window.removeEventListener('keydown', handleKey);
    };
  }, [bestScore]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white font-sans select-none overflow-hidden">
      <div className="px-6 py-3 flex items-center justify-between border-b border-cyan-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">✕</button>
          <h2 className="font-black text-sm text-cyan-400">🐍 RẮN SĂN MỒI CYBER NEON 3D</h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs px-3 py-1 rounded-xl bg-slate-800 text-cyan-300 font-mono font-bold">Điểm: {score}</span>
          <span className="text-xs px-3 py-1 rounded-xl bg-slate-800 text-amber-300 font-mono font-bold">Kỷ lục: {bestScore}</span>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative rounded-3xl overflow-hidden border-2 border-cyan-500/40 shadow-2xl">
          <canvas ref={canvasRef} className="block" />
          {gameOver && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 animate-fade-in">
              <h3 className="font-black text-2xl text-rose-500">GAME OVER!</h3>
              <p className="text-xs text-slate-300 mt-1">Điểm đạt được: <b className="text-cyan-400 font-mono">{score}</b></p>
              <button onClick={() => { setGameOver(false); setScore(0); }} className="mt-4 px-6 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs">Chơi Lại</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

