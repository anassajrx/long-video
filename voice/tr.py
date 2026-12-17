import sys,json
from faster_whisper import WhisperModel
m=WhisperModel("small",device="cpu",compute_type="int8",cpu_threads=2)
for f in sys.argv[1:]:
    import subprocess,numpy as np
    A=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout,np.int16).astype(np.float32)/32768
    segs,_=m.transcribe(A,language="ar",word_timestamps=True,beam_size=1)
    out=[]
    for s in segs:
        print(f"{f} {s.start:6.2f}-{s.end:6.2f} {s.text}",flush=True)
        out.append({"s":s.start,"e":s.end,"t":s.text,"w":[[w.start,w.end,w.word] for w in s.words]})
    json.dump(out,open(f+".json","w"),ensure_ascii=False)
