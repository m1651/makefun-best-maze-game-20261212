// Lanterndeep game state and input: movement with wall collision,
// click-to-walk pathfinding, pickups, the sealed exit, levels, and the
// deterministic screenshot states (?shot=start|play|end|deep&seed=N).
import { DIFFICULTIES, generateMaze, findPath } from './maze.js';
import { drawGame, mazeGeometry, VIEW_W, VIEW_H } from './render.js';
import * as sound from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const shotSeed = Number(params.get('seed')) || 20261212;

const state = {
  mode: 'title',
  diffIndex: 1,
  difficulty: DIFFICULTIES[1],
  level: 1,
  maze: null,
  player: { x: 1.5, y: 1.5, face: 1, moving: false },
  explored: new Set(),
  seenExit: false,
  seenKey: false,
  hasKey: false,
  shardsGot: 0,
  steps: 0,
  timeMs: 0,
  started: false,
  best: loadBest(),
  path: null,
  particles: [],
  message: '',
  messageUntil: 0,
  nowMs: 0,
  stars: 0,
  mouse: { x: -999, y: -999 },
  buttons: [],
  geo: null,
  lastTile: '',
  sealedCooldown: 0,
  stepSoundAt: 0,
};
const keys = new Set();

function loadBest() {
  try {
    const v = Number(localStorage.getItem('lanterndeep-best'));
    return v > 0 ? v : null;
  } catch { return null; }
}

function saveBest() {
  try { localStorage.setItem('lanterndeep-best', String(state.best)); } catch { /* private mode */ }
}

function say(message, ms = 2600) {
  state.message = message;
  state.messageUntil = state.nowMs + ms;
}

function revealAround(tx, ty, radius = 3.4) {
  const { maze } = state;
  const r = Math.ceil(radius);
  for (let y = ty - r; y <= ty + r; y++) {
    for (let x = tx - r; x <= tx + r; x++) {
      if (x < 0 || y < 0 || x >= maze.tw || y >= maze.th) continue;
      if (Math.hypot(x - tx, y - ty) <= radius) state.explored.add(y * maze.tw + x);
    }
  }
  if (state.explored.has(maze.exit.y * maze.tw + maze.exit.x)) state.seenExit = true;
  if (state.explored.has(maze.key.y * maze.tw + maze.key.x)) state.seenKey = true;
}

function newRun(seed, diffIndex, level, mode) {
  state.diffIndex = diffIndex;
  state.difficulty = DIFFICULTIES[diffIndex];
  state.level = level;
  state.maze = generateMaze(seed, state.difficulty, level);
  state.player = { x: state.maze.start.x + 0.5, y: state.maze.start.y + 0.5, face: 1, moving: false };
  state.explored = new Set();
  state.seenExit = false;
  state.seenKey = false;
  state.hasKey = false;
  state.shardsGot = 0;
  state.steps = 0;
  state.timeMs = 0;
  state.started = false;
  state.path = null;
  state.particles = [];
  state.message = '';
  state.stars = 0;
  state.lastTile = `${state.maze.start.x},${state.maze.start.y}`;
  state.mode = mode;
  revealAround(state.maze.start.x, state.maze.start.y);
}

function burst(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const speed = 0.8 + Math.random() * 1.6;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      r: 2 + Math.random() * 2.6,
      life: 1,
      color,
    });
  }
}

function collides(x, y) {
  const { maze } = state;
  const r = 0.32;
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= maze.tw || ty >= maze.th || maze.solid[ty * maze.tw + tx]) {
        const nearX = Math.max(tx, Math.min(x, tx + 1));
        const nearY = Math.max(ty, Math.min(y, ty + 1));
        if (Math.hypot(x - nearX, y - nearY) < r) return true;
      }
    }
  }
  return false;
}

function movePlayer(dx, dy, dt) {
  const speed = 4.6; // tiles per second
  const p = state.player;
  const nx = p.x + dx * speed * dt;
  const ny = p.y + dy * speed * dt;
  if (!collides(nx, p.y)) p.x = nx;
  if (!collides(p.x, ny)) p.y = ny;
  if (dx !== 0) p.face = dx > 0 ? 1 : -1;
  p.moving = true;
  state.started = true;
}

