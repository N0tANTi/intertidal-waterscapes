"""Original atmospheric light-music BGM for 《贝光 · 珍珠湾》 (30s).

Synthesizes felt piano, concert harp, pearl celesta harmonics, warm chamber pad,
and cello bass in D Major (64 BPM, 8 bars = 30.0s), processed through a stereo
convolution hall reverb, and mixes cleanly with tide30.m4a SFX.
"""

from __future__ import annotations

import argparse
import math
import subprocess
import wave
from pathlib import Path

import numpy as np


RATE = 48_000
DURATION = 30.0
FRAMES = int(RATE * DURATION)
BEAT = 60.0 / 64.0  # 0.9375s -> 1 bar (4 beats) = 3.75s, 8 bars = 30.00s


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def smoothstep(x: np.ndarray) -> np.ndarray:
    c = np.clip(x, 0.0, 1.0)
    return c * c * (3.0 - 2.0 * c)


def fft_filter(signal: np.ndarray, response: np.ndarray) -> np.ndarray:
    """Apply a real-frequency magnitude response along axis 0."""
    n = signal.shape[0]
    spec = np.fft.rfft(signal, axis=0)
    if signal.ndim == 2:
        spec *= response[:, None]
    else:
        spec *= response
    return np.fft.irfft(spec, n=n, axis=0)


def lowpass_1pole(signal: np.ndarray, cutoff_hz: float) -> np.ndarray:
    """Smooth spectral low-pass filter (zero phase ripple)."""
    n = signal.shape[0]
    freq = np.fft.rfftfreq(n, 1.0 / RATE)
    resp = 1.0 / np.sqrt(1.0 + (freq / cutoff_hz) ** 4)
    return fft_filter(signal, resp)


