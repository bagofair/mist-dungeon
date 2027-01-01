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

  // Hip lantern light duration (seconds) & fire-source refill radius
  lanternDuration: 120,
  lanternRefillRadius: 2.6,
  lanternFogBaseDensity: 0.028,
  lanternFogDarkDensity: 0.032,
  lanternFogBaseColor: '#1b232c',
  lanternFogDarkColor: '#141b22',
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
  // After level 20 (level 21 onwards), encounters spawn between 3 and 6 enemies
  latePackStartLevel: 21,
  latePackMinEnemies: 3,
  latePackMaxEnemies: 6,

  // Crowd cheer behavior (non-archer goblins when 3+ other enemies already target the player)
  cheerMinOtherAttackers: 3,
  cheerChance: 0.55,
  cheerMaxDist: 6.5,
  cheerJumpCount: 3,
  cheerDuration: 1.14, // 3 hops (~0.38s each)
  cheerJumpHeight: 0.38,
  cheerCooldownMin: 3.2,
  cheerCooldownMax: 5.0,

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

  // Elite Armored Goblin variant (lv71-80: max 1 per level, lv81+: max 2 per level)
  eliteArmoredStartLevel: 71,
  eliteArmoredSpawnChance: 0.24,
  eliteArmoredEarlyMaxPerLevel: 1,
  eliteArmoredMaxPerLevel: 2,
  eliteArmoredMaxHp: 650,
  eliteArmoredAttackDamage: 24,
  eliteArmoredGrowlChance: 0.42,

  // Level 81+: decrease green (normal) goblin occurrence by favoring stronger variants
  lateVariantShiftLevel: 81,
  lateArcherSpawnChance: 0.3,
  lateArmoredSpawnChance: 0.36,
  lateRedSpawnChance: 0.56,

  // Goblin Archer variant (spawns from level 11 onwards)
  archerStartLevel: 11,
  archerSpawnChance: 0.25,
  archerMaxHp: 110,
  archerMoveSpeed: 2.6,
  archerChaseSpeed: 3.6,
  archerAggroRadius: 9.0,
  archerMinRange: 3.4,
  archerMaxRange: 8.5,
  archerPreferredOffset: 6.2, // target distance north (-Z, top of screen) when catching up from off-screen
  archerMinTopOffset: 2.5, // minimum distance north of player considered "at the top of player"
  archerOffScreenNdcY: -1.0, // camera NDC Y below which archer has left the bottom of the screen
  archerOffScreenFallbackZ: 5.8, // fallback world Z behind player if no camera is provided
  archerActionDelayMin: 0.55,
  archerActionDelayMax: 1.45,
  archerWindupDuration: 1.0,
  archerStepDurationMin: 0.45,
  archerStepDurationMax: 0.85,
  archerArrowSpeed: 15.5,
  archerArrowDamage: 16,
  archerArrowRadius: 0.14,
  archerArrowMaxDist: 16.0,
};

