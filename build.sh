#!/usr/bin/env bash
# Builds artifacts/video.mp4 (1080x1080, 24 s, H.264 + AAC) and artifacts/poster.png.
# Needs: node (>= 20), ffmpeg/ffprobe with libx264, a headless Chromium (auto-detected
# under ~/.cache/ms-playwright, or set CHROME=/path/to/chrome).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build artifacts

node src/music.mjs build/music.wav
node src/render.mjs build/video_noaudio.mp4 30 24

ffmpeg -y -loglevel error -i build/video_noaudio.mp4 -i build/music.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 44100 \
  -movflags +faststart -shortest artifacts/video.mp4

# poster: the climax frame (frog on top of the tallest coin stack, collie cheering)
ffmpeg -y -loglevel error -ss 21.0 -i artifacts/video.mp4 -frames:v 1 -update 1 artifacts/poster.png

ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,sample_rate,channels \
  -of compact artifacts/video.mp4
ffprobe -v error -show_entries stream=codec_name,width,height -of compact artifacts/poster.png
