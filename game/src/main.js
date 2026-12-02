// Copper Canyon GP — boot. A normal visit plays the game; a visit with
// ?shot=start|race|drift|finish stages one screenshot scene instead,
// deterministically, and sets window.__shotReady when the frame is done.

import { bindInput, newWorld, runGame } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '20261202') || 20261202;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shot) {
  // A screenshot run: stage the scene off the clock, draw one frame, and
  // tell the shot script the frame is ready. No sound, no input.
  const world = stageShot(shot, seed);
  const ctx = canvas.getContext('2d');
  canvas.width = 1280;
  canvas.height = 720;
  const { render } = await import('./render.js');
  render(ctx, world);
  window.__shotReady = true;
  window.__shotWorld = world;
} else {
  const world = newWorld();
  bindInput(world, canvas);
  runGame(canvas, world);
}
