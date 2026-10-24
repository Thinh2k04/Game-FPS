import { io } from 'socket.io-client';

// same host as the page, so phones on the LAN (http://192.168.x.x:5173) reach the server too
const SERVER_URL = import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3001`;

// fetch wrapper: a network failure means the game server isn't reachable
async function api(path, opts) {
  try { return await fetch(`${SERVER_URL}${path}`, opts); }
  catch (e) { throw new Error('Không kết nối được máy chủ game (' + SERVER_URL + '). Hãy chạy "npm run dev" hoặc "npm run server".'); }
}

export const socket = io(SERVER_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000
});

export const authState = {
  token: localStorage.getItem('sr_token') || null,
  user: null,
  isLoggedIn: false
};

const listeners = new Set();
export function subscribeAuth(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function notifyAuth() {
  listeners.forEach(cb => cb({ ...authState }));
}

export async function loginUser(username, password) {
  const res = await api('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Đăng nhập thất bại');

  localStorage.setItem('sr_token', data.token);
  authState.token = data.token;
  authState.user = data.user;
  authState.isLoggedIn = true;
  notifyAuth();

  socket.connect();
  socket.emit('lobby:join', data.user);
  return data.user;
}

export async function registerUser(username, password, nickname) {
  const res = await api('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, nickname })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Đăng ký thất bại');

  localStorage.setItem('sr_token', data.token);
  authState.token = data.token;
  authState.user = data.user;
  authState.isLoggedIn = true;
  notifyAuth();

  socket.connect();
  socket.emit('lobby:join', data.user);
  return data.user;
}

export async function checkLoginSession() {
  const token = localStorage.getItem('sr_token');
  if (!token) return null;

  try {
    const res = await api('/api/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      logoutUser();
      return null;
    }
    const data = await res.json();
    authState.token = token;
    authState.user = data.user;
    authState.isLoggedIn = true;
    notifyAuth();

    socket.connect();
    socket.emit('lobby:join', data.user);
    return data.user;
  } catch {
    return null;
  }
}

export function logoutUser() {
  localStorage.removeItem('sr_token');
  authState.token = null;
  authState.user = null;
  authState.isLoggedIn = false;
  socket.disconnect();
  notifyAuth();
}
