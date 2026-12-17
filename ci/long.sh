#!/usr/bin/env bash
# 16:9 YouTube cut: prep (voice placement, events), storyboard, full render, music + sfx + mix
set -euo pipefail
cd "$(dirname "$0")/.."; ROOT=$PWD; NAME=${NAME:-sap-vibe-coded-v3}
cd studio
node film2.mjs --prep
python3 ../ci/storyboard.py "$PWD" "$PWD/v2" film2.mjs "$ROOT/out/$NAME-storyboard.jpg"
[ "${STORYBOARD_ONLY:-0}" = 1 ] && exit 0
node film2.mjs v2/video.mp4
DUR=$(python3 -c "import json;t=json.load(open('v2/timeline.json'))[-1];print(round(t['t0']+t['d'],3))")
node music.mjs $DUR v2/music.wav && node sfx.mjs v2/events.json $DUR v2/sfx.wav
FO=$(python3 -c "print(round($DUR-2.5,3))")
ffmpeg -v error -y -i v2/vo.wav -i v2/music.wav -i v2/sfx.wav -filter_complex "[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[vo][sc];[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.32[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.6[fx];[vo][duck][fx]amix=inputs=3:normalize=0,alimiter=limit=0.95,afade=t=out:st=$FO:d=2.5[m]" -map "[m]" v2/mix_raw.wav
ffmpeg -v error -y -i v2/mix_raw.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 v2/mix.wav
ffmpeg -v error -y -i v2/video.mp4 -i v2/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$ROOT/out/$NAME.mp4"
ls -la "$ROOT/out"
# privacy check: OCR the final video once per second for private names, plus one full-size still per screen segment
mkdir -p "$ROOT/out/check"
VERDIR=/tmp/ver python3 ../blur/verify.py v2/video.mp4 > "$ROOT/out/check/verify-long.txt" 2>&1 || true
python3 - "$ROOT/out/check" <<'PY'
import json, subprocess, sys
for i in json.load(open('v2/timeline.json')):
    if i['kind'] != 'seg': continue
    for k in (.2, .7):
        t = i['t0'] + i['d'] * k
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', 'v2/video.mp4', '-frames:v', '1', '-q:v', '3', f"{sys.argv[1]}/{i['id']}-{int(k*10)}.jpg"])
PY
