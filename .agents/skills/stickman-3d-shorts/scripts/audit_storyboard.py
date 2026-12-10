#!/usr/bin/env python3
"""Automated Pre-Render Storyboard QA Gate for stickman-3d-shorts.

Rejects (exit code 1) any storyboard that violates cinematic, diegetic,
anti-repetition, visual-metaphor, framing, or duration guardrails.
"""

import argparse
import json
import math
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

BANNED_FX_KINDS = {
    "badge_tag",
    "top_banner",
    "hud_banner",
    "hud_pill",
    "text_pill",
    "stamp_overlay",
    "speed_lines",
    "shockwave_shatter",
}

INSERT_FRAMINGS = {"INSERT", "MACRO_ECU"}
SCALE_FRAMINGS = {"WIDE_SCALE", "BIRDS_EYE", "SILHOUETTE", "CRANE_WIDE"}
DIALOGUE_FRAMINGS = {"OTS", "TWO_SHOT_3Q", "REACTION_CU", "MEDIUM"}
HOOK_FRAMINGS = {"MACRO_ECU", "ESTABLISHING_PUSH", "CRANE_REVEAL", "INSERT"}


def vec_sub(a: list[float], b: list[float]) -> list[float]:
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]


def vec_norm(v: list[float]) -> list[float]:
    m = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) or 1.0
    return [v[0] / m, v[1] / m, v[2] / m]


def vec_dot(a: list[float], b: list[float]) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cam_direction(shot: dict[str, Any]) -> list[float]:
    cam = shot.get("camera", {})
    f_pos = cam.get("from", {}).get("pos", [0, 2.0, 5.2])
    f_look = cam.get("from", {}).get("lookAt", [0, 1.4, 0])
    return vec_norm(vec_sub(f_look, f_pos))


def cam_distance(shot: dict[str, Any]) -> float:
    cam = shot.get("camera", {})
    f_pos = cam.get("from", {}).get("pos", [0, 2.0, 5.2])
    f_look = cam.get("from", {}).get("lookAt", [0, 1.4, 0])
    d = vec_sub(f_look, f_pos)
    return math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2])


def cam_yaw_sector(shot: dict[str, Any]) -> str:
    d = cam_direction(shot)
    deg = math.degrees(math.atan2(d[0], -d[2]))
    bucket = int(round(deg / 45.0)) * 45
    pitch_deg = int(round(math.degrees(math.asin(max(-1.0, min(1.0, d[1])))) / 20.0)) * 20
    return f"y{bucket}_p{pitch_deg}"


def camera_setup_signature(shot: dict[str, Any]) -> str:
    env = str(shot.get("env", "intersection")).lower()
    cam = shot.get("camera", {})
    framing = str(shot.get("framing", cam.get("move", "DOLLY_PUSH"))).upper()
    move = str(cam.get("move", "DOLLY_PUSH")).upper()
    f_pos = cam.get("from", {}).get("pos", [0, 2, 5])
    f_look = cam.get("from", {}).get("lookAt", [0, 1.4, 0])
    p_key = "_".join(str(round(float(x) * 2.0) / 2.0) for x in f_pos)
    l_key = "_".join(str(round(float(x) * 2.0) / 2.0) for x in f_look)
    return f"{env}|{framing}|{move}|{p_key}|{l_key}"


def backdrop_signature(shot: dict[str, Any]) -> str:
    env = str(shot.get("env", "intersection")).lower()
    if shot.get("backdrop_id"):
        return f"{env}:{shot['backdrop_id']}"
    dist_band = "close" if cam_distance(shot) < 4.2 else ("wide" if cam_distance(shot) > 9.5 else "mid")
    return f"{env}:{cam_yaw_sector(shot)}:{dist_band}"


def is_insert_shot(shot: dict[str, Any]) -> bool:
    framing = str(shot.get("framing", "")).upper()
    if framing in INSERT_FRAMINGS:
        return True
    # Also recognize tight close-up prop inspection shots when explicit framing matches macro distance
    props = shot.get("props") or []
    return len(props) > 0 and cam_distance(shot) <= 3.3 and len(shot.get("characters") or []) == 0


