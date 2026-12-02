// Copper Canyon GP — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** How many cars race, you included. */
export const RACERS = 6;

/**
 * The circuit's centreline, as control points for a closed Catmull-Rom
 * spline. Start/finish sits on the long bottom straight (point 0), the cars
 * run right along the bottom, up the right side, left along the top, then
 * down the left side through the canyon switchback (points 10-13) before
 * the run back to the line. The shape is a lopsided loop with one tight
 * left-hander and one S: recognisable from a single screenshot.
 */
export const CONTROL = [
  [320, 588],
  [470, 608],
  [760, 608],
  [1000, 575],
  [1125, 465],
  [1135, 325],
  [1050, 205],
  [860, 155],
  [620, 150],
  [430, 178],
  [290, 235],
  [210, 340],
  [225, 460],
  [250, 545],
];

/** Half the track's width, in pixels: wide enough that a car holding its
 *  line through a bend stays on the tarmac, narrow enough that the sand
 *  beside it still punishes a mistake. */
export const HALF_WIDTH = 64;

/** A car's body, in pixels. */
export const CAR = { length: 34, width: 18 };

export const PLAYER = {
  /** Top speed on tarmac, pixels per second. */
  topSpeed: 400,
  /** Acceleration, pixels per second squared. */
  accel: 320,
  /** Braking deceleration. */
  brake: 640,
  /** Steering rate at low speed, radians per second. */
  steerRate: 3.4,
  /** Steering rate at top speed (less twitchy when fast). */
  steerRateFast: 2.6,
};

/** Rival cars: same physics, each with its own top speed and nerve. */
export const RIVALS = [
  { name: 'Mara', number: 12, color: '#e5484d', topSpeed: 392, skill: 0.97 },
  { name: 'Juno', number: 23, color: '#3a86ff', topSpeed: 385, skill: 0.94 },
  { name: 'Kip', number: 31, color: '#2ec4b6', topSpeed: 378, skill: 0.9 },
  { name: 'Sable', number: 44, color: '#9b5de5', topSpeed: 370, skill: 0.86 },
  { name: 'Rook', number: 58, color: '#f1fa8c', topSpeed: 362, skill: 0.82 },
];

export const YOU = { name: 'You', number: 7, color: '#ff7b00' };

/** Off the tarmac: sand drags, so a shortcut through the desert costs time. */
export const OFFTRACK = {
  /** Top speed multiplier on sand. */
  topSpeedFactor: 0.45,
  /** Extra drag per second on sand. */
  drag: 1.6,
};

/** Wall scrape: how much speed a kiss with the canyon wall costs. */
export const WALL = { speedFactor: 0.55, maxDist: HALF_WIDTH + 8 };

/** Boost pads: two glowing strips on the main straight, with a long run
 *  after them before the next corner, so a boosted car can brake. */
export const BOOST_PADS = [
  { x: 520, y: 606, w: 90, h: 30, angle: 0 },
  { x: 700, y: 607, w: 90, h: 30, angle: 0 },
];
export const BOOST = { add: 200, topSpeed: 520, cooldown: 2.5 };

/** How far ahead, in track progress, a driver aims (0..1 of a lap). */
export const LOOKAHEAD = 0.02;

/** Cornering: lateral acceleration the tyres hold before the car must slow. */
export const GRIP = 320;

/** Pixels per second shown as one km/h on the speed readout. */
export const KMH = 0.55;

export const PALETTE = {
  sand: '#d9a05b',
  sandDark: '#c78d4a',
  sandLight: '#e2b275',
  rock: '#8a6a4b',
  cactus: '#4d7c4f',
  asphalt: '#3d3f45',
  asphaltInner: '#46484f',
  edgeLine: '#f5f1e6',
  centreLine: '#e8c832',
  kerbRed: '#d64541',
  kerbWhite: '#f5f1e6',
  startLine: '#f5f1e6',
  boost: '#37e0e6',
  hudPanel: 'rgba(16, 18, 24, 0.82)',
  hudText: '#f5f1e6',
  hudMuted: '#c9c2b2',
  hudAccent: '#ffb347',
  title: '#ffb347',
  text: '#f5f1e6',
  muted: '#c9c2b2',
  skid: 'rgba(20, 16, 12, 0.4)',
  dust: 'rgba(222, 184, 130, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best time is kept between visits (this browser only). */
export const BEST_KEY = 'copper-canyon-gp.best';
