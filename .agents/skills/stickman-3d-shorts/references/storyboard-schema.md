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
      "act": "setup",
      "env": "intersection",
      "backdrop_id": "intersection_curb_ecu",
      "framing": "MACRO_ECU",
      "mood": "daylight",
      "music_mood": "setup",
      "transition": "cut",
      "camera": {
        "move": "DOLLY_PUSH",
        "from": { "pos": [0.2, 1.35, 3.1], "lookAt": [0, 1.15, 0.4], "fov": 40 },
        "to": { "pos": [0.1, 1.45, 2.3], "lookAt": [0, 1.15, 0.4], "fov": 38 },
        "easing": "easeInOut",
        "dof": 0.65,
        "handheld": 1.0,
        "shake": 0.0,
        "shake_at": 0.0
      },
      "fx": ["police_sirens"],
      "props": [
        {
          "id": "evidence_doc",
          "kind": "stamped_document",
          "text": "EVIDENCE #4",
          "stamp_at": 1.4,
          "pos": [0.0, 0.9, 0.4]
        },
        {
          "kind": "car_3d",
          "color": "#2563EB",
          "police_car": true,
          "pos": [2.2, 0, -2.5],
          "move_to": [2.2, 0, 1.5]
        }
      ],
      "particles": [
        { "kind": "dust_puffs", "pos": [1.1, 0.1, 0.5], "count": 14, "at": 1.2, "life": 0.6 }
      ],
      "characters": [
        {
          "name": "Officer",
          "outfit": "police",
          "hat": "police_cap",
          "view_mode": "three_quarter",
          "pose": "pointing",
          "expression": "angry_yell",
          "held": "handcuffs",
          "pos": [-0.8, 0, 0.5],
          "height": 2.4,
          "actions": [
            { "at": 0.0, "pose": "pointing", "expression": "squint_suspicious", "view_mode": "three_quarter" },
            { "at": 1.1, "pose": "shouting", "expression": "angry_yell", "view_mode": "profile" }
          ]
        }
      ],
      "sfx": [
        { "at": 0.1, "kind": "click", "gain": 0.85, "pan": -0.2 },
        { "at": 1.4, "kind": "slam", "gain": 0.9, "pan": 0.0 }
      ]
    }
  ]
}
```

## Supported Enums & Fields

- **`act`**: `setup`, `escalation`, `climax`, `resolution` (auto-inferred from shot timing if omitted).
- **`framing`** (Camera Shot Archetype): `MACRO_ECU`, `ESTABLISHING_PUSH`, `INSERT`, `OTS`, `TWO_SHOT_3Q`, `REACTION_CU`, `MEDIUM`, `WIDE_SCALE`, `BIRDS_EYE`, `SILHOUETTE`, `METAPHOR_CUTAWAY`.
- **`backdrop_id`**: Unique room/wall/street orientation identifier preventing any single static backdrop composition from exceeding `20%` of shots or runtime.
- **`env`**: `metaphor_cutaway` (mandatory ~70–80% factual pivot cutaway), `intersection`, `road_chase`, `car_trunk_interior`, `storage_unit`, `alley_dumpster`, `home_hallway`, `forensics_lab`, `battlefield_trench`, `ocean_warship`, `warship_deck`, `tropical_shore`, `sky_aerial`, `clock_shop`, `greenwich_observatory`, `london_street`.
- **`mood`**: `daylight`, `night`, `golden_hour`, `sunrise`, `interior`, `dramatic`.
- **`transition`**: `cut`, `dip`, `whip_pan` (directional motion blur swipe).
- **`silhouette`**: `true` on `SILHOUETTE` / climax shots for dark rim-lit contrast.
- **`light_sweep`**: `{ "from": [x,y,z], "to": [x,y,z] }` sweeping key shadows across surfaces/faces.
- **`camera`**: `move` in `CRANE_REVEAL`, `DOLLY_PUSH`, `ORBIT_ARC` (`pivot`, `radius`, `start_deg`, `end_deg`), `CUTAWAY_PEDESTAL`, `ACTION_TRACK` (`track_prop`, `offset`), `IMPACT_SHAKE` (`shake`, `shake_at`); plus optional `dof` (`0–1`), `focus_dist`, `rack_focus: [d0, d1]`, `handheld` (`default 1.0`).
- **`props[].kind`**:
  - **Diegetic Storytelling:** `wall_sign`, `plaque`, `newspaper`, `stamped_document` (`stamp_at`), `wall_calendar`, `monitor_screen`, `gauge_dial` (`needle_from`, `needle_to`), `labeled_crate` (`label`).
  - **Metaphor Cutaway:** `balance_scale` (`tilt_from`, `tilt_to`), `gear_cluster` (`drift_speed`), `domino_row` (`fall_start`, `fall_interval`), `lever_fulcrum` (`tilt_from`, `tilt_to`), `signal_wave_display`.
  - **World & Hero Props:** `glb` (`model`), `car_3d`, `warship_3d`, `plane_3d`, `palm_tree`, `island_dome`, `shadow_wing`, `pocket_watch`, `grandfather_clock`, `skeleton`, `bone_pile`, `tree`, `dead_tree`, `crate`, `sandbag_wall`, `table`, `desk`, `map_table`, `box`, `sphere`, `cylinder`, `cone`.
  - **Grounding & Keyframed State Changes:** `parent`, `snap_ground`, `move_to`, `rot_to`, `scale_to`, `color_to`, `break_at`, `fall_at`.
- **`characters[]`**:
  - `view_mode` / `facing`: `three_quarter`, `three_quarter_left`, `profile`, `profile_left`, `back` / `ots` (Over-the-Shoulder back-of-head), `ots_left`, `front`, plus explicit `yaw_deg` & `yaw_to` keyframe rotation.
  - `outfit`: `police`, `scientist`, `suit`, `hoodie`, `soldier_khaki`, `soldier_grey`, `general_officer`, `navy_captain`, `navy_sailor`, `victorian_dress`, `clockmaker`, `reporter`.
  - `hat`: `none`, `police_cap`, `brodie_helmet`, `stahlhelm`, `naval_cap`, `sailor_cap`, `victorian_hat`, `bonnet`, `top_hat`, `flat_cap` (`glasses: true`, `loupe: true`).
  - `expression` (12 states): `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `anime_locked_in_glint`, `fuming_rage`.
  - `pose`: `idle`, `talking`, `pointing`, `reaching`, `observing`, `walking`, `running`, `chopping`, `crouching`, `peeking`, `ducking`, `sitting`, `shouting`, `celebrating`, `shrug_confused`.
  - `held`: `none`, `flashlight`, `magnifying_glass`, `handcuffs`, `mug`, `axe`, `branch`, `paintbrush`, `binoculars`, `pocket_watch`, `handbag`, `coin`, `notepad`, `camera`, `document`, `newspaper`.
- **`fx[]`** *(Strict optical filters ONLY — HUD banners, text pills, and speed lines are forbidden)*: `"sepia_flashback"`, `"police_sirens"`.
- **`sfx[].kind`**: `pop`, `click`, `cut_tick`, `ding`, `whoosh`, `whoosh_fast`, `swipe`, `zoom_riser`, `riser`, `footstep`, `mech_slide`, `boing_gag`, `thud`, `impact`, `slam`, `gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`, `siren_chirp`, `car_crash`, `flashlight_click`, `spooky_chord`, `sub_drop`.
