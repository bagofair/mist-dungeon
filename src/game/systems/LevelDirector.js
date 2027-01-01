import { CASTLE, CHEST, DEAD_BODY, FORK, GOBLIN, rollChestLoot, TROLL, WORLD } from '../config.js';
import { Bonfire } from '../world/Bonfire.js';
import { CampBonfire } from '../world/CampBonfire.js';
import { Chest } from '../world/Chest.js';
import { DeadBody } from '../world/DeadBody.js';
import { LanternPost } from '../world/LanternPost.js';
import { createCityWallModel } from '../models/cityWallModel.js';
import { createCastleGateModel } from '../models/castleGateModel.js';
import { createBridgeModel } from '../models/bridgeModel.js';
import { createCityForkModel } from '../models/cityForkModel.js';
import { createCastleForkModel } from '../models/castleForkModel.js';
import { createThroneRoomDoorModel } from '../models/throneRoomDoorModel.js';
import { pickRandomUnseenFallenSoldier } from '../data/fallenSoldiers.js';
import { Goblin } from '../entities/Goblin.js';
import { Troll } from '../entities/Troll.js';
import { Orianna } from '../entities/Orianna.js';

export class LevelDirector {
  constructor({ scene, world, textures, createGoblinHooks, createTrollHooks }) {
    this.scene = scene;
    this.world = world;
    this.textures = textures;
    this.createGoblinHooks = createGoblinHooks;
    this.createTrollHooks = createTrollHooks;

    this.enemies = [];
    this.goblinPool = [];
    this.trollPool = [];
    this.bonfires = [];
    this.campBonfires = [];
    this.chests = [];
    this.deadBodies = [];
    this.lanternPosts = [];
    this.forkDividers = [];
    this.cityWalls = [];
    this.castleGates = [];
    this.throneRoomDoors = [];
    this.bridges = [];
    this.activeFork = null;
    this.activeBonfire = null;
    this.castleGatePortal = null;
    this.orianna = null;
  }

  getOrCreateGoblin(slotIndex) {
    if (this.goblinPool[slotIndex]) {
      return this.goblinPool[slotIndex];
    }
    const goblin = new Goblin(this.textures, GOBLIN.spawnX, GOBLIN.spawnZ, `goblin_${slotIndex + 1}`);
    this.createGoblinHooks(goblin);
    this.goblinPool[slotIndex] = goblin;
    this.scene.add(goblin.model.root);
    return goblin;
  }

  getOrCreateTroll(slotIndex = 0) {
    if (this.trollPool[slotIndex]) {
      return this.trollPool[slotIndex];
    }
    const troll = new Troll(this.textures, 0, -18, `troll_${slotIndex + 1}`);
    this.createTrollHooks?.(troll);
    this.trollPool[slotIndex] = troll;
    this.scene.add(troll.model.root);
    return troll;
  }

  _hideAllPooledEnemies() {
    for (const g of this.goblinPool) {
      g.alive = false;
      g.model.root.visible = false;
    }
    for (const t of this.trollPool) {
      t.alive = false;
      t.model.root.visible = false;
    }
  }

  prewarmPools(goblinCount = 6) {
    for (let i = 0; i < goblinCount; i++) {
      const g = this.getOrCreateGoblin(i);
      g.alive = false;
      g.model.root.visible = false;
    }
  }

  spawnTrollEncounter(level, playerZ) {
    this._hideAllPooledEnemies();

    const baseZ = playerZ - WORLD.encounterSpawnAhead;
    const trollZ = baseZ - 1.1;
    this.world.clearArea(0, trollZ, 2.5);

    const troll = this.getOrCreateTroll(0);
    troll.reset(0, trollZ);

    const maxSpreadX = WORLD.halfWidth - 1.5;
    const escortCount = TROLL.escortGoblinCount;
    const escortCoords = [
      { x: Math.max(-maxSpreadX, -2.35 - Math.random() * 0.9), z: baseZ + 0.45 - Math.random() * 0.5 },
      { x: Math.min(maxSpreadX, 2.35 + Math.random() * 0.9), z: baseZ + 0.45 - Math.random() * 0.5 },
      { x: (Math.random() - 0.5) * 3.0, z: trollZ - 1.85 - Math.random() * 0.65 },
    ];

    const escorts = [];
    for (let i = 0; i < escortCount; i++) {
      const pos = escortCoords[i % escortCoords.length];
      const g = this.getOrCreateGoblin(i);
      g.reset(pos.x, pos.z, this._pickGoblinVariant(level));
      escorts.push(g);
    }

    this.enemies = [troll, ...escorts];
    return this.enemies.length;
  }

