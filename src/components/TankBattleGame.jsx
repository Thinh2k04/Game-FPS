import React, { useState, useEffect, useRef } from 'react';
import { authState } from '../network.js';

export default function TankBattleGame({ onClose }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(100);
  const [gameOver, setGameOver] = useState(false);
  const [wave, setWave] = useState(1);

  const user = authState.user || { nickname: 'ChiếnBinh', coins: 1500 };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 800;
    canvas.height = 550;

    // Game state
    const player = {
      x: 400,
      y: 450,
      size: 28,
      speed: 4,
      angle: -Math.PI / 2,
      hp: 100
    };

    const keys = {};
    let bullets = [];
    let enemies = [];
    let obstacles = [];
    let animationId;
    let localScore = 0;
    let enemySpawnCounter = 0;

    // Tạo chướng ngại vật gạch vỡ
    for (let i = 0; i < 18; i++) {
      obstacles.push({
        x: 100 + (i % 6) * 110,
        y: 120 + Math.floor(i / 6) * 90,
        w: 45,
        h: 45,
        hp: 3
      });
    }

    const handleKeyDown = (e) => { keys[e.key] = true; };
    const handleKeyUp = (e) => { keys[e.key] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Bắn đạn
    const handleShoot = () => {
      bullets.push({
        x: player.x + Math.cos(player.angle) * 22,
        y: player.y + Math.sin(player.angle) * 22,
        vx: Math.cos(player.angle) * 7.5,
        vy: Math.sin(player.angle) * 7.5,
        isEnemy: false
      });
    };

    const handleCanvasClick = () => handleShoot();
    canvas.addEventListener('click', handleCanvasClick);

    // Game Loop
    const loop = () => {
      // 1. Update player
      if (keys['w'] || keys['W'] || keys['ArrowUp']) {
        player.y -= player.speed;
        player.angle = -Math.PI / 2;
      }
      if (keys['s'] || keys['S'] || keys['ArrowDown']) {
        player.y += player.speed;
        player.angle = Math.PI / 2;
      }
      if (keys['a'] || keys['A'] || keys['ArrowLeft']) {
        player.x -= player.speed;
        player.angle = Math.PI;
      }
      if (keys['d'] || keys['D'] || keys['ArrowRight']) {
        player.x += player.speed;
        player.angle = 0;
      }
      if (keys[' ']) {
        if (Math.random() < 0.12) handleShoot();
      }

      // Giới hạn màn hình
      player.x = Math.max(20, Math.min(canvas.width - 20, player.x));
      player.y = Math.max(20, Math.min(canvas.height - 20, player.y));

      // 2. Spawn Enemies
      enemySpawnCounter++;
      if (enemySpawnCounter > 90 && enemies.length < 5) {
        enemySpawnCounter = 0;
        enemies.push({
          x: Math.random() * (canvas.width - 80) + 40,
          y: 40,
          size: 26,
          speed: 1.8,
          hp: 2,
          shootCounter: 0
        });
      }

      // 3. Update Enemies
      enemies.forEach(en => {
        // Hướng về phía người chơi
        const dx = player.x - en.x;
        const dy = player.y - en.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 50) {
          en.x += (dx / dist) * en.speed;
          en.y += (dy / dist) * en.speed;
        }

        // Kẻ địch bắn đạn
        en.shootCounter++;
        if (en.shootCounter > 80) {
          en.shootCounter = 0;
          bullets.push({
            x: en.x,
            y: en.y,
            vx: (dx / dist) * 4.5,
            vy: (dy / dist) * 4.5,
            isEnemy: true
          });
        }
      });

      // 4. Update Bullets
      bullets.forEach(b => {
        b.x += b.vx;
        b.y += b.vy;
      });

      // Va chạm đạn với xe tăng địch
      bullets = bullets.filter(b => {
        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) return false;

        if (!b.isEnemy) {
          for (let i = 0; i < enemies.length; i++) {
            const en = enemies[i];
            if (Math.hypot(b.x - en.x, b.y - en.y) < en.size) {
              en.hp -= 1;
              if (en.hp <= 0) {
                enemies.splice(i, 1);
                localScore += 100;
                setScore(localScore);
              }
              return false;
            }
          }
        } else {
          // Đạn địch trúng người chơi
          if (Math.hypot(b.x - player.x, b.y - player.y) < player.size) {
            player.hp -= 15;
            setHp(Math.max(0, player.hp));
            if (player.hp <= 0) {
              setGameOver(true);
            }
            return false;
          }
        }
        return true;
      });

      // ================= DRAWING =================
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid nền chiến trường
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }

      // Vẽ chướng ngại vật
      obstacles.forEach(o => {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeStyle = '#d97706';
        ctx.strokeRect(o.x, o.y, o.w, o.h);
      });

      // Vẽ Xe tăng người chơi (Màu Xanh Cyan)
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      // Thân tăng
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-16, -14, 32, 28);
      // Nòng súng
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, -4, 24, 8);
      // Bánh xích
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(-18, -18, 36, 6);
      ctx.fillRect(-18, 12, 36, 6);
      ctx.restore();

      // Vẽ Xe tăng địch (Màu Đỏ Cam)
      enemies.forEach(en => {
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-14, -12, 28, 24);
        ctx.fillStyle = '#f87171';
        ctx.fillRect(-4, -4, 18, 8);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(-16, -16, 32, 5);
        ctx.fillRect(-16, 11, 32, 5);
        ctx.restore();
      });

      // Vẽ đạn
      bullets.forEach(b => {
        ctx.fillStyle = b.isEnemy ? '#ef4444' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.isEnemy ? 4 : 5, 0, Math.PI * 2);
        ctx.fill();
      });

      if (player.hp > 0) {
        animationId = requestAnimationFrame(loop);
      }
    };

    animationId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('click', handleCanvasClick);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#090d16] text-white font-sans select-none overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-cyan-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-cyan-400 flex items-center gap-1.5">
              <span>🛡️</span> CHIẾN TRANH XE TĂNG 3D (TANK BATTLE CITY)
            </h2>
            <div className="text-[11px] text-slate-400">Phím [W A S D] để lái xe • [Space] hoặc Click chuột để Bắn đạn</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-bold">Giáp:</span>
            <div className="w-24 h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all" style={{ width: `${hp}%` }} />
            </div>
            <span className="text-xs font-mono font-bold text-cyan-300">{hp} HP</span>
          </div>

          <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700">
            <span className="text-xs text-amber-300 font-black font-mono">Điểm: {score}</span>
          </div>
        </div>
      </div>

      {/* Main Canvas Table */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative rounded-3xl overflow-hidden border-2 border-cyan-500/40 shadow-2xl shadow-cyan-500/10">
          <canvas ref={canvasRef} className="block cursor-crosshair" />

          {/* Game Over Screen */}
          {gameOver && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center animate-fade-in">
              <div className="text-4xl mb-2">💥</div>
              <h3 className="font-black text-2xl text-rose-500 tracking-wider">XE TĂNG BỊ PHÁ HỦY!</h3>
              <p className="text-xs text-slate-300 mt-1">Tổng điểm đạt được: <b className="text-amber-400 text-sm">{score}</b></p>
              <button 
                onClick={() => { setGameOver(false); setHp(100); setScore(0); }}
                className="mt-5 px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs shadow-lg transition">
                Chơi Lại Trận Mới
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Touch Controls Hint */}
      <div className="px-6 py-2 text-center text-[11px] text-slate-500 bg-black/40">
        Hỗ trợ toàn diện bàn phím PC và chuột cảm ứng trên màn hình
      </div>
    </div>
  );
}

