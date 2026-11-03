import { io } from 'socket.io-client';

// same host as the page, so phones on the LAN (http://192.168.x.x:5173) reach the server too
const SERVER_URL = import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3002`;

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

export async function guestLogin() {
  const guestNick = 'ChiếnBinh_' + Math.floor(1000 + Math.random() * 9000);
  const fakeUser = {
    id: 'guest_' + Date.now(),
    username: 'guest_' + Date.now(),
    nickname: guestNick,
    coins: 1500,
    level: 1
  };
  authState.token = 'guest_token';
  authState.user = fakeUser;
  authState.isLoggedIn = true;
  localStorage.setItem('sr_token', 'guest_token');
  notifyAuth();
  socket.connect();
  socket.emit('lobby:join', fakeUser);
  return fakeUser;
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

// ---------- career / leaderboard ----------
const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${authState.token}` });

// store a finished match; returns { user, rewards } (rewards are computed by the server)
export async function submitMatch({ rank, kills, survived }) {
  if (!authState.token) return null;
  const res = await api('/api/match', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ rank, kills, survived }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không lưu được kết quả');
  authState.user = { ...authState.user, ...data.user };
  notifyAuth();
  return data;
}
export async function fetchLeaderboard(by = 'wins') {
  const res = await api(`/api/leaderboard?by=${by}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được bảng xếp hạng');
  return data.players;
}
export async function fetchCareer() {
  const res = await api('/api/career', { headers: authHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được thành tích');
  return data;
}
