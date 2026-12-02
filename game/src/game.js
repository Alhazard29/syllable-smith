// The state, rules and scoring of Syllable Smith.
//
// The loop: a rack of 7 tiles, build a word of 3+ letters from it, play it.
// The twist is the chain: every word after the first must begin with the last
// letter of the previous word. Played letters are spent, the rack refills to 7,
// and the refill always keeps one tile of the letter the next word must start
// with, so the game can never strand the player. Ten words make a game.
//
// Scoring: letter values + 5 for every letter past the third + a chain bonus
// that grows with each consecutive chained word (+2, +4, +6, ...). One wild
// tile per game stands for any letter and is worth 0.
import { WORDS } from './words.js';
import { RACK_SIZE, WILD_LETTER, createBag, drawTiles, letterValue, makeTiles } from './letters.js';

export const TOTAL_ROUNDS = 10;
export const TARGET_SCORE = 150;

const WORD_SET = new Set(WORDS);

/** The rank a final score earns: 150 or more is Master Smith. */
export function rankFor(score) {
  if (score >= TARGET_SCORE) return 'Master Smith';
  if (score >= 120) return 'Adept Smith';
  if (score >= 90) return 'Journeyman Smith';
  return 'Apprentice Smith';
}

/** A fresh game for the given seeded generator. */
export function createGame(random) {
  let tileId = 0;
  const nextId = () => {
    tileId += 1;
    return tileId;
  };
  const bag = createBag(random);
  const rack = makeTiles(drawTiles(bag, random, RACK_SIZE - 1), nextId);
  // The one wild tile of the game starts in the rack, worth 0.
  rack.push({ id: nextId(), letter: WILD_LETTER, value: 0, wild: true });
  return {
    random,
    bag,
    nextId,
    rack,
    current: [],
    wildArmed: false,
    wildUsed: false,
    round: 1,
    score: 0,
    chain: [],
    chainCount: 0,
    longestChain: 0,
    bestWord: null,
    requiredLetter: null,
    feedback: 'Build your first word — any word of 3+ letters.',
    feedbackKind: 'info',
    over: false,
    started: false,
  };
}

/** The letters of the word currently being built, as a plain string. */
export function currentWord(game) {
  return game.current.map((tile) => tile.letter).join('');
}

/** Score a played word before the chain bonus is added. */
function baseScore(wordTiles) {
  const letters = wordTiles.reduce((sum, tile) => sum + tile.value, 0);
  const lengthBonus = Math.max(0, wordTiles.length - 3) * 5;
  return letters + lengthBonus;
}

/**
 * The letter the next word must start with, or null when any start is allowed
 * (the first word of a game, or after a pass breaks the chain).
 */
export function requiredLetter(game) {
  return game.requiredLetter;
}

/** Take a rack tile by id and put it into the word being built. */
export function pickTile(game, tileId) {
  if (game.over) return false;
  const index = game.rack.findIndex((tile) => tile.id === tileId);
  if (index === -1) return false;
  const tile = game.rack[index];
  if (tile.wild) {
    // The wild tile does not join the word until a letter is chosen for it.
    game.wildArmed = !game.wildArmed;
    game.feedback = game.wildArmed
      ? 'Wild armed — type any letter to forge it into that letter (worth 0).'
      : 'Wild put away.';
    game.feedbackKind = 'info';
    return true;
  }
  if (game.wildArmed) game.wildArmed = false;
  game.rack.splice(index, 1);
  game.current.push(tile);
  return true;
}

/** Type a letter: use a matching rack tile, or the armed wild tile. */
export function typeLetter(game, letter) {  if (game.over) return false;
  const upper = letter.toUpperCase();
  if (!/^[A-Z]$/.test(upper)) return false;
  if (game.wildArmed) {
    const wildIndex = game.rack.findIndex((tile) => tile.wild);
    if (wildIndex === -1) {
      game.wildArmed = false;
      return false;
    }
    game.rack.splice(wildIndex, 1);
    game.current.push({ id: game.nextId(), letter: upper, value: 0, wild: true, wildAs: upper });
    game.wildArmed = false;
    game.wildUsed = true;
    return true;
  }
  const index = game.rack.findIndex((tile) => tile.letter === upper && !tile.wild);
  if (index === -1) return false;
  game.current.push(game.rack.splice(index, 1)[0]);
  return true;
}

/** Type a whole word into the game, arming the wild tile for any letter the
 * rack lacks. Returns false when a letter could not be typed. */
export function typeWord(game, word) {
  for (const letter of word) {
    const has = game.rack.some((tile) => tile.letter === letter && !tile.wild);
    if (!has && !game.wildArmed) {
      const wild = game.rack.find((tile) => tile.wild);
      if (wild) pickTile(game, wild.id);
    }
    if (!typeLetter(game, letter)) return false;
  }
  return true;
}

/** Take the last letter of the word being built back into the rack. */
export function removeLast(game) {
  const tile = game.current.pop();
  if (!tile) return false;
  if (tile.wild) {
    // A wild tile spent as a letter returns to the rack as a wild tile.
    game.wildUsed = false;
    game.rack.push({ id: game.nextId(), letter: WILD_LETTER, value: 0, wild: true });
  } else {
    game.rack.push(tile);
  }
  return true;
}

/** Return every letter of the word being built to the rack. */
export function clearCurrent(game) {
  while (game.current.length > 0) removeLast(game);
  game.wildArmed = false;
}

/**
 * Refill the rack to 7 tiles after a word was played. The refill always holds
 * at least one tile of `needed` (the letter the next word must start with),
 * swapping a random tile for it when the rack has none.
 */
