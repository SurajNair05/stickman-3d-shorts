# Stickman 3D Shorts — Antigravity Skill

Turn **a single narration audio file** into a finished `1080x1920` (`9:16`, `30 fps`) vertical animated Short featuring expressive 2D stick-figure cartoon characters inside stylized 3D WebGL environments—complete with 3D camera parallax, procedural foley/UI sound effects, a sidechain-ducked 120 BPM storytelling music bed, and synced 1–2 word captions.

> Designed as an installable **Antigravity Skill** (`SKILL.md` + deterministic Python/Node/Three.js pipeline).

---

## Features

- **Pre-Production Script Analysis & Visual Scene Planning (`references/scene-planning.md`)**
  - Before generating any image plates or rendering, thoroughly decomposes the full narration script into narrative beats (`hook` → `context` → `info` → `proof` → `turn` → `climax` → `payoff`).
  - Produces a complete `scene_plan.md` blueprint containing a Cast & Prop Continuity Bible, unique 3D scene plate & cutaway prompts, alternating time-of-day lighting moods, camera moves, landmark-scaled character blocking with mid-shot `actions[]`, and synced foley/UI SFX cues.

- **Single-Audio-File Workflow (`analyze_audio.py`)**
  - Decodes any audio format (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.aac`, `.flac`) via `ffmpeg`.
  - Runs local `faster-whisper` transcription with word-level timestamps (`word_timestamps=True`).
  - Detects natural speech breath pauses for clean shot cuts and computes per-word vocal RMS energy for emphasis.
  - Pre-chunks narration into punchy **1–2 word caption beats** (`Impact` / `Arial Black` white fill, thick black outline, elastic `pop` bounce, `#FF8C1A` keyword highlight, and optional highlight pill box).

- **High-Detail Stylized 3D Environments + 3D Depth Parallax (`prepare_scene_plates.py`)**
  - Uses Antigravity's `image-generator` subagent to create rich `9:16` stylized 3D scene plates for any topic, era, or cutaway reveal (battlefields, trenches, underground bunkers, labs, cities, historical scenes).
  - Computes smooth edge-preserving 3D depth maps locally using `Depth-Anything-V2-Small` (`onnxruntime`), projecting each scene plate onto a displaced Three.js 3D mesh with real camera parallax, depth occlusion, and `UnrealBloomPass` + ACES Filmic tone mapping.
  - Outputs a `plates_manifest.json` world-space coordinate grid (`guide_rows`) so characters and props align cleanly to terrain, crates, floors, and parapets.

- **Expressive 24 fps 2D Stick-Figure Character Rigs (`engine/renderer.html`)**
  - Crisp round white cartoon heads with bold `#111827` outlines, mood-matched ambient tinting, blinking, pupil scanning (`look`), talking mouths, and animated expressions (`neutral`, `smug`, `shocked`, `panicked`, `angry`, `furious` with ear steam puffs, `focus` with glowing eye glint, `sweating`, `nervous`).
  - Articulated 2-joint IK arms & legs with dynamic poses (`chopping`, `talking`, `pointing`, `observing`, `crouching`, `peeking`, `ducking`, `walking`, `running`, `aiming_rifle`, `binoculars`, `periscope`, `sitting`, `shouting`, `celebrating`, `holding_pole`) and per-character mid-shot `actions[]` timelines.
  - Built-in outfits (`soldier_khaki`, `soldier_grey`, `general_officer`, `camo_white`, `suit`, `scientist`, `hoodie`, `worker`, `robe`), headgear (`brodie_helmet`, `stahlhelm`, `pickelhaube`, `hood_wrap`), and full-scale held props (`axe`, `rifle`, `sniper_rifle`, `decoy_pole`, `lantern`, `binoculars`, `mug`).

- **3D Hero Props, Particle Systems & Timed Comic FX**
  - Animated 3D hero props (`blimp_with_tree`, `sculpted_tree`, `fake_tree_cutaway`, `bullet_3d`, `cannon`, `sandbag_wall`, `trench_wall`, `map_table`, `desk`, `crate`, `lantern`, plus generic primitives).
  - Deterministic 3D particle bursts (`wood_chips`, `debris`, `sparks`) and timed 2D comic overlays (`shockwave_shatter`, `muzzle_flash`, `electric_focus`, `speed_lines`, `sun_vignette`).

- **Procedural SFX & Sidechain-Ducked 120 BPM Underscore (`generate_audio_mix.py`)**
  - Synthesizes 12 studio-style sound effects locally (`numpy` + `scipy`) with stereo panning and zero external API keys:
    - **UI / Caption SFX:** `pop`, `click`, `ding`, `whoosh`, `zoom_riser`
    - **Foley / Action SFX:** `gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`
  - Generates a 120 BPM F-major / D-minor storytelling underscore bed that automatically ducks under vocal activity and swells smoothly during narration pauses.

- **Headless WebGL Render & Verification (`render_video.mjs` & `verify_video.py`)**
  - Drives headless Chrome/Edge WebGL (`three` + `playwright-core`) frame-by-frame into `ffmpeg` (`libx264` + `aac`) with no dropped frames.
  - Automatically verifies video/audio streams via `ffprobe` and exports a `4x2` contact sheet (`preview_sheet.jpg`) for visual inspection.

---

## Repository Structure

```text
.agents/skills/stickman-3d-shorts/
├── SKILL.md                        # Antigravity skill definition & 6-step pipeline
├── requirements.txt                # Python dependencies
├── engine/
│   ├── package.json                # Node dependencies (three, playwright-core)
│   ├── renderer.html               # Three.js 3D depth stage + 2D stickman rig + FX + captions
│   └── render_video.mjs            # Headless Chrome -> FFmpeg frame-accurate renderer
├── references/
│   ├── scene-planning.md           # Pre-production script breakdown & visual planning protocol
│   ├── style-bible.md              # Visual, scale-calibration, pacing & audio guidelines
│   └── storyboard-schema.md        # Full JSON schema & supported enums
└── scripts/
    ├── analyze_audio.py            # Audio decode + faster-whisper word timestamps + caption beats
    ├── prepare_scene_plates.py     # 9:16 normalization + Depth-Anything-V2-Small depth maps
    ├── generate_audio_mix.py       # Procedural SFX + ducked 120 BPM music + master mix
    └── verify_video.py             # FFprobe verification + 4x2 preview contact sheet
```

---

## Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **`ffmpeg` and `ffprobe`** available on `PATH` (e.g., `winget install Gyan.FFmpeg` on Windows, `brew install ffmpeg` on macOS, `sudo apt install ffmpeg` on Linux)
- **Google Chrome** or **Microsoft Edge** (used by `playwright-core` for WebGL rendering; or set `CHROME_PATH`)

---

## Installation as an Antigravity Skill

### Option 1: Install via `skills` CLI (or Clone Into Workspace)

Clone this repository and open it as your Antigravity workspace (Antigravity auto-discovers `.agents/skills/stickman-3d-shorts/SKILL.md`), or copy `.agents/skills/stickman-3d-shorts` into either:
- **Workspace-only:** `<your-project>/.agents/skills/stickman-3d-shorts/`
- **Global (all workspaces):** `~/.gemini/config/skills/stickman-3d-shorts/`

### Option 2: Install Dependencies

1. **Install Python dependencies:**
   ```bash
   pip install -r .agents/skills/stickman-3d-shorts/requirements.txt
   ```
2. **Install Node engine dependencies (`three` & `playwright-core`):**
   ```bash
   cd .agents/skills/stickman-3d-shorts/engine
   npm install
   ```

*(First run will automatically cache `faster-whisper` and `onnx-community/depth-anything-v2-small` locally from Hugging Face Hub.)*

---

## How to Use in Antigravity

1. Open your workspace in Antigravity with this skill installed.
2. Upload or provide the path to a **single narration audio file** (`.mp3`, `.wav`, `.m4a`, etc.) and ask Antigravity to create a stickman 3D Short from it (for example: *"Use stickman-3d-shorts to make a video from `narration.mp3`"*).
3. Antigravity will automatically:
   - Analyze your narration audio and word timestamps (`analyze_audio.py`)
   - Thoroughly analyze the script and plan every shot, cast continuity, lighting mood, camera move, acting beat, and SFX cue in `scene_plan.md` before generating visuals
   - Generate stylized 3D scene plates matching each planned scene (`image-generator`)
   - Compute 3D depth maps & coordinate guides (`prepare_scene_plates.py`)
   - Author `storyboard.json` with calibrated character ratios, mid-shot `actions[]`, 3D props, particles, and SFX
   - Synthesize SFX + ducked 120 BPM music (`generate_audio_mix.py`)
   - Render `1080x1920 @ 30fps` `final.mp4` (`render_video.mjs`) and inspect `preview_sheet.jpg` (`verify_video.py`)

---

## CLI Pipeline Quick Reference

```powershell
# 1. Analyze narration audio
python .agents/skills/stickman-3d-shorts/scripts/analyze_audio.py --audio narration.mp3 --out output/proj/audio_analysis.json

# 2. Prepare 3D depth maps from generated 9:16 scene plates
python .agents/skills/stickman-3d-shorts/scripts/prepare_scene_plates.py --images plate1.jpg plate2.jpg --out-dir output/proj/assets

# 3. Mix narration + procedural SFX + ducked 120 BPM music
python .agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py --audio narration.mp3 --storyboard output/proj/storyboard.json --out output/proj/mix.wav

# 4. Render 1080x1920 @ 30fps MP4
node .agents/skills/stickman-3d-shorts/engine/render_video.mjs --storyboard output/proj/storyboard.json --captions output/proj/audio_analysis.json --audio-wav output/proj/mix.wav --out output/proj/final.mp4

# 5. Verify output & export 4x2 contact sheet
python .agents/skills/stickman-3d-shorts/scripts/verify_video.py --video output/proj/final.mp4 --sheet output/proj/preview_sheet.jpg
```
