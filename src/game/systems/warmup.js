import * as THREE from 'three';
import { createGoblinModel, createArmoredGoblinModel, createArcherGoblinModel } from '../models/goblinModel.js';
import { createEliteArmoredGoblinModel } from '../models/eliteArmoredGoblinModel.js';
import { createTrollModel } from '../models/trollModel.js';
import { createFilikModel } from '../models/filikModel.js';
import { createOriannaModel } from '../models/oriannaModel.js';
import { createWoundedManModel } from '../models/woundedManModel.js';
import { createDeadScoutModel } from '../models/deadScoutModel.js';
import { createDeadSoldierModel } from '../models/deadSoldierModel.js';
import { createBridgeModel } from '../models/bridgeModel.js';
import { createCastleForkModel } from '../models/castleForkModel.js';
import { createCastleGateModel } from '../models/castleGateModel.js';
import { createCastleInteriorModel } from '../models/castleInteriorModel.js';
import { createCastleTownChunkModel } from '../models/castleTownModel.js';
import { createCityForkModel } from '../models/cityForkModel.js';
import { createCityWallModel } from '../models/cityWallModel.js';
import { Bonfire } from '../world/Bonfire.js';
import { CampBonfire } from '../world/CampBonfire.js';
import { Chest } from '../world/Chest.js';
import { LanternPost } from '../world/LanternPost.js';
import { createStylizedFire } from '../world/fireEffect.js';

/**
 * Pre-renders every object type, prop, enemy, NPC, and biome/landmark model once during
 * the loading screen so shaders (main + shadow passes), textures, and GPU buffers are
 * already compiled and uploaded before the player ever encounters them.
 */
export async function prewarmSceneAssets({ renderer, scene, camera, textures, world }) {
  const warmupGroup = new THREE.Group();
  const cleanup = [];

  const disableCulling = (obj) => {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh || child.isPoints || child.isLine) {
        child.frustumCulled = false;
      }
    });
  };

  const addSafe = (label, buildFn) => {
    try {
      const built = buildFn();
      if (!built) return;
      const obj = built.root || built.group || built;
      if (obj && obj.isObject3D) {
        obj.position.set(0, -100, 0);
        obj.scale.setScalar(0.01);
        disableCulling(obj);
        warmupGroup.add(obj);
      }
      if (typeof built.dispose === 'function') {
        cleanup.push(() => {
          try {
            built.dispose();
          } catch {
            // ignore warmup dispose issues
          }
        });
      }
    } catch {
      // Never block game startup if a single optional model fails to warm up
    }
  };

  // Forest shared materials, instanced trees/rocks, grass shader, town transition floor
  addSafe('forestShared', () => world?.createWarmupGroup?.());

  // Enemies
  addSafe('goblin', () => createGoblinModel(textures));
  addSafe('goblinRed', () => createGoblinModel(textures, { variant: 'red' }));
  addSafe('goblinArmored', () => createArmoredGoblinModel(textures));
  addSafe('goblinArcher', () => createArcherGoblinModel(textures));
  addSafe('goblinElite', () => createEliteArmoredGoblinModel(textures));
  addSafe('troll', () => createTrollModel(textures));

  // NPCs & fallen soldiers/scouts
  addSafe('filik', () => createFilikModel(textures));
  addSafe('orianna', () => createOriannaModel(textures));
  addSafe('woundedMan', () => createWoundedManModel(textures));
  addSafe('deadScout', () => createDeadScoutModel(textures, 0));
  addSafe('deadSoldier', () => createDeadSoldierModel(textures, 0));

  // World props
  addSafe('bonfire', () => new Bonfire(textures, 0, -100));
  addSafe('campBonfire', () => new CampBonfire(textures, 0, -100));
  addSafe('chestTree', () => new Chest(textures, 0, -100, null, 'tree'));
  addSafe('chestRock', () => new Chest(textures, 0, -100, null, 'rock'));
  addSafe('chestLantern', () => new Chest(textures, 0, -100, null, 'lantern_pole'));
  addSafe('lanternPost', () => new LanternPost(textures, 0, -100));
  addSafe('fire', () => createStylizedFire());

  // Biome chunks & landmarks
  addSafe('castleTown', () => createCastleTownChunkModel(textures, { variant: 'full' }));
  addSafe('castleInterior', () => createCastleInteriorModel(textures, { chunkIndex: 0 }));
  addSafe('bridge', () => createBridgeModel(textures));
  addSafe('castleGate', () => createCastleGateModel(textures));
  addSafe('castleFork', () => createCastleForkModel(textures));
  addSafe('cityFork', () => createCityForkModel(textures));
  addSafe('cityWall', () => createCityWallModel(textures));

  scene.add(warmupGroup);

  try {
    // 1. Compile all GLSL programs (asynchronously where supported)
    if (typeof renderer.compileAsync === 'function') {
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        renderer.compile(scene, camera);
      }
    } else {
      renderer.compile(scene, camera);
    }

    // 2. Force one actual draw pass (main + shadow depth) to upload textures, VAOs, and driver state
    renderer.render(scene, camera);
  } finally {
    scene.remove(warmupGroup);
    for (const fn of cleanup) fn();
    // 3. Render a clean initial frame before revealing the title screen
    renderer.render(scene, camera);
  }
}
