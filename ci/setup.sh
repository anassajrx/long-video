#!/usr/bin/env bash
# shared setup on the runner: raw recording, node deps, clean app capture, screen segments
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
mkdir -p src edit/segs out
if [ ! -s src/raw.mp4 ]; then
  ID=1GuUn_U5yaFcVrXR8bOIIaeCvyxjXDdGN
  curl -sSL "https://drive.usercontent.google.com/download?id=$ID&export=download&confirm=t" -o src/raw.mp4
fi
ls -la src/raw.mp4; ffprobe -v error -show_entries format=duration -of csv=p=0 src/raw.mp4
(cd studio && npm ci --no-audit --no-fund)
# clean capture of the live app (generic demo iFlow only)
if [ ! -s edit/segs/cap_demo.mp4 ]; then
  (cd capture && npm init -y >/dev/null && npm i --no-audit --no-fund playwright@1 >/dev/null && npx playwright install --with-deps chromium >/dev/null && rm -rf vid && node rec.cjs && mv vid/*.webm demo.webm)
  ffmpeg -v error -y -i capture/demo.webm -ss 1656 -t 33 -i src/raw.mp4 -filter_complex "[0:v]fps=30,scale=1920:1078,setsar=1,tpad=stop_mode=clone:stop_duration=3[bg];[1:v]fps=30,crop=326:326:1599:749,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(hypot(X-163,Y-163),162),255,0)'[f];[bg][f]overlay=1596:746:shortest=1,trim=end_frame=957" -an -frames:v 957 -c:v libx264 -preset veryfast -crf 14 -pix_fmt yuv420p edit/segs/cap_demo.mp4
fi
ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 edit/segs/cap_demo.mp4
(cd edit && node cut2.mjs)
