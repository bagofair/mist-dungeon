import {
  EQUIPMENT,
  getDefaultEquipmentName,
  getEquipmentSkill,
  getStartingEquipment,
} from '../config.js';

export function cloneEquipment(equipment) {
  const fallback = getStartingEquipment();
  const cloneSlot = (slot, defSlot) => {
    if (!slot) return { ...defSlot, skill: null };
    const skill = getEquipmentSkill(slot.skill);
    return { ...slot, skill };
  };
  return {
    sword: cloneSlot(equipment?.sword, fallback.sword),
    armor: cloneSlot(equipment?.armor, fallback.armor),
  };
}

export function sanitizeEquipment(raw) {
  const fallback = getStartingEquipment();
  if (!raw || typeof raw !== 'object') return fallback;

  const validRank = (r) => {
    const n = Math.floor(Number(r));
    return Number.isFinite(n) && n >= 1 && n <= EQUIPMENT.rarities.length ? n : null;
  };

  const sword = { ...fallback.sword };
  if (raw.sword && typeof raw.sword === 'object') {
    const rank = validRank(raw.sword.rank);
    const atk = Math.round(Number(raw.sword.atk));
    if (rank && Number.isFinite(atk) && atk > 0) {
      const skill = getEquipmentSkill(raw.sword.skill);
      const validSkill = skill && skill.slot === 'sword' && skill.rank === rank ? skill : null;
      sword.rank = rank;
      sword.atk = atk;
      sword.skill = validSkill;
      sword.name =
        typeof raw.sword.name === 'string' && raw.sword.name
          ? raw.sword.name
          : getDefaultEquipmentName('sword', rank, validSkill);
    }
  }

  const armor = { ...fallback.armor };
  if (raw.armor && typeof raw.armor === 'object') {
    const rank = validRank(raw.armor.rank);
    const def = Math.round(Number(raw.armor.def));
    if (rank && Number.isFinite(def) && def >= 0) {
      const skill = getEquipmentSkill(raw.armor.skill);
      const validSkill = skill && skill.slot === 'armor' && skill.rank === rank ? skill : null;
      armor.rank = rank;
      armor.def = def;
      armor.skill = validSkill;
      armor.name =
        typeof raw.armor.name === 'string' && raw.armor.name
          ? raw.armor.name
          : getDefaultEquipmentName('armor', rank, validSkill);
    }
  }

  return { sword, armor };
}