def is_scale_contrast_shot(shot: dict[str, Any]) -> bool:
    framing = str(shot.get("framing", "")).upper()
    cam = shot.get("camera", {})
    move = str(cam.get("move", "")).upper()
    f_pos = cam.get("from", {}).get("pos", [0, 2, 5])
    t_pos = cam.get("to", {}).get("pos", f_pos)
    max_y = max(float(f_pos[1]), float(t_pos[1]))
    d_to = cam_distance({**shot, "camera": {**cam, "from": cam.get("to", cam.get("from", {}))}})
    if framing in SCALE_FRAMINGS or shot.get("silhouette") is True:
        return True
    if max_y >= 6.5 or max(cam_distance(shot), d_to) >= 10.5:
        return True
    if move == "CRANE_REVEAL" and d_to >= 9.0:
        return True
    return False


def is_metaphor_cutaway(shot: dict[str, Any]) -> bool:
    env = str(shot.get("env", "")).lower()
    framing = str(shot.get("framing", "")).upper()
    role = str(shot.get("role", "")).lower()
    return env == "metaphor_cutaway" or framing == "METAPHOR_CUTAWAY" or role == "metaphor_cutaway"


def audit_storyboard(sb: dict[str, Any], audio_analysis: dict[str, Any] | None = None) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    shots = sb.get("shots") or []
    if not shots:
        return ["Storyboard has zero shots."], []

    total_dur = max(float(sb.get("duration", 0.0)), max(float(s.get("end", 0.0)) for s in shots), 0.1)

    # Timeline continuity & end-frame padding guardrail
    if audio_analysis:
        vo_dur = float(audio_analysis.get("vo_duration", 0.0))
        last_word = float(audio_analysis.get("last_word_end_time", 0.0))
        min_req = max(vo_dur + 0.60, last_word + 0.60)
        if total_dur + 0.01 < min_req:
            errors.append(
                f"Duration guardrail failed: storyboard ends at {total_dur:.2f}s, "
                f"must be >= {min_req:.2f}s (vo_duration/last_word + 0.6s)."
            )

    if abs(float(shots[0].get("start", 0.0))) > 0.05:
        errors.append(f"First shot must start at 0.0s (found {shots[0].get('start')}s).")
    for idx in range(len(shots) - 1):
        s_end = float(shots[idx].get("end", 0.0))
        n_start = float(shots[idx + 1].get("start", 0.0))
        if abs(n_start - s_end) > 0.06:
            errors.append(f"Shot gap/overlap between {shots[idx].get('id')} ({s_end}s) and {shots[idx+1].get('id')} ({n_start}s).")

    # 1. Minimum 12 unique camera setups
    unique_setups = {camera_setup_signature(s) for s in shots}
    if len(unique_setups) < 12:
        errors.append(
            f"Minimum 12 unique camera setups required; found only {len(unique_setups)} across {len(shots)} shots."
        )

    # 2. Global Ban on Floating HUD Banners & Anime Speed Lines
    for s in shots:
        sid = s.get("id", "?")
        for bad_key in ("hud", "banners", "badges", "speed_lines"):
            if s.get(bad_key):
                errors.append(f"Banned non-diegetic field '{bad_key}' in {sid}. Use in-world diegetic 3D props instead.")
        for fx in (s.get("fx") or []):
            kind = fx if isinstance(fx, str) else fx.get("kind", "")
            if str(kind).lower() in BANNED_FX_KINDS:
                errors.append(
                    f"Banned HUD/crutch fx '{kind}' in {sid}. Replace floating banners/speed lines with physical 3D props & particle/camera energy."
                )

    # 3. Anti-Repetition: No >2 consecutive identical angle/framing shots
    for idx in range(len(shots) - 2):
        s0, s1, s2 = shots[idx], shots[idx + 1], shots[idx + 2]
        f0 = str(s0.get("framing", s0.get("camera", {}).get("move", ""))).upper()
        f1 = str(s1.get("framing", s1.get("camera", {}).get("move", ""))).upper()
        f2 = str(s2.get("framing", s2.get("camera", {}).get("move", ""))).upper()
        e0, e1, e2 = s0.get("env"), s1.get("env"), s2.get("env")
        d01 = vec_dot(cam_direction(s0), cam_direction(s1))
        d12 = vec_dot(cam_direction(s1), cam_direction(s2))
        if e0 == e1 == e2 and f0 == f1 == f2:
            errors.append(
                f"Anti-repetition violation: 3 consecutive shots ({s0.get('id')}, {s1.get('id')}, {s2.get('id')}) "
                f"share the same env '{e0}' and framing '{f0}'."
            )
        elif e0 == e1 == e2 and d01 > 0.96 and d12 > 0.96 and abs(cam_distance(s0) - cam_distance(s1)) < 0.9 and abs(cam_distance(s1) - cam_distance(s2)) < 0.9:
            errors.append(
                f"Anti-repetition violation: 3 consecutive shots ({s0.get('id')}, {s1.get('id')}, {s2.get('id')}) "
                f"hold virtually the exact same camera angle in '{e0}'."
            )

    # 4. Backdrop repetition cap (<= 20% of shots AND <= 20% of total runtime)
    bd_counts: dict[str, int] = defaultdict(int)
    bd_dur: dict[str, float] = defaultdict(float)
    for s in shots:
        dur_s = max(0.0, float(s.get("end", 0.0)) - float(s.get("start", 0.0)))
        bk = backdrop_signature(s)
        bd_counts[bk] += 1
        bd_dur[bk] += dur_s
        if dur_s > 3.5:
            warnings.append(f"Shot {s.get('id')} duration {dur_s:.2f}s exceeds target 2.2-3.5s kinetic pace.")

    max_allowed_shots = max(1, math.floor(len(shots) * 0.20 + 1e-6))
    for bk, cnt in sorted(bd_counts.items(), key=lambda kv: -kv[1]):
        pct_dur = bd_dur[bk] / total_dur
        if cnt > max_allowed_shots or pct_dur > 0.22:
            errors.append(
                f"Backdrop cap exceeded for '{bk}': {cnt}/{len(shots)} shots ({cnt/len(shots)*100:.0f}%, limit 20%) "
                f"and {bd_dur[bk]:.1f}s ({pct_dur*100:.0f}% runtime, limit 20%). Add varied camera angles, walls, or locations."
            )

    # 5. Mandatory Shot Archetype Mix
    # 5a. Opening hook (0:00 - 0:05)
    hook_shots = [s for s in shots if float(s.get("start", 0.0)) < 5.0]
    has_hook = any(
        str(s.get("framing", "")).upper() in HOOK_FRAMINGS
        or str(s.get("camera", {}).get("move", "")).upper() in {"CRANE_REVEAL", "DOLLY_PUSH"}
        for s in hook_shots
    )
    if not has_hook:
        errors.append("Opening Hook (0:00-0:05) must include a tight MACRO_ECU / INSERT or dramatic ESTABLISHING_PUSH / CRANE_REVEAL.")

    # 5b. Dedicated Close-Up Insert Shots (>= 2)
    inserts = [s.get("id") for s in shots if is_insert_shot(s)]
    if len(inserts) < 2:
        errors.append(f"At least 2 dedicated INSERT/MACRO_ECU close-up prop shots required; found {len(inserts)} ({inserts}).")

    # 5c. Scale-Contrast Shot (>= 1)
    scale_shots = [s.get("id") for s in shots if is_scale_contrast_shot(s)]
    if len(scale_shots) < 1:
        errors.append("At least 1 scale-contrast shot (WIDE_SCALE, BIRDS_EYE, SILHOUETTE, or wide CRANE_REVEAL zoom-out) is required.")

    # 5d. Visual Metaphor Cutaway Shot around factual/explanation pivot (~60-85%)
    metaphors = [s for s in shots if is_metaphor_cutaway(s)]
    if not metaphors:
        errors.append(
            "Mandatory 'Visual Metaphor Cutaway' shot is missing (requires env='metaphor_cutaway' or framing='METAPHOR_CUTAWAY')."
        )
    else:
        for ms in metaphors:
            mid_u = (float(ms.get("start", 0.0)) + float(ms.get("end", 0.0))) * 0.5 / total_dur
            if mid_u < 0.50 or mid_u > 0.90:
                warnings.append(
                    f"Metaphor cutaway {ms.get('id')} lands at {mid_u*100:.0f}% runtime (recommended 70-80% factual pivot window)."
                )

    # 6. Dialogue & Portrait Scale Checks (9:16 45-70% rule + anti-static dead framing + billboard warning)
    for s in shots:
        sid = s.get("id", "?")
        framing = str(s.get("framing", "")).upper()
        cam = s.get("camera", {})
        f_pos = cam.get("from", {}).get("pos", [0, 2, 5])
        fov = float(cam.get("from", {}).get("fov", 46))
        chars = s.get("characters") or []

        if framing in {"MEDIUM", "TWO_SHOT_3Q"} and chars:
            for ch in chars:
                if str(ch.get("view_mode", ch.get("facing", ""))).lower() in {"front"} and not ch.get("yaw_deg"):
                    warnings.append(f"Character '{ch.get('name')}' in {sid} uses 'facing: front'; prefer 3/4 ('right'/'left'), profile, or OTS.")
                cpos = ch.get("pos", [0, 0, 0])
                dist = max(0.8, math.sqrt((f_pos[0] - cpos[0]) ** 2 + (f_pos[1] - (cpos[1] + 1.0)) ** 2 + (f_pos[2] - cpos[2]) ** 2))
                vis_h = 2.0 * dist * math.tan(math.radians(fov) * 0.5)
                pct = float(ch.get("height", 2.4)) / max(0.1, vis_h)
                if pct < 0.36:
                    errors.append(
                        f"Portrait scale too small in {sid} ({framing}): character '{ch.get('name')}' occupies ~{pct*100:.0f}% vertical height (target 45-70%). Pull camera closer."
                    )
                elif pct < 0.45 or pct > 0.78:
                    warnings.append(
                        f"Portrait scale notice in {sid} ({framing}): '{ch.get('name')}' is ~{pct*100:.0f}% vertical height (ideal 45-70%)."
                    )

        # Verb-to-Visual State Change check
        if chars and not s.get("props") and not s.get("particles") and not s.get("light_sweep"):
            has_motion = any(
                ch.get("move_to")
                or ch.get("actions")
                or (ch.get("pose", "idle") not in {"idle"})
                or ch.get("reach_target")
                for ch in chars
            )
            if not has_motion:
                errors.append(f"Verb-to-Visual State Change failed in {sid}: characters stand completely static in 'idle' with no animated props or state changes.")

    # Dialogue framing diversity warning if many character shots exist
    char_shots = [s for s in shots if len(s.get("characters") or []) >= 2]
    if len(char_shots) >= 4:
        dial_types = {str(s.get("framing", "")).upper() for s in char_shots}
        if not (dial_types & {"OTS", "TWO_SHOT_3Q", "REACTION_CU"}):
            warnings.append("Multi-character beats should alternate between OTS, TWO_SHOT_3Q, and REACTION_CU framings.")

    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Pre-render QA audit for stickman-3d-shorts storyboards.")
    parser.add_argument("--storyboard", required=True, help="Path to storyboard.json")
    parser.add_argument("--audio-analysis", default=None, help="Optional path to audio_analysis.json for duration guardrail")
    args = parser.parse_args()

    sb = json.loads(Path(args.storyboard).read_text(encoding="utf-8"))
    aa = json.loads(Path(args.audio_analysis).read_text(encoding="utf-8")) if args.audio_analysis else None

    errors, warnings = audit_storyboard(sb, aa)
    for w in warnings:
        print(f"[WARN] {w}")
    if errors:
        print(f"\nSTORYBOARD QA REJECTED ({len(errors)} error(s)):", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print(f"Storyboard QA PASSED ({len(sb.get('shots', []))} shots, {len(warnings)} warning(s)).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
