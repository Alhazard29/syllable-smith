// The screenshot scenes behind ?shot=start|play|end|chain. Each one plays the
// real rules forward from a fresh game for a fixed number of words, steered by
// a simple autopilot (the highest-scoring word the rack can build that keeps
// the chain), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { playableWords, passRound, playWord, typeLetter, typeWord } from './game.js';
import { letterValue } from './letters.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Score a candidate word the way the game scores it (wild letters count 0). */
function wordScore(game, word) {
  const rack = game.rack.filter((tile) => !tile.wild).map((tile) => tile.letter);
  const counts = {};
  for (const letter of rack) counts[letter] = (counts[letter] ?? 0) + 1;
  let wilds = game.rack.some((tile) => tile.wild) && !game.wildUsed ? 1 : 0;
  let sum = 0;
  for (const letter of word) {
    if ((counts[letter] ?? 0) > 0) {
      counts[letter] -= 1;
      sum += letterValue(letter);
    } else if (wilds > 0) {
      wilds -= 1;
    }
  }
  return sum + Math.max(0, word.length - 3) * 5;
}

/** The best word the rack can build now, or null when none exists. */
function bestWord(game) {
  const candidates = playableWords(game);
  if (candidates.length === 0) return null;
  let best = candidates[0];
  let bestScore = wordScore(game, best);
  for (let i = 1; i < candidates.length; i += 1) {
    const score = wordScore(game, candidates[i]);
    if (score > bestScore) {
      best = candidates[i];
      bestScore = score;
    }
  }
  return best;
}

/** Play one word with the autopilot; pass the round when no word is possible. */
function autopilotWord(game) {
  const word = bestWord(game);
  if (!word) {
    passRound(game);
    return false;
  }
  typeWord(game, word);
  return playWord(game);
}

/**
 * Set `game` to the named scene (start, play, chain or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  game.started = true;
  if (name !== 'play' && name !== 'chain' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const wordsToPlay = name === 'end' ? 10 : name === 'chain' ? 5 : 3;
  for (let i = 0; i < wordsToPlay && !game.over; i += 1) autopilotWord(game);
  if ((name === 'play' || name === 'chain') && !game.over) {
    // Leave a word half-built: the frame shows the chain, the rack and a
    // word in progress at once. Fall back to the required starting letter
    // when no full word fits the rack, so the row is never empty.
    const word = bestWord(game);
    if (word) typeWord(game, word.slice(0, 2));
    else if (game.requiredLetter) typeLetter(game, game.requiredLetter);
  }
  return { screen: game.over ? SCREEN_OVER : SCREEN_PLAY, best: game.score };
}
