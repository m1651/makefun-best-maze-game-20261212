// All canvas drawing for Lanterndeep: stone maze, lantern light, the
// bearer, HUD panel, filling minimap, and the title / pause / win overlays.
import { hash2 } from './rng.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const MAZE_BOX = { x: 24, y: 24, w: 880, h: 752 };
const PANEL = { x: 928, y: 24, w: 328, h: 752 };
const GOLD = '#e8b64c';
const PARCHMENT = '#efe3c2';
const TEAL = '#3fe0c5';

export function formatTime(ms) {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = Math.floor((total % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

export function mazeGeometry(maze) {
  const tile = Math.floor(Math.min(MAZE_BOX.w / maze.tw, MAZE_BOX.h / maze.th));
  const w = tile * maze.tw;
  const h = tile * maze.th;
  return { tile, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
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

function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = opts.primary ? (hover ? '#f2c464' : GOLD) : (hover ? '#2c3a5e' : '#1d2742');
  ctx.fill();
  ctx.strokeStyle = opts.selected ? GOLD : 'rgba(232,182,76,0.45)';
  ctx.lineWidth = opts.selected ? 2.5 : 1.2;
  ctx.stroke();
  ctx.fillStyle = opts.primary ? '#2a1c05' : PARCHMENT;
  ctx.font = `${opts.primary ? 'bold ' : ''}${opts.fontSize || 16}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  state.buttons.push({ id, x, y, w, h });
}

const WALL_TONES = ['#5d6d92', '#65769c', '#55658a', '#6b7ca3', '#5a6b90'];
const FLOOR_TONES = ['#2b3350', '#2f3856', '#272f4a', '#333d5e'];

function drawFloorAndWalls(ctx, state, geo, time) {
  const { maze } = state;
  const { tile } = geo;
  for (let ty = 0; ty < maze.th; ty++) {
    for (let tx = 0; tx < maze.tw; tx++) {
      const px = geo.x + tx * tile;
      const py = geo.y + ty * tile;
      const h = hash2(tx, ty, maze.seed);
      if (maze.solid[ty * maze.tw + tx]) {
        ctx.fillStyle = WALL_TONES[Math.floor(h * WALL_TONES.length)];
        ctx.fillRect(px, py, tile, tile);
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.fillRect(px + 1, py + 1, tile - 2, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(px + 1, py + tile - 3, tile - 2, 2);
        ctx.strokeStyle = 'rgba(10,14,26,0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        ctx.beginPath();
        ctx.moveTo(px + 2, py + tile / 2);
        ctx.lineTo(px + tile - 2, py + tile / 2);
        const seamX = px + tile * (0.3 + h * 0.4);
        ctx.moveTo(seamX, py + 2);
        ctx.lineTo(seamX, py + tile / 2);
        ctx.strokeStyle = 'rgba(10,14,26,0.35)';
        ctx.stroke();
        if (h < 0.14) {
          ctx.fillStyle = 'rgba(94,150,92,0.5)';
          ctx.beginPath();
          ctx.arc(px + tile * (0.25 + h), py + tile * 0.72, Math.max(1.6, tile * 0.09), 0, 6.29);
          ctx.arc(px + tile * 0.62, py + tile * 0.8, Math.max(1.2, tile * 0.06), 0, 6.29);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = FLOOR_TONES[Math.floor(h * FLOOR_TONES.length)];
        ctx.fillRect(px, py, tile, tile);
        ctx.strokeStyle = 'rgba(8,11,22,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        if (h > 0.86) {
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.moveTo(px + tile * 0.18, py + tile * 0.8);
          ctx.lineTo(px + tile * 0.44, py + tile * 0.52);
          ctx.lineTo(px + tile * 0.4, py + tile * 0.3);
          ctx.stroke();
        }
        if (h < 0.2) {
          ctx.fillStyle = 'rgba(239,227,194,0.10)';
          ctx.beginPath();
          ctx.arc(px + tile * (0.3 + h), py + tile * 0.35, 1.4, 0, 6.29);
          ctx.fill();
        }
      }
    }
  }
  void time;
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.29);
  ctx.fill();
}

function drawShard(ctx, x, y, tile, time, phase) {
  const bob = Math.sin(time * 2.4 + phase) * tile * 0.06;
  const r = tile * 0.3;
  glowCircle(ctx, x, y + bob, tile * 0.85, 'rgba(255,150,50,A)', 0.35);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(time * 1.6 + phase) * 0.25);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.62, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.62, 0);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, '#ffd98a');
  grad.addColorStop(0.55, '#ff9a3c');
  grad.addColorStop(1, '#e05e1f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();
  ctx.restore();
}

function drawKey(ctx, x, y, tile, time) {
  const bob = Math.sin(time * 2 + 1) * tile * 0.07;
  glowCircle(ctx, x, y + bob, tile * 1.05, 'rgba(232,182,76,A)', 0.45);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.6 + Math.sin(time * 1.8) * 0.12);
  ctx.strokeStyle = '#f4c95d';
  ctx.fillStyle = '#f4c95d';
  ctx.lineWidth = Math.max(2.4, tile * 0.13);
  ctx.beginPath();
  ctx.arc(-tile * 0.22, 0, tile * 0.2, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-tile * 0.05, 0);
  ctx.lineTo(tile * 0.42, 0);
  ctx.stroke();
  ctx.fillRect(tile * 0.24, 0, tile * 0.09, tile * 0.2);
  ctx.fillRect(tile * 0.38, 0, tile * 0.09, tile * 0.26);
  ctx.restore();
}

function drawExit(ctx, state, geo, time) {
  const { maze } = state;
  const { tile } = geo;
  const cx = geo.x + (maze.exit.x + 0.5) * tile;
  const cy = geo.y + (maze.exit.y + 0.5) * tile;
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  glowCircle(ctx, cx, cy, tile * 2.3 * pulse, 'rgba(63,224,197,A)', state.hasKey ? 0.5 : 0.32);
  // Beacon of light rising from the portal.
  const beam = ctx.createLinearGradient(0, cy - tile * 3.2, 0, cy);
  beam.addColorStop(0, 'rgba(63,224,197,0)');
  beam.addColorStop(1, `rgba(63,224,197,${state.hasKey ? 0.34 : 0.2})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.34, cy);
  ctx.lineTo(cx - tile * 0.1, cy - tile * 3.2);
  ctx.lineTo(cx + tile * 0.1, cy - tile * 3.2);
  ctx.lineTo(cx + tile * 0.34, cy);
  ctx.closePath();
  ctx.fill();
  // Portal ring with a swirling core.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.ellipse(0, 0, tile * 0.42, tile * 0.5, 0, 0, 6.29);
  ctx.fillStyle = state.hasKey ? '#0b3d3a' : '#12303a';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, tile * 0.12);
  ctx.strokeStyle = TEAL;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, tile * (0.3 - i * 0.08), tile * (0.38 - i * 0.09), time * (0.9 + i * 0.4), i * 2.1, i * 2.1 + 3.6);
    ctx.strokeStyle = `rgba(160,255,238,${0.75 - i * 0.18})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  if (!state.hasKey) {
    ctx.strokeStyle = 'rgba(200,210,225,0.9)';
    ctx.lineWidth = Math.max(2, tile * 0.09);
    for (const off of [-0.22, 0, 0.22]) {
      ctx.beginPath();
      ctx.moveTo(tile * off, -tile * 0.48);
      ctx.lineTo(tile * off, tile * 0.48);
      ctx.stroke();
    }
    ctx.fillStyle = '#d8b25a';
    roundRect(ctx, -tile * 0.16, -tile * 0.05, tile * 0.32, tile * 0.3, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -tile * 0.05, tile * 0.13, Math.PI, 0);
    ctx.strokeStyle = '#d8b25a';
    ctx.stroke();
    ctx.fillStyle = '#2a1c05';
    ctx.beginPath();
    ctx.arc(0, tile * 0.1, tile * 0.05, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();
  // Label pill so the way out reads at a glance, even shrunk.
  const label = state.hasKey ? 'EXIT — OPEN' : 'EXIT — LOCKED';
  ctx.font = 'bold 13px Georgia, serif';
  const w = ctx.measureText(label).width + 18;
  const lx = Math.min(Math.max(cx - w / 2, geo.x + 4), geo.x + geo.w - w - 4);
  const ly = Math.max(cy - tile * 1.55, geo.y + 4);
  roundRect(ctx, lx, ly, w, 22, 11);
  ctx.fillStyle = state.hasKey ? 'rgba(8,80,70,0.92)' : 'rgba(10,26,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#c9fff3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + w / 2, ly + 12);
}

function drawTorches(ctx, state, geo, time) {
  const { tile } = geo;
  for (const torch of state.maze.torches) {
    const x = geo.x + (torch.x + 0.5) * tile;
    const y = geo.y + (torch.y + 0.5) * tile;
    const flicker = 0.85 + Math.sin(time * 11 + torch.phase * 7) * 0.1 + Math.sin(time * 23 + torch.phase) * 0.05;
    glowCircle(ctx, x, y, tile * 1.5 * flicker, 'rgba(255,160,60,A)', 0.28);
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(x - 1.5, y, 3, tile * 0.34);
    ctx.beginPath();
    ctx.moveTo(x, y - tile * 0.42 * flicker);
    ctx.quadraticCurveTo(x + tile * 0.17, y - tile * 0.12, x, y + tile * 0.05);
    ctx.quadraticCurveTo(x - tile * 0.17, y - tile * 0.12, x, y - tile * 0.42 * flicker);
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - tile * 0.1, tile * 0.07, tile * 0.14 * flicker, 0, 0, 6.29);
    ctx.fillStyle = '#fff0b8';
    ctx.fill();
  }
}

function drawPlayer(ctx, state, geo, time) {
  const { tile } = geo;
  const p = state.player;
  const x = geo.x + p.x * tile;
  const y = geo.y + p.y * tile;
  const bob = p.moving ? Math.abs(Math.sin(time * 10)) * tile * 0.05 : Math.sin(time * 2) * tile * 0.02;
  const s = tile / 21;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(s, s);
  // Soft shadow.
  ctx.beginPath();
  ctx.ellipse(0, 13 + bob / s, 11, 4, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  // Cloak.
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.quadraticCurveTo(11, -6, 12, 12);
  ctx.quadraticCurveTo(6, 15, 0, 13);
  ctx.quadraticCurveTo(-6, 15, -12, 12);
  ctx.quadraticCurveTo(-11, -6, 0, -13);
  const cloak = ctx.createLinearGradient(0, -13, 0, 14);
  cloak.addColorStop(0, '#7a4a8c');
  cloak.addColorStop(1, '#472a5e');
  ctx.fillStyle = cloak;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 10);
  ctx.quadraticCurveTo(0, 14, 10, 10);
  ctx.stroke();
  // Hood and face in shadow, eyes catching lantern light.
  ctx.beginPath();
  ctx.arc(0, -9, 8.5, 0, 6.29);
  ctx.fillStyle = '#5d3872';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.face * 1.5, -8, 5.6, 0, 6.29);
  ctx.fillStyle = '#1d1428';
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(p.face * 1.5 - 2, -8.5, 1.05, 0, 6.29);
  ctx.arc(p.face * 1.5 + 2, -8.5, 1.05, 0, 6.29);
  ctx.fill();
  // Lantern held out to one side.
  const lx = p.face >= 0 ? 13 : -13;
  const swing = p.moving ? Math.sin(time * 10) * 1.6 : Math.sin(time * 2.2) * 0.8;
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.face >= 0 ? 7 : -7, 0);
  ctx.lineTo(lx, 2 + swing * 0.4);
  ctx.stroke();
  glowCircle(ctx, lx, 7 + swing, 17, 'rgba(255,190,80,A)', 0.55);
  ctx.fillStyle = '#3a2c18';
  roundRect(ctx, lx - 4.5, 2 + swing, 9, 11, 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf6e';
  roundRect(ctx, lx - 3, 4 + swing, 6, 7, 1.5);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(lx, 7.5 + swing, 1.8, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

function drawMazeScene(ctx, state, time) {
  const geo = mazeGeometry(state.maze);
  state.geo = geo;
  // Frame.
  roundRect(ctx, geo.x - 10, geo.y - 10, geo.w + 20, geo.h + 20, 14);
  ctx.fillStyle = '#101830';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, geo.x, geo.y, geo.w, geo.h, 6);
  ctx.clip();
  drawFloorAndWalls(ctx, state, geo, time);
  const { tile } = geo;
  // Start rune.
  const sx = geo.x + (state.maze.start.x + 0.5) * tile;
  const sy = geo.y + (state.maze.start.y + 0.5) * tile;
  ctx.beginPath();
  ctx.arc(sx, sy, tile * 0.36, 0, 6.29);
  ctx.strokeStyle = 'rgba(239,227,194,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(239,227,194,0.75)';
  ctx.font = `bold ${Math.max(9, tile * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', sx, sy + 1);
  // Auto-walk path dots.
  if (state.path && state.path.length > 1) {
    ctx.fillStyle = 'rgba(232,182,76,0.85)';
    for (let i = 1; i < state.path.length; i++) {
      const dot = state.path[i];
      ctx.beginPath();
      ctx.arc(geo.x + (dot.x + 0.5) * tile, geo.y + (dot.y + 0.5) * tile, Math.max(2, tile * 0.09), 0, 6.29);
      ctx.fill();
    }
  }
  state.maze.shards.forEach((shard, i) => {
    if (!shard.taken) drawShard(ctx, geo.x + (shard.x + 0.5) * tile, geo.y + (shard.y + 0.5) * tile, tile, time, i * 1.7);
  });
  if (!state.hasKey) {
    drawKey(ctx, geo.x + (state.maze.key.x + 0.5) * tile, geo.y + (state.maze.key.y + 0.5) * tile, tile, time);
  }
  drawTorches(ctx, state, geo, time);
  drawPlayer(ctx, state, geo, time);
  // Particles.
  for (const part of state.particles) {
    ctx.globalAlpha = Math.max(0, part.life);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(geo.x + part.x * tile, geo.y + part.y * tile, part.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Lantern darkness: the edges of the labyrinth fall away, but the maze
  // stays readable — the lantern reveals, it does not hide the game.
  const px = geo.x + state.player.x * tile;
  const py = geo.y + state.player.y * tile;
  const dark = ctx.createRadialGradient(px, py, tile * 2.2, px, py, tile * 13);
  dark.addColorStop(0, 'rgba(4,6,16,0)');
  dark.addColorStop(0.55, 'rgba(4,6,16,0.10)');
  dark.addColorStop(1, 'rgba(4,6,16,0.34)');
  ctx.fillStyle = dark;
  ctx.fillRect(geo.x, geo.y, geo.w, geo.h);
  glowCircle(ctx, px, py, tile * 3.4, 'rgba(255,190,80,A)', 0.20);
  drawExit(ctx, state, geo, time);
  ctx.restore();
  // Toast message over the maze foot.
  if (state.message && state.nowMs < state.messageUntil) {
    ctx.font = 'bold 17px Georgia, serif';
    const w = ctx.measureText(state.message).width + 36;
    const x = geo.x + (geo.w - w) / 2;
    const y = geo.y + geo.h - 46;
    roundRect(ctx, x, y, w, 34, 17);
    ctx.fillStyle = 'rgba(12,18,36,0.92)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = PARCHMENT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, geo.x + geo.w / 2, y + 18);
  }
}

function statBox(ctx, x, y, w, label, value, accent) {
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fillStyle = '#16203c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#9db0d8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + 12, y + 20);
  ctx.fillStyle = accent || PARCHMENT;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(value, x + 12, y + 48);
}

function drawMinimap(ctx, state, x, y, w) {
  const { maze } = state;
  const scale = Math.min(w / maze.tw, 196 / maze.th);
  const mw = maze.tw * scale;
  const mh = maze.th * scale;
  const mx = x + (w - mw) / 2;
  roundRect(ctx, x - 6, y - 6, w + 12, mh + 12, 10);
  ctx.fillStyle = '#0a1020';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let ty = 0; ty < maze.th; ty++) {
    for (let tx = 0; tx < maze.tw; tx++) {
      const i = ty * maze.tw + tx;
      if (!state.explored.has(i)) {
        // Faint silhouette of the uncharted deep, so the map visibly
        // fills with light as corridors are explored.
        ctx.fillStyle = maze.solid[i] ? '#182238' : '#101830';
      } else {
        ctx.fillStyle = maze.solid[i] ? '#3d4c70' : '#e6cf9a';
      }
      ctx.fillRect(mx + tx * scale, y + ty * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.beginPath();
    ctx.arc(mx + (tx + 0.5) * scale, y + (ty + 0.5) * scale, r, 0, 6.29);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  // A faint beacon hints at the exit; it blazes once you have seen it.
  ctx.globalAlpha = state.seenExit ? 1 : 0.4;
  dot(maze.exit.x, maze.exit.y, TEAL, 5);
  ctx.globalAlpha = 1;
  if (!state.hasKey && state.seenKey) dot(maze.key.x, maze.key.y, GOLD, 4);
  for (const shard of maze.shards) {
    if (!shard.taken && state.explored.has(shard.y * maze.tw + shard.x)) dot(shard.x, shard.y, '#ff9a3c', 2.6);
  }
  dot(Math.floor(state.player.x), Math.floor(state.player.y), '#fff3cf', 5);
  ctx.beginPath();
  ctx.arc(mx + state.player.x * scale, y + state.player.y * scale, 8, 0, 6.29);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  return mh + 12;
}

function drawPanel(ctx, state) {
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#1a2547');
  grad.addColorStop(1, '#101830');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL.x + 24;
  const w = PANEL.w - 48;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('LANTERNDEEP', x, PANEL.y + 46);
  ctx.fillStyle = '#b9c6e4';
  ctx.font = 'italic 14px Georgia, serif';
  const diffName = state.difficulty.name;
  ctx.fillText(`Level ${state.level} · ${diffName} · seed ${state.maze.seed}`, x, PANEL.y + 70);

  const colW = (w - 12) / 2;
  let y = PANEL.y + 88;
  statBox(ctx, x, y, colW, 'TIME', formatTime(state.timeMs), '#ffe9b0');
  statBox(ctx, x + colW + 12, y, colW, 'STEPS', String(state.steps));
  y += 70;
  statBox(ctx, x, y, colW, 'EMBER SHARDS', `${state.shardsGot} / ${state.maze.shards.length}`, '#ffb066');
  statBox(ctx, x + colW + 12, y, colW, 'GOLDEN KEY', state.hasKey ? 'FOUND' : 'missing', state.hasKey ? GOLD : '#8fa0c4');
  y += 70;
  statBox(ctx, x, y, colW, 'EXIT', state.hasKey ? 'OPEN' : 'SEALED', state.hasKey ? TEAL : '#ff9a8a');
  statBox(ctx, x + colW + 12, y, colW, 'BEST TIME', state.best ? formatTime(state.best) : 'none yet');

  y += 92;
  const exploredPct = Math.round((state.explored.size / (state.maze.tw * state.maze.th)) * 100);
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('MAP — fills as you explore', x, y);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'right';
  ctx.fillText(`${exploredPct}%`, x + w, y);
  ctx.textAlign = 'left';
  y += 14;
  const mapH = drawMinimap(ctx, state, x, y, w);
  y += mapH + 22;
  ctx.font = '13px Georgia, serif';
  const legend = [['#fff3cf', 'you'], [TEAL, 'exit'], [GOLD, 'key'], ['#ff9a3c', 'shard']];
  let legendX = x;
  for (const [color, word] of legend) {
    ctx.beginPath();
    ctx.arc(legendX + 5, y - 4, 5, 0, 6.29);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#b9c6e4';
    ctx.fillText(word, legendX + 15, y);
    legendX += 24 + ctx.measureText(word).width + 16;
  }
  y += 30;
  ctx.fillStyle = '#d8e0f2';
  ctx.font = '14px Georgia, serif';
  const lines = [
    'WASD / arrows — walk',
    'Click a floor tile — auto-walk',
    'Find the key, unseal the exit',
    'P pause · R restart · N new maze',
    'M mute · Enter start / next',
  ];
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 21;
  }
  y += 8;
  const bw = (w - 18) / 3;
  button(ctx, state, 'pause', x, y, bw, 38, state.mode === 'paused' ? 'Resume' : 'Pause', { fontSize: 14 });
  button(ctx, state, 'restart', x + bw + 9, y, bw, 38, 'Restart', { fontSize: 14 });
  button(ctx, state, 'new', x + (bw + 9) * 2, y, bw, 38, 'New maze', { fontSize: 14 });
}

function overlayPanel(ctx, w, h) {
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  const y = MAZE_BOX.y + (MAZE_BOX.h - h) / 2;
  ctx.fillStyle = 'rgba(5,8,18,0.38)';
  ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
  roundRect(ctx, x, y, w, h, 18);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(26,37,71,0.97)');
  grad.addColorStop(1, 'rgba(13,20,42,0.97)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(ctx, state, time) {
  const p = overlayPanel(ctx, 640, 520);
  const cx = p.x + p.w / 2;
  ctx.textAlign = 'center';
  glowCircle(ctx, cx, p.y + 92, 90, 'rgba(255,190,80,A)', 0.35 + Math.sin(time * 2.4) * 0.06);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('LANTERNDEEP', cx, p.y + 96);
  ctx.fillStyle = '#cdd9f2';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('Escape the stone labyrinth before your lantern gutters.', cx, p.y + 128);
  ctx.fillStyle = PARCHMENT;
  ctx.font = '16px Georgia, serif';
  const lines = [
    'Find the golden key to unseal the glowing exit portal.',
    'Gather ember shards from dead ends to raise your rating.',
    'Your map fills in as you explore — every run is timed and counted.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, p.y + 168 + i * 26));
  const names = ['1 · Novice', '2 · Warden', '3 · The Deep'];
  const bw = 172;
  names.forEach((name, i) => {
    button(ctx, state, `diff-${i}`, cx - bw * 1.5 - 12 + i * (bw + 12), p.y + 268, bw, 48, name, {
      selected: state.diffIndex === i,
      fontSize: 17,
    });
  });
  ctx.fillStyle = '#9db0d8';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('13×9 cells          17×12 cells          21×15 cells', cx, p.y + 340);
  button(ctx, state, 'start', cx - 130, p.y + 362, 260, 56, 'Light the lantern  ▶', { primary: true, fontSize: 19 });
  ctx.fillStyle = '#b9c6e4';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD / arrows to walk · click a tile to auto-walk · P pause · M mute', cx, p.y + 462);
  ctx.fillText('Enter also starts. Each escape opens a larger labyrinth.', cx, p.y + 486);
}

function drawPaused(ctx, state) {
  const p = overlayPanel(ctx, 420, 280);
  const cx = p.x + p.w / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', cx, p.y + 76);
  ctx.fillStyle = PARCHMENT;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Time ${formatTime(state.timeMs)} · ${state.steps} steps · ${state.shardsGot} shards`, cx, p.y + 116);
  button(ctx, state, 'resume', cx - 110, p.y + 146, 220, 50, 'Keep walking', { primary: true, fontSize: 17 });
  button(ctx, state, 'restart', cx - 110, p.y + 208, 220, 44, 'Restart maze', { fontSize: 15 });
}

function drawWon(ctx, state, time) {
  const p = overlayPanel(ctx, 560, 500);
  const cx = p.x + p.w / 2;
  ctx.textAlign = 'center';
  glowCircle(ctx, cx, p.y + 84, 110, 'rgba(63,224,197,A)', 0.3 + Math.sin(time * 3) * 0.07);
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('You escaped the deep!', cx, p.y + 84);
  ctx.font = '44px Georgia, serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < state.stars ? GOLD : 'rgba(160,170,195,0.35)';
    ctx.fillText('★', cx - 52 + i * 52, p.y + 142);
  }
  const exploredPct = Math.round((state.explored.size / (state.maze.tw * state.maze.th)) * 100);
  const rows = [
    ['Time', formatTime(state.timeMs)],
    ['Steps', `${state.steps}  (par ${state.maze.parSteps})`],
    ['Ember shards', `${state.shardsGot} / ${state.maze.shards.length}`],
    ['Map explored', `${exploredPct}%`],
    ['Best time', state.best ? formatTime(state.best) : '— —'],
  ];
  ctx.font = '18px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = p.y + 196 + i * 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9db0d8';
    ctx.fillText(label, cx - 170, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PARCHMENT;
    ctx.fillText(value, cx + 170, y);
  });
  ctx.textAlign = 'center';
  button(ctx, state, 'next', cx - 140, p.y + 392, 280, 54, `Level ${state.level + 1} — deeper  ▶`, { primary: true, fontSize: 18 });
  ctx.fillStyle = '#b9c6e4';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('Enter for the next labyrinth · N for a fresh maze at this depth', cx, p.y + 476);
}

function drawObjectiveBanner(ctx, state) {
  const geo = mazeGeometry(state.maze);
  const cx = MAZE_BOX.x + MAZE_BOX.w / 2;
  const objective = state.mode === 'won'
    ? 'The portal closes behind you — the deep is escaped.'
    : state.hasKey
      ? 'Objective: reach the open EXIT portal'
      : 'Objective: find the GOLDEN KEY, then unseal the EXIT';
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(objective).width + 44;
  const y = Math.max(18, geo.y - 58);
  roundRect(ctx, cx - w / 2, y, w, 36, 18);
  ctx.fillStyle = 'rgba(16,24,48,0.92)';
  ctx.fill();
  ctx.strokeStyle = state.hasKey || state.mode === 'won' ? TEAL : GOLD;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PARCHMENT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(objective, cx, y + 19);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#93a6cc';
  ctx.fillText('WASD / arrows to walk · click a corridor to auto-walk · ember shards raise your star rating',
    cx, Math.min(VIEW_H - 22, geo.y + geo.h + 38));
}

export function drawGame(ctx, state, time) {
  state.buttons = [];
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#141d38');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 90; i++) {
    const sx = hash2(i, 7, 99) * VIEW_W;
    const sy = hash2(i, 13, 99) * VIEW_H;
    ctx.fillStyle = `rgba(239,227,194,${0.05 + hash2(i, 3, 99) * 0.1})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3, 0, 6.29);
    ctx.fill();
  }
  drawMazeScene(ctx, state, time);
  drawPanel(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state, time);
  else if (state.mode === 'paused') drawPaused(ctx, state);
  else if (state.mode === 'won') drawWon(ctx, state, time);
  drawObjectiveBanner(ctx, state);
}
