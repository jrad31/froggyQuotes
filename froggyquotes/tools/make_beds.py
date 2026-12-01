"""Timelines for the FroggyQuotes writing-time music beds, plus the pen-scratch loop.
usage: python make_beds.py <work_dir>
Writes <work_dir>/bed_<name>.events.json for the template's score.py (a long, evenly spaced text so the bed lasts),
and <work_dir>/scratch.wav (pen on rice paper, 6 s, made the same way as the score's)."""
import sys, os, json
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
# bright = F gong 84 bpm (happy…), calm = F gong slow (peaceful, sleepy, lovely), minor = D yu slow (sad, lonely)
for name, mood in [('bright', 'happy'), ('calm', 'peaceful'), ('minor', 'sad')]:
    ev, t = [], .45
    for i in range(12):
        ev.append({'t': t, 't1': t + 2.6, 'type': 'line', 'n': 20, 'i': i, 'text': 'x'}); t += 2.9
    lift = t + .2
    scene = lift + 1.7
    ev += [{'t': lift, 'type': 'lift'}, {'t': lift + .5, 'type': 'bloom'}, {'t': scene, 'type': 'scene', 'mood': mood, 'lang': 'fr'}]
    # the mood's own cues (from its preview timeline, made earlier by build-assets.sh), moved after this bed's scene start
    pv = json.load(open(os.path.join(out, f'{mood}.events.json'), encoding='utf-8'))
    s0 = [e['t'] for e in pv['ev'] if e['type'] == 'scene'][0]
    ev += [{**e, 't': e['t'] - s0 + scene} for e in pv['ev'] if e['type'] not in ('scene', 'bloom', 'lift') and e['t'] >= s0]
    json.dump({'dur': scene + pv['dur'] - s0, 'ev': ev}, open(os.path.join(out, f'bed_{name}.events.json'), 'w'))
    print(name, 'lift at', round(lift, 2), 'scene at', round(lift + 1.7, 2))

SR = 48000; d = 6.0; n = int(d * SR); rng = np.random.default_rng(5)
x = sosfilt(butter(2, [2500, 7500], 'band', fs=SR, output='sos'), rng.standard_normal(n))
u = np.arange(n) / SR
am = (.5 + .5 * np.abs(np.sin(u * 2 * np.pi * 3.1))) * (.6 + .4 * rng.random(n // 480 + 1).repeat(480)[:n])
x = x * am; x /= np.abs(x).max()
fade = np.minimum(1, np.minimum(u / .05, (d - u) / .05))
sf.write(os.path.join(out, 'scratch.wav'), (x * fade * .5).astype(np.float32), SR)
print('scratch written')
