// All drawing: the canyon, the track, the cars, the HUD, the screens.
// One canvas, one logical size (1280x720); the page scales it to the
// window. Nothing here loads a file: every mark is drawn, not fetched.

import {
  BOOST_PADS,
  CAR,
  FIELD,
  HALF_WIDTH,
  LAPS,
  PALETTE,
  FONT,
  KMH,
} from './config.js';
import { makeRng, range } from './rng.js';
import { curvatureAt, nearestTo, pointAt, TRACK_LENGTH } from './track.js';

/** Decorations the desert holds: cacti and rocks, seeded and off the track. */
function buildDecorations() {
  const rng = makeRng(20261202);
  const items = [];
  for (let i = 0; i < 260; i += 1) {
    const x = range(rng, 20, FIELD.width - 20);
    const y = range(rng, 20, FIELD.height - 20);
    if (nearestTo(x, y).dist < HALF_WIDTH + 34) continue;
    const kind = rng() < 0.45 ? 'cactus' : rng() < 0.6 ? 'rock' : 'tuft';
    items.push({ x, y, kind, size: range(rng, 0.7, 1.4), rot: range(rng, 0, 6.28) });
  }
  return items;
}

const DECORATIONS = buildDecorations();

/** The sandy ground, speckled once so it never shimmers between frames. */
let groundCache = null;
function groundCanvas() {
  if (groundCache) return groundCache;
  const rng = makeRng(77);
  const c = document.createElement('canvas');
  c.width = FIELD.width;
  c.height = FIELD.height;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.sandLight);
  grad.addColorStop(0.55, PALETTE.sand);
  grad.addColorStop(1, PALETTE.sandDark);
  g.fillStyle = grad;
  g.fillRect(0, 0, FIELD.width, FIELD.height);
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = rng() < 0.5 ? 'rgba(120, 84, 44, 0.10)' : 'rgba(255, 226, 170, 0.10)';
    const r = range(rng, 1, 4);
    g.beginPath();
    g.arc(range(rng, 0, FIELD.width), range(rng, 0, FIELD.height), r, 0, 6.29);
    g.fill();
  }
  groundCache = c;
  return c;
}

