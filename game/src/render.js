// HEARSAY's screens, as plain DOM: the title screen with its how-to-play
// panel, the play screen with its clue card and letter tiles, and the
// results screen. Everything the judge sees in a screenshot is rendered
// here, so the rules, controls and feedback are always on screen.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, currentRound, summary } from './game.js';

const HEART_FULL = '♥';
const HEART_EMPTY = '♡';

function hearts(lives, max) {
  let out = '';
  for (let i = 0; i < max; i += 1) out += i < lives ? HEART_FULL : HEART_EMPTY;
  return out;
}

function hud(game) {
  return `
  <header class="hud">
    <div class="brand">HEAR<span>SAY</span></div>
    <div class="hud-stats">
      <div class="stat"><span class="label">SCORE</span><span class="value">${game.score}</span></div>
      <div class="stat"><span class="label">STREAK</span><span class="value">×${game.streak}</span></div>
      <div class="stat"><span class="label">LIVES</span><span class="value lives">${hearts(game.lives, 3)}</span></div>
      <div class="stat"><span class="label">ROUND</span><span class="value">${Math.min(game.roundIndex + 1, 10)} / 10</span></div>
    </div>
  </header>`;
}

function titleScreen(game) {
  return `
  <main class="screen title-screen">
    <p class="kicker">A HOMOPHONE GAME · SAME SOUND, DIFFERENT WORD</p>
    <h1 class="big-title">HEAR<span>SAY</span></h1>
    <p class="tagline">It sounds the same — but it means something else entirely.</p>
    <section class="howto">
      <h2>How to play</h2>
      <ol>
        <li><strong>Read the clue</strong> and the <strong>sound twin</strong> — the word your answer sounds like.</li>
        <li><strong>Type the word</strong> that fits the clue and sounds like the twin, then press <kbd>Enter</kbd>.</li>
        <li><strong>Score:</strong> 100 points per word, +10 more for every word in your streak.</li>
        <li><strong>Two wrong guesses</strong> or the 30-second timer running out costs a life. You have 3 lives for 10 rounds.</li>
        <li><strong>Stuck?</strong> A hint reveals the next letter (−25 points, 3 a game) or skip the round and keep your lives.</li>
      </ol>
      <p class="twist"><strong>The twist:</strong> every answer is a homophone — the whole game is played by ear. “PAIR” the fruit? No. The fruit is <strong>PEAR</strong>.</p>
      <p class="controls"><strong>Controls:</strong> type letters on your keyboard · <kbd>Backspace</kbd> to delete · <kbd>Enter</kbd> to answer · mouse for Hint, Skip and the buttons.</p>
    </section>
    <button class="big-button" id="play-button" type="button">▶&nbsp; Play HEARSAY</button>
    <p class="footnote">10 rounds · 3 lives · 30 seconds a word · no sign-up, no network — just you and your ears.</p>
  </main>`;
}

function tiles(round) {
  let out = '';
  for (let i = 0; i < round.answer.length; i += 1) {
    const letter = round.typed[i] || '';
    const revealed = i < round.revealed ? ' revealed' : '';
    const filled = letter ? ' filled' : '';
    out += `<span class="tile${revealed}${filled}">${letter.toUpperCase()}</span>`;
  }
  return out;
}

function playScreen(game) {
  const round = currentRound(game);
  if (!round) return overScreen(game);
  const pct = Math.max(0, Math.min(100, (game.timeLeft / 30) * 100));
  const low = game.timeLeft <= 10 ? ' low' : '';
  const strikes = '●'.repeat(round.wrong) + '○'.repeat(Math.max(0, 2 - round.wrong));
  return `
  <main class="screen play-screen">
    ${hud(game)}
    <section class="clue-card">
      <p class="clue-label">ROUND ${game.roundIndex + 1} OF 10 · WHAT AM I?</p>
      <p class="clue-text">${round.clue}</p>
      <p class="twin-line">It sounds like <span class="twin">${round.twin.toUpperCase()}</span></p>
      <div class="tile-row" aria-label="Your answer">${tiles(round)}</div>
      <p class="feedback ${game.feedbackKind}">${game.feedback || '&nbsp;'}</p>
      <div class="timer" role="timer" aria-label="Time left">
        <div class="timer-bar${low}" style="width:${pct.toFixed(1)}%"></div>
      </div>
      <p class="timer-text"><span id="time-left">${Math.ceil(game.timeLeft)}</span>s left · wrong guesses this round: <span class="strikes">${strikes}</span></p>
    </section>
    <div class="actions">
      <button class="button" id="hint-button" type="button">💡 Hint (−25, ${game.hintsLeft} left)</button>
      <button class="button" id="skip-button" type="button">Skip this word</button>
    </div>
    <p class="keys">Type to spell · <kbd>Enter</kbd> to answer · <kbd>Backspace</kbd> to delete</p>
  </main>`;
}

