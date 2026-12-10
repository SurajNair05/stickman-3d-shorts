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

BANNED_METAPHOR_PROPS = {
    "balance_scale",
    "gear_cluster",
    "domino_row",
    "lever_fulcrum",
    "signal_wave_display",
}

BANNED_GENERIC_STRINGS = {
    "CASE REPORT",
    "BREAKING NEWS",
    "SYSTEM ONLINE",
    "VERIFIED",
    "SIGN",
    "THE TIMES",
}

MODERN_SLANG_TERMS = {
    "WAIT WHAT",
    "NO WAY",
    "VIRAL",
    "CLICK HERE",
    "SUBSCRIBE",
    "OMG",
    "LITERALLY",
    "HACKED",
    "APP STORE",
    "WIFI",
}

EXTERIOR_ENVS = {
    "intersection",
    "road_chase",
    "alley_dumpster",
    "tropical_shore",
    "greenwich_observatory",
    "london_street",
    "trench",
}

INDOOR_SOLID_PROPS = {"table", "desk", "map_table", "podium", "crate", "labeled_crate", "box"}
IDENTITY_LOCK_KEYS = ("palette", "outfit", "hat", "hair", "glasses", "mustache", "height", "scale", "role")

INSERT_FRAMINGS = {"INSERT", "MACRO_ECU"}
SCALE_FRAMINGS = {"WIDE_SCALE", "BIRDS_EYE", "SILHOUETTE", "CRANE_WIDE"}
DIALOGUE_FRAMINGS = {"OTS", "TWO_SHOT_3Q", "REACTION_CU", "MEDIUM"}
HOOK_FRAMINGS = {"MACRO_ECU", "ESTABLISHING_PUSH", "CRANE_REVEAL", "INSERT"}


