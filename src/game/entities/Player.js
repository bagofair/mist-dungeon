import { CLASH, EQUIPMENT, getEquipmentSkill, getStartingEquipment, PLAYER } from '../config.js';
import { Entity, lerpAngle } from './Entity.js';
import { createPlayerModel } from '../models/playerModel.js';

export class Player extends Entity {
  constructor(textures) {
    super({
      id: 'player',
      x: PLAYER.spawnX,
      z: PLAYER.spawnZ,
      radius: PLAYER.radius,
      maxHp: PLAYER.maxHp,
    });

    this.model = createPlayerModel(textures);
    this.facing = Math.PI; // Start facing north (-Z) toward the goblin

    // Sword auto-attack state
    this.attackCooldownTimer = 0;
    this.swingTimer = 0;
    this.currentSwingDuration = PLAYER.swingDuration;
    this.swingHitChecked = false;
    this.swingClashed = false;
    this.queuedDoubleSwing = false;
    this.phantomSlashQueue = [];
    this.swingDirection = 1; // +1 = left-to-right, -1 = right-to-left (randomized per attack)
    this.restSide = 1; // Side the sword rests crossed sideways after a swing
    this.recoilTimer = 0;
    this.targetInRange = false;
    this.lockTarget = null;

    // Bonfire training boons
    this.boons = {
      atkSpeed: 0, // max 10 (+15% atk speed per level)
      knockback: 0, // max 5 (always triggers on crit, +0.05 crit mult and stronger knockback per level up to ~3 steps)
      counter: 0, // max 5 (+15% chance per level)
      doubleSwing: 0, // max 3 (+10% chance per level)
      dashAttack: 0, // max 3 (25% / 30% / 40% atk when dashing through enemies)
      blockArrow: 0, // max 3 (10% / 20% / 30% chance to block incoming arrows)
    };

    // Equipped sword & armor (new game starts with static Rank 2 average equipment)
    this.equipment = getStartingEquipment();

    // Dash state (quick swipe consuming Dark Souls-style energy/stamina)
    this.dashTimer = 0;
    this.dashDirX = 0;
    this.dashDirZ = -1;
    this.iFrameTimer = 0;
    this.energy = PLAYER.maxEnergy;
    this.energyRegenDelayTimer = 0;
    this.ghostSpawnTimer = 0;
    this.dashHitIds = new Set();
    this.lanternTimer = PLAYER.lanternDuration;

    this.onSwingStart = null;
    this.onSwingHitFrame = null;
    this.onPhantomSlash = null;
    this.onDashStart = null;
    this.onDashGhost = null;
    this.onEnergyEmpty = null;

    // Apply initial upright gothic guard stance immediately on frame 0
    this.model.swordSwingPivot.rotation.set(0, 0.24 * this.restSide, 0);
    this.model.sword.rotation.set(0.24, 0, -0.1 * this.restSide);
    this.model.syncArms();
  }

  reset() {
    this.x = PLAYER.spawnX;
    this.z = PLAYER.spawnZ;
    this.vx = 0;
    this.vz = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.hp = PLAYER.maxHp;
    this.alive = true;
    this.facing = Math.PI;
    this.hitFlashTimer = 0;
    this.attackCooldownTimer = 0;
    this.swingTimer = 0;
    this.currentSwingDuration = PLAYER.swingDuration;
    this.swingHitChecked = false;
    this.swingClashed = false;
    this.queuedDoubleSwing = false;
    this.phantomSlashQueue = [];
    this.recoilTimer = 0;
    this.restSide = 1;
    this.dashTimer = 0;
    this.iFrameTimer = 0;
    this.energy = PLAYER.maxEnergy;
    this.energyRegenDelayTimer = 0;
    this.dashHitIds.clear();
    this.lanternTimer = PLAYER.lanternDuration;
    this.boons.atkSpeed = 0;
    this.boons.knockback = 0;
    this.boons.counter = 0;
    this.boons.doubleSwing = 0;
    this.boons.dashAttack = 0;
    this.boons.blockArrow = 0;
    this.equipment = getStartingEquipment();
    this.model.arcMat.opacity = 0;
    this.model.body.rotation.set(0, 0, 0);
    this.model.body.position.set(0, 0, 0);
    this.model.hips.rotation.set(0, 0, 0);
    this.model.spinePivot.rotation.set(0, 0, 0);
    this.model.upperBody.position.set(0, 0, 0);
    this.model.upperBody.rotation.set(0, 0, 0);
    this.model.neckPivot.rotation.set(0, 0, 0);
    this.model.leftLegPivot.rotation.set(0, 0, 0);
    this.model.rightLegPivot.rotation.set(0, 0, 0);
    this.model.leftKneePivot.rotation.set(0, 0, 0);
    this.model.rightKneePivot.rotation.set(0, 0, 0);
    this.model.leftElbowPivot.rotation.set(0, 0, 0);
    this.model.rightElbowPivot.rotation.set(0, 0, 0);
    this.model.leftPauldron.position.y = 0.855;
    this.model.rightPauldron.position.y = 0.855;
    this.model.leftPauldron.rotation.set(0, 0, 0.34);
    this.model.rightPauldron.rotation.set(0, 0, -0.34);
    this.model.lanternPivot.rotation.set(0, 0, 0);
    this.model.swordSwingPivot.rotation.set(0, 0.24 * this.restSide, 0);
    this.model.sword.position.set(0, -0.06, 0.25);
    this.model.sword.rotation.set(0.24, 0, -0.1 * this.restSide);
    this.model.shadowDisc.position.set(0, 0.02, 0);
    this.model.shadowDisc.scale.set(1, 1, 1);
    this.model.syncArms();
    this.syncTransform();
  }

