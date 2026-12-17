// cut every screen segment used by story.mjs → segs/<key>.mp4 and segs/list2.txt (story order)
import { SEG, key } from './edl2.mjs'; import { STORY, segFor } from '../studio/story.mjs'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const used = STORY.filter(b => b.seg).map(b => segFor(b));
for (const s of used) { const f = `segs/${key(s)}.mp4`; if (fs.existsSync(f)) continue;
  const n = Math.round((s.b - s.a) / s.sp * 30);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(s.a), '-t', String(s.b - s.a + 1), '-i', '../src/raw.mp4', '-an', '-vf', `setpts=(PTS-STARTPTS)/${s.sp},fps=30,scale=1920:1078,trim=end_frame=${n}`, '-frames:v', String(n), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', f]); console.log('cut', f, n); }

for (const s of used) { const id = s.a; const f = `segs/${key(s)}.mp4`; const n = +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f]).toString().trim(); const want = s.cap ? null : Math.round((s.b - s.a) / s.sp * 30); if (want && n !== want) console.log('MISMATCH', id, n, want); }
console.log('ok', used.length);
