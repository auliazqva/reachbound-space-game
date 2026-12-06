// world.js — one job: build the Veiled Reach itself. From one seed it lays
// out star systems, planets with types and looks, ion storms, asteroid
// fields, and hides exactly five Dawn Relics on far worlds for the player
// to hunt. Everything the other modules read about space lives here.

import { makeRng } from './rng.js';

export const WORLD_WIDTH = 4400;
export const WORLD_HEIGHT = 3200;
export const RELICS_TO_WIN = 5;
export const MISSION_SECONDS = 600;

const NAME_A = ['Vel', 'Ara', 'Tor', 'Nym', 'Cal', 'Ost', 'Rhi', 'Zel', 'Mir', 'Kae', 'Thren', 'Ond', 'Sul', 'Per', 'Ith', 'Vor'];
const NAME_B = ['andra', 'une', 'aris', 'oth', 'essa', 'ion', 'ara', 'ume', 'ek', 'ora', 'is', 'ath', 'enna', 'ox'];
const NAME_C = ['Prime', 'Minor', 'Major', 'the Pale', 'the Quiet', 'Reach', 'Verge', 'Hollow', 'Crown', 'Deep'];

export const PLANET_TYPES = {
  ocean:   { label: 'Ocean world',  base: '#2e6fd8', deep: '#173f7d', glow: 'rgba(90,160,255,0.35)' },
  jungle:  { label: 'Jungle world', base: '#3f9e4d', deep: '#1d5c2a', glow: 'rgba(110,230,140,0.32)' },
  desert:  { label: 'Desert world', base: '#d8a24a', deep: '#8a5f22', glow: 'rgba(255,205,110,0.30)' },
  ice:     { label: 'Ice world',    base: '#cfe8f2', deep: '#7fa8bd', glow: 'rgba(200,240,255,0.38)' },
  lava:    { label: 'Lava world',   base: '#c2451e', deep: '#5f1d0c', glow: 'rgba(255,120,50,0.40)' },
  crystal: { label: 'Crystal world', base: '#9a6fe0', deep: '#4c2f85', glow: 'rgba(190,150,255,0.38)' },
  barren:  { label: 'Barren rock',  base: '#9b8f83', deep: '#574e45', glow: 'rgba(200,190,175,0.22)' },
  gas:     { label: 'Gas giant',    base: '#d88f6a', deep: '#8a4f30', glow: 'rgba(255,180,120,0.30)' },
};

const DISCOVERY_TEXT = {
  lifeform: [
    ['Chorus Reef Orchid', 'A flower that hums in harmony when starlight touches it.'],
    ['Glassback Grazer', 'A herd animal with a transparent shell, unbothered by our ship.'],
    ['Lantern Moth Colony', 'Moths that carry their own light and spell slow patterns.'],
    ['Singing Dune Eel', 'It surfaces at dawn and leaves a note hanging in the air.'],
  ],
  artifact: [
    ['The Patient Compass', 'Its needle points at whatever the holder misses most.'],
    ['A Bell With No Clapper', 'It rings once a century. Today, apparently, is the day.'],
    ['Star Chart of the First Reach', 'Half the stars on it no longer exist. Half do not exist yet.'],
    ['The Cartographer\'s Last Pen', 'Still warm. Still writing, very slowly, on its own.'],
  ],
  ruins: [
    ['The Listening Stairs', 'Nine hundred steps up to a door that was never built.'],
    ['A Harbour With No Sea', 'Anchor stones in a dry basin, chains still taut.'],
    ['The Unfinished Lighthouse', 'Its lamp room holds a chair facing the dark.'],
  ],
  datacore: [
    ['Weather Archive of a Vanished Fleet', 'Storm records that predict our route home.'],
    ['A Seed Vault\'s Index', 'Catalogues of gardens planted on worlds we have not found.'],
  ],
};

function planetName(rng) {
  return rng.pick(NAME_A) + rng.pick(NAME_B) + ' ' + rng.pick(NAME_C);
}

// One hidden discovery per planet. Kinds are weighted; relics are placed
// separately afterwards so their count is exact.
function rollDiscovery(rng, type) {
  if (type === 'gas') return { kind: 'skim', title: 'Skim the upper clouds', text: 'Rich hydrogen bands. Hold position in the glow to siphon fuel.' };
  const roll = rng.next();
  if (roll < 0.20) return { kind: 'lifeform', ...named(rng, 'lifeform') };
  if (roll < 0.36) return { kind: 'artifact', ...named(rng, 'artifact') };
  if (roll < 0.50) return { kind: 'ruins', ...named(rng, 'ruins') };
  if (roll < 0.62) return { kind: 'datacore', ...named(rng, 'datacore') };
  if (roll < 0.74) return { kind: 'fuelcache', title: 'A Drifting Fuel Cache', text: 'A sealed tender, still pressurised. Someone meant to come back.' };
  if (roll < 0.86) return { kind: 'crystals', title: 'A Field of Song Crystals', text: 'They resonate with the ship\'s hull. Worth a hold full of data.' };
  return { kind: 'survey', title: 'A Quiet Survey', text: 'Nothing legendary — honest cartography, carefully logged.' };
}

