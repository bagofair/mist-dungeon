// Centralized tunable parameters for core mechanics and future roguelike loop scaling.
// Vertical misty forest trail. Visible ground width at the camera target is ~9.4 units,
// so a 12.4-wide walkable trail is slightly wider than the portrait screen.
export const WORLD = {
  halfWidth: 6.2,
  chunkLength: 12,
  chunkOriginZ: 6, // chunk 0 starts here and extends upward (-Z)
  borderDepth: 7, // dense forest wall thickness on each side
  backSlack: 12.0, // how far the player may walk back down from furthest progress
  generateAhead: 42,
  generateBehind: 16,
  encounterSpawnAhead: 18.5, // >= ~18.5 units above the player is off-screen
  firstTriggerZ: -3,
  levelGap: 10, // distance walked between levels before the next encounter triggers
  bonfireEvery: 10,
  bonfireAhead: 19.5,
};

export const CAMERA = {
  fov: 52,
  // Elevated top-down gothic angle angled north so the portrait view showcases walls, torches, gate & silhouettes
  offsetX: 0,
  offsetY: 14.4,
  offsetZ: 9.4,
  // Slight north target bias keeps combat in the upper/middle portion of the portrait frame,
  // leaving the bottom control zone free and unobstructed.
  lookAheadZ: -1.4,
  followLerp: 6.5,
  dashFovBoost: 4.5,
};

export const PLAYER = {
  maxHp: 100,
  radius: 0.46,
  moveSpeed: 5.2,
  turnLerp: 14,
  spawnX: 0,
  spawnZ: 0,

  // Lock facing direction toward the nearest enemy from much farther away
  lockOnRange: 6.8,

  // Sword auto-attack parameters (matched to shorter blade silhouette)
  attackRange: 2.18,
  attackDamage: 20,
  critChance: 0.22,
  critMultiplier: 1.55,
  attackCooldown: 0.68,
  swingDuration: 0.27,
  swingArcHalfRad: 1.22, // Wide cleave (~140°)
  knockbackForce: 4.2,

  // Quick-swipe dash & Dark Souls-style energy/stamina
  dashSpeed: 10.8,
  dashDuration: 0.21,
  dashIFrames: 0.25,
  maxEnergy: 100,
  dashEnergyCost: 34,
  energyRegenDelay: 0.78, // Pause after dash before energy begins restoring
  energyRegenRate: 38, // Energy restored per second

  // Hip lantern light duration (seconds)
  lanternDuration: 60,
};

export const GOBLIN = {
  maxHp: 120,
  radius: 0.42,
  spawnX: 0.15,
  spawnZ: -3.0,
  moveSpeed: 3.05,
  aggroRadius: 6.5,
  leashRadius: 11.5,
  // Preferred standoff distance kept comfortably > player.radius + goblin.radius + MIN_ENTITY_GAP
  attackRange: 1.7,
  preferredStandoff: 1.4,
  retreatDistance: 1.12,
  attackDamage: 14,
  // Quick readable weapon-raise preparation (300ms) before striking
  attackDelayMin: 0.42,
  attackDelayMax: 1.35,
  windupDuration: 0.3,
  strikeDuration: 0.24,
  recoverDuration: 0.22,
  staggerDuration: 0.18,
  clashStunDuration: 1.0, // Stunned for 1s after 2 or 3 clashes
  clashStunMin: 2,
  clashStunMax: 3,
  attackHitRange: 1.98,
  attackArcHalfRad: 1.0,
  knockbackForce: 2.2,
  respawnDelay: 2.0,
  doubleSpawnChance: 0.45,
  // After level 10 (level 11 onwards), encounters can spawn up to 5 enemies
  largePackStartLevel: 11,
  largePackMaxEnemies: 5,

  // Red Goblin variant (spawns from level 5 onwards)
  redStartLevel: 5,
  redSpawnChance: 0.42,
  redMaxHp: 155,
  redEvadeChance: 0.4,
  redLeapChance: 0.45,
  redLeapMaxRange: 4.8,

  // Armored Goblin variant (spawns from level 15 onwards)
  armoredStartLevel: 15,
  armoredSpawnChance: 0.28,
  armoredMaxHp: 210,
  armoredDeflectChance: 0.35,
  armoredDeflectRecoilPlayer: 7.5,
  armoredDeflectRecoilGoblin: 6.8,
};

export const CLASH = {
  range: 2.48,
  recoilPlayer: 2.8,
  recoilGoblin: 5.0,
  hitstop: 0.032,
  shake: 0.13,
  recoilDuration: 0.17,
};

export const COLLISION = {
  // Extra guaranteed separation buffer so goblin and player meshes never overlap
  minEntityGap: 0.18,
};

export const INPUT = {
  joystickMaxRadius: 48,
  deadzone: 0.12,
  // Quick-swipe gesture detection tuned to avoid accidental dashes on normal drags
  swipeMinDistance: 56,
  swipeMaxDurationMs: 200,
  swipeInstantWindowMs: 150,
  swipeMinVelocity: 560, // px/sec
};
