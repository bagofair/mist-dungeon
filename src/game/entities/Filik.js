import { FILIK } from '../config.js';
import { Entity, lerpAngle } from './Entity.js';
import { animateFilik, createFilikModel } from '../models/filikModel.js';
import { hasLineOfSight } from '../systems/Collision.js';

export const FilikState = {
  FOLLOW: 'follow',
  ATTACK: 'attack',
  EVADE: 'evade',
  REPOSITION: 'reposition',
  CHEER: 'cheer',
  RETURN: 'return',
  HOLD: 'hold', // stays in place when player is dead
};

// Companion ranger/archer who joins the Captain after resting at the 5th bonfire.
export class Filik extends Entity {
  constructor(textures) {
    super({ id: 'filik', x: 0, z: 0, radius: FILIK.radius, maxHp: 100 });
    this.model = createFilikModel(textures);
    this.state = FilikState.FOLLOW;
    this.animMode = 'idle';
    this.target = null;

    this.wasInCombat = false;
    this.stateTimer = 0;
    this.attackTimer = 0;
    this.shotFiredInCycle = false;

    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDirX = 0;
    this.dodgeDirZ = 1;

    this.repositionTargetX = 0;
    this.repositionTargetZ = 0;
    this.repositionDuration = 0;

    this.stridePhase = 0;
    this._isRunningPace = false;

    this.onShootArrow = null;
  }

  resetAt(x, z, facing = Math.PI) {
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.facing = facing;
    this.alive = true;
    this.state = FilikState.FOLLOW;
    this.animMode = 'idle';
    this.target = null;
    this.wasInCombat = false;
    this.stateTimer = 0;
    this.attackTimer = 0;
    this.shotFiredInCycle = false;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.animTime = 0;
    this.stridePhase = 0;
    this._isRunningPace = false;
    this.syncTransform();
  }

  // Returns living enemies that are actively targeting/aggroed on the player.
  _getThreateningEnemies(enemies, player) {
    const threats = [];
    for (const enemy of enemies) {
      if (!enemy || !enemy.alive) continue;
      if (enemy.state && enemy.state !== 'idle' && enemy.state !== 'dead') {
        threats.push(enemy);
      } else {
        // Safety fallback if an enemy is very close to the player
        const d = Math.hypot(enemy.x - player.x, enemy.z - player.z);
        if (d <= 5.2) threats.push(enemy);
      }
    }
    return threats;
  }

