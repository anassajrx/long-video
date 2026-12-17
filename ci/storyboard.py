# one storyboard image: 12 stills across the timeline (scenes + screen segments), 4 x 3 grid with time labels
import json, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont
studio, outdir, script, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
tl = json.load(open(os.path.join(outdir, 'timeline.json')))
cand = [i for i in tl if i['id'] not in ('ch',)]
if len(cand) >= 12:
    step = len(cand) / 12; pick = [cand[int(k * step)] for k in range(12)]
    ts = [round(i['t0'] + i['d'] * (.75 if i['kind'] == 'scene' else .55), 2) for i in pick]
else:
    T = tl[-1]['t0'] + tl[-1]['d']; ts = [round(T * (k + .6) / 12, 2) for k in range(12)]
    pick = [next(i for i in tl if i['t0'] <= t < i['t0'] + i['d']) for t in ts]
pre = os.path.join(outdir, 'sb')
env = dict(os.environ)
js = lambda t: str(t)[:-2] if str(t).endswith('.0') else str(t)
subprocess.run(['node', script, pre, '--stills=' + ','.join(js(t) for t in ts)], cwd=studio, check=True, env=env)
js = lambda t: str(t)[:-2] if str(t).endswith('.0') else str(t)
ims = [Image.open(f'{pre}-{js(t)}.png').convert('RGB') for t in ts]
w0, h0 = ims[0].size; cw = 640 if w0 > h0 else 360; ch = round(cw * h0 / w0); cols = 4 if w0 > h0 else 6; rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * cw + (cols + 1) * 16, rows * (ch + 40) + 16), '#F4F0E8'); d = ImageDraw.Draw(S)
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: F = None
for k, (im, t, it) in enumerate(zip(ims, ts, pick)):
    x = 16 + (k % cols) * (cw + 16); y = 16 + (k // cols) * (ch + 40)
    S.paste(im.resize((cw, ch)), (x, y)); d.text((x, y + ch + 6), f"{int(t//60)}:{int(t%60):02d}  {it['id']}", fill='#1F1E1B', font=F)
S.save(out, quality=88); print('storyboard', out, ts)
