import * as THREE from 'three';
import { CLASH, GOBLIN } from '../config.js';
import { Entity, lerpAngle } from './Entity.js';
import { createGoblinModel } from '../models/goblinModel.js';
import { hasLineOfSight } from '../systems/Collision.js';

const _projVec = new THREE.Vector3();

function isOutOfScreenBottom(x, z, player, camera) {
  if (camera && camera.projectionMatrix && camera.matrixWorldInverse) {
    _projVec.set(x, 0.85, z).project(camera);
    return _projVec.y < GOBLIN.archerOffScreenNdcY;
  }
  return z - player.z > GOBLIN.archerOffScreenFallbackZ;
}

export const GoblinState = {
  IDLE: 'idle',
  CHASE: 'chase',
  WINDUP: 'windup',
  STRIKE: 'strike',
  EVADE_JUMP: 'evade_jump',
  LEAP_WINDUP: 'leap_windup',
  LEAP_STRIKE: 'leap_strike',
  RECOVER: 'recover',
  STAGGER: 'stagger',
  STUNNED: 'stunned',
  ARCHER_WINDUP: 'archer_windup',
  ARCHER_STEP: 'archer_step',
  CHEER: 'cheer',
  DEAD: 'dead',
};

function randomAttackDelay() {
  return (
    GOBLIN.attackDelayMin +
    Math.random() * (GOBLIN.attackDelayMax - GOBLIN.attackDelayMin)
  );
}

function randomArcherDelay() {
  return (
    GOBLIN.archerActionDelayMin +
    Math.random() * (GOBLIN.archerActionDelayMax - GOBLIN.archerActionDelayMin)
  );
}

function randomArcherStepDuration() {
  return (
    GOBLIN.archerStepDurationMin +
    Math.random() * (GOBLIN.archerStepDurationMax - GOBLIN.archerStepDurationMin)
  );
}

function randomClashThreshold() {
  return Math.random() < 0.5 ? GOBLIN.clashStunMin : GOBLIN.clashStunMax;
}

export class Goblin extends Entity {
  constructor(textures, x = GOBLIN.spawnX, z = GOBLIN.spawnZ, id = 'goblin_1') {
    super({
      id,
      x,
      z,
      radius: GOBLIN.radius,
      maxHp: GOBLIN.maxHp,
    });

    this.model = createGoblinModel(textures);
    this.variant = 'normal';
    this.state = GoblinState.IDLE;
    this.stateTimer = 0;
    this.attackDelayTimer = randomAttackDelay() * 0.6;
    this.leapCooldown = 0.6;
    this.aggroed = false;
    this.hunting = false;
    this.strikeHitChecked = false;
    this.strikeClashed = false;
    this.strikeSide = 1;
    this.evadeDirX = 0;
    this.evadeDirZ = 1;
    this.stepDirX = 0;
    this.stepDirZ = 1;
    this.archerRepositioningToTop = false;
    this.cheerCooldown = 0;
    this.clashCount = 0;
    this.clashStunThreshold = randomClashThreshold();
    this.idleLookTimer = 1.6;
    this.idleTargetFacing = 0;
    this.facing = 0; // faces south (+Z) toward the player initially

    this.onAggro = null;
    this.onAttackHitFrame = null;
    this.onShootArrow = null;
  }

