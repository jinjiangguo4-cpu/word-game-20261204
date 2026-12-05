// HEARSAY v2 rules, as pure state — no DOM in here, so the same logic
// drives real play, the staged screenshot scenes and the local tests.
//
// The puzzle never changes: read the clue, look at the "sound twin", type
// the word that sounds the same but means the clue. What v2 adds is depth
// around it:
//
//   · Three modes. Classic: 10 rounds, 3 lives, 30 seconds a word, and the
//     words climb the three difficulty tiers as you go. Blitz: one
//     60-second clock, endless words, +2 seconds per correct answer and
//     −3 seconds per wrong one. Daily: Classic rules, but the seed is the
//     date, so everyone who plays today gets the same ten words.
//   · A combo multiplier. Correct answers build a streak; the streak sets
//     a multiplier (×1, ×2 at 3 in a row, ×3 at 6, ×4 at 9) and every word
//     pays 100 × the current multiplier. Any miss, skip or timeout breaks
//     the streak.
//   · A reveal beat. Every resolved round pauses on its answer — green
//     flip for a find, the word spelled out for a miss — before the next
//     round starts, so the player always sees what the word was.
//   · Grades and a recap. The results screen grades the run S/A/B/C,
//     lists every round with its outcome, and offers a copyable summary.

import { WORDS, tierWords } from './words.js';
import { dailySeed, makeRng, shuffle } from './random.js';

export const MODE_CLASSIC = 'classic';
export const MODE_BLITZ = 'blitz';
export const MODE_DAILY = 'daily';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const PHASE_ANSWER = 'answer';
export const PHASE_REVEAL = 'reveal';

export const ROUNDS_PER_GAME = 10;
export const ROUND_SECONDS = 30;
export const BLITZ_SECONDS = 60;
export const BLITZ_BONUS_SECONDS = 2;
export const BLITZ_WRONG_PENALTY = 3;
export const MAX_LIVES = 3;
export const MAX_WRONG = 2;
export const BASE_POINTS = 100;
export const HINT_COST = 25;
export const CLASSIC_HINTS = 3;

// Classic and Daily climb the tiers: four tier-1 words to warm up, three
// tier-2, then three tier-3 at the sharp end.
const TIER_PLAN = [1, 1, 1, 1, 2, 2, 2, 3, 3, 3];

// The streak at which each multiplier switches on.
const COMBO_BANDS = [0, 3, 6, 9];

export const MODE_INFO = {
  classic: {
    name: 'Classic',
    blurb: '10 rounds · 3 lives · 30s a word',
    detail: 'The full game. Words climb from easy to tricky as the rounds go on.',
  },
  blitz: {
    name: 'Blitz',
    blurb: '60 seconds · endless words',
    detail: 'One clock, no lives. +2s per correct word, −3s per wrong one. How deep can you go?',
  },
  daily: {
    name: 'Daily',
    blurb: 'Today’s ten words · same for everyone',
    detail: 'Classic rules, but the words are dealt from today’s date. Compare scores with a friend.',
  },
};

/** The points multiplier a streak is worth right now. */
export function multiplierFor(streak) {
  let mult = 1;
  for (let i = 0; i < COMBO_BANDS.length; i += 1) {
    if (streak >= COMBO_BANDS[i]) mult = i + 1;
  }
  return mult;
}

/**
 * Where a streak sits inside its multiplier band, for the meter on the
 * play screen: `into` of `span` correct answers banked toward the next
 * multiplier, and `toNext` still needed (0 at ×4, the top band).
 */
export function comboMeter(streak) {
  const mult = multiplierFor(streak);
  if (mult >= COMBO_BANDS.length) {
    return { mult, into: streak - COMBO_BANDS[COMBO_BANDS.length - 1], span: 3, toNext: 0, isMax: true };
  }
  const start = COMBO_BANDS[mult - 1];
  const next = COMBO_BANDS[mult];
  return { mult, into: streak - start, span: next - start, toNext: next - streak, isMax: false };
}

