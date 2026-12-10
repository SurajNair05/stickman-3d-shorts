# Stickman 3D Shorts — Antigravity Skill

Turn **a single uploaded Gemini TTS narration audio file** into a finished `1080x1920` (`9:16`, `30 fps`) vertical animated Short rendered inside a **unified stylized 3D WebGL scene graph** (Three.js `MeshToonMaterial` + global `#141414` inverted-hull ink outlines + articulated 3D cel-shaded characters) driven by word-aligned speech timings, diegetic 3D storytelling, automatic 3-act lighting/DOF grading, CC0 Foley SFX, 4-stage dynamic music, zero-gap `1–3` word captions, and automated pre/post-render QA gates.

---

## Key Features

- **Unified 3D Cel-Shading & Global Ink Outline Engine (`engine/toon_core.mjs` + `assets3d.mjs` + `environments3d.mjs`)**
  - **Global Black Ink Outlines:** Screen-adaptive `#141414` inverted-hull silhouette outlines (`addToonOutline`) + internal crease lines across ALL 3D environments, props, furniture, buildings, vehicles, multi-tone cel foliage clusters (`buildFoliageCluster`), arched palm blades, and animated wavy toon water shaders (`createStylizedWaterMaterial`).
  - **Grounded Contact Shadows & Anchoring:** Eliminates character white glow/sticker artifacts in favor of flat XZ ground-projected contact shadows (`makeGroundContactShadow`), `snapToGround`, parent-child surface mounting (`mountOnSurface` / `parent`), and corner AO strips (`addCornerAOStrip`).
  - **Rich Environments & `.glb` Support:** Supports `metaphor_cutaway`, `clock_shop`, `greenwich_observatory`, `london_street`, `intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`, `ocean_warship`, `warship_deck`, `tropical_shore`, `sky_aerial`, plus local `.glb` props in `assets/models/`.

- **True 3D Articulated Character Direction (`engine/characters3d.mjs`)**
  - **360° Multi-Angle Blocking:** Full 3D articulated limbs (`pelvis → 2-bone legs → sculpted costumed torso → 3D sphere head + 3D hat + 2-bone arms → 3D hand socket`) supporting `three_quarter`, `profile`, `front`, and **`back` (`OTS` Over-the-Shoulder back-of-head)** staging with `>= 4` 3D costume details per outfit (`police`, `scientist`, `suit`, `hoodie`, `soldier_*`, `general_officer`, `navy_captain`, `navy_sailor`, `victorian_dress`, `clockmaker`, `reporter`).
  - **9:16 Portrait Scale & 12 Expressions:** Targets **45–70% vertical frame height** in medium/dialogue shots with curved front-hemisphere facial expressions (`neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`), blinking, lip-sync, and 3D motion-smear arcs.

- **Diegetic Storytelling, Metaphor Cutaways & 3-Act Lighting/DOF (`engine/renderer.html`)**
  - **Zero Floating HUD Banners or Speed Lines:** `badge_tag`, top HUD banners, and radial `speed_lines` are banned; exposition lives inside physical 3D props (`wall_sign`, `plaque`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`) and keyframed state changes (`move_to`, `rot_to`, `color_to`, `break_at`, `stamp_at`, `light_sweep`).
  - **Mandatory Visual Metaphor Cutaway:** Dedicated `metaphor_cutaway` studio stage (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`) triggered around the ~70–80% factual pivot.
  - **Automatic 3-Act Lighting & Post-Processing Grade (`GradeAndDofPass`):** Beat-driven setup/escalation/climax/resolution tonal shifts, spot/silhouette backlighting, physical `DepthTexture` depth-of-field (`MACRO_ECU`, `INSERT`, `OTS`, `rack_focus`), and `whip_pan` transitions.

- **Automated Pre-Render & Post-Render QA Gates (`scripts/audit_storyboard.py` & `verify_video.py`)**
  - **`audit_storyboard.py` (Auto-enforced by `render_video.mjs`):** Rejects `< 12` unique camera setups, banned HUD/speed-line FX, `>= 3` consecutive repeated angles/framings, static backdrops exceeding `20%` of shots or runtime, missing `>= 2` close-up `INSERT` shots, missing scale-contrast shots, missing `metaphor_cutaway`, tiny portrait scale (`< 36%`), or violated end-frame guardrails (`vo_duration + 0.6s`).
  - **`analyze_audio.py`, `generate_audio_mix.py` & `verify_video.py`:** Preserves spoken Gemini TTS words intact while trimming trailing dead silence/artifacts into `vo_clean.wav`, checks TTS final-word stutter/duplication/clipping (`audio_qa`), verifies `-14 LUFS` mix + CC0 Foley WAV SFX + ducked 4-stage music (`-18 to -22 dB`), validates bold outlined lower-third `1–3` word caption continuity, checks audio peak clipping & frame luma, and generates `preview_sheet.jpg` (`4x2`) + `all_shots_sheet.jpg`.

