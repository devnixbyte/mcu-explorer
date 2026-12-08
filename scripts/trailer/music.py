"""
Original soundtrack for the trailer, synthesised from scratch with numpy (no samples, no
third-party music), so it is free to use anywhere the video goes.

    python3 scripts/trailer/music.py <cues.json> <out.wav>

cues.json comes from compose.mjs: the video's sections (which set how full the arrangement is)
and its cues: a hit on the title, risers into the closing, a whoosh on each scene change, and an
interface click wherever the footage shows a real click, tap or keystroke.

Arrangement: D minor at 100 bpm. Warm detuned pads and a sub bass throughout; a plucked arpeggio
enters with the map; a soft pulse from the first page scene on (the project page, or the timeline in
the short cuts); light ticks under the database and Watch Guide. A bell melody carries the second
half; everything resolves to a held D minor chord on the end card.
"""
import json
import sys
import wave

import numpy as np

SR = 48000
BEAT = 60 / 100
rng = np.random.default_rng(11)


def note(n):
    """MIDI note number to Hz."""
    return 440.0 * 2 ** ((n - 69) / 12)


# Chord roots and tones (MIDI), D minor: i - VI - III - VII - i - iv - VI - V
D, F, A, Bb, C, G, E, Cs = 62, 65, 69, 70, 72, 67, 64, 73
PROGRESSION = [
    ("Dm", [50, 57, 62, 65, 69]),
    ("Bb", [46, 58, 62, 65, 70]),
    ("F", [41, 57, 60, 65, 69]),
    ("C", [48, 55, 60, 64, 67]),
    ("Dm", [50, 57, 62, 65, 69]),
    ("Gm", [43, 58, 62, 67, 70]),
    ("Bb", [46, 58, 62, 65, 70]),
    ("A", [45, 57, 61, 64, 69]),
]
ENDING = [("Bb", [46, 58, 62, 65, 70]), ("C", [48, 55, 60, 64, 67]), ("Dm", [38, 50, 57, 62, 65, 69, 76])]


def env_adsr(n, a, r):
    e = np.ones(n)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        e[:na] = np.linspace(0, 1, na) ** 2
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** 1.5
    return e


def add(buf, start, sig):
    i = int(start * SR)
    if i >= buf.shape[-1]:
        return
    if i < 0:
        sig = sig[..., -i:]
        i = 0
    j = min(buf.shape[-1], i + sig.shape[-1])
    buf[..., i:j] += sig[..., : j - i]


def pan(sig, p):
    """Equal-power pan, p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([sig * np.cos(a), sig * np.sin(a)])


def fft_filter(x, response):
    """Zero-phase filter: response(freqs) -> gain."""
    n = x.shape[-1]
    X = np.fft.rfft(x, axis=-1)
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(X * response(f), n=n, axis=-1)


def lowpass(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def bandpass(lo, hi):
    return lambda f: (1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)) / np.sqrt(1 + (f / hi) ** 4)


def pad_voice(freq, dur, a=1.4, r=1.8, bright=0.32):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for k, cents in enumerate((-8, 0, 8)):
        f = freq * 2 ** (cents / 1200)
        v = np.zeros(n)
        for h in range(1, 10):
            if f * h > 9000:
                break
            v += np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.28)) * (1 / h) * np.exp(-h * bright)
        # Slow movement in the tone.
        v *= 1 + 0.08 * np.sin(2 * np.pi * (0.13 + 0.05 * k) * t + k)
        out += pan(v, (-0.55, 0, 0.55)[k])
    return out * env_adsr(n, a, r)


def pluck(freq, dur=0.9, decay=0.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    v = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(4 * np.pi * freq * t) + 0.12 * np.sin(6 * np.pi * freq * t)
    return v * np.exp(-t / decay) * np.minimum(1, t / 0.004)


def bell(freq, dur=1.6):
    """Soft bell: a sine with an inharmonic partial, slow decay."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    v = np.sin(2 * np.pi * freq * t) + 0.28 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t / 0.25) + 0.12 * np.sin(4 * np.pi * freq * t)
    return v * np.exp(-t / 0.55) * np.minimum(1, t / 0.006)


def kick(gain=1.0):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = 44 + 52 * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return gain * np.sin(ph) * np.exp(-t / 0.2) * np.minimum(1, t / 0.002)


def tick():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # bright
    return x * np.exp(-t / 0.012)


def boom(soft=False):
    dur = 3.2
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 30 + 34 * np.exp(-t / 0.18)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.9 if not soft else 0.6))
    noise = fft_filter(rng.standard_normal(n), lowpass(900, 2)) * np.exp(-t / 0.35) * 0.5
    stab = sum(np.sin(2 * np.pi * note(m) * t) / (i + 1) for i, m in enumerate((38, 45, 50, 57))) * np.exp(-t / 1.4) * 0.35
    mono = (sub + noise + stab) * np.minimum(1, t / 0.004)
    return np.stack([mono, mono]) * (0.45 if soft else 1.0)


