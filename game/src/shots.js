// The screenshot scenes behind ?shot=start|play|end&seed=N. Each one plays
// the real rules forward from a fresh game — the play scene answers three
// rounds correctly and is caught mid-typing on the fourth, the end scene
// plays all ten rounds with a mix of wins and losses — so every frame is
// what a short game really looks like, and the same seed always gives the
// same frame.

import {
  SCREEN_OVER,
  SCREEN_PLAY,
  createGame,
  currentRound,
  skipRound,
  startGame,
  submitAnswer,
  tick,
  typeLetter,
} from './game.js';

function typeAnswer(game, word) {
  for (const letter of word) typeLetter(game, letter);
  submitAnswer(game);
}

/** Answer the current round correctly, exactly as a player would. */
function answerCorrectly(game) {
  const round = currentRound(game);
  if (round) typeAnswer(game, round.answer);
}

/** Answer the current round wrongly twice, which costs a life. */
function answerWronglyTwice(game) {
  const round = currentRound(game);
  if (!round) return;
  const wrong = round.answer.split('').reverse().join('');
  typeAnswer(game, wrong === round.answer ? 'zzzzz'.slice(0, round.answer.length) : wrong);
  typeAnswer(game, wrong === round.answer ? 'zzzzz'.slice(0, round.answer.length) : wrong);
}

/**
 * Set `game` to the named scene (start, play or end; any other name is
 * start) and return it. The timer is left mid-round on the play scene so
 * the bar and the seconds read as a game in progress.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name !== 'play' && name !== 'end') {
    return game;
  }
  startGame(game);
  if (name === 'play') {
    answerCorrectly(game);
    answerCorrectly(game);
    answerCorrectly(game);
    const round = currentRound(game);
    if (round) {
      const half = round.answer.slice(0, Math.max(1, Math.floor(round.answer.length / 2)));
      for (const letter of half) typeLetter(game, letter);
    }
    game.timeLeft = 18;
    game.feedback = 'Three in a row — keep the streak alive!';
    game.feedbackKind = 'good';
    return game;
  }
  // end: seven correct, two rounds lost to wrong guesses, one skipped.
  answerCorrectly(game);
  answerCorrectly(game);
  answerWronglyTwice(game);
  answerCorrectly(game);
  answerCorrectly(game);
  skipRound(game);
  answerCorrectly(game);
  answerCorrectly(game);
  answerCorrectly(game);
  if (game.screen === SCREEN_PLAY) {
    // One last round, lost to the clock.
    tick(game, 30);
  }
  if (game.screen !== SCREEN_OVER) {
    // Safety net: finish whatever is left so the frame is the results screen.
    while (game.screen === SCREEN_PLAY) answerCorrectly(game);
  }
  return game;
}
