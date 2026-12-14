"""Original Eastern mountain-stream BGM & procedural creek soundscape for 《碧潭 · 溪石》 (30s).

Synthesizes pentatonic guzheng (plucks, harmonics, pitch-bend glissandi), breathy bamboo
xiao/flute, crystalline jade/water-drop chimes, warm bowed low-string pad, and a bespoke
procedural mountain-creek ambience + maple-leaf touchdown water ripples synced to bitan30.
Outputs 48 kHz stereo AAC (bgm30.m4a and mix30.m4a).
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
BEAT = 60.0 / 64.0  # 0.9375s -> 1 bar = 3.75s, 8 bars = 30.000s

# Choreographed leaf, waterdrop & dragonfly water-tap events: (time_sec, pan [-1..1], intensity)
LEAF_TOUCHDOWNS = [
    (1.95, 0.25, 0.60),
    (3.85, -0.15, 0.85),
    (6.20, 0.10, 0.76),   # damselfly pass #1 water-tap!
    (7.55, 0.30, 0.82),
    (11.45, -0.22, 0.78),
    (16.25, -0.05, 0.90),
    (22.35, 0.12, 0.92),
    (23.60, -0.08, 0.84),  # damselfly pass #2 golden-hour water-tap!
    (27.55, 0.08, 0.88),
]


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def smoothstep(x: np.ndarray | float) -> np.ndarray | float:
    c = np.clip(x, 0.0, 1.0)
    return c * c * (3.0 - 2.0 * c)


def fft_filter(signal: np.ndarray, response: np.ndarray) -> np.ndarray:
    n = signal.shape[0]
    spec = np.fft.rfft(signal, axis=0)
    if signal.ndim == 2:
        spec *= response[:, None]
    else:
        spec *= response
    return np.fft.irfft(spec, n=n, axis=0)


def bandpass(signal: np.ndarray, lo_hz: float, hi_hz: float, order: float = 2.5) -> np.ndarray:
    n = signal.shape[0]
    freq = np.fft.rfftfreq(n, 1.0 / RATE)
    hp = 1.0 / np.sqrt(1.0 + (lo_hz / np.maximum(freq, 1.0)) ** (2.0 * order))
    lp = 1.0 / np.sqrt(1.0 + (freq / hi_hz) ** (2.0 * order))
    return fft_filter(signal, hp * lp)


def add_stereo(
    buf: np.ndarray,
    mono: np.ndarray,
    start_sec: float,
    pan: float = 0.0,
    gain: float = 1.0,
) -> None:
    i0 = int(round(start_sec * RATE))
    if i0 >= FRAMES:
        return
    src_start = 0
    if i0 < 0:
        src_start = -i0
        i0 = 0
    avail = min(len(mono) - src_start, FRAMES - i0)
    if avail <= 0:
        return
    angle = (np.clip(pan, -1.0, 1.0) + 1.0) * 0.25 * math.pi
    gl = math.cos(angle) * gain
    gr = math.sin(angle) * gain
    seg = mono[src_start : src_start + avail]
    buf[i0 : i0 + avail, 0] += seg * gl
    buf[i0 : i0 + avail, 1] += seg * gr


def guzheng_note(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
    bend_semitones: float = 0.0,
    harmonic: bool = False,
    vibrato: float = 0.0,
) -> np.ndarray:
    """Silk-steel plucked guzheng tone with wooden body resonance & optional pitch slide."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    # Expressive pitch contour: slight pluck tension drop + optional left-hand bend/vibrato.
    pitch_mult = 1.0 + 0.0045 * np.exp(-t * 42.0)
    if abs(bend_semitones) > 1e-4:
        # Smooth Eastern vocal-like slide arriving over 0.22s.
        slide = 1.0 - np.exp(-t * 9.5)
        pitch_mult *= 2.0 ** ((bend_semitones * slide) / 12.0)
    if vibrato > 0.0:
        vib_env = smoothstep((t - 0.16) / 0.35) * np.exp(-t * 0.45)
        pitch_mult *= 2.0 ** ((vibrato * 0.16 * vib_env * np.sin(2.0 * math.pi * 5.1 * t)) / 12.0)

    inst_phase = 2.0 * math.pi * np.cumsum(f0 * pitch_mult) / RATE
    register = np.clip((pitch - 45.0) / 42.0, 0.0, 1.0)

    tone = np.zeros(n, dtype=np.float64)
    if harmonic:
        # Pure glassy harmonic overtone (泛音) — bell-like, gentle upper shimmer.
        for k, w in [(1, 1.0), (2, 0.26), (3, 0.08), (4, 0.025)]:
            fk = k * f0
            if fk > 11000.0:
                break
            dec = (0.78 + 0.65 * register) * (k ** 1.45)
            env = np.exp(-t * dec)
            tone += w * env * np.sin(k * inst_phase + rng.uniform(0.0, 2.0 * math.pi))
    else:
        max_harm = min(14, int((RATE * 0.36) / max(f0, 40.0)))
        B = 0.00004 + 0.00014 * (register ** 1.4)
        base_decay = 0.55 + 0.85 * register
        for k in range(1, max_harm + 1):
            fk_scale = k * math.sqrt(1.0 + B * k * k)
            if fk_scale * f0 > 9500.0:
                break
            # Pluck point near 1/7 of string length gives characteristic crisp zither spectrum.
            pluck_comb = 0.38 + 0.62 * abs(math.sin(k * math.pi * 0.155))
            amp = pluck_comb / (k ** (1.42 - 0.22 * velocity))
            # Paulownia wood soundboard resonance boost around 210 Hz and 460 Hz.
            fk = fk_scale * f0
            body = (
                1.0
                + 0.32 * math.exp(-0.5 * ((fk - 220.0) / 85.0) ** 2)
                + 0.24 * math.exp(-0.5 * ((fk - 480.0) / 140.0) ** 2)
            )
            decay = base_decay * (k ** 1.15)
            env = 0.68 * np.exp(-t * decay) + 0.32 * np.exp(-t * decay * 0.36)
            ph0 = rng.uniform(0.0, 2.0 * math.pi)
            tone += amp * body * env * np.sin(fk_scale * inst_phase + ph0)

        # Delicate fingernail/plectrum silk-pluck transient.
        click_n = min(n, int(0.018 * RATE))
        if click_n > 24:
            cn = rng.standard_normal(click_n)
            cf = np.fft.rfftfreq(click_n, 1.0 / RATE)
            cresp = np.exp(-0.5 * ((cf - (2400.0 + 1800.0 * register)) / 950.0) ** 2)
            click = np.fft.irfft(np.fft.rfft(cn) * cresp, n=click_n)
            click /= max(1e-6, np.std(click))
            tc = np.arange(click_n) / RATE
            click *= np.exp(-tc * 210.0) * (1.0 - np.exp(-tc * 1600.0))
            tone[:click_n] += click * (0.055 * velocity)

    attack = 1.0 - np.exp(-t * (260.0 if not harmonic else 140.0))
    tone *= attack
    rel = min(n, int(0.22 * RATE))
    tone[-rel:] *= np.cos(np.linspace(0.0, 0.5 * math.pi, rel)) ** 2
    return tone * velocity


