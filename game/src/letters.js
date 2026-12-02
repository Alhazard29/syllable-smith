// Letter values and rack dealing for Syllable Smith.
// Vowels are worth 1, common consonants 2, uncommon letters 3, the rarest 4.
// The wild tile is worth 0: it can stand for any letter, once per game.
import { shuffle } from './random.js';

export const RACK_SIZE = 7;
export const WILD_LETTER = '★';

/** How many of each letter a fresh bag holds (a Scrabble-like spread). */
const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1,
  B: 2, C: 2, D: 2, F: 2, G: 2, H: 2, L: 2, M: 2, N: 2, P: 2, R: 2, S: 2,
  T: 2, W: 2, Y: 2,
  J: 3, K: 3, V: 3, X: 3,
  Q: 4, Z: 4,
};

/** The point value of a letter tile; the wild tile is worth 0. */
export function letterValue(letter) {
  if (letter === WILD_LETTER) return 0;
  return LETTER_VALUES[letter] ?? 2;
}

/** A fresh shuffled bag of letter tiles, drawn only from the seeded generator. */
export function createBag(random) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  return shuffle(bag, random);
}

/**
 * Deal `count` tiles from the bag. When the bag runs low it is refilled from a
 * fresh shuffled bag, so a long game never runs out of letters.
 */
export function drawTiles(bag, random, count) {
  const drawn = [];
  while (drawn.length < count) {
    if (bag.length === 0) bag.push(...createBag(random));
    drawn.push(bag.pop());
  }
  return drawn;
}

/** Turn plain letters into rack tiles with stable ids for the renderer. */
export function makeTiles(letters, nextId) {
  return letters.map((letter) => ({
    id: nextId(),
    letter,
    value: letterValue(letter),
    wild: letter === WILD_LETTER,
  }));
}
