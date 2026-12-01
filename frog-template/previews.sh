#!/bin/sh
# Render a short preview (scene only, with its music) of every mood into previews/, plus all-moods.mp4 and sheet.jpg.
#   sh previews.sh            all moods
#   sh previews.sh sad happy  only these
set -e
LIB=${LIB:-$HOME/lemo-opuscar}
export LIB PYTHONIOENCODING=utf-8 PYTHONUTF8=1
TPL=$(cd "$(dirname "$0")" && pwd)
ENG="$TPL/engine"; PV="$TPL/previews"
PY="$LIB/.venv/Scripts/python.exe"; [ -x "$PY" ] || PY="$LIB/.venv/bin/python"
MOODS=${*:-"happy peaceful lonely sad celebrating thinking surprised sleepy lovely friends facepalm shocked headwall laugh laughVs wink smoke dance"}
mkdir -p "$PV/work"
cd "$LIB"
"$PY" core/audio/sampler.py --need "$TPL/music/score.py"
for m in $MOODS; do
  echo "== $m"
  node core/render/events.mjs "$ENG" --q "preview=$m" --out "$PV/work/$m.events.json" --size 1080x1920
  "$PY" "$TPL/music/score.py" "$PV/work/$m.events.json" "$PV/work/$m.wav"
  node core/render/video.mjs "$ENG" --q "preview=$m" --fps 24 --workers 3 --size 1080x1920 --out "$PV/work/$m.mp4"
  sh core/render/mux.sh "$PV/work/$m.mp4" "$PV/work/$m.wav" "$PV/$m.mp4" 24 1
  node core/render/still.mjs "$ENG" 4.0 --q "preview=$m" --size 1080x1920 --prefix "${m}_" --out "$PV/work"
done
# a montage of every preview, one after another, in the order of the mood list
cd "$PV"
: > work/list.txt
for m in happy peaceful lonely sad celebrating thinking surprised sleepy lovely friends facepalm shocked headwall laugh laughVs wink smoke dance; do [ -f "$m.mp4" ] && echo "file '../$m.mp4'" >> work/list.txt; done
ffmpeg -loglevel error -y -f concat -safe 0 -i work/list.txt -c copy all-moods.mp4 || true
cd "$PV/work" && "$PY" "$LIB/core/render/sheet.py" "$PV/sheet.jpg" $(for m in happy peaceful lonely sad celebrating thinking surprised sleepy lovely friends facepalm shocked headwall laugh laughVs wink smoke dance; do [ -f "${m}_4.0.jpg" ] && echo "${m}_4.0.jpg"; done)
echo "previews in $PV"
