// main.js — one job: run the game. It owns the state, the clock, and the
// loop: build a galaxy, fly the Lantern Moth through it, scan worlds,
// weather the storms, and decide the ending — all five Dawn Relics home
// before the signal window closes, or the log ends in the dark.
//
// Reachbound, a survey of the Veiled Reach. Controls: W/up thrust,
// A/D or arrows steer, S/down brake, E or Space scan, mouse hold flies
// toward the pointer, R restarts after an ending, Enter launches.

import { buildGalaxy, WORLD_WIDTH, WORLD_HEIGHT, RELICS_TO_WIN, MISSION_SECONDS } from './world.js';
import { createShip, updateShip, updateScan, nearestPlanet } from './ship.js';
import { createLog, applyDiscovery } from './discoveries.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const baseSeed = Number(params.get('seed') || 20261204);

const audio = createAudio();

function resize() {
  canvas.width = Math.floor(window.innerWidth);
  canvas.height = Math.floor(window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function newGame(seed) {
  const galaxy = buildGalaxy(seed);
  const ship = createShip(galaxy.home.x + 60, galaxy.home.y + 130);
  const homeSystem = galaxy.systems.reduce((a, b) =>
    Math.hypot(a.x - galaxy.home.x, a.y - galaxy.home.y) < Math.hypot(b.x - galaxy.home.x, b.y - galaxy.home.y) ? a : b);
  homeSystem.visited = true;
  return {
    mode: 'title',
    galaxy,
    ship,
    log: createLog(),
    time: 0,
    cycle: 1,
    timeLeft: MISSION_SECONDS,
    banner: null,
    particles: [],
    flame: 0,
    inStorm: false,
    hint: '',
    loseReason: '',
    camX: 0, camY: 0,
    viewW: canvas.width, viewH: canvas.height,
    rockCooldown: 0,
    alarmCooldown: 0,
    scanTickCooldown: 0,
  };
}

let game = newGame(baseSeed);
let runCount = 0;

const input = createInput(canvas, (px, py) => ({ x: px + game.camX, y: py + game.camY }));

function startRun() {
  runCount += 1;
  game = newGame(baseSeed + runCount * 7919);
  game.mode = 'playing';
  game.log.add({
    kind: 'survey',
    title: 'Departure from the Dawn Beacon',
    text: 'The Reach is uncharted. Five relics sleep out there.',
    planet: 'Home',
    effect: 'Mission window open: 10:00',
    cycle: 1,
  });
  audio.unlock();
}

function burst(x, y, color, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 70;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 1.4 + Math.random() * 2.4, color,
      life: 0.6 + Math.random() * 0.6,
    });
  }
}

function endRun(won, reason) {
  game.mode = won ? 'won' : 'lost';
  game.loseReason = reason || '';
  game.ship.dead = !won;
  audio.setThrust(false);
}

