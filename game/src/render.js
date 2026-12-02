// DOM rendering for Syllable Smith: every screen the player sees — title with
// the rules, the forge (rack, word, chain, feedback) and the game-over card.
import { TOTAL_ROUNDS, TARGET_SCORE, currentWord, rankFor } from './game.js';
import { RACK_SIZE } from './letters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Grab the page's elements once; render() repaints them from the game state. */
export function createRenderer() {
  const $ = (id) => document.getElementById(id);
  return {
    score: $('score'),
    round: $('round'),
    chainLen: $('chainLen'),
    best: $('best'),
    chainWords: $('chainWords'),
    nextRule: $('nextRule'),
    wordRow: $('wordRow'),
    rackRow: $('rackRow'),
    feedback: $('feedback'),
    playBtn: $('playBtn'),
    clearBtn: $('clearBtn'),
    passBtn: $('passBtn'),
    howBtn: $('howBtn'),
    startBtn: $('startBtn'),
    howCloseBtn: $('howCloseBtn'),
    againBtn: $('againBtn'),
    titleOverlay: $('titleOverlay'),
    howOverlay: $('howOverlay'),
    overOverlay: $('overOverlay'),
    overTitle: $('overTitle'),
    finalScore: $('finalScore'),
    overRank: $('overRank'),
    overResults: $('overResults'),
    overTarget: $('overTarget'),
    status: $('status'),
  };
}

/** A letter tile element (rack) or a word slot (the word being built). */
function tileElement(tile, kind, armed) {
  const el = document.createElement('div');
  el.className = kind === 'rack' ? 'tile' : 'slot';
  if (tile.wild) el.classList.add('wild');
  if (kind === 'rack' && armed && tile.wild) el.classList.add('armed');
  el.dataset.tileId = String(tile.id);
  const shown = tile.wild && kind === 'rack' ? '★' : tile.letter;
  el.textContent = shown;
  const value = document.createElement('span');
  value.className = 'val';
  value.textContent = String(tile.value);
  el.appendChild(value);
  if (tile.wild && kind === 'rack') {
    const sub = document.createElement('span');
    sub.className = 'sub';
    sub.textContent = 'WILD';
    el.appendChild(sub);
  }
  return el;
}

function renderChain(el, game) {
  el.innerHTML = '';
  if (game.chain.length === 0) {
    const span = document.createElement('span');
    span.className = 'empty';
    span.textContent = 'No words forged yet — play any word of 3+ letters to start the chain.';
    el.appendChild(span);
    return;
  }
  game.chain.forEach((entry, index) => {
    if (index > 0) {
      const arrow = document.createElement('span');
      arrow.className = 'arrow';
      arrow.textContent = '→';
      el.appendChild(arrow);
    }
    const word = document.createElement('span');
    word.textContent = entry.word;
    el.appendChild(word);
  });
}

function renderWordRow(el, game) {
  el.innerHTML = '';
  const word = game.current;
  for (let i = 0; i < RACK_SIZE; i += 1) {
    const tile = word[i];
    if (tile) {
      el.appendChild(tileElement(tile, 'slot', false));
    } else {
      const empty = document.createElement('div');
      empty.className = 'slot empty';
      empty.textContent = i === 0 && word.length === 0 ? '?' : '';
      el.appendChild(empty);
    }
  }
}

function renderRack(el, game) {
  el.innerHTML = '';
  for (const tile of game.rack) {
    el.appendChild(tileElement(tile, 'rack', game.wildArmed));
  }
}

/** Paint the whole page from the game state and the current screen. */
export function render(ui, game, screen, best) {
  ui.score.textContent = String(game.score);
  ui.round.textContent = game.over
    ? `${TOTAL_ROUNDS} / ${TOTAL_ROUNDS}`
    : `${Math.min(game.round, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`;
  ui.chainLen.textContent = String(game.chainCount);
  ui.best.textContent = String(best);
  renderChain(ui.chainWords, game);
  if (game.over) {
    ui.nextRule.innerHTML = '';
  } else if (game.requiredLetter) {
    ui.nextRule.innerHTML = `Next word must start with <b>${game.requiredLetter}</b> — the refill always deals you one.`;
  } else {
    ui.nextRule.textContent = 'First word: any word of 3+ letters starts the chain.';
  }
  renderWordRow(ui.wordRow, game);
  renderRack(ui.rackRow, game);
  ui.feedback.textContent = game.feedback;
  ui.feedback.className = game.feedbackKind;
  const word = currentWord(game);
  ui.playBtn.disabled = word.length < 3 || game.over;
  ui.clearBtn.disabled = word.length === 0;
  ui.passBtn.disabled = game.over;
  ui.titleOverlay.classList.toggle('hidden', screen !== SCREEN_TITLE);
  ui.howOverlay.classList.toggle('hidden', screen !== SCREEN_HOWTO);
  ui.overOverlay.classList.toggle('hidden', screen !== SCREEN_OVER);
  if (screen === SCREEN_OVER) {
    ui.overTitle.textContent = game.score >= TARGET_SCORE ? 'Master Smith!' : 'Game over';
    ui.finalScore.textContent = String(game.score);
    ui.overRank.textContent = `Rank earned: ${rankFor(game.score)}`;
    const bestWord = game.bestWord ? `“${game.bestWord.word}” (+${game.bestWord.points})` : '—';
    ui.overResults.innerHTML =
      `Best word: <b>${bestWord}</b><br>` +
      `Longest chain: <b>${game.longestChain} word${game.longestChain === 1 ? '' : 's'}</b><br>` +
      `Words forged: <b>${game.chain.length} of ${TOTAL_ROUNDS}</b>`;
    ui.overTarget.textContent = game.score >= TARGET_SCORE
      ? `You beat the target of ${TARGET_SCORE} — the forge is yours.`
      : `Target: ${TARGET_SCORE} for Master Smith — you were ${TARGET_SCORE - game.score} short.`;
  }
}
