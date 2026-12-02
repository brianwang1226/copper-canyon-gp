// The cars: one arcade physics step and the rival drivers.
// Every car is a point with a heading and a speed; the track module tells
// it where the tarmac is, and the driver (you, a rival, or the autopilot)
// tells it throttle, brake and steer.

import {
  BOOST,
  BOOST_PADS,
  CAR,
  GRIP,
  HALF_WIDTH,
  LAPS,
  LOOKAHEAD,
  OFFTRACK,
  PLAYER,
  WALL,
} from './config.js';
import { advanceLap, curvatureAt, headingAt, nearestTo, pointAt, TRACK_LENGTH } from './track.js';

/** A fresh car on the grid. `spec` is YOU or one entry of RIVALS. `lane` is its
 *  personal offset from the racing line, so the cars do not stack. */
export function makeCar(spec, slot, isPlayer, lane = 0) {
  return {
    name: spec.name,
    number: spec.number,
    color: spec.color,
    isPlayer,
    lane,
    topSpeed: spec.topSpeed ?? PLAYER.topSpeed,
    skill: spec.skill ?? 1,
    x: slot.x,
    y: slot.y,
    angle: slot.angle,
    speed: 0,
    s: slot.s ?? 0,
    progress: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    boostCooldown: 0,
    boosting: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    sample: -1,
    // A fixed wobble phase from the car's number: no Math.random in the sim.
    wobble: ((spec.number ?? 7) % 10) / 10,
    distance: 0,
  };
}

/**
 * Clamp an angle to (-PI, PI].
 */
function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * One physics step for a car. `input` is { throttle 0..1, brake 0..1,
 * steer -1..1 }. Returns an event: '' | 'lap' | 'finish' | 'boost'.
 * `fx` collects particles and marks the caller may draw this step.
 */
export function stepCar(car, input, dt, fx) {
  const wasOff = car.offTrack;
  const wasScraping = car.scraping;
  const near = nearestTo(car.x, car.y, car.sample ?? -1);
  car.sample = near.sample;
  car.offTrack = near.dist > HALF_WIDTH - 4;
  car.scraping = false;
  car.drifting = false;

  // Steering bites less the faster the car goes.
  const speedRatio = Math.min(1, Math.abs(car.speed) / car.topSpeed);
  const steerRate = PLAYER.steerRate + (PLAYER.steerRateFast - PLAYER.steerRate) * speedRatio;
  car.angle += input.steer * steerRate * Math.min(1, Math.abs(car.speed) / 120 + 0.25) * dt;
  car.angle = wrapAngle(car.angle);

  // Throttle, brakes and drag.
  const top = car.offTrack ? car.topSpeed * OFFTRACK.topSpeedFactor : car.topSpeed;
  if (input.throttle > 0 && car.speed < top) {
    car.speed += PLAYER.accel * input.throttle * dt * (car.offTrack ? 0.55 : 1);
  }
  if (input.brake > 0) {
    car.speed -= PLAYER.brake * input.brake * dt;
    if (car.speed < -80) car.speed = -80;
  }
  car.speed -= car.speed * 0.25 * dt;
  if (car.offTrack) car.speed -= car.speed * OFFTRACK.drag * dt;

  // A boost pad on the main straight: a shove, not a top speed of its own.
  if (car.boostCooldown > 0) car.boostCooldown -= dt;
  if (car.boosting > 0) car.boosting -= dt;
  for (const pad of BOOST_PADS) {
    if (car.boostCooldown <= 0) {
      const dx = car.x - pad.x;
      const dy = car.y - pad.y;
      const along = Math.abs(dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle));
      const across = Math.abs(-dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle));
      if (along < pad.w / 2 && across < pad.h / 2) {
        car.speed = Math.min(car.speed + BOOST.add, BOOST.topSpeed);
        car.boosting = 0.9;
        car.boostCooldown = BOOST.cooldown;
        if (fx) fx.push({ kind: 'boost', x: car.x, y: car.y, life: 0.5 });
      }
    }
  }

  // Move.
  const x0 = car.x;
  const y0 = car.y;
  const nx = car.x + Math.cos(car.angle) * car.speed * dt;
  const ny = car.y + Math.sin(car.angle) * car.speed * dt;
  car.x = nx;
  car.y = ny;

  // The canyon wall: clamp the car back onto the track. A kiss with the
  // wall costs speed once, then the car slides along it: the angle nudges
  // toward the track so the car cannot grind to a stop against the rock.
  const after = nearestTo(car.x, car.y, car.sample ?? -1);
  car.sample = after.sample;
  if (after.dist > WALL.maxDist) {
    const p = pointAt(after.s);
    const ux = (car.x - p.x) / after.dist;
    const uy = (car.y - p.y) / after.dist;
    car.x = p.x + ux * WALL.maxDist;
    car.y = p.y + uy * WALL.maxDist;
    if (!wasScraping) car.speed *= WALL.speedFactor;
    car.angle += wrapAngle(p.heading - car.angle) * 0.25;
    car.scraping = true;
    if (fx) {
      fx.push({ kind: 'spark', x: car.x, y: car.y, life: 0.3 });
      fx.push({ kind: 'spark', x: car.x, y: car.y, life: 0.25 });
    }
  }

  // Drifting: hard steering at speed lays rubber and kicks up dust.
  if (Math.abs(input.steer) > 0.75 && Math.abs(car.speed) > 180 && !car.offTrack) {
    car.drifting = true;
    if (fx) {
      fx.push({ kind: 'skid', x: car.x, y: car.y, angle: car.angle, life: 4 });
    }
  }
  if (car.offTrack && Math.abs(car.speed) > 120) {
    if (fx) fx.push({ kind: 'dust', x: car.x, y: car.y, life: 0.7 });
  }
  if (car.offTrack && !wasOff && fx) fx.push({ kind: 'dust', x: car.x, y: car.y, life: 0.9 });

  car.distance += Math.abs(car.speed) * dt;
  // Progress from the car's own movement: the displacement projected onto
  // the track's direction where the car is. The nearest sample is only
  // asked where the tarmac is, never how far along it the car has got.
  const heading = headingAt(car.s);
  const along = (car.x - x0) * Math.cos(heading) + (car.y - y0) * Math.sin(heading);
  return advanceLap(car, LAPS, car.s + along / TRACK_LENGTH);
}

