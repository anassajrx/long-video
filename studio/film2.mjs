// v2 compositor: hand-drawn explainer scenes + blurred screen segments.
// node film2.mjs --prep            → v2/vo.wav, v2/env.json, v2/events.json, v2/timeline.json
// node film2.mjs out.mp4           → silent 1920x1080 video (NF=frames to limit)
// node film2.mjs out --stills=t,t  → PNG stills
import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
import { SEG, key, SIDE, TABS, CLAUDE } from '../edit/edl2.mjs'; import { STORY, REEL, segFor, VOFILE, REEL_VOFILE } from './story.mjs'; import { SCENES } from './scenes.mjs';
import { drawScene, sceneEvents, scene, E, X, hand } from './sketch.mjs'; import { presenter } from './presenter.mjs';
const require = createRequire(import.meta.url); const { GlobalFonts, createCanvas, ImageData } = require('@napi-rs/canvas');
const FD = new URL('./node_modules/@fontsource/', import.meta.url).pathname;
for (const w of [400, 500, 600, 700]) GlobalFonts.registerFromPath(FD + `inter/files/inter-latin-${w}-normal.woff2`, 'Inter');
for (const w of [400, 600]) GlobalFonts.registerFromPath(FD + `jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, 'Mono');
for (const w of [400, 700]) GlobalFonts.registerFromPath(FD + `kalam/files/kalam-latin-${w}-normal.woff2`, 'Hand');
const ISREEL = process.env.REEL === '1', SEQ = ISREEL ? REEL : STORY, VOF = ISREEL ? REEL_VOFILE : VOFILE, LIST = ISREEL ? '../edit/segs/listR.txt' : '../edit/segs/list2.txt';
const V2 = new URL(process.env.OUTDIR ?? (ISREEL ? './v2reel/' : './v2/'), import.meta.url).pathname; fs.mkdirSync(V2, { recursive: true });
const W = 1920, H = 1080, FPS = 30, SW = 1920, SH = 1078;
const C = { ink: '#1F1E1B', mute: '#77736A', line: '#DDD6C8', acc: '#D97757', card: '#FFFFFF' };
const WIN = { x: 190, y: 92, w: 1540, h: 866 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, out = k => 1 - Math.pow(1 - k, 3), back = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- timeline ----------
const items = []; let T = 0; const ev = [], VO = [], REACT = [];
const push = it => { it.t0 = T; T += it.d; it.t1 = T; items.push(it); return it; };
function chapterScene(ch) { const [num, name] = ch.split(' · '); const w = name.length * 40;
  return scene(2.2, [E.text(.05, num.padStart(2, '0'), 960, 380, 120, { col: X.orange, d: .3 }), E.text(.3, name, 960, 530, 100, { d: .6 }), E.line(.8, [[960 - w / 2, 615], [960 + w / 2, 612]], { stroke: X.orange, sw: 5, d: .5 })], { cam: [[0, 960, 500, 1.04], [2.2, 960, 500, 1]] }); }
const endScene = scene(4.2, [E.text(.1, 'try it yourself', 960, 360, 44, { col: X.grey }), E.text(.5, 'sapvibecode.vercel.app', 960, 470, 104, { col: X.blue, d: .8 }),
  E.line(1.3, [[540, 545], [1380, 540]], { stroke: X.orange, sw: 5 }), E.text(1.8, 'built with Claude Code  ·  31 min of recording → 5 min', 960, 640, 36, { col: X.grey }), E.stick(2.3, 1620, 900, .8, { pose: 'wave' })]);
const zoomAtEnd = s => s.zk ? s.zk[s.zk.length - 1][1] : s.z;
let frameBase = 0, prev = null, chap = ''; const segOrder = [];
for (const b of SEQ) {
  let it; const vlen = b.vo ? b.vo[1] - b.vo[0] : 0;
  const at = b.at ?? (b.seg ? .15 : b.ch ? .3 : .2);
  if (b.scene || b.ch || b.end) { const base = b.scene ? SCENES[b.scene] : b.ch ? chapterScene(b.ch) : endScene; const sc = { ...base, d: Math.max(base.d, at + vlen + .35) };
    if (b.fit) { sc.d = at + vlen + .35; sc.speed = base.d / sc.d; }
    if (b.ch) chap = b.ch; it = push({ kind: 'scene', d: sc.d, sc, id: b.scene ?? (b.ch ? 'ch' : 'end') }); ev.push({ t: it.t0, type: b.end ? 'rise' : 'whoosh' }, ...sceneEvents(base, 0).filter(e => e.t / (sc.speed ?? 1) < sc.d).map(e => ({ ...e, t: it.t0 + e.t / (sc.speed ?? 1) }))); }
  else { const s = segFor(b); const n = s.cap ? 954 : Math.round((s.b - s.a) / s.sp * FPS);
    it = push({ kind: 'seg', d: n / FPS, s, id: b.seg, n, f0: frameBase, chap, fromZ: prev?.kind === 'seg' ? zoomAtEnd(prev.s) : null, fromA: prev?.s?.a, run0: prev?.kind === 'seg' ? prev.run0 : T });
    ev.push({ t: it.t0 + .12, type: 'pop' }); frameBase += n; segOrder.push(key(s)); }
  if (b.vo) VO.push({ from: b.vo[0], to: b.vo[1], t: it.t0 + at });
  if (b.react) REACT.push([it.t0 + b.react[0], b.react[1]]);
  it.head = b.head;
  prev = it;
}
export const DURATION = T;

// ---------- canvases ----------
const paper = createCanvas(W, H); { const g = paper.getContext('2d'); g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 20; x < W; x += 40) for (let y = 20; y < H; y += 40) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }
const src = createCanvas(SW, SH), sg = src.getContext('2d'); const tiny = createCanvas(400, 400), tg = tiny.getContext('2d');
// text-only blur: inside each private region, find every line of text and blur just that line (rounded pill)
function textLines(px, py, pw, ph) {
  const id = sg.getImageData(px, py, pw, ph).data, lum = new Uint8Array(pw * ph), hist = new Uint32Array(256);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) { const l = (id[i] * 3 + id[i + 1] * 6 + id[i + 2]) / 10 | 0; lum[j] = l; hist[l]++; }
  let bgL = 0; for (let l = 1; l < 256; l++) if (hist[l] > hist[bgL]) bgL = l;
  const ink = j => Math.abs(lum[j] - bgL) > 38, rows = [];
  for (let y = 0; y < ph; y++) { let c = 0; for (let x = 0; x < pw; x++) if (ink(y * pw + x)) c++; rows.push(c > 1); }
  const lines = []; let y0 = -1, gap = 0;
  for (let y = 0; y <= ph; y++) { if (y < ph && rows[y]) { if (y0 < 0) y0 = y; gap = 0; } else if (y0 >= 0 && ++gap > 3 || y === ph && y0 >= 0) { const y1 = y - gap + 1; if (y1 - y0 >= 5) lines.push([y0, Math.min(ph, y1)]); y0 = -1; gap = 0; } }
  const out = [];
  for (const [ya, yb] of lines) { const cols = new Uint8Array(pw); for (let y = ya; y < yb; y++) for (let x = 0; x < pw; x++) if (ink(y * pw + x)) cols[x] = 1;
    let xa = -1, g2 = 0; for (let x = 0; x <= pw; x++) { if (x < pw && cols[x]) { if (xa < 0) xa = x; g2 = 0; } else if (xa >= 0 && (++g2 > 34 || x === pw)) { const xb = x - g2 + 1; if (xb - xa > 6) out.push([px + xa, py + ya, xb - xa, yb - ya]); xa = -1; g2 = 0; } } }
  return out; }
function pill(x, y, w, h) { const p = Math.max(5, h * .35); x -= p; y -= p * .7; w += p * 2; h += p * 1.4; x = Math.max(0, x); y = Math.max(0, y); w = Math.min(SW - x, w); h = Math.min(SH - y, h);
  const tw = Math.max(2, Math.round(w / 9)), th = Math.max(2, Math.round(h / 9)); tg.imageSmoothingEnabled = true; tg.clearRect(0, 0, 400, 400); tg.drawImage(src, x, y, w, h, 0, 0, tw, th);
  sg.save(); sg.beginPath(); sg.roundRect(x, y, w, h, Math.min(h / 2, 18)); sg.clip(); sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high'; sg.drawImage(tiny, 0, 0, tw, th, x, y, w, h); sg.restore(); }
function blurBoxes(it, fi0) { const s = it.s, L = []; const fi = fi0 * s.sp / (s.sp0 ?? s.sp); const F = FACE(s.a), fx0 = F.x - F.r - 40, fx1 = F.x + F.r + 40, fy0 = F.y - F.r - 40, fy1 = F.y + F.r + 40;
  if (!s.cap && !s.capsub) L.push(TABS); if (CLAUDE.has(it.id) || (it.id === 'repo' && fi >= 262)) L.push(SIDE);
  for (const b of s.blur ?? []) if (b.length < 6 || (fi >= b[4] && fi < b[5])) L.push(b);
  const P = []; for (const [x, y, w, h] of L) P.push(...textLines(Math.round(x * SW), Math.round(y * SH), Math.round(w * SW), Math.round(h * SH)));
  for (let [x, y, w, h] of P) { if (y < fy1 && y + h > fy0 && x + w > fx0 && x < fx1) { if (x < fx0 - 10) w = fx0 - 10 - x; else continue; } pill(x, y, w, h); } }

// ---------- face bubble ----------
let ENV = []; try { ENV = JSON.parse(fs.readFileSync(V2 + 'env.json')); } catch {}
const FACE = a => a < 200 ? { x: 1644 * SW / 1924, y: 205 * SW / 1924, r: 163 * SW / 1924 } : { x: 1762 * SW / 1924, y: 912 * SW / 1924, r: 163 * SW / 1924 };
const fb = { x: null, y: null, r: null };
function adjustZ(z, f) { let [x, y, w, h] = z; const fx0 = (f.x - f.r) / SW, fx1 = (f.x + f.r) / SW, fy0 = (f.y - f.r) / SH, fy1 = (f.y + f.r) / SH;
  const ox = x < fx1 && x + w > fx0, oy = y < fy1 && y + h > fy0; if (!(ox && oy)) return z; const inX = x <= fx0 && x + w >= fx1, inY = y <= fy0 && y + h >= fy1; if (inX && inY) return z;
  if (!inX && x + w > fx0 && x + w - fx0 < .09) x = fx0 - w; else if (!inX) x = Math.min(fx1, 1) - w; else if (!inY && y + h < fy1) y = Math.min(fy1, 1) - h;
  return [clamp(x, 0, 1 - w), clamp(y, 0, 1 - h), w, h]; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function text(g, s, x, y, font, col, align = 'left') { g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function faceBubble(g, t, z, f, segT) {
  const [zx, zy, zw] = z, sc = WIN.w / (zw * SW); const mx = WIN.x + (f.x - zx * SW) * sc, my = WIN.y + (f.y - zy * SH) * sc, mr = f.r * sc;
  const inside = mx - mr > WIN.x - mr * .35 && mx + mr < WIN.x + WIN.w + mr * .35 && my - mr > WIN.y - mr * .35 && my + mr < WIN.y + WIN.h + mr * .35;
  let tx, ty, tr; if (inside) { tx = mx; ty = my; tr = mr * 1.07; } else { tr = 150; tx = WIN.x + WIN.w - tr * .78; ty = WIN.y + WIN.h - tr * .78; }
  if (fb.x == null || segT < 1 / 30) { fb.x = tx; fb.y = ty; fb.r = tr; } const kk = inside ? .55 : .18; fb.x = lerp(fb.x, tx, kk); fb.y = lerp(fb.y, ty, kk); fb.r = lerp(fb.r, tr, kk);
  const e = ENV[Math.min(ENV.length - 1, Math.round(t * 30))] ?? 0;
  let rk = 0, rs = null; for (const [rt, st] of REACT) { const d = t - rt; if (d > -.1 && d < 2.6) { rk = Math.max(rk, d < .35 ? back(clamp(d / .35)) : d > 2.1 ? 1 - ease(clamp((d - 2.1) / .5)) : 1); rs = st; } }
  const enter = out(clamp(segT / .4)); const breathe = (1 + .012 * Math.sin(t * 2.1) + .02 * e) * lerp(.6, 1, enter);
  const R = fb.r * breathe * (1 + .28 * rk), cx = fb.x + Math.sin(t * 1.3) * 2 - rk * 26, cy = fb.y + Math.cos(t * 1.7) * 2 - rk * 26;
  g.save(); g.globalAlpha = enter; g.shadowColor = 'rgba(40,25,10,.28)'; g.shadowBlur = 34; g.shadowOffsetY = 10; g.beginPath(); g.arc(cx, cy, R + 7, 0, 7); g.fillStyle = '#FFF'; g.fill(); g.restore();
  g.save(); g.globalAlpha = enter; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); const sr = f.r * .97; g.drawImage(src, f.x - sr, f.y - sr, sr * 2, sr * 2, cx - R, cy - R, R * 2, R * 2); g.restore();
  const rw = 3 + 9 * e; g.save(); g.strokeStyle = C.acc; g.globalAlpha = enter * (.35 + .65 * clamp(e * 1.5 + rk)); g.lineWidth = rw; g.shadowColor = 'rgba(217,119,87,.6)'; g.shadowBlur = 16 * e; g.beginPath(); g.arc(cx, cy, R + 7 + rw / 2, 0, 7); g.stroke(); g.restore();
  if (rs && rk > 0) { g.save(); g.globalAlpha = clamp(rk * 1.5); g.font = '700 34px Hand'; const tw = g.measureText(rs).width, pw = tw + 44, ph = 58; const sx = cx - R * .55 - pw, sy = cy - R * .75 - ph;
    g.translate(sx + pw / 2, sy + ph / 2); g.rotate(-.07); g.scale(lerp(.6, 1, rk), lerp(.6, 1, rk)); g.shadowColor = 'rgba(40,25,10,.2)'; g.shadowBlur = 14; g.shadowOffsetY = 5; rr(g, -pw / 2, -ph / 2, pw, ph, 14); g.fillStyle = C.acc; g.fill(); g.shadowColor = 'transparent';
    text(g, rs, 0, 2, '700 34px Hand', '#FFF', 'center'); g.restore(); }
}
function fitZ(z) { let [x, y, w, h] = z; const a = WIN.w / WIN.h, sa = (w * SW) / (h * SH);
  if (sa > a) { const nh = (w * SW / a) / SH; y -= (nh - h) / 2; h = nh; } else { const nw = (h * SH * a) / SW; x -= (nw - w) / 2; w = nw; }
  if (w > 1) { w = 1; h = (SW / a) / SH; } if (h > 1) { h = 1; w = (SH * a) / SW; } return [clamp(x, 0, 1 - w), clamp(y, 0, 1 - h), w, h]; }
function topBar(g, chapLabel, srcT) {
  g.fillStyle = C.acc; g.beginPath(); g.arc(WIN.x + 8, 46, 7, 0, 7); g.fill(); text(g, 'SAP vibe coded', WIN.x + 26, 47, '600 24px Inter', C.ink);
  if (chapLabel) { g.font = '600 24px Inter'; const bw = g.measureText('SAP vibe coded').width; text(g, '/  ' + chapLabel.replace(/^\d+ · /, ''), WIN.x + 40 + bw, 47, '500 24px Inter', C.mute); }
  if (srcT != null) { const x1 = WIN.x + WIN.w, bw = 260, bx = x1 - bw; text(g, 'real time', bx - 190, 47, '500 20px Inter', C.mute); text(g, mmss(srcT), bx - 18, 47, '600 24px Mono', C.ink, 'right');
    rr(g, bx, 41, bw, 12, 6); g.fillStyle = C.line; g.fill(); rr(g, bx, 41, Math.max(12, bw * clamp(srcT / 1800)), 12, 6); g.fillStyle = C.acc; g.fill(); text(g, '30:00', x1, 68, '400 15px Mono', C.mute, 'right'); } }
function label(g, s, k) { if (k <= 0) return; g.save(); g.font = '600 32px Inter'; const tw = g.measureText(s).width; const pw = tw + 96, ph = 66, x = W / 2 - pw / 2, y = WIN.y + WIN.h + 26;
  const e = back(clamp(k)); g.globalAlpha = clamp(k * 2.5); g.translate(W / 2, y + ph / 2); g.scale(lerp(.9, 1, e), lerp(.9, 1, e)); g.translate(-W / 2, -(y + ph / 2));
  g.shadowColor = 'rgba(60,40,20,.14)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rr(g, x, y, pw, ph, 14); g.fillStyle = C.card; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = C.line; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = C.acc; g.beginPath(); g.arc(x + 34, y + ph / 2, 7, 0, 7); g.fill(); text(g, s, x + 58, y + ph / 2 + 1, '600 32px Inter', C.ink); g.restore(); }
function badge(g, s, k) { if (k <= 0) return; g.save(); g.globalAlpha = clamp(k * 3); g.font = '600 24px Inter'; const tw = g.measureText(s).width, pw = tw + 48, x = WIN.x + WIN.w - pw - 22, y = WIN.y + 22;
  rr(g, x, y, pw, 48, 24); g.fillStyle = 'rgba(31,30,27,.88)'; g.fill(); text(g, s, x + 24, y + 25, '600 24px Inter', '#FFF'); g.restore(); }
function windowFrame(g, z, alpha, scale) { const [zx, zy, zw, zh] = z; g.save(); g.globalAlpha = alpha;
  g.translate(WIN.x + WIN.w / 2, WIN.y + WIN.h / 2); g.scale(scale, scale); g.translate(-(WIN.x + WIN.w / 2), -(WIN.y + WIN.h / 2));
  g.shadowColor = 'rgba(60,40,20,.22)'; g.shadowBlur = 50; g.shadowOffsetY = 18; rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.fillStyle = '#111'; g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.clip(); g.drawImage(src, zx * SW, zy * SH, zw * SW, zh * SH, WIN.x, WIN.y, WIN.w, WIN.h); g.restore();
  rr(g, WIN.x, WIN.y, WIN.w, WIN.h, 22); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
function highlight(g, hi, z, k) { if (!hi || k <= 0) return; const [zx, zy, zw, zh] = z; const sx = WIN.w / zw, sy = WIN.h / zh; const x = WIN.x + (hi[0] - zx) * sx, y = WIN.y + (hi[1] - zy) * sy, w = hi[2] * sx, h = hi[3] * sy; g.save();
  g.fillStyle = `rgba(217,119,87,${.10 * clamp(k)})`; rr(g, x - 10, y - 8, w + 20, h + 16, 12); g.fill(); g.strokeStyle = C.acc; g.lineWidth = 4; g.setLineDash([2000]); g.lineDashOffset = 2000 * (1 - out(clamp(k))); g.stroke(); g.restore(); }

// hide the face circle baked into the screen recording: fill it with the colour around it
function patchFace(s) { const F = s.cap || s.capsub ? { x: 1759, y: 909, r: 163 } : FACE(s.a); const R0 = F.r + 12, n = 96, R1 = F.r + 6;
  // fill each wedge of the circle with the colour just outside it, so the patch continues the surroundings
  const col = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = clamp(Math.round(F.x + Math.cos(a) * R0), 0, SW - 1), y = clamp(Math.round(F.y + Math.sin(a) * R0), 0, SH - 1); const d = sg.getImageData(x, y, 1, 1).data; col.push(`rgb(${d[0]},${d[1]},${d[2]})`); }
  for (let i = 0; i < n; i++) { const a0 = (i - .6) / n * Math.PI * 2, a1 = (i + .6) / n * Math.PI * 2; sg.fillStyle = col[i]; sg.beginPath(); sg.moveTo(F.x, F.y); sg.arc(F.x, F.y, R1, a0, a1); sg.closePath(); sg.fill(); } }
// zoom keyframes: zk = [[rawSecond, [x,y,w,h]], ...] in source fractions, eased between keys
function zoomAt(s, srcT) { if (!s.zk) return s.z; const K = s.zk; if (srcT <= K[0][0]) return K[0][1]; if (srcT >= K[K.length - 1][0]) return K[K.length - 1][1];
  for (let i = 0; i < K.length - 1; i++) if (srcT < K[i + 1][0]) { const e = ease(clamp((srcT - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[i][1].map((v, j) => lerp(v, K[i + 1][1][j], e)); } }
function reactAt(t) { let rk = 0, rs = null; for (const [rt, st] of REACT) { const d = t - rt; if (d > -.1 && d < 2.6) { rk = Math.max(rk, d < .35 ? back(clamp(d / .35)) : d > 2.1 ? 1 - ease(clamp((d - 2.1) / .5)) : 1); rs = st; } } return [rk, rs]; }
function sticker(q, x, y, s, rk, size = 34) { if (!s || rk <= 0) return; q.save(); q.globalAlpha = clamp(rk * 1.5); q.font = `700 ${size}px Hand`; const tw = q.measureText(s).width, pw = tw + size * 1.3, ph = size * 1.7;
  q.translate(x, y); q.rotate(-.07); q.scale(lerp(.6, 1, rk), lerp(.6, 1, rk)); q.shadowColor = 'rgba(40,25,10,.2)'; q.shadowBlur = 14; q.shadowOffsetY = 5; rr(q, -pw / 2, -ph / 2, pw, ph, 16); q.fillStyle = C.acc; q.fill(); q.shadowColor = 'transparent';
  text(q, s, 0, 2, `700 ${size}px Hand`, '#FFF', 'center'); q.restore(); }
const envAt = t => ENV[Math.min(ENV.length - 1, Math.round(t * 30))] ?? 0;

// ---------- frame ----------
const itemAt = t => items.find(x => t >= x.t0 && t < x.t1) ?? items[items.length - 1];
function draw(g, t) {
  const it = itemAt(t), lt = t - it.t0;
  if (it.kind === 'scene') { drawScene(g, it.sc, lt * (it.sc.speed ?? 1), paper); return; }
  g.drawImage(paper, 0, 0);
  const s = it.s, fi = Math.min(it.n - 1, Math.floor(lt * FPS)); blurBoxes(it, fi); patchFace(s);
  const srcT = s.a + lt * s.sp, face = FACE(s.a); let z = fitZ(zoomAt(s, srcT));
  if (it.fromZ) { const f = fitZ(it.fromZ), e = ease(clamp(lt / .7)); z = z.map((v, j) => lerp(f[j], v, e)); }
  const p = .035 * ease(clamp(lt / it.d)); z = [z[0] + z[2] * p / 2, z[1] + z[3] * p / 2, z[2] * (1 - p), z[3] * (1 - p)];
  const ent = it.fromZ ? 1 : out(clamp(lt / .45));
  topBar(g, it.chap, s.cap || s.capsub ? null : srcT); windowFrame(g, z, ent, lerp(.94, 1, ent)); highlight(g, s.hi, z, (lt - .5) / .6);
  if (s.clock) badge(g, `${Math.round(s.sp)}× timelapse  ·  ${Math.floor((s.b - s.a) / 60)}:${String(Math.round((s.b - s.a) % 60)).padStart(2, '0')} of waiting skipped`, lt / .3);
  label(g, s.lab, lt / .35);
  if (!ISREEL) { const enter = out(clamp((t - it.run0) / .5)), [rk, rs] = reactAt(t); const h = presenter(g, 1800, 1072, .72, { t, e: envAt(t), point: clamp(1 - Math.abs(lt - 1.2) / 1.2) * .9 + rk * .5, side: -1, enter });
    sticker(g, h.headX - 150, h.headY - 90, rs, rk); }
}

// ---------- 9:16 reel layout ----------
const OW = ISREEL ? 1080 : W, OH = ISREEL ? 1920 : H;
const vc = createCanvas(OW, OH), vg = vc.getContext('2d');
const paperV = createCanvas(1080, 1920); { const q = paperV.getContext('2d'); q.fillStyle = '#FBFAF6'; q.fillRect(0, 0, 1080, 1920); q.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 20; x < 1080; x += 40) for (let y = 20; y < 1920; y += 40) { q.beginPath(); q.arc(x, y, 1.6, 0, 7); q.fill(); } }
function wrap(q, s, maxW) { const words = s.split(' '), L = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (q.measureText(t).width > maxW && cur) { L.push(cur); cur = w; } else cur = t; } if (cur) L.push(cur); return L; }
const PANEL = { sx: 50, sy: 36, sw: 1820, sh: 1030, x: 20, y: 600, w: 1040 }; PANEL.h = Math.round(PANEL.w * PANEL.sh / PANEL.sw);
function compose(t) { if (!ISREEL) return c; const it = itemAt(t), lt = t - it.t0;
  vg.drawImage(paperV, 0, 0);
  vg.fillStyle = C.acc; vg.beginPath(); vg.arc(400, 240, 8, 0, 7); vg.fill(); text(vg, 'SAP vibe coded', 420, 241, '600 30px Inter', C.mute);
  if (it.head) { const k = out(clamp(lt / .35)); vg.save(); vg.globalAlpha = k; vg.font = '700 78px Hand'; const L = wrap(vg, it.head, 960).slice(0, 3); const y0 = 440 - (L.length - 1) * 46 + (1 - k) * 24;
    L.forEach((l, i) => text(vg, l, 540, y0 + i * 92, '700 78px Hand', i === L.length - 1 && /CPI|30 min|live|zip|browser|bug/.test(l) ? C.acc : C.ink, 'center')); vg.restore(); }
  const P = PANEL; vg.save(); vg.shadowColor = 'rgba(60,40,20,.20)'; vg.shadowBlur = 40; vg.shadowOffsetY = 14; rr(vg, P.x, P.y, P.w, P.h, 26); vg.fillStyle = '#FBFAF6'; vg.fill(); vg.restore();
  vg.save(); rr(vg, P.x, P.y, P.w, P.h, 26); vg.clip(); vg.drawImage(c, P.sx, P.sy, P.sw, P.sh, P.x, P.y, P.w, P.h); vg.restore();
  rr(vg, P.x, P.y, P.w, P.h, 26); vg.strokeStyle = 'rgba(0,0,0,.10)'; vg.lineWidth = 2; vg.stroke();
  { const [rk, rs] = reactAt(t), it2 = itemAt(t), lt2 = t - it2.t0; const h = presenter(vg, 540, 1700, 1.0, { t, e: envAt(t), point: (it2.kind === 'seg' ? .9 : .35) * clamp(1 - Math.abs(lt2 - 1.4) / 1.4) + .1, side: -1, enter: out(clamp(t / .5)) });
    sticker(vg, h.headX + 240, h.headY - 40, rs, rk, 46); }
  const by = 170; rr(vg, 140, by, 800, 10, 5); vg.fillStyle = C.line; vg.fill(); rr(vg, 140, by, Math.max(10, 800 * clamp(t / DURATION)), 10, 5); vg.fillStyle = C.acc; vg.fill();
  return vc; }

// big face bubble under the panel (face clip cut from the recording, ring follows the voice)
const FR = 300, FFS = FR * FR * 4, faceC = createCanvas(FR, FR), fcg = faceC.getContext('2d'); let faceFd = null, faceN = 0; const fbuf2 = Buffer.alloc(FFS);
if (ISREEL && fs.existsSync(V2 + 'face.rgba')) { faceFd = fs.openSync(V2 + 'face.rgba', 'r'); faceN = Math.floor(fs.statSync(V2 + 'face.rgba').size / FFS); }
function bigFace(t) { const cx = 540, cy = 1420, e = ENV[Math.min(ENV.length - 1, Math.round(t * 30))] ?? 0;
  let rk = 0, rs = null; for (const [rt, st] of REACT) { const d = t - rt; if (d > -.1 && d < 2.6) { rk = Math.max(rk, d < .35 ? back(clamp(d / .35)) : d > 2.1 ? 1 - ease(clamp((d - 2.1) / .5)) : 1); rs = st; } }
  const enter = out(clamp(t / .5)), R = 150 * (1 + .012 * Math.sin(t * 2.1) + .025 * e + .12 * rk) * lerp(.7, 1, enter), x = cx + Math.sin(t * 1.3) * 2, y = cy + Math.cos(t * 1.7) * 2;
  vg.save(); vg.globalAlpha = enter; vg.shadowColor = 'rgba(40,25,10,.28)'; vg.shadowBlur = 36; vg.shadowOffsetY = 12; vg.beginPath(); vg.arc(x, y, R + 8, 0, 7); vg.fillStyle = '#FFF'; vg.fill(); vg.restore();
  if (faceFd != null && faceN) { fs.readSync(faceFd, fbuf2, 0, FFS, (Math.floor(t * 30) % faceN) * FFS); fcg.putImageData(new ImageData(new Uint8ClampedArray(fbuf2.buffer, fbuf2.byteOffset, FFS), FR, FR), 0, 0);
    vg.save(); vg.globalAlpha = enter; vg.beginPath(); vg.arc(x, y, R, 0, 7); vg.clip(); vg.drawImage(faceC, 8, 8, FR - 16, FR - 16, x - R, y - R, R * 2, R * 2); vg.restore(); }
  const rw = 4 + 10 * e; vg.save(); vg.strokeStyle = C.acc; vg.globalAlpha = enter * (.4 + .6 * clamp(e * 1.5 + rk)); vg.lineWidth = rw; vg.shadowColor = 'rgba(217,119,87,.6)'; vg.shadowBlur = 18 * e; vg.beginPath(); vg.arc(x, y, R + 8 + rw / 2, 0, 7); vg.stroke(); vg.restore();
  if (rs && rk > 0) { vg.save(); vg.globalAlpha = clamp(rk * 1.5); vg.font = '700 44px Hand'; const tw = vg.measureText(rs).width, pw = tw + 56, ph = 72; vg.translate(x + R * .55 + pw / 2, y - R * .7); vg.rotate(-.07); vg.scale(lerp(.6, 1, rk), lerp(.6, 1, rk));
    vg.shadowColor = 'rgba(40,25,10,.2)'; vg.shadowBlur = 14; vg.shadowOffsetY = 5; rr(vg, -pw / 2, -ph / 2, pw, ph, 16); vg.fillStyle = C.acc; vg.fill(); vg.shadowColor = 'transparent'; text(vg, rs, 0, 2, '700 44px Hand', '#FFF', 'center'); vg.restore(); } }

// ---------- main ----------
const arg = process.argv[2];
if (arg === '--prep') {
  fs.writeFileSync(V2 + 'timeline.json', JSON.stringify(items.map(i => ({ kind: i.kind, id: i.id, t0: +i.t0.toFixed(3), d: +i.d.toFixed(3) })), null, 1));
  fs.writeFileSync(V2 + 'events.json', JSON.stringify(ev.sort((a, b) => a.t - b.t)));
  const fc = VO.map((v, i) => `[0:a]atrim=${v.from}:${v.to},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(v.to - v.from - .05).toFixed(3)}:d=0.05,adelay=${Math.round(v.t * 1000)}:all=1[v${i}]`).join(';') + ';' + VO.map((_, i) => `[v${i}]`).join('') + `amix=inputs=${VO.length}:normalize=0,apad=whole_dur=${T.toFixed(3)},atrim=0:${T.toFixed(3)}[o]`;
  const vof = new URL(VOF, import.meta.url).pathname;
  if (fs.existsSync(vof)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', vof, '-filter_complex', fc, '-map', '[o]', '-ar', '48000', '-ac', '2', V2 + 'vo.wav']);
  else { console.log('NO VOICE FILE', vof, '- silent placeholder'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', T.toFixed(3), V2 + 'vo.wav']); }
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', V2 + 'vo.wav', '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const n = raw.length / 2, win = 1600, env = []; let mx = 1e-6; for (let i = 0; i < n / win; i++) { let s = 0; for (let j = 0; j < win && (i * win + j) < n; j++) { const v = raw.readInt16LE((i * win + j) * 2) / 32768; s += v * v; } const r = Math.sqrt(s / win); env.push(r); mx = Math.max(mx, r); }
  let sm = 0; fs.writeFileSync(V2 + 'env.json', JSON.stringify(env.map(r => { sm = Math.max(r / mx * 1.4, sm * .82); return +clamp(sm).toFixed(3); })));
  fs.writeFileSync(LIST, segOrder.map(k => `file '${k}.mp4'`).join('\n'));
  console.log('duration', T.toFixed(2), 'vo', VO.length, 'events', ev.length); process.exit(0);
}
const c = createCanvas(W, H), g = c.getContext('2d'); const FS = SW * SH * 4;
const stills = (process.argv.find(a => a.startsWith('--stills=')) ?? '').slice(9).split(',').filter(Boolean).map(Number);
if (stills.length) {
  for (const t of stills) { const it = itemAt(t);
    if (it.kind === 'seg') { const lfr = Math.min(it.n - 1, Math.floor((t - it.t0) * FPS)); const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', `../edit/segs/${key(it.s)}.mp4`, '-vf', `select=eq(n\\,${lfr})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: FS * 2 });
      sg.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer, buf.byteOffset, FS), SW, SH), 0, 0); for (let k = 0; k < 12; k++) draw(g, t - (11 - k) / FPS); }
    draw(g, t); fs.writeFileSync(`${arg}-${t}.png`, await compose(t).encode('png')); console.log('still', t, it.id); }
  process.exit(0);
}
const dec = spawn('ffmpeg', ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', LIST, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
let srcFrame = -1; const chunks = []; let have = 0, wake = null, ended = false; const fbuf = Buffer.allocUnsafe(FS);
dec.stdout.on('data', d => { chunks.push(d); have += d.length; if (have > FS * 3) dec.stdout.pause(); if (wake) { const w = wake; wake = null; w(); } });
dec.stdout.on('end', () => { ended = true; if (wake) wake(); });
async function readFrame() { while (have < FS) { if (ended) throw new Error('decoder ended at ' + srcFrame); await new Promise(r => wake = r); }
  let off = 0; while (off < FS) { const ch = chunks[0], n = Math.min(ch.length, FS - off); ch.copy(fbuf, off, 0, n); off += n; if (n === ch.length) chunks.shift(); else chunks[0] = ch.subarray(n); }
  have -= FS; if (have < FS * 2) dec.stdout.resume(); return fbuf; }
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${OW}x${OH}`, '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', arg], { stdio: ['pipe', 'inherit', 'inherit'] });
const N = process.env.NF ? +process.env.NF : Math.round(DURATION * FPS), t0 = Date.now();
for (let i = 0; i < N; i++) { const t = i / FPS, it = itemAt(t);
  if (it.kind === 'seg') { const fr = it.f0 + Math.min(it.n - 1, Math.floor((t - it.t0) * FPS)); while (srcFrame < fr) { const b = await readFrame(); srcFrame++; if (srcFrame === fr) sg.putImageData(new ImageData(new Uint8ClampedArray(b.buffer, b.byteOffset, FS), SW, SH), 0, 0); } }
  draw(g, t); if (!enc.stdin.write(compose(t).data())) await new Promise(r => enc.stdin.once('drain', r));
  if (i % 900 === 0) console.log(`frame ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
enc.stdin.end(); await new Promise(r => enc.on('close', r)); dec.kill(); console.log('done', arg, DURATION.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's');
