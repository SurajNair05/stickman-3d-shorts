#!/usr/bin/env python3
"""Synthesize procedural SFX, 120 BPM storytelling music bed, and ducked final audio mix."""

import argparse
import json
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy import signal

SR = 48000


def decode_audio_stereo(audio_path: str, sample_rate: int = SR) -> np.ndarray:
    """Decode any audio file to float32 stereo (N, 2) via ffmpeg."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-ac", "2", "-ar", str(sample_rate),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0 or not proc.stdout:
        stderr = proc.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffmpeg failed decoding '{audio_path}': {stderr}")
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    return pcm.reshape(-1, 2)


def write_wav_stereo(path: str, audio: np.ndarray, sample_rate: int = SR) -> None:
    """Write float32 stereo array (-1..1) as 16-bit PCM WAV."""
    clipped = np.clip(audio, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm.tobytes())


def butter_filter(x: np.ndarray, btype: str, cutoff: float | tuple[float, float], order: int = 3) -> np.ndarray:
    """Apply zero-phase or causal Butterworth filter safely."""
    nyq = SR * 0.5
    if isinstance(cutoff, tuple):
        wn = (max(20.0, cutoff[0]) / nyq, min(nyq * 0.95, cutoff[1]) / nyq)
    else:
        wn = min(nyq * 0.95, max(20.0, cutoff)) / nyq
    b, a = signal.butter(order, wn, btype=btype)
    return signal.lfilter(b, a, x)


def synth_sfx(kind: str, rng: np.random.Generator) -> np.ndarray:
    """Synthesize a mono procedural SFX waveform matching reference acoustic profiles."""
    kind = kind.lower().strip()

    if kind == "pop":
        dur = 0.085
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 920.0 * np.exp(-t * 28.0) + 220.0
        phase = 2.0 * np.pi * np.cumsum(f) / SR
        env = np.exp(-t * 42.0) * np.minimum(1.0, t / 0.003)
        return (np.sin(phase) * env * 0.65).astype(np.float32)

    if kind == "click":
        dur = 0.045
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.standard_normal(len(t))
        tick = butter_filter(noise, "bandpass", (1400.0, 4200.0), order=2)
        body = np.sin(2 * np.pi * 1650.0 * t) * np.exp(-t * 140.0)
        env = np.exp(-t * 95.0)
        return ((tick * 0.5 + body * 0.5) * env * 0.6).astype(np.float32)

    if kind == "ding":
        dur = 0.70
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        # Warm story-beat bell chime (F5 + harmonic partials)
        sig = (
            0.55 * np.sin(2 * np.pi * 698.46 * t) * np.exp(-t * 5.5)
            + 0.28 * np.sin(2 * np.pi * 1396.9 * t) * np.exp(-t * 8.5)
            + 0.15 * np.sin(2 * np.pi * 2095.4 * t) * np.exp(-t * 12.0)
        )
        attack = np.minimum(1.0, t / 0.004)
        return (sig * attack * 0.48).astype(np.float32)

    if kind in ("whoosh", "swipe"):
        dur = 0.36
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.standard_normal(len(t))
        low = butter_filter(noise, "bandpass", (220.0, 900.0), order=2)
        mid = butter_filter(noise, "bandpass", (700.0, 2600.0), order=2)
        u = t / dur
        w_mid = np.sin(np.pi * u) ** 2
        env = np.sin(np.pi * u) ** 1.4
        return ((low * (1.0 - 0.5 * w_mid) + mid * w_mid) * env * 0.65).astype(np.float32)

    if kind in ("zoom_riser", "riser"):
        dur = 0.85
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        u = t / dur
        f = 110.0 * np.exp(u * 2.1)
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (u ** 1.5)
        air = butter_filter(rng.standard_normal(len(t)), "bandpass", (400.0, 3200.0), order=2) * (u ** 2.0)
        fade_out = np.where(t > dur - 0.05, (dur - t) / 0.05, 1.0)
        return ((tone * 0.35 + air * 0.45) * fade_out * 0.6).astype(np.float32)

    if kind in ("gunshot", "rifle_crack", "shot"):
        dur = 0.65
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        crack = butter_filter(n, "bandpass", (900.0, 5500.0), order=2) * np.exp(-t * 36.0)
        punch = np.sin(2 * np.pi * np.cumsum(160.0 * np.exp(-t * 24.0) + 45.0) / SR) * np.exp(-t * 18.0)
        tail = butter_filter(n, "lowpass", 1200.0, order=2) * np.exp(-t * 6.5) * 0.45
        sig = np.tanh((crack * 1.4 + punch * 1.1 + tail) * 1.4) * 0.85
        return sig.astype(np.float32)

    if kind in ("cannon_boom", "explosion", "boom"):
        dur = 1.25
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        sub_f = 95.0 * np.exp(-t * 6.0) + 34.0
        sub = np.sin(2 * np.pi * np.cumsum(sub_f) / SR) * np.exp(-t * 3.4)
        rumble = butter_filter(n, "lowpass", 420.0, order=2) * np.exp(-t * 2.8)
        blast = butter_filter(n, "bandpass", (350.0, 2200.0), order=2) * np.exp(-t * 14.0)
        attack = np.minimum(1.0, t / 0.008)
        sig = np.tanh((sub * 0.9 + rumble * 1.1 + blast * 0.6) * attack * 1.3) * 0.88
        return sig.astype(np.float32)

    if kind in ("shatter", "wood_break", "crack"):
        dur = 0.52
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = np.zeros_like(t)
        for offset, amp, freq in [(0.0, 1.0, 1400.0), (0.04, 0.75, 2200.0), (0.09, 0.55, 1800.0), (0.16, 0.4, 2600.0)]:
            mask = t >= offset
            lt = t[mask] - offset
            n = rng.standard_normal(len(lt))
            shard = butter_filter(n, "bandpass", (freq * 0.6, freq * 1.8), order=2) * np.exp(-lt * 26.0)
            sig[mask] += shard * amp
        thump = np.sin(2 * np.pi * 110.0 * t) * np.exp(-t * 22.0) * 0.5
        return np.tanh((sig * 0.9 + thump) * 1.2).astype(np.float32) * 0.8

    if kind in ("bullet_whiz", "whiz"):
        dur = 0.55
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        u = t / dur
        f = 2600.0 * np.exp(-u * 1.65) + 420.0
        whistle = np.sin(2 * np.pi * np.cumsum(f) / SR) * (np.sin(np.pi * u) ** 1.5)
        air = butter_filter(rng.standard_normal(len(t)), "bandpass", (600.0, 3600.0), order=2) * (np.sin(np.pi * u) ** 1.2)
        return ((whistle * 0.35 + air * 0.55) * 0.75).astype(np.float32)

    if kind in ("chop", "saw", "thud"):
        dur = 0.22
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        wood = np.sin(2 * np.pi * (240.0 * np.exp(-t * 20.0) + 90.0) * t) * np.exp(-t * 24.0)
        bite = butter_filter(rng.standard_normal(len(t)), "bandpass", (800.0, 3000.0), order=2) * np.exp(-t * 38.0)
        return ((wood * 0.65 + bite * 0.45) * 0.75).astype(np.float32)

    if kind in ("electric_spark", "zap"):
        dur = 0.42
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        buzz = signal.sawtooth(2 * np.pi * (120.0 + 40.0 * np.sin(2 * np.pi * 26.0 * t)) * t)
        crackle = butter_filter(rng.standard_normal(len(t)), "highpass", 2400.0, order=2)
        gate = (rng.random(len(t)) > 0.72).astype(np.float32)
        env = np.sin(np.pi * (t / dur)) ** 0.7
        return ((buzz * 0.18 + crackle * gate * 0.65) * env * 0.65).astype(np.float32)

    if kind in ("steam_hiss", "hiss"):
        dur = 0.48
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = butter_filter(rng.standard_normal(len(t)), "bandpass", (1800.0, 7500.0), order=2)
        env = np.minimum(1.0, t / 0.03) * np.exp(-t * 5.2)
        return (noise * env * 0.55).astype(np.float32)

    # Default fallback: clean UI pop
    return synth_sfx("pop", rng)


def synth_tension_music(duration: float, bpm: float = 120.0) -> np.ndarray:
    """Synthesize a clean 120 BPM F-major/D-minor storytelling underscore bed (stereo)."""
    n_samples = int(np.ceil(duration * SR))
    t = np.arange(n_samples, dtype=np.float64) / SR
    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 2.0  # 8th notes at 120 BPM = 0.25s

    # 4-bar chord progression in D minor / F major (F - C - Dm - Bb)
    chords = [
        (174.61, [349.23, 440.00, 523.25, 440.00]),  # F4
        (130.81, [329.63, 392.00, 523.25, 392.00]),  # C4
        (146.83, [293.66, 349.23, 440.00, 349.23]),  # Dm
        (116.54, [293.66, 349.23, 466.16, 349.23]),  # Bb
    ]

    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)

    total_steps = int(np.ceil(duration / step_sec))
    for s in range(total_steps):
        bar = (s // 8) % len(chords)
        bass_f, arp = chords[bar]
        note_f = arp[s % len(arp)]
        t0 = s * step_sec
        i0 = int(t0 * SR)
        if i0 >= n_samples:
            break

        # Soft muted pizzicato/marimba pluck on 8th notes
        dur_n = min(0.26, duration - t0)
        ln = int(dur_n * SR)
        if ln <= 10:
            continue
        lt = np.arange(ln, dtype=np.float64) / SR
        pluck = (
            0.65 * np.sin(2 * np.pi * note_f * lt)
            + 0.25 * np.sin(2 * np.pi * note_f * 2.0 * lt)
        ) * np.exp(-lt * 11.0) * np.minimum(1.0, lt / 0.006)
        pan = 0.5 + 0.25 * np.sin(s * 0.9)
        left[i0:i0 + ln] += pluck * (1.0 - pan) * 0.26
        right[i0:i0 + ln] += pluck * pan * 0.26

        # Warm sub-bass pulse on beat 1 & 3 of every bar
        if s % 4 == 0:
            dur_b = min(beat_sec * 1.8, duration - t0)
            lb = int(dur_b * SR)
            bt = np.arange(lb, dtype=np.float64) / SR
            bass = np.sin(2 * np.pi * (bass_f * 0.5) * bt) * np.exp(-bt * 2.2) * np.minimum(1.0, bt / 0.015)
            left[i0:i0 + lb] += bass * 0.22
            right[i0:i0 + lb] += bass * 0.22

        # Subtle rhythmic tick on off-beats
        if s % 2 == 1:
            tick_len = min(int(0.03 * SR), n_samples - i0)
            tt = np.arange(tick_len, dtype=np.float64) / SR
            tick = np.sin(2 * np.pi * 1100.0 * tt) * np.exp(-tt * 120.0) * 0.035
            left[i0:i0 + tick_len] += tick
            right[i0:i0 + tick_len] += tick

    # Gentle warm pad glued underneath
    bar_idx = ((t / (beat_sec * 4.0)).astype(int)) % len(chords)
    pad_f = np.array([chords[b][0] * 2.0 for b in bar_idx])
    pad = np.sin(2 * np.pi * np.cumsum(pad_f) / SR) * 0.08
    left += pad
    right += pad

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    # Fade in & out smoothly
    fade_n = min(int(0.8 * SR), n_samples // 4)
    if fade_n > 0:
        ramp = np.linspace(0.0, 1.0, fade_n, dtype=np.float32)[:, None]
        stereo[:fade_n] *= ramp
        stereo[-fade_n:] *= ramp[::-1]
    return stereo


def compute_ducking_envelope(vocals: np.ndarray, floor: float = 0.22) -> np.ndarray:
    """Compute smooth sidechain-style gain curve for BGM from vocal activity."""
    mono = np.mean(np.abs(vocals), axis=1)
    # 150ms moving RMS window
    win = int(0.15 * SR)
    kernel = np.ones(win, dtype=np.float32) / win
    env = np.convolve(mono, kernel, mode="same")
    # Map speech presence (>0.015) smoothly down to floor
    speech_amt = np.clip((env - 0.012) / 0.04, 0.0, 1.0)
    target_gain = 1.0 - (1.0 - floor) * speech_amt
    # Smooth release
    b, a = signal.butter(1, 3.0 / (SR * 0.5), btype="low")
    return np.clip(signal.lfilter(b, a, target_gain), floor, 1.0).astype(np.float32)[:, None]


def mix_audio(
    narration_path: str,
    storyboard_path: str,
    out_wav: str,
    music_gain: float = 0.24,
    sfx_gain: float = 0.72,
    bpm: float = 120.0,
) -> dict[str, Any]:
    """Build final stereo audio mix from narration + storyboard SFX events + procedural BGM."""
    vocals = decode_audio_stereo(narration_path, sample_rate=SR)
    # Clean sub-75Hz vocal rumble and normalize vocal RMS to comfortable broadcast level
    vocals[:, 0] = butter_filter(vocals[:, 0], "highpass", 75.0, order=2)
    vocals[:, 1] = butter_filter(vocals[:, 1], "highpass", 75.0, order=2)
    v_rms = float(np.sqrt(np.mean(vocals ** 2))) + 1e-9
    vocals = vocals * (0.14 / v_rms)
    vocals = np.tanh(vocals * 1.05) * 0.92

    storyboard = json.loads(Path(storyboard_path).read_text(encoding="utf-8"))
    duration = max(len(vocals) / SR, float(storyboard.get("duration", len(vocals) / SR)))
    n_samples = int(np.ceil(duration * SR))

    if len(vocals) < n_samples:
        pad = np.zeros((n_samples - len(vocals), 2), dtype=np.float32)
        vocals = np.vstack([vocals, pad])
    else:
        vocals = vocals[:n_samples]

    # Collect SFX events from storyboard (shot-level SFX + global SFX)
    sfx_events: list[dict[str, Any]] = list(storyboard.get("sfx_events", []))
    for shot in storyboard.get("shots", []):
        for ev in shot.get("sfx", []):
            sfx_events.append(ev)

    rng = np.random.default_rng(42)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float32)
    placed_count = 0
    for ev in sfx_events:
        kind = ev.get("kind", "pop")
        t_at = float(ev.get("at", 0.0))
        gain = float(ev.get("gain", 1.0)) * sfx_gain
        pan = float(np.clip(ev.get("pan", 0.0), -0.8, 0.8))  # -1 left .. +1 right
        wave_mono = synth_sfx(kind, rng) * gain
        i0 = int(t_at * SR)
        if i0 < 0 or i0 >= n_samples:
            continue
        i1 = min(n_samples, i0 + len(wave_mono))
        seg = wave_mono[: i1 - i0]
        g_l = np.sqrt(0.5 * (1.0 - pan))
        g_r = np.sqrt(0.5 * (1.0 + pan))
        sfx_bus[i0:i1, 0] += seg * g_l
        sfx_bus[i0:i1, 1] += seg * g_r
        placed_count += 1

    # Synthesize 120 BPM storytelling music bed and duck under vocals
    music = synth_tension_music(duration, bpm=bpm) * music_gain
    duck = compute_ducking_envelope(vocals, floor=0.25)
    music_ducked = music * duck

    # Mix & soft-limit master bus to ~-1.5 dBFS ceiling
    master = vocals + sfx_bus + music_ducked
    peak = float(np.max(np.abs(master))) + 1e-9
    if peak > 0.85:
        master = np.tanh(master / peak * 1.15) * 0.85

    write_wav_stereo(out_wav, master, sample_rate=SR)
    return {"duration": round(duration, 3), "sfx_placed": placed_count, "out_wav": out_wav}


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate SFX + ducked BGM audio mix.")
    parser.add_argument("--audio", required=True, help="Narration audio file.")
    parser.add_argument("--storyboard", required=True, help="Storyboard JSON with SFX events.")
    parser.add_argument("--out", required=True, help="Output stereo WAV path.")
    parser.add_argument("--music-gain", type=float, default=0.24, help="Music bed level (default 0.24).")
    parser.add_argument("--sfx-gain", type=float, default=0.72, help="SFX level (default 0.72).")
    parser.add_argument("--bpm", type=float, default=120.0, help="Underscore BPM (default 120).")
    args = parser.parse_args()

    info = mix_audio(
        args.audio,
        args.storyboard,
        args.out,
        music_gain=args.music_gain,
        sfx_gain=args.sfx_gain,
        bpm=args.bpm,
    )
    print(f"Mixed {info['duration']}s stereo WAV with {info['sfx_placed']} SFX hits -> {info['out_wav']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
