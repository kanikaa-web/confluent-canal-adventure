// G0789: Hydra Thermopile — Simulation Engine & Controller
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

function setupHighDpiCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WORLD_W * dpr;
  canvas.height = WORLD_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

setupHighDpiCanvas();
window.addEventListener('resize', setupHighDpiCanvas);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') {
    togglePause();
  }
});

let state = null;
let currentLevel = 0;
let mode = 'title'; // 'title' | 'playing' | 'paused' | 'win' | 'lose'
const STORAGE_KEY = 'hydra_thermopile_records_v1';

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTimes: [null, null], bestStars: [0, 0] };
    const parsed = JSON.parse(raw);
    return {
      bestTimes: Array.isArray(parsed.bestTimes) ? parsed.bestTimes : [null, null],
      bestStars: Array.isArray(parsed.bestStars) ? parsed.bestStars : [0, 0]
    };
  } catch (_) {
    return { bestTimes: [null, null], bestStars: [0, 0] };
  }
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bestTimes, bestStars }));
  } catch (_) {}
}

function computeStars(levelIdx, integrity, elapsed, floodHits) {
  const fastTarget = levelIdx === 0 ? 28 : 42;
  let stars = 1;
  if (integrity >= 60 && floodHits <= 2) stars = 2;
  if (integrity >= 80 && elapsed <= fastTarget && floodHits <= 1) stars = 3;
  return stars;
}

const initialRecords = loadRecords();
let lastTime = 0;
let hudAccum = 0;
let bestTimes = initialRecords.bestTimes;
let bestStars = initialRecords.bestStars;

const keys = {};

// Utility helpers
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function addPopup(x, y, text, color = '#ffe08a') {
  if (!state) return;
  state.popups.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
}

function spawnBurst(x, y, color, count = 10, speed = 75, size = 3) {
  if (!state) return;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const sp = speed * (0.45 + Math.random() * 0.75);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.4 + Math.random() * 0.4,
      maxLife: 0.8,
      size: size * (0.7 + Math.random() * 0.6),
      color,
      gravity: 0
    });
  }
}

function findEmber(id) {
  return state.embers.find(e => e.id === id);
}

function findSwitch(id) {
  return state.switches.find(s => s.id === id);
}

function findDoor(id) {
  return state.doors.find(d => d.id === id);
}

function findThermopile(id) {
  return state.thermopiles.find(t => t.id === id);
}

function setLog(msg) {
  if (state) state.logText = msg;
}

// Switch & Ember actions
function toggleSwitch(sw, source = 'manual') {
  if (!state || mode !== 'playing' || !sw) return false;
  if (sw.lockTimer > 0) {
    if (typeof HydraAudio !== 'undefined') HydraAudio.lockedBuzz();
    addPopup(sw.x, sw.y - 26, `EMP LOCKED ${sw.lockTimer.toFixed(1)}s`, '#e2adff');
    setLog(`${sw.label} is locked by EMP for ${sw.lockTimer.toFixed(1)}s — use another switch!`);
    return false;
  }

  sw.on = !sw.on;
  sw.toggleFlash = 1.0;
  state.lastUsedSwitchId = sw.id;
  if (typeof HydraAudio !== 'undefined') {
    if (sw.on) HydraAudio.switchOn();
    else HydraAudio.switchOff();
  }

  const ember = findEmber(sw.emberId);
  const status = sw.on ? 'OPEN' : 'SHUT';
  addPopup(sw.x, sw.y - 26, `${sw.label} ${status}`, sw.on ? '#ffd37d' : '#9ed4d8');
  spawnBurst(sw.x, sw.y, sw.on ? '#ff9f50' : '#64cad4', 8, 65, 2.8);

  if (ember && ember.heat < 12 && sw.on) {
    setLog(`${sw.label} opened, but ${ember.label} is nearly cold! Stoke it.`);
  } else {
    setLog(
      sw.on
        ? `${sw.label} opened (${source}) — routing heat into ${sw.pileId}.`
        : `${sw.label} closed — conserving ${sw.emberId} ember heat.`
    );
  }
  return true;
}

function stokeEmber(ember, isRemote = false) {
  if (!state || mode !== 'playing' || !ember) return false;
  if (ember.stokeCooldown > 0) {
    addPopup(ember.x, ember.y - 28, 'RECHARGING', '#ffb78a');
    return false;
  }
  const boost = isRemote ? 28 : 44;
  ember.heat = Math.min(100, ember.heat + boost);
  ember.stokeCooldown = isRemote ? 1.35 : 0.75;
  ember.stokeFlash = 1.0;
  if (typeof HydraAudio !== 'undefined') HydraAudio.stoke();

  addPopup(ember.x, ember.y - 30, `+${boost}° STOKED`, '#ffda85');
  spawnBurst(ember.x, ember.y, '#ff9842', 14, 88, 3.2);
  setLog(`Stoked ${ember.label} (+${boost}% heat).`);
  return true;
}