export const TROLL = {
  spawnLevel: 39, // Right before the 4th purifying bonfire (level 40)
  escortGoblinCount: 3, // Accompanied by 3 random goblins
  maxHp: 950, // Heavy mini-boss HP pool
  radius: 0.78,
  moveSpeed: 1.75, // Slow, heavy lumbering approach
  aggroRadius: 9.5,
  leashRadius: 18.0,
  preferredStandoff: 2.15,
  knockbackResistance: 0.22,

  attackDelayMin: 0.85,
  attackDelayMax: 1.55,
  recoverDuration: 0.65,
  staggerDuration: 0.22,
  stunDuration: 1.0,

  // Attack 1: Jump to slam ground after every 5 club attacks (slower arc, lands on back stunned for 3s)
  attacksBeforeJump: 5,
  jumpMinRange: 0.0,
  jumpMaxRange: 7.2,
  jumpWindupDuration: 0.78,
  jumpAirDuration: 1.15,
  jumpLandStunDuration: 3.0,
  jumpStandUpDuration: 0.65,
  jumpHeight: 2.65,
  jumpSlamRadius: 2.85,
  jumpSlamDamage: 30,
  jumpSlamKnockback: 6.2,
  jumpSlamShake: 0.95,

  // Attack 2: Overhead windup + double ground slam (with upper-body motion)
  doubleSlamTriggerRange: 3.15,
  doubleSlamWindupDuration: 0.68,
  doubleSlamHit1Duration: 0.24,
  doubleSlamMidRaiseDuration: 0.44,
  doubleSlamHit2Duration: 0.28,
  doubleSlamRange: 3.15,
  doubleSlamArcHalfRad: 0.85,
  doubleSlamImpactForward: 1.8,
  doubleSlamImpactRadius: 1.4,
  doubleSlamDamage: 24,
  doubleSlamKnockback: 4.5,
  doubleSlamShake1: 0.48,
  doubleSlamShake2: 0.64,

  // Attack 3: Side windup + wide arc sweep
  wideTriggerRange: 3.35,
  wideWindupDuration: 0.65,
  wideSwingDuration: 0.34,
  wideArcRange: 3.35,
  wideArcHalfRad: 1.85, // ~212° sweeping wide cleave
  wideArcDamage: 26,
  wideArcKnockback: 5.8,
  wideArcShake: 0.38,
};

export const FILIK = {
  radius: 0.42,
  followOffsetX: -0.95, // follow behind and to the left of the Captain
  followOffsetZ: 1.55, // behind player (+Z is south/behind on the vertical trail)
  followStopDist: 0.35,
  followRunDist: 3.1,
  teleportDist: 10.0, // teleport back behind player if stuck/too far away
  paceRunThreshold: 3.4, // player speed threshold to switch from walk to run
  paceWalkThreshold: 2.8, // lower hysteresis threshold to switch back to walk
  walkSpeed: 3.1,
  runSpeed: 5.4,
  returnWalkSpeed: 2.35, // slowly walks back behind the player after cheering
  turnLerp: 12,

  // Combat detection & evasion
  detectRange: 10.5,
  evadeDistance: 3.6, // tries to back away if an enemy gets closer than this
  dodgeTriggerDistance: 2.15,
  dodgeSpeed: 7.4,
  dodgeDuration: 0.32,
  dodgeCooldown: 2.2,
  preferredRangeMin: 4.0,
  preferredRangeMax: 7.8,

  // Bow attack cycle synced with filikModel.js ('attack' animation cycle is 1.85s, release at ~0.76)
  attackAnimDuration: 1.85,
  attackReleaseCycle: 0.76,
  attackCycleSpeed: 1.18, // slightly snappier draw-to-release feel
  arrowSpeed: 18.0,
  arrowDamage: 18,
  arrowRadius: 0.14,
  arrowMaxDist: 16.5,

  // Occasional reposition while attacking
  repositionChance: 0.45,
  repositionDurationMin: 0.55,
  repositionDurationMax: 1.15,
  repositionWalkSpeed: 2.9,

  // Post-combat cheer
  cheerDuration: 1.65,
};

export const CLASH = {
  range: 2.48,
  recoilPlayer: 2.8,
  recoilGoblin: 5.0,
  hitstop: 0.032,
  shake: 0.13,
  recoilDuration: 0.17,
  staminaCost: 14,
  eliteStaminaCost: 22,
  minParryEnergyFraction: 0.1,
};

export const COLLISION = {
  // Extra guaranteed separation buffer so goblin and player meshes never overlap
  minEntityGap: 0.18,
};

