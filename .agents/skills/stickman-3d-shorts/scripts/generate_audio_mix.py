#!/usr/bin/env python3
"""Hybrid 3-layer audio mixer:
1. Untouched user Gemini TTS VO (-14 LUFS centered & crisp)
2. Local CC0 Foley WAV library with organic pitch/gain variation (filtered procedural fallback, zero raw sine beeps)
3. 4-stage evolving dynamic music bed (Setup -> Tension -> Pre-Climax Drop -> Climax -> Reveal & 0.6s Outro Lift)
   smoothly ducked -18 to -22 dB under speech.
"""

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
SFX_ASSET_DIR = Path(__file__).resolve().parent.parent / "assets" / "sfx"

# Maps storyboard sfx[].kind -> local CC0 Foley WAV filename prefixes in assets/sfx/
SFX_FILE_PREFIXES: dict[str, list[str]] = {
    "whoosh": ["whoosh_0"],
    "whoosh_fast": ["whoosh_fast_0"],
    "swipe": ["whoosh_fast_0", "whoosh_0"],
    "pop": ["pop_0"],
    "thud": ["thud_0"],
    "impact": ["thud_0", "slam_0"],
    "chop": ["thud_0"],
    "saw": ["thud_0"],
    "shatter": ["car_crash_0", "thud_0"],
    "wood_break": ["thud_0"],
    "crack": ["thud_0", "click_0"],
    "slam": ["slam_0"],
    "cannon_boom": ["slam_0"],
    "explosion": ["slam_0"],
    "boom": ["slam_0"],
    "gunshot": ["slam_0"],
    "rifle_crack": ["slam_0"],
    "shot": ["slam_0"],
    "car_crash": ["car_crash_0", "slam_0"],
    "footstep": ["footstep_0"],
    "step": ["footstep_0"],
    "click": ["click_0"],
    "cut_tick": ["click_0", "pop_0"],
    "flashlight_click": ["flashlight_click_0", "click_0"],
    "mech_slide": ["mech_slide_0"],
    "door_slide": ["mech_slide_0"],
    "zoom_riser": ["riser_0"],
    "riser": ["riser_0"],
    "spooky_chord": ["spooky_drop_0"],
    "sub_drop": ["spooky_drop_0"],
    "boing_gag": ["boing_0"],
    "boing": ["boing_0"],
    "ding": ["ding_0"],
    "electric_spark": ["electric_spark_0"],
    "zap": ["electric_spark_0"],
    "steam_hiss": ["steam_hiss_0"],
    "hiss": ["steam_hiss_0"],
}


def decode_vo_normalized(audio_path: str, sample_rate: int = SR) -> tuple[np.ndarray, float]:
    """Decode raw Gemini TTS VO intact (never splicing/altering words) and normalize to -14 LUFS stereo center."""
    probe = subprocess.run(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", audio_path,
        ],
        capture_output=True, text=True, check=False,
    )
    raw_dur = float(probe.stdout.strip() or 0.0) if probe.returncode == 0 else 0.0

    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=2.6:attack=6:release=70,loudnorm=I=-14:TP=-1.5:LRA=6",
        "-ac", "2", "-ar", str(sample_rate),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0 or not proc.stdout:
        stderr = proc.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffmpeg VO normalization failed for '{audio_path}': {stderr}")
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    stereo = pcm.reshape(-1, 2)
    return stereo, (raw_dur if raw_dur > 0 else len(stereo) / sample_rate)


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


