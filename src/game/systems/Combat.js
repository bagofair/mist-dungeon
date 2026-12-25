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

export function resolvePlayerSwordSwing(player, enemies, hooks) {
  for (const enemy of enemies) {
    if (!enemy.alive || player.swingClashed) continue;
    if (!checkMeleeArcHit(player, enemy, PLAYER.attackRange, PLAYER.swingArcHalfRad)) continue;

    if (enemy.tryDeflect?.(player.x, player.z)) {
      player.triggerClashRecoil(enemy.x, enemy.z, GOBLIN.armoredDeflectRecoilPlayer);
      enemy.applyKnockback(
        enemy.x - player.x,
        enemy.z - player.z,
        GOBLIN.armoredDeflectRecoilGoblin
      );
      hooks.onEnemyDeflect?.(enemy);
      continue;
    }

    const isCrit = Math.random() < PLAYER.critChance;
    const baseAtk = player.getAttackDamage ? player.getAttackDamage() : PLAYER.attackDamage;
    const dmg = Math.round(
      baseAtk * (isCrit ? PLAYER.critMultiplier : 1) * (0.94 + Math.random() * 0.12)
    );

    const extraKnockback =
      player.boons?.knockback > 0 && Math.random() < 0.15 * player.boons.knockback;
    const kbForce =
      PLAYER.knockbackForce * (isCrit ? 1.25 : 1) * (extraKnockback ? 2.4 : 1);

    const killed = enemy.damage(dmg, isCrit);
    enemy.applyKnockback(enemy.x - player.x, enemy.z - player.z, kbForce);
    hooks.onEnemyHit?.(enemy, dmg, isCrit, killed, extraKnockback);
  }
}

export function resolveGoblinAttack(goblin, player, hooks) {
  if (goblin.strikeClashed) return;
  if (!checkMeleeArcHit(goblin, player, GOBLIN.attackHitRange, GOBLIN.attackArcHalfRad)) return;
  if (player.isInvulnerable()) {
    hooks.onPlayerDodged?.(player);
    return;
  }

  const dmg = player.mitigateDamage ? player.mitigateDamage(GOBLIN.attackDamage) : GOBLIN.attackDamage;
  const killed = player.damage(dmg);
  player.applyKnockback(player.x - goblin.x, player.z - goblin.z, GOBLIN.knockbackForce);
  hooks.onPlayerHit?.(player, dmg, killed);
}