export const EQUIPMENT = {
  startingRank: 2,
  // Defense mitigation constant: finalDmg = round(rawDmg * defMitigationScale / (defMitigationScale + def))
  defMitigationScale: 30,
  // Bonus skill roll chance by equipment rank (20% for Rank 4, 60% for Rank 5)
  skillChance: 0.2,
  skillChanceByRank: {
    4: 0.2,
    5: 0.6,
  },
  // Rarity tiers 1..5 with color styling, roll weight, and ATK/DEF ranges.
  // Starting equipment (new game) uses the static average of Rank 2 (ATK 20, DEF 10).
  // Rank 4 and Rank 5 have wide, overlapping stat ranges; higher-tier skills differentiate them.
  rarities: [
    {
      rank: 1,
      label: 'Rank 1',
      color: '#ffffff', // White
      weight: 35,
      swordNames: [
        'Worn Greatsword',
        'Chipped Broadsword',
        'Rusted Claymore',
        'Pitted Longsword',
        'Tarnished Blade',
      ],
      armorNames: [
        'Worn Mail',
        'Dented Brigandine',
        'Rusted Hauberk',
        'Cracked Breastplate',
        'Battered Cuirass',
      ],
      atkMin: 12,
      atkMax: 17,
      defMin: 3,
      defMax: 7,
    },
    {
      rank: 2,
      label: 'Rank 2',
      color: '#5ec96a', // Green
      weight: 40,
      swordNames: [
        'Iron Greatsword',
        "Soldier's Claymore",
        'Forged Longsword',
        "Watchman's Blade",
        'Steel Bastard Sword',
      ],
      armorNames: [
        'Knight Plate',
        'Iron Cuirass',
        'Vanguard Mail',
        'Sentinel Hauberk',
        'Steel Brigandine',
      ],
      atkMin: 18,
      atkMax: 22,
      defMin: 8,
      defMax: 12,
    },
    {
      rank: 3,
      label: 'Rank 3',
      color: '#58a8ff', // Blue
      weight: 25,
      swordNames: [
        'Tempered Greatsword',
        'Silvered Claymore',
        'Frostforged Blade',
        "Knight's Zweihander",
        'Gleaming Longsword',
      ],
      armorNames: [
        'Tempered Plate',
        'Silvered Cuirass',
        'Frostforged Mail',
        "Warden's Harness",
        'Gleaming Hauberk',
      ],
      atkMin: 23,
      atkMax: 29,
      defMin: 13,
      defMax: 18,
    },
    {
      rank: 4,
      label: 'Rank 4',
      color: '#b975ff', // Purple
      weight: 12,
      swordNames: [
        'Runed Greatsword',
        'Obsidian Claymore',
        'Vesper Blade',
        'Moonlit Zweihander',
        'Dusksteel Edge',
      ],
      armorNames: [
        'Runed Plate',
        'Obsidian Cuirass',
        'Vesper Harness',
        'Moonlit Mail',
        'Dusksteel Hauberk',
      ],
      atkMin: 28,
      atkMax: 44,
      defMin: 17,
      defMax: 30,
    },
    {
      rank: 5,
      label: 'Rank 5',
      color: '#ff9838', // Orange
      weight: 5,
      swordNames: [
        'Ashen Greatsword',
        'Cinderbone Blade',
        'Sovereign Claymore',
        'Eclipse Zweihander',
        'Oathbreaker Edge',
      ],
      armorNames: [
        'Ashen Plate',
        'Cinderbone Cuirass',
        'Sovereign Aegis',
        'Eclipse Harness',
        'Oathkeeper Plate',
      ],
      atkMin: 34,
      atkMax: 54,
      defMin: 22,
      defMax: 40,
    },
  ],
};

