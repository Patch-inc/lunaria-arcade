// SI units: metres, seconds and radians. x points right, y down on the screen.
// Table geometry: WPA Recommended Equipment Specifications, sections 5, 9, 16.
// Friction and restitution: David Alciatore, "Pool Physics Property Constants".
const W = 2.54, H = 1.27, R = 0.028575, D = 2 * R;
export const DT = 1 / 240;
export const PHYSICS = Object.freeze({
  gravity: 9.81, sliding: 0.2, rolling: 0.016, spinDrag: 10,
  ballRestitution: 0.95, ballFriction: 0.055, cushionRestitution: 0.82,
  cushionFriction: 0.16, maxShotSpeed: 7.2
});
const slideDrag = PHYSICS.sliding * PHYSICS.gravity;
const rollDrag = PHYSICS.rolling * PHYSICS.gravity;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const cornerMouth = 0.116, sideMouth = 0.129;
const cornerGap = cornerMouth / Math.SQRT2, sideGap = sideMouth / 2;
const cornerJaw = 0.067, sideJaw = 0.055;
const rad = Math.PI / 180;
const segments = [];
function cushionSegment(x1, y1, x2, y2, kind, radius) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  return Object.freeze({x1, y1, x2, y2, kind, length,
    ux: (x2 - x1) / length, uy: (y2 - y1) / length,
    minX: Math.min(x1, x2) - radius, maxX: Math.max(x1, x2) + radius,
    minY: Math.min(y1, y2) - radius, maxY: Math.max(y1, y2) + radius});
}
function segment(x1, y1, x2, y2, kind) {
  segments.push(cushionSegment(x1, y1, x2, y2, kind, R));
}
for (const right of [false, true]) {
  const x = v => right ? W - v : v;
  segment(x(0), cornerGap, x(0), H - cornerGap, 'rail');
  for (const bottom of [false, true]) {
    const y = v => bottom ? H - v : v;
    const cx = cornerJaw * Math.cos(38 * rad), cy = cornerJaw * Math.sin(38 * rad);
    segment(x(cornerGap), y(0), x(W / 2 - sideGap), y(0), 'rail');
    segment(x(cornerGap), y(0), x(cornerGap - cx), y(-cy), 'jaw');
    segment(x(0), y(cornerGap), x(-cy), y(cornerGap - cx), 'jaw');
    segment(x(W / 2 - sideGap), y(0),
      x(W / 2 - sideGap + sideJaw * Math.sin(14 * rad)), y(-sideJaw * Math.cos(14 * rad)), 'jaw');
  }
}
function corner(right, bottom) {
  const x = v => right ? W - v : v, y = v => bottom ? H - v : v;
  return Object.freeze({x: x(-0.016), y: y(-0.016), r: 0.045,
    mouthX: x(cornerGap / 2), mouthY: y(cornerGap / 2), mouthWidth: cornerMouth});
}
function side(bottom) {
  return Object.freeze({x: W / 2, y: bottom ? H + 0.044 : -0.044,
    r: 0.039, mouthX: W / 2, mouthY: bottom ? H : 0, mouthWidth: sideMouth});
}
export const TABLE = Object.freeze({w: W, h: H, r: R, cushions: Object.freeze(segments),
  pockets: Object.freeze([corner(false, false), side(false), corner(true, false),
    corner(true, true), side(true), corner(false, true)])});

