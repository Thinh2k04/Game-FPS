import React, { useState, useEffect, useRef } from 'react';

export default function CarDriftGame({ onClose }) {
  const canvasRef = useRef(null);
  const [speed, setSpeed] = useState(0);
  const [distance, setDistance] = useState(0);
  const [health, setHealth] = useState(100);
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 460;
    canvas.height = 650;

    let car = { x: 230, y: 520, w: 42, h: 75, vx: 0 };
    let roadOffset = 0;
    let localSpeed = 0;
    let localDist = 0;
    let localHp = 100;
    let otherCars = [];
    let keys = {};
    let animId;

    const handleKeyDown = (e) => { keys[e.key] = true; };
    const handleKeyUp = (e) => { keys[e.key] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Spawn xe chướng ngại vật ngược chiều
    let spawnCounter = 0;

    const loop = () => {
      // 1. Controls & Physics
      if (keys['w'] || keys['W'] || keys['ArrowUp']) {
        localSpeed = Math.min(140, localSpeed + 1.2);
      } else {
        localSpeed = Math.max(0, localSpeed - 0.6);
      }

      if (keys['s'] || keys['S'] || keys['ArrowDown']) {
        localSpeed = Math.max(0, localSpeed - 2.5);
      }

      if (keys['a'] || keys['A'] || keys['ArrowLeft']) {
        car.x -= 5.5;
      }
      if (keys['d'] || keys['D'] || keys['ArrowRight']) {
        car.x += 5.5;
      }

      // Giới hạn trong làn đường nhựa
      car.x = Math.max(65, Math.min(canvas.width - 65 - car.w, car.x));

      roadOffset = (roadOffset + localSpeed * 0.18) % 60;
      localDist += Math.round(localSpeed * 0.05);
      setSpeed(Math.round(localSpeed));
      setDistance(localDist);

      // 2. Spawn NPC traffic
      spawnCounter++;
      if (spawnCounter > 75 && otherCars.length < 4 && localSpeed > 10) {
        spawnCounter = 0;
        const lanes = [95, 175, 255, 335];
        otherCars.push({
          x: lanes[Math.floor(Math.random() * lanes.length)],
          y: -90,
          w: 40,
          h: 70,
          speed: Math.random() * 2 + 3,
          color: ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'][Math.floor(Math.random() * 4)]
        });
      }

      // 3. Move NPC & Collision Check
      otherCars.forEach(npc => {
        npc.y += npc.speed + (localSpeed * 0.08);

        // Va chạm xe người chơi
        if (
          car.x < npc.x + npc.w &&
          car.x + car.w > npc.x &&
          car.y < npc.y + npc.h &&
          car.y + car.h > npc.y
        ) {
          localHp -= 20;
          setHealth(Math.max(0, localHp));
          localSpeed = 20; // Hãm tốc độ khi va chạm
          npc.y += 120; // Đẩy xe npc văng đi
          if (localHp <= 0) {
            setGameOver(true);
          }
        }
      });

      // Lọc xe đã đi qua
      otherCars = otherCars.filter(c => c.y < canvas.height + 100);

      // ================= DRAWING =================
      ctx.fillStyle = '#1e293b'; // Lề đường cỏ đêm
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Mặt đường nhựa đen
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(50, 0, canvas.width - 100, canvas.height);

      // Vạch kẻ đường viền trắng
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(50, 0, 4, canvas.height);
      ctx.fillRect(canvas.width - 54, 0, 4, canvas.height);

      // Vạch phân làn đứt đoạn màu vàng
      ctx.fillStyle = '#eab308';
      for (let y = -60 + roadOffset; y < canvas.height; y += 60) {
        ctx.fillRect(170, y, 4, 35);
        ctx.fillRect(290, y, 4, 35);
      }

      // Vẽ các xe chướng ngại vật (NPC)
      otherCars.forEach(npc => {
        ctx.fillStyle = npc.color;
        ctx.beginPath();
        ctx.roundRect(npc.x, npc.y, npc.w, npc.h, 8);
        ctx.fill();
        // Kính chắn gió
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(npc.x + 4, npc.y + 14, npc.w - 8, 12);
        // Đèn xe
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(npc.x + 4, npc.y + npc.h - 4, 8, 3);
        ctx.fillRect(npc.x + npc.w - 12, npc.y + npc.h - 4, 8, 3);
      });

      // Vẽ Siêu xe người chơi (Lamborghini Vàng Neon)
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.roundRect(car.x, car.y, car.w, car.h, 10);
      ctx.fill();
      // Kính xe thể thao
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(car.x + 5, car.y + 18, car.w - 10, 15);
      // Đèn pha trước
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(car.x + 4, car.y + 2, 8, 4);
      ctx.fillRect(car.x + car.w - 12, car.y + 2, 8, 4);
      // Đèn hậu sau
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(car.x + 4, car.y + car.h - 4, 8, 3);
      ctx.fillRect(car.x + car.w - 12, car.y + car.h - 4, 8, 3);

      if (localHp > 0) {
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white font-sans select-none overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-amber-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-amber-400 flex items-center gap-1.5">
              <span>🏎️</span> ĐUA XE TỐC ĐỘ: MIDNIGHT DRIFT 3D
            </h2>
            <div className="text-[11px] text-slate-400">Phím [W] hoặc [Mũi tên lên] để Tăng Tốc • [A, D] Lắc Làn Lạng Lách</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-cyan-400 font-black font-mono">Tốc độ: {speed} km/h</span>
          </div>
          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-amber-300 font-black font-mono">Quãng đường: {distance} m</span>
          </div>
          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-rose-400 font-black font-mono">Độ bền: {health}%</span>
          </div>
        </div>
      </div>

      {/* Main Canvas View */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative rounded-3xl overflow-hidden border-2 border-amber-500/40 shadow-2xl shadow-amber-500/10">
          <canvas ref={canvasRef} className="block" />

          {/* Game Over Screen */}
          {gameOver && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 animate-fade-in">
              <div className="text-4xl mb-2">💥</div>
              <h3 className="font-black text-2xl text-rose-500">XE BỊ TAI NẠN NẶNG!</h3>
              <p className="text-xs text-slate-300 mt-1">Quãng đường bạn đã hoàn thành: <b className="text-amber-400 text-sm font-mono">{distance} mét</b></p>
              <button 
                onClick={() => { setGameOver(false); setHealth(100); }}
                className="mt-5 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg transition">
                Chơi Lại Trận Mới
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

