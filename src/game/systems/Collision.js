import { COLLISION } from '../config.js';

// Resolves solid circle-circle non-overlap between two dynamic entities.
// Guarantee: goblin and player meshes NEVER overlap positions.
export function resolveEntityPair(a, b, weightA = 0.5, weightB = 0.5, slideVec = null) {
  if (!a.alive || !b.alive) return false;

  let dx = b.x - a.x;
  let dz = b.z - a.z;
  let dist = Math.hypot(dx, dz);
  const minDist = a.radius + b.radius + COLLISION.minEntityGap;

  if (dist >= minDist) return false;

  if (dist < 0.0001) {
    // Deterministic fallback normal if spawned directly on top of each other
    dx = 0;
    dz = -1;
    dist = 1;
  }

  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;

  a.x -= nx * overlap * weightA;
  a.z -= nz * overlap * weightA;
  b.x += nx * overlap * weightB;
  b.z += nz * overlap * weightB;

  // If entity A is actively trying to walk straight into B, add a gentle tangential slide
  // so A glides around B's shoulder instead of deadlocking in place.
  if (slideVec && slideVec.mag > 0.08) {
    const dot = slideVec.x * nx + slideVec.z * nz;
    if (dot > 0.55) {
      const side = slideVec.x * -nz + slideVec.z * nx >= 0 ? 1 : -1;
      const slideAmt = Math.max(0.04, overlap * 0.85);
      a.x += -nz * side * slideAmt;
      a.z += nx * side * slideAmt;
    }
  }

  return true;
}

// Clamp to the forest trail (dense trees on both sides) and optional vertical limits,
// then push out of solid trail obstacles (trees, stones, bonfire).
export function resolveWorldBounds(entity, obstacles = [], halfWidth = 6.2, zMin = -Infinity, zMax = Infinity) {
  const halfW = halfWidth - entity.radius - 0.12;

  for (const obs of obstacles) {
    if (Math.abs(obs.z - entity.z) > 3) continue;
    const dx = entity.x - obs.x;
    const dz = entity.z - obs.z;
    const dist = Math.hypot(dx, dz);
    const minDist = entity.radius + obs.radius;
    if (dist < minDist) {
      if (dist < 0.0001) {
        entity.z += minDist;
      } else {
        const push = minDist - dist;
        entity.x += (dx / dist) * push;
        entity.z += (dz / dist) * push;
      }
    }
  }

  if (entity.x < -halfW) entity.x = -halfW;
  if (entity.x > halfW) entity.x = halfW;
  if (entity.z < zMin) entity.z = zMin;
  if (entity.z > zMax) entity.z = zMax;
}
