import { useSyncExternalStore } from 'react';
import { getUI, subscribeUI } from './game/engine.js';

export const useUI = () => useSyncExternalStore(subscribeUI, getUI);
