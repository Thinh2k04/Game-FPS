import React, { useState, useEffect } from 'react';

// Default layout matching standard PUBG Mobile 3/4 fingers setup
export const DEFAULT_LAYOUT = {
  // Fire Buttons
  fire: { id: 'fire', label: 'Bắn phải', icon: '🔥', x: 88, y: 72, size: 74, opacity: 90, color: 'red' },
  fireLeft: { id: 'fireLeft', label: 'Bắn trái (3 ngón)', icon: '🔥', x: 6, y: 28, size: 56, opacity: 85, color: 'red' },
  
  // Tactical Aim & Actions
  ads: { id: 'ads', label: 'Bật ngắm (ADS)', icon: '⌖', x: 88, y: 44, size: 58, opacity: 85, color: 'blue' },
  scope: { id: 'scope', label: 'Đổi Scope', icon: 'X', x: 88, y: 28, size: 48, opacity: 80, color: 'slate' },
  reload: { id: 'reload', label: 'Thay đạn', icon: '⟳', x: 76, y: 62, size: 54, opacity: 85, color: 'slate' },
  jump: { id: 'jump', label: 'Nhảy / Mở dù', icon: '⤒', x: 76, y: 84, size: 58, opacity: 85, color: 'slate' },
  crouch: { id: 'crouch', label: 'Ngồi', icon: '⇩', x: 65, y: 76, size: 52, opacity: 85, color: 'slate' },
  prone: { id: 'prone', label: 'Nằm bò', icon: '⤓', x: 65, y: 90, size: 50, opacity: 85, color: 'slate' },
  
  // Quick Utilities
  heal: { id: 'heal', label: 'Bơm máu', icon: '✚', x: 55, y: 88, size: 50, opacity: 85, color: 'green' },
  nade: { id: 'nade', label: 'Lựu đạn', icon: '💣', x: 80, y: 32, size: 50, opacity: 85, color: 'amber' },
  drop: { id: 'drop', label: 'Vứt súng', icon: '⏏', x: 42, y: 90, size: 44, opacity: 75, color: 'slate' },
  vehicle: { id: 'vehicle', label: 'Lên / Xuống xe', icon: '🚗', x: 76, y: 16, size: 52, opacity: 85, color: 'blue' },
  view: { id: 'view', label: 'Góc nhìn FPP/TPP', icon: '👁', x: 46, y: 6, size: 46, opacity: 80, color: 'slate' },
  map: { id: 'map', label: 'Bản đồ to', icon: '🗺', x: 72, y: 5, size: 46, opacity: 80, color: 'amber' },

  // Joystick & Quick Slots Anchor (percentages)
  joystick: { id: 'joystick', label: 'Cần điều khiển (Joy)', icon: '🕹', x: 14, y: 76, size: 120, opacity: 75, color: 'slate' },
  slots: { id: 'slots', label: 'Thanh chọn vũ khí', icon: '🔫', x: 50, y: 94, size: 100, opacity: 90, color: 'slate' }
};

const STORAGE_KEY = 'sr_mobile_controls_v2';

export function getSavedLayout() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_LAYOUT, ...parsed };
  } catch (_) {
    return DEFAULT_LAYOUT;
  }
}

export function saveLayout(layout) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch (_) {}
}

