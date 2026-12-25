// Base entity shared by player and future roguelike enemies.
export class Entity {
  constructor({ id, x = 0, z = 0, radius = 0.45, maxHp = 100 }) {
    this.id = id;
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.radius = radius;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.facing = 0; // radians, 0 = +Z
    this.alive = true;
    this.hitFlashTimer = 0;
    this.animTime = 0;
    this.model = null;
  }

  get pos() {
    return { x: this.x, z: this.z };
  }

  applyKnockback(dx, dz, force) {
    const len = Math.hypot(dx, dz);
    if (len < 0.0001) return;
    this.knockX += (dx / len) * force;
    this.knockZ += (dz / len) * force;
  }

  damage(amount) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.13;
    if (this.hp <= 0) {
      this.alive = false;
      return true; // killed
    }
    return false;
  }

  updateFlash(dt) {
    if (!this.model) return;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const t = this.hitFlashTimer / 0.13;
      this.model.flashableMaterials.forEach((mat, i) => {
        const base = this.model.originalColors[i];
        mat.color.setRGB(
          base.r + (1.4 - base.r) * t * 0.75,
          base.g + (0.95 - base.g) * t * 0.5,
          base.b + (0.85 - base.b) * t * 0.45
        );
      });
    } else {
      this.model.flashableMaterials.forEach((mat, i) => {
        mat.color.copy(this.model.originalColors[i]);
      });
    }
  }

  syncTransform() {
    if (!this.model) return;
    this.model.root.position.set(this.x, 0, this.z);
    this.model.root.rotation.y = this.facing;
  }
}

export function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, alpha);
}
