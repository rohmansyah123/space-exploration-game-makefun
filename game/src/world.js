// Procedural star systems: every system is grown from a seed — its star, its planets with
// their own colours, rings and atmospheres, its asteroid field and its one anomaly. Systems
// further from home are richer and more dangerous: more asteroids, stronger gravity, rarer finds.
import { makeRng } from './random.js';

export const SYSTEM_NAMES = [
  'KEPLER VERGE',
  'THE EMBER REACH',
  'HALCYON DEEP',
  'VOSTOK DRIFT',
  'THE LAST LIGHT',
];

export const WORLD_HALF = 3600;

const PLANET_TYPES = [
  {
    type: 'rocky', names: ['CINDER', 'BASALT', 'FERRUM', 'OCHRE'],
    colors: ['#b5563c', '#8a5a3b', '#a34a2e'], atmo: '#ff9a5c',
    desc: 'Ferric deserts under a thin, rust-red sky.',
  },
  {
    type: 'ocean', names: ['PELAGIA', 'NEREID', 'THALASSA', 'MARROW'],
    colors: ['#2a6db0', '#1f4e86', '#3d8fc4'], atmo: '#7cc4ff',
    desc: 'A world ocean, deep and unmapped, with storm cells the size of continents.',
  },
  {
    type: 'gas giant', names: ['BRUMA', 'ZEPHYR', 'HALCYON', 'NIMBUS'],
    colors: ['#c9a86a', '#b98d4f', '#d8bd85'], atmo: '#f2d492',
    desc: 'A banded gas giant. Skim its upper clouds to scoop fuel — if you dare.',
    scoop: true,
  },
  {
    type: 'ice', names: ['GLACIA', 'FROSTBITE', 'PERMAFROST', 'SVALBARD'],
    colors: ['#a8c8d8', '#8fb4c8', '#c4dce8'], atmo: '#cfeaff',
    desc: 'Glacier plains over a buried ocean. Something glints under the ice.',
  },
  {
    type: 'jungle', names: ['VERDANT', 'THALLIA', 'CANOPY', 'BLOOM'],
    colors: ['#3f7d4a', '#2f6b3c', '#57a05e'], atmo: '#9fe08a',
    desc: 'A greenhouse world. The canopy hides structures that are not natural.',
  },
  {
    type: 'lava', names: ['PYRA', 'MAGMARA', 'IGNIS', 'EMBER'],
    colors: ['#c43c1e', '#8a2410', '#e06a2a'], atmo: '#ff7a3c',
    desc: 'Rivers of molten rock. The crust itself is still cooling.',
  },
  {
    type: 'desert', names: ['DUNE', 'ARIDIA', 'SABLE', 'KHAMSIN'],
    colors: ['#c9a35c', '#b08d4a', '#d8bc7a'], atmo: '#f2dd9e',
    desc: 'Dune seas that shift with every storm. Ruins poke through the sand.',
  },
];

const ANOMALIES = [
  { kind: 'derelict', name: 'DERELICT HAULER', desc: 'A dead freighter, holds still warm. Its log core is intact.' },
  { kind: 'monolith', name: 'BLACK MONOLITH', desc: 'A perfect slab, older than the star. It hums when scanned.' },
  { kind: 'comet', name: 'COMET VAEL', desc: 'A wandering comet, rich in volatiles and old ice.' },
  { kind: 'signal', name: 'GHOST SIGNAL', desc: 'A repeating signal from nothing. It answers the scan back.' },
];

const STAR_COLORS = [
  { core: '#fff3c4', glow: '#ffb347', name: 'G-type star' },
  { core: '#ffe9d6', glow: '#ff7a3c', name: 'K-type star' },
  { core: '#d6ecff', glow: '#5aa9ff', name: 'B-type star' },
  { core: '#ffd6e0', glow: '#ff5a8a', name: 'M-type star' },
  { core: '#f2ffe0', glow: '#c4ff5a', name: 'F-type star' },
];