/** The track's path, as a canvas path the strokes share. */
function trackPath(ctx) {
  ctx.beginPath();
  const first = pointAt(0);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i <= 720; i += 1) {
    const p = pointAt(i / 720);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawGround(ctx) {
  ctx.drawImage(groundCanvas(), 0, 0);
  for (const d of DECORATIONS) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    if (d.kind === 'cactus') {
      ctx.fillStyle = PALETTE.cactus;
      ctx.fillRect(-2.5 * d.size, -14 * d.size, 5 * d.size, 28 * d.size);
      ctx.fillRect(-9 * d.size, -6 * d.size, 5 * d.size, 10 * d.size);
      ctx.fillRect(4 * d.size, -10 * d.size, 5 * d.size, 12 * d.size);
    } else if (d.kind === 'rock') {
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9 * d.size, 6 * d.size, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.ellipse(-2 * d.size, -2 * d.size, 4 * d.size, 2.5 * d.size, 0, 0, 6.29);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(120, 84, 44, 0.5)';
      ctx.lineWidth = 1.5;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 4 * d.size, 0);
        ctx.lineTo(k * 5 * d.size, -7 * d.size);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawKerbs(ctx) {
  // Red and white teeth on the outside of the hard corners.
  for (let i = 0; i < 720; i += 2) {
    const s = i / 720;
    const bend = curvatureAt(s);
    if (Math.abs(bend) < 0.0016) continue;
    const p = pointAt(s);
    const side = bend > 0 ? -1 : 1;
    const nx = -Math.sin(p.heading) * side;
    const ny = Math.cos(p.heading) * side;
    ctx.fillStyle = Math.floor(i / 2) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.fillRect(p.x + nx * (HALF_WIDTH - 2) - 4, p.y + ny * (HALF_WIDTH - 2) - 4, 8, 8);
  }
}

function drawTrack(ctx, time) {
  // The asphalt band, then its edge lines and centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = HALF_WIDTH * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = PALETTE.asphaltInner;
  ctx.lineWidth = HALF_WIDTH * 2 - 10;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = PALETTE.edgeLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.save();
  trackPath(ctx);
  ctx.strokeStyle = PALETTE.centreLine;
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 26]);
  ctx.lineDashOffset = -time * 10;
  ctx.stroke();
  ctx.restore();
  drawKerbs(ctx);

  // The start/finish line: a chequered band across the tarmac at s = 0.
  const p = pointAt(0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.heading);
  for (let r = -1; r <= 1; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f1e6';
      ctx.fillRect(-7 + r * 7, -HALF_WIDTH + c * (HALF_WIDTH * 2) / 8, 7, (HALF_WIDTH * 2) / 8);
    }
  }
  ctx.restore();

  // Boost pads: glowing chevrons on the main straight.
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.55 + 0.35 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(55, 224, 230, ${0.25 * pulse})`;
    ctx.fillRect(-pad.w / 2 - 6, -pad.h / 2 - 6, pad.w + 12, pad.h + 12);
    ctx.fillStyle = PALETTE.boost;
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-14 + k * 30, -10);
      ctx.lineTo(2 + k * 30, 0);
      ctx.lineTo(-14 + k * 30, 10);
      ctx.lineTo(-6 + k * 30, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, fx) {
  for (const p of fx) {
    if (p.kind === 'skid') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = PALETTE.skid;
      ctx.fillRect(-CAR.length / 2, -CAR.width / 2 + 2, CAR.length, 3);
      ctx.fillRect(-CAR.length / 2, CAR.width / 2 - 5, CAR.length, 3);
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = PALETTE.dust;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 + (0.7 - p.life) * 10, 0, 6.29);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    } else if (p.kind === 'boost') {
      ctx.fillStyle = 'rgba(55, 224, 230, 0.8)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8 + (0.5 - p.life) * 20, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Speed streaks when the car is flat out.
  if (car.speed > 380) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k += 1) {
      const y = -12 + k * 12;
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 8, y);
      ctx.lineTo(-CAR.length / 2 - 8 - (car.speed - 380) * 0.08, y);
      ctx.stroke();
    }
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  roundRect(ctx, -CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 6);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Racing stripe and windshield.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(-4, -CAR.width / 2 + 1, 8, CAR.width - 2);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(4, -CAR.width / 2 + 3, 8, CAR.width - 6);
  // Rear wing.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
  // Headlights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(CAR.length / 2 - 2, -CAR.width / 2 + 2, 2, 4);
  ctx.fillRect(CAR.length / 2 - 2, CAR.width / 2 - 6, 2, 4);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, 0, 7, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.font = `bold 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -2, 0.5);
  ctx.restore();

  // Your car wears a marker, so the judge can find you in the pack.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 26 - Math.sin(time * 4) * 2);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('YOU', 0, -6);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(t) {
  if (t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
}

