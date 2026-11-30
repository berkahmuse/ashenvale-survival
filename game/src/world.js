// Ashenvale's world: the valley, its resources, its wolves, and the rules
// that move them. No drawing here — render.js reads this state only.
import {
  BERRY_FOOD, BUSH_BERRIES, BUSH_REGROW_SECONDS, DUSK_START, DAY_SECONDS,
  HATCHET_DAMAGE, HEARTH_COST, HEARTH_FUEL_SECONDS, HEARTH_LIGHT_RADIUS,
  HEARTH_REGEN_PER_SECOND, HEARTH_REPEL_RADIUS, HEARTH_STOKE_SECONDS,
  HUNGER_DRAIN_PER_SECOND, MEAT_FOOD, NIGHT_END, NIGHT_START, PLAYER_MAX_HP,
  PLAYER_MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, ROCK_HITS, ROCK_STONE,
  SPEAR_COST, SPEAR_DAMAGE, SPEAR_RANGE, STARVE_DAMAGE_PER_SECOND, STEP,
  SWING_ARC, SWING_COOLDOWN, SWING_RANGE, TREE_HITS, TREE_WOOD, WALL_COST,
  WOLF_BITE_COOLDOWN, WOLF_BITE_DAMAGE, WOLF_HP, WOLF_MEAT_DROP, WOLF_SPEED,
  WORLD_H, WORLD_W, WORLD_SEED_DEFAULT,
} from './config.js';
import { angleTo, clamp, distance, mulberry32, pick, range } from './random.js';

const TAU = Math.PI * 2;

export function daylight(timeOfDay) {
  const t = timeOfDay;
  if (t < 0.08) return 0.35 + (t / 0.08) * 0.55;
  if (t < DUSK_START) return 1;
  if (t < NIGHT_START) return 1 - ((t - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.78;
  if (t < NIGHT_END) return 0.22;
  return 0.22 + ((t - NIGHT_END) / (1 - NIGHT_END)) * 0.13;
}

export function isNight(world) {
  return world.timeOfDay >= NIGHT_START && world.timeOfDay < NIGHT_END;
}

export function createWorld(seed = WORLD_SEED_DEFAULT) {
  const world = {
    seed, tick: 0, timeOfDay: 0.06, day: 1,
    player: null, inv: null, trees: [], rocks: [], bushes: [],
    wolves: [], hearths: [], walls: [], pond: null, tufts: [], flowers: [],
    particles: [], floats: [], msgs: [], events: [],
    stats: { gathered: 0, kills: 0, hearthsBuilt: 0, wallsBuilt: 0 },
    weather: { storm: false, stormTimer: 0, nextStormIn: 100 },
    over: false, overReason: '',
    camera: { x: WORLD_W / 2, y: WORLD_H / 2 },
    spawnQueue: 0, spawnTimer: 0,
  };
  resetWorld(world, seed);
  return world;
}

export function resetWorld(world, seed = world.seed) {
  const rng = mulberry32(seed);
  world.seed = seed;
  world.tick = 0;
  world.timeOfDay = 0.06;
  world.day = 1;
  world.player = {
    x: WORLD_W / 2, y: WORLD_H / 2, hp: PLAYER_MAX_HP, hunger: PLAYER_MAX_HUNGER,
    face: -Math.PI / 2, swing: 0, swingAngle: 0, swingCooldown: 0, hasSpear: false,
    moving: false, hurtFlash: 0,
  };
  world.inv = { wood: 0, stone: 0, berry: 0, meat: 0 };
  world.trees = [];
  world.rocks = [];
  world.bushes = [];
  world.wolves = [];
  world.hearths = [];
  world.walls = [];
  world.particles = [];
  world.floats = [];
  world.msgs = [];
  world.events = [];
  world.stats = { gathered: 0, kills: 0, hearthsBuilt: 0, wallsBuilt: 0 };
  world.weather = { storm: false, stormTimer: 0, nextStormIn: range(rng, 90, 150) };
  world.over = false;
  world.overReason = '';
  world.camera = { x: world.player.x, y: world.player.y };
  world.spawnQueue = 0;
  world.spawnTimer = 0;

  world.pond = { x: WORLD_W * 0.22, y: WORLD_H * 0.24, rx: 190, ry: 120 };
  const clearOf = (x, y, r) => {
    if (distance(x, y, world.player.x, world.player.y) < 260) return false;
    const p = world.pond;
    const dx = (x - p.x) / (p.rx + r);
    const dy = (y - p.y) / (p.ry + r);
    return dx * dx + dy * dy > 1;
  };
  const scatter = (count, minGap, place) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (!clearOf(x, y, 60)) continue;
      let ok = true;
      for (const t of world.trees) if (distance(x, y, t.x, t.y) < minGap) { ok = false; break; }
      if (!ok) continue;
      for (const r of world.rocks) if (distance(x, y, r.x, r.y) < minGap) { ok = false; break; }
      if (!ok) continue;
      place(x, y);
      placed += 1;
    }
  };
  scatter(48, 110, (x, y) => world.trees.push({
    x, y, hits: TREE_HITS, alive: true, phase: rng() * TAU,
    kind: pick(rng, ['pine', 'pine', 'pine', 'birch', 'char']),
  }));
  scatter(24, 120, (x, y) => world.rocks.push({ x, y, hits: ROCK_HITS, alive: true, phase: rng() * TAU }));
  scatter(18, 130, (x, y) => world.bushes.push({ x, y, berries: BUSH_BERRIES, regrow: 0, phase: rng() * TAU }));
  for (let i = 0; i < 260; i += 1) {
    const x = range(rng, 40, WORLD_W - 40);
    const y = range(rng, 40, WORLD_H - 40);
    if (!clearOf(x, y, 20)) continue;
    world.tufts.push({ x, y, phase: rng() * TAU, kind: rng() < 0.7 ? 'grass' : 'ash' });
  }
  for (let i = 0; i < 40; i += 1) {
    const x = range(rng, 60, WORLD_W - 60);
    const y = range(rng, 60, WORLD_H - 60);
    if (!clearOf(x, y, 20)) continue;
    world.flowers.push({ x, y, phase: rng() * TAU, color: pick(rng, ['#e8e06a', '#d97b9c', '#e8a13c']) });
  }
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
  if (world.floats.length > 24) world.floats.shift();
}

