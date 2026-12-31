import * as THREE from 'three';

const _pooledLights = new Set();
const _worldPos = new THREE.Vector3();

/**
 * Lightweight stand-in for THREE.PointLight that keeps full Three.js Object3D
 * transform/hierarchy behavior (.position, .visible, .color, .intensity, .distance, .decay)
 * without changing scene NUM_POINT_LIGHTS or triggering mid-game shader recompilations.
 */
export class PooledPointLight extends THREE.Object3D {
  constructor(color = 0xffffff, intensity = 1, distance = 0, decay = 2) {
    super();
    this.isPooledPointLight = true;
    this.color = color instanceof THREE.Color ? color.clone() : new THREE.Color(color);
    this.intensity = intensity;
    this.distance = distance;
    this.decay = decay;
    this._poolWorldPos = new THREE.Vector3();
    _pooledLights.add(this);
  }

  dispose() {
    _pooledLights.delete(this);
  }
}

export function createPooledPointLight(color = 0xffffff, intensity = 1, distance = 0, decay = 2) {
  return new PooledPointLight(color, intensity, distance, decay);
}

/**
 * Returns true if `obj` is actively attached under `scene` and all ancestors are visible.
 */
function isActiveInScene(obj, scene) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === scene) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Manages a fixed pool of real THREE.PointLight instances permanently attached to the scene.
 * Keeping the real light count strictly constant eliminates Three.js shader recompilations
 * whenever props (bonfires, campfires, chests, lantern posts, bodies, NPCs) spawn or despawn.
 */
export class PointLightPool {
  constructor(scene, poolSize = 8) {
    this.scene = scene;
    this.poolSize = poolSize;
    this.lights = [];
    this._candidates = [];

    for (let i = 0; i < poolSize; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 1, 2);
      light.visible = true;
      light.castShadow = false;
      this.scene.add(light);
      this.lights.push(light);
    }
  }

  update(focusPos) {
    const fx = focusPos ? focusPos.x : 0;
    const fz = focusPos ? focusPos.z : 0;
    const candidates = this._candidates;
    candidates.length = 0;

    for (const v of _pooledLights) {
      if (v.intensity <= 0.001) continue;
      if (!isActiveInScene(v, this.scene)) continue;
      v.getWorldPosition(_worldPos);
      const dx = _worldPos.x - fx;
      const dz = _worldPos.z - fz;
      const distSq = dx * dx + dz * dz;
      // Only consider lights reasonably close to the active camera focus
      const maxRange = (v.distance > 0 ? v.distance : 16) + 18;
      if (distSq > maxRange * maxRange) continue;
      v._poolWorldPos.copy(_worldPos);
      v._poolScore = distSq;
      candidates.push(v);
    }

    if (candidates.length > 1) {
      candidates.sort((a, b) => a._poolScore - b._poolScore);
    }

    const activeCount = Math.min(this.poolSize, candidates.length);
    for (let i = 0; i < activeCount; i++) {
      const src = candidates[i];
      const dst = this.lights[i];
      dst.position.copy(src._poolWorldPos);
      dst.color.copy(src.color);
      dst.intensity = src.intensity;
      dst.distance = src.distance;
      dst.decay = src.decay;
    }

    for (let i = activeCount; i < this.poolSize; i++) {
      this.lights[i].intensity = 0;
    }
  }

  dispose() {
    for (const l of this.lights) {
      this.scene.remove(l);
      l.dispose();
    }
    this.lights.length = 0;
  }
}