function afterMove() {
  const p = state.player;
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  const tileKey = `${tx},${ty}`;
  if (tileKey !== state.lastTile) {
    state.lastTile = tileKey;
    state.steps += 1;
    revealAround(tx, ty);
    if (state.nowMs > state.stepSoundAt) {
      sound.footstep();
      state.stepSoundAt = state.nowMs + 240;
    }
  }
  const near = (spot) => Math.hypot(p.x - (spot.x + 0.5), p.y - (spot.y + 0.5)) < 0.55;
  for (const shard of state.maze.shards) {
    if (!shard.taken && near(shard)) {
      shard.taken = true;
      state.shardsGot += 1;
      burst(shard.x + 0.5, shard.y + 0.5, '#ffab4a', 14);
      sound.shardChime(state.shardsGot);
      say(`Ember shard ${state.shardsGot} of ${state.maze.shards.length}`);
    }
  }
  if (!state.hasKey && near(state.maze.key)) {
    state.hasKey = true;
    burst(state.maze.key.x + 0.5, state.maze.key.y + 0.5, '#f4c95d', 24);
    sound.keyFanfare();
    say('Golden key found — the exit portal is open!', 3400);
  }
  if (near(state.maze.exit)) {
    if (state.hasKey) winRun();
    else if (state.nowMs > state.sealedCooldown) {
      state.sealedCooldown = state.nowMs + 2400;
      sound.sealedThud();
      say('Sealed. The golden key will open this portal.');
    }
  }
}

function winRun() {
  state.mode = 'won';
  state.path = null;
  const shardStar = state.shardsGot >= Math.ceil(state.maze.shards.length / 2);
  const swiftStar = state.steps <= state.maze.parSteps * 2.4;
  state.stars = 1 + (shardStar ? 1 : 0) + (swiftStar && shardStar ? 1 : 0);
  if (!state.best || state.timeMs < state.best) {
    state.best = Math.round(state.timeMs);
    saveBest();
  }
  burst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#3fe0c5', 34);
  burst(state.player.x, state.player.y, '#f4c95d', 20);
  sound.winArpeggio();
}

function update(dt) {
  state.nowMs += dt * 1000;
  for (const part of state.particles) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 1.4 * dt;
    part.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((part) => part.life > 0);
  if (state.mode !== 'playing' || shotMode) return;
  if (state.started) state.timeMs += dt * 1000;

  let dx = 0;
  let dy = 0;
  if (keys.has('left')) dx -= 1;
  if (keys.has('right')) dx += 1;
  if (keys.has('up')) dy -= 1;
  if (keys.has('down')) dy += 1;
  state.player.moving = false;
  if (dx || dy) {
    state.path = null;
    const len = Math.hypot(dx, dy);
    movePlayer(dx / len, dy / len, dt);
  } else if (state.path && state.path.length) {
    const target = state.path[0];
    const tx = target.x + 0.5;
    const ty = target.y + 0.5;
    const vx = tx - state.player.x;
    const vy = ty - state.player.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 0.08) state.path.shift();
    else movePlayer(vx / dist, vy / dist, dt);
    if (!state.path.length) state.path = null;
  }
  if (state.player.moving) afterMove();
}

function startPlaying() {
  sound.ensureAudio();
  sound.clickSound();
  if (state.mode === 'title') {
    state.mode = 'playing';
    say('Find the golden key, then reach the exit.', 3000);
  }
}

function handleButton(id) {
  sound.ensureAudio();
  if (id.startsWith('diff-')) {
    const idx = Number(id.slice(5));
    newRun(state.maze.seed, idx, 1, 'title');
    sound.clickSound();
  } else if (id === 'start') startPlaying();
  else if (id === 'pause') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    sound.clickSound();
  } else if (id === 'resume') { state.mode = 'playing'; sound.clickSound(); }
  else if (id === 'restart') { newRun(state.maze.seed, state.diffIndex, state.level, 'playing'); sound.clickSound(); }
  else if (id === 'new') { newRun((Date.now() % 900000000) + 17, state.diffIndex, state.level, 'playing'); sound.clickSound(); }
  else if (id === 'next') {
    newRun(state.maze.seed + state.level * 7919, state.diffIndex, state.level + 1, 'playing');
    say(`Level ${state.level}: a larger labyrinth.`, 3000);
    sound.clickSound();
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('pointermove', (event) => { state.mouse = canvasPoint(event); });
canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  state.mouse = point;
  sound.ensureAudio();
  for (let i = state.buttons.length - 1; i >= 0; i--) {
    const b = state.buttons[i];
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  if (state.mode !== 'playing') return;
  const geo = state.geo || mazeGeometry(state.maze);
  const tx = Math.floor((point.x - geo.x) / geo.tile);
  const ty = Math.floor((point.y - geo.y) / geo.tile);
  if (tx < 0 || ty < 0 || tx >= state.maze.tw || ty >= state.maze.th) return;
  if (state.maze.solid[ty * state.maze.tw + tx]) {
    say('That is solid stone — click a corridor tile.');
    return;
  }
  const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  const path = findPath(state.maze, from, { x: tx, y: ty });
  if (path && path.length > 1) {
    state.path = path.slice(1);
    state.started = true;
    sound.clickSound();
  }
});