// WPBSA Rules of Snooker, section 1. Baulk is on the left, the Top Cushion
// on the right. Jaw profiles approximate rounded snooker pocket facings.
function buildSnookerTable() {
  const w = 3.569, h = 1.778, r = 0.02625, baulkX = 0.737, dRadius = 0.292;
  const mid = h / 2, longMid = w / 2, segments = [];
  const add = (a, b, kind) => segments.push(cushionSegment(a.x, a.y, b.x, b.y, kind, r));
  function jaw(start, control, end) {
    // Rounded nose with horizontal or vertical tangent at the straight cushion.
    let before = start;
    for (let k = 1; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      const point = {x: u*u*start.x + 2*t*u*control.x + t*t*end.x,
        y: u*u*start.y + 2*t*u*control.y + t*t*end.y};
      add(before, point, 'jaw');
      before = point;
    }
  }
  for (const right of [false, true]) {
    const x = distance => right ? w - distance : distance;
    add({x: x(0), y: .090}, {x: x(0), y: h - .090}, 'rail');
    for (const bottom of [false, true]) {
      const point = (dx, dy) => ({x: x(dx), y: bottom ? h - dy : dy});
      add(point(.090, 0), point(longMid - .077, 0), 'rail');
      jaw(point(.090, 0), point(.040, 0), point(.020, -.052));
      jaw(point(0, .090), point(0, .040), point(-.052, .020));
      jaw(point(longMid - .077, 0), point(longMid - .040, 0), point(longMid - .044, -.052));
    }
  }
  const corner = (right, bottom) => Object.freeze({
    x: right ? w + .020 : -.020, y: bottom ? h + .020 : -.020, r: .035,
    mouthX: right ? w - .023 : .023, mouthY: bottom ? h - .023 : .023, mouthWidth: .086
  });
  const side = bottom => Object.freeze({x: longMid, y: bottom ? h + .042 : -.042, r: .035,
    mouthX: longMid, mouthY: bottom ? h : 0, mouthWidth: .089});
  const spots = Object.freeze({
    16: Object.freeze({x: baulkX, y: mid + dRadius}),
    17: Object.freeze({x: baulkX, y: mid - dRadius}),
    18: Object.freeze({x: baulkX, y: mid}),
    19: Object.freeze({x: longMid, y: mid}),
    20: Object.freeze({x: 3 * w / 4, y: mid}),
    21: Object.freeze({x: w - .324, y: mid})
  });
  return Object.freeze({w, h, r, baulkX, dRadius, spots, cushions: Object.freeze(segments),
    pockets: Object.freeze([corner(false, false), side(false), corner(true, false),
      corner(true, true), side(true), corner(false, true)])});
}
export const SNOOKER_TABLE = buildSnookerTable();

function tableFor(balls) {
  // Potted balls retain their slot, including on network/JSON round trips.
  return balls.length === 22 ? SNOOKER_TABLE : TABLE;
}
export function inSnookerD(x, y) {
  const {baulkX, dRadius, h} = SNOOKER_TABLE;
  const dx = x - baulkX, dy = y - h / 2;
  return Number.isFinite(x) && Number.isFinite(y) && dx <= 1e-12 &&
    dx * dx + dy * dy <= dRadius * dRadius + 1e-12;
}
function defaultSnookerCue() {
  return {x: SNOOKER_TABLE.baulkX - .086, y: SNOOKER_TABLE.h / 2 - .137};
}
function snookerRack(random) {
  const {r, h, spots} = SNOOKER_TABLE;
  const cue = defaultSnookerCue(), balls = [makeBall(0, cue.x, cue.y)];
  // The reds are interchangeable. Shuffling their internal IDs keeps a seeded
  // match reproducible and the physical arrangement the same for both players.
  const reds = shuffled(Array.from({length: 15}, (_, i) => i + 1), random);
  const spacing = 2 * r + .000005, dx = spacing * Math.sqrt(3) / 2;
  // A 0.10 mm gap separates the apex red from the pink ball.
  const apex = spots[20].x + 2 * r + .0001;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = reds.pop();
      balls[id] = makeBall(id, apex + row * dx, h / 2 + (col - row / 2) * spacing);
    }
  }
  for (let id = 16; id <= 21; id++) balls[id] = makeBall(id, spots[id].x, spots[id].y);
  return balls;
}