// Core confluent-canal thermopile simulation
function updateThermalSimulation(dt) {
  // 1. Update ember cooling & active draw
  for (const ember of state.embers) {
    ember.stokeCooldown = Math.max(0, ember.stokeCooldown - dt);
    ember.stokeFlash = Math.max(0, ember.stokeFlash - dt * 2.5);

    const activeSwitches = state.switches.filter(s => s.emberId === ember.id && s.on).length;
    const cool = ember.coolRate + activeSwitches * ember.drawRate;
    ember.heat = Math.max(0, ember.heat - cool * dt);

    // Ambient rising ember spark
    if (ember.heat > 15 && Math.random() < dt * (2.5 + ember.heat * 0.06)) {
      state.particles.push({
        x: ember.x + (Math.random() - 0.5) * 28,
        y: ember.y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 18,
        vy: -24 - Math.random() * 28,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
        size: 2.2 + Math.random() * 2,
        color: ember.heat > 50 ? '#ffc766' : '#ff7a45',
        gravity: -8
      });
    }
  }

  // 2. Smooth switch flow animation
  for (const sw of state.switches) {
    sw.toggleFlash = Math.max(0, sw.toggleFlash - dt * 3.0);
    const ember = findEmber(sw.emberId);
    const targetFlow = sw.on && ember && ember.heat > 2 ? clamp(ember.heat / 100, 0.15, 1) : 0;
    sw.flowStrength += (targetFlow - sw.flowStrength) * Math.min(1, dt * 6);
  }

  // 3. Reset door incoming power before aggregating thermopiles
  for (const d of state.doors) {
    d.receivingPower = 0;
  }

  // 4. Compute ΔT gradients & harvest wattage across each thermopile
  let totalOutput = 0;
  let peakFrameDelta = 0;

  for (const pile of state.thermopiles) {
    let weightedHeat = 0;
    let activeCount = 0;

    for (const swId of pile.inputs) {
      const sw = findSwitch(swId);
      if (!sw || !sw.on) continue;
      const ember = findEmber(sw.emberId);
      if (!ember || ember.heat <= 1) continue;
      weightedHeat += ember.heat;
      activeCount++;
    }

    // Check if an active silted floodgate is jamming this pile
    const siltedGate = state.floodgates.find(f => f.state === 'active' && f.pileId === pile.id);
    pile.silted = Boolean(siltedGate);
    const siltMult = siltedGate ? (1 - siltedGate.siltPenalty) : 1;

    if (activeCount > 0) {
      // Bonus confluence synergy when dual hot feeds converge
      const synergy = activeCount >= 2 ? 1.35 : 1.0;
      const avgHotTemp = 28 + (weightedHeat / activeCount) * 1.15; // up to ~143°C
      const deltaT = Math.max(0, (avgHotTemp - state.def.coldTemp) * synergy * siltMult);
      pile.deltaT = deltaT;
      pile.active = deltaT > 12;
      pile.output = (deltaT / 125) * pile.maxRate * Math.min(1.45, activeCount === 2 ? 1.32 : 1.0);
    } else {
      pile.deltaT += (0 - pile.deltaT) * Math.min(1, dt * 4);
      pile.output = 0;
      pile.active = false;
    }

    if (pile.deltaT > peakFrameDelta) peakFrameDelta = pile.deltaT;
    totalOutput += pile.output;

    // Distribute harvested power evenly across connected auxiliary doors
    const openableTargets = pile.doorIds
      .map(findDoor)
      .filter(Boolean);

    if (openableTargets.length && pile.output > 0) {
      const perDoor = pile.output / openableTargets.length;
      for (const door of openableTargets) {
        door.receivingPower += perDoor;
      }
    }

    // Steam plume when hot and cold streams collide inside thermopile
    if (pile.active && Math.random() < dt * (pile.silted ? 3 : 6.5)) {
      state.particles.push({
        x: pile.x + (Math.random() - 0.5) * 20,
        y: pile.y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 16,
        vy: -20 - Math.random() * 24,
        life: 0.7 + Math.random() * 0.45,
        maxLife: 1.15,
        size: 5 + Math.random() * 5,
        color: pile.silted ? 'rgba(197, 155, 79, 0.45)' : 'rgba(205, 248, 250, 0.42)',
        gravity: -4
      });
    }
  }

  state.totalOutput = totalOutput;
  if (peakFrameDelta > state.peakDeltaT) {
    state.peakDeltaT = peakFrameDelta;
  }

  // 5. Charge or gently drain auxiliary doors
  for (const door of state.doors) {
    if (door.open) {
      door.openAnim = Math.min(1, door.openAnim + dt * 2.4);
      door.charge = 100;
      continue;
    }

    if (door.receivingPower > 0.2) {
      door.charge = clamp(door.charge + door.receivingPower * dt, 0, 100);
    } else {
      door.charge = clamp(door.charge - door.drainRate * dt, 0, 100);
    }

    if (door.charge >= 100) {
      door.open = true;
      door.charge = 100;
      if (typeof HydraAudio !== 'undefined') HydraAudio.doorOpen();
      addPopup(door.x + door.w / 2, door.y - 12, `${door.short} OPEN!`, '#70ffbe');
      spawnBurst(door.x + door.w / 2, door.y + door.h / 2, '#62f5b4', 18, 120, 3.6);
      setLog(`${door.label} fully powered and unlocked!`);
    }
  }
}

