# Storyboard JSON Schema (`storyboard.json`)

```json
{
  "title": "Short Title",
  "duration": 35.9,
  "bpm": 120,
  "shots": [
    {
      "id": "shot_001",
      "start": 0.0,
      "end": 2.6,
      "env": "intersection",
      "mood": "daylight",
      "music_mood": "setup",
      "transition": "cut",
      "camera": {
        "move": "CRANE_REVEAL",
        "from": { "pos": [-0.5, 1.8, 5.5], "lookAt": [0, 1.6, 0.5], "fov": 44 },
        "to": { "pos": [0.8, 3.2, 9.6], "lookAt": [0, 1.8, -1.0], "fov": 46 },
        "easing": "easeInOut",
        "shake": 0.0,
        "shake_at": 0.0
      },
      "fx": ["police_sirens", "sun_vignette"],
      "props": [
        { "kind": "car_3d", "color": "#2563EB", "police_car": true, "pos": [2.2, 0, -2.5], "rot": [0, 1.57, 0] }
      ],
      "particles": [
        { "kind": "dust_puffs", "pos": [1.1, 0.1, 0.5], "count": 14, "at": 1.2, "life": 0.6 }
      ],
      "characters": [
        {
          "name": "Officer",
          "outfit": "police",
          "hat": "police_cap",
          "pose": "pointing",
          "expression": "angry_yell",
          "held": "handcuffs",
          "facing": "right",
          "pos": [-1.2, 0, 0.5],
          "height": 2.4,
          "actions": [
            { "at": 0.0, "pose": "pointing", "expression": "squint_suspicious", "look": "right" },
            { "at": 1.1, "pose": "shouting", "expression": "angry_yell", "look": "right" }
          ]
        }
      ],
      "sfx": [
        { "at": 0.1, "kind": "siren_chirp", "gain": 0.85, "pan": -0.2 },
        { "at": 0.7, "kind": "footstep", "gain": 0.6, "pan": -0.1 }
      ]
    }
  ]
}
```

## Supported Enums
- **`env`**: `intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`, `ocean_warship`, `warship_deck`, `tropical_shore`, `sky_aerial` (all include 3-layer depth & foreground occluders).
- **`mood`**: `daylight`, `night`, `golden_hour`, `sunrise`, `interior`, `dramatic`.
- **`music_mood`**: `setup`, `conflict`, `climax`, `reveal`.
- **`camera.move`**: `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC` (`pivot`, `radius`, `start_deg`, `end_deg`), `CUTAWAY_PEDESTAL`, `ACTION_TRACK` (`track_prop`, `offset`), `IMPACT_SHAKE` (`shake`, `shake_at`).
- **`props[].kind`**: `glb` (`model`), `car_3d` (`color`, `police_car`, `driver_expr`, `move_to`), `warship_3d` (`camo_level`, `rock_paint`, `still`, `freeze`, `move_to`), `plane_3d` (`color`, `move_to`), `palm_tree` (`fall_at`), `island_dome` (`radius`), `shadow_wing` (`move_to`), `skeleton` (`stand`, `hang`, `sway`), `bone_pile`, `tree`, `dead_tree`, `crate`, `sandbag_wall`, `table`, `desk`, `map_table`, `box`, `sphere`, `cylinder`, `cone`.
- **`particles[].kind`**: `wood_chips`, `dust_puffs` (ground contact impacts/landings only), `debris`, `sparks`.
- **`characters[].outfit`**: `police`, `scientist`, `suit`, `hoodie`, `soldier_khaki`, `soldier_grey`, `general_officer`, `navy_captain`, `navy_sailor`.
- **`characters[].hat`**: `none`, `police_cap`, `brodie_helmet`, `stahlhelm`, `naval_cap`, `sailor_cap`. (Plus `"glasses": true`.)
- **`characters[].expression`** (12 states): `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`.
- **`characters[].pose`**: `idle`, `talking`, `pointing`, `observing`, `walking`, `running`, `chopping`, `crouching`, `peeking`, `ducking`, `sitting`, `shouting`, `celebrating`, `shrug_confused`.
- **`characters[].held`**: `none`, `flashlight` (dark matte flashlight + soft additive volumetric cone), `magnifying_glass`, `handcuffs`, `mug`, `axe`, `branch`, `paintbrush`, `binoculars`.
- **`fx[]`**: `"sun_vignette"`, `"police_sirens"`, `"speed_lines"`, `"shockwave_shatter"`, `"sepia_flashback"`, `{ "kind": "badge_tag", "text": "..." }`, `{ "kind": "stamp_overlay", "text": "NO CHARGES FILED", "at": 31.4 }`.
- **`sfx[].kind`**: `pop`, `click`, `cut_tick`, `ding`, `whoosh`, `whoosh_fast`, `swipe`, `zoom_riser`, `riser`, `footstep`, `mech_slide`, `boing_gag`, `thud`, `impact`, `slam`, `gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`, `siren_chirp`, `car_crash`, `flashlight_click`, `spooky_chord`, `sub_drop`. (Resolved first from `./assets/sfx/` CC0 Foley `.wav` files with organic pitch/gain jitter.)
