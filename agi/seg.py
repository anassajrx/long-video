import cv2, json, numpy as np, subprocess, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions
seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path='models/selfie_multiclass_256x256.tflite'), running_mode=vision.RunningMode.VIDEO, output_confidence_masks=True))
fl = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='models/face_landmarker.task'), running_mode=vision.RunningMode.VIDEO, num_faces=1))
cap = cv2.VideoCapture('src.mp4'); W, H = 720, 1280
enc = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','gray','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','8','-preset','veryfast','-pix_fmt','yuv420p','mask.mp4'], stdin=subprocess.PIPE)
L = []; i = 0; prev = None
IDX = dict(top=10, chin=152, le=468, re=473, mouth=13, ml=61, mr=291, lo=234, ro=454, nose=1)
while True:
    ok, fr = cap.read()
    if not ok: break
    rgb = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB); im = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb); ts = int(i * 1000 / 30)
    r = seg.segment_for_video(im, ts); bg = r.confidence_masks[0].numpy_view()
    m = np.clip((1 - bg) * 255, 0, 255).astype(np.uint8); m = cv2.resize(m, (W, H)) if m.shape != (H, W) else m
    m = cv2.GaussianBlur(m, (5, 5), 0)
    if prev is not None: m = cv2.addWeighted(m, .6, prev, .4, 0)
    prev = m; enc.stdin.write(m.tobytes())
    f = fl.detect_for_video(im, ts)
    if f.face_landmarks:
        lm = f.face_landmarks[0]; d = {k: [round(lm[v].x * W, 1), round(lm[v].y * H, 1)] for k, v in IDX.items()}
        d['oval'] = [[round(lm[v].x * W), round(lm[v].y * H)] for v in [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]]
        L.append(d)
    else: L.append(L[-1] if L else None)
    i += 1
    if i % 100 == 0: print(i, flush=True)
enc.stdin.close(); enc.wait(); json.dump(L, open('face.json', 'w')); print('done', i)