def xiao_note(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
    approach_semi: float = -0.35,
) -> np.ndarray:
    """Warm, intimate bamboo xiao / soft shakuhachi tone with organic breath & vibrato."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    # Gentle breath attack swelling into a singing sustained core and airy taper.
    att = smoothstep(t / min(0.32, duration * 0.28))
    rel = 1.0 - smoothstep((t - (duration - min(0.55, duration * 0.34))) / min(0.55, duration * 0.34))
    breath_shape = att * rel * (0.86 + 0.14 * np.sin(math.pi * np.clip(t / max(duration, 0.1), 0.0, 1.0)))

    # Expressive pitch entry & slow natural breath vibrato.
    glide = approach_semi * np.exp(-t * 7.2)
    vib_env = smoothstep((t - 0.35) / 0.55) * rel
    vib = 0.14 * vib_env * np.sin(2.0 * math.pi * 4.65 * t + rng.uniform(0.0, 1.5))
    inst_f = f0 * (2.0 ** ((glide + vib) / 12.0))
    phase = 2.0 * math.pi * np.cumsum(inst_f) / RATE

    # Hollow bamboo bore: warm fundamental, moderate 2nd, woody 3rd, soft 4th/5th.
    tone = (
        1.00 * np.sin(phase)
        + 0.34 * np.sin(2.0 * phase + 0.3) * (0.7 + 0.3 * breath_shape)
        + 0.16 * np.sin(3.0 * phase + 0.8)
        + 0.055 * np.sin(4.0 * phase + 1.2)
        + 0.022 * np.sin(5.0 * phase)
    ) * breath_shape

    # Soft bamboo air-edge breath noise (chiff at onset + gentle continuous air).
    raw_air = rng.standard_normal(n)
    air_band = bandpass(raw_air, max(450.0, f0 * 0.85), min(4600.0, f0 * 4.5), order=2.0)
    air_band /= max(1e-6, np.std(air_band))
    chiff = np.exp(-t * 8.5) * (1.0 - np.exp(-t * 55.0))
    air_env = breath_shape * 0.055 + chiff * 0.075
    tone += air_band * air_env

    return tone * velocity * 0.62


def jade_water_chime(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Translucent jade-bell / water-drop overtone accent."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    # Tiny delicate upward water-kiss chirp at the very start.
    f_inst = f0 * (1.0 - 0.018 * np.exp(-t * 68.0))
    ph = 2.0 * math.pi * np.cumsum(f_inst) / RATE
    tone = (
        1.00 * np.exp(-t * 1.65) * np.sin(ph)
        + 0.32 * np.exp(-t * 3.10) * np.sin(2.002 * ph + 0.4)
        + 0.14 * np.exp(-t * 4.80) * np.sin(3.98 * ph + 1.1)
    )
    tone *= 1.0 - np.exp(-t * 320.0)
    rel = min(n, int(0.16 * RATE))
    tone[-rel:] *= np.cos(np.linspace(0.0, 0.5 * math.pi, rel)) ** 2
    return tone * velocity * 0.55


def bowed_low_pad(
    pitch: float,
    duration: float,
    velocity: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Warm, serene low cello/silk-string harmonic bed."""
    n = max(1, int(round(duration * RATE)))
    t = np.arange(n, dtype=np.float64) / RATE
    f0 = midi_to_hz(pitch)

    att = smoothstep(t / min(0.85, duration * 0.32))
    rel = 1.0 - smoothstep((t - (duration - min(0.95, duration * 0.35))) / min(0.95, duration * 0.35))
    env = att * rel

    tone = np.zeros(n, dtype=np.float64)
    for det in (-0.0022, 0.0, 0.0024):
        f_det = f0 * (1.0 + det)
        vib = 1.0 + 0.0022 * np.sin(2.0 * math.pi * 4.1 * t + rng.uniform(0.0, 6.28))
        ph = 2.0 * math.pi * np.cumsum(f_det * vib) / RATE
        for k, amp in [(1, 1.0), (2, 0.52), (3, 0.24), (4, 0.11), (5, 0.045)]:
            tone += amp * np.sin(k * ph + rng.uniform(0.0, 6.28))
    tone /= 3.0
    tone = bandpass(tone, 55.0, 1250.0, order=2.0)
    return tone * env * velocity * 0.34


