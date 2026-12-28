import { createSnooker, snookerTargets, settleSnooker } from './snooker-rules.mjs';
import { TABLE, canPlace, place } from './physics.mjs';

// Club rules. The reference for the underlying disciplines is WPA Rules of Play,
// §§4–5. Only the 8 requires a called pocket; all fouls give ball in hand.
// The 8 on the break is spotted. No push-out, three-ball break or three-foul loss.
export function newMatch(variant = 'eight', seed = 1) {
  if (variant === 'snooker') return createSnooker(seed);
  return {
    variant: variant === 'nine' ? 'nine' : 'eight',
    seed, turn: 0, groups: [null, null], breakShot: true, ballInHand: false,
    winner: null, shots: 0, lastReason: 'breakReady', lastFoul: null, spotted: null
  };
}

function groupOf(id) {
  if (id > 0 && id < 8) return 'solids';
  if (id > 8 && id <= 15) return 'stripes';
  return null;
}

function targetsAtStart(match, ids) {
  if (match.winner !== null || !ids.length) return [];
  if (match.variant === 'nine') return [Math.min(...ids)];
  if (match.breakShot) return ids.slice();
  const group = match.groups[match.turn];
  if (group) {
    const own = ids.filter(id => groupOf(id) === group);
    return own.length ? own : ids.filter(id => id === 8);
  }
  // WPA §4.4 allows claiming an already-empty group while the table is open.
  const solids = ids.some(id => groupOf(id) === 'solids');
  const stripes = ids.some(id => groupOf(id) === 'stripes');
  return solids && stripes ? ids.filter(id => id !== 8) : ids.slice();
}

export function legalIds(match, balls) {
  if (match.variant === 'snooker') return snookerTargets(match,balls);
  return targetsAtStart(match, balls.filter(b => b.id && !b.out).map(b => b.id));
}

export function beginShot(balls, calledPocket = null) {
  return {
    first: null, pots: [], railAfter: false, breakRails: [],
    startIds: balls.filter(b => b.id && !b.out).map(b => b.id),
    calledPocket: Number.isInteger(calledPocket) && calledPocket >= 0 && calledPocket < 6
      ? calledPocket : null
  };
}

export function recordEvents(shot, events) {
  for (const event of events) {
    if (event.type === 'hit' && shot.first == null) {
      if (event.a === 0 && event.b > 0) shot.first = event.b;
      if (event.b === 0 && event.a > 0) shot.first = event.a;
    } else if (event.type === 'rail' && shot.first != null) {
      shot.railAfter = true;
      if (event.id > 0 && !shot.breakRails.includes(event.id)) shot.breakRails.push(event.id);
    } else if (event.type === 'pot' && !shot.pots.some(p => p.id === event.id)) {
      shot.pots.push({ id: event.id, pocket: event.pocket });
    }
  }
  return shot;
}

// Prefer the foot spot for the object ball, then the long string toward the foot
// cushion, as in WPA §1.5. A scratch resets the cue to a playable in-hand spot.
function spotBall(balls, id) {
  const x0 = TABLE.w * (id === 0 ? .25 : .75);
  const y0 = TABLE.h * .5;
  const attempt = (x, y) => {
    if (!canPlace(balls, x, y, id)) return false;
    place(balls, id, x, y);
    return true;
  };
  if (attempt(x0, y0)) return;
  const step = TABLE.r * .10;
  for (let x = x0 + step; x < TABLE.w - TABLE.r; x += step) if (attempt(x, y0)) return;
  for (let x = x0 - step; x > TABLE.r; x -= step) if (attempt(x, y0)) return;
  for (let y = 2 * TABLE.r; y < TABLE.h - TABLE.r; y += 2 * TABLE.r) {
    for (let x = 2 * TABLE.r; x < TABLE.w - TABLE.r; x += 2 * TABLE.r) {
      if (attempt(x, y)) return;
    }
  }
}

export function settle(match, balls, shot) {
  if (match.variant === 'snooker') return settleSnooker(match,balls,shot);
  if (match.winner !== null) return match;
  const shooter = match.turn, opponent = 1 - shooter;
  const next = {
    ...match, groups: [...match.groups], breakShot: false, ballInHand: false,
    shots: match.shots + 1, lastFoul: null, spotted: null
  };
  const pots = shot.pots || [];
  const objectPots = pots.filter(p => p.id > 0);
  const startIds = shot.startIds ?? [...new Set([
    ...balls.filter(b => b.id && !b.out).map(b => b.id), ...objectPots.map(p => p.id)
  ])];
  const legal = targetsAtStart(match, startIds);
  const breakRails = new Set((shot.breakRails || []).filter(id => id > 0));
  let foul = null;
  if (pots.some(p => p.id === 0) || balls.some(b => b.id === 0 && b.out)) foul = 'foulScratch';
  else if (!legal.includes(shot.first)) foul = 'foulFirst';
  else if (match.breakShot && !objectPots.length && breakRails.size < 4) foul = 'foulBreak';
  else if (!match.breakShot && !objectPots.length && !shot.railAfter) foul = 'foulRail';
  next.lastFoul = foul;

  const win = (player, reason) => ({ ...next, turn: player, winner: player, lastReason: reason });
  const eight = objectPots.find(p => p.id === 8);
  const nine = objectPots.some(p => p.id === 9);
  if (match.variant === 'eight' && eight) {
    if (match.breakShot) {
      spotBall(balls, 8);
      next.spotted = 8;
    } else {
      if (!legal.includes(8)) return win(opponent, 'loseEightEarly');
      if (foul || shot.first !== 8) return win(opponent, 'loseEightFoul');
      if (shot.calledPocket == null || shot.calledPocket !== eight.pocket) return win(opponent, 'loseEightPocket');
      return win(shooter, 'winEight');
    }
  }
  if (match.variant === 'nine' && nine) {
    if (!foul) return win(shooter, 'winNine');
    spotBall(balls, 9);
    next.spotted = 9;
  }

  if (foul) {
    if (foul === 'foulScratch') spotBall(balls, 0);
    return { ...next, turn: opponent, ballInHand: true, lastReason: foul };
  }

  if (match.variant === 'eight' && !match.breakShot) {
    const group = match.groups[shooter];
    if (!group) {
      const choice = objectPots.map(p => groupOf(p.id)).find(Boolean);
      if (choice) {
        next.groups[shooter] = choice;
        next.groups[opponent] = choice === 'solids' ? 'stripes' : 'solids';
        return { ...next, lastReason: 'groupsAssigned' };
      }
    } else if (objectPots.some(p => groupOf(p.id) === group)) {
      return { ...next, lastReason: 'keepTurn' };
    }
  } else if (objectPots.length) {
    return { ...next, lastReason: 'keepTurn' };
  }
  return { ...next, turn: opponent, lastReason: 'changeTurn' };
}
