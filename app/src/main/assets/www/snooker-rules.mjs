import { respotSnooker, placeSnookerCue } from './physics.mjs';

// One club frame. WPBSA snooker §§2.1, 3.3–7, 3.10–11. The incoming player
// accepts the position after a foul; free-ball and referee miss/replay rulings
// are outside this mode. A seeded draw selects the first striker on a tied black.
const REDS = 'reds', CHOICE = 'colour', CLEARANCE = 'clearance', TIE = 'tieBlack';
const BLACK = 21;
const isRed = id => Number.isInteger(id) && id >= 1 && id <= 15;
const isColour = id => Number.isInteger(id) && id >= 16 && id <= BLACK;
const points = id => isRed(id) ? 1 : isColour(id) ? id - 14 : 0;
const activeIds = balls => balls.filter(b => !b.out && points(b.id)).map(b => b.id);

export function createSnooker(seed = 1) {
  return {
    variant: 'snooker', seed, turn: 0, groups: [null, null],
    breakShot: true, ballInHand: true, winner: null, shots: 0,
    phase: REDS, nominated: null, scores: [0, 0], currentBreak: 0, bestBreaks: [0, 0],
    lastReason: 'breakReady', lastFoul: null, lastPoints: 0, lastPenalty: 0,
    lastScorer: null, spotted: null, spottedIds: []
  };
}

function targets(phase, ids, nomination) {
  if (phase === REDS) {
    const reds = ids.filter(isRed);
    if (reds.length) return reds;
    phase = CLEARANCE;
  }
  if (phase === TIE) return ids.includes(BLACK) ? [BLACK] : [];
  const colours = ids.filter(isColour).sort((a, b) => a - b);
  if (phase !== CHOICE) return colours.slice(0, 1);
  if (nomination == null) return colours;
  return colours.includes(nomination) ? [nomination] : [];
}

export function snookerTargets(match, balls) {
  return match.winner == null ? targets(match.phase, activeIds(balls), match.nominated) : [];
}

function firstOnTiedBlack(seed) {
  let hash = 2166136261;
  for (const ch of String(seed) + '/black') hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return hash >>> 31;
}

function spotColours(next, balls, ids) {
  const order = ids.filter(isColour).sort((a, b) => b - a);
  for (let i = 0; i < order.length; i++) {
    // Lower colours still awaiting spotting retain their own unoccupied spots.
    respotSnooker(balls, order[i], order.slice(i + 1));
  }
  next.spottedIds = order;
  next.spotted = order[0] ?? null;
}

function finish(next, winner) {
  next.turn = winner;
  next.winner = winner;
  next.ballInHand = false;
  next.lastReason = 'snWin';
  return next;
}

export function settleSnooker(match, balls, shot) {
  if (match.winner != null) return match;
  const shooter = match.turn, other = 1 - shooter;
  const potted = [...new Set((shot.pots ?? []).map(p => p.id).filter(id => points(id)))];
  const live = activeIds(balls);
  const start = shot.startIds ?? [...new Set([...live, ...potted])];
  const phase = match.phase === REDS && !start.some(isRed) ? CLEARANCE : match.phase;
  const nomination = shot.nomination ?? match.nominated;
  const legal = targets(phase, start, nomination);
  const missingNomination = phase === CHOICE && (!isColour(nomination) || !start.includes(nomination));
  const onValue = phase === REDS ? 1 : points(legal[0]);
  const firstWrong = !legal.includes(shot.first);
  const illegalPots = potted.filter(id => !legal.includes(id));
  const scratch = (shot.pots ?? []).some(p => p.id === 0) || balls.some(b => b.id === 0 && b.out);
  let foul = null;
  if (missingNomination) foul = 'snFoulNomination';
  else if (scratch) foul = 'foulScratch';
  else if (firstWrong) foul = 'foulFirst';
  else if (illegalPots.length) foul = 'snFoulPot';

  const next = {
    ...match, groups: [...match.groups], scores: [...match.scores], bestBreaks: [...(match.bestBreaks ?? [0, 0])],
    currentBreak: match.currentBreak ?? 0, nominated: null, shots: match.shots + 1, breakShot: false, ballInHand: false,
    lastFoul: foul, lastPoints: 0, lastPenalty: 0, lastScorer: null, lastReason: 'changeTurn',
    spotted: null, spottedIds: []
  };
  const redsLeft = start.some(id => isRed(id) && !potted.includes(id));
  if (foul) {
    const penalty = missingNomination ? 7 : Math.max(4, onValue,
      firstWrong ? points(shot.first) : 0, ...illegalPots.map(points));
    next.scores[other] += penalty;
    next.lastPoints = next.lastPenalty = penalty;
    next.lastScorer = next.turn = other;
    next.currentBreak = 0;
    next.lastReason = 'snFoul';
  } else if (potted.length) {
    const score = potted.reduce((sum, id) => sum + points(id), 0);
    next.scores[shooter] += score;
    next.currentBreak += score;
    next.bestBreaks[shooter] = Math.max(next.currentBreak, next.bestBreaks[shooter]);
    next.lastPoints = score;
    next.lastScorer = shooter;
    next.lastReason = 'snScore';
  } else {
    next.turn = other;
    next.currentBreak = 0;
  }

  const finalBlack = phase === TIE || (phase === CLEARANCE && start.length === 1 && start[0] === BLACK);
  if (finalBlack && (foul || potted.includes(BLACK))) {
    if (next.scores[0] !== next.scores[1]) return finish(next, next.scores[0] > next.scores[1] ? 0 : 1);
    const cue = balls.find(b => b.id === 0);
    if (cue) cue.out = true; // Evacuate the cue before placing the black on its spot.
    spotColours(next, balls, [BLACK]);
    placeSnookerCue(balls);
    next.phase = TIE;
    next.turn = firstOnTiedBlack(match.seed);
    next.currentBreak = 0;
    next.ballInHand = true;
    next.lastReason = 'snTieBlack';
    return next;
  }

  if (foul || phase === CHOICE) spotColours(next, balls, potted);
  if (scratch) {
    placeSnookerCue(balls);
    next.ballInHand = true;
  }
  if (phase === TIE) next.phase = TIE;
  else if (!foul && phase === REDS && potted.length) next.phase = CHOICE;
  else next.phase = redsLeft ? REDS : CLEARANCE;

  // §2.1(c): if the non-striker already leads by more than seven with only
  // black left, the frame is awarded. A leading striker may complete the break.
  const left = activeIds(balls);
  if (next.phase === CLEARANCE && left.length === 1 && left[0] === BLACK &&
    next.scores[1 - next.turn] > next.scores[next.turn] + 7) return finish(next, 1 - next.turn);
  return next;
}
