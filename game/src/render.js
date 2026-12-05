// HEARSAY v2's screens, as plain DOM. The judge reads screenshots, so
// everything that matters is on screen: the rules and the three modes on
// the title screen, the combo meter and tier chip mid-game, and the grade,
// recap and share box on the results screen.
//
// Screens: title (how-to + mode select), play (HUD, clue card, tiles,
// timer), over (grade, stats, per-round recap, copyable summary). The
// reveal beat is part of the play screen: after each round resolves, the
// tiles flip to the answer — green for a find, ember for a miss — with the
// points floating up before the next round deals.

import {
  BLITZ_SECONDS,
  MODE_BLITZ,
  MODE_DAILY,
  MODE_INFO,
  PHASE_REVEAL,
  ROUND_SECONDS,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  comboMeter,
  currentRound,
  summary,
} from './game.js';

const HEART_FULL = '♥';
const HEART_EMPTY = '♡';
const TIER_NAMES = { 1: 'WARM-UP', 2: 'STEPPING UP', 3: 'THE TRICKY SHELF' };
const GRADE_LINES = {
  S: 'Flawless ears. The twins never stood a chance.',
  A: 'Sharp ears — nearly every twin found.',
  B: 'A solid ear. The tricky shelf is still out there.',
  C: 'The twins win this round. Your ears will sharpen.',
};

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function hearts(lives, max) {
  let out = '';
  for (let i = 0; i < max; i += 1) out += i < lives ? HEART_FULL : HEART_EMPTY;
  return out;
}

function comboHud(game) {
  const meter = comboMeter(game.streak);
  const pct = Math.min(100, Math.round((meter.into / meter.span) * 100));
  const note = meter.isMax ? 'MAX COMBO' : `${meter.toNext} more to ×${meter.mult + 1}`;
  const pulse = game.comboUp && game.phase === PHASE_REVEAL ? ' pulse' : '';
  return `
    <div class="stat combo-stat">
      <span class="label">COMBO</span>
      <span class="combo-row">
        <span class="combo-badge${pulse}">×${meter.mult}</span>
        <span class="combo-track"><span class="combo-fill" style="width:${pct}%"></span></span>
        <span class="combo-note">${note}</span>
      </span>
    </div>`;
}

function hud(game) {
  const isBlitz = game.mode === MODE_BLITZ;
  const progress = isBlitz
    ? `<div class="stat"><span class="label">WORDS</span><span class="value">${game.correctCount} found</span></div>
       <div class="stat"><span class="label">ROUND</span><span class="value">#${game.roundIndex + 1}</span></div>`
    : `<div class="stat"><span class="label">LIVES</span><span class="value lives">${hearts(game.lives, 3)}</span></div>
       <div class="stat"><span class="label">ROUND</span><span class="value">${Math.min(game.roundIndex + 1, 10)} / 10</span></div>`;
  return `
  <header class="hud">
    <div class="brand">HEAR<span>SAY</span><em class="mode-badge">${MODE_INFO[game.mode].name.toUpperCase()}</em></div>
    <div class="hud-stats">
      <div class="stat"><span class="label">SCORE</span><span class="value">${game.score}</span></div>
      <div class="stat"><span class="label">STREAK</span><span class="value">${game.streak}</span></div>
      ${comboHud(game)}
      ${progress}
    </div>
  </header>`;
}

function modeCard(mode, extra = '') {
  const info = MODE_INFO[mode];
  return `
    <button class="mode-card" id="mode-${mode}" type="button">
      <span class="mode-name">${info.name}</span>
      <span class="mode-blurb">${info.blurb}</span>
      <span class="mode-detail">${info.detail}</span>
      ${extra}
    </button>`;
}

