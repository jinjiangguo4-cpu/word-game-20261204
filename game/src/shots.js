// The screenshot scenes behind ?shot=start|play|blitz|end&seed=N. Each
// scene plays the real rules forward from a fresh game — nothing is
// faked at the render layer — so every frame is what an actual game
// looks like, and the same seed always gives the same frame.
//
//   start — the title screen: how-to panel and the three mode cards.
//   play  — Classic, three words found (combo ×2 live), caught
//           mid-typing on round 4 with 18 seconds on the clock.
//   blitz — Blitz, six words found (combo ×3), clock burned down to 23s,
//           mid-word on the seventh.
//   end   — a full Classic game: eight found, one lost to the clock, one
//           lost to wrong guesses; grade, recap and share box on show.

import {
  MODE_BLITZ,
  MODE_CLASSIC,
  SCREEN_OVER,
  SCREEN_PLAY,
  advance,
  createGame,
  currentRound,
  startGame,
  submitAnswer,
  tick,
  typeLetter,
} from './game.js';

function typeWord(game, word) {
  for (const letter of word) typeLetter(game, letter);
}

/** Answer the current round correctly, then leave the reveal beat. */
function answerCorrectly(game) {
  const round = currentRound(game);
  if (!round) return;
  typeWord(game, round.answer);
  submitAnswer(game);
  advance(game);
}

/** Answer the current round wrongly twice, which ends the round. */
function answerWronglyTwice(game) {
  const round = currentRound(game);
  if (!round) return;
  let wrong = round.answer.split('').reverse().join('');
  if (wrong === round.answer) wrong = `z${round.answer.slice(1)}`;
  typeWord(game, wrong);
  submitAnswer(game);
  typeWord(game, wrong);
  submitAnswer(game);
  advance(game);
}

/** Type the first `count` letters of the current answer. */
function typePartial(game, count) {
  const round = currentRound(game);
  if (!round) return;
  typeWord(game, round.answer.slice(0, count));
}

/**
 * Set `game` to the named scene and return the game to render. Unknown
 * names stage the title screen.
 */
export function stageShot(name, seed) {
  if (name === 'blitz') {
    const game = createGame({ mode: MODE_BLITZ, seed });
    startGame(game);
    for (let i = 0; i < 6; i += 1) answerCorrectly(game);
    game.timeLeft = 23;
    typePartial(game, 2);
    game.feedback = 'Six in a row — combo ×3! The clock is ticking…';
    game.feedbackKind = 'good';
    return game;
  }
  const game = createGame({ mode: MODE_CLASSIC, seed });
  if (name !== 'play' && name !== 'end') {
    return game;
  }
  startGame(game);
  if (name === 'play') {
    answerCorrectly(game);
    answerCorrectly(game);
    answerCorrectly(game);
    const round = currentRound(game);
    if (round) typePartial(game, Math.max(1, Math.floor(round.answer.length / 2)));
    game.timeLeft = 18;
    game.feedback = 'Three in a row — combo ×2 is live!';
    game.feedbackKind = 'good';
    return game;
  }
  // end: seven straight finds (combo climbs to ×3), one round lost to
  // the clock, one more find, one round lost to wrong guesses.
  for (let i = 0; i < 7; i += 1) answerCorrectly(game);
  tick(game, 30);
  advance(game);
  answerCorrectly(game);
  answerWronglyTwice(game);
  if (game.screen !== SCREEN_OVER) {
    // Safety net: finish whatever is left so the frame is the results.
    while (game.screen === SCREEN_PLAY) answerCorrectly(game);
  }
  return game;
}
