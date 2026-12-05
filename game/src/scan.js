// Surveying: hold SCAN near a planet or an anomaly and the scanner answers — first a preview
// of what is down there, then the full catalogue entry, its data and a line in the survey log.
export const SCAN_RANGE = 170;
export const SCAN_TIME = 2.6;

export function createSurveyLog() {
  return [];
}

export function addLog(log, text, kind = 'info') {
  log.unshift({ text, kind, at: Date.now() });
  if (log.length > 9) log.pop();
}

export function nearestTarget(system, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const target of system.targets) {
    if (target.surveyed) continue;
    const dist = Math.hypot(target.x - x, target.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = target;
    }
  }
  return best ? { target: best, dist: bestDist } : null;
}

// Advance the scan of whatever is in range. Returns the target being scanned, or null.
export function updateScan(system, ship, scanning, dt, scanRate, events) {
  let active = null;
  for (const target of system.targets) {
    if (target.surveyed) continue;
    const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
    const inRange = dist < target.r + SCAN_RANGE;
    if (inRange && scanning) {
      target.scanProgress += dt / (SCAN_TIME / scanRate);
      active = target;
      if (target.scanProgress >= 1) {
        target.scanProgress = 1;
        target.surveyed = true;
        events.surveyed = target;
      }
    } else if (target.scanProgress > 0 && target.scanProgress < 1) {
      // The lock decays when you drift out of range.
      target.scanProgress = Math.max(0, target.scanProgress - dt * 0.25);
    }
  }
  return active;
}

export function surveyPreview(target) {
  if (target.kind === 'anomaly') return target.desc;
  return target.desc;
}