function triggerEmpPulse() {
  const empDef = state.def.emp;
  state.emp.timer = empDef.interval;
  state.emp.warning = false;
  state.emp.flash = 1.0;
  state.screenShake = Math.max(state.screenShake, 7);
  if (typeof HydraAudio !== 'undefined') HydraAudio.empFire();

  state.emp.waves.push({
    x: empDef.origin.x,
    y: empDef.origin.y,
    r: 18,
    maxR: 680,
    life: 0.95,
    maxLife: 0.95
  });

  // Lock the most recently used switch (temporarily disables toggling it)
  const target = state.lastUsedSwitchId ? findSwitch(state.lastUsedSwitchId) : null;
  if (target) {
    target.lockTimer = Math.max(target.lockTimer, empDef.lockDuration);
    state.empLocksCount++;
    addPopup(target.x, target.y - 34, `EMP LOCK ${empDef.lockDuration.toFixed(1)}s`, '#e3a8ff');
    spawnBurst(target.x, target.y, '#c07dff', 18, 120, 3.3);
    setLog(
      `EMP PULSE! Most recently used switch (${target.label}) locked for ${empDef.lockDuration.toFixed(1)}s.`
    );
  } else {
    addPopup(empDef.origin.x, empDef.origin.y - 24, 'EMP DISCHARGE · SAFE', '#9be7ff');
    spawnBurst(empDef.origin.x, empDef.origin.y, '#7bd9ff', 14, 110, 3);
    setLog('EMP pulse fired with no active switch used yet — all switches remain unlocked.');
  }
}

function updateEmpSystem(dt) {
  const empDef = state.def.emp;
  state.emp.flash = Math.max(0, state.emp.flash - dt * 2.2);

  // Decrement switch lock timers
  for (const sw of state.switches) {
    if (sw.lockTimer > 0) {
      sw.lockTimer = Math.max(0, sw.lockTimer - dt);
      if (sw.lockTimer === 0) {
        addPopup(sw.x, sw.y - 24, `${sw.label} UNLOCKED`, '#86f2ff');
        spawnBurst(sw.x, sw.y, '#75e4ff', 8, 70, 2.5);
      }
    }
  }

  // Advance expanding EMP shockwave rings
  for (let i = state.emp.waves.length - 1; i >= 0; i--) {
    const w = state.emp.waves[i];
    w.life -= dt;
    const progress = 1 - w.life / w.maxLife;
    w.r = 18 + (w.maxR - 18) * progress;
    if (w.life <= 0) state.emp.waves.splice(i, 1);
  }

  // Countdown to next EMP pulse
  const prevSec = Math.ceil(state.emp.timer);
  state.emp.timer -= dt;
  const newSec = Math.ceil(state.emp.timer);
  const wasWarning = state.emp.warning;
  state.emp.warning = state.emp.timer <= empDef.warnTime;

  if (!wasWarning && state.emp.warning) {
    if (typeof HydraAudio !== 'undefined') HydraAudio.empWarn();
    const lastSw = state.lastUsedSwitchId ? findSwitch(state.lastUsedSwitchId) : null;
    setLog(
      lastSw
        ? `EMP WARNING! ${lastSw.label} will lock in ${empDef.warnTime.toFixed(0)}s.`
        : `EMP WARNING! Pulse incoming in ${empDef.warnTime.toFixed(0)}s.`
    );
  } else if (state.emp.warning && newSec < prevSec && newSec >= 1) {
    if (typeof HydraAudio !== 'undefined' && HydraAudio.empTick) HydraAudio.empTick();
  }

  if (state.emp.timer <= 0) {
    triggerEmpPulse();
  }
}

// Circle-rectangle collision helper
function circleHitsRect(cx, cy, r, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

function isPlayerBlocked(x, y, r) {
  // World masonry border
  if (x - r < 24 || x + r > WORLD_W - 24 || y - r < 24 || y + r > WORLD_H - 24) {
    return true;
  }
  // Stone divider walls & bulkheads
  for (const w of state.def.walls) {
    if (circleHitsRect(x, y, r, w)) return true;
  }
  // Closed auxiliary doors physically block passage until powered open
  for (const d of state.doors) {
    if (!d.open && circleHitsRect(x, y, r, d)) return true;
  }
  return false;
}

function movePlayer(dt) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (keys.a || keys.arrowleft) dx -= 1;
  if (keys.d || keys.arrowright) dx += 1;
  if (keys.w || keys.arrowup) dy -= 1;
  if (keys.s || keys.arrowdown) dy += 1;

  if (dx === 0 && dy === 0) return;

  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  p.facingX = dx;
  p.facingY = dy;
  p.stepPhase += dt * 11;

  const moveSpeed = p.slowed ? p.speed * 0.68 : p.speed;
  const stepX = p.x + dx * moveSpeed * dt;
  if (!isPlayerBlocked(stepX, p.y, p.r)) {
    p.x = stepX;
  }
  const stepY = p.y + dy * moveSpeed * dt;
  if (!isPlayerBlocked(p.x, stepY, p.r)) {
    p.y = stepY;
  }

  if (p.slowed && Math.random() < dt * 10) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 14,
      y: p.y + 10,
      vx: -dx * 28 + (Math.random() - 0.5) * 18,
      vy: -dy * 28 + (Math.random() - 0.5) * 18,
      life: 0.35,
      maxLife: 0.35,
      size: 3.2,
      color: 'rgba(181, 138, 66, 0.72)',
      gravity: 0
    });
  }
}

