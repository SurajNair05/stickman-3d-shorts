#!/usr/bin/env python3
"""Automated Post-Render Video, Audio, Caption, and Contact-Sheet QA Gate."""

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path
from typing import Any

import numpy as np


def analyze_rendered_audio(vp: Path, last_word_end: float | None = None) -> dict[str, Any]:
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(vp),
        "-ac", "2", "-ar", "48000", "-f", "s16le", "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=True)
    pcm = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    if len(pcm) == 0:
        raise RuntimeError("Rendered video contains 0 audio samples.")
    stereo = pcm.reshape(-1, 2)
    peak = float(np.max(np.abs(stereo))) + 1e-9
    rms = float(np.sqrt(np.mean(stereo ** 2))) + 1e-9
    peak_db = 20.0 * math.log10(peak)
    mean_db = 20.0 * math.log10(rms)

    tail_samples = int(0.25 * 48000)
    tail_seg = stereo[-tail_samples:] if len(stereo) > tail_samples else stereo
    tail_peak_db = 20.0 * math.log10(float(np.max(np.abs(tail_seg))) + 1e-9)

    mono = np.mean(np.abs(stereo), axis=1)
    nz = np.where(mono > 0.002)[0]
    active_end_sec = (float(nz[-1]) / 48000.0) if len(nz) else 0.0
    dur_sec = len(stereo) / 48000.0
    trailing_dead_silence = max(0.0, dur_sec - active_end_sec)

    issues: list[str] = []
    if peak_db > -0.2:
        issues.append(f"Audio clipping detected: peak {peak_db:.2f} dBFS > -0.2 dBFS.")
    if mean_db < -48.0:
        issues.append(f"Audio abnormally quiet/silent: mean {mean_db:.1f} dBFS.")
    if trailing_dead_silence > 2.2:
        issues.append(f"Excessive trailing dead silence: {trailing_dead_silence:.2f}s at video end.")
    if last_word_end and tail_peak_db > -6.0 and (dur_sec - last_word_end) >= 0.45:
        issues.append(f"Unexpected loud transient spike ({tail_peak_db:.1f} dBFS) in final 0.25s tail.")

    return {
        "mean_db": round(mean_db, 2),
        "peak_db": round(peak_db, 2),
        "trailing_dead_silence_sec": round(trailing_dead_silence, 2),
        "tail_peak_db": round(tail_peak_db, 2),
        "issues": issues,
    }


def verify_captions_and_tts(aa: dict[str, Any], video_dur: float) -> list[str]:
    issues: list[str] = []
    caps = aa.get("captions") or []
    if not caps:
        issues.append("No captions found in audio_analysis.json.")
        return issues

    for c in caps:
        words = str(c.get("text", "")).strip().split()
        if not (1 <= len(words) <= 3):
            issues.append(f"Caption '{c.get('text')}' ({c.get('id')}) violates 1-3 word rule ({len(words)} words).")

    # Check gaps inside continuous speech segments (> 0.75s is an awkward caption dropout)
    for seg in (aa.get("segments") or []):
        seg_s = float(seg.get("start", 0.0))
        seg_e = float(seg.get("end", 0.0))
        seg_caps = [c for c in caps if float(c["start"]) >= seg_s - 0.1 and float(c["end"]) <= seg_e + 0.1]
        for i in range(len(seg_caps) - 1):
            gap = float(seg_caps[i + 1]["start"]) - float(seg_caps[i]["end"])
            if gap > 0.75:
                issues.append(
                    f"Caption dropout ({gap:.2f}s gap) during continuous segment between "
                    f"'{seg_caps[i]['text']}' and '{seg_caps[i+1]['text']}'."
                )

    aqa = aa.get("audio_qa") or {}
    for k in (aqa.get("issues") or []):
        issues.append(f"TTS Audio QA flag raised: {k}")

    vo_dur = float(aa.get("vo_duration", 0.0))
    last_w = float(aa.get("last_word_end_time", 0.0))
    min_req = max(vo_dur + 0.55, last_w + 0.55)
    if video_dur + 0.05 < min_req:
        issues.append(f"Rendered video duration {video_dur:.2f}s < required end-pad {min_req:.2f}s.")

    return issues


