#!/usr/bin/env python3
"""Verify rendered MP4 metadata and generate a visual contact sheet for inspection."""

import argparse
import json
import subprocess
import sys
from pathlib import Path


def verify(video_path: str, sheet_out: str) -> None:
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


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify generated MP4 and create contact sheet.")
    parser.add_argument("--video", required=True, help="Path to rendered MP4.")
    parser.add_argument("--sheet", required=True, help="Output JPG contact sheet path.")
    args = parser.parse_args()
    verify(args.video, args.sheet)
    return 0


if __name__ == "__main__":
    sys.exit(main())