  spawnEncounter(level, playerZ) {
    if (level === TROLL.spawnLevel) {
      return this.spawnTrollEncounter(level, playerZ);
    }

    let enemyCount;
    if (level === 68 || level === 69) {
      enemyCount = 8;
    } else if (level >= GOBLIN.latePackStartLevel) {
      enemyCount =
        GOBLIN.latePackMinEnemies +
        Math.floor(Math.random() * (GOBLIN.latePackMaxEnemies - GOBLIN.latePackMinEnemies + 1));
    } else if (level >= GOBLIN.largePackStartLevel) {
      enemyCount = 1 + Math.floor(Math.random() * GOBLIN.largePackMaxEnemies);
    } else {
      enemyCount = Math.random() < GOBLIN.doubleSpawnChance ? 2 : 1;
    }
    let baseZ = playerZ - WORLD.encounterSpawnAhead;
    if ((level === 68 || level === 69) && this.bridges.length > 0) {
      const bridgeNearZ = this.bridges[0].z + this.bridges[0].model.length * 0.5;
      if (baseZ > bridgeNearZ - 6.0) {
        baseZ = bridgeNearZ - 8.0;
      }
    }
    const isBridge =
      level === 68 ||
      level === 69 ||
      this.bridges.some((br) => Math.abs(baseZ - br.z) <= br.model.length * 0.5);
    const maxSpreadX = isBridge ? 2.25 : WORLD.halfWidth - 1.5;

    let coords;
    if (enemyCount === 1) {
      coords = [{ x: (Math.random() - 0.5) * 2 * maxSpreadX, z: baseZ }];
    } else if (enemyCount === 2) {
      const spreadA = isBridge ? 0.9 + Math.random() * 0.95 : 1.4 + Math.random() * 1.1;
      const spreadB = isBridge ? 0.9 + Math.random() * 0.95 : 1.4 + Math.random() * 1.1;
      coords = [
        { x: -Math.min(maxSpreadX, spreadA), z: baseZ },
        { x: Math.min(maxSpreadX, spreadB), z: baseZ - 1.0 },
      ];
    } else if (isBridge && enemyCount > 2) {
      // Spread bridge packs into staggered left/right pairs down the deck instead of clumping
      coords = Array.from({ length: enemyCount }, (_, i) => {
        const row = Math.floor(i / 2);
        const side = i % 2 === 0 ? -1 : 1;
        const xMag = 0.95 + Math.random() * 1.15;
        const x = side * Math.min(maxSpreadX, xMag);
        const z = baseZ - row * 2.9 - (Math.random() - 0.5) * 0.8 + (side > 0 ? -0.45 : 0);
        return { x, z };
      });
    } else {
      const slotWidth = (2 * maxSpreadX) / enemyCount;
      const jitterX = Math.min(0.4, slotWidth * 0.2);
      coords = Array.from({ length: enemyCount }, (_, i) => {
        const slotCenterX = -maxSpreadX + (i + 0.5) * slotWidth;
        const x = Math.max(
          -maxSpreadX,
          Math.min(maxSpreadX, slotCenterX + (Math.random() - 0.5) * 2 * jitterX)
        );
        const rowOffset = (i % 2) * 1.25;
        const z = baseZ - rowOffset - Math.random() * 0.85;
        return { x, z };
      });
    }

    this._hideAllPooledEnemies();

    let eliteCount = 0;
    this.enemies = coords.map((pos, idx) => {
      const g = this.getOrCreateGoblin(idx);
      const variant = this._pickGoblinVariant(level, eliteCount);
      if (variant === 'eliteArmored') eliteCount += 1;
      g.reset(pos.x, pos.z, variant);
      return g;
    });

    // If 5 or more enemies spawn at once, place a real wood & red-fire camp bonfire
    // Skip on bridge levels (68 & 69) so the bridge deck stays clear
    // From level 60 onwards, only spawn encounter camp bonfires 50% of the time
    const shouldSpawnCampFire =
      enemyCount >= 5 && !isBridge && (level < 60 || Math.random() < 0.5);
    if (shouldSpawnCampFire) {
      const fireZ = baseZ - 0.65;
      this.world.clearArea(0, fireZ, 1.5);
      const campFire = new CampBonfire(this.textures, 0, fireZ);
      this.scene.add(campFire.group);
      this.campBonfires.push(campFire);
    }

    return enemyCount;
  }

  _pickGoblinVariant(level, eliteCount = 0) {
    const isLateShift = level >= GOBLIN.lateVariantShiftLevel;
    const maxElites = isLateShift
      ? GOBLIN.eliteArmoredMaxPerLevel
      : GOBLIN.eliteArmoredEarlyMaxPerLevel;
    if (
      level >= GOBLIN.eliteArmoredStartLevel &&
      eliteCount < maxElites &&
      Math.random() < GOBLIN.eliteArmoredSpawnChance
    ) {
      return 'eliteArmored';
    }
    const archerChance = isLateShift ? GOBLIN.lateArcherSpawnChance : GOBLIN.archerSpawnChance;
    const armoredChance = isLateShift ? GOBLIN.lateArmoredSpawnChance : GOBLIN.armoredSpawnChance;
    const redChance = isLateShift ? GOBLIN.lateRedSpawnChance : GOBLIN.redSpawnChance;

    if (level >= GOBLIN.archerStartLevel && Math.random() < archerChance) {
      return 'archer';
    }
    if (level >= GOBLIN.armoredStartLevel && Math.random() < armoredChance) {
      return 'armored';
    }
    if (level >= GOBLIN.redStartLevel && Math.random() < redChance) {
      return 'red';
    }
    return 'normal';
  }

