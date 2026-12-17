import cv2, numpy as np, subprocess
W,H=720,1280
def frames(path, ch):
    p=subprocess.Popen(['ffmpeg','-v','error','-i',path,'-f','rawvideo','-pix_fmt','bgr24' if ch==3 else 'gray','-'],stdout=subprocess.PIPE)
    n=W*H*ch
    while True:
        b=p.stdout.read(n)
        if len(b)<n: break
        yield np.frombuffer(b,np.uint8).reshape(H,W,ch) if ch==3 else np.frombuffer(b,np.uint8).reshape(H,W)
acc=np.zeros((H,W,3),np.float64); cnt=np.zeros((H,W),np.float64)
for i,(f,m) in enumerate(zip(frames('src.mp4',3),frames('mask.mp4',1))):
    if i%3: continue
    w=(m<40).astype(np.float64)
    acc+=f*w[...,None]; cnt+=w
known=cnt>3
plate=(acc/np.maximum(cnt,1)[...,None]).astype(np.uint8)
hole=(~known).astype(np.uint8)*255
hole=cv2.dilate(hole,np.ones((9,9),np.uint8))
small=cv2.resize(plate,(W//4,H//4)); hs=cv2.resize(hole,(W//4,H//4),interpolation=cv2.INTER_NEAREST)
fill=cv2.inpaint(small,hs,12,cv2.INPAINT_TELEA)
fill=cv2.GaussianBlur(cv2.resize(fill,(W,H)),(0,0),6)
hm=cv2.GaussianBlur(hole.astype(np.float32)/255,(0,0),5)[...,None]
out=(plate*(1-hm)+fill*hm).astype(np.uint8)
cv2.imwrite('plate.png',out); print('holes %.1f%%'%(100*(~known).mean()))
