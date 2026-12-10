# Pre-Production Script Analysis & Visual Scene Planning

**Never jump from audio transcription directly to `storyboard.json`.** Complete `output/<project>/scene_plan.md` first using `output/<project>/audio_analysis.json` (`suggested_shots`, `segments`, `pauses`, `captions`).

---

## 1. Script, 3-Act Arc & Pacing Rules
1. **Beat Segmentation (`2.2–3.5s` cadence, minimum `12–16` unique camera setups per 60s):** Map spoken clauses to distinct visual shots preserving all spoken words intact (`duration >= vo_duration + 0.6s`).
2. **Automatic 4-Phase Lighting & Music Arc (`act` & `music_mood`):**
   - `setup` (Act 1, `0–26%`): Crisp directional key light, cool shadow separation (`music_mood: "setup"`).
   - `escalation` (Act 2, `26–62%`): Motivated warm sunlight/lamps or stark lab beams + dynamic shadows (`"conflict"`).
   - `climax` (Act 3, `62–86%`): Distinct cooler shadow shift, dramatic spotlighting or silhouette contrast (`"climax"` after `0.3s` drop).
   - `resolution` (`86–100%`): Tonal shift back to clean closing reveal palette (`"reveal"` + `0.6s` tail lift).

---

## 2. Cinematic Camera Director & Anti-Repetition Constraints
- **Anti-Repetition Cap:** Never repeat the same camera angle/framing for `> 2` consecutive shots. Never allow one static `env` + `backdrop_id` / angle composition to exceed **20% of shots or 20% of total runtime**.
- **Required Shot Archetype Mix on Every Video:**
  1. **Opening Hook (`0:00–0:05`):** Start with `MACRO_ECU` (tight shallow-DOF object macro) OR `ESTABLISHING_PUSH` / `CRANE_REVEAL` dramatic entry.
  2. **Dialogue & 3D Character Angles:** Alternate across `OTS` (Over-the-Shoulder showing foreground character's 3D back-of-head & hat), `TWO_SHOT_3Q`, and `REACTION_CU` — eliminate flat front-on billboard staging.
  3. **Portrait Scale Standard:** In `MEDIUM` and `TWO_SHOT_3Q` shots, calculate camera distance (`dist ≈ height / (2 * 0.58 * tan(fov/2))`) so characters fill **45–70% of frame height** without dead empty ceiling above heads.
  4. **Close-Up Inserts (`>= 2` per video):** Dedicated `INSERT` shots focusing tightly on hands holding/moving props, gauges, clocks, monitors, or documents.
  5. **Scale-Contrast Shot (`>= 1` per video):** `WIDE_SCALE`, `BIRDS_EYE`, or colored rim-lit `SILHOUETTE` shot (keeping protagonist clearly lit/framed as focal anchor alongside distinct silhouette props like cameras with flash pops, hats, outstretched hands).
  6. **Mandatory Dynamic Analogy Cutaway (`~70–80%` mark):** Cut cleanly into `env: "metaphor_cutaway"` (`framing: "METAPHOR_CUTAWAY"`). **NEVER inject generic metaphor props (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`) or arbitrary sci-fi eye glows.** Extract the script's **exact concrete noun & mechanism** (e.g., phone sync -> `smartphone` + `sync_ring`; soup ripple -> `soup_bowl`; breaker flip -> `circuit_breaker`; bespoke `analogy_object.parts[]`) and animate that mechanism cleanly!
- **Active Camera Motion & 360° Enclosure:** Pair `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, and `IMPACT_SHAKE` with continuous subtle `handheld` drift, `whip_pan` transitions, and shallow `dof` / `rack_focus`. Verify all exterior cameras stay within enclosed horizons (building wings + far T-junction street closures / coastal hills — zero empty ground-plane edges).

---

## 3. Diegetic Storytelling, Manifest Locking & Verb-to-Visual Choreography
- **Banned Lazy Crutches & Placeholder Copy:** **ZERO** floating top banners (`badge_tag`), HUD summary pills, HUD stamps (`stamp_overlay`), radial anime `speed_lines`, OR generic placeholder text (`"CASE REPORT"`, `"BREAKING NEWS"`, `"SYSTEM ONLINE"`, `"VERIFIED"`, `"SIGN"`, `"THE TIMES"`) or modern marketing slang in historical scenes.
- **Locked Character Registry (`characters_manifest`):** Define every named/recurring character ONCE at project level (`id`, `role`, `outfit`, `hat`, `hair`, `glasses`, `mustache`, `palette`, `height`). Reference only `id` in shots so hair/hats/outfits never drift, and give antagonists distinct palettes & silhouettes from allies/customers.
- **In-World Diegetic Props & Pre/Post State Sync:** Author era-authentic copy on physical 3D objects (`wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`). On animated stamps/updates (`stamped_document`, `monitor_screen`, `wall_sign`), use `pre_text`/`pre_lines` + `post_text` + `stamp_at`/`sync_at` so result ink/text stays **hidden before impact** and appears cleanly at impact without tool/hand overlap.
- **Literal Beat-1 Motion & Verb-to-Visual State Change:** If Beat 1 describes entering a room or opening an object, animate that motion inside `0–3s`. For every touch/tap/stamp/sync/crash verb, animate visible character motion, prop state change, and proper Z-depth separation behind podiums/desks (`z <= prop.z - 0.55`).
- **Strict Grounding:** Anchor sub-props to tables/counters/walls via `parent` + `snap_ground: true` — never leave detached geometry floating in space.

---

## 4. `output/<project>/scene_plan.md` Required Sections
1. **Locked `characters_manifest` Continuity Table** (locked `id`, `role`, `outfit`, `hat`, `hair`, `palette`, `height`, distinct antagonist vs ally silhouettes)
2. **Dynamic Concrete Analogy Cutaway Plan** (exact script analogy noun/mechanism -> bespoke `analogy_object.parts[]` or domain prop, zero generic templates)
3. **Shot-by-Shot Table**: Time (`start`–`end`), `act` & `music_mood`, `env` + `backdrop_id`, `framing` + `camera.move` + `transition` + `dof`, Diegetic Props (`pre_text`->`post_text` sync), Character 3D Blocking (`id`, `view_mode`/`yaw_deg`, `45–70%` distance check, podium/desk Z clearance), Lighting/Particles (ambient floor / rim-lit silhouette anchor), and Event-Matched Foley SFX.
