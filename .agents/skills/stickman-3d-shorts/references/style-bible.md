# Visual & Sound Style Bible (Unified 3D Cel-Shaded Spec)

## 1. Unified 3D World Aesthetic & Ink Pipeline
- **Banned:** Photorealistic stock/AI backgrounds, raw unshaded flat rectangles, raw untextured primitives, low-segment faceted spheres/cylinders (`<48` segs), high-contrast blotchy sky clouds, character glow/sticker drop-shadows, floating chest rectangles, un-welded floating hat brims, floating top HUD banners (`badge_tag`), radial `speed_lines`, generic metaphor templates, generic placeholder strings (`CASE REPORT`, `BREAKING NEWS`, `SYSTEM ONLINE`, `SIGN`), unmotivated glowing sci-fi eyes, and un-enclosed exterior world-edge voids.
- **Global `#141414` Ink Outlines & Smooth Geometry:** ALL curved hero meshes (heads, hats, watches, clock dials, coins, wheels, bowls) render at **`48–64` smooth segments** with computed vertex normals, `MeshToonMaterial` + screen-adaptive `#141414` inverted-hull ink silhouettes (`addToonOutline`).
- **Enclosed Sets & Grounding:** Exteriors enclose all camera frustums 360° via flanking building wings, distant T-junction closing skylines, or coastal hills over continuous ground aprons — zero terminating ground-plane voids. Child props anchor cleanly to surfaces/hands with XZ contact shadows and desk/podium depth clearance.
- **Stylized Nature & Soft Skies:** Foliage uses multi-tone cel clusters and arched organic palm blades; skies use low-contrast mood-harmonized pastel cloud veils (`createSkyDome`); water uses animated wavy cel depth shaders.

## 2. Locked Character Registry & Clean 3D Rigs
- **Persistent Manifest (`characters_manifest`):** Lock `palette`, `outfit`, `hat`, `hair`, `glasses`, `mustache`, `height`, and `role` ONCE per character ID. Antagonists and allies/customers must maintain distinct silhouettes and palettes.
- **Clean Rig Tailoring & Mitten Hands:** Welded single-Lathe 3D hats (`makeWeldedHat`), flush wrapped vest/collar textures (no floating chest boxes), `#232834` anti-crush limb charcoal, and rounded `#FAF6EB` toon mitten hands gripping held props cleanly.
- **Head & Expressions:** `64x48` smooth warm-ivory head with curved expression decal supporting `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `sharp_focus`, `fuming_rage` (arbitrary sci-fi eye glints banned unless scripted).

## 3. Diegetic Exposition, Dynamic Analogies & Ambient Lighting Floor
- **Context-Aware Diegetic Storytelling:** Every `wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, and `monitor_screen` uses bespoke era-authentic copy with `pre_text`/`post_text` + `stamp_at`/`sync_at` reveal timing so text never spoils before impact or gets obscured by tools.
- **Dynamic Script-Matched Analogy Cutaway:** Dedicated `metaphor_cutaway` shot (~70–80% runtime) composed of bespoke script-matched props (`analogy_object.parts[]`, `smartphone`, `soup_bowl`, `circuit_breaker`, `sync_ring`, etc.) extracted directly from the script's concrete analogy.
- **Lighting Floor & Rim-Lit Silhouettes:** Enforce balanced ambient/hemisphere fill floors (`AmbientLight >= 0.36`, dramatic/night fill floors `>= 0.56–0.80`) so dark clothes never crush to pure `#000000`. Intentional `SILHOUETTE` shots illuminate background crowds as `#1E293B` indigo silhouettes with strong amber/cyan rim lights and camera flash pops while keeping `role: "protagonist"` cleanly lit as focal anchor.

## 4. Subtitles (`1080x1920`) & Audio Stack
- **Captions:** Strictly **1–3 words**, bold white `#FFFFFF` heavy sans-serif (`Montserrat Black` / `Segoe UI Black`) with crisp `14px` `#141414` dark outline, locked at **`Y = 75.5%`** lower third, synced cleanly with zero dropouts during continuous speech.
- **Audio:** Untouched Gemini TTS words (dead trailing silence/click artifacts trimmed cleanly after `last_word_end + 0.16s` with final-word stutter/clipping QA), `-14 LUFS` centered VO, 4-stage evolving music ducked `-18 to -22 dB`, and organic pitch/gain-varied CC0 Foley WAV SFX around `-8 to -14 dB` peak.
