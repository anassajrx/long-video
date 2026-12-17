import fs from 'node:fs'; import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas'); const FD = new URL('./node_modules/@fontsource/', import.meta.url).pathname;
for (const w of [400, 700]) GlobalFonts.registerFromPath(FD + `kalam/files/kalam-latin-${w}-normal.woff2`, 'Hand');
const { SCENES } = await import('./scenes.mjs'); const { drawScene } = await import('./sketch.mjs');
const bg = createCanvas(1920, 1080); { const g = bg.getContext('2d'); g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, 1920, 1080); g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 20; x < 1920; x += 40) for (let y = 20; y < 1080; y += 40) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }
const ids = Object.keys(SCENES); const M = createCanvas(1920, 1620), m = M.getContext('2d'); const c = createCanvas(1920, 1080), g = c.getContext('2d');
ids.forEach((id, i) => { const sc = SCENES[id]; drawScene(g, sc, sc.d - .4, bg); m.drawImage(c, (i % 3) * 640, Math.floor(i / 3) * 540, 640, 360); });
const M2 = createCanvas(1920, 1080); M2.getContext('2d').drawImage(M, 0, 0, 1920, 1620, 0, 0, 1920, 1080 * 1620 / 1620);
fs.writeFileSync('/tmp/claude-0/s/353329907653/scratchpad/scenes.png', await M.encode('png'));
