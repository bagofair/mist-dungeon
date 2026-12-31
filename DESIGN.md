# Mist Dungeon — Design & Architecture Reference

> **Purpose:** Concise reference for continuing development across new chats without re-explaining core mechanics, art direction, or UI rules.

---

## 1. Overview & Art Direction
- **Genre:** Top-down 3D action roguelike in **portrait mode (9:16)**, built with **Three.js** and **Vite** (vanilla JS + vanilla CSS).
- **Visual Style:** Low-poly, gritty gothic atmosphere (retro PS1/PS2 RPG feel) with textures generated via **Nano Banana 3** (`public/textures/`) and procedural Web Audio SFX (`src/game/audio.js`).
- **Naming:** **Mist Dungeon** (repo: `bagofair/mist-dungeon`).

---

## 2. Controls, Camera & HUD Rules
- **Bottom Control Zone (`BottomControls.js`):**
  - Drag anywhere in the bottom 38% to steer with a floating virtual thumbstick (WASD / Arrow keys + Space/Shift supported for desktop testing).
  - Quick swipe to dash in the swipe direction (tuned to avoid accidental dashes on normal drags).
- **Energy / Stamina:** Dark Souls-style energy bar below HP; dashing spends energy and regenerates after a short delay.
- **Camera:** Elevated top-down portrait follow camera (`CAMERA` in `src/game/config.js`). Tracks upward progress (`-Z`) without scrolling back down; pans gently left/right across the wider-than-screen trail.
- **HUD Rules:**
  - **No level counter** in the top HUD and **no level-clear toast**.
  - Top-left: Vitality (HP) + Energy bars.
  - Top-right: `Diary` (appears after closing the 1st bonfire diary), `Reset`, and `Mute`.

---

## 3. Core Combat & Sword Clash
- **Knight (`Player.js`, `playerModel.js`):**
  - Holds a two-handed greatsword with **both hands** and **no shield**.
  - At idle, the sword rests crossed sideways across the torso.
  - Extended lock-on facing range (`lockOnRange: 6.8`), auto-attacks when an enemy enters `attackRange` (`2.18`).
  - Each swing randomly starts from left or right and sweeps to the opposite side with a **directionally distinct tapered crescent trail** (`slashPivot`).
- **Sword Clash (`Combat.js`, `Game.js`):**
  - Simultaneous player + goblin swings trigger an ordinary blade clash with a small spark burst and mutual recoil.
  - After **2 or 3 clashes** (randomized threshold), the goblin is **stunned for 1s**.

---

## 4. World & Environment (`ForestWorld.js`)
- **Vertical Misty Forest:** Seeded chunk streaming (`WORLD.chunkLength = 12`).
  - Dense front-row + deep pine trees line both left and right edges so stage boundaries are physically visible.
  - Procedural trees, mossy stones (with collision), and reflective puddles (no collision) spawn inside the trail while keeping a guaranteed winding safe corridor (`corridorCenterX`) so the path is never blocked.
- **Grass:** `InstancedBufferGeometry` + custom `ShaderMaterial` with **1-triangle blades** (~4,200 per chunk, 1 draw call per chunk), GPU wind sway, dark root-to-tip shading, warm lantern glow, mist fog blending, and `castShadow = false`.
- **Mist:** 22 layered drifting mist planes + `FogExp2('#242d34', 0.026)`.

---

## 5. Level Flow & Enemies (`Goblin.js`, `Game.js`)
- **Vertical Batches:** Walking upward triggers one encounter per level, spawning 1 or 2 goblins **off-screen above the player** (`WORLD.encounterSpawnAhead = 18.5`). Forward progress is gated until the encounter is cleared; backtracking is limited to `WORLD.backSlack = 4.4`.
- **Normal Goblin:**
  - `120` HP, `300ms` raised-weapon `WINDUP` with **locked facing direction** (no mid-windup tracking) before `STRIKE`. Only critical hits interrupt attack commits.
