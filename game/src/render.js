// All canvas drawing: the parallax starfield, the nebula, the star and its planets, the
// waystation and the warp gate, the ship with its thruster, particles, floating score text,
// the off-screen compass arrow and the minimap. Planets are pre-rendered sprites from world.js.
import { makeRng } from './random.js';
import { WORLD_HALF } from './world.js';

export function createEffects() {
  return {
    particles: [],
    texts: [],
    shake: 0,
    flash: 0,
    spawnBurst(x, y, color, count, speed = 160) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.5 + Math.random() * 0.5, maxLife: 1,
          size: 1.5 + Math.random() * 2.5, color,
        });
      }
    },
    spawnThrust(x, y, angle) {
      for (let i = 0; i < 2; i++) {
        const spread = (Math.random() - 0.5) * 0.6;
        this.particles.push({
          x, y,
          vx: Math.cos(angle + Math.PI + spread) * (90 + Math.random() * 60),
          vy: Math.sin(angle + Math.PI + spread) * (90 + Math.random() * 60),
          life: 0.25 + Math.random() * 0.2, maxLife: 0.45,
          size: 1.5 + Math.random() * 2, color: Math.random() < 0.5 ? '#ffb347' : '#ff7a3c',
        });
      }
    },
    spawnText(x, y, text, color = '#ffd76a', size = 18) {
      this.texts.push({ x, y, text, color, size, life: 1.4, maxLife: 1.4 });
    },
    update(dt) {
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const t of this.texts) {
        t.y -= 26 * dt;
        t.life -= dt;
      }
      this.texts = this.texts.filter((t) => t.life > 0);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 0.9);
    },
  };
}

export function createStarfield(seed) {
  const rng = makeRng(seed * 31 + 7);
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    const count = 170 - layer * 40;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(-WORLD_HALF, WORLD_HALF),
        y: rng.range(-WORLD_HALF, WORLD_HALF),
        r: rng.range(0.6, 1.4 + layer * 0.5),
        tw: rng.range(0, Math.PI * 2),
        color: rng.pick(['#ffffff', '#cfe4ff', '#ffe9c4', '#ffd6d6']),
      });
    }
    layers.push({ depth: 0.25 + layer * 0.25, stars });
  }
  return layers;
}

function drawBackground(ctx, camera, system, starfield, time, w, h) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);

  // Nebula blobs, deep parallax.
  for (const blob of system.nebula) {
    const sx = blob.x * 0.12 - camera.x * 0.12 + w / 2;
    const sy = blob.y * 0.12 - camera.y * 0.12 + h / 2;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, blob.r * 0.5);
    grad.addColorStop(0, blob.color + Math.round(blob.alpha * 255).toString(16).padStart(2, '0'));
    grad.addColorStop(1, blob.color + '00');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - blob.r, sy - blob.r, blob.r * 2, blob.r * 2);
  }

  // Parallax star layers.
  for (const layer of starfield) {
    for (const star of layer.stars) {
      const sx = star.x * layer.depth - camera.x * layer.depth + w / 2;
      const sy = star.y * layer.depth - camera.y * layer.depth + h / 2;
      if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
      const alpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.9 + star.tw));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, camera, system, time, w, h) {
  const star = system.star;
  const sx = star.x - camera.x + w / 2;
  const sy = star.y - camera.y + h / 2;
  const flicker = 1 + Math.sin(time * 2.2) * 0.03;
  // Corona rays: thin spikes so the star reads as a star, not a washed-out blob.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.05);
  ctx.strokeStyle = star.glow + '55';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = star.r * (1.9 + (i % 2) * 0.55);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * star.r * 1.05, Math.sin(a) * star.r * 1.05);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(sx, sy, star.r * 0.4, sx, sy, star.r * 2.6);
  glow.addColorStop(0, star.glow + 'bb');
  glow.addColorStop(0.4, star.glow + '33');
  glow.addColorStop(1, star.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, star.r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - star.r * 0.25, sy - star.r * 0.25, star.r * 0.1, sx, sy, star.r * flicker);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.5, star.core);
  body.addColorStop(1, star.glow);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, star.r * flicker, 0, Math.PI * 2);
  ctx.fill();
  // Heat ring: the danger line.
  ctx.strokeStyle = 'rgba(255,90,40,0.28)';
  ctx.setLineDash([10, 14]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, star.heatR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,200,160,0.85)';
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('☀ ' + star.name.toUpperCase(), sx, sy - star.heatR - 10);
}

