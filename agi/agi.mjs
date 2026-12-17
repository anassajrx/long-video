// "is this agi?"-style selfie reel compositor. 1080x1920, 30 fps.
// node agi.mjs --story out.jpg   |   node agi.mjs out.mp4
import fs from 'fs'; import { spawn, execFileSync } from 'child_process'; import { createRequire } from 'module';
const require = createRequire('/home/user/long-video/studio/package.json');
const { GlobalFonts, createCanvas, ImageData, loadImage } = require('@napi-rs/canvas');
const FD = '/home/user/long-video/studio/node_modules/@fontsource/';
for (const w of [800, 900]) GlobalFonts.registerFromPath(FD + `inter/files/inter-latin-${w}-normal.woff2`, 'Grot');
GlobalFonts.registerFromPath(FD + 'instrument-serif/files/instrument-serif-latin-400-normal.woff2', 'Serif');
GlobalFonts.registerFromPath(FD + 'instrument-serif/files/instrument-serif-latin-400-italic.woff2', 'SerifI');
GlobalFonts.registerFromPath(FD + 'inter/files/inter-latin-600-normal.woff2', 'Label');
const DIR = '/home/user/long-video/agi/';
const W = 1080, H = 1920, SW = 720, SH = 1280, S = 1.5, FPS = 30, NF = 993;
const CREAM = '#efe6d2', RED = '#e0301e', BLACK = '#111', YEL = '#f4c518', BLUE = '#1d3fd0';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x), 3);
const back = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(12345);
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- shots, cut on clause starts (whisper word times) ----
const SH_ = [[0, 'lid'], [1.10, 'slabs'], [4.04, 'plain'], [5.00, 'space'], [5.84, 'particles'], [7.88, 'eye'], [10.60, 'poster'],
  [12.34, 'flash'], [14.84, 'blink'], [16.58, 'tunnel'], [20.70, 'film'], [23.80, 'gallery'], [26.46, 'mosaic'], [28.46, 'loop']];
const SHOTS = SH_.map(([t, n], k) => ({ n, k, f0: Math.round(t * FPS), f1: k < SH_.length - 1 ? Math.round(SH_[k + 1][0] * FPS) : NF }));
const TRANS = { slabs: 'glitch', plain: 'rip', space: 'flash', particles: 'glitch', eye: 'flash', poster: 'rip', flash: 'glitch', blink: 'cut', tunnel: 'flash', film: 'glitch', gallery: 'flash', mosaic: 'rip', loop: 'glitch' };
const shotAt = i => SHOTS.find(s => i >= s.f0 && i < s.f1);
const WORDS = { one1: 31.14, of: 32.18, one2: 32.54 };

// ---- face landmarks (source px), smoothed ----
const FR = JSON.parse(fs.readFileSync(DIR + 'face.json'));
const FACE = [];
for (let i = 0; i < NF; i++) { const f = {}; for (const k of ['top', 'chin', 'le', 're', 'mouth', 'ml', 'mr', 'lo', 'ro', 'nose']) {
  let x = 0, y = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(NF - 1, i + 2); j++) { const p = FR[j] && FR[j][k]; if (p) { x += p[0]; y += p[1]; n++; } }
  f[k] = [x / n, y / n]; }
  f.cx = (f.lo[0] + f.ro[0]) / 2; f.fh = f.chin[1] - f.top[1]; f.hw = (f.ro[0] - f.lo[0]) / 2; FACE.push(f); }
const O = p => [p[0] * S, p[1] * S];

// ---- canvases ----
const out = createCanvas(W, H), g = out.getContext('2d');
const srcC = createCanvas(SW, SH), srcG = srcC.getContext('2d');
const perC = createCanvas(SW, SH), perG = perC.getContext('2d');
const bigP = createCanvas(W, H), bigPG = bigP.getContext('2d');   // person cutout at output res
const prev = createCanvas(W, H), prevG = prev.getContext('2d');
const tmp = createCanvas(W, H), tmpG = tmp.getContext('2d');
const plate = await loadImage(DIR + 'plate.png');
let srcData = null, maskData = null;
function setFrame(rgb, m) {
  srcData = new Uint8ClampedArray(rgb.buffer, rgb.byteOffset, SW * SH * 4);
  srcG.putImageData(new ImageData(srcData, SW, SH), 0, 0);
  const pd = new Uint8ClampedArray(srcData); for (let p = 0, q = 3; p < SW * SH; p++, q += 4) pd[q] = clamp((m[p] - 32) / 110) * 255;
  perG.putImageData(new ImageData(pd, SW, SH), 0, 0); maskData = pd;
  bigPG.clearRect(0, 0, W, H); bigPG.drawImage(perC, 0, 0, W, H);
}
// paper grain
const grains = [0, 1, 2].map(() => { const c = createCanvas(W / 2, H / 2), x = c.getContext('2d'), d = x.createImageData(W / 2, H / 2);
  for (let p = 0; p < d.data.length; p += 4) { const v = 128 + (rnd() - .5) * 90; d.data[p] = d.data[p + 1] = d.data[p + 2] = v; d.data[p + 3] = 255; } x.putImageData(d, 0, 0); return c; });
const fibre = (() => { const c = createCanvas(W, H), x = c.getContext('2d'); x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 2600; k++) { x.strokeStyle = `rgba(${rnd() < .5 ? '90,70,40' : '255,255,255'},${.04 + rnd() * .07})`; x.lineWidth = .6 + rnd();
    const a = rnd() * 6.28, l = 6 + rnd() * 26, px = rnd() * W, py = rnd() * H; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  const gr = x.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1300); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,40,10,.22)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); return c; })();

