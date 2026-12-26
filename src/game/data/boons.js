export const BOON_POOL = [
  { id: 'atkSpeed', name: 'Swift Blade', max: 10, desc: 'Increase attack speed by 20%' },
  { id: 'knockback', name: 'Heavy Blow', max: 5, desc: 'Attacks can knock enemies back' },
  { id: 'counter', name: 'Swift Riposte', max: 5, desc: 'Counterattack immediately after a parry' },
  { id: 'doubleSwing', name: 'Twin Cleave', max: 5, desc: 'Unleash a follow-up double swing' },
  { id: 'dashAttack', name: 'Phantom Dash', max: 3, desc: 'Dash through enemies to slash them' },
  {
    id: 'blockArrow',
    name: 'Arrow Ward',
    max: 3,
    minFire: 3,
    desc: '10%/20%/30% chance to block incoming arrows',
  },
];

export function formatOrdinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function buildDiaryEntry(entryNumber, learnedText) {
  let bullets;
  if (entryNumber === 1) {
    bullets = [
      'Encounter few goblins and find a purifying blue fire',
      "The fire power makes me remember something I forgot, I'm not supposed to be alone! where are all my guild mates?",
      `Learn ${learnedText}`,
    ];
  } else if (entryNumber === 2) {
    bullets = [
      "I remember that we are on our way to the ruined castle! but I still can't find my guild mates",
      `learn ${learnedText}`,
    ];
  } else if (entryNumber === 3) {
    bullets = [
      'I found bolgan wounded after being attacked by a troll',
      `learn ${learnedText}`,
    ];
  } else {
    bullets = [
      'reached another purifying blue fire.',
      `learn ${learnedText}`,
    ];
  }
  return {
    title: `${formatOrdinal(entryNumber)} fire:`,
    bullets,
  };
}
