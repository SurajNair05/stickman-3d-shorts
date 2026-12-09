# Visual & Sound Style Bible (Unified 3D/2.5D Hybrid Spec)

## 1. Unified 3D World Aesthetic (Anti-Clash Rules)
- **Banned:** Photorealistic stock/AI backgrounds, raw unshaded flat rectangles, uniform 1px–2px thin strokes, pure `#000000` or pure `#FFFFFF` unshaded fills.
- **Outlines & Shading:** Crisp `#141414` cartoon ink outlines on BOTH 2D characters and 3D hero props (`EdgesGeometry`), `MeshToonMaterial` + matte roughness `>= 0.85` (zero plastic specular glare blobs on floors, walls, cars, or skeletons). Local `.glb` props supported under `assets/models/`.
- **Cars & Traffic Signals:** Beveled outlined cars with translucent tinted glass and seated drivers physically inside the cabin (never exterior door stickers), spinning wheels, and 3-lamp circular traffic signals.
- **Rooms & Safe Framing:** At least 4–6 recognizable props per room (`rug`, `baseboards`, `shelves`, `boxes`, `bags`, `lightbox`, `plants`) and active characters kept inside `X = 18%–82%` safe area.
- **Visual Gags & Flashbacks:** Use `sepia_flashback`, `badge_tag`, and slanted `stamp_overlay` beats (`>= 2` per 35s) alongside varied angles (`<= 3.0s` hard max shot duration, never repeating exact camera framing).
- **Warm-vs-Cool Palettes:**
  - `daylight`: golden key (`#F5C27A`) vs. slate blue sky (`#3A66B8`)
  - `night`: moonlit indigo (`#1E2842`) vs. warm lantern/streetlight amber (`#FF9B3D`)
  - `golden_hour` / `sunrise` / `interior` / `dramatic`: high-contrast warm/cool rim vs. fill separation.
- **3-Layer Spatial Depth:** Every shot includes a **Foreground Occluder** (closer to camera than characters), **Midground Action Plane** (grounded characters + contact shadows + props), and **Background World** (3D buildings, trees, horizon, fog, sky).

## 2. 2D Cel-Shaded Character Rigs
- **Outlines & Shading:** Charcoal `#141414` outlines, warm-ivory `#FFFDF7` head with crescent shadow (`rgba(0,0,0,0.12)`) and key-light rim highlight.
- **Costume Detail:** Every outfit renders minimum 3 costume details (collars, ties, badges, pockets, belts/buckles, drawstrings, lapels, pen clips).
- **Curved Limbs & Micro-Motion:** Quadratic bezier tapered limbs with explicit gripping hands, 100ms anticipation, squash-and-stretch, white motion-smear arcs on fast swings, blinking every `2.5–4s`, and idle weight shift.
- **12 Swappable Face States:** `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`.

## 3. Camera Choreography Grammar
- **Max Static Hold & Shot Limit:** `<= 2.5s` static camera hold, **hard `<= 3.0s` max shot duration** (`12–16` distinct shots/angles per 35s, cutting Wide -> Medium -> Insert -> Reaction with zero reused angles).
- **6 Camera Moves:** `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC` (`45°–120°`), `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, `IMPACT_SHAKE` (`150ms` damped spring).

## 4. Subtitles (`1080x1920`) & Audio Stack
- **Captions:** Strictly **1–3 words**, zero gaps while speaking, locked at **`Y = 74%–78%`** (`75.5%`), heavy geometric sans-serif, `#FFFFFF` fill, `14px` `#141414` stroke, soft drop shadow, `0.88 → 1.04 → 1.0` `80ms` entry scale-pop.
- **Audio:** Uploaded Gemini TTS VO left untouched (never regenerated or spliced) and centered at `-14 LUFS`, 4-stage evolving music bed (`setup → conflict → pre-climax drop → climax → reveal + 0.6s outro tail lift`) sidechain-ducked `-18 to -22 dB` under speech, CC0 Foley `.wav` SFX (`assets/sfx/`) with organic per-trigger pitch/gain variation (or filtered procedural fallback, zero raw sine-wave beeps) sitting around `-8 to -14 dB` peak, and end-frame padding `>= vo_duration + 0.6s`.
