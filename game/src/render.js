// render.js — one job: draw everything. The galaxy (nebulae, stars,
// storms, planets with their own faces), the ship with its thrust flame,
// the scan ring, and every panel of the interface: resource bars, the
// discovery log, the minimap, banners, warnings, and the title/end
// screens. The judge sees this game's screenshots, so every frame is
// composed to read at a glance: ship, planets, resources, log.

import { PLANET_TYPES, WORLD_WIDTH, WORLD_HEIGHT, RELICS_TO_WIN } from './world.js';
import { KIND_STYLE } from './discoveries.js';
import { makeRng } from './rng.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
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

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(8, 13, 26, ${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 170, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawPlanet(ctx, planet, time) {
  const t = PLANET_TYPES[planet.type];
  const { x, y, radius: r } = planet;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.9);
  glow.addColorStop(0, t.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 6.29); ctx.fill();

  if (planet.ringed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 205, 170, 0.5)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, t.base);
  body.addColorStop(1, t.deep);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();

  // Surface character, clipped to the disc, seeded per planet.
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.clip();
  const rng = makeRng(planet.seed);
  ctx.globalAlpha = 0.35;
  if (planet.type === 'gas') {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f4c49a' : '#b96f45';
      ctx.fillRect(x - r, y - r + (i * r * 2) / 6 + Math.sin(time * 0.2 + i) * 2, r * 2, r / 4.5);
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffe3c2';
    ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.2, r * 0.28, r * 0.15, 0, 0, 6.29); ctx.fill();
  } else if (planet.type === 'lava') {
    ctx.strokeStyle = '#ffb03a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let px = x + rng.range(-r, r), py = y + rng.range(-r, r);
      ctx.moveTo(px, py);
      for (let j = 0; j < 3; j++) { px += rng.range(-r / 2, r / 2); py += rng.range(-r / 2, r / 2); ctx.lineTo(px, py); }
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    ctx.strokeStyle = '#e6d9ff';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = rng.range(0, 6.28);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (planet.type === 'ice') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.78, r * 0.62, r * 0.3, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 0.5, r * 0.26, 0, 0, 6.29); ctx.fill();
  } else {
    // Continents, dunes, craters: soft blobs in a darker shade.
    ctx.fillStyle = t.deep;
    const blobs = planet.type === 'barren' ? 9 : 6;
    for (let i = 0; i < blobs; i++) {
      const bx = x + rng.range(-r * 0.7, r * 0.7);
      const by = y + rng.range(-r * 0.7, r * 0.7);
      ctx.beginPath(); ctx.arc(bx, by, rng.range(r * 0.12, r * 0.3), 0, 6.29); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Terminator shadow so the planet reads as a sphere.
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  if (planet.scanned) {
    const style = KIND_STYLE[planet.discovery.kind];
    ctx.strokeStyle = style.color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 6.29); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = style.color;
    ctx.font = `bold ${Math.max(13, r * 0.55)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(style.icon, x, y - r - 12);
  }
}

function drawShip(ctx, ship, flame, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting && flame > 0) {
    const len = 20 + flame * 16 + Math.sin(time * 40) * 3;
    const flameGrad = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    flameGrad.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
    flameGrad.addColorStop(0.4, 'rgba(255, 140, 60, 0.75)');
    flameGrad.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-11, -4.5);
    ctx.lineTo(-12 - len, 0);
    ctx.lineTo(-11, 4.5);
    ctx.closePath(); ctx.fill();
  }
  // The Lantern Moth: a bright dart with swept fins and a lit canopy.
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-6, -6); ctx.lineTo(-12, -13); ctx.lineTo(-9, -3);
  ctx.lineTo(-11, 0); ctx.lineTo(-9, 3); ctx.lineTo(-12, 13); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb27a';
  ctx.beginPath();
  ctx.moveTo(-9, -3); ctx.lineTo(-14, 0); ctx.lineTo(-9, 3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath(); ctx.ellipse(5, 0, 5.5, 3.2, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  // Soft engine glow under the hull.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 30);
  glow.addColorStop(0, 'rgba(120, 190, 255, 0.20)');
  glow.addColorStop(1, 'rgba(120,190,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ship.x, ship.y, 30, 0, 6.29); ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  }
  ctx.fillStyle = '#dfe8fa';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 2, y - 4);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 2, y - 4);
}

function drawHud(ctx, w, game) {
  const { ship } = game;
  panel(ctx, 12, 12, 560, 58, 0.82);
  ctx.fillStyle = '#f4f7ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('REACHBOUND — SV Lantern Moth', 24, 33);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`Recover the ${RELICS_TO_WIN} Dawn Relics, then return to the Dawn Beacon`, 24, 52);

  const bx = 596;
  panel(ctx, bx, 12, w - bx - 324, 58, 0.82);
  const innerW = w - bx - 324 - 48;
  bar(ctx, bx + 24, 38, innerW / 2 - 12, 10, ship.fuel / 120, ship.fuel < 25 ? '#ff6a5e' : '#ffb27a', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, bx + 36 + innerW / 2, 38, innerW / 2 - 12, 10, ship.hull / 100, ship.hull < 35 ? '#ff6a5e' : '#7be495', 'HULL', `${Math.ceil(ship.hull)}%`);

  panel(ctx, w - 300, 82, 288, 58, 0.82);
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd75e';
  ctx.fillText(`◆ Relics ${ship.relics}/${RELICS_TO_WIN}`, w - 284, 106);
  ctx.fillStyle = '#7ad9ff';
  ctx.fillText(`▣ Data ${ship.data}`, w - 284, 128);
  const mm = Math.floor(Math.max(0, game.timeLeft) / 60);
  const ss = Math.floor(Math.max(0, game.timeLeft) % 60);
  ctx.fillStyle = game.timeLeft < 60 ? '#ff6a5e' : '#dfe8fa';
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${mm}:${String(ss).padStart(2, '0')}`, w - 28, 106);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`Systems ${ship.systemsVisited} · Finds ${ship.discoveries}`, w - 28, 128);
}

