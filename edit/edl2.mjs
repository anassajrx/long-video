// v2 screen segments (src seconds in raw recording; cap = clean live-app capture). Explainer scenes are placed in story.mjs.
const FULL=[0,0,1,1], CHAT=[0.11,0.12,0.72,0.86], APP=[0,0,1,1];
// zoom keyframes for the live-app capture (raw seconds; capture starts at 1664): full → diagram → clicked step + side panel → Groovy code → back
const ZF = [0, 0, 1, 1], ZD = [.13, .08, .67, .62], ZP = [.4, .05, .6, .62], ZG = [.5, .12, .5, .5];
const ZK_DEMO = [[1664, ZF], [1667, ZF], [1668.5, ZD], [1673.8, ZD], [1674.8, ZP], [1680.5, ZP], [1681.5, ZG], [1684.3, ZG], [1685.2, ZP], [1689.5, ZP], [1690.5, ZF]];
const focus = (a, b, z, z2) => [[a + (b - a) * .25, z], [a + (b - a) * .6, z2]];
export const SEG = {
 repo:   {a:17,  b:47,  sp:3,  blur:[[0,.2,.76,.8,0,52],[.62,.86,.38,.14,200,266],[0,.07,.158,.93,262,300],[.36,.56,.42,.44,262,300]],  lab:'New GitHub repo: sapvibecode', z:[0.0,0.06,0.76,0.76]},
 cchome: {a:52,  b:72,  sp:2,  blur:[[.36,.56,.42,.44,0,240]],  lab:'Open it in Claude Code', z:FULL},
 p1:     {a:75,  b:168, sp:6,  lab:'Prompt 1: brainstorm SAP CPI tools', z:[0.2,0.3,0.6,0.5]},
 ideas:  {zk:focus(207,229,[0.11,0.12,0.72,0.86],[0.2,0.14,0.56,0.6]), a:207, b:229, sp:2,  lab:'Claude: "Decomposer" + 6 more ideas', z:CHAT},
 pick:   {zk:[[229,[0.17,0.45,0.48,0.35]],[231.5,[0.18,0.42,0.44,0.24]]], a:229, b:235, sp:1,  lab:'Pick: iFlow Documenter', z:[0.17,0.45,0.48,0.35], hi:[0.2,0.5,0.4,0.06]},
 p2:     {a:282, b:375, sp:8,  lab:'Prompt 2: no AI, read the iFlow, draw it like CPI', z:[0.15,0.35,0.7,0.55]},
 rprompt:{a:395, b:420, sp:4,  lab:'Claude writes a research prompt', z:CHAT},
 rsect:  {a:420, b:440, sp:3,  lab:'5 sections: files · XML tree · layout · visuals · sample', z:CHAT},
 proj:   {a:448, b:462, sp:2,  blur:[[.157,.07,.843,.93]],  lab:'Claude.ai project with my real iFlows', z:FULL},
 paste:  {a:498, b:520, sp:3,  lab:'Paste the prompt', z:CHAT},
 result: {a:819, b:832, sp:2, blur:[[.157,.07,.843,.93]],  lab:'Result: SAP CPI iFlow file format guide', z:CHAT},
 tocc:   {a:855, b:890, sp:4,  blur:[[.157,.07,.843,.93]],  lab:'Guide → Claude Code  +  "host it on Vercel"', z:CHAT},
 writes: {a:980, b:1335,sp:40, blur:[[.24,.15,.41,.56,0,82]], lab:'Claude Code writes parser.js · renderer.js · app.js', clock:true, z:[0.05,0.15,0.75,0.8]},
 first:  {zk:focus(1359,1373,[0.2,0.25,0.62,0.6],[0.28,0.3,0.46,0.46]), a:1359,b:1373,sp:1,  lab:'First render, straight from the XML', z:[0.2,0.25,0.62,0.6]},
 tests:  {a:1380,b:1484,sp:20, lab:'It tests itself in a browser and fixes a bug', clock:true, z:CHAT},
 main:   {zk:focus(1488,1545,[0.11,0.12,0.72,0.86],[0.2,0.2,0.56,0.6]), a:1488,b:1545,sp:5,  lab:'"Yes, I want everything in main"', z:CHAT},
 vercelA:{a:1560,b:1567.5,sp:3, lab:'Claude: "import it on vercel.com/new, click Deploy"', z:CHAT},
 vercelB:{a:1590,b:1598.5,sp:3,  lab:'Vercel → import sapvibecode', z:FULL},
 deploy: {a:1624,b:1648,sp:2,  lab:'Deploying… live in 3 seconds', z:FULL},
 live:   {a:1656,b:1664,sp:1,  lab:'sapvibecode.vercel.app', z:APP},
 demo:   {zk:ZK_DEMO, a:1664,b:1695.9,sp:1,  cap:true, lab:'Load demo → Animate → click any step', z:APP},
 // reel: part of the clean capture (a,b in raw-recording time; capture starts at 1664)
 demoR:  {zk:ZK_DEMO, a:1667,b:1684,sp:1,  capsub:true, lab:'Drop the zip → the whole interface', z:APP},
 safe:   {zk:focus(1805,1850,[0.11,0.12,0.72,0.86],[0.2,0.14,0.56,0.6]), a:1805,b:1850,sp:3,  lab:'"Data stays in the browser, isn\'t it?"', z:CHAT},
 saved:  {a:1850,b:1859,sp:2,  lab:'No network calls · nothing saved', z:CHAT},
};
// blur boxes: [x,y,w,h, fromFrame, toFrame] in source fractions; SIDE (Claude sidebar) and TABS (browser tab titles) added for every Claude screen
export const SIDE=[0,.07,.158,.93], TABS=[.0,0,.75,.036];
export const CLAUDE=new Set(['cchome','p1','ideas','pick','p2','rprompt','rsect','paste','result','writes','first','tests','main','vercelA','safe','saved','proj','tocc']);
export const key = s => s.cap ? 'cap_demo' : `${s.capsub ? 'cs' : 'k'}${s.a}_${s.b}_${s.sp}`.replace(/\./g, 'p');
