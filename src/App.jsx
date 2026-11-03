import React, { useEffect, useRef, useState } from 'react';
import { mountGame, IS_TOUCH } from './game/engine.js';
import MobileControls from './components/MobileControls.jsx';
import MobileCustomizer from './components/MobileCustomizer.jsx';
import { useUI } from './useUI.js';
import Hud from './components/Hud.jsx';
import MainMenu from './components/MainMenu.jsx';
import NexusPortal from './components/NexusPortal.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import PauseMenu from './components/PauseMenu.jsx';
import ResultScreen from './components/ResultScreen.jsx';
import Loading from './components/Loading.jsx';
import { authState, subscribeAuth, checkLoginSession } from './network.js';

export default function App() {
  const mount = useRef(null);
  const ui = useUI();
  const [auth, setAuth] = useState(authState);
  const [showMobileCustomizer, setShowMobileCustomizer] = useState(false);
  const [currentView, setCurrentView] = useState('portal'); // 'portal' or 'lobby'

  useEffect(() => {
    mountGame(mount.current);
    checkLoginSession();
    const unsub = subscribeAuth(setAuth);
    return () => unsub();
  }, []);

  const s = ui.screen;
  const isLogged = auth.isLoggedIn;

  return (
    <div className="fixed inset-0 overflow-hidden bg-black font-sans select-none">
      <div ref={mount} className="absolute inset-0" />
      {(s === 'playing' || s === 'paused' || s === 'over') && (
        <Hud ui={ui} onOpenCustomizer={() => setShowMobileCustomizer(true)} />
      )}
      {(IS_TOUCH || showMobileCustomizer) && s === 'playing' && (
        <MobileControls ui={ui} onOpenCustomizer={() => setShowMobileCustomizer(true)} />
      )}
      {IS_TOUCH && (
        <div className="rotate-hint fixed inset-0 z-[100] flex-col items-center justify-center gap-4 bg-black/95 text-center font-display text-white">
          <div className="animate-[spin_2.5s_ease-in-out_infinite] text-6xl">📱</div>
          <div className="text-2xl font-bold tracking-widest text-gold">XOAY NGANG ĐIỆN THOẠI</div>
          <div className="text-sm text-white/70">Game được thiết kế cho màn hình ngang</div>
        </div>
      )}
      {s === 'loading' && <Loading />}
      
      {/* Khi ở màn hình menu: nếu chưa đăng nhập thì hiện LoginScreen đẹp, nếu đã đăng nhập thì vào sảnh Lobby chuẩn 3D */}
      {s === 'menu' && (
        !isLogged ? (
          <LoginScreen onAuthSuccess={() => {}} />
        ) : currentView === 'portal' ? (
          <NexusPortal 
            onOpenCustomizer={() => setShowMobileCustomizer(true)} 
            onEnterBattleRoyale={() => setCurrentView('lobby')}
          />
        ) : (
          <MainMenu 
            onOpenCustomizer={() => setShowMobileCustomizer(true)} 
            onBackToPortal={() => setCurrentView('portal')}
          />
        )
      )}

      {s === 'paused' && <PauseMenu onOpenCustomizer={() => setShowMobileCustomizer(true)} />}
      {s === 'over' && <ResultScreen result={ui.result} />}

      {/* Tùy biến vị trí phím Mobile HUD Realtime */}
      <MobileCustomizer
        isOpen={showMobileCustomizer}
        onClose={() => setShowMobileCustomizer(false)}
        onSave={() => setShowMobileCustomizer(false)}
      />
    </div>
  );
}
