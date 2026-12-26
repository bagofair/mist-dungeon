import { CHEST, GOBLIN, rollChestLoot, WORLD } from '../config.js';
import { Bonfire } from '../world/Bonfire.js';
import { CampBonfire } from '../world/CampBonfire.js';
import { Chest } from '../world/Chest.js';
import { Goblin } from '../entities/Goblin.js';

export class LevelDirector {
  constructor({ scene, world, textures, createGoblinHooks }) {
    this.scene = scene;
    this.world = world;
    this.textures = textures;
    this.createGoblinHooks = createGoblinHooks;

    this.enemies = [];
    this.goblinPool = [];
    this.bonfires = [];
    this.campBonfires = [];
    this.chests = [];
    this.activeBonfire = null;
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

  spawnEncounter(level, playerZ) {
    let enemyCount;
    if (level >= GOBLIN.latePackStartLevel) {
      enemyCount =
        GOBLIN.latePackMinEnemies +
        Math.floor(Math.random() * (GOBLIN.latePackMaxEnemies - GOBLIN.latePackMinEnemies + 1));
    } else if (level >= GOBLIN.largePackStartLevel) {
      enemyCount = 1 + Math.floor(Math.random() * GOBLIN.largePackMaxEnemies);
    } else {
      enemyCount = Math.random() < GOBLIN.doubleSpawnChance ? 2 : 1;
    }
    const baseZ = playerZ - WORLD.encounterSpawnAhead;
    const maxSpreadX = WORLD.halfWidth - 1.5;

    let coords;
    if (enemyCount === 1) {
      coords = [{ x: (Math.random() - 0.5) * 2 * maxSpreadX, z: baseZ }];
    } else if (enemyCount === 2) {
      coords = [
        { x: -1.4 - Math.random() * 1.1, z: baseZ },
        { x: 1.4 + Math.random() * 1.1, z: baseZ - 1.0 },
      ];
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

    for (const g of this.goblinPool) {
      g.alive = false;
      g.model.root.visible = false;
    }

    this.enemies = coords.map((pos, idx) => {
      const g = this.getOrCreateGoblin(idx);
      let variant = 'normal';
      if (level >= GOBLIN.archerStartLevel && Math.random() < GOBLIN.archerSpawnChance) {
        variant = 'archer';
      } else if (level >= GOBLIN.armoredStartLevel && Math.random() < GOBLIN.armoredSpawnChance) {
        variant = 'armored';
      } else if (level >= GOBLIN.redStartLevel && Math.random() < GOBLIN.redSpawnChance) {
        variant = 'red';
      }
      g.reset(pos.x, pos.z, variant);
      return g;
    });

    // If 5 or more enemies spawn at once, place a real wood & red-fire camp bonfire
    if (enemyCount >= 5) {
      const fireZ = baseZ - 0.65;
      this.world.clearArea(0, fireZ, 1.5);
      const campFire = new CampBonfire(this.textures, 0, fireZ);
      this.scene.add(campFire.group);
      this.campBonfires.push(campFire);
    }

    return enemyCount;
  }

  spawnBonfire(playerZ, hasWoundedMan) {
    const bonfireZ = playerZ - WORLD.bonfireAhead;
    this.world.clearArea(0, bonfireZ, 2.8);
    const bonfire = new Bonfire(this.textures, 0, bonfireZ, { hasWoundedMan });
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    this.activeBonfire = bonfire;
    return bonfire;
  }

  spawnReviveBonfire(x = 1.6, z = 1.2, hasWoundedMan = false) {
    this.world.clearArea(x, z, 2.2);
    const bonfire = new Bonfire(this.textures, x, z, { hasWoundedMan });
    bonfire.ignite();
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    return bonfire;
  }

  maybeSpawnChest(level, playerZ, targetZ, chance = CHEST.spawnChance) {
    if (level < CHEST.startLevel) return;
    if (Math.random() >= chance) return;

    const worldObs = this.world.getObstacles();
    const maxX = WORLD.halfWidth - CHEST.radius - 0.45;

    const isClearSpot = (cx, cz, ignoreObs = null) => {
      if (
        worldObs.some(
          (obs) => obs !== ignoreObs && Math.hypot(obs.x - cx, obs.z - cz) < obs.radius + CHEST.radius + 0.45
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

    const varieties = ['tree', 'rock', 'lantern_pole'].sort(() => Math.random() - 0.5);

    for (const variety of varieties) {
      if (variety === 'tree' || variety === 'rock') {
        const candidates = pickLandmarkSpots(variety);
        for (const landmark of candidates) {
          const nudgeX =
            variety === 'tree' ? (landmark.x >= 0 ? -0.22 : 0.22) : (Math.random() - 0.5) * 0.28;
          const cx = Math.max(-maxX, Math.min(maxX, landmark.x + nudgeX));
          const cz = landmark.z + landmark.radius + CHEST.radius + 0.14;
          if (!isClearSpot(cx, cz, landmark)) continue;

          const loot = rollChestLoot(level);
          const chest = new Chest(this.textures, cx, cz, loot, variety);
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      } else {
        // Wooden lantern pole with chest underneath
        for (let attempt = 0; attempt < 12; attempt++) {
          const cx = (Math.random() - 0.5) * 2 * (maxX - 0.3);
          const cz = targetZ + (Math.random() - 0.5) * 10;
          if (cz > playerZ - 12) continue;
          if (!isClearSpot(cx, cz)) continue;

          const loot = rollChestLoot(level);
          const chest = new Chest(this.textures, cx, cz, loot, 'lantern_pole');
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      }
    }
  }

  getObstacles() {
    const worldObs = this.world.getObstacles();
    if (this.bonfires.length === 0 && this.campBonfires.length === 0 && this.chests.length === 0) {
      return worldObs;
    }
    return [...worldObs, ...this.bonfires, ...this.campBonfires, ...this.chests];
  }

  updateVisuals(dt, elapsed) {
    for (const b of this.bonfires) b.update(elapsed);
    for (const cb of this.campBonfires) cb.update(elapsed);
    if (dt !== null) {
      for (const c of this.chests) c.update(dt, elapsed);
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
  }

  clearAll() {
    for (const g of this.goblinPool) {
      g.alive = false;
      g.model.root.visible = false;
    }
    this.enemies = [];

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
  }
}