export const EQUIPMENT_SKILLS = {
  // Rank 4 Sword skills
  r4_sword_knockback: {
    id: 'r4_sword_knockback',
    rank: 4,
    slot: 'sword',
    name: 'Forceful Edge',
    nameSuffix: 'of Force',
    desc: '+10% Knockback',
    knockbackBonus: 0.1,
  },
  r4_sword_atk_speed: {
    id: 'r4_sword_atk_speed',
    rank: 4,
    slot: 'sword',
    name: 'Quickened Steel',
    nameSuffix: 'of Swiftness',
    desc: '+10% Attack Speed',
    atkSpeedBonus: 0.1,
  },
  r4_sword_instant_stun: {
    id: 'r4_sword_instant_stun',
    rank: 4,
    slot: 'sword',
    name: 'Stunning Blow',
    nameSuffix: 'of Stunning',
    desc: '10% Chance to Instant Stun',
    instantStunChance: 0.1,
  },

  // Rank 4 Armor skills
  r4_armor_block: {
    id: 'r4_armor_block',
    rank: 4,
    slot: 'armor',
    name: 'Iron Ward',
    nameSuffix: 'of Warding',
    desc: '10% Chance to Block',
    blockChance: 0.1,
  },
  r4_armor_move_speed: {
    id: 'r4_armor_move_speed',
    rank: 4,
    slot: 'armor',
    name: 'Fleet Stride',
    nameSuffix: 'of Striding',
    desc: '+10% Movement Speed',
    moveSpeedBonus: 0.1,
  },
  r4_armor_dash_dist: {
    id: 'r4_armor_dash_dist',
    rank: 4,
    slot: 'armor',
    name: 'Shadow Step',
    nameSuffix: 'of Shadowstep',
    desc: 'Increased Dash Distance',
    dashDistanceMult: 1.3,
  },

  // Rank 5 Sword skills
  r5_sword_knockback: {
    id: 'r5_sword_knockback',
    rank: 5,
    slot: 'sword',
    name: 'Titan Edge',
    nameSuffix: 'of the Titan',
    desc: '+15% Knockback',
    knockbackBonus: 0.15,
  },
  r5_sword_atk_speed: {
    id: 'r5_sword_atk_speed',
    rank: 5,
    slot: 'sword',
    name: 'Tempest Steel',
    nameSuffix: 'of the Tempest',
    desc: '+20% Attack Speed',
    atkSpeedBonus: 0.2,
  },
  r5_sword_instant_kill: {
    id: 'r5_sword_instant_kill',
    rank: 5,
    slot: 'sword',
    name: 'Reaper Edge',
    nameSuffix: 'of Execution',
    desc: '10% Chance to Instant Kill',
    instantKillChance: 0.1,
  },
  r5_sword_phantom: {
    id: 'r5_sword_phantom',
    rank: 5,
    slot: 'sword',
    name: 'Sword Phantom',
    nameSuffix: 'of the Phantom',
    desc: 'Phantom blade deals a 2nd slash after attack',
    phantomSlash: true,
    phantomDamageMult: 0.75,
    phantomDelay: 0.16,
  },

  // Rank 5 Armor skills
  r5_armor_block: {
    id: 'r5_armor_block',
    rank: 5,
    slot: 'armor',
    name: 'Aegis Ward',
    nameSuffix: 'of the Bastion',
    desc: '15% Chance to Block',
    blockChance: 0.15,
  },
  r5_armor_heal_on_hit: {
    id: 'r5_armor_heal_on_hit',
    rank: 5,
    slot: 'armor',
    name: 'Sanguine Plate',
    nameSuffix: 'of Renewal',
    desc: '15% Chance to Heal 10% after being attacked',
    healOnHitChance: 0.15,
    healOnHitFraction: 0.1,
  },
  r5_armor_move_speed: {
    id: 'r5_armor_move_speed',
    rank: 5,
    slot: 'armor',
    name: 'Gale Stride',
    nameSuffix: 'of the Gale',
    desc: '+20% Movement Speed',
    moveSpeedBonus: 0.2,
  },
  r5_armor_dash_mastery: {
    id: 'r5_armor_dash_mastery',
    rank: 5,
    slot: 'armor',
    name: 'Mist Walker',
    nameSuffix: 'of the Mistwalker',
    desc: 'Longer Dash & Lower Stamina Cost',
    dashDistanceMult: 1.35,
    dashCostMult: 0.7,
  },
};

