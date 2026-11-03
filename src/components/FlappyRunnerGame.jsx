import React, { useState, useEffect, useRef } from 'react';

export default function FlappyRunnerGame({ onClose }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(localStorage.getItem('flappy_best') || 0));
  const [gameState, setGameState] = useState('start'); // start, playing, over

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 480;
    canvas.height = 640;

    let bird = { x: 90, y: 300, vy: 0, gravity: 0.38, jump: -6.5, radius: 16 };
    let pipes = [];
    let frame = 0;
    let localScore = 0;
    let animId;

    const spawnPipe = () => {
      const gap = 140;
      const topHeight = Math.floor(Math.random() * (canvas.height - gap - 160)) + 60;
      pipes.push({
        x: canvas.width,
        top: topHeight,
        bottom: canvas.height - topHeight - gap,
        passed: false
      });
    };

    const jump = () => {
      if (gameState !== 'playing') {
        setGameState('playing');
        bird.y = 300;
        bird.vy = bird.jump;
        pipes = [];
        localScore = 0;
        setScore(0);
      } else {
        bird.vy = bird.jump;
      }
    };

    const handleInput = (e) => {
      if (e.code === 'Space' || e.type === 'click') {
        jump();
      }
    };

    window.addEventListener('keydown', handleInput);
    canvas.addEventListener('click', handleInput);

    const loop = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Gradient background sky
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.7, '#38bdf8');
      grad.addColorStop(1, '#059669');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (gameState === 'playing') {
        frame++;
        if (frame % 95 === 0) spawnPipe();

        // Bird physics
        bird.vy += bird.gravity;
        bird.y += bird.vy;

        // Ground collision
        if (bird.y + bird.radius >= canvas.height - 30 || bird.y - bird.radius <= 0) {
          setGameState('over');
        }

        // Move pipes
        pipes.forEach(p => {
          p.x -= 3;

          // Check passed score
          if (!p.passed && p.x + 50 < bird.x) {
            p.passed = true;
            localScore++;
            setScore(localScore);
            if (localScore > bestScore) {
              setBestScore(localScore);
              localStorage.setItem('flappy_best', String(localScore));
            }
          }

          // Collision check
          if (bird.x + bird.radius > p.x && bird.x - bird.radius < p.x + 50) {
            if (bird.y - bird.radius < p.top || bird.y + bird.radius > canvas.height - p.bottom) {
              setGameState('over');
            }
          }
        });

        // Filter offscreen pipes
        pipes = pipes.filter(p => p.x + 60 > 0);
      }

      // Draw pipes
      pipes.forEach(p => {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(p.x, 0, 50, p.top);
        ctx.fillRect(p.x, canvas.height - p.bottom, 50, p.bottom);
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x, 0, 50, p.top);
        ctx.strokeRect(p.x, canvas.height - p.bottom, 50, p.bottom);
      });

      // Draw ground
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, canvas.height - 30, canvas.width, 30);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, canvas.height - 30, canvas.width, 6);

      // Draw Bird / Drone
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(Math.min(Math.PI / 4, Math.max(-Math.PI / 4, bird.vy * 0.08)));
      // Thân chim vàng
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.stroke();
      // Mắt
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(6, -4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath(); ctx.arc(8, -4, 2.5, 0, Math.PI * 2); ctx.fill();
      // Mỏ cam
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(12, 2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleInput);
      canvas.removeEventListener('click', handleInput);
    };
  }, [gameState, bestScore]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white font-sans select-none overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-sky-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-yellow-400 flex items-center gap-1.5">
              <span>🐥</span> FLAPPY RUNNER 3D - BAY VƯỢT CHƯỚNG NGẠI VẬT
            </h2>
            <div className="text-[11px] text-slate-400">Bấm [Space] hoặc Chạm màn hình để bay lên</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-yellow-400 font-black font-mono">Điểm: {score}</span>
          </div>
          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-emerald-400 font-black font-mono">Kỷ lục: {bestScore}</span>
          </div>
        </div>
      </div>

      {/* Main Canvas View */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative rounded-3xl overflow-hidden border-2 border-yellow-400/40 shadow-2xl shadow-yellow-500/10">
          <canvas ref={canvasRef} className="block cursor-pointer" />

          {/* Start Screen */}
          {gameState === 'start' && (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6">
              <div className="text-5xl mb-3 animate-bounce">🐥</div>
              <h3 className="font-black text-2xl text-yellow-400">FLAPPY RUNNER</h3>
              <p className="text-xs text-white/90 mt-1">Chạm vào màn hình hoặc bấm phím Cách để bay qua các ống cống!</p>
              <button className="mt-5 px-6 py-2.5 rounded-xl bg-yellow-400 text-black font-black text-xs shadow-lg animate-pulse">
                CHẠM ĐỂ BẮT ĐẦU CHƠI
              </button>
            </div>
          )}

          {/* Game Over Screen */}
          {gameState === 'over' && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 animate-fade-in">
              <div className="text-4xl mb-2">💥</div>
              <h3 className="font-black text-2xl text-rose-500">TRÒ CHƠI KẾT THÚC!</h3>
              <div className="mt-3 p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1 min-w-[180px]">
                <div className="text-xs text-slate-400">Điểm số: <b className="text-yellow-400 text-sm font-mono">{score}</b></div>
                <div className="text-xs text-slate-400">Kỷ lục: <b className="text-emerald-400 text-sm font-mono">{bestScore}</b></div>
              </div>
              <button 
                onClick={() => setGameState('start')}
                className="mt-5 px-6 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs shadow-lg transition">
                Chơi Lại Ngay
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