  getSwordSkill() {
    return getEquipmentSkill(this.equipment?.sword?.skill);
  }

  getArmorSkill() {
    return getEquipmentSkill(this.equipment?.armor?.skill);
  }

  getAttackDamage() {
    return this.equipment?.sword?.atk ?? PLAYER.attackDamage;
  }

  getDefense() {
    return this.equipment?.armor?.def ?? 0;
  }

  mitigateDamage(rawDamage) {
    const def = Math.max(0, this.getDefense());
    const scale = EQUIPMENT.defMitigationScale;
    return Math.max(1, Math.round(rawDamage * (scale / (scale + def))));
  }

  equipItem(item) {
    if (!item) return;
    const copy = {
      ...item,
      skill: item.skill ? getEquipmentSkill(item.skill) : null,
    };
    if (copy.type === 'sword') {
      this.equipment.sword = copy;
    } else if (copy.type === 'armor') {
      this.equipment.armor = copy;
    }
  }

  getAttackSpeedMultiplier() {
    const skillBonus = this.getSwordSkill()?.atkSpeedBonus || 0;
    return 1 + 0.15 * this.boons.atkSpeed + skillBonus;
  }

  getMoveSpeed() {
    const skillBonus = this.getArmorSkill()?.moveSpeedBonus || 0;
    return PLAYER.moveSpeed * (1 + skillBonus);
  }

  getDashSpeedMultiplier() {
    return this.getArmorSkill()?.dashDistanceMult || 1;
  }

  getDashEnergyCost() {
    const costMult = this.getArmorSkill()?.dashCostMult || 1;
    return PLAYER.dashEnergyCost * costMult;
  }

  getKnockbackSkillBonus() {
    return this.getSwordSkill()?.knockbackBonus || 0;
  }

  getInstantStunChance() {
    return this.getSwordSkill()?.instantStunChance || 0;
  }

  getInstantKillChance() {
    return this.getSwordSkill()?.instantKillChance || 0;
  }

  getBlockChance() {
    return this.getArmorSkill()?.blockChance || 0;
  }

