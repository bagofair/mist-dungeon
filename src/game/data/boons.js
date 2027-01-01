// Diary entries & boon pool reference:
// https://docs.google.com/document/d/1a-211RI1OZTSzM6smS8I33a7_5FNEIUcfvcaz4nYGf8/edit?usp=drivesdk

export const BOON_POOL = [
  { id: 'atkSpeed', name: 'Swift Blade', max: 10, desc: 'Increase attack speed by 15%' },
  { id: 'knockback', name: 'Heavy Blow', max: 5, desc: 'Critical hits deal more damage and knock enemies back further' },
  { id: 'counter', name: 'Swift Riposte', max: 5, desc: 'Counterattack immediately after a parry' },
  { id: 'doubleSwing', name: 'Twin Cleave', max: 3, desc: 'Unleash a follow-up double swing' },
  { id: 'dashAttack', name: 'Phantom Dash', max: 3, desc: 'Dash through enemies to slash them' },
  {
    id: 'blockArrow',
    name: 'Arrow Ward',
    max: 3,
    minFire: 3,
    desc: 'Chance to block incoming arrows',
  },
];

const DIARY_ENTRIES_BY_FIRE = {
  1: [
    'Encountered a few goblins and found a purifying blue fire.',
    "The fire brought back a piece of my memory. I'm part of a royal squad, I'm not supposed to be alone. Where is everyone else?",
  ],
  2: [
    'More monsters the deeper I go, and the mist never seems to lift.',
    "The fire cleared my head again. These creatures are goblins, and I'm inside Wylom Forest, where the ancient castle is rumored to be.",
  ],
  3: [
    "Found Bolgan wounded by the fire. A troll smashed him up ahead, so he can't move from here.",
    "We remembered our mission: the King sent our squad into this Demon's Domain after goblins began raiding nearby villages.",
  ],
  4: [
    'Made it past the troll. My hands are still shaking.',
    'Remembered marching into the mist in formation before everything went cold and we were separated.',
    'A strange voice spoke from the fire, telling me to follow the blue flames.',
  ],
  5: [
    'Ran into Filik resting by the fire after fleeing from the troll.',
    'He joined me with his bow. Having someone watch my back again makes a real difference.',
  ],
  6: [
    'The air feels thin and cracked here, like glass breaking overhead.',
    'Remembered when the castle suddenly became visible some time ago. People rushed in for treasure and never came back.',
    'The voice said the seal hiding the castle is failing, and Filik heard her too.',
  ],
  7: [
    'Fought through a heavy pack of monsters guarding the bridge to the castle gates.',
    "Up close, it doesn't look like a demon's lair at all. Just an old royal castle.",
    'The voice told us the answers are waiting inside.',
  ],
  8: [
    'Stepped inside the Grand Hall and found the royal mage, Orianna, beside the fire. She was the voice guiding us.',
    "Malchor cursed this castle long ago. The goblins we've been fighting were the kingdom's own people.",
    "Since we're inside, Orianna dropped the outer pedestals and joined us as support. Her magic can't harm the goblins, only heal and shield us.",
  ],
  9: [
    "Orianna promised to guide us to the kingdom's remaining treasure once Malchor's curse is broken.",
  ],
  10: [
    'The last blue flame before the throne room doors.',
    "Filik asked what happens to the goblins once the curse breaks. Orianna doesn't know, only that it will stop growing. I hope they find some closure.",
    "After resting, Orianna thanked us on behalf of her kingdom. We're protecting our own too. Time to end this.",
  ],
};

// Expected dungeon level for each purifying blue bonfire checkpoint.
export const FIRE_LEVELS = {
  1: 10,
  2: 20,
  3: 30,
  4: 40,
  5: 50,
  6: 60,
  7: 70,
  8: 80,
  9: 90,
  10: 100,
};

export function getExpectedFireLevel(fireNumber, bonfireEvery = 10) {
  return FIRE_LEVELS[fireNumber] ?? fireNumber * bonfireEvery;
}

export function getFireNumberForLevel(level, bonfireEvery = 10) {
  for (const [fire, expectedLevel] of Object.entries(FIRE_LEVELS)) {
    if (expectedLevel === level) return Number(fire);
  }
  return Math.max(1, Math.round(level / bonfireEvery));
}

export function formatOrdinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function buildDiaryEntry(entryNumber, learnedText, level = null) {
  const expectedLevel = getExpectedFireLevel(entryNumber);
  const storyBullets = DIARY_ENTRIES_BY_FIRE[entryNumber] || [
    'Reached another purifying blue fire.',
  ];
  return {
    fireNumber: entryNumber,
    level: level ?? expectedLevel,
    title: `${formatOrdinal(entryNumber)} fire:`,
    bullets: [...storyBullets, `Learn ${learnedText}`],
  };
}
