# Stickman 3D Shorts — Antigravity Skill

Turn **a single narration audio file** into a finished `1080x1920` (`9:16`, `30 fps`) vertical animated Short rendered inside a **unified stylized 3D WebGL scene graph** (Three.js `MeshToonMaterial` + painterly PBR textures + 2D cel-shaded stick-figure rigs) with 6 camera grammar moves, 4-stage dynamic music, synced foley SFX, and zero-gap 1–3 word captions.

---

## Features

- **Unified 3D/2.5D Hybrid Scene Graph (`engine/renderer.html`)**
  - **Zero photorealistic AI background clashing:** Every environment (`intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`) is built natively in Three.js using beveled low-poly geometry, `MeshToonMaterial`, procedural painterly noise/wood/brick/tile textures, specular puddles/metal/glass highlights, and warm-vs-cool lighting palettes.
  - **Mandatory 3-Layer Spatial Depth:** Every shot contains a Foreground Occluder closer to camera than the characters, a Midground Action Plane with grounded contact shadows, and a Background World with atmospheric fog and stylized sky.
  - **Volumetric Additive Lights & Particles:** Flashlights, lanterns, sirens, and signals cast real 3D PointLights and soft additive volumetric glow cones alongside `wood_chips`, `dust_puffs`, `debris`, and `sparks`.

- **2D Cel-Shaded Character Rigs in 3D Space**
  - Charcoal `#141414` outlines, warm-ivory `#FFFDF7` heads with crescent shadows & directional rim highlights, `>= 3` costume details per outfit, and quadratic bezier curved tapered limbs with explicit prop-holding hands.
  - **12 Swappable Face States:** `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`.
  - **12-Principles Micro-Motion:** Anticipation pull-backs, squash-and-stretch, white motion-smear arcs on fast swings, blinking, weight shifting, and mid-shot `actions[]` timelines.

- **6-Move Camera Choreography Grammar**
  - `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC` (`45°–120°`), `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, and `IMPACT_SHAKE` (`150ms` damped spring), keeping beat lengths crisp (`2.2–3.5s`) with `<= 2.5s` max static hold and Perspective Lock along the 3D road/ground plane.

- **Hybrid Audio Stack (`analyze_audio.py` & `generate_audio_mix.py`):**
  - Uses your uploaded **Gemini TTS VO untouched** (`vo_duration + 0.6s` minimum duration guardrail—never regenerating TTS or splicing spoken words) for word-level forced alignment (`faster-whisper`).
  - Builds zero-gap **1–3 word captions** at `Y = 75.5%` with `0.88 → 1.04 → 1.0` `80ms` entry scale-pop.
  - Mixes `-14 LUFS` centered VO, a **local CC0 Foley `.wav` library (`assets/sfx/`)** with organic pitch/gain jitter (and filtered synthesis fallback, zero raw sine-wave beeps), and a 4-stage evolving underscore (`setup → conflict → pre-climax drop → climax → reveal + 0.6s outro tail lift`) sidechain-ducked `-18 to -22 dB`.

---

## Repository Structure

```text
.agents/skills/stickman-3d-shorts/
├── SKILL.md                        # 5-step unified 3D workflow
├── requirements.txt                # faster-whisper, numpy, scipy
├── engine/
│   ├── package.json                # three, playwright-core
│   ├── renderer.html               # Unified 3D toon/PBR engine + 2D cel rig + camera grammar + captions
│   └── render_video.mjs            # Headless Chrome -> FFmpeg frame-accurate muxer (supports --max-seconds smoke test)
├── assets/sfx/                     # Curated CC0 Foley .wav library (with LICENSE.md)
├── references/
│   ├── scene-planning.md           # Pre-production script & visual planning protocol
│   ├── style-bible.md              # Unified 3D/cel style, depth, motion & audio spec
│   └── storyboard-schema.md        # Full JSON schema & supported enums
└── scripts/
    ├── analyze_audio.py            # Untouched Gemini TTS forced alignment + zero-gap 1-3 word captions
    ├── generate_audio_mix.py       # -14 LUFS VO + 4-stage dynamic music + CC0 foley SFX
    └── verify_video.py             # FFprobe verification + 4x2 contact sheet
```

---

## Prerequisites & Installation

- **Python 3.10+**, **Node.js 18+**, **`ffmpeg`/`ffprobe`** on `PATH`, and **Chrome/Edge**.
- Copy `.agents/skills/stickman-3d-shorts/` into your workspace `.agents/skills/` (or `~/.gemini/config/skills/` globally) and run:
  ```bash
  pip install -r .agents/skills/stickman-3d-shorts/requirements.txt
  cd .agents/skills/stickman-3d-shorts/engine && npm install
  ```

---

## CLI Quick Reference

```powershell
# 1. Force-align untouched Gemini TTS VO & extract zero-gap 1-3 word captions
python .agents/skills/stickman-3d-shorts/scripts/analyze_audio.py --audio gemini_vo.wav --out output/proj/audio_analysis.json

# 2. Mix -14 LUFS VO + 4-stage dynamic music + CC0 foley SFX
python .agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py --audio gemini_vo.wav --storyboard output/proj/storyboard.json --out output/proj/mix.wav

# 3. Quick 6s pre-render verification test + contact sheet
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --max-seconds 6 --out output/proj/test_6s.mp4

# 4. Full render 1080x1920 @ 30fps unified 3D MP4 & verify
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --out output/proj/final.mp4
python .agents/skills/stickman-3d-shorts/scripts/verify_video.py --video output/proj/final.mp4 --sheet output/proj/preview_sheet.jpg
```
