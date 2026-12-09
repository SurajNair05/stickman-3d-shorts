---
name: stickman-3d-shorts
description: >-
  Generate animated 9:16 vertical Shorts featuring 2D expressive stick-figure cartoon characters
  inside stylized 3D WebGL environments, with procedural foley/UI sound effects, a ducked 120 BPM
  storytelling music bed, and synced 1-2 word captions from a single uploaded narration audio file.
  Use when the user provides a narration audio file (or asks to create a stick-figure 3D explainer
  Short/Reel/TikTok from audio).
---

# stickman-3d-shorts: Single-Audio-to-3D-Stickman Short Pipeline

Turn **one narration audio file** into a finished `1080x1920`, `30 fps` animated Short matching the hybrid 2D-stickman-in-Unreal/Blender-3D-world style, sound effects, ducked music underscore, and punchy captions of the reference Short.

## Prerequisites & Environment
- `ffmpeg` and `ffprobe` on `PATH`
- Python 3.10+ with `faster-whisper`, `numpy`, `scipy`, `opencv-python-headless`, `onnxruntime`, `huggingface_hub`
- Node.js with `three` and `playwright-core` installed in `./engine` (using system Chrome/Edge; if `node_modules` is missing, run `npm install` in `./engine`)

## End-to-End Workflow (From Single Audio File)

Create a working folder for the project (e.g., `output/<project_name>/`) and run these 7 steps in strict order:

### 1. Analyze the Uploaded Narration Audio
Run [analyze_audio.py](./scripts/analyze_audio.py) to decode any audio format via `ffmpeg`, transcribe with word-level timestamps using `faster-whisper`, detect breath pauses & vocal energy peaks, and pre-chunk 1–2 word caption beats:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/analyze_audio.py" `
  --audio "<path/to/narration_audio>" `
  --out "output/<project>/audio_analysis.json" `
  --model tiny.en
```
*(Use `--model base.en` or `--model small` for higher accuracy or `--lang <code>` for non-English narration.)*

### 2. Thoroughly Analyze the Script & Plan All Visuals (`scene_plan.md`)
**Do NOT generate any scene plates or write `storyboard.json` before completing this step.**
Read `output/<project>/audio_analysis.json` (`full_transcript`, `segments`, `pauses`, `captions`) and follow [scene-planning.md](./references/scene-planning.md) and [style-bible.md](./references/style-bible.md) to write a complete pre-production visual blueprint at `output/<project>/scene_plan.md`:
- Break the entire narration into narrative beats (`hook` → `context` → `info` → `proof` → `turn` → `climax` → `payoff`) aligned to speech pauses (`~2.5–5.5s` per shot, faster `0.4–1.5s` on action impacts).
- Lock a **Cast, Continuity & Custom Prop Bible** (consistent outfits, hats, colors across all shots; identify any custom props/cutaways needed before generation).
- Plan every single `9:16` scene plate (`plate_01..plate_NN`) with explicit location reuse vs. new angles, lighting mood progression (`daylight` → `night` → `sunrise` → `golden_hour` → `interior`), walkable space, scale landmarks, and cutaway views where hidden interiors are revealed.
- Write the **Shot-by-Shot Blueprint Table** mapping each shot's spoken lines, camera moves, character blocking & mid-shot `actions[]` timeline, 3D props/particles, comic FX, and exact foley/UI SFX timestamps.
- Run the 5-point Pre-Generation Completeness Check in [scene-planning.md](./references/scene-planning.md) before proceeding.

### 3. Generate High-Detail Stylized 3D Scene Plates (`image-generator`)
Using the exact plate list and prompts planned in `output/<project>/scene_plan.md`, launch parallel `image-generator` subagents (one per unique scene/angle) following [style-bible.md](./references/style-bible.md):
- Always specify: **9:16 vertical aspect ratio**, **stylized 3D Unreal Engine 5 / Blender animated film lighting**, rich textures/reflections/sky/atmosphere, and explicitly **NO characters, NO stick figures, NO humans, NO text**.
- For cutaway/interior reveals (underground bunkers, hollow steel interiors, submarines, tunnels), explicitly prompt for a **3D architectural cross-section / cutaway view**.

### 4. Compute 3D Depth Maps & Placement Coordinate Guides
Run [prepare_scene_plates.py](./scripts/prepare_scene_plates.py) on all generated plate images. This normalizes them to `1080x1920`, computes smooth edge-preserving 3D depth maps (`Depth-Anything-V2-Small` ONNX), and writes `plates_manifest.json` with exact `(x, y, z)` world coordinates (`guide_rows`) for placing characters, 3D props, and particle bursts accurately:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/prepare_scene_plates.py" `
  --images "<plate1.jpg>" "<plate2.jpg>" ... `
  --out-dir "output/<project>/assets"
```