def check_frame_luma(vp: Path, dur: float, sb: dict[str, Any] | None = None) -> list[str]:
    issues: list[str] = []
    w, h = 108, 192
    samples: list[tuple[float, str, bool]] = []
    shots = (sb or {}).get("shots") or []
    if shots:
        for s in shots:
            s0, s1 = float(s.get("start", 0.0)), float(s.get("end", 0.0))
            mid = min(max(0.05, (s0 + s1) * 0.5), max(0.05, dur - 0.10))
            is_sil = s.get("silhouette") is True or str(s.get("framing", "")).upper() == "SILHOUETTE"
            samples.append((round(mid, 3), str(s.get("id", "?")), is_sil))
    else:
        for t_frac in (0.15, 0.50, 0.85, max(0.0, min(0.99, (dur - 0.15) / max(dur, 0.2)))):
            samples.append((round(dur * t_frac, 3), f"t={t_frac:.2f}", False))

    for ts, label, is_sil in samples:
        cmd = [
            "ffmpeg", "-v", "error", "-ss", str(ts), "-i", str(vp),
            "-vframes", "1", "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1",
        ]
        proc = subprocess.run(cmd, capture_output=True, check=False)
        if proc.returncode == 0 and proc.stdout:
            arr = np.frombuffer(proc.stdout, dtype=np.uint8).reshape((h, w))
            mean_luma = float(np.mean(arr))
            roi = arr[int(h * 0.24):int(h * 0.72), int(w * 0.18):int(w * 0.82)]
            roi_mean = float(np.mean(roi))
            roi_p95 = float(np.percentile(roi, 95))
            if mean_luma < 8.0:
                issues.append(f"Near-black dead frame detected in {label} at {ts:.2f}s (mean luma {mean_luma:.1f}/255).")
            elif not is_sil and (roi_mean < 16.0 or roi_p95 < 42.0):
                issues.append(
                    f"Crushed dark subject ROI in {label} at {ts:.2f}s (roi_mean={roi_mean:.1f}, roi_p95={roi_p95:.1f}/255)."
                )
            elif is_sil and roi_p95 < 70.0:
                issues.append(
                    f"Silhouette shot {label} at {ts:.2f}s lacks readable rim/backdrop contrast (roi_p95={roi_p95:.1f} < 70)."
                )
    return issues


def build_all_shots_sheet(vp: Path, sb_path: Path, out_sheet: Path, fps_val: float = 30.0) -> None:
    sb = json.loads(sb_path.read_text(encoding="utf-8"))
    shots = sb.get("shots") or []
    if not shots:
        return
    cols = 4 if len(shots) <= 12 else 5
    rows = max(1, math.ceil(len(shots) / cols))
    half_win = 0.28 / max(1.0, fps_val)
    expr_parts = []
    for s in shots:
        s0, s1 = float(s["start"]), float(s["end"])
        mid = max(s0 + 0.02, min(s1 - 0.02, (s0 + s1) * 0.5))
        t_snap = round(mid * fps_val) / max(1.0, fps_val)
        t_lo = max(0.0, t_snap - half_win)
        t_hi = t_snap + half_win
        expr_parts.append(f"(gte(t,{t_lo:.4f})*lt(t,{t_hi:.4f}))")
    select_expr = "+".join(expr_parts)
    vf = f"select='{select_expr}',scale=360:640,tile={cols}x{rows}:nb_frames={len(shots)}"
    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(vp), "-vf", vf, "-fps_mode", "vfr", "-frames:v", "1", str(out_sheet)],
        check=True,
    )
    print(f"All-shots contact sheet ({len(shots)} shots, {cols}x{rows}) -> {out_sheet}")


