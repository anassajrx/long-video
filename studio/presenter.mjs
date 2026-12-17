// "Anass" stickman presenter: suit, black hair, talks with the voice (e = 0..1 loudness), points and explains.
const INK = '#1F1E1B', SUIT = '#2B3040', SUIT2 = '#3A4155', ACC = '#D97757';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function limb(g, x0, y0, a1, l1, a2, l2, w, col) { const x1 = x0 + Math.cos(a1) * l1, y1 = y0 + Math.sin(a1) * l1, x2 = x1 + Math.cos(a1 + a2) * l2, y2 = y1 + Math.sin(a1 + a2) * l2;
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.stroke(); return [x2, y2]; }
// x,y = feet centre on the ground; s = scale (1 → ~430 px tall); face = 1 looks right, -1 looks left
// o: { e: voice 0..1, t: seconds, point: 0..1 (arm toward screen), side: -1 screen on the left / 1 on the right, enter: 0..1 }
export function presenter(g, x, y, s, o) {
  const t = o.t, e = clamp(o.e ?? 0), side = o.side ?? -1, pt = clamp(o.point ?? 0), en = clamp(o.enter ?? 1);
  g.save(); g.globalAlpha *= en; g.translate(x + (1 - en) * 160 * -side, y + Math.sin(t * 2.2) * 3 * s); g.scale(s, s);
  // ground shadow
  g.fillStyle = 'rgba(40,25,10,.12)'; g.beginPath(); g.ellipse(0, 4, 95, 14, 0, 0, 7); g.fill();
  const sway = Math.sin(t * 1.6) * .03 + e * Math.sin(t * 7) * .02; g.rotate(sway * .4);
  // legs (trousers + shoes)
  const hipY = -150, step = Math.sin(t * 1.6) * .05;
  for (const k of [-1, 1]) { const [fx, fy] = limb(g, k * 18, hipY, Math.PI / 2 + k * .16 + step * k, 78, -k * .08, 76, 22, SUIT);
    g.fillStyle = INK; g.beginPath(); g.ellipse(fx + k * 10, fy + 2, 22, 10, 0, 0, 7); g.fill(); }
  // torso: suit jacket
  const shY = -292; g.fillStyle = SUIT; g.beginPath(); g.moveTo(-50, shY + 6); g.quadraticCurveTo(-56, -220, -44, hipY + 6); g.lineTo(44, hipY + 6); g.quadraticCurveTo(56, -220, 50, shY + 6); g.quadraticCurveTo(0, shY - 10, -50, shY + 6); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(-18, shY - 2); g.lineTo(18, shY - 2); g.lineTo(0, shY + 62); g.closePath(); g.fill();   // shirt V
  g.fillStyle = ACC; g.beginPath(); g.moveTo(-6, shY + 6); g.lineTo(6, shY + 6); g.lineTo(9, shY + 58); g.lineTo(0, shY + 70); g.lineTo(-9, shY + 58); g.closePath(); g.fill();   // tie
  g.strokeStyle = SUIT2; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, shY - 2); g.lineTo(-4, shY + 80); g.moveTo(18, shY - 2); g.lineTo(4, shY + 80); g.stroke();   // lapels
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(0, shY + 100, 3.5, 0, 7); g.arc(0, shY + 124, 3.5, 0, 7); g.fill();
  // arms: screen-side arm points, other arm explains with the voice
  const g1 = Math.sin(t * 3.1) * (.15 + .5 * e), g2 = Math.sin(t * 2.3 + 1) * (.1 + .35 * e);
  const pa = side < 0 ? Math.PI + .55 : -.55;   // pointing up toward the screen
  const restA = side < 0 ? Math.PI / 2 + .35 : Math.PI / 2 - .35;
  const a1 = restA + (pa - restA) * pt + g2 * (1 - pt) * .6, b1 = (side < 0 ? -.5 : .5) * (1 - pt) + .08 * Math.sin(t * 2);
  const [hx1, hy1] = limb(g, side * 46, shY + 18, a1, 82, b1, 76, 18, SUIT);
  const ea = side < 0 ? -.5 : Math.PI + .5, a2 = (side < 0 ? Math.PI / 2 - .55 : Math.PI / 2 + .55) + (ea - (side < 0 ? Math.PI / 2 - .55 : Math.PI / 2 + .55)) * (.35 + .45 * e) + g1 * .5;
  const [hx2, hy2] = limb(g, -side * 46, shY + 18, a2, 80, (side < 0 ? 1.2 : -1.2) + g1, 70, 18, SUIT);
  g.fillStyle = '#FFFFFF'; g.strokeStyle = INK; g.lineWidth = 4; for (const [hx, hy] of [[hx1, hy1], [hx2, hy2]]) { g.beginPath(); g.arc(hx, hy, 13, 0, 7); g.fill(); g.stroke(); }
  // neck + head
  g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(0, shY - 4); g.lineTo(0, shY - 20); g.stroke();
  const hx = Math.sin(t * 1.3) * 3, hy = shY - 78 + e * Math.sin(t * 9) * 2, r = 58; const look = side * 7 * pt;
  g.fillStyle = '#FFFFFF'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(hx, hy, r, 0, 7); g.fill(); g.stroke();
  // black hair
  g.fillStyle = '#16151A'; g.beginPath(); g.arc(hx, hy, r + 3, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(hx + r * .55, hy - r * .55, hx + r * .1, hy - r * .42);
  g.quadraticCurveTo(hx - r * .35, hy - r * .62, hx - r * .62, hy - r * .30); g.quadraticCurveTo(hx - r * .9, hy - r * .1, hx - r - 3, hy - 2); g.fill();
  // eyes (blink), brows, mouth (talks with the voice)
  const blink = (t % 3.7) < .12 ? .15 : 1; g.fillStyle = INK;
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(hx + k * 20 + look, hy + 2, 5.5, 7 * blink, 0, 0, 7); g.fill(); }
  g.lineWidth = 4; g.beginPath(); g.moveTo(hx - 29 + look, hy - 16 - e * 4); g.lineTo(hx - 12 + look, hy - 19 - e * 4); g.moveTo(hx + 12 + look, hy - 19 - e * 4); g.lineTo(hx + 29 + look, hy - 16 - e * 4); g.stroke();
  const mo = clamp(e * 1.3) * (.55 + .45 * Math.abs(Math.sin(t * 11)));
  if (mo > .08) { g.fillStyle = '#5A2A22'; g.beginPath(); g.ellipse(hx + look * .6, hy + 28, 12, 3 + 11 * mo, 0, 0, 7); g.fill(); }
  else { g.lineWidth = 4; g.beginPath(); g.arc(hx + look * .6, hy + 20, 14, .25 * Math.PI, .75 * Math.PI); g.stroke(); }
  g.restore();
  return { headX: x + hx * s, headY: y + hy * s, r: r * s };
}
