import { TABLE, SNOOKER_TABLE } from './physics.mjs';

import {snookerInk} from './snooker-colours.mjs';

// Unit quaternion mapping the ball's printed surface into table coordinates.
// Marks use a fixed body frame; reflections and cast shadows use the lamp frame.
function poseFor(states, id) {
  let pose = states.get(id);
  if (!pose) {
    const azimuth = id ? id * 2.34 : Math.PI / 4;
    const tilt = id ? .20 + (id * 7 % 11) * .027 : .46;
    const q = [Math.sin(tilt) * Math.cos(azimuth), Math.sin(tilt) * Math.sin(azimuth), 0, Math.cos(tilt)];
    pose = { q, stripeX: Math.cos(azimuth), stripeY: Math.sin(azimuth) };
    states.set(id, pose);
  }
  return pose;
}

// Integrate at the simulation timestep, with the actual angular velocity. A
// stun shot can slide with almost no rotation; backspin can turn the other way.
function turnSurface(q, ball, dt) {
  const spin = Math.hypot(ball.wx, ball.wy, ball.wz);
  if (!spin) return;
  const half = spin * dt / 2, k = Math.sin(half) / spin;
  const a = ball.wx * k, b = ball.wy * k, c = ball.wz * k, d = Math.cos(half);
  const [x, y, z, w] = q;
  q[0] = d*x + a*w + b*z - c*y;
  q[1] = d*y - a*z + b*w + c*x;
  q[2] = d*z + a*y - b*x + c*w;
  q[3] = d*w - a*x - b*y - c*z;
  const length = Math.hypot(...q);
  for (let i = 0; i < 4; i++) q[i] /= length;
}

export function advanceSurfaces(states, balls, dt) {
  if (!(dt > 0)) return;
  for (const b of balls) {
    if (b.out) states.delete(b.id);
    else if (b.wx || b.wy || b.wz) turnSurface(poseFor(states, b.id).q, b, dt);
  }
}

export function restoreSurfaces(states, rotations, balls) {
  if (!Array.isArray(rotations) || rotations.length !== balls.length) return;
  for (let i=0;i<balls.length;i++) {
    const q=rotations[i];
    if (!Array.isArray(q) || q.length!==4 || !q.every(Number.isFinite) || Math.abs(Math.hypot(...q)-1)>.0001) continue;
    poseFor(states, balls[i].id).q=q.slice();
  }
}

