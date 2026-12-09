# Pre-Production Script Analysis & Visual Scene Planning

**Never jump straight from audio transcription to writing `storyboard.json` or rendering.** Before authoring `storyboard.json`, analyze the narration script thoroughly and write a complete visual blueprint to `output/<project>/scene_plan.md`.

---

## 1. Script, Beat Pacing & Music Arc
Read `output/<project>/audio_analysis.json` (`full_transcript`, `segments`, `pauses`, `captions`):
1. **Beat Segmentation (`<= 3.0s` hard max per shot):** Split the **untouched Gemini TTS** narration into `12–16` fast distinct visual beats (`Wide -> Medium -> Insert -> Reaction`, never reusing exact camera framing) aligned to spoken clauses. **Never alter or truncate spoken words, keep characters inside `X = 18%–82%`, and never repeat one angle unchanged.**
2. **3-Phase Contrasting Music Arc:** Tag every shot with `music_mood`: `"setup"` (Setup Groove) → `"conflict"` / `"climax"` (Dark Mystery / Tension Pad with brief `0.3s` pre-climax drop) → `"reveal"` (Light Comedic Bounce + `0.6s` outro lift).
3. **Visual Metaphors, Flashbacks & Gags (`>= 2` per 35s):** Add `sepia_flashback` vignettes for past events, close-up evidence inserts with `badge_tag`, or `stamp_overlay` verdict slams on legal/punchline beats.

---

## 2. Unified 3D World, 3-Layer Depth & Camera Plan
- **No Photorealistic AI Images:** Every shot lives inside the unified Three.js stylized low-poly cel/PBR 3D world (`MeshToonMaterial` + painterly roughness textures + specular highlights + warm-vs-cool lighting palettes).
- **Mandatory 3-Layer Spatial Depth on Every Shot:**
  1. **Foreground Occluder** closer to camera than the character (bollard/curb, trunk bumper, doorframe, table edge, crate, sandbags).
  2. **Midground Action Plane** (grounded characters with contact shadows + interactive 3D props).
  3. **Background World** (beveled 3D buildings, sculpted trees, atmospheric fog, sky dome).
- **Camera Vocabulary Check:** Plan **at least 5 distinct moves per 60s video** from:
  - `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC`, `CUTAWAY_PEDESTAL`, `ACTION_TRACK`, `IMPACT_SHAKE`
- **No Asset Recycling:** Never repeat the exact same camera angle + environment unchanged.
- **Perspective Lock:** Vehicles and running characters must travel along the true 3D road/ground axis (into/along `-Z`), never sliding horizontally across a 1-point perspective street.

---

## 3. Cast, Costume Detail & Custom Prop Check
- Lock each recurring character's `outfit` (`>= 3` costume details), `hat`, and scale.
- Check if any story-specific 3D environment (`env`) or prop (`props[].kind`) needs to be added to `engine/renderer.html` before authoring `storyboard.json`.

---

## 4. Shot-by-Shot Blueprint (`output/<project>/scene_plan.md`)
Document:
1. **Cast & Costume Continuity Table**
2. **Shot-by-Shot Table**: Time (`start`–`end`, ending at `max(vo_duration + 0.6s, last_word_end + 0.6s, last_visual_end)`), Spoken Line, `env` + `mood` + `music_mood`, 3-Layer Depth (`FG` / `MG` / `BG`), Camera Grammar Move, Character Blocking + `actions[]` (from the 12 expressions), Particles/Volumetric Lights, and Synced Foley SFX (transitions -> whoosh, impacts -> thud/slam, pops -> pop, mechanical/cutaways -> slide/click, climax -> riser/sub drop).
