import * as THREE from 'three';
import { CLASH, GOBLIN } from '../config.js';
import { Entity, lerpAngle } from './Entity.js';
import { createGoblinModel } from '../models/goblinModel.js';
import { createEliteArmoredGoblinModel } from '../models/eliteArmoredGoblinModel.js';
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

    this.textures = textures;
    this.regularModel = createGoblinModel(textures);
    this.eliteModel = null;
    this.model = this.regularModel;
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
    this.onEliteGrowl = null;
    this.onEliteSwing = null;
    this.onDashGhost = null;
    this.dashGhostTimer = 0;
  }

  get _pelvisBaseY() {
    return this.variant === 'eliteArmored' ? 0.59 : 0.36;
  }

  get _isArmoredLike() {
    return this.variant === 'armored' || this.variant === 'eliteArmored';
  }

  reset(x = GOBLIN.spawnX, z = GOBLIN.spawnZ, variant = 'normal') {
    this.variant = variant;
    const isRed = variant === 'red';
    const isArmored = variant === 'armored';
    const isEliteArmored = variant === 'eliteArmored';
    const isArcher = variant === 'archer';
    const isCrimson = isRed || isArmored;

    // Swap model cleanly between regular goblin rig and player-sized elite horned armored rig
    const parent = this.model.root.parent;
    const desiredModel = isEliteArmored
      ? (this.eliteModel || (this.eliteModel = createEliteArmoredGoblinModel(this.textures)))
      : this.regularModel;
    if (desiredModel !== this.model) {
      if (parent) {
        parent.remove(this.model.root);
        parent.add(desiredModel.root);
      }
      this.model = desiredModel;
    }

    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.maxHp = isEliteArmored
      ? GOBLIN.eliteArmoredMaxHp
      : isArmored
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

    // Visual distinction: Red (unarmored crimson), Armored (armor + shield), Archer (bow + quiver), Elite Armored (player-sized horned plate + greatsword)
    this.model.setArmored(isArmored);
    this.model.setArcher(isArcher);
    this.model.setArrowNocked(false, 0);
    if (isEliteArmored) {
      this.model.root.scale.setScalar(1.0);
    } else {
      this.model.root.scale.setScalar(isArmored ? 1.12 : isRed ? 1.06 : isArcher ? 0.96 : 1.0);
      this.model.originalColors[0].setHex(isCrimson ? 0xb8362a : isArcher ? 0x7d9e58 : 0xb6cc78);
      this.model.flashableMaterials[0].color.copy(this.model.originalColors[0]);
    }

    this.model.body.rotation.set(0, 0, 0);
    this.model.body.position.set(0, 0, 0);
    this.model.pelvis.position.set(0, this._pelvisBaseY, 0);
    this.model.pelvis.rotation.set(0, 0, 0);
    this.model.spine.rotation.set(0, 0, 0);
    this.model.head.rotation.set(0, 0, 0);
    this.model.leftLegPivot.rotation.set(0, 0, 0);
    this.model.rightLegPivot.rotation.set(0, 0, 0);
    this.model.leftKneePivot.rotation.set(0, 0, 0);
    this.model.rightKneePivot.rotation.set(0, 0, 0);
    this.model.leftArmPivot.rotation.set(0, 0, 0);
    this.model.leftElbowPivot.rotation.set(-0.58, 0, 0);
    this.model.weaponPivot.rotation.set(0, 0, 0);
    this.model.rightElbowPivot.rotation.set(-0.95, 0, 0);
    this.model.rightHandPivot.rotation.set(0, 0, 0);
    this.model.shadowDisc.position.set(0, 0.02, 0);
    this.model.shadowDisc.scale.set(1, 1, 1);
    this.model.eyeMat.color.setHex(
      isEliteArmored ? 0xffb336 : isCrimson ? 0xff4524 : isArcher ? 0xd9ff42 : 0xffa62b
    );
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
    if (this.model.arcMat) this.model.arcMat.opacity = 0;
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
    if (this.model.arcMat) this.model.arcMat.opacity = 0;
    this.state = GoblinState.STUNNED;
    this.stateTimer = Math.max(this.stateTimer, duration);
    this.attackDelayTimer = randomAttackDelay() + 0.25;
    return true;
  }

  tryDeflect(attackerX, attackerZ) {
    if (!this._isArmoredLike || !this.alive) return false;
    if (this.state === GoblinState.STUNNED) return false;
    if (Math.random() >= GOBLIN.armoredDeflectChance) return false;

    this.aggroed = true;
    this.strikeHitChecked = true;
    this.strikeClashed = true;
    if (this.model.arcMat) this.model.arcMat.opacity = 0;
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

    if (
      this.model.arcMat &&
      this.state !== GoblinState.STRIKE &&
      this.state !== GoblinState.LEAP_STRIKE
    ) {
      this.model.arcMat.opacity = 0;
    }

    switch (this.state) {
      case GoblinState.IDLE: {
        this.model.eyeMat.color.setHex(
          this.variant === 'red' || this._isArmoredLike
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
          this.variant === 'red' || this._isArmoredLike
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
              (this.variant === 'red' || this._isArmoredLike) &&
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
          (this.variant === 'red' || this._isArmoredLike) &&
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
        const arc = Math.sin(progress * Math.PI);
        this.vx = this.evadeDirX * 7.4;
        this.vz = this.evadeDirZ * 7.4;
        this.model.body.position.y = arc * 0.48;
        this.model.body.rotation.x = -0.18 * arc;
        this.model.pelvis.position.y = this._pelvisBaseY;
        this.model.pelvis.rotation.set(-0.12 * arc, 0, 0);
        this.model.spine.rotation.set(-0.16 * arc, 0, 0);
        this.model.head.rotation.set(0.22 * arc, 0, 0);
        // Tuck knees and elbows tight mid-evade
        this.model.leftLegPivot.rotation.x = -0.45 * arc;
        this.model.rightLegPivot.rotation.x = -0.35 * arc;
        this.model.leftKneePivot.rotation.x = 0.85 * arc;
        this.model.rightKneePivot.rotation.x = 0.72 * arc;
        this.model.weaponPivot.rotation.x = -0.4;
        this.model.rightElbowPivot.rotation.x = -1.25;
        this.model.leftArmPivot.rotation.x = -0.35 * arc;
        this.model.leftElbowPivot.rotation.x = -1.1;

        if (this.stateTimer <= 0) {
          this.model.body.position.y = 0;
          this.model.body.rotation.x = 0;
          this.state = GoblinState.CHASE;
          this.attackDelayTimer = 0.35 + Math.random() * 0.4;
        }
        break;
      }

      case GoblinState.LEAP_WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / 0.36);
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.4), 2);
        if (this.variant === 'eliteArmored') {
          // Ground-hugging dash-attack windup: twist torso & pull greatsword flat behind the side
          const side = this.strikeSide || 1;
          this.model.body.position.y = -0.05 * ease;
          this.model.body.rotation.x = 0.22 * ease;
          this.model.pelvis.position.y = this._pelvisBaseY - 0.04 * ease;
          this.model.pelvis.rotation.set(0.14 * ease, -0.35 * side * ease, 0);
          this.model.spine.rotation.set(0.18 * ease, -0.62 * side * ease, -0.06 * side * ease);
          this.model.head.rotation.set(-0.22 * ease, 0.52 * side * ease, 0);
          this.model.leftLegPivot.rotation.x = -0.42 * ease;
          this.model.rightLegPivot.rotation.x = 0.36 * ease;
          this.model.leftKneePivot.rotation.x = 0.62 * ease;
          this.model.rightKneePivot.rotation.x = 0.38 * ease;
          // Hold weapon arm cleanly at chest height, blade pitched forward & drawn back to the side
          this.model.weaponPivot.rotation.order = 'YXZ';
          this.model.weaponPivot.rotation.set(-1.32 * ease, -0.95 * side * ease, 0.06 * side * ease);
          this.model.rightElbowPivot.rotation.x = -0.42 * ease;
          this.model.rightHandPivot.rotation.set(1.48 * ease, 0, 0);
          // Raise left arm out cleanly as a balanced guard/counter-weight (not hanging into torso)
          this.model.leftArmPivot.rotation.set(-0.55 * ease, 0.25 * side * ease, -0.38 * ease);
          this.model.leftElbowPivot.rotation.x = -1.05 * ease;
          this.model.eyeMat.color.setHex(0xffdf7a);
        } else {
          // Facing stays locked during windup; deep crouch & coil spine/shoulder back
          this.model.body.position.y = -0.14 * ease;
          this.model.body.rotation.x = 0.08 * ease;
          this.model.pelvis.position.y = this._pelvisBaseY - 0.04 * ease;
          this.model.pelvis.rotation.set(0.18 * ease, -0.12 * this.strikeSide * ease, 0);
          this.model.spine.rotation.set(0.24 * ease, -0.38 * this.strikeSide * ease, -0.08 * this.strikeSide * ease);
          this.model.head.rotation.set(-0.32 * ease, 0.35 * this.strikeSide * ease, 0);
          // Deeply bent crouching knees
          this.model.leftLegPivot.rotation.x = -0.58 * ease;
          this.model.rightLegPivot.rotation.x = -0.42 * ease;
          this.model.leftKneePivot.rotation.x = 0.95 * ease;
          this.model.rightKneePivot.rotation.x = 0.78 * ease;
          // Cock weapon arm high & back with bent elbow
          this.model.weaponPivot.rotation.x = -2.15 * ease;
          this.model.weaponPivot.rotation.y = -0.35 * this.strikeSide * ease;
          this.model.rightElbowPivot.rotation.x = -0.95 - 0.35 * ease;
          this.model.leftArmPivot.rotation.x = 0.15 * ease;
          this.model.leftElbowPivot.rotation.x = -0.85;
          this.model.eyeMat.color.setHex(0xffdf7a);
        }

        if (this.stateTimer <= 0) {
          this.state = GoblinState.LEAP_STRIKE;
          this.stateTimer = 0.32;
          this.dashGhostTimer = 0;
          if (this.variant === 'eliteArmored') {
            this.onEliteSwing?.(this);
            if (Math.random() < GOBLIN.eliteArmoredGrowlChance) {
              this.onEliteGrowl?.(this);
            }
          }
        }
        break;
      }

      case GoblinState.LEAP_STRIKE: {
        this.stateTimer -= dt;
        this.model.eyeMat.color.setHex(0xff2a1a);
        const progress = 1 - Math.max(0, this.stateTimer / 0.32);

        if (this.variant === 'eliteArmored') {
          // Grounded DASH ATTACK: sprint forward while swinging greatsword in a clean flat arc
          const side = this.strikeSide || 1;
          if (dist > GOBLIN.preferredStandoff * 0.85) {
            const fX = Math.sin(this.facing);
            const fZ = Math.cos(this.facing);
            const dashSpeed = 11.2 * (1 - progress * 0.25);
            this.vx = fX * dashSpeed;
            this.vz = fZ * dashSpeed;
          }
          // Spawn dark steel dash trail ghosts along the rush
          this.dashGhostTimer -= dt;
          if (this.dashGhostTimer <= 0 && progress < 0.85) {
            this.dashGhostTimer = 0.045;
            this.onDashGhost?.(this);
          }

          const sweepEase = 1 - Math.pow(1 - progress, 2.2);
          const leanPulse = Math.sin(progress * Math.PI);
          // Stay grounded on feet — NO jump height!
          this.model.body.position.y = 0;
          this.model.body.rotation.x = 0.26 + 0.08 * leanPulse;
          this.model.pelvis.position.y = this._pelvisBaseY - 0.03 * leanPulse;
          this.model.pelvis.rotation.set(0.12, (-0.35 + 0.85 * sweepEase) * side, 0);
          // Explosive torso whip through the horizontal greatsword arc
          this.model.spine.rotation.set(
            0.2 + 0.06 * leanPulse,
            (-0.62 + 1.42 * sweepEase) * side,
            0.06 * side * leanPulse
          );
          this.model.head.rotation.set(-0.2, -0.48 * side * sweepEase, 0);
          // Driving stride legs staying low to the ground
          this.model.leftLegPivot.rotation.x = -0.42 + 0.72 * sweepEase;
          this.model.rightLegPivot.rotation.x = 0.36 - 0.76 * sweepEase;
          this.model.leftKneePivot.rotation.x = 0.55 - 0.22 * sweepEase;
          this.model.rightKneePivot.rotation.x = 0.35 + 0.35 * sweepEase;
          // Clean flat horizontal greatsword arc across the front (YXZ order prevents twist)
          this.model.weaponPivot.rotation.order = 'YXZ';
          this.model.weaponPivot.rotation.set(
            -1.36 - 0.06 * leanPulse,
            (-0.95 + 2.02 * sweepEase) * side,
            0.06 * side * (1 - sweepEase)
          );
          this.model.rightElbowPivot.rotation.x = -0.42 + 0.22 * sweepEase;
          this.model.rightHandPivot.rotation.set(1.52, 0, 0);
          // Off-arm sweeps outward/back for martial counter-balance
          this.model.leftArmPivot.rotation.set(-0.55 + 0.42 * sweepEase, 0.25 * side, -0.38);
          this.model.leftElbowPivot.rotation.x = -1.05 + 0.32 * sweepEase;

          // Tapered crescent sword trail arc
          if (this.model.arcMat && this.model.slashPivot) {
            const arcAlpha =
              progress < 0.14
                ? 0
                : progress < 0.34
                  ? ((progress - 0.14) / 0.2) * 0.85
                  : Math.max(0, (1 - (progress - 0.34) / 0.66) * 0.85);
            this.model.arcMat.opacity = arcAlpha;
            this.model.slashPivot.scale.set(side, 1, 0.94 + Math.max(0, sweepEase) * 0.12);
          }

          if (!this.strikeHitChecked && !this.strikeClashed && progress >= 0.45) {
            this.onAttackHitFrame?.(this);
            this.strikeHitChecked = true;
          }

          if (this.stateTimer <= 0) {
            this.model.body.position.y = 0;
            if (this.model.arcMat) this.model.arcMat.opacity = 0;
            this.state = GoblinState.RECOVER;
            this.stateTimer = GOBLIN.recoverDuration;
            this.attackDelayTimer = randomAttackDelay();
          }
          break;
        }

        if (dist > GOBLIN.preferredStandoff * 0.94) {
          const fX = Math.sin(this.facing);
          const fZ = Math.cos(this.facing);
          this.vx = fX * 9.2;
          this.vz = fZ * 9.2;
        }

        const arc = Math.sin(progress * Math.PI);
        const chopEase = 1 - Math.pow(1 - progress, 2);
        this.model.body.position.y = arc * 0.72;
        this.model.body.rotation.x = 0.22 * arc;
        this.model.pelvis.position.y = this._pelvisBaseY;
        this.model.pelvis.rotation.set(0.1 * arc, 0.16 * this.strikeSide * chopEase, 0);
        // Whip spine forward and twist through into the slam
        this.model.spine.rotation.set(
          0.24 - 0.12 + 0.42 * chopEase,
          (-0.38 + 0.85 * chopEase) * this.strikeSide,
          0.1 * this.strikeSide * arc
        );
        this.model.head.rotation.set(-0.28 * arc, -0.3 * this.strikeSide * chopEase, 0);
        // Knees tuck mid-air then extend for landing
        this.model.leftLegPivot.rotation.x = -0.55 * arc;
        this.model.rightLegPivot.rotation.x = 0.25 * arc;
        this.model.leftKneePivot.rotation.x = 0.9 * arc;
        this.model.rightKneePivot.rotation.x = 0.45 * arc;
        // Drive right shoulder forward & snap wrist so sword points straight forward (+Z) at final frame
        this.model.weaponPivot.rotation.x = -2.15 + chopEase * 1.47;
        this.model.weaponPivot.rotation.y = (-0.25 + chopEase * 0.45) * this.strikeSide;
        this.model.rightElbowPivot.rotation.x = -1.30 + chopEase * 1.18;
        this.model.rightHandPivot.rotation.x = chopEase * 0.35;
        this.model.leftArmPivot.rotation.x = 0.25 * chopEase;
        this.model.leftElbowPivot.rotation.x = -0.65;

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
        const tremble = Math.sin(this.animTime * 42) * 0.04 * progress;

        if (this.variant === 'eliteArmored') {
          // Player-style wide horizontal slash windup (left or right depending on strikeSide)
          const side = this.strikeSide || 1;
          this.model.pelvis.position.y = this._pelvisBaseY - 0.025 * raiseEase;
          this.model.pelvis.rotation.set(0.06 * raiseEase, -0.28 * side * raiseEase, 0);
          this.model.body.rotation.x = 0.06 * raiseEase;
          this.model.body.rotation.z = tremble * 0.35;
          this.model.spine.rotation.set(
            0.08 * raiseEase + tremble * 0.3,
            -0.55 * side * raiseEase,
            -0.06 * side * raiseEase
          );
          this.model.head.rotation.set(
            -0.08 * raiseEase,
            0.46 * side * raiseEase,
            0.04 * side * raiseEase
          );
          this.model.leftLegPivot.rotation.x = -0.24 * raiseEase;
          this.model.rightLegPivot.rotation.x = 0.20 * raiseEase;
          this.model.leftKneePivot.rotation.x = 0.38 * raiseEase;
          this.model.rightKneePivot.rotation.x = 0.26 * raiseEase;
          // Hold weapon arm cleanly at chest height, blade pitched forward & drawn back to the side
          this.model.weaponPivot.rotation.order = 'YXZ';
          this.model.weaponPivot.rotation.set(
            -1.32 * raiseEase + tremble,
            -0.95 * side * raiseEase,
            0.06 * side * raiseEase
          );
          this.model.rightElbowPivot.rotation.x = -0.42 * raiseEase;
          this.model.rightHandPivot.rotation.set(1.48 * raiseEase, 0, 0);
          // Raise left arm out cleanly as a balanced guard/counter-weight
          this.model.leftArmPivot.rotation.set(-0.55 * raiseEase, 0.25 * side * raiseEase, -0.38 * raiseEase);
          this.model.leftElbowPivot.rotation.x = -1.05;
          this.model.eyeMat.color.setHex(progress > 0.7 ? 0xffdf7a : 0xff5a24);
          if (this.model.pauldrons) {
            for (const p of this.model.pauldrons) {
              p.group.position.y = p.baseY + 0.015 * raiseEase;
              p.group.rotation.z = p.baseRotZ - p.side * 0.04 * raiseEase;
            }
          }
          if (this.stateTimer <= 0) {
            this.model.body.rotation.z = 0;
            this.state = GoblinState.STRIKE;
            this.stateTimer = GOBLIN.strikeDuration;
            this.onEliteSwing?.(this);
            if (Math.random() < GOBLIN.eliteArmoredGrowlChance) {
              this.onEliteGrowl?.(this);
            }
          }
          break;
        }

        // Facing is locked as soon as windup starts so dashes can evade cleanly
        // Coil pelvis, spine & shoulder back with bent elbow
        this.model.pelvis.position.y = this._pelvisBaseY - 0.025 * raiseEase;
        this.model.pelvis.rotation.set(0.06 * raiseEase, -0.14 * this.strikeSide * raiseEase, 0);
        this.model.body.rotation.x = -0.06 * raiseEase;
        this.model.body.rotation.z = tremble * 0.4;
        this.model.spine.rotation.set(
          -0.28 * raiseEase + tremble * 0.5,
          -0.44 * this.strikeSide * raiseEase,
          -0.1 * this.strikeSide * raiseEase
        );
        this.model.head.rotation.set(
          0.22 * raiseEase,
          0.38 * this.strikeSide * raiseEase,
          0.06 * this.strikeSide * raiseEase
        );
        // Braced slightly crouched stance
        this.model.leftLegPivot.rotation.x = -0.26 * raiseEase;
        this.model.rightLegPivot.rotation.x = 0.16 * raiseEase;
        this.model.leftKneePivot.rotation.x = 0.42 * raiseEase;
        this.model.rightKneePivot.rotation.x = 0.24 * raiseEase;
        // Raise blade overhead & back with deep elbow bend
        this.model.weaponPivot.rotation.x = -2.05 * raiseEase + tremble;
        this.model.weaponPivot.rotation.y = -0.35 * this.strikeSide * raiseEase;
        this.model.rightElbowPivot.rotation.x = -0.95 - 0.35 * raiseEase;
        this.model.rightHandPivot.rotation.x = 0;
        // Counter-balance off-arm
        this.model.leftArmPivot.rotation.x = -0.28 * raiseEase;
        this.model.leftElbowPivot.rotation.x = -0.92;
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

        if (this.variant === 'eliteArmored') {
          // Player-style wide horizontal slash sweeping left-to-right or right-to-left
          const side = this.strikeSide || 1;
          const sweepEase = 1 - Math.pow(1 - progress, 2.2);
          const whipArc = Math.sin(progress * Math.PI);
          this.model.pelvis.position.y = this._pelvisBaseY - 0.025 * whipArc;
          this.model.pelvis.rotation.set(0.08 * whipArc, (-0.28 + 0.68 * sweepEase) * side, 0);
          this.model.body.rotation.x = 0.06 + 0.14 * whipArc;
          this.model.spine.rotation.set(
            0.08 + 0.1 * whipArc,
            (-0.55 + 1.32 * sweepEase) * side,
            0.06 * side * whipArc
          );
          this.model.head.rotation.set(-0.08 - 0.06 * whipArc, -0.44 * side * sweepEase, 0);
          this.model.leftLegPivot.rotation.x = -0.24 + 0.42 * sweepEase;
          this.model.rightLegPivot.rotation.x = 0.20 - 0.42 * sweepEase;
          this.model.leftKneePivot.rotation.x = 0.38 - 0.14 * sweepEase;
          this.model.rightKneePivot.rotation.x = 0.26 + 0.24 * sweepEase;
          // Clean flat horizontal greatsword arc across the front (YXZ order prevents twist)
          this.model.weaponPivot.rotation.order = 'YXZ';
          this.model.weaponPivot.rotation.set(
            -1.36 - 0.05 * whipArc,
            (-0.95 + 2.02 * sweepEase) * side,
            0.06 * side * (1 - sweepEase)
          );
          this.model.rightElbowPivot.rotation.x = -0.42 + 0.22 * sweepEase;
          this.model.rightHandPivot.rotation.set(1.52, 0, 0);
          this.model.leftArmPivot.rotation.set(-0.55 + 0.42 * sweepEase, 0.25 * side, -0.38);
          this.model.leftElbowPivot.rotation.x = -1.05 + 0.32 * sweepEase;
          if (this.model.pauldrons) {
            for (const p of this.model.pauldrons) {
              p.group.position.y = p.baseY + 0.025 * whipArc;
              p.group.rotation.z = p.baseRotZ - p.side * 0.06 * whipArc;
            }
          }
          // Tapered crescent sword trail arc
          if (this.model.arcMat && this.model.slashPivot) {
            const arcAlpha =
              progress < 0.14
                ? 0
                : progress < 0.34
                  ? ((progress - 0.14) / 0.2) * 0.85
                  : Math.max(0, (1 - (progress - 0.34) / 0.66) * 0.85);
            this.model.arcMat.opacity = arcAlpha;
            this.model.slashPivot.scale.set(side, 1, 0.94 + Math.max(0, sweepEase) * 0.12);
          }
          if (!this.strikeHitChecked && !this.strikeClashed && progress >= 0.45) {
            this.onAttackHitFrame?.(this);
            this.strikeHitChecked = true;
          }
          if (this.stateTimer <= 0) {
            if (this.model.arcMat) this.model.arcMat.opacity = 0;
            this.state = GoblinState.RECOVER;
            this.stateTimer = GOBLIN.recoverDuration;
            this.attackDelayTimer = randomAttackDelay();
          }
          break;
        }

        // Drive spine & right shoulder forward into a clean downward slash ending straight forward (+Z)
        const chopEase = 1 - Math.pow(1 - progress, 2);
        const whipArc = Math.sin(progress * Math.PI);
        this.model.pelvis.position.y = this._pelvisBaseY - 0.02 * whipArc;
        this.model.pelvis.rotation.set(0.08 * whipArc, -0.10 * this.strikeSide * chopEase, 0);
        this.model.body.rotation.x = -0.04 + 0.16 * whipArc;
        this.model.spine.rotation.set(
          -0.28 + 0.62 * chopEase,
          (-0.44 + 0.22 * chopEase) * this.strikeSide,
          0.10 * this.strikeSide * whipArc
        );
        this.model.head.rotation.set(
          0.22 - 0.34 * whipArc,
          0.18 * this.strikeSide * chopEase,
          0
        );
        // Step into the slash with bent front knee
        this.model.leftLegPivot.rotation.x = -0.34 * chopEase;
        this.model.rightLegPivot.rotation.x = 0.24 * chopEase;
        this.model.leftKneePivot.rotation.x = 0.48 * chopEase;
        this.model.rightKneePivot.rotation.x = 0.2 * chopEase;
        // Extend shoulder forward & snap wrist so sword points straight forward (+Z) at final frame
        this.model.weaponPivot.rotation.x = -2.05 + chopEase * 1.53;
        this.model.weaponPivot.rotation.y = (-0.25 + chopEase * 0.40) * this.strikeSide;
        this.model.rightElbowPivot.rotation.x = -1.30 + chopEase * 1.18;
        this.model.rightHandPivot.rotation.x = chopEase * 0.35;
        this.model.leftArmPivot.rotation.x = 0.22 * chopEase;
        this.model.leftElbowPivot.rotation.x = -0.68;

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
        const damp = Math.exp(-9 * dt);
        const k = Math.min(1, 9 * dt);
        this.model.eyeMat.color.setHex(0xff8c2b);
        this.model.weaponPivot.rotation.x *= damp;
        this.model.weaponPivot.rotation.y *= damp;
        this.model.rightElbowPivot.rotation.x += (-0.95 - this.model.rightElbowPivot.rotation.x) * k;
        this.model.rightHandPivot.rotation.x *= damp;
        this.model.leftArmPivot.rotation.x *= damp;
        this.model.leftElbowPivot.rotation.x += (-0.58 - this.model.leftElbowPivot.rotation.x) * k;
        this.model.body.rotation.x *= damp;
        this.model.body.position.y *= damp;
        this.model.pelvis.position.y += (this._pelvisBaseY - this.model.pelvis.position.y) * k;
        this.model.pelvis.rotation.x *= damp;
        this.model.pelvis.rotation.y *= damp;
        this.model.spine.rotation.x += (0.08 - this.model.spine.rotation.x) * k;
        this.model.spine.rotation.y *= damp;
        this.model.spine.rotation.z *= damp;
        this.model.head.rotation.x *= damp;
        this.model.head.rotation.y *= damp;
        this.model.head.rotation.z *= damp;
        this.model.leftLegPivot.rotation.x *= damp;
        this.model.rightLegPivot.rotation.x *= damp;
        this.model.leftKneePivot.rotation.x += (0.14 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.14 - this.model.rightKneePivot.rotation.x) * k;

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
        // Whip spine and head backward sharply with bent elbows & knees
        this.model.body.rotation.x = -0.18;
        this.model.body.rotation.z = 0;
        this.model.body.position.y = 0;
        this.model.pelvis.position.y = 0.34;
        this.model.pelvis.rotation.set(-0.08, 0, 0);
        this.model.spine.rotation.set(-0.28, 0.14 * this.strikeSide, 0.08 * this.strikeSide);
        this.model.head.rotation.set(-0.24, -0.12 * this.strikeSide, 0);
        this.model.leftLegPivot.rotation.x = -0.18;
        this.model.rightLegPivot.rotation.x = 0.12;
        this.model.leftKneePivot.rotation.x = 0.38;
        this.model.rightKneePivot.rotation.x = 0.28;
        this.model.leftArmPivot.rotation.x = -0.52;
        this.model.leftElbowPivot.rotation.x = -1.1;
        this.model.weaponPivot.rotation.x = -0.55;
        this.model.rightElbowPivot.rotation.x = -1.25;
        if (this.stateTimer <= 0) {
          this.state = GoblinState.CHASE;
        }
        break;
      }

      case GoblinState.STUNNED: {
        // 1-second dazed stun after 2 or 3 blade clashes: grounded dizzy sway while left hand holds temple
        this.stateTimer -= dt;
        const k = Math.min(1, 14 * dt);
        const sway = Math.sin(this.animTime * 4.5);
        const throb = Math.abs(sway) * 0.03;
        this.model.body.rotation.x += (0.04 - this.model.body.rotation.x) * k;
        this.model.body.rotation.z += (0 - this.model.body.rotation.z) * k;
        this.model.body.position.y += (0 - this.model.body.position.y) * k;
        this.model.pelvis.position.y += (0.35 - this.model.pelvis.position.y) * k;
        this.model.pelvis.rotation.x += (0.08 - this.model.pelvis.rotation.x) * k;
        this.model.pelvis.rotation.y += (0 - this.model.pelvis.rotation.y) * k;
        this.model.spine.rotation.x += (0.42 + throb - this.model.spine.rotation.x) * k;
        this.model.spine.rotation.y += (sway * 0.12 - this.model.spine.rotation.y) * k;
        this.model.spine.rotation.z += (sway * 0.08 - this.model.spine.rotation.z) * k;
        this.model.head.rotation.x += (0.28 + throb - this.model.head.rotation.x) * k;
        this.model.head.rotation.y += (-sway * 0.18 - this.model.head.rotation.y) * k;
        this.model.head.rotation.z += (0 - this.model.head.rotation.z) * k;
        this.model.leftLegPivot.rotation.x += (-0.22 - this.model.leftLegPivot.rotation.x) * k;
        this.model.rightLegPivot.rotation.x += (-0.20 - this.model.rightLegPivot.rotation.x) * k;
        this.model.leftKneePivot.rotation.x += (0.42 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.40 - this.model.rightKneePivot.rotation.x) * k;
        // Free left hand reaches up to hold/steady the left temple, tracking head yaw during sway
        this.model.leftArmPivot.rotation.x += (-1.95 - sway * 0.04 - this.model.leftArmPivot.rotation.x) * k;
        this.model.leftArmPivot.rotation.y += (0.05 + sway * 0.03 - this.model.leftArmPivot.rotation.y) * k;
        this.model.leftArmPivot.rotation.z += (0.28 - this.model.leftArmPivot.rotation.z) * k;
        this.model.leftElbowPivot.rotation.x += (-1.62 - sway * 0.06 - this.model.leftElbowPivot.rotation.x) * k;
        // Right weapon arm droops naturally downward/forward with a bent elbow
        this.model.weaponPivot.rotation.x += (0.38 - this.model.weaponPivot.rotation.x) * k;
        this.model.weaponPivot.rotation.y += (0.16 - this.model.weaponPivot.rotation.y) * k;
        this.model.rightElbowPivot.rotation.x += (-0.52 - this.model.rightElbowPivot.rotation.x) * k;
        // Softly pulsing dimmed yellow eyes to signal vulnerability
        this.model.eyeMat.color.setHex(Math.sin(this.animTime * 8) > 0 ? 0xf5d66b : 0x5c5338);

        if (this.stateTimer <= 0) {
          this.model.body.rotation.z = 0;
          this.model.leftArmPivot.rotation.z = 0;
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
        this.model.body.rotation.x = 0;
        this.model.body.rotation.z = 0;
        this.model.pelvis.position.y = 0.35 - 0.015 * progress;
        this.model.pelvis.rotation.set(0.05 * progress, -0.18 * progress, 0);
        // Twist spine sideways to draw bow with head peering down the arrow
        this.model.spine.rotation.set(-0.08 * progress, -0.32 * progress, 0);
        this.model.head.rotation.set(0.06 * progress, 0.44 * progress, 0);
        // Braced archery crouch
        this.model.leftLegPivot.rotation.x = -0.18 * progress;
        this.model.rightLegPivot.rotation.x = 0.14 * progress;
        this.model.leftKneePivot.rotation.x = 0.32 * progress;
        this.model.rightKneePivot.rotation.x = 0.24 * progress;
        // Right bow arm extends straight forward (+Z) upright with YXZ counter-yaw
        const bowYaw = -(this.model.pelvis.rotation.y + this.model.spine.rotation.y);
        this.model.weaponPivot.rotation.order = 'YXZ';
        this.model.weaponPivot.rotation.set(-Math.PI / 2, bowYaw, 0);
        this.model.rightElbowPivot.rotation.x = -0.04;
        // Left draw arm reaches across chest to the bowstring and pulls back cleanly
        this.model.leftArmPivot.rotation.order = 'YXZ';
        this.model.leftArmPivot.rotation.set(-1.46 + 0.08 * progress, 0.72 + 0.34 * progress, 0);
        this.model.leftElbowPivot.rotation.x = -0.18 - 0.78 * progress;
        this.model.eyeMat.color.setHex(progress > 0.7 ? 0xffe67a : 0xd9ff42);

        if (this.stateTimer <= 0) {
          this.model.weaponPivot.rotation.order = 'XYZ';
          this.model.leftArmPivot.rotation.order = 'XYZ';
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
        // Stay in place and do 3 little excited jumps with raised arms & bent elbows/knees
        this.vx = 0;
        this.vz = 0;
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / GOBLIN.cheerDuration);
        const hop = Math.abs(Math.sin(progress * GOBLIN.cheerJumpCount * Math.PI));

        this.facing = lerpAngle(this.facing, angleToPlayer, 8 * dt);
        this.model.body.position.y = hop * GOBLIN.cheerJumpHeight;
        this.model.body.rotation.x = -0.06 * hop;
        this.model.body.rotation.z = 0;
        this.model.pelvis.position.y = this._pelvisBaseY;
        this.model.pelvis.rotation.set(0, Math.sin(progress * Math.PI * 6) * 0.14, 0);
        this.model.spine.rotation.set(-0.12 * hop, Math.sin(progress * Math.PI * 6) * 0.16, 0);
        this.model.head.rotation.set(-0.18 * hop, 0, 0);
        this.model.leftLegPivot.rotation.x = -0.25 * hop;
        this.model.rightLegPivot.rotation.x = -0.25 * hop;
        this.model.leftKneePivot.rotation.x = 0.65 * hop;
        this.model.rightKneePivot.rotation.x = 0.65 * hop;
        this.model.leftArmPivot.rotation.x = -1.15 - 0.35 * hop;
        this.model.leftArmPivot.rotation.y = 0;
        this.model.leftElbowPivot.rotation.x = -0.85 + 0.35 * hop;
        this.model.weaponPivot.rotation.x = -1.05 - 0.35 * hop;
        this.model.weaponPivot.rotation.y = -0.2;
        this.model.rightElbowPivot.rotation.x = -0.85 + 0.35 * hop;
        this.model.eyeMat.color.setHex(0xffc94d);

        if (this.stateTimer <= 0) {
          this.model.body.position.y = 0;
          this.model.body.rotation.x = 0;
          this.model.pelvis.rotation.set(0, 0, 0);
          this.model.spine.rotation.set(0, 0, 0);
          this.model.head.rotation.set(0, 0, 0);
          this.model.leftLegPivot.rotation.x = 0;
          this.model.rightLegPivot.rotation.x = 0;
          this.model.leftKneePivot.rotation.x = 0;
          this.model.rightKneePivot.rotation.x = 0;
          this.model.leftArmPivot.rotation.x = 0;
          this.model.leftElbowPivot.rotation.x = -0.58;
          this.model.weaponPivot.rotation.x = 0;
          this.model.rightElbowPivot.rotation.x = -0.95;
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
      const targetX = this.shieldBlockTimer > 0 ? -0.85 : -0.24;
      const targetY = this.shieldBlockTimer > 0 ? 0.52 : 0.22;
      const targetElbowX = this.shieldBlockTimer > 0 ? -1.35 : -0.98;
      const k = Math.min(1, 18 * dt);
      this.model.leftArmPivot.rotation.x += (targetX - this.model.leftArmPivot.rotation.x) * k;
      this.model.leftArmPivot.rotation.y += (targetY - this.model.leftArmPivot.rotation.y) * k;
      this.model.leftElbowPivot.rotation.x += (targetElbowX - this.model.leftElbowPivot.rotation.x) * k;
    } else if (
      this.state !== GoblinState.ARCHER_WINDUP &&
      this.state !== GoblinState.STUNNED
    ) {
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
    const breath = Math.sin(this.animTime * 3.1);
    const peer = Math.sin(this.animTime * 1.45);
    const sway = Math.cos(this.animTime * 2.1);

    if (this.variant === 'eliteArmored') {
      // Heavy grounded stance holding upright greatsword with both hands
      this.model.body.position.y = breath * 0.014;
      this.model.body.rotation.x = 0.02;
      this.model.body.rotation.z = 0;

      this.model.pelvis.position.y = this._pelvisBaseY + breath * 0.008;
      this.model.pelvis.rotation.set(0.04, sway * 0.03, 0);

      this.model.spine.rotation.set(0.06 + breath * 0.028, -sway * 0.035, sway * 0.018);
      this.model.head.rotation.set(-0.06 - breath * 0.018, peer * 0.12, -sway * 0.03);

      this.model.leftLegPivot.rotation.x = -0.06;
      this.model.rightLegPivot.rotation.x = -0.05;
      this.model.leftKneePivot.rotation.x = 0.14 - breath * 0.02;
      this.model.rightKneePivot.rotation.x = 0.12 - breath * 0.02;

      // Both hands gripping the upright greatsword hilt in front of chest
      const armSway = breath * 0.03;
      this.model.weaponPivot.rotation.order = 'XYZ';
      this.model.weaponPivot.rotation.set(-0.62 + armSway, -0.36, 0);
      this.model.rightElbowPivot.rotation.x = -0.88 - armSway * 0.5;
      this.model.rightHandPivot.rotation.set(0, 0, 0);
      this.model.leftArmPivot.rotation.order = 'XYZ';
      this.model.leftArmPivot.rotation.set(-0.56 + armSway, 0.56, 0.08);
      this.model.leftElbowPivot.rotation.x = -0.92 - armSway * 0.5;
      this.model.leftHandPivot.rotation.set(0, 0, 0);
      if (this.model.pauldrons) {
        for (const p of this.model.pauldrons) {
          p.group.position.y = p.baseY + Math.max(0, breath) * 0.008;
          p.group.rotation.z = p.baseRotZ;
        }
      }
      return;
    }

    // Subtle crouched sneaky breathing
    this.model.body.position.y = breath * 0.022;
    this.model.body.rotation.x = 0.02;
    this.model.body.rotation.z = 0;

    this.model.pelvis.position.y = this._pelvisBaseY - 0.01 + breath * 0.01;
    this.model.pelvis.rotation.set(0.06, sway * 0.04, 0);

    // Spine hunches slightly and breathes
    this.model.spine.rotation.set(0.11 + breath * 0.035, -sway * 0.05, sway * 0.025);
    // Head counter-levels and peers sneakily side to side
    this.model.head.rotation.set(-0.08 - breath * 0.02, peer * 0.16, -sway * 0.04);

    // Slightly bent athletic idle knees
    this.model.leftLegPivot.rotation.x = -0.10;
    this.model.rightLegPivot.rotation.x = -0.08;
    this.model.leftKneePivot.rotation.x = 0.22 - breath * 0.03;
    this.model.rightKneePivot.rotation.x = 0.18 - breath * 0.03;

    // Naturally bent elbows with gentle breathing motion
    this.model.leftArmPivot.rotation.x = -0.12 + breath * 0.04;
    this.model.leftElbowPivot.rotation.x = -0.58 - breath * 0.05;
    this.model.weaponPivot.rotation.x = -0.10 + Math.sin(this.animTime * 2.4) * 0.07;
    this.model.weaponPivot.rotation.y = -0.32;
    this.model.rightElbowPivot.rotation.x = -0.95 - breath * 0.06;
  }

  _animateRun(speedRatio) {
    if (this.variant === 'eliteArmored') {
      const stride = this.animTime * 7.2;
      const s = Math.sin(stride);
      const c = Math.cos(stride);
      // Heavy double-beat stomp impact when each armored foot plants
      const stepImpact = Math.pow(Math.abs(s), 1.6);
      const bodyDrop = (1 - stepImpact) * 0.045;

      this.model.body.position.y = stepImpact * 0.065;
      this.model.body.rotation.x = 0.14 + bodyDrop * 0.5;
      this.model.body.rotation.z = c * 0.035 * speedRatio;

      this.model.pelvis.position.y = this._pelvisBaseY - bodyDrop * 0.7;
      this.model.pelvis.rotation.set(0.08, s * 0.12 * speedRatio, c * 0.06 * speedRatio);

      this.model.spine.rotation.set(
        0.16 + stepImpact * 0.04,
        -s * 0.16 * speedRatio,
        -c * 0.075 * speedRatio
      );
      this.model.head.rotation.set(-0.18, s * 0.1 * speedRatio, c * 0.04 * speedRatio);

      const leftSwing = Math.max(0, -s);
      const rightSwing = Math.max(0, s);
      this.model.leftLegPivot.rotation.x = s * 0.54 * speedRatio;
      this.model.rightLegPivot.rotation.x = -s * 0.54 * speedRatio;
      this.model.leftKneePivot.rotation.x = (0.14 + leftSwing * 0.68) * speedRatio;
      this.model.rightKneePivot.rotation.x = (0.14 + rightSwing * 0.68) * speedRatio;

      // Both hands locked together carrying the upright greatsword during heavy march
      const carryBob = stepImpact * 0.06 * speedRatio;
      const carryYaw = -s * 0.05 * speedRatio;
      this.model.weaponPivot.rotation.order = 'XYZ';
      this.model.weaponPivot.rotation.set(-0.62 + carryBob, -0.36 + carryYaw, 0);
      this.model.rightElbowPivot.rotation.x = -0.88 - carryBob * 0.5;
      this.model.rightHandPivot.rotation.set(0, 0, 0);
      this.model.leftArmPivot.rotation.order = 'XYZ';
      this.model.leftArmPivot.rotation.set(-0.56 + carryBob, 0.56 + carryYaw, 0.08);
      this.model.leftElbowPivot.rotation.x = -0.92 - carryBob * 0.5;
      this.model.leftHandPivot.rotation.set(0, 0, 0);
      if (this.model.arcMat) this.model.arcMat.opacity = 0;

      // Both pauldrons jump together with the body, slightly higher for heavy armor weight
      if (this.model.pauldrons) {
        for (const p of this.model.pauldrons) {
          p.group.position.y = p.baseY + stepImpact * 0.025 * speedRatio;
          p.group.rotation.z = p.baseRotZ - p.side * stepImpact * 0.06 * speedRatio;
        }
      }
      return;
    }

    const stride = this.animTime * 15.5;
    const s = Math.sin(stride);
    const c = Math.cos(stride);

    // Crouched bounce with hip twist
    this.model.body.position.y = Math.abs(s) * 0.095;
    this.model.body.rotation.x = 0.08;
    this.model.body.rotation.z = 0;

    this.model.pelvis.position.y = this._pelvisBaseY - 0.01 - Math.abs(c) * 0.015;
    this.model.pelvis.rotation.set(0.08, s * 0.16 * speedRatio, c * 0.05 * speedRatio);

    // Opposite spine/chest twist & sneaky hunched lean
    this.model.spine.rotation.set(
      0.20 + Math.abs(s) * 0.05,
      -s * 0.22 * speedRatio,
      -c * 0.06 * speedRatio
    );
    // Head stays leveled forward looking at target
    this.model.head.rotation.set(-0.22, s * 0.12 * speedRatio, c * 0.03 * speedRatio);

    // Active knee bend: swing leg bends knee back (+X), stance leg cushions slightly
    const leftSwing = Math.max(0, -s);
    const rightSwing = Math.max(0, s);
    this.model.leftLegPivot.rotation.x = s * 0.68 * speedRatio;
    this.model.rightLegPivot.rotation.x = -s * 0.68 * speedRatio;
    this.model.leftKneePivot.rotation.x = (0.18 + leftSwing * 0.85) * speedRatio;
    this.model.rightKneePivot.rotation.x = (0.18 + rightSwing * 0.85) * speedRatio;

    // Swinging arms with active bent elbows
    this.model.leftArmPivot.rotation.x = -s * 0.52 * speedRatio;
    this.model.leftElbowPivot.rotation.x = -0.68 - Math.max(0, s) * 0.42 * speedRatio;
    this.model.weaponPivot.rotation.x = s * 0.28 * speedRatio;
    this.model.weaponPivot.rotation.y = -0.25;
    this.model.rightElbowPivot.rotation.x = -0.95 - Math.max(0, -s) * 0.28 * speedRatio;
  }

  _animateDeath(dt) {
    const k = Math.min(1, 8 * dt);
    const damp = Math.exp(-9 * dt);
    this.model.body.rotation.z *= damp;
    this.model.body.rotation.x += (-1.52 - this.model.body.rotation.x) * k;
    this.model.body.position.y += (0.20 - this.model.body.position.y) * k;

    // Whip spine & head backward limp onto the ground
    this.model.pelvis.position.y += (this._pelvisBaseY - this.model.pelvis.position.y) * k;
    this.model.pelvis.rotation.x *= damp;
    this.model.pelvis.rotation.y *= damp;
    this.model.spine.rotation.x += (-0.16 - this.model.spine.rotation.x) * k;
    this.model.spine.rotation.y *= damp;
    this.model.spine.rotation.z *= damp;
    this.model.head.rotation.x += (-0.28 - this.model.head.rotation.x) * k;
    this.model.head.rotation.y += (0.22 - this.model.head.rotation.y) * k;
    this.model.head.rotation.z *= damp;

    // Relax legs flat with natural slight knee bend
    this.model.leftLegPivot.rotation.x += (-0.08 - this.model.leftLegPivot.rotation.x) * k;
    this.model.rightLegPivot.rotation.x += (-0.04 - this.model.rightLegPivot.rotation.x) * k;
    this.model.leftKneePivot.rotation.x += (0.18 - this.model.leftKneePivot.rotation.x) * k;
    this.model.rightKneePivot.rotation.x += (0.12 - this.model.rightKneePivot.rotation.x) * k;

    // Lay left arm limp beside torso with naturally bent elbow
    this.model.leftArmPivot.rotation.x *= damp;
    this.model.leftArmPivot.rotation.z += (-0.28 - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (-0.32 - this.model.leftElbowPivot.rotation.x) * k;

    // Drop right weapon arm outward to the side so sword/bow falls flat onto the ground
    this.model.weaponPivot.rotation.x *= damp;
    this.model.weaponPivot.rotation.y += (1.42 - this.model.weaponPivot.rotation.y) * Math.min(1, 6 * dt);
    this.model.weaponPivot.rotation.z *= damp;
    this.model.rightElbowPivot.rotation.x += (-0.38 - this.model.rightElbowPivot.rotation.x) * k;

    // Slide shadow under the fallen torso/head (which lie toward -Z) without enlarging it
    this.model.shadowDisc.position.z += (-0.56 - this.model.shadowDisc.position.z) * k;

    this.model.eyeMat.color.setHex(0x2b241c);
  }
}
