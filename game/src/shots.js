// shots.js — one job: stage the four screenshot scenes. Each scene is the
// real game, arranged mid-story: the ship placed, the log honestly filled
// by applying real discoveries, the resources set where that moment of a
// run would put them. Nothing is drawn here that the game cannot draw.

import { applyDiscovery } from './discoveries.js';

function allPlanets(galaxy) {
  return galaxy.systems.flatMap((s) => s.planets);
}

function findPlanet(galaxy, predicate, fallbackKind) {
  const planets = allPlanets(galaxy);
  return planets.find(predicate) || planets.find((p) => p.discovery.kind === fallbackKind) || planets[0];
}

// Log some real discoveries on far planets so the log panel and the
// ship's tallies tell the same story the screenshot shows.
function logFinds(game, kinds) {
  const planets = allPlanets(game.galaxy);
  for (const kind of kinds) {
    const planet = planets.find((p) => !p.scanned && p.discovery.kind === kind);
    if (planet) applyDiscovery(game.ship, planet, game);
  }
}

function placeShipNear(game, planet, dx, dy, angle) {
  game.ship.x = planet.x + dx;
  game.ship.y = planet.y + dy;
  game.ship.angle = angle;
  game.ship.vx = 0;
  game.ship.vy = 0;
}

export function stageShot(game, shot) {
  const galaxy = game.galaxy;
  game.mode = 'playing';

  if (shot === 'chart') {
    logFinds(game, ['relic', 'lifeform', 'artifact']);
    const ringed = findPlanet(galaxy, (p) => p.ringed && !p.scanned, 'survey');
    placeShipNear(game, ringed, -190, 120, -0.5);
    game.ship.fuel = 78;
    game.timeLeft = 412;
    game.cycle = 3;
  } else if (shot === 'scan') {
    logFinds(game, ['relic', 'datacore', 'lifeform']);
    const target = findPlanet(galaxy, (p) => !p.scanned && (p.type === 'jungle' || p.type === 'ocean'), 'survey');
    placeShipNear(game, target, -95, 55, -0.35);
    game.ship.scanTarget = target;
    game.ship.scanProgress = 0.68;
    game.ship.fuel = 71;
    game.timeLeft = 356;
    game.cycle = 4;
  } else if (shot === 'relic') {
    logFinds(game, ['lifeform', 'fuelcache', 'artifact']);
    const host = findPlanet(galaxy, (p) => !p.scanned && p.discovery.kind === 'relic', 'relic');
    placeShipNear(game, host, -120, 80, -0.4);
    const found = applyDiscovery(game.ship, host, game);
    if (found) game.banner = { entry: found.banner, until: 1e9 };
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        x: host.x + (Math.random() - 0.5) * 130,
        y: host.y + (Math.random() - 0.5) * 130,
        vx: 0, vy: -8, r: 2 + Math.random() * 2.4,
        color: '#ffd75e', life: 0.9,
      });
    }
    game.ship.fuel = 64;
    game.timeLeft = 289;
    game.cycle = 6;
  } else if (shot === 'storm') {
    logFinds(game, ['relic', 'relic', 'crystals', 'ruins']);
    const storm = galaxy.storms[0];
    game.ship.x = storm.x + 40;
    game.ship.y = storm.y + 20;
    game.ship.angle = 2.6;
    game.ship.hull = 46;
    game.ship.fuel = 38;
    game.inStorm = true;
    game.timeLeft = 198;
    game.cycle = 7;
  }
}