---

## Repository Structure

```text
.agents/skills/stickman-3d-shorts/
├── SKILL.md                        # End-to-end 5-stage pipeline & QA instructions
├── requirements.txt                # faster-whisper, numpy, scipy
├── assets/
│   ├── sfx/                        # Curated CC0 1.0 Foley .wav library (+ LICENSE.md)
│   └── models/                     # Optional local stylized .glb props (loaded via GLTFLoader)
├── engine/
│   ├── package.json                # three, playwright-core
│   ├── renderer.html               # 3-act lighting, DOF/grade composer & global captions
│   ├── toon_core.mjs               # Ink hull outlines, contact shadows, foliage, toon water & shader pass
│   ├── characters3d.mjs            # 3D articulated toon rigs, 3D hats, 12 expressions & hand props
│   ├── assets3d.mjs                # 3D vehicles, diegetic props, metaphor mechanisms & keyframers
│   ├── environments3d.mjs          # Grounded 3D environments + metaphor_cutaway stage
│   └── render_video.mjs            # Headless Chrome -> FFmpeg muxer w/ built-in storyboard QA gate
├── references/
│   ├── scene-planning.md           # Camera director, OTS/insert/metaphor planning & 45-70% framing
│   ├── style-bible.md              # Unified 3D cel-shading, diegetic props & audio mix bible
│   └── storyboard-schema.md        # Full JSON schema & supported enums
└── scripts/
    ├── analyze_audio.py            # Forced alignment, tail trim (vo_clean.wav), TTS QA & captions
    ├── audit_storyboard.py         # Automated pre-render storyboard QA gate
    ├── generate_audio_mix.py       # -14 LUFS VO + 4-stage music + CC0 Foley SFX mixer
    └── verify_video.py             # Post-render video/audio/caption QA + contact sheet builder
```

---

## Prerequisites & Installation

- **Python 3.10+**, **Node.js 18+**, **`ffmpeg`/`ffprobe`** on `PATH`, and **Chrome/Edge**.
- Copy `.agents/skills/stickman-3d-shorts/` into your workspace `.agents/skills/` (or `~/.gemini/config/skills/` globally) and install dependencies:
  ```powershell
  pip install -r .agents/skills/stickman-3d-shorts/requirements.txt
  cd .agents/skills/stickman-3d-shorts/engine; npm install
  ```

---

## CLI Quick Reference

```powershell
# 1. Force-align Gemini TTS VO, trim trailing silence & run TTS/caption QA
python .agents/skills/stickman-3d-shorts/scripts/analyze_audio.py --audio gemini_vo.wav --out output/proj/audio_analysis.json

# 2. Validate storyboard.json against all camera, anti-repetition, diegetic & metaphor gates
python .agents/skills/stickman-3d-shorts/scripts/audit_storyboard.py --storyboard output/proj/storyboard.json --audio-analysis output/proj/audio_analysis.json

# 3. Mix -14 LUFS VO + 4-stage dynamic music + CC0 Foley SFX
python .agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py --audio output/proj/vo_clean.wav --storyboard output/proj/storyboard.json --out output/proj/mix.wav

# 4. Quick 6s smoke test + 4-frame inspection sheet
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --max-seconds 6 --out output/proj/test_6s.mp4
ffmpeg -y -v error -i output/proj/test_6s.mp4 -vf "fps=4/6,scale=360:640,tile=4x1" -frames:v 1 output/proj/test_6s_sheet.jpg

# 5. Full render (runs audit_storyboard gate automatically) & post-render QA verification
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --out output/proj/final.mp4
python .agents/skills/stickman-3d-shorts/scripts/verify_video.py --video output/proj/final.mp4 --captions output/proj/audio_analysis.json --storyboard output/proj/storyboard.json --sheet output/proj/preview_sheet.jpg
```