  spawnForkEvent(level, playerZ) {
    const zStart = playerZ - FORK.spawnAhead;
    const zEnd = zStart - FORK.dividerLength;
    const visualEndZ = zEnd - 18.0; // Extend middle grove & widened edges all the way off-screen north
    const midZ = (zStart + zEnd) * 0.5;

    // Randomly assign hidden outcomes (50/50 coin flip; player can't see ahead until fading out)
    const campOnLeft = Math.random() < 0.5;
    const leftX = -FORK.laneCenterX;
    const rightX = FORK.laneCenterX;

    // Clear both lanes all the way past the top of the screen so no random tree blocks either path
    for (let zSample = zStart + 1.4; zSample >= visualEndZ - 1.0; zSample -= 2.4) {
      this.world.clearArea(leftX, zSample, 2.5);
      this.world.clearArea(rightX, zSample, 2.5);
    }
    this.world.clearArea(0, zStart + 1.4, 2.2);

    const isCastleInterior =
      this.world.biome === 'castle_interior' || level >= CASTLE.interiorStartLevel;
    const isCity =
      !isCastleInterior &&
      (this.world.biome === 'castle_town' ||
        (this.world.biome === 'forest' && this.world.townStartChunk !== null) ||
        level >= CASTLE.townStartLevel);

    let lanternOffsetZ = 0.9;
    if (isCastleInterior || isCity) {
      const length = Math.abs(visualEndZ - zStart);
      const centerZ = (zStart + visualEndZ) * 0.5;
      const model = isCastleInterior
        ? createCastleForkModel(this.textures, { length, showGround: false })
        : createCityForkModel(this.textures, { length, showGround: false });
      model.root.position.set(0, 0, centerZ);
      this.scene.add(model.root);

      const worldObstacles = (model.obstacles || []).map((o) => ({
        ...o,
        z: o.z + centerZ,
      }));
      this.forkDividers.push({
        group: model.root,
        obstacles: worldObstacles,
        zStart,
        zEnd,
        wideMinZ: visualEndZ,
        wideMaxZ: zStart,
        model,
        dispose: () => model.dispose(),
      });
      lanternOffsetZ = 1.4;
    } else {
      // Organic central grove + widened outer forest walls continuing off the top of the screen
      const divider = this.world.buildTreeWall(
        0,
        zStart,
        visualEndZ,
        FORK.extraHalfWidth,
        FORK.taperLength,
        false
      );
      this.scene.add(divider.group);
      this.forkDividers.push(divider);
    }

    // Lantern post with signs at the fork entrance (skipped inside castle interior where wall torch lights the center)
    let lanternPost = null;
    if (!isCastleInterior) {
      lanternPost = new LanternPost(this.textures, 0, zStart + lanternOffsetZ);
      this.scene.add(lanternPost.group);
      this.lanternPosts.push(lanternPost);
    }

    // Ensure no lingering enemies appear inside the fork lanes
    this._hideAllPooledEnemies();
    this.enemies = [];

    this.activeFork = {
      zStart,
      zEnd,
      visualEndZ,
      midZ,
      lanternPost,
      triggerZ: zEnd + 0.6,
      leftOutcome: campOnLeft ? 'camp' : 'chest',
      rightOutcome: campOnLeft ? 'chest' : 'camp',
      triggered: false,
    };

    return this.activeFork;
  }

  spawnForkDestination(outcome, level, playerZ) {
    this._hideAllPooledEnemies();
    this.enemies = [];

    if (outcome === 'chest') {
      const chestZ = playerZ - 8.5;
      this.world.clearArea(0, chestZ, 2.8);
      const loot = rollChestLoot(level);
      const onBridge = level === 68 || level === 69 || Boolean(this._getBridgeAtZ(chestZ, CHEST.radius + 0.3));
      const chestX = this._clampChestXForZ(0, chestZ, level);
      const variety = level >= CASTLE.townStartLevel || onBridge ? 'standalone' : 'lantern_pole';
      const chest = new Chest(this.textures, chestX, chestZ, loot, variety);
      chest.isForkChest = true;
      this.scene.add(chest.group);
      this.chests.push(chest);
      return { outcome: 'chest', chest };
    }

    // Camp outcome: red camp bonfire guarded by 5+ goblins
    const campZ = playerZ - 11.5;
    this.world.clearArea(0, campZ, 3.8);
    const campFire = new CampBonfire(this.textures, 0, campZ);
    this.scene.add(campFire.group);
    this.campBonfires.push(campFire);

    const enemyCount =
      FORK.campMinEnemies +
      Math.floor(Math.random() * (FORK.campMaxEnemies - FORK.campMinEnemies + 1));

    this.enemies = Array.from({ length: enemyCount }, (_, idx) => {
      const g = this.getOrCreateGoblin(idx);
      const angle = (idx / enemyCount) * Math.PI * 2 + 0.35;
      const ring = idx % 2 === 0 ? 1.85 : 2.35;
      const gx = Math.cos(angle) * ring;
      const gz = campZ + Math.sin(angle) * (ring * 0.9);
      g.reset(gx, gz, this._pickGoblinVariant(level));
      return g;
    });

    this.maybeSpawnChest(level, playerZ, campZ - 3.5, FORK.campChestChance);

    return { outcome: 'camp', enemyCount, campFire };
  }

