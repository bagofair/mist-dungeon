import { TROLL, WORLD } from '../config.js';
import { Entity, lerpAngle } from './Entity.js';
import { createTrollModel } from '../models/trollModel.js';
import { hasLineOfSight } from '../systems/Collision.js';

const DEFAULT_LEFT_ELBOW = { x: -0.26, y: 0, z: -0.52 };
const DEFAULT_RIGHT_ELBOW = { x: -0.38, y: 0, z: 0.52 };
const DEFAULT_CLUB_ROT = { x: Math.PI * 0.42, y: 0, z: 0.14 };
const PELVIS_BASE_Y = 0.60;
const SPINE_BASE_Y = 0.16;
const CHEST_BASE_Y = 0.28;
const DEFAULT_LEFT_KNEE = 0.18;
const DEFAULT_RIGHT_KNEE = 0.18;
const DEFAULT_LEFT_HIP = -0.09;
const DEFAULT_RIGHT_HIP = -0.09;

export const TrollState = {
  IDLE: 'idle',
  CHASE: 'chase',
  JUMP_WINDUP: 'jump_windup',
  JUMP_AIR: 'jump_air',
  JUMP_LAND: 'jump_land',
  JUMP_STAND_UP: 'jump_stand_up',
  DOUBLE_SLAM_WINDUP: 'double_slam_windup',
  DOUBLE_SLAM_HIT1: 'double_slam_hit1',
  DOUBLE_SLAM_MID_RAISE: 'double_slam_mid_raise',
  DOUBLE_SLAM_HIT2: 'double_slam_hit2',
  WIDE_WINDUP: 'wide_windup',
  WIDE_SWING: 'wide_swing',
  RECOVER: 'recover',
  STAGGER: 'stagger',
  STUNNED: 'stunned',
  DEAD: 'dead',
};

function randomAttackDelay() {
  return (
    TROLL.attackDelayMin +
    Math.random() * (TROLL.attackDelayMax - TROLL.attackDelayMin)
  );
}

export class Troll extends Entity {
  constructor(textures, x = 0, z = -18, id = 'troll_1') {
    super({
      id,
      x,
      z,
      radius: TROLL.radius,
      maxHp: TROLL.maxHp,
    });

    this.kind = 'troll';
    this.variant = 'troll';
    this.canClash = false;

    this.model = createTrollModel(textures);
    this.state = TrollState.IDLE;
    this.stateTimer = 0;
    this.attackDelayTimer = randomAttackDelay() * 0.65;
    this.clubAttackCount = 0;
    this.lastAttack = null;
    this.aggroed = false;
    this.hitChecked = false;
    this.swingSoundPlayed = false;

    this.jumpVelX = 0;
    this.jumpVelZ = 0;
    this.idleLookTimer = 2.0;
    this.idleTargetFacing = 0;
    this.facing = 0; // faces south (+Z) toward the approaching player

    this.onAggro = null;
    this.onGroundSlam = null;
    this.onWideArcHit = null;
    this.onHeavySwing = null;
  }

  reset(x = 0, z = -18) {
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.maxHp = TROLL.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.state = TrollState.IDLE;
    this.stateTimer = 0;
    this.attackDelayTimer = randomAttackDelay() * 0.55;
    this.clubAttackCount = 0;
    this.lastAttack = null;
    this.aggroed = false;
    this.hitChecked = false;
    this.swingSoundPlayed = false;
    this.jumpVelX = 0;
    this.jumpVelZ = 0;
    this.hitFlashTimer = 0;
    this.facing = 0;

    this.model.body.position.set(0, 0.02, 0);
    this.model.body.rotation.set(0, 0, 0);
    this.model.pelvisPivot.position.set(0, PELVIS_BASE_Y, 0);
    this.model.pelvisPivot.rotation.set(0, 0, 0);
    this.model.spinePivot.position.set(0, SPINE_BASE_Y, 0);
    this.model.spinePivot.rotation.set(0.05, 0, 0);
    this.model.chestPivot.position.set(0, CHEST_BASE_Y, 0);
    this.model.chestPivot.rotation.set(0.04, 0, 0);
    this.model.neckPivot.rotation.set(0, 0, 0);
    this.model.head.rotation.set(0, 0, 0);
    this.model.leftLegPivot.rotation.set(DEFAULT_LEFT_HIP, 0, 0);
    this.model.rightLegPivot.rotation.set(DEFAULT_RIGHT_HIP, 0, 0);
    this.model.leftKneePivot.rotation.set(DEFAULT_LEFT_KNEE, 0, 0);
    this.model.rightKneePivot.rotation.set(DEFAULT_RIGHT_KNEE, 0, 0);
    this.model.leftArmPivot.rotation.set(-0.26, 0, 0.16);
    this.model.weaponPivot.rotation.set(-0.34, 0, -0.14);
    this.model.leftElbowPivot.rotation.set(
      DEFAULT_LEFT_ELBOW.x,
      DEFAULT_LEFT_ELBOW.y,
      DEFAULT_LEFT_ELBOW.z
    );
    this.model.rightElbowPivot.rotation.set(
      DEFAULT_RIGHT_ELBOW.x,
      DEFAULT_RIGHT_ELBOW.y,
      DEFAULT_RIGHT_ELBOW.z
    );
    this.model.club.rotation.set(
      DEFAULT_CLUB_ROT.x,
      DEFAULT_CLUB_ROT.y,
      DEFAULT_CLUB_ROT.z
    );
    this.model.shadowDisc.position.set(0, 0.02, 0);
    this.model.shadowDisc.scale.set(1, 1, 1);
    this.model.eyeMat.color.setHex(0xa8e8ff);
    this.model.hpFill.scale.x = 1;
    this.model.hpBarGroup.visible = false;
    this.model.root.visible = true;
    this.syncTransform();
  }

  isAttacking() {
    return false;
  }

  isStunnedOpening() {
    return this.state === TrollState.JUMP_LAND;
  }

  _isInAttackCommit() {
    return (
      this.state === TrollState.JUMP_WINDUP ||
      this.state === TrollState.JUMP_AIR ||
      this.state === TrollState.JUMP_LAND ||
      this.state === TrollState.JUMP_STAND_UP ||
      this.state === TrollState.DOUBLE_SLAM_WINDUP ||
      this.state === TrollState.DOUBLE_SLAM_HIT1 ||
      this.state === TrollState.DOUBLE_SLAM_MID_RAISE ||
      this.state === TrollState.DOUBLE_SLAM_HIT2 ||
      this.state === TrollState.WIDE_WINDUP ||
      this.state === TrollState.WIDE_SWING
    );
  }

  applyKnockback(dx, dz, force) {
    super.applyKnockback(dx, dz, force * TROLL.knockbackResistance);
  }

  applyStun(duration = TROLL.stunDuration) {
    if (!this.alive) return false;
    // Do not interrupt mid-air leap or post-leap back-stun so animation & physics never stall
    if (
      this.state === TrollState.JUMP_AIR ||
      this.state === TrollState.JUMP_LAND ||
      this.state === TrollState.JUMP_STAND_UP
    ) {
      return false;
    }
    this.hitChecked = true;
    this.state = TrollState.STUNNED;
    this.stateTimer = Math.max(this.stateTimer, duration);
    this.attackDelayTimer = randomAttackDelay();
    return true;
  }

  damage(amount, isCrit = false) {
    const killed = super.damage(amount);
    if (!this.alive) {
      this.state = TrollState.DEAD;
      this.stateTimer = 0;
      this.model.hpBarGroup.visible = false;
    } else {
      if (!this.aggroed) {
        this.aggroed = true;
        this.state = TrollState.CHASE;
        this.onAggro?.(this);
      }
      // Heavy hyper-armor during attacks; only crits stagger when not committed to an attack
      if (
        isCrit &&
        this.state !== TrollState.STUNNED &&
        !this._isInAttackCommit()
      ) {
        this.state = TrollState.STAGGER;
        this.stateTimer = TROLL.staggerDuration;
      }
    }
    this.model.hpFill.scale.x = Math.max(0.001, this.hp / this.maxHp);
    return killed;
  }

  _startJumpSlam(angleToPlayer) {
    this.lastAttack = 'jump_slam';
    this.state = TrollState.JUMP_WINDUP;
    this.stateTimer = TROLL.jumpWindupDuration;
    this.hitChecked = false;
    this.facing = angleToPlayer;
  }