function addMsg(world, text) {
  const last = world.msgs[world.msgs.length - 1];
  if (last && last.text === text) {
    // Same warning twice in a row is one warning, kept on screen longer.
    last.life = Math.max(last.life, 3);
    return;
  }
  world.msgs.push({ text, life: 4.5 });
  if (world.msgs.length > 4) world.msgs.shift();
}

function burst(world, x, y, kind, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + world.tick * 0.01;
    world.particles.push({
      x, y, vx: Math.cos(a) * speed * (0.5 + (i % 3) * 0.25), vy: Math.sin(a) * speed * 0.5 - 20,
      life: 0.5 + (i % 4) * 0.12, maxLife: 0.9, kind, size: 2 + (i % 3),
    });
  }
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
}

function solidAt(world, x, y, radius) {
  for (const t of world.trees) {
    if (!t.alive) continue;
    if (distance(x, y, t.x, t.y) < radius + 14) return true;
  }
  for (const r of world.rocks) {
    if (!r.alive) continue;
    if (distance(x, y, r.x, r.y) < radius + 18) return true;
  }
  for (const w of world.walls) {
    if (distance(x, y, w.x, w.y) < radius + 24) return true;
  }
  for (const h of world.hearths) {
    if (distance(x, y, h.x, h.y) < radius + 20) return true;
  }
  return false;
}

function moveWithCollision(world, e, dx, dy, radius) {
  const nx = clamp(e.x + dx, 40, WORLD_W - 40);
  if (!solidAt(world, nx, e.y, radius)) e.x = nx;
  const ny = clamp(e.y + dy, 40, WORLD_H - 40);
  if (!solidAt(world, e.x, ny, radius)) e.y = ny;
}

function nearestLitHearth(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const h of world.hearths) {
    if (h.fuel <= 0) continue;
    const d = distance(x, y, h.x, h.y);
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}