function updateFloodgates(dt) {
  const p = state.player;
  state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  let onSlick = false;

  for (const fg of state.floodgates) {
    fg.timer = (fg.timer + dt) % fg.cycle;
    fg.hitCooldown = Math.max(0, fg.hitCooldown - dt);
    fg.slickTimer = Math.max(0, fg.slickTimer - dt);

    const activeStart = fg.cycle - fg.activeTime;
    const warnStart = activeStart - fg.warnTime;
    const prevState = fg.state;

    if (fg.timer >= activeStart) {
      fg.state = 'active';
      fg.stateProgress = (fg.timer - activeStart) / fg.activeTime;
    } else if (fg.timer >= warnStart) {
      fg.state = 'warning';
      fg.stateProgress = (fg.timer - warnStart) / fg.warnTime;
    } else {
      fg.state = 'idle';
      fg.stateProgress = 0;
    }

    if (prevState !== 'active' && fg.state === 'active') {
      if (typeof HydraAudio !== 'undefined') HydraAudio.floodActive();
      state.screenShake = Math.max(state.screenShake, 4.5);
      spawnBurst(fg.x + fg.w / 2, fg.y + fg.h / 2, '#c59b4f', 12, 85, 4);
      setLog(`${fg.label} surged with silt! Keep clear and watch ${fg.pileId} output.`);
    }

    // Leave temporary slick residue after floodgate retracts
    if (prevState === 'active' && fg.state !== 'active') {
      fg.slickTimer = 3.2;
    }

    if (fg.slickTimer > 0 && fg.state === 'idle' && circleHitsRect(p.x, p.y, p.r, fg)) {
      onSlick = true;
    }

    // Active silt swirl particles
    if (fg.state === 'active' && Math.random() < dt * 8) {
      state.particles.push({
        x: fg.x + Math.random() * fg.w,
        y: fg.y + Math.random() * fg.h,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 40,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        size: 3.5 + Math.random() * 3.5,
        color: 'rgba(196, 152, 74, 0.7)',
        gravity: 0
      });
    }

    // Sprite collision with active silted floodgate lock
    if (
      fg.state === 'active' &&
      fg.hitCooldown <= 0 &&
      state.invulnTimer <= 0 &&
      circleHitsRect(p.x, p.y, p.r, fg)
    ) {
      state.integrity = Math.max(0, state.integrity - fg.damage);
      state.floodHitsCount++;
      state.invulnTimer = 1.1;
      fg.hitCooldown = 1.0;
      state.screenShake = Math.max(state.screenShake, 9);
      if (typeof HydraAudio !== 'undefined') HydraAudio.floodHit();

      // Push player clear of the floodgate center
      const cx = fg.x + fg.w / 2;
      const pushDir = p.x < cx ? -1 : 1;
      const targetX = clamp(p.x + pushDir * 44, 34, WORLD_W - 34);
      if (!isPlayerBlocked(targetX, p.y, p.r)) {
        p.x = targetX;
      } else {
        const pushY = p.y < fg.y + fg.h / 2 ? -1 : 1;
        const targetY = clamp(p.y + pushY * 42, 34, WORLD_H - 34);
        if (!isPlayerBlocked(p.x, targetY, p.r)) p.y = targetY;
      }

      addPopup(p.x, p.y - 26, `-${fg.damage}% SILT HIT!`, '#ff7d87');
      spawnBurst(p.x, p.y, '#d6a452', 14, 110, 3.8);
      setLog(`Hit by ${fg.label}! Integrity down to ${state.integrity}%.`);
    }
  }
  p.slowed = onSlick;
}

function collectSurgeCore() {
  if (!state || !state.surgeCore) return;
  const c = state.surgeCore;
  state.surgeCore = null;
  state.surgeTimer = state.def.guided ? 14.0 : 12.0;
  state.surgeCollected++;

  for (const e of state.embers) {
    e.heat = Math.min(100, e.heat + 22);
    e.stokeFlash = 0.85;
  }
  state.integrity = Math.min(100, state.integrity + 10);

  if (typeof HydraAudio !== 'undefined' && HydraAudio.surgeCore) {
    HydraAudio.surgeCore();
  }
  addPopup(c.x, c.y - 20, 'SURGE +22% HEAT · +10% INT', '#7bffdb');
  spawnBurst(c.x, c.y, '#64ffe0', 16, 105, 3.4);
  setLog('Thermal Surge Core collected! All embers boosted +22% and integrity +10%.');
}

function updateSurgeCore(dt) {
  const spawns = state.def.surgeSpawns || [];
  if (!spawns.length) return;

  if (!state.surgeCore) {
    state.surgeTimer -= dt;
    if (state.surgeTimer <= 0) {
      const idx = Math.floor(Math.random() * spawns.length);
      const pt = spawns[idx];
      state.surgeCore = { x: pt.x, y: pt.y, r: 15, life: 13.0, maxLife: 13.0 };
      addPopup(pt.x, pt.y - 22, 'SURGE CORE!', '#7bffdb');
      setLog('Thermal Surge Core appeared in the delta! Collect it for an all-ember boost.');
    }
    return;
  }

  state.surgeCore.life -= dt;
  if (dist(state.player.x, state.player.y, state.surgeCore.x, state.surgeCore.y) <= state.player.r + state.surgeCore.r + 6) {
    collectSurgeCore();
    return;
  }
  if (state.surgeCore.life <= 0) {
    state.surgeCore = null;
    state.surgeTimer = 10.5;
  }
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 28 * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }

  state.screenShake = Math.max(0, state.screenShake - dt * 22);
}

