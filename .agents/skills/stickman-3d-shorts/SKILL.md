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
1. **Unified 3D Cel-Shading & Global Ink Outlines:** Every 3D environment, prop, botanical foliage cluster, furniture item, and articulated 3D character renders with `MeshToonMaterial`, **`>= 48–64` smooth vertex-normal segments** on heads/hats/dials/curved props, soft mood-harmonized skies, consistent `#141414` inverted-hull ink contour outlines (`addToonOutline`), and grounded XZ contact shadows — **zero flat 2D character billboards, zero character white glow halos, zero floating unanchored geometry, zero un-enclosed exterior world-edge voids.**
2. **Locked Character Registry & 3D Direction:** Define EVERY recurring character ONCE in top-level `characters_manifest` (`palette`, `outfit`, `hat`, `hair`, `glasses`, `mustache`, `height`, `role`) with **welded 3D hats, flush tailored clothing, and sculpted toon mitten hands**. Reference characters by locked `id` in every shot, enforce distinct visual silhouettes between antagonists and allies/customers, orient in full 3D (`three_quarter`, `profile`, `ots`), and frame medium/dialogue shots at **45–70% of vertical frame height**. No arbitrary glowing sci-fi eyes (`sharp_focus` is default; glowing eyes are banned unless scripted).
3. **Context-Aware Diegetic Storytelling & State Sync (Zero HUD Banners or Placeholder Copy):** NEVER use floating top banners, text pills, `badge_tag`, `stamp_overlay`, `speed_lines`, or generic template text (`"CASE REPORT"`, `"BREAKING NEWS"`, `"SYSTEM ONLINE"`, `"VERIFIED"`, `"SIGN"`). Put freshly authored, era-authentic text inside physical 3D props (`wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`), using **`pre_text`/`post_text` + `stamp_at`/`sync_at`** so stamps and status changes appear at exact impact without hand/limb clipping.
4. **Dynamic Analogy Cutaways & Verb-to-Visual Motion:** NEVER use hardcoded generic metaphor templates (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`). Extract the **concrete noun and mechanism** from the script's analogy line and build a bespoke `analogy_object` (`parts[]`) or domain cutaway prop (`smartphone`, `soup_bowl`, `circuit_breaker`, `sync_ring`, etc.). Translate every physical Beat-1 and action verb into real 3D keyframed motion, maintain minimum ambient fill floors (zero crushed black characters), and use colored rim-lit silhouettes anchored cleanly around the protagonist.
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
- **Shot Archetype Mix:** Opening hook (`0–5s`: `MACRO_ECU` or `ESTABLISHING_PUSH` with Beat-1 motion), dialogue alternation (`OTS`, `TWO_SHOT_3Q`, `REACTION_CU`), **`>= 2` dedicated `INSERT` close-ups**, **`>= 1` scale-contrast shot** (`WIDE_SCALE` / `BIRDS_EYE` / rim-lit `SILHOUETTE` with protagonist focal anchor), and **1 mandatory bespoke `metaphor_cutaway`** matching the script's concrete analogy (~70–80% runtime).
- Extend [assets3d.mjs](./engine/assets3d.mjs) or `analogy_object.parts[]` with grounded, `>= 48–64` seg ink-outlined 3D props before writing `storyboard.json` if the script requires bespoke visuals.

### 3. Automated Pre-Render Storyboard QA Gate (Mandatory)
```powershell
python ".agents/skills/stickman-3d-shorts/scripts/audit_storyboard.py" `
  --storyboard "output/<project>/storyboard.json" `
  --audio-analysis "output/<project>/audio_analysis.json"
```
Must exit `0`. Automatically blocks `<12` setups, `>20%` backdrop reuse, character accessory/color drift from `characters_manifest`, duplicate antagonist/ally silhouettes, generic metaphor templates, generic placeholder strings (`CASE REPORT`, `BREAKING NEWS`, `SYSTEM ONLINE`, etc.), anachronistic slang, un-synced `stamped_document` reveals, static Beat-1/action verbs, un-enclosed exterior world-edge voids, podium/desk fusion, and dark-crush palettes. (`render_video.mjs` also runs this gate on full renders.)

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
