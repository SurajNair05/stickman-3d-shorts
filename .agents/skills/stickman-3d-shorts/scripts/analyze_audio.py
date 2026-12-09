#!/usr/bin/env python3
"""Analyze a single narration audio file into word timestamps, pauses, and 1-2 word caption beats."""

import argparse
import json
import os
import re
import subprocess
import sys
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
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    return pcm


def compute_window_rms(audio: np.ndarray, sr: int, start: float, end: float) -> float:
    """Compute RMS amplitude of audio between start and end seconds."""
    i0 = max(0, int(start * sr))
    i1 = min(len(audio), max(i0 + 1, int(end * sr)))
    seg = audio[i0:i1]
    if len(seg) == 0:
        return 0.0
    return float(np.sqrt(np.mean(seg ** 2)))


def build_caption_beats(words: list[dict[str, Any]], median_rms: float) -> list[dict[str, Any]]:
    """Group word timestamps into punchy 1-2 word caption beats matching reference cadence."""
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

        # Group 2 (or rarely 3) short words if no clause break and combined length <= 15 chars
        if not ends_clause and i + 1 < len(words):
            w1 = words[i + 1]
            text1 = w1["word"].strip()
            gap = w1["start"] - w0["end"]
            combined = f"{text0} {text1}"
            if gap < 0.25 and (len(combined) <= 14 or clean0 in SHORT_JOINERS):
                group.append(w1)
                # Optionally attach a third short word if first two were tiny joiners
                if (
                    len(combined) <= 8
                    and not re.search(r"[.!?,;:—]$", text1)
                    and i + 2 < len(words)
                ):
                    w2 = words[i + 2]
                    text2 = w2["word"].strip()
                    if (w2["start"] - w1["end"]) < 0.2 and len(f"{combined} {text2}") <= 15:
                        group.append(w2)

        phrase = " ".join(w["word"].strip() for w in group).strip()
        start = round(group[0]["start"], 3)
        end = round(max(group[-1]["end"], start + 0.14), 3)
        peak_rms = max(w["rms"] for w in group)

        # Emphasis classification driven by vocal energy & punctuation
        emphasis = "normal"
        highlight_word = None
        if peak_rms > median_rms * 1.45 and len(phrase) <= 14:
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

    # Extend each caption slightly up to next caption start (max +0.08s) to prevent flicker
    for idx in range(len(captions) - 1):
        gap = captions[idx + 1]["start"] - captions[idx]["end"]
        if 0.0 < gap <= 0.10:
            captions[idx]["end"] = captions[idx + 1]["start"]

    return captions


def detect_pauses(words: list[dict[str, Any]], duration: float, min_pause: float = 0.22) -> list[dict[str, float]]:
    """Find natural breath/sentence pauses between words for clean shot cuts."""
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


def analyze(audio_path: str, model_size: str = "tiny.en", language: str | None = None) -> dict[str, Any]:
    """Run full audio transcription, energy analysis, pause detection, and caption chunking."""
    sr = 16000
    audio = decode_audio_ffmpeg(audio_path, sample_rate=sr)
    duration = round(len(audio) / sr, 3)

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
    pauses = detect_pauses(all_words, duration)

    # Suggest natural shot boundaries (~3s to ~7s per shot, aligned to pauses)
    shot_boundaries = [0.0]
    for p in pauses:
        if p["mid"] - shot_boundaries[-1] >= 2.8:
            shot_boundaries.append(p["mid"])
    if duration - shot_boundaries[-1] < 1.5 and len(shot_boundaries) > 1:
        shot_boundaries[-1] = duration
    else:
        shot_boundaries.append(duration)

    suggested_shots = []
    for i in range(len(shot_boundaries) - 1):
        s0, s1 = shot_boundaries[i], shot_boundaries[i + 1]
        seg_text = " ".join(
            w["word"] for w in all_words if w["start"] >= s0 - 0.05 and w["end"] <= s1 + 0.05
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
        "duration": duration,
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
    parser.add_argument("--model", default="tiny.en", help="Whisper model size (default: tiny.en).")
    parser.add_argument("--lang", default=None, help="Optional language code (e.g. en, hi, es).")
    args = parser.parse_args()

    result = analyze(args.audio, model_size=args.model, language=args.lang)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Analyzed {result['duration']:.2f}s | {len(result['segments'])} segments | "
        f"{len(result['captions'])} caption beats | {len(result['suggested_shots'])} suggested shots -> {out_path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
