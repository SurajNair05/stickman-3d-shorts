#!/usr/bin/env python3
"""3-layer audio mixer: -14 LUFS compressed VO + 4-stage dynamic music bed + synced foley SFX."""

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


def decode_vo_normalized(audio_path: str, sample_rate: int = SR) -> np.ndarray:
    """Decode VO with high-pass, gentle compression, and -14 LUFS loudness normalization."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,loudnorm=I=-14:TP=-1.5:LRA=6",
        "-ac", "2", "-ar", str(sample_rate),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0 or not proc.stdout:
        stderr = proc.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffmpeg VO normalization failed for '{audio_path}': {stderr}")
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    return pcm.reshape(-1, 2)


def write_wav_stereo(path: str, audio: np.ndarray, sample_rate: int = SR) -> None:
    clipped = np.clip(audio, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm.tobytes())


def butter_filter(x: np.ndarray, btype: str, cutoff: float | tuple[float, float], order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    if isinstance(cutoff, tuple):
        wn = (max(20.0, cutoff[0]) / nyq, min(nyq * 0.95, cutoff[1]) / nyq)
    else:
        wn = min(nyq * 0.95, max(20.0, cutoff)) / nyq
    b, a = signal.butter(order, wn, btype=btype)
    return signal.lfilter(b, a, x)


def synth_sfx(kind: str, rng: np.random.Generator) -> np.ndarray:
    kind = kind.lower().strip()

    if kind == "pop":
        dur = 0.085
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 920.0 * np.exp(-t * 28.0) + 220.0
        env = np.exp(-t * 42.0) * np.minimum(1.0, t / 0.003)
        return (np.sin(2.0 * np.pi * np.cumsum(f) / SR) * env * 0.65).astype(np.float32)

    if kind in ("click", "cut_tick"):
        dur = 0.045
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        tick = butter_filter(rng.standard_normal(len(t)), "bandpass", (1400.0, 4200.0), order=2)
        body = np.sin(2 * np.pi * 1650.0 * t) * np.exp(-t * 140.0)
        return ((tick * 0.5 + body * 0.5) * np.exp(-t * 95.0) * 0.58).astype(np.float32)

    if kind == "ding":
        dur = 0.70
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = (
            0.55 * np.sin(2 * np.pi * 698.46 * t) * np.exp(-t * 5.5)
            + 0.28 * np.sin(2 * np.pi * 1396.9 * t) * np.exp(-t * 8.5)
            + 0.15 * np.sin(2 * np.pi * 2095.4 * t) * np.exp(-t * 12.0)
        )
        return (sig * np.minimum(1.0, t / 0.004) * 0.48).astype(np.float32)

    if kind in ("whoosh", "swipe", "whoosh_fast"):
        dur = 0.24 if kind == "whoosh_fast" else 0.36
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.standard_normal(len(t))
        low = butter_filter(noise, "bandpass", (240.0, 950.0), order=2)
        mid = butter_filter(noise, "bandpass", (800.0, 3100.0), order=2)
        u = t / dur
        w_mid = np.sin(np.pi * u) ** 2
        return ((low * (1.0 - 0.5 * w_mid) + mid * w_mid) * (np.sin(np.pi * u) ** 1.4) * 0.65).astype(np.float32)

    if kind in ("zoom_riser", "riser"):
        dur = 0.80
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        u = t / dur
        f = 110.0 * np.exp(u * 2.1)
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (u ** 1.5)
        air = butter_filter(rng.standard_normal(len(t)), "bandpass", (400.0, 3200.0), order=2) * (u ** 2.0)
        fade_out = np.where(t > dur - 0.05, (dur - t) / 0.05, 1.0)
        return ((tone * 0.35 + air * 0.45) * fade_out * 0.60).astype(np.float32)

    if kind in ("gunshot", "rifle_crack", "shot"):
        dur = 0.65
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        crack = butter_filter(n, "bandpass", (900.0, 5500.0), order=2) * np.exp(-t * 36.0)
        punch = np.sin(2 * np.pi * np.cumsum(160.0 * np.exp(-t * 24.0) + 45.0) / SR) * np.exp(-t * 18.0)
        tail = butter_filter(n, "lowpass", 1200.0, order=2) * np.exp(-t * 6.5) * 0.45
        return np.tanh((crack * 1.4 + punch * 1.1 + tail) * 1.4).astype(np.float32) * 0.85

    if kind in ("cannon_boom", "explosion", "boom"):
        dur = 1.25
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        sub = np.sin(2 * np.pi * np.cumsum(95.0 * np.exp(-t * 6.0) + 34.0) / SR) * np.exp(-t * 3.4)
        rumble = butter_filter(n, "lowpass", 420.0, order=2) * np.exp(-t * 2.8)
        blast = butter_filter(n, "bandpass", (350.0, 2200.0), order=2) * np.exp(-t * 14.0)
        return np.tanh((sub * 0.9 + rumble * 1.1 + blast * 0.6) * np.minimum(1.0, t / 0.008) * 1.3).astype(np.float32) * 0.88

    if kind in ("shatter", "wood_break", "crack"):
        dur = 0.52
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = np.zeros_like(t)
        for offset, amp, freq in [(0.0, 1.0, 1400.0), (0.04, 0.75, 2200.0), (0.09, 0.55, 1800.0), (0.16, 0.4, 2600.0)]:
            mask = t >= offset
            lt = t[mask] - offset
            shard = butter_filter(rng.standard_normal(len(lt)), "bandpass", (freq * 0.6, freq * 1.8), order=2) * np.exp(-lt * 26.0)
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

    if kind in ("footstep", "step"):
        dur = 0.14
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        thump = np.sin(2 * np.pi * (145.0 * np.exp(-t * 25.0) + 55.0) * t) * np.exp(-t * 32.0)
        scuff = butter_filter(rng.standard_normal(len(t)), "bandpass", (500.0, 1800.0), order=2) * np.exp(-t * 45.0)
        return ((thump * 0.6 + scuff * 0.35) * 0.55).astype(np.float32)

    if kind in ("mech_slide", "door_slide"):
        dur = 0.45
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        scrape = butter_filter(rng.standard_normal(len(t)), "bandpass", (320.0, 1600.0), order=2)
        mod = 0.6 + 0.4 * np.sin(2 * np.pi * 18.0 * t)
        env = np.sin(np.pi * t / dur) ** 0.8
        return (scrape * mod * env * 0.52).astype(np.float32)

    if kind in ("boing_gag", "boing"):
        dur = 0.48
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 240.0 + 180.0 * np.sin(2 * np.pi * 14.0 * t) * np.exp(-t * 4.0)
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.0) * 0.58).astype(np.float32)

    if kind in ("electric_spark", "zap"):
        dur = 0.42
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        buzz = signal.sawtooth(2 * np.pi * (120.0 + 40.0 * np.sin(2 * np.pi * 26.0 * t)) * t)
        crackle = butter_filter(rng.standard_normal(len(t)), "highpass", 2400.0, order=2)
        gate = (rng.random(len(t)) > 0.72).astype(np.float32)
        return ((buzz * 0.18 + crackle * gate * 0.65) * (np.sin(np.pi * (t / dur)) ** 0.7) * 0.65).astype(np.float32)

    if kind in ("steam_hiss", "hiss"):
        dur = 0.48
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = butter_filter(rng.standard_normal(len(t)), "bandpass", (1800.0, 7500.0), order=2)
        return (noise * np.minimum(1.0, t / 0.03) * np.exp(-t * 5.2) * 0.55).astype(np.float32)

    if kind == "siren_chirp":
        dur = 0.52
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 720.0 + 420.0 * np.sin(2 * np.pi * 3.8 * t)
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1.0, t / 0.02) * np.minimum(1.0, (dur - t) / 0.06) * 0.24).astype(np.float32)

    if kind == "car_crash":
        dur = 1.05
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        screech = np.sin(2 * np.pi * 1950.0 * t) * np.where(t < 0.22, np.minimum(1.0, t / 0.04), 0.0) * 0.22
        lt = np.maximum(0.0, t - 0.18)
        hit = np.where(t >= 0.18, np.sin(2 * np.pi * np.cumsum(140.0 * np.exp(-lt * 10.0) + 42.0) / SR) * np.exp(-lt * 5.0), 0.0)
        crunch = np.where(t >= 0.18, butter_filter(n, "bandpass", (400.0, 4800.0), order=2) * np.exp(-lt * 6.5), 0.0)
        return np.tanh((screech + hit * 1.1 + crunch * 1.2) * 1.3).astype(np.float32) * 0.85

    if kind == "flashlight_click":
        dur = 0.07
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        c1 = butter_filter(rng.standard_normal(len(t)), "bandpass", (2200.0, 5800.0), order=2) * np.exp(-t * 150.0)
        c2 = np.where(t >= 0.025, butter_filter(rng.standard_normal(len(t)), "bandpass", (2600.0, 6200.0), order=2) * np.exp(-np.maximum(0.0, t - 0.025) * 180.0), 0.0)
        return ((c1 + c2 * 0.8) * 0.75).astype(np.float32)

    if kind == "spooky_chord":
        dur = 1.10
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = (
            0.45 * np.sin(2 * np.pi * 146.83 * t)
            + 0.35 * np.sin(2 * np.pi * 207.65 * t)
            + 0.25 * np.sin(2 * np.pi * 293.66 * t)
            + 0.18 * np.sin(2 * np.pi * 415.30 * t)
        )
        return (sig * np.minimum(1.0, t / 0.04) * np.exp(-t * 2.2) * 0.42).astype(np.float32)

    return synth_sfx("pop", rng)


def get_music_stage(t: float, shots: list[dict[str, Any]], total_dur: float) -> str:
    """Resolve dynamic music stage ('setup' | 'conflict' | 'climax' | 'reveal') at time t."""
    for s in shots:
        if s["start"] <= t < s["end"] and s.get("music_mood"):
            return str(s["music_mood"]).lower()
    u = t / max(1.0, total_dur)
    if u < 0.25:
        return "setup"
    if u < 0.58:
        return "conflict"
    if u < 0.82:
        return "climax"
    return "reveal"


def synth_dynamic_music(duration: float, shots: list[dict[str, Any]], bpm: float = 120.0) -> np.ndarray:
    """Synthesize a 4-stage evolving underscore bed across setup -> conflict -> climax -> reveal."""
    n_samples = int(np.ceil(duration * SR))
    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 4.0  # 16th-note resolution for dynamic rhythms

    palettes = {
        "setup": [
            (174.61, [349.23, 440.00, 523.25, 440.00]),
            (130.81, [329.63, 392.00, 523.25, 392.00]),
        ],
        "conflict": [
            (146.83, [293.66, 349.23, 415.30, 349.23]),
            (130.81, [261.63, 311.13, 392.00, 311.13]),
        ],
        "climax": [
            (146.83, [293.66, 440.00, 587.33, 440.00]),
            (116.54, [233.08, 349.23, 466.16, 349.23]),
        ],
        "reveal": [
            (174.61, [349.23, 440.00, 523.25, 698.46]),
            (196.00, [392.00, 493.88, 587.33, 783.99]),
        ],
    }

    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)
    total_steps = int(np.ceil(duration / step_sec))

    for s in range(total_steps):
        t0 = s * step_sec
        i0 = int(t0 * SR)
        if i0 >= n_samples:
            break
        stage = get_music_stage(t0, shots, duration)
        chords = palettes.get(stage, palettes["setup"])
        bar = (s // 16) % len(chords)
        bass_f, arp = chords[bar]

        # Instrumentation density changes by stage
        play_arp = (s % 2 == 0) if stage in ("setup", "reveal") else True
        if play_arp and (stage != "climax" or s % 1 == 0):
            note_f = arp[(s // (2 if stage in ("setup", "reveal") else 1)) % len(arp)]
            dur_n = min(0.24, duration - t0)
            ln = int(dur_n * SR)
            if ln > 10:
                lt = np.arange(ln, dtype=np.float64) / SR
                decay = 14.0 if stage == "climax" else 10.5
                bright = 0.35 if stage in ("conflict", "climax") else 0.18
                pluck = (
                    0.65 * np.sin(2 * np.pi * note_f * lt)
                    + bright * np.sin(2 * np.pi * note_f * 2.0 * lt)
                ) * np.exp(-lt * decay) * np.minimum(1.0, lt / 0.005)
                amp = 0.28 if stage in ("climax", "conflict") else 0.21
                pan = 0.5 + 0.24 * np.sin(s * 0.7)
                left[i0 : i0 + ln] += pluck * (1.0 - pan) * amp
                right[i0 : i0 + ln] += pluck * pan * amp

        # Bass drive: gentle on setup/reveal, driving 8ths on conflict/climax
        bass_hit = (s % 8 == 0) if stage in ("setup", "reveal") else (s % 4 == 0)
        if bass_hit:
            dur_b = min(beat_sec * (1.6 if stage in ("setup", "reveal") else 0.9), duration - t0)
            lb = int(dur_b * SR)
            bt = np.arange(lb, dtype=np.float64) / SR
            bass = (
                np.sin(2 * np.pi * (bass_f * 0.5) * bt)
                + (0.25 if stage == "climax" else 0.08) * np.sin(2 * np.pi * bass_f * bt)
            ) * np.exp(-bt * (2.2 if stage == "setup" else 3.8)) * np.minimum(1.0, bt / 0.012)
            b_amp = 0.30 if stage in ("conflict", "climax") else 0.18
            left[i0 : i0 + lb] += bass * b_amp
            right[i0 : i0 + lb] += bass * b_amp

        # Percussion pulse in conflict & climax
        if stage in ("conflict", "climax") and s % 2 == 1:
            t_len = min(int(0.035 * SR), n_samples - i0)
            tt = np.arange(t_len, dtype=np.float64) / SR
            tick = np.sin(2 * np.pi * (1450.0 if stage == "climax" else 1050.0) * tt) * np.exp(-tt * 110.0)
            p_amp = 0.075 if stage == "climax" else 0.045
            left[i0 : i0 + t_len] += tick * p_amp
            right[i0 : i0 + t_len] += tick * p_amp

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    fade_n = min(int(0.6 * SR), n_samples // 4)
    if fade_n > 0:
        ramp = np.linspace(0.0, 1.0, fade_n, dtype=np.float32)[:, None]
        stereo[:fade_n] *= ramp
        stereo[-fade_n:] *= ramp[::-1]
    return stereo


def compute_ducking_envelope(vocals: np.ndarray, floor: float = 0.22) -> np.ndarray:
    """Sidechain-style gain curve keeping music -18 to -22 dB beneath active VO."""
    mono = np.mean(np.abs(vocals), axis=1)
    win = int(0.14 * SR)
    env = np.convolve(mono, np.ones(win, dtype=np.float32) / win, mode="same")
    speech_amt = np.clip((env - 0.012) / 0.04, 0.0, 1.0)
    target_gain = 1.0 - (1.0 - floor) * speech_amt
    b, a = signal.butter(1, 3.2 / (SR * 0.5), btype="low")
    return np.clip(signal.lfilter(b, a, target_gain), floor, 1.0).astype(np.float32)[:, None]


def mix_audio(
    narration_path: str,
    storyboard_path: str,
    out_wav: str,
    music_gain: float = 0.22,
    sfx_gain: float = 0.72,
    bpm: float = 120.0,
) -> dict[str, Any]:
    vocals = decode_vo_normalized(narration_path, sample_rate=SR)
    storyboard = json.loads(Path(storyboard_path).read_text(encoding="utf-8"))
    shots = storyboard.get("shots", [])
    last_shot_end = max((float(s.get("end", 0.0)) for s in shots), default=0.0)
    # End-frame padding guardrail
    duration = max(len(vocals) / SR + 0.55, float(storyboard.get("duration", 0.0)), last_shot_end)
    n_samples = int(np.ceil(duration * SR))

    if len(vocals) < n_samples:
        vocals = np.vstack([vocals, np.zeros((n_samples - len(vocals), 2), dtype=np.float32)])
    else:
        vocals = vocals[:n_samples]

    sfx_events: list[dict[str, Any]] = list(storyboard.get("sfx_events", []))
    for shot in shots:
        for ev in shot.get("sfx", []):
            sfx_events.append(ev)

    rng = np.random.default_rng(42)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float32)
    placed_count = 0
    for ev in sfx_events:
        kind = ev.get("kind", "pop")
        t_at = float(ev.get("at", 0.0))
        gain = float(ev.get("gain", 1.0)) * sfx_gain
        pan = float(np.clip(ev.get("pan", 0.0), -0.8, 0.8))
        wave_mono = synth_sfx(kind, rng) * gain
        i0 = int(t_at * SR)
        if i0 < 0 or i0 >= n_samples:
            continue
        i1 = min(n_samples, i0 + len(wave_mono))
        seg = wave_mono[: i1 - i0]
        sfx_bus[i0:i1, 0] += seg * np.sqrt(0.5 * (1.0 - pan))
        sfx_bus[i0:i1, 1] += seg * np.sqrt(0.5 * (1.0 + pan))
        placed_count += 1

    music = synth_dynamic_music(duration, shots, bpm=bpm) * music_gain
    duck = compute_ducking_envelope(vocals, floor=0.22)
    master = vocals + sfx_bus + (music * duck)

    peak = float(np.max(np.abs(master))) + 1e-9
    if peak > 0.89:
        master = np.tanh(master / peak * 1.10) * 0.88

    write_wav_stereo(out_wav, master, sample_rate=SR)
    return {"duration": round(duration, 3), "sfx_placed": placed_count, "out_wav": out_wav}


def main() -> int:
    parser = argparse.ArgumentParser(description="Mix -14 LUFS VO + dynamic music + synced foley SFX.")
    parser.add_argument("--audio", required=True, help="Narration audio file (prefer vo_paced.wav).")
    parser.add_argument("--storyboard", required=True, help="Storyboard JSON with SFX and music_mood.")
    parser.add_argument("--out", required=True, help="Output stereo WAV path.")
    parser.add_argument("--music-gain", type=float, default=0.22, help="Base music level (default 0.22).")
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
