// Procedural lofi bed → WAV. node lofi.mjs <duration> <out.wav>  (80 bpm, soft keys, kick/hat; no crackle or hiss)
import fs from 'node:fs';
const [durS, out] = process.argv.slice(2); const SR = 44100, dur = +durS, N = Math.ceil(dur * SR); const L = new Float32Array(N);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
const add = (t0, len, f) => { const s = Math.floor(t0 * SR); for (let i = 0; i < len * SR && s + i < N; i++) if (s + i >= 0) L[s + i] += f(i / SR, (s + i) / SR); };
const hz = m => 440 * Math.pow(2, (m - 69) / 12), beat = 60 / 80, bar = beat * 4;
const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], BASS = [41, 40, 38, 36];
const key = (t, m, len, v) => { const f = hz(m) * (1 + 0.002 * Math.sin(t)); add(t, len, x => { const e = Math.min(1, x / 0.02) * Math.exp(-x * 1.1); return v * e * (Math.sin(2 * Math.PI * f * x) + 0.25 * Math.sin(4 * Math.PI * f * x) * Math.exp(-x * 4) + 0.08 * Math.sin(6 * Math.PI * f * x) * Math.exp(-x * 8)) * (1 + 0.15 * Math.sin(2 * Math.PI * 4.5 * x)); }); };
for (let b = 0, t = 0; t < dur; b++, t += bar) { const c = CH[b % 4];
  c.forEach((m, j) => key(t + j * 0.025, m, bar + 0.4, 0.05)); key(t + beat * 2.5, c[3] + 12, beat * 1.5, 0.025);
  add(t, bar, x => 0.11 * Math.sin(2 * Math.PI * hz(BASS[b % 4]) * x) * Math.min(1, x / 0.03) * Math.exp(-x * 0.6));
  for (let k = 0; k < 4; k++) { const tb = t + k * beat;
    if (k % 2 === 0) add(tb, 0.35, x => 0.22 * Math.sin(2 * Math.PI * (48 + 70 * Math.exp(-x * 28)) * x) * Math.exp(-x * 9));
    else { let lp = 0; add(tb, 0.25, x => { lp += 0.25 * (rnd() - lp); return 0.06 * lp * Math.exp(-x * 14); }); }
    let hp = 0, prev = 0; add(tb + beat / 2, 0.06, x => { const n = rnd(); hp = 0.6 * (hp + n - prev); prev = n; return 0.03 * hp * Math.exp(-x * 60); }); } }
// gentle lowpass, fade in/out
let lp = 0; for (let i = 0; i < N; i++) { lp += 0.35 * (L[i] - lp); L[i] = lp; const t = i / SR; L[i] *= Math.min(1, t / 0.6, (dur - t) / 1.5); }
const pcm = Buffer.alloc(44 + N * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) pcm.writeInt16LE(Math.round(Math.tanh(L[i] * 1.5) * 30000), 44 + i * 2);
fs.writeFileSync(out, pcm); console.log('lofi', out);
