// HEARSAY's rules, as pure state: no DOM in here, so the same logic drives
// real play and the scripted screenshot scenes. A game is 10 rounds. Each
// round shows a clue and a "sound twin"; the player types the word that
// sounds the same but means the clue.
//
// Scoring: a correct answer is worth 100 points plus 10 for each correct
// answer already in the current streak. A hint reveals the next letter of
// the answer and costs 25 points (3 hints a game). Skipping a round costs
// the streak but no life. Two wrong guesses in one round, or the 30-second
// timer running out, cost one life and reveal the answer. Three lives.

import { WORDS } from './words.js';
import { makeRng, shuffle } from './random.js';

export const ROUNDS_PER_GAME = 10;
export const ROUND_SECONDS = 30;
export const MAX_LIVES = 3;
export const MAX_HINTS = 3;
export const WRONG_GUESSES_PER_ROUND = 2;
export const POINTS_CORRECT = 100;
export const POINTS_STREAK_STEP = 10;
export const POINTS_HINT = 25;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** A fresh game: 10 rounds drawn from the bank, in seeded order. */
export function createGame(seed) {
  const rng = makeRng(seed);
  const rounds = shuffle(WORDS, rng).slice(0, ROUNDS_PER_GAME).map((word) => ({
    twin: word.twin,
    answer: word.answer,
    clue: word.clue,
    typed: '',
    revealed: 0,
    wrong: 0,
    solved: false,
    skipped: false,
    timedOut: false,
  }));
  return {
    screen: SCREEN_TITLE,
    seed,
    rounds,
    roundIndex: 0,
    score: 0,
    lives: MAX_LIVES,
    streak: 0,
    bestStreak: 0,
    hintsLeft: MAX_HINTS,
    correctCount: 0,
    guesses: 0,
    timeLeft: ROUND_SECONDS,
    feedback: '',
    feedbackKind: '',
    lastGain: 0,
  };
}

/** The round the player is on now (undefined once the game is over). */
export function currentRound(game) {
  return game.rounds[game.roundIndex];
}

/** Start playing from the title screen. */
export function startGame(game) {
  game.screen = SCREEN_PLAY;
  game.timeLeft = ROUND_SECONDS;
  game.feedback = '';
  game.feedbackKind = '';
  return game;
}

function moveOn(game) {
  game.roundIndex += 1;
  game.timeLeft = ROUND_SECONDS;
  game.feedback = '';
  game.feedbackKind = '';
  if (game.roundIndex >= ROUNDS_PER_GAME || game.lives <= 0) {
    game.screen = SCREEN_OVER;
  }
  return game;
}

/** Type one letter (a-z only) into the current answer. */
export function typeLetter(game, letter) {
  if (game.screen !== SCREEN_PLAY) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  const clean = String(letter).toLowerCase();
  if (!/^[a-z]$/.test(clean)) return game;
  if (round.typed.length >= round.answer.length) return game;
  round.typed += clean;
  return game;
}

/** Delete the last typed letter. */
export function backspace(game) {
  if (game.screen !== SCREEN_PLAY) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  round.typed = round.typed.slice(0, -1);
  return game;
}

/**
 * Submit the typed word. A correct answer scores and moves on; a wrong one
 * is a strike, and the second strike in a round costs a life and reveals
 * the answer. A short answer is not a guess at all — the player is told to
 * finish the word first.
 */
export function submitAnswer(game) {
  if (game.screen !== SCREEN_PLAY) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  if (round.typed.length < round.answer.length) {
    game.feedback = `The word has ${round.answer.length} letters — keep typing.`;
    game.feedbackKind = 'hint';
    return game;
  }
  game.guesses += 1;
  if (round.typed === round.answer) {
    round.solved = true;
    const gain = POINTS_CORRECT + POINTS_STREAK_STEP * game.streak;
    game.score += gain;
    game.lastGain = gain;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.correctCount += 1;
    game.feedback = `Correct! +${gain} points.`;
    game.feedbackKind = 'good';
    return moveOn(game);
  }
  round.wrong += 1;
  round.typed = '';
  if (round.wrong >= WRONG_GUESSES_PER_ROUND) {
    game.lives -= 1;
    game.streak = 0;
    game.feedback = `Out of guesses — the word was ${round.answer.toUpperCase()}.`;
    game.feedbackKind = 'bad';
    return moveOn(game);
  }
  game.feedback = 'Not quite — same sound, different word. Try again.';
  game.feedbackKind = 'bad';
  return game;
}

/** Reveal the next letter of the answer. Costs 25 points, 3 per game. */
export function useHint(game) {
  if (game.screen !== SCREEN_PLAY) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  if (game.hintsLeft <= 0) {
    game.feedback = 'No hints left.';
    game.feedbackKind = 'hint';
    return game;
  }
  if (round.revealed >= round.answer.length) return game;
  game.hintsLeft -= 1;
  game.score = Math.max(0, game.score - POINTS_HINT);
  round.revealed += 1;
  round.typed = round.answer.slice(0, round.revealed);
  game.feedback = `Hint: the word starts ${round.answer.slice(0, round.revealed).toUpperCase()}… (−${POINTS_HINT} points)`;
  game.feedbackKind = 'hint';
  return game;
}

/** Give up on this round: no points, streak ends, no life lost. */
export function skipRound(game) {
  if (game.screen !== SCREEN_PLAY) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  round.skipped = true;
  game.streak = 0;
  game.feedback = `Skipped — the word was ${round.answer.toUpperCase()}.`;
  game.feedbackKind = 'bad';
  return moveOn(game);
}

/** Advance the round timer by `seconds`; at zero the round is lost. */
export function tick(game, seconds) {
  if (game.screen !== SCREEN_PLAY) return game;
  game.timeLeft = Math.max(0, game.timeLeft - seconds);
  if (game.timeLeft <= 0) {
    const round = currentRound(game);
    if (round) round.timedOut = true;
    game.lives -= 1;
    game.streak = 0;
    game.feedback = `Time! The word was ${round ? round.answer.toUpperCase() : ''}.`;
    game.feedbackKind = 'bad';
    return moveOn(game);
  }
  return game;
}

/** End-of-game summary for the results screen. */
export function summary(game) {
  const missed = game.rounds.filter((r) => !r.solved);
  return {
    score: game.score,
    correct: game.correctCount,
    total: ROUNDS_PER_GAME,
    bestStreak: game.bestStreak,
    guesses: game.guesses,
    accuracy: game.guesses === 0 ? 0 : Math.round((game.correctCount / game.guesses) * 100),
    livesLeft: game.lives,
    won: game.lives > 0 && game.correctCount === ROUNDS_PER_GAME,
    missed: missed.map((r) => ({ twin: r.twin, answer: r.answer, clue: r.clue })),
  };
}