// ---- halftone: 45deg dot screen of a canvas (with alpha) ----
const lowC = createCanvas(W, H), lowG = lowC.getContext('2d');
function halftone(src, sx, sy, sw, sh, w, h, cell, ink, paper, opt = {}) {
  const k = 3, gw = Math.ceil(w / k), gh = Math.ceil(h / k);
  lowG.clearRect(0, 0, gw, gh); lowG.drawImage(src, sx, sy, sw, sh, 0, 0, gw, gh);
  const L = lowG.getImageData(0, 0, gw, gh).data;
  const c = createCanvas(w, h), x = c.getContext('2d'), d = x.createImageData(w, h), D = d.data;
  const inv = 1 / cell, r2 = Math.SQRT1_2, lo = opt.lo ?? .1, hi = opt.hi ?? .82, rs = cell * .74, wave = opt.wave;
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const ai = (Math.min(gh - 1, (y / k) | 0) * gw + Math.min(gw - 1, (xx / k) | 0)) * 4, al = L[ai + 3]; const o = (y * w + xx) * 4;
    if (al < 8) continue;
    const u = (xx + y) * r2, v = (y - xx) * r2, cu = (Math.floor(u * inv) + .5) * cell, cv = (Math.floor(v * inv) + .5) * cell;
    const cx = (cu - cv) * r2, cy = (cu + cv) * r2, du = u - cu, dv = v - cv, dd = Math.sqrt(du * du + dv * dv);
    const si = (clamp((cy / k) | 0, 0, gh - 1) * gw + clamp((cx / k) | 0, 0, gw - 1)) * 4;
    const lum = (L[si] * .3 + L[si + 1] * .59 + L[si + 2] * .11) / 255, dark0 = 1 - clamp((lum - lo) / (hi - lo)), dark = opt.inv ? 1 - dark0 : dark0;
    const cov = clamp(rs * Math.sqrt(dark) - dd + .5);
    if (paper) { D[o] = paper[0] + (ink[0] - paper[0]) * cov; D[o + 1] = paper[1] + (ink[1] - paper[1]) * cov; D[o + 2] = paper[2] + (ink[2] - paper[2]) * cov; D[o + 3] = al; }
    else { D[o] = ink[0]; D[o + 1] = ink[1]; D[o + 2] = ink[2]; D[o + 3] = cov * al; }
  }
  x.putImageData(d, 0, 0); return c;
}
function silhouette(src, col) { const c = createCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }
function sticker(ctx, layer, x, y, w, h, border = 10, shadow = true) {
  if (shadow) { const sm = createCanvas(Math.ceil(w / 10), Math.ceil(h / 10)), s = sm.getContext('2d'); s.drawImage(silhouette(layer, '#000'), 0, 0, sm.width, sm.height);
    ctx.save(); ctx.globalAlpha = .38; ctx.drawImage(sm, x + 16, y + 26, w + 30, h + 30); ctx.restore(); }
  if (border) { const wh = silhouette(layer, '#f7f2e6'); for (let a = 0; a < 12; a++) ctx.drawImage(wh, x + Math.cos(a / 12 * 6.283) * border, y + Math.sin(a / 12 * 6.283) * border, w, h); }
  ctx.drawImage(layer, x, y, w, h);
}
function redDot(ctx, x, y, r, a = 1) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
  gr.addColorStop(0, 'rgba(255,70,40,.75)'); gr.addColorStop(.25, 'rgba(255,40,20,.25)'); gr.addColorStop(1, 'rgba(255,30,10,0)'); ctx.fillStyle = gr; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  ctx.fillStyle = '#ff3a22'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgba(255,220,200,.9)'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .35, 0, 6.283); ctx.fill(); ctx.restore(); }
function paperBg(ctx, col) { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = col === CREAM ? 1 : .55; ctx.drawImage(fibre, 0, 0); ctx.restore(); }
function full(ctx, img, sc = 1, fx = W / 2, fy = H / 2, tx = 0, ty = 0) { ctx.save(); ctx.translate(fx + tx, fy + ty); ctx.scale(sc, sc); ctx.translate(-fx, -fy); ctx.drawImage(img, 0, 0, W, H); ctx.restore(); }
function torn(ctx, x, y, w, h, seed, j = 9) { ctx.beginPath(); let s = seed; const r = () => hash(s++);
  ctx.moveTo(x, y + r() * j); for (let a = 18; a < w; a += 14 + r() * 14) ctx.lineTo(x + a, y + (r() - .3) * j);
  ctx.lineTo(x + w, y + r() * j); ctx.lineTo(x + w - r() * j * .6, y + h * .5); ctx.lineTo(x + w, y + h - r() * j);
  for (let a = w - 18; a > 0; a -= 14 + r() * 14) ctx.lineTo(x + a, y + h - (r() - .3) * j); ctx.lineTo(x, y + h - r() * j); ctx.lineTo(x + r() * j * .6, y + h * .5); ctx.closePath(); }
const snaps = {};   // captured frames of earlier shots for the film strip / gallery
const SNAP_AT = { slabsA: SHOTS[1].f0 + 18, slabsB: SHOTS[1].f1 - 12, particles: SHOTS[4].f0 + 30, eye: SHOTS[5].f1 - 15, poster: SHOTS[6].f1 - 10,
  flashA: SHOTS[7].f0 + 3, flashB: SHOTS[7].f0 + 9, tunnel: SHOTS[9].f0 + 60, blink: SHOTS[8].f0 + 40, space: SHOTS[3].f1 - 4 };