def riser(length):
    n = int(length * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    out = np.zeros(n)
    hop = 2048
    win = np.hanning(hop * 2)
    for i in range(0, n, hop):
        seg = x[i : i + hop * 2]
        if len(seg) < hop * 2:
            seg = np.pad(seg, (0, hop * 2 - len(seg)))
        p = min(1, i / n)
        fc = 300 * (1 + 25 * p**2)
        y = fft_filter(seg * win, bandpass(fc * 0.5, fc * 1.6))
        out[i : i + hop * 2] += y[: len(out[i : i + hop * 2])]
    rise = np.sin(2 * np.pi * np.cumsum(note(57) * 2 ** (2 * t / length)) / SR) * 0.15
    e = (t / length) ** 2.2
    mono = (out * 0.7 + rise) * e
    return np.stack([mono * (1 - 0.3 * t / length), mono * (0.7 + 0.3 * t / length)])


def whoosh(length=0.8):
    n = int(length * SR)
    t = np.arange(n) / SR
    x = fft_filter(rng.standard_normal(n), bandpass(400, 3500))
    e = np.sin(np.pi * t / length) ** 2
    p = np.linspace(-0.8, 0.8, n)
    a = (p + 1) * np.pi / 4
    return np.stack([x * e * np.cos(a), x * e * np.sin(a)])


def click(kind):
    f, d, g = {"click": (2300, 0.014, 1.0), "key": (3300, 0.008, 0.45), "tap": (1700, 0.02, 0.9)}[kind]
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t) * np.exp(-t / d)
    snap = rng.standard_normal(n) * np.exp(-t / 0.0015) * 0.5
    low = np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.03) * 0.5
    return (body + snap + low) * g


def reverb(x, seconds=2.8, decay=0.75, wet=0.3):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((2, n)) * np.exp(-t / decay)
    ir[:, : int(0.02 * SR)] = 0
    ir = fft_filter(ir, lowpass(5000, 1))
    ir /= np.sqrt((ir**2).sum(axis=-1, keepdims=True))
    m = x.shape[-1] + n
    size = 1 << (m - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, size, axis=-1) * np.fft.rfft(ir, size, axis=-1), size, axis=-1)[:, : x.shape[-1]]
    return x * (1 - wet) + y * wet * 2.2