function swingAt(world, wx, wy) {
  const p = world.player;
  const rangePx = p.hasSpear ? SPEAR_RANGE : SWING_RANGE;
  p.swing = 1;
  p.swingAngle = angleTo(p.x, p.y, wx, wy);
  p.swingCooldown = SWING_COOLDOWN;
  p.face = p.swingAngle;

  let target = null;
  let targetKind = '';
  let bestScore = Infinity;
  const consider = (x, y, kind, ref) => {
    const dPlayer = distance(p.x, p.y, x, y);
    if (dPlayer > rangePx + 30) return;
    const dClick = distance(wx, wy, x, y);
    const score = dClick + dPlayer * 0.2;
    if (score < bestScore) { bestScore = score; target = ref; targetKind = kind; }
  };
  for (const t of world.trees) if (t.alive) consider(t.x, t.y, 'tree', t);
  for (const r of world.rocks) if (r.alive) consider(r.x, r.y, 'rock', r);
  for (const b of world.bushes) if (b.berries > 0) consider(b.x, b.y, 'bush', b);
  for (const w of world.wolves) consider(w.x, w.y, 'wolf', w);
  if (!target || bestScore > 210) return false;

  if (targetKind === 'tree') {
    target.hits -= 1;
    world.events.push('chop');
    burst(world, target.x, target.y - 10, 'leaf', 6, 60);
    if (target.hits <= 0) {
      target.alive = false;
      world.inv.wood += TREE_WOOD;
      world.stats.gathered += TREE_WOOD;
      addFloat(world, target.x, target.y - 30, `+${TREE_WOOD} wood`, '#e8c37a');
      burst(world, target.x, target.y, 'leaf', 14, 90);
      world.events.push('pickup');
    }
  } else if (targetKind === 'rock') {
    target.hits -= 1;
    world.events.push('mine');
    burst(world, target.x, target.y - 6, 'spark', 5, 70);
    if (target.hits <= 0) {
      target.alive = false;
      world.inv.stone += ROCK_STONE;
      world.stats.gathered += ROCK_STONE;
      addFloat(world, target.x, target.y - 30, `+${ROCK_STONE} stone`, '#c9cdd6');
      world.events.push('pickup');
    }
  } else if (targetKind === 'bush') {
    world.inv.berry += BUSH_BERRIES;
    world.stats.gathered += BUSH_BERRIES;
    target.berries = 0;
    target.regrow = BUSH_REGROW_SECONDS;
    addFloat(world, target.x, target.y - 24, `+${BUSH_BERRIES} emberberries`, '#e86a8a');
    burst(world, target.x, target.y - 8, 'berry', 6, 50);
    world.events.push('pickup');
  } else if (targetKind === 'wolf') {
    const dmg = p.hasSpear ? SPEAR_DAMAGE : HATCHET_DAMAGE;
    target.hp -= dmg;
    const ka = angleTo(p.x, p.y, target.x, target.y);
    target.x += Math.cos(ka) * 26;
    target.y += Math.sin(ka) * 26;
    burst(world, target.x, target.y, 'spark', 7, 80);
    world.events.push('hit');
    if (target.hp <= 0) {
      target.dead = true;
      world.inv.meat += WOLF_MEAT_DROP;
      world.stats.kills += 1;
      world.stats.gathered += WOLF_MEAT_DROP;
      addFloat(world, target.x, target.y - 24, `+${WOLF_MEAT_DROP} meat`, '#d98a5f');
      burst(world, target.x, target.y, 'ash', 12, 70);
      world.events.push('wolfDie');
    }
  }
  return true;
}

function tryCraftHearth(world) {
  const p = world.player;
  if (world.inv.wood < HEARTH_COST.wood || world.inv.stone < HEARTH_COST.stone) {
    addMsg(world, `Hearth needs ${HEARTH_COST.wood} wood + ${HEARTH_COST.stone} stone`);
    world.events.push('denied');
    return;
  }
  const x = p.x + Math.cos(p.face) * 46;
  const y = p.y + Math.sin(p.face) * 46;
  if (solidAt(world, x, y, 20)) {
    addMsg(world, 'No room for a hearth here');
    world.events.push('denied');
    return;
  }
  world.inv.wood -= HEARTH_COST.wood;
  world.inv.stone -= HEARTH_COST.stone;
  world.hearths.push({ x: clamp(x, 60, WORLD_W - 60), y: clamp(y, 60, WORLD_H - 60), fuel: HEARTH_FUEL_SECONDS, phase: world.tick * 0.01 });
  world.stats.hearthsBuilt += 1;
  addFloat(world, x, y - 30, 'Hearth built!', '#ffb347');
  addMsg(world, 'Hearth built — its light keeps the ashwolves back');
  burst(world, x, y, 'ember', 16, 60);
  world.events.push('craft');
}

