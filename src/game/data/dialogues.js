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

  // Act II — Scene 8: Plays once when approaching the fifth bonfire (with Filik) before resting
  fifthBonfire: [
    "Someone's here... Filik?",
    { text: "Captain! You're alive!", speaker: 'filik' },
    'Are you hurt? You look exhausted.',
    { text: "I'm fine, just catching my breath. I ran straight past that giant troll back there and barely made it to this fire.", speaker: 'filik' },
    "You don't have to worry about it anymore. It's dead.",
    { text: 'Wait... what? You killed that thing by yourself?', speaker: 'filik' },
    "Let's just say... I've had some help.",
    { text: "...Right. Well, I don't know what kind of help kept you breathing, Captain, but I'm glad it did.", speaker: 'filik' },
    { text: "My bow's still good, and I'm sick of running alone. Let me come with you.", speaker: 'filik' },
    'Glad to have you, Filik. Rest up first.',
  ],

  // Act II — Scene 8: Plays once after resting at the fifth bonfire
  fifthBonfireAfterRest: [
    'Ready to move out, Filik?',
    { text: "Right behind you, Captain. You take the front, I'll cover you.", speaker: 'filik' },
  ],

  // Act II — Scene 8: Plays once after reviving at a bonfire with Filik in the party
  firstReviveWithFilik: [
    { text: 'What...? I remember dying back there...', speaker: 'filik' },
    "Oh, so you're revived too. Good.",
    { text: "Wait... what do you mean 'too'?", speaker: 'filik' },
    "This is the help I meant. Let's keep moving.",
  ],

  // Act II — Scene 9: Plays once when approaching the sixth bonfire before resting
  sixthBonfire: [
    'A city gate...',
    'We must be getting close to the castle.',
    { text: "Still feels like we've been walking forever. You really think this mist ends at the castle?", speaker: 'filik' },
    { text: 'It begins there...', style: 'voice' },
    { text: 'Whoa! Did you just hear that voice, Captain?', speaker: 'filik' },
    "Yeah... that's the voice I told you about.",
    { text: 'The curse started from inside the castle.', style: 'voice' },
    { text: 'I cast a seal to hold the curse from leaking...', style: 'voice' },
    { text: 'And I hide the castle from the world for centuries.', style: 'voice' },
    { text: 'Now the seal is failing.', style: 'voice' },
    "That's why it suddenly showed up out of nowhere some time ago. Treasure hunters rushed into Wylom Forest to check it out, and none of them came back.",
    { text: 'Is that why lots of goblins coming from the forest?', speaker: 'filik' },
    { text: 'For a very long time, it was locked away.', style: 'voice' },
    { text: 'Now, what was locked inside is spilling out into your world.', style: 'voice' },
  ],

  // Act II — Scene 9: Plays once after resting at the sixth bonfire
  sixthBonfireAfterRest: [
    { text: "So if we don't stop whatever's inside... the goblins keep spreading.", speaker: 'filik' },
    "Looks like it. We're not just trying to get out of here anymore.",
    { text: "Well, we can't get out from here anyway, so the only way is forward.", speaker: 'filik' },
  ],

  // Act II — Scene 10: Plays once when approaching the seventh bonfire (Castle Threshold) before resting
  seventhBonfire: [
    { text: 'How many of them were guarding that bridge? My arms are dead.', speaker: 'filik' },
    "Too many. They're packed tighter the closer we get to the gates.",
    { text: "Good thing this fire's right here. Look at the entrance though, it's huge.", speaker: 'filik' },
    "This doesn't look like a demon's lair either. It's just an old royal castle.",
    { text: 'You made it to the gates.', style: 'voice' },
    { text: 'Go inside. The answers you seek are waiting there.', style: 'voice' },
  ],

  // Act II — Scene 10: Plays once after resting at the seventh bonfire
  seventhBonfireAfterRest: [
    { text: 'Caught my breath. Ready to push through, Captain?', speaker: 'filik' },
    "Yeah. Let's see what's inside.",
  ],

  // Act II — Scene 11: Plays once when approaching the eighth bonfire (Grand Hall with Orianna) before resting
  eighthBonfire: [
    "You're...",
    { text: '...Finally. You made it to the Grand Hall, Captain.', speaker: 'orianna' },
    "That voice... it's you?",
    { text: 'Greetings. My name is Orianna. Once, I was the royal mage of this kingdom.', speaker: 'orianna' },
    { text: "Royal mage? And you've been stuck right here this whole time?", speaker: 'filik' },
    { text: 'Long enough to watch my home turn into ruins.', speaker: 'orianna' },
    { text: 'An evil mage, Malchor, cursed this castle out of spite. Anyone caught inside was twisted into a mindless beast.', speaker: 'orianna' },
    'You mean... the goblins?',
    { text: 'They were our people. Soldiers, servants, families.', speaker: 'orianna' },
    { text: "Wait... so those goblins we've been fighting...?", speaker: 'filik' },
    '...',
    { text: 'Since you have already made it inside, I no longer need to maintain the fire pedestals on the outer perimeter.', speaker: 'orianna' },
    { text: 'I can use the energy to protect you directly', speaker: 'orianna' },
    "Wait... you're saying you can push forward with us now?",
    { text: 'Yes, I am betting every last drop of my power on this one chance.', speaker: 'orianna' },
    { text: 'Just know that somehow, my magic cannot hurt the goblins.', speaker: 'orianna' },
    { text: 'That is why I could never cut my way through them myself.', speaker: 'orianna' },
    { text: 'Still, it can protect you from their attacks. I can heal your wounds and cast shields to keep you standing.', speaker: 'orianna' },
    { text: "Having a royal mage watching our backs? I'll take it.", speaker: 'filik' },
  ],

  // Act II — Scene 11: Plays once after resting at the eighth bonfire
  eighthBonfireAfterRest: [
    "Alright, Orianna. Stay behind us, and we'll get you to the end.",
    { text: 'After you...', speaker: 'orianna' },
  ],

  // Act II — Scene 12: Plays once when approaching the ninth bonfire before resting
  ninthBonfire: [
    { text: "You know what's funny?", speaker: 'filik' },
    { text: 'I only joined this expedition because the pay was doubled.', speaker: 'filik' },
    { text: "Never thought I'd end up inside a ruined castle trying to stop some ancient curse.", speaker: 'filik' },
    { text: 'You should demand more than double from your King once this is over.', speaker: 'orianna' },
    { text: 'I wish you could write us a letter of recommendation.', speaker: 'filik' },
    { text: 'Nobody back home is going to believe half of what happened in here.', speaker: 'filik' },
    { text: 'I cannot give you a letter.', speaker: 'orianna' },
    { text: "But once the curse is broken, I can guide you to what remains of this kingdom's treasure.", speaker: 'orianna' },
    "Good enough reason to keep breathing. Let's get some rest.",
  ],

  // Act II — Scene 12: Plays once after resting at the ninth bonfire
  ninthBonfireAfterRest: [
    { text: "Alright, I'm up. Ready whenever you are.", speaker: 'filik' },
    { text: 'We are nearly there. Stay close when we cross the next threshold.', speaker: 'orianna' },
    "Let's finish this. Move out.",
  ],

  // Act II — Scene 13: Plays once when approaching the tenth bonfire (Throne Room Doors) before resting
  tenthBonfire: [
    'Looks like this is the final shrine. Whatever waits at the heart of all this is right behind those doors.',
    { text: 'Hey, Orianna... once we break it, what happens to the rest of the goblins?', speaker: 'filik' },
    { text: 'Truthfully, I cannot say. All I know is the curse will never spread any further.', speaker: 'orianna' },
    "Then let's hope it finally gives them some peace. Rest up, both of you.",
  ],

  // Act II — Scene 13: Plays once after resting at the tenth bonfire
  tenthBonfireAfterRest: [
    { text: 'Wait a moment. Before we cross in... you have my deepest thanks, both of you. For my kingdom, and for those who could not be saved.', speaker: 'orianna' },
    'Save your thanks, Orianna. Our people are counting on us too.',
    { text: "Couldn't have said it better. Ready when you are, Captain.", speaker: 'filik' },
  ],

  // Plays once when encountering a forked road for the first time
  firstFork: [
    'huh... a forked road?',
    'Does it matter whichever i choose?',
  ],
};