function startLevel(index = currentLevel) {
  currentLevel = index;
  state = createLevelState(index);
  mode = 'playing';
  const screen = $('screen');
  if (screen) screen.classList.add('hide');
  const lvlName = $('levelName');
  if (lvlName) lvlName.textContent = `LEVEL ${index + 1} · ${state.def.name}`;
  const missionEl = $('mission');
  if (missionEl) missionEl.textContent = state.def.mission;
  updateLevelPills();
  syncHud();
}

function update(dt) {
  if (!state) return;
  if (mode !== 'playing') {
    if (mode === 'title') {
      state.worldTime += dt * 0.85;
    }
    return;
  }
  state.elapsed += dt;
  state.worldTime += dt;
  movePlayer(dt);
  updateThermalSimulation(dt);
  updateEmpSystem(dt);
  updateFloodgates(dt);
  updateSurgeCore(dt);
  updateParticles(dt);
  checkWinLoseConditions();

  hudAccum += dt;
  if (hudAccum >= 0.08) {
    hudAccum = 0;
    syncHud();
  }
}

function loop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
  lastTime = timestamp;

  update(dt);
  if (state && typeof renderGame === 'function') {
    renderGame(ctx, state);
  }
  requestAnimationFrame(loop);
}

// Nearby interaction for keyboard E / Space / Touch button
function interactNearest() {
  if (!state || mode !== 'playing') return;
  const p = state.player;

  // Check nearest switch first if within reach
  let bestSwitch = null;
  let bestDist = 72;
  for (const s of state.switches) {
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < bestDist) {
      bestDist = d;
      bestSwitch = s;
    }
  }
  if (bestSwitch) {
    toggleSwitch(bestSwitch, 'E');
    return;
  }

  // Otherwise check nearest ember to stoke
  let bestEmber = null;
  bestDist = 80;
  for (const e of state.embers) {
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < bestDist) {
      bestDist = d;
      bestEmber = e;
    }
  }
  if (bestEmber) {
    stokeEmber(bestEmber, false);
    return;
  }

  setLog('Move closer to a switch or ember to press E — or click any node directly!');
}

function getCanvasPoint(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (WORLD_W / rect.width),
    y: (evt.clientY - rect.top) * (WORLD_H / rect.height)
  };
}

function findPointerTarget(pt) {
  if (!state) return null;
  const pad = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 20 : 12;
  for (const s of state.switches) {
    if (dist(pt.x, pt.y, s.x, s.y) <= s.r + pad) {
      const label = s.lockTimer > 0
        ? `LOCKED ${s.lockTimer.toFixed(1)}s`
        : `CLICK TO ${s.on ? 'CLOSE' : 'OPEN'} ${s.label}`;
      return { type: 'switch', id: s.id, x: s.x, y: s.y, label, node: s };
    }
  }
  for (const e of state.embers) {
    if (dist(pt.x, pt.y, e.x, e.y) <= e.r + pad) {
      return {
        type: 'ember',
        id: e.id,
        x: e.x,
        y: e.y,
        label: e.stokeCooldown > 0 ? 'STOKING...' : `CLICK TO STOKE ${e.id}`,
        node: e
      };
    }
  }
  return null;
}

function togglePause() {
  if (mode === 'playing') {
    mode = 'paused';
    if (typeof showModal === 'function') {
      showModal({
        tag: 'PAUSED',
        title: 'Simulation Paused',
        text: 'Your braided delta state is preserved. Resume whenever you are ready.',
        primaryText: 'RESUME',
        onPrimary: () => {
          mode = 'playing';
          $('screen').classList.add('hide');
        },
        altText: 'RESTART LEVEL',
        onAlt: () => startLevel(currentLevel)
      });
    }
  } else if (mode === 'paused') {
    mode = 'playing';
    const screen = $('screen');
    if (screen) screen.classList.add('hide');
  }
}

// Mouse controls on canvas
canvas.addEventListener('mousemove', evt => {
  if (!state || mode !== 'playing') {
    canvas.classList.remove('pointer');
    if (state) state.hover = null;
    return;
  }
  const hit = findPointerTarget(getCanvasPoint(evt));
  state.hover = hit;
  canvas.classList.toggle('pointer', Boolean(hit));
});

canvas.addEventListener('mouseleave', () => {
  canvas.classList.remove('pointer');
  if (state) state.hover = null;
});

canvas.addEventListener('pointerdown', evt => {
  if (!state || mode !== 'playing') return;
  const hit = findPointerTarget(getCanvasPoint(evt));
  if (!hit) return;
  if (hit.type === 'switch') {
    toggleSwitch(hit.node, 'mouse');
  } else if (hit.type === 'ember') {
    stokeEmber(hit.node, true);
  }
});

