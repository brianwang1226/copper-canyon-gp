// The circuit: a closed Catmull-Rom spline through the control points,
// sampled into a dense polyline the cars and the renderer share.
// Progress `s` runs 0..1 around one lap; s = 0 is the start/finish line.

import { CONTROL, HALF_WIDTH, STEP } from './config.js';

/** Samples around the loop: enough that the polyline reads as a curve. */
export const SAMPLES = 720;

/** One Catmull-Rom point between p1 and p2, pulled by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/**
 * Sample the loop. Each sample carries its point, its heading, its
 * curvature (radians per pixel, signed), and its arc length from s = 0,
 * so the renderer and the lap logic agree on where everything is.
 */
function buildSamples() {
  const n = CONTROL.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const per = Math.max(4, Math.round(SAMPLES / n));
    for (let k = 0; k < per; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const next = raw[(i + 1) % raw.length];
    const hPrev = Math.atan2(a[1] - prev[1], a[0] - prev[0]);
    const hNext = Math.atan2(next[1] - a[1], next[0] - a[0]);
    let turn = hNext - hPrev;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    samples.push({
      x: a[0],
      y: a[1],
      heading,
      curvature: seg > 0 ? turn / seg : 0,
      arc: length,
    });
    length += seg;
  }
  for (const s of samples) s.arc /= length;
  return { samples, length };
}

const { samples, length } = buildSamples();

/** The loop's length in pixels. */
export const TRACK_LENGTH = length;

/** The centreline point at progress `s` (wraps). */
export function pointAt(s) {
  const wrapped = ((s % 1) + 1) % 1;
  return samples[Math.floor(wrapped * samples.length) % samples.length];
}

/** The heading at progress `s` (wraps). */
export function headingAt(s) {
  return pointAt(s).heading;
}

/** The curvature at progress `s` (wraps): big where the track bends hard. */
export function curvatureAt(s) {
  return pointAt(s).curvature;
}

/**
 * The nearest centreline sample to (x, y): how far off the track the point
 * is, which side it is on, and its progress around the lap.
 * `hint` is a sample index near the point (a car keeps its last one): the
 * search starts in a window around it and only scans the whole loop when
 * the point has jumped away, so a race step stays cheap.
 */
export function nearestTo(x, y, hint = -1) {
  let best = -1;
  let bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k < to; k += 1) {
      const i = ((k % samples.length) + samples.length) % samples.length;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  };
  if (hint >= 0) {
    scan(hint - 48, hint + 48);
    // The point moved further than the window: scan the whole loop.
    const n = samples.length;
    const lo = ((hint - 48) % n + n) % n;
    const hi = ((hint + 47) % n + n) % n;
    if (best === lo || best === hi) {
      best = -1;
      bestD = Infinity;
      scan(0, samples.length);
    }
  } else {
    scan(0, samples.length);
  }
  const s = samples[best];
  const dx = x - s.x;
  const dy = y - s.y;
  const dist = Math.sqrt(bestD);
  // Side: cross product of the heading with the offset; positive is left.
  const side = Math.sign(Math.cos(s.heading) * dy - Math.sin(s.heading) * dx) || 1;
  return { dist, s: s.arc, side, sample: best };
}

/** True when (x, y) is on the tarmac (inside the edge lines). */
export function onTrack(x, y) {
  return nearestTo(x, y).dist <= HALF_WIDTH - 4;
}

/**
 * Advance a car's lap bookkeeping by one step. `newS` is the car's progress
 * the caller measured from the car's own movement (see stepCar), not from
 * the nearest sample: the nearest sample snaps forward when the car runs
 * wide outside a bend, and steering by a snapped progress turns the car
 * early, which is what walks it off the inside of the corner.
 * Progress accumulates the wrapped step each frame, so crossing the line
 * from the grid can never count as a lap: only a full loop does.
 * Returns 'lap' when a lap is completed, 'finish' when the race is done.
 */
export function advanceLap(car, laps, newS) {
  const prev = car.s;
  let ds = newS - prev;
  if (ds < -0.5) ds += 1;
  else if (ds > 0.5) ds -= 1;
  // A car's progress in one step cannot beat its own speed; the slack is
  // tight, so a snapped sample can never drag the progress with it.
  const maxStep = (Math.abs(car.speed) * STEP) / TRACK_LENGTH + 0.001;
  if (ds > maxStep) ds = maxStep;
  if (ds < -maxStep) ds = -maxStep;
  car.s = (((prev + ds) % 1) + 1) % 1;
  car.progress = (car.progress ?? 0) + ds;
  if (car.progress >= 1) {
    car.progress -= 1;
    car.lap += 1;
    if (car.lap > laps) {
      car.finished = true;
      return 'finish';
    }
    return 'lap';
  }
  return '';
}

/** The grid slots: two columns behind the start line, in race order. */
export function gridSlot(index) {
  const row = Math.floor(index / 2);
  const col = index % 2;
  const s = 0.995 - row * 0.008;
  const p = pointAt(s);
  const side = col === 0 ? -20 : 20;
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  return { x: p.x + nx * side, y: p.y + ny * side, angle: p.heading, s };
}

/** A fixed step's worth of seconds, for callers that count steps. */
export function stepsToSeconds(steps) {
  return steps * STEP;
}
