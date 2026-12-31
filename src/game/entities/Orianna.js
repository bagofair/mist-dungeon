import { Entity, lerpAngle } from './Entity.js';
import { animateOrianna, createOriannaModel } from '../models/oriannaModel.js';

export const OriannaState = {
  IDLE: 'idle',
  FOLLOW: 'follow',
  BACK_OUT: 'back_out',
  CAST: 'cast',
  RETURN: 'return',
  HOLD: 'hold',
};

// Mirrors Filik's companion tuning on the back-right (+X) side of the Captain.
const ORIANNA_CFG = {
  radius: 0.44,
  followOffsetX: 0.95, // opposite Filik's -0.95 (back-right)
  followOffsetZ: 1.55, // behind player (+Z is south/behind on the trail)
  followStopDist: 0.35,
  followRunDist: 3.1,
  paceRunThreshold: 3.4,
  paceWalkThreshold: 2.8,
  walkSpeed: 3.2,
  runSpeed: 5.5,
  retreatSpeed: 4.1,
  turnLerp: 10,
  safeDistance: 5.4, // backs out if an active enemy is closer than this
  holdBackOffsetZ: 3.1, // stays safely south/behind the Captain during combat
  castAnimFullCycle: 1 / 0.42, // matches oriannaModel.js cast levitation cycle (≈2.38s)
};

// Royal mage Orianna: stands beside the 8th fire (level 80), then joins as a floating support companion.
export class Orianna extends Entity {
  constructor(textures) {
    super({ id: 'orianna', x: 0, z: 0, radius: ORIANNA_CFG.radius, maxHp: 100 });
    this.model = createOriannaModel(textures);
    this.state = OriannaState.IDLE;
    this.animMode = 'idle';
    this.joined = false;

    this.baseFacing = Math.PI;
    this.turnTowardPlayer = true;
    this.turnRange = 6.5;

    this.wasInCombat = false;
    this.glidePhase = 0;
    this._isRunningPace = false;

    this.castTimer = 0;
    this.castDuration = 1.1;
  }

  setJoined(joined) {
    this.joined = Boolean(joined);
    if (this.joined) {
      this.state = OriannaState.FOLLOW;
      this.wasInCombat = false;
      this._isRunningPace = false;
    } else {
      this.state = OriannaState.IDLE;
      this.wasInCombat = false;
      this.vx = 0;
      this.vz = 0;
    }
  }

  triggerCast(duration = 1.1) {
    const dur = Math.max(0.25, duration);
    this.castDuration = dur;
    this.castTimer = dur;
    this.animMode = 'cast';
  }

  resetAt(x, z, facing = Math.PI) {
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.facing = facing;
    this.baseFacing = facing;
    this.alive = true;
    this.state = this.joined ? OriannaState.FOLLOW : OriannaState.IDLE;
    this.animMode = 'idle';
    this.wasInCombat = false;
    this.animTime = 0;
    this.glidePhase = 0;
    this._isRunningPace = false;
    this.castTimer = 0;
    this.castDuration = 1.1;
    if (this.model) {
      this.model.animTime = 0;
      animateOrianna(this.model, 'idle', 0);
    }
    this.syncTransform();
  }

  _getThreateningEnemies(enemies, player) {
    if (!enemies || !enemies.length || !player) return [];
    const threats = [];
    for (const enemy of enemies) {
      if (!enemy || !enemy.alive) continue;
      if (enemy.state && enemy.state !== 'idle' && enemy.state !== 'dead') {
        threats.push(enemy);
      } else {
        const d = Math.hypot(enemy.x - player.x, enemy.z - player.z);
        if (d <= 5.2) threats.push(enemy);
      }
    }
    return threats;
  }

  _findNearestThreat(threats) {
    let nearest = null;
    let bestDist = Infinity;
    for (const e of threats) {
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }
    return { enemy: nearest, dist: bestDist };
  }

  _clampX(halfWidth) {
    const maxX = Math.max(1.2, halfWidth - this.radius - 0.5);
    this.x = Math.max(-maxX, Math.min(maxX, this.x));
  }

