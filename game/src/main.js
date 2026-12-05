// HEARSAY v2's bootstrap: build the game, wire the keyboard and buttons,
// run the clock, and pace the reveal beat. With ?shot=start|play|blitz|
// end&seed=N the matching staged scene is rendered instead and every
// timer stays frozen, so screenshots are reproducible frame-for-frame.

import {
  PHASE_ANSWER,
  PHASE_REVEAL,
  SCREEN_PLAY,
  advance,
  createGame,
  skipRound,
  startGame,
  summary,
  tick,
  useHint,
} from './game.js';
import { wireKeyboard } from './input.js';
import { randomSeed } from './random.js';
import { render, renderTimer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
// Staged scenes freeze all motion (see style.css): a screenshot must be
// the settled frame, never a fade or flip caught half-way.
if (shot) document.documentElement.classList.add('shot-mode');
const seedText = params.get('seed');
const seed = seedText === null ? randomSeed() : (Number.parseInt(seedText, 10) >>> 0);

const game = shot ? stageShot(shot, seed) : createGame({ seed });
let lastTick = performance.now();
let revealTimer = null;

function redraw() {
  render(game, handlers);
}

/**
 * If the game is sitting on its reveal beat, schedule the move to the
 * next round. Correct answers get a short beat; misses get a longer one
 * so the player has time to read the word they missed.
 */
function syncReveal() {
  if (shot || game.phase !== PHASE_REVEAL || revealTimer !== null) return;
  const wait = game.revealKind === 'correct' ? 950 : 1500;
  revealTimer = window.setTimeout(() => {
    revealTimer = null;
    advance(game);
    lastTick = performance.now();
    redraw();
  }, wait);
}

function afterAction() {
  lastTick = performance.now();
  redraw();
  syncReveal();
}

function freshGame(mode) {
  Object.assign(game, createGame({ mode, seed: randomSeed(), date: new Date() }));
}

const handlers = {
  onMode(mode) {
    freshGame(mode);
    startGame(game);
    afterAction();
  },
  onHint() {
    useHint(game);
    redraw();
  },
  onSkip() {
    skipRound(game);
    afterAction();
  },
  onAgain() {
    freshGame(game.mode);
    startGame(game);
    afterAction();
  },
  onMenu() {
    freshGame('classic');
    redraw();
  },
  onCopy() {
    const area = document.getElementById('share-text');
    const button = document.getElementById('copy-button');
    if (!area) return;
    const done = () => {
      if (button) {
        button.textContent = '✓ Copied!';
        window.setTimeout(() => { button.textContent = '📋 Copy result'; }, 1600);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summary(game).shareText).then(done, () => {
        area.select();
        document.execCommand('copy');
        done();
      });
    } else {
      area.select();
      document.execCommand('copy');
      done();
    }
  },
};

wireKeyboard(game, redraw, afterAction);
redraw();

// The clock: advance the game once a frame, but only while a round is
// actually being answered — never during the reveal beat, and never on
// the staged screenshot scenes, where the clock is part of the frame.
function frame(now) {
  const elapsed = (now - lastTick) / 1000;
  lastTick = now;
  if (!shot && game.screen === SCREEN_PLAY && game.phase === PHASE_ANSWER) {
    tick(game, elapsed);
    if (game.phase !== PHASE_ANSWER || game.screen !== SCREEN_PLAY) {
      redraw();
      syncReveal();
    } else {
      renderTimer(game);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
