// The screenshot scenes behind ?shot=title|day|night|dawn. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (gather nearest, craft when affordable, shelter by
// the hearth at night and swing at wolves that come close), so the frame is
// what real play looks like and the same seed always gives the same frame.
import { STEP, WORLD_H, WORLD_W } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { distance } from './random.js';

const DAY_SECONDS = 26;
const NIGHT_SECONDS = 16;
const LONG_NIGHT_SECONDS = 40;

function nearestOf(world, list, alive) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const e of list) {
    if (alive && !e.alive) continue;
    if (e.berries !== undefined && e.berries <= 0) continue;
    const d = distance(p.x, p.y, e.x, e.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best ? { e: best, d: bestD } : null;
}

function nearestWolf(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const w of world.wolves) {
    const d = distance(p.x, p.y, w.x, w.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best ? { e: best, d: bestD } : null;
}

// One autopilot tick: where to walk, what to swing at, what to craft.
function autopilot(world) {
  const p = world.player;
  const inv = world.inv;
  const act = { mx: 0, my: 0, swing: false, swingX: p.x, swingY: p.y, craft: null, eat: null, stoke: false };
  const moveToward = (x, y, stopAt) => {
    const d = distance(p.x, p.y, x, y);
    if (d <= stopAt) return true;
    act.mx = (x - p.x) / d;
    act.my = (y - p.y) / d;
    return false;
  };

  if (p.hunger < 45 && inv.berry > 0) act.eat = 'berry';
  else if (p.hunger < 30 && inv.meat > 0) act.eat = 'meat';

  const wolf = nearestWolf(world);
  if (wolf && wolf.d < 320) {
    if (wolf.d < 130) {
      act.swing = true;
      act.swingX = wolf.e.x;
      act.swingY = wolf.e.y;
    } else {
      moveToward(wolf.e.x, wolf.e.y, 110);
    }
    return act;
  }

  const hearth = world.hearths.find((h) => h.fuel > 0);
  const night = world.timeOfDay >= 0.68 && world.timeOfDay < 0.95;
  if (night && hearth) {
    const dHearth = distance(p.x, p.y, hearth.x, hearth.y);
    if (dHearth > 120) {
      moveToward(hearth.x, hearth.y, 100);
      return act;
    }
    if (hearth.fuel < 60 && inv.wood > 0 && dHearth <= 100) act.stoke = true;
  }

  if (!hearth && inv.wood >= 5 && inv.stone >= 3) {
    act.craft = 'hearth';
    return act;
  }
  if (hearth && !p.hasSpear && inv.wood >= 3 && inv.stone >= 2) {
    act.craft = 'spear';
    return act;
  }
  if (hearth && world.walls.length < 1 && inv.wood >= 4) {
    act.craft = 'wall';
    return act;
  }

  const tree = nearestOf(world, world.trees, true);
  const rock = nearestOf(world, world.rocks, true);
  const bush = nearestOf(world, world.bushes, false);
  let target = null;
  let targetD = Infinity;
  // Berries first when hungry, else the nearest thing worth swinging at.
  const wantBush = p.hunger < 70 && bush;
  const pick = (cand) => {
    if (cand && cand.d < targetD) { target = cand.e; targetD = cand.d; }
  };
  if (wantBush) pick(bush);
  pick(tree);
  pick(rock);
  if (!wantBush) pick(bush);
  if (!target) return act;
  if (targetD < 110) {
    act.swing = true;
    act.swingX = target.x;
    act.swingY = target.y;
  } else {
    moveToward(target.x, target.y, 95);
  }
  return act;
}

function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.over) break;
    stepWorld(world, STEP, autopilot(world));
  }
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'day') {
    runFor(world, DAY_SECONDS);
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    runFor(world, DAY_SECONDS + 12);
    world.timeOfDay = 0.7;
    runFor(world, NIGHT_SECONDS);
    return { world, screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'dawn') {
    runFor(world, DAY_SECONDS + 12);
    world.timeOfDay = 0.7;
    runFor(world, LONG_NIGHT_SECONDS);
    if (!world.over) {
      // Morning of the next day: the sun is coming back up.
      world.timeOfDay = 0.02;
      runFor(world, 6);
    }
    return { world, screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Title: a quiet dawn in the clearing, nothing swung yet.
  resetWorld(world, seed);
  world.timeOfDay = 0.04;
  for (let i = 0; i < Math.round(4 / STEP); i += 1) {
    stepWorld(world, STEP, { mx: 0, my: 0, swing: false, swingX: 0, swingY: 0, craft: null, eat: null, stoke: false });
  }
  return { world, screen: SCREEN_TITLE };
}

export { WORLD_W, WORLD_H };