def hex_rel_luma(hex_str: str | None) -> float | None:
    if not isinstance(hex_str, str):
        return None
    s = hex_str.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return None
    try:
        r, g, b = int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0
    except ValueError:
        return None
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def collect_prop_texts(prop: dict[str, Any]) -> list[str]:
    texts: list[str] = []
    for k in ("text", "pre_text", "post_text", "stamp_text", "header", "masthead", "label"):
        v = prop.get(k)
        if isinstance(v, str) and v.strip():
            texts.append(v.strip())
    for list_key in ("lines", "pre_lines", "post_lines"):
        for ln in (prop.get(list_key) or []):
            t = ln if isinstance(ln, str) else (ln.get("text") if isinstance(ln, dict) else "")
            if isinstance(t, str) and t.strip():
                texts.append(t.strip())
    for pt in (prop.get("parts") or []):
        if isinstance(pt, dict):
            texts.extend(collect_prop_texts(pt))
    return texts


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
            if not (ms.get("props") or []):
                errors.append(
                    f"Metaphor cutaway {ms.get('id')} has no bespoke domain/analogy props; build script-specific 'analogy_object' props."
                )
            mid_u = (float(ms.get("start", 0.0)) + float(ms.get("end", 0.0))) * 0.5 / total_dur
            if mid_u < 0.50 or mid_u > 0.90:
                warnings.append(
                    f"Metaphor cutaway {ms.get('id')} lands at {mid_u*100:.0f}% runtime (recommended 70-80% factual pivot window)."
                )

    # 6. Round-2 Character Registry, Silhouette Distinction & Accessory-Lock Check
    manifest = sb.get("characters_manifest")
    any_chars = any(s.get("characters") for s in shots)
    if any_chars and (not isinstance(manifest, dict) or len(manifest) == 0):
        errors.append(
            "Missing top-level 'characters_manifest' dictionary locking every recurring character's "
            "palette, outfit, hat, hair, glasses, mustache, and height/scale."
        )
    if isinstance(manifest, dict) and len(manifest) > 0:
        antagonists: list[tuple[str, dict[str, Any]]] = []
        others: list[tuple[str, dict[str, Any]]] = []
        for cid, mspec in manifest.items():
            role = str(mspec.get("role", "")).lower()
            if role in {"antagonist", "villain", "rival"}:
                antagonists.append((cid, mspec))
            else:
                others.append((cid, mspec))
            # Check anti-black-crush on manifest outfit colors
            pal = mspec.get("palette") or {}
            for pk in ("coat", "vest", "shirt"):
                lum = hex_rel_luma(pal.get(pk))
                if lum is not None and lum < 0.035:
                    errors.append(
                        f"Manifest '{cid}' palette.{pk} ({pal.get(pk)}) is near pure black (luma {lum:.3f} < 0.035) and will crush to black."
                    )
        for aid, aspec in antagonists:
            a_coat = str((aspec.get("palette") or {}).get("coat", "")).lower()
            for oid, ospec in others:
                o_coat = str((ospec.get("palette") or {}).get("coat", "")).lower()
                same_outfit_hat = (
                    aspec.get("outfit") == ospec.get("outfit")
                    and (aspec.get("hat") or "none") == (ospec.get("hat") or "none")
                )
                if same_outfit_hat and a_coat and a_coat == o_coat:
                    errors.append(
                        f"Distinct silhouette violation: antagonist '{aid}' shares identical outfit/hat/coat color ({a_coat}) with '{oid}'."
                    )

    is_historical_story = any(
        kw in json.dumps({k: v for k, v in sb.items() if k != "shots"}).lower()
        for kw in ("18", "190", "191", "192", "193", "194", "victorian", "greenwich", "london_street", "trench", "ww1", "ww2")
    ) or any(str(s.get("env", "")).lower() in {"greenwich_observatory", "london_street", "clock_shop", "trench"} for s in shots)

    # 7. Dialogue, Scale, Literal Motion, Diegetic Text, Props, Enclosure & Luminance Checks
    seen_char_looks: dict[str, dict[str, Any]] = {}
    for s_idx, s in enumerate(shots):
        sid = s.get("id", "?")
        dur_s = max(0.0, float(s.get("end", 0.0)) - float(s.get("start", 0.0)))
        framing = str(s.get("framing", "")).upper()
        env = str(s.get("env", "intersection")).lower()
        cam = s.get("camera", {})
        f_pos = cam.get("from", {}).get("pos", [0, 2, 5])
        t_pos = cam.get("to", {}).get("pos", f_pos)
        fov = float(cam.get("from", {}).get("fov", 46))
        chars = s.get("characters") or []
        props = s.get("props") or []
        is_sil = s.get("silhouette") is True or framing == "SILHOUETTE"

        # 7a. Character manifest identity lock & black-crush guard
        for ch in chars:
            cid = ch.get("id")
            if isinstance(manifest, dict) and manifest:
                if not cid or cid not in manifest:
                    errors.append(f"Character '{ch.get('name', '?')}' in {sid} is not registered in 'characters_manifest'.")
                else:
                    mspec = manifest[cid]
                    for lk in IDENTITY_LOCK_KEYS:
                        if lk in ch and ch[lk] != mspec.get(lk):
                            errors.append(
                                f"Character accessory/identity drift in {sid} for '{cid}': '{lk}' changed from manifest {mspec.get(lk)!r} to {ch[lk]!r}."
                            )
            else:
                ident = str(cid or ch.get("name") or "")
                if ident:
                    snap = {lk: ch.get(lk) for lk in ("hat", "hair", "outfit", "glasses", "mustache", "palette") if lk in ch}
                    if ident in seen_char_looks:
                        for lk, lv in snap.items():
                            if lk in seen_char_looks[ident] and seen_char_looks[ident][lk] != lv:
                                errors.append(f"Character '{ident}' drifted '{lk}' in {sid}: {seen_char_looks[ident][lk]!r} -> {lv!r}.")
                    seen_char_looks.setdefault(ident, {}).update(snap)

            expr = str(ch.get("expr", "")).lower()
            if expr == "anime_locked_in_glint" and ch.get("allow_sci_fi_eyes") is not True:
                errors.append(
                    f"Arbitrary glowing sci-fi eye expression 'anime_locked_in_glint' used in {sid} without 'allow_sci_fi_eyes: true'. Use 'sharp_focus' instead."
                )

            if not is_sil:
                pal = ch.get("palette") or (manifest.get(cid, {}).get("palette") if isinstance(manifest, dict) and cid in manifest else {}) or {}
                for pk in ("coat", "vest", "shirt"):
                    lum = hex_rel_luma(pal.get(pk))
                    if lum is not None and lum < 0.035:
                        errors.append(f"Character '{ch.get('name', cid)}' in {sid} has pure black palette.{pk} ({pal.get(pk)}).")

        # 7b. Prop checks: banned metaphor props, banned placeholder strings, pre/post sync, stage collision
        for pr in props:
            pk = str(pr.get("kind", "")).lower()
            if pk in BANNED_METAPHOR_PROPS:
                errors.append(
                    f"Banned generic metaphor prop '{pk}' in {sid}. Replace with script-specific 'analogy_object' / domain prop."
                )
            if pr.get("eye_glow") and pr.get("allow_sci_fi_eyes") is not True:
                errors.append(f"Arbitrary prop eye_glow in {sid} is banned unless explicitly justified.")

            if pk in {"wall_sign", "plaque", "newspaper", "stamped_document", "wall_calendar", "monitor_screen", "analogy_object", "smartphone", "labeled_crate"}:
                texts = collect_prop_texts(pr)
                if pk in {"wall_sign", "plaque", "newspaper", "stamped_document", "wall_calendar", "monitor_screen"} and not texts:
                    errors.append(f"Diegetic prop '{pk}' in {sid} has no text/lines authored.")
                for txt in texts:
                    up = " ".join(txt.upper().split())
                    if up in BANNED_GENERIC_STRINGS:
                        errors.append(f"Banned generic template string '{txt}' on '{pk}' in {sid}. Author bespoke story-specific copy.")
                    if is_historical_story and any(sl in up for sl in MODERN_SLANG_TERMS):
                        errors.append(f"Anachronistic modern slang '{txt}' on '{pk}' in historical {sid}.")

                if pk == "stamped_document" and pr.get("stamp_at") is not None:
                    has_pre = bool(pr.get("pre_text") or pr.get("pre_lines") or pr.get("header"))
                    has_post = bool(pr.get("post_text") or pr.get("stamp_text") or pr.get("text"))
                    if not (has_pre and has_post):
                        errors.append(
                            f"'stamped_document' with stamp_at in {sid} must separate pre-stamp ('pre_text'/'pre_lines') and post-stamp ('post_text'/'stamp_text') states."
                        )
                    if float(pr["stamp_at"]) > max(0.2, dur_s - 0.15):
                        errors.append(f"'stamped_document' stamp_at={pr['stamp_at']}s occurs too close to shot end ({dur_s:.2f}s) in {sid}.")

            # Prop-to-character depth collision check (prevent podium/desk fusion)
            if pk in INDOOR_SOLID_PROPS and pr.get("pos"):
                ppos = pr["pos"]
                for ch in chars:
                    cpos = ch.get("pos", [0, 0, 0])
                    if abs(cpos[0] - ppos[0]) < 0.72 and abs(cpos[2] - ppos[2]) < 0.44 and abs(cpos[1] - ppos[1]) < 0.6:
                        errors.append(
                            f"Prop-character fusion in {sid}: '{ch.get('name', ch.get('id'))}' at {cpos} overlaps solid '{pk}' at {ppos}. Offset Z by >= 0.55m."
                        )

        if env == "podium":
            # Built-in podium sits at [0, 0, 1.30]
            for ch in chars:
                cpos = ch.get("pos", [0, 0, 0])
                if abs(cpos[0]) < 0.72 and 0.85 < cpos[2] < 1.72:
                    errors.append(f"Character at {cpos} fuses into built-in podium ([0, 0, 1.30]) in {sid}. Place behind at z <= 0.75.")

        # 7c. Exterior Enclosure & World-Edge Void Check
        if env in EXTERIOR_ENVS:
            if s.get("enclosure") is False:
                errors.append(f"Exterior enclosure disabled in {sid}; all exteriors must keep 360-degree horizon enclosure.")
            for ch in chars:
                cpos = ch.get("pos", [0, 0, 0])
                if abs(cpos[0]) > 14.0 or cpos[2] < -42.0 or cpos[2] > 16.0:
                    errors.append(f"Character placed past enclosed exterior set bounds at {cpos} in {sid}.")
        elif env == "custom_exterior" and s.get("enclosure") is not True:
            errors.append(f"Un-enclosed 'custom_exterior' in {sid} risks world-edge horizon void; use an enclosed exterior preset or set enclosure: true with horizon props.")

        # 7d. Lighting floor & Silhouette focal-anchor check
        if s.get("ambient_override") is not None and float(s["ambient_override"]) < 0.16 and not is_sil:
            errors.append(f"Low ambient_override ({s['ambient_override']}) in {sid} violates anti-black-crush ambient floor.")
        if is_sil:
            if not chars and not props:
                errors.append(f"SILHOUETTE shot {sid} has no characters or props to rim-light.")
            proto_list = [c for c in chars if str(c.get("role", "")).lower() == "protagonist" or c.get("silhouette") is False]
            if len(chars) >= 2 and proto_list:
                pp = proto_list[0].get("pos", [0, 0, 0])
                for oc in chars:
                    if oc is proto_list[0]:
                        continue
                    op = oc.get("pos", [0, 0, 0])
                    if abs(op[0] - pp[0]) < 0.45 and op[2] > pp[2] and abs(op[1] - pp[1]) < 0.5:
                        errors.append(f"Silhouette protagonist occlusion in {sid}: crowd figure at {op} blocks focal protagonist at {pp}.")

        # 7e. 9:16 Portrait Scale Rule (45-70% vertical frame height target)
        if framing in {"MEDIUM", "TWO_SHOT_3Q"} and chars:
            for ch in chars:
                if str(ch.get("view_mode", ch.get("facing", ""))).lower() in {"front"} and not ch.get("yaw_deg"):
                    warnings.append(f"Character '{ch.get('name', ch.get('id'))}' in {sid} uses 'facing: front'; prefer 3/4 ('right'/'left'), profile, or OTS.")
                cpos = ch.get("pos", [0, 0, 0])
                m_h = manifest.get(ch.get("id", ""), {}).get("height") if isinstance(manifest, dict) else None
                ch_h = float(ch.get("height") or m_h or 2.4)
                dist = max(0.8, math.sqrt((f_pos[0] - cpos[0]) ** 2 + (f_pos[1] - (cpos[1] + 1.0)) ** 2 + (f_pos[2] - cpos[2]) ** 2))
                vis_h = 2.0 * dist * math.tan(math.radians(fov) * 0.5)
                pct = ch_h / max(0.1, vis_h)
                if pct < 0.36:
                    errors.append(
                        f"Portrait scale too small in {sid} ({framing}): '{ch.get('name', ch.get('id'))}' occupies ~{pct*100:.0f}% height (target 45-70%). Pull camera closer."
                    )
                elif pct < 0.45 or pct > 0.78:
                    warnings.append(
                        f"Portrait scale notice in {sid} ({framing}): '{ch.get('name', ch.get('id'))}' is ~{pct*100:.0f}% height (ideal 45-70%)."
                    )

        # 7f. Literal Action / Beat-1 & Verb-to-Visual State Change Check
        has_prop_anim = any(
            any(pr.get(k) is not None for k in ("move_to", "to", "rot_to", "scale_to", "color_to", "break_at", "stamp_at", "fall_at", "sync_at", "change_at", "spin"))
            or any(isinstance(pt, dict) and (pt.get("animate") or pt.get("change_at") is not None) for pt in (pr.get("parts") or []))
            or pr.get("kind") in {"pocket_watch", "grandfather_clock", "gauge_dial", "soup_bowl", "sync_ring", "pulse_ring", "circuit_breaker", "warship_3d", "plane_3d", "car_3d"}
            for pr in props
        )
        has_char_anim = any(
            ch.get("move_to")
            or ch.get("actions")
            or ch.get("reach_target")
            or ch.get("prop")
            or (ch.get("pose", "idle") not in {"idle"})
            for ch in chars
        )
        cam_travel = math.sqrt((t_pos[0] - f_pos[0]) ** 2 + (t_pos[1] - f_pos[1]) ** 2 + (t_pos[2] - f_pos[2]) ** 2)
        if chars and not props and not s.get("particles") and not s.get("light_sweep") and not has_char_anim:
            errors.append(f"Verb-to-Visual State Change failed in {sid}: characters stand completely static in 'idle' with no animated props or state changes.")

        beat_txt = str(s.get("narration") or s.get("action") or "").lower()
        if s_idx == 0 and not has_char_anim and not has_prop_anim and not s.get("particles") and cam_travel < 0.4:
            errors.append(f"Opening Beat 1 ({sid}) must show literal visible motion (character movement, animated prop, particles, or >=0.4m camera travel).")
        if beat_txt and any(v in beat_txt for v in ("stamp", "crash", "collide", "enter", "open", "sync", "tap", "touch")):
            if not (has_char_anim or has_prop_anim or cam.get("shake")):
                errors.append(f"Literal action verb in {sid} narration ('{beat_txt[:60]}...') has no animated character action, prop trigger, or camera shake.")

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
