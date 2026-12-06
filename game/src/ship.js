// ship.js — one job: the survey ship SV Lantern Moth. Position, velocity
// with real drift (thrust adds, nothing quietly subtracts), fuel burn,
// hull, cargo of data, and the scan action that turns a nearby planet
// from a dot into a discovery.

export const SHIP_LIMITS = { fuelMax: 120, hullMax: 100, scanSeconds: 1.4 };

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: 11,
    fuel: 96,
    hull: 100,
    data: 0,
    relics: 0,
    discoveries: 0,
    systemsVisited: 1,
    thrusting: false,
    braking: false,
    scanTarget: null,
    scanProgress: 0,
    skimRate: 0,
    dead: false,
  };
}

// Steer toward a heading and burn fuel to move. Returns the flame length
// (0..1) so the renderer can draw the thrust the player can feel.
export function updateShip(ship, input, dt) {
  ship.thrusting = false;
  ship.skimRate = 0;
  if (ship.dead) return 0;

  let flame = 0;
  const turnRate = 3.4;
  if (input.left) ship.angle -= turnRate * dt;
  if (input.right) ship.angle += turnRate * dt;

  // Mouse flight: hold the pointer and the ship turns toward it and burns.
  if (input.pointerDown && input.pointerWorld) {
    const dx = input.pointerWorld.x - ship.x;
    const dy = input.pointerWorld.y - ship.y;
    if (Math.hypot(dx, dy) > 26) {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
      if (Math.abs(diff) < 0.6) input.thrust = true;
    }
  }

  if (input.thrust && ship.fuel > 0) {
    const accel = 165;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - 3.1 * dt);
    ship.thrusting = true;
    flame = 0.7 + Math.random() * 0.3;
  }
  if (input.brake) {
    const damp = Math.pow(0.12, dt);
    ship.vx *= damp;
    ship.vy *= damp;
    if (ship.fuel > 0) ship.fuel = Math.max(0, ship.fuel - 0.7 * dt);
    ship.braking = true;
  }

  // Soft speed ceiling: past it, drag from the Reach's thin aether.
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 340;
  if (speed > maxSpeed) {
    const f = maxSpeed / speed;
    ship.vx *= f;
    ship.vy *= f;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return flame;
}

export function nearestPlanet(ship, galaxy, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const system of galaxy.systems) {
    for (const planet of system.planets) {
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
      if (d < bestDist) {
        bestDist = d;
        best = planet;
      }
    }
  }
  return best;
}

// Advance an in-progress scan; returns the planet when the scan completes.
export function updateScan(ship, input, dt) {
  if (!ship.scanTarget) return null;
  const planet = ship.scanTarget;
  const inRange = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius < 120;
  if (!input.scan || !inRange || ship.fuel <= 0) {
    ship.scanProgress = Math.max(0, ship.scanProgress - dt * 1.6);
    if (ship.scanProgress === 0) ship.scanTarget = null;
    return null;
  }
  ship.scanProgress += dt / SHIP_LIMITS.scanSeconds;
  if (ship.scanProgress >= 1) {
    ship.scanProgress = 0;
    ship.scanTarget = null;
    ship.fuel = Math.max(0, ship.fuel - 1);
    return planet;
  }
  return null;
}