// Keyboard controls
window.addEventListener('keydown', evt => {
  const k = evt.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
    evt.preventDefault();
  }
  keys[k] = true;

  if (k === 'm' && typeof HydraAudio !== 'undefined') {
    const muted = HydraAudio.toggleMute();
    const btn = $('muteBtn');
    if (btn) {
      btn.textContent = muted ? 'SFX OFF' : 'SFX ON';
      btn.classList.toggle('muted', muted);
    }
    return;
  }

  if (k === 'r' && (mode === 'playing' || mode === 'paused' || mode === 'lose' || mode === 'win')) {
    startLevel(currentLevel);
    return;
  }

  if (k === 'escape' || k === 'p') {
    if (mode === 'playing' || mode === 'paused') togglePause();
    return;
  }

  if (mode !== 'playing' || !state) return;

  if (k === 'e' || k === ' ') {
    interactNearest();
    return;
  }

  // Q toggles the next available unlocked switch (helps reroute quickly during EMP locks)
  if (k === 'q') {
    const candidates = state.switches.filter(s => s.lockTimer <= 0 && s.id !== state.lastUsedSwitchId);
    const nextOff = candidates.find(s => !s.on) || candidates[0];
    if (nextOff) toggleSwitch(nextOff, 'key Q');
    else setLog('No alternate unlocked switch available right now.');
    return;
  }

  // F quick-stokes the coldest ready ember
  if (k === 'f') {
    const ready = state.embers.filter(e => e.stokeCooldown <= 0).sort((a, b) => a.heat - b.heat);
    if (ready.length) {
      const isClose = dist(state.player.x, state.player.y, ready[0].x, ready[0].y) < 88;
      stokeEmber(ready[0], !isClose);
    } else {
      setLog('All embers are still recharging their stoke cooldown.');
    }
    return;
  }

  // Hotkeys 1-4 toggle switches directly
  if (['1', '2', '3', '4'].includes(k)) {
    const sw = state.switches.find(s => s.key === k);
    if (sw) toggleSwitch(sw, `key ${k}`);
  }
});

window.addEventListener('keyup', evt => {
  keys[evt.key.toLowerCase()] = false;
});

// Mobile touch controls
function bindTouchControls() {
  const moveButtons = document.querySelectorAll('.move-btn');
  const releaseBtn = btn => {
    keys[btn.dataset.key] = false;
    btn.classList.remove('active');
  };

  moveButtons.forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      keys[btn.dataset.key] = true;
      btn.classList.add('active');
      if (btn.setPointerCapture && e.pointerId !== undefined) {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
      btn.addEventListener(type, e => {
        if (e) e.preventDefault();
        releaseBtn(btn);
      });
    });
    btn.addEventListener('contextmenu', e => e.preventDefault());
  });

  const interactBtn = $('touchInteract');
  if (interactBtn) interactBtn.addEventListener('click', () => interactNearest());
  const pauseBtn = $('touchPause');
  if (pauseBtn) pauseBtn.addEventListener('click', () => togglePause());
  const restartBtn = $('touchRestart');
  if (restartBtn) restartBtn.addEventListener('click', () => startLevel(currentLevel));

  window.addEventListener('blur', () => {
    Object.keys(keys).forEach(k => { keys[k] = false; });
    moveButtons.forEach(releaseBtn);
  });
}

bindTouchControls();

function showModal({ tag, title, text, primaryText, onPrimary, altText, onAlt, stats }) {
  const tagEl = $('modalTag');
  const titleEl = $('modalTitle');
  const textEl = $('modalText');
  const btn = $('modalButton');
  const alt = $('modalAltButton');
  const statsEl = $('modalStats');

  if (tagEl) tagEl.textContent = tag || 'G0789 · HYDRA THERMOPILE';
  if (titleEl) titleEl.textContent = title;
  if (textEl) textEl.textContent = text;

  if (btn) {
    btn.textContent = primaryText;
    btn.onclick = onPrimary;
  }

  if (alt) {
    if (altText && onAlt) {
      alt.style.display = 'inline-block';
      alt.textContent = altText;
      alt.onclick = onAlt;
    } else {
      alt.style.display = 'none';
      alt.onclick = null;
    }
  }

  if (statsEl) {
    if (stats && stats.length) {
      statsEl.classList.remove('hide');
      statsEl.innerHTML = stats
        .map(s => `<div class="modal-stat-item"><strong>${s.value}</strong><span>${s.label}</span></div>`)
        .join('');
    } else {
      statsEl.classList.add('hide');
      statsEl.innerHTML = '';
    }
  }

  const screen = $('screen');
  if (screen) screen.classList.remove('hide');
}

function updateLevelPills() {
  const labels = ['L1 · Calm', 'L2 · Surge'];
  [0, 1].forEach(i => {
    const pill = $(`lvlBtn${i}`);
    if (!pill) return;
    pill.classList.toggle('active', currentLevel === i);
    const stars = bestStars[i] || 0;
    pill.textContent = stars > 0 ? `${labels[i]} ${'★'.repeat(stars)}` : labels[i];
  });
}

