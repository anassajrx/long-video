#!/usr/bin/env bash
# 9:16 Instagram reel: same look, vo2b narration, big face bubble, ends on "comment CPI"
set -euo pipefail
cd "$(dirname "$0")/.."; ROOT=$PWD; NAME=${NAME:-sap-vibe-reel-v1}
cd studio; export REEL=1
mkdir -p v2reel
# face clip for the bubble (face circle baked in the recording, bottom-right position)
ffmpeg -v error -y -ss 1700 -t 50 -i ../src/raw.mp4 -an -vf "fps=30,crop=326:326:1599:749,scale=300:300" -f rawvideo -pix_fmt rgba v2reel/face.rgba
node film2.mjs --prep
python3 ../ci/storyboard.py "$PWD" "$PWD/v2reel" film2.mjs "$ROOT/out/$NAME-storyboard.jpg"
[ "${STORYBOARD_ONLY:-0}" = 1 ] && exit 0
node film2.mjs v2reel/video.mp4
DUR=$(python3 -c "import json;t=json.load(open('v2reel/timeline.json'))[-1];print(round(t['t0']+t['d'],3))")
node music.mjs $DUR v2reel/music.wav && node sfx.mjs v2reel/events.json $DUR v2reel/sfx.wav
FO=$(python3 -c "print(round($DUR-1.2,3))")
ffmpeg -v error -y -i v2reel/vo.wav -i v2reel/music.wav -i v2reel/sfx.wav -filter_complex "[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[vo][sc];[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.34[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.65[fx];[vo][duck][fx]amix=inputs=3:normalize=0,alimiter=limit=0.95,afade=t=out:st=$FO:d=1.2[m]" -map "[m]" v2reel/mix_raw.wav
ffmpeg -v error -y -i v2reel/mix_raw.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 v2reel/mix.wav
ffmpeg -v error -y -i v2reel/video.mp4 -i v2reel/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$ROOT/out/$NAME.mp4"
ls -la "$ROOT/out"