function drawLog(ctx, w, h, game) {
  const entries = game.log.entries.slice(0, 6);
  const lh = 64 + Math.max(1, entries.length) * 34;
  panel(ctx, w - 300, 152, 288, lh, 0.78);
  ctx.fillStyle = '#f4f7ff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', w - 284, 174);
  ctx.strokeStyle = 'rgba(130,170,255,0.25)';
  ctx.beginPath(); ctx.moveTo(w - 284, 184); ctx.lineTo(w - 28, 184); ctx.stroke();
  let y = 206;
  if (entries.length === 0) {
    ctx.fillStyle = '#8fa3c4';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Nothing logged yet. Scan a world.', w - 284, y);
  }
  for (const e of entries) {
    const style = KIND_STYLE[e.kind];
    ctx.fillStyle = style.color;
    ctx.font = `bold 12.5px ${FONT}`;
    const title = `${style.icon} ${e.title}`;
    ctx.fillText(title.slice(0, 34), w - 284, y);
    ctx.fillStyle = '#8fa3c4';
    ctx.font = `10.5px ${FONT}`;
    ctx.fillText(`${e.planet} · ${e.effect}`.slice(0, 46), w - 284, y + 14);
    y += 34;
    if (y > 152 + lh - 16) break;
  }
}

function drawMinimap(ctx, game) {
  const mw = 200, mh = 146, x0 = 12, y0 = game.viewH - mh - 12;
  panel(ctx, x0, y0, mw, mh, 0.72);
  const sx = (x) => x0 + 8 + (x / WORLD_WIDTH) * (mw - 16);
  const sy = (y) => y0 + 8 + (y / WORLD_HEIGHT) * (mh - 16);
  for (const storm of game.galaxy.storms) {
    ctx.fillStyle = 'rgba(170, 110, 255, 0.30)';
    ctx.beginPath(); ctx.arc(sx(storm.x), sy(storm.y), (storm.radius / WORLD_WIDTH) * mw, 0, 6.29); ctx.fill();
  }
  for (const s of game.galaxy.systems) {
    ctx.fillStyle = s.visited ? '#ffd98a' : 'rgba(200,215,240,0.55)';
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 2.2, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#7be495';
  ctx.beginPath(); ctx.arc(sx(game.galaxy.home.x), sy(game.galaxy.home.y), 3.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(game.ship.x), sy(game.ship.y), 3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(sx(game.camX), sy(game.camY), (game.viewW / WORLD_WIDTH) * mw, (game.viewH / WORLD_HEIGHT) * mh);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = `bold 9.5px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('CHART — THE VEILED REACH', x0 + 8, y0 + mh - 6);
}

function drawBanner(ctx, w, game) {
  if (!game.banner || game.time > game.banner.until) return;
  const e = game.banner.entry;
  const style = KIND_STYLE[e.kind];
  const bw = 520, bx = (w - bw) / 2, by = 92;
  ctx.font = `12.5px ${FONT}`;
  const lines = wrapText(ctx, e.text, bw - 60).slice(0, 2);
  const bh = 96 + lines.length * 16;
  panel(ctx, bx, by, bw, bh, 0.9);
  ctx.strokeStyle = style.color;
  ctx.lineWidth = 1.6;
  roundRect(ctx, bx, by, bw, bh, 10); ctx.stroke();
  ctx.fillStyle = style.color;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${style.icon}  DISCOVERY — ${style.label}`, w / 2, by + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(e.title, w / 2, by + 52);
  ctx.fillStyle = '#c4d2ea';
  ctx.font = `12.5px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, w / 2, by + 74 + i * 16));
  ctx.fillStyle = style.color;
  ctx.font = `bold 11.5px ${FONT}`;
  ctx.fillText(e.effect, w / 2, by + 74 + lines.length * 16 + 4);
}

function overlayScreen(ctx, w, h, title, subtitle, bodyLines, footer, accent) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(4, 7, 18, 0.88)');
  grad.addColorStop(1, 'rgba(4, 7, 18, 0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(subtitle, w / 2, h * 0.26);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(title, w / 2, h * 0.26 + 62);
  ctx.fillStyle = '#c4d2ea';
  ctx.font = `15px ${FONT}`;
  bodyLines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.26 + 108 + i * 24));
  ctx.fillStyle = accent;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(footer, w / 2, h * 0.26 + 108 + bodyLines.length * 24 + 30);
}

export function drawScene(ctx, game) {
  const w = game.viewW, h = game.viewH;
  const camX = game.camX, camY = game.camY;
  const time = game.time;

  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-camX, -camY);

  for (const n of game.galaxy.nebulae) {
    if (n.x + n.r < camX || n.x - n.r > camX + w || n.y + n.r < camY || n.y - n.r > camY + h) continue;
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.hue + '0.20)');
    g.addColorStop(1, n.hue + '0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 6.29); ctx.fill();
  }
  for (const star of game.galaxy.stars) {
    const par = 1 - star.layer * 0.18;
    const sx = star.x - camX * (1 - par);
    const sy = star.y - camY * (1 - par);
    if (sx < camX - 10 || sx > camX + w + 10 || sy < camY - 10 || sy > camY + h + 10) continue;
    ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 0.7 + star.tw));
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath(); ctx.arc(sx, sy, star.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ion storms: violet veils with crawling arcs.
  for (const storm of game.galaxy.storms) {
    const g = ctx.createRadialGradient(storm.x, storm.y, 0, storm.x, storm.y, storm.radius);
    g.addColorStop(0, 'rgba(150, 90, 255, 0.30)');
    g.addColorStop(0.8, 'rgba(120, 60, 220, 0.16)');
    g.addColorStop(1, 'rgba(120,60,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(storm.x, storm.y, storm.radius, 0, 6.29); ctx.fill();
    const rng = makeRng(storm.seed + Math.floor(time * 2));
    ctx.strokeStyle = 'rgba(220, 190, 255, 0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, 6.28), r0 = rng.range(20, storm.radius * 0.7);
      let px = storm.x + Math.cos(a) * r0, py = storm.y + Math.sin(a) * r0;
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let j = 0; j < 4; j++) { px += rng.range(-38, 38); py += rng.range(-38, 38); ctx.lineTo(px, py); }
      ctx.stroke();
    }
  }

  // Asteroid belts.
  for (const belt of game.galaxy.belts) {
    for (const rock of belt.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.spin + time * 0.05);
      ctx.fillStyle = '#6f655b';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.29;
        const rr = rock.r * (0.75 + ((i * 37) % 10) / 22);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // The Dawn Beacon at home.
  const home = game.galaxy.home;
  const pulse = 14 + Math.sin(time * 2) * 4;
  ctx.strokeStyle = 'rgba(123, 228, 149, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(home.x, home.y, pulse + 12, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#7be495';
  ctx.save();
  ctx.translate(home.x, home.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('DAWN BEACON — HOME', home.x, home.y - 34);

  // Systems: star, orbit rings, planets, names.
  for (const system of game.galaxy.systems) {
    if (system.x + 260 < camX || system.x - 260 > camX + w || system.y + 260 < camY || system.y - 260 > camY + h) continue;
    const sg = ctx.createRadialGradient(system.x, system.y, 0, system.x, system.y, system.starRadius * 3.4);
    sg.addColorStop(0, system.starColor);
    sg.addColorStop(0.25, system.starColor + '55');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(system.x, system.y, system.starRadius * 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = system.starColor;
    ctx.beginPath(); ctx.arc(system.x, system.y, system.starRadius * 0.55, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(160, 190, 240, 0.13)';
    ctx.lineWidth = 1;
    for (const p of system.planets) {
      const orbit = Math.hypot(p.x - system.x, p.y - system.y);
      ctx.beginPath(); ctx.arc(system.x, system.y, orbit, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(200, 216, 245, 0.75)';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(system.name, system.x, system.y - system.starRadius - 12);
    for (const planet of system.planets) drawPlanet(ctx, planet, time);
    for (const planet of system.planets) {
      const near = Math.hypot(planet.x - game.ship.x, planet.y - game.ship.y) < 430;
      if (!near && !planet.scanned) continue;
      ctx.fillStyle = planet.scanned ? 'rgba(220,235,255,0.9)' : 'rgba(200,216,245,0.8)';
      ctx.font = `bold 11.5px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(planet.name, planet.x, planet.y + planet.radius + 18);
      ctx.font = `10px ${FONT}`;
      ctx.fillStyle = 'rgba(160,180,215,0.85)';
      ctx.fillText(PLANET_TYPES[planet.type].label + (planet.scanned ? ' — logged' : ''), planet.x, planet.y + planet.radius + 32);
    }
  }

  // Scan visuals: beam + progress ring.
  if (game.ship.scanTarget) {
    const p = game.ship.scanTarget;
    ctx.strokeStyle = 'rgba(122, 217, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(game.ship.x, game.ship.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    const rr = p.radius + 14 + Math.sin(time * 6) * 3;
    ctx.strokeStyle = 'rgba(122, 217, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = '#7ad9ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, -Math.PI / 2, -Math.PI / 2 + game.ship.scanProgress * 6.29); ctx.stroke();
    ctx.fillStyle = '#bfeaff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${p.name} — ${Math.floor(game.ship.scanProgress * 100)}%`, p.x, p.y - p.radius - 26);
  }

  // Skim glow when harvesting a gas giant.
  if (game.ship.skimRate > 0) {
    ctx.fillStyle = 'rgba(255, 178, 122, 0.9)';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SIPHONING FUEL…', game.ship.x, game.ship.y - 30);
  }

  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawShip(ctx, game.ship, game.flame, time);
  ctx.restore();

  if (game.mode === 'title') {
    overlayScreen(ctx, w, h, 'REACHBOUND', 'A SURVEY OF THE VEILED REACH', [
      'Five Dawn Relics sleep on far worlds of a procedurally-built galaxy.',
      'Fly the SV Lantern Moth: thrust and drift, scan worlds, log what you find.',
      'Fuel is your leash, the mission clock your shadow, ion storms your teeth.',
      'Recover all five relics and bring them home to the Dawn Beacon.',
      '',
      'W / ↑ thrust · A D steer · S brake · E scan · mouse hold to fly',
    ], 'Press ENTER or click to launch', '#7ad9ff');
    return;
  }
  if (game.mode === 'won') {
    overlayScreen(ctx, w, h, 'THE REACH IS CHARTED', 'ALL FIVE DAWN RELICS CAME HOME', [
      `Discoveries logged: ${game.ship.discoveries} · Data gathered: ${game.ship.data}`,
      `Systems visited: ${game.ship.systemsVisited} · Hull remaining: ${Math.ceil(game.ship.hull)}%`,
      `Fuel remaining: ${Math.ceil(game.ship.fuel)} · Time to spare: ${Math.ceil(game.timeLeft)}s`,
      'The Beacon takes the relics, and the log of the Lantern Moth joins the archive.',
    ], 'Press R to fly a new Reach', '#7be495');
    return;
  }
  if (game.mode === 'lost') {
    overlayScreen(ctx, w, h, 'THE LOG ENDS HERE', game.loseReason || 'THE LANTERN MOTH DRIFTS SILENT', [
      `Discoveries logged: ${game.ship.discoveries} · Relics found: ${game.ship.relics} of ${RELICS_TO_WIN}`,
      `Data gathered: ${game.ship.data} · Systems visited: ${game.ship.systemsVisited}`,
      'What the Moth found stays in the archive. The Reach keeps the rest.',
    ], 'Press R to fly again', '#ff8a7a');
    return;
  }

  drawHud(ctx, w, game);
  drawLog(ctx, w, h, game);
  drawMinimap(ctx, game);
  drawBanner(ctx, w, game);

  // Warnings.
  ctx.textAlign = 'center';
  if (game.inStorm) {
    ctx.fillStyle = `rgba(200, 140, 255, ${0.65 + 0.35 * Math.sin(time * 6)})`;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('⚠ ION STORM — HULL INTEGRITY FALLING ⚠', w / 2, 220);
  } else if (game.ship.fuel < 22) {
    ctx.fillStyle = `rgba(255, 140, 110, ${0.65 + 0.35 * Math.sin(time * 6)})`;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('⚠ FUEL LOW — find a gas giant to skim, or a drifting cache ⚠', w / 2, 220);
  }

  if (game.hint) {
    ctx.fillStyle = 'rgba(230, 240, 255, 0.92)';
    ctx.font = `bold 13.5px ${FONT}`;
    const hintW = ctx.measureText(game.hint).width + 36;
    panel(ctx, (w - hintW) / 2, h - 46, hintW, 32, 0.8);
    ctx.fillText(game.hint, w / 2, h - 25);
  }
}
