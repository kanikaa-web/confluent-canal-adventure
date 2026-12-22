const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

const screen = $('screen');
const modalTitle = $('modalTitle');
const modalText = $('modalText');
const modalButton = $('modalButton');

const keys = {};

let level = 0;
let player, items = [], walls = [], water = [], bridges = [];
let progress = {};
let inventory = [];
let running = false;
let paused = false;
let complete = false;
let logText = '';
let last = 0;
let worldTime = 0;

const W = 1000, H = 650;

// MISSION TIMER
let missionElapsedTime = 0;
let missionResults = [];

function formatMissionTime(time) {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateMissionTimer() {
    const timer = $('gameTimer');

    if (timer) {
        timer.textContent = `TIME: ${formatMissionTime(missionElapsedTime)}`;
    }
}

// LIVE MISSION ANALYTICS
function updateAnalytics() {
    const completed = missionResults.filter(time => Number.isFinite(time)).length;
    const flags = maps[level] ? getObjectiveFlags() : [];
    const progressPercent = flags.length
        ? Math.round((flags.filter(Boolean).length / flags.length) * 100)
        : 0;
    const completedTimes = missionResults.filter(time => Number.isFinite(time));
    const fastest = completedTimes.length ? Math.min(...completedTimes) : null;

    const completedEl = $('analyticsCompleted');
    const currentEl = $('analyticsCurrent');
    const timeEl = $('analyticsTime');
    const bestEl = $('analyticsBest');
    const summaryEl = $('analyticsSummary');

    if (completedEl) completedEl.textContent = `${completed}/3`;
    if (currentEl) currentEl.textContent = `${progressPercent}%`;
    if (timeEl) timeEl.textContent = formatMissionTime(missionElapsedTime);
    if (bestEl) bestEl.textContent = fastest === null ? '--:--' : formatMissionTime(fastest);

    if (summaryEl) {
        summaryEl.textContent = completed === 3
            ? 'All sectors restored. Full mission record achieved.'
            : `${3 - completed} mission${3 - completed === 1 ? '' : 's'} remaining. Keep restoring the canal network.`;
    }
}

// MISSION DATA
const maps = [
    {
        name: 'CALM DELTA',
        mission: 'Restart the abandoned starter station and open the first water gate.',
        steps: [
            'Find the spare fuse beside the storage shed.',
            'Repair the thermopile control panel.',
            'Turn the canal valve to open the auxiliary gate.'
        ],
        parts: [['Fuse', 180, 155]],
        panel: [470, 290],
        valve: [790, 475],
        exit: [935, 325],
        walls: [
            [300, 90, 120, 70],
            [600, 105, 90, 145],
            [330, 430, 115, 65],
            [650, 500, 100, 60]
        ],
        water: [[0, 240, 1000, 100]],
        bridge: [420, 270, 170, 40]
    },
    {
        name: 'BRAIDED DELTA',
        mission: 'Reconnect two damaged stations and reopen the blocked canal route.',
        steps: [
            'Collect the coupling part near the west bank.',
            'Repair the thermopile station.',
            'Activate both canal valves.',
            'Reach the restored east gate.'
        ],
        parts: [
            ['Coupling', 160, 490],
            ['Fuse', 360, 125]
        ],
        panel: [510, 315],
        valve: [760, 145],
        valve2: [785, 510],
        exit: [940, 325],
        walls: [
            [250, 70, 95, 150],
            [365, 410, 150, 70],
            [620, 250, 90, 140],
            [830, 270, 70, 75]
        ],
        water: [[0, 250, 1000, 125]],
        bridge: [405, 295, 180, 42]
    },
    {
        name: 'CRITICAL DELTA',
        mission: "Restore the central power hub and restart the delta's main flood-control system.",
        steps: [
            'Collect the power cell from the maintenance bay.',
            'Collect the control key near the old bridge.',
            'Repair the central thermopile hub.',
            'Activate the emergency control console.',
            'Reach the main gate.'
        ],
        parts: [
            ['Power cell', 160, 145],
            ['Control key', 365, 520]
        ],
        panel: [510, 300],
        console: [780, 165],
        exit: [940, 500],
        walls: [
            [270, 80, 100, 140],
            [390, 200, 90, 80],
            [630, 330, 120, 100],
            [730, 420, 90, 65],
            [330, 440, 100, 60]
        ],
        water: [[0, 255, 1000, 145]],
        bridge: [405, 300, 185, 44]
    }
];

// START LEVEL
function startLevel() {
    const m = maps[level];

    player = {
        x: 75,
        y: 325,
        r: 14,
        speed: 205
    };

    inventory = [];
    missionElapsedTime = 0;
    updateMissionTimer();

    progress = {
        parts: {},
        panel: false,
        valves: 0,
        console: false
    };

    items = m.parts.map(p => ({
        name: p[0],
        x: p[1],
        y: p[2],
        got: false
    }));

    walls = m.walls.map(a => ({
        x: a[0],
        y: a[1],
        w: a[2],
        h: a[3]
    }));

    water = m.water.map(a => ({
        x: a[0],
        y: a[1],
        w: a[2],
        h: a[3]
    }));

    bridges = [{
        x: m.bridge[0],
        y: m.bridge[1],
        w: m.bridge[2],
        h: m.bridge[3]
    }];

    running = true;
    paused = false;
    complete = false;

    logText = 'The station is offline. Search the area for repair equipment.';

    $('levelName').textContent = `LEVEL ${level + 1} · ${m.name}`;
    $('mission').textContent = m.mission;

    screen.classList.add('hide');

    updateUI();
    draw();
}

function show(title, body, button, fn) {
    modalTitle.textContent = title;
    modalText.textContent = body;
    modalButton.textContent = button;
    modalButton.onclick = fn;

    screen.classList.remove('hide');
}

modalButton.onclick = () => startLevel();

function near(a, b, r = 48) {
    return Math.hypot(a.x - b[0], a.y - b[1]) < r;
}

function rectHit(p, r) {
    let x = Math.max(r.x, Math.min(p.x, r.x + r.w));
    let y = Math.max(r.y, Math.min(p.y, r.y + r.h));

    return Math.hypot(p.x - x, p.y - y) < p.r;
}

function blocked(p) {
    return walls.some(w => rectHit(p, w));
}
// INTERACTION
function interact() {
    if (!running || paused || complete) return;

    const m = maps[level];

    let found = items.find(i =>
        !i.got && near(player, [i.x, i.y], 48)
    );

    if (found) {
        found.got = true;
        inventory.push(found.name);

        logText = `Collected ${found.name}. Check the mission list for the next task.`;

        updateUI();
        return;
    }

    if (near(player, m.panel, 58)) {
        if (items.some(i => !i.got)) {
            logText = 'The repair panel is missing parts. Collect every required item first.';
        }
        else if (!progress.panel) {
            progress.panel = true;
            logText = 'Thermopile repaired! The station is ready. Now activate the canal controls.';
        }
        else {
            logText = 'Thermopile is already repaired and running.';
        }

        updateUI();
        return;
    }

    if (level === 0 && near(player, m.valve, 58)) {
        if (!progress.panel) {
            logText = 'The valve control has no power. Repair the thermopile first.';
        }
        else {
            progress.valves = 1;
            logText = 'Valve opened. The auxiliary gate is now powered.';
        }

        updateUI();
        return;
    }

    if (level === 1 && (near(player, m.valve, 58) || near(player, m.valve2, 58))) {
        if (!progress.panel) {
            logText = 'Repair the thermopile before operating the valves.';
        }
        else {
            let which = near(player, m.valve, 58) ? 'west' : 'east';

            progress[which + 'Valve'] = true;

            progress.valves =
                (progress.westValve ? 1 : 0) +
                (progress.eastValve ? 1 : 0);

            logText = `${which} canal valve activated.`;
        }

        updateUI();
        return;
    }

    if (level === 2 && near(player, m.console, 58)) {
        if (!progress.panel) {
            logText = 'The emergency console needs the repaired thermopile.';
        }
        else if (!inventory.includes('Control key')) {
            logText = 'The console is locked. Find the control key.';
        }
        else {
            progress.console = true;
            logText = 'Emergency console online. Main gate power restored.';
        }

        updateUI();
        return;
    }

    if (near(player, m.exit, 62)) {
        if (canExit()) {
            finishLevel();
        }
        else {
            logText = 'The exit is still locked. Complete the mission objectives first.';
        }

        updateUI();
        return;
    }

    logText = 'Nothing to use here. Move closer to a highlighted machine or item.';

    updateUI();
}

function canExit() {
    if (!progress.panel) return false;

    if (level === 0) return progress.valves >= 1;
    if (level === 1) return progress.valves >= 2;

    return progress.console;
}

// COMPLETE LEVEL
function finishLevel() {
    complete = true;
    running = false;

    const finalTime = formatMissionTime(missionElapsedTime);

    missionResults[level] = missionElapsedTime;
    updateAnalytics();

    if (level < 2) {
        show(
            'SECTOR RESTORED',
            `You completed ${maps[level].name}.\nMission time: ${finalTime}\nThe next canal sector is waiting.`,
            'NEXT LEVEL',
            () => {
                level++;
                startLevel();
            }
        );
    }
    else {
        const totalSeconds = missionResults.reduce(
            (sum, time) => sum + (time || 0), 0
        );

        const reportLines = maps.map((mission, index) => {
            const time = missionResults[index] ?? 0;

            return `${index + 1}. ${mission.name}: ${formatMissionTime(time)} — COMPLETED`;
        });

        const report =
            `MISSION PERFORMANCE REPORT\n\n` +
            reportLines.join('\n') +
            `\n\nTotal completion time: ${formatMissionTime(totalSeconds)}` +
            `\nMissions completed: ${missionResults.filter(time => Number.isFinite(time)).length}/3` +
            `\n\nThe confluent canal system has been restored!`;

        show(
            'DELTA NETWORK RESTORED',
            report,
            'PLAY AGAIN',
            () => {
                level = 0;
                missionResults = [];
                startLevel();
            }
        );
    }
}
// OBJECTIVE TRACKER
function getObjectiveFlags() {
    const doneFlags = [];

    if (level === 0) {
        doneFlags.push(
            items.every(x => x.got),
            progress.panel,
            progress.valves > 0
        );
    }

    if (level === 1) {
        doneFlags.push(
            items.every(x => x.got),
            progress.panel,
            progress.valves >= 2,
            complete
        );
    }

    if (level === 2) {
        doneFlags.push(
            items.some(x => x.name === 'Power cell' && x.got),
            items.some(x => x.name === 'Control key' && x.got),
            progress.panel,
            progress.console,
            complete
        );
    }

    return doneFlags;
}

function objectives() {
    const m = maps[level];
    const doneFlags = getObjectiveFlags();
    const firstPending = doneFlags.findIndex(flag => !flag);

    return m.steps.map((step, i) => {
        const done = !!doneFlags[i];
        const active = !done && i === firstPending;
        const cls = done ? 'done' : active ? 'active' : 'pending';
        const symbol = done ? '✓' : active ? '●' : '○';
        const status = done ? 'COMPLETE' : active ? 'CURRENT TASK' : 'UP NEXT';

        return `
            <div class="obj ${cls}">
                <span class="obj-icon">${symbol}</span>
                <span class="obj-copy">${step}</span>
                <span class="obj-state">${status}</span>
            </div>
        `;
    }).join('');
}

// MISSION PROGRESS + ANALYTICS
function updateUI() {
    const flags = getObjectiveFlags();
    const total = maps[level].steps.length;
    const done = flags.filter(Boolean).length;
    const percentage = Math.round((done / total) * 100);

    $('objectives').innerHTML = objectives();

    const percentEl = $('objectivePercent');
    const fillEl = $('objectiveProgressFill');
    const trackEl = $('objectiveProgressTrack');
    const statusEl = $('objectiveStatus');

    if (percentEl) percentEl.textContent = `${percentage}%`;
    if (fillEl) fillEl.style.width = `${percentage}%`;
    if (trackEl) trackEl.setAttribute('aria-valuenow', String(percentage));

    if (statusEl) {
        const nextIndex = flags.findIndex(flag => !flag);
        statusEl.textContent = nextIndex === -1
            ? 'All mission objectives completed. Proceed to the restored gate.'
            : `NEXT TASK: ${maps[level].steps[nextIndex]}`;
        statusEl.classList.toggle('is-complete', nextIndex === -1);
    }

    $('log').textContent = logText;
    $('inventory').textContent =
        inventory.length ? inventory.join(' · ') : 'Empty';

    updateAnalytics();
}

// PLAYER MOVEMENT
function move(dt) {
    let dx = 0, dy = 0;

    if (keys.a || keys.arrowleft) dx--;
    if (keys.d || keys.arrowright) dx++;
    if (keys.w || keys.arrowup) dy--;
    if (keys.s || keys.arrowdown) dy++;

    if (!dx && !dy) return;

    let l = Math.hypot(dx, dy);

    dx = dx / l * player.speed * dt;
    dy = dy / l * player.speed * dt;

    let nx = {
        ...player,
        x: Math.max(18, Math.min(W - 18, player.x + dx))
    };

    if (!blocked(nx)) player.x = nx.x;

    let ny = {
        ...player,
        y: Math.max(18, Math.min(H - 18, player.y + dy))
    };

    if (!blocked(ny)) player.y = ny.y;
}

// GAME UPDATE + TIMER
function update(dt) {
    if (!running || paused || complete) return;

    move(dt);

    worldTime += dt;

    missionElapsedTime += dt;

    updateMissionTimer();
    updateAnalytics();
}
function rounded(x, y, w, h, r, color, stroke) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();

    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

// DRAW GAME
function draw() {
    const m = maps[level];

    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#153d43';
    ctx.fillRect(0, 0, W, H);

    // Land texture and canal water
    for (let y = 0; y < H; y += 34) {
        for (let x = 0; x < W; x += 34) {
            ctx.fillStyle =
                ((x + y) / 34) % 2 ? '#19464a' : '#1b4a4c';

            ctx.fillRect(x, y, 32, 32);
        }
    }

    water.forEach(w => {
        ctx.fillStyle = '#126078';
        ctx.fillRect(w.x, w.y, w.w, w.h);

        ctx.strokeStyle = '#3d9aaa';
        ctx.lineWidth = 2;

        for (let x = 0; x < W; x += 75) {
            let yy = w.y + w.h / 2 +
                Math.sin(worldTime * 1.4 + x * .025) * 13;

            ctx.beginPath();
            ctx.moveTo(x, yy);
            ctx.quadraticCurveTo(x + 25, yy - 9, x + 50, yy);
            ctx.stroke();
        }
    });

    // Bridge
    const b = bridges[0];

    rounded(b.x, b.y, b.w, b.h, 5, '#a4774e', '#e0bd83');

    for (let x = b.x + 12; x < b.x + b.w; x += 24) {
        ctx.fillStyle = '#5a422f';
        ctx.fillRect(x, b.y + 5, 5, b.h - 10);
    }

    // Rocks and walls
    walls.forEach((w, i) => {
        rounded(w.x, w.y, w.w, w.h, 12, '#687a76', '#a7b8a9');

        ctx.fillStyle = '#81938b';
        ctx.beginPath();

        ctx.arc(
            w.x + w.w * .3,
            w.y + w.h * .35,
            Math.min(13, w.h / 4),
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = '#405b58';
        ctx.fillRect(w.x + 10, w.y + w.h - 12, w.w - 20, 5);
    });

    // Buildings
    rounded(390, 245, 160, 95, 10, '#344f56', '#9db5ad');

    rounded(
        410, 260, 120, 62, 5,
        progress.panel ? '#246e62' : '#233941',
        '#6da59a'
    );

    ctx.fillStyle = '#d9eee5';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('THERMOPILE', 470, 282);

    ctx.fillStyle = progress.panel ? '#7af0b1' : '#f4a65e';
    ctx.fillRect(435, 295, 70, 8);

    // Small sheds
    rounded(95, 75, 130, 72, 8, '#765a42', '#c29a6b');

    ctx.fillStyle = '#e7d1a9';
    ctx.font = 'bold 11px Arial';
    ctx.fillText('STORAGE SHED', 160, 115);

    rounded(720, 350, 135, 85, 8, '#485b55', '#9db7a7');

    ctx.fillStyle = '#d7e8df';
    ctx.fillText(
        level === 2 ? 'CONTROL HUB' : 'PUMP HOUSE',
        787,
        395
    );

    // Parts
    items.forEach(i => {
        if (i.got) return;

        ctx.save();

        ctx.shadowBlur = 18;
        ctx.shadowColor = '#ffc66c';

        ctx.fillStyle = '#ffbd62';
        ctx.fillRect(i.x - 10, i.y - 10, 20, 20);

        ctx.shadowBlur = 0;

        ctx.strokeStyle = '#fff0bd';
        ctx.strokeRect(i.x - 10, i.y - 10, 20, 20);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';

        ctx.fillText(i.name.toUpperCase(), i.x, i.y - 20);

        ctx.restore();
    });

    // Valves
    const valve = (p, label, on) => {
        ctx.save();

        ctx.translate(p[0], p[1]);

        ctx.fillStyle = on ? '#63e8aa' : '#d69a55';

        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#17343a';
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.moveTo(-11, -11);
        ctx.lineTo(11, 11);
        ctx.moveTo(11, -11);
        ctx.lineTo(-11, 11);
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, 34);

        ctx.restore();
    };

    if (level < 2) {
        valve(m.valve, 'CANAL VALVE', progress.valves > 0);

        if (level === 1) {
            valve(m.valve2, 'SECOND VALVE', progress.eastValve);
        }
    }

    // Emergency console
    if (level === 2) {
        rounded(
            m.console[0] - 35,
            m.console[1] - 25,
            70,
            50,
            7,
            progress.console ? '#267b62' : '#9b6346',
            '#e4c38c'
        );

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px Arial';
        ctx.textAlign = 'center';

        ctx.fillText('EMERGENCY', m.console[0], m.console[1] - 3);
        ctx.fillText('CONSOLE', m.console[0], m.console[1] + 10);
    }

    // Exit gate
    rounded(
        m.exit[0] - 24,
        m.exit[1] - 42,
        48,
        84,
        5,
        canExit() ? '#328e68' : '#7c5946',
        '#e7c18b'
    );

    ctx.fillStyle = '#eaf8ed';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';

    ctx.fillText('GATE', m.exit[0], m.exit[1] + 4);

    ctx.fillStyle = '#0d3034';
    ctx.fillRect(m.exit[0] - 13, m.exit[1] - 25, 26, 50);

    // Character with shadow
    ctx.fillStyle = '#08232988';

    ctx.beginPath();
    ctx.ellipse(
        player.x,
        player.y + 17,
        16,
        7,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = '#d9a06d';

    ctx.beginPath();
    ctx.arc(player.x, player.y - 11, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e9f0e8';
    ctx.fillRect(player.x - 10, player.y, 20, 24);

    ctx.fillStyle = '#3a6580';
    ctx.fillRect(player.x - 10, player.y + 21, 8, 13);
    ctx.fillRect(player.x + 2, player.y + 21, 8, 13);

    ctx.fillStyle = '#25353a';
    ctx.fillRect(player.x - 5, player.y - 13, 3, 3);
    ctx.fillRect(player.x + 3, player.y - 13, 3, 3);

    ctx.fillStyle = '#f0c16f';
    ctx.fillRect(player.x - 12, player.y - 3, 24, 5);

    // Interaction callout
    let target = null;
    let label = '';

    for (const i of items) {
        if (!i.got && near(player, [i.x, i.y], 58)) {
            target = [i.x, i.y];
            label = 'E  COLLECT ' + i.name.toUpperCase();
        }
    }

    if (!target && near(player, m.panel, 65)) {
        target = m.panel;
        label = progress.panel
            ? 'THERMOPILE REPAIRED'
            : 'E  REPAIR THERMOPILE';
    }

    if (!target && level < 2 && near(player, m.valve, 65)) {
        target = m.valve;
        label = 'E  TURN CANAL VALVE';
    }

    if (!target && level === 1 && near(player, m.valve2, 65)) {
        target = m.valve2;
        label = 'E  TURN SECOND VALVE';
    }

    if (!target && level === 2 && near(player, m.console, 65)) {
        target = m.console;
        label = 'E  USE EMERGENCY CONSOLE';
    }

    if (!target && near(player, m.exit, 70)) {
        target = m.exit;

        label = canExit()
            ? 'E  ENTER RESTORED GATE'
            : 'GATE LOCKED · FINISH OBJECTIVES';
    }

    if (target) {
        rounded(
            player.x - 130,
            player.y - 65,
            260,
            27,
            6,
            '#06171ee8',
            '#5e9a9c'
        );

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';

        ctx.fillText(label, player.x, player.y - 47);
    }
}

// MAIN GAME LOOP
function loop(t) {
    let dt = Math.min((t - last) / 1000 || 0, .04);

    last = t;

    update(dt);

    if (player) draw();

    requestAnimationFrame(loop);
}

// KEYBOARD CONTROLS
window.addEventListener('keydown', e => {
    let k = e.key.toLowerCase();

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
    }

    keys[k] = true;

    if (k === 'e') interact();

    if (k === 'r' && running) startLevel();

    if (k === 'escape' && running) {
        paused = !paused;

        if (paused) {
            show(
                'MISSION PAUSED',
                'Your progress is safe. Resume when ready.',
                'RESUME',
                () => {
                    paused = false;
                    screen.classList.add('hide');
                }
            );
        }
        else {
            screen.classList.add('hide');
        }
    }
});

window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
});

