import json, subprocess, os, sys, re, csv, io
from multiprocessing import Pool
SEG = json.loads(subprocess.run(["node","-e","import('/home/user/long-video/edit/edl2.mjs').then(m=>{const o={};for(const[k,s] of Object.entries(m.SEG))o[k]={...s,file:m.key(s)};console.log(JSON.stringify(o))})"],capture_output=True,text=True).stdout)
KW = ['graphitech','promark','cyclife','cfr','timerecording','timesheet','wbs','eam','travel','expence','erreurs','bengmah','gmail','s4hanawbs','client','pfe']
SIDE = ['récents','recents','épinglés','epinglés','épingl','projets','rechercher','plug-ins','bibliothèque']
def job(a):
    name, f, fr = a
    png = f"/tmp/claude-0/s/353329907653/scratchpad/ocrf/{name}_{fr:05d}.png"
    tsv = subprocess.run(["tesseract",png,"-","--psm","11","tsv"],capture_output=True,text=True).stdout
    os.remove(png); hits=[]; side=False
    for r in csv.DictReader(io.StringIO(tsv), delimiter='\t'):
        w=(r.get('text') or '').strip().lower()
        if not w: continue
        x,y,ww,hh=[int(r[k]) for k in ('left','top','width','height')]
        if any(k in w for k in KW) and not (w=='client' and False): hits.append([x,y,ww,hh,w])
        if x<300 and any(w.startswith(s) for s in SIDE): side=True
    return name, fr, hits, side
if __name__=='__main__':
    jobs=[]; os.makedirs("/tmp/claude-0/s/353329907653/scratchpad/ocrf",exist_ok=True)
    for name,s in SEG.items():
        n=round((s['b']-s['a'])/s['sp']*30); step = 9 if s["sp"]>=20 else 30
        subprocess.run(["ffmpeg","-v","error","-y","-i",f"/home/user/long-video/edit/segs/{s['file']}.mp4","-vf",f"select=not(mod(n\\,{step})),scale=1920:-1","-vsync","0","-start_number","0",f"/tmp/claude-0/s/353329907653/scratchpad/ocrf/{name}_tmp%05d.png"],check=True)
        for i,fr in enumerate(range(0,n,step)):
            src=f"/tmp/claude-0/s/353329907653/scratchpad/ocrf/{name}_tmp{i:05d}.png"
            if os.path.exists(src): os.rename(src,f"/tmp/claude-0/s/353329907653/scratchpad/ocrf/{name}_{fr:05d}.png"); jobs.append((name,s['file'],fr))
        print(name,'extracted',flush=True)
    print(len(jobs),'frames',flush=True)
    out={}
    with Pool(4) as p:
        for i,(name,fr,hits,side) in enumerate(p.imap_unordered(job,jobs)):
            out.setdefault(name,[]).append({'fr':fr,'hits':hits,'side':side})
            if i%50==0: print(i,flush=True)
    json.dump(out,open('ocr.json','w'))
    print('done')
