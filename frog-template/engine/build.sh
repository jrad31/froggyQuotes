#!/bin/sh
# Rebuild this video from its folder (video.json + engine). Run from Git Bash: sh build.sh
set -e
LIB=${LIB:-$HOME/lemo-opuscar}
export LIB PYTHONIOENCODING=utf-8 PYTHONUTF8=1
HERE=$(cd "$(dirname "$0")" && pwd)
NAME=$(basename "$HERE")
PY="$LIB/.venv/Scripts/python.exe"; [ -x "$PY" ] || PY="$LIB/.venv/bin/python"
cd "$LIB"
node core/render/events.mjs "$HERE" --size 1080x1920                              # 1. the lines as laid out on the page
"$PY" "$HERE/music/voice.py" "$HERE/video.json" "$HERE/events.json" "$HERE/voice"   # 2. "voice": ar / fr / en → speak each line (else: no voice, music)
node core/render/events.mjs "$HERE" --size 1080x1920                              # 3. the timeline again, each line now as long as its speech
"$PY" core/audio/sampler.py --need "$HERE/music/score.py"
"$PY" "$HERE/music/score.py" "$HERE/events.json" "$HERE/out/mix.wav" "$HERE/voice"
node core/render/readcheck.mjs "$HERE" --size 1080x1920
node core/render/video.mjs "$HERE" --fps 24 --workers 3 --size 1080x1920 --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/$NAME.mp4" 24 1
END=$("$PY" -c "import json,sys; print(round(json.load(open(sys.argv[1]))['dur'] - .15, 2))" "$HERE/events.json")
node core/render/still.mjs "$HERE" "$END" --size 1080x1920 --prefix poster_ --out "$HERE/out"
cp "$HERE/out/poster_$END.jpg" "$HERE/poster.jpg"
echo "done: $HERE/$NAME.mp4"
