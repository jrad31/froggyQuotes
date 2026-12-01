#!/bin/sh
# Frog template: make a new video from a small JSON file.
#   sh make.sh <config.json>        → videos/<config name>/<config name>.mp4
#   sh make.sh --moods              → list the moods
#   sh make.sh --help
# Windows: Git Bash (or make.cmd from PowerShell). Mac/Linux: Terminal. Needs the Lemo-Opuscar library (LIB, default ~/lemo-opuscar).
set -e
TPL=$(cd "$(dirname "$0")" && pwd)
case "$1" in
  ''|-h|--help)
    cat <<'EOF'
Frog template — the series' ink frog, generic.

  sh make.sh <config.json>     build one video into videos/<name>/
  sh make.sh --moods           list the moods (previews in previews/)
  sh previews.sh               (re)render the mood previews

config.json:
  {
    "lang":   "ar" | "fr" | "en",          Arabic is written right to left, French and English left to right
    "lines":  ["first line", "second"],    the text, one entry per line (\n inside an entry also breaks)  (or)
    "text":   "a long sentence…",          wrapped to the page automatically; \n forces a new line
    "author": "name",                      optional, smaller, after a pause
    "mood":   "happy",                     see --moods
    "voice":  "ar" | "fr" | "en"           optional: read the text aloud (no music under it; the scene keeps its music)
  }                                        (ar, fr: Microsoft online voices; en: offline)

The ink hand writes the text, it lifts to the top as the inscription, and the frog's mood
scene blooms below with its own composed music. Each video folder is self-contained:
edit its video.json and run its build.sh to rebuild.
EOF
    exit 0 ;;
  --moods)
    cat <<'EOF'
happy        smiles, sways, closes his eyes in bliss, two little hops       sun, birds, grass · bright pipa tune, pizzicato, woodblock (112 bpm)
peaceful     breathes slowly, closes his eyes, the red cup steams           low sun, mist · xiao and guqin, slow (60 bpm)
lonely       small in a wide night, looks left, right, down, at the moon    moon, falling leaf · xiao in D yu, harmonics, wind
sad          sinks, lids slant, a single ink tear, rain                     rain, ripples · erhu lament in D yu, cello drone, a drip
celebrating  hops and cheers, eyes squeezed with joy                        fireworks, red confetti · drums, gongs, firecrackers (132 bpm)
thinking     eyes up, lopsided mouth, thought bubbles… then an idea         bubbles, idea flash · tick-tock woodblock, pizzicato, glockenspiel
surprised    calm, then jumps with wide eyes and open mouth, blinks         burst lines · gong, cymbal, timpani, erhu glissando
sleepy       nods off, jerks awake, yawns, falls asleep                     moon, sleep bubbles · music-box lullaby (72 bpm, 3/4)
lovely       sits with his girlfriend: glances, blushes, she leans on him   moon, plum branch, red hearts · xiao/erhu duet (72 bpm)
friends      walks happily beside his friend (glasses), they laugh, hop     hills and trees passing · walking pipa/erhu, woodblock steps
facepalm     sees something stupid, slaps his hand on his face, drags it    hills · a slap, a falling string, a tired erhu sigh
shocked      hands on his head, eyes popping, jaw dropped, sweating         three punch-in zooms · "dun, dun, DUNNN" cellos + timpani
headwall     bangs his head on a wall, the wall cracks, then he's dizzy     brick wall, cracks, stars · thuds, rising erhu, music box
laugh        smirks, snorts, then laughs like crazy, tears, flops over      laugh lines · staccato erhu/pipa "ha-ha-ha", pizzicato bounce
laughVs      an ink drop splats on another frog; he points and laughs      falling drop, splat, the other frog steams · laughter + a sulky "humph"
wink         a cool smirk and two winks with a glint                       sparkles · smooth pizzicato groove, glockenspiel glint (96 bpm)
smoke        draws on a long pipe (red ember), blows smoke rings           pipe, rings, a long exhale · xiao, breath, the ember crackling
dance        dances: arms up waving, steps, claps, hops                    hills · frame drum, claps, shaker, pipa hook (120 bpm)
EOF
    exit 0 ;;
esac
CFG=$(printf '%s' "$1" | tr '\\' '/')       # accept Windows paths such as examples\ar.json
[ -f "$CFG" ] || { echo "config not found: $CFG (run from the frog-template folder, e.g. .\\make examples\\ar.json)"; exit 1; }
NAME=$(basename "$CFG" .json | tr 'A-Z' 'a-z' | tr -c 'a-z0-9-\n' '-')
OUT="$TPL/videos/$NAME"
mkdir -p "$OUT/music" "$OUT/out"
cp "$TPL/engine/index.html" "$TPL/engine/main.js" "$TPL/engine/comp.js" "$TPL/engine/ink.js" "$TPL/engine/build.sh" "$OUT/"
cp -r "$TPL/engine/fonts" "$OUT/"
cp "$TPL/music/score.py" "$TPL/music/voice.py" "$OUT/music/"
cp "$CFG" "$OUT/video.json"
cp "$TPL/CREDITS" "$OUT/CREDITS"
echo "building $NAME …"
sh "$OUT/build.sh"