  _startDoubleSlam(angleToPlayer) {
    this.lastAttack = 'double_slam';
    this.state = TrollState.DOUBLE_SLAM_WINDUP;
    this.stateTimer = TROLL.doubleSlamWindupDuration;
    this.hitChecked = false;
    this.swingSoundPlayed = false;
    this.facing = angleToPlayer;
  }

  _startWideArc(angleToPlayer) {
    this.lastAttack = 'wide_arc';
    this.state = TrollState.WIDE_WINDUP;
    this.stateTimer = TROLL.wideWindupDuration;
    this.hitChecked = false;
    this.swingSoundPlayed = false;
    this.facing = angleToPlayer;
  }

  _chooseAttack(dist, angleToPlayer) {
    // Mainly club attacks: ground smash (double_slam) or arc swing (wide_arc)
    const pool = [];
    if (dist <= TROLL.doubleSlamTriggerRange) {
      pool.push('double_slam');
    }
    if (dist <= TROLL.wideTriggerRange) {
      pool.push('wide_arc');
    }
    if (pool.length === 0) return false;

    // Avoid repeating the same attack twice in a row when alternatives are available
    let filtered = pool.filter((a) => a !== this.lastAttack);
    if (filtered.length === 0) filtered = pool;

    const picked = filtered[Math.floor(Math.random() * filtered.length)];
    if (picked === 'double_slam') {
      this._startDoubleSlam(angleToPlayer);
    } else {
      this._startWideArc(angleToPlayer);
    }
    return true;
  }

