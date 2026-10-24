// `npm run dev`: start the backend (API + socket.io + PostgreSQL, :3001) and the Vite frontend together.
// Output is prefixed per process; if either exits, both are stopped.
import { spawn } from 'node:child_process';

const tasks = [
  { name: 'server', color: 36, args: ['--watch-path=server', 'server/index.js'] }, // restarts on backend edits
  { name: 'client', color: 35, args: ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)] }
];

let stopping = false;
const procs = tasks.map(t => {
  const p = spawn(process.execPath, t.args, { stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '1' } });
  const tag = `\x1b[${t.color}m[${t.name}]\x1b[0m `;
  for (const s of [p.stdout, p.stderr]) {
    let buf = '';
    s.on('data', d => { buf += d; const lines = buf.split('\n'); buf = lines.pop(); for (const l of lines) process.stdout.write(tag + l + '\n'); });
  }
  p.on('exit', code => { if (!stopping) { console.log(`${tag}đã dừng (code ${code}) – tắt toàn bộ`); stop(code || 0); } });
  return p;
});

function stop(code = 0) {
  if (stopping) return; stopping = true;
  for (const p of procs) if (p.exitCode === null) p.kill();
  setTimeout(() => process.exit(code), 300);
}
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
