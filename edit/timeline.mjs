import {EDL} from './edl.mjs'; const f=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`;
let t=0,o='| Final | Len | Source | Speed | On screen |\n|---|---|---|---|---|\n';
for(const s of EDL){ if(s.ch){o+=`| ${f(t)} | 2.5s | — | — | **Chapter card: ${s.ch}** |\n`;t+=2.5}
 const d=(s.b-s.a)/s.sp; o+=`| ${f(t)} | ${d.toFixed(1)}s | ${f(s.a)}–${f(s.b)} | ${s.sp}× | ${s.lab} |\n`; t+=d;}
o+=`\nTotal: ${f(t)}\n`; console.log(o);