function tryCraftWall(world) {
  const p = world.player;
  if (world.inv.wood < WALL_COST.wood) {
    addMsg(world, `Stake barricade needs ${WALL_COST.wood} wood`);
    world.events.push('denied');
    return;
  }
  const x = p.x + Math.cos(p.face) * 44;
  const y = p.y + Math.sin(p.face) * 44;
  if (solidAt(world, x, y, 24)) {
    addMsg(world, 'No room for a barricade here');
    world.events.push('denied');
    return;
  }
  world.inv.wood -= WALL_COST.wood;
  world.walls.push({ x: clamp(x, 60, WORLD_W - 60), y: clamp(y, 60, WORLD_H - 60), angle: p.face });
  world.stats.wallsBuilt += 1;
  addFloat(world, x, y - 26, 'Barricade raised', '#d8c49a');
  world.events.push('craft');
}

function tryCraftSpear(world) {
  const p = world.player;
  if (p.hasSpear) {
    addMsg(world, 'You already carry a spear');
    world.events.push('denied');
    return;
  }
  if (world.inv.wood < SPEAR_COST.wood || world.inv.stone < SPEAR_COST.stone) {
    addMsg(world, `Spear needs ${SPEAR_COST.wood} wood + ${SPEAR_COST.stone} stone`);
    world.events.push('denied');
    return;
  }
  world.inv.wood -= SPEAR_COST.wood;
  world.inv.stone -= SPEAR_COST.stone;
  p.hasSpear = true;
  addFloat(world, p.x, p.y - 30, 'Spear crafted!', '#e8e06a');
  addMsg(world, 'Spear crafted — longer reach, double damage');
  world.events.push('craft');
}

function tryEat(world, kind) {
  const p = world.player;
  if (world.inv[kind] <= 0) {
    addMsg(world, kind === 'berry' ? 'No emberberries to eat' : 'No meat to eat');
    world.events.push('denied');
    return;
  }
  if (p.hunger >= PLAYER_MAX_HUNGER) {
    addMsg(world, 'Already full');
    world.events.push('denied');
    return;
  }
  world.inv[kind] -= 1;
  p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + (kind === 'berry' ? BERRY_FOOD : MEAT_FOOD));
  addFloat(world, p.x, p.y - 30, kind === 'berry' ? `+${BERRY_FOOD} hunger` : `+${MEAT_FOOD} hunger`, '#9ed68a');
  world.events.push('eat');
}

function tryStoke(world) {
  const p = world.player;
  const h = nearestLitHearth(world, p.x, p.y, 110) || nearestHearthAny(world, p.x, p.y, 110);
  if (!h) {
    addMsg(world, 'No hearth nearby to stoke');
    world.events.push('denied');
    return;
  }
  if (world.inv.wood <= 0) {
    addMsg(world, 'Stoking needs 1 wood');
    world.events.push('denied');
    return;
  }
  world.inv.wood -= 1;
  h.fuel = Math.min(180, h.fuel + HEARTH_STOKE_SECONDS);
  if (h.fuel <= 0) h.fuel = HEARTH_STOKE_SECONDS;
  addFloat(world, h.x, h.y - 30, 'Fire stoked', '#ffb347');
  burst(world, h.x, h.y - 8, 'ember', 10, 55);
  world.events.push('craft');
}

function nearestHearthAny(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const h of world.hearths) {
    const d = distance(x, y, h.x, h.y);
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}

