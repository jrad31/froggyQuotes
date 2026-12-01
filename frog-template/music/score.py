"""Mood-driven score for the frog template.
usage: python score.py <events.json> <out.wav>
Reads the page's timeline (events.mjs): the written lines, the lift, the bloom, the scene start (mood, lang) and the mood's cues.
Writing: đàn tranh (as guzheng) arpeggios + an erhu melody generated per line, guqin bass, pen scratch.
Scene: one composed cue per mood, in the series' instruments, locked to the mood's events.
Modes: F gong pentatonic (F G A C D) for bright/calm moods, D yu (D F G A C) for sad/lonely."""
import sys, os, json
LIB = os.environ['LIB']; sys.path.insert(0, LIB)
import numpy as np, soundfile as sf
from core.audio import pluck as P, sampler as S
from core.audio.sfx import SR, add, noise, lp, bp, env_exp, t_, limit, compress, clack

EVF, OUT = sys.argv[1], sys.argv[2]
VDIR = sys.argv[3] if len(sys.argv) > 3 else None          # voice/ from music/voice.py: present only when video.json asks for a voice
VDUR = json.load(open(os.path.join(VDIR, 'dur.json'), encoding='utf-8')) if VDIR and os.path.exists(os.path.join(VDIR, 'dur.json')) else {}
J = json.load(open(EVF, encoding='utf-8'))
DUR, EV = float(J['dur']), J['ev']
N = int(DUR * SR) + SR // 10
sc = next(e for e in EV if e['type'] == 'scene')
S0, MOOD = sc['t'], sc.get('mood', 'happy')
ev = lambda typ: [e['t'] for e in EV if e['type'] == typ]
LINES = [e for e in EV if e['type'] in ('line', 'author')]
np.random.seed(3); S.seed(3)
rng = np.random.default_rng(7)
mus = np.zeros((N, 2), np.float32); fx = np.zeros((N, 2), np.float32)

GONG = ['F', 'G', 'A', 'C', 'D']; YU = ['D', 'F', 'G', 'A', 'C']
MINOR = MOOD in ('sad', 'lonely')
SCALE = YU if MINOR else GONG
SLOW = MOOD in ('sad', 'lonely', 'peaceful', 'sleepy', 'lovely')

def warp(x, dev):
    u = np.arange(len(x)) / SR
    tau = np.cumsum(2 ** (dev(u) / 12)) - 1
    return np.interp(tau, np.arange(len(x)), x, right=0)
def E(t, p, d, v=.5, pan=-.12, g=.8, slide=.7, vib=.25, att=.05, bend=None):        # erhu, sliding into the note
    x = S.note('erhu', p, d, v, release=.35, attack=att).astype(np.float64)
    dev = lambda u: -slide * np.clip(1 - u / .12, 0, 1) ** 2 + vib * np.sin(2 * np.pi * 6.0 * u) * np.clip((u - .22) / .4, 0, 1) + (bend(u) if bend else 0)
    add(mus, warp(x, dev).astype(np.float32), t, g, pan)
def Es(t, p, v=.5, pan=.2, g=.6): add(mus, S.note('erhu_stac', p, .2, v), t, g, pan)
def Z(t, p, v=.4, pan=.15, g=.75, d=1.2): add(mus, S.note('dan_tranh', p, d, v, release=.6), t, g, pan)
def Zt(t, p, d, v=.4, pan=.1, g=.6): add(mus, S.note('dan_tranh_trem', p, d, v, release=.4, attack=.05), t, g, pan)
def Pi(t, p, v=.6, pan=.1, g=.75, d=.5, **kw): add(mus, P.pluck('pipa', p, d, v, **kw), t, g, pan)
def Q(t, p, d=2., v=.6, pan=0., g=.85, **kw): add(mus, P.pluck('guqin', p, d, v, **kw), t, g, pan)
def Hm(t, p, v=.45, pan=0., g=.7, d=1.4): add(mus, P.pluck('guqin', p, d, v, harmonic=True), t, g, pan)
def MB(t, p, v=.5, pan=.1, g=.7, d=1.2): add(mus, P.pluck('music_box', p, d, v), t, g, pan)
def Bz(t, p, v=.55, pan=-.12, g=.8): add(mus, S.note('cellos_pizz', p, .3, v), t, g, pan)
def Cel(t, p, d, v=.35, pan=0., g=.7): add(mus, S.note('cellos', p, d, v, release=1.0, attack=.9), t, g, pan)
def Gl(t, p, v=.5, pan=.2, g=.6): add(mus, S.note('glockenspiel', p, 1.0, v), t, g, pan)
def X(t, p, d, v=.45, pan=-.15, g=.8, att=.5):                                       # xiao: low-passed flute + breath
    x = lp(S.note('flute', p, d, v, release=.7, attack=att).astype(np.float64), 2400)
    env = np.convolve(np.abs(x), np.ones(960) / 960, 'same')
    add(mus, (x + bp(rng.standard_normal(len(x)), 800, 3000) * env * 1.4).astype(np.float32), t, g, pan)
