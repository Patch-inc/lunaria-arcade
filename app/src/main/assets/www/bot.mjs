import { TABLE as POOL_TABLE, SNOOKER_TABLE, inSnookerD, DT, canPlace, place, strike, step, moving } from './physics.mjs';
import { legalIds, beginShot, recordEvents, settle } from './rules.mjs';

function plannerFor(TABLE) {
  const radius = TABLE.r, diameter = 2 * radius;
  const rails = [
    { axis: 'x', near: true }, { axis: 'x', near: false },
    { axis: 'y', near: true }, { axis: 'y', near: false }
  ];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const direction = (a, b) => {
    const d = distance(a, b) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  };
  const along = (a, u, amount) => ({ x: a.x + u.x * amount, y: a.y + u.y * amount });
  const interior = p => p.x >= radius && p.x <= TABLE.w - radius &&
    p.y >= radius && p.y <= TABLE.h - radius;

  function randomGenerator(seed) {
    let state = Number(seed);
    if (!Number.isFinite(state)) {
      state = 2166136261;
      for (const c of String(seed)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    }
    state = (state >>> 0) || 0x98db7315;
    return () => {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }

  function clearPath(balls, a, b, exclude1, exclude2) {
    const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
    if (length2 < .000001) return false;
    const tolerance2 = (diameter * 1.006) ** 2;
    for (const ball of balls) {
      if (ball.out || !ball.id || ball.id === exclude1 || ball.id === exclude2) continue;
      const t = clamp(((ball.x - a.x) * dx + (ball.y - a.y) * dy) / length2, 0, 1);
      const cx = ball.x - a.x - t * dx, cy = ball.y - a.y - t * dy;
      if (cx * cx + cy * cy < tolerance2) return false;
    }
    return true;
  }

  // Reflect on the ball-center contact line. The normal component at a rubber
  // cushion loses more speed than the tangential component, so a bank plays short.
  function cushionPoint(a, b, rail) {
    const axis = rail.axis, cross = axis === 'x' ? 'y' : 'x';
    const edge = rail.near ? 0 : axis === 'x' ? TABLE.w : TABLE.h;
    const wall = edge + (rail.near ? radius : -radius);
    const sign = rail.near ? 1 : -1;
    const d1 = (a[axis] - wall) * sign, d2 = (b[axis] - wall) * sign;
    if (d1 < .045 || d2 < .045) return null;
    const result = {};
    result[axis] = wall;
    result[cross] = a[cross] + (b[cross] - a[cross]) * d1 / (d1 + 1.12 * d2);
    const cross1 = cross + '1', cross2 = cross + '2';
    const playable = TABLE.cushions.some(s => s.kind === 'rail' &&
      Math.abs(s[axis + '1'] - edge) < .01 && Math.abs(s[axis + '2'] - edge) < .01 &&
      result[cross] >= Math.min(s[cross1], s[cross2]) + radius * .7 &&
      result[cross] <= Math.max(s[cross1], s[cross2]) - radius * .7);
    return playable ? result : null;
  }

  function origins(balls, cue, ghost, outgoing, inHand, level) {
    if (!inHand) return [cue];
    const candidates = [];
    const offsets = level >= 3 ? [0, .38, -.38, .7, -.7] : [0, .48, -.48];
    for (const offset of offsets) {
      const c = Math.cos(offset), s = Math.sin(offset);
      const ux = outgoing.x * c - outgoing.y * s, uy = outgoing.y * c + outgoing.x * s;
      for (const length of [.27, .14, .48]) {
        const point = { x: ghost.x - ux * length, y: ghost.y - uy * length };
        if ((TABLE !== SNOOKER_TABLE || inSnookerD(point.x, point.y)) && canPlace(balls, point.x, point.y, 0)) {
          candidates.push(point);
          break;
        }
      }
    }
    candidates.push(cue);
    return candidates;
  }

  function potRoutes(balls, match, targets, cue, level) {
    const routes = [];
    function add(target, pocket, heading, travel, kind, extraCut = 1) {
      const ghost = along(target, heading, -diameter);
      if (!interior(ghost)) return;
      let best;
      for (const from of origins(balls, cue, ghost, heading, match.ballInHand, level)) {
        const d = distance(from, ghost);
        if (d < .003) continue;
        const approach = direction(from, ghost), cut = dot(approach, heading);
        if (cut < .12 || !clearPath(balls, from, ghost, target.id)) continue;
        const effort = 1.02 + d * .39 + travel * .45 + .42 * (1 / Math.max(.18, cut * extraCut) - 1);
        const power = clamp(effort / 5.8 + (kind === 'bank' ? .045 : 0), .17, .82);
        const bonus = kind === 'combo' ? 1.0 : kind === 'bank' ? -1.05 : 0;
        const score = 3.9 * cut + .55 * extraCut - .74 * d - .86 * travel + bonus;
        if (!best || score > best.score) best = {
          from, target: target.id, pocket, kind, score,
          angle: Math.atan2(approach.y, approach.x), power, side: 0,
          top: kind === 'direct' && cut > .90 ? -.10 : 0
        };
      }
      if (best) routes.push(best);
    }
    for (const target of targets) {
      for (let i = 0; i < TABLE.pockets.length; i++) {
        const pocket = TABLE.pockets[i];
        if (clearPath(balls, target, pocket, target.id)) {
          add(target, i, direction(target, pocket), distance(target, pocket), 'direct');
        }
        if (level < 3) continue;
        for (const rail of rails) {
          const bank = cushionPoint(target, pocket, rail);
          if (!bank || !clearPath(balls, target, bank, target.id) ||
            !clearPath(balls, bank, pocket, target.id)) continue;
          add(target, i, direction(target, bank), distance(target, bank) + distance(bank, pocket), 'bank');
        }
      }
    }
    if (level === 4 && match.variant === 'nine' && targets[0]?.id !== 9) {
      const target = targets[0], nine = balls.find(b => b.id === 9 && !b.out);
      if (target && nine) for (let i = 0; i < TABLE.pockets.length; i++) {
        const pocket = TABLE.pockets[i], out = direction(nine, pocket);
        const ghostNine = along(nine, out, -diameter);
        const firstDir = direction(target, ghostNine), cut = dot(firstDir, out);
        if (!interior(ghostNine) || cut < .53 || !clearPath(balls, nine, pocket, nine.id) ||
          !clearPath(balls, target, ghostNine, target.id, nine.id)) continue;
        add(target, i, firstDir, distance(target, ghostNine) + distance(nine, pocket), 'combo', cut);
      }
    }
    return routes;
  }

  // A legal first contact can be the best available shot when the pocket routes
  // are blocked. Try thick and thin hits and one-cushion escapes.
  function escapeRoutes(balls, match, targets, cue, level) {
    const routes = [];
    for (const target of targets) {
      const axis = direction(cue, target), length = distance(cue, target);
      const offsets = level >= 3 ? [0, .55, -.55, .84, -.84] : [0];
      for (const offset of offsets) {
        const back = Math.sqrt(1 - offset * offset);
        const contact = {
          x: target.x + diameter * (-axis.x * back - axis.y * offset),
          y: target.y + diameter * (-axis.y * back + axis.x * offset)
        };
        if (!interior(contact)) continue;
        const fromList = match.ballInHand
          ? origins(balls, cue, contact, direction(contact, target), true, level) : [cue];
        for (const from of fromList) {
          if (!clearPath(balls, from, contact, target.id)) continue;
          const nearest = TABLE.pockets.reduce((best, p, i) =>
            distance(p, target) < distance(TABLE.pockets[best], target) ? i : best, 0);
          routes.push({
            from, target: target.id, pocket: target.id === 8 ? nearest : null, kind: 'contact',
            score: -3 - distance(from, contact) * .45 - Math.abs(offset) * .07,
            angle: Math.atan2(contact.y - from.y, contact.x - from.x),
            power: clamp(.39 + length * .05, .34, .56), top: 0, side: 0
          });
          break;
        }
      }
      if (level < 2) continue;
      for (const rail of rails) {
        const via = cushionPoint(cue, target, rail);
        if (!via || !clearPath(balls, cue, via) || !clearPath(balls, via, target, target.id)) continue;
        const length = distance(cue, via) + distance(via, target);
        routes.push({
          from: cue, target: target.id, pocket: null, kind: 'kick',
          score: -3.7 - length * .44, angle: Math.atan2(via.y - cue.y, via.x - cue.x),
          power: clamp(.39 + length * .065, .39, .67), top: 0, side: 0
        });
      }
    }
    return routes;
  }

  function lookAhead(balls, match) {
    const cue = balls.find(b => b.id === 0);
    if (!cue || cue.out) return -1;
    const ids = legalIds(match, balls);
    let best = -1;
    for (const target of balls) {
      if (target.out || !ids.includes(target.id)) continue;
      for (const pocket of TABLE.pockets) {
        const u = direction(target, pocket), ghost = along(target, u, -diameter);
        if (!interior(ghost)) continue;
        const cut = dot(direction(cue, ghost), u);
        if (cut < .22 || !clearPath(balls, cue, ghost, target.id) || !clearPath(balls, target, pocket, target.id)) continue;
        best = Math.max(best, cut * 1.55 - .34 * distance(cue, ghost) - .42 * distance(target, pocket));
      }
    }
    return best;
  }

  function testStroke(balls, match, route, strong) {
    const trial = balls.map(b => ({ ...b }));
    if (match.ballInHand) place(trial, 0, route.from.x, route.from.y);
    const shot = beginShot(trial, route.pocket);
    if (match.variant === 'snooker' && match.phase === 'colour') shot.nomination = route.target;
    strike(trial, route);
    // A bounded physical trial per candidate. All shots use the same public
    // stroke parameters, fixed simulation step, cushions and rules as the player.
    const frames = Math.ceil((strong ? 4.6 : 3.2) / DT);
    for (let n = 0; n < frames; n++) {
      recordEvents(shot, step(trial, DT));
      if (n % 12 === 11 && !moving(trial)) break;
    }
    const next = settle(match, trial, shot);
    if (next.winner !== null) return (next.winner === match.turn ? 180 : -180) + route.score * .12;
    if (next.lastFoul || next.ballInHand) return -43 + (next.lastFoul === 'foulScratch' ? -6 : 0) + route.score * .15;
    const potCount = shot.pots.filter(p => p.id).length;
    if (next.turn === match.turn) return 25 + Math.min(potCount, 3) + lookAhead(trial, next) * 2.3 + route.score * .19;
    return -1 - lookAhead(trial, next) * 1.6 + route.score * .10;
  }

  function tunedRoute(balls, match, sorted, strong) {
    // Include distinct pot routes before spending trials on alternate strokes.
    const candidates = sorted.slice(0, strong ? 6 : 3);
    if (strong) {
      for (const kind of ['combo', 'direct', 'bank', 'contact', 'kick']) {
        const route = sorted.find(p => p.kind === kind);
        if (route && !candidates.includes(route)) candidates.push(route);
      }
    }
    let best = candidates[0], bestScore = -Infinity;
    const consider = route => {
      const score = testStroke(balls, match, route, strong);
      if (score > bestScore) { bestScore = score; best = route; }
    };
    for (const route of candidates) consider(route);
    if (strong && bestScore < 175) {
      const base = best;
      // Test throw compensation in either direction, then vary pace/follow to
      // improve position or reach a distant rail on a safety.
      for (const offset of [-.0042, .0042]) consider({ ...base, angle: base.angle + offset });
      for (const [pace, top] of [[.86, -.35], [1.17, .24]]) {
        consider({ ...base, power: clamp(base.power * pace, .13, .96), top });
      }
    }
    return best;
  }

  return function plan(balls, match, level, seed) {
    const difficulty = clamp(Math.round(Number(level) || 1), 1, 4);
    const rng = randomGenerator(seed);
    const cue = balls.find(b => b.id === 0);
    const ids = legalIds(match, balls);
    const targets = balls.filter(b => !b.out && ids.includes(b.id));
    if (!cue || !targets.length) return { angle: 0, power: 0, side: 0, top: 0, calledPocket: null };
    if (match.breakShot && match.variant !== 'snooker') {
      const head = targets.reduce((a, b) => a.x < b.x ? a : b);
      const spread = (match.variant === 'eight' ? [.0068, .0045, .0022, .001] : [.012, .007, .0028, .001])[difficulty - 1];
      const power = match.variant === 'eight' ? [.96, .97, .98, .99] : [.81, .88, .94, .98];
      return {
        angle: Math.atan2(head.y - cue.y, head.x - cue.x) + (rng() - .5) * 2 * spread,
        power: power[difficulty - 1], side: 0, top: -.08, calledPocket: null
      };
    }
    const options = potRoutes(balls, match, targets, cue, difficulty);
    options.push(...escapeRoutes(balls, match, targets, cue, difficulty));
    options.sort((a, b) => b.score - a.score);
    if (!options.length) {
      const target = targets.reduce((a, b) => distance(cue, a) < distance(cue, b) ? a : b);
      options.push({
        from: cue, target: target.id, pocket: null, kind: 'contact', score: -8,
        angle: Math.atan2(target.y - cue.y, target.x - cue.x), power: .45, side: 0, top: 0
      });
    }
    let choice;
    if (difficulty >= 3) choice = tunedRoute(balls, match, options, difficulty === 4);
    else {
      const pool = options.filter(p => p.score > options[0].score - (difficulty === 1 ? 1.25 : .46));
      choice = pool[Math.floor(rng() * Math.min(pool.length, difficulty === 1 ? 4 : 2))];
    }
    const spread = [.057, .023, .0055, .00065][difficulty - 1];
    const pace = [.14, .07, .022, .004][difficulty - 1];
    const result = {
      angle: choice.angle + (rng() + rng() - 1) * spread,
      power: clamp(choice.power * (1 + (rng() * 2 - 1) * pace), .12, 1),
      side: choice.side, top: choice.top,
      calledPocket: match.variant === 'eight' && choice.target === 8 ? choice.pocket : null
    };
    if (match.variant === 'snooker' && match.phase === 'colour') result.nomination = choice.target;
    if (match.ballInHand) result.cuePos = { x: choice.from.x, y: choice.from.y };
    return result;
  };
}

const poolPlanner=plannerFor(POOL_TABLE), snookerPlanner=plannerFor(SNOOKER_TABLE);
export function planShot(balls, match, level=2, seed=match.seed) {
  return (match.variant === 'snooker' ? snookerPlanner : poolPlanner)(balls,match,level,seed);
}
