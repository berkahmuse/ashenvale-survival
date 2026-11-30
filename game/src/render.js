// Ashenvale's renderer: one canvas, one camera, one light pass. It reads
// the world and never writes into it, so a screenshot is a pure function
// of the world state plus the screen being shown.
import {
  HEARTH_LIGHT_RADIUS, PLAYER_RADIUS, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { daylight, isNight } from './world.js';
import { clamp, mulberry32 } from './random.js';

const TAU = Math.PI * 2;
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

function groundPatches(seed) {
  const rng = mulberry32(seed + 991);
  const patches = [];
  for (let i = 0; i < 90; i += 1) {
    patches.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      rx: 60 + rng() * 160, ry: 40 + rng() * 110,
      shade: rng(),
    });
  }
  return patches;
}

let patchCache = { seed: -1, patches: [] };

function drawGround(ctx, world, camX, camY) {
  ctx.fillStyle = '#5d6b43';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (patchCache.seed !== world.seed) patchCache = { seed: world.seed, patches: groundPatches(world.seed) };
  for (const p of patchCache.patches) {
    const sx = p.x - camX;
    const sy = p.y - camY;
    if (sx < -200 || sx > VIEW_W + 200 || sy < -200 || sy > VIEW_H + 200) continue;
    ctx.fillStyle = p.shade < 0.5 ? 'rgba(70, 84, 52, 0.55)' : 'rgba(104, 116, 74, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.rx, p.ry, 0, 0, TAU);
    ctx.fill();
  }
  // The clearing where Ash wakes: worn ash-grey earth.
  const cx = WORLD_W / 2 - camX;
  const cy = WORLD_H / 2 - camY;
  ctx.fillStyle = 'rgba(120, 110, 88, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 240, 170, 0, 0, TAU);
  ctx.fill();
  // Pond.
  const pond = world.pond;
  const px = pond.x - camX;
  const py = pond.y - camY;
  ctx.fillStyle = '#3f6d7a';
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#568a97';
  ctx.beginPath();
  ctx.ellipse(px - 20, py - 14, pond.rx * 0.72, pond.ry * 0.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 240, 245, 0.35)';
  ctx.beginPath();
  ctx.ellipse(px - 40, py - 30, 60, 16, -0.4, 0, TAU);
  ctx.fill();
  // Grass tufts, ash drifts and ember flowers.
  for (const t of world.tufts) {
    const sx = t.x - camX;
    const sy = t.y - camY;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.strokeStyle = t.kind === 'grass' ? '#6d7f4c' : '#9a958a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy);
    ctx.lineTo(sx - 5, sy - 7);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - 9);
    ctx.moveTo(sx + 4, sy);
    ctx.lineTo(sx + 5, sy - 7);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    const sx = f.x - camX;
    const sy = f.y - camY;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, TAU);
    ctx.fill();
  }
}

