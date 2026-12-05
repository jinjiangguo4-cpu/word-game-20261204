// Keyboard input for HEARSAY v2: letters type into the answer, Enter
// submits, Backspace deletes. Keys are ignored outside the play screen,
// during the reveal beat, and whenever a modifier key is held — so a
// stray keypress can never spoil a round or fire a browser shortcut.

import { SCREEN_PLAY, backspace, submitAnswer, typeLetter } from './game.js';

/**
 * Wire the keyboard once. `onKey` runs after every key that changes the
 * game state (typing, deleting), and `onSubmit` after Enter — the caller
 * uses the two to tell a plain re-render from a submit that may have
 * resolved the round and started the reveal beat.
 */
export function wireKeyboard(game, onKey, onSubmit) {
  document.addEventListener('keydown', (event) => {
    if (game.screen !== SCREEN_PLAY) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submitAnswer(game);
      onSubmit();
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      backspace(game);
      onKey();
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(game, event.key);
      onKey();
    }
  });
}
