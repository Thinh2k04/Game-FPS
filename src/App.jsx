import React, { useEffect, useRef } from 'react';
import { mountGame } from './game/engine.js';
import { useUI } from './useUI.js';
import Hud from './components/Hud.jsx';
import MainMenu from './components/MainMenu.jsx';
import PauseMenu from './components/PauseMenu.jsx';
import ResultScreen from './components/ResultScreen.jsx';
import Loading from './components/Loading.jsx';

export default function App() {
  const mount = useRef(null);
  const ui = useUI();
  useEffect(() => { mountGame(mount.current); }, []);
  const s = ui.screen;
  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      <div ref={mount} className="absolute inset-0" />
      {(s === 'playing' || s === 'paused' || s === 'over') && <Hud ui={ui} />}
      {s === 'loading' && <Loading />}
      {s === 'menu' && <MainMenu />}
      {s === 'paused' && <PauseMenu />}
      {s === 'over' && <ResultScreen result={ui.result} />}
    </div>
  );
}
