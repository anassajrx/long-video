// Excalidraw-style hand-drawn scene engine (rough.js strokes drawn on over time).
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const rough = require('roughjs'); const G = rough.generator();
export const X = { ink: '#1e1e1e', blue: '#1971c2', red: '#e03131', green: '#2f9e44', orange: '#e8590c', violet: '#6741d9', grey: '#868e96',
  fBlue: '#a5d8ff', fRed: '#ffc9c9', fGreen: '#b2f2bb', fYellow: '#ffec99', fViolet: '#d0bfff', fOrange: '#ffd8a8', fGrey: '#e9ecef' };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, out = k => 1 - Math.pow(1 - k, 3), ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
let SEED = 1; const opt = (o = {}) => ({ seed: SEED++, roughness: 1.4, bowing: 1.2, strokeWidth: o.sw ?? 3, stroke: o.stroke ?? X.ink, fill: o.fill, fillStyle: o.fs ?? 'hachure', hachureGap: o.gap ?? 9, fillWeight: 2, hachureAngle: o.ang ?? -41 });

function drawSets(g, d, k) { // k 0..1: outline draws on, then fill fades in
  const paths = d.sets.filter(s => s.type === 'path'), fills = d.sets.filter(s => s.type !== 'path'), o = d.options;
  const kf = clamp((k - .55) / .45);
  for (const s of fills) { if (kf <= 0) break; g.save(); g.globalAlpha *= kf; g.strokeStyle = o.fill; g.fillStyle = o.fill; g.lineWidth = o.fillWeight; g.lineCap = 'round';
    if (s.type === 'fillPath') { g.beginPath(); ops(g, s.ops, 1); g.fill(); } else { g.beginPath(); ops(g, s.ops, kf); g.stroke(); } g.restore(); }
  const kp = clamp(k / .6); g.save(); g.strokeStyle = o.stroke; g.lineWidth = o.strokeWidth; g.lineCap = 'round'; g.lineJoin = 'round';
  const tot = paths.reduce((a, s) => a + s.ops.length, 0); let left = tot * kp;
  for (const s of paths) { if (left <= 0) break; g.beginPath(); ops(g, s.ops, Math.min(1, left / s.ops.length)); g.stroke(); left -= s.ops.length; } g.restore();
}
function ops(g, list, k) { const n = Math.max(1, Math.ceil(list.length * k)); for (let i = 0; i < n && i < list.length; i++) { const { op, data } = list[i];
  if (op === 'move') g.moveTo(data[0], data[1]); else if (op === 'lineTo') g.lineTo(data[0], data[1]); else if (op === 'bcurveTo') g.bezierCurveTo(...data); } }

export function hand(g, s, x, y, size, col = X.ink, o = {}) { // handwriting, revealed by k
  g.save(); g.font = `${o.w ?? 700} ${size}px Hand`; g.fillStyle = col; g.textAlign = o.align ?? 'center'; g.textBaseline = 'middle';
  const k = o.k ?? 1; const n = Math.round(s.length * clamp(k)); const shown = s.slice(0, n);
  if (o.align === 'center' || !o.align) { const full = g.measureText(s).width; g.textAlign = 'left'; g.fillText(shown, x - full / 2, y); } else g.fillText(shown, x, y);
  g.restore(); }

