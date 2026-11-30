// Ashenvale — entry point. Wires input to the world, steps the sim on a
// fixed clock, and draws every frame. With ?shot= in the URL it stages one
// deterministic scene instead and renders it once for a screenshot.
import { STEP, VIEW_H, VIEW_W, WORLD_H, WORLD_W, WORLD_SEED_DEFAULT } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { renderFrame, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput, moveVector } from './input.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || WORLD_SEED_DEFAULT) || WORLD_SEED_DEFAULT;
const shotName = params.get('shot');
const input = createInput(canvas);

let world;
let screen;

function playEventSounds() {
  for (const e of world.events) {
    if (e === 'chop') sfx.chop();
    else if (e === 'mine') sfx.mine();
    else if (e === 'pickup') sfx.pickup();
    else if (e === 'eat') sfx.eat();
    else if (e === 'craft') sfx.craft();
    else if (e === 'hit') sfx.hit();
    else if (e === 'hurt') sfx.hurt();
    else if (e === 'wolfDie') sfx.wolfDie();
    else if (e === 'howl') sfx.howl();
    else if (e === 'dawn') sfx.dawn();
    else if (e === 'gameover') sfx.gameOver();
    else if (e === 'denied') sfx.denied();
  }
  world.events.length = 0;
}

function camOrigin() {
  return {
    x: clamp(world.camera.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(world.camera.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

// Build this tick's player intent from keys and clicks.
function readAction() {
  const mv = moveVector(input);
  const act = {
    mx: mv.x, my: mv.y, swing: false, swingX: 0, swingY: 0,
    craft: null, eat: null, stoke: false,
  };
  const cam = camOrigin();
  if (input.consumePress('Digit1')) act.craft = 'hearth';
  if (input.consumePress('Digit2')) act.craft = 'wall';
  if (input.consumePress('Digit3')) act.craft = 'spear';
  if (input.consumePress('KeyF')) act.eat = 'berry';
  if (input.consumePress('KeyG')) act.eat = 'meat';
  if (input.consumePress('KeyR')) act.stoke = true;
  const click = input.clicks.shift();
  if (click) {
    act.swing = true;
    act.swingX = click.x + cam.x;
    act.swingY = click.y + cam.y;
    world.player.face = Math.atan2(act.swingY - world.player.y, act.swingX - world.player.x);
  } else if (input.mouseDown && world.player.swingCooldown <= 0) {
    // Holding the mouse keeps swinging toward the cursor.
    act.swing = true;
    act.swingX = input.mouseX + cam.x;
    act.swingY = input.mouseY + cam.y;
  }
  if (input.consumePress('Space')) {
    act.swing = true;
    act.swingX = input.mouseX + cam.x;
    act.swingY = input.mouseY + cam.y;
  }
  return act;
}

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (input.consumePress('KeyM')) toggleMute();
  if (screen === SCREEN_TITLE) {
    if (input.consumePress('Enter') || input.consumePress('Space') || input.clicks.shift()) {
      ensureAudio();
      screen = SCREEN_PLAY;
    }
    // A living backdrop: the valley breathes behind the title.
    acc += dt * 0.5;
    while (acc >= STEP) {
      acc -= STEP;
      stepWorld(world, STEP, { mx: 0, my: 0, swing: false, swingX: 0, swingY: 0, craft: null, eat: null, stoke: false });
      world.events.length = 0;
    }
    renderFrame(ctx, world, SCREEN_TITLE, input);
    return;
  }

  if (screen === SCREEN_OVER) {
    if (input.consumePress('KeyR') || input.consumePress('Enter')) {
      resetWorld(world, (world.seed * 31 + 17) % 100000);
      screen = SCREEN_PLAY;
    }
    renderFrame(ctx, world, SCREEN_OVER, input);
    return;
  }

  if (input.consumePress('KeyP')) {
    screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
  }
  if (screen === SCREEN_PAUSED) {
    renderFrame(ctx, world, SCREEN_PAUSED, input);
    return;
  }

  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 8) {
    acc -= STEP;
    guard += 1;
    const act = readAction();
    stepWorld(world, STEP, act);
    playEventSounds();
    if (world.over) {
      screen = SCREEN_OVER;
      break;
    }
  }
  renderFrame(ctx, world, SCREEN_PLAY, input);
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, and stop. The frame is
  // a pure function of the seed, so re-running gives the same pixels.
  const staged = stageShot(shotName, seed);
  world = staged.world;
  screen = staged.screen;
  renderFrame(ctx, world, screen, input);
  window.__shotReady = true;
  window.__ashenvale = { world, screen };
} else {
  world = createWorld(seed);
  screen = SCREEN_TITLE;
  window.__ashenvale = { world, screen };
  requestAnimationFrame(frame);
}

// Mute state on the page title for a quick visual check.
document.title = `Ashenvale — Survive the Long Night${isMuted() ? ' (muted)' : ''}`;
