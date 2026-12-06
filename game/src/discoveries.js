// discoveries.js — one job: what a finished scan means. It marks the
// planet scanned, applies the find's effect to the ship (fuel, data,
// time, hull, a relic toward the win), writes the discovery log entry,
// and returns the banner the renderer shows. Discoveries change the next
// move: caches refill the tank, cores buy time, storms bite back.

export const KIND_STYLE = {
  relic:     { icon: '◆', color: '#ffd75e', label: 'DAWN RELIC' },
  lifeform:  { icon: '✿', color: '#8df0a0', label: 'LIFEFORM' },
  artifact:  { icon: '✦', color: '#c9a6ff', label: 'ARTIFACT' },
  ruins:     { icon: '▲', color: '#f0c48d', label: 'RUINS' },
  datacore:  { icon: '▣', color: '#7ad9ff', label: 'DATA CORE' },
  fuelcache: { icon: '⬢', color: '#ffb27a', label: 'FUEL CACHE' },
  crystals:  { icon: '✧', color: '#a6f2ff', label: 'CRYSTALS' },
  survey:    { icon: '●', color: '#b9c4d6', label: 'SURVEY' },
  skim:      { icon: '◍', color: '#ffb27a', label: 'GAS GIANT' },
};

export function createLog() {
  const entries = [];
  return {
    entries,
    add(entry) {
      entries.unshift(entry);
      if (entries.length > 40) entries.pop();
    },
  };
}

// Apply a planet's hidden discovery. Returns { banner, major } or null
// when there is nothing to apply (a gas giant is skimmed, not scanned).
export function applyDiscovery(ship, planet, state) {
  const d = planet.discovery;
  if (!d || d.kind === 'skim' || planet.scanned) return null;
  planet.scanned = true;
  ship.discoveries += 1;

  let effect = '';
  switch (d.kind) {
    case 'relic':
      ship.relics += 1;
      ship.data += 15;
      effect = `Relic ${ship.relics} of 5 aboard · +15 data`;
      break;
    case 'lifeform':
      ship.data += 10;
      state.timeLeft += 15;
      effect = '+10 data · +15s signal';
      break;
    case 'artifact':
      ship.data += 12;
      effect = '+12 data · in the vault';
      break;
    case 'ruins':
      ship.data += 8;
      effect = '+8 data · charted';
      break;
    case 'datacore':
      ship.data += 9;
      state.timeLeft += 25;
      effect = '+9 data · +25s window';
      break;
    case 'fuelcache':
      ship.fuel = Math.min(120, ship.fuel + 34);
      effect = '+34 fuel · tanks topped';
      break;
    case 'crystals':
      ship.data += 14;
      effect = '+14 data · hold singing';
      break;
    default:
      ship.data += 4;
      effect = '+4 data · chart updated';
  }

  const entry = {
    kind: d.kind,
    title: d.title,
    text: d.text,
    planet: planet.name,
    effect,
    cycle: state.cycle,
  };
  state.log.add(entry);
  return { banner: entry, major: d.kind === 'relic' };
}