function spawnWolfPack(world, count) {
  const p = world.player;
  const rng = mulberry32(world.seed * 1000 + world.day * 77 + world.wolves.length + world.tick);
  for (let i = 0; i < count; i += 1) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = range(rng, 80, WORLD_W - 80); y = 80; }
    else if (edge === 1) { x = range(rng, 80, WORLD_W - 80); y = WORLD_H - 80; }
    else if (edge === 2) { x = 80; y = range(rng, 80, WORLD_H - 80); }
    else { x = WORLD_W - 80; y = range(rng, 80, WORLD_H - 80); }
    if (distance(x, y, p.x, p.y) < 500) { x = WORLD_W - x; y = WORLD_H - y; }
    world.wolves.push({ x, y, hp: WOLF_HP, biteCd: 0, phase: rng() * TAU, dead: false, circling: 1 });
  }
  if (count > 0) {
    world.events.push('howl');
    addMsg(world, count === 1 ? 'A howl in the dark — an ashwolf hunts!' : `Howls in the dark — ${count} ashwolves hunt!`);
  }
}

function updateWolves(world, dt) {
  const p = world.player;
  for (const w of world.wolves) {
    if (w.dead) continue;
    w.biteCd = Math.max(0, w.biteCd - dt);
    const dPlayer = distance(w.x, w.y, p.x, p.y);
    const hearth = nearestLitHearth(world, w.x, w.y, HEARTH_REPEL_RADIUS + 60);
    let tx;
    let ty;
    if (hearth && distance(p.x, p.y, hearth.x, hearth.y) < HEARTH_LIGHT_RADIUS) {
      // The player shelters in firelight: circle the hearth just outside it.
      const a = angleTo(hearth.x, hearth.y, w.x, w.y) + dt * 0.35 * w.circling;
      const r = HEARTH_REPEL_RADIUS + 18;
      tx = hearth.x + Math.cos(a) * r;
      ty = hearth.y + Math.sin(a) * r;
    } else {
      tx = p.x;
      ty = p.y;
    }
    const d = distance(w.x, w.y, tx, ty);
    if (d > 4) {
      const sp = WOLF_SPEED * (isNight(world) ? 1 : 0.85);
      const vx = ((tx - w.x) / d) * sp * dt;
      const vy = ((ty - w.y) / d) * sp * dt;
      moveWithCollision(world, w, vx, vy, 14);
    }
    if (dPlayer < PLAYER_RADIUS + 20 && w.biteCd <= 0) {
      w.biteCd = WOLF_BITE_COOLDOWN;
      p.hp -= WOLF_BITE_DAMAGE;
      p.hurtFlash = 0.5;
      addFloat(world, p.x, p.y - 30, `-${WOLF_BITE_DAMAGE}`, '#ff6a5e');
      burst(world, p.x, p.y, 'spark', 6, 70);
      world.events.push('hurt');
      if (p.hp <= 0) {
        p.hp = 0;
        world.over = true;
        world.overReason = 'Torn down by ashwolves in the dark.';
        world.events.push('gameover');
      }
    }
  }
  world.wolves = world.wolves.filter((w) => !w.dead);
}

