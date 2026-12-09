# Storyboard JSON Schema (`storyboard.json`)

Every generated video is driven by `storyboard.json` aligned to `audio_analysis.json` and `assets/plates_manifest.json`.

```json
{
  "title": "Short descriptive title",
  "duration": 12.4,
  "bpm": 120,
  "shots": [
    {
      "id": "shot_001",
      "start": 0.0,
      "end": 5.86,
      "bg_image": "output/proj/assets/plate_01.jpg",
      "depth_image": "output/proj/assets/plate_01_depth.png",
      "depth_scale": 6.5,
      "mood": "daylight",
      "transition": "cut",
      "transition_dur": 0.45,
      "camera": {
        "from": { "pos": [-0.5, -1.5, 18.2], "lookAt": [-0.7, -2.0, 2.8], "fov": 45 },
        "to": { "pos": [0.4, 0.2, 24.8], "lookAt": [0.0, 0.0, 2.2], "fov": 46 },
        "easing": "easeInOut",
        "shake": 0.0
      },
      "fx": ["sun_vignette"],
      "props": [
        {
          "kind": "blimp_with_tree",
          "pos": [2.2, 13.8, 2.2],
          "move_to": [1.8, 8.0, 2.2],
          "start_u": 0.22,
          "end_u": 0.88,
          "scale": 0.85
        }
      ],
      "particles": [
        { "kind": "wood_chips", "pos": [-1.25, -2.5, 3.65], "count": 28, "at": 0.28, "repeat": 0.55, "until": 2.4, "life": 0.55 }
      ],
      "characters": [
        {
          "name": "Allied Soldier",
          "outfit": "soldier_khaki",
          "hat": "brodie_helmet",
          "pose": "chopping",
          "expression": "angry",
          "held": "axe",
          "facing": "left",
          "pos": [-0.15, -4.5, 3.55],
          "height": 4.3,
          "look": "left",
          "actions": [
            { "at": 0.0, "pose": "chopping", "expression": "angry", "held": "axe" },
            { "at": 2.3, "pose": "pointing", "expression": "smug", "look": "up" }
          ]
        }
      ],
      "sfx": [
        { "at": 0.28, "kind": "chop", "gain": 0.90, "pan": -0.1 },
        { "at": 2.15, "kind": "whoosh", "gain": 0.72, "pan": 0.1 }
      ]
    }
  ]
}
```

## Supported Enum Values
- **`bg_image` & `depth_image`**: Paths from `assets/plates_manifest.json` (`depth_scale: 6.5`). If omitted, falls back to procedural Three.js sky/ground.
- **`mood`**: `daylight`, `sunrise`, `golden_hour`, `night`, `interior`, `dramatic` (controls character ambient rim tint, fog, and directional lighting).
- **`transition`**: `cut`, `dissolve` (`transition_dur` in seconds).
- **`props[].kind`**: `sculpted_tree`, `tree`, `dead_tree`, `fake_tree_cutaway`, `blimp`, `blimp_with_tree`, `sandbag_wall`, `trench_wall`, `cannon`, `bullet_3d`, `crate`, `map_table`, `desk`, `lantern`, `box`, `sphere`, `cylinder`, `cone`.
  - Optional animation fields: `move_to` `[x,y,z]`, `start_u` (`0..1`), `end_u` (`0..1`), `spin` `[rx,ry,rz]`.
- **`particles[].kind`**: `wood_chips`, `debris`, `sparks` (`pos`, `count`, `at`, optional `repeat`, `until`, `life`).
- **`characters[].outfit`**: `soldier_khaki`, `soldier_grey`, `general_officer`, `camo_white`, `suit`, `scientist`, `hoodie`, `worker`, `robe` (or `color: "#hex"`).
- **`characters[].hat`**: `none`, `brodie_helmet`, `stahlhelm`, `pickelhaube`, `hood_wrap`.
- **`characters[].pose`**: `idle`, `talking`, `pointing`, `observing`, `walking`, `running`, `chopping`, `crouching`, `peeking`, `ducking`, `aiming_rifle`, `binoculars`, `periscope`, `sitting`, `shouting`, `celebrating`, `holding_pole`. (Add `move_to: [x,y,z]` to travel across the shot.)
- **`characters[].expression`**: `neutral`, `smug`, `shocked`, `panicked`, `angry`, `furious`, `focus`, `sniper`, `sweating`, `nervous`.
- **`characters[].look`**: `"auto"` (scans left-right naturally), `"left"`, `"right"`, `"up"`.
- **`characters[].actions[]`**: Array of `{ "at": <shot_local_sec>, "pose": "...", "expression": "...", "held": "...", "look": "..." }` to animate mid-shot expressions, gestures, crouching/ducking, and reactions!
- **`characters[].held`**: `none`, `axe`, `rifle`, `sniper_rifle`, `decoy_pole` (supports `shattered_at` relative seconds), `lantern`, `binoculars`, `mug`.
- **`fx[]`**: `"sun_vignette"`, `"speed_lines"`, `"electric_focus"`, `"shockwave_shatter"`, `"muzzle_flash"` — any item may be an object `{ "kind": "...", "at": <abs_sec>, "pos": [u, v] }` to fire at an exact moment and screen position (`0..1`).
- **`sfx[].kind`**: `pop`, `click`, `ding`, `whoosh`, `zoom_riser`, `gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`.