def Hit(inst, t, var=None, v=.6, pan=0., g=.8, bus=None): add(mus if bus is None else bus, S.hit(inst, var, v), t, g, pan)
def drip(t, v=.5):
    tk = np.sin(2 * np.pi * 2350 * t_(.12)) * env_exp(.12, .018); th = lp(noise(.2), 260) * env_exp(.2, .045) * 2.5
    x = np.zeros(int(.25 * SR)); x[:len(tk)] += tk * .5; x[int(.012 * SR):int(.012 * SR) + len(th)] += th
    add(fx, (x * v).astype(np.float32), t, 1, 0)
def air(t, d=.5, v=.2, pan=0.):
    x = bp(noise(d), 500, 3200) * np.sin(np.pi * np.linspace(0, 1, int(round(d * SR)))) ** 1.5
    add(fx, (x * v).astype(np.float32), t, 1, pan)
def deg(i, octv):          # i-th degree of the mode (any integer), octave base
    return SCALE[i % 5] + str(octv + i // 5)
def cut(t0, t1=None, fade=.03):
    a = int(t0 * SR); b = N if t1 is None else int(t1 * SR); f = int(fade * SR)
    mus[max(0, a - f):a] *= np.linspace(1, 0, min(f, a))[:, None]; mus[a:b] = 0

# ======================= 1. the text: arpeggios + an erhu line per written line =======================
if LINES:
    bpm = 66 if SLOW else 84; beat = 60 / bpm
    t0 = LINES[0]['t']; lift = (ev('lift') or [S0 - 1.5])[0]
    chords = [[0, 2, 5, 7, 6, 5, 2, 0], [4, 6, 9, 11, 10, 9, 6, 4], [3, 5, 8, 10, 9, 8, 5, 3]] if not MINOR else [[0, 3, 5, 7, 6, 5, 3, 0], [1, 3, 6, 8, 7, 6, 3, 1], [3, 5, 8, 10, 9, 8, 5, 3]]
    roots = [0, 4, 3] if not MINOR else [0, 1, 3]
    t = t0; bar = 0
    while t < lift + .6:
        ch = chords[bar % 3]; Q(t, deg(roots[bar % 3], 2), 3.0, .5, 0, .75)
        for i, d in enumerate(ch):
            tt = t + i * beat / 2
            if tt < lift + .6: Z(tt, deg(d, 3), .28 + .08 * (i == 0), .12 * (1 if i % 2 else -1), .65)
        t += 4 * beat; bar += 1
    nL = sum(1 for l in LINES if l['type'] == 'line')
    for li, L in enumerate(LINES):
        a0, a1 = L['t'], L['t1']
        if L['type'] == 'author': Q(a0, deg(0, 3), 1.6, .5, .1, .7); continue
        n = max(3, int((a1 - a0) / (beat * .75)))
        start = 7 if li % 2 == 0 else 9                   # in degrees above the 4th octave root
        last = li == nL - 1
        pitches = []
        for k in range(n):
            u = k / max(1, n - 1)
            if last: idx = int(round(start + 2 * np.sin(np.pi * u) - 2 * u))   # the last line comes home
            elif li % 2 == 0: idx = int(round(start + 3 * u + (rng.random() - .5)))   # odd lines rise…
            else: idx = int(round(start + 1 - 3 * u + (rng.random() - .5)))         # …even lines fall
            pitches.append(max(5, min(12, idx)))
        if last: pitches[-1] = 5
        tk = a0; dt = (a1 - a0 + .2) / n
        for k, i in enumerate(pitches):
            d = dt * (1.6 if k == n - 1 else .95)
            E(tk, deg(i, 3), d, .48, -.12, .8, vib=.2 if SLOW else .25); tk += dt
    # pen on paper
    for L in LINES:
        d = L['t1'] - L['t']; nn = int(d * SR); x = bp(rng.standard_normal(nn), 2500, 7500); u = np.arange(nn) / SR
        am = (.5 + .5 * np.abs(np.sin(u * 2 * np.pi * 3.1))) * np.clip(u / .05, 0, 1) * np.clip((d - u) / .08, 0, 1)
        add(fx, (x * am * .035).astype(np.float32), L['t'], 1, .25)
    # the lift: a glissando up; the bloom: a small gong
    for i in range(11): Z(lift + .3 + i * .045, deg(i, 3), .3 + i * .02, -.4 + i * .08, .65, 1.4)
    Hit('gong2', (ev('bloom') or [lift + .5])[0], 'small', .4, 0, .55)
    air(lift, .6, .18)

MUS_TEXT = mus.copy(); mus[:] = 0      # the writing-time music, kept apart: dropped when a voice reads the text

# ======================= 2. the mood's cue (τ = t − S0) =======================
T = lambda τ: S0 + τ
END = DUR - S0
def melody(t0, beat, notes, inst='pipa', v=.55, pan=.15, g=.75):
    t = t0
    for p, b in notes:
        if p:
            if inst == 'pipa': Pi(t, p, v, pan, g, max(.3, b * beat))
            elif inst == 'erhu': E(t, p, b * beat + .05, v, pan, g)
            elif inst == 'mbox': MB(t, p, v, pan, g)
            elif inst == 'xiao': X(t, p, b * beat, v, pan, g)
        t += b * beat
    return t

if MOOD == 'happy':
    beat = 60 / 112
    bass = ['F2', 'C3', 'A2', 'C3', 'D2', 'A2', 'C3', 'G2']
    tune = [('F4', .5), ('G4', .5), ('A4', 1), ('C5', .5), ('A4', .5), ('G4', 1), ('F4', .5), ('G4', .5), ('A4', .5), ('C5', .5), ('D5', 1), ('C5', 1)]
    close, opn = ev('close')[0] - S0, ev('open')[0] - S0
    b = 0
    while b * beat < END - .9:
        τ = b * beat
        if not (close - .1 < τ < opn - .1):
            Bz(T(τ), bass[b % 8], .55, -.15, .8)
            Hit('woodblock', T(τ + beat / 2), 'a', .3, .25, .45)
        b += 1
    melody(T(.6), beat, tune)
    Zt(T(close), 'F4', 1.3, .35, -.1, .55); Zt(T(close + .02), 'A4', 1.3, .3, .1, .5); Zt(T(close + .04), 'C5', 1.3, .3, .2, .45)
    E(T(close + .2), 'A4', 1.3, .4, -.1, .6, vib=.18)
    melody(T(opn), beat, [('C5', .5), ('D5', .5), ('F5', 1), ('D5', .5), ('C5', .5), ('A4', 1), ('G4', .5), ('A4', .5)])
    for h in ev('hop'): Pi(h, 'C5', .45, .2, .6, .5, bend=[(0, -2), (.12, 0)]); Hit('woodblock', h + .32, 'c', .4, 0, .5)
    e = ev('end')[0]; cut(e - .02)
    for i, p in enumerate(['F3', 'C4', 'F4', 'A4']): Z(e + i * .03, p, .45, -.2 + i * .1, .7, 2.0)
    Pi(e, 'F4', .6, .1, .6, 1.0); Q(e, 'F2', 2.0, .6, 0, .8)

elif MOOD == 'peaceful':
    for τ, p in [(0, 'F2'), (2.0, 'C3'), (4.0, 'A2'), (6.0, 'F2')]: Q(T(τ), p, 3.0, .5, 0, .75)
    melody(T(.4), 1.0, [('A4', 2), ('G4', 1.5), ('F4', 2.5), (None, .4), ('C5', 1.2), ('A4', 2.0)], 'xiao', .42, -.1, .75)
    for τ in [1.2, 3.3, 5.1]: Hm(T(τ), ['C6', 'A5', 'F6'][[1.2, 3.3, 5.1].index(τ)], .35, .3, .55)
    Hm(ev('close')[0], 'F6', .3, -.2, .5); Hm(ev('glance')[0], 'D6', .35, .3, .55)
    e = ev('end')[0]
    for i, p in enumerate(['F3', 'C4', 'A4']): Z(e + i * .06, p, .3, -.1 + i * .1, .55, 2.0)
    stm = lp(rng.standard_normal(N), 900) * .012; fx[:, 0] += stm * (np.arange(N) / SR > S0); fx[:, 1] += stm * (np.arange(N) / SR > S0)

elif MOOD == 'lonely':
    Q(T(0), 'D2', 4.5, .55, 0, .8); Q(T(4.5), 'D2', 4.5, .5, 0, .75); Q(T(2.2), 'A2', 3.0, .4, 0, .6)
    melody(T(.5), 1.0, [('A4', 1.5), ('G4', .8), ('F4', 1.7), (None, .5), ('D4', 1.4), ('F4', .8), ('D4', 2.0)], 'xiao', .42, -.1, .78)
    for t in ev('look'): Hm(t, 'A5', .35, -.3 if t == ev('look')[0] else .3, .55)
    Hm(ev('down')[0], 'F5', .3, 0, .5); Hm(ev('moon')[0], 'D6', .4, .3, .6, 2.0); Hm(ev('leaf')[0], 'A6', .25, -.2, .45, .8)
    wind = lp(rng.standard_normal(N), 500) * .02 * np.clip((np.arange(N) / SR - S0) / 1.5, 0, 1)
    fx[:, 0] += wind; fx[:, 1] += np.roll(wind, 1200)

elif MOOD == 'sad':
    Cel(T(0), 'D2', END - .5, .32, -.15, .7); Cel(T(0), 'A2', END - .5, .25, .15, .55)
    tear = ev('tear')[0] - S0
    melody(T(.4), .9, [('A4', 1.6), ('G4', .8), ('F4', 1.0), ('D4', 2.2)], 'erhu', .45, -.1, .8)
    melody(T(tear - .1), .9, [('C5', 1.3), ('A4', .7), ('G4', .9), ('F4', 1.2), ('D4', 2.6)], 'erhu', .45, -.1, .8)
    Q(T(3.5), 'D3', 2.0, .55, 0, .8, bend=[(0, 0), (.25, 0), (1.0, -3)])          # the sigh: the series' deflating note
    drip(T(tear + 1.05), .45)
    r = bp(rng.standard_normal(N), 2000, 8000) * .016 + lp(rng.standard_normal(N), 700) * .02
    r *= np.clip((np.arange(N) / SR - S0 + .8) / 1.0, 0, 1)
    fx[:, 0] += r; fx[:, 1] += np.roll(r, 700)

elif MOOD == 'celebrating':
    beat = 60 / 132
    b = 0
    while b * beat < END - .9:
        τ = b * beat
        Hit('frame_drum', T(τ), 'large' if b % 4 == 0 else 'small', .55, -.1, .7)
        if b % 4 == 0: Hit('gran_cassa', T(τ), 'hit', .5, 0, .5)
        Bz(T(τ), ['F2', 'C3', 'A2', 'C3'][b % 4], .55, -.15, .75)
        b += 1
    tune = [('C5', .5), ('D5', .5), ('F5', .5), ('D5', .5), ('C5', .5), ('A4', .5), ('C5', 1), ('A4', .5), ('G4', .5), ('A4', .5), ('C5', .5), ('D5', .5), ('C5', .5), ('A4', 1)]
    tt = melody(T(.6), beat, tune); melody(tt, beat, tune)
    for t in ev('burst'):
        Hit('gong2', t, 'small', .55, rng.uniform(-.4, .4), .55); Hit('clash', t + .02, 'short', .45, .1, .4)
        for k in range(14):
            c = clack(1.6 + rng.random(), .5) * .25
            add(fx, c.astype(np.float32), t + .25 + k * .035 + rng.random() * .03, 1, rng.uniform(-.7, .7))
    for h in ev('hop'): Hit('woodblock', h + .34, 'c', .4, 0, .45)
    e = ev('end')[0]; cut(e - .02)
    Hit('gong2', e, 'big', .7, 0, .7); Hit('clash', e, 'crash', .6, 0, .5)
    for i, p in enumerate(['F3', 'C4', 'F4', 'A4', 'C5']): Z(e + i * .025, p, .5, -.3 + i * .15, .7, 2.0)

elif MOOD == 'thinking':
    beat = 60 / 96; idea = ev('idea')[0] - S0
    b = 0
    while b * beat < idea - .1:
        Hit('woodblock', T(b * beat), 'a' if b % 2 else 'b', .35, .25 * (1 if b % 2 else -1), .55)
        Bz(T(b * beat + beat / 2), ['F2', 'C3', 'A2', 'G2'][b % 4], .4, -.1, .55)
        b += 1
    for t, p in zip(ev('bubble'), ['A5', 'C6', 'D6', 'F6']): Hm(t, p, .4, .3, .6, 1.0)
    cut(T(idea - .1), T(idea))
    for i, p in enumerate(['F5', 'A5', 'C6', 'F6']): Gl(T(idea + i * .07), p, .55, .2, .6)
    for i, p in enumerate(['F3', 'C4', 'F4', 'A4']): Pi(T(idea + .02 + i * .01), p, .7, .1, .65, 1.2)
    Hit('clash', T(idea), 'short', .3, 0, .3)
    melody(T(idea + .6), 60 / 112, [('C5', .5), ('D5', .5), ('F5', 1), ('D5', .5), ('C5', .5), ('A4', 1)])
    e = ev('end')[0]; Q(e, 'F2', 1.6, .5, 0, .7); Z(e, 'F4', .35, .1, .55, 1.6)

elif MOOD == 'surprised':
    s = ev('surprise')[0] - S0
    for τ, p in [(0, 'F3'), (.5, 'A3'), (1.0, 'C4')]: Q(T(τ), p, 1.4, .45, .1, .6)
    cut(T(s - .1), T(s))
    Hit('gong2', T(s), 'big', .75, 0, .75); Hit('clash', T(s), 'crash', .6, .1, .55); Hit('timpani', T(s), 'drum2', .8, 0, .7)
    E(T(s), 'D4', .32, .7, .3, .8, slide=0, vib=0, bend=lambda u: 16 * np.clip(u / .2, 0, 1) ** .7)
    wh = bp(noise(.3), 900, 6000) * np.sin(np.pi * np.linspace(0, 1, int(.3 * SR))) ** 2; add(fx, (wh * .3).astype(np.float32), T(s) - .03, 1, 0)
    Zt(T(s + .25), 'C5', 1.6, .3, -.1, .45); Zt(T(s + .27), 'D5', 1.6, .28, .1, .4)
    for t in ev('blink'): Hit('woodblock', t + .05, 'c', .28, 0, .4)
    for t, p in zip(ev('look'), ['G4', 'A4']): Pi(t, p, .45, -.3 if p == 'G4' else .3, .55, .4)
    Q(T(END - 1.2), 'F2', 1.4, .45, 0, .6)

elif MOOD == 'sleepy':
    beat = 60 / 72
    lull = [('C5', 1), ('A4', 1), ('F4', 1), ('G4', 1), ('A4', 1), ('C5', 1), ('A4', 1), ('G4', 1), ('F4', 1), ('D4', 1.5), ('F4', 1.5), ('A4', 1), ('G4', 1), ('F4', 3)]
    tt = melody(T(.3), beat, lull, 'mbox', .45, .15, .7)
    for k in range(int(END / (3 * beat)) + 1): Q(T(k * 3 * beat), 'F2', 2.2, .4, 0, .6)
    Q(ev('nod')[0], 'C3', 1.2, .45, 0, .6, bend=[(0, 0), (.2, 0), (.6, -2)])
    Hit('woodblock', ev('wake')[0], 'c', .4, 0, .5); Pi(ev('wake')[0] + .02, 'C5', .45, 0, .5, .4)
    E(ev('yawn')[0], 'A4', 1.0, .4, -.1, .6, slide=.2, vib=0, bend=lambda u: -7 * np.clip((u - .2) / .7, 0, 1))
    air(ev('yawn')[0] + .1, .9, .12)

elif MOOD == 'lovely':                      # a duet: his xiao, her erhu, over warm zither arpeggios (72 bpm)
    beat = 60 / 72
    arps = [['F3', 'C4', 'F4', 'A4', 'C5', 'A4', 'F4', 'C4'], ['D3', 'A3', 'D4', 'F4', 'A4', 'F4', 'D4', 'A3'], ['C3', 'G3', 'C4', 'D4', 'G4', 'D4', 'C4', 'G3']]
    b = 0
    while b * beat / 2 < END - 1.0:
        Z(T(b * beat / 2), arps[(b // 8) % 3][b % 8], .26 + .06 * (b % 8 == 0), .15 * (1 if b % 2 else -1), .6); b += 1
    melody(T(.3), beat, [('A4', 2), ('C5', 1), ('D5', 1), ('C5', 2), ('A4', 2)], 'xiao', .42, -.25, .75)
    melody(T(.3 + 8 * beat), beat, [('F4', 1), ('G4', 1), ('A4', 2), ('C5', 1), ('A4', 1), ('G4', 2)], 'erhu', .4, .25, .7)
    for t, p in zip(ev('glance') + ev('glance2'), ['C6', 'A5']): Gl(t, p, .35, .2, .5)
    for i, p in enumerate(['A4', 'G4', 'F4']): Pi(ev('shy')[0] + i * .12, p, .4, .1, .5, .4)
    h0 = ev('hearts')[0]
    for i in range(9): Gl(h0 + i * .55, deg(i % 5 + 5, 4), .3, .3 * (1 if i % 2 else -1), .4)
    lean = ev('lean')[0]
    for i, p in enumerate(['F4', 'A4', 'C5']): Zt(lean + i * .03, p, 1.8, .3, -.1 + i * .1, .5)
    X(lean + .1, 'F5', 2.2, .38, -.25, .65); E(lean + .2, 'A4', 2.2, .35, .25, .6, vib=.2)
    Hm(ev('bliss')[0], 'F6', .35, 0, .55, 2.0)
    e = ev('end')[0]; Q(e, 'F2', 2.0, .5, 0, .75)
    for i, p in enumerate(['F3', 'C4', 'A4']): Z(e + i * .05, p, .3, -.1 + i * .1, .55, 2.0)

elif MOOD == 'friends':                    # walking music (108 bpm, eighths = their steps): pipa and erhu answer each other
    beat = 60 / 108
    for i, t in enumerate(ev('step')): Hit('woodblock', t, 'a' if i % 2 else 'b', .3, .2 * (1 if i % 2 else -1), .45)
    bass = ['F2', 'C3', 'A2', 'C3', 'D2', 'A2', 'C3', 'G2']
    b = 0
    while b * beat < END - .6: Bz(T(b * beat), bass[b % 8], .5, -.12, .75); b += 1
    melody(T(.1), beat, [('F4', .5), ('A4', .5), ('C5', 1), ('A4', .5), ('G4', .5), ('F4', 1)], 'pipa', .55, -.2, .7)
    t = T(.1 + 4 * beat)
    for p in ['C5', 'D5', 'C5', 'A4', 'G4', 'A4']: Es(t, p, .45, .25, .55); t += beat / 2
    laugh = ev('laugh')[0]
    for k, p in enumerate(['C5', 'C5', 'A4', 'C5', 'C5', 'A4', 'G4']):
        Es(laugh + k * beat / 2, p, .45, .25, .5); Pi(laugh + k * beat / 2 + .01, p, .45, -.2, .45, .3)
    melody(laugh + 4 * beat, beat, [('F4', .5), ('G4', .5), ('A4', .5), ('C5', .5), ('D5', 1), ('C5', 1)], 'pipa', .55, -.2, .7)
    hp = ev('hop')[0]; Pi(hp, 'C5', .5, 0, .6, .5, bend=[(0, -3), (.15, 0)]); Hit('woodblock', hp + .4, 'c', .45, 0, .5)
    melody(hp + .5, beat, [('A4', .5), ('C5', .5), ('D5', .5), ('F5', .5), ('D5', 1), ('C5', 1)], 'erhu', .42, .25, .6)
    e = ev('end')[0]; cut(e - .02)
    for i, p in enumerate(['F3', 'C4', 'F4', 'A4']): Z(e + i * .03, p, .45, -.2 + i * .1, .65, 1.8)
    Pi(e, 'F4', .55, 0, .55, 1.0); Q(e, 'F2', 1.6, .55, 0, .75)

elif MOOD == 'facepalm':                   # normal… a slap… a long tired sigh
    beat = 60 / 96; slap = ev('slap')[0]
    b = 0
    while T(b * beat) < slap - .05: Hit('woodblock', T(b * beat), 'a' if b % 2 else 'b', .25, .2, .4); b += 1
    Q(ev('notice')[0], 'G3', 1.2, .5, 0, .65, bend=[(0, 0), (.2, 0), (.5, 2)])
    cut(slap - .03)
    sp = lp(noise(.14), 260) * env_exp(.14, .035) * 1.6; sp[:int(.06 * SR)] += bp(noise(.06), 600, 4000) * env_exp(.06, .01) * 1.2
    add(fx, (sp * .7).astype(np.float32), slap, 1, .15)
    Hit('woodblock', slap, 'c', .55, .1, .55)
    Q(slap + .2, 'D3', 2.0, .6, 0, .85, bend=[(0, 0), (.25, 0), (1.1, -3)])
    melody(T(2.7), .62, [('A4', 1.2), ('G4', .8), ('F4', 1.0), ('D4', 1.6)], 'erhu', .4, -.1, .7)
    dr = ev('drag')[0]
    E(dr, 'D5', 1.5, .42, .1, .65, slide=.3, vib=.15, bend=lambda u: -6 * np.clip((u - .2) / 1.2, 0, 1)); air(dr + .2, 1.2, .14)
    Pi(ev('drop')[0], 'C4', .4, 0, .5, .5)
    e = ev('end')[0]; Q(e, 'F2', 1.4, .45, 0, .65); Z(e + .02, 'F3', .3, .1, .5, 1.4)

elif MOOD == 'shocked':                    # calm… then "dun, dun, DUNNN" on each punch-in
    for τ, p in [(0, 'F3'), (.45, 'A3'), (.9, 'C4')]: Q(T(τ), p, 1.4, .45, .1, .6)
    Z(T(.2), 'F4', .25, .2, .5, 1.6)
    s0 = ev('shock')[0]; cut(s0 - .07, s0)
    for (t, p, d) in zip([s0] + ev('zoom'), ['D3', 'F3', 'C#3'], [.45, .45, 2.6]):
        add(mus, S.note('cellos', p, d, .85, release=.5, attack=.01), t, .9, -.1)
        add(mus, S.note('contrabass', p[:-1] + str(int(p[-1]) - 1), d, .8, release=.5, attack=.01), t, .8, .1)
        Hit('timpani', t, 'drum1', .75, 0, .7)
    Hit('gong2', ev('zoom')[-1], 'small', .5, 0, .5)
    add(mus, S.note('violins_trem', 'D5', END - (ev('zoom')[-1] - S0) - .4, .3, release=.6, attack=.2), ev('zoom')[-1] + .2, .45, .2)
    drip(ev('sweat')[0] + .9, .3)

elif MOOD == 'headwall':                   # every bang a thud and a crack; the frustration climbs; then stars
    bangs = ev('bang')
    for i, t in enumerate(bangs):
        last = i == len(bangs) - 1
        Hit('gran_cassa', t, 'hit', .75 if last else .6, 0, .8)
        Hit('frame_drum', t, 'large_muted', .7, .2, .7)
        add(fx, (clack(.8, .9) * .7).astype(np.float32), t + .005, 1, .4)
        if i < len(bangs) - 1: Es(t + .12, ['A4', 'C5', 'D5', 'F5', 'G5'][min(i, 4)], .55, -.2, .6)
        if last: Hit('gong2', t, 'big', .65, 0, .65); Hit('timpani', t, 'drum2', .8, 0, .7); Hit('clash', t, 'short', .5, .1, .45)
    Q(T(.2), 'D2', 4.6, .5, 0, .6)
    sl = ev('slide')[0]
    E(sl, 'A4', 1.5, .42, -.1, .6, slide=0, vib=0, bend=lambda u: -7 * np.clip(u / 1.3, 0, 1))
    sc = bp(noise(1.2), 300, 2000) * np.sin(np.pi * np.linspace(0, 1, int(1.2 * SR))) * .05; add(fx, sc.astype(np.float32), sl, 1, .3)
    dz = ev('dizzy')[0]; t = dz
    while t < S0 + END - .4:
        for p in ['C6', 'A5', 'F5', 'A5']: MB(t, p, .3, .2, .4, .6); t += .16
    Q(dz, 'F3', 1.6, .45, 0, .55, bend=[(0, 0)] + [(.1 + k * .12, (.8 if k % 2 == 0 else -.8)) for k in range(10)])

def laughter(t0, t1, slow_from=None, pan=.2):
    """musical laughter: staccato erhu "ha-ha-ha" in falling pairs, pipa doubling every other one, a bouncing pizzicato under it"""
    pat = ['C5', 'C5', 'A4', 'A4', 'G4', 'G4', 'F4', 'F4', 'D5', 'D5', 'C5', 'C5', 'A4', 'A4', 'G4', 'G4']
    t, k = t0, 0
    while t < t1:
        rate = .18 if (slow_from and t > slow_from) else .14
        p = pat[k % 16]
        Es(t, p, .55 - .1 * (k % 2), pan if k % 2 else -pan, .55)
        if k % 2 == 0: Pi(t + .01, p, .45, -pan, .4, .25)
        if k % 4 == 0: Bz(t, ['F2', 'C3', 'A2', 'C3'][(k // 4) % 4], .5, 0, .6)
        t += rate; k += 1

if MOOD == 'laugh':
    sn, ch, bu, fl, en = ev('snort')[0], ev('chuckle')[0], ev('burst')[0], ev('flop')[0], ev('end')[0]
    Q(T(.2), 'F3', 1.2, .4, .1, .55); Z(T(.6), 'A4', .25, .1, .45, 1.0)
    Hit('woodblock', sn, 'c', .45, 0, .5); Pi(sn, 'C5', .4, .1, .5, .3, bend=[(0, 0), (.05, 2)])
    t = ch
    while t < bu - .05: Es(t, 'A4', .3, .2, .4); t += .26             # a chuckle, held in
    for i in range(10): Z(bu + i * .03, deg(i, 3), .35, -.3 + i * .06, .5, 1.2)
    Hit('clash', bu, 'short', .4, 0, .4)
    laughter(bu + .05, en - .3, slow_from=fl)
    Gl(ev('tears')[0], 'A5', .3, .2, .4)
    Hit('gran_cassa', fl, 'hit', .5, 0, .55); Q(fl, 'C3', 1.0, .5, 0, .6, bend=[(0, 0), (.1, 0), (.5, -2)])
    Q(en, 'F2', 1.2, .5, 0, .6); Pi(en, 'F4', .5, 0, .5, .6)

elif MOOD == 'laughVs':
    sp, la, st, hu, en = ev('splat')[0], ev('laugh')[0], ev('steam')[0], ev('humph')[0], ev('end')[0]
    wh = bp(noise(.27), 600, 3000) * np.linspace(0, 1, int(.27 * SR)) ** 2 * .15; add(fx, wh.astype(np.float32), ev('drop')[0], 1, .3)   # the drop falling
    pl = lp(noise(.25), 500) * env_exp(.25, .05) * 1.4; pl[:int(.04 * SR)] += bp(noise(.04), 1500, 6000) * env_exp(.04, .008)
    add(fx, (pl * .6).astype(np.float32), sp, 1, .3); drip(sp + .02, .5)                                                         # splat
    Q(sp + .15, 'D3', 1.0, .45, .3, .55, bend=[(0, 0), (.1, 0), (.4, -1)])
    Hit('woodblock', la - .4, 'c', .4, -.2, .45)                                                                                 # snort
    for i, p in enumerate(['F4', 'A4', 'C5']): Pi(la + i * .01, p, .65, -.2, .6, .6)                                           # pointing stab
    laughter(la + .1, en - .3, slow_from=en - 2.0, pan=.3)
    stm = bp(rng.standard_normal(int((en - st) * SR)), 2500, 7000) * (.5 + .5 * np.abs(np.sin(np.arange(int((en - st) * SR)) / SR * 2 * np.pi * 1.6))) * .018
    add(fx, stm.astype(np.float32), st, 1, .5)                                                                                    # his steam
    Q(hu, 'C3', 1.2, .55, .4, .7, bend=[(0, 0), (.15, 0), (.6, -3)]); air(hu, .5, .2, .4)                                         # humph
    Gl(ev('tears')[0], 'A5', .3, -.2, .4)
    Q(en, 'F2', 1.0, .5, 0, .6)

elif MOOD == 'wink':
    beat = 60 / 96
    b = 0
    while b * beat < END - .5:
        Bz(T(b * beat), ['F2', 'C3', 'D3', 'C3'][b % 4], .45, -.1, .6)
        Hit('woodblock', T(b * beat + beat / 2), 'b', .25, .2, .35); b += 1
    melody(T(.2), beat, [('C5', .5), ('A4', .5), ('C5', 1), (None, 1), ('D5', .5), ('C5', .5), ('A4', 1)], 'pipa', .5, .15, .6)
    for w in ev('wink'):
        Hit('woodblock', w - .02, 'c', .4, -.3, .45)                    # the click of the wink
        for i, p in enumerate(['C6', 'F6']): Gl(w + .05 + i * .07, p, .45, -.3, .55)   # the glint
    melody(ev('wink')[1] + .4, beat, [('F5', .5), ('D5', .5), ('C5', .5), ('A4', .5), ('C5', 2)], 'erhu', .38, .2, .55)
    e = ev('end')[0]
    for i, p in enumerate(['F3', 'C4', 'A4']): Z(e + i * .04, p, .3, -.1 + i * .1, .5, 1.4)

elif MOOD == 'smoke':
    Q(T(.1), 'F2', 5.0, .5, 0, .6); Q(T(5.0), 'C2', 4.5, .45, 0, .55)
    melody(T(.4), 1.1, [('C4', 2.2), (None, .6), ('A3', 1.5), ('G3', 2.0)], 'xiao', .35, -.2, .6)
    def breath(t, d, rise, v=.06):           # inhale (rise) or exhale (fall): air through the lips
        n = int(d * SR); u = np.linspace(0, 1, n)
        x = bp(rng.standard_normal(n), 500 if rise else 300, 2500 if rise else 1800) * (u ** 1.5 if rise else (1 - u) ** 1.2) * np.sin(np.pi * np.minimum(u * 6, 1) / 2)
        add(fx, (x * v).astype(np.float32), t, 1, .15)
    for t in ev('inhale'):
        breath(t, 1.3, True, .07)
        for k in range(18): add(fx, (clack(2.5 + rng.random(), .3) * .06).astype(np.float32), t + .15 + rng.random() * 1.1, 1, .4)   # the ember crackles
    for i, t in enumerate(ev('ring')): breath(t, .45, False, .06); Hm(t + .1, ['C6', 'A5', 'F5'][i], .3, .2, .45, 1.4)
    ex = ev('exhale')[0]; breath(ex, 2.6, False, .08)
    X(ex + .3, 'F4', 2.2, .32, -.2, .55)
    e = ev('end')[0]; Q(e, 'F2', 1.0, .45, 0, .55)

elif MOOD == 'dance':
    beat = .5; cl, hp, en = ev('claps')[0], ev('hops')[0], ev('end')[0]
    riff = ['F2', 'F2', 'C3', 'F2', 'A2', 'C3', 'D3', 'C3']
    hook = [('C5', .5), ('C5', .5), ('A4', .5), ('C5', .5), ('D5', 1), ('C5', 1), ('F5', .5), ('D5', .5), ('C5', .5), ('A4', .5), ('G4', 1), ('F4', 1)]
    for i, t in enumerate(ev('beat')):
        if t >= en - .02: break
        Hit('frame_drum', t, 'large', .65, 0, .75)
        if i % 2 == 1: Hit('claps', t, 'group', .5, .1, .5)
        for k in range(2): Hit('shaker', t + k * beat / 2, 'down' if k == 0 else 'up', .35, .3, .35)
        for k in range(2): Bz(t + k * beat / 2, riff[(i * 2 + k) % 8], .55, -.15, .7)
    melody(T(.0), beat, hook, 'pipa', .55, .15, .65)
    melody(T(4.0), beat, hook[:6], "erhu", .42, -.2, .55)
    for k in range(4): Hit('claps', cl + k * beat, 'solo', .6, -.1, .6)        # he claps on every beat
    for k in range(4): Hit('claps', cl + k * beat + .25, 'solo', .4, .1, .45)
    for k in range(4): t = hp + k * .5; Hit('gong2', t, 'small', .4, 0, .4); Pi(t, 'C5', .45, 0, .5, .4, bend=[(0, -3), (.12, 0)])
    Hit('clash', hp, 'crash', .5, 0, .45)
    cut(en - .02)
    Hit('gong2', en, 'big', .55, 0, .55)
    for i, p in enumerate(['F3', 'C4', 'F4', 'A4']): Z(en + i * .03, p, .45, -.2 + i * .1, .65, 1.6)

# ======================= mix =======================
if os.environ.get('FQ_MUSIC_ONLY'): fx[:] = 0     # FroggyQuotes asset build: music without the effects (the app adds its own pen scratch)
vox = np.zeros((N, 2), np.float32)
if not VDUR: mus += MUS_TEXT
else:                     # a voice reads the text: no music under it (the scene after it keeps its mood music); effects a little lower
    from scipy.signal import resample_poly
    fx *= .7
    for e in LINES:
        f = os.path.join(VDIR, f"{e['i']}.wav")
        if not os.path.exists(f): continue
        x, sr = sf.read(f, dtype='float64')
        if x.ndim > 1: x = x.mean(1)
        if sr != SR: x = resample_poly(x, SR, sr)
        x = compress(x / (np.abs(x).max() + 1e-9), .3, 3.0)
        add(vox, (x / (np.abs(x).max() + 1e-9) * .8).astype(np.float32), e['t'] + .05, 1, 0)
    print('voice mixed:', len(VDUR), 'line(s); no music under the text, mood music in the scene')
wet = S.room(mus, size=.35, mix=.18)
mix = wet + fx + vox
# gentle leveller: a slow gain that lifts quiet passages and tucks loud hits, so every mood stays even (LRA low) and
# the master's loudness normalisation can land on -14 LUFS. Literal silences stay silent (no boost below the floor).
mono = np.abs(mix).mean(1).astype(np.float64)
win = int(.5 * SR); env = np.sqrt(np.convolve(mono ** 2, np.ones(win) / win, 'same'))
g = np.where(env > .004, np.clip((.06 / (env + 1e-6)) ** .5, .55, 2.4), 1.0)
gs = int(.25 * SR); g = np.convolve(g, np.ones(gs) / gs, 'same')
mix = mix * g[:, None]
mix = np.stack([compress(mix[:, 0], .35, 2.5), compress(mix[:, 1], .35, 2.5)], 1)
mix = np.stack([limit(mix[:, 0] * 1.4, .7), limit(mix[:, 1] * 1.4, .7)], 1)
mix = mix[:int(DUR * SR)]
fade = np.minimum(1, (DUR - np.arange(len(mix)) / SR) / .5)[:, None]
mix = (mix * fade).astype(np.float32)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
sf.write(OUT, mix, SR)
print(f'mix written ({MOOD}, {DUR:.1f} s)', float(np.abs(mix).max()))