- **Red Goblin (Level 5+):**
  - Spawns probabilistically from level 5 onwards (`redStartLevel: 5`), crimson tint, `155` HP.
  - **In attack range:** prioritizes normal attack or jumping **backwards/sideways** (`EVADE_JUMP`), never lunging.
  - **Out of melee range (`> attackRange + 0.45` and `<= redLeapMaxRange`):** can wind up (`LEAP_WINDUP`) and **lunge/leap** toward the player (`LEAP_STRIKE`).

---

## 6. Bonfires, Boons & Diary (`Bonfire.js`, `Game.js`)
- **Purifying Blue Bonfire:** Spawns off-screen (`WORLD.bonfireAhead = 19.5`) every 10th level (`WORLD.bonfireEvery = 10`) as a gothic stone pedestal with **blue fire**.
- **Bonfire Menu (Rest / Train):**
  - **Rest:** Restores **50%** max HP.
  - **Train:** Pick 1 of 3 random unmaxed boons, then restores **20%** max HP.
  - **UI Rule:** **Never display probability percentages** in the boon UI.
- **5 Stackable Boons:**
  1. `atkSpeed` (max 10): +15% attack speed per level.
  2. `knockback` (max 5): Always triggers on crit; adds +0.05 crit damage multiplier and increases knockback distance per level (up to ~3 steps at level 5).
  3. `counter` (max 5): +15% chance per level to counterattack immediately after a parry/clash.
  4. `doubleSwing` (max 3): +10% chance per level of an immediate reverse follow-up swing.
  5. `dashAttack` (max 3): Dash through enemies to deal `25%` / `30%` / `40%` attack damage.
- **Transition & Diary:** After choosing Rest or a Boon, the screen fades to black and fades back in. After the **1st bonfire**, the **Diary** opens (`1st fire: ...`); closing it animates it toward the top-right `Diary` button. Entries follow [Wylom Forest Diary Entries Reference](https://docs.google.com/document/d/1a-211RI1OZTSzM6smS8I33a7_5FNEIUcfvcaz4nYGf8/edit?usp=drivesdk).

---

## 7. Narrative Dialogue Rules
- **Story & Dialogue Reference:** [Wylom Forest Story & Lore Reference](https://docs.google.com/document/d/1TXQlCqlEwkhkJOfyf96BCfFg4iZUuIyzTz_pGZswbA4/edit?usp=drivesdk) (master lore, Acts I–III, and epilogue).
- **No auto-skip:** Dialogues only advance when the player **taps anywhere** on the game viewport.
- **Control Lock:** Player controls are disabled during intro fade-in, dialogues, bonfire/boon menus, and the diary.
- **Script Location:** Defined in `src/game/data/dialogues.js` (`DIALOGUES`), currently covering Act I (Scenes 1–6) plus `firstFork`.

---

## 8. Key Files & Commands
- **Architecture Map:** See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full folder tree, Mermaid dependency graph, runtime loop, and asset map.
- `src/game/config.js` — All tunable gameplay, camera, world, enemy, and input constants.
- `src/game/Game.js` — Lean orchestrator: renderer, main loop, physics/collision pass, combat event wiring.
- `src/game/data/` — `boons.js` (`BOON_POOL`, diary builders), `dialogues.js` (`DIALOGUES`), `equipment.js` (cloning/sanitization).
- `src/game/ui/` — `DialogueController.js` (typewriter dialogue) & `MenuController.js` (HUD, toast, bonfire/boon, diary, status, chest modal).
- `src/game/systems/` — `LevelDirector.js` (spawning, pooling, pruning), `Collision.js`, `Combat.js`, `Effects.js`.
- `src/game/world/ForestWorld.js` & `Bonfire.js` — Procedural forest, grass shader, lighting, mist, blue bonfire.
- `src/game/entities/Player.js` & `Goblin.js` — Player & enemy state machines.
- **Commands:** `npm run dev` (local server on `:5173`), `npm run build` (production bundle in `dist/`).