function makeRound(word) {
  return {
    answer: word.answer,
    twin: word.twin,
    clue: word.clue,
    tier: word.tier,
    typed: '',
    revealed: 0,
    wrong: 0,
    hintsUsed: 0,
    solved: false,
    skipped: false,
    timedOut: false,
    points: 0,
  };
}

/** Deal the ten Classic/Daily rounds from the tier plan, in seed order. */
function dealTieredRounds(rng) {
  const decks = [shuffle(tierWords(1), rng), shuffle(tierWords(2), rng), shuffle(tierWords(3), rng)];
  const taken = [0, 0, 0];
  return TIER_PLAN.map((tier) => {
    const word = decks[tier - 1][taken[tier - 1]];
    taken[tier - 1] += 1;
    return makeRound(word);
  });
}

/**
 * A fresh game in `mode`. Classic takes any seed; Daily ignores the seed
 * and deals from `date` (a Date) instead; Blitz shuffles the whole bank
 * into a deck and draws from it as long as the clock lasts.
 */
export function createGame({ mode = MODE_CLASSIC, seed = 1, date = new Date() } = {}) {
  const game = {
    screen: SCREEN_TITLE,
    mode,
    seed,
    dateLabel: '',
    rounds: [],
    roundIndex: 0,
    deck: [],
    deckPos: 0,
    deckCycle: 0,
    score: 0,
    lives: MAX_LIVES,
    streak: 0,
    bestStreak: 0,
    hintsLeft: mode === MODE_BLITZ ? null : CLASSIC_HINTS,
    correctCount: 0,
    guesses: 0,
    timeLeft: mode === MODE_BLITZ ? BLITZ_SECONDS : ROUND_SECONDS,
    phase: PHASE_ANSWER,
    revealKind: '',
    lastGain: 0,
    comboUp: false,
    feedback: '',
    feedbackKind: '',
    shake: false,
  };
  if (mode === MODE_DAILY) {
    game.seed = dailySeed(date);
    game.dateLabel = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    game.rounds = dealTieredRounds(makeRng(game.seed));
  } else if (mode === MODE_BLITZ) {
    game.deck = shuffle(WORDS, makeRng(seed));
    drawNextRound(game);
  } else {
    game.rounds = dealTieredRounds(makeRng(seed));
  }
  return game;
}

/** The round the player is on now (undefined once the game is over). */
export function currentRound(game) {
  return game.rounds[game.roundIndex];
}

/** Start playing from the title screen. */
export function startGame(game) {
  game.screen = SCREEN_PLAY;
  game.phase = PHASE_ANSWER;
  game.timeLeft = game.mode === MODE_BLITZ ? BLITZ_SECONDS : ROUND_SECONDS;
  game.feedback = '';
  game.feedbackKind = '';
  return game;
}

/** Draw the next Blitz round from the deck, reshuffling when it runs out. */
function drawNextRound(game) {
  if (game.deckPos >= game.deck.length) {
    game.deckCycle += 1;
    game.deck = shuffle(WORDS, makeRng((game.seed + game.deckCycle * 7919) >>> 0));
    game.deckPos = 0;
    const last = game.rounds[game.rounds.length - 1];
    if (last && game.deck.length > 1 && game.deck[0].answer === last.answer) {
      const tmp = game.deck[0];
      game.deck[0] = game.deck[1];
      game.deck[1] = tmp;
    }
  }
  game.rounds.push(makeRound(game.deck[game.deckPos]));
  game.deckPos += 1;
}

/** Type one letter (a-z only) into the current answer. */
export function typeLetter(game, letter) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  const clean = String(letter).toLowerCase();
  if (!/^[a-z]$/.test(clean)) return game;
  if (round.typed.length >= round.answer.length) return game;
  round.typed += clean;
  game.shake = false;
  return game;
}

/** Delete the last typed letter. */
export function backspace(game) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  round.typed = round.typed.slice(0, -1);
  game.shake = false;
  return game;
}

