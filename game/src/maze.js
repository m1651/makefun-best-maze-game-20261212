// Maze generation and route-finding for Lanterndeep.
// A maze is a grid of cells; between cells sit walls. We expand it to a
// tile grid (wall tiles and floor tiles) for movement and rendering.
import { mulberry32, shuffle } from './rng.js';

export const DIFFICULTIES = [
  { id: 'novice', name: 'Novice', cols: 13, rows: 9, shards: 5, braid: 0.16 },
  { id: 'warden', name: 'Warden', cols: 17, rows: 12, shards: 7, braid: 0.12 },
  { id: 'deep', name: 'The Deep', cols: 21, rows: 15, shards: 9, braid: 0.1 },
];

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(seed, difficulty, level = 1) {
  const rng = mulberry32(seed);
  const cols = Math.min(27, difficulty.cols + Math.max(0, level - 1) * 2);
  const rows = Math.min(19, difficulty.rows + Math.max(0, level - 1));
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker, written iteratively with an explicit stack.
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }

  // Braiding: knock through a few extra walls so loops exist and a wrong
  // turn is a detour rather than a dead stop.
  for (const cell of cells) {
    for (const d of DIRS) {
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next && cell.walls[d.wall] && rng() < difficulty.braid) {
        cell.walls[d.wall] = false;
        next.walls[d.opposite] = false;
      }
    }
  }

  // Expand cells to tiles: odd coordinates are cell floors, the tiles
  // between them are passages or wall.
  const tw = cols * 2 + 1;
  const th = rows * 2 + 1;
  const solid = new Uint8Array(tw * th).fill(1);
  const carve = (x, y) => { solid[y * tw + x] = 0; };
  for (const cell of cells) {
    const tx = cell.x * 2 + 1;
    const ty = cell.y * 2 + 1;
    carve(tx, ty);
    if (!cell.walls.e) carve(tx + 1, ty);
    if (!cell.walls.s) carve(tx, ty + 1);
    if (!cell.walls.w) carve(tx - 1, ty);
    if (!cell.walls.n) carve(tx, ty - 1);
  }

  const start = { x: 1, y: 1 };
  const dist = bfsDistances(solid, tw, th, start);
  // Exit: the reachable floor tile farthest from the start.
  let exit = start;
  let best = -1;
  for (let y = 1; y < th; y += 2) {
    for (let x = 1; x < tw; x += 2) {
      const d = dist[y * tw + x];
      if (d > best) { best = d; exit = { x, y }; }
    }
  }
  // Key: far from both start and exit, so the route bends back on itself.
  const distExit = bfsDistances(solid, tw, th, exit);
  let key = start;
  let keyScore = -1;
  for (let y = 1; y < th; y += 2) {
    for (let x = 1; x < tw; x += 2) {
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const score = Math.min(dist[y * tw + x], distExit[y * tw + x]);
      if (score > keyScore) { keyScore = score; key = { x, y }; }
    }
  }

  // Ember shards favour dead ends and far corners.
  const deadEnds = [];
  const farTiles = [];
  for (let y = 1; y < th; y += 2) {
    for (let x = 1; x < tw; x += 2) {
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y) || (x === key.x && y === key.y)) continue;
      const open = DIRS.filter((d) => !solid[(y + d.dy) * tw + (x + d.dx)]).length;
      if (open === 1) deadEnds.push({ x, y });
      else if (dist[y * tw + x] > best * 0.35) farTiles.push({ x, y });
    }
  }
  const shardPool = shuffle(rng, deadEnds).concat(shuffle(rng, farTiles));
  const shards = shardPool.slice(0, difficulty.shards).map((p) => ({ ...p, taken: false }));

  // Torches sit on wall tiles that face a corridor.
  const torches = [];
  for (let y = 1; y < th - 1; y++) {
    for (let x = 1; x < tw - 1; x++) {
      if (!solid[y * tw + x]) continue;
      const facesFloor = DIRS.some((d) => !solid[(y + d.dy) * tw + (x + d.dx)]);
      if (facesFloor && rng() < 0.055) torches.push({ x, y, phase: rng() * 6.28 });
    }
  }

  return { seed, cols, rows, tw, th, solid, start, exit, key, shards, torches, parSteps: best };
}

export function bfsDistances(solid, tw, th, from) {
  const dist = new Int32Array(tw * th).fill(-1);
  const queue = [from.y * tw + from.x];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % tw;
    const cy = Math.floor(cur / tw);
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= tw || ny >= th) continue;
      const ni = ny * tw + nx;
      if (solid[ni] || dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function findPath(maze, from, to) {
  const { solid, tw, th } = maze;
  if (solid[to.y * tw + to.x]) return null;
  const prev = new Int32Array(tw * th).fill(-2);
  const queue = [from.y * tw + from.x];
  prev[queue[0]] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === to.y * tw + to.x) break;
    const cx = cur % tw;
    const cy = Math.floor(cur / tw);
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= tw || ny >= th) continue;
      const ni = ny * tw + nx;
      if (solid[ni] || prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const goal = to.y * tw + to.x;
  if (prev[goal] === -2) return null;
  const path = [];
  for (let cur = goal; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % tw, y: Math.floor(cur / tw) });
  }
  return path.reverse();
}
