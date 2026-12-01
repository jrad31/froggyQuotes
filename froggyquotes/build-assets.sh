#!/bin/sh
# Rebuild every asset FroggyQuotes ships, from the frog template (run from Git Bash on the PC, not on the phone):
#   the ink engine (web/), the pre-made audio (each mood's scene music, the writing-time beds, the lift, the pen),
#   the mood thumbnails, the logo and launcher icons.
#   sh build-assets.sh            everything
#   sh build-assets.sh web        only copy the engine (fast; after editing frog-template/engine or web/)
#   sh build-assets.sh nomoods    everything except the 18 mood soundtracks (keeps the ones already made)
set -e
LIB=${LIB:-$HOME/lemo-opuscar}
export LIB PYTHONIOENCODING=utf-8 PYTHONUTF8=1
HERE=$(cd "$(dirname "$0")" && pwd)
TPL="$HERE/../frog-template"; ENG="$TPL/engine"
ASSETS="$HERE/android/app/src/main/assets"; WEB="$ASSETS/web"; WORK="$HERE/tools/work"
PY="$LIB/.venv/Scripts/python.exe"; [ -x "$PY" ] || PY="$LIB/.venv/bin/python"
MOODS="happy peaceful lonely sad celebrating thinking surprised sleepy lovely friends facepalm shocked headwall laugh laughVs wink smoke dance"
mkdir -p "$WEB/fonts" "$WEB/audio" "$ASSETS/thumbs" "$WORK"

# 1. the engine: the template's page, made self-contained (library imports point to a local lib.js)
sed "s#'/core/lib.js'#'./lib.js'#" "$ENG/main.js" > "$WEB/main.js"
sed "s#'/core/lib.js'#'./lib.js'#" "$ENG/ink.js" > "$WEB/ink.js"
cp "$ENG/comp.js" "$WEB/comp.js"
cp "$LIB/core/lib.js" "$WEB/lib.js"
cp "$ENG/fonts/Amiri-Bold.ttf" "$ENG/fonts/OFL.txt" "$WEB/fonts/"
cp "$HERE/tools/node_modules/mp4-muxer/build/mp4-muxer.mjs" "$WEB/"
cp "$HERE/web/index.html" "$HERE/web/app.js" "$WEB/"
cp "$LIB/LICENSES/MIT.txt" "$WEB/LICENSE-lemo-opuscar.txt"
sed -i 's#Copyright (c) <year> <copyright holders>#Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab (Lemo-Opuscar, https://github.com/lemomo-ai/lemo-opuscar): ink.js, comp.js, lib.js#' "$WEB/LICENSE-lemo-opuscar.txt"
cp "$HERE/tools/node_modules/mp4-muxer/LICENSE" "$WEB/LICENSE-mp4-muxer.txt"
mkdir -p "$HERE/android/app/src/main/res/font" && cp "$ENG/fonts/Amiri-Bold.ttf" "$HERE/android/app/src/main/res/font/amiri_bold.ttf"
echo "engine copied"
[ "$1" = "web" ] && exit 0

cd "$LIB"
"$PY" core/audio/sampler.py --need "$TPL/music/score.py"
# 2. each mood's scene music (its preview's soundtrack, from the scene's first frame)   [sh build-assets.sh nomoods: skip this, the slow part]
[ "$1" = "nomoods" ] && SKIP=1 || SKIP=0
for m in $MOODS; do
  [ $SKIP = 1 ] && break
  node core/render/events.mjs "$ENG" --q "preview=$m" --out "$WORK/$m.events.json" --size 1080x1920 > /dev/null
  "$PY" "$TPL/music/score.py" "$WORK/$m.events.json" "$WORK/scene_$m.wav" > /dev/null
  ffmpeg -loglevel error -y -ss 0.5 -i "$WORK/scene_$m.wav" -c:a aac -b:a 128k "$WEB/audio/scene_$m.m4a"
  node core/render/still.mjs "$ENG" 4.0 --q "preview=$m" --prefix "thumb_${m}_" --size 1080x1920 --out "$WORK" > /dev/null
  echo "mood $m"
done
# 3. the writing-time beds and their lift (music only), and the pen
"$PY" "$HERE/tools/make_beds.py" "$WORK"
for b in bright calm minor; do
  FQ_MUSIC_ONLY=1 "$PY" "$TPL/music/score.py" "$WORK/bed_$b.events.json" "$WORK/bed_$b.wav" > /dev/null
  set -- $("$PY" -c "import json,sys; e=json.load(open(sys.argv[1]))['ev']; g=lambda k:[x['t'] for x in e if x['type']==k][0]; print(g('lift'), g('scene'))" "$WORK/bed_$b.events.json")
  LIFT=$1; SCENE=$2
  ffmpeg -loglevel error -y -t "$("$PY" -c "print($LIFT + .6)")" -i "$WORK/bed_$b.wav" -c:a aac -b:a 128k "$WEB/audio/bed_$b.m4a"
  ffmpeg -loglevel error -y -ss "$("$PY" -c "print($LIFT - .1)")" -t "$("$PY" -c "print($SCENE - $LIFT + .1)")" -i "$WORK/bed_$b.wav" -c:a aac -b:a 128k "$WEB/audio/lift_$b.m4a"
  echo "bed $b"
done
ffmpeg -loglevel error -y -i "$WORK/scratch.wav" -c:a aac -b:a 96k "$WEB/audio/scratch.m4a"
# 4. thumbnails for the mood picker (the frog's part of each preview)
"$PY" -c "
import sys, os
from PIL import Image
work, out = sys.argv[1], sys.argv[2]
for m in sys.argv[3].split():
    im = Image.open(os.path.join(work, f'thumb_{m}_4.0.jpg')).convert('RGB').crop((0, 700, 1080, 1900))
    im.resize((300, 333), Image.LANCZOS).save(os.path.join(out, f'{m}.webp'), quality=82)
" "$WORK" "$ASSETS/thumbs" "$MOODS"
# 5. logo and launcher icons
node core/render/still.mjs "$ENG" 0 --q "icon=1" --prefix icon_ --size 1080x1920 --out "$HERE/branding" > /dev/null
"$PY" "$HERE/tools/make_icons.py" "$HERE/branding" "$HERE/android/app/src/main/res" "$ENG/fonts/Amiri-Bold.ttf"
du -sh "$WEB/audio" "$ASSETS/thumbs"
echo "assets done"
