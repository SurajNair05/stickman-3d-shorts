# Pre-Production Script Analysis & Visual Scene Planning

**Never jump straight from audio transcription to generating images or rendering.** Before invoking `image-generator` or authoring `storyboard.json`, thoroughly analyze the entire narration script and write a complete visual blueprint to `output/<project>/scene_plan.md`.

---

## 1. Deep Script & Beat Analysis
Read `output/<project>/audio_analysis.json` (`full_transcript`, `segments`, `pauses`, `captions`):
1. **Extract the Narrative Arc:** Identify each clause's story job (`hook` → `context` → `escalating info` → `proof` → `turn` → `climax` → `payoff`).
2. **Segment Into Visual Shots:**
   - Align shot boundaries to `pauses` (`~2.5–5.5s` per shot; faster `0.4–1.5s` rapid cuts on climax/action impacts; longer `6–9s` only when camera continuously explores a reveal).
   - Never leave a single static shot running across two unrelated ideas—cut or transition whenever location, subject, or perspective shifts in the narration.
3. **Spot Every Visual Cue, Metaphor & Hidden Mechanic:**
   - Highlight concrete objects (`tree`, `cannon`, `map`, `locker`, `rocket`), actions (`chopping`, `peeking`, `firing`, `sneaking`), time-of-day shifts (`that night`, `by sunrise`), and reveals (`underground`, `inside`, `underneath` → requires a **3D cutaway plate**).

---

## 2. Cast, Continuity & Custom Prop Checklist
Lock consistency across the entire Short before generating any plates:
- **Cast Bible:** Assign each recurring character a fixed `name`, `outfit`, `hat`, `color`, and signature `held` prop so characters stay visually identical from Shot 1 to the final shot.
- **Custom Prop / Engine Capability Check:** Check if every hero object, prop, outfit, or FX in the script is already supported in [storyboard-schema.md](./storyboard-schema.md). If a key story prop is missing (e.g., a special tool, vehicle, or badge), plan how to compose it from 3D primitives or add a clean vector prop helper in `engine/renderer.html` *before* rendering.

---

## 3. Scene Plate & Composition Plan
Decide the exact list of `9:16` scene plates needed:
- **Location Reuse vs. New Angle:** Reuse an environment plate only when the camera genuinely stays in the same place (e.g., zooming closer on the same trench); generate a new plate whenever lighting mood, angle, or location changes (`daylight` → `night` → `sunrise` → `interior` → `cutaway`).
- **Plate Composition Requirements (`image-generator`):**
  - Leave clear walkable ground/floor space where characters will stand.
  - Include scale landmarks (walls, doors, crates, desks, trees, vehicles) so character `height` can be calibrated accurately.
  - Specify lighting direction, sky/atmosphere, surface textures (wet reflections, wood grain, metal), and explicit negative rules: **NO characters, NO stick figures, NO humans, NO text**.

---

## 4. Shot-by-Shot Visual & Audio Blueprint (`output/<project>/scene_plan.md`)
Write `scene_plan.md` containing:
1. **Summary & Cast Bible** (characters, outfits, hats, recurring props)
2. **Scene Plate List** (`plate_01`..`plate_NN`, exact `image-generator` prompt & lighting mood)
3. **Shot-by-Shot Table** covering every shot from `0.0s` to `duration`:
   - `Shot ID & Time` (`start`–`end` aligned to `pauses`)
   - `Spoken Narration` (exact words + caption emphasis beats)
   - `Plate & Mood` + `Transition` (`cut` vs `dissolve`)
   - `Camera Move` (`from` -> `to`, `shake`, keeping faces above `y = 73%` caption safe zone)
   - `Character Blocking & Mid-Shot Acting (actions[])` — landmark-calibrated `height`, `pos`, `facing`, initial `pose`/`expression`, and exact timestamped `actions[]` changes reacting to spoken words
   - `3D Props, Particles & Comic FX` — exact `at` timestamps
   - `Foley & UI SFX Cues` — exact `at` timestamps synced to actions and emphasis captions

---

## 5. Pre-Generation Completeness Check
Before launching `image-generator`, verify `scene_plan.md` against these 5 rules:
- [ ] Every spoken sentence has a deliberate visual action (zero filler/static holds).
- [ ] Lighting moods alternate cleanly across beats (`daylight`, `night`, `sunrise`, `golden_hour`, `interior`, `dramatic`).
- [ ] Cutaway/interior scenes explicitly specify cross-section/cutaway 3D plates.
- [ ] Every character has dynamic mid-shot acting (`actions[]`, `talking`, `pointing`, `observing`, `chopping`, `crouching`, `ducking`) and landmark-accurate scale.
- [ ] Every visual impact/transition has matching foley or UI SFX timestamps.