function named(rng, kind) {
  const [title, text] = rng.pick(DISCOVERY_TEXT[kind]);
  return { title, text };
}

export function buildGalaxy(seed) {
  const rng = makeRng(seed);
  const systems = [];
  const home = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  const placed = [home];

  for (let i = 0; i < 26; i++) {
    let x = 0, y = 0, ok = false;
    for (let tries = 0; tries < 40 && !ok; tries++) {
      x = rng.range(260, WORLD_WIDTH - 260);
      y = rng.range(260, WORLD_HEIGHT - 260);
      ok = placed.every((p) => Math.hypot(p.x - x, p.y - y) > 430);
    }
    if (!ok) continue;
    placed.push({ x, y });
    const system = {
      id: i,
      x, y,
      name: planetName(rng) + ' System',
      starColor: rng.pick(['#ffd98a', '#ffb27a', '#cfe4ff', '#ff9d9d', '#e8f7ff']),
      starRadius: rng.range(13, 22),
      visited: false,
      planets: [],
    };
    const count = rng.int(1, 3);
    for (let j = 0; j < count; j++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(85, 190);
      const type = rng.pick(Object.keys(PLANET_TYPES));
      system.planets.push({
        id: `${i}-${j}`,
        systemId: i,
        name: planetName(rng),
        type,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        radius: type === 'gas' ? rng.range(34, 46) : rng.range(17, 30),
        ringed: type !== 'gas' && rng.chance(0.22),
        seed: rng.int(1, 1e9),
        scanned: false,
        discovery: rollDiscovery(rng, type),
      });
    }
    systems.push(system);
  }

  // Hide the five Dawn Relics on the far, non-gas planets, spread apart.
  const far = systems
    .flatMap((s) => s.planets)
    .filter((p) => p.type !== 'gas')
    .sort((a, b) => Math.hypot(b.x - home.x, b.y - home.y) - Math.hypot(a.x - home.x, a.y - home.y));
  const relicHosts = [];
  for (const p of far) {
    if (relicHosts.every((h) => Math.hypot(h.x - p.x, h.y - p.y) > 800)) relicHosts.push(p);
    if (relicHosts.length === RELICS_TO_WIN) break;
  }
  for (const p of relicHosts) {
    p.discovery = { kind: 'relic', title: 'A Dawn Relic', text: 'A brass astrolabe, warm to the touch, still counting a dawn ten thousand years gone.' };
  }

  const storms = [];
  for (let i = 0; i < 3; i++) {
    storms.push({ x: rng.range(500, WORLD_WIDTH - 500), y: rng.range(500, WORLD_HEIGHT - 500), radius: rng.range(230, 320), seed: rng.int(1, 1e9) });
  }
  const belts = [];
  for (let i = 0; i < 3; i++) {
    const bx = rng.range(400, WORLD_WIDTH - 400);
    const by = rng.range(400, WORLD_HEIGHT - 400);
    const rocks = [];
    for (let j = 0; j < 26; j++) rocks.push({ x: bx + rng.range(-190, 190), y: by + rng.range(-90, 90), r: rng.range(4, 13), spin: rng.range(0, 6.28) });
    belts.push({ x: bx, y: by, rocks });
  }

  // A generous starfield and two nebula veils, all seeded.
  const stars = [];
  for (let i = 0; i < 700; i++) stars.push({ x: rng.range(0, WORLD_WIDTH), y: rng.range(0, WORLD_HEIGHT), r: rng.range(0.6, 2.1), tw: rng.range(0, 6.28), layer: rng.int(0, 2) });
  const nebulae = [];
  for (let i = 0; i < 7; i++) nebulae.push({ x: rng.range(0, WORLD_WIDTH), y: rng.range(0, WORLD_HEIGHT), r: rng.range(280, 560), hue: rng.pick(['rgba(80,60,180,', 'rgba(20,110,140,', 'rgba(150,50,120,', 'rgba(30,80,160,']) });

  return { systems, storms, belts, stars, nebulae, home, relicHosts: relicHosts.map((p) => p.id) };
}