function shuffled(values, random) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
function makeBall(id, x, y) {
  return {id, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, out: false};
}
export function rack(variant = 'nine', seed = 123) {
  let state = seed >>> 0;
  const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  if (variant === 'snooker') return snookerRack(random);
  const eight = variant === 'eight';
  const rows = eight ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 1];
  const slots = new Array(eight ? 15 : 9).fill(0);
  let free;
  if (eight) {
    const solid = 1 + Math.floor(random() * 7), stripe = 9 + Math.floor(random() * 7);
    [slots[10], slots[14]] = random() < 0.5 ? [solid, stripe] : [stripe, solid];
    slots[4] = 8;
    free = Array.from({length: 15}, (_, i) => i + 1).filter(v => v !== 8 && v !== solid && v !== stripe);
  } else {
    slots[0] = 1;
    slots[4] = 9;
    free = [2, 3, 4, 5, 6, 7, 8];
  }
  shuffled(free, random);
  const spacing = D + 0.000005;
  const dx = spacing * Math.sqrt(3) / 2;
  const apex = W * 0.75 - (eight ? 0 : 2 * dx);
  const balls = [makeBall(0, W * 0.25, H / 2)];
  let slot = 0;
  for (let row = 0; row < rows.length; row++) {
    for (let j = 0; j < rows[row]; j++) {
      const id = slots[slot++] || free.pop();
      balls[id] = makeBall(id, apex + row * dx, H / 2 + (j - (rows[row] - 1) / 2) * spacing);
    }
  }
  return balls;
}
function clearMotion(b) {
  b.vx = b.vy = b.wx = b.wy = b.wz = 0;
}
export function canPlace(balls, x, y, id = 0) {
  const table = tableFor(balls), {w: W, h: H, r: R} = table, D = 2 * R;
  if (table === SNOOKER_TABLE && id === 0 && !inSnookerD(x, y)) return false;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < R || x > W - R || y < R || y > H - R) return false;
  const gap = table === SNOOKER_TABLE && id === 0 ? D + 1e-8 : D - 1e-9;
  for (const b of balls) {
    if (!b.out && b.id !== id && (b.x - x) ** 2 + (b.y - y) ** 2 < gap ** 2) return false;
  }
  return true;
}
export function place(balls, id, x, y) {
  const b = balls.find(v => v.id === id);
  if (!b || !canPlace(balls, x, y, id)) return false;
  clearMotion(b);
  b.x = x;
  b.y = y;
  b.out = false;
  return true;
}
// WPBSA 3.7(e–i). Call in descending value when several occupied colours
// need replacing. A spotted colour must be clear of every other ball.
export function respotSnooker(balls, id, pending = []) {
  if (tableFor(balls) !== SNOOKER_TABLE || !Number.isInteger(id) || id < 16 || id > 21) return false;
  const {r, w, spots} = SNOOKER_TABLE, own = spots[id], clearance = 2 * r + 1e-6;
  const blockers = balls.filter(b => !b.out && b.id !== id);
  const clear = pos => blockers.every(b => (b.x - pos.x) ** 2 + (b.y - pos.y) ** 2 >= clearance ** 2);
  // Reserve every available own spot of another colour still awaiting a
  // respot. A displaced higher-value ball cannot use one of these spots.
  for (const other of pending || []) {
    if (other !== id && Number.isInteger(other) && other >= 16 && other <= 21 && clear(spots[other])) {
      blockers.push(spots[other]);
    }
  }
  if (clear(own)) return place(balls, id, own.x, own.y);
  for (let other = 21; other >= 16; other--) {
    if (other !== id && clear(spots[other])) return place(balls, id, spots[other].x, spots[other].y);
  }
  // Intersect each ball's exclusion disk with the longitudinal line through
  // the spot. This gives the first legal centre to micrometre clearance,
  // including small gaps between balls that a stepped search would skip.
  const intervals = [];
  for (const b of blockers) {
    const dy = b.y - own.y;
    if (Math.abs(dy) >= clearance) continue;
    const extent = Math.sqrt(clearance ** 2 - dy ** 2);
    intervals.push([b.x - extent, b.x + extent]);
  }
  function firstAvailable(direction) {
    intervals.sort((a, b) => direction > 0 ? a[0] - b[0] : b[1] - a[1]);
    let x = own.x;
    for (const [lo, hi] of intervals) {
      if (x >= lo && x <= hi) x = direction > 0 ? hi + 1e-9 : lo - 1e-9;
    }
    return x >= r && x <= w - r && place(balls, id, x, own.y);
  }
  if (firstAvailable(1)) return true;
  return (id === 20 || id === 21) && firstAvailable(-1);
}
function intersections(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  if (dist <= 1e-12 || dist > a.r + b.r || dist < Math.abs(a.r - b.r)) return [];
  const along = (a.r*a.r - b.r*b.r + dist*dist) / (2*dist);
  const offset = Math.sqrt(Math.max(0, a.r*a.r - along*along));
  const ux = dx / dist, uy = dy / dist, x = a.x + along*ux, y = a.y + along*uy;
  return [{x: x - offset*uy, y: y + offset*ux}, {x: x + offset*uy, y: y - offset*ux}];
}
export function placeSnookerCue(balls) {
  if (tableFor(balls) !== SNOOKER_TABLE) return false;
  const {baulkX, dRadius, h, r} = SNOOKER_TABLE;
  const mid = h / 2, preferred = defaultSnookerCue();
  const tryAt = p => place(balls, 0, p.x, p.y);
  const anchors = [preferred, {x: preferred.x, y: h - preferred.y}, {x: baulkX - dRadius / 2, y: mid},
    {x: baulkX, y: mid}, {x: baulkX - dRadius, y: mid}, {x: baulkX, y: mid - dRadius},
    {x: baulkX, y: mid + dRadius}];
  if (anchors.some(tryAt)) return true;
  // The remaining feasible patches are bounded by the D, its straight line
  // and the centres excluded by object balls. Test their actual intersections.
  const obstacles = balls.filter(b => !b.out && b.id !== 0 &&
    Math.hypot(b.x - baulkX, b.y - mid) <= dRadius + 2 * r + .000002)
    .map(b => ({x:b.x, y:b.y, r:2*r + .000002}));
  const arc = {x: baulkX, y: mid, r: dRadius};
  for (let i = 0; i < obstacles.length; i++) {
    const a = obstacles[i], dx = baulkX - a.x;
    if (Math.abs(dx) <= a.r) {
      const dy = Math.sqrt(a.r*a.r - dx*dx);
      if (tryAt({x:baulkX,y:a.y-dy}) || tryAt({x:baulkX,y:a.y+dy})) return true;
    }
    if (intersections(a, arc).some(tryAt)) return true;
    for (let j = i + 1; j < obstacles.length; j++) {
      if (intersections(a, obstacles[j]).some(tryAt)) return true;
    }
  }
  return false;
}

