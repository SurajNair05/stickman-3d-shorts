# Visual & Sound Style Bible (Unified 3D Cel-Shaded Spec)

## 1. Unified 3D World Aesthetic & Ink Pipeline
- **Banned:** Photorealistic stock/AI backgrounds, raw unshaded flat rectangles, raw untextured primitives (lone foliage spheres/icosahedrons, rigid straight water strips), character glow/sticker drop-shadows, floating top HUD banners/pills (`badge_tag`), and radial anime `speed_lines`.
- **Global `#141414` Ink Outlines:** ALL solid 3D environments, architecture, furniture, props, vehicles, foliage clusters, and characters use crisp `MeshToonMaterial` + screen-adaptive `#141414` inverted-hull ink silhouettes (`addToonOutline`) and crease edges.
- **Grounded Contact Shadows & Anchoring:** Every grounded character, tree, vehicle, furniture item, and floor prop casts a soft horizontal XZ ground contact shadow (`makeGroundContactShadow`) directly beneath its soles/base. Child props mount physically onto tables, counters, hands, or walls (`parent` / `mountOnSurface`) with corner AO strips along floor-wall intersections — zero detached floating geometry.
- **Stylized Nature & Surfaces:** Foliage uses multi-tone cel clusters (`buildFoliageCluster`) and arched organic palm blades (`buildPalmTree`); water uses animated wavy cel depth shaders (`createStylizedWaterMaterial`); floors and walls include wood grain, knots, tile grout, brick mortar, and subtle scuffs.

## 2. True 3D Articulated Cel-Shaded Characters
- **360° Solid Rigs (Zero 2D Billboards):** Characters are genuine 3D hierarchical rigs (`pelvis -> 2-bone legs -> costume torso -> neck/sphere head + 3D hat + 2-bone arms -> 3D hand socket`) visible from front, `3/4` (`facing: "right"/"left"`), `profile`, and **`back` (`OTS` back-of-head + hat + shoulders)**!
- **9:16 Portrait Framing Standard:** Medium and dialogue shots frame characters at **45–70% of vertical frame height**. Keep active subjects inside safe area margins unless intentionally silhouette-framing an OTS foreground shoulder.
- **Head, Outfits & 12 Expressions:** Spherical warm-ivory `#FAF6EB` cel-shaded head with curved front expression decal supporting all `12` expressions (`neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`), blinking, lip-sync, optional `glasses`/`loupe`, and `>= 4` sculptural 3D costume details per outfit.
- **3D Hand Props & Smears:** Handheld props mount cleanly inside the 3D hand bone socket with 3D motion-smear arcs on tool strikes.

## 3. Diegetic Exposition, Metaphors & 3-Act Lighting
- **In-World Storytelling:** Dates, titles, newspapers, documents, calendars, warning signs, and readouts are rendered as physical 3D diegetic objects (`wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`).
- **Mandatory Visual Metaphor Cutaway:** Include an isolated clean `metaphor_cutaway` studio shot (~70–80% runtime) demonstrating the story's core factual mechanism or analogy (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`).
- **3-Act Lighting & Shader DOF:** Automatic tone shift from crisp Setup -> motivated warm Escalation -> cool/dramatic Spotlight or Silhouette Climax -> distinct warm Resolution grade with `ShaderPass` vignette, physical depth-of-field (`MACRO_ECU`, `INSERT`, `OTS`, `rack_focus`), and `whip_pan` horizontal smear transitions.

## 4. Subtitles (`1080x1920`) & Audio Stack
- **Captions:** Strictly **1–3 words**, bold white `#FFFFFF` heavy sans-serif (`Montserrat Black` / `Segoe UI Black`) with crisp `14px` `#141414` dark outline, locked at **`Y = 75.5%`** lower third, synced cleanly with zero dropouts during continuous speech.
- **Audio:** Untouched Gemini TTS words (dead trailing silence/click artifacts trimmed cleanly after `last_word_end + 0.16s` with final-word stutter/clipping QA), `-14 LUFS` centered VO, 4-stage evolving music ducked `-18 to -22 dB`, and organic pitch/gain-varied CC0 Foley WAV SFX around `-8 to -14 dB` peak.