export function getEquipmentSkill(skillOrId) {
  if (!skillOrId) return null;
  const id = typeof skillOrId === 'string' ? skillOrId : skillOrId.id;
  return id && EQUIPMENT_SKILLS[id] ? { ...EQUIPMENT_SKILLS[id] } : null;
}

export function getSkillPool(rank, slot) {
  return Object.values(EQUIPMENT_SKILLS).filter((s) => s.rank === rank && s.slot === slot);
}

export function rollEquipmentSkill(rank, slot) {
  const pool = getSkillPool(rank, slot);
  if (pool.length === 0) return null;
  const chance = EQUIPMENT.skillChanceByRank?.[rank] ?? EQUIPMENT.skillChance;
  if (Math.random() >= chance) return null;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return { ...chosen };
}

export const CHEST = {
  startLevel: 10,
  spawnChance: 0.2,
  largePackSpawnChance: 0.8,
  maxRankFromLevel10: 3,
  // Level-tiered equipment rarity weights (evaluated from highest minLevel down).
  rarityTables: [
    { minLevel: 70, weights: { 1: 0, 2: 0, 3: 25, 4: 45, 5: 30 } },
    { minLevel: 50, weights: { 1: 0, 2: 0, 3: 55, 4: 35, 5: 10 } },
    { minLevel: 30, weights: { 1: 0, 2: 45, 3: 40, 4: 15, 5: 0 } },
    { minLevel: 10, weights: { 1: 35, 2: 40, 3: 25, 4: 0, 5: 0 } },
    { minLevel: 1, weights: { 1: 35, 2: 40, 3: 0, 4: 0, 5: 0 } },
  ],
  radius: 0.46,
  interactRadius: 1.75,
  potionHealFraction: 0.5,
};

export const DEAD_BODY = {
  startLevel: 21,
  spawnChance: 0.35,
  radius: 0.52,
  interactRadius: 1.85,
};

export function getRarityInfo(rank) {
  return EQUIPMENT.rarities.find((r) => r.rank === rank) || EQUIPMENT.rarities[1];
}

export function getDefaultEquipmentName(type, rank, skill = null) {
  const rarity = getRarityInfo(rank);
  const base = type === 'sword' ? rarity.swordNames[0] : rarity.armorNames[0];
  return skill?.nameSuffix ? `${base} ${skill.nameSuffix}` : base;
}

export function rollEquipmentName(type, rank, skill = null) {
  const rarity = getRarityInfo(rank);
  const pool = type === 'sword' ? rarity.swordNames : rarity.armorNames;
  const base = pool[Math.floor(Math.random() * pool.length)];
  return skill?.nameSuffix ? `${base} ${skill.nameSuffix}` : base;
}

export function getStartingEquipment() {
  const r2 = getRarityInfo(EQUIPMENT.startingRank);
  return {
    sword: {
      type: 'sword',
      rank: r2.rank,
      name: r2.swordNames[0],
      atk: r2.atkMin,
      skill: null,
    },
    armor: {
      type: 'armor',
      rank: r2.rank,
      name: r2.armorNames[0],
      def: r2.defMin,
      skill: null,
    },
  };
}

export function getChestRarityWeightsForLevel(level) {
  const entry =
    CHEST.rarityTables.find((t) => level >= t.minLevel) ||
    CHEST.rarityTables[CHEST.rarityTables.length - 1];
  return entry.weights;
}

export function getMaxChestRankForLevel(level) {
  const weights = getChestRarityWeightsForLevel(level);
  let maxRank = EQUIPMENT.startingRank;
  for (const r of EQUIPMENT.rarities) {
    if ((weights[r.rank] || 0) > 0 && r.rank > maxRank) {
      maxRank = r.rank;
    }
  }
  return maxRank;
}