// START SCREEN
show(
    'The canal has gone silent.',
    'You are the engineer sent to restart the delta thermopile network. Find repair parts, fix machines, operate canal controls and restore the water gates.',
    'BEGIN MISSION',
    startLevel
);

requestAnimationFrame(loop);

// MOBILE INPUT SUPPORT
const touchKeys = document.querySelectorAll('.move-btn');

function releaseTouchKey(button) {
    const k = button.dataset.key;

    keys[k] = false;
    button.classList.remove('active');
}

touchKeys.forEach(button => {
    const press = e => {
        e.preventDefault();

        keys[button.dataset.key] = true;
        button.classList.add('active');

        if (button.setPointerCapture && e.pointerId !== undefined) {
            try {
                button.setPointerCapture(e.pointerId);
            }
            catch (_) {}
        }
    };

    const release = e => {
        if (e) e.preventDefault();
        releaseTouchKey(button);
    };

    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);

    button.addEventListener('contextmenu', e => e.preventDefault());
});

document.getElementById('touchInteract').addEventListener('click', () => interact());

document.getElementById('touchRestart').addEventListener('click', () => {
    if (running) startLevel();
});

document.getElementById('touchPause').addEventListener('click', () => {
    if (!running) return;

    paused = !paused;

    if (paused) {
        show(
            'MISSION PAUSED',
            'Your progress is safe. Resume when ready.',
            'RESUME',
            () => {
                paused = false;
                screen.classList.add('hide');
            }
        );
    }
    else {
        screen.classList.add('hide');
    }
});

window.addEventListener('blur', () => {
    touchKeys.forEach(releaseTouchKey);
});