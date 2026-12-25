// Centralized dialogue script for all game scenes.
//
// How to edit:
// - Add a line:    insert a string `'your line here'` or `{ text: 'your line here', style: 'voice' }`
// - Remove a line: delete it from the scene's array (leave `[]` to skip dialogue for that scene)
// - Styles:        omit `style` for normal player dialogue, or use `style: 'voice'` for ethereal voice

export const DIALOGUES = {
  // Plays once when starting a new game for the first time
  intro: [
    '... Where am i?',
    "ugh.. I don't remember anything",
    'I need to get out of this forest first',
  ],

  // Plays once when approaching the very first bonfire
  firstBonfire: [
    'What is this fire... its...',
    '...',
    '... I suddenly remember something',
    'I.. We are an expedition group',
    "I'm not supposed to be alone",
    'Where are the others?',
    'This fire has some weird power',
    'Somehow monster doesnt want to come near',
    'I guess i can rest here for a while',
  ],

  // Plays once when approaching the second bonfire before resting
  secondBonfire: [
    'there seems to be more goblins now',
    '... ugh, my head...',
    "... I remember why I'm here",
    'We are a mercenary group tasked to explore the ruined castle that suddenly appear on Wylom forest',
    'So this must be the forest',
    'It means I am already close to the castle ruins',
  ],

  // Plays once after resting at the second bonfire
  secondBonfireAfterRest: [
    "How long I've been here?",
    'Why is it always night time...',
  ],

  // Plays once after defeating the level 1 goblin encounter
  firstClear: [
    'where are the goblins came from?',
  ],

  // Plays once on the player's very first death
  firstDeath: [
    { text: "your life can't end here", style: 'voice' },
    'huh, what is that voice?',
    { text: 'would you like a chance to try again?', style: 'voice' },
  ],

  // Plays once after reviving at a bonfire for the first time
  firstRevive: [
    "huh? i'm back?",
    '...that voice is bringing me back here',
    'what is happening here?',
  ],
};
