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
  5. **Scale-Contrast Shot (`>= 1` per video):** `WIDE_SCALE`, `BIRDS_EYE`, or `SILHOUETTE` shot emphasizing isolation, grandeur, or impact.
  6. **Mandatory Visual Metaphor Cutaway (`~70–80%` mark):** Cut cleanly from the narrative location into `env: "metaphor_cutaway"` (`framing: "METAPHOR_CUTAWAY"`) using 3D diagram props (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`) to explain the core factual pivot at a glance before returning for the payoff!
- **Active Camera Motion:** Pair `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, and `IMPACT_SHAKE` with continuous subtle `handheld` drift, `whip_pan` transitions, and shallow `dof` / `rack_focus`.

---

## 3. Diegetic Storytelling & Verb-to-Visual Choreography
- **Banned Lazy Crutches:** **ZERO** floating top banners (`badge_tag`), HUD summary pills, HUD stamps (`stamp_overlay`), or radial anime `speed_lines`.
- **In-World Diegetic Props:** Encode dates, headlines, location names, and punchlines on physical 3D objects inside the world (`wall_sign`, `newspaper`, `stamped_document`, `wall_calendar`, `monitor_screen`, `gauge_dial`, `labeled_crate`).
- **Verb-to-Visual State Change:** Every concrete action in narration MUST produce visible 3D state change: articulated arm reach/chop + contact (`actions[]`), props moving/rotating/breaking/changing color/stamping (`move_to`, `rot_to`, `color_to`, `break_at`, `stamp_at`), particles (`wood_chips`, `sparks`, `debris`, `dust_puffs` on ground impacts), or sweeping light (`light_sweep`).
- **Strict Grounding:** Anchor sub-props to tables/counters/walls via `parent` + `snap_ground: true` — never leave detached geometry floating in space.

---

## 4. `output/<project>/scene_plan.md` Required Sections
1. **Cast & 3D Costume Continuity Table** (outfit `>= 4` details, 3D hat, default `3/4` yaw, held prop anchor)
2. **Visual Metaphor Cutaway Plan** (timing at ~70–80% pivot, metaphor prop mechanism & motion)
3. **Shot-by-Shot Table**: Time (`start`–`end`), `act` & `music_mood`, `env` + `backdrop_id`, `framing` + `camera.move` + `transition` + `dof`, Diegetic Props & State Changes, Character 3D Blocking (`view_mode`/`yaw_deg` & `45–70%` distance check), Lighting/Particles, and Event-Matched Foley SFX.