// ---------------- shots ----------------
function headBox(f) { return { x: f.cx - f.fh * .78, y: f.top[1] - f.fh * .42, w: f.fh * 1.56, h: f.fh * 1.62 }; }
// shot 1 / 14: skull lid opens, small talking heads pop out
function lid(ctx, f, eOpen, eMini, eSmall, dotA, typeFx) {
  ctx.drawImage(plate, 0, 0, W, H);
  if (typeFx) typeFx(ctx);
  const cut = (f.top[1] - f.fh * .02) * S, cx = f.cx * S, rx = f.hw * 1.32 * S, ry = rx * .3;
  if (eOpen <= 0.001) { ctx.drawImage(bigP, 0, 0); redDot(ctx, cx, (f.top[1] - f.fh * .75) * S, 11, dotA); return; }
  ctx.save(); ctx.beginPath(); ctx.rect(0, cut, W, H); ctx.clip(); ctx.drawImage(bigP, 0, 0); ctx.restore();
  // hole
  const gr = ctx.createRadialGradient(cx, cut, 0, cx, cut, rx); gr.addColorStop(0, '#000'); gr.addColorStop(.75, '#1d0a03'); gr.addColorStop(1, '#4a1a05');
  ctx.save(); ctx.globalAlpha = clamp(eOpen * 3); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cut, rx * eout(eOpen * 2.5), ry, 0, 0, 6.283); ctx.fill(); ctx.restore();
  // little heads
  const hb = headBox(f);
  const pop = (e, sc, baseY, bx) => { if (e <= 0) return null; const w = hb.w * S * sc, h = hb.h * S * sc; const y = baseY + ry * .6 - e * h * .92;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, baseY); ctx.ellipse(bx, baseY, w * .55 / sc * sc, ry * sc / .45 * .45, 0, 0, 6.283); ctx.clip();
    ctx.drawImage(perC, hb.x, hb.y, hb.w, hb.h, bx - w / 2, y, w, h); ctx.restore(); return { y, w, h }; };
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, cut); ctx.ellipse(cx, cut, rx, ry, 0, 0, 6.283); ctx.clip();
  const m = pop(eMini, .46, cut, cx); ctx.restore();
  if (m && eSmall > 0) { const cut2 = m.y + (f.top[1] - hb.y) * S * .46 + 4, rx2 = rx * .46, ry2 = ry * .46;
    ctx.save(); ctx.fillStyle = '#120501'; ctx.beginPath(); ctx.ellipse(cx, cut2, rx2 * eout(eSmall * 2), ry2, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.rect(0, 0, W, cut2); ctx.ellipse(cx, cut2, rx2, ry2, 0, 0, 6.283); ctx.clip(); pop(eSmall, .46 * .46, cut2, cx); ctx.restore();
    rim(ctx, cx, cut2, rx2 * eout(eSmall * 2), ry2, 3); }
  rim(ctx, cx, cut, rx * eout(eOpen * 2.5), ry, 6);
  // lid: part of the person above the cut, hinged on the right
  const ang = -1.15 * back(eOpen), hx = cx + rx * .98;
  ctx.save(); ctx.translate(hx, cut); ctx.rotate(ang); ctx.translate(-hx, -cut);
  ctx.beginPath(); ctx.rect(0, 0, W, cut); ctx.clip(); ctx.drawImage(bigP, 0, 0);
  ctx.fillStyle = '#3a1406'; ctx.beginPath(); ctx.ellipse(cx, cut, rx, ry * .55, 0, 3.1416, 6.283); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(hx, cut); ctx.rotate(ang); ctx.strokeStyle = 'rgba(255,140,40,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-rx * 1.96, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.restore();
  redDot(ctx, cx, (f.top[1] - f.fh * .95) * S - (m ? m.h * .55 : 0), 11, dotA);
}
function rim(ctx, cx, cy, rx, ry, lw) { if (rx < 2) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[lw * 5, .12], [lw * 2.4, .3], [lw, .9]]) { ctx.strokeStyle = `rgba(255,${a > .5 ? 170 : 110},40,${a})`; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.283); ctx.stroke(); }
  ctx.restore(); }

// poster base used by shots 2, 7, 8
let htCache = { i: -1 };
function personHT(i, cell = 10, ink = [17, 17, 17], paper = [246, 240, 226], key = 'bw', inv = false) {
  if (htCache.i !== i) htCache = { i };
  if (!htCache[key]) htCache[key] = halftone(bigP, 0, 0, W, H, W, H, cell, ink, paper, { inv });
  return htCache[key];
}
function poster(ctx, i, f, v, lt, slabOff = null) {
  const PS = .8, hc = [W / 2 + (f.cx * S - W / 2) * PS, H + ((f.top[1] + f.fh * .45) * S - H) * PS];
  if (v === 'cream') paperBg(ctx, CREAM); else if (v === 'black') { ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, W, H); }
  else if (v === 'blue') { ctx.fillStyle = BLUE; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(hc[0], hc[1]); ctx.rotate(lt * .6); ctx.fillStyle = YEL;
    for (let a = 0; a < 18; a++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 2400, a / 18 * 6.283, (a + .5) / 18 * 6.283); ctx.fill(); } ctx.restore(); }
  else if (v === 'yellow') paperBg(ctx, YEL); else if (v === 'red') paperBg(ctx, RED);
  const circ = { cream: RED, black: null, blue: YEL, yellow: RED, red: '#111' }[v];
  if (circ) { ctx.fillStyle = circ; ctx.beginPath(); ctx.arc(hc[0], hc[1] + 40, 430, 0, 6.283); ctx.fill(); }
  if (v === 'black') { ctx.strokeStyle = YEL; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(hc[0], hc[1] + 40, 430, 0, 6.283); ctx.stroke(); }
  if (v === 'cream') { ctx.save(); ctx.fillStyle = YEL; ctx.translate(140, 1330); ctx.rotate(-.06); ctx.fillRect(0, 0, 420, 520); ctx.restore();
    ctx.save(); ctx.fillStyle = YEL; ctx.translate(760, 210); ctx.rotate(.08); ctx.fillRect(0, 0, 260, 170); ctx.restore(); }
  return hc;
}
function posterPerson(ctx, i, v, slabOff) {
  const ink = v === 'black' ? [244, 197, 24] : [17, 17, 17], paper = v === 'black' ? [12, 12, 12] : v === 'blue' ? [250, 214, 40] : [246, 240, 226];
  const ht = personHT(i, 10, ink, paper, v, v === 'black');
  ctx.save(); ctx.translate(W / 2, H); ctx.scale(.8, .8); ctx.translate(-W / 2, -H);
  if (!slabOff) { sticker(ctx, ht, 0, 0, W, H, v === 'black' ? 0 : 12); ctx.restore(); return; }
  // sliced version: draw each slab with its offset
  for (const s of slabOff) { ctx.save(); ctx.translate(s.dx, s.dy); ctx.rotate(s.r); ctx.beginPath(); ctx.rect(-60, s.y0, W + 120, s.y1 - s.y0); ctx.clip(); sticker(ctx, ht, 0, 0, W, H, 10, true); ctx.restore(); }
  ctx.restore();
}
function typeONE(ctx, hc, v, aOne, aOf, aOne2, front) {
  const col = { cream: '#111', black: YEL, blue: '#fff', yellow: '#111', red: CREAM }[v], serif = v === 'black';
  ctx.save(); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if (!front) {
    if (aOne > 0) { ctx.globalAlpha = 1; const s = lerp(1.35, 1, back(aOne)); ctx.save(); ctx.translate(W / 2, 470); ctx.scale(s, s); ctx.font = serif ? '400 400px Serif' : '900 380px Grot'; if (aOne < .05) ctx.globalAlpha = 0; ctx.fillText('ONE', 0, 0); ctx.restore(); }
    if (aOf > 0) { const s = lerp(1.5, 1, back(aOf)); ctx.save(); ctx.translate(165, 900); ctx.rotate(-.08); ctx.scale(s, s); ctx.font = '400 250px SerifI'; ctx.fillText('of', 0, 0); ctx.restore(); }
  } else if (aOne2 > 0) { const s = lerp(1.35, 1, back(aOne2)); ctx.save(); ctx.translate(W / 2, 1790); ctx.scale(s, s); ctx.font = serif ? '400 400px Serif' : '900 380px Grot';
    if (v === 'cream') { ctx.strokeStyle = CREAM; ctx.lineWidth = 18; ctx.lineJoin = 'round'; ctx.strokeText('ONE', 0, 0); } ctx.fillText('ONE', 0, 0); ctx.restore(); }
  ctx.restore();
}