def load_wav_mono(path: Path, target_sr: int = SR) -> np.ndarray:
    """Decode 16/24/32-bit PCM WAV cleanly into float32 [-1, 1] mono array at target_sr."""
    with wave.open(str(path), "rb") as w:
        n_ch = w.getnchannels()
        sw = w.getsampwidth()
        fr = w.getframerate()
        raw = w.readframes(w.getnframes())

    if sw == 2:
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        u32 = (b[:, 0].astype(np.uint32) | (b[:, 1].astype(np.uint32) << 8) | (b[:, 2].astype(np.uint32) << 16))
        s32 = np.where(u32 & 0x800000, u32 | 0xFF000000, u32).astype(np.uint32).view(np.int32)
        data = s32.astype(np.float32) / 8388608.0
    elif sw == 4:
        data = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError(f"Unsupported sample width {sw} in {path}")

    if n_ch > 1:
        data = data.reshape(-1, n_ch).mean(axis=1)

    if fr != target_sr and len(data) > 0:
        n_out = max(1, int(round(len(data) * (target_sr / fr))))
        xp = np.linspace(0.0, 1.0, len(data), endpoint=False)
        x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
        data = np.interp(x_new, xp, data).astype(np.float32)

    # Trim dead silence ends and normalize sample consistently to -2 dB
    nz = np.where(np.abs(data) > 0.0025)[0]
    if len(nz) > 0:
        i0 = max(0, int(nz[0]) - int(0.004 * target_sr))
        i1 = min(len(data), int(nz[-1]) + int(0.015 * target_sr))
        data = data[i0:i1]
    pk = float(np.max(np.abs(data))) if len(data) else 1.0
    if pk > 1e-6:
        data = (data / pk * 0.78).astype(np.float32)
    return data


def build_sfx_library() -> dict[str, list[np.ndarray]]:
    """Preload all CC0 Foley .wav files from assets/sfx/ grouped by filename prefix."""
    cache: dict[str, list[np.ndarray]] = {}
    if not SFX_ASSET_DIR.exists():
        return cache
    wavs = sorted(SFX_ASSET_DIR.glob("*.wav"))
    if not wavs:
        return cache

    loaded: dict[str, np.ndarray] = {}
    for p in wavs:
        try:
            loaded[p.name] = load_wav_mono(p, SR)
        except Exception:
            continue

    for kind, prefixes in SFX_FILE_PREFIXES.items():
        matches: list[np.ndarray] = []
        for pref in prefixes:
            for name, arr in loaded.items():
                if name.startswith(pref):
                    matches.append(arr)
        if matches:
            cache[kind] = matches
    return cache