// ---- element factories: each returns {t, d, draw(g, k, lt)} ----
export const E = {
  box: (t, x, y, w, h, o = {}) => { const d = G.rectangle(x, y, w, h, opt(o)); return { t, d: o.d ?? .7, sfx: 'scribble', draw(g, k) { drawSets(g, d, k);
    if (o.label) hand(g, o.label, x + w / 2, y + h / 2 + (o.sub ? -16 : 2), o.size ?? 36, o.lc ?? X.ink, { k: (k - .4) / .5 });
    if (o.sub) hand(g, o.sub, x + w / 2, y + h / 2 + 26, o.subSize ?? 26, X.grey, { k: (k - .5) / .5, w: 400 }); } }; },
  ell: (t, cx, cy, w, h, o = {}) => { const d = G.ellipse(cx, cy, w, h, opt(o)); return { t, d: o.d ?? .6, sfx: 'scribble', draw(g, k) { drawSets(g, d, k); if (o.label) hand(g, o.label, cx, cy + 2, o.size ?? 34, o.lc ?? X.ink, { k: (k - .4) / .5 }); } }; },
  diamond: (t, cx, cy, r, o = {}) => { const d = G.polygon([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], opt(o)); return { t, d: .6, sfx: 'scribble', draw(g, k) { drawSets(g, d, k); if (o.label) hand(g, o.label, cx, cy, o.size ?? 28, X.ink, { k: (k - .4) / .5 }); } }; },
  line: (t, pts, o = {}) => { const d = G.linearPath(pts, opt({ ...o, fill: undefined })); return { t, d: o.d ?? .5, sfx: o.silent ? null : 'scribble', draw(g, k) { if (o.dash) { g.save(); g.setLineDash([14, 12]); } drawSets(g, d, k); if (o.dash) g.restore(); } }; },
  arrow: (t, pts, o = {}) => { const st = { ...o, fill: undefined }; const d = G.curve(pts.length > 2 ? pts : pts, st); const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 22; const h1 = G.linearPath([[b[0] - L * Math.cos(ang - .45), b[1] - L * Math.sin(ang - .45)], b, [b[0] - L * Math.cos(ang + .45), b[1] - L * Math.sin(ang + .45)]], opt(st));
    return { t, d: o.d ?? .55, sfx: 'swish', pts, draw(g, k) { if (o.dash) { g.save(); g.setLineDash([16, 12]); } drawSets(g, d, k / .85); if (o.dash) g.restore(); if (k > .8) drawSets(g, h1, (k - .8) / .2);
      if (o.label) hand(g, o.label, (pts[0][0] + b[0]) / 2 + (o.lx ?? 0), (pts[0][1] + b[1]) / 2 + (o.ly ?? -26), o.size ?? 26, o.lc ?? X.grey, { k: (k - .6) / .4, w: 700 }); } }; },
  text: (t, s, x, y, size, o = {}) => ({ t, d: o.d ?? Math.min(1.2, .04 * s.length + .2), sfx: 'pen', draw(g, k) { hand(g, s, x, y, size, o.col ?? X.ink, { k, w: o.w, align: o.align }); } }),
  strike: (t, x1, y1, x2, y2, o = {}) => { const a = G.line(x1, y1, x2, y2, opt({ stroke: X.red, sw: 6 })), b = G.line(x1, y2, x2, y1, opt({ stroke: X.red, sw: 6 })); return { t, d: .45, sfx: 'scratch', draw(g, k) { drawSets(g, a, k * 2); drawSets(g, b, k * 2 - 1); } }; },
  check: (t, x, y, s = 1, o = {}) => { const d = G.linearPath([[x - 22 * s, y], [x - 6 * s, y + 18 * s], [x + 26 * s, y - 24 * s]], opt({ stroke: o.col ?? X.green, sw: 7 })); return { t, d: .35, sfx: 'tick', draw(g, k) { drawSets(g, d, k); } }; },
  doc: (t, x, y, w, h, o = {}) => { const fold = 26; const d = G.polygon([[x, y], [x + w - fold, y], [x + w, y + fold], [x + w, y + h], [x, y + h]], opt({ fill: o.fill ?? '#fff', fs: 'solid', ...o })), f = G.linearPath([[x + w - fold, y], [x + w - fold, y + fold], [x + w, y + fold]], opt(o));
    const lines = (o.lines ?? 3); const ls = Array.from({ length: lines }, (_, i) => G.line(x + 18, y + 50 + i * 22, x + w - 22 - (i % 2) * 30, y + 50 + i * 22, opt({ sw: 2, stroke: X.grey })));
    return { t, d: .7, sfx: 'scribble', draw(g, k) { drawSets(g, d, k); drawSets(g, f, k); ls.forEach((l, i) => drawSets(g, l, (k - .5 - i * .08) / .3)); if (o.label) hand(g, o.label, x + w / 2, y + h + 30, o.size ?? 28, o.lc ?? X.ink, { k: (k - .5) / .5 }); if (o.tag) hand(g, o.tag, x + w / 2, y + 28, o.tagSize ?? 26, o.tc ?? X.blue, { k: (k - .4) / .5 }); } }; },
  stick: (t, x, y, s = 1, o = {}) => { // stick figure; pose: 'think' | 'stress' | 'happy' | 'wave' | 'point'
    const P = o.pose ?? 'happy', st = { sw: 4 }; const head = G.circle(x, y - 150 * s, 62 * s, opt({ ...st, fill: '#fff', fs: 'solid' }));
    const body = G.line(x, y - 119 * s, x, y - 40 * s, opt(st)); const legs = G.linearPath([[x - 30 * s, y + 20 * s], [x, y - 40 * s], [x + 30 * s, y + 20 * s]], opt(st));
    const arms = { happy: [[x - 50 * s, y - 120 * s], [x, y - 95 * s], [x + 50 * s, y - 120 * s]], stress: [[x - 34 * s, y - 158 * s], [x - 12 * s, y - 100 * s], [x, y - 100 * s], [x + 12 * s, y - 100 * s], [x + 34 * s, y - 158 * s]],
      think: [[x - 45 * s, y - 70 * s], [x, y - 100 * s], [x + 28 * s, y - 120 * s], [x + 14 * s, y - 140 * s]], wave: [[x - 45 * s, y - 65 * s], [x, y - 100 * s], [x + 55 * s, y - 150 * s]], point: [[x - 45 * s, y - 65 * s], [x, y - 100 * s], [x + 70 * s, y - 100 * s]] }[P];
    const ar = G.linearPath(arms, opt(st)); const face = P === 'stress' ? G.arc(x, y - 134 * s, 22 * s, 10 * s, Math.PI * 1.1, Math.PI * 1.9, false, opt({ sw: 3 })) : G.arc(x, y - 146 * s, 24 * s, 16 * s, .2, Math.PI - .2, false, opt({ sw: 3 }));
    return { t, d: .9, sfx: 'scribble', draw(g, k, lt) { const wob = P === 'wave' ? Math.sin(lt * 7) * 5 * s : 0; drawSets(g, head, k / .4); g.fillStyle = X.ink; if (k > .35) { g.beginPath(); g.arc(x - 10 * s, y - 158 * s, 3.5 * s, 0, 7); g.arc(x + 10 * s, y - 158 * s, 3.5 * s, 0, 7); g.fill(); }
      drawSets(g, face, (k - .35) / .2); drawSets(g, body, (k - .4) / .2); drawSets(g, legs, (k - .55) / .2); g.save(); g.translate(wob, 0); drawSets(g, ar, (k - .7) / .3); g.restore();
      if (P === 'stress' && k >= 1) { g.fillStyle = X.blue; for (const [dx, dy, ph] of [[46, -170, 0], [-50, -160, 1.7]]) { const yy = y + dy * s + ((lt * 40 + ph * 20) % 40); g.globalAlpha = 1 - ((lt * 40 + ph * 20) % 40) / 40; g.beginPath(); g.ellipse(x + dx * s, yy, 5, 8, 0, 0, 7); g.fill(); } g.globalAlpha = 1; } } }; },
  clock: (t, cx, cy, r, o = {}) => { const c = G.circle(cx, cy, r * 2, opt({ fill: o.fill ?? '#fff', fs: 'solid' })); return { t, d: .6, sfx: 'scribble', draw(g, k, lt) { drawSets(g, c, k); if (k < .6) return; g.save(); g.strokeStyle = o.col ?? X.red; g.lineWidth = 5; g.lineCap = 'round';
      const a1 = (o.spin ?? 6) * lt, a2 = a1 / 12; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a1) * r * .72, cy - Math.cos(a1) * r * .72); g.stroke(); g.strokeStyle = X.ink; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a2) * r * .5, cy - Math.cos(a2) * r * .5); g.stroke(); g.restore();
      if (o.label) hand(g, o.label, cx, cy + r + 36, o.size ?? 32, o.lc ?? X.ink, { k: (k - .6) / .4 }); } }; },
  flow: (t, pts, o = {}) => ({ t, d: 0, draw(g, k, lt) { // dots travelling along a polyline (messages)
    const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
    const n = o.n ?? 3; for (let j = 0; j < n; j++) { let p = ((lt * (o.speed ?? 260)) / tot + j / n) % 1 * tot; let i = 0; while (i < L.length - 1 && p > L[i]) { p -= L[i]; i++; } const f = p / L[i];
      const x = lerp(pts[i][0], pts[i + 1][0], f), y = lerp(pts[i][1], pts[i + 1][1], f); g.save(); g.globalAlpha = clamp(lt * 2); g.fillStyle = o.col ?? X.orange; g.shadowColor = o.col ?? X.orange; g.shadowBlur = 12; g.beginPath(); g.arc(x, y, o.r ?? 9, 0, 7); g.fill(); g.restore(); } } }),
  bug: (t, cx, cy, s = 1) => { const b = G.ellipse(cx, cy, 50 * s, 64 * s, opt({ fill: X.fRed, fs: 'solid' })); const legs = [-1, 1].flatMap(side => [-14, 0, 14].map(dy => G.line(cx + side * 24 * s, cy + dy * s, cx + side * 44 * s, cy + dy * s + 8 * s, opt({ sw: 3 }))));
    return { t, d: .6, sfx: 'scribble', draw(g, k) { drawSets(g, b, k); legs.forEach(l => drawSets(g, l, (k - .5) / .5)); } }; },
  pop: (t, x, y, s, size, col, o = {}) => ({ t, d: .3, sfx: 'pop', draw(g, k) { const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); g.save(); g.translate(x, y); g.rotate(o.rot ?? -.05); g.scale(e, e); hand(g, s, 0, 0, size, col, { k: 1 }); g.restore(); } }),
};
export function scene(d, els, o = {}) { return { d, els, cam: o.cam ?? [[0, 960, 540, 1], [d, 960, 540, 1.04]], title: o.title }; }
export function drawScene(g, sc, lt, bgPaper) {
  g.drawImage(bgPaper, 0, 0);
  // camera
  let c = sc.cam[0]; for (let i = 1; i < sc.cam.length; i++) { const [t0, x0, y0, z0] = sc.cam[i - 1], [t1, x1, y1, z1] = sc.cam[i]; if (lt >= t0) { const k = ease(clamp((lt - t0) / (t1 - t0))); c = [lt, lerp(x0, x1, k), lerp(y0, y1, k), lerp(z0, z1, k)]; } }
  g.save(); g.translate(960, 540); g.scale(c[3], c[3]); g.translate(-c[1], -c[2]);
  for (const e of sc.els) { if (lt < e.t) continue; const k = e.d ? clamp((lt - e.t) / e.d) : 1; e.draw(g, out(k), lt - e.t); }
  g.restore();
  if (sc.title) { const k = clamp(lt / .5); g.save(); g.globalAlpha = k * clamp((sc.d - lt) / .3); hand(g, sc.title, 960, 70, 30, X.grey, { w: 400 }); g.restore(); }
}
export const sceneEvents = (sc, t0) => sc.els.filter(e => e.sfx && e.t < sc.d).map(e => ({ t: t0 + e.t, type: e.sfx }));
