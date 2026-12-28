// Centralized dialogue script for all game scenes.
//
// Story & dialogue reference (Acts I–III, core lore, epilogue):
// https://docs.google.com/document/d/1TXQlCqlEwkhkJOfyf96BCfFg4iZUuIyzTz_pGZswbA4/edit?usp=drivesdk
//
// How to edit:
// - Add a line:    insert a string `'your line here'` (defaults to `speaker: 'player'`),
//                  `{ text: 'your line here', speaker: 'bolgan' }` (chat bubble over an NPC model),
//                  or `{ text: 'your line here', style: 'voice' }` (centered ethereal voice)
// - Remove a line: delete it from the scene's array (leave `[]` to skip dialogue for that scene)
// - Speakers:      omit `speaker` for the player (Captain), set `speaker: '<id>'` for a registered
//                  NPC model (e.g. 'bolgan'), or set `style: 'voice'` for Orianna's ethereal voice.

export const DIALOGUES = {
  // Act I — Scene 1: Plays once when starting a new game for the first time
  intro: [
    '...Where am I?',
    'Ugh... my head is throbbing.',
    "Why am I even out here? I can't remember a single thing...",
    'I need to stay calm and find a way out of these woods first.',
  ],

  // Act I — Scene 2: Plays once after defeating the level 1 goblin encounter
  firstClear: [
    'What were those things?',
    "They looked almost human... but definitely weren't.",
    "I don't know where they're coming from, so I better stay alert.",
  ],

  // Act I — Scene 3: Plays once when approaching the very first bonfire
  firstBonfire: [
    "What is this fire... it's blue.",
    'And the mist stays back from it.',
    '...',
    'Whoa... I suddenly remember something.',
    "I'm a soldier... no, part of a squad.",
    "I'm not supposed to be alone. Where are the others?",
    "This fire feels warm... and somehow the monsters won't come near it.",
    'I guess I can rest here for a while.',
  ],

  // Act I — Scene 4: Plays once on the player's very first death
  firstDeath: [
    { text: "Your life can't end here.", style: 'voice' },
    'Huh... what is that voice?',
    { text: 'There is still too much left undone.', style: 'voice' },
    { text: 'Would you like a chance to try again?', style: 'voice' },
  ],

  // Act I — Scene 4: Plays once after reviving at a bonfire for the first time
  firstRevive: [
    "Huh? I'm back?",
    'I died... I know I did. Yet everything is still intact.',
    '...That voice is bringing me back to this fire.',
    'What is happening here?',
  ],

  // Act I — Scene 5: Plays once when approaching the second bonfire before resting
  secondBonfire: [
    'There seem to be more monsters the deeper I go.',
    '...Ugh, my head again.',
    "This fire... it's bringing back more memories.",
    "Those creatures... I remember now. They're goblins.",
    "Which means... I'm inside Wylom Forest.",
    'People always talked about the ancient castle hidden in the middle of it, and the treasures rumored to be inside.',
    'Still... why am I here?',
  ],

  // Act I — Scene 5: Plays once after resting at the second bonfire
  secondBonfireAfterRest: [
    'How long have I been in here?',
    'Why is it always night time under this mist...',
  ],

  // Act I — Scene 6: Plays once when approaching the third bonfire (with Bolgan) before resting
  thirdBonfire: [
    "Hey... you're...",
    { text: 'Ugh...', speaker: 'bolgan' },
    'I know you... Bolgan?',
    "You're bleeding! Are you alright?",
    { text: "I'm not okay, Captain. This fire is the only thing keeping me alive... I can't go anywhere.", speaker: 'bolgan' },
    'Do you remember where the rest of the squad is? Why are we even here?',
    { text: "So your memory is gone too... All I remember is that we're a royal squad, sent by the King to explore this 'Demon's Domain.'", speaker: 'bolgan' },
    "Demon's Domain... yeah, I remember now. We were sent here on the King's orders...",
    'Parts of Wylom Forest got overrun by goblins after the mist appeared, and they started raiding nearby villages.',
    "Stay here by the fire. I'll find help.",
    { text: "Wait, Captain. There's a troll up ahead. It smashed me, that's why I ran back here. Be careful.", speaker: 'bolgan' },
    'A troll...?',
  ],

  // Act I — Scene 6: Plays once after resting at the third bonfire
  thirdBonfireAfterRest: [
    "I'm heading out, Bolgan.",
    { text: 'Be safe, Captain.', speaker: 'bolgan' },
  ],

  // Act II — Scene 7: Plays once when approaching the fourth bonfire (past the troll) before resting
  fourthBonfire: [
    'I actually made it past that thing...',
    'My hands are still shaking.',
    '...Ugh. Another wave of memories.',
    'I remember stepping into the mist now. We were all marching in formation.',
    'Then the air went cold... and suddenly everyone was gone.',
    "This fire isn't just keeping the monsters away. It's piecing my head back together.",
  ],

  // Act II — Scene 7: Plays once after resting at the fourth bonfire
  fourthBonfireAfterRest: [
    { text: 'You are stronger than you remember.', style: 'voice' },
    '...You again. Who are you?',
    { text: 'Follow the blue flames. You are getting closer.', style: 'voice' },
  ],

  // Plays once when encountering a forked road for the first time
  firstFork: [
    'huh... a forked road?',
    'Does it matter whichever i choose?',
  ],
};