function drawPlanetSprite(planet) {
  const pad = planet.ring ? Math.round(planet.r * 1.9) : Math.round(planet.r * 1.3);
  const size = pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const rng = makeRng(planet.spriteSeed);

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(cx, cy, planet.r * 0.9, cx, cy, planet.r * 1.35);
  halo.addColorStop(0, planet.atmo + '55');
  halo.addColorStop(1, planet.atmo + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, planet.r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Body with latitude bands and blotches.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, planet.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = planet.colors[0];
  ctx.fillRect(cx - planet.r, cy - planet.r, planet.r * 2, planet.r * 2);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = planet.colors[1 + (i % 2)];
    ctx.globalAlpha = 0.25 + rng.next() * 0.3;
    const bandY = cy - planet.r + (i / 9) * planet.r * 2 + rng.range(-6, 6);
    const bandH = planet.r * (0.08 + rng.next() * 0.16);
    ctx.fillRect(cx - planet.r, bandY, planet.r * 2, bandH);
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = planet.colors[rng.int(0, 2)];
    ctx.globalAlpha = 0.12 + rng.next() * 0.25;
    const bx = cx + rng.range(-planet.r, planet.r) * 0.8;
    const by = cy + rng.range(-planet.r, planet.r) * 0.8;
    const br = planet.r * rng.range(0.05, 0.2);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terminator shadow on the night side.
  const shade = ctx.createLinearGradient(cx - planet.r, cy - planet.r, cx + planet.r, cy + planet.r);
  shade.addColorStop(0, 'rgba(255,255,255,0.10)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(cx - planet.r, cy - planet.r, planet.r * 2, planet.r * 2);
  ctx.restore();

  // Ring for gas giants and a few others.
  if (planet.ring) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220,200,160,0.75)';
    ctx.lineWidth = Math.max(2, planet.r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.r * 1.75, planet.r * 0.42, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,200,160,0.4)';
    ctx.lineWidth = Math.max(1, planet.r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.r * 1.5, planet.r * 0.34, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.restore();
  }
  return { canvas, pad };
}

export function createSystem(index, seed) {
  const rng = makeRng(seed * 1000 + index * 77 + 13);
  const starSpec = STAR_COLORS[index % STAR_COLORS.length];
  const star = {
    x: 0, y: 0, r: 200 + index * 12,
    core: starSpec.core, glow: starSpec.glow, name: starSpec.name,
    heatR: 560 + index * 30,
  };

  const usedNames = new Set();
  const planetCount = 5 + Math.min(2, index);
  const planets = [];
  for (let i = 0; i < planetCount; i++) {
    const spec = rng.pick(PLANET_TYPES);
    const name = spec.names.find((n) => !usedNames.has(n)) || `${spec.names[0]}-${i + 1}`;
    usedNames.add(name);
    const orbitR = 750 + i * 420 + rng.range(-60, 60);
    const planet = {
      id: `planet-${i}`,
      kind: 'planet',
      name,
      type: spec.type,
      desc: spec.desc,
      colors: spec.colors,
      atmo: spec.atmo,
      scoop: !!spec.scoop,
      orbitR,
      angle: rng.angle(),
      orbitSpeed: (0.014 + rng.next() * 0.012) * (rng.chance(0.5) ? 1 : -1),
      r: spec.type === 'gas giant' ? rng.int(72, 96) : rng.int(42, 64),
      ring: spec.type === 'gas giant' || rng.chance(0.22),
      surveyed: false,
      scanProgress: 0,
      value: 100 + index * 25,
      rarity: 'common',
      spriteSeed: rng.int(1, 999999),
      x: 0, y: 0,
    };
    planet.x = star.x + Math.cos(planet.angle) * orbitR;
    planet.y = star.y + Math.sin(planet.angle) * orbitR;
    const sprite = drawPlanetSprite(planet);
    planet.sprite = sprite.canvas;
    planet.spritePad = sprite.pad;
    planets.push(planet);
  }

  // One anomaly per system: the rare find, worth the most data.
  const anomalySpec = ANOMALIES[(index + rng.int(0, 3)) % ANOMALIES.length];
  const anomalyAngle = rng.angle();
  const anomaly = {
    id: 'anomaly',
    kind: 'anomaly',
    name: anomalySpec.name,
    type: anomalySpec.kind,
    desc: anomalySpec.desc,
    orbitR: 2600 + rng.range(0, 500),
    angle: anomalyAngle,
    orbitSpeed: 0.006,
    r: 26,
    surveyed: false,
    scanProgress: 0,
    value: 250 + index * 50,
    rarity: 'anomaly',
    x: star.x + Math.cos(anomalyAngle) * (2600 + rng.range(0, 500)),
    y: star.y + Math.sin(anomalyAngle) * (2600 + rng.range(0, 500)),
  };
  anomaly.orbitR = Math.hypot(anomaly.x - star.x, anomaly.y - star.y);

  // Asteroid field: denser and faster in later systems.
  const asteroids = [];
  const asteroidCount = 24 + index * 9;
  for (let i = 0; i < asteroidCount; i++) {
    const a = rng.angle();
    const dist = rng.range(900, 3300);
    asteroids.push({
      x: star.x + Math.cos(a) * dist,
      y: star.y + Math.sin(a) * dist,
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      r: rng.range(10, 30),
      rot: rng.angle(),
      vr: rng.range(-0.4, 0.4),
      seed: rng.int(1, 9999),
    });
  }

  // The waystation: home base at the system's edge. Refuel, repair, buy upgrades here.
  const stationAngle = rng.angle();
  const station = {
    x: star.x + Math.cos(stationAngle) * 3050,
    y: star.y + Math.sin(stationAngle) * 3050,
    r: 46,
    name: 'WAYSTATION KESTREL',
  };

  // Warp gate: opens beside the station once every target in the system is surveyed.
  const gate = {
    x: station.x + 260,
    y: station.y - 60,
    r: 60,
    active: false,
  };

  // Nebula blobs for the backdrop, seeded per system. Strong enough to read as coloured
  // clouds in a screenshot, not just a black field.
  const nebula = [];
  for (let i = 0; i < 9; i++) {
    nebula.push({
      x: rng.range(-3200, 3200),
      y: rng.range(-3200, 3200),
      r: rng.range(600, 1300),
      color: rng.pick(['#3b2a6e', '#1e4a6e', '#6e2a4a', '#2a6e5a', '#6e4a1e', '#4a2a6e']),
      alpha: rng.range(0.22, 0.38),
    });
  }

  return {
    index,
    name: SYSTEM_NAMES[index],
    seed,
    star,
    planets,
    anomaly,
    asteroids,
    station,
    gate,
    nebula,
    targets: [...planets, anomaly],
    surveyedCount: 0,
  };
}

export function updateSystem(system, dt) {
  for (const planet of system.planets) {
    planet.angle += planet.orbitSpeed * dt;
    planet.x = system.star.x + Math.cos(planet.angle) * planet.orbitR;
    planet.y = system.star.y + Math.sin(planet.angle) * planet.orbitR;
  }
  system.anomaly.angle += system.anomaly.orbitSpeed * dt;
  system.anomaly.x = system.star.x + Math.cos(system.anomaly.angle) * system.anomaly.orbitR;
  system.anomaly.y = system.star.y + Math.sin(system.anomaly.angle) * system.anomaly.orbitR;
  for (const rock of system.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.vr * dt;
    if (rock.x < -WORLD_HALF) rock.x = WORLD_HALF;
    if (rock.x > WORLD_HALF) rock.x = -WORLD_HALF;
    if (rock.y < -WORLD_HALF) rock.y = WORLD_HALF;
    if (rock.y > WORLD_HALF) rock.y = -WORLD_HALF;
  }
  system.surveyedCount = system.targets.filter((t) => t.surveyed).length;
  system.gate.active = system.surveyedCount === system.targets.length;
}