/**
 * A rival driver: follow the track's heading a little way ahead, brake
 * early where the track bends, and keep the field close with a whisper of
 * rubber-banding. `playerS` is your progress, for the catch-up only.
 * Each car holds the lateral offset it started with, so the field fans
 * out across the track instead of stacking on one line.
 */
export function driveAI(car, dt, playerS, rng) {
  if (car.finished) return { throttle: 0, brake: 1, steer: 0 };
  // Steer by the track's heading where the car is now, so the car turns
  // with the bend at full authority. The heading a little way ahead
  // turns before the car does: chasing it walks the car off the inside
  // of every gentle curve, a few pixels a step, all the way to the sand.
  // The feedforward below is what anticipates the bend, not the heading.
  const ahead = pointAt(car.s);
  const desired = ahead.heading;
  // Feedforward: the bend the car is in needs a turn rate of speed
  // times curvature, and a feedback loop alone only finds it after
  // lagging behind the tangent — that lag points the car off the line, a
  // little more every corner. So the steering carries the turn the bend
  // asks for, and the feedback only corrects what is left. The curvature
  // is read where the car is, not ahead: steering by a bend that has not
  // arrived yet turns the car early and walks it off the inside.
  const bend = curvatureAt(car.s);
  const feedforward = (car.speed * bend) / PLAYER.steerRateFast;
  let steer = Math.max(
    -1,
    Math.min(1, wrapAngle(desired - car.angle) * 6 + feedforward),
  );

  // Brake before a bend: the faster the corner, the earlier and harder.
  // Two limits: the tyres' grip, and the steering rate itself — a car
  // cannot turn faster than its wheel allows, whatever the grip says.
  let target = car.topSpeed;
  for (let d = 0.004; d < 0.12; d += 0.004) {
    const bendAhead = Math.abs(curvatureAt(car.s + d));
    if (bendAhead > 0.0012) {
      const cornerSpeed = Math.sqrt(GRIP / bendAhead);
      const steerSpeed = (PLAYER.steerRateFast * 0.75) / bendAhead;
      target = Math.min(target, cornerSpeed, steerSpeed);
    }
  }
  // Rubber-band: a car far behind finds a little pace, one far ahead eases.
  const gap = ((playerS - car.s + 1.5) % 1) - 0.5;
  target *= 1 + Math.max(-0.05, Math.min(0.05, gap * 0.12)) * car.skill;
  target *= car.skill;

  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 30 ? 0.9 : 0;

  // Off the tarmac, forget the racing line and drive at the nearest
  // bit of it: a car in the sand that keeps following the tangent
  // drives parallel to the track forever and never comes back.
  const near = nearestTo(car.x, car.y, car.sample ?? -1);
  if (near.dist > HALF_WIDTH - 4) {
    const p = pointAt(near.s);
    const back = Math.atan2(p.y - car.y, p.x - car.x);
    steer = Math.max(-1, Math.min(1, wrapAngle(back - car.angle) * 6));
  }
  return { throttle, brake, steer };
}

/** The autopilot that drives your car for the screenshots. */
export function driveAutopilot(car, dt, rng) {
  const input = driveAI({ ...car, skill: 1, topSpeed: PLAYER.topSpeed }, dt, car.s, rng);
  return input;
}

/** Rank the field: laps, then progress, then distance covered. */
export function rankField(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    if (Math.abs(a.s - b.s) > 0.5) return a.s < b.s ? -1 : 1;
    return b.s - a.s;
  });
}

/** Your place in the field, 1-based. */
export function playerPosition(cars) {
  return rankField(cars).findIndex((c) => c.isPlayer) + 1;
}

/** The car's size, for the renderer. */
export function carSize() {
  return CAR;
}