  getHealOnHitSkill() {
    const skill = this.getArmorSkill();
    if (!skill?.healOnHitChance) return null;
    return {
      chance: skill.healOnHitChance,
      fraction: skill.healOnHitFraction || 0.1,
    };
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  isInvulnerable() {
    return this.iFrameTimer > 0;
  }

  isSwinging() {
    return this.alive && this.swingTimer > 0 && !this.swingClashed;
  }

  triggerClashRecoil(enemyX, enemyZ, force = CLASH.recoilPlayer) {
    this.swingClashed = true;
    this.swingHitChecked = true;
    this.queuedDoubleSwing = false;
    this.swingTimer = 0;
    this.recoilTimer = CLASH.recoilDuration;
    this.iFrameTimer = Math.max(this.iFrameTimer, 0.32);
    this.attackCooldownTimer = Math.max(this.attackCooldownTimer, 0.34 / this.getAttackSpeedMultiplier());
    this.model.arcMat.opacity = 0;
    this.applyKnockback(this.x - enemyX, this.z - enemyZ, force);
  }

  triggerDash(dirX, dirZ) {
    if (!this.alive || this.dashTimer > 0.04) return false;
    const dashCost = this.getDashEnergyCost();
    if (this.energy < dashCost) {
      this.onEnergyEmpty?.();
      return false;
    }

    let dx = dirX;
    let dz = dirZ;
    if (dx === null || dz === null || Math.hypot(dx, dz) < 0.001) {
      dx = Math.sin(this.facing);
      dz = Math.cos(this.facing);
    } else {
      const len = Math.hypot(dx, dz);
      dx /= len;
      dz /= len;
    }

    this.energy = Math.max(0, this.energy - dashCost);
    this.energyRegenDelayTimer = PLAYER.energyRegenDelay;
    this.dashDirX = dx;
    this.dashDirZ = dz;
    this.dashTimer = PLAYER.dashDuration;
    this.iFrameTimer = Math.max(this.iFrameTimer, PLAYER.dashIFrames);
    this.ghostSpawnTimer = 0;
    this.dashHitIds.clear();
    this.facing = Math.atan2(dx, dz);

    this.onDashStart?.(this.x, this.z, dx, dz);
    return true;
  }

  consumeEnergy(amount) {
    if (amount <= 0) return;
    this.energy = Math.max(0, this.energy - amount);
    this.energyRegenDelayTimer = PLAYER.energyRegenDelay;
  }

  getEnergyFraction() {
    return Math.max(0, Math.min(1, this.energy / PLAYER.maxEnergy));
  }

  refreshLantern() {
    this.lanternTimer = PLAYER.lanternDuration;
  }

  getLanternFraction() {
    return Math.max(0, Math.min(1, this.lanternTimer / PLAYER.lanternDuration));
  }

  update(dt, moveVec, enemies, drainLantern = true) {
    this.animTime += dt;
    this.updateFlash(dt);

    // Dark Souls-style energy restoration: pause after spending, then smoothly refill
    if (this.energyRegenDelayTimer > 0) {
      this.energyRegenDelayTimer = Math.max(0, this.energyRegenDelayTimer - dt);
    } else if (this.energy < PLAYER.maxEnergy) {
      this.energy = Math.min(PLAYER.maxEnergy, this.energy + PLAYER.energyRegenRate * dt);
    }

    if (this.iFrameTimer > 0) this.iFrameTimer = Math.max(0, this.iFrameTimer - dt);
    if (this.attackCooldownTimer > 0) {
      this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    }
    if (this.recoilTimer > 0) {
      this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    }

    if (!this.alive) {
      this.phantomSlashQueue.length = 0;
      this._animateDeath(dt);
      this._animateLantern(0, dt);
      this.syncTransform();
      return;
    }

    // Trigger delayed Rank 5 Sword Phantom follow-up slashes
    for (let i = this.phantomSlashQueue.length - 1; i >= 0; i--) {
      const entry = this.phantomSlashQueue[i];
      entry.timer -= dt;
      if (entry.timer <= 0) {
        this.phantomSlashQueue.splice(i, 1);
        this.onPhantomSlash?.(this, entry.direction, entry.damageMult);
      }
    }

    if (drainLantern && this.lanternTimer > 0) {
      this.lanternTimer = Math.max(0, this.lanternTimer - dt);
    }

    // Find nearest alive enemy for long-distance lock-on facing & auto-attack
    let nearestEnemy = null;
    let nearestDist = Infinity;
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.x - this.x, enemy.z - this.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = enemy;
      }
    }
    this.lockTarget = nearestEnemy !== null && nearestDist <= PLAYER.lockOnRange ? nearestEnemy : null;
    const extraReach = nearestEnemy ? Math.max(0, nearestEnemy.radius - 0.42) * 0.6 : 0;
    this.targetInRange = nearestEnemy !== null && nearestDist <= PLAYER.attackRange + extraReach;

    // Movement & dash kinematics
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const speedCurve = 0.72 + 0.55 * (this.dashTimer / PLAYER.dashDuration);
      const dashSpd = PLAYER.dashSpeed * this.getDashSpeedMultiplier() * speedCurve;
      this.vx = this.dashDirX * dashSpd;
      this.vz = this.dashDirZ * dashSpd;

