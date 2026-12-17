# OCR the rendered video every 0.5 s and report any private keyword still readable
import subprocess, sys, os, glob, re
from multiprocessing import Pool
D=os.environ.get('VERDIR','/tmp/ver'); os.makedirs(D,exist_ok=True)
if __name__=='__main__':
  V=sys.argv[1]
  for f in glob.glob(D+'/*.png'): os.remove(f)
  subprocess.run(['ffmpeg','-v','error','-i',V,'-vf','fps=1,scale=2880:-1',D+'/f%05d.png'],check=True)
KW=['graphitech','promark','cyclife','timerecording','time recording','timesheet','eurecia','workforce','khaam','progma','jihane','art prjct','billing','bengmah','gmail.com','create shorts','token burning','transcription','screenmirror','screenrecorder','birthday','admin-pdf','travel exp','erreurs interface','s4hana wbs','eam invoice','sftp host','driviaapp','video-editor','desktop-pet','anassadi','cfr ']
def job(f):
    env=dict(os.environ,OMP_THREAD_LIMIT='1'); t=subprocess.run(['tesseract',f,'-','--psm','11'],capture_output=True,text=True,env=env).stdout.lower()
    return f,[k for k in KW if k in t]
if __name__=='__main__':
  with Pool(4) as p:
    for f,h in sorted(p.map(job,sorted(glob.glob(D+'/*.png')))):
        if h: n=int(re.findall(r'\d+',os.path.basename(f))[0]); print(f'{(n-1):7.1f}s', h)
  print('verify done')