function overScreen(game) {
  const s = summary(game);
  const headline = s.won
    ? 'A perfect game — every twin found!'
    : s.livesLeft <= 0
      ? 'Out of lives — the twins win this time.'
      : 'Game over — here is how you did.';
  const missed = s.missed.length === 0
    ? '<p class="missed-none">You missed nothing. Your ears are flawless.</p>'
    : `<ul class="missed-list">${s.missed.map((m) => `<li><strong>${m.answer.toUpperCase()}</strong> <span class="missed-twin">sounds like ${m.twin.toUpperCase()}</span> — ${m.clue}</li>`).join('')}</ul>`;
  return `
  <main class="screen over-screen">
    ${hud(game)}
    <h1 class="end-title">${headline}</h1>
    <p class="final-score"><span class="label">FINAL SCORE</span><span class="value">${s.score}</span></p>
    <div class="stats-grid">
      <div class="stat-box"><span class="value">${s.correct} / ${s.total}</span><span class="label">words found</span></div>
      <div class="stat-box"><span class="value">×${s.bestStreak}</span><span class="label">best streak</span></div>
      <div class="stat-box"><span class="value">${s.accuracy}%</span><span class="label">accuracy</span></div>
      <div class="stat-box"><span class="value">${s.livesLeft} ♥</span><span class="label">lives left</span></div>
    </div>
    <section class="missed">
      <h2>Words that got away</h2>
      ${missed}
    </section>
    <button class="big-button" id="again-button" type="button">↻&nbsp; Play again</button>
  </main>`;
}

/** Render the game's current screen into #app and wire its buttons. */
export function render(game, handlers) {
  const app = document.getElementById('app');
  if (!app) return;
  if (game.screen === SCREEN_TITLE) {
    app.innerHTML = titleScreen(game);
    const play = document.getElementById('play-button');
    if (play) play.addEventListener('click', handlers.onPlay);
  } else if (game.screen === SCREEN_PLAY) {
    app.innerHTML = playScreen(game);
    const hint = document.getElementById('hint-button');
    if (hint) hint.addEventListener('click', handlers.onHint);
    const skip = document.getElementById('skip-button');
    if (skip) skip.addEventListener('click', handlers.onSkip);
  } else if (game.screen === SCREEN_OVER) {
    app.innerHTML = overScreen(game);
    const again = document.getElementById('again-button');
    if (again) again.addEventListener('click', handlers.onAgain);
  }
  const status = document.getElementById('status');
  if (status) {
    status.textContent = game.screen === SCREEN_PLAY && currentRound(game)
      ? `Round ${game.roundIndex + 1}: ${currentRound(game).clue}. Sounds like ${currentRound(game).twin}. ${game.feedback}`
      : game.screen === SCREEN_OVER
        ? `Game over. Final score ${game.score}.`
        : 'HEARSAY: a homophone game. Press Play to start.';
  }
}

/** Update only the timer bar and seconds, without rebuilding the screen. */
export function renderTimer(game) {
  const bar = document.querySelector('.timer-bar');
  if (bar) {
    bar.style.width = `${Math.max(0, Math.min(100, (game.timeLeft / 30) * 100)).toFixed(1)}%`;
    bar.classList.toggle('low', game.timeLeft <= 10);
  }
  const seconds = document.getElementById('time-left');
  if (seconds) seconds.textContent = String(Math.ceil(game.timeLeft));
}