  reset(x = GOBLIN.spawnX, z = GOBLIN.spawnZ, variant = 'normal') {
    this.variant = variant;
    const isRed = variant === 'red';
    const isArmored = variant === 'armored';
    const isArcher = variant === 'archer';
    const isCrimson = isRed || isArmored;

    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.maxHp = isArmored
      ? GOBLIN.armoredMaxHp
      : isRed
        ? GOBLIN.redMaxHp
        : isArcher
          ? GOBLIN.archerMaxHp
          : GOBLIN.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.state = GoblinState.IDLE;
    this.stateTimer = 0;
    this.attackDelayTimer = isArcher ? randomArcherDelay() * 0.5 : randomAttackDelay() * 0.5;
    this.leapCooldown = 0.5;
    this.aggroed = false;
    this.hunting = false;
    this.archerRepositioningToTop = false;
    this.cheerCooldown = 0;
    this.strikeHitChecked = false;
    this.strikeClashed = false;
    this.clashCount = 0;
    this.clashStunThreshold = randomClashThreshold();
    this.hitFlashTimer = 0;
    this.facing = 0;
    this.shieldBlockTimer = 0;

    // Visual distinction: Red (unarmored crimson), Armored (armor + shield), Archer (bow + quiver)
    this.model.setArmored(isArmored);
    this.model.setArcher(isArcher);
    this.model.setArrowNocked(false, 0);
    this.model.root.scale.setScalar(isArmored ? 1.12 : isRed ? 1.06 : isArcher ? 0.96 : 1.0);
    this.model.originalColors[0].setHex(isCrimson ? 0xb8362a : isArcher ? 0x7d9e58 : 0xb6cc78);
    this.model.flashableMaterials[0].color.copy(this.model.originalColors[0]);

    this.model.body.rotation.set(0, 0, 0);
    this.model.body.position.set(0, 0, 0);
    this.model.leftLegPivot.rotation.set(0, 0, 0);
    this.model.rightLegPivot.rotation.set(0, 0, 0);
    this.model.leftArmPivot.rotation.set(0, 0, 0);
    this.model.weaponPivot.rotation.set(0, 0, 0);
    this.model.shadowDisc.position.set(0, 0.02, 0);
    this.model.shadowDisc.scale.set(1, 1, 1);
    this.model.eyeMat.color.setHex(isCrimson ? 0xff4524 : isArcher ? 0xd9ff42 : 0xffa62b);
    this.model.hpFill.scale.x = 1;
    this.model.hpBarGroup.visible = false;
    this.model.root.visible = true;
    this.syncTransform();
  }

  // Used by level encounters spawned off-screen above the player
  hunt() {
    if (!this.alive) return;
    this.aggroed = true;
    this.hunting = true;
    this.state = GoblinState.CHASE;
  }

  isAttacking() {
    return (
      this.alive &&
      (this.state === GoblinState.STRIKE || this.state === GoblinState.LEAP_STRIKE) &&
      !this.strikeClashed
    );
  }

  // Returns true if this clash pushed the goblin past its 2/3-clash stun threshold
  triggerClashRecoil(playerX, playerZ) {
    this.strikeClashed = true;
    this.strikeHitChecked = true;
    this.clashCount += 1;
    this.applyKnockback(this.x - playerX, this.z - playerZ, CLASH.recoilGoblin);

    if (this.clashCount >= this.clashStunThreshold) {
      this.clashCount = 0;
      this.clashStunThreshold = randomClashThreshold();
      this.state = GoblinState.STUNNED;
      this.stateTimer = GOBLIN.clashStunDuration;
      this.attackDelayTimer = randomAttackDelay() + 0.25;
      return true;
    }

    this.state = GoblinState.STAGGER;
    this.stateTimer = CLASH.recoilDuration;
    this.attackDelayTimer = randomAttackDelay();
    return false;
  }

  applyStun(duration = GOBLIN.clashStunDuration) {
    if (!this.alive) return false;
    this.strikeHitChecked = true;
    this.state = GoblinState.STUNNED;
    this.stateTimer = Math.max(this.stateTimer, duration);
    this.attackDelayTimer = randomAttackDelay() + 0.25;
    return true;
  }

  tryDeflect(attackerX, attackerZ) {
    if (this.variant !== 'armored' || !this.alive) return false;
    if (this.state === GoblinState.STUNNED) return false;
    if (Math.random() >= GOBLIN.armoredDeflectChance) return false;

    this.aggroed = true;
    this.strikeHitChecked = true;
    this.strikeClashed = true;
    this.state = GoblinState.STAGGER;
    this.stateTimer = CLASH.recoilDuration;
    this.attackDelayTimer = randomAttackDelay();
    this.facing = Math.atan2(attackerX - this.x, attackerZ - this.z);
    this.shieldBlockTimer = 0.28;
    return true;
  }

  damage(amount, isCrit = false) {
    const killed = super.damage(amount);
    this.model.setArrowNocked(false, 0);
    if (!this.alive) {
      this.state = GoblinState.DEAD;
      this.stateTimer = 0;
      this.model.hpBarGroup.visible = false;
    } else {
      // Aggro immediately if hit
      if (!this.aggroed) {
        this.aggroed = true;
        this.onAggro?.(this);
      }
      // Do not overwrite an active 1s STUNNED state; only crits interrupt melee attack commits
      const inAttackCommit =
        this.state === GoblinState.WINDUP ||
        this.state === GoblinState.STRIKE ||
        this.state === GoblinState.LEAP_WINDUP ||
        this.state === GoblinState.LEAP_STRIKE;
      if (this.state !== GoblinState.STUNNED && (!inAttackCommit || isCrit)) {
        this.state = GoblinState.STAGGER;
        this.stateTimer = GOBLIN.staggerDuration;
      }
    }
    this.model.hpFill.scale.x = Math.max(0.001, this.hp / this.maxHp);
    return killed;
  }

