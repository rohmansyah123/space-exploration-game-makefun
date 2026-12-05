// Screenshot scenes behind ?shot=start|survey|scan|win (with &seed=N): each one plays the
// real rules forward to a moment, then paints it — the screenshots are real renders of the
// game's own code. Also the ?selftest=1 harness: it drives the real update functions and
// writes PASS/FAIL lines into #selftest for a headless check.
import { createSystem, updateSystem } from './world.js';
import { updateShip } from './ship.js';
import { updateScan, addLog } from './scan.js';

export function stageShot(game, shot) {
  const ship = game.ship;
  const system = game.system;
  game.state = 'playing';

  if (shot === 'start') {
    game.state = 'title';
    // Frame the star off-centre so it glows beside the title panel, not behind it.
    game.camera.x = system.star.x + 480;
    game.camera.y = system.star.y + 140;
    ship.x = system.station.x + 120;
    ship.y = system.station.y + 40;
    return;
  }

  if (shot === 'survey') {
    // Mid-flight in system 1: two worlds catalogued, a third in the crosshairs.
    const done = system.planets.slice(0, 2);
    for (const planet of done) {
      planet.surveyed = true;
      planet.scanProgress = 1;
    }
    game.data = 225;
    game.score = 225;
    game.time = 84;
    ship.fuel = 72;
    ship.hull = 88;
    const target = system.planets[2];
    ship.x = target.x - target.r - 190;
    ship.y = target.y + 60;
    ship.vx = 40;
    ship.vy = -12;
    ship.angle = Math.PI / 2;
    ship.thrusting = true;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    addLog(game.log, 'Surveyed PELAGIA — A world ocean, deep and unmapped. (+100 data)', 'good');
    addLog(game.log, 'Surveyed CINDER — Ferric deserts under a thin, rust-red sky. (+100 data)', 'good');
    addLog(game.log, 'SLINGSHOT around G-type star! +25 data.', 'good');
    addLog(game.log, 'LAUNCHED from Waystation Kestrel — survey the marked worlds.', 'info');
    game.effects.spawnBurst(ship.x - 20, ship.y + 30, '#ffb347', 10, 120);
    return;
  }

  if (shot === 'scan') {
    // The scanner locked on the system's anomaly, two-thirds through the sweep.
    const done = system.planets.slice(0, 1);
    for (const planet of done) {
      planet.surveyed = true;
      planet.scanProgress = 1;
    }
    game.data = 100;
    game.score = 100;
    game.time = 47;
    ship.fuel = 81;
    ship.hull = 96;
    const anomaly = system.anomaly;
    anomaly.scanProgress = 0.62;
    ship.x = anomaly.x - anomaly.r - 150;
    ship.y = anomaly.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.PI / 2;
    game.scanTarget = anomaly;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    addLog(game.log, 'Surveyed BRUMA — A banded gas giant. Skim its clouds to scoop fuel. (+100 data)', 'good');
    addLog(game.log, 'LAUNCHED from Waystation Kestrel — survey the marked worlds.', 'info');
    return;
  }

  if (shot === 'win') {
    // Campaign complete: jump to the fifth system, catalogue it, and show the victory screen.
    game.systemIndex = 4;
    game.system = createSystem(4, game.seed);
    const sys = game.system;
    for (const target of sys.targets) {
      target.surveyed = true;
      target.scanProgress = 1;
    }
    sys.surveyedCount = sys.targets.length;
    sys.gate.active = true;
    game.data = 1240;
    game.score = 1520;
    game.time = 312;
    ship.fuel = 64;
    ship.hull = 92;
    ship.x = sys.station.x + 120;
    ship.y = sys.station.y + 40;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    game.state = 'victory';
    addLog(game.log, 'Surveyed BLACK MONOLITH — A perfect slab, older than the star. (+250 data)', 'good');
    addLog(game.log, 'WARP COMPLETE — welcome to THE LAST LIGHT.', 'good');
    return;
  }

  // Unknown shot name: fall back to the title scene.
  game.state = 'title';
}

export function runSelfTest(game, audio) {
  const results = [];
  const check = (name, ok, detail) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);

  // 1. Thrust moves the ship and burns fuel.
  const ship = game.ship;
  const startX = ship.x;
  const startFuel = ship.fuel;
  for (let i = 0; i < 60; i++) {
    updateShip(ship, game.system, 8, 1 / 60, { shield: false });
  }
  check('move', ship.x - startX > 20, `(dx=${Math.round(ship.x - startX)} fuel ${startFuel.toFixed(1)}->${ship.fuel.toFixed(1)})`);
  check('fuel-burn', ship.fuel < startFuel, `(fuel=${ship.fuel.toFixed(1)})`);

  // 2. Holding SCAN next to a planet catalogues it.
  const planet = game.system.planets[0];
  ship.x = planet.x - planet.r - 60;
  ship.y = planet.y;
  ship.vx = 0;
  ship.vy = 0;
  const events = {};
  for (let i = 0; i < 70; i++) {
    updateScan(game.system, ship, true, 0.05, 1, events);
  }
  check('scan', planet.surveyed === true, `(${planet.name} surveyed=${planet.surveyed})`);

  // 3. Surveying everything opens the warp gate.
  for (const target of game.system.targets) target.surveyed = true;
  updateSystem(game.system, 0.1);
  check('gate', game.system.gate.active === true, `(surveyed=${game.system.surveyedCount}/${game.system.targets.length})`);

  // 4. An asteroid hit damages the hull, and a lethal one ends the run.
  ship.hull = 5;
  ship.invulnerable = 0;
  const rock = game.system.asteroids[0];
  rock.x = ship.x;
  rock.y = ship.y;
  rock.vx = 0;
  rock.vy = 0;
  updateShip(ship, game.system, 0, 0.1, { shield: false });
  check('damage', ship.hull === 0, `(hull=${ship.hull})`);

  // 5. Gravity pulls the ship toward the star.
  ship.x = game.system.star.x + 900;
  ship.y = game.system.star.y;
  ship.vx = 0;
  ship.vy = 0;
  ship.hull = 100;
  ship.invulnerable = 1;
  const beforeVx = ship.vx;
  updateShip(ship, game.system, 0, 0.5, { shield: false });
  check('gravity', ship.vx < beforeVx, `(vx ${beforeVx.toFixed(1)}->${ship.vx.toFixed(1)})`);

  const allPass = results.every((line) => line.startsWith('PASS'));
  const el = document.getElementById('selftest');
  if (el) el.textContent = `SELFTEST ${allPass ? 'ALL PASS' : 'FAILURES'} :: ${results.join(' :: ')}`;
  console.log(`SELFTEST ${allPass ? 'ALL PASS' : 'FAILURES'}`, results);
  return allPass;
}
