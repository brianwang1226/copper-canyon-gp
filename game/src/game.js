// The race itself: the state machine, the input, the fixed-step loop.
// Screens: title -> countdown -> race -> finish. The world object is the
// single thing the renderer draws and the screenshot stager drives.

import {
  BEST_KEY,
  FIELD,
  LAPS,
  PLAYER,
  RIVALS,
  STEP,
  YOU,
} from './config.js';
import { makeRng } from './rng.js';
import { gridSlot } from './track.js';
import { driveAI, driveAutopilot, makeCar, playerPosition, rankField, stepCar } from './cars.js';
import { beep, initAudio, lapChime, thud, toggleMute, updateEngine } from './audio.js';
import { render } from './render.js';

/** A fresh race: six cars on the grid, clock at zero. */
export function newWorld(seed = 20261202) {
  const rng = makeRng(seed);
  const lanes = [0, -16, 16, -22, 22, 0];
  const cars = [];
  const specs = [YOU, ...RIVALS];
  for (let i = 0; i < specs.length; i += 1) {
    cars.push(makeCar(specs[i], gridSlot(i), i === 0, lanes[i]));
  }
  return {
    seed,
    rng,
    cars,
    screen: 'title',
    time: 0,
    raceTime: 0,
    lapStart: 0,
    bestLap: readBest(),
    lastLapTime: null,
    countdown: '3',
    countdownT: 0,
    message: '',
    messageT: 0,
    position: 6,
    standing: rankField(cars),
    fx: [],
    paused: false,
    muted: false,
    input: { up: false, down: false, left: false, right: false },
    shot: false,
  };
}

function readBest() {
  try {
    const v = window.localStorage.getItem(BEST_KEY);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}

function saveBest(t) {
  try {
    window.localStorage.setItem(BEST_KEY, String(t));
  } catch {
    // A best time is nice to have, never load-bearing.
  }
}

/** Your input this step: keyboard, or the autopilot in shot mode. */
function playerInput(world) {
  if (world.shot) return driveAutopilot(world.cars[0], STEP, world.rng);
  const k = world.input;
  return {
    throttle: k.up ? 1 : 0,
    brake: k.down ? 1 : 0,
    steer: (k.left ? -1 : 0) + (k.right ? 1 : 0),
  };
}

/** Step the race forward one fixed step. */
export function stepWorld(world, dt) {
  world.time += dt;
  if (world.messageT > 0) {
    world.messageT -= dt;
    if (world.messageT <= 0) world.message = '';
  }
  // Particles age and fade.
  for (let i = world.fx.length - 1; i >= 0; i -= 1) {
    world.fx[i].life -= dt;
    if (world.fx[i].life <= 0) world.fx.splice(i, 1);
  }
  if (world.screen === 'countdown') {
    world.countdownT -= dt;
    const n = Math.ceil(world.countdownT);
    const label = world.countdownT <= 0.5 ? 'GO!' : String(Math.max(1, n - 1));
    if (label !== world.countdown) {
      world.countdown = label;
      beep(label === 'GO!' ? 880 : 440, label === 'GO!' ? 0.25 : 0.12);
    }
    if (world.countdownT <= 0) {
      world.screen = 'race';
      world.countdown = 'GO!';
      world.message = 'GO!';
      world.messageT = 1;
    }
    return;
  }
  if (world.screen !== 'race') return;

  world.raceTime += dt;
  const player = world.cars[0];
  const input = playerInput(world);
  const ev = stepCar(player, input, dt, world.fx);
  if (player.scraping) thud();
  for (let i = 1; i < world.cars.length; i += 1) {
    const car = world.cars[i];
    const ev2 = stepCar(car, driveAI(car, dt, player.s, world.rng), dt, world.fx);
    if (ev2 === 'finish' && car.finishTime === null) car.finishTime = world.raceTime;
  }
  if (ev === 'lap' || ev === 'finish') {
    const lapTime = world.raceTime - world.lapStart;
    world.lapStart = world.raceTime;
    world.lastLapTime = lapTime;
    if (world.bestLap === null || lapTime < world.bestLap) {
      world.bestLap = lapTime;
      saveBest(lapTime);
    }
    if (ev === 'lap') {
      lapChime();
      world.message = player.lap === LAPS ? 'FINAL LAP!' : `LAP ${player.lap}`;
      world.messageT = 1.6;
    }
  }
  if (ev === 'finish') {
    player.finishTime = world.raceTime;
    world.screen = 'finish';
    world.message = '';
    beep(880, 0.2);
    setTimeout(() => beep(1174, 0.3), 180);
  }
  world.position = playerPosition(world.cars);
  world.standing = rankField(world.cars);
  updateEngine(
    Math.abs(player.speed) / PLAYER.topSpeed,
    input.throttle,
    player.drifting,
    player.offTrack,
  );
}

/** Start the countdown: lights, then GO. */
export function startRace(world) {
  if (world.screen !== 'title' && world.screen !== 'finish') return;
  const keepBest = world.bestLap;
  const keepShot = world.shot;
  const fresh = newWorld(world.seed);
  fresh.bestLap = keepBest;
  fresh.shot = keepShot;
  Object.assign(world, fresh);
  world.screen = 'countdown';
  world.countdown = '3';
  world.countdownT = 3.5;
  beep(440, 0.12);
}

/** Pause or resume. Returns the new paused state. */
export function togglePause(world) {
  if (world.screen !== 'race') return world.paused;
  world.paused = !world.paused;
  return world.paused;
}

/** Mute or unmute. Returns the new muted state. */
export function toggleMuteWorld(world) {
  world.muted = toggleMute();
  return world.muted;
}

/**
 * Bind keyboard and mouse to a world. `canvas` is the element to scale
 * clicks on; `onStart` fires when the player starts a race.
 */
export function bindInput(world, canvas, onStart) {
  const key = (e, down) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') world.input.up = down;
    else if (k === 'arrowdown' || k === 's') world.input.down = down;
    else if (k === 'arrowleft' || k === 'a') world.input.left = down;
    else if (k === 'arrowright' || k === 'd') world.input.right = down;
    else if (down && k === 'p') togglePause(world);
    else if (down && k === 'm') toggleMuteWorld(world);
    else if (down && k === 'r' && world.screen === 'finish') startRace(world);
    else if (down && (k === 'enter' || k === ' ')) {
      initAudio();
      startRace(world);
      if (onStart) onStart();
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  canvas.addEventListener('pointerdown', () => {
    initAudio();
    if (world.screen === 'title' || world.screen === 'finish') {
      startRace(world);
      if (onStart) onStart();
    }
  });
}

/** Run the game in the browser: fixed steps, render every frame. */
export function runGame(canvas, world) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!world.paused) {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, STEP);
        acc -= STEP;
      }
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
