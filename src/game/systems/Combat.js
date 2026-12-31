import { CLASH, GOBLIN, PLAYER } from '../config.js';

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// Arc-based melee hit detection shared cleanly across future enemy types.
export function checkMeleeArcHit(attacker, target, maxRange, halfArcRad) {
  if (!attacker.alive || !target.alive) return false;
  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const dist = Math.hypot(dx, dz);
  if (dist > maxRange + target.radius * 0.5) return false;
  const toTarget = Math.atan2(dx, dz);
  return angleDiff(attacker.facing, toTarget) <= halfArcRad;
}

// Detect simultaneous attacking swings between player & enemy -> steel clash + mutual recoil!
export function checkSwordClash(player, enemy) {
  if (enemy.canClash === false) return false;
  if (player.getEnergyFraction && player.getEnergyFraction() < CLASH.minParryEnergyFraction) {
    return false;
  }
  if (!player.isSwinging() || !enemy.isAttacking()) return false;
  if (player.swingHitChecked || enemy.strikeHitChecked) return false;
  const dx = enemy.x - player.x;
  const dz = enemy.z - player.z;
  const dist = Math.hypot(dx, dz);
  if (dist > CLASH.range) return false;

  const toEnemy = Math.atan2(dx, dz);
  const toPlayer = Math.atan2(-dx, -dz);
  return (
    angleDiff(player.facing, toEnemy) <= 1.45 &&
    angleDiff(enemy.facing, toPlayer) <= 1.45
  );
}

export function resolvePlayerSwordSwing(player, enemies, hooks, options = {}) {
  const damageMultiplier = options.damageMultiplier ?? 1;
  const isPhantom = Boolean(options.isPhantom);
  const skillKbBonus = player.getKnockbackSkillBonus ? player.getKnockbackSkillBonus() : 0;
  const instantStunChance = player.getInstantStunChance ? player.getInstantStunChance() : 0;
  const instantKillChance = player.getInstantKillChance ? player.getInstantKillChance() : 0;

  for (const enemy of enemies) {
    if (!enemy.alive || (!isPhantom && player.swingClashed)) continue;
    if (!checkMeleeArcHit(player, enemy, PLAYER.attackRange, PLAYER.swingArcHalfRad)) continue;

    if (!isPhantom && enemy.tryDeflect?.(player.x, player.z)) {
      player.triggerClashRecoil(enemy.x, enemy.z, GOBLIN.armoredDeflectRecoilPlayer);
      enemy.applyKnockback(
        enemy.x - player.x,
        enemy.z - player.z,
        GOBLIN.armoredDeflectRecoilGoblin
      );
      hooks.onEnemyDeflect?.(enemy);
      continue;
    }

    const kbLevel = player.boons?.knockback || 0;
    const isCrit =
      Boolean(enemy.isStunnedOpening?.()) || Math.random() < PLAYER.critChance;
    const baseAtk = (player.getAttackDamage ? player.getAttackDamage() : PLAYER.attackDamage) * damageMultiplier;
    const critMult = PLAYER.critMultiplier + kbLevel * 0.05;
    let dmg = Math.max(
      1,
      Math.round(baseAtk * (isCrit ? critMult : 1) * (0.94 + Math.random() * 0.12))
    );

    const isInstantKill =
      !isPhantom && instantKillChance > 0 && Math.random() < instantKillChance;
    if (isInstantKill) {
      dmg = Math.max(dmg, Math.ceil(enemy.hp));
    }

    const extraKnockback = isCrit && kbLevel > 0;
    // Exponential damping in entities decays at e^(-10*t), so displacement ~= force / 10.
    // On crit (base 4.2 * 1.25 = 5.25), level 5 * 5.75 = ~30.2 force (~3.0 units / ~3 steps).
    const kbLevelMult = extraKnockback ? 1 + kbLevel * 0.95 : 1;
    const kbForce =
      PLAYER.knockbackForce *
      (1 + skillKbBonus) *
      (isCrit ? 1.25 : 1) *
      kbLevelMult;

    const killed = enemy.damage(dmg, isCrit || isInstantKill);
    enemy.applyKnockback(enemy.x - player.x, enemy.z - player.z, kbForce);

    let stunned = false;
    if (!killed && enemy.alive && instantStunChance > 0 && Math.random() < instantStunChance) {
      stunned = Boolean(enemy.applyStun?.(GOBLIN.clashStunDuration));
    }

    hooks.onEnemyHit?.(enemy, dmg, isCrit, killed, extraKnockback, {
      isInstantKill,
      stunned,
      isPhantom,
    });
  }
}

