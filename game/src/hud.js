// The DOM overlay: resource bars, the survey log, contextual hints, the dockside upgrade shop
// and the title / pause / game-over / victory screens. The canvas draws the world; this file
// draws the interface around it.
export function createHud() {
  const $ = (id) => document.getElementById(id);
  return {
    data: $('stat-data'),
    score: $('stat-score'),
    combo: $('stat-combo'),
    system: $('stat-system'),
    time: $('stat-time'),
    fuelBar: $('fuel-bar'),
    fuelText: $('fuel-text'),
    hullBar: $('hull-bar'),
    hullText: $('hull-text'),
    logList: $('log-list'),
    hint: $('hint'),
    shop: $('shop'),
    shopItems: [...document.querySelectorAll('.shop-item')],
    screens: {
      title: $('screen-title'),
      pause: $('screen-pause'),
      gameover: $('screen-gameover'),
      victory: $('screen-victory'),
    },
    gameoverReason: $('gameover-reason'),
    gameoverStats: $('gameover-stats'),
    victoryStats: $('victory-stats'),
    titleBest: $('title-best'),
  };
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateHud(hud, game) {
  const ship = game.ship;
  hud.data.textContent = `${game.data}`;
  hud.score.textContent = `${game.score}`;
  hud.system.textContent = `SYSTEM ${game.systemIndex + 1}/5 · ${game.system.name}`;
  hud.time.textContent = formatTime(game.time);

  const fuelPct = Math.max(0, Math.round((ship.fuel / ship.fuelMax) * 100));
  hud.fuelBar.style.width = `${fuelPct}%`;
  hud.fuelBar.classList.toggle('low', fuelPct < 25);
  hud.fuelText.textContent = `${fuelPct}%`;

  // Slingshot combo badge under the score: the chain is the game's bragging right.
  const showCombo = game.combo > 1 && game.comboTimer > 0;
  hud.combo.textContent = showCombo ? `×${game.combo} COMBO · ${Math.ceil(game.comboTimer)}s` : '';
  hud.combo.classList.toggle('hidden', !showCombo);

  const hullPct = Math.max(0, Math.round((ship.hull / ship.hullMax) * 100));
  hud.hullBar.style.width = `${hullPct}%`;
  hud.hullBar.classList.toggle('low', hullPct < 30);
  hud.hullText.textContent = `${hullPct}%`;

  // Survey log: newest first.
  const items = game.log.slice(0, 6).map((entry) => {
    const cls = entry.kind === 'good' ? 'log-good' : entry.kind === 'bad' ? 'log-bad' : entry.kind === 'warn' ? 'log-warn' : '';
    return `<li class="${cls}">${entry.text}</li>`;
  });
  hud.logList.innerHTML = items.join('');

  // Contextual hint line.
  let hint = '';
  if (game.state === 'playing') {
    if (game.events.docked) {
      hint = 'DOCKED — refuelling & repairs running · press 1 / 2 / 3 to buy upgrades';
    } else if (game.events.scooping) {
      hint = 'SCOOPING FUEL from the gas giant…';
    } else if (game.events.heat) {
      hint = '⚠ TOO CLOSE TO THE STAR — hull burning!';
    } else if (game.scanTarget) {
      hint = `SCANNING ${game.scanTarget.name} — ${game.scanTarget.desc}`;
    } else if (game.system.gate.active) {
      hint = 'ALL TARGETS SURVEYED — fly into the WARP GATE to jump to the next system!';
    } else if (game.nearestUnsurveyed) {
      hint = `Follow the gold arrow: survey ${game.nearestUnsurveyed.name} — hold SPACE near it to scan`;
    }
  }
  hud.hint.textContent = hint;
  hud.hint.classList.toggle('warn', game.events.heat);

  // Dockside shop.
  const showShop = game.state === 'playing' && game.events.docked;
  hud.shop.classList.toggle('hidden', !showShop);
  if (showShop) {
    hud.shopItems.forEach((el) => {
      const key = el.dataset.upgrade;
      const up = game.upgrades[key];
      el.classList.toggle('owned', up.owned);
      el.classList.toggle('cant', !up.owned && game.data < up.cost);
      el.querySelector('.shop-cost').textContent = up.owned ? 'OWNED' : `${up.cost} DATA`;
    });
  }
}

export function showScreen(hud, name) {
  for (const [key, el] of Object.entries(hud.screens)) {
    el.classList.toggle('hidden', key !== name);
  }
}

export function showGameOver(hud, reason, stats) {
  hud.gameoverReason.textContent = reason;
  hud.gameoverStats.textContent = stats;
  showScreen(hud, 'gameover');
}

export function showVictory(hud, stats) {
  hud.victoryStats.textContent = stats;
  showScreen(hud, 'victory');
}
