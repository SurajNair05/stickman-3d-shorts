# Stickman 3D Shorts — Antigravity Skill

Turn **a single uploaded Gemini TTS narration audio file** into a finished `1080x1920` (`9:16`, `30 fps`) vertical animated Short rendered inside a **unified stylized 3D WebGL scene graph** (Three.js `MeshToonMaterial` + `#141414` cartoon prop outlines + crisp 2D cel-shaded stick-figure rigs) driven directly by word-aligned speech timings, CC0 Foley SFX, 3 contrasting music phases, and global uninterrupted `1–3` word captions.

---

## Key Features

- **Unified 3D/2.5D Hybrid Engine (`engine/renderer.html` + `render_video.mjs`)**
  - **Cohesive Toon Aesthetic (Zero AI Photo Clash or Plastic Glare):** All environments (`intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`, `ocean_warship`, `warship_deck`, `tropical_shore`, `sky_aerial`) use 4-band `MeshToonMaterial` + matte high-roughness (`>= 0.85`, `metalness: 0`) procedural painterly textures with `#141414` `EdgesGeometry` ink outlines on hero 3D props.
  - **Upgraded Hero Props & `.glb` Support:** Beveled outlined cars with interior drivers behind translucent tinted glass & spinning wheels, WW2 warships (`warship_3d` w/ progressive foliage camo `0–3`), monoplanes (`plane_3d`), palm trees, island domes, 3-lamp circular traffic signals, rich 5–6+ prop interiors, plus `GLTFLoader` support for local `.glb` props placed in `assets/models/`.
  - **Mandatory 3-Layer Spatial Depth & Safe Framing:** Every shot layers a Foreground Occluder, Midground Action Plane with grounded contact shadows, and Background World/Sky Dome while keeping active characters cleanly inside `X = 18%–82%`.

- **Crisp 2D Cel-Shaded Character Rigs**
  - Thick `#141414` charcoal outlines, warm-ivory `#FAF6EB` shaded heads with directional crescent shadows (no fuzzy outer halo), `>= 3` costume details per outfit (`police`, `scientist`, `suit`, `hoodie`, `soldier_*`, `general_officer`, `navy_captain`, `navy_sailor`), curved quadratic-bezier limbs with endpoint-attached gripping hands & props, breathing, blinking, and motion smear arcs.
  - **12 Swappable Face Expressions:** `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`.

- **Fast Dynamic Pacing, Camera Grammar & Visual Gags**
  - **Hard `<= 3.0s` Shot Limit:** Cuts across Wide → Medium → Close-Up / Insert → Reaction (`12–16` distinct shots/angles per 35s) with zero reused camera angles and **6 named moves** (`CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, `IMPACT_SHAKE`).
  - **Built-in Flashbacks & Comedy Stamps:** Supports warm `sepia_flashback` vignettes, `badge_tag` callouts, animated `stamp_overlay` verdict slams, police sirens, speed lines, and ground-impact dust/sparks.

- **Hybrid Audio Stack (`analyze_audio.py` & `generate_audio_mix.py`)**
  - **Untouched Gemini TTS Master VO:** Never regenerates TTS or trims/alters spoken words; aligns exact word timestamps with `faster-whisper` and enforces an end-frame duration guardrail (`vo_duration + 0.6s` minimum).
  - **Global Top-Level Subtitles:** Uninterrupted `1–3` word cues rendered on `#overlay2d` above all 3D layers and cut dips (`Y = 75.5%`, `<= 0.45s` gaps bridged, `0.88 → 1.04 → 1.0` `80ms` entry scale-pop).
  - **CC0 Foley Library (`assets/sfx/`) + 3-Phase Music:** Resolves `34` curated CC0 1.0 Public Domain `.wav` Foley files with per-trigger pitch (`±5%`) & gain (`±1.5 dB`) jitter (`-8 to -14 dB` peak, zero raw sine-wave beeps), mixed under a **3-phase contrasting music bed** (**Setup Groove → Dark Mystery/Tension Pad after `0.3s` pre-climax drop → Light Comedic Reveal + `0.6s` outro lift**) smoothly sidechain-ducked `-18 to -22 dB` below `-14 LUFS` VO.

- **6-Second Smoke Verification (`--max-seconds 6`)**
  - Built-in fast preview mode in `render_video.mjs` + `verify_video.py` to inspect foreground occlusion, contact shadows, safe framing, subtitle lock, and mix balance before full rendering.

---

## Repository Structure

```text
.agents/skills/stickman-3d-shorts/
├── SKILL.md                        # 5-step hybrid audio + unified 3D workflow
├── requirements.txt                # faster-whisper, numpy, scipy
├── assets/
│   ├── sfx/                        # 34 curated CC0 1.0 Foley .wav files (+ LICENSE.md)
│   └── models/                     # Optional local stylized .glb props (loaded via GLTFLoader)
├── engine/
│   ├── package.json                # three, playwright-core
│   ├── renderer.html               # Toon/matte 3D WebGL scene graph + cel rigs + global captions
│   └── render_video.mjs            # Headless Chrome -> FFmpeg muxer (--max-seconds smoke support)
├── references/
│   ├── scene-planning.md           # Pre-production script, <=3.0s beat & gag planning guide
│   ├── style-bible.md              # Cohesive toon/cel, depth, framing & audio mix spec
│   └── storyboard-schema.md        # Full JSON schema & supported enums
└── scripts/
    ├── analyze_audio.py            # Untouched Gemini TTS forced alignment + zero-gap 1-3 word captions
    ├── generate_audio_mix.py       # -14 LUFS VO + 3-phase music + CC0 Foley SFX sampler
    └── verify_video.py             # FFprobe verification + visual contact sheet generator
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
# 1. Force-align untouched Gemini TTS VO & extract zero-gap 1-3 word captions
python .agents/skills/stickman-3d-shorts/scripts/analyze_audio.py --audio gemini_vo.wav --out output/proj/audio_analysis.json

# 2. Mix -14 LUFS VO + 3-phase dynamic music + CC0 Foley SFX
python .agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py --audio gemini_vo.wav --storyboard output/proj/storyboard.json --out output/proj/mix.wav

# 3. Quick 6s pre-render verification test + 4-frame inspection sheet
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --max-seconds 6 --out output/proj/test_6s.mp4
ffmpeg -y -v error -i output/proj/test_6s.mp4 -vf "fps=4/6,scale=360:640,tile=4x1" -frames:v 1 output/proj/test_6s_sheet.jpg

# 4. Full render 1080x1920 @ 30fps unified 3D MP4 & verify streams
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --out output/proj/final.mp4
python .agents/skills/stickman-3d-shorts/scripts/verify_video.py --video output/proj/final.mp4 --sheet output/proj/preview_sheet.jpg
```
