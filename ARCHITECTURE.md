# Mist Dungeon — Architecture & Code Map

> **Agent Quick Reference:** Use this file to locate modules, trace dependencies, and understand the runtime flow before modifying code. See [DESIGN.md](./DESIGN.md) for gameplay rules, art direction, and narrative beats.

---

## 1. Directory Structure

```text
mist-dungeon/
├── index.html                  # Main portrait 9:16 game shell & HUD/modal DOM
├── sandbox.html                # 3D model inspection sandbox page
├── vite.config.js              # Vite multi-page build + version.json emitter
├── package.json                # Dependencies: three, vite
├── DESIGN.md                   # Gameplay rules, combat specs, narrative beats
├── ARCHITECTURE.md             # This mapped architecture & dependency reference
├── public/                     # Static assets served directly by Vite (~860 KB)
│   ├── audio/                  # 10 mono AAC .m4a SFX (~122 KB total, 64 kbps faststart)
│   └── textures/               # 12 progressive JPEG textures (~684 KB total)
└── src/
    ├── main.js                 # Entry point: DOM cache, version check, boots Game
    ├── sandbox.js              # Three.js OrbitControls model viewer
    ├── style.css               # Global gothic portrait UI & overlay styles
    └── game/
        ├── Game.js             # Lean orchestrator: renderer, loop, physics, combat hooks
        ├── config.js           # Central tunable constants (CAMERA, WORLD, PLAYER, GOBLIN, CLASH, CHEST, EQUIPMENT, INPUT)
        ├── audio.js            # GothicAudio: .m4a Web Audio loader + procedural synth fallback
        ├── textures.js         # loadGothicTextures() & cloneTiledTexture()
        ├── save.js             # localStorage save/prefs persistence
        ├── data/               # Pure static data & state helpers (no Three.js / DOM)
        │   ├── boons.js        # BOON_POOL, formatOrdinal(), buildDiaryEntry()
        │   ├── dialogues.js    # DIALOGUES script dictionary by scene key
        │   └── equipment.js    # cloneEquipment(), sanitizeEquipment()
        ├── ui/                 # DOM-facing controllers
        │   ├── DialogueController.js  # Typewriter dialogue box & tap-to-advance
        │   └── MenuController.js      # HUD bars, toast, bonfire/boon, diary, status, chest compare modal
        ├── input/
        │   └── BottomControls.js      # Floating virtual thumbstick, swipe dash, WASD/Arrows
        ├── entities/
        │   ├── Entity.js       # Shared entity base (pos, vel, hp, facing, lerpAngle)
        │   ├── Player.js       # Player state machine, auto-attack, dash, boons, equipment
        │   └── Goblin.js       # Normal, red (leap/evade), and armored goblin AI
        ├── models/
        │   ├── lowPolyMesh.js  # Shared lofted low-poly geometry builder
        │   ├── playerModel.js  # Knight rig, greatsword, directional crescent slash trail
        │   ├── goblinModel.js  # Normal/red & armored goblin rigs
        │   └── woundedManModel.js # Bolgan wounded man rig (3rd bonfire)
        ├── world/
        │   ├── ForestWorld.js  # Seeded chunk streaming, instanced grass shader, mist, puddles
        │   ├── Bonfire.js      # Gothic stone pedestal with blue purifying fire (+ optional Bolgan)
        │   ├── CampBonfire.js  # Red camp bonfire spawned for 5+ goblin packs
        │   └── Chest.js        # Wooden chest (tree / rock / lantern_pole varieties)
        └── systems/
            ├── Collision.js    # resolveEntityPair(), resolveWorldBounds(), hasLineOfSight()
            ├── Combat.js       # checkSwordClash(), resolvePlayerSwordSwing(), resolveGoblinAttack()
            ├── Effects.js      # Particle bursts, dash ghosts, puddle ripples, floating numbers
            └── LevelDirector.js # Encounter/bonfire/chest spawning, goblin pooling, pruning, obstacles
```

---

## 2. Module Dependency Graph

