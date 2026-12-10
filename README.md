# Stickman 3D Shorts — Antigravity Skill

Turn **a single uploaded Gemini TTS narration audio file** into a finished `1080x1920` (`9:16`, `30 fps`) vertical animated Short rendered inside a **unified stylized 3D WebGL scene graph** (Three.js `MeshToonMaterial` + global `#141414` inverted-hull ink outlines + articulated 3D cel-shaded characters) driven by word-aligned speech timings, diegetic 3D storytelling, automatic 3-act lighting/DOF grading, CC0 Foley SFX, 4-stage dynamic music, zero-gap `1–3` word captions, and automated pre/post-render QA gates.

---

## Key Features

- **Unified 3D Cel-Shading, Smooth Geometry & Global Ink Outline Engine (`engine/toon_core.mjs` + `assets3d.mjs` + `environments3d.mjs`)**
  - **Global Black Ink Outlines & Smooth Mesh Segments:** Screen-adaptive `#141414` inverted-hull silhouette outlines (`addToonOutline`) + internal crease lines over smooth `48–64` segment heads, hats, dials, pocket watches, coins, and vehicles, plus soft mood-harmonized clouds (`createSkyDome`), multi-tone cel foliage clusters (`buildFoliageCluster`), arched palm blades, and animated wavy toon water shaders (`createStylizedWaterMaterial`).
  - **360° Exterior Horizon Enclosure & Grounded Contact:** Exteriors enclose camera frustums via surrounding street/building wings, far horizon closures, coastal hill rings, and continuous ground aprons (zero world-edge voids). Eliminates character white glow/sticker artifacts in favor of flat XZ ground contact shadows (`makeGroundContactShadow`), `snapToGround`, parent-child surface mounting (`mountOnSurface` / `parent`), desk/podium depth clearance, and corner AO strips (`addCornerAOStrip`).
  - **Rich Environments & `.glb` Support:** Supports `metaphor_cutaway`, `clock_shop`, `greenwich_observatory`, `london_street`, `podium`, `intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`, `ocean_warship`, `warship_deck`, `tropical_shore`, `sky_aerial`, plus local `.glb` props in `assets/models/`.

- **Locked Character Manifest & Clean 3D Rigs (`engine/characters3d.mjs`)**
  - **Persistent `characters_manifest` & 360° Multi-Angle Blocking:** Locks each recurring character's `palette`, `outfit`, welded `LatheGeometry` hat (`makeWeldedHat`), `hair`, `glasses`, `mustache`, `height`, and `role` across all shots (`three_quarter`, `profile`, `front`, and `back`/`ots` Over-the-Shoulder), enforcing distinct silhouettes for antagonists vs. allies/customers. Uses flush wrapped `makeTorsoOutfitTex()` tailoring (no protruding chest boxes) and sculpted toon mitten hands cleanly gripping held props.
  - **9:16 Portrait Scale & 12 Expressions:** Targets **45–70% vertical frame height** in medium/dialogue shots with `64x48` curved facial expressions (`neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `sharp_focus`, `fuming_rage` — unmotivated sci-fi eye glow banned), blinking, lip-sync, and 3D motion-smear arcs.

- **Context-Aware Diegetic Storytelling, Dynamic Analogies & 3-Act Lighting (`engine/renderer.html`)**
  - **Zero HUD Banners, Speed Lines, or Placeholder Copy:** `badge_tag`, top HUD banners, radial `speed_lines`, and generic placeholder strings (`"CASE REPORT"`, `"BREAKING NEWS"`, `"SYSTEM ONLINE"`, `"VERIFIED"`, `"SIGN"`) are banned. Exposition lives inside physical 3D props (`wall_sign`, `plaque`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`) with pre/post reveal state triggers (`pre_text`/`post_text` + `stamp_at`/`sync_at`/`change_at`).
  - **Dynamic Script-Matched Analogy Cutaway:** Builds bespoke cutaway mechanisms (`analogy_object.parts[]`, `smartphone`, `soup_bowl`, `sync_ring`, `circuit_breaker`, `coin`) extracted directly from the script's concrete analogy (~70–80% pivot) instead of hardcoded generic templates.
  - **Minimum Ambient Fill Floor & Rim-Lit Silhouettes (`GradeAndDofPass`):** Beat-driven setup/escalation/climax/resolution lighting preserves readable dark-clothing shadow detail (`AmbientLight >= 0.36`), while `SILHOUETTE` shots contrast matte indigo crowd figures (`#192233` with warm amber/cyan rim lights and camera flash pops) around a lit `role: "protagonist"` focal anchor, paired with `DepthTexture` DOF and `whip_pan` transitions.

- **Automated Pre-Render & Post-Render QA Gates (`scripts/audit_storyboard.py` & `verify_video.py`)**
  - **`audit_storyboard.py` (Auto-enforced by `render_video.mjs`):** Rejects `< 12` unique camera setups, banned HUD/speed-line FX, generic metaphor templates, character accessory/palette drift from `characters_manifest`, identical antagonist/ally silhouettes, generic placeholder text or historical slang, unsynced `stamped_document` reveals, static Beat 1 / action verbs, un-enclosed exterior world voids, podium/prop intersections, pure-black palettes (`hex_rel_luma < 0.035`), `< 2` close-up `INSERT` shots, missing scale-contrast shots, missing `metaphor_cutaway`, tiny portrait scale (`< 36%`), or violated end-frame guardrails (`vo_duration + 0.6s`).
  - **`analyze_audio.py`, `generate_audio_mix.py` & `verify_video.py`:** Preserves spoken Gemini TTS words intact while trimming trailing dead silence/artifacts into `vo_clean.wav`, checks TTS final-word stutter/duplication/clipping (`audio_qa`), verifies `-14 LUFS` mix + CC0 Foley WAV SFX + ducked 4-stage music (`-18 to -22 dB`), validates bold outlined lower-third `1–3` word caption continuity, checks audio peak clipping & per-shot ROI luma / silhouette rim contrast, and generates `preview_sheet.jpg` (`4x2`) + `all_shots_sheet.jpg`.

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
│   ├── characters3d.mjs            # Locked manifest rigs, welded hats, flush tailoring & hand props
│   ├── assets3d.mjs                # Smooth 3D props, pre/post diegetic text & bespoke analogy builder
│   ├── environments3d.mjs          # Enclosed 360-deg 3D environments + metaphor_cutaway stage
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