// One fixed step of the sim. `act` carries this tick's player intent; the
// renderer never writes into the world, only this function does.
export function stepWorld(world, dt, act) {
  world.tick += 1;
  const p = world.player;
  if (world.over) {
    updateParticles(world, dt);
    return;
  }

  // Clock: one full day per DAY_SECONDS.
  const before = world.timeOfDay;
  world.timeOfDay += dt / DAY_SECONDS;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.events.push('dawn');
    addMsg(world, `Day ${world.day} — you survived the night`);
    addFloat(world, p.x, p.y - 34, `Day ${world.day}`, '#ffd97a');
  }
  if (before < NIGHT_START && world.timeOfDay >= NIGHT_START) {
    const pack = 1 + Math.ceil(world.day / 2);
    world.spawnQueue = pack;
    world.spawnTimer = 0;
  }
  if (world.spawnQueue > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnWolfPack(world, 1);
      world.spawnQueue -= 1;
      world.spawnTimer = 2.5;
    }
  }
  if (isNight(world) && world.wolves.length < 1 + world.day && world.tick % 1200 === 0) {
    spawnWolfPack(world, 1);
  }

  // Hunger, starvation, and slow healing by a lit hearth.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DAMAGE_PER_SECOND * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      world.over = true;
      world.overReason = 'Hunger took you before the wolves could.';
      world.events.push('gameover');
      return;
    }
  } else if (p.hunger > 40 && nearestLitHearth(world, p.x, p.y, HEARTH_LIGHT_RADIUS)) {
    p.hp = Math.min(PLAYER_MAX_HP, p.hp + HEARTH_REGEN_PER_SECOND * dt);
  }
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 4);

  // Movement.
  p.moving = act.mx !== 0 || act.my !== 0;
  if (p.moving) {
    p.face = Math.atan2(act.my, act.mx);
    moveWithCollision(world, p, act.mx * PLAYER_SPEED * dt, act.my * PLAYER_SPEED * dt, PLAYER_RADIUS);
  }

  // One-off actions.
  if (act.craft === 'hearth') tryCraftHearth(world);
  if (act.craft === 'wall') tryCraftWall(world);
  if (act.craft === 'spear') tryCraftSpear(world);
  if (act.eat === 'berry') tryEat(world, 'berry');
  if (act.eat === 'meat') tryEat(world, 'meat');
  if (act.stoke) tryStoke(world);
  if (act.swing && p.swingCooldown <= 0) swingAt(world, act.swingX, act.swingY);

  // Bushes regrow their berries.
  for (const b of world.bushes) {
    if (b.berries === 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = BUSH_BERRIES;
    }
  }

  // Hearths burn down; an ash storm burns them twice as fast.
  const burn = world.weather.storm ? 2 : 1;
  for (const h of world.hearths) {
    h.fuel = Math.max(0, h.fuel - dt * burn);
    if (h.fuel > 0 && world.tick % 6 === 0) {
      world.particles.push({
        x: h.x + (world.tick % 7) - 3, y: h.y - 12,
        vx: (world.tick % 5) - 2, vy: -46 - (world.tick % 20),
        life: 0.7, maxLife: 0.7, kind: 'ember', size: 2,
      });
    }
  }

  // Weather: an ash storm rolls in on a seeded schedule.
  const w = world.weather;
  if (w.storm) {
    w.stormTimer -= dt;
    if (w.stormTimer <= 0) {
      w.storm = false;
      w.nextStormIn = 90 + ((world.tick * 13) % 60);
      addMsg(world, 'The ash storm passes');
    }
  } else {
    w.nextStormIn -= dt;
    if (w.nextStormIn <= 0) {
      w.storm = true;
      w.stormTimer = 15;
      addMsg(world, 'Ash storm! The wind tears at your fire');
    }
  }

  updateWolves(world, dt);
  updateParticles(world, dt);

  // Floating texts and toasts fade.
  for (const f of world.floats) { f.life -= dt; f.y -= 22 * dt; }
  world.floats = world.floats.filter((f) => f.life > 0);
  for (const m of world.msgs) m.life -= dt;
  world.msgs = world.msgs.filter((m) => m.life > 0);

  // Camera eases after the player.
  const cam = world.camera;
  cam.x += (p.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (p.y - cam.y) * Math.min(1, dt * 5);
}

function updateParticles(world, dt) {
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'ash') pt.vx += 12 * dt;
    if (pt.kind === 'leaf') { pt.vy += 26 * dt; pt.vx += Math.sin(world.tick * 0.05 + pt.size) * 8 * dt; }
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  if (world.weather.storm && world.particles.length < 200) {
    for (let i = 0; i < 3; i += 1) {
      world.particles.push({
        x: world.camera.x + ((world.tick * 37 + i * 211) % 1400) - 700,
        y: world.camera.y + ((world.tick * 53 + i * 137) % 900) - 450,
        vx: -90 - (world.tick % 40), vy: 34 + (world.tick % 20),
        life: 1.6, maxLife: 1.6, kind: 'ash', size: 2 + (i % 2),
      });
    }
  }
}

export function worldSummary(world) {
  return {
    day: world.day,
    hp: Math.round(world.player.hp),
    hunger: Math.round(world.player.hunger),
    inv: { ...world.inv },
    kills: world.stats.kills,
    gathered: world.stats.gathered,
    hearths: world.stats.hearthsBuilt,
    wolves: world.wolves.length,
    night: isNight(world),
  };
}
