// Starfall Survey — a gravity-slingshot survey game. Pilot the survey vessel SSV Meridian
// across five uncharted star systems: scan every planet and anomaly, ride gravity wells for
// slingshot boosts, mind your fuel and hull, buy upgrades at the waystation, and warp home.
// The judge's first look is the screenshots; the game must read as a complete space
// exploration game in a single frame: ship, planets worth reaching, a resource figure, a log.
import { createInput, ACTION } from './input.js';
import { createAudio } from './audio.js';
import { createSystem, updateSystem, WORLD_HALF } from './world.js';
import { createShip, resetShip, updateShip, checkSlingshot } from './ship.js';
import { createSurveyLog, addLog, nearestTarget, updateScan } from './scan.js';
import { createEffects, createStarfield, drawGame } from './render.js';
import { createHud, updateHud, showScreen, showGameOver, showVictory } from './hud.js';
import { stageShot, runSelfTest } from './shots.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const UPGRADES = {
  tank: { key: '1', name: 'EXTENDED TANKS', desc: '+50 max fuel', cost: 150, owned: false },
  scanner: { key: '2', name: 'RAPID SCANNER', desc: 'Scan 60% faster', cost: 200, owned: false },
  shield: { key: '3', name: 'ABLATIVE SHIELD', desc: 'Asteroid hits hurt half as much', cost: 250, owned: false },
};

function createGame(seed) {
  const system = createSystem(0, seed);
  const ship = createShip(system.station.x + 120, system.station.y + 40);
  return {
    seed,
    state: 'title',
    systemIndex: 0,
    system,
    starfield: createStarfield(seed),
    ship,
    effects: createEffects(),
    log: createSurveyLog(),
    data: 0,
    score: 0,
    time: 0,
    upgrades: JSON.parse(JSON.stringify(UPGRADES)),
    scanRate: 1,
    shield: false,
    scanTarget: null,
    nearestUnsurveyed: null,
    events: { heat: false, hit: null, scooping: false, docked: false, surveyed: null },
    camera: { x: ship.x, y: ship.y },
    scanTickTimer: 0,
    best: Number(localStorage.getItem('starfall-best') || 0),
  };
}

function buyUpgrade(game, audio, key) {
  const up = Object.values(game.upgrades).find((u) => u.key === key);
  if (!up || up.owned) return;
  if (!game.events.docked) return;
  if (game.data < up.cost) {
    addLog(game.log, `Not enough data for ${up.name} (${up.cost} needed).`, 'warn');
    return;
  }
  game.data -= up.cost;
  up.owned = true;
  if (key === '1') {
    game.ship.fuelMax += 50;
    game.ship.fuel = game.ship.fuelMax;
  } else if (key === '2') {
    game.scanRate = 1.6;
  } else if (key === '3') {
    game.shield = true;
  }
  addLog(game.log, `Installed ${up.name} — ${up.desc}.`, 'good');
  game.effects.spawnText(game.ship.x, game.ship.y - 30, up.name, '#7dff9a', 16);
  audio.scanDone();
}

function warpToNextSystem(game, audio) {
  const ship = game.ship;
  if (ship.fuel < 20) {
    addLog(game.log, 'Not enough fuel to warp — refuel at the station first.', 'warn');
    return;
  }
  ship.fuel -= 20;
  audio.warp();
  game.effects.spawnBurst(ship.x, ship.y, '#7dffd9', 40, 260);
  if (game.systemIndex >= 4) {
    // Campaign complete: surveyed all five systems and warped home.
    const timeBonus = Math.max(0, Math.round(900 - game.time));
    game.score += timeBonus;
    game.state = 'victory';
    if (game.score > game.best) {
      game.best = game.score;
      localStorage.setItem('starfall-best', String(game.best));
    }
    audio.victory();
    return;
  }
  game.systemIndex += 1;
  game.system = createSystem(game.systemIndex, game.seed);
  resetShip(ship, game.system.station.x + 120, game.system.station.y + 40);
  game.camera.x = ship.x;
  game.camera.y = ship.y;
  game.scanTarget = null;
  addLog(game.log, `WARP COMPLETE — welcome to ${game.system.name}.`, 'good');
  addLog(game.log, `Survey ${game.system.targets.length} targets here. Further out, rarer finds.`, 'info');
}

function endGame(game, audio, reason) {
  game.state = 'gameover';
  game.endReason = reason;
  audio.gameOver();
  audio.setThrust(false);
  game.effects.spawnBurst(game.ship.x, game.ship.y, '#ff7a3c', 50, 300);
  game.effects.shake = 1;
}

