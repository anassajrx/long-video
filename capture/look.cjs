const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto('https://sapvibecode.vercel.app/', { waitUntil: 'networkidle' }); await p.screenshot({ path: 'a.png' });
  const btns = await p.$$eval('button, a, input', els => els.map(e => `${e.tagName} ${e.id} ${e.className} | ${(e.innerText||e.value||'').trim().slice(0,40)}`)); console.log(btns.join('\n'));
  await b.close(); })();