export function rollEquipmentForRank(type, rank) {
  const rarity = getRarityInfo(rank);
  const skill = rollEquipmentSkill(rarity.rank, type);
  const name = rollEquipmentName(type, rarity.rank, skill);
  if (type === 'sword') {
    const atk = rarity.atkMin + Math.floor(Math.random() * (rarity.atkMax - rarity.atkMin + 1));
    return {
      type: 'sword',
      rank: rarity.rank,
      name,
      atk,
      skill,
    };
  }
  const def = rarity.defMin + Math.floor(Math.random() * (rarity.defMax - rarity.defMin + 1));
  return {
    type: 'armor',
    rank: rarity.rank,
    name,
    def,
    skill,
  };
}

export function rollChestLoot(level) {
  const roll = Math.random();
  if (roll < 1 / 3) {
    return { type: 'potion', healFraction: CHEST.potionHealFraction };
  }

  const weights = getChestRarityWeightsForLevel(level);
  const eligible = EQUIPMENT.rarities
    .map((r) => ({ rarity: r, weight: weights[r.rank] || 0 }))
    .filter((entry) => entry.weight > 0);
  const totalWeight = eligible.reduce((sum, entry) => sum + entry.weight, 0);
  let pick = Math.random() * totalWeight;
  let rarity = eligible[eligible.length - 1].rarity;
  for (const entry of eligible) {
    pick -= entry.weight;
    if (pick <= 0) {
      rarity = entry.rarity;
      break;
    }
  }

  return rollEquipmentForRank(roll < 2 / 3 ? 'sword' : 'armor', rarity.rank);
}

export const INPUT = {
  joystickMaxRadius: 48,
  deadzone: 0.12,
  // Quick-swipe gesture detection tuned to avoid accidental dashes on normal drags
  swipeMinDistance: 56,
  swipeMaxDurationMs: 200,
  swipeInstantWindowMs: 150,
  swipeMinVelocity: 560, // px/sec
};

export const FORK = {
  startLevel: 21, // Only start spawning after the 2nd bonfire (level 20)
  spawnChance: 0.14, // Low chance to replace a normal encounter with a forked road
  spawnAhead: 17.5, // South edge of the divider ahead of the player (off-screen)
  dividerLength: 10.5, // Length of the central grove separating left & right paths
  entryTriggerOffset: 2.6, // Distance past divider south edge before fading into chosen path
  extraHalfWidth: 2.2, // Widen trail edges on both sides so forked lanes feel roomy
  taperLength: 3.0, // Smooth widening ramp before/after the divider
  laneCenterX: 4.5, // Left lane at -4.5, right lane at +4.5 (widened halfWidth = 8.4)
  campMinEnemies: 5,
  campMaxEnemies: 6,
  campChestChance: 0.8, // 80% chance to spawn a chest when taking the goblin camp path
};

export const WEATHER = {
  rainChance: 0.15, // 15% chance for rain to start when entering a new level
  rainMinLevels: 4, // Keep rain active for at least 4 levels once started
  rainDropCount: 160, // Falling rain streaks around the camera/player
};

export const CASTLE = {
  townStartLevel: 71,
  gateApproachLevel: 79,
  interiorStartLevel: 80,
  betaEndFireNumber: 10,
  gateAhead: 14.5, // Z offset ahead of player when spawning level 79 gate-only approach
  gateTriggerOffset: 1.8, // Distance south of gate center where player triggers fade into level 80
  bonfireAhead: 7.5, // Fire position ahead of player inside the castle on level 80
  oriannaOffsetX: 1.25, // Mage Orianna stands beside the fire on the right
  oriannaOffsetZ: -0.15,
};

export const ORIANNA = {
  followOffsetX: 0.95, // follow behind and to the right of the Captain (mirrors Filik)
  followOffsetZ: 1.55,
  teleportDist: 10.0, // teleport back behind player if stuck/too far away
  supportChance: 0.3, // 30% chance to trigger shield or small heal when enemy hits player
  shieldHp: 30,
  shieldDuration: 4.0, // Shield auto-expires after 4 seconds
  healHp: 20,
};

