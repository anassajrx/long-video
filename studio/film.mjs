// node film.mjs <out.mp4> [--stills t1,t2,...]  → 1920x1080 30fps silent video + events.json (for SFX)
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import { EDL } from '../edit/edl.mjs';
const require = createRequire(import.meta.url); const NC = require('@napi-rs/canvas'); const { GlobalFonts, createCanvas, ImageData } = NC;
const FD = new URL('./node_modules/@fontsource/', import.meta.url).pathname;
for (const w of [400, 500, 600, 700]) GlobalFonts.registerFromPath(FD + `inter/files/inter-latin-${w}-normal.woff2`, 'Inter');
GlobalFonts.registerFromPath(FD + 'instrument-serif/files/instrument-serif-latin-400-normal.woff2', 'Serif');
GlobalFonts.registerFromPath(FD + 'instrument-serif/files/instrument-serif-latin-400-italic.woff2', 'SerifI');
for (const w of [400, 600]) GlobalFonts.registerFromPath(FD + `jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, 'Mono');

const W = 1920, H = 1080, FPS = 30, SW = 1920, SH = 1078;
const C = { paper: '#F4F0E8', ink: '#1F1E1B', mute: '#77736A', line: '#DDD6C8', acc: '#D97757', card: '#FFFFFF' };
const WIN = { x: 190, y: 92, w: 1540, h: 866 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, out = k => 1 - Math.pow(1 - k, 3), back = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- timeline ----------
const items = []; let T = 0; const ev = [];
const push = (it) => { it.t0 = T; T += it.d; it.t1 = T; items.push(it); };
push({ kind: 'title', d: 3.5 }); ev.push({ t: 0.2, type: 'rise' });
let frameBase = 0, prevZ = null, prevA = 0, chap = '';
EDL.forEach((s, i) => {
  if (s.ch) { push({ kind: 'chapter', d: 2.5, ch: s.ch }); ev.push({ t: T - 2.5, type: 'whoosh' }); chap = s.ch; }
  const n = Math.round((s.b - s.a) / s.sp * FPS);
  push({ kind: 'seg', d: n / FPS, s, i, n, f0: frameBase, chap, fromZ: s.ch ? null : prevZ, fromA: prevA });
  ev.push({ t: T - n / FPS + .15, type: 'pop' });
  frameBase += n; prevZ = s.z; prevA = s.a;
});
push({ kind: 'end', d: 4 }); ev.push({ t: T - 4, type: 'whoosh' });
export const DURATION = T;

// ---------- face bubble ----------
const ENV = JSON.parse(fs.readFileSync(new URL('../voice/env.json', import.meta.url)));
const FACE = a => a < 200 ? { x: 1644 * SW / 1924, y: 205 * SW / 1924, r: 163 * SW / 1924 } : { x: 1762 * SW / 1924, y: 912 * SW / 1924, r: 163 * SW / 1924 };
const REACT = [ // [time in output seconds, sticker]
  [145.5, 'first try!'], [192.0, "it's live"], [238.5, 'my real iFlow'], [287.0, 'no AI · no backend'], [318.0, 'under 30 min'] ];
const fb = { x: null, y: null, r: null };
function adjustZ(z, f) { // keep the baked face either fully in or fully out of the crop
  let [x, y, w, h] = z; const fx0 = (f.x - f.r) / SW, fx1 = (f.x + f.r) / SW, fy0 = (f.y - f.r) / SH, fy1 = (f.y + f.r) / SH;
  const ox = x < fx1 && x + w > fx0, oy = y < fy1 && y + h > fy0; if (!(ox && oy)) return z;
  const inX = x <= fx0 && x + w >= fx1, inY = y <= fy0 && y + h >= fy1; if (inX && inY) return z;
  if (!inX && x + w > fx0 && x + w - fx0 < .09) x = fx0 - w; else if (!inX) x = Math.min(fx1, 1) - w;
  if (!inY && y + h > fy0 && y + h - fy0 < .09 && inX === false) y = y; else if (!inY && inX) { if (y + h < fy1) y = Math.min(fy1, 1) - h; }
  return [clamp(x, 0, 1 - w), clamp(y, 0, 1 - h), w, h];
}
function faceBubble(g, t, z, f, segT) {
  const [zx, zy, zw, zh] = z, sc = WIN.w / (zw * SW);
  const mx = WIN.x + (f.x - zx * SW) * sc, my = WIN.y + (f.y - zy * SH) * sc, mr = f.r * sc;
  const inside = mx - mr > WIN.x - mr * .35 && mx + mr < WIN.x + WIN.w + mr * .35 && my - mr > WIN.y - mr * .35 && my + mr < WIN.y + WIN.h + mr * .35;
  let tx, ty, tr; if (inside) { tx = mx; ty = my; tr = mr * 1.07; } else { tr = 150; tx = WIN.x + WIN.w - tr * .78; ty = WIN.y + WIN.h - tr * .78; }
  if (fb.x == null || segT < 1 / 30 && !inside) { fb.x = tx; fb.y = ty; fb.r = tr; }
  const kk = inside ? .55 : .18; fb.x = lerp(fb.x, tx, kk); fb.y = lerp(fb.y, ty, kk); fb.r = lerp(fb.r, tr, kk);
  const e = ENV[Math.min(ENV.length - 1, Math.round(t * 30))] ?? 0;
  // reaction pop
  let rk = 0, rs = null; for (const [rt, st] of REACT) { const d = t - rt; if (d > -.1 && d < 2.6) { rk = Math.max(rk, d < .35 ? back(clamp(d / .35)) : d > 2.1 ? 1 - ease(clamp((d - 2.1) / .5)) : 1); rs = st; } }
  const breathe = 1 + .012 * Math.sin(t * 2.1) + .02 * e;
  const R = fb.r * breathe * (1 + .28 * rk), cx = fb.x + Math.sin(t * 1.3) * 2 - rk * 26, cy = fb.y + Math.cos(t * 1.7) * 2 - rk * 26;
  g.save(); g.shadowColor = 'rgba(40,25,10,.28)'; g.shadowBlur = 34; g.shadowOffsetY = 10; g.beginPath(); g.arc(cx, cy, R + 7, 0, 7); g.fillStyle = '#FFF'; g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
  const sr = f.r * .97; g.drawImage(src, f.x - sr, f.y - sr, sr * 2, sr * 2, cx - R, cy - R, R * 2, R * 2); g.restore();
  // voice ring
  const rw = 3 + 9 * e; g.save(); g.strokeStyle = C.acc; g.globalAlpha = .35 + .65 * clamp(e * 1.5 + rk); g.lineWidth = rw; g.shadowColor = 'rgba(217,119,87,.6)'; g.shadowBlur = 16 * e;
  g.beginPath(); g.arc(cx, cy, R + 7 + rw / 2, 0, 7); g.stroke(); g.restore();
  if (rs && rk > 0) { g.save(); g.globalAlpha = clamp(rk * 1.5); g.font = '700 30px Inter'; const tw = g.measureText(rs).width, pw = tw + 44, ph = 56;
    const sx = cx - R * .55 - pw, sy = cy - R * .75 - ph; g.translate(sx + pw / 2, sy + ph / 2); g.rotate(-.07); g.scale(lerp(.6, 1, rk), lerp(.6, 1, rk));
    g.shadowColor = 'rgba(40,25,10,.2)'; g.shadowBlur = 14; g.shadowOffsetY = 5; rr(g, -pw / 2, -ph / 2, pw, ph, 14); g.fillStyle = C.acc; g.fill(); g.shadowColor = 'transparent';
    text(g, rs, 0, 1, '700 30px Inter', '#FFF', 'center'); g.restore(); }
}

// ---------- helpers ----------
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function text(g, s, x, y, font, col, align = 'left') { g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function fitZ(z) { // expand rect to window aspect, clamp to source
  let [x, y, w, h] = z; const a = WIN.w / WIN.h, sa = (w * SW) / (h * SH);
  if (sa > a) { const nh = (w * SW / a) / SH; y -= (nh - h) / 2; h = nh; } else { const nw = (h * SH * a) / SW; x -= (nw - w) / 2; w = nw; }
  if (w > 1) { w = 1; h = (SW / a) / SH; } if (h > 1) { h = 1; w = (SH * a) / SW; }
  x = clamp(x, 0, 1 - w); y = clamp(y, 0, 1 - h); return [x, y, w, h];
}
const bg = createCanvas(W, H); { const g = bg.getContext('2d'); g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1250); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(120,100,70,.10)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
  const id = g.getImageData(0, 0, W, H); let s = 3; for (let i = 0; i < id.data.length; i += 4) { s = (s * 16807) % 2147483647; const n = (s / 2147483647 - .5) * 7; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; } g.putImageData(id, 0, 0); }
const src = createCanvas(SW, SH), sg = src.getContext('2d');

function topBar(g, chapLabel, srcT, k = 1) {
  g.save(); g.globalAlpha = k;
  // brand (left)
  g.fillStyle = C.acc; g.beginPath(); g.arc(WIN.x + 8, 46, 7, 0, 7); g.fill();
  text(g, 'SAP vibe coded', WIN.x + 26, 47, '600 24px Inter', C.ink);
  if (chapLabel) { g.font = '600 24px Inter'; const bw = g.measureText('SAP vibe coded').width; text(g, '/  ' + chapLabel.replace(/^\d+ · /, ''), WIN.x + 40 + bw, 47, '500 24px Inter', C.mute); }
  // real-time clock (right): source time against 30 min
  if (srcT != null) { const x1 = WIN.x + WIN.w, bw = 260, bx = x1 - bw;
    text(g, 'real time', bx - 190, 47, '500 20px Inter', C.mute); text(g, mmss(srcT), bx - 18, 47, '600 24px Mono', C.ink, 'right');
    rr(g, bx, 41, bw, 12, 6); g.fillStyle = C.line; g.fill(); rr(g, bx, 41, Math.max(12, bw * clamp(srcT / 1800)), 12, 6); g.fillStyle = C.acc; g.fill();
    text(g, '30:00', x1, 68, '400 15px Mono', C.mute, 'right'); }
  g.restore();
}
function label(g, s, k, sub) {
  if (k <= 0) return; g.save(); g.font = '600 32px Inter'; const tw = g.measureText(s).width; const pw = tw + 96, ph = 66, x = W / 2 - pw / 2, y = WIN.y + WIN.h + 26;
  const e = back(clamp(k)); g.globalAlpha = clamp(k * 2.5); g.translate(W / 2, y + ph / 2); g.scale(lerp(.9, 1, e), lerp(.9, 1, e)); g.translate(-W / 2, -(y + ph / 2));
  g.shadowColor = 'rgba(60,40,20,.14)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rr(g, x, y, pw, ph, 14); g.fillStyle = C.card; g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = C.acc; g.beginPath(); g.arc(x + 34, y + ph / 2, 7, 0, 7); g.fill();
  text(g, s, x + 58, y + ph / 2 + 1, '600 32px Inter', C.ink); g.restore();
}
function badge(g, s, k) { if (k <= 0) return; g.save(); g.globalAlpha = clamp(k * 3); g.font = '600 24px Inter'; const tw = g.measureText(s).width, pw = tw + 48, x = WIN.x + WIN.w - pw - 22, y = WIN.y + 22;
  rr(g, x, y, pw, 48, 24); g.fillStyle = 'rgba(31,30,27,.88)'; g.fill(); text(g, s, x + 24, y + 25, '600 24px Inter', '#FFF'); g.restore(); }

function windowFrame(g, z, alpha = 1, scale = 1) {
  const [zx, zy, zw, zh] = z; g.save(); g.globalAlpha = alpha;
  g.translate(WIN.x + WIN.w / 2, WIN.y + WIN.h / 2); g.scale(scale, scale); g.translate(-(WIN.x + WIN.w / 2), -(WIN.y + WIN.h / 2));
  g.shadowColor = 'rgba(60,40,20,.22)'; g.shadowBlur = 50; g.shadowOffsetY = 18; rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.fillStyle = '#111'; g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.clip();
  g.drawImage(src, zx * SW, zy * SH, zw * SW, zh * SH, WIN.x, WIN.y, WIN.w, WIN.h); g.restore();
  rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.5; g.stroke(); g.restore();
}
function highlight(g, hi, z, k) { if (!hi || k <= 0) return; const [zx, zy, zw, zh] = z; const sx = WIN.w / zw, sy = WIN.h / zh;
  const x = WIN.x + (hi[0] - zx) * sx, y = WIN.y + (hi[1] - zy) * sy, w = hi[2] * sx, h = hi[3] * sy; g.save();
  g.fillStyle = `rgba(217,119,87,${.10 * clamp(k)})`; rr(g, x - 10, y - 8, w + 20, h + 16, 12); g.fill();
  g.strokeStyle = C.acc; g.lineWidth = 4; g.setLineDash([2000]); g.lineDashOffset = 2000 * (1 - out(clamp(k))); g.stroke(); g.restore(); }

function centerCard(g, lines, k) { g.save(); g.globalAlpha = clamp(k); for (const [s, y, font, col] of lines) text(g, s, W / 2, y, font, col, 'center'); g.restore(); }

// ---------- frame ----------
export function draw(g, t, getSrc) {
  g.drawImage(bg, 0, 0);
  const it = items.find(x => t >= x.t0 && t < x.t1) ?? items[items.length - 1]; const lt = t - it.t0, k = lt / it.d;
  if (it.kind === 'title') {
    const a = out(clamp(lt / .8)) * clamp((it.d - lt) / .4);
    centerCard(g, [['Claude Code  ·  SAP CPI', 380, '600 26px Inter', C.acc]], a);
    g.save(); g.translate(0, (1 - out(clamp(lt / .9))) * 24);
    centerCard(g, [['I vibe-coded an SAP CPI app', 480, '400 104px Serif', C.ink], ['idea → production in under 30 minutes', 590, 'italic 400 60px SerifI', C.mute]], a); g.restore();
    centerCard(g, [['upload an iFlow  →  get the full diagram', 700, '500 28px Inter', C.mute]], a * clamp((lt - .6) / .5));
    return;
  }
  if (it.kind === 'chapter') {
    const [num, name] = it.ch.split(' · '); const a = out(clamp(lt / .5)) * clamp((it.d - lt) / .35);
    g.save(); g.globalAlpha = a; text(g, num.padStart(2, '0'), W / 2, 430, '400 150px Serif', C.acc, 'center');
    text(g, name, W / 2, 580, '400 96px Serif', C.ink, 'center');
    g.font = '400 96px Serif'; const lw = g.measureText(name).width * out(clamp((lt - .2) / .6)); g.fillStyle = C.ink; g.fillRect(W / 2 - lw / 2, 650, lw, 3); g.restore();
    return;
  }
  if (it.kind === 'end') {
    const a = out(clamp(lt / .7)); centerCard(g, [['live now', 400, '600 26px Inter', C.acc], ['sapvibecode.vercel.app', 500, '400 110px Serif', C.ink], ['built from an empty repo with Claude Code  ·  31 min of recording → 5½ min', 620, '500 28px Inter', C.mute]], a);
    return;
  }
  // segment
  const s = it.s, fi = Math.min(it.n - 1, Math.floor(lt * FPS)); getSrc(it.f0 + fi);
  const srcT = s.a + lt * s.sp;
  const face = FACE(s.a); let z = adjustZ(fitZ(s.z), face); if (it.fromZ) { const f = adjustZ(fitZ(it.fromZ), FACE(it.fromA)), e = ease(clamp(lt / .7)); z = z.map((v, j) => lerp(f[j], v, e)); }
  // slow push-in (screen-studio feel)
  const p = .035 * ease(clamp(lt / it.d)); z = [z[0] + z[2] * p / 2, z[1] + z[3] * p / 2, z[2] * (1 - p), z[3] * (1 - p)];
  const ent = it.fromZ ? 1 : out(clamp(lt / .45));
  topBar(g, it.chap, srcT, 1);
  windowFrame(g, z, ent, lerp(.97, 1, ent));
  highlight(g, s.hi, z, (lt - .5) / .6);
  if (s.clock) badge(g, `${s.sp}× timelapse  ·  ${Math.floor((s.b - s.a) / 60)}:${String(Math.round((s.b - s.a) % 60)).padStart(2, "0")} of waiting skipped`, lt / .3);
  faceBubble(g, t, z, face, lt);
  label(g, s.lab, lt / .35);
}

// ---------- render ----------
if (process.argv[1]?.endsWith('film.mjs')) {
  const outF = process.argv[2]; const stills = (process.argv.find(a => a.startsWith('--stills=')) ?? '').slice(9).split(',').filter(Boolean).map(Number);
  const c = createCanvas(W, H), g = c.getContext('2d'); const FS = SW * SH * 4;
  if (stills.length) { // decode single frames directly
    const { execFileSync } = await import('node:child_process');
    for (const t of stills) { const it = items.find(x => t >= x.t0 && t < x.t1);
      draw(g, t, (fr) => { const segI = it.i, lfr = fr - it.f0; const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', `../edit/segs/k${it.s.a}_${it.s.b}_${it.s.sp}.mp4`, '-vf', `select=eq(n\\,${lfr})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: FS * 2 }); sg.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer, buf.byteOffset, FS), SW, SH), 0, 0); });
      fs.writeFileSync(`${outF}-${t}.png`, await c.encode('png')); console.log('still', t); }
    process.exit(0);
  }
  const dec = spawn('ffmpeg', ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', '../edit/segs/list.txt', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let srcFrame = -1; const chunks = []; let have = 0, wake = null, ended = false; const fbuf = Buffer.allocUnsafe(FS);
  dec.stdout.on('data', d => { chunks.push(d); have += d.length; if (have > FS * 3) dec.stdout.pause(); if (wake) { const w = wake; wake = null; w(); } });
  dec.stdout.on('end', () => { ended = true; if (wake) wake(); });
  async function readFrame() { if (process.env.DBG) console.log('rf', have, chunks.length, ended); while (have < FS) { if (ended) throw new Error('decoder ended'); await new Promise(r => wake = r); }
    let off = 0; while (off < FS) { const c = chunks[0], n = Math.min(c.length, FS - off); c.copy(fbuf, off, 0, n); off += n; if (n === c.length) chunks.shift(); else chunks[0] = c.subarray(n); }
    have -= FS; if (have < FS * 2) dec.stdout.resume(); return fbuf; }
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outF], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = process.env.NF ? +process.env.NF : Math.round(DURATION * FPS), t0 = Date.now();
  for (let i = 0; i < N; i++) { const t = i / FPS; const need = [];
    const it = items.find(x => t >= x.t0 && t < x.t1); if (it && it.kind === 'seg') need.push(it.f0 + Math.min(it.n - 1, Math.floor((t - it.t0) * FPS)));
    if (need.length) { const fr = need[0]; while (srcFrame < fr) { const b = await readFrame(); srcFrame++; if (srcFrame === fr) sg.putImageData(new ImageData(new Uint8ClampedArray(b.buffer, b.byteOffset, FS), SW, SH), 0, 0); } }
    draw(g, t, () => {});
    if (!enc.stdin.write(c.data())) await new Promise(r => enc.stdin.once('drain', r));
    if (i % (process.env.NF ? 60 : 900) === 0) console.log(process.memoryUsage().rss>>20, `frame ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  enc.stdin.end(); await new Promise(r => enc.on('close', r)); dec.kill();
  fs.writeFileSync('events.json', JSON.stringify(ev)); console.log('done', outF, DURATION.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