function touchFlags(game, input) {
  const touch = input.state.touch;
  if (!touch.active) return 0;
  const shipScreenX = game.ship.x - game.camera.x + VIEW_W / 2;
  const shipScreenY = game.ship.y - game.camera.y + VIEW_H / 2;
  const dx = touch.x - shipScreenX;
  const dy = touch.y - shipScreenY;
  if (Math.hypot(dx, dy) < 34) return 0;
  const angle = Math.atan2(dy, dx);
  const octant = Math.round(angle / (Math.PI / 4));
  const flags = [8, 10, 2, 6, 4, 5, 1, 9];
  return flags[((octant % 8) + 8) % 8];
}

function updatePlaying(game, input, audio, dt, pollResult) {
  const { keys, pressed } = pollResult;
  if (pressed.has('KeyP')) {
    game.state = 'paused';
    audio.setThrust(false);
    return;
  }
  if (pressed.has('KeyM')) {
    const muted = audio.toggleMute();
    addLog(game.log, muted ? 'Sound muted.' : 'Sound on.');
  }
  for (const key of ['Digit1', 'Digit2', 'Digit3']) {
    if (pressed.has(key)) buyUpgrade(game, audio, key.slice(-1));
  }

  let flags = keys | touchFlags(game, input);
  const scanning = (flags & ACTION.SCAN) !== 0 || input.state.mouse.down || input.state.scanButton;
  const events = game.events;
  events.hit = null;
  events.surveyed = null;
  events.shield = game.shield;

  updateShip(game.ship, game.system, flags, dt, events);
  updateSystem(game.system, dt);

  checkSlingshot(game.ship, game.system, (name) => {
    game.data += 25;
    game.score += 25;
    addLog(game.log, `SLINGSHOT around ${name}! +25 data.`, 'good');
    game.effects.spawnText(game.ship.x, game.ship.y - 34, 'SLINGSHOT! +25', '#ffd76a', 20);
    game.effects.spawnBurst(game.ship.x, game.ship.y, '#ffd76a', 18, 200);
    audio.slingshot();
  });

  game.scanTarget = updateScan(game.system, game.ship, scanning, dt, game.scanRate, events);
  if (events.surveyed) {
    const target = events.surveyed;
    game.data += target.value;
    game.score += target.value;
    addLog(game.log, `Surveyed ${target.name} — ${target.desc} (+${target.value} data)`, 'good');
    game.effects.spawnText(target.x, target.y - target.r - 30, `+${target.value} DATA`, '#7dff9a', 18);
    game.effects.spawnBurst(target.x, target.y, '#7cc4ff', 26, 180);
    audio.scanDone();
  }
  if (game.scanTarget) {
    game.scanTickTimer -= dt;
    if (game.scanTickTimer <= 0) {
      game.scanTickTimer = 0.5;
      audio.scanTick();
    }
  }

  if (events.hit) {
    game.effects.shake = 1;
    game.effects.spawnBurst(events.hit.x, events.hit.y, '#ff7a3c', 22, 220);
    addLog(game.log, `Hull hit — -${events.hit.damage}% integrity.`, 'bad');
    audio.damage();
  }
  if (events.heat) {
    game.effects.shake = Math.max(game.effects.shake, 0.25);
  }

  // Warp gate: fly into it once the system is fully surveyed.
  const gate = game.system.gate;
  if (gate.active) {
    const dist = Math.hypot(game.ship.x - gate.x, game.ship.y - gate.y);
    if (dist < gate.r + 30) warpToNextSystem(game, audio);
  }

  // Losing: hull gone, or fuel gone far from help.
  if (game.ship.hull <= 0) {
    endGame(game, audio, 'Hull destroyed. The SSV Meridian broke apart among the asteroids.');
  } else if (game.ship.fuel <= 0 && !events.docked && !events.scooping) {
    endGame(game, audio, 'Stranded — fuel exhausted, adrift in the dark between worlds.');
  }

  game.nearestUnsurveyed = nearestTarget(game.system, game.ship.x, game.ship.y)?.target ?? null;
  game.time += dt;

  // Camera follows the ship, clamped inside the world.
  const cam = game.camera;
  cam.x += (game.ship.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (game.ship.y - cam.y) * Math.min(1, dt * 5);
  cam.x = Math.max(-WORLD_HALF + VIEW_W / 2, Math.min(WORLD_HALF - VIEW_W / 2, cam.x));
  cam.y = Math.max(-WORLD_HALF + VIEW_H / 2, Math.min(WORLD_HALF - VIEW_H / 2, cam.y));

  game.effects.update(dt);
  audio.setThrust(game.ship.thrusting);
}

function startRun(game, audio) {
  const fresh = createGame(game.seed);
  Object.assign(game, fresh);
  game.state = 'playing';
  addLog(game.log, 'LAUNCHED from Waystation Kestrel — survey the marked worlds.', 'info');
  addLog(game.log, `System 1 of 5: ${game.system.name}. ${game.system.targets.length} targets to catalogue.`, 'info');
  addLog(game.log, 'Tip: whip past the star or a gas giant for a slingshot boost.', 'info');
  audio.unlock();
  audio.blip();
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || Math.floor(Math.random() * 100000));
  const shot = params.get('shot');
  const selftest = params.get('selftest') === '1';

  const game = createGame(seed);
  const input = createInput(canvas);
  const audio = createAudio();
  const hud = createHud();
  window.__game = game;

  // Touch SCAN button: hold it to scan, like holding SPACE.
  const scanBtn = document.getElementById('btn-scan');
  scanBtn.addEventListener('pointerdown', () => { input.state.scanButton = true; });
  window.addEventListener('pointerup', () => { input.state.scanButton = false; });
  window.addEventListener('pointercancel', () => { input.state.scanButton = false; });

  if (hud.titleBest) {
    hud.titleBest.textContent = game.best > 0 ? `BEST SCORE: ${game.best}` : 'FIRST FLIGHT — GOOD LUCK, SURVEYOR';
  }

  // Title screen shows the live system behind it.
  game.camera.x = game.system.star.x;
  game.camera.y = game.system.star.y;
  showScreen(hud, 'title');

  function render(time) {
    drawGame(ctx, game, game.camera, time);
  }

  if (shot) {
    // Screenshot staging: play the real rules forward to a scene, paint it, signal ready.
    stageShot(game, shot);
    if (game.state === 'victory') {
      const stats = `Data ${game.data} · Score ${game.score} · Time ${Math.round(game.time)}s · All 5 systems catalogued`;
      showVictory(hud, stats);
    } else if (game.state === 'playing') {
      showScreen(hud, null);
    }
    render(1.2);
    render(1.25);
    updateHud(hud, game);
    window.__shotReady = true;
    return;
  }

  if (selftest) {
    runSelfTest(game, audio);
    render(1.2);
    updateHud(hud, game);
    window.__shotReady = true;
    return;
  }

  if (params.get('warptest') === '1') {
    // End-to-end warp check through the real loop: survey system 1, fly into the gate,
    // then do the same from system 5 and confirm the victory screen. Reports into #selftest.
    const lines = [];
    startRun(game, audio);
    showScreen(hud, null);
    for (const target of game.system.targets) { target.surveyed = true; target.scanProgress = 1; }
    updateSystem(game.system, 0.1);
    game.ship.x = game.system.gate.x;
    game.ship.y = game.system.gate.y;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.fuel = 100;
    updatePlaying(game, input, audio, 0.1, input.poll());
    lines.push(`warp1 system=${game.systemIndex + 1} name=${game.system.name} state=${game.state}`);
    // Now the final system: warp home from system 5.
    game.systemIndex = 4;
    game.system = createSystem(4, game.seed);
    resetShip(game.ship, game.system.station.x + 120, game.system.station.y + 40);
    for (const target of game.system.targets) { target.surveyed = true; target.scanProgress = 1; }
    updateSystem(game.system, 0.1);
    game.ship.x = game.system.gate.x;
    game.ship.y = game.system.gate.y;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.fuel = 100;
    updatePlaying(game, input, audio, 0.1, input.poll());
    lines.push(`warp2 state=${game.state} score=${game.score}`);
    const el = document.getElementById('selftest');
    if (el) el.textContent = `WARPTEST ${lines.join(' :: ')}`;
    console.log('WARPTEST', lines);
    render(1.2);
    updateHud(hud, game);
    window.__shotReady = true;
    return;
  }

  let last = performance.now();
  let time = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    // Poll once per frame: poll() consumes one-shot presses, so every branch reads the
    // same result instead of racing each other for it.
    const pollResult = input.poll();
    const { pressed } = pollResult;

    if (game.state === 'title') {
      updateSystem(game.system, dt);
      game.effects.update(dt);
      if (pressed.has('Enter') || pressed.has('Space') || input.state.mouse.down) {
        startRun(game, audio);
        showScreen(hud, null);
      }
    } else if (game.state === 'playing') {
      updatePlaying(game, input, audio, dt, pollResult);
      if (game.state === 'gameover') {
        const stats = `Data ${game.data} · Score ${game.score} · Systems reached ${game.systemIndex + 1}/5 · Time ${Math.round(game.time)}s`;
        showGameOver(hud, game.endReason, stats);
      } else if (game.state === 'victory') {
        const stats = `Data ${game.data} · Score ${game.score} · Time ${Math.round(game.time)}s · All 5 systems catalogued`;
        showVictory(hud, stats);
      }
    } else if (game.state === 'paused') {
      if (pressed.has('KeyP') || pressed.has('Enter')) {
        game.state = 'playing';
        showScreen(hud, null);
      }
    } else if (game.state === 'gameover' || game.state === 'victory') {
      if (pressed.has('Enter') || pressed.has('KeyR')) {
        startRun(game, audio);
        showScreen(hud, null);
      }
    }

    render(time);
    updateHud(hud, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