      this.ghostSpawnTimer -= dt;
      if (this.ghostSpawnTimer <= 0) {
        this.ghostSpawnTimer = 0.042;
        this.onDashGhost?.(this.x, this.z, this.facing);
      }
    } else if (this.recoilTimer > 0) {
      this.vx = 0;
      this.vz = 0;
    } else {
      const moveSpd = this.getMoveSpeed();
      this.vx = moveVec.x * moveSpd;
      this.vz = moveVec.z * moveSpd;

      // Facing: lock toward nearest enemy from extended lockOnRange while moving freely,
      // otherwise face movement direction.
      if (this.lockTarget) {
        const targetAngle = Math.atan2(this.lockTarget.x - this.x, this.lockTarget.z - this.z);
        this.facing = lerpAngle(this.facing, targetAngle, PLAYER.turnLerp * dt);
      } else if (moveVec.mag > 0.08) {
        const moveAngle = Math.atan2(moveVec.x, moveVec.z);
        this.facing = lerpAngle(this.facing, moveAngle, PLAYER.turnLerp * dt);
      }
    }

    // Apply velocity + knockback with exponential damping
    this.x += (this.vx + this.knockX) * dt;
    this.z += (this.vz + this.knockZ) * dt;
    const damp = Math.exp(-11 * dt);
    this.knockX *= damp;
    this.knockZ *= damp;

    // Auto-attack trigger when enemy is within sword vicinity
    if (
      this.targetInRange &&
      this.dashTimer <= 0 &&
      this.swingTimer <= 0 &&
      this.recoilTimer <= 0 &&
      this.attackCooldownTimer <= 0
    ) {
      const speedMult = this.getAttackSpeedMultiplier();
      this.currentSwingDuration = PLAYER.swingDuration / speedMult;
      this.swingTimer = this.currentSwingDuration;
      this.swingHitChecked = false;
      this.swingClashed = false;
      this.attackCooldownTimer = PLAYER.attackCooldown / speedMult;
      // Randomize attack side so each swing starts from either left or right and crosses opposite
      this.swingDirection = Math.random() < 0.5 ? 1 : -1;
      this.queuedDoubleSwing =
        this.boons.doubleSwing > 0 && Math.random() < 0.1 * this.boons.doubleSwing;
      this.onSwingStart?.(this.swingDirection);
    }

    // Sword animation: clash recoil > active cleave swing > sideways idle guard
    if (this.recoilTimer > 0) {
      this._animateClashRecoil(dt);
    } else if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const progress = 1 - this.swingTimer / this.currentSwingDuration;

      // Trigger hit detection after the clash window (54% of swing)
      if (!this.swingHitChecked && !this.swingClashed && progress >= 0.54) {
        this.onSwingHitFrame?.(this);
        this.swingHitChecked = true;
        // Queue Rank 5 Sword Phantom 2nd slash after the player's attack if not clashed
        const swordSkill = this.getSwordSkill();
        if (!this.swingClashed && swordSkill?.phantomSlash) {
          this.phantomSlashQueue.push({
            timer: swordSkill.phantomDelay || 0.16,
            direction: -this.swingDirection,
            damageMult: swordSkill.phantomDamageMult || 0.75,
          });
        }
      }

      if (this.swingTimer <= 0 && !this.swingClashed) {
        this.restSide = this.swingDirection;
        if (this.queuedDoubleSwing && this.alive) {
          this.queuedDoubleSwing = false;
          this.swingDirection *= -1;
          this.currentSwingDuration = PLAYER.swingDuration / this.getAttackSpeedMultiplier();
          this.swingTimer = this.currentSwingDuration;
          this.swingHitChecked = false;
          this.swingClashed = false;
          this.onSwingStart?.(this.swingDirection);
        }
      }

      this._animateSwordSwing(progress);
    } else {
      this._animateSwordIdle(dt);
    }

    this._animateBody(moveVec.mag, dt);
    this.model.syncArms();
    this.syncTransform();
  }

  _animateSwordSwing(progress) {
    // Brief coil on the chosen starting side, then explosive horizontal cleave to opposite side
    let eased;
    if (progress < 0.16) {
      eased = -(progress / 0.16) * 0.1;
    } else {
      const t = Math.min(1, (progress - 0.16) / 0.68);
      eased = -0.1 + 1.1 * (1 - Math.pow(1 - t, 3));
    }

    const swingNorm = (eased + 0.1) / 1.1; // 0 (coil) -> 1 (follow-through)
    const dir = this.swingDirection;
    const strikeCurve = Math.sin(progress * Math.PI);

    // Adjacent spine kinematics: coil hips back slightly, whip spine through with pitch & tilt
    const hipTwist = (-0.14 + 0.28 * swingNorm) * dir;
    const spineTwist = (-0.30 + 0.66 * swingNorm) * dir;
    const spinePitch = 0.05 + strikeCurve * 0.20;
    const spineTilt = (-0.08 + 0.16 * swingNorm) * dir;

    this.model.hips.rotation.y = hipTwist;
    this.model.spinePivot.rotation.set(spinePitch, spineTwist, spineTilt);
    // Counter-rotate neck so gaze stays locked on the enemy through the cleave
    this.model.neckPivot.rotation.set(-spinePitch * 0.55, -(spineTwist + hipTwist) * 0.58, -spineTilt * 0.5);

    // Keep upperBody zeroed so spinePivot cleanly drives the twist around the waist
    this.model.upperBody.rotation.set(0, 0, 0);

    // Shoulder protraction/elevation follows the driving arm
    const arcLift = strikeCurve * 0.15;
    this.model.leftPauldron.rotation.x = -spineTwist * 0.65;
    this.model.rightPauldron.rotation.x = spineTwist * 0.65;
    this.model.leftPauldron.rotation.z = 0.34 + arcLift * (dir > 0 ? 1 : 0.45);
    this.model.rightPauldron.rotation.z = -0.34 - arcLift * (dir < 0 ? 1 : 0.45);

    const startYaw = -1.28 * dir;
    const endYaw = 1.24 * dir;
    this.model.swordSwingPivot.rotation.y = startYaw + (endYaw - startYaw) * eased;
    this.model.swordSwingPivot.rotation.x = -0.08 + strikeCurve * 0.18;
    this.model.swordSwingPivot.rotation.z = -0.12 * dir * (1 - progress * 0.5);

    // Drop blade horizontal (π/2) for the cleave sweep
    this.model.sword.rotation.x = Math.PI / 2;
    this.model.sword.rotation.z = 0;

    // Directional tapered slash ribbon sweeping in the exact swingDirection
    const arcAlpha =
      progress < 0.16
        ? 0
        : progress < 0.32
          ? ((progress - 0.16) / 0.16) * 0.82
          : Math.max(0, (1 - (progress - 0.32) / 0.68) * 0.82);
    this.model.arcMat.opacity = arcAlpha;
    this.model.slashPivot.scale.set(
      dir,
      1,
      0.94 + Math.max(0, eased) * 0.12
    );
    this.model.slashPivot.rotation.z = 0.15 * dir;
    this.model.slashPivot.rotation.y = (eased - 0.62) * 0.52 * dir;
  }

  _animateClashRecoil(dt) {
    const t = this.recoilTimer / CLASH.recoilDuration;
    const dir = this.swingDirection;
    // Kick greatsword upward and back on steel-on-steel rebound
    const recoilYaw = -0.85 * dir * t + (0.24 * -dir) * (1 - t);
    const lerp = Math.min(1, 18 * dt);
    const damp = Math.exp(-10 * dt);

    this.model.hips.rotation.y += (-0.08 * dir * t - this.model.hips.rotation.y) * lerp;
    this.model.spinePivot.rotation.y += (-0.22 * dir * t - this.model.spinePivot.rotation.y) * lerp;
    this.model.spinePivot.rotation.x += (-0.26 * t - this.model.spinePivot.rotation.x) * lerp;
    this.model.spinePivot.rotation.z += (0.08 * dir * t - this.model.spinePivot.rotation.z) * lerp;
    this.model.neckPivot.rotation.x += (0.16 * t - this.model.neckPivot.rotation.x) * lerp;
    this.model.neckPivot.rotation.y += (0.14 * dir * t - this.model.neckPivot.rotation.y) * lerp;
    this.model.neckPivot.rotation.z *= damp;

    this.model.upperBody.rotation.y *= damp;
    this.model.upperBody.rotation.x *= damp;
    this.model.leftPauldron.rotation.x *= damp;
    this.model.rightPauldron.rotation.x *= damp;
    this.model.leftPauldron.rotation.z += (0.34 - this.model.leftPauldron.rotation.z) * lerp;
    this.model.rightPauldron.rotation.z += (-0.34 - this.model.rightPauldron.rotation.z) * lerp;
    this.model.swordSwingPivot.rotation.y += (recoilYaw - this.model.swordSwingPivot.rotation.y) * Math.min(1, 20 * dt);
    this.model.swordSwingPivot.rotation.x += (-0.36 * t - this.model.swordSwingPivot.rotation.x) * Math.min(1, 20 * dt);
    this.model.swordSwingPivot.rotation.z *= damp;
    this.model.sword.rotation.x += (0.45 - this.model.sword.rotation.x) * lerp;
    this.model.sword.rotation.z *= damp;
    this.model.arcMat.opacity = Math.max(0, this.model.arcMat.opacity - dt * 10);
  }

  _animateSwordIdle(dt) {
    // Hold two-handed greatsword pointing upright in front of the knight's chest with subtle breathing sway
    const breath = Math.sin(this.animTime * 2.1);
    const restYaw = 0.24 * this.restSide + breath * 0.04;
    const restPitch = Math.sin(this.animTime * 1.9) * 0.025;
    const targetBladePitch = 0.24 + Math.sin(this.animTime * 1.9) * 0.02;
    const targetBladeRoll = -0.1 * this.restSide;

    const pLerp = Math.min(1, 10 * dt);
    const damp = Math.exp(-10 * dt);
    this.model.upperBody.rotation.y *= damp;
    this.model.upperBody.rotation.x *= damp;
    this.model.leftPauldron.rotation.x *= damp;
    this.model.rightPauldron.rotation.x *= damp;
    this.model.leftPauldron.rotation.z += (0.34 - this.model.leftPauldron.rotation.z) * pLerp;
    this.model.rightPauldron.rotation.z += (-0.34 - this.model.rightPauldron.rotation.z) * pLerp;
    this.model.swordSwingPivot.rotation.y += (restYaw - this.model.swordSwingPivot.rotation.y) * Math.min(1, 9 * dt);
    this.model.swordSwingPivot.rotation.x += (restPitch - this.model.swordSwingPivot.rotation.x) * Math.min(1, 9 * dt);
    this.model.swordSwingPivot.rotation.z *= damp;
    this.model.sword.rotation.x += (targetBladePitch - this.model.sword.rotation.x) * pLerp;
    this.model.sword.rotation.z += (targetBladeRoll - this.model.sword.rotation.z) * pLerp;
    this.model.arcMat.opacity = Math.max(0, this.model.arcMat.opacity - dt * 6);
  }

  _animateBody(moveMag, dt) {
    const moving = moveMag > 0.08 && this.dashTimer <= 0;
    const swinging = this.swingTimer > 0 && this.recoilTimer <= 0;
    const stride = this.animTime * 8.8;
    const k = Math.min(1, 12 * dt);
    const damp = Math.exp(-12 * dt);

    if (this.recoilTimer > 0) {
      const t = this.recoilTimer / CLASH.recoilDuration;
      this.model.body.rotation.x += (-0.18 * t - this.model.body.rotation.x) * k;
      this.model.body.position.y += (0.02 - this.model.body.position.y) * k;
      this.model.upperBody.position.y *= damp;
      this.model.leftLegPivot.rotation.x += (-0.28 * t - this.model.leftLegPivot.rotation.x) * k;
      this.model.rightLegPivot.rotation.x += (0.18 * t - this.model.rightLegPivot.rotation.x) * k;
      this.model.leftKneePivot.rotation.x += (0.42 * t - this.model.leftKneePivot.rotation.x) * k;
      this.model.rightKneePivot.rotation.x += (0.28 * t - this.model.rightKneePivot.rotation.x) * k;
      this.model.leftPauldron.position.y = 0.855;
      this.model.rightPauldron.position.y = 0.855;
    } else if (this.dashTimer > 0) {
      this.model.body.rotation.x += (0.32 - this.model.body.rotation.x) * k;
      this.model.body.position.y += (0.06 - this.model.body.position.y) * k;
      this.model.upperBody.position.y *= damp;
      this.model.hips.rotation.y *= damp;
      this.model.spinePivot.rotation.set(0.18, 0, 0);
      this.model.neckPivot.rotation.set(-0.24, 0, 0);
      // Dynamic dash stride with bent knees
      this.model.leftLegPivot.rotation.x = -0.68;
      this.model.leftKneePivot.rotation.x = 0.56;
      this.model.rightLegPivot.rotation.x = 0.52;
      this.model.rightKneePivot.rotation.x = 0.82;
      this.model.cloakPivot.rotation.x = 0.85;
      this.model.leftPauldron.position.y = 0.875;
      this.model.rightPauldron.position.y = 0.875;
    } else if (moving) {
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);

      this.model.body.rotation.x += (0.12 - this.model.body.rotation.x) * k;
      this.model.body.position.y = Math.abs(sinS) * 0.048 * moveMag;
      this.model.upperBody.position.y = Math.abs(Math.sin(stride - 0.38)) * 0.065 * moveMag;

      // Realistic gait: thigh swings (-X forward, +X back), knee bends backward (+X) on swing phase
      const leftHipAngle = sinS * 0.58 * moveMag;
      const rightHipAngle = -sinS * 0.58 * moveMag;
      // Knee bends most while foot lifts/swings forward (cosS > 0 for left, cosS < 0 for right) + light cushion on stance
      const leftKneeBend = (Math.max(0, cosS) * 0.78 + Math.max(0, -sinS) * 0.18) * moveMag;
      const rightKneeBend = (Math.max(0, -cosS) * 0.78 + Math.max(0, sinS) * 0.18) * moveMag;

      this.model.leftLegPivot.rotation.x = leftHipAngle;
      this.model.rightLegPivot.rotation.x = rightHipAngle;
      this.model.leftKneePivot.rotation.x = leftKneeBend;
      this.model.rightKneePivot.rotation.x = rightKneeBend;

      // Hip counter-rotation & opposite spine twist when not overridden by active sword swing
      if (!swinging) {
        const hipYaw = -sinS * 0.14 * moveMag;
        const spineYaw = sinS * 0.18 * moveMag;
        const spineTilt = sinS * 0.055 * moveMag;
        const spinePitch = 0.06 * moveMag + Math.abs(sinS) * 0.04 * moveMag;
        this.model.hips.rotation.y += (hipYaw - this.model.hips.rotation.y) * k;
        this.model.spinePivot.rotation.set(spinePitch, spineYaw, spineTilt);
        this.model.neckPivot.rotation.set(-spinePitch * 0.55, -(spineYaw + hipYaw) * 0.6, -spineTilt * 0.6);
      }

      this.model.cloakPivot.rotation.x = 0.34 + moveMag * 0.34 + Math.sin(stride * 2) * 0.08;
      // Delayed pauldron jump/bounce on a separate phase from the upper body (both together)
      const pPhase = stride - 1.1;
      const bounce = Math.abs(Math.sin(pPhase)) * 0.060 * moveMag;
      this.model.leftPauldron.position.y = 0.855 + bounce;
      this.model.rightPauldron.position.y = 0.855 + bounce;
    } else {
      // Idle stance: subtle breathing (chest/spine rise, pitch & gentle tilt, soft knees)
      const breath = Math.sin(this.animTime * 2.4);
      this.model.body.rotation.x += (0 - this.model.body.rotation.x) * k;
      this.model.body.position.y = Math.max(0, breath * 0.012);

      if (swinging) {
        // Plant knees firmly in athletic stance during stationary sword swing
        const dir = this.swingDirection;
        this.model.leftLegPivot.rotation.x += ((-0.26 * dir) - this.model.leftLegPivot.rotation.x) * k;
        this.model.rightLegPivot.rotation.x += ((0.26 * dir) - this.model.rightLegPivot.rotation.x) * k;
        this.model.leftKneePivot.rotation.x += (0.28 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.28 - this.model.rightKneePivot.rotation.x) * k;
      } else {
        this.model.hips.rotation.y *= damp;
        this.model.spinePivot.rotation.x += (breath * 0.032 - this.model.spinePivot.rotation.x) * k;
        this.model.spinePivot.rotation.y += (Math.sin(this.animTime * 1.15) * 0.035 - this.model.spinePivot.rotation.y) * k;
        this.model.spinePivot.rotation.z += (Math.sin(this.animTime * 1.6) * 0.022 - this.model.spinePivot.rotation.z) * k;
        this.model.neckPivot.rotation.x += (-breath * 0.025 - this.model.neckPivot.rotation.x) * k;
        this.model.neckPivot.rotation.y += (-Math.sin(this.animTime * 1.15) * 0.025 - this.model.neckPivot.rotation.y) * k;
        this.model.neckPivot.rotation.z *= damp;

        this.model.leftLegPivot.rotation.x *= damp;
        this.model.rightLegPivot.rotation.x *= damp;
        this.model.leftKneePivot.rotation.x += (0.04 + breath * 0.015 - this.model.leftKneePivot.rotation.x) * k;
        this.model.rightKneePivot.rotation.x += (0.04 + breath * 0.015 - this.model.rightKneePivot.rotation.x) * k;
      }

      this.model.cloakPivot.rotation.x = 0.14 + Math.sin(this.animTime * 2.5) * 0.05;
      this.model.upperBody.position.y += (0 - this.model.upperBody.position.y) * k;
      this.model.leftPauldron.position.y += (0.855 + breath * 0.010 - this.model.leftPauldron.position.y) * k;
      this.model.rightPauldron.position.y += (0.855 + breath * 0.010 - this.model.rightPauldron.position.y) * k;
    }

    // Subtle range ring cue: glows warm brass-gold when auto-attack target is in vicinity
    const targetRingOpacity = this.targetInRange ? 0.34 + Math.sin(this.animTime * 7) * 0.06 : 0.07;
    this.model.rangeRingMat.opacity += (targetRingOpacity - this.model.rangeRingMat.opacity) * Math.min(1, 10 * dt);

    this._animateLantern(moveMag, dt);
  }

  _animateLantern(moveMag, dt) {
    const frac = this.alive ? this.getLanternFraction() : 0;
    const lowSputter = frac > 0 && frac < 0.25 ? 0.14 * Math.sin(this.animTime * 27) : 0;
    const flicker = frac > 0 ? 0.92 + 0.08 * Math.sin(this.animTime * 11.5) + lowSputter : 0;
    const glow = Math.max(0, Math.pow(frac, 0.75) * flicker);

    this.model.lanternCoreMat.emissiveIntensity = frac > 0 ? 1.65 * glow : 0;
    this.model.lanternCoreMat.opacity = frac > 0 ? 0.32 + 0.62 * glow : 0.25;

    const flameVisible = frac > 0.005;
    this.model.lanternFlame.visible = flameVisible;
    if (flameVisible) {
      const s = 0.35 + 0.65 * glow;
      this.model.lanternFlame.scale.set(s, s * (0.9 + 0.2 * Math.sin(this.animTime * 14)), s);
      this.model.lanternFlameMat.opacity = Math.min(1, 0.25 + 0.75 * glow);
    }

    // Gentle hip lantern sway synced to the slower walk stride
    const moving = moveMag > 0.08 && this.dashTimer <= 0 && this.alive;
    const targetPitch = this.dashTimer > 0 ? -0.45 : moving ? Math.sin(this.animTime * 8.8) * 0.18 * moveMag : Math.sin(this.animTime * 2.2) * 0.03;
    const targetRoll = moving ? Math.cos(this.animTime * 4.4) * 0.1 * moveMag : 0.04;
    this.model.lanternPivot.rotation.x += (targetPitch - this.model.lanternPivot.rotation.x) * Math.min(1, 12 * dt);
    this.model.lanternPivot.rotation.z += (targetRoll - this.model.lanternPivot.rotation.z) * Math.min(1, 12 * dt);
  }

  _animateDeath(dt) {
    const k = Math.min(1, 7 * dt);
    const damp = Math.exp(-8 * dt);

    // Fall flat on back with helmet, arms, hands, and sword touching the ground
    this.model.body.rotation.x += (-1.57 - this.model.body.rotation.x) * k;
    this.model.body.position.y += (0.24 - this.model.body.position.y) * k;
    this.model.hips.rotation.y *= damp;
    this.model.spinePivot.rotation.x *= damp;
    this.model.spinePivot.rotation.y *= damp;
    this.model.spinePivot.rotation.z *= damp;
    this.model.neckPivot.rotation.x *= damp;
    this.model.neckPivot.rotation.y += (0.18 - this.model.neckPivot.rotation.y) * k;
    this.model.neckPivot.rotation.z *= damp;
    this.model.upperBody.position.y *= damp;
    this.model.upperBody.rotation.x *= damp;
    this.model.upperBody.rotation.y *= damp;

    // Relaxed slightly bent legs flat on the ground
    this.model.leftLegPivot.rotation.x += (0.04 - this.model.leftLegPivot.rotation.x) * k;
    this.model.rightLegPivot.rotation.x += (0.08 - this.model.rightLegPivot.rotation.x) * k;
    this.model.leftKneePivot.rotation.x += (0.10 - this.model.leftKneePivot.rotation.x) * k;
    this.model.rightKneePivot.rotation.x += (0.16 - this.model.rightKneePivot.rotation.x) * k;

    // Settle pauldrons flat
    this.model.leftPauldron.position.y += (0.855 - this.model.leftPauldron.position.y) * k;
    this.model.rightPauldron.position.y += (0.855 - this.model.rightPauldron.position.y) * k;
    this.model.leftPauldron.rotation.x *= damp;
    this.model.rightPauldron.rotation.x *= damp;
    this.model.leftPauldron.rotation.z += (0.34 - this.model.leftPauldron.rotation.z) * k;
    this.model.rightPauldron.rotation.z += (-0.34 - this.model.rightPauldron.rotation.z) * k;

    // Sprawl arms flat onto the ground (no upward-floating elbows/hands)
    this.model.leftArmPivot.scale.set(1, 1, 1);
    this.model.leftArmPivot.rotation.x += (0.62 - this.model.leftArmPivot.rotation.x) * k;
    this.model.leftArmPivot.rotation.y *= damp;
    this.model.leftArmPivot.rotation.z += ((-Math.PI / 2 + 0.35) - this.model.leftArmPivot.rotation.z) * k;
    this.model.leftElbowPivot.rotation.x += (-0.02 - this.model.leftElbowPivot.rotation.x) * k;

    this.model.rightArmPivot.scale.set(1, 1, 1);
    this.model.rightArmPivot.rotation.x += (0.62 - this.model.rightArmPivot.rotation.x) * k;
    this.model.rightArmPivot.rotation.y *= damp;
    this.model.rightArmPivot.rotation.z += ((Math.PI / 2 - 0.30) - this.model.rightArmPivot.rotation.z) * k;
    this.model.rightElbowPivot.rotation.x += (-0.02 - this.model.rightElbowPivot.rotation.x) * k;

    // Drop sword flat on the ground cleanly beside the fallen body (no helmet/chest overlap)
    this.model.swordSwingPivot.rotation.x *= damp;
    this.model.swordSwingPivot.rotation.y *= damp;
    this.model.swordSwingPivot.rotation.z *= damp;
    this.model.sword.position.x += (0.86 - this.model.sword.position.x) * k;
    this.model.sword.position.y += (-0.08 - this.model.sword.position.y) * k;
    this.model.sword.position.z += (-0.36 - this.model.sword.position.z) * k;
    this.model.sword.rotation.x *= damp;
    this.model.sword.rotation.y *= damp;
    this.model.sword.rotation.z += (-0.22 - this.model.sword.rotation.z) * k;

    // Shift shadow under the fallen torso/head/arms (toward -Z) without enlarging it
    this.model.shadowDisc.position.z += (-0.62 - this.model.shadowDisc.position.z) * k;

    this.model.arcMat.opacity = 0;
    this.model.rangeRingMat.opacity = 0;
  }
}