def verify(
    video_path: str,
    sheet_out: str,
    captions_path: str | None = None,
    storyboard_path: str | None = None,
    all_shots_sheet: str | None = None,
    strict: bool = True,
) -> None:
    vp = Path(video_path)
    if not vp.exists():
        raise FileNotFoundError(f"Video not found: {vp}")

    probe = subprocess.run(
        [
            "ffprobe", "-v", "error", "-show_entries",
            "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate",
            "-of", "json", str(vp),
        ],
        capture_output=True, text=True, check=True,
    )
    meta = json.loads(probe.stdout)
    streams = meta.get("streams", [])
    fmt = meta.get("format", {})
    dur = float(fmt.get("duration", 0.0))
    v_streams = [s for s in streams if s.get("codec_type") == "video"]
    a_streams = [s for s in streams if s.get("codec_type") == "audio"]
    if not v_streams or not a_streams:
        raise RuntimeError(f"Missing video or audio stream: video={len(v_streams)} audio={len(a_streams)}")

    v0 = v_streams[0]
    a0 = a_streams[0]
    print(
        f"Verified {vp.name}: {v0['width']}x{v0['height']} @ {v0['r_frame_rate']} ({v0['codec_name']}), "
        f"audio {a0['sample_rate']}Hz ({a0['codec_name']}), duration {dur:.2f}s"
    )

    cap_file = Path(captions_path) if captions_path else (vp.parent / "audio_analysis.json")
    aa = json.loads(cap_file.read_text(encoding="utf-8")) if cap_file.exists() else None
    last_w = float(aa.get("last_word_end_time", 0.0)) if aa else None

    audio_stats = analyze_rendered_audio(vp, last_w)
    print(
        f"Audio QA: mean={audio_stats['mean_db']} dBFS, peak={audio_stats['peak_db']} dBFS, "
        f"trailing_dead_silence={audio_stats['trailing_dead_silence_sec']}s"
    )

    sb_file = Path(storyboard_path) if storyboard_path else (vp.parent / "storyboard.json")
    sb_data = json.loads(sb_file.read_text(encoding="utf-8")) if sb_file.exists() else None
    issues = list(audio_stats["issues"])
    if aa:
        issues.extend(verify_captions_and_tts(aa, dur))
    issues.extend(check_frame_luma(vp, dur, sb_data))

    # Extract 8 evenly spaced frames into a 4x2 contact sheet
    Path(sheet_out).parent.mkdir(parents=True, exist_ok=True)
    fps_expr = f"fps={8.0 / max(dur, 0.5):.4f}"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error", "-i", str(vp),
            "-vf", f"{fps_expr},scale=360:640,tile=4x2",
            "-frames:v", "1", sheet_out,
        ],
        check=True,
    )
    print(f"Contact sheet -> {sheet_out}")

    sheet_all = Path(all_shots_sheet) if all_shots_sheet else (vp.parent / "all_shots_sheet.jpg")
    if sb_file.exists():
        r_num, r_den = (str(v0.get("r_frame_rate", "30/1")).split("/") + ["1"])[:2]
        fps_num = float(r_num) / max(1.0, float(r_den))
        build_all_shots_sheet(vp, sb_file, sheet_all, fps_val=fps_num)

    if issues:
        for iss in issues:
            print(f"[QA ISSUE] {iss}", file=sys.stderr)
        if strict:
            raise RuntimeError(f"Post-render QA failed with {len(issues)} issue(s).")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify rendered MP4, audio/caption integrity, and create contact sheets.")
    parser.add_argument("--video", required=True, help="Path to rendered MP4.")
    parser.add_argument("--sheet", required=True, help="Output 4x2 JPG contact sheet path.")
    parser.add_argument("--all-shots-sheet", default=None, help="Optional per-shot grid JPG path (default: sibling all_shots_sheet.jpg).")
    parser.add_argument("--captions", default=None, help="Optional audio_analysis.json path.")
    parser.add_argument("--storyboard", default=None, help="Optional storyboard.json path.")
    parser.add_argument("--no-strict", action="store_true", help="Warn instead of failing on QA issues.")
    args = parser.parse_args()
    try:
        verify(
            args.video,
            args.sheet,
            captions_path=args.captions,
            storyboard_path=args.storyboard,
            all_shots_sheet=args.all_shots_sheet,
            strict=not args.no_strict,
        )
    except Exception as exc:
        print(f"POST-RENDER QA FAILED: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
