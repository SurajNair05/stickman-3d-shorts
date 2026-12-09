# Visual & Sound Style Bible (Extracted from Reference Short)

This style guide captures the exact visual, pacing, caption, and sound-design blueprint derived via `rea-video` frame-by-frame analysis of the reference Short (`1080x1920`, `30 fps`, `9:16`).

## 1. Visual Architecture: High-Detail Stylized 3D Worlds + 2D Stick-Figure Rigs
- **Stylized 3D Environments (`image-generator` + `Depth-Anything-V2-Small`)**:
  - Every scene plate uses rich **Unreal Engine 5 / Blender stylized animated film** aesthetics: dramatic painted skies, detailed terrain/foliage/architecture, reflective wet surfaces/puddles, warm rim light vs. cool shadow fill, atmospheric dust/smoke haze, and intentional framing leaving clear ground/floor space for characters.
  - **Prompt checklist for `image-generator`**:
    1. `"9:16 vertical (1080x1920 aspect ratio) stylized 3D environment background matching high-detail Blender / Unreal Engine 5 stylized animation lighting"`
    2. Explicit negative constraints: `"NO characters, NO stick figures, NO humans, NO text or captions"`
    3. Specific lighting mood (`bright warm daylight`, `vibrant sunrise`, `golden hour`, `dramatic night with warm lanterns`, `warm underground interior bulb`)
    4. Architectural/surface detail (craters, mud puddles, wooden planks, corrugated walls, cutaway cross-sections, props, atmospheric smoke/beams).
  - **Time-of-Day Contrast**: Alternate lighting moods across story beats (`daylight` → `sunrise` → `golden_hour` → `night` → `interior` → `dramatic`) to keep visual momentum high.
- **2D Stick-Figure Characters (`renderer.html`)**:
  - Crisp **round white cartoon heads** with bold `#111827` outlines, subtle mood-matched ambient tint, articulated 2-joint arms/legs, expressive faces/sweat/steam puffs, and **hero-scale detailed props** (`axe`, `rifle`, `sniper_rifle`, `decoy_pole`, `lantern`, `binoculars`, `mug`).
  - **Accurate Scale Ratio (CRITICAL):** Inspect every generated `plate_*.jpg` with `read_file` and calibrate character `height` against real-world landmarks in the plate:
    - **Medium trench / room shot** (wall, ladder, doorframe, desk): a standing human should reach ~80–90% of a 6-ft trench/door height (`height ≈ 5.4–6.5` world units), with shoulders/heads clearing waist-high sandbag parapets (`~1.2m–1.4m`)!
    - **Wide exterior / tree / building shot**: measure the tree/car/building height in the plate (`~15–20 ft` dead tree -> human is ~28–35% of tree height, `height ≈ 4.0–4.8` world units).
  - **No Still/Rigid Poses (CRITICAL):** Characters must never stand frozen. Always use lively poses (`talking`, `pointing`, `observing`, `chopping`, `peeking`, `crouching`, `shouting`) AND author an `actions[]` timeline per character so expressions (`neutral -> smug -> shocked -> ducking`) and gestures shift mid-shot with the narration!
  - Keep character heads in the **middle third (`y ≈ -3.5` to `+1.5` in world units)** so captions (`y = 73%`) never block faces or props.

## 2. Camera Choreography & Depth Parallax
- **Safe Parallax Bounds**: On a `13.5 x 24.0` depth-displaced plate (`depth_scale: 6.5`), keep `camera.pos.z` in `17.5..25.5` and lateral X/Y pans within `±1.2` units so foreground objects shift naturally in 3D parallax without tearing mesh silhouettes.
- **Continuous Motion**: Avoid static cameras. Every shot uses smooth `push_in`, `pull_out`, gentle pan, or `shake` on impacts.
- **Shot Pacing & Transitions**:
  - Align ~65% of cuts to natural **speech pauses** (`audio_analysis.json -> pauses`).
  - Use `dissolve` (`0.4s–0.6s`) for time jumps or location transitions; use hard `cut` for sudden reveals, gunfire, or reaction punchlines.

## 3. Comic / Anime Overlays & 3D Particles
- **`particles[]`**: `wood_chips` (repeating on chop cadence), `debris` (bursting on impacts/explosions), `sparks`.
- **`fx[]`** (supports `{ "kind": "...", "at": <sec>, "pos": [u, v] }` for exact-frame sync!):
  - `sun_vignette`: subtle cinematic edge framing.
  - `speed_lines`: radial motion lines on high-energy/climax shots.
  - `electric_focus`: crackling cyan lightning + glowing blue eye (`focus` expression).
  - `shockwave_shatter` + `muzzle_flash`: radial shatter cracks + burst flash locked to gunfire/impact timestamps.

## 4. Subtitles / Captions
- **Cadence**: **1–2 short words per beat** (`0.2s–0.7s` each), pre-chunked by `analyze_audio.py`.
- **Look**: Centered lower-middle (`y = 73%`), `Impact` / `Arial Black` `86–96px`, `#FFFFFF` fill, thick `#000000` outer stroke (`18px`), subtle drop shadow, elastic `pop` bounce on high-RMS emphasis words, `#FF8C1A` keyword highlight.

## 5. Sound Design & Audio Mix (`-16 LUFS` target)
- **Narration**: High-passed at `75 Hz`, normalized cleanly on top of the mix.
- **Music Bed (`120 BPM`, F major / D minor)**: Subtle cinematic storytelling underscore (`music_gain ~0.24`), automatically sidechain-ducked under narration.
- **SFX Sync**: Pair visual actions (`chop`, `gunshot`, `shatter`, `cannon_boom`, `bullet_whiz`, `electric_spark`, `steam_hiss`) and UI beats (`pop`, `click`, `ding`, `whoosh`, `zoom_riser`) to exact frame timestamps.