function resolveReveal(game, kind, feedback, feedbackKind) {
  game.phase = PHASE_REVEAL;
  game.revealKind = kind;
  game.feedback = feedback;
  game.feedbackKind = feedbackKind;
  game.shake = false;
  return game;
}

/**
 * Submit the typed word. A correct answer pays 100 × the combo multiplier
 * and pauses on the reveal; a wrong one is a strike (in Blitz it also
 * costs 3 seconds), and the second strike in a round ends it. A short
 * answer is not a guess at all — the player is told to finish the word.
 */
export function submitAnswer(game) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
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
    const mult = multiplierFor(game.streak);
    const gain = BASE_POINTS * mult;
    game.comboUp = multiplierFor(game.streak + 1) > mult;
    round.points = gain;
    game.lastGain = gain;
    game.score += gain;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.correctCount += 1;
    if (game.mode === MODE_BLITZ) game.timeLeft += BLITZ_BONUS_SECONDS;
    const note = game.comboUp ? ` Combo up — now ×${multiplierFor(game.streak)}!` : '';
    return resolveReveal(game, 'correct', `Correct! +${gain} points.${note}`, 'good');
  }
  round.wrong += 1;
  round.typed = '';
  game.shake = true;
  if (game.mode === MODE_BLITZ) {
    game.timeLeft = Math.max(0, game.timeLeft - BLITZ_WRONG_PENALTY);
    if (game.timeLeft <= 0) {
      round.timedOut = true;
      game.screen = SCREEN_OVER;
      game.feedback = 'Time! The clock ran out.';
      game.feedbackKind = 'bad';
      return game;
    }
  }
  if (round.wrong >= MAX_WRONG) {
    if (game.mode !== MODE_BLITZ) game.lives -= 1;
    game.streak = 0;
    return resolveReveal(game, 'wrong', `Out of guesses — the word was ${round.answer.toUpperCase()}.`, 'bad');
  }
  game.feedback = game.mode === MODE_BLITZ
    ? `Not quite — same sound, different word. (−${BLITZ_WRONG_PENALTY}s)`
    : 'Not quite — same sound, different word. Try again.';
  game.feedbackKind = 'bad';
  return game;
}

/**
 * Reveal the next letter of the answer. Costs 25 points. Classic and
 * Daily allow 3 hints a game; in Blitz hints are unlimited — the clock
 * is the real limit there.
 */
export function useHint(game) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  if (game.hintsLeft !== null && game.hintsLeft <= 0) {
    game.feedback = 'No hints left.';
    game.feedbackKind = 'hint';
    return game;
  }
  if (round.revealed >= round.answer.length) return game;
  if (game.hintsLeft !== null) game.hintsLeft -= 1;
  round.hintsUsed += 1;
  game.score = Math.max(0, game.score - HINT_COST);
  round.revealed += 1;
  round.typed = round.answer.slice(0, round.revealed);
  game.feedback = `Hint: the word starts ${round.answer.slice(0, round.revealed).toUpperCase()}… (−${HINT_COST} points)`;
  game.feedbackKind = 'hint';
  return game;
}

/** Give up on this round: no points, the streak ends, no life lost. */
export function skipRound(game) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
  const round = currentRound(game);
  if (!round || round.solved) return game;
  round.skipped = true;
  game.streak = 0;
  return resolveReveal(game, 'skip', `Skipped — the word was ${round.answer.toUpperCase()}.`, 'bad');
}

/**
 * Advance the clock by `seconds`. In Classic and Daily the clock is per
 * round and running out loses the round and a life; in Blitz the clock
 * is the whole game and running out ends it on the spot.
 */