function update(dt) {
  game.time += dt;
  const ship = game.ship;
  const galaxy = game.galaxy;

  if (game.mode === 'title') {
    // A slow drift across the Reach behind the title.
    game.camX = (Math.sin(game.time * 0.05) * 0.5 + 0.5) * (WORLD_WIDTH - game.viewW);
    game.camY = (Math.cos(game.time * 0.037) * 0.5 + 0.5) * (WORLD_HEIGHT - game.viewH);
    if (input.anyKey) startRun();
    return;
  }
  if (game.mode === 'won' || game.mode === 'lost') {
    if (input.scan || input.thrust) { /* endings wait for R or Enter */ }
    return;
  }

  // The mission clock: a full cycle is a minute of flight.
  game.timeLeft -= dt;
  game.cycle = 1 + Math.floor((MISSION_SECONDS - game.timeLeft) / 60);
  if (game.timeLeft <= 0) {
    endRun(false, 'THE SIGNAL WINDOW CLOSED — THE MOTH FLIES ON, UNHEARD');
    return;
  }

  game.flame = updateShip(ship, input, dt);
  audio.setThrust(ship.thrusting);

  // Keep the ship inside the Reach; the edge pushes back, gently.
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.x > WORLD_WIDTH - 30) { ship.x = WORLD_WIDTH - 30; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 30) { ship.y = WORLD_HEIGHT - 30; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Systems visited.
  for (const system of galaxy.systems) {
    if (!system.visited && Math.hypot(system.x - ship.x, system.y - ship.y) < 250) {
      system.visited = true;
      ship.systemsVisited += 1;
      ship.data += 1;
    }
  }

  // Ion storms bite.
  game.inStorm = galaxy.storms.some((s) => Math.hypot(s.x - ship.x, s.y - ship.y) < s.radius);
  if (game.inStorm) {
    ship.hull -= 3.4 * dt;
    game.alarmCooldown -= dt;
    if (game.alarmCooldown <= 0) { audio.alarm(); game.alarmCooldown = 1.6; }
    if (ship.hull <= 0) { endRun(false, 'THE STORM TOOK THE HULL APART'); return; }
  }

  // Asteroid belts: rocks are rude.
  game.rockCooldown -= dt;
  for (const belt of galaxy.belts) {
    if (Math.hypot(belt.x - ship.x, belt.y - ship.y) > 320) continue;
    for (const rock of belt.rocks) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + ship.radius && game.rockCooldown <= 0) {
        ship.hull -= 7;
        game.rockCooldown = 0.6;
        audio.bump();
        const push = 90 / Math.max(20, d);
        ship.vx += (ship.x - rock.x) * push;
        ship.vy += (ship.y - rock.y) * push;
        if (ship.hull <= 0) { endRun(false, 'THE BELT FINISHED WHAT THE DARK BEGAN'); return; }
      }
    }
  }

  // Planets are solid; a hard arrival costs hull.
  const near = nearestPlanet(ship, galaxy, 400);
  if (near) {
    const d = Math.hypot(near.x - ship.x, near.y - ship.y);
    if (d < near.radius + ship.radius) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const nx = (ship.x - near.x) / Math.max(1, d);
      const ny = (ship.y - near.y) / Math.max(1, d);
      ship.x = near.x + nx * (near.radius + ship.radius + 1);
      ship.y = near.y + ny * (near.radius + ship.radius + 1);
      ship.vx *= -0.25; ship.vy *= -0.25;
      if (speed > 190) {
        ship.hull -= 5;
        audio.bump();
        if (ship.hull <= 0) { endRun(false, `A HARD ARRIVAL ON ${near.name.toUpperCase()}`); return; }
      }
    }
  }

  // Scanning and skimming, the heart of the loop.
  game.hint = '';
  const target = nearestPlanet(ship, galaxy, 120);
  if (target && target.type === 'gas') {
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    if (d < target.radius + 46) {
      ship.skimRate = 7;
      ship.fuel = Math.min(120, ship.fuel + 7 * dt);
      game.hint = `Skimming ${target.name} — fuel siphoning…`;
    } else {
      game.hint = `Fly into ${target.name}'s glow to siphon fuel`;
    }
  } else if (target && !target.scanned) {
    if (input.scan) {
      if (!ship.scanTarget) ship.scanTarget = target;
      game.scanTickCooldown -= dt;
      if (game.scanTickCooldown <= 0) { audio.scanTick(ship.scanProgress); game.scanTickCooldown = 0.22; }
    }
    game.hint = ship.scanTarget === target
      ? `Scanning ${target.name}… hold position`
      : `Hold E to scan ${target.name} (${target.type})`;
  } else if (target && target.scanned) {
    game.hint = `${target.name} — already in the log`;
  }
  const finished = updateScan(ship, input, dt);
  if (finished) {
    const found = applyDiscovery(ship, finished, game);
    if (found) {
      game.banner = { entry: found.banner, until: game.time + 5.5 };
      burst(finished.x, finished.y, found.major ? '#ffd75e' : '#7ad9ff', found.major ? 34 : 20);
      audio.discovery(found.major);
      status.textContent = `Discovery: ${found.banner.title} on ${finished.name}. ${found.banner.effect}`;
    }
  }

  // Out of fuel and barely moving is its own slow ending.
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 14 && ship.skimRate === 0) {
    ship.hull -= 1.6 * dt;
    game.hint = 'STRANDED — life support is eating the hull';
    if (ship.hull <= 0) { endRun(false, 'ADRIFT WITHOUT FUEL, THE MOTH WENT DARK'); return; }
  }

  // Home, with the relics, is the win.
  const homeDist = Math.hypot(galaxy.home.x - ship.x, galaxy.home.y - ship.y);
  if (ship.relics >= RELICS_TO_WIN && homeDist < 64) {
    endRun(true);
    return;
  }
  if (ship.relics >= RELICS_TO_WIN && !game.hint) {
    game.hint = 'All relics aboard — return to the Dawn Beacon (green diamond, chart centre)';
  }

  // Particles drift and fade.
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
    p.life -= dt * 0.8;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Camera follows, clamped to the Reach.
  game.camX = Math.max(0, Math.min(WORLD_WIDTH - game.viewW, ship.x - game.viewW / 2));
  game.camY = Math.max(0, Math.min(WORLD_HEIGHT - game.viewH, ship.y - game.viewH / 2));
  if (game.inStorm) {
    game.camX += (Math.random() - 0.5) * 5;
    game.camY += (Math.random() - 0.5) * 5;
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ((game.mode === 'won' || game.mode === 'lost') && (k === 'r' || k === 'enter')) startRun();
  else if (game.mode === 'title' && k === 'enter') startRun();
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (game.mode === 'title') startRun();
});

// Screenshot staging: freeze a mid-story moment of the real game.
if (shotName) {
  stageShot(game, shotName);
  game.time = 2.4;
  game.camX = Math.max(0, Math.min(WORLD_WIDTH - game.viewW, game.ship.x - game.viewW / 2));
  game.camY = Math.max(0, Math.min(WORLD_HEIGHT - game.viewH, game.ship.y - game.viewH / 2));
}

// A handle for automated play-tests: read the state, never write it.
window.__reachbound = () => ({
  mode: game.mode,
  relics: game.ship.relics,
  discoveries: game.ship.discoveries,
  fuel: Math.round(game.ship.fuel),
  hull: Math.round(game.ship.hull),
  data: game.ship.data,
  logEntries: game.log.entries.length,
  shipX: Math.round(game.ship.x),
  shipY: Math.round(game.ship.y),
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  game.viewW = canvas.width;
  game.viewH = canvas.height;
  if (!shotName) update(dt);
  else {
    game.viewW = canvas.width;
    game.viewH = canvas.height;
  }
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