  pruneBridgesAheadOf(playerZ, keepBridge = null) {
    let removed = false;
    for (let i = this.bridges.length - 1; i >= 0; i--) {
      const br = this.bridges[i];
      if (keepBridge) {
        // Keep the target bridge (and contiguous bridges behind it); prune only bridges strictly north of it
        if (br !== keepBridge && br.z < keepBridge.z - 0.5) {
          this.scene.remove(br.model.root);
          br.model.dispose();
          this.bridges.splice(i, 1);
          removed = true;
        }
      } else {
        const halfLen = br.model.length * 0.5;
        const southZ = br.z + halfLen;
        // Remove any bridge strictly ahead (north) of the player so it cannot stick past the lv 70 gate
        if (southZ < playerZ - 0.5) {
          this.scene.remove(br.model.root);
          br.model.dispose();
          this.bridges.splice(i, 1);
          removed = true;
        }
      }
    }
    if (removed) {
      this.world.setBridgeRanges?.(
        this.bridges.map((br) => {
          const h = br.model.length * 0.5;
          return { zMin: br.z - h, zMax: br.z + h };
        })
      );
    }
    // Return northernmost edge of any surviving bridge (or Infinity if none)
    let northmostEdge = Infinity;
    for (const br of this.bridges) {
      const n = br.z - br.model.length * 0.5;
      if (n < northmostEdge) northmostEdge = n;
    }
    return northmostEdge;
  }

  spawnBonfire(playerZ, hasWoundedMan = false, hasFilik = false, options = {}) {
    let bonfireZ = playerZ - WORLD.bonfireAhead;
    let northmostBridgeEdge = Infinity;
    let hasBridgeForGate = false;

    if (options.hasCastleGate && this.bridges.length > 0) {
      const idealBonfireZ = bonfireZ;
      // Prefer a bridge strictly ahead of the player that covers idealBonfireZ, else closest bridge ahead
      const aheadBridges = this.bridges.filter((br) => {
        const h = br.model.length * 0.5;
        return br.z - h < playerZ - 2.0;
      });
      const pool = aheadBridges.length > 0 ? aheadBridges : this.bridges;
      let targetBridge = pool.find((br) => {
        const h = br.model.length * 0.5;
        return br.z - h <= idealBonfireZ && br.z + h >= idealBonfireZ;
      });
      if (!targetBridge) {
        targetBridge = pool.reduce((best, br) => {
          if (!best) return br;
          return Math.abs(br.z - idealBonfireZ) < Math.abs(best.z - idealBonfireZ) ? br : best;
        }, null);
      }

      northmostBridgeEdge = this.pruneBridgesAheadOf(playerZ, targetBridge);
      if (northmostBridgeEdge !== Infinity) {
        hasBridgeForGate = true;
        // Put the 7th fire ON TOP of the surviving bridge deck near its north end (26m deck, centered x=0, y=0)
        bonfireZ = northmostBridgeEdge + 5.5;
      }
    }

    this.world.clearArea(0, bonfireZ, 2.8);
    const bonfire = new Bonfire(this.textures, 0, bonfireZ, { hasWoundedMan, hasFilik });
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    this.activeBonfire = bonfire;

    if (options.hasCityWall) {
      const wallZ = bonfireZ - 6.0;
      // Clear trees/rocks around the open arched gateway and wall footprint
      this.world.clearArea(0, wallZ, 4.2);
      const model = createCityWallModel(this.textures);
      model.root.position.set(0, 0, wallZ);
      this.scene.add(model.root);

      // Collision circles along the left & right wall wings, leaving the central arch open
      const obstacles = [];
      for (let x = 2.6; x <= 13.4; x += 1.8) {
        obstacles.push({ x: -x, z: wallZ, radius: 1.1 });
        obstacles.push({ x, z: wallZ, radius: 1.1 });
      }
      this.cityWalls.push({ z: wallZ, model, obstacles });
    }

    if (options.hasCastleGate) {
      // With a bridge: gate sits immediately north of the bridge's north edge (flush against the deck)
      // Without a bridge (e.g., direct debug jump to lv 70): gate sits 7.5m north of the fire
      const gateZ = hasBridgeForGate ? northmostBridgeEdge - 0.5 : bonfireZ - 7.5;
      // Clear forest props around the central archway
      this.world.clearArea(0, gateZ, 5.5);
      const model = createCastleGateModel(this.textures);
      model.root.position.set(0, 0, gateZ);
      this.scene.add(model.root);

      // Collision circles along left & right wings, leaving central 4.2m archway open
      const obstacles = [];
      for (let x = 3.2; x <= 16.4; x += 1.8) {
        obstacles.push({ x: -x, z: gateZ, radius: 1.15 });
        obstacles.push({ x, z: gateZ, radius: 1.15 });
      }
      this.castleGates.push({ z: gateZ, model, obstacles });
      bonfire.gateZ = gateZ;
      bonfire.bridgeNorthEdge = northmostBridgeEdge;
      // Start castle_town cobblestone immediately at bridge north edge (or bonfireZ with no bridge): ZERO grass gap
      bonfire.townStartZ = hasBridgeForGate ? northmostBridgeEdge : bonfireZ;
    }

    if (options.hasThroneRoomDoor) {
      const throneDoorZ = bonfireZ - 7.5;
      this.world.clearArea(0, throneDoorZ, 5.5);
      const model = createThroneRoomDoorModel(this.textures, { showGround: false });
      model.root.position.set(0, 0, throneDoorZ);
      this.scene.add(model.root);
      this.throneRoomDoors.push({ z: throneDoorZ, model });
      bonfire.throneDoorZ = throneDoorZ;
    }

    return bonfire;
  }