def synthesize_creek_ambience(rng: np.random.Generator) -> np.ndarray:
    """Synthesize natural mountain-creek babble + synced maple-leaf water droplet ripples."""
    t = np.arange(FRAMES, dtype=np.float64) / RATE
    amb = np.zeros((FRAMES, 2), dtype=np.float64)

    # 1. Flowing shallow stone-stream water bed (uncorrelated stereo streams with organic eddies).
    for ch in range(2):
        white = rng.standard_normal(FRAMES)
        # Smooth water body (240 - 1900 Hz) + gentle sparkling surface shimmer (2200 - 6500 Hz).
        body = bandpass(white, 220.0, 1750.0, order=1.8)
        shimmer = bandpass(rng.standard_normal(FRAMES), 2100.0, 6400.0, order=2.0)

        # Slow flowing water modulation (never static hiss, never ocean-wave surf).
        eddy1 = 0.72 + 0.28 * np.sin(2.0 * math.pi * (0.21 + 0.03 * ch) * t + 1.1 * ch)
        eddy2 = 0.80 + 0.20 * np.sin(2.0 * math.pi * (0.57 + 0.05 * ch) * t + 2.4 * ch)
        eddy3 = 0.86 + 0.14 * np.sin(2.0 * math.pi * 1.13 * t + 0.8 * ch)

        body /= max(1e-6, np.std(body))
        shimmer /= max(1e-6, np.std(shimmer))
        amb[:, ch] = body * eddy1 * eddy2 * 0.038 + shimmer * eddy2 * eddy3 * 0.011

    # 2. Natural stochastic stone-creek micro-bubbles / trickle bloops (subtle organic texture).
    num_trickles = 165
    trickle_times = np.sort(rng.uniform(0.25, DURATION - 0.85, size=num_trickles))
    for tt in trickle_times:
        dur = rng.uniform(0.032, 0.085)
        n = int(dur * RATE)
        ts = np.arange(n, dtype=np.float64) / RATE
        # Classic Minnaert bubble acoustics: rapid slight upward frequency sweep as bubble rises/pops.
        f_start = rng.uniform(620.0, 2150.0)
        f_sweep = f_start * (1.0 + rng.uniform(0.18, 0.45) * (1.0 - np.exp(-ts * 48.0)))
        ph = 2.0 * math.pi * np.cumsum(f_sweep) / RATE
        env = (1.0 - np.exp(-ts * 320.0)) * np.exp(-ts * rng.uniform(36.0, 75.0))
        bloop = np.sin(ph) * env
        add_stereo(amb, bloop, tt, pan=rng.uniform(-0.75, 0.75), gain=rng.uniform(0.012, 0.034))

    # 3. Choreographed maple-leaf touchdown water ripples & delicate crystalline droplet plips.
    for land_t, pan, power in LEAF_TOUCHDOWNS:
        # Soft splash/kiss transient on water surface.
        sn = int(0.28 * RATE)
        ts = np.arange(sn, dtype=np.float64) / RATE
        splash_noise = bandpass(rng.standard_normal(sn), 520.0, 3400.0, order=2.0)
        splash_noise /= max(1e-6, np.std(splash_noise))
        splash_env = (1.0 - np.exp(-ts * 210.0)) * np.exp(-ts * 16.5)
        add_stereo(amb, splash_noise * splash_env, land_t, pan=pan, gain=0.048 * power)

        # Crisp Minnaert water-drop resonance right after the leaf kisses the surface.
        dn = int(0.16 * RATE)
        td = np.arange(dn, dtype=np.float64) / RATE
        f0 = 780.0 + 180.0 * power
        f_drop = f0 * (1.0 + 0.58 * (1.0 - np.exp(-td * 44.0)))
        ph_d = 2.0 * math.pi * np.cumsum(f_drop) / RATE
        drop_env = (1.0 - np.exp(-td * 420.0)) * np.exp(-td * 28.0)
        drop = (np.sin(ph_d) + 0.22 * np.sin(2.0 * ph_d)) * drop_env
        add_stereo(amb, drop, land_t + 0.025, pan=pan, gain=0.095 * power)

    # 4. Subtle mountain evening breeze whisper swelling softly during golden hour (19-26s).
    breeze = bandpass(rng.standard_normal((FRAMES, 2)), 280.0, 1100.0, order=2.0)
    breeze /= max(1e-6, np.std(breeze))
    breeze_env = smoothstep((t - 18.5) / 2.8) * (1.0 - smoothstep((t - 26.2) / 3.2))
    amb += breeze * (0.011 * breeze_env[:, None])

    # Graceful fade-in and twilight fade-out.
    fade_in = smoothstep(t / 0.65)
    fade_out = 1.0 - smoothstep((t - 28.85) / 1.12)
    amb *= (fade_in * fade_out)[:, None]
    return amb