function checkWinLoseConditions() {
  if (!state || mode !== 'playing') return;

  // Lose condition 1: integrity depleted by silted floodgate locks
  if (state.integrity <= 0) {
    mode = 'lose';
    if (typeof HydraAudio !== 'undefined') HydraAudio.lose();
    showModal({
      tag: 'SYSTEM FAILURE · INTEGRITY LOST',
      title: 'Floodgate Breach!',
      text: 'Repeated impacts from active silted floodgate locks ruptured the suit integrity. Reposition faster when warning stripes flash.',
      primaryText: 'RETRY LEVEL',
      onPrimary: () => startLevel(currentLevel),
      altText: currentLevel === 1 ? 'PLAY LEVEL 1' : 'TRY LEVEL 2',
      onAlt: () => startLevel(currentLevel === 1 ? 0 : 1),
      stats: [
        { label: 'TIME SURVIVED', value: formatTime(state.elapsed) },
        { label: 'PEAK ΔT', value: `${Math.round(state.peakDeltaT)}°C` },
        { label: 'EMP LOCKS', value: String(state.empLocksCount) },
        { label: 'SILT HITS', value: String(state.floodHitsCount) }
      ]
    });
    return;
  }

  // Lose condition 2: total ember blackout before auxiliary doors open
  const allDoorsOpen = state.doors.every(d => d.open);
  const allEmbersCold = state.embers.every(e => e.heat <= 0.1);
  if (!allDoorsOpen && allEmbersCold) {
    mode = 'lose';
    if (typeof HydraAudio !== 'undefined') HydraAudio.lose();
    showModal({
      tag: 'THERMAL BLACKOUT',
      title: 'All Embers Cooled Out',
      text: 'Every ember bed cooled below harvest threshold before the auxiliary doors unlocked. Click embers or press E nearby to stoke them in time.',
      primaryText: 'RESTART LEVEL',
      onPrimary: () => startLevel(currentLevel),
      altText: currentLevel === 1 ? 'PLAY LEVEL 1' : 'TRY LEVEL 2',
      onAlt: () => startLevel(currentLevel === 1 ? 0 : 1),
      stats: [
        { label: 'TIME SURVIVED', value: formatTime(state.elapsed) },
        { label: 'PEAK ΔT', value: `${Math.round(state.peakDeltaT)}°C` },
        { label: 'EMP LOCKS', value: String(state.empLocksCount) },
        { label: 'DOOR CHARGE', value: `${Math.round(getAverageDoorCharge())}%` }
      ]
    });
    return;
  }

  // Win condition: all auxiliary doors open and player reaches the east exit gate
  if (allDoorsOpen && dist(state.player.x, state.player.y, state.def.exit.x, state.def.exit.y) <= state.def.exit.r + state.player.r) {
    mode = 'win';
    if (typeof HydraAudio !== 'undefined') HydraAudio.win();
    const prevBest = bestTimes[currentLevel];
    if (prevBest === null || state.elapsed < prevBest) {
      bestTimes[currentLevel] = state.elapsed;
    }
    const earnedStars = computeStars(currentLevel, state.integrity, state.elapsed, state.floodHitsCount);
    if (earnedStars > (bestStars[currentLevel] || 0)) {
      bestStars[currentLevel] = earnedStars;
    }
    saveRecords();
    updateLevelPills();

    const starText = '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);
    const isLast = currentLevel === LEVELS.length - 1;
    showModal({
      tag: isLast ? `G0789 · COMPLETE · ${starText}` : `SECTOR RESTORED · ${starText}`,
      title: isLast ? 'Hydra Thermopile Restored!' : 'Calm Confluence Complete!',
      text: isLast
        ? 'You mastered the braided delta surge, weathered periodic EMP switch locks, and navigated active silted floodgates to unlock both auxiliary doors.'
        : 'Auxiliary Door A1 is open and the calm sector is humming. Ready for the braided multi-node surge with active silted floodgates?',
      primaryText: isLast ? 'PLAY AGAIN' : 'NEXT LEVEL · SURGE',
      onPrimary: () => startLevel(isLast ? 0 : currentLevel + 1),
      altText: 'REPLAY THIS LEVEL',
      onAlt: () => startLevel(currentLevel),
      stats: [
        { label: 'CLEAR TIME', value: formatTime(state.elapsed) },
        { label: 'PEAK ΔT', value: `${Math.round(state.peakDeltaT)}°C` },
        { label: 'INTEGRITY LEFT', value: `${state.integrity}%` },
        { label: 'EMP LOCKS', value: String(state.empLocksCount) }
      ]
    });
    syncHud();
  }
}

function getAverageDoorCharge() {
  if (!state || !state.doors.length) return 0;
  const sum = state.doors.reduce((acc, d) => acc + d.charge, 0);
  return sum / state.doors.length;
}

