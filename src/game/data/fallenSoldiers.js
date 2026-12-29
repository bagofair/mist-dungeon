// Pure static catalog of the 22 fallen soldiers from the royal expedition.
// Each character is assigned to either the 'soldier' or 'scout' 3D model
// and one of two pose variants (0 or 1).
// Alive squadmates (excluded): Bolgan, Filik.

export const FALLEN_SOLDIERS = [
  // --- Recognized by the Captain (8) ---
  {
    id: 'gideon',
    name: 'Gideon',
    recognized: true,
    modelType: 'scout',
    poseVariant: 0,
    cue: 'Tracker / snapped charcoal stick',
    dialogue: [
      'Wait... I know that coat. That snapped charcoal stick...',
      'Gideon? Yes, Gideon. He was supposed to mark the safe paths through the brush.',
    ],
  },
  {
    id: 'darrin',
    name: 'Darrin',
    recognized: true,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Shieldbearer / split shield',
    dialogue: [
      'Hold on... that shield crest looks familiar. The front-line posture...',
      'Darrin? Darrin, you took the lead during every march. Whatever split that shield was huge.',
    ],
  },
  {
    id: 'maren',
    name: 'Maren',
    recognized: true,
    modelType: 'scout',
    poseVariant: 1,
    cue: 'Medic / open satchel & bandages',
    dialogue: [
      "That satchel... I've seen her carry it before. Wait...",
      'Maren? Maren, her bandages are scattered in the mud. She was trying to patch someone up when they got her.',
    ],
  },
  {
    id: 'garrick',
    name: 'Garrick',
    recognized: true,
    modelType: 'scout',
    poseVariant: 0,
    cue: 'Archer / empty quiver',
    dialogue: [
      "That's one of ours. The way he holds his bow... I know him.",
      "Garrick... right. He never missed a target in training. Quiver's completely empty.",
    ],
  },
  {
    id: 'tomas',
    name: 'Tomas',
    recognized: true,
    modelType: 'soldier',
    poseVariant: 1,
    cue: 'Squire / dented recruit armor',
    dialogue: [
      'He looks so young... wait, I remember that face. No...',
      'Tomas? Tomas, you barely passed inspection last month. I told the King you were too young for this expedition.',
    ],
  },
  {
    id: 'haldor',
    name: 'Haldor',
    recognized: true,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Veteran Sergeant / scarred pauldrons',
    dialogue: [
      'Those scarred pauldrons... I know that stance anywhere. Sergeant...',
      'Haldor? Haldor, you trained half the squad, myself included. Seeing you go down like this makes my stomach turn.',
    ],
  },
  {
    id: 'sera',
    name: 'Sera',
    recognized: true,
    modelType: 'scout',
    poseVariant: 1,
    cue: 'Quartermaster / torn ledger pages',
    dialogue: [
      'A leather ledger... I remember seeing someone write in that every night.',
      'Sera? Yes... Sera kept the maps and rations. Half the pages are torn out, soaked dark.',
    ],
  },
  {
    id: 'bram',
    name: 'Bram',
    recognized: true,
    modelType: 'soldier',
    poseVariant: 1,
    cue: "Bolgan's sparring partner / twin notches on blade",
    dialogue: [
      'Wait... twin notches on the blade. I remember him sparring near the campfire...',
      "Bram? Bram... Bolgan's going to be devastated when he hears. You two were practically brothers.",
    ],
  },

  // --- Unfamiliar Soldiers (14) ---
  {
    id: 'unknown_1',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 0,
    cue: 'Goblin arrows in back',
    dialogue:
      "Three arrows in his back. Looks like he was trying to crawl away from whatever ambushed him. I don't recognize him.",
  },
  {
    id: 'unknown_2',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Crushed breastplate',
    dialogue: "His breastplate is caved in completely. That wasn't a goblin blade.",
  },
  {
    id: 'unknown_3',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 1,
    cue: 'Clutching an empty glass vial',
    dialogue: 'Her fingers are locked around an empty glass vial. At least she went down fighting.',
  },
  {
    id: 'unknown_4',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 1,
    cue: 'Leaning against a tree',
    dialogue: 'No obvious wounds... maybe he bled out, or maybe this mist just drained him.',
  },
  {
    id: 'unknown_5',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Broken sword beside him',
    dialogue: 'Blade snapped right at the hilt. Whoever he was, I hope he took a few of them with him.',
  },
  {
    id: 'unknown_6',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 1,
    cue: 'Torn royal cloak',
    dialogue:
      "Standard-issue cloak, torn to shreds. I don't recognize her face... or maybe I just haven't remembered her yet.",
  },
  {
    id: 'unknown_7',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 1,
    cue: 'Royal crest intact',
    dialogue: 'His royal crest is still polished clean. He must have fallen right after we crossed into the mist.',
  },
  {
    id: 'unknown_8',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 0,
    cue: 'Holding an unlit lantern',
    dialogue: "Still gripping a rusted lantern. Even fire couldn't hold the dark back out here.",
  },
  {
    id: 'unknown_9',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 0,
    cue: 'Face down near spilled rations',
    dialogue:
      'Looks like he collapsed before he could even reach his pack. How long have we been wandering in here?',
  },
  {
    id: 'unknown_10',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Deep claw marks on helm',
    dialogue: 'Deep gouges straight across the iron helm. What kind of monster leaves marks like that?',
  },
  {
    id: 'unknown_11',
    name: null,
    recognized: false,
    modelType: 'scout',
    poseVariant: 1,
    cue: 'Folded letter in coat pocket',
    dialogue: "There's a folded letter tucked inside her coat. The ink's smeared beyond reading... I'll leave it with her.",
  },
  {
    id: 'unknown_12',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 1,
    cue: 'Scattered camp gear',
    dialogue: 'Dropped bedroll, sword still half-drawn. They must have ambushed him while he rested.',
  },
  {
    id: 'unknown_13',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 0,
    cue: 'Mud-caked armor, bent blade',
    dialogue: "Caked in mud and dry blood. I don't know his name, but he fought hard for every step.",
  },
  {
    id: 'unknown_14',
    name: null,
    recognized: false,
    modelType: 'soldier',
    poseVariant: 1,
    cue: 'Kneeling upright, weapon raised forward',
    dialogue: 'He died facing straight ahead, sword still raised. Even lost in the mist, he never turned back.',
  },
];

export const VALID_FALLEN_IDS = new Set(FALLEN_SOLDIERS.map((entry) => entry.id));

export function pickRandomUnseenFallenSoldier(interactedIds, { allowRecognized = false } = {}) {
  const excluded =
    interactedIds instanceof Set ? interactedIds : new Set(Array.isArray(interactedIds) ? interactedIds : []);
  const remaining = FALLEN_SOLDIERS.filter(
    (entry) => !excluded.has(entry.id) && (allowRecognized || !entry.recognized)
  );
  if (remaining.length === 0) return null;
  return remaining[Math.floor(Math.random() * remaining.length)];
}
