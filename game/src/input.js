// Keyboard input for HEARSAY: letters type into the answer, Enter submits,
// Backspace deletes. Keys are ignored on the title and results screens,
// and while a round is already moving on.

import { backspace, submitAnswer, typeLetter } from './game.js';

/**
 * Wire the keyboard once. `redraw` re-renders the screen after every key
 * that changes the game, and `advance` runs when Enter submits an answer
 * (the game may have moved to the next round or the results screen).
 */
export function wireKeyboard(game, redraw, advance) {
  document.addEventListener('keydown', (event) => {
    if (game.screen !== 'play') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submitAnswer(game);
      advance();
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      backspace(game);
      redraw();
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(game, event.key);
      redraw();
    }
  });
}
