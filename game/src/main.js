// HEARSAY's bootstrap: read ?shot= and ?seed=, build the game, wire the
// keyboard and buttons, and run the round timer. With no ?shot= the game
// opens on its title screen; with ?shot=start|play|end the matching scene
// is staged from the seed, so screenshots are reproducible.

import {
  SCREEN_PLAY,
  createGame,
  skipRound,
  startGame,
  tick,
  useHint,
} from './game.js';
import { wireKeyboard } from './input.js';
import { randomSeed } from './random.js';
import { render, renderTimer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedText = params.get('seed');
const seed = seedText === null ? randomSeed() : (Number.parseInt(seedText, 10) >>> 0);

const game = shot ? stageShot(shot, seed) : createGame(seed);
let lastTick = performance.now();

function redraw() {
  render(game, handlers);
}

function advance() {
  // After a submit the game may have moved rounds or ended; re-render and
  // restart the timer from the top of the new round.
  lastTick = performance.now();
  redraw();
}

const handlers = {
  onPlay() {
    startGame(game);
    lastTick = performance.now();
    redraw();
  },
  onHint() {
    useHint(game);
    redraw();
  },
  onSkip() {
    skipRound(game);
    lastTick = performance.now();
    redraw();
  },
  onAgain() {
    const fresh = createGame(randomSeed());
    Object.assign(game, fresh);
    startGame(game);
    lastTick = performance.now();
    redraw();
  },
};

wireKeyboard(game, redraw, advance);
redraw();

// The round timer: advance the game clock once a frame, but only while a
// round is actually being played — never on the staged screenshot scenes,
// where the timer is part of the frame.
function frame(now) {
  const elapsed = (now - lastTick) / 1000;
  lastTick = now;
  if (game.screen === SCREEN_PLAY && !shot) {
    const before = game.screen;
    tick(game, elapsed);
    if (game.screen !== before) {
      redraw();
    } else {
      renderTimer(game);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