export default function MobileCustomizer({ isOpen, onClose, onSave }) {
  const [layout, setLayout] = useState(getSavedLayout);
  const [selectedKey, setSelectedKey] = useState('fire');
  const [draggingKey, setDraggingKey] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setLayout(getSavedLayout());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentBtn = layout[selectedKey] || layout.fire;

  const handlePointerDownBtn = (key, e) => {
    e.stopPropagation();
    setSelectedKey(key);
    setDraggingKey(key);
  };

  const handlePointerMove = (e) => {
    if (!draggingKey) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX);
    const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY);
    if (clientX == null || clientY == null) return;

    let xPct = ((clientX - rect.left) / rect.width) * 100;
    let yPct = ((clientY - rect.top) / rect.height) * 100;
    xPct = Math.max(3, Math.min(97, xPct));
    yPct = Math.max(3, Math.min(97, yPct));

    setLayout((prev) => ({
      ...prev,
      [draggingKey]: {
        ...prev[draggingKey],
        x: Math.round(xPct * 10) / 10,
        y: Math.round(yPct * 10) / 10
      }
    }));
  };

  const handlePointerUp = () => {
    setDraggingKey(null);
  };

  const updateSelectedProp = (prop, val) => {
    if (!selectedKey) return;
    setLayout((prev) => ({
      ...prev,
      [selectedKey]: {
        ...prev[selectedKey],
        [prop]: val
      }
    }));
  };

  const handleReset = () => {
    setLayout(DEFAULT_LAYOUT);
    saveLayout(DEFAULT_LAYOUT);
  };

  const handleSaveAndExit = () => {
    saveLayout(layout);
    if (onSave) onSave(layout);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/85 select-none overflow-hidden touch-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Top Floating Control Bar */}
      <div className="flex items-center justify-between px-6 py-2.5 bg-zinc-950/90 border-b border-yellow-500/30 backdrop-blur-md z-30">
        <div className="flex items-center gap-3">
          <span className="text-xl">⚙️</span>
          <div>
            <h2 className="font-display font-black text-sm text-yellow-400 tracking-wider uppercase">
              CÀI ĐẶT BỐ CỤC PHÍM MOBILE (PUBG HUD)
            </h2>
            <div className="text-[10px] text-zinc-400">
              Chạm và kéo nút bất kỳ trên màn hình để thay đổi vị trí · Tùy chỉnh kích thước & độ mờ
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase transition active:scale-95 border border-white/10"
          >
            Mặc định
          </button>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase transition active:scale-95 border border-white/10"
          >
            Hủy
          </button>
          <button
            onClick={handleSaveAndExit}
            className="px-5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider transition shadow-lg shadow-yellow-500/30 active:scale-95"
          >
            LƯU & ÁP DỤNG
          </button>
        </div>
      </div>

      {/* Center Layout Stage with Reference Grid */}
      <div className="relative flex-1 w-full h-full cursor-crosshair">
        {/* Subtle grid pattern for precision alignment */}
        <div
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.15) 1px, transparent 1px)',
            backgroundSize: '40px 40px'
          }}
        />

        {/* Center screen split guides (Left/Right thumb zone) */}
        <div className="absolute top-0 bottom-0 left-1/2 w-px border-l border-dashed border-yellow-500/30 pointer-events-none" />
        <div className="absolute left-0 right-0 top-1/2 h-px border-t border-dashed border-white/10 pointer-events-none" />

        {/* Render movable buttons */}
        {Object.entries(layout).map(([key, item]) => {
          const isSel = selectedKey === key;
          const sz = item.size || 56;
          const op = (item.opacity ?? 85) / 100;

          // Special render for joystick & weapon slots
          if (key === 'joystick') {
            return (
              <div
                key={key}
                onPointerDown={(e) => handlePointerDownBtn(key, e)}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transform: 'translate(-50%, -50%)',
                  width: `${sz}px`,
                  height: `${sz}px`,
                  opacity: op
                }}
                className={`absolute rounded-full border-2 flex items-center justify-center transition-shadow cursor-grab active:cursor-grabbing backdrop-blur-sm ${
                  isSel ? 'border-yellow-400 bg-yellow-400/25 ring-4 ring-yellow-400/40 shadow-2xl' : 'border-white/40 bg-black/40'
                }`}
              >
                <div className="w-12 h-12 rounded-full border border-white/50 bg-white/20 flex items-center justify-center text-xs font-bold text-white">
                  JOY
                </div>
                {isSel && (
                  <span className="absolute -top-6 whitespace-nowrap bg-yellow-400 text-black text-[10px] font-black px-1.5 rounded uppercase">
                    CẦN DI CHUYỂN
                  </span>
                )}
              </div>
            );
          }

          if (key === 'slots') {
            return (
              <div
                key={key}
                onPointerDown={(e) => handlePointerDownBtn(key, e)}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transform: 'translate(-50%, -50%)',
                  opacity: op
                }}
                className={`absolute px-4 py-2 rounded-xl border-2 flex items-center gap-2 cursor-grab active:cursor-grabbing backdrop-blur-md ${
                  isSel ? 'border-yellow-400 bg-yellow-400/20 ring-4 ring-yellow-400/40' : 'border-white/30 bg-black/60'
                }`}
              >
                <div className="px-3 py-1 rounded bg-black/80 border border-white/20 text-xs font-bold text-white">Súng 1</div>
                <div className="px-3 py-1 rounded bg-black/80 border border-white/20 text-xs font-bold text-white">Súng 2</div>
                <div className="px-3 py-1 rounded bg-black/80 border border-white/20 text-xs font-bold text-white">Pistol</div>
                {isSel && (
                  <span className="absolute -top-6 whitespace-nowrap bg-yellow-400 text-black text-[10px] font-black px-1.5 rounded uppercase">
                    KHAY VŨ KHÍ
                  </span>
                )}
              </div>
            );
          }

          return (
            <div
              key={key}
              onPointerDown={(e) => handlePointerDownBtn(key, e)}
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                transform: 'translate(-50%, -50%)',
                width: `${sz}px`,
                height: `${sz}px`,
                opacity: op
              }}
              className={`absolute rounded-full border-2 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing backdrop-blur-sm transition-shadow ${
                isSel
                  ? 'border-yellow-400 bg-yellow-400/30 ring-4 ring-yellow-400/40 shadow-2xl scale-105'
                  : item.color === 'red'
                  ? 'border-red-400/70 bg-red-950/45'
                  : item.color === 'blue'
                  ? 'border-sky-400/70 bg-sky-950/45'
                  : item.color === 'green'
                  ? 'border-emerald-400/70 bg-emerald-950/45'
                  : item.color === 'amber'
                  ? 'border-amber-400/70 bg-amber-950/45'
                  : 'border-white/40 bg-black/45'
              }`}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span className="text-[9px] font-bold text-white/90 truncate max-w-[90%] leading-tight mt-0.5">
                {item.id}
              </span>
              {isSel && (
                <span className="absolute -top-6 whitespace-nowrap bg-yellow-400 text-black text-[10px] font-black px-1.5 rounded uppercase tracking-wider shadow">
                  {item.label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Floating Property Adjuster Panel for currently selected button */}
      <div className="px-6 py-3 bg-zinc-950/95 border-t border-white/10 backdrop-blur-xl flex items-center justify-between z-30">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{currentBtn?.icon}</span>
            <div>
              <div className="font-display font-black text-sm text-yellow-400 uppercase">
                {currentBtn?.label}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                X: {currentBtn?.x}% · Y: {currentBtn?.y}%
              </div>
            </div>
          </div>
        </div>

        {/* Sliders for Size and Opacity */}
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-zinc-300">Kích thước: {currentBtn?.size || 56}px</span>
            <input
              type="range"
              min="36"
              max="110"
              step="2"
              value={currentBtn?.size || 56}
              onChange={(e) => updateSelectedProp('size', +e.target.value)}
              className="w-32 accent-yellow-400"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-zinc-300">Độ mờ: {currentBtn?.opacity ?? 85}%</span>
            <input
              type="range"
              min="30"
              max="100"
              step="5"
              value={currentBtn?.opacity ?? 85}
              onChange={(e) => updateSelectedProp('opacity', +e.target.value)}
              className="w-32 accent-yellow-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

