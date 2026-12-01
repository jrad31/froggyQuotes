"""Optional voice for the frog template: reads the text aloud, line by line, as the ink hand writes it.
usage: python voice.py <video.json> <events.json> <voice_dir>

video.json "voice":
  "ar"  Microsoft neural voice ar-SA-HamedNeural      (online)
  "fr"  Microsoft neural voice fr-FR-RemyMultilingualNeural (online)
  "en"  Kokoro bm_george, British male                  (offline)
Anything else (missing, empty, unknown): no voice. A stale voice_dir from an earlier build is removed, so the film keeps its music.

Writes voice_dir/<line index>.wav (24 kHz mono, silence trimmed) and voice_dir/dur.json ({index: seconds}).
The page reads dur.json to give every line enough writing time for its speech; the score mixes the voice with no music under it; the frog's scene after it keeps its mood music.
The online voices use Microsoft's speech service (edge-tts): check Microsoft's terms before publishing commercially."""
import sys, os, json, glob, shutil, subprocess

LIB = os.environ['LIB']
cfg_path, ev_path, out = sys.argv[1:4]
VOICES = {
    'ar': ('edge', 'ar-SA-HamedNeural', '-8%'),
    'fr': ('edge', 'fr-FR-RemyMultilingualNeural', '-5%'),
    'en': ('kokoro', 'bm_george', 0.9),
}
cfg = json.load(open(cfg_path, encoding='utf-8-sig'))
v = str(cfg.get('voice') or '').strip().lower()
if v not in VOICES:
    if os.path.isdir(out): shutil.rmtree(out)
    print(f'voice: none ({cfg.get("voice")!r} is not ar / fr / en) -> music only')
    sys.exit(0)

ev = json.load(open(ev_path, encoding='utf-8'))['ev']
rows = [e for e in ev if e['type'] in ('line', 'author') and e.get('text')]
if not rows:
    print('voice: no text to read'); sys.exit(0)
os.makedirs(out, exist_ok=True)
for f in glob.glob(os.path.join(out, '*.wav')) + glob.glob(os.path.join(out, 'dur.json')): os.remove(f)   # the cache (.cache/) is kept

engine, name, speed = VOICES[v]
lang_of_text = str(cfg.get('lang') or '').lower()[:2]
if lang_of_text and lang_of_text != v:
    print(f'voice: note: the text is "{lang_of_text}" but the voice is "{v}"; the {v} voice will read it')
items = [{'id': str(e['i']), 'text': e['text']} for e in rows]
lines_json = os.path.join(out, 'lines.json')
py = sys.executable
if engine == 'edge':
    json.dump([{**it, 'voice': name, 'rate': speed} for it in items], open(lines_json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    r = subprocess.run([py, os.path.join(LIB, 'core', 'tts', 'tts_zh.py'), lines_json, out, '--voice', name])
else:
    json.dump([{**it, 'voice': name, 'speed': speed, 'lang': 'en-gb'} for it in items], open(lines_json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    r = subprocess.run([py, os.path.join(LIB, 'core', 'tts', 'tts.py'), lines_json, out])
if r.returncode != 0:
    sys.exit(f'voice: the {engine} voice failed (exit {r.returncode}). '
             + ('It needs the internet (Microsoft speech service): check the connection and run again, or remove "voice" to build with music.' if engine == 'edge' else ''))
dur = json.load(open(os.path.join(out, 'dur.json'), encoding='utf-8'))
print(f'voice: {v} ({name}) read {len(dur)} line(s): ' + ', '.join(f'{k}={d:.2f}s' for k, d in dur.items()))