  // Level 79: spawn no enemies and display only the castle gate ahead of the player
  spawnCastleGateOnly(playerZ) {
    this._hideAllPooledEnemies();
    this.enemies = [];
    this.activeBonfire = null;
    this.activeFork = null;

    const gateZ = playerZ - CASTLE.gateAhead;
    this.world.clearArea(0, gateZ, 5.5);
    const model = createCastleGateModel(this.textures);
    model.root.position.set(0, 0, gateZ);
    this.scene.add(model.root);

    // Collision circles along left & right wings, leaving central 4.2m archway open
    const obstacles = [];
    for (let x = 3.2; x <= 16.4; x += 1.8) {
      obstacles.push({ x: -x, z: gateZ, radius: 1.15 });
      obstacles.push({ x, z: gateZ, radius: 1.15 });
    }
    this.castleGates.push({ z: gateZ, model, obstacles });

    this.castleGatePortal = {
      z: gateZ,
      triggerZ: gateZ + CASTLE.gateTriggerOffset,
      triggered: false,
    };

    return this.castleGatePortal;
  }

  removeOrianna() {
    if (!this.orianna) return;
    if (this.orianna.model?.root) {
      this.scene.remove(this.orianna.model.root);
    }
    this.orianna.dispose();
    this.orianna = null;
  }

  // Level 80: inside the castle Grand Hall with an interactive bonfire and mage Orianna beside it
  spawnCastleInteriorScene(playerZ, { hasOrianna = true } = {}) {
    this._hideAllPooledEnemies();
    this.enemies = [];
    this.activeFork = null;

    const fireZ = playerZ - CASTLE.bonfireAhead;
    const bonfire = new Bonfire(this.textures, 0, fireZ);
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    this.activeBonfire = bonfire;

    this.removeOrianna();
    let orianna = null;
    if (hasOrianna) {
      orianna = new Orianna(this.textures);
      orianna.resetAt(CASTLE.oriannaOffsetX, fireZ + CASTLE.oriannaOffsetZ, -0.45);
      this.scene.add(orianna.model.root);
      this.orianna = orianna;
    }

    return { bonfire, orianna };
  }

  spawnBridge(playerZ, level) {
    if (level !== 68 && level !== 69) return null;
    const model = createBridgeModel(this.textures, {
      length: 26,
      deckWidth: 7.0,
      grassBaseGeo: this.world.grassBaseGeo,
      grassMat: this.world.grassMat,
    });
    let bridgeZ;
    if (this.bridges.length > 0) {
      const lastBridge = this.bridges[this.bridges.length - 1];
      bridgeZ = lastBridge.z - lastBridge.model.length;
    } else {
      // Append flush against the northernmost already-rendered forest chunk so nothing pops or gaps
      const frontierZ =
        typeof this.world.getFrontierZ === 'function'
          ? this.world.getFrontierZ()
          : playerZ - WORLD.generateAhead;
      bridgeZ = frontierZ - model.length * 0.5 + 0.05;
    }

    model.root.position.set(0, 0, bridgeZ);
    this.scene.add(model.root);

    // Register bridge range so ForestWorld skips floor plane, grass, props & side tree walls
    const halfLen = model.length * 0.5;
    this.world.addBridgeRange?.(bridgeZ - halfLen, bridgeZ + halfLen);
    for (let dz = -halfLen; dz <= halfLen; dz += 5.2) {
      this.world.clearArea(0, bridgeZ + dz, 6.5);
    }

    const obstacles = (model.obstacles || []).map((o) => ({
      x: o.x,
      z: o.z + bridgeZ,
      radius: o.radius,
    }));

    const entry = { z: bridgeZ, level, model, obstacles };
    this.bridges.push(entry);
    return entry;
  }

  ensureBridgeAhead(playerZ, level) {
    if (level !== 68 && level !== 69) return;
    if (this.bridges.length === 0) {
      this.spawnBridge(playerZ, level);
    }
    const targetMinZ = playerZ - WORLD.generateAhead;
    let lastBridge = this.bridges[this.bridges.length - 1];
    while (lastBridge && lastBridge.z - lastBridge.model.length * 0.5 > targetMinZ) {
      lastBridge = this.spawnBridge(playerZ, level);
    }
  }

  spawnReviveBonfire(x = 1.6, z = 1.2, hasWoundedMan = false, hasFilik = false) {
    this.world.clearArea(x, z, 2.2);
    const bonfire = new Bonfire(this.textures, x, z, { hasWoundedMan, hasFilik });
    bonfire.ignite();
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    return bonfire;
  }

  _getBridgeAtZ(z, padZ = 0) {
    for (const br of this.bridges) {
      const halfLen = br.model.length * 0.5;
      if (z >= br.z - halfLen - padZ && z <= br.z + halfLen + padZ) {
        return br;
      }
    }
    return null;
  }

  _clampChestXForZ(x, z, level) {
    const br = this._getBridgeAtZ(z, CHEST.radius + 0.3);
    if (br || level === 68 || level === 69) {
      // bridgeModel.js: deckWidth = 7.0 (halfW = 3.5), curb at ±3.32, parapet inner face at ±3.45
      // Keep chest center within ±(halfW - CHEST.radius - 0.55) = ±2.49m so full chest sits inside deck
      const deckHalfW = (br?.model?.deckWidth ?? 7.0) * 0.5;
      const safeBridgeMaxX = Math.max(0.8, deckHalfW - CHEST.radius - 0.55);
      return Math.max(-safeBridgeMaxX, Math.min(safeBridgeMaxX, x));
    }
    return x;
  }

