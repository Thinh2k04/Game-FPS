import React, { useState, useEffect, useRef } from 'react';

export default function SpaceShooterGame({ onClose }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(100);
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 460;
    canvas.height = 650;

    let ship = { x: 230, y: 550, size: 20, speed: 6 };
    let lasers = [];
    let aliens = [];
    let stars = [];
    let localScore = 0;
    let localHp = 100;
    let keys = {};
    let animId;
    let spawnTimer = 0;

    for (let i = 0; i < 50; i++) {
      stars.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, s: Math.random() * 2 + 1 });
    }

    const handleKey = (e) => { keys[e.key] = true; };
    const handleKeyUp = (e) => { keys[e.key] = false; };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKeyUp);

    const shoot = () => {
      lasers.push({ x: ship.x - 8, y: ship.y - 15 }, { x: ship.x + 8, y: ship.y - 15 });
    };

    let shootDelay = 0;

    const loop = () => {
      // 1. Controls
      if (keys['ArrowLeft'] || keys['a'] || keys['A']) ship.x -= ship.speed;
      if (keys['ArrowRight'] || keys['d'] || keys['D']) ship.x += ship.speed;
      if (keys['ArrowUp'] || keys['w'] || keys['W']) ship.y -= ship.speed;
      if (keys['ArrowDown'] || keys['s'] || keys['S']) ship.y += ship.speed;

      ship.x = Math.max(25, Math.min(canvas.width - 25, ship.x));
      ship.y = Math.max(40, Math.min(canvas.height - 40, ship.y));

      shootDelay++;
      if ((keys[' '] || true) && shootDelay % 12 === 0) {
        shoot();
      }

      // 2. Stars
      stars.forEach(st => {
        st.y += 3;
        if (st.y > canvas.height) st.y = 0;
      });

      // 3. Aliens Spawn
      spawnTimer++;
      if (spawnTimer % 45 === 0 && aliens.length < 9) {
        aliens.push({
          x: Math.random() * (canvas.width - 60) + 30,
          y: -30,
          vy: Math.random() * 2.5 + 2,
          hp: 2,
          color: ['#ec4899', '#a855f7', '#06b6d4'][Math.floor(Math.random() * 3)]
        });
      }

      // 4. Move Lasers
      lasers.forEach(l => { l.y -= 9; });
      lasers = lasers.filter(l => l.y > -10);

      // 5. Move Aliens & Collision
      aliens.forEach(a => {
        a.y += a.vy;

        // Va chạm tàu
        if (Math.hypot(ship.x - a.x, ship.y - a.y) < 28) {
          localHp -= 20;
          setHp(Math.max(0, localHp));
          a.y = canvas.height + 50;
          if (localHp <= 0) setGameOver(true);
        }
      });

      // Bắn trúng alien
      lasers.forEach(l => {
        aliens.forEach(a => {
          if (Math.hypot(l.x - a.x, l.y - a.y) < 22) {
            a.hp -= 1;
            l.y = -999;
            if (a.hp <= 0) {
              a.y = canvas.height + 50;
              localScore += 50;
              setScore(localScore);
            }
          }
        });
      });

      aliens = aliens.filter(a => a.y < canvas.height + 30);

      // ================= DRAW =================
      ctx.fillStyle = '#050711';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stars
      ctx.fillStyle = '#ffffff';
      stars.forEach(st => ctx.fillRect(st.x, st.y, st.s, st.s));

      // Lasers
      ctx.fillStyle = '#00f2fe';
      ctx.shadowColor = '#00f2fe';
      ctx.shadowBlur = 8;
      lasers.forEach(l => ctx.fillRect(l.x - 2, l.y, 4, 12));
      ctx.shadowBlur = 0;

      // Aliens
      aliens.forEach(a => {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(a.x - 4, a.y - 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(a.x + 4, a.y - 2, 3, 0, Math.PI * 2); ctx.fill();
      });

      // Spaceship
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(18, 16);
      ctx.lineTo(0, 10);
      ctx.lineTo(-18, 16);
      ctx.closePath();
      ctx.fill();
      // Lửa đuôi tàu
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 24 + Math.random() * 8);
      ctx.lineTo(6, 12);
      ctx.fill();
      ctx.restore();

      if (localHp > 0) animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white font-sans select-none overflow-hidden">
      <div className="px-6 py-3 flex items-center justify-between border-b border-cyan-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">✕</button>
          <h2 className="font-black text-sm text-cyan-400">🚀 CHIẾN CƠ KHÔNG GIAN: GALAXY SHOOTER</h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-rose-400 font-bold font-mono">HP: {hp}%</span>
          <span className="text-xs px-3 py-1 rounded-xl bg-slate-800 text-cyan-300 font-mono font-bold">Điểm: {score}</span>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative rounded-3xl overflow-hidden border-2 border-cyan-500/40 shadow-2xl">
          <canvas ref={canvasRef} className="block" />
          {gameOver && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 animate-fade-in">
              <h3 className="font-black text-2xl text-rose-500">CHIẾN CƠ BỊ BẮN HẠ!</h3>
              <p className="text-xs text-slate-300 mt-1">Điểm tiêu diệt quái vật: <b className="text-cyan-400 font-mono">{score}</b></p>
              <button onClick={() => { setGameOver(false); setHp(100); setScore(0); }} className="mt-4 px-6 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs">Bay Lại Trận Mới</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

