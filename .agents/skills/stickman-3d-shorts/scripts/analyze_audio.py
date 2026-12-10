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

    # Zero-gaps rule: bridge any <= 0.72s gap between adjacent cues while narrator speaks
    for idx in range(len(captions) - 1):
        gap = captions[idx + 1]["start"] - captions[idx]["end"]
        if 0.0 < gap <= 0.72:
            captions[idx]["end"] = captions[idx + 1]["start"]

    # Hold final cue slightly cleanly before end pad
    if captions:
        captions[-1]["end"] = round(captions[-1]["end"] + 0.22, 3)

    return captions


def trim_trailing_silence(
    audio_path: str,
    clean_wav_out: str,
    last_word_end: float,
    sr_out: int = 48000,
) -> tuple[float, float]:
    """Preserve every spoken word untouched while trimming dead trailing silence & tail artifacts past last_word_end + 0.16s."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", audio_path,
        "-ac", "1", "-ar", str(sr_out),
        "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=True)
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    raw_len_sec = len(pcm) / sr_out

    keep_samples = min(len(pcm), max(int((last_word_end + 0.18) * sr_out), min(len(pcm), int(0.4 * sr_out))))
    trimmed = pcm[:keep_samples].copy()
    fade_n = min(int(0.025 * sr_out), len(trimmed) // 6)
    if fade_n > 0:
        trimmed[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32) ** 1.6

    Path(clean_wav_out).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(clean_wav_out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr_out)
        w.writeframes((np.clip(trimmed, -0.99, 0.99) * 32767.0).astype(np.int16).tobytes())

    clean_sec = round(len(trimmed) / sr_out, 3)
    removed_sec = round(max(0.0, raw_len_sec - clean_sec), 3)
    return clean_sec, removed_sec


def audit_tts_integrity(
    all_words: list[dict[str, Any]],
    raw_duration: float,
    last_word_end: float,
    trimmed_tail_sec: float,
    captions: list[dict[str, Any]],
) -> dict[str, Any]:
    """Detect final-word stutter, duplicate trailing words, clipped syllables, or mid-speech caption dropouts."""
    tokens = [re.sub(r"[^a-zA-Z0-9']", "", w["word"]).lower() for w in all_words if re.sub(r"[^a-zA-Z0-9']", "", w["word"])]
    dup_final = len(tokens) >= 2 and tokens[-1] == tokens[-2]
    stutter_final = (
        len(tokens) >= 2
        and 1 <= len(tokens[-2]) <= 2
        and tokens[-1].startswith(tokens[-2])
        and (all_words[-1]["start"] - all_words[-2]["end"]) < 0.25
    )
    final_word_dur = (all_words[-1]["end"] - all_words[-1]["start"]) if all_words else 0.0
    clipped_final = bool(all_words) and ((raw_duration - last_word_end) < 0.02 or final_word_dur < 0.055)

    max_cap_words = max((len(c["text"].split()) for c in captions), default=0)
    bad_gaps = [
        round(captions[i + 1]["start"] - captions[i]["end"], 3)
        for i in range(len(captions) - 1)
        if 0.05 < (captions[i + 1]["start"] - captions[i]["end"]) <= 0.55
    ]

    return {
        "duplicate_final_word": dup_final,
        "stutter_final_word": stutter_final,
        "final_word_clipped": clipped_final,
        "final_word_duration_sec": round(final_word_dur, 3),
        "trailing_silence_trimmed_sec": trimmed_tail_sec,
        "caption_max_words": max_cap_words,
        "caption_continuity_ok": max_cap_words <= 3 and len(bad_gaps) == 0,
        "issues": [
            k for k, v in (
                ("duplicate_final_word", dup_final),
                ("stutter_final_word", stutter_final),
                ("final_word_clipped", clipped_final),
            ) if v
        ],
    }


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
    clean_wav_out: str | None = None,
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

    clean_path = clean_wav_out or str(Path(audio_path).with_name("vo_clean.wav"))
    clean_duration, trimmed_tail = trim_trailing_silence(active_audio, clean_path, last_word_end)
    audio_qa = audit_tts_integrity(all_words, raw_duration, last_word_end, trimmed_tail, captions)

    # End-Frame Guardrail: minimum vo_duration + 0.6s (and >= last_word_end + 0.6s)
    padded_duration = round(max(clean_duration + 0.60, last_word_end + 0.60), 3)
    pauses = detect_pauses(all_words, padded_duration)
    wps = round(len(all_words) / max(0.1, last_word_end), 2)

    # Suggest crisp 2.2-3.5s beat cuts with Act tags, diverse framings, and mandatory Metaphor Cutaway at ~70-80%
    shot_boundaries = [0.0]
    for seg in segments:
        if seg["end"] - shot_boundaries[-1] >= 2.0:
            shot_boundaries.append(round(seg["end"] + 0.04, 3))
    if padded_duration - shot_boundaries[-1] < 1.2 and len(shot_boundaries) > 1:
        shot_boundaries[-1] = padded_duration
    else:
        shot_boundaries.append(padded_duration)

    framing_cycle = ["TWO_SHOT_3Q", "OTS", "INSERT", "REACTION_CU", "MEDIUM", "WIDE_SCALE"]
    suggested_shots = []
    metaphor_placed = False
    for i in range(len(shot_boundaries) - 1):
        s0, s1 = shot_boundaries[i], shot_boundaries[i + 1]
        mid_u = (s0 + s1) * 0.5 / max(1.0, padded_duration)
        act = "setup" if mid_u < 0.26 else ("escalation" if mid_u < 0.62 else ("climax" if mid_u < 0.86 else "resolution"))
        if i == 0:
            rec_framing = "ESTABLISHING_PUSH"
        elif not metaphor_placed and 0.66 <= mid_u <= 0.84:
            rec_framing = "METAPHOR_CUTAWAY"
            metaphor_placed = True
        else:
            rec_framing = framing_cycle[i % len(framing_cycle)]
        seg_text = " ".join(
            w["word"] for w in all_words if w["start"] >= s0 - 0.06 and w["end"] <= s1 + 0.06
        ).strip()
        suggested_shots.append({
            "shot_index": i + 1,
            "start": round(s0, 3),
            "end": round(s1, 3),
            "duration": round(s1 - s0, 3),
            "act": act,
            "recommended_framing": rec_framing,
            "narration": seg_text,
        })

    if audio_qa["issues"]:
        print(f"[AUDIO QA WARNING] Detected potential TTS artifacts: {audio_qa['issues']}", file=sys.stderr)

    return {
        "source_audio": str(Path(audio_path).resolve()),
        "cleaned_audio": str(Path(clean_path).resolve()),
        "paced_audio": str(Path(active_audio).resolve()),
        "raw_vo_duration": raw_duration,
        "vo_duration": clean_duration,
        "duration": padded_duration,
        "last_word_end_time": round(last_word_end, 3),
        "words_per_second": wps,
        "language": getattr(info, "language", language or "en"),
        "full_transcript": " ".join(s["text"] for s in segments).strip(),
        "median_vocal_rms": round(median_rms, 4),
        "audio_qa": audio_qa,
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
    parser.add_argument("--trim-silences", action="store_true", help="Opt-in only: trim >0.20s gaps into vo_paced.wav.")
    args = parser.parse_args()

    out_path = Path(args.out)
    paced_wav = str(out_path.parent / "vo_paced.wav")
    clean_wav = str(out_path.parent / "vo_clean.wav")
    result = analyze(
        args.audio,
        model_size=args.model,
        language=args.lang,
        trim_silences=args.trim_silences,
        paced_wav_out=paced_wav,
        clean_wav_out=clean_wav,
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Analyzed {result['duration']:.2f}s ({result['words_per_second']} wps, trimmed {result['audio_qa']['trailing_silence_trimmed_sec']}s tail) | "
        f"{len(result['segments'])} segments | {len(result['captions'])} cues | "
        f"{len(result['suggested_shots'])} shots -> {out_path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