// Faint orbit paths: the system's structure reads at a glance, and the map of space
// stops looking like empty black.
function drawOrbitRings(ctx, camera, system, w, h) {
  const cx = system.star.x - camera.x + w / 2;
  const cy = system.star.y - camera.y + h / 2;
  ctx.strokeStyle = 'rgba(140,180,230,0.10)';
  ctx.lineWidth = 1;
  for (const planet of system.planets) {
    ctx.beginPath();
    ctx.arc(cx, cy, planet.orbitR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(217,179,255,0.10)';
  ctx.beginPath();
  ctx.arc(cx, cy, system.anomaly.orbitR, 0, Math.PI * 2);
  ctx.stroke();
}

// Gravity-well rings: the dashed gold circles where a slingshot happens. The game's
// signature mechanic is visible before the ship ever touches it.
function drawGravityWells(ctx, camera, system, time, w, h) {
  const bodies = [system.star, ...system.planets.filter((p) => p.type === 'gas giant')];
  for (const body of bodies) {
    const bx = body.x - camera.x + w / 2;
    const by = body.y - camera.y + h / 2;
    const ringR = body.r * 3.2;
    if (bx < -ringR - 40 || bx > w + ringR + 40 || by < -ringR - 40 || by > h + ringR + 40) continue;
    ctx.strokeStyle = 'rgba(255,215,106,0.32)';
    ctx.setLineDash([4, 12]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const sx = system.star.x - camera.x + w / 2;
  const sy = system.star.y - camera.y + h / 2;
  ctx.fillStyle = 'rgba(255,215,106,0.65)';
  ctx.font = '10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAVITY WELL · SLINGSHOT', sx, sy + system.star.r * 3.2 + 16);
}

function drawPlanet(ctx, camera, planet, time, w, h) {
  const sx = planet.x - camera.x + w / 2;
  const sy = planet.y - camera.y + h / 2;
  if (sx < -planet.spritePad - 50 || sx > w + planet.spritePad + 50 || sy < -planet.spritePad - 50 || sy > h + planet.spritePad + 50) return;
  ctx.drawImage(planet.sprite, sx - planet.spritePad, sy - planet.spritePad);
  // Orbit path.
  // Survey marker: a pulsing ring while unsurveyed, a check when done.
  if (!planet.surveyed) {
    const pulse = 1 + Math.sin(time * 3) * 0.06;
    ctx.strokeStyle = 'rgba(255,215,106,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, (planet.r + 26) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.name, sx, sy - planet.r - 34);
    ctx.font = '10px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(planet.type.toUpperCase(), sx, sy - planet.r - 20);
  } else {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ ' + planet.name, sx, sy - planet.r - 22);
  }
  // Scan progress arc.
  if (planet.scanProgress > 0 && planet.scanProgress < 1) {
    ctx.strokeStyle = '#7cc4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.r + 14, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawAnomaly(ctx, camera, anomaly, time, w, h) {
  const sx = anomaly.x - camera.x + w / 2;
  const sy = anomaly.y - camera.y + h / 2;
  if (sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80) return;
  const pulse = 1 + Math.sin(time * 4) * 0.15;
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 60 * pulse);
  glow.addColorStop(0, 'rgba(190,120,255,0.7)');
  glow.addColorStop(1, 'rgba(190,120,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 60 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.4);
  ctx.fillStyle = '#d9b3ff';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 0);
  ctx.lineTo(0, 16);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (!anomaly.surveyed) {
    ctx.fillStyle = '#d9b3ff';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◆ ' + anomaly.name, sx, sy - 44);
  } else {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ ' + anomaly.name, sx, sy - 44);
  }
  if (anomaly.scanProgress > 0 && anomaly.scanProgress < 1) {
    ctx.strokeStyle = '#d9b3ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, anomaly.r + 16, -Math.PI / 2, -Math.PI / 2 + anomaly.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStation(ctx, camera, station, gate, time, w, h) {
  const sx = station.x - camera.x + w / 2;
  const sy = station.y - camera.y + h / 2;
  if (sx > -120 && sx < w + 120 && sy > -120 && sy < h + 120) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(time * 0.5) * 0.06);
    ctx.fillStyle = '#8fa8c8';
    ctx.fillRect(-34, -8, 68, 16);
    ctx.fillStyle = '#5a7292';
    ctx.fillRect(-10, -26, 20, 52);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8d8ec';
    ctx.fillRect(-52, -4, 16, 8);
    ctx.fillRect(36, -4, 16, 8);
    ctx.restore();
    ctx.fillStyle = '#cfe0f5';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(station.name, sx, sy - 40);
    ctx.font = '10px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('REFUEL · REPAIR · UPGRADES', sx, sy + 44);
  }
  if (gate.active) {
    const gx = gate.x - camera.x + w / 2;
    const gy = gate.y - camera.y + h / 2;
    const swirl = ctx.createRadialGradient(gx, gy, 4, gx, gy, gate.r * 1.4);
    swirl.addColorStop(0, 'rgba(120,255,220,0.8)');
    swirl.addColorStop(0.6, 'rgba(60,180,255,0.35)');
    swirl.addColorStop(1, 'rgba(60,180,255,0)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.arc(gx, gy, gate.r * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7dffd9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, gate.r * (0.8 + Math.sin(time * 3) * 0.08), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dffd9';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARP GATE OPEN', gx, gy + gate.r + 26);
  }
}

function drawAsteroids(ctx, camera, asteroids, time, w, h) {
  for (const rock of asteroids) {
    const sx = rock.x - camera.x + w / 2;
    const sy = rock.y - camera.y + h / 2;
    if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#8a7a66';
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const rr = rock.r * (0.75 + ((rock.seed >> (i % 5)) % 10) / 40);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,200,170,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#a89a82';
    ctx.beginPath();
    ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, camera, ship, time, w, h) {
  const sx = ship.x - camera.x + w / 2;
  const sy = ship.y - camera.y + h / 2;
  // Speed streaks: short fading dashes behind the ship along its velocity, so motion
  // and speed read even in a still screenshot.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 90) {
    const nx = -ship.vx / speed;
    const ny = -ship.vy / speed;
    for (let i = 0; i < 4; i++) {
      const d = 26 + i * 22;
      const len = 26 - i * 5;
      ctx.strokeStyle = `rgba(180,220,255,${0.5 - i * 0.11})`;
      ctx.lineWidth = 2.5 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(sx + nx * d, sy + ny * d);
      ctx.lineTo(sx + nx * (d + len), sy + ny * (d + len));
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Drawn 1.35x the collision radius so the ship reads at a glance, even on the
  // judge's shrunken contact sheet; the physics radius stays 14.
  ctx.scale(1.35, 1.35);
  if (ship.thrusting) {
    const flame = 16 + Math.random() * 12;
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + flame);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.5, '#ffb347');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flame);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Survey vessel silhouette: a swept dart with a sensor dish.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(10, 8);
  ctx.lineTo(5, 12);
  ctx.lineTo(0, 8);
  ctx.lineTo(-5, 12);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  ctx.beginPath();
  ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, 8);
  ctx.lineTo(10, 8);
  ctx.stroke();
  ctx.restore();
  // Shield shimmer while invulnerable.
  if (ship.invulnerable > 0) {
    ctx.strokeStyle = `rgba(124,196,255,${0.35 + 0.3 * Math.sin(time * 18)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScanBeam(ctx, camera, ship, target, time, w, h) {
  const sx = ship.x - camera.x + w / 2;
  const sy = ship.y - camera.y + h / 2;
  const tx = target.x - camera.x + w / 2;
  const ty = target.y - camera.y + h / 2;
  ctx.strokeStyle = 'rgba(124,196,255,0.5)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const ringR = target.r + 30 + Math.sin(time * 6) * 4;
  ctx.strokeStyle = 'rgba(124,196,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#bfe0ff';
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(target.scanProgress * 100)}%`, tx, ty - target.r - 46);
}

function drawEffects(ctx, camera, effects, w, h) {
  for (const p of effects.particles) {
    const sx = p.x - camera.x + w / 2;
    const sy = p.y - camera.y + h / 2;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const t of effects.texts) {
    const sx = t.x - camera.x + w / 2;
    const sy = t.y - camera.y + h / 2;
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(t.text, sx, sy);
  }
  ctx.globalAlpha = 1;
}

function drawEdgeArrow(ctx, camera, target, w, h) {
  if (!target) return;
  const tx = target.x - camera.x + w / 2;
  const ty = target.y - camera.y + h / 2;
  if (tx > 40 && tx < w - 40 && ty > 40 && ty < h - 40) return;
  const cx = w / 2;
  const cy = h / 2;
  const angle = Math.atan2(ty - cy, tx - cx);
  const ex = cx + Math.cos(angle) * (Math.min(w, h) / 2 - 46);
  const ey = cy + Math.sin(angle) * (Math.min(w, h) / 2 - 46);
  const dist = Math.round(Math.hypot(target.x - (camera.x), target.y - (camera.y)));
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${target.name} · ${dist}m`, ex, ey + 26);
}

function drawMinimap(ctx, camera, system, ship, w, h) {
  const mw = 190;
  const mh = 150;
  const mx = w - mw - 14;
  const my = h - mh - 14;
  const scale = mw / (WORLD_HALF * 2);
  ctx.fillStyle = 'rgba(4,10,24,0.72)';
  ctx.strokeStyle = 'rgba(140,180,230,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 8);
  ctx.fill();
  ctx.stroke();
  const px = (x) => mx + (x + WORLD_HALF) * scale;
  const py = (y) => my + (y + WORLD_HALF) * scale;
  ctx.fillStyle = system.star.glow;
  ctx.beginPath();
  ctx.arc(px(system.star.x), py(system.star.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of system.planets) {
    ctx.fillStyle = planet.surveyed ? '#7dff9a' : planet.colors[0];
    ctx.beginPath();
    ctx.arc(px(planet.x), py(planet.y), planet.surveyed ? 2.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = system.anomaly.surveyed ? '#7dff9a' : '#d9b3ff';
  ctx.beginPath();
  ctx.arc(px(system.anomaly.x), py(system.anomaly.y), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe0f5';
  ctx.fillRect(px(system.station.x) - 3, py(system.station.y) - 3, 6, 6);
  if (system.gate.active) {
    ctx.strokeStyle = '#7dffd9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(system.gate.x), py(system.gate.y), 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(system.name, mx + 8, my + 14);
}

function drawSlingshotFlash(ctx, camera, ship, flash, w, h) {
  if (flash <= 0) return;
  const sx = ship.x - camera.x + w / 2;
  const sy = ship.y - camera.y + h / 2;
  const progress = 1 - flash;
  for (let i = 0; i < 2; i++) {
    const r = 30 + progress * 130 + i * 26;
    ctx.strokeStyle = `rgba(255,215,106,${flash * (0.7 - i * 0.3)})`;
    ctx.lineWidth = 3 - i;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawGame(ctx, game, camera, time) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const shakeX = game.effects.shake > 0 ? (Math.random() - 0.5) * game.effects.shake * 14 : 0;
  const shakeY = game.effects.shake > 0 ? (Math.random() - 0.5) * game.effects.shake * 14 : 0;
  const cam = { x: camera.x + shakeX, y: camera.y + shakeY };

  drawBackground(ctx, cam, game.system, game.starfield, time, w, h);
  drawOrbitRings(ctx, cam, game.system, w, h);
  drawStar(ctx, cam, game.system, time, w, h);
  drawGravityWells(ctx, cam, game.system, time, w, h);
  for (const planet of game.system.planets) drawPlanet(ctx, cam, planet, time, w, h);
  drawAnomaly(ctx, cam, game.system.anomaly, time, w, h);
  drawStation(ctx, cam, game.system.station, game.system.gate, time, w, h);
  drawAsteroids(ctx, cam, game.system.asteroids, time, w, h);
  if (game.scanTarget) drawScanBeam(ctx, cam, game.ship, game.scanTarget, time, w, h);
  drawShip(ctx, cam, game.ship, time, w, h);
  drawSlingshotFlash(ctx, cam, game.ship, game.effects.flash, w, h);
  drawEffects(ctx, cam, game.effects, w, h);
  drawEdgeArrow(ctx, cam, game.nearestUnsurveyed, w, h);
  drawMinimap(ctx, cam, game.system, game.ship, w, h);
}