def apply_organic_variation(wave_mono: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Apply subtle pitch/rate variation (+/-5%) and gain variation (+/-1.5 dB) per trigger."""
    if len(wave_mono) < 64:
        return wave_mono
    rate = float(rng.uniform(0.95, 1.05))
    n_out = max(32, int(round(len(wave_mono) / rate)))
    xp = np.linspace(0.0, 1.0, len(wave_mono), endpoint=False)
    x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
    shifted = np.interp(x_new, xp, wave_mono).astype(np.float32)
    gain_jit = float(rng.uniform(0.84, 1.18))
    return shifted * gain_jit


def synth_sfx_fallback(kind: str, rng: np.random.Generator) -> np.ndarray:
    """Filtered/layered Foley synthesis fallback when no local .wav sample matches (zero raw sine beeps)."""
    kind = kind.lower().strip()

    if kind in ("whoosh", "swipe", "whoosh_fast"):
        dur = 0.24 if kind == "whoosh_fast" else 0.36
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.standard_normal(len(t))
        low = butter_filter(noise, "bandpass", (220.0, 920.0), order=2)
        mid = butter_filter(noise, "bandpass", (780.0, 2900.0), order=2)
        u = t / dur
        w_mid = np.sin(np.pi * u) ** 2
        return ((low * (1.0 - 0.45 * w_mid) + mid * w_mid) * (np.sin(np.pi * u) ** 1.4) * 0.62).astype(np.float32)

    if kind in ("chop", "saw", "thud", "impact", "footstep", "step"):
        dur = 0.16 if kind in ("footstep", "step") else 0.24
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        n = rng.standard_normal(len(t))
        thump = butter_filter(n, "lowpass", 180.0, order=2) * np.exp(-t * 24.0) * 1.4
        crack = butter_filter(n, "bandpass", (650.0, 2800.0), order=2) * np.exp(-t * 42.0) * 0.9
        body = np.sin(2.0 * np.pi * np.cumsum(145.0 * np.exp(-t * 22.0) + 52.0) / SR) * np.exp(-t * 28.0) * 0.6
        return np.tanh((thump + crack + body) * 1.2).astype(np.float32) * 0.68

    if kind in ("siren_chirp", "bullet_whiz", "whiz"):
        dur = 0.46
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        u = t / dur
        air = butter_filter(rng.standard_normal(len(t)), "bandpass", (550.0, 2400.0), order=2)
        harm = butter_filter(signal.sawtooth(2 * np.pi * (680.0 + 360.0 * np.sin(2 * np.pi * 3.5 * t)) * t), "bandpass", (420.0, 1500.0), order=2)
        env = np.minimum(1.0, t / 0.03) * np.minimum(1.0, (dur - t) / 0.08)
        return ((harm * 0.22 + air * 0.30) * env).astype(np.float32)

    # Generic warm filtered transient fallback
    dur = 0.16
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    n = rng.standard_normal(len(t))
    wood = butter_filter(n, "bandpass", (340.0, 1600.0), order=2) * np.exp(-t * 32.0)
    air = butter_filter(n, "bandpass", (1200.0, 3800.0), order=2) * np.exp(-t * 48.0)
    return np.tanh((wood * 0.9 + air * 0.6) * 1.3).astype(np.float32) * 0.60


def get_music_stage(t: float, shots: list[dict[str, Any]], total_dur: float) -> tuple[str, float | None]:
    """Return current music stage plus timestamp of climax start (for pre-climax drop breath)."""
    climax_start = None
    for s in shots:
        if str(s.get("music_mood", "")).lower() == "climax":
            climax_start = float(s.get("start", 0.0))
            break
    for s in shots:
        if float(s.get("start", 0.0)) <= t < float(s.get("end", 0.0)) and s.get("music_mood"):
            return str(s["music_mood"]).lower(), climax_start
    u = t / max(1.0, total_dur)
    if u < 0.25:
        return "setup", climax_start
    if u < 0.58:
        return "conflict", climax_start
    if u < 0.82:
        return "climax", climax_start
    return "reveal", climax_start


def synth_dynamic_music(
    duration: float,
    shots: list[dict[str, Any]],
    last_word_end: float,
    bpm: float = 120.0,
) -> np.ndarray:
    """Synthesize a rich filtered 4-stage underscore bed with a brief pre-climax drop and 0.6s outro tail lift."""
    n_samples = int(np.ceil(duration * SR))
    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 4.0  # 16th-note resolution
    rng = np.random.default_rng(1337)

    # Warm marimba/kalimba & muted pad harmonic palettes across narrative stages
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
        stage, climax_start = get_music_stage(t0, shots, duration)

        # Brief dramatic 0.28s drop/breath right before the first climax beat
        if climax_start is not None and (climax_start - 0.30) <= t0 < climax_start:
            continue

        chords = palettes.get(stage, palettes["setup"])
        bar = (s // 16) % len(chords)
        bass_f, arp = chords[bar]

        if stage == "setup":
            # Phase 1: Warm Investigative Setup Groove (syncopated sparse marimba + upright bass + brushed groove)
            if (s % 16) in (0, 3, 6, 10, 12):
                note_f = arp[((s % 16) // 3) % len(arp)]
                dur_n = min(0.30, duration - t0)
                ln = int(dur_n * SR)
                if ln > 16:
                    lt = np.arange(ln, dtype=np.float64) / SR
                    tri = 2.0 * np.abs(2.0 * ((note_f * lt) % 1.0) - 1.0) - 1.0
                    env = np.exp(-lt * 8.5) * np.minimum(1.0, lt / 0.008)
                    pluck = butter_filter((tri * 0.55 + 0.35 * np.sin(2.0 * np.pi * (note_f * 0.5) * lt)) * env, "lowpass", 1600.0, order=2)
                    pan = 0.5 + 0.22 * np.sin(s * 0.8)
                    left[i0 : i0 + ln] += pluck * (1.0 - pan) * 0.20
                    right[i0 : i0 + ln] += pluck * pan * 0.20
            if s % 8 == 0:
                dur_b = min(beat_sec * 1.4, duration - t0)
                lb = int(dur_b * SR)
                if lb > 16:
                    bt = np.arange(lb, dtype=np.float64) / SR
                    bass = butter_filter(np.sin(2 * np.pi * (bass_f * 0.5) * bt) * np.exp(-bt * 2.8) * np.minimum(1.0, bt / 0.015), "lowpass", 360.0, order=2)
                    left[i0 : i0 + lb] += bass * 0.24
                    right[i0 : i0 + lb] += bass * 0.24
            if s % 4 == 2:
                t_len = min(int(0.04 * SR), n_samples - i0)
                if t_len > 12:
                    tt = np.arange(t_len, dtype=np.float64) / SR
                    brush = butter_filter(rng.standard_normal(t_len), "bandpass", (2200.0, 5200.0), order=2) * np.exp(-tt * 75.0)
                    left[i0 : i0 + t_len] += brush * 0.04
                    right[i0 : i0 + t_len] += brush * 0.04

        elif stage in ("conflict", "climax"):
            # Phase 2: Dark Mystery / Tension Pad (sustained minor swells + deep heartbeat sub-pulse, NO pizzicato loop!)
            if s % 16 == 0:
                dur_p = min(beat_sec * 3.8, duration - t0)
                lp = int(dur_p * SR)
                if lp > 32:
                    pt = np.arange(lp, dtype=np.float64) / SR
                    swell = np.sin(np.pi * np.clip(pt / max(0.2, dur_p), 0.0, 1.0)) ** 0.7
                    det = 1.004 if stage == "climax" else 1.002
                    pad = (
                        0.38 * np.sin(2 * np.pi * bass_f * pt)
                        + 0.28 * signal.sawtooth(2 * np.pi * (arp[0] * 0.5) * pt)
                        + 0.24 * signal.sawtooth(2 * np.pi * (arp[1] * 0.5 * det) * pt)
                    )
                    cutoff = 1150.0 if stage == "climax" else 760.0
                    pad_f = butter_filter(pad * swell, "lowpass", cutoff, order=2)
                    amp_p = 0.22 if stage == "climax" else 0.17
                    left[i0 : i0 + lp] += pad_f * amp_p
                    right[i0 : i0 + lp] += pad_f * amp_p
            hb_hit = (s % 4 == 0) if stage == "climax" else (s % 8 == 0)
            if hb_hit:
                dur_h = min(0.24, duration - t0)
                lh = int(dur_h * SR)
                if lh > 16:
                    ht = np.arange(lh, dtype=np.float64) / SR
                    sub = np.sin(2 * np.pi * np.cumsum(92.0 * np.exp(-ht * 16.0) + 42.0) / SR) * np.exp(-ht * 11.0)
                    h_amp = 0.34 if stage == "climax" else 0.26
                    left[i0 : i0 + lh] += sub * h_amp
                    right[i0 : i0 + lh] += sub * h_amp

        else:
            # Phase 3: Light Comedic Reveal (jaunty bouncy major bass + warm Rhodes triad stabs!)
            if (s % 8) in (0, 3, 6):
                dur_c = min(0.32, duration - t0)
                lc = int(dur_c * SR)
                if lc > 16:
                    ct = np.arange(lc, dtype=np.float64) / SR
                    triad = (
                        0.40 * np.sin(2 * np.pi * arp[0] * ct)
                        + 0.32 * np.sin(2 * np.pi * arp[1] * ct)
                        + 0.28 * np.sin(2 * np.pi * arp[2] * ct)
                    )
                    c_env = np.exp(-ct * 7.2) * np.minimum(1.0, ct / 0.01)
                    stab = butter_filter(triad * c_env, "lowpass", 2200.0, order=2)
                    left[i0 : i0 + lc] += stab * 0.16
                    right[i0 : i0 + lc] += stab * 0.18
            if s % 4 == 0:
                b_note = bass_f * (0.75 if (s % 8 == 4) else 0.5)
                dur_b = min(beat_sec * 0.85, duration - t0)
                lb = int(dur_b * SR)
                if lb > 16:
                    bt = np.arange(lb, dtype=np.float64) / SR
                    bass = butter_filter(np.sin(2 * np.pi * b_note * bt) * np.exp(-bt * 4.5) * np.minimum(1.0, bt / 0.012), "lowpass", 420.0, order=2)
                    left[i0 : i0 + lb] += bass * 0.20
                    right[i0 : i0 + lb] += bass * 0.20

    # Outro lift + gentle resolve swell in closing tail (>= last_word_end)
    tail_i0 = min(n_samples - 1, max(0, int(last_word_end * SR)))
    tail_len = n_samples - tail_i0
    if tail_len > int(0.15 * SR):
        tt = np.arange(tail_len, dtype=np.float64) / SR
        fade = np.exp(-tt * 2.2) * np.minimum(1.0, tt / 0.04)
        sting = (
            0.35 * np.sin(2 * np.pi * 349.23 * tt)
            + 0.28 * np.sin(2 * np.pi * 440.00 * tt)
            + 0.24 * np.sin(2 * np.pi * 523.25 * tt)
            + 0.18 * np.sin(2 * np.pi * 698.46 * tt)
        )
        sting = butter_filter(sting * fade, "lowpass", 2400.0, order=2) * 0.22
        left[tail_i0:] += sting
        right[tail_i0:] += sting

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    fade_in = min(int(0.35 * SR), n_samples // 4)
    fade_out = min(int(0.35 * SR), n_samples // 4)
    if fade_in > 0:
        stereo[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)[:, None]
    if fade_out > 0:
        stereo[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)[:, None]
    return stereo


def compute_ducking_envelope(vocals: np.ndarray, last_word_end: float, floor: float = 0.20) -> np.ndarray:
    """Smooth sidechain ducking envelope: drops music -18 to -22 dB under active speech, lifts in pauses & outro tail."""
    mono = np.mean(np.abs(vocals), axis=1)
    win = int(0.14 * SR)
    env = np.convolve(mono, np.ones(win, dtype=np.float32) / win, mode="same")
    speech_amt = np.clip((env - 0.010) / 0.036, 0.0, 1.0)
    target_gain = 1.0 - (1.0 - floor) * speech_amt

    # Slight +3 dB lift during the outro tail after final spoken word
    n_samples = len(vocals)
    tail_i0 = min(n_samples, max(0, int((last_word_end + 0.04) * SR)))
    if tail_i0 < n_samples:
        target_gain[tail_i0:] = 1.35

    b, a = signal.butter(1, 3.2 / (SR * 0.5), btype="low")
    return np.clip(signal.lfilter(b, a, target_gain), floor, 1.35).astype(np.float32)[:, None]


def mix_audio(
    narration_path: str,
    storyboard_path: str,
    out_wav: str,
    music_gain: float = 0.30,
    sfx_gain: float = 0.44,
    bpm: float = 120.0,
) -> dict[str, Any]:
    vocals, vo_duration = decode_vo_normalized(narration_path, sample_rate=SR)
    storyboard = json.loads(Path(storyboard_path).read_text(encoding="utf-8"))
    shots = storyboard.get("shots", [])
    last_shot_end = max((float(s.get("end", 0.0)) for s in shots), default=0.0)

    # Trim any post-speech dead silence/click artifacts cleanly if audio_analysis.json sits alongside storyboard
    aa_path = Path(storyboard_path).parent / "audio_analysis.json"
    last_word_end_ref = None
    if aa_path.exists():
        try:
            aa = json.loads(aa_path.read_text(encoding="utf-8"))
            if aa.get("last_word_end_time"):
                last_word_end_ref = float(aa["last_word_end_time"])
                cut_sample = min(len(vocals), int((last_word_end_ref + 0.18) * SR))
                if cut_sample < len(vocals) and cut_sample > int(0.3 * SR):
                    fade_n = min(int(0.025 * SR), cut_sample // 6)
                    vocals = vocals[:cut_sample].copy()
                    if fade_n > 0:
                        vocals[-fade_n:] *= (np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None] ** 1.6)
                    vo_duration = round(len(vocals) / SR, 3)
        except Exception:
            pass

    # Mandatory End-Frame Guardrail: minimum vo_duration + 0.6s (plus shot/storyboard duration)
    duration = max(vo_duration + 0.60, (last_word_end_ref + 0.60 if last_word_end_ref else 0.0), float(storyboard.get("duration", 0.0)), last_shot_end)
    n_samples = int(np.ceil(duration * SR))

    if len(vocals) < n_samples:
        vocals = np.vstack([vocals, np.zeros((n_samples - len(vocals), 2), dtype=np.float32)])
    else:
        vocals = vocals[:n_samples]

    sfx_events: list[dict[str, Any]] = list(storyboard.get("sfx_events", []))
    for shot in shots:
        for ev in shot.get("sfx", []):
            sfx_events.append(ev)

    sfx_lib = build_sfx_library()
    rng = np.random.default_rng(42)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float32)
    placed_count = 0
    wav_hits = 0
    synth_hits = 0

    for ev in sfx_events:
        kind = str(ev.get("kind", "pop")).lower().strip()
        t_at = float(ev.get("at", 0.0))
        gain = float(ev.get("gain", 1.0)) * sfx_gain
        pan = float(np.clip(ev.get("pan", 0.0), -0.8, 0.8))

        if kind in sfx_lib and sfx_lib[kind]:
            choices = sfx_lib[kind]
            sample = choices[int(rng.integers(0, len(choices)))]
            wave_mono = apply_organic_variation(sample, rng) * gain
            wav_hits += 1
        else:
            wave_mono = synth_sfx_fallback(kind, rng) * gain
            synth_hits += 1

        i0 = int(t_at * SR)
        if i0 < 0 or i0 >= n_samples:
            continue
        i1 = min(n_samples, i0 + len(wave_mono))
        seg = wave_mono[: i1 - i0]
        sfx_bus[i0:i1, 0] += seg * np.sqrt(0.5 * (1.0 - pan))
        sfx_bus[i0:i1, 1] += seg * np.sqrt(0.5 * (1.0 + pan))
        placed_count += 1

    # Estimate last spoken word end from VO envelope for outro tail lift
    mono_vo = np.mean(np.abs(vocals), axis=1)
    nz_vo = np.where(mono_vo > 0.015)[0]
    last_word_est = (float(nz_vo[-1]) / SR) if len(nz_vo) else vo_duration

    music = synth_dynamic_music(duration, shots, last_word_est, bpm=bpm) * music_gain
    duck = compute_ducking_envelope(vocals, last_word_est, floor=0.25)
    ducked_music = music * duck
    master = vocals + sfx_bus + ducked_music

    peak = float(np.max(np.abs(master))) + 1e-9
    if peak > 0.89:
        master = np.tanh(master / peak * 1.10) * 0.88

    # Report mix level diagnostics
    vo_rms = float(np.sqrt(np.mean(vocals[: int(vo_duration * SR)] ** 2)) + 1e-9)
    mus_speech_rms = float(np.sqrt(np.mean(ducked_music[: int(vo_duration * SR)] ** 2)) + 1e-9)
    sfx_peak_db = 20.0 * np.log10(float(np.max(np.abs(sfx_bus))) + 1e-9)
    duck_delta_db = 20.0 * np.log10(mus_speech_rms / vo_rms)

    write_wav_stereo(out_wav, master, sample_rate=SR)
    return {
        "duration": round(duration, 3),
        "vo_duration": round(vo_duration, 3),
        "sfx_placed": placed_count,
        "wav_hits": wav_hits,
        "synth_hits": synth_hits,
        "duck_delta_db": round(float(duck_delta_db), 1),
        "sfx_peak_db": round(float(sfx_peak_db), 1),
        "out_wav": out_wav,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Mix untouched -14 LUFS Gemini TTS VO + dynamic music + CC0 foley SFX.")
    parser.add_argument("--audio", required=True, help="Untouched input Gemini TTS VO audio file.")
    parser.add_argument("--storyboard", required=True, help="Storyboard JSON with SFX and music_mood.")
    parser.add_argument("--out", required=True, help="Output stereo WAV path.")
    parser.add_argument("--music-gain", type=float, default=0.30, help="Base un-ducked music gain (default 0.30).")
    parser.add_argument("--sfx-gain", type=float, default=0.44, help="SFX master gain (default 0.44, -8 to -14 dB peak).")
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
    print(
        f"Mixed {info['duration']}s stereo WAV (VO {info['vo_duration']}s + >=0.6s tail) | "
        f"{info['sfx_placed']} SFX ({info['wav_hits']} CC0 WAV, {info['synth_hits']} fallback; peak {info['sfx_peak_db']} dBFS) | "
        f"Music duck {info['duck_delta_db']} dB rel VO -> {info['out_wav']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