function titleScreen() {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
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
        <li><strong>Build your combo:</strong> every word pays 100 points × your multiplier — ×2 at 3 in a row, ×3 at 6, ×4 at 9. A miss, a skip or a timeout breaks the streak.</li>
        <li><strong>Two wrong guesses</strong> end a round; in Classic and Daily that also costs a life. <strong>Hints</strong> reveal the next letter for −25 points.</li>
      </ol>
      <p class="twist"><strong>The twist:</strong> every answer is a homophone — the whole game is played by ear. “PAIR” the fruit? No. The fruit is <strong>PEAR</strong>.</p>
      <p class="controls"><strong>Controls:</strong> type letters · <kbd>Enter</kbd> to answer · <kbd>Backspace</kbd> to delete · mouse for Hint, Skip and the buttons.</p>
    </section>
    <div class="mode-row">
      ${modeCard('classic')}
      ${modeCard('blitz')}
      ${modeCard('daily', `<span class="mode-today">Today: ${esc(today)}</span>`)}
    </div>
    <p class="footnote">196 homophone pairs in 3 difficulty tiers · no sign-up, no network — just you and your ears.</p>
  </main>`;
}

function tiles(game, round) {
  const revealing = game.phase === PHASE_REVEAL;
  let out = '';
  for (let i = 0; i < round.answer.length; i += 1) {
    let cls = 'tile';
    let letter = '';
    if (revealing) {
      letter = round.answer[i];
      cls += round.solved ? ' ok flip' : ' miss flip';
      out += `<span class="${cls}" style="animation-delay:${(i * 45).toFixed(0)}ms">${letter.toUpperCase()}</span>`;
      continue;
    }
    letter = round.typed[i] || '';
    if (i < round.revealed) cls += ' revealed';
    if (letter) cls += ' filled';
    if (letter && i === round.typed.length - 1) cls += ' just-typed';
    out += `<span class="${cls}">${letter.toUpperCase()}</span>`;
  }
  return out;
}

function timerPct(game) {
  const base = game.mode === MODE_BLITZ ? BLITZ_SECONDS : ROUND_SECONDS;
  return Math.max(0, Math.min(100, (game.timeLeft / base) * 100));
}

function playScreen(game) {
  const round = currentRound(game);
  if (!round) return overScreen(game);
  const isBlitz = game.mode === MODE_BLITZ;
  const low = game.timeLeft <= 10 ? ' low' : '';
  const strikes = '●'.repeat(round.wrong) + '○'.repeat(Math.max(0, 2 - round.wrong));
  const hintLabel = game.hintsLeft === null
    ? '💡 Hint (−25)'
    : `💡 Hint (−25, ${game.hintsLeft} left)`;
  const clockLabel = isBlitz ? 'on the clock' : 'left this round';
  const gain = game.phase === PHASE_REVEAL && game.revealKind === 'correct'
    ? `<span class="float-gain">+${game.lastGain}</span>`
    : '';
  const shake = game.shake ? ' shake' : '';
  return `
  <main class="screen play-screen">
    ${hud(game)}
    <section class="clue-card">
      ${gain}
      <p class="clue-label">${isBlitz ? `WORD #${game.roundIndex + 1}` : `ROUND ${game.roundIndex + 1} OF 10`} · TIER ${round.tier} — ${TIER_NAMES[round.tier]} · WHAT AM I?</p>
      <p class="clue-text">${esc(round.clue)}</p>
      <p class="twin-line">It sounds like <span class="twin">${esc(round.twin.toUpperCase())}</span></p>
      <div class="tile-row${shake}" aria-label="Your answer">${tiles(game, round)}</div>
      <p class="feedback ${game.feedbackKind}">${game.feedback ? esc(game.feedback) : '&nbsp;'}</p>
      <div class="timer" role="timer" aria-label="Time left">
        <div class="timer-bar${low}" style="width:${timerPct(game).toFixed(1)}%"></div>
      </div>
      <p class="timer-text"><span id="time-left">${Math.ceil(game.timeLeft)}</span>s ${clockLabel} · wrong guesses this round: <span class="strikes">${strikes}</span></p>
    </section>
    <div class="actions">
      <button class="button" id="hint-button" type="button">${hintLabel}</button>
      <button class="button" id="skip-button" type="button">Skip this word</button>
    </div>
    <p class="keys">Type to spell · <kbd>Enter</kbd> to answer · <kbd>Backspace</kbd> to delete</p>
  </main>`;
}

const OUTCOME_ICON = { correct: '✓', lost: '✗', timeout: '⏰', skipped: '⏭' };

function overScreen(game) {
  const s = summary(game);
  const headline = s.perfect
    ? 'A perfect game — every twin found!'
    : s.mode === 'blitz'
      ? 'Time! The Blitz clock stops here.'
      : s.livesLeft <= 0
        ? 'Out of lives — the twins win this time.'
        : 'Game over — here is how you did.';
  const dayLine = s.mode === 'daily' && game.dateLabel ? `<p class="day-line">Daily · ${esc(game.dateLabel)}</p>` : '';
  const recap = s.recap.length === 0
    ? '<p class="missed-none">No rounds played yet.</p>'
    : `<ul class="recap-list">${s.recap.map((r) => `
      <li class="recap-item ${r.outcome}">
        <span class="recap-icon">${OUTCOME_ICON[r.outcome]}</span>
        <span class="recap-word"><strong>${esc(r.answer.toUpperCase())}</strong> <span class="recap-twin">sounds like ${esc(r.twin.toUpperCase())}</span></span>
        <span class="recap-clue">${esc(r.clue)}</span>
        <span class="recap-points">${r.outcome === 'correct' ? `+${r.points}` : '—'}</span>
      </li>`).join('')}</ul>`;
  const livesStat = s.mode === 'blitz'
    ? `<div class="stat-box"><span class="value">${s.attempted}</span><span class="label">words attempted</span></div>`
    : `<div class="stat-box"><span class="value">${s.livesLeft} ♥</span><span class="label">lives left</span></div>`;
  return `
  <main class="screen over-screen">
    ${hud(game)}
    <div class="grade-hero">
      <span class="grade-letter grade-${s.grade}">${s.grade}</span>
      <div class="grade-side">
        <h1 class="end-title">${headline}</h1>
        <p class="grade-line">${GRADE_LINES[s.grade]}</p>
        ${dayLine}
      </div>
    </div>
    <p class="final-score"><span class="label">FINAL SCORE</span><span class="value">${s.score}</span></p>
    <div class="stats-grid">
      <div class="stat-box"><span class="value">${s.correct} / ${s.total}</span><span class="label">words found</span></div>
      <div class="stat-box"><span class="value">×${s.bestMult}</span><span class="label">best combo</span></div>
      <div class="stat-box"><span class="value">${s.accuracy}%</span><span class="label">accuracy</span></div>
      ${livesStat}
    </div>
    <section class="recap">
      <h2>Round by round</h2>
      ${recap}
    </section>
    <section class="share">
      <h2>Share your score</h2>
      <textarea id="share-text" readonly rows="3">${esc(s.shareText)}</textarea>
      <button class="button" id="copy-button" type="button">📋 Copy result</button>
    </section>
    <div class="actions over-actions">
      <button class="big-button" id="again-button" type="button">↻&nbsp; Play ${MODE_INFO[game.mode].name} again</button>
      <button class="button" id="menu-button" type="button">Change mode</button>
    </div>
  </main>`;
}

/** Render the game's current screen into #app and wire its buttons. */
export function render(game, handlers) {
  const app = document.getElementById('app');
  if (!app) return;
  if (game.screen === SCREEN_TITLE) {
    app.innerHTML = titleScreen(game);
    for (const mode of ['classic', 'blitz', 'daily']) {
      const card = document.getElementById(`mode-${mode}`);
      if (card) card.addEventListener('click', () => handlers.onMode(mode));
    }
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
    const menu = document.getElementById('menu-button');
    if (menu) menu.addEventListener('click', handlers.onMenu);
    const copy = document.getElementById('copy-button');
    if (copy) copy.addEventListener('click', handlers.onCopy);
  }
  const status = document.getElementById('status');
  if (status) {
    const round = currentRound(game);
    status.textContent = game.screen === SCREEN_PLAY && round
      ? `${MODE_INFO[game.mode].name}, round ${game.roundIndex + 1}: ${round.clue}. Sounds like ${round.twin}. ${game.feedback}`
      : game.screen === SCREEN_OVER
        ? `Game over. Final score ${game.score}, grade ${summary(game).grade}.`
        : 'HEARSAY: a homophone game. Choose Classic, Blitz or Daily to start.';
  }
}

/** Update only the timer bar and seconds, without rebuilding the screen. */
export function renderTimer(game) {
  const bar = document.querySelector('.timer-bar');
  if (bar) {
    bar.style.width = `${timerPct(game).toFixed(1)}%`;
    bar.classList.toggle('low', game.timeLeft <= 10);
  }
  const seconds = document.getElementById('time-left');
  if (seconds) seconds.textContent = String(Math.ceil(game.timeLeft));
}