export function tick(game, seconds) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_ANSWER) return game;
  game.timeLeft = Math.max(0, game.timeLeft - seconds);
  if (game.timeLeft > 0) return game;
  const round = currentRound(game);
  if (game.mode === MODE_BLITZ) {
    if (round && !round.solved) round.timedOut = true;
    game.screen = SCREEN_OVER;
    game.feedback = 'Time! The clock ran out.';
    game.feedbackKind = 'bad';
    return game;
  }
  if (round) round.timedOut = true;
  game.lives -= 1;
  game.streak = 0;
  return resolveReveal(game, 'timeout', `Time! The word was ${round ? round.answer.toUpperCase() : ''}.`, 'bad');
}

/** Leave the reveal beat and move to the next round — or the results. */
export function advance(game) {
  if (game.screen !== SCREEN_PLAY || game.phase !== PHASE_REVEAL) return game;
  game.roundIndex += 1;
  game.feedback = '';
  game.feedbackKind = '';
  game.revealKind = '';
  game.comboUp = false;
  if (game.mode === MODE_BLITZ) {
    if (game.timeLeft <= 0) {
      game.screen = SCREEN_OVER;
      return game;
    }
    if (game.roundIndex >= game.rounds.length) drawNextRound(game);
    game.phase = PHASE_ANSWER;
    return game;
  }
  if (game.roundIndex >= ROUNDS_PER_GAME || game.lives <= 0) {
    game.screen = SCREEN_OVER;
    return game;
  }
  game.phase = PHASE_ANSWER;
  game.timeLeft = ROUND_SECONDS;
  return game;
}

/** The letter grade for a finished run. */
export function gradeFor(game) {
  if (game.mode === MODE_BLITZ) {
    if (game.correctCount >= 18) return 'S';
    if (game.correctCount >= 13) return 'A';
    if (game.correctCount >= 8) return 'B';
    return 'C';
  }
  if (game.score >= 1950) return 'S';
  if (game.score >= 1500) return 'A';
  if (game.score >= 1000) return 'B';
  return 'C';
}

function roundOutcome(round) {
  if (round.solved) return 'correct';
  if (round.skipped) return 'skipped';
  if (round.timedOut) return 'timeout';
  if (round.wrong >= MAX_WRONG) return 'lost';
  return 'unplayed';
}

const OUTCOME_MARKS = { correct: '🟩', lost: '🟥', timeout: '🟥', skipped: '🟨' };

/** End-of-game summary: stats, grade, per-round recap, share text. */
export function summary(game) {
  const played = game.rounds
    .map((round) => ({ round, outcome: roundOutcome(round) }))
    .filter((entry) => entry.outcome !== 'unplayed');
  const grade = gradeFor(game);
  const modeName = game.mode === MODE_BLITZ ? 'Blitz' : game.mode === MODE_DAILY ? 'Daily' : 'Classic';
  const grid = played.map((entry) => OUTCOME_MARKS[entry.outcome]).join('');
  const dayNote = game.mode === MODE_DAILY && game.dateLabel ? ` · ${game.dateLabel}` : '';
  const shareText = [
    `HEARSAY · ${modeName}${dayNote}`,
    grid,
    `Score ${game.score} · Grade ${grade} · ${game.correctCount} words found · best combo ×${multiplierFor(game.bestStreak)}`,
  ].join('\n');
  return {
    mode: game.mode,
    modeName,
    score: game.score,
    correct: game.correctCount,
    attempted: played.length,
    total: game.mode === MODE_BLITZ ? played.length : ROUNDS_PER_GAME,
    bestStreak: game.bestStreak,
    bestMult: multiplierFor(game.bestStreak),
    guesses: game.guesses,
    accuracy: game.guesses === 0 ? 0 : Math.round((game.correctCount / game.guesses) * 100),
    livesLeft: game.lives,
    grade,
    perfect: game.mode !== MODE_BLITZ && game.correctCount === ROUNDS_PER_GAME && game.lives > 0,
    recap: played.map(({ round, outcome }) => ({
      answer: round.answer,
      twin: round.twin,
      clue: round.clue,
      tier: round.tier,
      outcome,
      points: round.points,
    })),
    shareText,
  };
}
