import numpy as np, wave
SR=48000; DUR=993/30; N=int(DUR*SR)+SR
rng=np.random.default_rng(7)
L=np.zeros(N); R=np.zeros(N)
def env(n,a,d):
    t=np.arange(n)/SR; e=np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)/d); return e
def lp(x,c):  # one-pole lowpass, c in Hz (array or scalar)
    c=np.broadcast_to(np.asarray(c,float),x.shape); a=np.exp(-2*np.pi*c/SR); y=np.empty_like(x); s=0.
    for i in range(len(x)): s=a[i]*s+(1-a[i])*x[i]; y[i]=s
    return y
def put(t,x,g=1,pan=0):
    i=int(t*SR); n=min(len(x),N-i); L[i:i+n]+=x[:n]*g*(1-pan)**.5; R[i:i+n]+=x[:n]*g*(1+pan)**.5
def whoosh(dur=.45,up=True):
    n=int(dur*SR); x=rng.standard_normal(n); t=np.arange(n)/n
    c=(300+5000*t**2) if up else (5000*(1-t)**2+300); y=lp(x,c)-lp(lp(x,c),c*.3)
    e=np.sin(np.pi*np.clip(t*1.15,0,1))**2 if up else np.sin(np.pi*t)**1.5; return y*e*1.8
def rip(dur=.35):
    n=int(dur*SR); x=rng.standard_normal(n); gate=(rng.random(n//120+1)<.55).repeat(120)[:n]
    y=lp(x*gate,4500)-lp(x*gate,700); return y*env(n,.005,dur*.5)*2.2
def thud(f=55,dur=.5,click=True):
    n=int(dur*SR); t=np.arange(n)/SR; fr=f*(1+2.5*np.exp(-t*30)); ph=2*np.pi*np.cumsum(fr)/SR
    y=np.sin(ph)*np.exp(-t*7)
    if click: y+=lp(rng.standard_normal(n),3000)*np.exp(-t*90)*.8
    return np.tanh(y*1.6)*.9
def glitch(dur=.22):
    n=int(dur*SR); t=np.arange(n)/SR; y=np.zeros(n); k=0
    while k<n:
        m=int(SR*rng.uniform(.012,.04)); f=rng.choice([180,240,420,880,1300,2600]); seg=np.sign(np.sin(2*np.pi*f*t[:m]))*rng.uniform(.3,.8)
        if rng.random()<.35: seg=rng.standard_normal(m)*.5
        y[k:k+m]=seg[:n-k]; k+=m
    y=np.round(y*6)/6; return y*env(n,.002,dur*.6)*.5+thud(48,.3,False)[:n]*.6
def pop(f=520):
    n=int(.12*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*f*t*(1+t*8))*np.exp(-t*45)*.6
def tick():
    n=int(.04*SR); return lp(rng.standard_normal(n),6000)*np.exp(-np.arange(n)/SR*120)*.5
def ping():
    n=int(1.4*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*1760*t)*.6+np.sin(2*np.pi*2637*t)*.25)*np.exp(-t*3)*.25
def riser(dur):
    n=int(dur*SR); t=np.arange(n)/n; x=rng.standard_normal(n); y=lp(x,200+6000*t**3)*t**2
    return y*1.4+np.sin(2*np.pi*np.cumsum(100+500*t**2)/SR)*t**2*.15
def shimmer(dur=1.0):
    n=int(dur*SR); t=np.arange(n)/SR; y=sum(np.sin(2*np.pi*f*t+rng.random()*6)*.2 for f in [2100,2830,3550,4400]); return y*np.sin(np.pi*t/dur)**2*.18
def flutter(dur):
    n=int(dur*SR); t=np.arange(n)/SR; x=lp(rng.standard_normal(n),2500)*(0.5+0.5*np.sign(np.sin(2*np.pi*24*t))); return x*.18*np.sin(np.pi*t/dur)
# events
put(.15,pop(380),.8); put(.38,pop(620),.7); put(.70,pop(900),.6)
put(1.06,glitch(),.9); put(2.30,rip(.4),1.0,-.3); put(2.35,thud(70,.3),.5)
put(3.98,rip(.3),.9,.3)
put(4.80,whoosh(.35),1.0); put(5.0,thud(40,.9,False),.8)
put(5.80,glitch(.18),.8); put(6.0,shimmer(1.2),1.0)
put(7.88,riser(.95),.9); put(8.80,thud(60,.4),.6)
for k in range(7): put(8.83+k*.07,rip(.22),.55,(-1)**k*.5)
put(10.55,rip(.3),.8); put(10.60,thud(52,.45),.9); put(10.72,thud(64,.35),.6); put(10.84,thud(52,.45),.8)
put(12.30,glitch(),.9)
for k in range(1,12): put(12.34+k*.2,tick() if k%2 else glitch(.08),.6)
put(14.84,ping(),1.0)
put(16.30,riser(.3),.6); put(16.58,whoosh(.6),1.0); put(16.58,thud(36,1.2,False),.7)
put(18.6,whoosh(.8,False),.5,-.5)
put(20.66,glitch(),.8); put(20.70,flutter(3.1),1.0); put(21.0,whoosh(1.2),.6,.4)
put(23.55,whoosh(.3),1.0); put(23.80,thud(45,.6,False),.6)
put(26.42,rip(.35),.8)
for k in range(26): put(26.5+k*.016,tick(),.25,rng.uniform(-.8,.8))
put(28.42,glitch(),.9); put(28.58,pop(380),.8); put(28.81,pop(620),.7); put(29.16,pop(900),.6)
put(31.14,thud(46,.7),1.1); put(32.18,thud(70,.35),.6); put(32.54,thud(42,.8),1.2)
put(32.7,whoosh(.35,False),.6); put(32.9,pop(300),.6)
sfx=np.stack([L,R],1)[:int(DUR*SR)]
# dark ambient bed
n=len(sfx); t=np.arange(n)/SR
bed=sum(np.sin(2*np.pi*f*t+p)*a*(0.7+0.3*np.sin(2*np.pi*.11*t+p)) for f,a,p in [(41.2,.5,0),(61.7,.35,1),(82.4,.25,2),(123.5,.08,3),(164.8,.05,4)])
noise=lp(lp(rng.standard_normal(n),400),400)*3
pad=np.stack([bed+noise*(0.6+0.4*np.sin(2*np.pi*.07*t)), bed*0.95+noise[::-1]],1)
fade=np.minimum(1,t/1.5)[:,None]*np.minimum(1,(t[-1]-t)/.4+.25)[:,None]
pad*=fade
def wr(fn,x,g):
    x=x/np.max(np.abs(x))*g; d=(np.clip(x,-1,1)*32767).astype('<i2')
    with wave.open(fn,'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())
wr('sfx.wav',sfx,.8); wr('bed.wav',pad,.5); print('ok',n/SR)
