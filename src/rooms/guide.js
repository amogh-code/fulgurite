// What each room asks, in plain words. The start page, the cards before each room and the help
// button all read from here, so they can never disagree.
export const GUIDE = {
  bell: {
    name: 'Bell', title: 'Play a tune.', short: 'Play a tune it can’t follow.',
    act: 'Tap the bells 64 times. The bell that glows is its guess.',
    win: 'Surprise it, then play the surprise again so it sounds meant.',
    keys: 'Keys 1 to 8 ring the bells.',
  },
  window: {
    name: 'Window', title: 'Colour a window.', short: 'Colour a window it can’t predict.',
    act: 'Pick a colour and fill all 49 panes. The faint tint is its guess.',
    win: 'Break your pattern, then echo the break somewhere else.',
    keys: 'Keys 1 to 5 pick a colour. Drag to paint.',
  },
  lens: {
    name: 'Lens', title: 'Find the hidden link.', short: 'Find one word that links three strangers.',
    act: 'Add two words that have nothing in common. Then type one word that fits all three. You do this three times.',
    win: 'The further apart the three words, the more a good link earns.',
    keys: 'Enter sends your word.',
  },
  sand: {
    name: 'Sand', title: 'Invent tiny worlds.', short: 'Invent the laws of eight tiny worlds.',
    act: 'Nine sliders decide who chases whom. Right means chase, left means run away. Keep eight worlds.',
    win: 'Jump to a world it doesn’t expect, then come back near it later.',
    keys: 'Arrow keys move a slider.',
  },
  mirror: {
    name: 'Mirror', title: 'Beat your reflection.', short: 'Outsmart a copy of yourself.',
    act: 'It learned your habits from your window. It has already guessed all 36 panes. Fill yours.',
    win: 'Do what it doesn’t expect, but keep a pattern of your own.',
    keys: 'Keys 1 to 5 pick a colour. Drag to paint.',
  },
};