def level(sections, dur, table):
    """A smooth gain curve from per-section levels (missing sections are 0)."""
    n = int(dur * SR)
    g = np.zeros(n)
    for name, (a, b) in sections.items():
        g[int(a * SR) : int(b * SR)] = table.get(name, 0)
    # Two passes of a 0.3 s running average (cheap, smooth ramps between sections).
    k = int(0.3 * SR)
    for _ in range(2):
        c = np.cumsum(np.pad(g, (k // 2, k - k // 2), mode="edge"))
        g = (c[k:] - c[:-k]) / k
    return g[:n]


def render(spec):
    dur = spec["duration"]
    sec = spec["sections"]
    n = int(dur * SR)
    music = np.zeros((2, n))
    fx = np.zeros((2, n))
    outro = sec["outro"][0]

    # Chords: the progression in 2-bar steps until the closing, then the cadence to D minor.
    bar2 = BEAT * 8
    chords = []
    t = 0.0
    i = 0
    while t < outro - 0.01:
        end = min(outro, t + bar2)
        chords.append((t, end, PROGRESSION[i % len(PROGRESSION)][1]))
        t, i = end, i + 1
    step = min(BEAT * 4, (dur - outro) / 4)
    chords += [(outro, outro + step, ENDING[0][1]), (outro + step, outro + 2 * step, ENDING[1][1]), (outro + 2 * step, dur, ENDING[2][1])]

    pads = np.zeros((2, n))
    bass = np.zeros((2, n))
    for a, b, tones in chords:
        last = b >= dur - 0.01
        length = b - a + (0.2 if last else 1.6)
        for m in tones[1:]:
            add(pads, a, pad_voice(note(m), length, a=1.2 if a == 0 else 0.9, r=1.6 if not last else 2.5) / len(tones))
        root = tones[0]
        while root > 45:
            root -= 12
        tt = np.arange(int(length * SR)) / SR
        b_sig = (np.sin(2 * np.pi * note(root) * tt) + 0.25 * np.sin(4 * np.pi * note(root) * tt)) * env_adsr(len(tt), 0.5, 1.4)
        add(bass, a, np.stack([b_sig, b_sig]))
    full = {k: 1 for k in ("map", "project", "timeline", "data", "earths", "legacy", "tools", "watch")}
    pad_gain = level(sec, dur, {**full, "intro": 0.85, "loader": 0.9, "mobile": 1.05, "outro": 1.1})
    pad_gain[: int(1.0 * SR)] *= np.linspace(0.2, 1, int(1.0 * SR))
    music += pads * 0.5 * pad_gain + bass * 0.2 * level(sec, dur, {**full, "intro": 0.5, "loader": 0.7, "map": 0.9, "mobile": 1, "outro": 1.2})

    # Arpeggio on eighths from the current chord, with a ping-pong delay.
    arp = np.zeros((2, n))
    pattern = [0, 2, 1, 2, 3, 2, 1, 2]
    t = sec["map"][0]
    k = 0
    while t < dur - 1:
        tones = next((c[2] for c in chords if c[0] <= t < c[1]), chords[-1][2])
        pick = sorted(tones[1:])[:4]
        m = pick[pattern[k % 8] % len(pick)] + (12 if k % 16 >= 8 else 0)
        s = pluck(note(m)) * (1.0 if k % 2 == 0 else 0.75)
        add(arp, t, pan(s, 0.25 if k % 2 else -0.25))
        add(arp, t + BEAT * 0.75, pan(s * 0.32, 0.8))
        add(arp, t + BEAT * 1.5, pan(s * 0.14, -0.8))
        t += BEAT / 2
        k += 1
    arp_gain = level(
        sec,
        dur,
        {"map": 0.55, "project": 0.65, "timeline": 0.75, "data": 0.9, "earths": 0.9, "legacy": 0.85, "tools": 0.95, "watch": 1.0, "mobile": 1.0, "outro": 0.5},
    )
    o0 = int(outro * SR)
    fade_len = int(min(3.5, (dur - outro) * 0.6) * SR)
    arp_gain[o0 : o0 + fade_len] *= np.linspace(1, 0, fade_len)
    arp_gain[o0 + fade_len :] = 0
    music += arp * 0.11 * arp_gain

    # Pulse and ticks.
    perc = np.zeros((2, n))
    t = sec.get("project", sec["timeline"])[0]
    beat = 0
    while t < outro - BEAT:
        if beat % 2 == 0:
            kk = kick()
            add(perc, t, np.stack([kk, kk]))
        t += BEAT
        beat += 1
    hats = np.zeros((2, n))
    t = sec["data"][0]
    s = 0
    while t < outro - BEAT:
        g = 0.9 if s % 4 == 2 else 0.4
        add(hats, t, pan(tick() * g, 0.35 if s % 2 else -0.2))
        t += BEAT / 4
        s += 1
    music += perc * 0.32 * level(sec, dur, {"project": 0.45, "timeline": 0.6, "data": 0.85, "earths": 0.9, "legacy": 0.8, "tools": 0.9, "watch": 1.0, "mobile": 1.05})
    music += hats * 0.035 * level(sec, dur, {"data": 0.7, "earths": 0.8, "legacy": 0.6, "tools": 0.8, "watch": 1.0, "mobile": 1.1})

    # Bell melody over the second half (edits with a Legacy & Lineage section).
    if "legacy" in sec:
        lead = np.zeros((2, n))
        shape = [(0, -1), (1.5, -2), (3, -1), (4.5, -3), (6, -2)]  # (beat in the 2-bar phrase, chord tone from the top)
        t = np.floor(sec["legacy"][0] / bar2) * bar2  # on the chord grid
        while t < outro - BEAT:
            tones = next((c[2] for c in chords if c[0] <= t < c[1]), chords[-1][2])
            top = sorted(tones[1:])
            for at, idx in shape:
                when = t + at * BEAT
                if when < outro - 0.3:
                    add(lead, when, pan(bell(note(top[idx] + 12)) * (1.0 if at == 0 else 0.7), 0.15 if at % 3 else -0.15))
                    add(lead, when + BEAT * 0.75, pan(bell(note(top[idx] + 12)) * 0.22, 0.7))
            t += BEAT * 8
        music += lead * 0.05 * level(sec, dur, {"legacy": 0.8, "tools": 0.9, "watch": 0.7, "mobile": 1.0})

    # Cues.
    for c in spec["cues"]:
        kind = c["type"]
        if kind == "hit":
            add(music, c["t"] - 0.01, boom(c.get("soft", False)) * 0.5)
        elif kind == "rise":
            length = c["until"] - c["t"]
            add(music, c["t"], riser(length) * 0.22)
        elif kind == "whoosh":
            add(fx, c["t"] - 0.4, whoosh() * 0.06)
        elif kind in ("click", "key", "tap"):
            add(fx, c["t"], pan(click(kind) * 0.09, 0.1))

    mix = reverb(music, wet=0.28) + reverb(fx, seconds=1.2, decay=0.25, wet=0.15)
    # Gentle fade at the very end, matching the picture.
    tail = int(0.8 * SR)
    mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    mix = np.tanh(mix * 1.3) / 1.3
    mix /= np.abs(mix).max() / 0.89
    return mix


def write(path, x):
    data = (np.clip(x.T, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


if __name__ == "__main__":
    spec = json.load(open(sys.argv[1]))
    write(sys.argv[2], render(spec))
    print("wrote", sys.argv[2], f"{spec['duration']}s")