### 5. Author `storyboard.json`
Read `output/<project>/scene_plan.md`, `output/<project>/assets/plates_manifest.json`, and `output/<project>/audio_analysis.json`, AND visually inspect every `plate_*.jpg` with `read_file`:
Follow [style-bible.md](./references/style-bible.md) and [storyboard-schema.md](./references/storyboard-schema.md) to write `output/<project>/storyboard.json`:
- Reference each shot's `bg_image`, `depth_image`, and `depth_scale` (`6.5`) from `plates_manifest.json`.
- Calibrate character `height` accurately to real-world landmarks visible in each `plate_*.jpg` (trench walls, doors, ladders, trees, furniture — never miniature or giant!).
- Use the `(x, y, z)` `guide_rows` so characters stand solidly on ground/crates/floors (with `z` slightly in front of background surfaces, or behind foreground walls/parapets for natural 3D depth occlusion) and keep faces in the middle third above the `y = 73%` caption zone.
- Give every character lively movement (`talking`, `pointing`, `observing`, `chopping`, `crouching`, `ducking`, `peeking`) and an `actions[]` timeline matching `scene_plan.md` so faces, eyes, and gestures react continuously to the narration.
- Add **continuous 3D camera choreography** (`camera.from` -> `camera.to`, `z ≈ 18..25` with subtle X/Y parallax so depth-projected layers shift cleanly without tearing), animated 3D hero `props` (`blimp_with_tree`, `bullet_3d`, `sculpted_tree`, `cannon`, etc.), `particles` (`wood_chips`, `debris`, `sparks`), and timed 2D comic `fx` (`shockwave_shatter`, `muzzle_flash`, `electric_focus`, `speed_lines`, `sun_vignette`).
- Place **Foley SFX** (`gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`) on exact visual action timestamps and **UI SFX** (`pop`, `click`, `ding`, `whoosh`, `zoom_riser`) on key caption emphasis beats and transitions.

### 6. Synthesize SFX + 120 BPM Ducked Music Mix
Run [generate_audio_mix.py](./scripts/generate_audio_mix.py) to normalize narration, place all SFX hits with stereo pan, synthesize a sidechain-ducked 120 BPM storytelling music bed, and export `mix.wav`:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py" `
  --audio "<path/to/narration_audio>" `
  --storyboard "output/<project>/storyboard.json" `
  --out "output/<project>/mix.wav"
```

### 7. Render 3D Depth Stage + 2D Stickmen & Verify Output
Run [render_video.mjs](./engine/render_video.mjs) and [verify_video.py](./scripts/verify_video.py):

```powershell
node ".agents/skills/stickman-3d-shorts/engine/render_video.mjs" `
  --storyboard "output/<project>/storyboard.json" `
  --captions "output/<project>/audio_analysis.json" `
  --audio-wav "output/<project>/mix.wav" `
  --out "output/<project>/final.mp4"

python ".agents/skills/stickman-3d-shorts/scripts/verify_video.py" `
  --video "output/<project>/final.mp4" `
  --sheet "output/<project>/preview_sheet.jpg"
```
Always inspect `preview_sheet.jpg` via `read_file` to verify character placement, human-to-background ratio, mid-shot movement, depth occlusion, tool scale, lighting, comic FX timing, and caption readability before delivering `final.mp4`.