function syncHud() {
  if (!state) return;

  const avgDoor = Math.round(getAverageDoorCharge());
  const allOpen = state.doors.every(d => d.open);
  const peakNow = state.thermopiles.reduce((m, p) => Math.max(m, p.deltaT), 0);

  // Top canvas HUD chips
  const timerEl = $('gameTimer');
  if (timerEl) timerEl.textContent = `TIME ${formatTime(state.elapsed)}`;

  const empBadge = $('empBadge');
  if (empBadge) {
    empBadge.textContent = state.emp.warning
      ? `EMP IN ${state.emp.timer.toFixed(1)}s!`
      : `EMP IN ${state.emp.timer.toFixed(1)}s`;
    empBadge.classList.toggle('warning', state.emp.warning);
  }

  const deltaBadge = $('deltaBadge');
  if (deltaBadge) deltaBadge.textContent = `ΔT ${Math.round(peakNow)}°C`;

  const integrityBadge = $('integrityBadge');
  if (integrityBadge) {
    integrityBadge.textContent = `INTEGRITY ${state.integrity}%`;
    integrityBadge.classList.toggle('low', state.integrity <= 40);
  }

  // Mission / Door Charge card
  const objPct = $('objectivePercent');
  if (objPct) objPct.textContent = `${avgDoor}%`;
  const objFill = $('objectiveProgressFill');
  if (objFill) objFill.style.width = `${avgDoor}%`;
  const objTrack = $('objectiveProgressTrack');
  if (objTrack) objTrack.setAttribute('aria-valuenow', String(avgDoor));

  const doorBars = $('doorBars');
  if (doorBars) {
    doorBars.innerHTML = state.doors
      .map(d => {
        const pct = Math.round(d.charge);
        return `
          <div class="mini-bar-row">
            <span>${d.short}</span>
            <div class="mini-bar-track"><div class="mini-bar-fill door ${d.open ? 'open' : ''}" style="width:${pct}%"></div></div>
            <span class="mini-bar-val">${d.open ? 'OPEN' : pct + '%'}</span>
          </div>`;
      })
      .join('');
  }

  const objStatus = $('objectiveStatus');
  if (objStatus) {
    if (allOpen) {
      objStatus.textContent = 'All auxiliary doors open! Move east into the glowing exit gate.';
    } else if (!state.switches.some(s => s.on)) {
      objStatus.textContent = 'Open a switch (click, press 1–4, or E) to route ember heat into the thermopiles.';
    } else {
      objStatus.textContent = 'Harvesting ΔT! Keep embers stoked and reroute around EMP-locked switches.';
    }
    objStatus.classList.toggle('is-complete', allOpen);
  }

  // EMP card
  const empCard = $('empCard');
  if (empCard) empCard.classList.toggle('is-warning', state.emp.warning);

  const empStateLabel = $('empStateLabel');
  if (empStateLabel) empStateLabel.textContent = state.emp.warning ? 'PULSE IMMINENT' : 'CHARGING';

  const empCountdown = $('empCountdown');
  if (empCountdown) empCountdown.textContent = `${state.emp.timer.toFixed(1)}s`;

  const empFill = $('empFill');
  if (empFill) {
    const pct = clamp((1 - state.emp.timer / state.def.emp.interval) * 100, 0, 100);
    empFill.style.width = `${pct}%`;
  }

  const empLockInfo = $('empLockInfo');
  if (empLockInfo) {
    const lockedSw = state.switches.find(s => s.lockTimer > 0);
    const lastSw = state.lastUsedSwitchId ? findSwitch(state.lastUsedSwitchId) : null;
    if (lockedSw) {
      empLockInfo.innerHTML = `LOCKED: <b>${lockedSw.label}</b> (${lockedSw.lockTimer.toFixed(1)}s left). Reroute via another switch!`;
      empLockInfo.classList.add('locked');
    } else if (lastSw) {
      empLockInfo.innerHTML = `EMP target (last used): <b>${lastSw.label}</b>`;
      empLockInfo.classList.remove('locked');
    } else {
      empLockInfo.innerHTML = 'Last switch: <b>None</b> — safe to toggle.';
      empLockInfo.classList.remove('locked');
    }
  }

  // Ember beds & output meter
  const emberBars = $('emberBars');
  if (emberBars) {
    emberBars.innerHTML = state.embers
      .map(e => {
        const pct = Math.round(e.heat);
        return `
          <div class="mini-bar-row">
            <span>${e.id} HEAT</span>
            <div class="mini-bar-track"><div class="mini-bar-fill ember ${pct < 25 ? 'low' : ''}" style="width:${pct}%"></div></div>
            <span class="mini-bar-val">${pct}%</span>
          </div>`;
      })
      .join('');
  }

  const meterFill = $('meterFill');
  if (meterFill) {
    meterFill.style.width = `${clamp((state.totalOutput / 28) * 100, 0, 100)}%`;
  }
  const meterText = $('meterText');
  if (meterText) {
    meterText.textContent = `Net harvest: ${state.totalOutput.toFixed(1)} W · Peak ΔT: ${Math.round(state.peakDeltaT)}°C`;
  }

  // Telemetry stats & log
  const statInt = $('statIntegrity');
  if (statInt) statInt.textContent = `${state.integrity}%`;
  const statEmp = $('statEmpHits');
  if (statEmp) statEmp.textContent = String(state.empLocksCount);
  const statFlood = $('statFloodHits');
  if (statFlood) statFlood.textContent = String(state.floodHitsCount);
  const statBest = $('statBest');
  if (statBest) {
    const bt = bestTimes[currentLevel];
    statBest.textContent = bt === null ? '--:--' : formatTime(bt);
  }
  const logEl = $('log');
  if (logEl) logEl.textContent = state.logText;
}

function bindHeaderControls() {
  [0, 1].forEach(i => {
    const pill = $(`lvlBtn${i}`);
    if (pill) {
      pill.addEventListener('click', () => startLevel(i));
    }
  });

  const muteBtn = $('muteBtn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      if (typeof HydraAudio === 'undefined') return;
      const muted = HydraAudio.toggleMute();
      muteBtn.textContent = muted ? 'SFX OFF' : 'SFX ON';
      muteBtn.classList.toggle('muted', muted);
    });
  }
}

function showStartScreen() {
  mode = 'title';
  state = createLevelState(0);
  updateLevelPills();
  syncHud();
  showModal({
    tag: 'G0789 · BRAIDED DELTA SIMULATION',
    title: 'Hydra Thermopile',
    text: 'Harvest ΔT heat gradients by routing cooling embers across braided delta aqueducts into thermopile arrays.\nPower auxiliary doors while periodic EMP pulses lock your most recently used switch — and dodge active silted floodgate locks!',
    primaryText: 'START LEVEL 1 · CALM',
    onPrimary: () => startLevel(0),
    altText: 'LEVEL 2 · SURGE',
    onAlt: () => startLevel(1)
  });
}

bindHeaderControls();
showStartScreen();
requestAnimationFrame(loop);