def apply_valley_reverb(stereo: np.ndarray, rng: np.random.Generator, wet: float = 0.28) -> np.ndarray:
    """Lush stereo valley-hall convolution reverb via FFT."""
    ir_len = int(2.6 * RATE)
    t = np.arange(ir_len, dtype=np.float64) / RATE
    ir = np.zeros((ir_len, 2), dtype=np.float64)

    # Distinct warm early reflections (stone gorge / wooden pavilion).
    early = [
        (0.019, 0.34, 0.20),
        (0.031, 0.21, 0.33),
        (0.049, 0.26, 0.16),
        (0.071, 0.15, 0.24),
        (0.098, 0.18, 0.14),
    ]
    for dt, gl, gr in early:
        idx = int(dt * RATE)
        ir[idx, 0] += gl
        ir[idx, 1] += gr

    # Smooth stereo diffuse tail with high-frequency air absorption.
    for ch in range(2):
        tail = rng.standard_normal(ir_len)
        tail = bandpass(tail, 110.0, 4400.0, order=1.8)
        env = smoothstep((t - 0.025) / 0.055) * np.exp(-t * 1.78)
        ir[:, ch] += tail * env * 0.22

    # Normalize IR energy cleanly.
    ir_energy = math.sqrt(float(np.mean(np.sum(ir ** 2, axis=0))))
    if ir_energy > 1e-6:
        ir /= ir_energy

    # Linear FFT convolution.
    n_fft = 1 << (FRAMES + ir_len - 1).bit_length()
    out = np.zeros_like(stereo)
    for ch in range(2):
        conv = np.fft.irfft(
            np.fft.rfft(stereo[:, ch], n=n_fft) * np.fft.rfft(ir[:, ch], n=n_fft),
            n=n_fft,
        )[:FRAMES]
        out[:, ch] = stereo[:, ch] * (1.0 - wet * 0.45) + conv * wet
    return out


