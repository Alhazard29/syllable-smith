// Keyboard and mouse input for Syllable Smith: typing letters, Enter to play,
// Backspace to take a letter back, and clicks on rack tiles and the word row.
import { clearCurrent, pickTile, playWord, removeLast, typeLetter } from './game.js';

export const ACTION_START = 1;
export const ACTION_PLAY = 2;
export const ACTION_CLEAR = 4;
export const ACTION_PASS = 8;
export const ACTION_HOWTO = 16;
export const ACTION_CLOSE_HOWTO = 32;
export const ACTION_AGAIN = 64;

/**
 * Wire the page's buttons and keys. `getGame` returns the current game: a new
 * game replaces the old one when the player starts again, so the handlers
 * must always read it fresh. Actions are collected and read with takeActions();
 * letter keys act on the game immediately.
 */
export function createInput(ui, getGame) {
  let actions = 0;
  const raise = (flag) => {
    actions |= flag;
  };

  ui.startBtn.addEventListener('click', () => raise(ACTION_START));
  ui.againBtn.addEventListener('click', () => raise(ACTION_AGAIN));
  ui.howBtn.addEventListener('click', () => raise(ACTION_HOWTO));
  ui.howCloseBtn.addEventListener('click', () => raise(ACTION_CLOSE_HOWTO));
  ui.playBtn.addEventListener('click', () => raise(ACTION_PLAY));
  ui.clearBtn.addEventListener('click', () => raise(ACTION_CLEAR));
  ui.passBtn.addEventListener('click', () => raise(ACTION_PASS));

  // Clicking a rack tile adds it to the word; clicking a letter already in the
  // word takes that letter back to the rack.
  ui.rackRow.addEventListener('click', (event) => {
    const tile = event.target.closest('[data-tile-id]');
    if (!tile) return;
    pickTile(getGame(), Number(tile.dataset.tileId));
  });
  ui.wordRow.addEventListener('click', (event) => {
    const slot = event.target.closest('[data-tile-id]');
    if (!slot) return;
    const game = getGame();
    const id = Number(slot.dataset.tileId);
    const index = game.current.findIndex((t) => t.id === id);
    if (index === -1) return;
    // Take this letter and everything after it back to the rack.
    while (game.current.length > index) removeLast(game);
  });

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter') {
      raise(ACTION_PLAY);
      event.preventDefault();
    } else if (event.key === 'Backspace') {
      removeLast(getGame());
      event.preventDefault();
    } else if (event.key === 'Escape') {
      clearCurrent(getGame());
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(getGame(), event.key);
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

/** Apply button actions to the game; returns true when the word was played. */
export function applyAction(game, action) {
  if (action === ACTION_PLAY) return playWord(game);
  if (action === ACTION_CLEAR) clearCurrent(game);
  return false;
}
