---
name: stickman-3d-shorts
description: >-
  Generate animated 9:16 vertical Shorts inside a unified stylized 3D WebGL scene graph (Three.js
  MeshToon/PBR environments + 2D cel-shaded stick-figure rigs with 12 expressions, curved limbs,
  smear arcs, volumetric glow, 6 camera grammar moves) layered over an untouched Gemini TTS
  voiceover with CC0 Foley SFX, 4-stage dynamic music, and zero-gap 1-3 word captions.
---

# stickman-3d-shorts: Hybrid Audio + Unified 3D/2.5D Short Pipeline

Turn **one uploaded Gemini TTS Voiceover file** into a finished `1080x1920`, `30 fps` vertical animated Short rendered inside a **Three.js WebGL unified 3D scene graph** (stylized low-poly toon/PBR environments + high-res 2D cel-shaded stick-figure rigs mounted in 3D space—never compositing 2D stickers onto photorealistic AI background photos).

## Architecture Rules (Mandatory)
- **Visual Engine:** Three.js WebGL + 2D Canvas (`engine/renderer.html`) rendered deterministically via headless Chrome + FFmpeg (`engine/render_video.mjs`).
- **Master Voiceover Integrity:** The user's uploaded Gemini TTS audio is the **single master timeline**. **NEVER regenerate TTS or alter/trim/splice the spoken words.**
- **End-Frame Guardrail:** Always set final video duration to `max(vo_duration + 0.6s, last_word_end + 0.6s, last_visual_beat_end)` so the final syllable never clips and the closing music sting lands cleanly.

## Prerequisites & Environment
- `ffmpeg` and `ffprobe` on `PATH`
- Python 3.10+ with `faster-whisper`, `numpy`, `scipy`
- Node.js with `three` and `playwright-core` installed in `./engine` (using system Chrome/Edge)

## End-to-End Hybrid Workflow

Create a working folder (`output/<project_name>/`) and execute these steps in strict order:

### 1. Force-Align Untouched Gemini TTS Audio
Run [analyze_audio.py](./scripts/analyze_audio.py) directly on the untouched input VO file to extract `vo_duration`, word-level forced-alignment timestamps (`faster-whisper`), pauses, `vo_duration + 0.6s` padding, clause-synced shot beat suggestions (`2.2–3.5s`), and **zero-gap 1–3 word caption cues**:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/analyze_audio.py" `
  --audio "<path/to/gemini_tts_vo>" `
  --out "output/<project>/audio_analysis.json" `
  --model base.en
```

### 2. Analyze Script & Plan All Visuals + SFX (`scene_plan.md`)
**Do NOT write `storyboard.json` or render before completing this step.**
Read `output/<project>/audio_analysis.json` and follow [scene-planning.md](./references/scene-planning.md) and [style-bible.md](./references/style-bible.md) to write `output/<project>/scene_plan.md`:
- Break the narration into **`2.2–3.5s` visual beats** synced to spoken clauses (`max static hold <= 2.5s`) tagged `setup → conflict → climax → reveal`.
- Lock **Cast & Costume Continuity** (`>= 3` costume details per character, charcoal `#141414` outlines, warm-ivory `#F2EFE6` cel heads, 12 expressions).
- Plan **3-Layer Spatial Depth** (Foreground Occluder + Midground Action + Background World), **Perspective Lock** along `-Z`, and **>= 5 Camera Grammar moves per 60s** (`CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, `IMPACT_SHAKE`).
- Plan **frame-accurate SFX triggers** on EVERY major visual event (camera cuts/whip-pans -> `whoosh`/`whoosh_fast`, impacts/landings/slams -> `thud`/`slam`/`car_crash`, pops/gestures -> `pop`/`boing_gag`, mechanical slides/latches -> `mech_slide`/`click`/`flashlight_click`, pre-climax suspense -> `zoom_riser`/`spooky_chord`, reveals -> `ding`).
- If the story needs an environment or hero prop not yet in [renderer.html](./engine/renderer.html), add it to `buildEnvironment` / `buildProp` first.

### 3. Author `storyboard.json`
Read `output/<project>/scene_plan.md` and `output/<project>/audio_analysis.json`, follow [storyboard-schema.md](./references/storyboard-schema.md), and author `output/<project>/storyboard.json` with `duration >= vo_duration + 0.6s`, synced `sfx[]`, `actions[]`, and varied camera angles/moves.

### 4. Mix `-14 LUFS` Untouched VO + CC0 Foley SFX + 4-Stage Dynamic Music
Run [generate_audio_mix.py](./scripts/generate_audio_mix.py) directly on the untouched input VO file:

```powershell
python ".agents/skills/stickman-3d-shorts/scripts/generate_audio_mix.py" `
  --audio "<path/to/gemini_tts_vo>" `
  --storyboard "output/<project>/storyboard.json" `
  --out "output/<project>/mix.wav"
```
This mixes:
- Untouched Gemini TTS VO centered at `-14 LUFS`
- Curated CC0 Foley `.wav` samples from `./assets/sfx/` with organic pitch (`±5%`) & gain (`±1.5 dB`) variation (falling back to filtered/layered synthesis with zero raw sine-wave beeps), kept punchy around `-8 to -14 dB` peak
- 4-stage evolving music (`setup → conflict → pre-climax drop → climax → reveal + 0.6s outro tail lift`) smoothly sidechain-ducked `-18 to -22 dB` beneath speech

### 5. Pre-Render Verification (6s Test) & Full Render
1. **Quick 6-second smoke test:**
   ```powershell
   node ".agents/skills/stickman-3d-shorts/engine/render_video.mjs" `
     --storyboard "output/<project>/storyboard.json" `
     --captions "output/<project>/audio_analysis.json" `
     --audio-wav "output/<project>/mix.wav" `
     --max-seconds 6 `
     --out "output/<project>/test_6s.mp4"
   ffmpeg -y -v error -i "output/<project>/test_6s.mp4" -vf "fps=4/6,scale=360:640,tile=4x1" -frames:v 1 "output/<project>/test_6s_sheet.jpg"
   ```
   Inspect `test_6s_sheet.jpg` via `read_file` to verify **true foreground occlusion, grounded contact shadows & lighting cohesion, perspective lock, safe-zone (`Y=74%–78%`) subtitles, and audio mix balance** before committing to the full render.
2. **Full Render & Final Audit:**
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
   Always verify audio loudness (`ffmpeg -i final.mp4 -af volumedetect -f null -`) and inspect the final per-shot contact sheet via `read_file` before delivering `final.mp4`.