function rendererFor(geometry) {
  const { w: W, h: H, r: R, pockets, cushions } = geometry;
  const snooker = geometry === SNOOKER_TABLE;
  const BORDER = .111, MARGIN = .021, TAU = Math.PI * 2;
  const COLORS = ['#fff3cf', '#edb325', '#285ab5', '#c63c37', '#793e9b', '#ec752f', '#28734f', '#802c39', '#242626'];
  const rails = cushions.filter(s => s.kind === 'rail');
  const jaws = cushions.filter(s => s.kind === 'jaw');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const distance = (x, y, u, v) => Math.hypot(x - u, y - v);

  function gradient(g, x1, y1, x2, y2, stops) {
    const color = g.createLinearGradient(x1, y1, x2, y2);
    for (const [point, ink] of stops) color.addColorStop(point, ink);
    return color;
  }

  function dot(g, x, y, radius, color) {
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fillStyle = color;
    g.fill();
  }

  function rounded(g, x, y, width, height, radius) {
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + width, y, x + width, y + height, radius);
    g.arcTo(x + width, y + height, x, y + height, radius);
    g.arcTo(x, y + height, x, y, radius);
    g.arcTo(x, y, x + width, y, radius);
    g.closePath();
  }

  function polygon(g, vertices, color) {
    g.beginPath();
    g.moveTo(...vertices[0]);
    for (const point of vertices.slice(1)) g.lineTo(...point);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }

  function wood(g) {
    const width = W + 2 * BORDER, height = H + 2 * BORDER;
    rounded(g, -BORDER, -BORDER + .008, width, height + .003, .083);
    g.fillStyle = '#281b18';
    g.fill();
    g.save();
    rounded(g, -BORDER, -BORDER, width, height, .083);
    g.fillStyle = gradient(g, -.12, -.12, W, H * 1.45,
      [[0, '#a36136'], [.18, '#884a2b'], [.42, '#633421'], [.69, '#8e5132'], [1, '#503023']]);
    g.fill();
    g.clip();
    const grain = (x, y, length, rotation) => {
      g.save();
      g.translate(x, y);
      g.rotate(rotation);
      for (let i = 0; i < 35; i++) {
        const a = (i + .5) * BORDER / 35;
        const wave = .003 * Math.sin(i * 1.87);
        g.beginPath();
        g.moveTo(0, a);
        g.bezierCurveTo(length * .24, a + wave, length * .48, a - .008, length * .62, a - wave);
        g.bezierCurveTo(length * .73, a + wave, length * .89, a + .007, length, a - wave);
        g.lineWidth = .0008 + .0006 * (i % 3);
        g.strokeStyle = i % 3 ? 'rgba(44,20,14,.18)' : 'rgba(247,179,112,.26)';
        g.stroke();
      }
      g.restore();
    };
    grain(-BORDER, -BORDER, width, 0);
    grain(W + BORDER, H + BORDER, width, Math.PI);
    grain(W + BORDER, -BORDER, height, Math.PI / 2);
    grain(-BORDER, H + BORDER, height, -Math.PI / 2);
    for (const [inset, width, color] of [[.004, .004, '#44291d'], [.009, .002, '#daa26b'], [.019, .002, '#78452c']]) {
      rounded(g, -BORDER + inset, -BORDER + inset, W + 2 * (BORDER - inset), H + 2 * (BORDER - inset), .079 - inset);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
    // Cast brass corner plates and side-pocket collars sit in the wood.
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [W, H, -1, -1], [0, H, 1, -1]]) {
      g.save();
      g.translate(x, y);
      g.scale(sx, sy);
      g.beginPath();
      g.moveTo(-BORDER, -BORDER);
      g.lineTo(.106, -BORDER);
      g.lineTo(.098, -.067);
      g.quadraticCurveTo(.046, -.062, .025, -.016);
      g.lineTo(-.016, .025);
      g.quadraticCurveTo(-.062, .046, -.067, .098);
      g.lineTo(-BORDER, .106);
      g.closePath();
      g.fillStyle = gradient(g, -.11, -.10, .06, .07,
        [[0, '#9f713f'], [.20, '#edce84'], [.35, '#c19355'], [.65, '#8a613d'], [.76, '#d1ac6b'], [1, '#785337']]);
      g.fill();
      g.strokeStyle = 'rgba(65,38,22,.6)';
      g.lineWidth = .002;
      g.stroke();
      for (const [u, v] of [[.075, -.084], [-.084, .075]]) dot(g, u, v, .003, '#745338');
      g.restore();
    }
    for (const y of [0, H]) {
      g.save();
      g.translate(W / 2, y);
      g.scale(1, y === 0 ? 1 : -1);
      rounded(g, -.082, -BORDER + .005, .164, .083, .015);
      g.fillStyle = gradient(g, -.082, -.07, .082, -.05,
        [[0, '#8a643c'], [.2, '#dfc386'], [.53, '#a7824c'], [.86, '#dbc18b'], [1, '#926c42']]);
      g.fill();
      g.restore();
    }
    g.restore();
  }

  function diamonds(g) {
    function inlay(x, y, vertical) {
      const a = vertical ? .011 : .007, b = vertical ? .007 : .011;
      polygon(g, [[x, y - b], [x + a, y], [x, y + b], [x - a, y]], '#f0dba6');
      g.strokeStyle = '#563d2b';
      g.lineWidth = .0016;
      g.stroke();
    }
    for (const i of [1, 2, 3, 5, 6, 7]) {
      inlay(W * i / 8, -.079, false);
      inlay(W * i / 8, H + .079, false);
    }
    for (const i of [1, 2, 3]) {
      inlay(-.079, H * i / 4, true);
      inlay(W + .079, H * i / 4, true);
    }
  }

  function makeNap(doc) {
    const c = doc.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    const pixels = g.createImageData(96, 96);
    let seed = 147;
    for (let y = 0; y < 96; y++) {
      for (let x = 0; x < 96; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const i = (y * 96 + x) * 4, ink = seed & 0x8000 ? 255 : 0;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = ink;
        pixels.data[i + 3] = 2 + ((seed >>> 23) & 15) + ((x + y) % 4 === 0 ? 6 : 0);
      }
    }
    g.putImageData(pixels, 0, 0);
    return c;
  }

  function bed(g, nap) {
    g.save();
    rounded(g, -.055, -.055, W + .11, H + .11, .079);
    g.clip();
    g.fillStyle = gradient(g, 0, 0, W, H, [[0, '#225e4e'], [.4, '#286553'], [1, '#194c42']]);
    g.fillRect(-.06, -.06, W + .12, H + .12);
    const light = g.createRadialGradient(W * .47, H * .42, .04, W * .47, H * .42, W * .64);
    light.addColorStop(0, 'rgba(168,198,142,.066)');
    light.addColorStop(.52, 'rgba(23,76,58,0)');
    light.addColorStop(1, 'rgba(5,26,25,.32)');
    g.fillStyle = light;
    g.fillRect(-.06, -.06, W + .12, H + .12);
    g.scale(.0022, .0022);
    g.fillStyle = g.createPattern(nap, 'repeat');
    g.fillRect(-30, -30, (W + .13) / .0022, (H + .13) / .0022);
    g.restore();
    if (snooker) {
      g.beginPath();
      g.moveTo(geometry.baulkX,0);
      g.lineTo(geometry.baulkX,H);
      g.moveTo(geometry.baulkX,H/2+geometry.dRadius);
      g.arc(geometry.baulkX,H/2,geometry.dRadius,Math.PI/2,3*Math.PI/2);
      g.strokeStyle='rgba(247,240,207,.66)';
      g.lineWidth=.004;
      g.stroke();
      for(const spot of Object.values(geometry.spots))dot(g,spot.x,spot.y,.0045,'#e4dbad');
      return;
    }
    for (const x of [W * .25, W * .75]) {
      dot(g, x, H / 2, .007, 'rgba(222,231,188,.32)');
      dot(g, x, H / 2, .003, '#346950');
    }
  }

  function pocket(g, p) {
    const d = distance(p.x, p.y, p.mouthX, p.mouthY), nx = (p.mouthX - p.x) / d, ny = (p.mouthY - p.y) / d;
    const half = (p.mouthWidth || p.r * 2.7) / 2, back = half * .93;
    g.save();
    g.transform(ny, -nx, nx, ny, p.x, p.y);
    g.beginPath();
    g.moveTo(-half, d);
    g.quadraticCurveTo(0, d - .029, half, d);
    g.quadraticCurveTo(half + .007, -.005, back, -.026);
    g.bezierCurveTo(back * .78, -back * 1.25, -back * .78, -back * 1.25, -back, -.026);
    g.quadraticCurveTo(-half - .007, -.005, -half, d);
    g.closePath();
    g.fillStyle = gradient(g, 0, -back, 0, d, [[0, '#66513b'], [.16, '#221c18'], [.43, '#080d0c'], [.83, '#101c17'], [1, '#25392c']]);
    g.fill();
    g.strokeStyle = 'rgba(23,32,25,.8)';
    g.lineWidth = .003;
    g.stroke();
    g.restore();
  }

  function jawProfile(x,y) {
    const points=[[x,y]];
    // The first segment starts at the cushion; each following segment continues the arc.
    for(const jaw of jaws){
      const [px,py]=points[points.length-1];
      if(distance(px,py,jaw.x1,jaw.y1)<1e-7)points.push([jaw.x2,jaw.y2]);
    }
    return points;
  }

  function rubber(g, rail) {
    const { x1, y1, x2, y2 } = rail;
    const nx = x1 === x2 ? Math.sign(W / 2 - x1) : 0;
    const ny = y1 === y2 ? Math.sign(H / 2 - y1) : 0;
    const sideA = jawProfile(x1,y1), sideB = jawProfile(x2,y2);
    const endA = sideA[sideA.length-1], endB = sideB[sideB.length-1];
    const face = gradient(g, x1 - .055 * nx, y1 - .055 * ny, x1, y1,
      [[0, '#133d33'], [.14, '#245e49'], [.33, '#388063'], [.7, '#32765e'], [.91, '#276a54'], [1, '#154b3e']]);
    polygon(g, [...sideB, ...sideA.reverse()], face);
    g.lineJoin = 'round';
    g.strokeStyle = '#164b3b';
    g.lineWidth = .003;
    g.stroke();
    g.beginPath();
    g.moveTo(endA[0], endA[1]);
    g.lineTo(...endB);
    g.strokeStyle = 'rgba(214,198,136,.45)';
    g.lineWidth = .0022;
    g.stroke();
  }

  function table(g, nap) {
    wood(g);
    bed(g, nap);
    for (const p of pockets) pocket(g, p);
    for (const rail of rails) rubber(g, rail);
    if (!snooker) diamonds(g);
  }

  function circleImpact(x, y, dx, dy, cx, cy, radius) {
    const rx = cx - x, ry = cy - y, along = rx * dx + ry * dy;
    const across = rx * dy - ry * dx;
    const square = radius * radius - across * across;
    if (square < 0 || along <= 0) return Infinity;
    return Math.max(0, along - Math.sqrt(square));
  }

  // Sweep the cue ball's radius against each cushion face and rounded nose.
  function firstImpact(x, y, dx, dy, balls, max) {
    let hit = { t: max, kind: 'end' };
    function take(t, kind, nx = 0, ny = 0) {
      if (t >= 0 && t < hit.t) hit = { t, kind, nx, ny };
    }
    function circle(cx, cy, r, kind) {
      const t = circleImpact(x, y, dx, dy, cx, cy, r);
      if (t >= hit.t) return;
      const hx = x + dx * t - cx, hy = y + dy * t - cy;
      const length = Math.hypot(hx, hy) || 1;
      take(t, kind, hx / length, hy / length);
    }
    for (const b of balls) if (b.id && !b.out) circle(b.x, b.y, R * 2, 'ball');
    for (const p of pockets) circle(p.x, p.y, p.r, 'pocket');
    for (const edge of cushions) {
      const { x1, y1, x2, y2 } = edge;
      const len = distance(x1, y1, x2, y2);
      const tx = (x2 - x1) / len, ty = (y2 - y1) / len, nx = -ty, ny = tx;
      const approach = dx * nx + dy * ny;
      if (Math.abs(approach) > 1e-8) {
        const side = approach < 0 ? 1 : -1;
        const t = (side * R - ((x - x1) * nx + (y - y1) * ny)) / approach;
        const at = (x + t * dx - x1) * tx + (y + t * dy - y1) * ty;
        if (at >= 0 && at <= len) take(t, 'rail', side * nx, side * ny);
      }
      circle(x1, y1, R, 'rail');
      circle(x2, y2, R, 'rail');
    }
    return hit;
  }

  function guide(g, cue, angle, balls, scale) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const hit = firstImpact(cue.x, cue.y, dx, dy, balls, Math.hypot(W, H) + BORDER);
    const hx = cue.x + dx * hit.t, hy = cue.y + dy * hit.t;
    const width = Math.max(.0027, .92 / scale);
    function ray(x, y, vx, vy, len, dotted, color) {
      if (len <= 0) return;
      g.setLineDash(dotted ? [.012, .016] : []);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + vx * len, y + vy * len);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
    g.save();
    g.lineCap = 'round';
    ray(cue.x + dx * R * 1.32, cue.y + dy * R * 1.32, dx, dy, hit.t - R * 1.32, true, 'rgba(247,240,198,.76)');
    if (hit.kind === 'ball') {
      g.setLineDash([]);
      g.beginPath();
      g.arc(hx, hy, R, 0, TAU);
      g.fillStyle = 'rgba(247,240,198,.08)';
      g.fill();
      g.strokeStyle = 'rgba(248,239,199,.59)';
      g.lineWidth = width * .84;
      g.stroke();
      const bx = -hit.nx, by = -hit.ny, start = R * 3.07;
      ray(hx + bx * start, hy + by * start, bx, by, .15 * Math.max(.21, dx * bx + dy * by), false, 'rgba(248,231,165,.70)');
    } else if (hit.kind === 'rail') {
      const k = 2 * (dx * hit.nx + dy * hit.ny);
      const rx = dx - k * hit.nx, ry = dy - k * hit.ny;
      const offset = .0015;
      const next = firstImpact(hx + rx * offset, hy + ry * offset, rx, ry, balls, .27);
      ray(hx + rx * offset, hy + ry * offset, rx, ry, next.t, true, 'rgba(247,230,177,.50)');
      dot(g, hx, hy, width * 1.4, '#ded3a3');
    }
    g.restore();
  }

  function stick(g, cue, angle, power) {
    g.save();
    g.translate(cue.x, cue.y);
    g.rotate(angle + Math.PI);
    g.translate(R + .009 + clamp(power, 0, 1) * .080, 0);
    const thick = x => .0054 + x * .0081;
    function part(start, end, color, lift = 0) {
      polygon(g, [[start, lift - thick(start)], [end, lift - thick(end)], [end, lift + thick(end)], [start, lift + thick(start)]], color);
    }
    part(0, 1.24, 'rgba(7,19,16,.24)', .009);
    const maple = gradient(g, 0, -.011, 0, .011, [[0, '#8a5935'], [.27, '#d6a875'], [.47, '#f1cf95'], [.65, '#d7ac78'], [1, '#936541']]);
    const grip = gradient(g, 0, -.013, 0, .013, [[0, '#232825'], [.43, '#57554b'], [.58, '#46463d'], [1, '#202724']]);
    part(0, 1.24, maple);
    part(.42, .50, '#845133');
    for (let i = 0; i < 3; i++) part(.458 + i * .012, .462 + i * .012, '#c9a267');
    part(.50, .77, grip);
    part(.776, .788, '#c8a367');
    part(1.21, 1.24, '#2c302c');
    part(.006, .028, '#ece1bd');
    part(0, .006, '#69b5b0');
    g.restore();
  }

  function called(g, index, portrait, scale) {
    const p = pockets[index];
    if (!p) return;
    g.save();
    g.translate(p.x, p.y);
    if (portrait) g.rotate(Math.PI / 2);
    g.beginPath();
    g.arc(0, 0, p.r * 1.04, 0, TAU);
    g.fillStyle = 'rgba(55,43,27,.87)';
    g.fill();
    g.strokeStyle = '#f8d58b';
    g.lineWidth = Math.max(.003, 1.1 / scale);
    g.stroke();
    g.scale(.001, .001);
    g.fillStyle = '#ffedba';
    g.font = '700 42px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(index + 1), 0, 2);
    g.restore();
  }

  function hand(g, cue, scale, invalid) {
    g.save();
    g.beginPath();
    g.arc(cue.x, cue.y, R * 1.67, 0, TAU);
    g.setLineDash([.011, .010]);
    g.strokeStyle = invalid ? '#f68c85' : '#f6dc95';
    g.lineWidth = Math.max(.0035, 1.25 / scale);
    g.stroke();
    g.restore();
  }

  // Project one ivory spherical cap. Its boundary is a small circle on the ball
  // and an ellipse on screen, clipped at the sphere's visible horizon.
  function cap(g, z) {
    const threshold = .49, ring = Math.sqrt(1 - threshold * threshold);
    const projected = Math.sqrt(Math.max(0, 1 - z * z));
    const cy = threshold * projected * 100, rx = ring * 100, ry = rx * Math.abs(z);
    g.beginPath();
    if (projected <= threshold) {
      if (z <= 0) return;
      g.ellipse(0, cy, rx, ry, 0, 0, TAU);
    } else {
      const join = Math.asin(clamp(threshold * z / (ring * projected), -1, 1));
      const start = Math.PI - join, end = TAU + join;
      if (ry < .001) {
        g.moveTo(Math.cos(start) * rx, cy);
        g.lineTo(Math.cos(end) * rx, cy);
      } else if (z > 0) {
        g.ellipse(0, cy, rx, ry, 0, start, end);
      } else {
        g.ellipse(0, cy, rx, ry, 0, -start, -end, true);
      }
      const horizon = Math.asin(clamp(threshold / projected, -1, 1));
      g.arc(0, 0, 100, horizon, Math.PI - horizon);
    }
    g.closePath();
    g.fillStyle = '#fff1ce';
    g.fill();
  }

  function axes([x, y, z, w]) {
    return [
      [1 - 2*(y*y + z*z), 2*(x*y + z*w), 2*(x*z - y*w)],
      [2*(x*y - z*w), 1 - 2*(x*x + z*z), 2*(y*z + x*w)],
      [2*(x*z + y*w), 2*(y*z - x*w), 1 - 2*(x*x + y*y)]
    ];
  }

  function cueSpots(g, basis) {
    // Six subdued spots make draw, follow and sidespin visible on the white ball.
    for (const axis of basis) {
      const [x, y, z] = axis, side = Math.sign(z);
      if (Math.abs(z) < .03) continue;
      g.beginPath();
      g.ellipse(99.4*x*side, 99.4*y*side, 10.5*Math.abs(z), 10.5,
        Math.atan2(y, x), 0, TAU);
      g.fillStyle = '#994b43';
      g.fill();
    }
  }

  function numberFace(g, ball, basis) {
    // The two labels are printed on opposite sides of the sphere. Their
    // orientation is determined by the roll alone, including at rest.
    if (basis[2][2] < 0) {
      basis = [basis[0].map(v => -v), basis[1], basis[2].map(v => -v)];
    }
    const [u, v, normal] = basis;
    if (normal[2] < .025) return;
    g.save();
    g.transform(u[0], u[1], v[0], v[1], normal[0]*89.8, normal[1]*89.8);
    dot(g, 0, 0, 44, '#f7eac6');
    g.fillStyle = '#252428';
    g.font = '700 ' + (ball.id > 9 ? '61' : '70') + 'px Arial, Helvetica, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(ball.id), 0, 3);
    g.restore();
  }

  function shadow(g, b, portrait) {
    g.save();
    g.translate(b.x, b.y);
    if (portrait) g.rotate(Math.PI / 2);
    g.translate(R * .16, R * .23);
    g.scale(R * 1.18, R * 1.11);
    const shade = g.createRadialGradient(0, 0, .45, 0, 0, 1.12);
    shade.addColorStop(0, 'rgba(5,22,17,.65)');
    shade.addColorStop(.71, 'rgba(9,30,23,.33)');
    shade.addColorStop(1, 'rgba(10,27,23,0)');
    dot(g, 0, 0, 1.12, shade);
    g.restore();
  }

  function ball(g, b, portrait, states) {
    g.save();
    g.translate(b.x, b.y);
    g.scale(R / 100, R / 100);
    const ink = snooker ? snookerInk(b.id) : COLORS[b.id > 8 ? b.id - 8 : b.id];
    dot(g, 0, 0, 100, ink || COLORS[0]);
    const pose = poseFor(states, b.id), basis = axes(pose.q);
    if (!snooker && b.id > 8) {
      const [u, v] = basis;
      const nx = pose.stripeX*u[0] + pose.stripeY*v[0];
      const ny = pose.stripeX*u[1] + pose.stripeY*v[1];
      const nz = clamp(pose.stripeX*u[2] + pose.stripeY*v[2], -1, 1);
      g.save();
      g.rotate(Math.atan2(ny, nx) - Math.PI / 2);
      cap(g, nz);
      g.rotate(Math.PI);
      cap(g, -nz);
      g.restore();
    }
    if (!snooker) {
      if (b.id) numberFace(g, b, basis);
      else cueSpots(g, basis);
    }
    if (portrait) g.rotate(Math.PI / 2);
    const shade = g.createRadialGradient(-29, -37, 4, -10, -14, 120);
    shade.addColorStop(0, 'rgba(255,249,214,.30)');
    shade.addColorStop(.45, 'rgba(255,244,204,.03)');
    shade.addColorStop(.71, 'rgba(45,37,35,.06)');
    shade.addColorStop(.89, 'rgba(26,27,28,.22)');
    shade.addColorStop(1, 'rgba(20,26,27,.49)');
    dot(g, 0, 0, 100, shade);
    g.beginPath();
    g.ellipse(-37, -51, 21, 9, -.48, 0, TAU);
    g.fillStyle = 'rgba(255,251,228,.79)';
    g.fill();
    g.beginPath();
    g.ellipse(42, 45, 12, 4.4, -.58, 0, TAU);
    g.fillStyle = 'rgba(249,228,184,.34)';
    g.fill();
    g.restore();
  }

  function readLayout(canvas, win) {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return null;
    const style = win.getComputedStyle(canvas);
    const size = key => parseFloat(style[key]) || 0;
    const left = size('borderLeftWidth') + size('paddingLeft'), top = size('borderTopWidth') + size('paddingTop');
    const sides = left + size('borderRightWidth') + size('paddingRight');
    const ends = top + size('borderBottomWidth') + size('paddingBottom');
    const boxed = style.boxSizing === 'border-box';
    const w = (size('width') || width) - (boxed ? sides : 0);
    const h = (size('height') || height) - (boxed ? ends : 0);
    if (w <= 0 || h <= 0) return null;
    // On compact phones a wrapped status can make an almost square canvas
    // change aspect. Keep the table in the same orientation throughout a shot.
    const portrait = Math.abs(h-w) < .16*w && win.innerWidth <= 540
      ? win.innerHeight > win.innerWidth
      : h > w;
    const pad = 2 * (BORDER + MARGIN);
    const scale = Math.min((portrait ? h : w) / (W + pad), (portrait ? w : h) / (H + pad));
    return { w, h, left, top, boxW: w + sides, boxH: h + ends, portrait, scale };
  }

  function projection(g, canvas, l) {
    g.setTransform(canvas.width / l.w, 0, 0, canvas.height / l.h, 0, 0);
    g.translate(l.w / 2, l.h / 2);
    if (l.portrait) g.rotate(-Math.PI / 2);
    g.scale(l.scale, l.scale);
    g.translate(-W / 2, -H / 2);
  }

  return function makeView(canvas, states) {
    const doc = canvas.ownerDocument, win = doc.defaultView;
    const front = canvas.getContext('2d'), back = doc.createElement('canvas');
    const background = back.getContext('2d'), nap = makeNap(doc);
    let layout = null, dirty = true, density = 0, dead = false, lastBalls = [], lastOptions = {};

    function measure() {
      const ratio = clamp(win.devicePixelRatio || 1, 1, 3);
      if (!dirty && layout && density === ratio) return layout;
      layout = readLayout(canvas, win);
      if (!layout) return null;
      density = ratio;
      dirty = false;
      const width = Math.max(1, Math.round(layout.w * ratio)), height = Math.max(1, Math.round(layout.h * ratio));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      back.width = width;
      back.height = height;
      projection(background, back, layout);
      table(background, nap);
      return layout;
    }

    function draw(balls = [], options = {}) {
      if (dead) return;
      lastBalls = balls;
      lastOptions = options;
      const l = measure();
      if (!l) return;
      front.setTransform(1, 0, 0, 1, 0, 0);
      front.clearRect(0, 0, canvas.width, canvas.height);
      front.drawImage(back, 0, 0);
      projection(front, canvas, l);
      const { angle = 0, power = .5, aim = true, ballInHand = false, calledPocket = null } = options;
      const active = balls.filter(b => b && (!b.out || b.id===0 && options.previewCue)).map(b => b.id===0 && options.previewCue ? {...b,...options.previewCue,out:false} : b);
      const cue = active.find(b => b.id === 0);
      if (options.callChoices) {
        for (let i=0;i<pockets.length;i++) if(i!==calledPocket){front.save();front.globalAlpha=.63;called(front,i,l.portrait,l.scale);front.restore();}
      }
      if (Number.isInteger(calledPocket)) called(front, calledPocket, l.portrait, l.scale);
      const showCue = cue && aim && !ballInHand && Number.isFinite(angle) &&
        !active.some(b => Math.hypot(b.vx || 0, b.vy || 0) > .00001);
      if (showCue && !options.botAiming) guide(front, cue, angle, active, l.scale);
      if (ballInHand && cue) hand(front, cue, l.scale, options.invalidPlacement);
      if (showCue) stick(front, cue, angle, Number.isFinite(power) ? power : .5);
      for (const b of active) shadow(front, b, l.portrait);
      for (const b of active) ball(front, b, l.portrait, states);
    }

    function advance(balls, dt) {
      if (!dead) advanceSurfaces(states, balls, dt);
    }

    function resize() {
      if (dead) return;
      dirty = true;
      draw(lastBalls, lastOptions);
    }
    const observer = win.ResizeObserver ? new win.ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    else win.addEventListener('resize', resize);
    draw();

    function world(clientX, clientY) {
      const l = !dead && measure();
      if (!l) return { x: NaN, y: NaN };
      const rect = canvas.getBoundingClientRect();
      const u = ((clientX - rect.left) * l.boxW / rect.width - l.left - l.w / 2) / l.scale;
      const v = ((clientY - rect.top) * l.boxH / rect.height - l.top - l.h / 2) / l.scale;
      return l.portrait ? { x: W / 2 - v, y: H / 2 + u } : { x: W / 2 + u, y: H / 2 + v };
    }

    function screen(x,y) {
      const l=!dead && measure();
      if(!l)return null;
      const u=l.portrait ? y-H/2 : x-W/2;
      const v=l.portrait ? W/2-x : y-H/2;
      return {x:l.left+l.w/2+u*l.scale,y:l.top+l.h/2+v*l.scale};
    }
    function destroy() {
      dead = true;
      if (observer) observer.disconnect();
      else win.removeEventListener('resize', resize);
      lastBalls = [];
      back.width = back.height = 1;
    }
    return { advance, draw, world, screen, destroy };
  };
}

const poolView = rendererFor(TABLE), snookerView = rendererFor(SNOOKER_TABLE);
export function makeTableView(canvas, variant, states = new Map()) {
  return (variant === 'snooker' ? snookerView : poolView)(canvas, states);
}