def felt_piano_note(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Warm, soft felt piano tone with subtle inharmonicity and hammer thump."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    # Slight piano string stiffness (inharmonicity) scaled by register.
    register = np.clip((pitch - 36.0) / 48.0, 0.0, 1.0)
    B = 0.00005 + 0.00020 * (register ** 1.6)

    # Felt damping: higher notes decay faster and have softer upper harmonics.
    base_decay = 0.42 + 0.95 * (register ** 1.2)
    brightness = 0.55 + 0.45 * velocity

    # Two subtly detuned unison strings for organic acoustic warmth.
    detune_hz = 0.24 + 0.42 * register
    tone = np.zeros(n, dtype=np.float64)

    max_harm = min(10, int((RATE * 0.38) / max(f0, 20.0)))
    for k in range(1, max_harm + 1):
        fk = k * f0 * math.sqrt(1.0 + B * k * k)
        if fk > 6200.0:
            break
        # Felt hammer heavily softens upper harmonics.
        amp = (1.0 / (k ** (1.78 - 0.35 * brightness))) * math.exp(-0.22 * (k - 1) * (1.2 - brightness))
        if k == 2:
            amp *= 1.12
        elif k == 3:
            amp *= 0.88
        decay = base_decay * (k ** 1.18)
        env = 0.72 * np.exp(-t * decay) + 0.28 * np.exp(-t * decay * 0.34)
        p1 = 2.0 * np.pi * fk * t + rng.uniform(0.0, 2.0 * np.pi)
        p2 = 2.0 * np.pi * (fk + detune_hz * (0.6 + 0.15 * k)) * t + rng.uniform(0.0, 2.0 * np.pi)
        tone += amp * env * (0.58 * np.sin(p1) + 0.42 * np.sin(p2))

    # Soft felt hammer thump at onset (filtered low-mid noise transient).
    thump_n = min(n, int(0.045 * RATE))
    if thump_n > 32:
        noise = rng.standard_normal(thump_n)
        nf = np.fft.rfftfreq(thump_n, 1.0 / RATE)
        thump_resp = np.exp(-0.5 * ((nf - (260.0 + 380.0 * register)) / 240.0) ** 2)
        thump = np.fft.irfft(np.fft.rfft(noise) * thump_resp, n=thump_n)
        thump /= max(1e-6, np.std(thump))
        tt = np.arange(thump_n) / RATE
        thump *= np.exp(-tt * 72.0) * (1.0 - np.exp(-tt * 420.0))
        tone[:thump_n] += thump * (0.048 * velocity)

    # Gentle felt hammer attack (not clicky) & clean tail fade.
    attack_rate = 115.0 + 75.0 * velocity
    tone *= 1.0 - np.exp(-t * attack_rate)
    release_n = min(n, int(0.18 * RATE))
    tone[-release_n:] *= np.cos(np.linspace(0.0, np.pi * 0.5, release_n)) ** 2
    return tone * velocity


def harp_note(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Translucent, plucked concert harp note with finger-pluck warmth."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)
    register = np.clip((pitch - 48.0) / 36.0, 0.0, 1.0)

    tone = np.zeros(n, dtype=np.float64)
    harmonics = [
        (1, 1.00, 0.95 + 0.55 * register),
        (2, 0.44, 1.85 + 0.95 * register),
        (3, 0.21, 3.10 + 1.40 * register),
        (4, 0.09, 4.90 + 1.80 * register),
        (5, 0.045, 7.20 + 2.20 * register),
    ]
    for k, amp, dec in harmonics:
        fk = k * f0 * (1.0 + 0.00012 * k * k)
        if fk > 7500.0:
            break
        phase = 2.0 * np.pi * fk * t + rng.uniform(0.0, 2.0 * np.pi)
        # Subtle string sympathy modulation.
        mod = 1.0 + 0.025 * np.sin(2.0 * np.pi * (3.2 + 0.4 * k) * t)
        tone += amp * np.exp(-t * dec) * mod * np.sin(phase)

    # Gentle warm finger pluck transient.
    pluck_n = min(n, int(0.022 * RATE))
    if pluck_n > 24:
        pnoise = rng.standard_normal(pluck_n)
        pf = np.fft.rfftfreq(pluck_n, 1.0 / RATE)
        presp = np.exp(-0.5 * ((pf - min(2400.0, 2.2 * f0)) / 500.0) ** 2)
        pluck = np.fft.irfft(np.fft.rfft(pnoise) * presp, n=pluck_n)
        pluck /= max(1e-6, np.std(pluck))
        pt = np.arange(pluck_n) / RATE
        pluck *= np.exp(-pt * 140.0) * (1.0 - np.exp(-pt * 700.0))
        tone[:pluck_n] += pluck * (0.040 * velocity)

    tone *= 1.0 - np.exp(-t * 280.0)
    fade_n = min(n, int(0.12 * RATE))
    tone[-fade_n:] *= np.cos(np.linspace(0.0, np.pi * 0.5, fade_n)) ** 2
    return tone * velocity


def pearl_celesta_note(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Delicate, crystalline celesta/glass harmonic for pearl & caustic shimmer."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    partials = [
        (1.000, 1.00, 0.82),
        (2.001, 0.24, 1.75),
        (2.998, 0.08, 3.10),
        (4.018, 0.035, 4.80),
    ]
    tone = np.zeros(n, dtype=np.float64)
    for ratio, amp, dec in partials:
        fk = f0 * ratio
        if fk > 9500.0:
            break
        phase = 2.0 * np.pi * fk * t + rng.uniform(0.0, 2.0 * np.pi)
        # Gentle shimmering beat in upper partials.
        shimmer = 1.0 + 0.04 * np.sin(2.0 * np.pi * 2.1 * t)
        tone += amp * np.exp(-t * dec) * shimmer * np.sin(phase)

    tone *= 1.0 - np.exp(-t * 170.0)
    fade_n = min(n, int(0.18 * RATE))
    tone[-fade_n:] *= np.cos(np.linspace(0.0, np.pi * 0.5, fade_n)) ** 2
    return tone * velocity


def warm_pad_voice(
    pitch: float,
    start_s: float,
    end_s: float,
    attack_s: float,
    release_s: float,
    level: float,
    rng: np.random.Generator,
    cello: bool = False,
) -> tuple[int, np.ndarray]:
    """Lush detuned chamber-string / warm analog pad stereo voice."""
    i0 = max(0, int(round(start_s * RATE)))
    i1 = min(FRAMES, int(round(end_s * RATE)))
    n = i1 - i0
    if n <= 0:
        return i0, np.zeros((0, 2), dtype=np.float64)

    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    detunes_cents = (-6.5, -2.0, 2.2, 6.8) if not cello else (-4.0, 0.0, 4.2)
    pans = (-0.55, -0.18, 0.18, 0.55) if not cello else (-0.22, 0.0, 0.22)
    harmonics = (
        [(1, 1.00), (2, 0.34), (3, 0.11), (4, 0.04)]
        if not cello
        else [(1, 1.00), (2, 0.46), (3, 0.19), (4, 0.07), (5, 0.025)]
    )

    stereo = np.zeros((n, 2), dtype=np.float64)
    for cents, pan in zip(detunes_cents, pans):
        fv = f0 * (2.0 ** (cents / 1200.0))
        vib_rate = rng.uniform(0.18, 0.34) if not cello else rng.uniform(4.2, 4.8)
        vib_depth = (0.0022 if not cello else 0.0038) * (1.0 - np.exp(-t * 1.1))
        # Integrate vibrato into instantaneous phase.
        vib_phase = (vib_depth / (2.0 * np.pi * vib_rate)) * (
            1.0 - np.cos(2.0 * np.pi * vib_rate * t)
        )
        base_phase = 2.0 * np.pi * fv * (t + vib_phase) + rng.uniform(0.0, 2.0 * np.pi)

        voice = np.zeros(n, dtype=np.float64)
        for k, h_amp in harmonics:
            if k * fv > 3200.0:
                break
            voice += h_amp * np.sin(k * base_phase)

        # Gentle breathing amplitude movement.
        breath = 0.90 + 0.10 * np.sin(2.0 * np.pi * rng.uniform(0.14, 0.24) * t + rng.uniform(0, 6.28))
        voice *= breath

        angle = (pan + 1.0) * math.pi * 0.25
        stereo[:, 0] += voice * math.cos(angle)
        stereo[:, 1] += voice * math.sin(angle)

    stereo /= len(detunes_cents)

    # Smooth cosine attack & release envelope.
    env = np.ones(n, dtype=np.float64)
    a_n = min(n, max(1, int(round(attack_s * RATE))))
    r_n = min(n, max(1, int(round(release_s * RATE))))
    env[:a_n] *= np.sin(np.linspace(0.0, np.pi * 0.5, a_n)) ** 2
    env[-r_n:] *= np.cos(np.linspace(0.0, np.pi * 0.5, r_n)) ** 2
    stereo *= env[:, None] * level
    return i0, stereo


def add_panned(bus: np.ndarray, onset_s: float, mono: np.ndarray, level: float, pan: float) -> None:
    start = int(round(onset_s * RATE))
    if start < 0:
        mono = mono[-start:]
        start = 0
    size = min(len(mono), len(bus) - start)
    if size <= 0:
        return
    angle = (np.clip(pan, -1.0, 1.0) + 1.0) * math.pi * 0.25
    sig = mono[:size] * level
    bus[start : start + size, 0] += sig * math.cos(angle)
    bus[start : start + size, 1] += sig * math.sin(angle)


def build_hall_ir(seconds: float = 3.4, seed: int = 2026) -> np.ndarray:
    """Create a warm, frequency-damped stereo hall impulse response."""
    rng = np.random.default_rng(seed)
    n = int(round(seconds * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    freq = np.fft.rfftfreq(n, 1.0 / RATE)

    # Three-band decaying diffuse noise tail (highs decay faster -> silky warm hall).
    ir = np.zeros((n, 2), dtype=np.float64)
    bands = [
        # (center_cutoff_low, center_cutoff_high, rt60_decay, weight)
        (80.0, 620.0, 1.75, 0.52),
        (550.0, 2100.0, 2.55, 0.36),
        (1900.0, 5200.0, 4.40, 0.16),
    ]
    pre_delay = smoothstep((t - 0.018) / 0.045)
    for ch in range(2):
        tail = np.zeros(n, dtype=np.float64)
        for f_lo, f_hi, decay, weight in bands:
            noise = rng.standard_normal(n)
            hp = 1.0 - np.exp(-((freq / f_lo) ** 2))
            lp = 1.0 / np.sqrt(1.0 + (freq / f_hi) ** 4)
            band_sig = np.fft.irfft(np.fft.rfft(noise) * hp * lp, n=n)
            band_sig /= max(1e-6, np.std(band_sig))
            tail += weight * band_sig * np.exp(-t * decay)
        ir[:, ch] = tail * pre_delay

    # Subtle asymmetric early reflections for intimate depth.
    reflections = [
        (0.019, 0.24, 0.08),
        (0.028, 0.10, 0.22),
        (0.041, 0.17, 0.11),
        (0.056, 0.09, 0.15),
        (0.073, 0.12, 0.09),
        (0.092, 0.07, 0.11),
    ]
    for delay_s, gl, gr in reflections:
        idx = int(round(delay_s * RATE))
        if idx < n:
            ir[idx, 0] += gl
            ir[idx, 1] += gr

    # Smooth tail end and normalize reverb energy.
    fade_n = int(0.35 * RATE)
    ir[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)[:, None]
    energy = math.sqrt(np.sum(ir ** 2) * 0.5)
    ir /= max(1e-6, energy) * 1.15
    return ir


def convolve_stereo(stereo: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Fast FFT stereo convolution returning the original length."""
    n = stereo.shape[0]
    m = ir.shape[0]
    fft_n = 1 << (n + m - 1).bit_length()
    out = np.zeros((n, 2), dtype=np.float64)
    for ch in range(2):
        # Cross-feed 18% of opposite channel into reverb for wide natural space.
        src = 0.82 * stereo[:, ch] + 0.18 * stereo[:, 1 - ch]
        conv = np.fft.irfft(np.fft.rfft(src, n=fft_n) * np.fft.rfft(ir[:, ch], n=fft_n), n=fft_n)
        out[:, ch] = conv[:n]
    return out


def compose_bgm() -> np.ndarray:
    """Synthesize the 30.0s original BGM in D Major tailored to the 6-shot storyboard."""
    rng = np.random.default_rng(7719)

    piano_bus = np.zeros((FRAMES, 2), dtype=np.float64)
    harp_bus = np.zeros((FRAMES, 2), dtype=np.float64)
    bell_bus = np.zeros((FRAMES, 2), dtype=np.float64)
    pad_bus = np.zeros((FRAMES, 2), dtype=np.float64)

    # Helper: convert bar (0-indexed) + beat (0..4) to seconds.
    def at(bar: int, beat: float = 0.0) -> float:
        return (bar * 4.0 + beat) * BEAT

    # -------------------------------------------------------------------------
    # 1. WARM CHAMBER PAD & CELLO HARMONY (8 bars = 30.0s)
    # -------------------------------------------------------------------------
    # Bar 0 (0.00-3.75):  Dmaj9    — Sea cove reveals color
    # Bar 1 (3.75-7.50):  Bm9      — Butterflyfish glide through caustics
    # Bar 2 (7.50-11.25): Gmaj9    — Fish swirl, camera approaches reef
    # Bar 3 (11.25-15.0): Em9->A9  — Scallop shell lifts slowly open
    # Bar 4 (15.0-18.75): Gmaj9->D/F# — Pearl glow & 18.0s warm light sweep!
    # Bar 5 (18.75-22.5): Em9->Bm9 — Pull back to surface, blue -> dusk
    # Bar 6 (22.5-26.25): Gmaj9->A6/9 — Twilight water warmth
    # Bar 7 (26.25-30.0): Dmaj9    — Return to shallows, shell closes gently
    pad_chords = [
        # (start_s, end_s, attack_s, release_s, level, pitches)
        (0.25, 4.40, 1.75, 1.35, 0.070, (50, 57, 64, 66)),       # Dmaj9
        (3.55, 8.10, 1.35, 1.35, 0.082, (47, 54, 61, 62)),       # Bm9
        (7.30, 11.80, 1.35, 1.35, 0.090, (43, 55, 59, 66)),      # Gmaj9
        (11.10, 13.70, 1.15, 1.15, 0.102, (52, 59, 62, 66)),     # Em9
        (13.00, 15.60, 1.10, 1.10, 0.115, (45, 55, 61, 64)),     # A13sus -> Aadd9
        (14.85, 17.55, 1.00, 1.15, 0.132, (43, 55, 62, 66)),     # Gmaj9 (Pearl bloom!)
        (16.75, 19.45, 0.95, 1.25, 0.138, (54, 57, 64, 66)),     # Dmaj9/F# (18.0s glow!)
        (18.60, 21.30, 1.05, 1.25, 0.118, (52, 59, 62, 66)),     # Em9
        (20.45, 23.20, 1.15, 1.30, 0.106, (47, 54, 61, 62)),     # Bm9 (Dusk shift)
        (22.35, 25.05, 1.15, 1.30, 0.100, (43, 55, 59, 64)),     # Gmaj9
        (24.20, 26.95, 1.10, 1.35, 0.090, (45, 57, 61, 66)),     # A6/9
        (26.10, 29.85, 1.20, 2.35, 0.078, (50, 57, 64, 66)),     # Dmaj9 peaceful resolve
    ]
    for s0, s1, atk, rel, lvl, pitches in pad_chords:
        for idx, p in enumerate(pitches):
            # Upper pad tones slightly softer than warmth fundamentals.
            voicing_weight = 1.0 if idx < 2 else 0.72
            i0, voice = warm_pad_voice(p, s0, s1, atk, rel, lvl * voicing_weight, rng, cello=False)
            pad_bus[i0 : i0 + len(voice)] += voice

    # Velvety Cello Pedals: clean short crossfades on adjacent bass steps for clear low end.
    cello_lines = [
        (11.20, 13.20, 0.85, 0.45, 0.072, 40),  # E2
        (13.08, 15.08, 0.45, 0.45, 0.086, 45),  # A2
        (14.96, 16.96, 0.45, 0.45, 0.106, 43),  # G2 (Pearl reveal!)
        (16.84, 18.85, 0.42, 0.45, 0.102, 42),  # F#2 (18s warm glow!)
        (18.72, 20.72, 0.45, 0.45, 0.088, 40),  # E2
        (20.60, 22.62, 0.50, 0.50, 0.082, 35),  # B1 (deep twilight water)
        (22.48, 24.50, 0.50, 0.50, 0.078, 43),  # G2
        (24.36, 26.40, 0.50, 0.55, 0.072, 45),  # A2
        (26.25, 29.80, 0.55, 2.15, 0.070, 38),  # D2 (warm grounding close)
    ]
    for s0, s1, atk, rel, lvl, p in cello_lines:
        i0, voice = warm_pad_voice(p, s0, s1, atk, rel, lvl, rng, cello=True)
        pad_bus[i0 : i0 + len(voice)] += voice

    # Smooth time-varying warmth filter on pad bus: opens slightly during 15-20s pearl glow.
    pad_low = lowpass_1pole(pad_bus, 900.0)
    pad_bright = lowpass_1pole(pad_bus, 1850.0)
    t_all = np.arange(FRAMES, dtype=np.float64) / RATE
    glow_curve = np.exp(-0.5 * ((t_all - 17.8) / 3.4) ** 2)
    pad_bus = pad_low * (1.0 - 0.62 * glow_curve[:, None]) + pad_bright * (0.62 * glow_curve[:, None])

    # -------------------------------------------------------------------------
    # 2. FELT PIANO — LEFT HAND WARM VOICINGS & RIGHT HAND LYRICAL MELODY
    # -------------------------------------------------------------------------
    def play_piano(onset_s: float, pitch: float, dur_s: float, vel: float, level: float = 0.25) -> None:
        jitter = rng.uniform(-0.012, 0.014)
        pan = float(np.clip((pitch - 62.0) / 30.0 * 0.34, -0.36, 0.36))
        note = felt_piano_note(pitch, dur_s, vel, rng)
        add_panned(piano_bus, onset_s + jitter, note, level, pan)

    # Soft rolled left-hand / mid-register accompaniment chords (sparse, breathing).
    lh_events = [
        # Bar 0: 0-3.75s (Sea cove reveals — warm immediate atmosphere)
        (0.65, [50, 57, 64], 4.4, 0.62),
        (at(0, 3.0), [66], 3.4, 0.52),
        # Bar 1: 3.75-7.5s (Bm9)
        (at(1, 0.0), [47, 54, 62], 4.0, 0.60),
        (at(1, 2.5), [57, 61], 2.8, 0.46),
        # Bar 2: 7.5-11.25s (Gmaj9)
        (at(2, 0.0), [43, 50, 59], 4.2, 0.64),
        (at(2, 2.0), [57, 62], 3.0, 0.50),
        # Bar 3: 11.25-15.0s (Em9 -> A13sus) — gentle motion as shell opens
        (at(3, 0.0), [52, 59, 62], 3.4, 0.66),
        (at(3, 2.0), [45, 55, 61], 3.4, 0.70),
        # Bar 4: 15.0-18.75s (Gmaj9 -> Dmaj9/F#) — Pearl glow emotional center
        (at(4, 0.0), [43, 55, 59, 62], 3.8, 0.76),
        (at(4, 2.0), [42, 54, 57, 64], 4.2, 0.78),
        # Bar 5: 18.75-22.5s (Em9 -> Bm9) — Surface transition
        (at(5, 0.0), [52, 59, 66], 3.6, 0.68),
        (at(5, 2.0), [47, 54, 61], 3.8, 0.64),
        # Bar 6: 22.5-26.25s (Gmaj9 -> A6/9) — Dusk amber
        (at(6, 0.0), [43, 50, 59], 3.8, 0.62),
        (at(6, 2.0), [45, 52, 61], 3.6, 0.58),
        # Bar 7: 26.25-30.0s (Dmaj9) — Peaceful closing chord
        (at(7, 0.0), [38, 50, 57, 64, 66], 4.2, 0.56),
    ]
    for onset, chord, dur, vel in lh_events:
        for idx, p in enumerate(chord):
            # Natural pianist hand roll (bottom to top, ~32ms spacing).
            play_piano(onset + idx * 0.036, p, dur, vel * (0.94 if idx == 0 else 0.84), level=0.23)

    # Right-hand tender lyrical melody (carefully spaced to breathe with ocean waves).
    rh_melody = [
        # Bar 0 (0-3.75s): One delicate greeting note at 2.1s
        (at(0, 2.25), 69, 3.0, 0.52),  # A4
        # Bar 1 (3.75-7.5s): Light playful motif weaving around 5-9s fish ripples
        (at(1, 0.50), 74, 2.4, 0.58),  # D5
        (at(1, 1.50), 73, 1.8, 0.52),  # C#5
        (at(1, 2.00), 69, 2.6, 0.56),  # A4
        (at(1, 3.50), 66, 2.2, 0.50),  # F#4
        # Bar 2 (7.5-11.25s): Gentle sunlit answer
        (at(2, 0.50), 71, 2.6, 0.60),  # B4
        (at(2, 1.75), 69, 2.0, 0.54),  # A4
        (at(2, 2.50), 66, 2.4, 0.56),  # F#4
        (at(2, 3.50), 64, 2.2, 0.52),  # E4
        # Bar 3 (11.25-15.0s): Ascending lift as scallop opens (12-15s)
        (at(3, 0.50), 66, 2.0, 0.58),  # F#4
        (at(3, 1.50), 69, 2.2, 0.64),  # A4
        (at(3, 2.50), 71, 2.2, 0.68),  # B4
        (at(3, 3.35), 73, 2.1, 0.72),  # C#5 -> leads straight into pearl bloom!
        # Bar 4 (15.0-18.75s): PEARL GLOW centerpiece (quiet surf pocket!)
        (at(4, 0.00), 74, 3.4, 0.82),  # D5 (15.00s warm bloom)
        (at(4, 1.50), 73, 2.2, 0.68),  # C#5
        (at(4, 2.00), 69, 2.8, 0.74),  # A4 (16.88s over D/F#)
        (at(4, 2.75), 71, 2.0, 0.70),  # B4
        (at(4, 3.20), 78, 3.6, 0.80),  # F#5 right at 18.00s pearl glint!!
        # Bar 5 (18.75-22.5s): Graceful descent into twilight surface
        (at(5, 0.50), 76, 2.8, 0.70),  # E5
        (at(5, 1.50), 74, 2.6, 0.64),  # D5
        (at(5, 2.50), 71, 2.8, 0.60),  # B4
        (at(5, 3.50), 69, 2.5, 0.56),  # A4
        # Bar 6 (22.5-26.25s): Warm dusk reflection
        (at(6, 0.50), 71, 2.6, 0.58),  # B4
        (at(6, 1.50), 69, 2.4, 0.54),  # A4
        (at(6, 2.50), 66, 2.6, 0.54),  # F#4
        (at(6, 3.35), 64, 2.4, 0.50),  # E4
        # Bar 7 (26.25-30.0s): Tender sigh & closing whisper
        (at(7, 0.50), 76, 3.0, 0.50),  # E5 (soft 9th)
        (at(7, 1.40), 74, 3.8, 0.56),  # D5 (warm home)
    ]
    for onset, pitch, dur, vel in rh_melody:
        play_piano(onset, pitch, dur, vel, level=0.28)

    # -------------------------------------------------------------------------
    # 3. CONCERT HARP — WATER CAUSTIC RIPPLES & SHELL-OPENING SWEEP
    # -------------------------------------------------------------------------
    def play_harp(onset_s: float, pitch: float, dur_s: float, vel: float, pan: float) -> None:
        note = harp_note(pitch, dur_s, vel, rng)
        add_panned(harp_bus, onset_s + rng.uniform(-0.008, 0.008), note, 0.16, pan)

    # Delicate caustic ripples across bars 1-2 (butterflyfish swimming) and bars 5-6 (dusk water).
    harp_ripples = [
        # Bar 1 (Bm9)
        (at(1, 0.25), [59, 62, 66, 69], 0.22, 0.44, -0.35, 0.25),
        (at(1, 2.75), [62, 66, 73], 0.24, 0.40, 0.30, -0.15),
        # Bar 2 (Gmaj9)
        (at(2, 0.25), [59, 62, 66, 69], 0.21, 0.46, -0.32, 0.28),
        (at(2, 2.25), [62, 66, 71, 74], 0.23, 0.45, 0.34, -0.22),
        # Bar 3 (12.2s): Ascending luminous sweep as scallop upper shell lifts open!
        (at(3, 1.00), [59, 62, 64, 66, 69, 71, 74], 0.145, 0.52, -0.40, 0.42),
        # Bar 4 (15.3s & 17.95s): Pearl shimmer arpeggios!
        (at(4, 0.35), [62, 66, 69, 74], 0.19, 0.50, -0.28, 0.26),
        (17.88, [69, 74, 76, 78, 81], 0.115, 0.56, -0.25, 0.38),  # Synchronised to 18.0s pearl light!
        # Bar 5 (Em9 -> Bm9): Gentle water reflections
        (at(5, 0.75), [62, 66, 71], 0.23, 0.42, 0.28, -0.22),
        (at(5, 2.75), [61, 66, 69], 0.24, 0.40, -0.28, 0.20),
        # Bar 6 (Gmaj9 -> A6/9)
        (at(6, 0.75), [59, 62, 66, 69], 0.24, 0.40, -0.26, 0.24),
        # Bar 7 (26.6s): Final floating ripple as shell closes
        (at(7, 0.35), [62, 66, 69, 76], 0.26, 0.34, -0.22, 0.22),
    ]
    for base_t, notes, step, vel, pan0, pan1 in harp_ripples:
        count = max(1, len(notes) - 1)
        for i, p in enumerate(notes):
            pan = pan0 + (pan1 - pan0) * (i / count)
            play_harp(base_t + i * step, p, 2.8, vel * (0.92 + 0.08 * (i / max(1, len(notes)))), pan)

    # -------------------------------------------------------------------------
    # 4. PEARL CELESTA / GLASS HARMONICS (Sparing, magical highlights)
    # -------------------------------------------------------------------------
    celesta_events = [
        (1.65, 81, 3.2, 0.26, 0.36),   # A5: soft sparkle as colors emerge
        (9.35, 86, 3.0, 0.24, -0.34),  # D6: caustic glint over fish
        (15.02, 86, 3.8, 0.34, 0.28),  # D6: pearl revealed!
        (18.00, 90, 4.2, 0.42, -0.18), # F#6: exact 18.0s warm light glint across pearl!
        (18.28, 86, 3.8, 0.30, 0.26),  # D6: soft answering pearl shimmer
        (23.45, 81, 3.4, 0.22, -0.30), # A5: dusk water reflection
        (27.35, 81, 2.5, 0.24, 0.16),  # A5: peaceful closing harmonic
    ]
    for onset, pitch, dur, vel, pan in celesta_events:
        note = pearl_celesta_note(pitch, dur, vel, rng)
        add_panned(bell_bus, onset, note, 0.14, pan)

    # -------------------------------------------------------------------------
    # 5. STEREO CONVOLUTION HALL REVERB & MASTER BUS SHAPING
    # -------------------------------------------------------------------------
    ir = build_hall_ir(seconds=3.4, seed=2026)

    reverb_send = (
        0.34 * piano_bus
        + 0.46 * harp_bus
        + 0.64 * bell_bus
        + 0.50 * pad_bus
    )
    wet = convolve_stereo(reverb_send, ir)

    dry = (
        0.74 * piano_bus
        + 0.66 * harp_bus
        + 0.48 * bell_bus
        + 0.58 * pad_bus
    )
    bgm = dry + wet * 0.72

    # Gentle high-pass (48 Hz) so BGM leaves clean sub-air for the ocean surf,
    # and very subtle silk rolloff above 11 kHz for warm analog cohesion.
    freq = np.fft.rfftfreq(FRAMES, 1.0 / RATE)
    eq = (1.0 - np.exp(-((freq / 48.0) ** 2))) / np.sqrt(1.0 + (freq / 11500.0) ** 4)
    # Mild -1.8 dB gentle scoop at 240 Hz to keep warmth crystal clear (never boxy).
    eq *= 1.0 - 0.18 * np.exp(-0.5 * ((np.log(np.maximum(freq, 1.0) / 240.0)) / 0.45) ** 2)
    bgm = fft_filter(bgm, eq)

    # Smooth fade-in (0.35s) and graceful fade-out (28.55s -> 29.92s) matching tide30.m4a.
    fade_in = smoothstep(t_all / 0.35)
    fade_out = 1.0 - smoothstep((t_all - 28.55) / 1.37)
    bgm *= (fade_in * fade_out)[:, None]

    # Normalize pure BGM to a lush cinematic RMS (~0.115, ~-18.8 dBFS) with clean headroom.
    rms = math.sqrt(float(np.mean(bgm ** 2)))
    if rms > 1e-6:
        bgm *= 0.115 / rms
    peak = float(np.max(np.abs(bgm)))
    if peak > 0.80:
        bgm *= 0.80 / peak

    return bgm


def write_wav(path: Path, stereo: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(stereo, -1.0, 1.0)
    pcm = np.round(clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(pcm.tobytes())


def read_audio_via_ffmpeg(path: Path) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(path),
        "-ar",
        str(RATE),
        "-ac",
        "2",
        "-f",
        "f32le",
        "-",
    ]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    data = np.frombuffer(raw, dtype="<f4").reshape(-1, 2).astype(np.float64)
    if len(data) < FRAMES:
        pad = np.zeros((FRAMES - len(data), 2), dtype=np.float64)
        data = np.vstack([data, pad])
    return data[:FRAMES]


def soft_limit(stereo: np.ndarray, ceiling: float = 0.89) -> np.ndarray:
    """Transparent soft-knee peak protection above 0.72."""
    threshold = 0.72
    mag = np.abs(stereo)
    over = np.maximum(0.0, mag - threshold)
    headroom = ceiling - threshold
    limited_mag = threshold + headroom * np.tanh(over / headroom)
    return np.where(mag > threshold, np.sign(stereo) * limited_mag, stereo)


def encode_aac(wav_path: Path, m4a_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(wav_path),
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            "-movflags",
            "+faststart",
            str(m4a_path),
        ],
        check=True,
    )


def mix_with_sfx(bgm: np.ndarray, sfx_path: Path, bgm_gain: float, sfx_gain: float) -> np.ndarray:
    sfx = read_audio_via_ffmpeg(sfx_path)
    # Gentle sub-rumble cleanup on SFX (below 35 Hz) while keeping full natural ocean body.
    freq = np.fft.rfftfreq(FRAMES, 1.0 / RATE)
    sfx_hp = 1.0 - np.exp(-((freq / 35.0) ** 2))
    sfx = fft_filter(sfx, sfx_hp)

    # Subtle dynamic courtesy: during the playful fish splashes (5.0-9.0s),
    # let SFX shine clearly with a tiny -1.2 dB gentle dip on BGM.
    t = np.arange(FRAMES, dtype=np.float64) / RATE
    splash_window = smoothstep((t - 4.7) / 0.6) * (1.0 - smoothstep((t - 8.8) / 0.8))
    bgm_env = 1.0 - 0.13 * splash_window

    mixed = bgm * (bgm_gain * bgm_env[:, None]) + sfx * sfx_gain
    # Ensure exact clean ending at 30.0s.
    end_fade = 1.0 - smoothstep((t - 29.35) / 0.62)
    mixed *= end_fade[:, None]
    return soft_limit(mixed, ceiling=0.89)


def main() -> None:
    cli = argparse.ArgumentParser(description="Generate atmospheric BGM and mix for beiguang30.")
    cli.add_argument("--out-dir", type=Path, default=Path("output/beiguang30"))
    cli.add_argument("--sfx", type=Path, default=Path("output/beiguang30/tide30.m4a"))
    cli.add_argument("--bgm-gain", type=float, default=1.08)
    cli.add_argument("--sfx-gain", type=float, default=1.22)
    args = cli.parse_args()

    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    bgm = compose_bgm()
    bgm_wav = out_dir / "bgm30.wav"
    bgm_m4a = out_dir / "bgm30.m4a"
    write_wav(bgm_wav, bgm)
    encode_aac(bgm_wav, bgm_m4a)

    bgm_rms = 20.0 * math.log10(max(1e-6, math.sqrt(float(np.mean(bgm ** 2)))))
    bgm_pk = 20.0 * math.log10(max(1e-6, float(np.max(np.abs(bgm)))))
    print(f"BGM written: {bgm_m4a} (rms={bgm_rms:.1f} dBFS, peak={bgm_pk:.1f} dBFS)")

    if args.sfx.exists():
        mixed = mix_with_sfx(bgm, args.sfx, args.bgm_gain, args.sfx_gain)
        mix_wav = out_dir / "mix30.wav"
        mix_m4a = out_dir / "mix30.m4a"
        write_wav(mix_wav, mixed)
        encode_aac(mix_wav, mix_m4a)

        mix_rms = 20.0 * math.log10(max(1e-6, math.sqrt(float(np.mean(mixed ** 2)))))
        mix_pk = 20.0 * math.log10(max(1e-6, float(np.max(np.abs(mixed)))))
        print(f"MIX written: {mix_m4a} (rms={mix_rms:.1f} dBFS, peak={mix_pk:.1f} dBFS)")


if __name__ == "__main__":
    main()
