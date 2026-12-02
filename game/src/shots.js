// The screenshot scenes behind ?shot=start|race|drift|finish. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by the same autopilot that drives your car, so the frame
// is what a short race really looks like and the same seed always gives
// the same frame. The drift scene then holds the wheel over through the
// hairpin, so the rubber it lays is real rubber.

import { STEP } from './config.js';
import { newWorld, startRace, stepWorld } from './game.js';
import { driveAutopilot, stepCar } from './cars.js';

const START_STEPS = 30;
const RACE_SECONDS = 24;
const DRIFT_SECONDS = 9;
const FINISH_LIMIT_SECONDS = 240;

/** Put the world on the grid, mid-countdown, for the title shot. */
function stageStart(world) {
  world.screen = 'title';
  world.message = '';
  return world;
}

/** Race the autopilot for a fixed time: a mid-pack battle on lap 2. */
function stageRace(world) {
  startRace(world);
  world.screen = 'race';
  world.countdownT = 0;
  const steps = Math.round(RACE_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
  return world;
}

/** Race to the sweeper, then hold the wheel over and lay rubber. */
function stageDrift(world) {
  startRace(world);
  world.screen = 'race';
  world.countdownT = 0;
  const steps = Math.round(DRIFT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
  // The sweeper is coming up: full lock, foot down, for a second and a half.
  const player = world.cars[0];
  for (let i = 0; i < 90; i += 1) {
    stepCar(player, { throttle: 1, brake: 0, steer: -1 }, STEP, world.fx);
  }
  world.message = 'DRIFT!';
  world.messageT = 99;
  return world;
}

/** Race until you cross the line on lap 3: the finish screen, real times. */
function stageFinish(world) {
  startRace(world);
  world.screen = 'race';
  world.countdownT = 0;
  const limit = Math.round(FINISH_LIMIT_SECONDS / STEP);
  for (let i = 0; i < limit; i += 1) {
    stepWorld(world, STEP);
    if (world.screen === 'finish') break;
  }
  if (world.screen !== 'finish') {
    // The autopilot should have finished by now; if it has not, the shot
    // still shows a race, never a blank frame.
    world.message = `LAP ${Math.min(world.cars[0].lap, 3)}`;
    world.messageT = 99;
  }
  return world;
}

/**
 * Set `world` to the named scene (start, race, drift or finish; any other
 * name is start) and mark it as a shot run, so the player input comes
 * from the autopilot and no sound is made.
 */
export function stageShot(name, seed) {
  const world = newWorld(seed);
  world.shot = true;
  if (name === 'race') return stageRace(world);
  if (name === 'drift') return stageDrift(world);
  if (name === 'finish') return stageFinish(world);
  return stageStart(world);
}

/** How many steps the start scene settles for (kept for the shot script). */
export function startSteps() {
  return START_STEPS;
}