  _moveToward(tx, tz, speed, dt, halfWidth) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      this.vx = 0;
      this.vz = 0;
      return 0;
    }
    const nx = dx / dist;
    const nz = dz / dist;
    const step = Math.min(dist, speed * dt);
    this.vx = nx * speed;
    this.vz = nz * speed;
    this.x += nx * step;
    this.z += nz * step;
    this._clampX(halfWidth);
    const desiredFacing = Math.atan2(nx, nz);
    this.facing = lerpAngle(this.facing, desiredFacing, ORIANNA_CFG.turnLerp * dt);
    return dist;
  }

  update(dt, player = null, enemies = [], _obstacles = [], halfWidth = 6.2) {
    if (!this.alive || !this.model) return;

    this.animTime += dt;

    // Active cast animation (slow jump-float levitation arc)
    if (this.castTimer > 0) {
      this.castTimer = Math.max(0, this.castTimer - dt);
      const progress = 1 - this.castTimer / Math.max(0.01, this.castDuration);
      const castT = progress * ORIANNA_CFG.castAnimFullCycle;
      this.state = OriannaState.CAST;
      this.animMode = 'cast';
      this.vx = 0;
      this.vz = 0;
      if (player) {
        const toPlayer = Math.atan2(player.x - this.x, player.z - this.z);
        this.facing = lerpAngle(this.facing, toPlayer, 5.5 * dt);
      }
      animateOrianna(this.model, 'cast', castT);
      this.syncTransform();
      return;
    }

    // NPC bonfire mode before joining at the 8th fire
    if (!this.joined) {
      this.state = OriannaState.IDLE;
      this.vx = 0;
      this.vz = 0;
      if (this.turnTowardPlayer && player) {
        const dx = player.x - this.x;
        const dz = player.z - this.z;
        const dist = Math.hypot(dx, dz);
        const targetFacing = dist <= this.turnRange ? Math.atan2(dx, dz) : this.baseFacing;
        this.facing = lerpAngle(this.facing, targetFacing, 2.2 * dt);
      }
      this.animMode = 'idle';
      animateOrianna(this.model, 'idle', this.animTime);
      this.syncTransform();
      return;
    }

    // Companion mode: hold in place if the player is dead
    if (!player || !player.alive) {
      this.state = OriannaState.HOLD;
      this.vx = 0;
      this.vz = 0;
      this.wasInCombat = false;
      this.animMode = 'idle';
      animateOrianna(this.model, 'idle', this.animTime);
      this.syncTransform();
      return;
    }

    const followX = Math.max(
      -halfWidth + 0.8,
      Math.min(halfWidth - 0.8, player.x + ORIANNA_CFG.followOffsetX)
    );
    const followZ = player.z + ORIANNA_CFG.followOffsetZ;

    const threats = this._getThreateningEnemies(enemies, player);

    // Combat: back out to a safe distance behind the Captain (like Filik, without attacking)
    if (threats.length > 0) {
      this.wasInCombat = true;
      const { enemy: nearest, dist: nearestDist } = this._findNearestThreat(threats);
      this.state = OriannaState.BACK_OUT;

      if (nearest && nearestDist < ORIANNA_CFG.safeDistance) {
        let ax = this.x - nearest.x;
        let az = this.z - nearest.z;
        const len = Math.hypot(ax, az) || 1;
        ax /= len;
        az /= len;
        // Bias toward staying behind (+Z) the Captain and away from trail walls
        az += 0.45;
        if (Math.abs(this.x) > halfWidth - 1.4) {
          ax -= Math.sign(this.x) * 0.85;
        }
        const norm = Math.hypot(ax, az) || 1;
        this._moveToward(
          this.x + ax / norm,
          this.z + az / norm,
          ORIANNA_CFG.retreatSpeed,
          dt,
          halfWidth
        );
        this.glidePhase = (this.glidePhase + dt * 5.8) % (Math.PI * 2);
        this.animMode = 'run';
        animateOrianna(this.model, 'run', this.animTime, this.glidePhase);
        this.syncTransform();
        return;
      }

      // Safely past threat range: drift to a calm support spot behind & right of the Captain
      const safeX = Math.max(
        -halfWidth + 0.9,
        Math.min(halfWidth - 0.9, player.x + ORIANNA_CFG.followOffsetX)
      );
      const safeZ = player.z + ORIANNA_CFG.holdBackOffsetZ;
      const safeDist = Math.hypot(safeX - this.x, safeZ - this.z);
      if (safeDist > 0.45) {
        this._moveToward(safeX, safeZ, ORIANNA_CFG.walkSpeed, dt, halfWidth);
        this.glidePhase = (this.glidePhase + dt * 4.2) % (Math.PI * 2);
        this.animMode = 'walk';
        animateOrianna(this.model, 'walk', this.animTime, this.glidePhase);
      } else {
        this.vx = 0;
        this.vz = 0;
        const lookTarget = nearest || player;
        const toTarget = Math.atan2(lookTarget.x - this.x, lookTarget.z - this.z);
        this.facing = lerpAngle(this.facing, toTarget, 5.0 * dt);
        this.animMode = 'idle';
        animateOrianna(this.model, 'idle', this.animTime);
      }
      this.syncTransform();
      return;
    }

    // Leaving combat: glide back smoothly behind the Captain on the right
    if (this.wasInCombat) {
      this.wasInCombat = false;
      this.state = OriannaState.RETURN;
      this._isRunningPace = true;
    }

    if (this.state === OriannaState.RETURN) {
      const dist = Math.hypot(followX - this.x, followZ - this.z);
      if (dist <= ORIANNA_CFG.followStopDist) {
        this.state = OriannaState.FOLLOW;
        const playerSpeed = Math.hypot(player.vx || 0, player.vz || 0);
        if (playerSpeed <= 0.25) {
          this._isRunningPace = false;
          this.vx = 0;
          this.vz = 0;
          this.facing = lerpAngle(this.facing, player.facing, 6 * dt);
          this.animMode = 'idle';
          animateOrianna(this.model, 'idle', this.animTime);
          this.syncTransform();
          return;
        }
      } else {
        this._moveToward(followX, followZ, ORIANNA_CFG.runSpeed, dt, halfWidth);
        this.glidePhase = (this.glidePhase + dt * 6.4) % (Math.PI * 2);
        this.animMode = 'run';
        animateOrianna(this.model, 'run', this.animTime, this.glidePhase);
        this.syncTransform();
        return;
      }
    }

    // Default: FOLLOW behind & to the right of the Captain, smoothly matching pace
    this.state = OriannaState.FOLLOW;
    const dist = Math.hypot(followX - this.x, followZ - this.z);
    const playerSpeed = Math.hypot(player.vx || 0, player.vz || 0);
    const playerMoving = playerSpeed > 0.25;
    const stopDist = this.animMode === 'idle' ? ORIANNA_CFG.followStopDist + 0.18 : ORIANNA_CFG.followStopDist;

    if (!playerMoving && dist <= stopDist) {
      this._isRunningPace = false;
      this.vx = 0;
      this.vz = 0;
      this.facing = lerpAngle(this.facing, player.facing, 4.5 * dt);
      this.animMode = 'idle';
      animateOrianna(this.model, 'idle', this.animTime);
      this.syncTransform();
      return;
    }

    if (dist >= ORIANNA_CFG.followRunDist || playerSpeed >= ORIANNA_CFG.paceRunThreshold) {
      this._isRunningPace = true;
    } else if (dist < ORIANNA_CFG.followRunDist - 0.5 && playerSpeed < ORIANNA_CFG.paceWalkThreshold) {
      this._isRunningPace = false;
    }

    if (playerMoving) {
      const catchUp = dist > 0.12 ? Math.min(2.6, dist * 1.45) : 0;
      const maxSpeed = this._isRunningPace ? ORIANNA_CFG.runSpeed * 1.25 : ORIANNA_CFG.walkSpeed;
      const targetSpeed = Math.min(maxSpeed, Math.max(0.8, playerSpeed + catchUp));
      if (dist > 0.08) {
        const prevFacing = this.facing;
        this._moveToward(followX, followZ, targetSpeed, dt, halfWidth);
        if (dist < 0.35) {
          this.facing = lerpAngle(prevFacing, player.facing, ORIANNA_CFG.turnLerp * dt);
        }
      } else {
        this.vx = player.vx;
        this.vz = player.vz;
        this.x += player.vx * dt;
        this.z += player.vz * dt;
        this._clampX(halfWidth);
        this.facing = lerpAngle(this.facing, player.facing, ORIANNA_CFG.turnLerp * dt);
      }
    } else {
      const targetSpeed = this._isRunningPace ? ORIANNA_CFG.runSpeed : ORIANNA_CFG.walkSpeed;
      this._moveToward(followX, followZ, targetSpeed, dt, halfWidth);
    }

    if (this._isRunningPace) {
      this.glidePhase = (this.glidePhase + dt * 6.4) % (Math.PI * 2);
      this.animMode = 'run';
      animateOrianna(this.model, 'run', this.animTime, this.glidePhase);
    } else {
      this.glidePhase = (this.glidePhase + dt * 4.2) % (Math.PI * 2);
      this.animMode = 'walk';
      animateOrianna(this.model, 'walk', this.animTime, this.glidePhase);
    }
    this.syncTransform();
  }

  dispose() {
    this.model = null;
  }
}

export default Orianna;
