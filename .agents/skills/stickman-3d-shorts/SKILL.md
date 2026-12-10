---
name: stickman-3d-shorts
description: >-
  Generate animated 9:16 vertical Shorts inside a unified 3D cel-shaded scene graph (Three.js
  MeshToon + global inverted-hull ink outlines, articulated 3D characters with OTS/3/4/profile
  blocking, diegetic 3D props, visual-metaphor cutaways, 3-act lighting/DOF grading, and
  automated pre/post-render QA gates) layered over a clean Gemini TTS voiceover with CC0 Foley
  SFX, 4-stage music, and zero-gap 1-3 word captions.
---

# stickman-3d-shorts: Unified 3D Cel-Shaded Shorts Pipeline

Turn **one uploaded Gemini TTS Voiceover file** into a finished `1080x1920`, `30 fps` vertical animated Short rendered inside a **unified 3D Three.js cel-shaded world** (`engine/renderer.html` + modular 3D engine `.mjs` layers) with global `#141414` black ink contour outlines, articulated 3D cel-shaded characters, diegetic in-world exposition props, a dedicated visual-metaphor cutaway, automatic 3-act lighting/DOF grading, and mandatory pre-render & post-render QA gates.

## Core Architecture Rules (Mandatory)
1. **Unified 3D Cel-Shading & Global Ink Outlines:** Every 3D environment, prop, botanical foliage cluster, furniture item, and articulated 3D character renders with `MeshToonMaterial` + consistent `#141414` inverted-hull ink contour outlines (`addToonOutline`) and grounded XZ contact shadows (`makeGroundContactShadow`) — **zero flat 2D character billboards, zero character white glow halos, zero floating unanchored geometry.**
2. **True 3D Multi-Angle Character Direction:** Characters orient in full 3D (`three_quarter`, `profile`, `back`/`ots`, `front` via `view_mode` / `yaw_deg`) with articulated limbs, 3D hats, 3D hand-anchored props, and `12` curved-face expressions. In medium & dialogue shots (`MEDIUM`, `TWO_SHOT_3Q`), frame characters at **45–70% of vertical frame height** — avoid distant walls/ceilings overhead.
3. **Diegetic Storytelling (Zero HUD Banners or Speed Lines):** NEVER use floating top banners, text pills, `badge_tag`, HUD `stamp_overlay`, or anime radial `speed_lines`. Put dates, locations, headlines, and gags inside **3D physical props** (`wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`).
4. **Verb-to-Visual State Change Rule:** Translate every physical action verb in the script into real 3D keyframed motion (`move_to`, `rot_to`, `color_to`, `break_at`, `stamp_at`, `tilt_from/to`, particles, or `light_sweep` shadows sweeping faces/walls) — never leave characters standing idle waving props at camera.
5. **Master Voiceover Integrity & End-Frame Guardrail:** Leave all spoken Gemini TTS words intact (only trim trailing silence/click artifacts past `last_word_end + 0.18s`), verify no final-word stutter/clipping, and enforce duration `>= max(vo_duration + 0.6s, last_word_end + 0.6s)`.

## Prerequisites
- `ffmpeg` and `ffprobe` on `PATH`
- Python 3.10+ with `faster-whisper`, `numpy`, `scipy`
- Node.js with `three` and `playwright-core` installed under `./engine`

## End-to-End Pipeline

Create a working folder `output/<project>/` and run these stages in strict order:

### 1. Force-Align & QA-Clean Gemini TTS Audio
```powershell
python ".agents/skills/stickman-3d-shorts/scripts/analyze_audio.py" `
  --audio "<path/to/gemini_tts_vo>" `
  --out "output/<project>/audio_analysis.json" `
  --model base.en
