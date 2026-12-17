// v3 timeline driven by the new narration (voice/vo1b.mp3). vo: [from, to] seconds in vo1b; a seg with vo is re-timed to fit its line.
import { SEG } from '../edit/edl2.mjs';
export const VOFILE = '../voice/vo1b.mp3';
export const STORY = [
 { scene: 'hook', vo: [0.00, 6.34], at: .3 },
 { scene: 'problem', vo: [6.34, 15.98] },
 { ch: '1 · Empty repo', vo: [15.98, 17.16] },
 { seg: 'repo', vo: [17.16, 24.10] }, { seg: 'cchome', vo: [24.10, 34.34] },
 { ch: '2 · The idea' },
 { seg: 'p1', vo: [34.34, 49.06] }, { seg: 'ideas', vo: [49.06, 57.84] }, { seg: 'pick', vo: [57.84, 61.94] }, { seg: 'p2', vo: [61.94, 69.52] },
 { scene: 'idea', vo: [69.52, 75.76] },
 { seg: 'rprompt', vo: [75.76, 79.68] }, { seg: 'rsect', vo: [79.68, 85.02] },
 { ch: '3 · Learn the format', vo: [85.02, 86.96] },
 { scene: 'guide', vo: [86.96, 92.94] },
 { seg: 'proj', vo: [92.94, 96.66] }, { seg: 'paste', vo: [96.66, 100.22] }, { seg: 'result', vo: [101.02, 107.34] },
 { ch: '4 · Build', vo: [107.34, 108.50] },
 { seg: 'tocc', vo: [108.50, 118.58] },
 { scene: 'build', vo: [118.58, 125.14] },
 { seg: 'writes', vo: [126.14, 135.00] }, { seg: 'first', vo: [135.00, 146.52], react: [2.2, 'first try!'] }, { seg: 'tests', vo: [146.52, 149.64] },
 { ch: '5 · Ship', vo: [149.64, 151.80] },
 { scene: 'deploy', vo: [151.80, 155.06] },
 { seg: 'main', vo: [155.06, 162.80] }, { seg: 'vercelB', vo: [162.80, 169.16] }, { seg: 'deploy', vo: [169.16, 176.46], react: [4.6, "it's live"] },
 { scene: 'power', vo: [176.46, 183.98] },
 { ch: '6 · Live demo' },
 { scene: 'how', vo: [183.98, 193.96] },
 { seg: 'live', vo: [193.96, 199.76] }, { seg: 'demo', vo: [199.76, 225.64], at: 1.2, react: [12.6, 'look at that'] },
 { ch: '7 · Is my data safe?', vo: [225.64, 226.34] },
 { scene: 'privacy', vo: [226.34, 232.50] },
 { seg: 'safe', vo: [232.50, 244.04] }, { seg: 'saved', vo: [244.04, 248.90], react: [1.0, 'nothing saved'] },
 { scene: 'outro', vo: [248.90, 256.68] },
 { end: true },
];
// 9:16 reel (voice/vo2b.mp3, 43.8 s). fit: squeeze a scene's own animation into its narration line. head: big line on top of the reel.
export const REEL_VOFILE = '../voice/vo2b.mp3';
export const REEL = [
 { scene: 'hook', vo: [0.00, 7.52], at: .1, fit: true, head: 'I asked Claude Code to build an SAP app in under 30 min' },
 { scene: 'problem', vo: [7.52, 15.68], fit: true, head: 'Every SAP CPI consultant knows this pain' },
 { scene: 'idea', vo: [15.68, 20.90], fit: true, head: 'No AI. It reads the iFlow and draws it like CPI' },
 { seg: 'tests', vo: [20.90, 24.34], head: 'It built it, tested it and fixed its own bug' },
 { seg: 'deploy', vo: [24.34, 26.68], react: [1.2, "it's live"], head: 'Push → Vercel → live' },
 { seg: 'demoR', vo: [26.68, 35.02], at: .05, head: 'Drop the zip, see the whole interface' },
 { scene: 'privacy', vo: [35.02, 39.04], fit: true, head: 'No AI · no backend · your file stays in your browser' },
 { scene: 'cta', vo: [39.04, 43.40], at: .1, head: 'Want to see every step?' },
];
// effective screen segment for a story block: speed re-fitted to the narration line
export function segFor(b) { const s = SEG[b.seg]; if (s.cap || !b.vo) return s; const len = b.vo[1] - b.vo[0] + .5; const sp = Math.round((s.b - s.a) / len * 100) / 100; return { ...s, sp, sp0: s.sp }; }