  maybeSpawnChest(level, playerZ, targetZ, chance = CHEST.spawnChance) {
    if (level < CHEST.startLevel) return;
    if (Math.random() >= chance) return;

    const worldObs = this.world.getObstacles();
    const maxX = WORLD.halfWidth - CHEST.radius - 0.45;
    const isBridgeLevel = level === 68 || level === 69;

    const isClearSpot = (cx, cz, ignoreObs = null) => {
      if (
        worldObs.some(
          (obs) => obs !== ignoreObs && Math.hypot(obs.x - cx, obs.z - cz) < obs.radius + CHEST.radius + 0.45
        )
      ) {
        return false;
      }
      if (
        this.bridges.some((br) =>
          br.obstacles.some(
            (obs) => Math.hypot(obs.x - cx, obs.z - cz) < obs.radius + CHEST.radius + 0.35
          )
        )
      ) {
        return false;
      }
      if (
        this.bonfires.some((b) => Math.hypot(b.x - cx, b.z - cz) < b.radius + CHEST.radius + 1.0)
      ) {
        return false;
      }
      if (
        this.campBonfires.some(
          (cb) => Math.hypot(cb.x - cx, cb.z - cz) < cb.radius + CHEST.radius + 0.9
        )
      ) {
        return false;
      }
      if (
        this.chests.some((c) => Math.hypot(c.x - cx, c.z - cz) < c.radius + CHEST.radius + 1.2)
      ) {
        return false;
      }
      return true;
    };

    const pickLandmarkSpots = (kind) => {
      const items = worldObs.filter((o) => o.kind === kind);
      let list = items.filter((o) => o.z <= playerZ - 12 && Math.abs(o.z - targetZ) <= 9);
      if (list.length === 0) {
        list = items.filter((o) => o.z <= playerZ - 12 && o.z >= playerZ - 34);
      }
      return [...list].sort(() => Math.random() - 0.5);
    };

    const bridgeAtTarget = this._getBridgeAtZ(targetZ, 2.0);
    if (level >= CASTLE.townStartLevel || isBridgeLevel || bridgeAtTarget) {
      // Inside city (lv 71+) and on bridges (lv 68-69 or overlapping a bridge),
      // chests only appear standalone and strictly inside the walkable deck/road width
      const bridgeHalfW = (bridgeAtTarget?.model?.deckWidth ?? 7.0) * 0.5;
      const safeMaxX =
        isBridgeLevel || bridgeAtTarget
          ? Math.max(0.8, bridgeHalfW - CHEST.radius - 0.55)
          : Math.max(1.2, maxX - 0.6);
      for (let attempt = 0; attempt < 16; attempt++) {
        const cz = targetZ + (Math.random() - 0.5) * 10;
        if (cz > playerZ - 12) continue;
        const rawX = (Math.random() - 0.5) * 2 * safeMaxX;
        const cx = this._clampChestXForZ(rawX, cz, level);
        if (!isClearSpot(cx, cz)) continue;

        const loot = rollChestLoot(level);
        const chest = new Chest(this.textures, cx, cz, loot, 'standalone');
        this.scene.add(chest.group);
        this.chests.push(chest);
        return;
      }
      return;
    }

    const varieties = ['tree', 'rock', 'lantern_pole'].sort(() => Math.random() - 0.5);

    for (const variety of varieties) {
      if (variety === 'tree' || variety === 'rock') {
        const candidates = pickLandmarkSpots(variety);
        for (const landmark of candidates) {
          const nudgeX =
            variety === 'tree' ? (landmark.x >= 0 ? -0.22 : 0.22) : (Math.random() - 0.5) * 0.28;
          const cz = landmark.z + landmark.radius + CHEST.radius + 0.14;
          const onBridge = Boolean(this._getBridgeAtZ(cz, CHEST.radius + 0.3));
          const cx = this._clampChestXForZ(Math.max(-maxX, Math.min(maxX, landmark.x + nudgeX)), cz, level);
          if (!isClearSpot(cx, cz, landmark)) continue;

          const loot = rollChestLoot(level);
          const chest = new Chest(this.textures, cx, cz, loot, onBridge ? 'standalone' : variety);
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      } else {
        // Wooden lantern pole with chest underneath
        for (let attempt = 0; attempt < 12; attempt++) {
          const cz = targetZ + (Math.random() - 0.5) * 10;
          if (cz > playerZ - 12) continue;
          const onBridge = Boolean(this._getBridgeAtZ(cz, CHEST.radius + 0.3));
          const rawX = (Math.random() - 0.5) * 2 * (maxX - 0.3);
          const cx = this._clampChestXForZ(rawX, cz, level);
          if (!isClearSpot(cx, cz)) continue;

          const loot = rollChestLoot(level);
          const chest = new Chest(this.textures, cx, cz, loot, onBridge ? 'standalone' : 'lantern_pole');
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      }
    }
  }

  maybeSpawnDeadBody(
    level,
    playerZ,
    targetZ,
    interactedBodyIds,
    { allowRecognized = false, chance = DEAD_BODY.spawnChance } = {}
  ) {
    if (level < DEAD_BODY.startLevel) return null;
    if (Math.random() >= chance) return null;

    const character = pickRandomUnseenFallenSoldier(interactedBodyIds, { allowRecognized });
    if (!character) return null;

    const worldObs = this.world.getObstacles();
    const isBridge =
      level === 68 ||
      level === 69 ||
      this.bridges.some((br) => Math.abs(targetZ - br.z) <= br.model.length * 0.5);
    const maxX = isBridge ? 2.2 : WORLD.halfWidth - DEAD_BODY.radius - 0.6;

    const isClearSpot = (bx, bz) => {
      if (
        worldObs.some(
          (obs) => Math.hypot(obs.x - bx, obs.z - bz) < obs.radius + DEAD_BODY.radius + 0.55
        )
      ) {
        return false;
      }
      if (
        this.bridges.some((br) =>
          br.obstacles.some(
            (obs) => Math.hypot(obs.x - bx, obs.z - bz) < obs.radius + DEAD_BODY.radius + 0.45
          )
        )
      ) {
        return false;
      }
      if (
        this.bonfires.some((b) => Math.hypot(b.x - bx, b.z - bz) < b.radius + DEAD_BODY.radius + 1.4)
      ) {
        return false;
      }
      if (
        this.campBonfires.some(
          (cb) => Math.hypot(cb.x - bx, cb.z - bz) < cb.radius + DEAD_BODY.radius + 1.2
        )
      ) {
        return false;
      }
      if (
        this.chests.some((c) => Math.hypot(c.x - bx, c.z - bz) < c.radius + DEAD_BODY.radius + 1.3)
      ) {
        return false;
      }
      if (
        this.deadBodies.some((d) => Math.hypot(d.x - bx, d.z - bz) < d.radius + DEAD_BODY.radius + 2.5)
      ) {
        return false;
      }
      return true;
    };

    for (let attempt = 0; attempt < 18; attempt++) {
      const bx = (Math.random() - 0.5) * 2 * maxX;
      const bz = targetZ + (Math.random() - 0.5) * 11;
      if (bz > playerZ - 11.5) continue;
      if (!isClearSpot(bx, bz)) continue;

      const body = new DeadBody(this.textures, bx, bz, character);
      this.scene.add(body.group);
      this.deadBodies.push(body);
      return body;
    }

    return null;
  }

  getWalkHalfWidthAtZ(z) {
    let halfW = WORLD.halfWidth;
    for (const d of this.forkDividers) {
      if (!d.extraHalfWidth) continue;
      if (z < d.wideMinZ || z > d.wideMaxZ) continue;
      let offset = d.extraHalfWidth;
      if (z < d.zEnd) {
        offset *= Math.max(0, 1 - (d.zEnd - z) / d.taperLength);
      } else if (z > d.zStart) {
        offset *= Math.max(0, 1 - (z - d.zStart) / d.taperLength);
      }
      halfW = Math.max(halfW, WORLD.halfWidth + offset);
    }
    return halfW;
  }

  getObstacles() {
    const worldObs = this.world.getObstacles();
    if (
      this.bonfires.length === 0 &&
      this.campBonfires.length === 0 &&
      this.chests.length === 0 &&
      this.lanternPosts.length === 0 &&
      this.forkDividers.length === 0 &&
      this.cityWalls.length === 0 &&
      this.castleGates.length === 0 &&
      this.throneRoomDoors.length === 0 &&
      this.bridges.length === 0 &&
      !this.orianna
    ) {
      return worldObs;
    }
    const dividerObs = [];
    for (const d of this.forkDividers) {
      for (const o of d.obstacles) dividerObs.push(o);
    }
    const cityWallObs = [];
    for (const cw of this.cityWalls) {
      for (const o of cw.obstacles) cityWallObs.push(o);
    }
    const castleGateObs = [];
    for (const cg of this.castleGates) {
      for (const o of cg.obstacles) castleGateObs.push(o);
    }
    const throneDoorObs = [];
    for (const td of this.throneRoomDoors) {
      for (const o of td.model.getObstacles(td.z)) throneDoorObs.push(o);
    }
    const bridgeObs = [];
    for (const br of this.bridges) {
      for (const o of br.obstacles) bridgeObs.push(o);
    }
    const npcObs = this.orianna
      ? [{ x: this.orianna.x, z: this.orianna.z, radius: this.orianna.radius }]
      : [];
    return [
      ...worldObs,
      ...dividerObs,
      ...cityWallObs,
      ...castleGateObs,
      ...throneDoorObs,
      ...bridgeObs,
      ...this.bonfires,
      ...this.campBonfires,
      ...this.chests,
      ...this.lanternPosts,
      ...npcObs,
    ];
  }

  updateVisuals(dt, elapsed, player = null) {
    for (const b of this.bonfires) b.update(elapsed);
    for (const cb of this.campBonfires) cb.update(elapsed);
    for (const lp of this.lanternPosts) lp.update(elapsed);
    for (const d of this.forkDividers) d.model?.update?.(elapsed);
    for (const cw of this.cityWalls) cw.model.update(elapsed);
    for (const cg of this.castleGates) cg.model.update(elapsed);
    for (const td of this.throneRoomDoors) {
      td.model.update(elapsed, dt ?? 0.016, player?.z ?? null, td.z);
    }
    for (const br of this.bridges) br.model.update(elapsed);
    if (this.orianna) {
      this.orianna.update(dt ?? 0.016, player);
    }
    if (dt !== null) {
      for (const c of this.chests) c.update(dt, elapsed);
      for (const d of this.deadBodies) d.update(dt, elapsed);
    }
  }

  pruneBehind(progressZ, maxDist = 22) {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      if (this.chests[i].z > progressZ + maxDist) {
        this.scene.remove(this.chests[i].group);
        this.chests[i].dispose();
        this.chests.splice(i, 1);
      }
    }
    for (let i = this.deadBodies.length - 1; i >= 0; i--) {
      if (this.deadBodies[i].z > progressZ + maxDist) {
        this.scene.remove(this.deadBodies[i].group);
        this.deadBodies[i].dispose();
        this.deadBodies.splice(i, 1);
      }
    }
    for (let i = this.bonfires.length - 1; i >= 0; i--) {
      if (this.bonfires[i].z > progressZ + maxDist) {
        this.scene.remove(this.bonfires[i].group);
        this.bonfires.splice(i, 1);
      }
    }
    for (let i = this.campBonfires.length - 1; i >= 0; i--) {
      if (this.campBonfires[i].z > progressZ + maxDist) {
        this.scene.remove(this.campBonfires[i].group);
        this.campBonfires[i].dispose();
        this.campBonfires.splice(i, 1);
      }
    }
    for (let i = this.lanternPosts.length - 1; i >= 0; i--) {
      if (this.lanternPosts[i].z > progressZ + maxDist) {
        this.scene.remove(this.lanternPosts[i].group);
        this.lanternPosts[i].dispose();
        this.lanternPosts.splice(i, 1);
      }
    }
    for (let i = this.forkDividers.length - 1; i >= 0; i--) {
      const boundZ = this.forkDividers[i].wideMinZ ?? this.forkDividers[i].zEnd;
      if (boundZ > progressZ + maxDist) {
        this.scene.remove(this.forkDividers[i].group);
        this.forkDividers[i].dispose();
        this.forkDividers.splice(i, 1);
      }
    }
    for (let i = this.cityWalls.length - 1; i >= 0; i--) {
      if (this.cityWalls[i].z > progressZ + maxDist) {
        this.scene.remove(this.cityWalls[i].model.root);
        this.cityWalls[i].model.dispose();
        this.cityWalls.splice(i, 1);
      }
    }
    for (let i = this.castleGates.length - 1; i >= 0; i--) {
      if (this.castleGates[i].z > progressZ + maxDist) {
        this.scene.remove(this.castleGates[i].model.root);
        this.castleGates[i].model.dispose();
        this.castleGates.splice(i, 1);
      }
    }
    for (let i = this.throneRoomDoors.length - 1; i >= 0; i--) {
      if (this.throneRoomDoors[i].z > progressZ + maxDist) {
        this.scene.remove(this.throneRoomDoors[i].model.root);
        this.throneRoomDoors[i].model.dispose();
        this.throneRoomDoors.splice(i, 1);
      }
    }
    for (let i = this.bridges.length - 1; i >= 0; i--) {
      const boundZ = this.bridges[i].z - this.bridges[i].model.length * 0.5;
      if (boundZ > progressZ + maxDist) {
        this.scene.remove(this.bridges[i].model.root);
        this.bridges[i].model.dispose();
        this.bridges.splice(i, 1);
      }
    }
    if (this.orianna && this.orianna.z > progressZ + maxDist) {
      if (this.orianna.model?.root) {
        this.scene.remove(this.orianna.model.root);
      }
      this.orianna.dispose();
      this.orianna = null;
    }
  }

  clearAll() {
    this._hideAllPooledEnemies();
    this.enemies = [];

    for (const cw of this.cityWalls) {
      this.scene.remove(cw.model.root);
      cw.model.dispose();
    }
    this.cityWalls = [];

    for (const cg of this.castleGates) {
      this.scene.remove(cg.model.root);
      cg.model.dispose();
    }
    this.castleGates = [];
    this.castleGatePortal = null;

    for (const td of this.throneRoomDoors) {
      this.scene.remove(td.model.root);
      td.model.dispose();
    }
    this.throneRoomDoors = [];

    if (this.orianna) {
      if (this.orianna.model?.root) {
        this.scene.remove(this.orianna.model.root);
      }
      this.orianna.dispose();
      this.orianna = null;
    }

    for (const br of this.bridges) {
      this.scene.remove(br.model.root);
      br.model.dispose();
    }
    this.bridges = [];

    for (const b of this.bonfires) {
      this.scene.remove(b.group);
    }
    this.bonfires = [];
    this.activeBonfire = null;

    for (const cb of this.campBonfires) {
      this.scene.remove(cb.group);
      cb.dispose();
    }
    this.campBonfires = [];

    for (const c of this.chests) {
      this.scene.remove(c.group);
      c.dispose();
    }
    this.chests = [];

    for (const d of this.deadBodies) {
      this.scene.remove(d.group);
      d.dispose();
    }
    this.deadBodies = [];

    for (const lp of this.lanternPosts) {
      this.scene.remove(lp.group);
      lp.dispose();
    }
    this.lanternPosts = [];

    for (const d of this.forkDividers) {
      this.scene.remove(d.group);
      d.dispose();
    }
    this.forkDividers = [];
    this.activeFork = null;
  }
}