def compose_bgm(rng: np.random.Generator) -> np.ndarray:
    """Compose 30s Eastern mountain-stream instrumental score in E minor / G major pentatonic."""
    mix = np.zeros((FRAMES, 2), dtype=np.float64)

    # --- 1. Warm bowed low-string harmonic bed (8 bars = 30.0s) ---
    # Progression: Em9 -> Cmaj7 -> Gmaj9 -> Dsus4 -> Em9 -> Cmaj9 -> Am9 -> Em(add9)
    pad_chords = [
        # (start_bar, dur_bars, [midi notes], vel)
        (0.0, 1.0, [40, 52, 59], 0.42),  # Bar 1: Em (morning emergence)
        (1.0, 1.0, [48, 55, 64], 0.48),  # Bar 2: Cmaj (koi drifting)
        (2.0, 1.0, [43, 55, 62], 0.50),  # Bar 3: G (flowing stream)
        (3.0, 1.0, [38, 50, 57], 0.52),  # Bar 4: Dsus (pushing in to shrimp)
        (4.0, 1.0, [40, 52, 59], 0.56),  # Bar 5: Em9 (intimate macro)
        (5.0, 1.0, [48, 55, 62], 0.62),  # Bar 6: Cmaj9 (golden-hour opposite sweep)
        (6.0, 1.0, [45, 52, 59], 0.58),  # Bar 7: Am9 (amber sunset)
        (7.0, 1.0, [40, 47, 52], 0.40),  # Bar 8: Em (twilight zenith finale)
    ]
    for bar, dur_b, notes, vel in pad_chords:
        start = bar * 4.0 * BEAT
        dur = dur_b * 4.0 * BEAT + 0.55
        for idx, p in enumerate(notes):
            pan = -0.32 + 0.32 * idx
            add_stereo(mix, bowed_low_pad(p, dur, vel * (0.95 if idx == 0 else 0.62), rng), start, pan=pan)

    # --- 2. Guzheng flowing arpeggios & poetic pentatonic melody ---
    # Helper: add beat-based guzheng events: (beat, pitch, dur_beats, vel, pan, bend, harm, vib)
    guzheng_events = [
        # Bar 1 (0-4 beats, 0.00-3.75s): Morning mist opening glissando & sparse ripples
        (0.10, 52, 3.2, 0.44, -0.20, 0.0, False, 0.0),
        (0.32, 59, 3.0, 0.46, -0.05, 0.0, False, 0.0),
        (0.54, 64, 3.2, 0.52, 0.12, 0.0, False, 0.3),
        (0.78, 67, 3.4, 0.54, 0.25, 0.0, False, 0.5),
        (1.75, 76, 3.0, 0.45, 0.30, 0.0, True, 0.0),   # harmonic shimmer
        (2.50, 71, 2.8, 0.52, -0.10, 0.0, False, 0.4),
        (3.25, 69, 2.6, 0.48, 0.15, -1.0, False, 0.0), # gentle bend down into G

        # Bar 2 (4-8 beats, 3.75-7.50s): Koi gliding over pebbles (leaf #1 lands at 3.85s)
        (4.00, 48, 3.6, 0.54, -0.30, 0.0, False, 0.0),
        (4.12, 67, 3.2, 0.62, 0.12, 0.0, False, 0.5),
        (4.75, 64, 2.4, 0.48, -0.12, 0.0, False, 0.0),
        (5.50, 67, 2.6, 0.55, 0.08, 0.0, False, 0.3),
        (6.00, 71, 3.2, 0.64, 0.22, 0.0, False, 0.7),
        (6.75, 69, 2.2, 0.50, -0.08, 0.0, False, 0.0),
        (7.25, 67, 2.4, 0.52, 0.16, 0.0, False, 0.4),

        # Bar 3 (8-12 beats, 7.50-11.25s): Flowing mid-pool (leaf #2 lands at 7.55s)
        (8.00, 43, 3.8, 0.56, -0.28, 0.0, False, 0.0),
        (8.14, 55, 3.2, 0.45, -0.10, 0.0, False, 0.0),
        (8.28, 62, 3.4, 0.58, 0.10, 0.0, False, 0.4),
        (8.75, 74, 3.0, 0.56, 0.28, 0.0, True, 0.0),
        (9.50, 71, 2.8, 0.58, 0.14, 0.0, False, 0.5),
        (10.25, 67, 2.5, 0.52, -0.14, 0.0, False, 0.0),
        (10.75, 64, 2.4, 0.50, 0.06, 0.0, False, 0.3),
        (11.50, 62, 2.8, 0.48, -0.18, 0.0, False, 0.0),

        # Bar 4 (12-16 beats, 11.25-15.00s): Camera pushes in toward mossy shelf & shrimp
        (12.00, 50, 3.6, 0.50, -0.25, 0.0, False, 0.0),
        (12.22, 57, 3.4, 0.48, -0.05, 0.0, False, 0.0),
        (12.44, 62, 3.6, 0.56, 0.12, 0.0, False, 0.4),
        (13.25, 69, 3.2, 0.60, 0.20, 0.0, False, 0.7),
        (14.25, 67, 2.8, 0.52, -0.10, 0.0, False, 0.4),
        (15.00, 64, 3.0, 0.54, 0.14, 0.0, False, 0.5),
        (15.50, 76, 2.8, 0.44, 0.32, 0.0, True, 0.0),

        # Bar 5 (16-20 beats, 15.00-18.75s): Intimate shrimp close-up (delicate, breathing space for xiao)
        (16.00, 40, 4.0, 0.54, -0.28, 0.0, False, 0.0),
        (16.16, 52, 3.5, 0.44, -0.12, 0.0, False, 0.0),
        (16.34, 59, 3.5, 0.48, 0.08, 0.0, False, 0.3),
        (17.25, 79, 3.2, 0.48, 0.34, 0.0, True, 0.0),  # crisp harmonic right as leaf drops at 16.25s
        (18.00, 67, 2.8, 0.46, -0.14, 0.0, False, 0.3),
        (18.75, 64, 2.6, 0.44, 0.10, 0.0, False, 0.0),
        (19.50, 71, 2.8, 0.52, 0.22, 0.0, False, 0.5),

        # Bar 6 (20-24 beats, 18.75-22.50s): Golden-hour opposite-bank sweep (sweeping lush arpeggio!)
        (20.00, 48, 4.0, 0.62, -0.32, 0.0, False, 0.0),
        (20.12, 55, 3.6, 0.52, -0.18, 0.0, False, 0.0),
        (20.24, 60, 3.4, 0.54, -0.04, 0.0, False, 0.0),
        (20.36, 64, 3.6, 0.60, 0.10, 0.0, False, 0.3),
        (20.48, 67, 3.8, 0.66, 0.22, 0.0, False, 0.6),
        (21.25, 74, 3.2, 0.68, 0.28, 0.0, False, 0.8),
        (22.00, 71, 3.0, 0.60, 0.12, 0.0, False, 0.5),
        (22.50, 69, 2.6, 0.54, -0.10, 0.0, False, 0.3),
        (23.25, 67, 2.8, 0.58, 0.16, 0.0, False, 0.4),

        # Bar 7 (24-28 beats, 22.50-26.25s): Amber sunset reflection & rising transition
        (24.00, 45, 4.0, 0.58, -0.28, 0.0, False, 0.0),
        (24.14, 52, 3.6, 0.50, -0.12, 0.0, False, 0.0),
        (24.28, 59, 3.6, 0.54, 0.06, 0.0, False, 0.4),
        (24.42, 64, 3.8, 0.62, 0.20, 0.0, False, 0.6),
        (25.25, 71, 3.4, 0.60, 0.26, 0.0, False, 0.7),
        (26.25, 67, 3.2, 0.52, -0.06, 0.0, False, 0.4),
        (27.00, 64, 3.0, 0.48, 0.14, 0.0, False, 0.3),

        # Bar 8 (28-32 beats, 26.25-30.00s): Serene twilight overhead finale — sparse luminous harmonics
        (28.00, 40, 4.2, 0.46, -0.22, 0.0, False, 0.0),
        (28.20, 52, 3.8, 0.40, -0.04, 0.0, False, 0.0),
        (28.42, 64, 3.8, 0.46, 0.12, 0.0, False, 0.3),
        (29.35, 76, 3.4, 0.48, 0.22, 0.0, True, 0.0),   # aligns with final leaf touchdown at 27.55s
        (30.20, 71, 2.8, 0.38, -0.12, 0.0, True, 0.0),
        (30.90, 64, 2.4, 0.34, 0.04, 0.0, True, 0.0),
    ]
    for beat, pitch, dur_b, vel, pan, bend, harm, vib in guzheng_events:
        add_stereo(
            mix,
            guzheng_note(pitch, dur_b * BEAT, vel, rng, bend_semitones=bend, harmonic=harm, vibrato=vib),
            beat * BEAT,
            pan=pan,
            gain=0.92,
        )

    # --- 3. Bamboo Xiao (洞箫) lyrical voice (enters at shrimp reveal, blooms at golden hour) ---
    xiao_phrases = [
        # (start_beat, pitch, dur_beats, vel, pan, approach_semi)
        # Phrase 1 (Bar 4-5: shrimp emerges under moss overhang)
        (13.0, 71, 2.6, 0.50, -0.18, -0.55),  # B4
        (15.5, 74, 2.0, 0.54, -0.12, -0.35),  # D5
        (17.5, 76, 2.6, 0.60, -0.10, -0.45),  # E5 (shrimp macro center)

        # Phrase 2 (Bar 6-7: opposite-bank golden-hour sweep — emotional high point)
        (20.5, 79, 2.8, 0.68, -0.14, -0.50),  # G5 (lush warm crest)
        (23.2, 76, 1.8, 0.58, -0.16, 0.30),   # E5
        (25.0, 74, 2.4, 0.54, -0.12, -0.25),  # D5
        (27.2, 71, 2.6, 0.44, -0.08, -0.30),  # B4 fading gently into twilight
    ]
    for beat, pitch, dur_b, vel, pan, app in xiao_phrases:
        add_stereo(
            mix,
            xiao_note(pitch, dur_b * BEAT, vel, rng, approach_semi=app),
            beat * BEAT,
            pan=pan,
            gain=0.82,
        )

    # --- 4. Crystalline jade/water-drop overtones synced to falling maple leaves ---
    chime_pitches = [79, 83, 86, 88, 86, 83, 88]  # G5, B5, D6, E6, D6, B5, E6
    for idx, (land_t, pan, power) in enumerate(LEAF_TOUCHDOWNS):
        p = chime_pitches[idx % len(chime_pitches)]
        add_stereo(
            mix,
            jade_water_chime(p, 2.4, 0.42 * power, rng),
            land_t + 0.015,
            pan=pan * 0.8,
            gain=0.72,
        )

    # --- 5. Valley-hall convolution reverb & tonal polish ---
    bgm = apply_valley_reverb(mix, rng, wet=0.30)

    # Warm master tonal shaping: clean sub-45 Hz rolloff, silky top above 11 kHz, subtle 260 Hz clarity.
    freq = np.fft.rfftfreq(FRAMES, 1.0 / RATE)
    eq = (1.0 - np.exp(-((freq / 45.0) ** 2))) / np.sqrt(1.0 + (freq / 11200.0) ** 4)
    eq *= 1.0 - 0.16 * np.exp(-0.5 * ((np.log(np.maximum(freq, 1.0) / 260.0)) / 0.42) ** 2)
    bgm = fft_filter(bgm, eq)

    t_all = np.arange(FRAMES, dtype=np.float64) / RATE
    fade_in = smoothstep(t_all / 0.35)
    fade_out = 1.0 - smoothstep((t_all - 28.55) / 1.40)
    bgm *= (fade_in * fade_out)[:, None]

    # Normalize pure BGM to lush cinematic RMS (~0.112, ~-19.0 dBFS) with clean headroom.
    rms = math.sqrt(float(np.mean(bgm ** 2)))
    if rms > 1e-6:
        bgm *= 0.112 / rms
    peak = float(np.max(np.abs(bgm)))
    if peak > 0.78:
        bgm *= 0.78 / peak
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