  /**
   * Filik targeting priority:
   * 1. Only considers living enemies that are actively targeting the player.
   * 2. Strongly prefers enemies with clear line of sight from Filik.
   * 3. Scores closest threats to the player highest (protects the Captain).
   * 4. Gives bonus priority to ranged goblin archers and enemies currently winding up/attacking.
   * 5. Applies a small stickiness bonus to his current target to prevent jittering.
   */
  _pickTarget(threats, player, obstacles) {
    if (threats.length === 0) return null;

    let best = null;
    let bestScore = -Infinity;

    for (const e of threats) {
      const distToPlayer = Math.hypot(e.x - player.x, e.z - player.z);
      const distToFilik = Math.hypot(e.x - this.x, e.z - this.z);
      const losClear = hasLineOfSight(this.x, this.z, e.x, e.z, obstacles);

      let score = 0;
      score += losClear ? 4.5 : -3.0;
      score += Math.max(0, 10 - distToPlayer) * 1.15;
      score += e.variant === 'archer' ? 2.2 : 0;
      if (e.isAttacking?.() || e.state === 'windup' || e.state === 'archer_windup') {
        score += 1.6;
      }
      if (distToFilik > FILIK.arrowMaxDist * 0.85) {
        score -= 4.0;
      } else if (distToFilik >= FILIK.preferredRangeMin && distToFilik <= FILIK.preferredRangeMax) {
        score += 1.0;
      }
      if (e === this.target) {
        score += 1.4;
      }

      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }

    return best;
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

  _pickRepositionPoint(target, player, halfWidth) {
    const baseAngle = Math.atan2(this.x - target.x, this.z - target.z);
    const side = Math.random() < 0.5 ? -1 : 1;
    const angle = baseAngle + side * (0.55 + Math.random() * 0.55);
    const dist =
      FILIK.preferredRangeMin +
      0.5 +
      Math.random() * (FILIK.preferredRangeMax - FILIK.preferredRangeMin - 1.2);

    const maxX = Math.max(1.2, halfWidth - this.radius - 0.6);
    let rx = target.x + Math.sin(angle) * dist;
    let rz = target.z + Math.cos(angle) * dist;

    // Keep Filik generally behind/flanking near the player so he stays on screen
    rx = Math.max(-maxX, Math.min(maxX, rx));
    rz = Math.max(player.z - 2.2, Math.min(player.z + 4.8, rz));

    this.repositionTargetX = rx;
    this.repositionTargetZ = rz;
    this.repositionDuration =
      FILIK.repositionDurationMin +
      Math.random() * (FILIK.repositionDurationMax - FILIK.repositionDurationMin);
  }

  _moveToward(tx, tz, speed, dt) {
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
    const desiredFacing = Math.atan2(nx, nz);
    this.facing = lerpAngle(this.facing, desiredFacing, FILIK.turnLerp * dt);
    return dist;
  }

  _enterCombatState(nextState) {
    this.state = nextState;
    this.stateTimer = 0;
    if (nextState === FilikState.ATTACK) {
      this.attackTimer = 0;
      this.shotFiredInCycle = false;
    }
  }

  update(dt, player, enemies, obstacles = [], halfWidth = 6.2) {
    if (!this.alive || !this.model) return;

    this.animTime += dt;
    if (this.dodgeCooldown > 0) {
      this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    }

    // If the player is dead, stay in place and stop attacking immediately.
    if (!player || !player.alive) {
      this.state = FilikState.HOLD;
      this.target = null;
      this.vx = 0;
      this.vz = 0;
      this.wasInCombat = false;
      this.attackTimer = 0;
      this.shotFiredInCycle = false;
      this.dodgeTimer = 0;
      this.animMode = 'idle';
      animateFilik(this.model, 'idle', this.animTime);
      return;
    }

    // Follow spot right behind the Captain (+Z is south/behind on the trail)
    const followX = Math.max(-halfWidth + 0.8, Math.min(halfWidth - 0.8, player.x + FILIK.followOffsetX));
    const followZ = player.z + FILIK.followOffsetZ;

    const threats = this._getThreateningEnemies(enemies, player);

    // Handle active dodge hop first
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      this.x += this.dodgeDirX * FILIK.dodgeSpeed * dt;
      this.z += this.dodgeDirZ * FILIK.dodgeSpeed * dt;
      this.facing = lerpAngle(
        this.facing,
        Math.atan2(this.dodgeDirX, this.dodgeDirZ),
        FILIK.turnLerp * dt
      );
      this.animMode = 'dodge';
      animateFilik(this.model, 'dodge', this.animTime);
      return;
    }

    if (threats.length > 0) {
      // Combat mode
      this.wasInCombat = true;
      this.target = this._pickTarget(threats, player, obstacles);
      const { enemy: nearest, dist: nearestDist } = this._findNearestThreat(threats);

      // If an enemy is dangerously close, dodge away!
      if (nearest && nearestDist < FILIK.dodgeTriggerDistance && this.dodgeCooldown <= 0) {
        let ax = this.x - nearest.x;
        let az = this.z - nearest.z;
        const len = Math.hypot(ax, az) || 1;
        ax /= len;
        az /= len;
        // Gently bias away from trail walls so he doesn't hop into trees
        if (this.x > halfWidth - 1.5 && ax > 0) ax = -Math.abs(ax);
        if (this.x < -halfWidth + 1.5 && ax < 0) ax = Math.abs(ax);
        const norm = Math.hypot(ax, az) || 1;
        this.dodgeDirX = ax / norm;
        this.dodgeDirZ = az / norm;
        this.dodgeTimer = FILIK.dodgeDuration;
        this.dodgeCooldown = FILIK.dodgeCooldown;
        this._enterCombatState(FilikState.EVADE);
        this.animMode = 'dodge';
        animateFilik(this.model, 'dodge', this.animTime);
        return;
      }

      // Transition into evade if an enemy gets inside Filik's comfort zone (unless just mid-release)
      if (
        nearest &&
        nearestDist < FILIK.evadeDistance &&
        this.state !== FilikState.EVADE
      ) {
        this._enterCombatState(FilikState.EVADE);
      } else if (
        this.state !== FilikState.ATTACK &&
        this.state !== FilikState.EVADE &&
        this.state !== FilikState.REPOSITION
      ) {
        this._enterCombatState(FilikState.ATTACK);
      }

      if (this.state === FilikState.EVADE) {
        if (!nearest || nearestDist >= FILIK.preferredRangeMin + 0.55) {
          this._enterCombatState(FilikState.ATTACK);
        } else {
          let ax = this.x - nearest.x;
          let az = this.z - nearest.z;
          const len = Math.hypot(ax, az) || 1;
          ax /= len;
          az /= len;
          // Bias toward staying south/behind the player when evading
          az += 0.35;
          if (Math.abs(this.x) > halfWidth - 1.4) {
            ax -= Math.sign(this.x) * 0.85;
          }
          const norm = Math.hypot(ax, az) || 1;
          this._moveToward(this.x + ax / norm, this.z + az / norm, FILIK.walkSpeed * 1.15, dt);
          this.animMode = 'walk';
          animateFilik(this.model, 'walk', this.animTime);
          return;
        }
      }

      if (this.state === FilikState.REPOSITION) {
        this.stateTimer += dt;
        const distLeft = this._moveToward(
          this.repositionTargetX,
          this.repositionTargetZ,
          FILIK.repositionWalkSpeed,
          dt
        );
        if (distLeft <= 0.25 || this.stateTimer >= this.repositionDuration) {
          this._enterCombatState(FilikState.ATTACK);
        } else {
          this.animMode = 'walk';
          animateFilik(this.model, 'walk', this.animTime);
          return;
        }
      }

      if (this.state === FilikState.ATTACK && this.target) {
        const dx = this.target.x - this.x;
        const dz = this.target.z - this.z;
        const dist = Math.hypot(dx, dz);

        // If target is too far away, walk closer before drawing
        if (dist > FILIK.preferredRangeMax + 1.4) {
          this._moveToward(this.target.x, this.target.z, FILIK.walkSpeed, dt);
          this.animMode = 'walk';
          animateFilik(this.model, 'walk', this.animTime);
          return;
        }

        // Aim toward target and advance bow draw/release cycle
        const desiredFacing = Math.atan2(dx, dz);
        this.facing = lerpAngle(this.facing, desiredFacing, FILIK.turnLerp * dt);

        this.attackTimer += dt * FILIK.attackCycleSpeed;
        const cycle = (this.attackTimer % FILIK.attackAnimDuration) / FILIK.attackAnimDuration;

        if (!this.shotFiredInCycle && cycle >= FILIK.attackReleaseCycle) {
          this.shotFiredInCycle = true;
          this.onShootArrow?.(this, Math.atan2(dx, dz));
        }

        if (this.attackTimer >= FILIK.attackAnimDuration) {
          this.attackTimer = 0;
          this.shotFiredInCycle = false;
          // Sometimes switch position by walking between shots
          if (Math.random() < FILIK.repositionChance) {
            this._pickRepositionPoint(this.target, player, halfWidth);
            this._enterCombatState(FilikState.REPOSITION);
          }
        }

        this.vx = 0;
        this.vz = 0;
        this.animMode = 'attack';
        animateFilik(this.model, 'attack', this.attackTimer);
        return;
      }
    }

    // No active threats targeting player
    this.target = null;

    if (this.wasInCombat) {
      this.wasInCombat = false;
      this.state = FilikState.RETURN;
      this.stateTimer = 0;
      this._isRunningPace = true;
    }

    if (this.state === FilikState.CHEER) {
      this.stateTimer += dt;
      this.vx = 0;
      this.vz = 0;
      this.animMode = 'cheer';
      // Face toward the Captain while cheering
      const toPlayer = Math.atan2(player.x - this.x, player.z - this.z);
      this.facing = lerpAngle(this.facing, toPlayer, 6 * dt);
      animateFilik(this.model, 'cheer', this.stateTimer);
      if (this.stateTimer >= FILIK.cheerDuration) {
        this.state = FilikState.RETURN;
        this.stateTimer = 0;
        this._isRunningPace = true;
      }
      return;
    }

    if (this.state === FilikState.RETURN) {
      const dist = Math.hypot(followX - this.x, followZ - this.z);
      if (dist <= FILIK.followStopDist) {
        this.state = FilikState.FOLLOW;
        const playerSpeed = Math.hypot(player.vx || 0, player.vz || 0);
        if (playerSpeed <= 0.25) {
          this._isRunningPace = false;
          this.vx = 0;
          this.vz = 0;
          this.facing = lerpAngle(this.facing, player.facing, 6 * dt);
          this.animMode = 'idle';
          animateFilik(this.model, 'idle', this.animTime);
          return;
        }
      } else {
        this._moveToward(followX, followZ, FILIK.runSpeed, dt);
        this.stridePhase = (this.stridePhase + dt * 11.2) % (Math.PI * 2);
        this.animMode = 'run';
        animateFilik(this.model, 'run', this.animTime, this.stridePhase);
        return;
      }
    }

    // Default: FOLLOW behind player, matching the player's pace smoothly without idle snapping
    this.state = FilikState.FOLLOW;
    const dist = Math.hypot(followX - this.x, followZ - this.z);
    const playerSpeed = Math.hypot(player.vx || 0, player.vz || 0);
    const playerMoving = playerSpeed > 0.25;
    const stopDist = this.animMode === 'idle' ? FILIK.followStopDist + 0.18 : FILIK.followStopDist;

    if (!playerMoving && dist <= stopDist) {
      this._isRunningPace = false;
      this.vx = 0;
      this.vz = 0;
      this.facing = lerpAngle(this.facing, player.facing, 4.5 * dt);
      this.animMode = 'idle';
      animateFilik(this.model, 'idle', this.animTime);
      return;
    }

    if (dist >= FILIK.followRunDist || playerSpeed >= FILIK.paceRunThreshold) {
      this._isRunningPace = true;
    } else if (dist < FILIK.followRunDist - 0.5 && playerSpeed < FILIK.paceWalkThreshold) {
      this._isRunningPace = false;
    }

    if (playerMoving) {
      // Smooth proportional catch-up: equals playerSpeed at the follow spot, gently speeds up when lagging
      const catchUp = dist > 0.12 ? Math.min(2.6, dist * 1.45) : 0;
      const maxSpeed = this._isRunningPace ? FILIK.runSpeed * 1.25 : FILIK.walkSpeed;
      const targetSpeed = Math.min(maxSpeed, Math.max(0.8, playerSpeed + catchUp));
      if (dist > 0.08) {
        const prevFacing = this.facing;
        this._moveToward(followX, followZ, targetSpeed, dt);
        // Prevent facing jitter when right beside the follow spot
        if (dist < 0.35) {
          this.facing = lerpAngle(prevFacing, player.facing, FILIK.turnLerp * dt);
        }
      } else {
        this.vx = player.vx;
        this.vz = player.vz;
        this.x += player.vx * dt;
        this.z += player.vz * dt;
        this.facing = lerpAngle(this.facing, player.facing, FILIK.turnLerp * dt);
      }
    } else {
      const targetSpeed = this._isRunningPace ? FILIK.runSpeed : FILIK.walkSpeed;
      this._moveToward(followX, followZ, targetSpeed, dt);
    }

    if (this._isRunningPace) {
      this.stridePhase = (this.stridePhase + dt * 11.2) % (Math.PI * 2);
      this.animMode = 'run';
      animateFilik(this.model, 'run', this.animTime, this.stridePhase);
    } else {
      this.stridePhase = (this.stridePhase + dt * 6.4) % (Math.PI * 2);
      this.animMode = 'walk';
      animateFilik(this.model, 'walk', this.animTime, this.stridePhase);
    }
  }

  dispose() {
    this.model = null;
  }
}