function slabs(ctx, i, f, lt, d) {
  const A = 1.25;
  const y0 = (f.top[1] - f.fh * .45) * S, y1 = (f.chin[1] + f.fh * .35) * S, n = 5, sh = (y1 - y0) / n;
  if (lt < A) {
    ctx.drawImage(plate, 0, 0, W, H); ctx.fillStyle = 'rgba(10,8,6,.78)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y1, W, H); ctx.clip(); ctx.globalAlpha = .55; ctx.drawImage(bigP, 0, 0); ctx.restore();
    const amp = Math.min(1, lt / .25) * (1 - clamp((lt - A + .3) / .3) * .7);
    for (let k = 0; k < n; k++) { const th = Math.sin(lt * 4.2 + k * 1.4) * .9 * amp, c = Math.cos(th), sx = Math.sin(th);
      const ya = y0 + k * sh, cx = f.cx * S, dx = Math.sin(lt * 3 + k * 2) * 60 * amp, dz = 1 + Math.sin(lt * 2.4 + k) * .06 * amp;
      ctx.save(); ctx.translate(cx + dx, ya + sh / 2); ctx.scale(dz, dz);
      // slab thickness
      const tw = Math.abs(sx) * 70; ctx.fillStyle = `rgb(${40 + k * 8},${30 + k * 5},26)`; ctx.fillRect(sx > 0 ? c * W * .38 : -c * W * .38 - tw, -sh / 2, tw, sh);
      ctx.transform(c, sx * .18, 0, 1, 0, 0);
      ctx.beginPath(); ctx.rect(-W * .38, -sh / 2, W * .76, sh); ctx.clip(); ctx.drawImage(bigP, -cx, -(ya + sh / 2));
      ctx.fillStyle = `rgba(0,0,0,${Math.abs(sx) * .45})`; ctx.fillRect(-W * .38, -sh / 2, W * .76, sh);
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.strokeRect(-W * .38, -sh / 2, W * .76, sh); ctx.restore(); }
    redDot(ctx, f.cx * S, y0 - 70, 10);
    return;
  }
  const p = (lt - A) / (d - A);
  const hc = poster(ctx, i, f, 'cream', lt);
  const settle = 1 - eout(p * 2.2);
  const offs = []; for (let k = 0; k < n; k++) offs.push({ y0: k === 0 ? 0 : y0 + k * sh, y1: k === n - 1 ? H : y0 + (k + 1) * sh, dx: (k % 2 ? 1 : -1) * 90 * settle + Math.sin(k * 3) * 14, dy: 0, r: (k % 2 ? .03 : -.03) * settle + (hash(k) - .5) * .02 });
  const s = 1 + p * .04; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  posterPerson(ctx, i, 'cream', offs); ctx.restore();
  redDot(ctx, hc[0] + 360, hc[1] - 520, 14);
}
function plain(ctx, i, f, lt, d) { const z = 1 + lt / d * .07; full(ctx, srcC, z, f.cx * S, f.top[1] * S);
  const dy = Math.sin(lt * 5) * 8; redDot(ctx, f.cx * S, (f.top[1] - f.fh * .62) * S * z - (z - 1) * f.top[1] * S + dy, 13, eout(lt / .25)); }