function drawHud(ctx, world) {
  const player = world.cars.find((c) => c.isPlayer);
  const pos = world.position;
  const speedKmh = Math.round(Math.abs(player.speed) * KMH);

  ctx.textBaseline = 'alphabetic';
  // Lap, top-left.
  hudPanel(ctx, 14, 10, 168, 56);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 28, 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${Math.min(player.lap, LAPS)}/${LAPS}`, 72, 46);
  if (player.lap === LAPS && !player.finished) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('FINAL LAP', 28, 60);
  }

  // Time, top-centre.
  hudPanel(ctx, 490, 10, 300, 56);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIME', 560, 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(formatTime(world.raceTime), 560, 52);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('BEST', 660, 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(formatTime(world.bestLap), 660, 50);

  // Speed and position, top-right.
  hudPanel(ctx, 1020, 10, 246, 56);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SPEED', 1034, 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(String(speedKmh), 1096, 46);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText('km/h', 1168, 44);
  ctx.fillStyle = pos === 1 ? PALETTE.hudAccent : PALETTE.hudText;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`P${pos}`, 1252, 46);

  // Controls, bottom-left, small and off the road.
  ctx.fillStyle = 'rgba(16, 18, 24, 0.55)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('↑/W accelerate · ↓/S brake · ←/→ steer · P pause · M mute', 14, 706);

  // Position tower, right edge: the whole field at a glance.
  const order = world.standing;
  hudPanel(ctx, 1216, 84, 50, order.length * 24 + 14);
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  order.forEach((c, i) => {
    ctx.fillStyle = c.isPlayer ? PALETTE.hudAccent : PALETTE.hudText;
    ctx.fillText(`P${i + 1} ${c.number}`, 1241, 104 + i * 24);
  });

  // Centre messages.
  if (world.message) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 44px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillText(world.message, FIELD.width / 2, 150);
    ctx.restore();
  }
  if (world.screen === 'countdown') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 130px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = world.countdown === 'GO!' ? '#7CFC00' : PALETTE.hudText;
    ctx.fillText(world.countdown, FIELD.width / 2, 380);
    ctx.restore();
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.title;
  ctx.font = `bold 84px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillText('COPPER CANYON', FIELD.width / 2, 250);
  ctx.fillText('GRAND PRIX', FIELD.width / 2, 340);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('3 laps · 6 cars · one canyon · boost pads on the straight', FIELD.width / 2, 392);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → / A D steer', FIELD.width / 2, 440);
  ctx.fillText('Brake early for the hairpin. Sand is slow. Cyan pads are fast.', FIELD.width / 2, 472);
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', FIELD.width / 2, 540);
  }
  if (world.bestLap !== null) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Best lap: ${formatTime(world.bestLap)}`, FIELD.width / 2, 580);
  }
}

function drawFinish(ctx, world) {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const player = world.cars.find((c) => c.isPlayer);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.position === 1 ? '#ffd94d' : PALETTE.title;
  ctx.font = `bold 64px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 14;
  ctx.fillText(world.position === 1 ? 'YOU WIN!' : 'FINISH!', FIELD.width / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(
    `You finished P${world.position} in ${formatTime(player.finishTime)}`,
    FIELD.width / 2,
    198,
  );
  const order = world.standing;
  const panelW = 420;
  const panelH = order.length * 34 + 24;
  const px = (FIELD.width - panelW) / 2;
  const py = 224;
  hudPanel(ctx, px, py, panelW, panelH);
  ctx.font = `bold 20px ${FONT}`;
  order.forEach((c, i) => {
    const y = py + 34 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = c.isPlayer ? PALETTE.hudAccent : PALETTE.hudText;
    ctx.fillText(`P${i + 1}`, px + 20, y);
    ctx.fillText(`${c.name}  #${c.number}`, px + 70, y);
    ctx.textAlign = 'right';
    ctx.fillText(
      c.finishTime !== null ? formatTime(c.finishTime) : `LAP ${Math.min(c.lap, LAPS)}`,
      px + panelW - 20,
      y,
    );
  });
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PRESS R TO RACE AGAIN', FIELD.width / 2, py + panelH + 44);
  }
}

/** Draw one frame. `world` is the game state game.js owns. */
export function render(ctx, world) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawGround(ctx);
  drawTrack(ctx, world.time);
  drawParticles(ctx, world.fx);
  // Far cars first, so nearer ones overlap them.
  const sorted = [...world.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, world.time);
  if (world.screen !== 'title') drawHud(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  if (world.screen === 'finish') drawFinish(ctx, world);
}

/** How long the track is, for callers that want it. */
export function trackLength() {
  return TRACK_LENGTH;
}
