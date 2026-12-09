#!/usr/bin/env python3
"""Prepare 9:16 scene plates and compute Depth-Anything-V2-Small 3D depth maps + coordinate guides."""

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download

PLATE_W_WORLD = 13.5
PLATE_H_WORLD = 24.0
DEFAULT_DEPTH_SCALE = 6.5


def load_depth_session() -> ort.InferenceSession:
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    model_path = hf_hub_download("onnx-community/depth-anything-v2-small", "onnx/model_quantized.onnx")
    return ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])


def estimate_depth(sess: ort.InferenceSession, img_bgr: np.ndarray, depth_scale: float) -> tuple[np.ndarray, list[dict[str, Any]]]:
    rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    # 518 x 910 matches 9:16 and is multiple of 14
    nw, nh = 518, 910
    inp = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    inp = np.transpose((inp - mean) / std, (2, 0, 1))[None, ...]

    raw = sess.run(None, {"pixel_values": inp})[0][0]
    norm = (raw - raw.min()) / (raw.max() - raw.min() + 1e-8)
    # Edge-preserving smooth to avoid spiky silhouette tearing on 3D mesh
    norm = cv2.bilateralFilter(norm.astype(np.float32), d=9, sigmaColor=0.12, sigmaSpace=7)
    norm = np.clip(norm, 0.0, 1.0)
    depth_u8 = (norm * 255.0).astype(np.uint8)
    depth_resized = cv2.resize(depth_u8, (540, 960), interpolation=cv2.INTER_CUBIC)

    # Sample a compact 5x7 world coordinate guide (u in [0.15..0.85], v in [0.2..0.85])
    guide = []
    dh, dw = depth_resized.shape
    for rv in [0.25, 0.40, 0.55, 0.68, 0.78, 0.88]:
        row_pts = []
        for ru in [0.18, 0.34, 0.50, 0.66, 0.82]:
            py = min(dh - 1, int(rv * dh))
            px = min(dw - 1, int(ru * dw))
            d_val = float(depth_resized[py, px]) / 255.0
            wx = round((ru - 0.5) * PLATE_W_WORLD, 2)
            wy = round((0.5 - rv) * PLATE_H_WORLD, 2)
            wz = round(d_val * depth_scale, 2)
            row_pts.append({"u": ru, "v": rv, "x": wx, "y": wy, "z": wz})
        guide.append(row_pts)

    return depth_resized, guide


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare 9:16 scene plates and 3D depth maps.")
    parser.add_argument("--images", nargs="+", required=True, help="Input image paths.")
    parser.add_argument("--out-dir", required=True, help="Output assets directory.")
    parser.add_argument("--depth-scale", type=float, default=DEFAULT_DEPTH_SCALE, help="World Z displacement scale.")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sess = load_depth_session()

    manifest: dict[str, Any] = {"plate_w": PLATE_W_WORLD, "plate_h": PLATE_H_WORLD, "depth_scale": args.depth_scale, "plates": []}

    for idx, src in enumerate(args.images, start=1):
        src_p = Path(src)
        if not src_p.exists():
            raise FileNotFoundError(f"Scene plate not found: {src_p}")
        img = cv2.imread(str(src_p))
        if img is None:
            raise RuntimeError(f"Failed to read image: {src_p}")

        # Resize/crop cleanly to 1080x1920 9:16
        ih, iw = img.shape[:2]
        target_ratio = 1080.0 / 1920.0
        cur_ratio = iw / ih
        if abs(cur_ratio - target_ratio) > 0.02:
            if cur_ratio > target_ratio:
                new_w = int(ih * target_ratio)
                x0 = (iw - new_w) // 2
                img = img[:, x0:x0 + new_w]
            else:
                new_h = int(iw / target_ratio)
                y0 = (ih - new_h) // 2
                img = img[y0:y0 + new_h, :]
        img_1080 = cv2.resize(img, (1080, 1920), interpolation=cv2.INTER_LANCZOS4)

        stem = f"plate_{idx:02d}_{src_p.stem[:24]}"
        plate_jpg = out_dir / f"{stem}.jpg"
        depth_png = out_dir / f"{stem}_depth.png"
        cv2.imwrite(str(plate_jpg), img_1080, [cv2.IMWRITE_JPEG_QUALITY, 94])

        depth_u8, guide = estimate_depth(sess, img_1080, args.depth_scale)
        cv2.imwrite(str(depth_png), depth_u8)

        manifest["plates"].append({
            "source": str(src_p),
            "bg_image": str(plate_jpg.resolve()),
            "depth_image": str(depth_png.resolve()),
            "depth_scale": args.depth_scale,
            "guide_rows": guide,
        })
        print(f"Prepared {plate_jpg.name} + {depth_png.name}")

    manifest_path = out_dir / "plates_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Manifest -> {manifest_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
