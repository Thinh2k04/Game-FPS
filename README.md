# School Royale

Game bắn súng battle royale 3D chạy trên trình duyệt: React + Tailwind CSS (giao diện) và three.js (engine).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # bản production trong dist/
```

- `src/game/engine.js` – engine three.js (map, bot AI, vũ khí, hiệu ứng). Giao tiếp với React qua store (`getUI`/`subscribeUI`).
- `src/components/` – HUD, menu, cài đặt, màn hình kết quả (Tailwind).