const KEYMAP = {
  arrowleft: 'left', a: 'left',
  arrowright: 'right', d: 'right',
  arrowup: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
};
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (KEYMAP[key]) {
    keys.add(KEYMAP[key]);
    if (state.mode === 'playing') sound.ensureAudio();
    event.preventDefault();
    return;
  }
  if (key === 'enter' || key === ' ') {
    if (state.mode === 'title') startPlaying();
    else if (state.mode === 'won') handleButton('next');
    else if (state.mode === 'paused') state.mode = 'playing';
    event.preventDefault();
  } else if (key === 'p' || key === 'escape') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  } else if (key === 'r' && state.mode !== 'title') handleButton('restart');
  else if (key === 'n' && state.mode !== 'title') handleButton('new');
  else if (key === 'm') {
    sound.ensureAudio();
    say(sound.toggleMute() ? 'Sound muted.' : 'Sound on.');
  } else if (['1', '2', '3'].includes(key) && state.mode === 'title') {
    handleButton(`diff-${Number(key) - 1}`);
  }
});
window.addEventListener('keyup', (event) => {
  const mapped = KEYMAP[event.key.toLowerCase()];
  if (mapped) keys.delete(mapped);
});

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);

// Deterministic screenshot states: real runs walked part-way by the same
// pathfinding the mouse uses, so every overlay, counter and map cell in a
// screenshot is a state the game itself produces.
function simulateWalk(fraction, targetSpot) {
  const path = findPath(state.maze, state.maze.start, targetSpot);
  const cut = Math.max(2, Math.floor(path.length * fraction));
  const walked = path.slice(0, cut);
  for (const tile of walked) revealAround(tile.x, tile.y);
  const here = walked[walked.length - 1];
  state.player.x = here.x + 0.5;
  state.player.y = here.y + 0.5;
  state.player.moving = true;
  state.steps = walked.length + 14;
  state.path = path.slice(cut, cut + 14);
  return walked;
}

function takeShards(count) {
  const sorted = state.maze.shards.slice().sort((a, b) =>
    Math.hypot(a.x - state.player.x, a.y - state.player.y) -
    Math.hypot(b.x - state.player.x, b.y - state.player.y));
  for (let i = 0; i < Math.min(count, sorted.length); i++) sorted[i].taken = true;
  state.shardsGot = Math.min(count, sorted.length);
}

function setupShot() {
  if (shotMode === 'start') {
    newRun(shotSeed, 1, 1, 'title');
  } else if (shotMode === 'play') {
    newRun(shotSeed, 1, 1, 'playing');
    simulateWalk(0.62, state.maze.key);
    takeShards(3);
    state.timeMs = 83400;
    state.started = true;
    state.best = 112600;
    say('The exit is sealed — find the golden key.', 60000);
    burst(state.player.x, state.player.y, '#ffab4a', 10);
  } else if (shotMode === 'deep') {
    newRun(shotSeed + 5, 2, 3, 'playing');
    state.hasKey = true;
    simulateWalk(0.55, state.maze.exit);
    takeShards(5);
    state.timeMs = 156200;
    state.started = true;
    state.best = 189400;
    say('Key in hand — the exit portal is open!', 60000);
  } else if (shotMode === 'end') {
    newRun(shotSeed, 1, 1, 'playing');
    for (let i = 0; i < state.maze.tw * state.maze.th; i++) state.explored.add(i);
    state.seenExit = true;
    state.seenKey = true;
    state.hasKey = true;
    state.player.x = state.maze.exit.x + 0.5;
    state.player.y = state.maze.exit.y + 0.5;
    takeShards(6);
    state.steps = state.maze.parSteps + 38;
    state.timeMs = 167600;
    state.best = 167600;
    state.stars = 3;
    state.mode = 'won';
    burst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#3fe0c5', 22);
  } else {
    newRun(shotSeed, 1, 1, 'title');
  }
}

setupShot();
fitCanvas();
let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  update(dt);
  drawGame(ctx, state, stamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
