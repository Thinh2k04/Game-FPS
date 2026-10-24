import { io } from 'socket.io-client';

const SERVER_URL = 'http://localhost:3001';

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
  const res = await fetch(`${SERVER_URL}/api/login`, {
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
  const res = await fetch(`${SERVER_URL}/api/register`, {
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
    const res = await fetch(`${SERVER_URL}/api/me`, {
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