function hasMotion(b) {
  return !b.out && (b.vx !== 0 || b.vy !== 0 || b.wx !== 0 || b.wy !== 0);
}
export function moving(balls) {
  // An isolated vertical-axis spin does not move the centre or delay the next shot.
  return balls.some(hasMotion);
}
// Each immutable geometry closes over its own dimensions. Pool and snooker
// simulations can advance interleaved, even when a bot forecasts other shots.
function createEngine(table) {
  const {w: W, h: H, r: R} = table, D = 2 * R;
  const spinPerImpulse = 2.5 / R; // I = (2/5) m R²
  function strike(balls, {angle = 0, power = 0.5, side = 0, top = 0} = {}) {
    const b = balls.find(v => v.id === 0);
    if (!b || b.out || moving(balls) || ![angle, power, side, top].every(Number.isFinite)) return false;
    power = clamp(power, 0, 1);
    if (power === 0) return false;
    side = clamp(side, -1, 1);
    top = clamp(top, -1, 1);
    const faceRadius = Math.max(1, Math.hypot(side, top));
    // Limit the contact point to 0.49 R, inside a practical miscue limit.
    const offsetSide = 0.49 * side / faceRadius, offsetTop = 0.49 * top / faceRadius;
    const speed = PHYSICS.maxShotSpeed * power * (0.70 + 0.30 * power);
    b.vx = speed * Math.cos(angle);
    b.vy = speed * Math.sin(angle);
    b.wx = -spinPerImpulse * offsetTop * b.vy;
    b.wy = spinPerImpulse * offsetTop * b.vx;
    b.wz = -spinPerImpulse * offsetSide * speed;
    return true;
  }

  function cloth(b, dt) {
    if (b.wz !== 0) {
      const loss = PHYSICS.spinDrag * dt;
      b.wz = Math.abs(b.wz) <= loss ? 0 : b.wz - Math.sign(b.wz) * loss;
    }
    if (!hasMotion(b)) return;
    const slipX = b.vx - R * b.wy, slipY = b.vy + R * b.wx;
    const slip = Math.hypot(slipX, slipY);
    if (slip > 1e-10) {
      const slidingTime = slip / (3.5 * slideDrag);
      const impulse = -slideDrag * Math.min(slidingTime, dt) / slip;
      const jx = slipX * impulse, jy = slipY * impulse;
      b.vx += jx;
      b.vy += jy;
      b.wx += spinPerImpulse * jy;
      b.wy -= spinPerImpulse * jx;
      if (slidingTime >= dt) return;
      dt -= slidingTime;
    }
    // Once there is no slip, rolling resistance reduces velocity and spin together.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed <= rollDrag * dt + 1e-8) {
      b.vx = b.vy = b.wx = b.wy = 0;
    } else {
      const remaining = 1 - rollDrag * dt / speed;
      b.vx *= remaining;
      b.vy *= remaining;
      b.wx = -b.vy / R;
      b.wy = b.vx / R;
    }
  }

  // First entry into a circle swept over 'limit'. The stable root remains accurate
  // for balls that begin almost exactly in contact. Coordinates are relative.
  function circleTime(dx, dy, vx, vy, radius, limit) {
    if (Math.abs(dx) > radius + Math.abs(vx) * limit || Math.abs(dy) > radius + Math.abs(vy) * limit) return Infinity;
    const inward = -(dx * vx + dy * vy);
    if (inward <= 1e-11) return Infinity;
    const gap = dx * dx + dy * dy - radius * radius;
    if (gap <= 0) return 0;
    const speed2 = vx * vx + vy * vy;
    const discriminant = inward * inward - speed2 * gap;
    if (discriminant <= 0) return Infinity;
    const t = gap / (inward + Math.sqrt(discriminant));
    return t <= limit ? t : Infinity;
  }
  function cushionTime(b, s, limit) {
    const travelX = b.vx * limit, travelY = b.vy * limit;
    if (b.x + Math.max(0, travelX) < s.minX || b.x + Math.min(0, travelX) > s.maxX ||
        b.y + Math.max(0, travelY) < s.minY || b.y + Math.min(0, travelY) > s.maxY) return Infinity;
    const dx = b.x - s.x1, dy = b.y - s.y1;
    const dist = -dx * s.uy + dy * s.ux, approach = -b.vx * s.uy + b.vy * s.ux;
    if (dist * approach < -1e-11) {
      const t = Math.max(0, (Math.sign(dist) * R - dist) / approach);
      if (t <= limit) {
        const along = (dx + b.vx * t) * s.ux + (dy + b.vy * t) * s.uy;
        if (along >= 0 && along <= s.length) return t;
      }
    }
    return Math.min(circleTime(dx, dy, b.vx, b.vy, R, limit),
      circleTime(b.x - s.x2, b.y - s.y2, b.vx, b.vy, R, limit));
  }

  function bouncePair(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-12) return 0;
    const nx = dx / length, ny = dy / length;
    const dvx = b.vx - a.vx, dvy = b.vy - a.vy;
    const inward = -(dvx * nx + dvy * ny);
    if (inward <= 0) return 0;
    const jn = (1 + PHYSICS.ballRestitution) * inward / 2;
    const slip = -dvx * ny + dvy * nx - R * (a.wz + b.wz);
    // Two translational and two rotational effective masses give the factor seven.
    const jt = clamp(-slip / 7, -PHYSICS.ballFriction * jn, PHYSICS.ballFriction * jn);
    const jx = jn * nx - jt * ny, jy = jn * ny + jt * nx;
    a.vx -= jx;
    a.vy -= jy;
    b.vx += jx;
    b.vy += jy;
    a.wz -= spinPerImpulse * jt;
    b.wz -= spinPerImpulse * jt;
    const correct = Math.max(0, D - length + 1e-9) / 2;
    a.x -= correct * nx; a.y -= correct * ny;
    b.x += correct * nx; b.y += correct * ny;
    return inward;
  }
  function bounceCushion(b, s) {
    const along = clamp((b.x - s.x1) * s.ux + (b.y - s.y1) * s.uy, 0, s.length);
    const dx = b.x - s.x1 - along * s.ux, dy = b.y - s.y1 - along * s.uy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-12) return 0;
    const nx = dx / dist, ny = dy / dist, inward = -(b.vx * nx + b.vy * ny);
    if (inward <= 0) return 0;
    const jn = (1 + PHYSICS.cushionRestitution) * inward;
    const slip = -b.vx * ny + b.vy * nx - R * b.wz;
    const jt = clamp(-slip / 3.5, -PHYSICS.cushionFriction * jn, PHYSICS.cushionFriction * jn);
    b.vx += jn * nx - jt * ny;
    b.vy += jn * ny + jt * nx;
    b.wz -= spinPerImpulse * jt;
    const correct = Math.max(0, R - dist + 1e-9);
    b.x += nx * correct;
    b.y += ny * correct;
    return inward;
  }
  function sink(b, index, events) {
    const speed=Math.hypot(b.vx,b.vy);
    clearMotion(b);
    b.out = true;
    // Preserve the entry point so a renderer can animate into the pocket centre.
    events.push({type: 'pot', id: b.id, pocket: index, speed});
  }
  function packedImpact(balls, first, second, events) {
    let incoming, struck;
    if (Math.hypot(first.vx,first.vy)>1.5 && !hasMotion(second)) {incoming=first;struck=second;}
    else if (Math.hypot(second.vx,second.vy)>1.5 && !hasMotion(first)) {incoming=second;struck=first;}
    else return false;
    const nearby=balls.filter(b=>!b.out && b!==incoming && (b.x-struck.x)**2+(b.y-struck.y)**2<(D+.00025)**2);
    if (nearby.length<1) return false;
    const pack=[incoming,struck];
    for (let i=1;i<pack.length;i++) for (const b of balls) {
      if(b.out||pack.includes(b)) continue;
      const d=(b.x-pack[i].x)**2+(b.y-pack[i].y)**2;
      if(d<(D+.00025)**2) pack.push(b);
    }
    if(pack.length<3 || pack.some((b,i)=>i>0 && hasMotion(b))) return false;
    if(pack.some(b=>b.x<.045||b.y<.045||b.x>W-.045||b.y>H-.045)) return false;
    const n=pack.length;
    const positions=pack.map(b=>({x:b.x,y:b.y,vx:b.vx,vy:b.vy,wz:b.wz}));
    const deltas=new Float64Array(n*3), touching=new Uint8Array(n*n);
    let time=0,any=false;
    // The damped, elastic contact pulse of phenolic balls lasts about 0.1 to 0.2 ms.
    const kh=4.735e9, damping=1900, h=0.0000025;
    for(let tick=0;tick<1200;tick++){
      for(const b of positions){b.x+=b.vx*h;b.y+=b.vy*h;}
      let active=0;
      deltas.fill(0);
      for(let i=0;i<n;i++) for(let j=i+1;j<n;j++) {
        const a=positions[i],b=positions[j],dx=b.x-a.x,dy=b.y-a.y;
        if(Math.abs(dx)>=D||Math.abs(dy)>=D)continue;
        const d2=dx*dx+dy*dy;if(d2>=D*D){touching[i*n+j]=0;continue;}
        const dist=Math.sqrt(d2),nx=dx/dist,ny=dy/dist,dvx=b.vx-a.vx,dvy=b.vy-a.vy;
        const overlap=D-dist, root=Math.sqrt(overlap); const vc=dvx*nx+dvy*ny, jn=Math.max(0,(kh*overlap*root-damping*Math.sqrt(root)*vc)*h);
        if(jn===0)continue;
        if(!touching[i*n+j]){events.push({type:'hit',a:pack[i].id,b:pack[j].id,speed:Math.max(0,-vc)});touching[i*n+j]=1;}
        any=true;active++;
        const slip=-dvx*ny+dvy*nx-R*(a.wz+b.wz),jt=clamp(-slip/7,-PHYSICS.ballFriction*jn,PHYSICS.ballFriction*jn);
        const jx=jn*nx-jt*ny,jy=jn*ny+jt*nx;
        deltas[i*3]-=jx;deltas[i*3+1]-=jy;deltas[j*3]+=jx;deltas[j*3+1]+=jy;
        deltas[i*3+2]-=spinPerImpulse*jt;deltas[j*3+2]-=spinPerImpulse*jt;
      }
      for(let i=0;i<n;i++) {const b=positions[i];b.vx+=deltas[3*i];b.vy+=deltas[3*i+1];b.wz+=deltas[3*i+2];}
      time+=h;
      if(any&&active===0)break;
    }
    if(!any)return false;
    for(let i=0;i<n;i++){const a=pack[i],b=positions[i];a.x=b.x-b.vx*time;a.y=b.y-b.vy*time;a.vx=b.vx;a.vy=b.vy;a.wz=b.wz;}
    return true;
  }

  function drift(balls, h, events) {
    let left = h;
    // Exact swept sphere/sphere, sphere/finite cushion and point/pocket contacts.
    // Process globally in chronological order, including packed-rack chain impacts.
    // The guard bounds pathological externally supplied overlapping positions.
    for (let impact = 0; left > 1e-11 && impact < 256; impact++) {
      let earliest = Infinity, type, first, second;
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.out) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.out) continue;
          const t = circleTime(b.x - a.x, b.y - a.y, b.vx - a.vx, b.vy - a.vy, D, Math.min(earliest, left));
          if (t < earliest) { earliest = t; type = 'hit'; first = a; second = b; }
        }
        if (a.vx === 0 && a.vy === 0) continue;
        const pad = R + (Math.abs(a.vx) + Math.abs(a.vy)) * left;
        if (a.x > pad && a.x < W - pad && a.y > pad && a.y < H - pad) continue;
        for (const segment of table.cushions) {
          const t = cushionTime(a, segment, Math.min(earliest, left));
          if (t < earliest) { earliest = t; type = 'rail'; first = a; second = segment; }
        }
        for (let p = 0; p < table.pockets.length; p++) {
          const hole = table.pockets[p];
          const x = a.x - hole.x, y = a.y - hole.y;
          const t = x * x + y * y <= hole.r * hole.r ? 0 :
            circleTime(x, y, a.vx, a.vy, hole.r, Math.min(earliest, left));
          if (t < earliest) { earliest = t; type = 'pot'; first = a; second = p; }
        }
      }
      const time = Math.min(left, earliest);
      if (time > 0) for (const b of balls) {
        if (!b.out) { b.x += b.vx * time; b.y += b.vy * time; }
      }
      if (earliest === Infinity) break;
      left -= time;
      if (type === 'hit') {
        if(packedImpact(balls,first,second,events)) continue;
        const speed=bouncePair(first, second);
        events.push({type, a: first.id, b: second.id, speed});
      } else if (type === 'rail') {
        const speed=bounceCushion(first, second);
        events.push({type, id: first.id,speed});
      } else {
        sink(first, second, events);
      }
    }
    for (const b of balls) {
      if (b.out || (b.x >= -0.060 && b.x <= W + 0.060 && b.y >= -0.060 && b.y <= H + 0.060)) continue;
      // Behind the facings a glancing ball can reach the liner outside the round
      // drop target. The liner returns it into the same pocket.
      let nearest = 0, distance = Infinity;
      for (let i = 0; i < table.pockets.length; i++) {
        const hole = table.pockets[i], d = (b.x - hole.x) ** 2 + (b.y - hole.y) ** 2;
        if (d < distance) { nearest = i; distance = d; }
      }
      sink(b, nearest, events);
    }
  }
  function step(balls, dt = DT) {
    const events = [];
    if (!Number.isFinite(dt) || dt <= 0) return events;
    const slices = Math.max(1, Math.ceil(dt / DT - 1e-10));
    const h = dt / slices;
    for (let i = 0; i < slices; i++) {
      for (const b of balls) if (!b.out) cloth(b, h / 2);
      drift(balls, h, events);
      for (const b of balls) if (!b.out) cloth(b, h / 2);
    }
    return events;
  }
  return {strike, step};
}
const poolEngine = createEngine(TABLE), snookerEngine = createEngine(SNOOKER_TABLE);
function engineFor(balls) { return balls.length === 22 ? snookerEngine : poolEngine; }
export function strike(balls, settings) { return engineFor(balls).strike(balls, settings); }
export function step(balls, dt = DT) { return engineFor(balls).step(balls, dt); }
