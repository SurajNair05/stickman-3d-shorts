# Storyboard JSON Schema (`storyboard.json`)

```json
{
  "title": "Short Title",
  "duration": 35.9,
  "bpm": 120,
  "characters_manifest": {
    "hero": {
      "name": "Hero Name",
      "role": "protagonist",
      "outfit": "clockmaker",
      "hat": "flat_cap",
      "hair": "short_crop",
      "glasses": true,
      "mustache": false,
      "height": 2.4,
      "palette": { "coat": "#78350F", "vest": "#B45309", "shirt": "#F1F5F9" }
    }
  },
  "shots": [
    {
      "id": "shot_001",
      "start": 0.0,
      "end": 2.6,
      "act": "setup",
      "env": "clock_shop",
      "backdrop_id": "clock_shop_counter_ecu",
      "framing": "MACRO_ECU",
      "mood": "interior",
      "music_mood": "setup",
      "transition": "cut",
      "narration": "Concrete summary of shot action for Beat-1/verb QA.",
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
      "fx": [],
      "props": [
        {
          "id": "ledger_doc",
          "kind": "stamped_document",
          "pre_text": "SHOP LEDGER",
          "post_text": "PAID: 6d",
          "stamp_at": 1.3,
          "pos": [0.0, 1.08, 0.4]
        }
      ],
      "particles": [
        { "kind": "dust_puffs", "pos": [0.0, 1.12, 0.4], "count": 10, "at": 1.35, "life": 0.5 }
      ],
      "characters": [
        {
          "id": "hero",
          "view_mode": "three_quarter",
          "pose": "reaching",
          "expression": "sharp_focus",
          "held": "pocket_watch",
          "pos": [-0.8, 0, -0.35],
          "actions": [
            { "at": 0.0, "pose": "reaching", "expression": "squint_suspicious", "view_mode": "three_quarter" },
            { "at": 1.2, "pose": "talking", "expression": "smug_side_eye", "view_mode": "three_quarter" }
          ]
        }
      ],
      "sfx": [
        { "at": 0.1, "kind": "click", "gain": 0.85, "pan": -0.2 },
        { "at": 1.35, "kind": "slam", "gain": 0.9, "pan": 0.0 }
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
- **`characters_manifest`** *(Mandatory top-level map)*: Locks `name`, `role` (`protagonist`, `antagonist`, `ally`, `customer`, `crowd`), `outfit`, `hat`, `hair` (`bob`, `bun`, `short_crop`, `side_part`, `slick`, `curly`, `balding`), `glasses`, `mustache`, `height`/`scale`, and `palette` (`coat`, `vest`, `shirt` — no pure-black palettes < `0.015` luma).
- **`props[].kind`**:
  - **Diegetic Storytelling (Zero generic strings):** `wall_sign`, `plaque`, `newspaper`, `stamped_document` (`pre_text`/`pre_lines`, `post_text`/`stamp_text`, `stamp_at`), `wall_calendar`, `monitor_screen` (`pre_text`, `post_text`, `change_at`/`sync_at`), `gauge_dial` (`needle_from`, `needle_to`), `labeled_crate` (`label`).
  - **Dynamic Analogy Cutaway (Bespoke script-matched props):** `analogy_object` / `composite` with custom `parts[]` (`{ shape, size, pos, rot, color, text, pre_text, post_text, change_at, animate: { move_to, rot_to, scale_to, pulse, spin } }`), plus domain mechanisms `smartphone` (`pre_text`, `post_text`, `sync_at`), `soup_bowl`, `circuit_breaker` (`change_at`), `sync_ring`, `pulse_ring`, `coin`. **Legacy generic templates (`balance_scale`, `gear_cluster`, `domino_row`, `lever_fulcrum`, `signal_wave_display`) are banned.**
  - **World & Hero Props:** `glb` (`model`), `car_3d`, `warship_3d`, `plane_3d`, `palm_tree`, `island_dome`, `shadow_wing`, `pocket_watch`, `grandfather_clock`, `skeleton`, `bone_pile`, `tree`, `dead_tree`, `crate`, `sandbag_wall`, `table`, `desk`, `map_table`, `box`, `sphere`, `cylinder`, `cone`, `torus`, `ring`.
  - **Grounding & Keyframed State Changes:** `parent`, `snap_ground`, `move_to`, `rot_to`, `scale_to`, `color_to`, `break_at`, `fall_at`, `sync_at`, `change_at`.
- **`characters[]`**:
  - `id` matching `characters_manifest`, optional per-shot `role`, `silhouette` (`false` to keep focal protagonist lit in `SILHOUETTE` shot), `view_mode` / `facing` (`three_quarter`, `three_quarter_left`, `profile`, `profile_left`, `back` / `ots`, `ots_left`, `front`, `yaw_deg`, `yaw_to`).
  - `outfit`: `police`, `scientist`, `suit`, `hoodie`, `soldier_khaki`, `soldier_grey`, `general_officer`, `navy_captain`, `navy_sailor`, `victorian_dress`, `clockmaker`, `reporter`.
  - `hat`: `none`, `police_cap`, `brodie_helmet`, `stahlhelm`, `naval_cap`, `sailor_cap`, `victorian_hat`, `bonnet`, `top_hat`, `flat_cap` (`glasses: true`, `loupe: true`).
  - `expression` (12 states): `neutral`, `smug_side_eye`, `smug_closed_eyes`, `gritting_teeth`, `sweating_nervous`, `shocked_wide`, `angry_yell`, `squint_suspicious`, `happy_laugh`, `shrug_confused`, `sharp_focus`, `fuming_rage` (glowing sci-fi eyes banned unless `allow_sci_fi_eyes: true` and explicitly in script).
  - `pose`: `idle`, `talking`, `pointing`, `reaching`, `observing`, `walking`, `running`, `chopping`, `crouching`, `peeking`, `ducking`, `sitting`, `shouting`, `celebrating`, `shrug_confused`.
  - `held`: `none`, `flashlight`, `magnifying_glass`, `handcuffs`, `mug`, `axe`, `branch`, `paintbrush`, `binoculars`, `pocket_watch`, `handbag`, `coin`, `notepad`, `camera`, `document`, `newspaper`.
- **`fx[]`** *(Strict optical filters ONLY — HUD banners, text pills, and speed lines are forbidden)*: `"sepia_flashback"`, `"police_sirens"`.
- **`sfx[].kind`**: `pop`, `click`, `cut_tick`, `ding`, `whoosh`, `whoosh_fast`, `swipe`, `zoom_riser`, `riser`, `footstep`, `mech_slide`, `boing_gag`, `thud`, `impact`, `slam`, `gunshot`, `cannon_boom`, `shatter`, `bullet_whiz`, `chop`, `electric_spark`, `steam_hiss`, `siren_chirp`, `car_crash`, `flashlight_click`, `spooky_chord`, `sub_drop`.