function refillRack(game, needed) {
  const missing = RACK_SIZE - game.rack.length;
  if (missing > 0) {
    game.rack.push(...makeTiles(drawTiles(game.bag, game.random, missing), game.nextId));
  }
  if (needed) {
    const hasNeeded = game.rack.some((tile) => tile.letter === needed);
    if (!hasNeeded) {
      const swappable = game.rack.map((tile, i) => i).filter((i) => !game.rack[i].wild);
      if (swappable.length > 0) {
        const pick = swappable[Math.floor(game.random() * swappable.length)];
        game.rack[pick] = { id: game.nextId(), letter: needed, value: letterValue(needed), wild: false };
      }
    }
    ensurePlayable(game, needed);
  }
}

/**
 * Make sure the refilled rack can actually build a word starting with
 * `needed`: if no dictionary word fits the rack, swap a random tile for a
 * letter taken from a random word that starts with `needed`, and try again.
 * A player should rarely be forced to pass for want of a word.
 */
function ensurePlayable(game, needed) {
  for (let attempt = 0; attempt < 6 && playableWords(game).length === 0; attempt += 1) {
    const starters = WORDS.filter((word) => word[0].toUpperCase() === needed);
    if (starters.length === 0) return;
    const word = starters[Math.floor(game.random() * starters.length)];
    const filler = word[Math.floor(game.random() * (word.length - 1)) + 1].toUpperCase();
    const swappable = game.rack.map((tile, i) => i).filter((i) => !game.rack[i].wild && game.rack[i].letter !== needed);
    if (swappable.length === 0) return;
    const pick = swappable[Math.floor(game.random() * swappable.length)];
    game.rack[pick] = { id: game.nextId(), letter: filler, value: letterValue(filler), wild: false };
  }
}

/** Play the word being built. Returns true when it was accepted. */
export function playWord(game) {
  if (game.over) return false;
  const word = currentWord(game);
  if (word.length < 3) {
    game.feedback = `“${word || '—'}” is too short — a word needs at least 3 letters.`;
    game.feedbackKind = 'bad';
    return false;
  }
  if (game.requiredLetter && word[0] !== game.requiredLetter) {
    game.feedback = `The chain needs a word starting with ${game.requiredLetter} — “${word}” starts with ${word[0]}.`;
    game.feedbackKind = 'bad';
    return false;
  }
  if (!WORD_SET.has(word.toLowerCase())) {
    game.feedback = `“${word}” is not in the Smith's dictionary — try another word.`;
    game.feedbackKind = 'bad';
    return false;
  }
  const chained = game.requiredLetter !== null && word[0] === game.requiredLetter;
  const chainCount = chained ? game.chainCount + 1 : 1;
  const chainBonus = chained ? 2 * (chainCount - 1) : 0;
  const points = baseScore(game.current) + chainBonus;
  game.score += points;
  game.chain.push({ word, points, chainBonus });
  game.chainCount = chainCount;
  game.longestChain = Math.max(game.longestChain, chainCount);
  if (!game.bestWord || points > game.bestWord.points) {
    game.bestWord = { word, points };
  }
  game.requiredLetter = word[word.length - 1];
  game.current = [];
  game.wildArmed = false;
  game.feedback = chained
    ? `+${points} — “${word}” chains for +${chainBonus} bonus! Next word must start with ${game.requiredLetter}.`
    : `+${points} — “${word}” played! Next word must start with ${game.requiredLetter}.`;
  game.feedbackKind = 'good';
  game.round += 1;
  if (game.round > TOTAL_ROUNDS) {
    game.over = true;
  } else {
    refillRack(game, game.requiredLetter);
  }
  return true;
}

/**
 * Pass the round: no points, the chain breaks, and a fresh rack is dealt.
 * The next word may start with any letter.
 */
export function passRound(game) {
  if (game.over) return false;
  clearCurrent(game);
  // A pass deals a fresh rack but never restores a wild tile already spent:
  // with the wild gone the rack is 7 plain letters, otherwise 6 + the wild.
  const plainCount = game.wildUsed ? RACK_SIZE : RACK_SIZE - 1;
  game.rack = makeTiles(drawTiles(game.bag, game.random, plainCount), game.nextId);
  if (!game.wildUsed) {
    game.rack.push({ id: game.nextId(), letter: WILD_LETTER, value: 0, wild: true });
  }
  game.chainCount = 0;
  game.requiredLetter = null;
  game.round += 1;
  game.feedback = 'Round passed — chain broken, fresh rack dealt. Any starting letter works now.';
  game.feedbackKind = 'info';
  if (game.round > TOTAL_ROUNDS) game.over = true;
  return true;
}

/** Words the rack can build right now (used by the screenshot autopilot). */
export function playableWords(game) {
  const rackLetters = game.rack.filter((tile) => !tile.wild).map((tile) => tile.letter);
  const hasWild = game.rack.some((tile) => tile.wild) && !game.wildUsed;
  const found = [];
  for (const word of WORDS) {
    const upper = word.toUpperCase();
    if (game.requiredLetter && upper[0] !== game.requiredLetter) continue;
    const counts = {};
    for (const letter of rackLetters) counts[letter] = (counts[letter] ?? 0) + 1;
    let wilds = hasWild ? 1 : 0;
    let ok = true;
    for (const letter of upper) {
      if ((counts[letter] ?? 0) > 0) counts[letter] -= 1;
      else if (wilds > 0) wilds -= 1;
      else { ok = false; break; }
    }
    if (ok) found.push(upper);
  }
  return found;
}
