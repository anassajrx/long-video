// node sfx.mjs events.json dur out.wav — whoosh | pop | tick | rise ; no ambience bed
import fs from 'node:fs'; const [ev,d,out]=process.argv.slice(2); const SR=48000,N=Math.ceil(+d*SR),B=new Float32Array(N);
let s=99; const r=()=>{s=(s*16807)%2147483647;return s/2147483647*2-1};
const add=(t0,len,f)=>{const a=Math.floor(t0*SR);for(let i=0;i<len*SR&&a+i<N;i++)if(a+i>=0)B[a+i]+=f(i/SR)};
const S={whoosh:t=>{let a=0,b=0;add(t-.2,.6,x=>{const n=r();const k=Math.sin(Math.PI*Math.min(1,x/.6))**2;const c=.02+.25*k;a+=c*(n-a);b+=c*(a-b);return b*k*1.4})},
 pop:t=>add(t,.12,x=>Math.sin(2*Math.PI*(700+500*x)*x)*Math.exp(-x*45)*.22),
 tick:t=>add(t,.05,x=>Math.sin(2*Math.PI*2200*x)*Math.exp(-x*120)*.08),
 scribble:t=>{let a=0;add(t,.38,x=>{const n=r();a+=.35*(n-a);const k=Math.sin(Math.PI*x/.38);return (n-a)*k*.035*(1+.5*Math.sin(x*90))})},
 swish:t=>{let a=0,b=0;add(t-.05,.32,x=>{const n=r();const k=Math.sin(Math.PI*x/.32)**2;const c=.05+.3*k;a+=c*(n-a);b+=c*(a-b);return b*k*.6})},
 pen:t=>{for(let j=0;j<5;j++)add(t+j*.07+r()*.02,.03,x=>r()*Math.exp(-x*160)*.05)},
 scratch:t=>{let a=0;add(t,.4,x=>{const n=r();a+=.5*(n-a);return (n-a)*.09*Math.exp(-x*3)*(.6+.4*Math.sin(x*60))})},
 rise:t=>add(t,.9,x=>Math.sin(2*Math.PI*(420+500*x*x)*x)*Math.min(1,x*4)*Math.exp(-x*3)*.07)};
for(const e of JSON.parse(fs.readFileSync(ev,'utf8')))S[e.type]?.(e.t);
const p=Buffer.alloc(44+N*2);p.write('RIFF',0);p.writeUInt32LE(36+N*2,4);p.write('WAVEfmt ',8);p.writeUInt32LE(16,16);p.writeUInt16LE(1,20);p.writeUInt16LE(1,22);p.writeUInt32LE(SR,24);p.writeUInt32LE(SR*2,28);p.writeUInt16LE(2,32);p.writeUInt16LE(16,34);p.write('data',36);p.writeUInt32LE(N*2,40);
for(let i=0;i<N;i++)p.writeInt16LE(Math.round(Math.tanh(B[i])*30000),44+i*2);fs.writeFileSync(out,p);