```mermaid
flowchart TD
    subgraph Entry["Entry Points"]
        main["src/main.js"]
        sandbox["src/sandbox.js"]
    end

    subgraph Core["Core Orchestrator"]
        game["game/Game.js"]
        config["game/config.js"]
        audio["game/audio.js"]
        textures["game/textures.js"]
        save["game/save.js"]
    end

    subgraph Data["game/data/"]
        boons["boons.js"]
        dialogues["dialogues.js"]
        equipment["equipment.js"]
    end

    subgraph UI["game/ui/"]
        dlgCtrl["DialogueController.js"]
        menuCtrl["MenuController.js"]
    end

    subgraph Input["game/input/"]
        controls["BottomControls.js"]
    end

    subgraph Systems["game/systems/"]
        director["LevelDirector.js"]
        combat["Combat.js"]
        collision["Collision.js"]
        effects["Effects.js"]
    end

    subgraph World["game/world/"]
        forest["ForestWorld.js"]
        bonfire["Bonfire.js"]
        camp["CampBonfire.js"]
        chest["Chest.js"]
    end

    subgraph Entities["game/entities/"]
        entity["Entity.js"]
        player["Player.js"]
        goblin["Goblin.js"]
    end

    subgraph Models["game/models/"]
        playerM["playerModel.js"]
        goblinM["goblinModel.js"]
        woundedM["woundedManModel.js"]
        loft["lowPolyMesh.js"]
    end

    main --> game
    sandbox --> textures
    sandbox --> playerM
    sandbox --> goblinM

    game --> config
    game --> audio
    game --> textures
    game --> save
    game --> boons
    game --> equipment
    game --> dlgCtrl
    game --> menuCtrl
    game --> controls
    game --> director
    game --> combat
    game --> collision
    game --> effects
    game --> forest
    game --> player

    dlgCtrl --> dialogues
    menuCtrl --> config
    menuCtrl --> boons

    director --> config
    director --> goblin
    director --> bonfire
    director --> camp
    director --> chest

    player --> entity
    player --> playerM
    player --> config
    goblin --> entity
    goblin --> goblinM
    goblin --> collision
    goblin --> config

    playerM --> loft
    playerM --> textures
    goblinM --> loft
    goblinM --> textures
    woundedM --> loft
    woundedM --> textures

    bonfire --> woundedM
    forest --> config
    chest --> config
    controls --> config
    combat --> config
    collision --> config
```

---

## 3. Runtime Frame Loop & State Flow

```mermaid
flowchart LR
    RAF["requestAnimationFrame"] --> Toast["menu.updateToast(dt)"]
    Toast --> Hitstop{"hitstopTimer > 0?"}
    Hitstop -->|Yes| RenderSlow["Slow world/visuals/camera + render"]
    Hitstop -->|No| Paused{"chest or status open?"}
    Paused -->|Yes| RenderPaused["Update visuals/effects/camera/HUD + render"]
    Paused -->|No| Move["controls.getMoveVector()"]
    Move --> World["world.update() + levelDirector.updateVisuals()"]
    World --> PlayerUpd["player.update()"]
    PlayerUpd --> Enemies["Enemy update + Clash check + Dash-through / Pair collision"]
    Enemies --> Bounds["resolveWorldBounds() & non-overlap pass"]
    Bounds --> Flow["_updateLevelFlow() · _updateChests()"]
    Flow --> Ambient["puddle ripples · footsteps · effects"]
    Ambient --> CamHud["camera follow/shake + menu.updateHud() + render"]
```

### Level Progression State Machine

```mermaid
stateDiagram-v2
    [*] --> travel
    travel --> combat : player.z <= levelTriggerZ (level % 10 != 0)
    travel --> rest : player.z <= levelTriggerZ (level % 10 == 0)
    combat --> travel : all enemies defeated (level++)
    rest --> travel : bonfire rest/train chosen or walked past (level++)
```

---

## 4. Static Asset Map (`public/`)

| Category | Path | Format | Notes |
| --- | --- | --- | --- |
| **SFX (10)** | `public/audio/*.m4a` | AAC mono, 64 kbps, `+faststart` | Loaded by `src/game/audio.js` with Web Audio procedural synth fallback |
| **3D Textures (10)** | `public/textures/*.jpg` | Progressive JPEG (q=74, 512×512) | Loaded by `src/game/textures.js` (`forest_floor`, `grass_ground`, `tree_bark`, `pine_foliage`, `mossy_rock`, `hero_armor`, `goblin_skin`, `rusted_blade`, `wood_iron`, `cloak_crimson`) |
| **UI Backgrounds (2)** | `public/textures/old_paper.jpg`, `title_cover.jpg` | Progressive JPEG (q=74) | `old_paper.jpg` used in `src/style.css`; `title_cover.jpg` set by `src/main.js` |

---

## 5. Where to Edit Common Features

| Task | Primary File(s) |
| --- | --- |
| Tune stats, spawn chances, camera, world dimensions | `src/game/config.js` |
| Edit dialogue lines or add a new story scene | `src/game/data/dialogues.js` |
| Add/modify boons or diary text templates | `src/game/data/boons.js` |
| Change equipment cloning or save validation | `src/game/data/equipment.js`, `src/game/save.js` |
| Modify HUD, Status, Diary, Bonfire, or Chest modal UI | `src/game/ui/MenuController.js`, `src/style.css`, `index.html` |
| Change dialogue typewriter or tap-to-advance behavior | `src/game/ui/DialogueController.js` |
| Change encounter sizing, goblin pooling, chest placement | `src/game/systems/LevelDirector.js` |
| Change combat clash, parry, damage, or dodge math | `src/game/systems/Combat.js` |
| Change SFX playback or procedural fallback synths | `src/game/audio.js` |
| Modify 3D character/prop meshes or animations | `src/game/models/*.js` (preview in `sandbox.html`) |
| Modify forest terrain, grass shader, mist, or lighting | `src/game/world/ForestWorld.js` |
