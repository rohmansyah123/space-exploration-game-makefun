// The survey ship: Newtonian thrust with drift, gravity wells around the star and the big
// planets, and the slingshot — whip past a gravity well fast and you leave it faster than you
// came in, with bonus data for flying well. Heat near the star burns the hull.
import { WORLD_HALF } from './world.js';
import { addLog } from './scan.js';

export const SHIP = {
  THRUST: 260,
  MAX_SPEED: 420,
  DRAG: 0.12,
  RADIUS: 14,
};

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: 100,
    fuelMax: 100,
    hull: 100,
    hullMax: 100,
    thrusting: false,
    invulnerable: 0,
    slingshotDone: new Set(),
  };
}

export function resetShip(ship, x, y) {
  ship.x = x;
  ship.y = y;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.thrusting = false;
  ship.invulnerable = 0;
  ship.slingshotDone.clear();
}

// Gravity from the star (strong) and the gas giants (weak). Returns nothing; mutates velocity.
function applyGravity(ship, system, dt) {
  const star = system.star;
  const dx = star.x - ship.x;
  const dy = star.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const pull = 60000 / Math.max(dist * dist, 90000);
  ship.vx += (dx / dist) * pull * dt * 60;
  ship.vy += (dy / dist) * pull * dt * 60;
  for (const planet of system.planets) {
    if (planet.type !== 'gas giant') continue;
    const pdx = planet.x - ship.x;
    const pdy = planet.y - ship.y;
    const pdist = Math.hypot(pdx, pdy);
    if (pdist > planet.r * 6) continue;
    const ppull = 5200 / Math.max(pdist * pdist, 2500);
    ship.vx += (pdx / pdist) * ppull * dt * 60;
    ship.vy += (pdy / pdist) * ppull * dt * 60;
  }
}

// A slingshot happens when the ship crosses a body's gravity ring fast: it leaves with a
// boost and a bonus. Each body pays out once per system.
export function checkSlingshot(ship, system, onSlingshot) {
  const bodies = [system.star, ...system.planets.filter((p) => p.type === 'gas giant')];
  for (const body of bodies) {
    const key = body === system.star ? 'star' : body.id;
    if (ship.slingshotDone.has(key)) continue;
    const ringR = body.r * 3.2;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < ringR && speed > 200) {
      ship.slingshotDone.add(key);
      const boost = 1.35;
      ship.vx *= boost;
      ship.vy *= boost;
      const capped = Math.hypot(ship.vx, ship.vy);
      if (capped > SHIP.MAX_SPEED * 1.6) {
        ship.vx *= (SHIP.MAX_SPEED * 1.6) / capped;
        ship.vy *= (SHIP.MAX_SPEED * 1.6) / capped;
      }
      onSlingshot(body === system.star ? system.star.name : body.name);
    }
  }
}

// The slingshot reward: chain wells within 8 seconds and the bonus multiplies — the
// risk-reward heart of the game. Returns the data bonus paid out.
export function applySlingshotReward(game, name) {
  game.combo = game.comboTimer > 0 ? game.combo + 1 : 1;
  game.comboTimer = 8;
  const bonus = 25 * game.combo;
  game.data += bonus;
  game.score += bonus;
  addLog(game.log, game.combo > 1
    ? `SLINGSHOT around ${name}! COMBO x${game.combo} — +${bonus} data.`
    : `SLINGSHOT around ${name}! +25 data.`, 'good');
  game.effects.spawnText(game.ship.x, game.ship.y - 34, game.combo > 1 ? `SLINGSHOT! x${game.combo} +${bonus}` : 'SLINGSHOT! +25', '#ffd76a', 20);
  game.effects.spawnBurst(game.ship.x, game.ship.y, '#ffd76a', 18, 200);
  game.effects.flash = 1;
  return bonus;
}

export function updateShip(ship, system, input, dt, events) {
  const thrusting = (input & 15) !== 0;
  ship.thrusting = thrusting && ship.fuel > 0;
  if (ship.thrusting) {
    let ax = 0;
    let ay = 0;
    if (input & 1) ay -= 1;
    if (input & 2) ay += 1;
    if (input & 4) ax -= 1;
    if (input & 8) ax += 1;
    const len = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / len) * SHIP.THRUST * dt;
    ship.vy += (ay / len) * SHIP.THRUST * dt;
    ship.angle = Math.atan2(ay, ax) + Math.PI / 2;
    ship.fuel = Math.max(0, ship.fuel - 3.2 * dt);
  }

  applyGravity(ship, system, dt);

  // Drag and speed cap.
  const drag = Math.max(0, 1 - SHIP.DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.MAX_SPEED) {
    ship.vx *= SHIP.MAX_SPEED / speed;
    ship.vy *= SHIP.MAX_SPEED / speed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: the void pushes you back.
  if (ship.x < -WORLD_HALF) { ship.x = -WORLD_HALF; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_HALF) { ship.x = WORLD_HALF; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -WORLD_HALF) { ship.y = -WORLD_HALF; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HALF) { ship.y = WORLD_HALF; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Heat near the star.
  const starDist = Math.hypot(system.star.x - ship.x, system.star.y - ship.y);
  if (starDist < system.star.heatR) {
    ship.hull = Math.max(0, ship.hull - 7 * dt);
    events.heat = true;
  } else {
    events.heat = false;
  }

  // Asteroid collisions.
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  for (const rock of system.asteroids) {
    const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (dist < rock.r + SHIP.RADIUS) {
      if (ship.invulnerable <= 0) {
        const damage = events.shield ? 6 : 12;
        ship.hull = Math.max(0, ship.hull - damage);
        ship.invulnerable = 0.9;
        events.hit = { x: ship.x, y: ship.y, damage };
        // Bounce off the rock.
        const nx = (ship.x - rock.x) / (dist || 1);
        const ny = (ship.y - rock.y) / (dist || 1);
        ship.vx = nx * 180;
        ship.vy = ny * 180;
      }
    }
  }

  // Fuel scooping at a gas giant: skim its clouds, refill the tank.
  events.scooping = false;
  for (const planet of system.planets) {
    if (!planet.scoop) continue;
    const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (dist < planet.r + 110) {
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + 14 * dt);
      events.scooping = true;
    }
  }

  // Docked at the waystation: slow refuel and repair.
  const stationDist = Math.hypot(system.station.x - ship.x, system.station.y - ship.y);
  events.docked = stationDist < system.station.r + 90 && speed < 60;
  if (events.docked) {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + 10 * dt);
    ship.hull = Math.min(ship.hullMax, ship.hull + 4 * dt);
  }

  return events;
}