  update(dt, player, camera, obstacles = [], enemies = []) {
    this.animTime += dt;
    this.updateFlash(dt);

    // Billboard goblin mini HP bar toward camera
    if (this.model.hpBarGroup.visible && camera) {
      this.model.hpBarGroup.quaternion.copy(camera.quaternion);
    }

    if (!this.alive) {
      this._animateDeath(dt);
      this.syncTransform();
      return;
    }

    if (this.attackDelayTimer > 0) {
      this.attackDelayTimer = Math.max(0, this.attackDelayTimer - dt);
    }
    if (this.leapCooldown > 0) {
      this.leapCooldown = Math.max(0, this.leapCooldown - dt);
    }
    if (this.shieldBlockTimer > 0) {
      this.shieldBlockTimer = Math.max(0, this.shieldBlockTimer - dt);
    }
    if (this.cheerCooldown > 0) {
      this.cheerCooldown = Math.max(0, this.cheerCooldown - dt);
    }

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const angleToPlayer = Math.atan2(dx, dz);
    const dirX = dist > 0.0001 ? dx / dist : 0;
    const dirZ = dist > 0.0001 ? dz / dist : 1;

    this.vx = 0;
    this.vz = 0;

    if (!player.alive && this.state !== GoblinState.IDLE) {
      this.state = GoblinState.IDLE;
      this.aggroed = false;
      this.hunting = false;
      this.archerRepositioningToTop = false;
      this.model.setArrowNocked(false, 0);
    }

    switch (this.state) {
      case GoblinState.IDLE: {
        this.model.eyeMat.color.setHex(
          this.variant === 'red' || this.variant === 'armored'
            ? 0xff4524
            : this.variant === 'archer'
              ? 0xd9ff42
              : 0xffa62b
        );

        this.idleLookTimer -= dt;
        if (this.idleLookTimer <= 0) {
          this.idleLookTimer = 1.6 + Math.random() * 1.6;
          this.idleTargetFacing = (Math.random() - 0.5) * 1.4;
        }
        this.facing = lerpAngle(this.facing, this.idleTargetFacing, 2.5 * dt);

        const aggroDist =
          this.variant === 'archer' ? GOBLIN.archerAggroRadius : GOBLIN.aggroRadius;
        const playerPassedArcher =
          this.variant === 'archer' && player.z < this.z + 1.0;
        if (
          player.alive &&
          (playerPassedArcher ||
            (dist <= aggroDist &&
              hasLineOfSight(this.x, this.z, player.x, player.z, obstacles)))
        ) {
          this.aggroed = true;
          this.state = GoblinState.CHASE;
          this.onAggro?.(this);
        }
        this._animateIdle();
        break;
      }

      case GoblinState.CHASE: {
        this.model.eyeMat.color.setHex(
          this.variant === 'red' || this.variant === 'armored'
            ? 0xff3b24
            : this.variant === 'archer'
              ? 0xd9ff42
              : 0xff6b24
        );
        this.facing = lerpAngle(this.facing, angleToPlayer, 11 * dt);

        if (
          this.variant !== 'archer' &&
          !this.hunting &&
          dist > GOBLIN.leashRadius
        ) {
          this.aggroed = false;
          this.state = GoblinState.IDLE;
          break;
        }

        // Goblin Archer: organically get away from the player in any direction to shoot arrows;
        // only run to the top of the player (north / -Z) if left out of screen by the player running forward.
        if (this.variant === 'archer') {
          const topOffset = player.z - this.z; // > 0 means archer is above (north of) player
          if (isOutOfScreenBottom(this.x, this.z, player, camera)) {
            this.archerRepositioningToTop = true;
          }

          if (this.archerRepositioningToTop) {
            if (topOffset >= GOBLIN.archerMinTopOffset && dist <= GOBLIN.archerMaxRange) {
              this.archerRepositioningToTop = false;
            } else {
              let targetX = player.x;
              const targetZ = player.z - GOBLIN.archerPreferredOffset;

              // If overtaking the player from directly below, steer laterally so we flank cleanly around them
              if (topOffset < 1.5 && Math.abs(dx) < 1.8) {
                const flankSign = this.x < player.x ? -1 : this.x > player.x ? 1 : player.x >= 0 ? -1 : 1;
                targetX = player.x + flankSign * 2.4;
              }

              const toX = targetX - this.x;
              const toZ = targetZ - this.z;
              const toLen = Math.hypot(toX, toZ);
              if (toLen > 0.001) {
                const moveX = toX / toLen;
                const moveZ = toZ / toLen;
                this.vx = moveX * GOBLIN.archerChaseSpeed;
                this.vz = moveZ * GOBLIN.archerChaseSpeed;
                this.facing = lerpAngle(this.facing, Math.atan2(moveX, moveZ), 11 * dt);
                this._animateRun(1.0);
              } else {
                this._animateIdle();
              }
              break;
            }
          }

          if (dist > GOBLIN.archerMaxRange) {
            this.vx = dirX * GOBLIN.archerChaseSpeed;
            this.vz = dirZ * GOBLIN.archerChaseSpeed;
            this.facing = lerpAngle(this.facing, angleToPlayer, 11 * dt);
            this._animateRun(1.0);
            break;
          }

          if (this.attackDelayTimer <= 0) {
            const hasLos = hasLineOfSight(this.x, this.z, player.x, player.z, obstacles);
            const roll = Math.random();
            const pickSideways = () => {
              const sideSign = Math.random() < 0.5 ? 1 : -1;
              this.stepDirX = -dirZ * sideSign;
              this.stepDirZ = dirX * sideSign;
              this.state = GoblinState.ARCHER_STEP;
              this.stateTimer = randomArcherStepDuration();
            };
            const pickAwayOrganic = () => {
              // Retreat away from player in any direction with natural angular variation,
              // trying alternate angles if an obstacle blocks the immediate step.
              const baseAngle = Math.atan2(-dirX, -dirZ);
              const offsets = [
                (Math.random() - 0.5) * 1.1,
                0.85,
                -0.85,
                1.45,
                -1.45,
              ];
              let chosenX = -dirX;
              let chosenZ = -dirZ;
              for (const off of offsets) {
                const ang = baseAngle + off;
                const cx = Math.sin(ang);
                const cz = Math.cos(ang);
                if (hasLineOfSight(this.x, this.z, this.x + cx * 1.4, this.z + cz * 1.4, obstacles)) {
                  chosenX = cx;
                  chosenZ = cz;
                  break;
                }
              }
              this.stepDirX = chosenX;
              this.stepDirZ = chosenZ;
              this.state = GoblinState.ARCHER_STEP;
              this.stateTimer = randomArcherStepDuration();
            };

            if (!hasLos) {
              if (roll < 0.75) pickSideways();
              else pickAwayOrganic();
            } else if (dist < GOBLIN.archerMinRange) {
              if (roll < 0.65) pickAwayOrganic();
              else if (roll < 0.85) pickSideways();
              else {
                this.state = GoblinState.ARCHER_WINDUP;
                this.stateTimer = GOBLIN.archerWindupDuration;
                this.facing = angleToPlayer;
              }
            } else {
              if (roll < 0.75) {
                this.state = GoblinState.ARCHER_WINDUP;
                this.stateTimer = GOBLIN.archerWindupDuration;
                this.facing = angleToPlayer;
              } else {
                pickSideways();
              }
            }
          } else {
            this._animateIdle();
          }
          break;
        }

        // If at least 3 other enemies are already targeting the player, extra melee goblins
        // have a chance to stay back and cheer (3 little jumps) before resuming their attack.
        if (
          this.cheerCooldown <= 0 &&
          this.attackDelayTimer <= 0 &&
          dist >= GOBLIN.retreatDistance &&
          dist <= GOBLIN.cheerMaxDist &&
          enemies.length > GOBLIN.cheerMinOtherAttackers
        ) {
          let otherTargeting = 0;
          for (const other of enemies) {
            if (
              other !== this &&
              other.alive &&
              other.aggroed &&
              other.state !== GoblinState.CHEER &&
              other.state !== GoblinState.DEAD
            ) {
              otherTargeting += 1;
            }
          }
          if (otherTargeting >= GOBLIN.cheerMinOtherAttackers) {
            if (Math.random() < GOBLIN.cheerChance) {
              this.state = GoblinState.CHEER;
              this.stateTimer = GOBLIN.cheerDuration;
              this.cheerCooldown =
                GOBLIN.cheerCooldownMin +
                Math.random() * (GOBLIN.cheerCooldownMax - GOBLIN.cheerCooldownMin);
              this.facing = angleToPlayer;
              break;
            }
            this.cheerCooldown = 1.0;
          }
        }

        // Anti-overlap spacing + attack / Red Goblin evade jump (prioritized when close enough to attack)
        if (dist < GOBLIN.retreatDistance) {
          this.vx = -dirX * GOBLIN.moveSpeed * 0.72;
          this.vz = -dirZ * GOBLIN.moveSpeed * 0.72;
          this._animateRun(0.75);
        } else if (dist <= GOBLIN.attackRange) {
          if (this.attackDelayTimer <= 0) {
            // Red & Armored Goblins: prioritize attack or back/sideways dodge when close enough
            if (
              (this.variant === 'red' || this.variant === 'armored') &&
              Math.random() < GOBLIN.redEvadeChance
            ) {
              this.state = GoblinState.EVADE_JUMP;
              this.stateTimer = 0.28;
              const roll = Math.random();
              if (roll < 0.42) {
                // Jump backwards away from player
                this.evadeDirX = -dirX;
                this.evadeDirZ = -dirZ;
              } else {
                // Jump sideways left or right
                const sideSign = roll < 0.71 ? 1 : -1;
                this.evadeDirX = -dirZ * sideSign;
                this.evadeDirZ = dirX * sideSign;
              }
              this.facing = angleToPlayer;
              break;
            }

            this.state = GoblinState.WINDUP;
            this.stateTimer = GOBLIN.windupDuration;
            this.strikeHitChecked = false;
            this.strikeClashed = false;
            this.strikeSide = Math.random() < 0.5 ? 1 : -1;
            this.facing = angleToPlayer;
          } else {
            this._animateIdle();
          }
        } else if (
          (this.variant === 'red' || this.variant === 'armored') &&
          dist > GOBLIN.attackRange + 0.45 &&
          dist <= GOBLIN.redLeapMaxRange &&
          this.attackDelayTimer <= 0 &&
          this.leapCooldown <= 0
        ) {
          // Too far to attack, close enough to close in: probability to wind up & lunge
          this.leapCooldown = 1.25;
          if (Math.random() < GOBLIN.redLeapChance) {
            this.state = GoblinState.LEAP_WINDUP;
            this.stateTimer = 0.36;
            this.strikeHitChecked = false;
            this.strikeClashed = false;
            this.strikeSide = Math.random() < 0.5 ? 1 : -1;
            this.facing = angleToPlayer;
            break;
          }
          this.vx = dirX * GOBLIN.moveSpeed;
          this.vz = dirZ * GOBLIN.moveSpeed;
          this._animateRun(1);
        } else if (dist > GOBLIN.preferredStandoff) {
          const approachingSpeed = dist < GOBLIN.preferredStandoff + 0.4 ? 0.85 : 1;
          this.vx = dirX * GOBLIN.moveSpeed * approachingSpeed;
          this.vz = dirZ * GOBLIN.moveSpeed * approachingSpeed;
          this._animateRun(approachingSpeed);
        } else {
          // Holding standoff spacing waiting for randomized attack delay
          this._animateIdle();
        }
        break;
      }

      case GoblinState.EVADE_JUMP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / 0.28);
        this.vx = this.evadeDirX * 7.4;
        this.vz = this.evadeDirZ * 7.4;
        this.model.body.position.y = Math.sin(progress * Math.PI) * 0.48;
        this.model.body.rotation.x = -0.22;
        this.model.weaponPivot.rotation.x = -0.4;

        if (this.stateTimer <= 0) {
          this.model.body.position.y = 0;
          this.state = GoblinState.CHASE;
          this.attackDelayTimer = 0.35 + Math.random() * 0.4;
        }
        break;
      }

