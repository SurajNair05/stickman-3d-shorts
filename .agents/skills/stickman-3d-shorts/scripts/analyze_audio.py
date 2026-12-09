#!/usr/bin/env python3
"""Analyze untouched Gemini TTS narration audio: word-level forced alignment, pauses, and 1-3 word captions."""

import argparse
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any

import numpy as np
from faster_whisper import WhisperModel

SHORT_JOINERS = {
    "a", "an", "the", "in", "on", "at", "to", "of", "for", "and", "but", "or",
    "so", "is", "are", "was", "were", "be", "he", "she", "it", "we", "they",
    "his", "her", "its", "one", "two", "no", "not", "by", "as", "if",
}


def decode_audio_ffmpeg(audio_path: str, sample_rate: int = 16000) -> np.ndarray:
    """Decode any audio file to mono float32 numpy array via ffmpeg stdout."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-ac", "1", "-ar", str(sample_rate),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0 or not proc.stdout:
        stderr = proc.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffmpeg failed to decode '{audio_path}': {stderr}")
    return np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0


def trim_dead_silences(
    audio_path: str,
    paced_wav_out: str,
    max_silence: float = 0.20,
    keep_silence: float = 0.14,
    sr_out: int = 48000,
) -> float:
    """Trim dead silences longer than max_silence while preserving natural breath cadence."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-ac", "1", "-ar", str(sr_out),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=True)
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0

    # 20ms frame RMS energy detection
    hop = int(0.02 * sr_out)
    n_frames = len(pcm) // hop
    frames = pcm[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    thresh = max(0.008, float(np.percentile(rms, 85)) * 0.06)
    active = rms > thresh

    # Dilate active regions by +/- 60ms so word tails & plosives are never clipped
    pad_f = 3
    dilated = active.copy()
    for shift in range(1, pad_f + 1):
        dilated[shift:] |= active[:-shift]
        dilated[:-shift] |= active[shift:]

    # Build spliced audio keeping at most keep_silence frames in any gap > max_silence
    max_sil_frames = max(1, int(max_silence / 0.02))
    keep_sil_frames = max(1, int(keep_silence / 0.02))
    chunks: list[np.ndarray] = []
    i = 0
    while i < n_frames:
        if dilated[i]:
            j = i
            while j < n_frames and dilated[j]:
                j += 1
            chunks.append(pcm[i * hop : j * hop])
            i = j
        else:
            j = i
            while j < n_frames and not dilated[j]:
                j += 1
            sil_len = j - i
            is_edge = (i == 0 or j == n_frames)
            take = min(sil_len, 4 if is_edge else (keep_sil_frames if sil_len > max_sil_frames else sil_len))
            # Crossfade splice edges slightly (5ms)
            seg = pcm[i * hop : (i + take) * hop].copy()
            if sil_len > max_sil_frames and not is_edge:
                xf = min(int(0.006 * sr_out), len(seg) // 2)
                if xf > 0:
                    seg[:xf] *= np.linspace(1.0, 0.25, xf, dtype=np.float32)
                    seg[-xf:] *= np.linspace(0.25, 1.0, xf, dtype=np.float32)
            chunks.append(seg)
            i = j

    paced = np.concatenate(chunks) if chunks else pcm
    Path(paced_wav_out).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(paced_wav_out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr_out)
        w.writeframes((np.clip(paced, -0.99, 0.99) * 32767.0).astype(np.int16).tobytes())
    return round(len(paced) / sr_out, 3)


def compute_window_rms(audio: np.ndarray, sr: int, start: float, end: float) -> float:
    i0 = max(0, int(start * sr))
    i1 = min(len(audio), max(i0 + 1, int(end * sr)))
    seg = audio[i0:i1]
    return float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0


def build_caption_beats(words: list[dict[str, Any]], median_rms: float) -> list[dict[str, Any]]:
    """Group words into strictly 1-3 word zero-gap caption cues."""
    captions: list[dict[str, Any]] = []
    i = 0
    cid = 1
    while i < len(words):
        w0 = words[i]
        text0 = w0["word"].strip()
        if not text0:
            i += 1
            continue

        group = [w0]
        clean0 = re.sub(r"[^a-zA-Z0-9']", "", text0).lower()
        ends_clause = bool(re.search(r"[.!?,;:—]$", text0))

        # Group up to 3 words (or 16 chars) cleanly when not crossing a clause end
        if not ends_clause and i + 1 < len(words):
            w1 = words[i + 1]
            text1 = w1["word"].strip()
            combined = f"{text0} {text1}"
            if (w1["start"] - w0["end"]) < 0.35 and (len(combined) <= 16 or clean0 in SHORT_JOINERS):
                group.append(w1)
                if (
                    len(combined) <= 10
                    and not re.search(r"[.!?,;:—]$", text1)
                    and i + 2 < len(words)
                ):
                    w2 = words[i + 2]
                    text2 = w2["word"].strip()
                    if (w2["start"] - w1["end"]) < 0.25 and len(f"{combined} {text2}") <= 17:
                        group.append(w2)

        phrase = " ".join(w["word"].strip() for w in group).strip()
        start = round(group[0]["start"], 3)
        end = round(max(group[-1]["end"], start + 0.14), 3)
        peak_rms = max(w["rms"] for w in group)

        emphasis = "normal"
        highlight_word = None
        if peak_rms > median_rms * 1.42 and len(phrase) <= 15:
            emphasis = "pop"
        elif re.search(r"[!?]$", phrase):
            emphasis = "highlight"
            highlight_word = group[-1]["word"].strip()
        elif any(w["word"].strip().rstrip(".,!?").isdigit() for w in group):
            emphasis = "highlight"
            for w in group:
                if w["word"].strip().rstrip(".,!?").isdigit():
                    highlight_word = w["word"].strip()
                    break

        captions.append({
            "id": f"cap_{cid:03d}",
            "text": phrase,
            "start": start,
            "end": end,
            "rms": round(peak_rms, 4),
            "emphasis": emphasis,
            "highlight_word": highlight_word,
        })
        cid += 1
        i += len(group)

    # Zero-gaps rule: bridge any <= 0.45s gap between adjacent cues while narrator speaks
    for idx in range(len(captions) - 1):
        gap = captions[idx + 1]["start"] - captions[idx]["end"]
        if 0.0 < gap <= 0.45:
            captions[idx]["end"] = captions[idx + 1]["start"]

    # Hold final cue slightly cleanly before end pad
    if captions:
        captions[-1]["end"] = round(captions[-1]["end"] + 0.25, 3)

    return captions


def detect_pauses(words: list[dict[str, Any]], duration: float, min_pause: float = 0.12) -> list[dict[str, float]]:
    pauses: list[dict[str, float]] = []
    for idx in range(len(words) - 1):
        gap = words[idx + 1]["start"] - words[idx]["end"]
        if gap >= min_pause:
            pauses.append({
                "start": round(words[idx]["end"], 3),
                "end": round(words[idx + 1]["start"], 3),
                "mid": round((words[idx]["end"] + words[idx + 1]["start"]) / 2.0, 3),
                "duration": round(gap, 3),
            })
    if words and duration - words[-1]["end"] >= min_pause:
        pauses.append({
            "start": round(words[-1]["end"], 3),
            "end": round(duration, 3),
            "mid": round(duration, 3),
            "duration": round(duration - words[-1]["end"], 3),
        })
    return pauses


def analyze(
    audio_path: str,
    model_size: str = "base.en",
    language: str | None = None,
    trim_silences: bool = False,
    paced_wav_out: str | None = None,
) -> dict[str, Any]:
    active_audio = audio_path
    if trim_silences:
        out_paced = paced_wav_out or str(Path(audio_path).with_name("vo_paced.wav"))
        trim_dead_silences(audio_path, out_paced, max_silence=0.20, keep_silence=0.14)
        active_audio = out_paced

    sr = 16000
    audio = decode_audio_ffmpeg(active_audio, sample_rate=sr)
    raw_duration = round(len(audio) / sr, 3)

    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    kwargs: dict[str, Any] = {"word_timestamps": True, "vad_filter": True}
    if language:
        kwargs["language"] = language

    segments_iter, info = model.transcribe(audio, **kwargs)
    segments: list[dict[str, Any]] = []
    all_words: list[dict[str, Any]] = []

    for idx, seg in enumerate(segments_iter, start=1):
        seg_words = []
        for w in (seg.words or []):
            rms = compute_window_rms(audio, sr, w.start, w.end)
            w_obj = {
                "word": w.word.strip(),
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "prob": round(float(w.probability), 3),
                "rms": round(rms, 4),
            }
            seg_words.append(w_obj)
            all_words.append(w_obj)

        segments.append({
            "id": f"seg_{idx:03d}",
            "start": round(float(seg.start), 3),
            "end": round(float(seg.end), 3),
            "text": seg.text.strip(),
            "words": seg_words,
        })

    rms_values = [w["rms"] for w in all_words if w["rms"] > 0]
    median_rms = float(np.median(rms_values)) if rms_values else 0.05

    captions = build_caption_beats(all_words, median_rms)
    last_word_end = max((w["end"] for w in all_words), default=raw_duration)
    # End-Frame Guardrail: minimum vo_duration + 0.6s (and >= last_word_end + 0.6s)
    padded_duration = round(max(raw_duration + 0.60, last_word_end + 0.60), 3)
    pauses = detect_pauses(all_words, padded_duration)
    wps = round(len(all_words) / max(0.1, last_word_end), 2)

    # Suggest crisp 2.2-3.5s beat cuts aligned to pauses/clause endings
    shot_boundaries = [0.0]
    for seg in segments:
        if seg["end"] - shot_boundaries[-1] >= 2.1:
            shot_boundaries.append(round(seg["end"] + 0.04, 3))
    if padded_duration - shot_boundaries[-1] < 1.2 and len(shot_boundaries) > 1:
        shot_boundaries[-1] = padded_duration
    else:
        shot_boundaries.append(padded_duration)

    suggested_shots = []
    for i in range(len(shot_boundaries) - 1):
        s0, s1 = shot_boundaries[i], shot_boundaries[i + 1]
        seg_text = " ".join(
            w["word"] for w in all_words if w["start"] >= s0 - 0.06 and w["end"] <= s1 + 0.06
        ).strip()
        suggested_shots.append({
            "shot_index": i + 1,
            "start": round(s0, 3),
            "end": round(s1, 3),
            "duration": round(s1 - s0, 3),
            "narration": seg_text,
        })

    return {
        "source_audio": str(Path(audio_path).resolve()),
        "paced_audio": str(Path(active_audio).resolve()),
        "vo_duration": raw_duration,
        "duration": padded_duration,
        "last_word_end_time": round(last_word_end, 3),
        "words_per_second": wps,
        "language": getattr(info, "language", language or "en"),
        "full_transcript": " ".join(s["text"] for s in segments).strip(),
        "median_vocal_rms": round(median_rms, 4),
        "segments": segments,
        "pauses": pauses,
        "suggested_shots": suggested_shots,
        "captions": captions,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyze narration audio for stickman-3d-shorts.")
    parser.add_argument("--audio", required=True, help="Path to input narration audio file.")
    parser.add_argument("--out", required=True, help="Output JSON path.")
    parser.add_argument("--model", default="base.en", help="Whisper model size (default: base.en).")
    parser.add_argument("--lang", default=None, help="Optional language code.")
    parser.add_argument("--trim-silences", action="store_true", help="Opt-in only: trim >0.20s gaps into vo_paced.wav (default keeps Gemini TTS untouched).")
    args = parser.parse_args()

    out_path = Path(args.out)
    paced_wav = str(out_path.parent / "vo_paced.wav")
    result = analyze(
        args.audio,
        model_size=args.model,
        language=args.lang,
        trim_silences=args.trim_silences,
        paced_wav_out=paced_wav,
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Analyzed {result['duration']:.2f}s ({result['words_per_second']} wps) | "
        f"{len(result['segments'])} segments | {len(result['captions'])} cues | "
        f"{len(result['suggested_shots'])} shots -> {out_path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
