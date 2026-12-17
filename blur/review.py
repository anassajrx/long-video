import json,subprocess,os
from PIL import Image, ImageDraw
SEG=json.loads(subprocess.run(["node","-e","import('/home/user/long-video/edit/edl2.mjs').then(m=>{const o={};for(const[k,s] of Object.entries(m.SEG))o[k]={...s,file:m.key(s)};console.log(JSON.stringify(o))})"],capture_output=True,text=True).stdout)
os.makedirs('rev',exist_ok=True)
for name,s in SEG.items():
    n=round((s['b']-s['a'])/s['sp']*30); frs=[0,n//3,2*n//3,n-1]
    ims=[]
    for fr in frs:
        p=f'rev/{name}_{fr}.png'
        subprocess.run(["ffmpeg","-v","error","-y","-i",f"/home/user/long-video/edit/segs/{s['file']}.mp4","-vf",f"select=eq(n\\,{fr}),scale=960:-1","-frames:v","1",p])
        ims.append(Image.open(p))
    S=Image.new('RGB',(1920,1078),'white')
    for i,im in enumerate(ims):
        S.paste(im,((i%2)*960,(i//2)*539)); d=ImageDraw.Draw(S); d.rectangle([(i%2)*960,(i//2)*539,(i%2)*960+200,(i//2)*539+22],fill='black'); d.text(((i%2)*960+4,(i//2)*539+4),f"{name} fr{frs[i]}",fill='yellow')
    S.save(f'rev/{name}.jpg',quality=85)
print('ok')
