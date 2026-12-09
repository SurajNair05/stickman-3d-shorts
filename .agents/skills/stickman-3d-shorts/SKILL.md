---
name: stickman-3d-shorts
description: >-
  Generate animated 9:16 vertical Shorts inside a unified stylized 3D WebGL scene graph (Three.js
  MeshToon/PBR environments + 2D cel-shaded stick-figure rigs with 12 expressions, curved limbs,
  smear arcs, volumetric glow, 6 camera grammar moves, dynamic 4-stage music, synced foley SFX,
  and zero-gap 1-3 word captions) from a single uploaded narration audio file.
---

# stickman-3d-shorts: Unified 3D/2.5D Hybrid Short Pipeline

Turn **one narration audio file** into a finished `1080x1920`, `30 fps` vertical animated Short rendered entirely inside a **unified 3D Three.js scene graph** (stylized low-poly toon/PBR environments + high-res 2D cel-shaded stick-figure rigs mounted in 3D space—never compositing 2D cartoons onto photorealistic AI background images).

## Prerequisites & Environment
- `ffmpeg` and `ffprobe` on `PATH`
- Python 3.10+ with `faster-whisper`, `numpy`, `scipy`
- Node.js with `three` and `playwright-core` installed in `./engine` (using system Chrome/Edge)

## End-to-End Workflow (From Single Audio File)

Create a working folder (`output/<project_name>/`) and execute these 5 steps in strict order:

### 1. Analyze & Pace the Uploaded Narration Audio
Run [analyze_audio.py](./scripts/analyze_audio.py) to trim dead silences longer than `0.20s` into `vo_paced.wav` (maintaining `2.6–3.0 words/sec` momentum), force-align word timestamps with `faster-whisper`, detect pauses, compute end-frame padding (`last_word_end + 0.6s`), and build **zero-gap 1–3 word caption cues**:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/analyze_audio.py" `
  --audio "<path/to/narration_audio>" `
  --out "output/<project>/audio_analysis.json" `
  --model base.en
```

### 2. Thoroughly Analyze the Script & Plan All Visuals (`scene_plan.md`)
**Do NOT write `storyboard.json` or render before completing this step.**
Read `output/<project>/audio_analysis.json` (`full_transcript`, `segments`, `pauses`, `captions`) and follow [scene-planning.md](./references/scene-planning.md) and [style-bible.md](./references/style-bible.md) to write `output/<project>/scene_plan.md`:
- Break the narration into **`2.2–3.5s` visual beats** (`max static hold <= 2.5s`) mapped to `setup → conflict → climax → reveal` for dynamic music transitions.
- Lock a **Cast, Continuity & Costume Detail Bible** (`>= 3` costume details per character, charcoal `#141414` outlines, warm-ivory `#FFFDF7` cel-shaded heads, 12 swappable face states).
- Plan **3-Layer Depth** (Foreground Occluder + Midground Action + Background World) and **at least 5 distinct Camera Grammar moves** (`CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, `IMPACT_SHAKE`) per 60s video.
- Plan **2–3 visual metaphors / comedic gags per minute**, particle bursts, volumetric lights, and synced foley SFX on every cut, impact, step, and slide.
- If the script requires a new environment set or hero 3D prop not yet in [renderer.html](./engine/renderer.html), add it cleanly to `buildEnvironment` / `buildProp` before rendering.

### 3. Author `storyboard.json`
Read `output/<project>/scene_plan.md` and `output/<project>/audio_analysis.json`.
Follow [style-bible.md](./references/style-bible.md) and [storyboard-schema.md](./references/storyboard-schema.md) to write `output/<project>/storyboard.json`:
- Never reuse the exact same camera angle + environment unchanged (always vary camera move/angle/lighting or progress the action).
- Ensure vehicles/characters follow **Perspective Lock** along the true 3D ground plane and vanishing point (`-Z` road direction, never sliding sideways across a 1-point road).
- Set character `actions[]` timelines with anticipation, micro-motion, and expression swaps (`neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`).
- Enforce the **End-Frame Padding Guardrail**: `duration = max(last_word_end_time + 0.6s, last_visual_beat_end_time)`.

### 4. Mix `-14 LUFS` VO + 4-Stage Dynamic Music + Synced Foley
Run [generate_audio_mix.py](./scripts/generate_audio_mix.py) using `output/<project>/vo_paced.wav`:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py" `
  --audio "output/<project>/vo_paced.wav" `
  --storyboard "output/<project>/storyboard.json" `
  --out "output/<project>/mix.wav"
```

### 5. Render Unified 3D Scene & Verify Every Shot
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
Always inspect `preview_sheet.jpg` (and a per-shot sheet if >8 shots) via `read_file` to verify 3-layer depth occlusion, perspective lock, character costume detail, curved limbs, dynamic camera moves, volumetric lighting, and safe `Y = 74%–78%` subtitles before delivering `final.mp4`.