function drawTree(ctx, t, sx, sy, tick) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(sx + 6, sy + 8, 26, 10, 0, 0, TAU);
  ctx.fill();
  if (t.kind === 'char') {
    ctx.strokeStyle = '#241f1c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 10);
    ctx.lineTo(sx, sy - 34);
    ctx.moveTo(sx, sy - 18);
    ctx.lineTo(sx - 16, sy - 34);
    ctx.moveTo(sx, sy - 24);
    ctx.lineTo(sx + 15, sy - 40);
    ctx.moveTo(sx, sy - 30);
    ctx.lineTo(sx - 6, sy - 48);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = t.kind === 'birch' ? '#d8d2c4' : '#4a3826';
  ctx.fillRect(sx - 4, sy - 6, 8, 18);
  const sway = Math.sin(tick * 0.02 + t.phase) * 2;
  if (t.kind === 'birch') {
    ctx.fillStyle = '#8fae5a';
    ctx.beginPath();
    ctx.arc(sx + sway, sy - 26, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#a8c46e';
    ctx.beginPath();
    ctx.arc(sx + sway - 8, sy - 34, 16, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#2f4d2a';
    ctx.beginPath();
    ctx.moveTo(sx + sway - 26, sy - 6);
    ctx.lineTo(sx + sway, sy - 52);
    ctx.lineTo(sx + sway + 26, sy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c6136';
    ctx.beginPath();
    ctx.moveTo(sx + sway - 19, sy - 22);
    ctx.lineTo(sx + sway, sy - 62);
    ctx.lineTo(sx + sway + 19, sy - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b6f66';
    ctx.beginPath();
    ctx.moveTo(sx + sway - 8, sy - 48);
    ctx.lineTo(sx + sway, sy - 64);
    ctx.lineTo(sx + sway + 8, sy - 48);
    ctx.closePath();
    ctx.fill();
  }
  if (!t.alive) {
    ctx.strokeStyle = 'rgba(40, 30, 20, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy - 2);
    ctx.lineTo(sx + 12, sy - 2);
    ctx.stroke();
  }
}

function drawRock(ctx, r, sx, sy) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(sx + 4, sy + 8, 22, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8d9099';
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy + 8);
  ctx.lineTo(sx - 12, sy - 14);
  ctx.lineTo(sx + 8, sy - 18);
  ctx.lineTo(sx + 20, sy + 2);
  ctx.lineTo(sx + 10, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb8';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy - 14);
  ctx.lineTo(sx + 8, sy - 18);
  ctx.lineTo(sx + 2, sy - 4);
  ctx.closePath();
  ctx.fill();
  if (r.hits < 3) {
    ctx.strokeStyle = '#5c5f66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 12);
    ctx.lineTo(sx + 2, sy - 2);
    ctx.moveTo(sx + 6, sy - 12);
    ctx.lineTo(sx - 2, sy + 4);
    ctx.stroke();
  }
}

function drawBush(ctx, b, sx, sy, tick) {
  ctx.fillStyle = '#33502e';
  ctx.beginPath();
  ctx.arc(sx, sy - 4, 18, 0, TAU);
  ctx.arc(sx - 12, sy + 2, 12, 0, TAU);
  ctx.arc(sx + 12, sy + 2, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#40663a';
  ctx.beginPath();
  ctx.arc(sx - 4, sy - 8, 11, 0, TAU);
  ctx.fill();
  if (b.berries > 0) {
    const wob = Math.sin(tick * 0.05 + b.phase) * 1;
    ctx.fillStyle = '#e86a8a';
    for (const [ox, oy] of [[-10, -8], [4, -12], [12, -2], [-2, 2]]) {
      ctx.beginPath();
      ctx.arc(sx + ox + wob, sy + oy, 4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb3c2';
    ctx.beginPath();
    ctx.arc(sx - 10 + wob, sy - 9, 1.5, 0, TAU);
    ctx.fill();
  }
}

function drawWall(ctx, w, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(w.angle);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 30, 8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6b4e2e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -6);
  ctx.lineTo(26, -6);
  ctx.moveTo(-26, 4);
  ctx.lineTo(26, 4);
  ctx.moveTo(-26, -12);
  ctx.lineTo(26, 10);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a3e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, -6);
  ctx.lineTo(26, -6);
  ctx.stroke();
  ctx.restore();
}

function drawHearthBase(ctx, h, sx, sy) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10, 30, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7d7f88';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 22, sy + Math.sin(a) * 13, 6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#3a332c';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 16, 9, 0, 0, TAU);
  ctx.fill();
}

function drawFlame(ctx, h, sx, sy, tick) {
  if (h.fuel <= 0) {
    ctx.strokeStyle = '#5c564e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy);
    ctx.lineTo(sx + 10, sy);
    ctx.moveTo(sx - 8, sy - 6);
    ctx.lineTo(sx + 8, sy - 6);
    ctx.stroke();
    return;
  }
  const flick = Math.sin(tick * 0.25 + h.phase) * 3 + Math.sin(tick * 0.11) * 2;
  ctx.fillStyle = '#e86a1e';
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy + 2);
  ctx.quadraticCurveTo(sx - 12, sy - 18, sx + flick, sy - 30 - Math.abs(flick));
  ctx.quadraticCurveTo(sx + 12, sy - 16, sx + 11, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(sx - 7, sy + 2);
  ctx.quadraticCurveTo(sx - 7, sy - 12, sx + flick * 0.5, sy - 20);
  ctx.quadraticCurveTo(sx + 7, sy - 10, sx + 7, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 4, 3.5, 6, 0, 0, TAU);
  ctx.fill();
}

function drawWolf(ctx, w, sx, sy, tick, night, flip) {
  const bob = Math.sin(tick * 0.18 + w.phase) * 1.5;
  const f = flip < 0 ? -1 : 1;
  // At night the ashwolf is ash-pale so the threat still reads in the dark.
  const body = night ? '#8a8a94' : '#5a5a60';
  const dark = night ? '#6e6e78' : '#4a4a50';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 24, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 26, 13, 0, 0, TAU);
  ctx.fill();
  if (night) {
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Tail trails behind the direction of travel.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(sx - 24 * f, sy - 2 + bob);
  ctx.quadraticCurveTo(sx - 38 * f, sy - 8 + bob, sx - 30 * f, sy + 8 + bob);
  ctx.closePath();
  ctx.fill();
  // Head leads toward the player.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx + 22 * f, sy - 6 + bob, 11, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + 16 * f, sy - 14 + bob);
  ctx.lineTo(sx + 19 * f, sy - 24 + bob);
  ctx.lineTo(sx + 24 * f, sy - 14 + bob);
  ctx.closePath();
  ctx.moveTo(sx + 24 * f, sy - 14 + bob);
  ctx.lineTo(sx + 28 * f, sy - 24 + bob);
  ctx.lineTo(sx + 31 * f, sy - 13 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#ffb347' : '#2c2c30';
  ctx.beginPath();
  ctx.arc(sx + 25 * f, sy - 8 + bob, 2.4, 0, TAU);
  ctx.fill();
  if (night) {
    // Glowing eyes: a small halo so the hunter reads at a glance.
    const g = ctx.createRadialGradient(sx + 25 * f, sy - 8 + bob, 1, sx + 25 * f, sy - 8 + bob, 9);
    g.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    g.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx + 25 * f, sy - 8 + bob, 9, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath();
  ctx.arc(sx + 31 * f, sy - 4 + bob, 2.5, 0, TAU);
  ctx.fill();
  if (w.hp < 3) {
    ctx.fillStyle = '#3a3a40';
    ctx.fillRect(sx - 16, sy - 26 + bob, 32, 4);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(sx - 16, sy - 26 + bob, 32 * (w.hp / 3), 4);
  }
}

function drawPlayer(ctx, p, sx, sy, tick) {
  const bob = p.moving ? Math.sin(tick * 0.35) * 2 : Math.sin(tick * 0.05) * 0.8;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 16, 6, 0, 0, TAU);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#a33d33' : '#3f6b3a';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 10);
  ctx.quadraticCurveTo(sx - 14, sy - 8, sx, sy - 12);
  ctx.quadraticCurveTo(sx + 14, sy - 8, sx + 12, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33582f';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 10);
  ctx.lineTo(sx, sy - 2);
  ctx.lineTo(sx + 12, sy + 10);
  ctx.closePath();
  ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(sx, sy - 16 + bob * 0.4, 8.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d9b64a';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 20 + bob * 0.4, 14, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c39a2e';
  ctx.beginPath();
  ctx.arc(sx, sy - 21 + bob * 0.4, 6, Math.PI, TAU);
  ctx.fill();
  // Eyes look toward facing.
  const ex = Math.cos(p.face) * 2.5;
  const ey = Math.sin(p.face) * 2;
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath();
  ctx.arc(sx - 3 + ex, sy - 17 + ey + bob * 0.4, 1.4, 0, TAU);
  ctx.arc(sx + 3 + ex, sy - 17 + ey + bob * 0.4, 1.4, 0, TAU);
  ctx.fill();
  // Tool: hatchet or spear, swung on an arc while p.swing runs.
  const swingArc = p.swing > 0 ? Math.sin(p.swing * Math.PI) * 1.5 : 0;
  const toolAngle = p.swingAngle + (p.swing > 0 ? (1 - p.swing) * 1.6 - 0.8 : 0);
  const hx = sx + Math.cos(toolAngle) * 20;
  const hy = sy - 6 + Math.sin(toolAngle) * 20 - swingArc * 4;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(toolAngle + Math.PI / 2);
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -16);
    ctx.stroke();
    ctx.fillStyle = '#c9cdd6';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(-4, -14);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -8);
    ctx.stroke();
    ctx.fillStyle = '#9aa0ab';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, world, camX, camY) {
  for (const pt of world.particles) {
    const sx = pt.x - camX;
    const sy = pt.y - camY;
    if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    if (pt.kind === 'ember') ctx.fillStyle = `rgba(255, 179, 71, ${a})`;
    else if (pt.kind === 'leaf') ctx.fillStyle = `rgba(120, 160, 80, ${a})`;
    else if (pt.kind === 'spark') ctx.fillStyle = `rgba(255, 230, 120, ${a})`;
    else if (pt.kind === 'berry') ctx.fillStyle = `rgba(232, 106, 138, ${a})`;
    else ctx.fillStyle = `rgba(160, 155, 145, ${a * 0.8})`;
    ctx.fillRect(sx - pt.size / 2, sy - pt.size / 2, pt.size, pt.size);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  for (const f of world.floats) {
    const sx = f.x - camX;
    const sy = f.y - camY;
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = '#1d2416';
    ctx.fillText(f.text, sx + 1, sy + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, world, camX, camY) {
  const light = daylight(world.timeOfDay);
  const stormDim = world.weather.storm ? 0.08 : 0;
  const dark = clamp((1 - light) * 0.62 + stormDim, 0, 0.75);
  if (dark <= 0.01) return;
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.fillStyle = `rgba(7, 9, 28, ${dark})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const punch = (sx, sy, r, strength) => {
    const g = lightCtx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
    g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(sx, sy, r, 0, TAU);
    lightCtx.fill();
  };
  const p = world.player;
  punch(p.x - camX, p.y - camY, 150, 0.55);
  for (const h of world.hearths) {
    if (h.fuel > 0) punch(h.x - camX, h.y - camY, HEARTH_LIGHT_RADIUS, 0.95);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm hearth glow on top of the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const h of world.hearths) {
    if (h.fuel <= 0) continue;
    const sx = h.x - camX;
    const sy = h.y - camY;
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, HEARTH_LIGHT_RADIUS * 0.75);
    g.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
    g.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, HEARTH_LIGHT_RADIUS * 0.75, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2f26';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h - 4);
}

function drawHud(ctx, world, input) {
  const p = world.player;
  const inv = world.inv;
  // Top-left: health + hunger.
  bar(ctx, 16, 14, 250, 20, p.hp / 100, p.hp > 30 ? '#c0392b' : '#e74c3c', '♥ Health', `${Math.ceil(p.hp)}`);
  bar(ctx, 16, 40, 250, 20, p.hunger / 100, p.hunger > 25 ? '#7fb069' : '#d98a2b', '🍖 Hunger', `${Math.ceil(p.hunger)}`);
  // Top-center: day + clock dial.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  ctx.fillRect(cx - 150, 12, 300, 46);
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isNight(world) ? `Night ${world.day}` : `Day ${world.day}`, cx, 34);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#cfc8b4';
  ctx.fillText(world.weather.storm ? 'Ash storm — keep the fire fed' : 'Gather by day. Survive the night.', cx, 52);
  // Clock dial: a sun/moon dot travelling an arc.
  const dialX = cx + 132;
  const dialY = 35;
  ctx.strokeStyle = '#f5efe0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13, Math.PI, TAU);
  ctx.stroke();
  const a = Math.PI + world.timeOfDay * Math.PI;
  const dx = dialX + Math.cos(a) * 13;
  const dy = dialY + Math.sin(a) * 13;
  ctx.fillStyle = isNight(world) ? '#e8e6d0' : '#ffd97a';
  ctx.beginPath();
  ctx.arc(dx, dy, 5, 0, TAU);
  ctx.fill();
  // Top-right: wolves + gathered.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  ctx.fillRect(VIEW_W - 216, 14, 200, 46);
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`🐺 Slain: ${world.stats.kills}`, VIEW_W - 28, 33);
  ctx.fillText(`⛏ Gathered: ${world.stats.gathered}`, VIEW_W - 28, 53);

  // Bottom-left: inventory slots.
  const slots = [
    ['🪵', 'Wood', inv.wood],
    ['🪨', 'Stone', inv.stone],
    ['🫐', 'Berries', inv.berry],
    ['🍖', 'Meat', inv.meat],
    [p.hasSpear ? '🔱' : '🪓', p.hasSpear ? 'Spear' : 'Hatchet', p.hasSpear ? '✓' : '✓'],
  ];
  let sx = 16;
  for (const [icon, name, count] of slots) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
    ctx.fillRect(sx, VIEW_H - 62, 76, 48);
    ctx.font = '10px Georgia, serif';
    ctx.fillStyle = '#cfc8b4';
    ctx.textAlign = 'center';
    ctx.fillText(name, sx + 38, VIEW_H - 50);
    ctx.fillStyle = '#f5efe0';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(icon, sx + 38, VIEW_H - 30);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`${count}`, sx + 38, VIEW_H - 18);
    sx += 84;
  }

  // Bottom-right: crafting panel.
  const can = (cost) => Object.entries(cost).every(([k, v]) => inv[k] >= v);
  const rows = [
    ['1', 'Hearth', '5🪵 3🪨', can({ wood: 5, stone: 3 })],
    ['2', 'Barricade', '4🪵', can({ wood: 4 })],
    ['3', 'Spear', '3🪵 2🪨', p.hasSpear ? false : can({ wood: 3, stone: 2 })],
    ['F', 'Eat berry', '1🫐', inv.berry > 0],
    ['G', 'Eat meat', '1🍖', inv.meat > 0],
    ['R', 'Stoke fire', '1🪵', inv.wood > 0],
  ];
  const px = VIEW_W - 236;
  const py = VIEW_H - 24 - rows.length * 24;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  ctx.fillRect(px - 8, py - 22, 228, rows.length * 24 + 30);
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft & Use', px, py - 6);
  ctx.font = '13px Georgia, serif';
  rows.forEach(([key, name, cost, ok], i) => {
    const ry = py + 12 + i * 24;
    ctx.fillStyle = ok ? '#9ed68a' : '#8a8578';
    ctx.fillText(`[${key}]`, px, ry);
    ctx.fillStyle = ok ? '#f5efe0' : '#a9a294';
    ctx.fillText(name, px + 30, ry);
    ctx.textAlign = 'right';
    ctx.fillText(cost, px + 212, ry);
    ctx.textAlign = 'left';
  });

  // Messages (toasts) under the clock.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  world.msgs.forEach((m, i) => {
    const my = 78 + i * 22;
    ctx.globalAlpha = clamp(m.life, 0, 1);
    ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
    const w = ctx.measureText(m.text).width + 20;
    ctx.fillRect(cx - w / 2, my - 16, w, 20);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, cx, my);
  });
  ctx.globalAlpha = 1;

  // Mouse aim: a faint ring where the tool will land.
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 12, 0, TAU);
  ctx.stroke();

  // Controls hint: a pill floating just above the bottom HUD row, centred
  // in the free strip between the inventory and the crafting panel.
  const hint = 'WASD move · Click chop / mine / fight · 1 hearth · 2 barricade · 3 spear · F eat · R stoke · P pause · M mute';
  ctx.textAlign = 'center';
  ctx.font = '12px Georgia, serif';
  const hintW = ctx.measureText(hint).width + 24;
  const hintX = VIEW_W / 2;
  const hintY = VIEW_H - 74;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
  ctx.fillRect(hintX - hintW / 2, hintY - 14, hintW, 19);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.85)';
  ctx.fillText(hint, hintX, hintY);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(title, VIEW_W / 2, 250);
  ctx.fillStyle = '#f5efe0';
  ctx.font = '20px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 30));
}

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

// The sorted draw above is replaced by this explicit pass: renderFrame does
// the full pipeline — ground, depth-sorted entities, flames, particles,
// lighting, vignette, then the HUD or the screen overlay.
export function renderFrame(ctx, world, screen, input) {
  const camX = clamp(world.camera.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const camY = clamp(world.camera.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  drawGround(ctx, world, camX, camY);

  const items = [];
  const at = (e) => ({ x: e.x - camX, y: e.y - camY });
  for (const t of world.trees) if (t.alive) items.push({ y: t.y, draw: () => { const s = at(t); drawTree(ctx, t, s.x, s.y, world.tick); } });
  for (const r of world.rocks) if (r.alive) items.push({ y: r.y, draw: () => { const s = at(r); drawRock(ctx, r, s.x, s.y); } });
  for (const b of world.bushes) items.push({ y: b.y, draw: () => { const s = at(b); drawBush(ctx, b, s.x, s.y, world.tick); } });
  for (const w of world.walls) items.push({ y: w.y, draw: () => { const s = at(w); drawWall(ctx, w, s.x, s.y); } });
  for (const h of world.hearths) items.push({ y: h.y, draw: () => { const s = at(h); drawHearthBase(ctx, h, s.x, s.y); } });
  for (const w of world.wolves) items.push({ y: w.y, draw: () => { const s = at(w); drawWolf(ctx, w, s.x, s.y, world.tick, isNight(world), world.player.x < w.x ? -1 : 1); } });
  const p = world.player;
  items.push({ y: p.y, draw: () => { const s = at(p); drawPlayer(ctx, p, s.x, s.y, world.tick); } });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  for (const h of world.hearths) {
    const s = at(h);
    drawFlame(ctx, h, s.x, s.y, world.tick);
  }
  drawParticles(ctx, world, camX, camY);
  drawLighting(ctx, world, camX, camY);

  // Vignette.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (screen === SCREEN_TITLE) {
    overlay(ctx, 'ASHENVALE', [
      'Survive the long night in a valley of ash and ember.',
      'Chop wood · Mine stone · Pick emberberries · Raise a hearth',
      'The ashwolves come when the sun goes down.',
      '',
      'Click or press Enter to begin',
    ], '#ffb347');
  } else if (screen === SCREEN_OVER) {
    overlay(ctx, 'THE VALE KEEPS YOU', [
      world.overReason,
      `You survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'} · ${world.stats.kills} ashwolves slain · ${world.stats.gathered} gathered`,
      '',
      'Press R to try again',
    ], '#e86a5e');
  } else {
    drawHud(ctx, world, input);
    if (screen === SCREEN_PAUSED) {
      overlay(ctx, 'PAUSED', ['Press P to keep surviving'], '#f5efe0');
    }
  }
}
