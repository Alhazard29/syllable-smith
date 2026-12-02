// Boot and the one loop: the game moves between four screens — title (with the
// rules), how-to-play, play and game over — and the renderer paints what is
// there after every input.
//
// ?seed=N fixes the racks (default 1). ?shot=start|play|chain|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import {
  ACTION_AGAIN, ACTION_CLEAR, ACTION_CLOSE_HOWTO, ACTION_HOWTO, ACTION_PASS,
  ACTION_PLAY, ACTION_START, applyAction, createInput,
} from './input.js';
import { createGame, passRound } from './game.js';
import { createRenderer, render, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'syllable-smith-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const ui = createRenderer();
const status = ui.status;
let game = createGame(createRandom(seed));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    render(ui, game, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(ui, () => game);
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game = createGame(createRandom(seed));
    game.started = true;
    screen = SCREEN_PLAY;
    announce('Playing. Build a word of 3 or more letters.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (game.score > best) {
      best = game.score;
      saveBest(best);
    }
    announce(`Game over. Score ${game.score}. Best ${best}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_START && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_AGAIN && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_HOWTO && screen === SCREEN_PLAY) screen = SCREEN_HOWTO;
    else if (actions & ACTION_CLOSE_HOWTO && screen === SCREEN_HOWTO) screen = SCREEN_PLAY;
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PLAY) {
        if (applyAction(game, ACTION_PLAY) && game.over) endGame();
      } else if (actions & ACTION_CLEAR) applyAction(game, ACTION_CLEAR);
      else if (actions & ACTION_PASS) {
        passRound(game);
        if (game.over) endGame();
      }
    }
    render(ui, game, screen, best);
  }

  announce('Syllable Smith. Press Start forging to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