      case GoblinState.LEAP_WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / 0.36);
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.4), 2);
        // Facing stays locked during windup
        this.model.body.position.y = -0.14 * ease;
        this.model.body.rotation.x = 0.28 * ease;
        this.model.weaponPivot.rotation.x = -1.15 * ease;
        this.model.weaponPivot.rotation.y = -0.3 * this.strikeSide * ease;
        this.model.eyeMat.color.setHex(0xffdf7a);

        if (this.stateTimer <= 0) {
          this.state = GoblinState.LEAP_STRIKE;
          this.stateTimer = 0.32;
        }
        break;
      }

      case GoblinState.LEAP_STRIKE: {
        this.stateTimer -= dt;
        this.model.eyeMat.color.setHex(0xff2a1a);
        const progress = 1 - Math.max(0, this.stateTimer / 0.32);

        if (dist > GOBLIN.preferredStandoff * 0.94) {
          const fX = Math.sin(this.facing);
          const fZ = Math.cos(this.facing);
          this.vx = fX * 9.2;
          this.vz = fZ * 9.2;
        }

        this.model.body.position.y = Math.sin(progress * Math.PI) * 0.72;
        const chopEase = 1 - Math.pow(1 - progress, 2);
        this.model.weaponPivot.rotation.x = -1.15 + chopEase * 2.8;
        this.model.weaponPivot.rotation.y = (-0.3 + chopEase * 1.1) * this.strikeSide;
        this.model.body.rotation.x = 0.35 * Math.sin(progress * Math.PI);

        if (!this.strikeHitChecked && !this.strikeClashed && progress >= 0.6) {
          this.onAttackHitFrame?.(this);
          this.strikeHitChecked = true;
        }

        if (this.stateTimer <= 0) {
          this.model.body.position.y = 0;
          this.state = GoblinState.RECOVER;
          this.stateTimer = GOBLIN.recoverDuration;
          this.attackDelayTimer = randomAttackDelay();
        }
        break;
      }

      case GoblinState.WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / GOBLIN.windupDuration);
        const raiseEase = 1 - Math.pow(1 - Math.min(1, progress * 1.45), 2);
        const tremble = Math.sin(this.animTime * 42) * 0.045 * progress;

        // Facing is locked as soon as windup starts so dashes can evade cleanly

        // Cock upright cleaver back behind shoulder (-1.1 rad on X) with slight back-lean
        this.model.weaponPivot.rotation.x = -1.1 * raiseEase + tremble;
        this.model.weaponPivot.rotation.y = -0.35 * this.strikeSide * raiseEase;
        this.model.body.rotation.x = -0.22 * raiseEase;
        this.model.body.rotation.z = tremble * 0.6;
        this.model.eyeMat.color.setHex(progress > 0.7 ? 0xffdf7a : 0xff5a24);

        if (this.stateTimer <= 0) {
          this.model.body.rotation.z = 0;
          this.state = GoblinState.STRIKE;
          this.stateTimer = GOBLIN.strikeDuration;
        }
        break;
      }

      case GoblinState.STRIKE: {
        this.stateTimer -= dt;
        this.model.eyeMat.color.setHex(0xff3b24);
        const progress = 1 - Math.max(0, this.stateTimer / GOBLIN.strikeDuration);

        // Overhead-to-downward cleaver chop from the cocked -1.1 pose to +1.65
        const chopEase = 1 - Math.pow(1 - progress, 2);
        this.model.weaponPivot.rotation.x = -1.1 + chopEase * 2.75;
        this.model.weaponPivot.rotation.y = (-0.35 + chopEase * 1.15) * this.strikeSide;
        this.model.body.rotation.x = -0.22 + 0.52 * Math.sin(progress * Math.PI);

        // Slight lunge stopped cleanly short of overlapping player
        if (dist > GOBLIN.preferredStandoff * 0.96) {
          const fX = Math.sin(this.facing);
          const fZ = Math.cos(this.facing);
          this.vx = fX * 2.3;
          this.vz = fZ * 2.3;
        }

        if (!this.strikeHitChecked && !this.strikeClashed && progress >= 0.54) {
          this.onAttackHitFrame?.(this);
          this.strikeHitChecked = true;
        }

        if (this.stateTimer <= 0) {
          this.state = GoblinState.RECOVER;
          this.stateTimer = GOBLIN.recoverDuration;
          this.attackDelayTimer = randomAttackDelay();
        }
        break;
      }

      case GoblinState.RECOVER: {
        this.stateTimer -= dt;
        this.model.eyeMat.color.setHex(0xff8c2b);
        this.model.weaponPivot.rotation.x *= Math.exp(-9 * dt);
        this.model.weaponPivot.rotation.y *= Math.exp(-9 * dt);
        this.model.body.rotation.x *= Math.exp(-9 * dt);
        this.model.body.position.y *= Math.exp(-9 * dt);

        if (dist < GOBLIN.retreatDistance) {
          this.vx = -dirX * GOBLIN.moveSpeed * 0.5;
          this.vz = -dirZ * GOBLIN.moveSpeed * 0.5;
        }

        if (this.stateTimer <= 0) {
          this.state = GoblinState.CHASE;
        }
        break;
      }

      case GoblinState.STAGGER: {
        this.stateTimer -= dt;
        this.model.body.rotation.x = -0.34;
        this.model.body.rotation.z = 0;
        this.model.body.position.y = 0;
        this.model.weaponPivot.rotation.x = -0.45;
        if (this.stateTimer <= 0) {
          this.state = GoblinState.CHASE;
        }
        break;
      }

      case GoblinState.STUNNED: {
        // 1-second dazed stun after 2 or 3 blade clashes: bow forward with arms slack
        this.stateTimer -= dt;
        const k = Math.min(1, 14 * dt);
        this.model.body.rotation.x += (0.58 - this.model.body.rotation.x) * k;
        this.model.body.rotation.z *= Math.exp(-14 * dt);
        this.model.body.position.y += (-0.14 - this.model.body.position.y) * k;
        this.model.leftLegPivot.rotation.x *= Math.exp(-14 * dt);
        this.model.rightLegPivot.rotation.x *= Math.exp(-14 * dt);
        this.model.leftArmPivot.rotation.x += (0.35 - this.model.leftArmPivot.rotation.x) * k;
        this.model.leftArmPivot.rotation.y *= Math.exp(-14 * dt);
        this.model.weaponPivot.rotation.x += (0.55 - this.model.weaponPivot.rotation.x) * k;
        this.model.weaponPivot.rotation.y += (0.2 - this.model.weaponPivot.rotation.y) * k;
        // Softly pulsing dimmed yellow eyes to signal vulnerability
        this.model.eyeMat.color.setHex(Math.sin(this.animTime * 8) > 0 ? 0xf5d66b : 0x5c5338);

        if (this.stateTimer <= 0) {
          this.model.body.rotation.z = 0;
          this.state = GoblinState.CHASE;
        }
        break;
      }

      case GoblinState.ARCHER_WINDUP: {
        // 1s windup animation before shooting; cannot move while preparing to shoot
        this.vx = 0;
        this.vz = 0;
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / GOBLIN.archerWindupDuration);

        if (progress < 0.78) {
          this.facing = lerpAngle(this.facing, angleToPlayer, 8 * dt);
        }

        this.model.setArrowNocked(true, progress);
        this.model.body.position.y = -0.04 * progress;
        this.model.body.rotation.x = -0.1 * progress;
        this.model.body.rotation.z = 0;
        this.model.leftLegPivot.rotation.x = 0;
        this.model.rightLegPivot.rotation.x = 0;
        this.model.weaponPivot.rotation.x = -0.06;
        this.model.weaponPivot.rotation.y = 0.08;
        this.model.leftArmPivot.rotation.x = -1.1;
        this.model.leftArmPivot.rotation.y = 0.65 + 0.35 * progress;
        this.model.eyeMat.color.setHex(progress > 0.7 ? 0xffe67a : 0xd9ff42);

        if (this.stateTimer <= 0) {
          this.model.setArrowNocked(false, 0);
          this.onShootArrow?.(this);
          this.state = GoblinState.CHASE;
          this.attackDelayTimer = randomArcherDelay();
        }
        break;
      }

      case GoblinState.ARCHER_STEP: {
        this.stateTimer -= dt;
        if (isOutOfScreenBottom(this.x, this.z, player, camera)) {
          this.archerRepositioningToTop = true;
          this.state = GoblinState.CHASE;
          break;
        }
        if (dist > GOBLIN.archerMaxRange) {
          this.state = GoblinState.CHASE;
          break;
        }
        this.facing = lerpAngle(this.facing, angleToPlayer, 9 * dt);
        this.vx = this.stepDirX * GOBLIN.archerMoveSpeed;
        this.vz = this.stepDirZ * GOBLIN.archerMoveSpeed;
        this._animateRun(0.8);

        if (this.stateTimer <= 0) {
          this.state = GoblinState.CHASE;
          this.attackDelayTimer = randomArcherDelay();
        }
        break;
      }

      case GoblinState.CHEER: {
        // Stay in place and do 3 little excited jumps with raised arms before attacking again
        this.vx = 0;
        this.vz = 0;
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / GOBLIN.cheerDuration);
        const hop = Math.abs(Math.sin(progress * GOBLIN.cheerJumpCount * Math.PI));

        this.facing = lerpAngle(this.facing, angleToPlayer, 8 * dt);
        this.model.body.position.y = hop * GOBLIN.cheerJumpHeight;
        this.model.body.rotation.x = -0.06 * hop;
        this.model.body.rotation.z = 0;
        this.model.leftLegPivot.rotation.x = 0.22 * hop;
        this.model.rightLegPivot.rotation.x = 0.22 * hop;
        this.model.leftArmPivot.rotation.x = -1.05 - 0.35 * hop;
        this.model.leftArmPivot.rotation.y = 0;
        this.model.weaponPivot.rotation.x = -0.95 - 0.35 * hop;
        this.model.weaponPivot.rotation.y = -0.2;
        this.model.eyeMat.color.setHex(0xffc94d);

        if (this.stateTimer <= 0) {
          this.model.body.position.y = 0;
          this.model.body.rotation.x = 0;
          this.model.leftLegPivot.rotation.x = 0;
          this.model.rightLegPivot.rotation.x = 0;
          this.model.leftArmPivot.rotation.x = 0;
          this.model.weaponPivot.rotation.x = 0;
          this.state = GoblinState.CHASE;
          this.attackDelayTimer = randomAttackDelay() * 0.6;
        }
        break;
      }
    }

    // Shield arm animation for Armored Goblin (guard stance & active shield block)
    if (
      this.variant === 'armored' &&
      this.state !== GoblinState.CHEER &&
      this.state !== GoblinState.STUNNED
    ) {
      const targetX = this.shieldBlockTimer > 0 ? -0.95 : -0.26;
      const targetY = this.shieldBlockTimer > 0 ? 0.55 : 0.22;
      this.model.leftArmPivot.rotation.x += (targetX - this.model.leftArmPivot.rotation.x) * Math.min(1, 18 * dt);
      this.model.leftArmPivot.rotation.y += (targetY - this.model.leftArmPivot.rotation.y) * Math.min(1, 18 * dt);
    } else if (this.state !== GoblinState.ARCHER_WINDUP) {
      this.model.leftArmPivot.rotation.y *= Math.exp(-10 * dt);
    }

    // Apply movement + knockback decay
    this.x += (this.vx + this.knockX) * dt;
    this.z += (this.vz + this.knockZ) * dt;
    const damp = Math.exp(-10 * dt);
    this.knockX *= damp;
    this.knockZ *= damp;

    this.syncTransform();
  }

  _animateIdle() {
    this.model.body.position.y = Math.sin(this.animTime * 3.1) * 0.03;
    this.model.body.rotation.x = 0.05;
    this.model.body.rotation.z = 0;
    this.model.leftLegPivot.rotation.x = 0;
    this.model.rightLegPivot.rotation.x = 0;
    this.model.weaponPivot.rotation.x = Math.sin(this.animTime * 2.4) * 0.08;
    this.model.weaponPivot.rotation.y = -0.35;
  }

  _animateRun(speedRatio) {
    const stride = this.animTime * 15.5;
    this.model.body.position.y = Math.abs(Math.sin(stride)) * 0.1;
    this.model.body.rotation.x = 0.16;
    this.model.body.rotation.z = 0;
    this.model.leftLegPivot.rotation.x = Math.sin(stride) * 0.72 * speedRatio;
    this.model.rightLegPivot.rotation.x = -Math.sin(stride) * 0.72 * speedRatio;
    this.model.leftArmPivot.rotation.x = -Math.sin(stride) * 0.45;
    this.model.weaponPivot.rotation.x = Math.sin(stride) * 0.22;
    this.model.weaponPivot.rotation.y = -0.25;
  }

  _animateDeath(dt) {
    const k = Math.min(1, 8 * dt);
    const damp = Math.exp(-9 * dt);
    this.model.body.rotation.z *= damp;
    this.model.body.rotation.x += (-1.52 - this.model.body.rotation.x) * k;
    this.model.body.position.y += (0.20 - this.model.body.position.y) * k;

    // Straighten both legs flat on the ground so neither stays raised
    this.model.leftLegPivot.rotation.x *= damp;
    this.model.rightLegPivot.rotation.x *= damp;

    // Lay left arm flat beside torso
    this.model.leftArmPivot.rotation.x *= damp;
    this.model.leftArmPivot.rotation.z += (-0.28 - this.model.leftArmPivot.rotation.z) * k;

    // Drop right weapon arm outward to the side so sword/bow falls flat onto the ground
    this.model.weaponPivot.rotation.x *= damp;
    this.model.weaponPivot.rotation.y += (1.42 - this.model.weaponPivot.rotation.y) * Math.min(1, 6 * dt);
    this.model.weaponPivot.rotation.z *= damp;

    // Slide shadow under the fallen torso/head (which lie toward -Z) without enlarging it
    this.model.shadowDisc.position.z += (-0.56 - this.model.shadowDisc.position.z) * k;

    this.model.eyeMat.color.setHex(0x2b241c);
  }
}