def soft_limit(stereo: np.ndarray, ceiling: float = 0.89) -> np.ndarray:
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


def main() -> None:
    cli = argparse.ArgumentParser(description="Generate Eastern mountain-stream BGM and creek SFX mix for bitan30.")
    cli.add_argument("--out-dir", type=Path, default=Path("output/bitan30"))
    cli.add_argument("--bgm-gain", type=float, default=1.06)
    cli.add_argument("--sfx-gain", type=float, default=1.05)
    args = cli.parse_args()

    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(20261209)

    bgm = compose_bgm(rng)
    creek_sfx = synthesize_creek_ambience(rng)

    bgm_wav = out_dir / "bgm30.wav"
    bgm_m4a = out_dir / "bgm30.m4a"
    write_wav(bgm_wav, bgm)
    encode_aac(bgm_wav, bgm_m4a)
    bgm_wav.unlink(missing_ok=True)

    sfx_wav = out_dir / "creek30.wav"
    sfx_m4a = out_dir / "creek30.m4a"
    write_wav(sfx_wav, creek_sfx)
    encode_aac(sfx_wav, sfx_m4a)
    sfx_wav.unlink(missing_ok=True)

    t = np.arange(FRAMES, dtype=np.float64) / RATE
    mixed = bgm * args.bgm_gain + creek_sfx * args.sfx_gain
    end_fade = 1.0 - smoothstep((t - 29.25) / 0.72)
    mixed *= end_fade[:, None]
    mixed = soft_limit(mixed, ceiling=0.89)

    mix_wav = out_dir / "mix30.wav"
    mix_m4a = out_dir / "mix30.m4a"
    write_wav(mix_wav, mixed)
    encode_aac(mix_wav, mix_m4a)
    mix_wav.unlink(missing_ok=True)

    bgm_rms = 20.0 * math.log10(max(1e-6, math.sqrt(float(np.mean(bgm ** 2)))))
    sfx_rms = 20.0 * math.log10(max(1e-6, math.sqrt(float(np.mean(creek_sfx ** 2)))))
    mix_rms = 20.0 * math.log10(max(1e-6, math.sqrt(float(np.mean(mixed ** 2)))))
    mix_pk = 20.0 * math.log10(max(1e-6, float(np.max(np.abs(mixed)))))
    print(f"BGM written: {bgm_m4a} (rms={bgm_rms:.1f} dBFS)")
    print(f"SFX written: {sfx_m4a} (rms={sfx_rms:.1f} dBFS)")
    print(f"MIX written: {mix_m4a} (rms={mix_rms:.1f} dBFS, peak={mix_pk:.1f} dBFS)")


if __name__ == "__main__":
    main()