  update(dt, player, camera, obstacles = []) {
    this.animTime += dt;
    this.updateFlash(dt);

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

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const angleToPlayer = Math.atan2(dx, dz);
    const dirX = dist > 0.0001 ? dx / dist : 0;
    const dirZ = dist > 0.0001 ? dz / dist : 1;

    this.vx = 0;
    this.vz = 0;

    if (!player.alive && this.state !== TrollState.IDLE) {
      this.state = TrollState.IDLE;
      this.aggroed = false;
      this.model.body.position.y = 0.02;
      this.model.shadowDisc.scale.set(1, 1, 1);
    }

    switch (this.state) {
      case TrollState.IDLE: {
        this.model.eyeMat.color.setHex(0xa8e8ff);
        this.idleLookTimer -= dt;
        if (this.idleLookTimer <= 0) {
          this.idleLookTimer = 2.0 + Math.random() * 1.8;
          this.idleTargetFacing = (Math.random() - 0.5) * 1.0;
        }
        this.facing = lerpAngle(this.facing, this.idleTargetFacing, 1.8 * dt);

        if (
          player.alive &&
          dist <= TROLL.aggroRadius &&
          hasLineOfSight(this.x, this.z, player.x, player.z, obstacles)
        ) {
          this.aggroed = true;
          this.state = TrollState.CHASE;
          this.onAggro?.(this);
        }
        this._animateIdle(dt);
        break;
      }

      case TrollState.CHASE: {
        this.model.eyeMat.color.setHex(0x8be2ff);
        this.facing = lerpAngle(this.facing, angleToPlayer, 4.8 * dt);

        if (dist > TROLL.leashRadius) {
          this.aggroed = false;
          this.state = TrollState.IDLE;
          break;
        }

        // After 5 club attacks, jump smash toward the player
        if (this.clubAttackCount >= TROLL.attacksBeforeJump) {
          if (this.attackDelayTimer <= 0 && dist <= TROLL.jumpMaxRange) {
            this._startJumpSlam(angleToPlayer);
            break;
          }
        } else if (this.attackDelayTimer <= 0 && dist <= TROLL.wideTriggerRange) {
          if (this._chooseAttack(dist, angleToPlayer)) {
            break;
          }
        }

        // Slow heavy approach toward the player, or stop and delay when close
        if (dist > TROLL.preferredStandoff) {
          this.vx = dirX * TROLL.moveSpeed;
          this.vz = dirZ * TROLL.moveSpeed;
          this._animateWalk(dt);
        } else {
          this._animateIdle(dt);
        }
        break;
      }

      // --- Attack 1: Slow Jump Slam -> lands on its back stunned for 3s ---
      case TrollState.JUMP_WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.jumpWindupDuration);
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.25), 2);

        // Track player in the first half of crouch, then lock target landing spot so player can dash out
        if (progress < 0.55) {
          this.facing = lerpAngle(this.facing, angleToPlayer, 6.5 * dt);
        }

        // Deep coiled crouch: drop pelvis, bend hips forward & knees backward, hunch spine/chest
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.11 * ease;
        this.model.pelvisPivot.rotation.set(0.14 * ease, 0, 0);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(0.05 + 0.22 * ease, 0, 0);
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(0.04 + 0.14 * ease, 0, 0);
        this.model.neckPivot.rotation.set(-0.18 * ease, 0, 0);
        this.model.head.rotation.set(-0.16 * ease, 0, 0);
        this.model.leftLegPivot.rotation.x = DEFAULT_LEFT_HIP - 0.48 * ease;
        this.model.rightLegPivot.rotation.x = DEFAULT_RIGHT_HIP - 0.48 * ease;
        this.model.leftKneePivot.rotation.x = DEFAULT_LEFT_KNEE + 0.72 * ease;
        this.model.rightKneePivot.rotation.x = DEFAULT_RIGHT_KNEE + 0.72 * ease;
        // Flare both arms outward-forward with bent elbows while coiling
        this.model.leftArmPivot.rotation.set(-0.26 - 0.34 * ease, 0, 0.16 + 0.52 * ease);
        this.model.weaponPivot.rotation.set(-0.34 - 0.38 * ease, 0, -0.14 - 0.52 * ease);
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.35 * ease,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.rightElbowPivot.rotation.set(
          DEFAULT_RIGHT_ELBOW.x - 0.32 * ease,
          0,
          DEFAULT_RIGHT_ELBOW.z
        );
        this.model.club.rotation.set(
          DEFAULT_CLUB_ROT.x - 0.24 * ease,
          0,
          DEFAULT_CLUB_ROT.z
        );
        this.model.eyeMat.color.setHex(progress > 0.6 ? 0xfff2a6 : 0x7fd8ff);

        if (this.stateTimer <= 0) {
          // Lock jump landing trajectory toward player's current spot (clamped to leap range & trail)
          const leapDist = Math.min(TROLL.jumpMaxRange * 0.9, Math.max(0.8, dist - 0.45));
          const maxX = WORLD.halfWidth - this.radius - 0.3;
          const targetX = Math.max(-maxX, Math.min(maxX, this.x + dirX * leapDist));
          const targetZ = this.z + dirZ * leapDist;
          this.jumpVelX = (targetX - this.x) / TROLL.jumpAirDuration;
          this.jumpVelZ = (targetZ - this.z) / TROLL.jumpAirDuration;
          this.facing = Math.atan2(targetX - this.x, targetZ - this.z);
          this.state = TrollState.JUMP_AIR;
          this.stateTimer = TROLL.jumpAirDuration;
          this.hitChecked = false;
          this.onHeavySwing?.(this);
        }
        break;
      }

      case TrollState.JUMP_AIR: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.jumpAirDuration);
        const arc = Math.sin(progress * Math.PI);

        this.vx = this.jumpVelX;
        this.vz = this.jumpVelZ;

        // Rise smoothly, then transition body base height to 0.46 so landing flat on back sits flush
        const backLandHeight = 0.02 + Math.max(0, (progress - 0.55) / 0.45) * 0.44;
        this.model.body.position.y = backLandHeight + arc * TROLL.jumpHeight;
        this.model.shadowDisc.scale.setScalar(1 - arc * 0.34);
        this.model.eyeMat.color.setHex(0xffffff);

        if (progress < 0.45) {
          // Rising: explode out of crouch, arch spine back, tuck knees slightly
          const u = progress / 0.45;
          const lift = 1 - Math.pow(1 - u, 2);
          this.model.body.position.z = 0.18 * lift;
          this.model.body.rotation.x = -0.35 * lift;
          this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.11 * (1 - lift);
          this.model.pelvisPivot.rotation.set(0.14 * (1 - lift), 0, 0);
          this.model.spinePivot.position.y = SPINE_BASE_Y;
          this.model.spinePivot.rotation.set(0.27 * (1 - lift) - 0.10 * lift, 0, 0);
          this.model.chestPivot.position.y = CHEST_BASE_Y;
          this.model.chestPivot.rotation.set(0.18 * (1 - lift) - 0.08 * lift, 0, 0);
          this.model.neckPivot.rotation.set(-0.18 * (1 - lift), 0, 0);
          this.model.head.rotation.set(-0.16 * (1 - lift) - 0.1 * lift, 0, 0);
          this.model.leftLegPivot.rotation.x = -0.57 * (1 - lift) + 0.12 * lift;
          this.model.rightLegPivot.rotation.x = -0.57 * (1 - lift) + 0.06 * lift;
          this.model.leftKneePivot.rotation.x = 0.90 * (1 - lift) + 0.48 * lift;
          this.model.rightKneePivot.rotation.x = 0.90 * (1 - lift) + 0.42 * lift;
          this.model.leftArmPivot.rotation.set(-0.6 * (1 - lift), 0, 0.68 + 0.68 * lift);
          this.model.weaponPivot.rotation.set(-0.72 * (1 - lift), 0, -0.66 - 0.68 * lift);
          this.model.leftElbowPivot.rotation.set(
            (DEFAULT_LEFT_ELBOW.x - 0.35) * (1 - lift) - 0.15 * lift,
            0,
            DEFAULT_LEFT_ELBOW.z * (1 - lift) - 0.15 * lift
          );
          this.model.rightElbowPivot.rotation.set(
            (DEFAULT_RIGHT_ELBOW.x - 0.32) * (1 - lift) - 0.12 * lift,
            0,
            DEFAULT_RIGHT_ELBOW.z * (1 - lift) + 0.15 * lift
          );
          this.model.club.rotation.set(
            DEFAULT_CLUB_ROT.x,
            0,
            DEFAULT_CLUB_ROT.z * (1 - lift)
          );
          this.model.shadowDisc.position.z = 0;
        } else {
          // Descending: rotate onto its back and shift forward so the stomach sits at center
          const u = (progress - 0.45) / 0.55;
          const flip = u * u * (3 - 2 * u);
          this.model.body.position.z = 0.18 + 0.67 * flip; // reaches +0.85 (stomach centered)
          this.model.body.rotation.x = -0.35 - 1.17 * flip; // reaches -1.52 (flat on back)
          this.model.pelvisPivot.position.y = PELVIS_BASE_Y;
          this.model.pelvisPivot.rotation.set(0, 0, 0);
          this.model.spinePivot.position.y = SPINE_BASE_Y;
          this.model.spinePivot.rotation.set(-0.10 * (1 - flip), 0, 0);
          this.model.chestPivot.position.y = CHEST_BASE_Y;
          this.model.chestPivot.rotation.set(-0.08 * (1 - flip), 0, 0);
          this.model.neckPivot.rotation.set(0, 0, 0);
          this.model.head.rotation.set(-0.1 * (1 - flip), 0, 0);
          this.model.leftLegPivot.rotation.x = 0.12 * (1 - flip) - 0.12 * flip;
          this.model.rightLegPivot.rotation.x = 0.06 * (1 - flip) - 0.10 * flip;
          this.model.leftKneePivot.rotation.x = 0.48 * (1 - flip) + 0.24 * flip;
          this.model.rightKneePivot.rotation.x = 0.42 * (1 - flip) + 0.22 * flip;
          this.model.leftArmPivot.rotation.set(0, 0, 1.36 + 0.08 * flip);
          this.model.weaponPivot.rotation.set(0, 0, -1.36 - 0.08 * flip);
          this.model.leftElbowPivot.rotation.set(-0.15, 0, -0.15);
          this.model.rightElbowPivot.rotation.set(-0.12, 0, 0.15);
          this.model.club.rotation.set(DEFAULT_CLUB_ROT.x, 0, 0);
          this.model.shadowDisc.position.z = 0;
        }

        if (this.stateTimer <= 0) {
          this.model.body.position.set(0, 0.46, 0.85);
          this.model.body.rotation.x = -1.52;
          this.model.shadowDisc.position.z = 0;
          this.model.shadowDisc.scale.set(1.22, 1.22, 1.22);
          this.state = TrollState.JUMP_LAND;
          this.stateTimer = TROLL.jumpLandStunDuration;
          if (!this.hitChecked) {
            this.hitChecked = true;
            const impactX = this.x + Math.sin(this.facing) * 0.4;
            const impactZ = this.z + Math.cos(this.facing) * 0.4;
            this.onGroundSlam?.(this, {
              impactX,
              impactZ,
              range: TROLL.jumpSlamRadius,
              damage: TROLL.jumpSlamDamage,
              knockback: TROLL.jumpSlamKnockback,
              shake: TROLL.jumpSlamShake,
              isAoE: true,
              isHeavy: true,
            });
          }
        }
        break;
      }

      case TrollState.JUMP_LAND: {
        this.stateTimer -= dt;
        const elapsed = TROLL.jumpLandStunDuration - Math.max(0, this.stateTimer);
        // Tiny heavy impact settle bounce right after crashing onto its back
        const settleBounce = Math.exp(-elapsed * 8.5) * Math.sin(elapsed * 22) * 0.08;
        const dizzy = Math.sin(this.animTime * 4.2);

        this.model.body.position.set(0, 0.46 + Math.max(0, settleBounce), 0.85);
        this.model.body.rotation.x = -1.52;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y;
        this.model.pelvisPivot.rotation.set(0, 0, dizzy * 0.02);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(0, 0, dizzy * 0.03);
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(0.04 * Math.sin(this.animTime * 3.0), 0, dizzy * 0.02);
        this.model.neckPivot.rotation.set(0.04, dizzy * 0.10, 0);
        this.model.head.rotation.set(0.08 * Math.sin(this.animTime * 3.1), dizzy * 0.24, 0);
        this.model.leftLegPivot.rotation.x = -0.12 + 0.06 * Math.sin(this.animTime * 2.8);
        this.model.rightLegPivot.rotation.x = -0.10 - 0.06 * Math.sin(this.animTime * 2.8);
        this.model.leftKneePivot.rotation.x = 0.24 + 0.08 * Math.abs(Math.sin(this.animTime * 2.8));
        this.model.rightKneePivot.rotation.x = 0.22 + 0.08 * Math.abs(Math.cos(this.animTime * 2.8));
        // Both hands splayed flat out to the sides with slightly bent elbows
        this.model.leftArmPivot.rotation.set(0, 0, 1.44);
        this.model.weaponPivot.rotation.set(0, 0, -1.44);
        this.model.leftElbowPivot.rotation.set(-0.18, 0, -0.15);
        this.model.rightElbowPivot.rotation.set(-0.16, 0, 0.15);
        this.model.club.rotation.set(DEFAULT_CLUB_ROT.x, 0, 0);
        this.model.shadowDisc.position.z = 0;
        this.model.shadowDisc.scale.setScalar(1.15 + Math.max(0, settleBounce) * 0.4);
        this.model.eyeMat.color.setHex(Math.sin(this.animTime * 8) > 0 ? 0xf5d66b : 0x5c5338);

        if (this.stateTimer <= 0) {
          this.state = TrollState.JUMP_STAND_UP;
          this.stateTimer = TROLL.jumpStandUpDuration;
        }
        break;
      }

      case TrollState.JUMP_STAND_UP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.jumpStandUpDuration);
        const rise = progress * progress * (3 - 2 * progress);

        this.model.body.position.set(0, 0.46 * (1 - rise) + 0.02 * rise, 0.85 * (1 - rise));
        this.model.body.rotation.x = -1.52 * (1 - rise);
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y;
        this.model.pelvisPivot.rotation.set(0, 0, 0);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(0.05 * rise, 0, 0);
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(0.04 * rise, 0, 0);
        this.model.neckPivot.rotation.set(0, 0, 0);
        this.model.head.rotation.set(0, 0, 0);
        this.model.leftLegPivot.rotation.x = -0.12 * (1 - rise) + DEFAULT_LEFT_HIP * rise;
        this.model.rightLegPivot.rotation.x = -0.10 * (1 - rise) + DEFAULT_RIGHT_HIP * rise;
        this.model.leftKneePivot.rotation.x = 0.24 * (1 - rise) + DEFAULT_LEFT_KNEE * rise;
        this.model.rightKneePivot.rotation.x = 0.22 * (1 - rise) + DEFAULT_RIGHT_KNEE * rise;
        this.model.leftArmPivot.rotation.set(
          -0.26 * rise,
          0,
          1.44 * (1 - rise) + 0.16 * rise
        );
        this.model.weaponPivot.rotation.set(
          -0.34 * rise,
          0,
          -1.44 * (1 - rise) - 0.14 * rise
        );
        this.model.leftElbowPivot.rotation.set(
          -0.18 * (1 - rise) + DEFAULT_LEFT_ELBOW.x * rise,
          0,
          -0.15 * (1 - rise) + DEFAULT_LEFT_ELBOW.z * rise
        );
        this.model.rightElbowPivot.rotation.set(
          -0.16 * (1 - rise) + DEFAULT_RIGHT_ELBOW.x * rise,
          0,
          0.15 * (1 - rise) + DEFAULT_RIGHT_ELBOW.z * rise
        );
        this.model.club.rotation.set(
          DEFAULT_CLUB_ROT.x,
          0,
          DEFAULT_CLUB_ROT.z * rise
        );
        this.model.shadowDisc.position.z = 0;
        this.model.shadowDisc.scale.setScalar(1.15 * (1 - rise) + rise);
        this.model.eyeMat.color.setHex(0x8be2ff);

        if (this.stateTimer <= 0) {
          this.clubAttackCount = 0;
          this.attackDelayTimer = randomAttackDelay();
          this.state = TrollState.CHASE;
        }
        break;
      }

      // --- Attack 2: Hold Weapon Overhead (weapon arm only) & Slam Ground Twice ---
      case TrollState.DOUBLE_SLAM_WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.doubleSlamWindupDuration);
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.25), 2);
        const tremble = Math.sin(this.animTime * 38) * 0.04 * progress;

        if (progress < 0.3) {
          this.facing = lerpAngle(this.facing, angleToPlayer, 6.0 * dt);
        }

        // Rear pelvis, spine & chest back while weapon arm hoists high overhead with bent elbow
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.03 * ease;
        this.model.pelvisPivot.rotation.set(-0.08 * ease, -0.06 * ease, 0.02 * ease);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          0.05 - 0.22 * ease,
          -0.12 * ease,
          0.04 * ease + tremble * 0.35
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          0.04 - 0.18 * ease,
          -0.12 * ease,
          0.04 * ease + tremble * 0.35
        );
        this.model.neckPivot.rotation.set(-0.12 * ease, 0.10 * ease, 0);
        this.model.head.rotation.set(-0.12 * ease, 0.08 * ease, 0);
        this.model.leftLegPivot.rotation.x = DEFAULT_LEFT_HIP - 0.14 * ease;
        this.model.rightLegPivot.rotation.x = DEFAULT_RIGHT_HIP + 0.06 * ease;
        this.model.leftKneePivot.rotation.x = DEFAULT_LEFT_KNEE + 0.26 * ease;
        this.model.rightKneePivot.rotation.x = DEFAULT_RIGHT_KNEE + 0.10 * ease;
        // Off-hand stays down at the side for balance with bent elbow
        this.model.leftArmPivot.rotation.set(-0.26 + 0.44 * ease, 0, 0.16 + 0.12 * ease);
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.22 * ease,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(-0.34 - 2.31 * ease + tremble, 0, -0.14 + 0.06 * ease);
        this.model.rightElbowPivot.rotation.set(
          DEFAULT_RIGHT_ELBOW.x - 0.20 * ease,
          0,
          0.52 - 0.04 * ease
        );
        this.model.club.rotation.set(
          DEFAULT_CLUB_ROT.x + 1.53 * ease,
          0,
          DEFAULT_CLUB_ROT.z
        );
        this.model.eyeMat.color.setHex(progress > 0.65 ? 0xfff2a6 : 0x7fd8ff);

        if (this.stateTimer <= 0) {
          this.state = TrollState.DOUBLE_SLAM_HIT1;
          this.stateTimer = TROLL.doubleSlamHit1Duration;
          this.hitChecked = false;
          this.onHeavySwing?.(this);
        }
        break;
      }

      case TrollState.DOUBLE_SLAM_HIT1: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.doubleSlamHit1Duration);
        const slamEase = 1 - Math.pow(1 - progress, 3);

        // Violently drive pelvis, spine, chest & club forward/down into the ground
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.03 - 0.05 * slamEase;
        this.model.pelvisPivot.rotation.set(-0.08 + 0.18 * slamEase, -0.06 + 0.16 * slamEase, 0.02 - 0.05 * slamEase);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          -0.17 + 0.42 * slamEase,
          -0.12 + 0.26 * slamEase,
          0.04 - 0.08 * slamEase
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          -0.14 + 0.34 * slamEase,
          -0.12 + 0.28 * slamEase,
          0.04 - 0.08 * slamEase
        );
        this.model.neckPivot.rotation.set(-0.12 + 0.26 * slamEase, 0.10 - 0.18 * slamEase, 0);
        this.model.head.rotation.set(-0.12 + 0.24 * slamEase, 0.08 - 0.14 * slamEase, 0);
        this.model.leftLegPivot.rotation.x = -0.23 + 0.10 * slamEase;
        this.model.rightLegPivot.rotation.x = -0.03 - 0.24 * slamEase;
        this.model.leftKneePivot.rotation.x = 0.44 - 0.10 * slamEase;
        this.model.rightKneePivot.rotation.x = 0.28 + 0.26 * slamEase;
        this.model.leftArmPivot.rotation.set(0.18 + 0.16 * slamEase, 0, 0.28 + 0.04 * slamEase);
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.22 + 0.14 * slamEase,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(-2.65 + 1.55 * slamEase, 0, -0.08);
        this.model.rightElbowPivot.rotation.set(-0.58 + 0.36 * slamEase, 0, 0.48);
        this.model.club.rotation.set(2.85 - 0.03 * slamEase, 0, DEFAULT_CLUB_ROT.z);
        this.model.eyeMat.color.setHex(0xffffff);

        if (!this.hitChecked && progress >= 0.56) {
          this.hitChecked = true;
          const impactX = this.x + Math.sin(this.facing) * TROLL.doubleSlamImpactForward;
          const impactZ = this.z + Math.cos(this.facing) * TROLL.doubleSlamImpactForward;
          this.onGroundSlam?.(this, {
            impactX,
            impactZ,
            range: TROLL.doubleSlamRange,
            arcHalfRad: TROLL.doubleSlamArcHalfRad,
            impactRadius: TROLL.doubleSlamImpactRadius,
            damage: TROLL.doubleSlamDamage,
            knockback: TROLL.doubleSlamKnockback,
            shake: TROLL.doubleSlamShake1,
            isAoE: false,
            isHeavy: false,
          });
        }

        if (this.stateTimer <= 0) {
          this.state = TrollState.DOUBLE_SLAM_MID_RAISE;
          this.stateTimer = TROLL.doubleSlamMidRaiseDuration;
        }
        break;
      }

      case TrollState.DOUBLE_SLAM_MID_RAISE: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.doubleSlamMidRaiseDuration);
        const raiseEase = 1 - Math.pow(1 - progress, 2);

        // Slight tracking between slams while hoisting weapon arm, spine & chest back up
        if (progress < 0.72) {
          this.facing = lerpAngle(this.facing, angleToPlayer, 3.2 * dt);
        }

        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.08 + 0.05 * raiseEase;
        this.model.pelvisPivot.rotation.set(0.10 - 0.18 * raiseEase, 0.10 - 0.16 * raiseEase, -0.03 + 0.05 * raiseEase);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          0.25 - 0.44 * raiseEase,
          0.14 - 0.28 * raiseEase,
          -0.04 + 0.09 * raiseEase
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          0.20 - 0.36 * raiseEase,
          0.16 - 0.30 * raiseEase,
          -0.04 + 0.09 * raiseEase
        );
        this.model.neckPivot.rotation.set(0.14 - 0.28 * raiseEase, -0.08 + 0.18 * raiseEase, 0);
        this.model.head.rotation.set(0.12 - 0.26 * raiseEase, -0.06 + 0.14 * raiseEase, 0);
        this.model.leftLegPivot.rotation.x = -0.13 - 0.10 * raiseEase;
        this.model.rightLegPivot.rotation.x = -0.27 + 0.24 * raiseEase;
        this.model.leftKneePivot.rotation.x = 0.34 + 0.12 * raiseEase;
        this.model.rightKneePivot.rotation.x = 0.54 - 0.26 * raiseEase;
        this.model.leftArmPivot.rotation.set(0.34 - 0.16 * raiseEase, 0, 0.32 - 0.04 * raiseEase);
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.08 - 0.14 * raiseEase,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(-1.1 - 1.6 * raiseEase, 0, -0.08);
        this.model.rightElbowPivot.rotation.set(-0.22 - 0.36 * raiseEase, 0, 0.48);
        this.model.club.rotation.set(2.82 + 0.04 * raiseEase, 0, DEFAULT_CLUB_ROT.z);
        this.model.eyeMat.color.setHex(progress > 0.55 ? 0xfff2a6 : 0x7fd8ff);

        if (this.stateTimer <= 0) {
          this.state = TrollState.DOUBLE_SLAM_HIT2;
          this.stateTimer = TROLL.doubleSlamHit2Duration;
          this.hitChecked = false;
          this.onHeavySwing?.(this);
        }
        break;
      }

      case TrollState.DOUBLE_SLAM_HIT2: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.doubleSlamHit2Duration);
        const slamEase = 1 - Math.pow(1 - progress, 3);

        // Second heavy downward slam of pelvis, spine, chest & club
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.03 - 0.06 * slamEase;
        this.model.pelvisPivot.rotation.set(-0.08 + 0.20 * slamEase, -0.06 + 0.18 * slamEase, 0.02 - 0.06 * slamEase);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          -0.19 + 0.46 * slamEase,
          -0.14 + 0.30 * slamEase,
          0.05 - 0.10 * slamEase
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          -0.16 + 0.38 * slamEase,
          -0.14 + 0.32 * slamEase,
          0.05 - 0.10 * slamEase
        );
        this.model.neckPivot.rotation.set(-0.14 + 0.30 * slamEase, 0.10 - 0.20 * slamEase, 0);
        this.model.head.rotation.set(-0.14 + 0.28 * slamEase, 0.08 - 0.16 * slamEase, 0);
        this.model.leftLegPivot.rotation.x = -0.23 + 0.10 * slamEase;
        this.model.rightLegPivot.rotation.x = -0.03 - 0.26 * slamEase;
        this.model.leftKneePivot.rotation.x = 0.46 - 0.10 * slamEase;
        this.model.rightKneePivot.rotation.x = 0.28 + 0.28 * slamEase;
        this.model.leftArmPivot.rotation.set(0.18 + 0.18 * slamEase, 0, 0.28 + 0.06 * slamEase);
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.22 + 0.14 * slamEase,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(-2.7 + 1.6 * slamEase, 0, -0.08);
        this.model.rightElbowPivot.rotation.set(-0.58 + 0.36 * slamEase, 0, 0.48);
        this.model.club.rotation.set(2.86 - 0.04 * slamEase, 0, DEFAULT_CLUB_ROT.z);
        this.model.eyeMat.color.setHex(0xffffff);

        if (!this.hitChecked && progress >= 0.5) {
          this.hitChecked = true;
          const impactX = this.x + Math.sin(this.facing) * TROLL.doubleSlamImpactForward;
          const impactZ = this.z + Math.cos(this.facing) * TROLL.doubleSlamImpactForward;
          this.onGroundSlam?.(this, {
            impactX,
            impactZ,
            range: TROLL.doubleSlamRange,
            arcHalfRad: TROLL.doubleSlamArcHalfRad,
            impactRadius: TROLL.doubleSlamImpactRadius + 0.15,
            damage: TROLL.doubleSlamDamage,
            knockback: TROLL.doubleSlamKnockback * 1.15,
            shake: TROLL.doubleSlamShake2,
            isAoE: false,
            isHeavy: true,
          });
        }

        if (this.stateTimer <= 0) {
          this.clubAttackCount += 1;
          this.state = TrollState.RECOVER;
          this.stateTimer = TROLL.recoverDuration;
          this.attackDelayTimer = randomAttackDelay();
        }
        break;
      }

      // --- Attack 3: Side Windup & Horizontal Outward Wide Arc Sweep ---
      case TrollState.WIDE_WINDUP: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.wideWindupDuration);
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.25), 2);
        const tremble = Math.sin(this.animTime * 36) * 0.03 * progress;

        if (progress < 0.3) {
          this.facing = lerpAngle(this.facing, angleToPlayer, 5.5 * dt);
        }

        // Coil pelvis, spine & chest strongly to the right (-X) with loaded knee bend
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.05 * ease;
        this.model.pelvisPivot.rotation.set(0.06 * ease, -0.22 * ease, -0.04 * ease);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          0.05 + 0.08 * ease,
          -0.36 * ease + tremble * 0.6,
          -0.04 * ease
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          0.04 + 0.06 * ease,
          -0.42 * ease + tremble * 0.6,
          -0.04 * ease
        );
        this.model.neckPivot.rotation.set(0.02 * ease, 0.28 * ease, 0);
        this.model.head.rotation.set(0.02 * ease, 0.24 * ease, 0);
        this.model.leftLegPivot.rotation.x = DEFAULT_LEFT_HIP + 0.06 * ease;
        this.model.rightLegPivot.rotation.x = DEFAULT_RIGHT_HIP - 0.20 * ease;
        this.model.leftKneePivot.rotation.x = DEFAULT_LEFT_KNEE + 0.14 * ease;
        this.model.rightKneePivot.rotation.x = DEFAULT_RIGHT_KNEE + 0.34 * ease;
        this.model.leftArmPivot.rotation.set(
          -0.26 - 0.34 * ease,
          0.35 * ease,
          0.16 + 0.24 * ease
        );
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.28 * ease,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(
          -0.34 * (1 - ease),
          -0.35 * ease,
          -0.14 - 1.28 * ease
        );
        this.model.rightElbowPivot.rotation.set(
          DEFAULT_RIGHT_ELBOW.x + 0.22 * ease,
          0,
          DEFAULT_RIGHT_ELBOW.z - 0.38 * ease
        );
        this.model.club.rotation.set(
          DEFAULT_CLUB_ROT.x + 1.64 * ease,
          0,
          DEFAULT_CLUB_ROT.z * (1 - ease)
        );
        this.model.eyeMat.color.setHex(progress > 0.65 ? 0xfff2a6 : 0x7fd8ff);

        if (this.stateTimer <= 0) {
          this.state = TrollState.WIDE_SWING;
          this.stateTimer = TROLL.wideSwingDuration;
          this.hitChecked = false;
          this.onHeavySwing?.(this);
        }
        break;
      }

      case TrollState.WIDE_SWING: {
        this.stateTimer -= dt;
        const progress = 1 - Math.max(0, this.stateTimer / TROLL.wideSwingDuration);
        const sweep = 1 - Math.pow(1 - Math.min(1, progress * 1.18), 3);

        // Whip pelvis, spine, chest & horizontally-extended club across from right (-X) to left (+X)
        this.model.body.position.y = 0.02;
        this.model.body.rotation.x = 0;
        this.model.pelvisPivot.position.y = PELVIS_BASE_Y - 0.05 - 0.03 * Math.sin(progress * Math.PI);
        this.model.pelvisPivot.rotation.set(0.06, -0.22 + 0.44 * sweep, -0.04 + 0.08 * sweep);
        this.model.spinePivot.position.y = SPINE_BASE_Y;
        this.model.spinePivot.rotation.set(
          0.13 + 0.06 * Math.sin(progress * Math.PI),
          -0.36 + 0.80 * sweep,
          -0.04 + 0.08 * sweep
        );
        this.model.chestPivot.position.y = CHEST_BASE_Y;
        this.model.chestPivot.rotation.set(
          0.10 + 0.06 * Math.sin(progress * Math.PI),
          -0.42 + 0.92 * sweep,
          -0.04 + 0.08 * sweep
        );
        this.model.neckPivot.rotation.set(0.02, 0.28 - 0.56 * sweep, 0);
        this.model.head.rotation.set(0.02, 0.24 - 0.52 * sweep, 0);
        this.model.leftLegPivot.rotation.x = -0.03 - 0.24 * sweep;
        this.model.rightLegPivot.rotation.x = -0.29 + 0.26 * sweep;
        this.model.leftKneePivot.rotation.x = 0.32 + 0.20 * sweep;
        this.model.rightKneePivot.rotation.x = 0.52 - 0.24 * sweep;
        this.model.leftArmPivot.rotation.set(
          -0.6 + 1.12 * sweep,
          0.35 - 0.75 * sweep,
          0.4 + 0.04 * sweep
        );
        this.model.leftElbowPivot.rotation.set(
          DEFAULT_LEFT_ELBOW.x - 0.28 + 0.16 * sweep,
          0,
          DEFAULT_LEFT_ELBOW.z
        );
        this.model.weaponPivot.rotation.set(
          0,
          -0.35 + 2.45 * sweep,
          -1.42 - 0.04 * Math.sin(progress * Math.PI)
        );
        this.model.rightElbowPivot.rotation.set(-0.14, 0, 0.14);
        this.model.club.rotation.set(2.96, 0, 0);
        this.model.eyeMat.color.setHex(0xffffff);

        // Slight heavy step into the wide cleave
        if (dist > TROLL.preferredStandoff * 0.82 && progress < 0.65) {
          const fX = Math.sin(this.facing);
          const fZ = Math.cos(this.facing);
          this.vx = fX * 2.1;
          this.vz = fZ * 2.1;
        }

        if (!this.hitChecked && progress >= 0.4) {
          this.hitChecked = true;
          this.onWideArcHit?.(this, {
            range: TROLL.wideArcRange,
            arcHalfRad: TROLL.wideArcHalfRad,
            damage: TROLL.wideArcDamage,
            knockback: TROLL.wideArcKnockback,
            shake: TROLL.wideArcShake,
            isAoE: false,
          });
        }

        if (this.stateTimer <= 0) {
          this.clubAttackCount += 1;
          this.state = TrollState.RECOVER;
          this.stateTimer = TROLL.recoverDuration;
          this.attackDelayTimer = randomAttackDelay();
        }
        break;
      }

      case TrollState.RECOVER: {
        this.stateTimer -= dt;
        this.model.eyeMat.color.setHex(0x8be2ff);
        this._relaxPose(dt, 6.5);

        if (this.stateTimer <= 0) {
          this.state = TrollState.CHASE;
        }
        break;
      }

      case TrollState.STAGGER: {
        this.stateTimer -= dt;
        const k = Math.min(1, 14 * dt);
        this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
        this.model.pelvisPivot.position.y += (PELVIS_BASE_Y - 0.04 - this.model.pelvisPivot.position.y) * k;
        this.model.pelvisPivot.rotation.x += (-0.08 - this.model.pelvisPivot.rotation.x) * k;
        this.model.pelvisPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.pelvisPivot.rotation.z *= Math.exp(-10 * dt);
        this.model.spinePivot.rotation.x += (-0.18 - this.model.spinePivot.rotation.x) * k;
        this.model.spinePivot.rotation.y *= Math.exp(-10 * dt);
        this.model.spinePivot.rotation.z *= Math.exp(-10 * dt);
        this.model.chestPivot.rotation.x += (-0.16 - this.model.chestPivot.rotation.x) * k;
        this.model.chestPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.chestPivot.rotation.z *= Math.exp(-10 * dt);
        this.model.neckPivot.rotation.x += (-0.14 - this.model.neckPivot.rotation.x) * k;
        this.model.head.rotation.x += (-0.16 - this.model.head.rotation.x) * k;
        this.model.leftLegPivot.rotation.x += (-0.22 - this.model.leftLegPivot.rotation.x) * k;
        this.model.rightLegPivot.rotation.x += (-0.18 - this.model.rightLegPivot.rotation.x) * k;
        this.model.leftKneePivot.rotation.x += (0.38 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.32 - this.model.rightKneePivot.rotation.x) * k;
        this.model.leftElbowPivot.rotation.x += (-0.52 - this.model.leftElbowPivot.rotation.x) * k;
        this.model.rightElbowPivot.rotation.x += (-0.56 - this.model.rightElbowPivot.rotation.x) * k;
        if (this.stateTimer <= 0) {
          this.state = TrollState.CHASE;
        }
        break;
      }

      case TrollState.STUNNED: {
        this.stateTimer -= dt;
        const k = Math.min(1, 10 * dt);
        const sway = Math.sin(this.animTime * 2.4);
        this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
        this.model.body.rotation.x *= Math.exp(-10 * dt);
        this.model.pelvisPivot.position.y += (PELVIS_BASE_Y - 0.05 - this.model.pelvisPivot.position.y) * k;
        this.model.pelvisPivot.rotation.x += (0.06 - this.model.pelvisPivot.rotation.x) * k;
        this.model.pelvisPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.pelvisPivot.rotation.z += (sway * 0.04 - this.model.pelvisPivot.rotation.z) * k;
        this.model.spinePivot.position.y += (SPINE_BASE_Y - this.model.spinePivot.position.y) * k;
        this.model.spinePivot.rotation.x += (0.24 - this.model.spinePivot.rotation.x) * k;
        this.model.spinePivot.rotation.y *= Math.exp(-10 * dt);
        this.model.spinePivot.rotation.z += (sway * 0.05 - this.model.spinePivot.rotation.z) * k;
        this.model.chestPivot.position.y += (CHEST_BASE_Y - this.model.chestPivot.position.y) * k;
        this.model.chestPivot.rotation.x += (0.20 - this.model.chestPivot.rotation.x) * k;
        this.model.chestPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.chestPivot.rotation.z *= Math.exp(-10 * dt);
        this.model.neckPivot.rotation.x += (0.18 - this.model.neckPivot.rotation.x) * k;
        this.model.head.rotation.x += (0.24 - this.model.head.rotation.x) * k;
        this.model.head.rotation.y += (sway * 0.14 - this.model.head.rotation.y) * k;
        this.model.leftLegPivot.rotation.x += (-0.22 - this.model.leftLegPivot.rotation.x) * k;
        this.model.rightLegPivot.rotation.x += (-0.22 - this.model.rightLegPivot.rotation.x) * k;
        this.model.leftKneePivot.rotation.x += (0.40 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.40 - this.model.rightKneePivot.rotation.x) * k;
        this.model.leftArmPivot.rotation.x += (-0.22 - this.model.leftArmPivot.rotation.x) * k;
        this.model.leftArmPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.leftArmPivot.rotation.z += (0.24 - this.model.leftArmPivot.rotation.z) * k;
        this.model.leftElbowPivot.rotation.x += (-0.42 - this.model.leftElbowPivot.rotation.x) * k;
        this.model.leftElbowPivot.rotation.z += (DEFAULT_LEFT_ELBOW.z - this.model.leftElbowPivot.rotation.z) * k;
        this.model.weaponPivot.rotation.x += (-0.34 - this.model.weaponPivot.rotation.x) * k;
        this.model.weaponPivot.rotation.y *= Math.exp(-10 * dt);
        this.model.weaponPivot.rotation.z += (-0.18 - this.model.weaponPivot.rotation.z) * k;
        this.model.rightElbowPivot.rotation.x += (-0.46 - this.model.rightElbowPivot.rotation.x) * k;
        this.model.rightElbowPivot.rotation.z += (DEFAULT_RIGHT_ELBOW.z - this.model.rightElbowPivot.rotation.z) * k;
        this.model.club.rotation.x += (DEFAULT_CLUB_ROT.x - this.model.club.rotation.x) * k;
        this.model.club.rotation.z += (DEFAULT_CLUB_ROT.z - this.model.club.rotation.z) * k;
        this.model.shadowDisc.scale.set(1, 1, 1);
        this.model.eyeMat.color.setHex(Math.sin(this.animTime * 8) > 0 ? 0xf5d66b : 0x5c5338);

        if (this.stateTimer <= 0) {
          this.state = TrollState.CHASE;
        }
        break;
      }
    }

    // Apply movement + knockback decay
    this.x += (this.vx + this.knockX) * dt;
    this.z += (this.vz + this.knockZ) * dt;
    const damp = Math.exp(-10 * dt);
    this.knockX *= damp;
    this.knockZ *= damp;

    this.syncTransform();
  }

  _relaxPose(dt, speed = 7) {
    const k = Math.min(1, speed * dt);
    this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
    this.model.body.rotation.x += (0 - this.model.body.rotation.x) * k;
    this.model.body.rotation.z += (0 - this.model.body.rotation.z) * k;
    this.model.pelvisPivot.position.y += (PELVIS_BASE_Y - this.model.pelvisPivot.position.y) * k;
    this.model.pelvisPivot.rotation.x += (0 - this.model.pelvisPivot.rotation.x) * k;
    this.model.pelvisPivot.rotation.y += (0 - this.model.pelvisPivot.rotation.y) * k;
    this.model.pelvisPivot.rotation.z += (0 - this.model.pelvisPivot.rotation.z) * k;
    this.model.spinePivot.position.y += (SPINE_BASE_Y - this.model.spinePivot.position.y) * k;
    this.model.spinePivot.rotation.x += (0.05 - this.model.spinePivot.rotation.x) * k;
    this.model.spinePivot.rotation.y += (0 - this.model.spinePivot.rotation.y) * k;
    this.model.spinePivot.rotation.z += (0 - this.model.spinePivot.rotation.z) * k;
    this.model.chestPivot.position.y += (CHEST_BASE_Y - this.model.chestPivot.position.y) * k;
    this.model.chestPivot.rotation.x += (0.04 - this.model.chestPivot.rotation.x) * k;
    this.model.chestPivot.rotation.y += (0 - this.model.chestPivot.rotation.y) * k;
    this.model.chestPivot.rotation.z += (0 - this.model.chestPivot.rotation.z) * k;
    this.model.neckPivot.rotation.x += (0 - this.model.neckPivot.rotation.x) * k;
    this.model.neckPivot.rotation.y += (0 - this.model.neckPivot.rotation.y) * k;
    this.model.head.rotation.x += (0 - this.model.head.rotation.x) * k;
    this.model.head.rotation.y += (0 - this.model.head.rotation.y) * k;
    this.model.leftLegPivot.rotation.x += (DEFAULT_LEFT_HIP - this.model.leftLegPivot.rotation.x) * k;
    this.model.rightLegPivot.rotation.x += (DEFAULT_RIGHT_HIP - this.model.rightLegPivot.rotation.x) * k;
    this.model.leftKneePivot.rotation.x += (DEFAULT_LEFT_KNEE - this.model.leftKneePivot.rotation.x) * k;
    this.model.rightKneePivot.rotation.x += (DEFAULT_RIGHT_KNEE - this.model.rightKneePivot.rotation.x) * k;
    this.model.leftArmPivot.rotation.x += (-0.26 - this.model.leftArmPivot.rotation.x) * k;
    this.model.leftArmPivot.rotation.y += (0 - this.model.leftArmPivot.rotation.y) * k;
    this.model.leftArmPivot.rotation.z += (0.16 - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (DEFAULT_LEFT_ELBOW.x - this.model.leftElbowPivot.rotation.x) * k;
    this.model.leftElbowPivot.rotation.z += (DEFAULT_LEFT_ELBOW.z - this.model.leftElbowPivot.rotation.z) * k;
    this.model.weaponPivot.rotation.x += (-0.34 - this.model.weaponPivot.rotation.x) * k;
    this.model.weaponPivot.rotation.y += (0 - this.model.weaponPivot.rotation.y) * k;
    this.model.weaponPivot.rotation.z += (-0.14 - this.model.weaponPivot.rotation.z) * k;
    this.model.rightElbowPivot.rotation.x += (DEFAULT_RIGHT_ELBOW.x - this.model.rightElbowPivot.rotation.x) * k;
    this.model.rightElbowPivot.rotation.z += (DEFAULT_RIGHT_ELBOW.z - this.model.rightElbowPivot.rotation.z) * k;
    this.model.club.rotation.x += (DEFAULT_CLUB_ROT.x - this.model.club.rotation.x) * k;
    this.model.club.rotation.z += (DEFAULT_CLUB_ROT.z - this.model.club.rotation.z) * k;
    const s = this.model.shadowDisc.scale.x + (1 - this.model.shadowDisc.scale.x) * k;
    this.model.shadowDisc.scale.setScalar(s);
  }

  _animateIdle(dt) {
    const k = Math.min(1, 8 * dt);
    const breath = Math.sin(this.animTime * 1.9);
    const breathDeep = Math.sin(this.animTime * 1.9 - 0.5);
    const sway = Math.sin(this.animTime * 0.95);

    // Heavy breathing: pelvis settles gently, spine & chest heave out of phase, slightly bent knees/elbows
    this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
    this.model.body.rotation.x += (0 - this.model.body.rotation.x) * k;
    this.model.pelvisPivot.position.y += (PELVIS_BASE_Y + breath * 0.014 - this.model.pelvisPivot.position.y) * k;
    this.model.pelvisPivot.rotation.x += (breath * 0.015 - this.model.pelvisPivot.rotation.x) * k;
    this.model.pelvisPivot.rotation.y += (sway * 0.02 - this.model.pelvisPivot.rotation.y) * k;
    this.model.pelvisPivot.rotation.z += (sway * 0.025 - this.model.pelvisPivot.rotation.z) * k;
    this.model.spinePivot.position.y += (SPINE_BASE_Y - this.model.spinePivot.position.y) * k;
    this.model.spinePivot.rotation.x += (0.05 + breath * 0.032 - this.model.spinePivot.rotation.x) * k;
    this.model.spinePivot.rotation.y += (-sway * 0.025 - this.model.spinePivot.rotation.y) * k;
    this.model.spinePivot.rotation.z += (sway * 0.02 - this.model.spinePivot.rotation.z) * k;
    this.model.chestPivot.position.y += (CHEST_BASE_Y + breathDeep * 0.016 - this.model.chestPivot.position.y) * k;
    this.model.chestPivot.rotation.x += (0.04 + breathDeep * 0.042 - this.model.chestPivot.rotation.x) * k;
    this.model.chestPivot.rotation.y += (-sway * 0.02 - this.model.chestPivot.rotation.y) * k;
    this.model.chestPivot.rotation.z += (-sway * 0.015 - this.model.chestPivot.rotation.z) * k;
    this.model.neckPivot.rotation.x += (-breathDeep * 0.035 - this.model.neckPivot.rotation.x) * k;
    this.model.neckPivot.rotation.y += (Math.sin(this.animTime * 1.1) * 0.05 - this.model.neckPivot.rotation.y) * k;
    this.model.head.rotation.x += (breath * 0.03 - this.model.head.rotation.x) * k;
    this.model.head.rotation.y += (Math.sin(this.animTime * 1.1) * 0.07 - this.model.head.rotation.y) * k;
    // Slight grounded knee bend during idle
    this.model.leftLegPivot.rotation.x += (DEFAULT_LEFT_HIP - breath * 0.025 - this.model.leftLegPivot.rotation.x) * k;
    this.model.rightLegPivot.rotation.x += (DEFAULT_RIGHT_HIP - breath * 0.025 - this.model.rightLegPivot.rotation.x) * k;
    this.model.leftKneePivot.rotation.x += (DEFAULT_LEFT_KNEE + breath * 0.045 - this.model.leftKneePivot.rotation.x) * k;
    this.model.rightKneePivot.rotation.x += (DEFAULT_RIGHT_KNEE + breath * 0.045 - this.model.rightKneePivot.rotation.x) * k;
    // Heavy arms hanging forward with subtle elbow breathing flex
    this.model.leftArmPivot.rotation.x += (-0.26 + Math.sin(this.animTime * 1.8) * 0.05 - this.model.leftArmPivot.rotation.x) * k;
    this.model.leftArmPivot.rotation.y *= Math.exp(-10 * dt);
    this.model.leftArmPivot.rotation.z += (0.16 + breathDeep * 0.025 - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (DEFAULT_LEFT_ELBOW.x - breathDeep * 0.06 - this.model.leftElbowPivot.rotation.x) * k;
    this.model.leftElbowPivot.rotation.z += (DEFAULT_LEFT_ELBOW.z - this.model.leftElbowPivot.rotation.z) * k;
    this.model.weaponPivot.rotation.x += (-0.34 - Math.sin(this.animTime * 1.8) * 0.05 - this.model.weaponPivot.rotation.x) * k;
    this.model.weaponPivot.rotation.y *= Math.exp(-10 * dt);
    this.model.weaponPivot.rotation.z += (-0.14 - breathDeep * 0.025 - this.model.weaponPivot.rotation.z) * k;
    this.model.rightElbowPivot.rotation.x += (DEFAULT_RIGHT_ELBOW.x - breathDeep * 0.06 - this.model.rightElbowPivot.rotation.x) * k;
    this.model.rightElbowPivot.rotation.z += (DEFAULT_RIGHT_ELBOW.z - this.model.rightElbowPivot.rotation.z) * k;
    this.model.club.rotation.x += (DEFAULT_CLUB_ROT.x - this.model.club.rotation.x) * k;
    this.model.club.rotation.z += (DEFAULT_CLUB_ROT.z - this.model.club.rotation.z) * k;
    this.model.shadowDisc.scale.set(1, 1, 1);
  }

  _animateWalk(dt) {
    const k = Math.min(1, 10 * dt);
    const stride = this.animTime * 4.6;
    const stepSin = Math.sin(stride);
    const stepCos = Math.cos(stride);
    const stepBob = Math.abs(stepSin);

    // Lumbering heavy bipedal gait with deep knee bend, pelvis weight shift, and counter-twisting spine/chest
    const leftLift = Math.max(0, -stepSin);
    const rightLift = Math.max(0, stepSin);

    this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
    this.model.body.rotation.x += (0 - this.model.body.rotation.x) * k;

    // Pelvis drops into each heavy foot plant and tilts/rolls laterally with weight shift
    this.model.pelvisPivot.position.y += (PELVIS_BASE_Y - 0.03 + stepBob * 0.065 - this.model.pelvisPivot.position.y) * k;
    this.model.pelvisPivot.rotation.x += (0.04 + stepBob * 0.03 - this.model.pelvisPivot.rotation.x) * k;
    this.model.pelvisPivot.rotation.y += (-stepSin * 0.14 - this.model.pelvisPivot.rotation.y) * k;
    this.model.pelvisPivot.rotation.z += (stepSin * 0.095 - this.model.pelvisPivot.rotation.z) * k;

    // Spine & chest counter-twist against pelvis and lean forward into the lumbering stride
    this.model.spinePivot.position.y += (SPINE_BASE_Y - this.model.spinePivot.position.y) * k;
    this.model.spinePivot.rotation.x += (0.10 + stepBob * 0.04 - this.model.spinePivot.rotation.x) * k;
    this.model.spinePivot.rotation.y += (stepSin * 0.12 - this.model.spinePivot.rotation.y) * k;
    this.model.spinePivot.rotation.z += (-stepSin * 0.06 - this.model.spinePivot.rotation.z) * k;

    this.model.chestPivot.position.y += (CHEST_BASE_Y - this.model.chestPivot.position.y) * k;
    this.model.chestPivot.rotation.x += (0.06 + stepBob * 0.035 - this.model.chestPivot.rotation.x) * k;
    this.model.chestPivot.rotation.y += (stepSin * 0.14 - this.model.chestPivot.rotation.y) * k;
    this.model.chestPivot.rotation.z += (-stepSin * 0.05 - this.model.chestPivot.rotation.z) * k;

    // Head/neck stabilize forward gaze against torso twist
    this.model.neckPivot.rotation.x += (-0.06 - this.model.neckPivot.rotation.x) * k;
    this.model.neckPivot.rotation.y += (-stepSin * 0.10 - this.model.neckPivot.rotation.y) * k;
    this.model.head.rotation.x += (-0.05 - this.model.head.rotation.x) * k;
    this.model.head.rotation.y += (-stepSin * 0.10 - this.model.head.rotation.y) * k;

    // Hips & deep knee bends (positive knee X bends shin backward)
    this.model.leftLegPivot.rotation.x = DEFAULT_LEFT_HIP + stepSin * 0.44 - leftLift * 0.14;
    this.model.rightLegPivot.rotation.x = DEFAULT_RIGHT_HIP - stepSin * 0.44 - rightLift * 0.14;
    this.model.leftKneePivot.rotation.x = DEFAULT_LEFT_KNEE + leftLift * 0.62 + Math.max(0, stepCos) * 0.16;
    this.model.rightKneePivot.rotation.x = DEFAULT_RIGHT_KNEE + rightLift * 0.62 + Math.max(0, -stepCos) * 0.16;

    // Contralateral heavy arm swings with dynamic elbow bend
    this.model.leftArmPivot.rotation.x += (-0.28 + stepSin * 0.36 - this.model.leftArmPivot.rotation.x) * k;
    this.model.leftArmPivot.rotation.y *= Math.exp(-10 * dt);
    this.model.leftArmPivot.rotation.z += (0.16 + stepBob * 0.03 - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (DEFAULT_LEFT_ELBOW.x - Math.max(0, -stepSin) * 0.34 - 0.08 - this.model.leftElbowPivot.rotation.x) * k;
    this.model.leftElbowPivot.rotation.z += (DEFAULT_LEFT_ELBOW.z - this.model.leftElbowPivot.rotation.z) * k;

    this.model.weaponPivot.rotation.x += (-0.36 - stepSin * 0.30 - this.model.weaponPivot.rotation.x) * k;
    this.model.weaponPivot.rotation.y *= Math.exp(-10 * dt);
    this.model.weaponPivot.rotation.z += (-0.14 - stepBob * 0.03 - this.model.weaponPivot.rotation.z) * k;
    this.model.rightElbowPivot.rotation.x += (DEFAULT_RIGHT_ELBOW.x - Math.max(0, stepSin) * 0.32 - 0.08 - this.model.rightElbowPivot.rotation.x) * k;
    this.model.rightElbowPivot.rotation.z += (DEFAULT_RIGHT_ELBOW.z - this.model.rightElbowPivot.rotation.z) * k;

    this.model.club.rotation.x += (DEFAULT_CLUB_ROT.x - this.model.club.rotation.x) * k;
    this.model.club.rotation.z += (DEFAULT_CLUB_ROT.z - this.model.club.rotation.z) * k;
    this.model.shadowDisc.scale.set(1, 1, 1);
  }

  _animateDeath(dt) {
    const k = Math.min(1, 5.5 * dt);
    const damp = Math.exp(-7 * dt);

    // Collapse backward with spine/head recoil and knees & elbows folding naturally
    this.model.body.rotation.z *= damp;
    this.model.body.rotation.x += (-1.52 - this.model.body.rotation.x) * k;
    this.model.body.position.y += (0.34 - this.model.body.position.y) * k;
    this.model.pelvisPivot.position.y += (PELVIS_BASE_Y - this.model.pelvisPivot.position.y) * k;
    this.model.pelvisPivot.rotation.x *= damp;
    this.model.pelvisPivot.rotation.y *= damp;
    this.model.pelvisPivot.rotation.z *= damp;
    this.model.spinePivot.position.y += (SPINE_BASE_Y - this.model.spinePivot.position.y) * k;
    this.model.spinePivot.rotation.x += (-0.08 - this.model.spinePivot.rotation.x) * k;
    this.model.spinePivot.rotation.y *= damp;
    this.model.spinePivot.rotation.z *= damp;
    this.model.chestPivot.position.y += (CHEST_BASE_Y - this.model.chestPivot.position.y) * k;
    this.model.chestPivot.rotation.x += (-0.06 - this.model.chestPivot.rotation.x) * k;
    this.model.chestPivot.rotation.y *= damp;
    this.model.chestPivot.rotation.z *= damp;
    this.model.neckPivot.rotation.x += (-0.12 - this.model.neckPivot.rotation.x) * k;
    this.model.neckPivot.rotation.y *= damp;
    this.model.head.rotation.x += (-0.10 - this.model.head.rotation.x) * k;
    this.model.head.rotation.y += (0.18 - this.model.head.rotation.y) * k;

    this.model.leftLegPivot.rotation.x += (-0.18 - this.model.leftLegPivot.rotation.x) * k;
    this.model.rightLegPivot.rotation.x += (-0.14 - this.model.rightLegPivot.rotation.x) * k;
    this.model.leftKneePivot.rotation.x += (0.42 - this.model.leftKneePivot.rotation.x) * k;
    this.model.rightKneePivot.rotation.x += (0.34 - this.model.rightKneePivot.rotation.x) * k;

    this.model.leftArmPivot.rotation.x *= damp;
    this.model.leftArmPivot.rotation.y *= damp;
    this.model.leftArmPivot.rotation.z += (0.42 - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (-0.38 - this.model.leftElbowPivot.rotation.x) * k;

    this.model.weaponPivot.rotation.x *= damp;
    this.model.weaponPivot.rotation.y += (1.15 - this.model.weaponPivot.rotation.y) * k;
    this.model.weaponPivot.rotation.z *= damp;
    this.model.rightElbowPivot.rotation.x += (-0.34 - this.model.rightElbowPivot.rotation.x) * k;
    this.model.club.rotation.x += (DEFAULT_CLUB_ROT.x - this.model.club.rotation.x) * k;

    this.model.shadowDisc.position.z += (-0.85 - this.model.shadowDisc.position.z) * k;
    const s = this.model.shadowDisc.scale.x + (1.15 - this.model.shadowDisc.scale.x) * k;
    this.model.shadowDisc.scale.setScalar(s);
    this.model.eyeMat.color.setHex(0x1f2830);
  }
}
