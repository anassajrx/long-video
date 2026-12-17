import {EDL} from './edl.mjs'; import {execFileSync} from 'node:child_process'; import fs from 'node:fs';
fs.mkdirSync('segs',{recursive:true}); const list=[];
const jobs=EDL.map((s,i)=>()=>{const n=Math.round((s.b-s.a)/s.sp*30), f=`segs/k${s.a}_${s.b}_${s.sp}.mp4`; list.push(`file '${f.slice(5)}'`);
 if(fs.existsSync(f)) return; execFileSync('ffmpeg',['-v','error','-y','-ss',String(s.a),'-t',String(s.b-s.a+1),'-i','../src/raw.mp4','-an','-vf',`setpts=(PTS-STARTPTS)/${s.sp},fps=30,scale=1920:1078,trim=end_frame=${n}`,'-frames:v',String(n),'-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p',f]); console.log(f,n);});
for(const j of jobs) j();
fs.writeFileSync('segs/list.txt',EDL.map(s=>`file 'k${s.a}_${s.b}_${s.sp}.mp4'`).join('\n'));