```
Produces `vo_clean.wav` (trailing silence/artifact trimmed past final word), `audio_qa` stutter/clip diagnostics, act/framing `suggested_shots` (with ~70–80% `METAPHOR_CUTAWAY` slot), and zero-gap `1–3` word `captions`.

### 2. Plan Visuals (`scene_plan.md`) & Write `storyboard.json`
**Do NOT write `storyboard.json` before completing `output/<project>/scene_plan.md`.** Follow [scene-planning.md](./references/scene-planning.md), [style-bible.md](./references/style-bible.md), and [storyboard-schema.md](./references/storyboard-schema.md):
- **Minimum 12–16 unique camera setups** per 60s video (`2.2–3.5s` beats), active handheld/dolly/orbit/crane micro-motion, **<= 2 consecutive similar camera framings**, and **no static backdrop composition exceeding 20% of shots or runtime**.
- **Shot Archetype Mix:** Opening hook (`0–5s`: `MACRO_ECU` or `ESTABLISHING_PUSH`), dialogue alternation (`OTS` back-of-head, `TWO_SHOT_3Q`, `REACTION_CU`), **`>= 2` dedicated `INSERT` close-ups**, **`>= 1` scale-contrast shot** (`WIDE_SCALE` / `BIRDS_EYE` / `SILHOUETTE`), and **1 mandatory `metaphor_cutaway`** factual-pivot scene (~70–80% runtime).
- Extend [assets3d.mjs](./engine/assets3d.mjs) or [environments3d.mjs](./engine/environments3d.mjs) with grounded, ink-outlined 3D props/sets before writing `storyboard.json` if the script requires bespoke objects.

### 3. Automated Pre-Render Storyboard QA Gate (Mandatory)
```powershell
python ".agents/skills/stickman-3d-shorts/scripts/audit_storyboard.py" `
  --storyboard "output/<project>/storyboard.json" `
  --audio-analysis "output/<project>/audio_analysis.json"
```
Must exit `0`. Fix any reported setup count, anti-repetition, backdrop cap (`>20%`), missing `metaphor_cutaway`, portrait scale (`<45%`), or banned HUD/speed-line violation before proceeding. (`render_video.mjs` also runs this gate automatically on full renders.)

### 4. Mix `-14 LUFS` Clean VO + CC0 Foley SFX + 4-Stage Music
```powershell
python ".agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py" `
  --audio "output/<project>/vo_clean.wav" `
  --storyboard "output/<project>/storyboard.json" `
  --out "output/<project>/mix.wav"
```

### 5. Smoke Test, Full Render & Post-Render QA Gate
1. **6-second smoke test:**
   ```powershell
   node ".agents/skills/stickman-3d-shorts/engine/render_video.mjs" `
     --storyboard "output/<project>/storyboard.json" `
     --captions "output/<project>/audio_analysis.json" `
     --audio-wav "output/<project>/mix.wav" `
     --max-seconds 6 `
     --out "output/<project>/test_6s.mp4"
   ffmpeg -y -v error -i "output/<project>/test_6s.mp4" -vf "fps=4/6,scale=360:640,tile=4x1" -frames:v 1 "output/<project>/test_6s_sheet.jpg"
   ```
   Inspect `test_6s_sheet.jpg` via `read_file` to verify 3D black ink outlines, character scale (`45–70%`), ground contact shadows, lighting/DOF cohesion, and lower-third captions.
2. **Full Render + Post-Render QA Gate:**
   ```powershell
   node ".agents/skills/stickman-3d-shorts/engine/render_video.mjs" `
     --storyboard "output/<project>/storyboard.json" `
     --captions "output/<project>/audio_analysis.json" `
     --audio-wav "output/<project>/mix.wav" `
     --out "output/<project>/final.mp4"

   python ".agents/skills/stickman-3d-shorts/scripts/verify_video.py" `
     --video "output/<project>/final.mp4" `
     --captions "output/<project>/audio_analysis.json" `
     --storyboard "output/<project>/storyboard.json" `
     --sheet "output/<project>/preview_sheet.jpg"
   ```
   Finally inspect both `all_shots_sheet.jpg` and `preview_sheet.jpg` via `read_file` before delivering `final.mp4`.