const stars = Array.from({ length: 260 }, () => [rnd() * W, rnd() * H, rnd() * 1.8 + .3, rnd()]);
function space(ctx, i, f, lt, d) {
  ctx.fillStyle = '#030306'; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, a] of stars) { ctx.fillStyle = `rgba(255,240,230,${.25 + a * .6})`; ctx.fillRect(x, y + lt * 30 * a, r, r); }
  const drop = eout(lt / .28); if (drop < 1) { ctx.save(); ctx.globalAlpha = 1 - drop; ctx.drawImage(plate, 0, drop * 900, W, H); ctx.restore(); }
  const hc = [f.cx * S, (f.top[1] + f.fh * .3) * S], R = 40 + 330 * eout((lt - .05) / .55);
  const gr = g.createRadialGradient(hc[0], hc[1], R * .2, hc[0], hc[1], R * 1.9); gr.addColorStop(0, 'rgba(255,60,30,.9)'); gr.addColorStop(.45, 'rgba(220,30,15,.45)'); gr.addColorStop(1, 'rgba(120,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  const g2 = g.createRadialGradient(hc[0] - R * .25, hc[1] - R * .3, R * .05, hc[0], hc[1], R); g2.addColorStop(0, '#ff8a5c'); g2.addColorStop(.6, '#e3261a'); g2.addColorStop(1, '#8a0c06');
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(hc[0], hc[1], R, 0, 6.283); ctx.fill();
  ctx.save(); ctx.translate(hc[0], hc[1]); for (let k = 0; k < 4; k++) { ctx.save(); ctx.rotate(-.5 + k * .42 + lt * .25 * (k % 2 ? 1 : -1)); ctx.strokeStyle = `rgba(255,170,140,${.35 + k * .08})`; ctx.lineWidth = 1.6;
    const rx = R * (1.35 + k * .28), ry = rx * (.22 + k * .05); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, lt * 2 + k, lt * 2 + k + 4.8 * eout(lt / .5)); ctx.stroke();
    const a = lt * 2 + k + 4.8 * eout(lt / .5); ctx.fillStyle = '#ffd2c0'; ctx.beginPath(); ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, 4, 0, 6.283); ctx.fill(); ctx.restore(); } ctx.restore();
  ctx.drawImage(bigP, 0, 0);
  // red rim light on the person
  tmpG.clearRect(0, 0, W, H); tmpG.drawImage(bigP, 0, 0); tmpG.globalCompositeOperation = 'source-atop'; const r3 = tmpG.createRadialGradient(hc[0], hc[1], R * .6, hc[0], hc[1], R * 2.6);
  r3.addColorStop(0, 'rgba(255,40,20,.5)'); r3.addColorStop(1, 'rgba(255,40,20,0)'); tmpG.fillStyle = r3; tmpG.fillRect(0, 0, W, H); tmpG.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.globalAlpha = .7; ctx.drawImage(tmp, 0, 0); ctx.restore();
}
let partBuf = null;
function particles(ctx, i, f, lt, d) {
  if (!partBuf) partBuf = new ImageData(W, H);
  const D = partBuf.data; D.fill(0); for (let p = 3; p < D.length; p += 4) D[p] = 255;
  const a = Math.sin(lt * 1.3) * .45 - .1, ca = Math.cos(a), sa = Math.sin(a), cx = f.cx, z0 = 1 + lt * .05, st = 3;
  const add = (x, y, r, g2, b) => { if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) return; for (const o of [0, 4, W * 4, W * 4 + 4]) { const q = (y * W + x) * 4 + o; D[q] = Math.min(255, D[q] + r); D[q + 1] = Math.min(255, D[q + 1] + g2); D[q + 2] = Math.min(255, D[q + 2] + b); } };
  for (let y = 0; y < SH; y += st) for (let x = (y / st) % 2 ? 1 : 0; x < SW; x += st) { const q = (y * SW + x) * 4, al = maskData[q + 3]; if (al < 120) continue;
    const h = hash(x * 7.1 + y * 13.3), lum = (srcData[q] * .3 + srcData[q + 1] * .59 + srcData[q + 2] * .11) / 255;
    const z = (lum - .4) * 160 + (h - .5) * 40, drift = h > .985 ? lt * 120 * (h - .985) * 60 : 0;
    const X = (x - cx) * ca + z * sa, ox = Math.round(W / 2 + X * S * z0 + drift * (h - .99) * 40 + (hash(h + i) - .5) * 2), oy = Math.round((y * S - H / 2) * z0 + H / 2 - drift * .4);
    const v = 140 + lum * 420; if (h < .1) add(ox, oy, v, v * .5, v * .12); else add(ox, oy, v * .8, v * .82, v * .88); }
  ctx.putImageData(partBuf, 0, 0);
  // orange streak
  const sp = (lt - .25) / 1.2; if (sp > 0 && sp < 1.2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(lerp(-500, W + 500, sp), H * .48); ctx.rotate(-.35);
    for (const [w, al] of [[160, .08], [60, .18], [14, .5], [3, .95]]) { const gr = ctx.createLinearGradient(-700, 0, 700, 0); gr.addColorStop(0, 'rgba(255,120,20,0)'); gr.addColorStop(.5, `rgba(255,${w < 10 ? 220 : 130},40,${al})`); gr.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = gr; ctx.fillRect(-700, -w / 2, 1400, w); }
    ctx.restore(); }
  redDot(ctx, W / 2 + (f.top[1] ? 0 : 0), (f.top[1] - f.fh * .7) * S, 9);
}
const stripsDef = [0, 1, 2, 3, 4, 5, 6].map(k => ({ kind: k % 2 ? 'mouth' : 'eye', y: 120 + k * 245, h: 215, x: 40 + (hash(k + 3) - .5) * 50, w: 1000, r: (hash(k + 9) - .5) * .05, seed: k * 31 }));
function eye(ctx, i, f, lt, d) {
  const A = .95;
  if (lt < A) { const p = ease(lt / A), z = lerp(1, 7.5, p), e = O(f.le);
    full(ctx, srcC, z, e[0], e[1], lerp(0, W / 2 - e[0], p), lerp(0, H / 2 - e[1], p));
    const ex = lerp(e[0], W / 2, p), ey = lerp(e[1], H / 2, p), r = 12 * S * z * .95;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(255,40,20,${p * .9})`; ctx.beginPath(); ctx.arc(ex, ey, r, 0, 6.283); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(ex, ey, r * .15, ex, ey, r * 1.6); gr.addColorStop(0, `rgba(255,60,30,${p * .9})`); gr.addColorStop(.5, `rgba(255,30,10,${p * .4})`); gr.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(ex - r * 2, ey - r * 2, r * 4, r * 4); ctx.restore(); return; }
  paperBg(ctx, CREAM); const p = lt - A;
  const eyeBox = { x: f.lo[0] - 10, y: f.le[1] - f.fh * .12, w: f.ro[0] - f.lo[0] + 20 }; eyeBox.h = eyeBox.w * 215 / 1000;
  const mw = (f.mr[0] - f.ml[0]) * 2.6, mBox = { x: f.mouth[0] - mw / 2, w: mw }; mBox.h = mw * 215 / 1000; mBox.y = f.mouth[1] - mBox.h / 2;
  const rip = createCanvas(1000, 215), rg = rip.getContext('2d');
  stripsDef.forEach((s, k) => { const e = eout((p - k * .07) / .28); if (e <= 0) return;
    const b = s.kind === 'eye' ? eyeBox : mBox; rg.clearRect(0, 0, 1000, 215);
    if (s.kind === 'eye') { for (let x = 0; x < 1000; x += 8) { const dy = Math.sin(x * .025 + lt * 11 + k) * 7; rg.drawImage(srcC, b.x + x / 1000 * b.w, b.y, b.w * 8 / 1000 + .5, b.h, x, dy, 8.5, 215); } }
    else rg.drawImage(srcC, b.x, b.y, b.w, b.h, 0, 0, 1000, 215);
    const red = s.kind === 'mouth';
    const ht = halftone(rip, 0, 0, 1000, 215, 1000, 215, 9, [17, 17, 17], red ? [222, 52, 34] : [246, 240, 226], { lo: .12, hi: .8 });
    ctx.save(); ctx.translate(s.x + (k % 2 ? 1 : -1) * (1 - e) * 1200, s.y); ctx.rotate(s.r);
    ctx.save(); ctx.globalAlpha = .3; ctx.fillStyle = '#000'; torn(ctx, 10, 14, s.w, s.h, s.seed); ctx.fill(); ctx.restore();
    torn(ctx, 0, 0, s.w, s.h, s.seed); ctx.clip(); ctx.drawImage(ht, 0, 0, s.w, s.h); ctx.restore(); });
  redDot(ctx, W - 90, 70, 12);
}
function posterShot(ctx, i, f, lt, d) {
  const hc = poster(ctx, i, f, 'cream', lt), s = 1 + lt / d * .05;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  typeONE(ctx, hc, 'cream', eout(lt / .2), eout((lt - .12) / .2), 0, false); posterPerson(ctx, i, 'cream'); typeONE(ctx, hc, 'cream', 0, 0, eout((lt - .24) / .2), true); ctx.restore();
  redDot(ctx, 120, 1080, 16);
}
const FLASHV = ['black', 'blue', 'yellow', 'black', 'blue', 'red', 'cream', 'blue'];
function flashV(lt, d) { const k = Math.floor(lt / .2); return lt > d - .55 ? 'blue' : FLASHV[k % FLASHV.length]; }
function flash(ctx, i, f, lt, d) {
  const v = flashV(lt, d), k = Math.floor(lt / .2), pk = 1 + (1 - eout((lt % .2) / .12)) * .05;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(pk, pk); ctx.translate(-W / 2, -H / 2);
  const hc = poster(ctx, i, f, v, lt); typeONE(ctx, hc, v, 1, 1, 0, false); posterPerson(ctx, i, v); typeONE(ctx, hc, v, 0, 0, 1, true); ctx.restore();
  redDot(ctx, W / 2, 120, 12);
}
function blink(ctx, i, f, lt, d) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  redDot(ctx, W / 2, H / 2, 9 + Math.sin(lt * 6) * 1.2); const txt = "Don't blink.", n = Math.round(clamp((lt - .25) / .5) * txt.length);
  ctx.fillStyle = '#efe6d2'; ctx.font = '400 62px SerifI'; ctx.textAlign = 'center'; ctx.fillText(txt.slice(0, n), W / 2, H / 2 + 110); }
const headCache = { i: -1 };
function heads(i, f) { if (headCache.i === i) return headCache;
  const hb = headBox(f), w = Math.round(hb.w), h = Math.round(hb.h), c = createCanvas(w, h), x = c.getContext('2d'); x.drawImage(perC, hb.x, hb.y, hb.w, hb.h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), D = d.data, r = new Uint8ClampedArray(D);
  for (let p = 0; p < D.length; p += 4) { const l = Math.min(255, (D[p] * .3 + D[p + 1] * .59 + D[p + 2] * .11) * 1.25 - 10); D[p] = D[p + 1] = D[p + 2] = l; r[p] = Math.min(255, l * 1.1 + 40); r[p + 1] = l * .25; r[p + 2] = l * .2; }
  x.putImageData(d, 0, 0); const cr = createCanvas(w, h); cr.getContext('2d').putImageData(new ImageData(r, w, h), 0, 0);
  Object.assign(headCache, { i, bw: c, red: cr, w, h }); return headCache; }
function tunnel(ctx, i, f, lt, d) {
  ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H); const hd = heads(i, f), N = 10, per = 9;
  const items = [];
  for (let k = 0; k < N; k++) { const z = ((k - lt * 1.7) % N + N) % N + .45; for (let j = 0; j < per; j++) items.push({ z, k, j }); }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) { const R = 820 / it.z, sz = 520 / it.z, ang = it.j / per * 6.283 + it.z * .55 + lt * .9 * (it.k % 2 ? 1 : -1) * .4;
    const x = W / 2 + Math.cos(ang) * R, y = H / 2 + Math.sin(ang) * R * 1.05, al = clamp((10 - it.z) / 3) * clamp((it.z - .45) / .5);
    if (al <= 0) continue; const tint = ((it.k * 7 + it.j * 3) % 11) === 0;
    ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(ang + 1.5708); ctx.drawImage(tint ? hd.red : hd.bw, -sz / 2, -sz * hd.h / hd.w / 2, sz, sz * hd.h / hd.w); ctx.restore(); }
  const vg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 260); vg.addColorStop(0, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  redDot(ctx, W / 2, H / 2, 16 + Math.sin(lt * 7) * 2);
}
function snapList() { return ['slabsB', 'poster', 'slabsA', 'flashA', 'particles', 'eye', 'flashB', 'space', 'tunnel', 'poster', 'blink', 'slabsB'].map(k => snaps[k]).filter(Boolean); }
function film(ctx, i, f, lt, d) {
  const bg = ctx.createRadialGradient(W / 2, H * .45, 50, W / 2, H / 2, 1300); bg.addColorStop(0, '#ffb25a'); bg.addColorStop(.35, '#d4560f'); bg.addColorStop(1, '#1c0702');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const list = snapList(), M = 40, cam = lt * 3.3 + .6, fl = 900, R = 1.7;
  const fr = [];
  for (let j = 0; j < M; j++) { const s = j * .5, z = j * .55 - cam + 1.8; if (z < .25 || z > 14) continue;
    const x = Math.cos(s) * R + Math.sin(lt * .8) * .15, y = Math.sin(s) * R * 1.1 - .1; fr.push({ j, s, z, sx: W / 2 + fl * x / z, sy: H / 2 + fl * y / z, sc: fl / z }); }
  fr.sort((a, b) => b.z - a.z);
  for (const q of fr) { const fw = .85 * q.sc, fh = fw * 16 / 9 * .78, img = list[q.j % list.length], al = clamp((14 - q.z) / 5) * clamp((q.z - .25) / .4);
    ctx.save(); ctx.globalAlpha = al; ctx.translate(q.sx, q.sy); ctx.rotate(q.s + 1.5708);
    ctx.fillStyle = '#120804'; ctx.fillRect(-fw / 2 - fw * .16, -fh / 2 - fh * .04, fw * 1.32, fh * 1.08);
    ctx.fillStyle = 'rgba(255,220,170,.85)'; const hs = fw * .06; for (let k = 0; k < 7; k++) { const yy = -fh / 2 + (k + .25) * fh / 7; ctx.fillRect(-fw / 2 - fw * .12, yy, hs, hs * 1.3); ctx.fillRect(fw / 2 + fw * .06, yy, hs, hs * 1.3); }
    if (img) ctx.drawImage(img, -fw / 2, -fh / 2, fw, fh);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,170,90,.55)'; ctx.fillRect(-fw / 2, -fh / 2, fw, fh); ctx.restore(); }
  ctx.save(); ctx.globalCompositeOperation = 'screen'; const lk = ctx.createLinearGradient(0, 0, W, H); lk.addColorStop(0, 'rgba(255,140,40,.35)'); lk.addColorStop(.5, 'rgba(255,80,0,0)'); lk.addColorStop(1, 'rgba(255,190,90,.3)'); ctx.fillStyle = lk; ctx.fillRect(0, 0, W, H); ctx.restore();
  redDot(ctx, W / 2, H / 2, 10);
}
const blurCache = new Map();
function blurred(c) { if (!blurCache.has(c)) { const s = createCanvas(36, 64); s.getContext('2d').drawImage(c, 0, 0, 36, 64); const m = createCanvas(108, 192); m.getContext('2d').drawImage(s, 0, 0, 108, 192); blurCache.set(c, m); } return blurCache.get(c); }
const HANG = [[60, 170, 330, -.06, 'poster'], [700, 120, 300, .05, 'flashB'], [30, 820, 300, .04, 'slabsB'], [760, 760, 290, -.05, 'flashA'], [380, 40, 250, .02, 'eye']];
function gallery(ctx, i, f, lt, d) {
  const z = lerp(2.3, 1, eout(lt / .55)), fx = W / 2, fy = H * .4;
  ctx.save(); ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy);
  ctx.drawImage(plate, 0, 0, W, H); ctx.fillStyle = 'rgba(20,14,10,.62)'; ctx.fillRect(0, 0, W, H);
  for (const [x, y, w, r, k] of HANG) { const img = snaps[k]; if (!img) continue; const h = w * 16 / 9, px = x + Math.sin(lt * .7 + x) * 6;
    ctx.save(); ctx.translate(px + w / 2, y + h / 2); ctx.rotate(r); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-w / 2 + 14, -h / 2 + 20, w, h);
    ctx.fillStyle = '#ece4d0'; ctx.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20); ctx.drawImage(blurred(img), -w / 2, -h / 2, w, h); ctx.restore(); }
  const bl = ctx.createLinearGradient(0, 0, 0, H); bl.addColorStop(0, 'rgba(20,10,5,.15)'); bl.addColorStop(1, 'rgba(20,10,5,.5)'); ctx.fillStyle = bl; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(bigP, 0, 0); ctx.restore();
  redDot(ctx, f.cx * S, (f.top[1] - f.fh * .65) * S + Math.sin(lt * 4) * 6, 12);
}
const tileC = createCanvas(72, 128), tileG = tileC.getContext('2d');
function mosaic(ctx, i, f, lt, d) {
  ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, W, H); tileG.clearRect(0, 0, 72, 128); tileG.drawImage(perC, 0, 0, 72, 128);
  const T = tileG.getImageData(0, 0, 72, 128).data, c = 15, z = 1 + lt / d * .06;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 72; x++) { const q = (y * 72 + x) * 4; if (T[q + 3] < 110) continue;
    const h = hash(x * 3.7 + y * 9.1), e = eout((lt - h * .35) / .35); if (e <= 0) continue;
    const ox = (h - .5) * 900 * (1 - e), oy = (hash(h * 7) - .5) * 900 * (1 - e), b = .88 + hash(h * 3) * .24;
    const px = x * c + ox, py = y * c + oy;
    ctx.fillStyle = `rgb(${T[q] * b | 0},${T[q + 1] * b | 0},${T[q + 2] * b | 0})`; ctx.fillRect(px + 1, py + 1, c - 2, c - 2);
    ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(px + 1, py + 1, c - 2, 2); }
  ctx.restore();
  const tx = Math.round(f.cx * S / 15) * 15, ty = Math.round((f.top[1] - f.fh * .7) * S / 15) * 15; ctx.fillStyle = '#ff3a22'; ctx.fillRect(tx + 1, ty + 1, 28, 28); redDot(ctx, tx + 15, ty + 15, 0.1, eout(lt / .4));
}
function loopShot(ctx, i, f, lt, d) {
  const t = i / FPS, endT = NF / FPS;
  const close = clamp((t - (endT - .42)) / .3);
  const eOpen = clamp((lt - .1) / .4) * (1 - ease(close)), eMini = clamp((lt - .35) / .4) * (1 - ease(close * 1.6)), eSmall = clamp((lt - .7) / .3) * (1 - ease(close * 2.5));
  const typeFx = c => { const a1 = t >= WORDS.one1 ? eout((t - WORDS.one1) / .12) : 0, a2 = t >= WORDS.of ? eout((t - WORDS.of) / .12) : 0, a3 = t >= WORDS.one2 ? eout((t - WORDS.one2) / .12) : 0;
    const off = clamp((t - (endT - .32)) / .16); if (a1 <= 0 || off >= 1) return; c.save(); c.globalAlpha = 1 - off;
    c.fillStyle = RED; c.textAlign = 'center'; c.font = '900 400px Grot'; const s1 = lerp(1.4, 1, back(a1)); c.save(); c.translate(W / 2, 560); c.scale(s1, s1); c.fillText('ONE', 0, 0); c.restore();
    if (a2 > 0) { c.fillStyle = '#111'; c.font = '400 260px SerifI'; const s2 = lerp(1.5, 1, back(a2)); c.save(); c.translate(W - 150, 900); c.rotate(-.08); c.scale(s2, s2); c.fillText('of', 0, 0); c.restore(); }
    if (a3 > 0) { c.fillStyle = RED; c.font = '900 400px Grot'; const s3 = lerp(1.4, 1, back(a3)); c.save(); c.translate(W / 2, 1830); c.scale(s3, s3); c.fillText('ONE', 0, 0); c.restore(); }
    c.restore(); };
  lid(ctx, f, eOpen, eMini, eSmall, (lt > .2 ? 1 : 0) * (1 - clamp((t - (endT - .25)) / .15)), typeFx);
  if (t >= WORDS.one2) { const a3 = eout((t - WORDS.one2) / .12), off = clamp((t - (endT - .32)) / .16); if (off < 1) { ctx.save(); ctx.globalAlpha = 1 - off; ctx.fillStyle = RED; ctx.textAlign = 'center'; ctx.font = '900 400px Grot';
    const s3 = lerp(1.4, 1, back(a3)); ctx.translate(W / 2, 1830); ctx.scale(s3, s3); ctx.strokeStyle = CREAM; ctx.lineWidth = 14; ctx.strokeText('ONE', 0, 0); ctx.fillText('ONE', 0, 0); ctx.restore(); } }
}
function firstShot(ctx, i, f, lt) { lid(ctx, f, clamp((lt - .15) / .35), clamp((lt - .38) / .35), clamp((lt - .7) / .3), lt > .4 ? eout((lt - .4) / .15) : 0); }

const FN = { lid: firstShot, slabs, plain, space, particles, eye, poster: posterShot, flash, blink, tunnel, film, gallery, mosaic, loop: loopShot };

// ---- transitions on the first frames of a shot ----
function transition(ctx, sh, i) {
  const k = i - sh.f0, ty = TRANS[sh.n]; if (!ty || ty === 'cut' || i === 0) return;
  if (ty === 'flash' && k < 4) { ctx.fillStyle = `rgba(255,248,235,${[.95, .6, .3, .1][k]})`; ctx.fillRect(0, 0, W, H); }
  if (ty === 'glitch' && k < 4) { tmpG.clearRect(0, 0, W, H); tmpG.drawImage(k < 2 ? prev : out, 0, 0); let y = 0, s = i * 7;
    while (y < H) { const h = 20 + hash(s++) * 140, dx = (hash(s++) - .5) * 260 * (1 - k / 4); ctx.drawImage(tmp, 0, y, W, h, dx, y, W, h);
      if (hash(s++) < .25) { ctx.fillStyle = hash(s) < .5 ? 'rgba(224,48,30,.55)' : 'rgba(30,200,255,.35)'; ctx.fillRect(0, y, W, h * .3); } y += h; } }
  if (ty === 'rip' && k < 6) { const p = (k + 1) / 7, x0 = W * p; ctx.save(); ctx.beginPath(); ctx.moveTo(x0, 0); let s = sh.f0;
    for (let y = 0; y <= H; y += 40) ctx.lineTo(x0 + (hash(s++) - .5) * 70 + (y / H - .5) * 200, y); ctx.lineTo(W, H); ctx.lineTo(W, 0); ctx.closePath(); ctx.clip(); ctx.drawImage(prev, 0, 0);
    ctx.restore(); ctx.save(); ctx.strokeStyle = '#f5efe2'; ctx.lineWidth = 16; ctx.beginPath(); s = sh.f0; ctx.moveTo(x0, 0); for (let y = 0; y <= H; y += 40) ctx.lineTo(x0 + (hash(s++) - .5) * 70 + (y / H - .5) * 200, y); ctx.stroke(); ctx.restore(); }
}
function finish(ctx, i) { ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .16; ctx.drawImage(grains[i % 3], 0, 0, W, H); ctx.restore(); }

function renderFrame(i) {
  const sh = shotAt(i), f = FACE[i], lt = (i - sh.f0) / FPS, d = (sh.f1 - sh.f0) / FPS;
  g.save(); FN[sh.n](g, i, f, lt, d); g.restore();
  g.save(); transition(g, sh, i); g.restore(); finish(g, i);
  for (const [k, fi] of Object.entries(SNAP_AT)) if (fi === i) { const c = createCanvas(360, 640); c.getContext('2d').drawImage(out, 0, 0, 360, 640); snaps[k] = c; }
  prevG.drawImage(out, 0, 0);
}
// overload for shot fns that take (ctx,i,f,lt,d) vs firstShot(ctx,i,f,lt)

// ---- frame sources ----
function grab(i) { const a = execFileSync('ffmpeg', ['-v', 'error', '-i', DIR + 'src.mp4', '-vf', `select=eq(n\\,${i})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 2 ** 28 });
  const m = execFileSync('ffmpeg', ['-v', 'error', '-i', DIR + 'mask.mp4', '-vf', `select=eq(n\\,${i})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 2 ** 28 }); setFrame(a, m); }
function reader(file, fmt, size) { const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', fmt, '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const chunks = []; let have = 0, wake = null, ended = false; const buf = Buffer.allocUnsafe(size);
  p.stdout.on('data', d => { chunks.push(d); have += d.length; if (have > size * 3) p.stdout.pause(); if (wake) { const w = wake; wake = null; w(); } });
  p.stdout.on('end', () => { ended = true; if (wake) wake(); });
  return async () => { while (have < size) { if (ended) return null; await new Promise(r => wake = r); }
    let off = 0; while (off < size) { const ch = chunks[0], n = Math.min(ch.length, size - off); ch.copy(buf, off, 0, n); off += n; if (n === ch.length) chunks.shift(); else chunks[0] = ch.subarray(n); }
    have -= size; if (have < size * 2) p.stdout.resume(); return buf; }; }

const arg = process.argv[2];
if (arg === '--story' || arg === '--stills') {
  const picks = { lid: .95, slabs: .25, plain: .5, space: .65, particles: .45, eye: .7, poster: .7, flash: .3, blink: .8, tunnel: .5, film: .5, gallery: .6, mosaic: .7, loop: .62 };
  const snapIdx = Object.values(SNAP_AT).sort((a, b) => a - b);
  for (const fi of snapIdx) { grab(fi); renderFrame(fi); }
  const frames = [];
  for (const sh of SHOTS) { const fi = Math.round(lerp(sh.f0, sh.f1 - 1, picks[sh.n])); grab(fi); renderFrame(fi);
    const c = createCanvas(W, H); c.getContext('2d').drawImage(out, 0, 0); frames.push([sh, fi, c]);
    if (arg === '--stills') fs.writeFileSync(`/tmp/claude-0/s/353329907653/scratchpad/st-${sh.k + 1}-${sh.n}.jpg`, await c.encode('jpeg', 85)); }
  if (arg === '--story') { const tw = 300, th = 533, cols = 7, pad = 24, top = 120, lab = 70;
    const sb = createCanvas(cols * tw + (cols + 1) * pad, top + 2 * (th + lab + pad) + 20), x = sb.getContext('2d');
    x.fillStyle = CREAM; x.fillRect(0, 0, sb.width, sb.height); x.fillStyle = '#111'; x.font = '900 56px Grot'; x.fillText('is this agi?', pad, 78);
    x.font = '400 34px SerifI'; x.fillStyle = RED; x.fillText('14 shots · 33.1 s · cut on your clauses', pad + 380, 76);
    const names = ['skull lid + mini heads', 'slabs → poster collage', 'plain + red dot', 'space orb', 'particle hologram', 'eye → torn strips', 'ONE of ONE poster', 'colour flashes', "Don't blink.", 'kaleidoscope tunnel', 'film-strip spiral', 'posters behind', 'tile mosaic', 'loop + ONE of ONE'];
    frames.forEach(([sh, fi, c], k) => { const cx = pad + (k % cols) * (tw + pad), cy = top + Math.floor(k / cols) * (th + lab + pad);
      x.drawImage(c, cx, cy, tw, th); x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(cx, cy, tw, th);
      x.fillStyle = RED; x.font = '900 30px Grot'; x.fillText(String(k + 1).padStart(2, '0'), cx, cy + th + 36);
      x.fillStyle = '#111'; x.font = '600 22px Label'; x.fillText(names[k], cx + 48, cy + th + 34);
      x.font = '400 20px Label'; x.fillStyle = '#555'; x.fillText(`${(sh.f0 / FPS).toFixed(2)}–${(sh.f1 / FPS).toFixed(2)} s`, cx + 48, cy + th + 60); });
    fs.writeFileSync(process.argv[3], await sb.encode('jpeg', 88)); }
  console.log('ok'); process.exit(0);
}
const rd = reader(DIR + 'src.mp4', 'rgba', SW * SH * 4), rm = reader(DIR + 'mask.mp4', 'gray', SW * SH);
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', arg], { stdio: ['pipe', 'inherit', 'inherit'] });
const N = process.env.NF ? +process.env.NF : NF, t0 = Date.now();
for (let i = 0; i < N; i++) { const a = await rd(), m = await rm(); setFrame(Buffer.from(a), Buffer.from(m)); renderFrame(i);
  if (!enc.stdin.write(out.data())) await new Promise(r => enc.stdin.once('drain', r));
  if (i % 60 === 0) console.log(`frame ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
enc.stdin.end(); await new Promise(r => enc.on('close', r)); console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + 's'); process.exit(0);