export function resolveGoblinAttack(goblin, player, hooks) {
  if (goblin.strikeClashed) return;
  if (!checkMeleeArcHit(goblin, player, GOBLIN.attackHitRange, GOBLIN.attackArcHalfRad)) return;
  if (player.isInvulnerable()) {
    hooks.onPlayerDodged?.(player);
    return;
  }

  // Rank 4 / Rank 5 Armor skill: chance to block incoming attack
  const blockChance = player.getBlockChance ? player.getBlockChance() : 0;
  if (blockChance > 0 && Math.random() < blockChance) {
    goblin.applyKnockback(goblin.x - player.x, goblin.z - player.z, CLASH.recoilGoblin * 0.55);
    hooks.onPlayerBlocked?.(player, goblin);
    return;
  }

  const rawDamage =
    goblin.variant === 'eliteArmored' ? GOBLIN.eliteArmoredAttackDamage : GOBLIN.attackDamage;
  const dmg = player.mitigateDamage ? player.mitigateDamage(rawDamage) : rawDamage;
  const killed = player.damage(dmg);
  player.applyKnockback(player.x - goblin.x, player.z - goblin.z, GOBLIN.knockbackForce);
  hooks.onPlayerHit?.(player, dmg, killed);

  // Rank 5 Armor skill: 15% chance to heal 10% after being attacked
  if (!killed && player.alive) {
    const healSkill = player.getHealOnHitSkill ? player.getHealOnHitSkill() : null;
    if (healSkill && Math.random() < healSkill.chance) {
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healSkill.fraction);
      const actualHeal = Math.round(player.hp - before);
      hooks.onPlayerHeal?.(player, actualHeal);
    }
  }
}

export function resolveTrollAttack(troll, player, hooks, attack) {
  if (!troll.alive || !player.alive) return;

  let hit = false;
  if (attack.isAoE) {
    const dist = Math.hypot(player.x - attack.impactX, player.z - attack.impactZ);
    hit = dist <= attack.range + player.radius * 0.5;
  } else {
    hit = checkMeleeArcHit(troll, player, attack.range, attack.arcHalfRad);
    if (!hit && attack.impactRadius && attack.impactX !== undefined && attack.impactZ !== undefined) {
      const impactDist = Math.hypot(player.x - attack.impactX, player.z - attack.impactZ);
      hit = impactDist <= attack.impactRadius + player.radius * 0.5;
    }
  }

  if (!hit) return;

  if (player.isInvulnerable()) {
    hooks.onPlayerDodged?.(player);
    return;
  }

  const blockChance = player.getBlockChance ? player.getBlockChance() : 0;
  if (blockChance > 0 && Math.random() < blockChance) {
    troll.applyKnockback(troll.x - player.x, troll.z - player.z, CLASH.recoilGoblin * 0.35);
    hooks.onPlayerBlocked?.(player, troll);
    return;
  }

  const dmg = player.mitigateDamage ? player.mitigateDamage(attack.damage) : attack.damage;
  const killed = player.damage(dmg);
  const originX = attack.isAoE ? attack.impactX : troll.x;
  const originZ = attack.isAoE ? attack.impactZ : troll.z;
  player.applyKnockback(player.x - originX, player.z - originZ, attack.knockback);
  hooks.onPlayerHit?.(player, dmg, killed);

  if (!killed && player.alive) {
    const healSkill = player.getHealOnHitSkill ? player.getHealOnHitSkill() : null;
    if (healSkill && Math.random() < healSkill.chance) {
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healSkill.fraction);
      const actualHeal = Math.round(player.hp - before);
      hooks.onPlayerHeal?.(player, actualHeal);
    }
  }
}
