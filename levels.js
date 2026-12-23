// G0789: Hydra Thermopile — Braided Delta Level Data & State Factory
const WORLD_W = 1000;
const WORLD_H = 650;

const LEVELS = [
  {
    id: 0,
    code: 'L1',
    name: 'CALM CONFLUENCE',
    shortName: 'Level 1 · Calm Confluence',
    mission:
      'Practice routing cooling ember heat across the calm braided aqueduct into the thermopile arrays to charge Auxiliary Door A1.',
    guided: true,
    spawn: { x: 96, y: 325 },
    exit: { x: 938, y: 325, r: 30, label: 'EXIT GATE' },
    emp: {
      interval: 16.0,
      warnTime: 3.0,
      lockDuration: 4.5,
      origin: { x: 500, y: 325 },
      label: 'GENTLE EMP'
    },
    coldTemp: 18,
    // Braided canal centerlines (rendered as smooth flowing ribbons)
    canals: [
      {
        id: 'main-north',
        type: 'cold',
        width: 50,
        pts: [[0, 315], [220, 315], [355, 255], [475, 215], [600, 215], [735, 275], [1000, 315]]
      },
      {
        id: 'main-south',
        type: 'cold',
        width: 50,
        pts: [[0, 335], [220, 335], [355, 395], [475, 435], [600, 435], [735, 375], [1000, 335]]
      },
      {
        id: 'hot-n',
        type: 'hot',
        width: 22,
        switchId: 'S1',
        pts: [[175, 145], [285, 145], [390, 185], [500, 200], [595, 215]]
      },
      {
        id: 'hot-s',
        type: 'hot',
        width: 22,
        switchId: 'S2',
        pts: [[175, 505], [285, 505], [390, 465], [500, 450], [595, 435]]
      }
    ],
    // Walkable stone grates / bridges over canals (purely visual cue; deep walls block movement)
    bridges: [
      { x: 255, y: 270, w: 68, h: 110 },
      { x: 465, y: 165, w: 58, h: 320 },
      { x: 702, y: 265, w: 68, h: 120 }
    ],
    embers: [
      { id: 'E1', label: 'EMBER E1', x: 168, y: 145, r: 30, heat: 100, coolRate: 1.75, drawRate: 0.7 },
      { id: 'E2', label: 'EMBER E2', x: 168, y: 505, r: 30, heat: 96, coolRate: 1.75, drawRate: 0.7 }
    ],
    switches: [
      { id: 'S1', label: 'S1', key: '1', x: 388, y: 185, r: 24, on: false, emberId: 'E1', pileId: 'T1' },
      { id: 'S2', label: 'S2', key: '2', x: 388, y: 465, r: 24, on: false, emberId: 'E2', pileId: 'T2' }
    ],
    thermopiles: [
      { id: 'T1', label: 'PILE T1', x: 598, y: 215, r: 30, inputs: ['S1'], doorIds: ['D1'], maxRate: 13.5 },
      { id: 'T2', label: 'PILE T2', x: 598, y: 435, r: 30, inputs: ['S2'], doorIds: ['D1'], maxRate: 13.5 }
    ],
    doors: [
      { id: 'D1', label: 'AUX DOOR A1', short: 'DOOR A1', x: 830, y: 268, w: 30, h: 114, charge: 0, drainRate: 1.1, open: false }
    ],
    // Solid masonry walls (east bulkhead leaves exact slot for D1)
    walls: [
      { x: 830, y: 20, w: 30, h: 248 },
      { x: 830, y: 382, w: 30, h: 248 },
      { x: 466, y: 294, w: 62, h: 62 }
    ],
    // Gentle preview floodgate on far lower channel so Level 1 teaches the hazard safely
    floodgates: [
      {
        id: 'FG-1',
        label: 'SILT LOCK 1',
        x: 682,
        y: 472,
        w: 38,
        h: 136,
        cycle: 15.0,
        phase: 2.0,
        warnTime: 3.0,
        activeTime: 2.4,
        damage: 10,
        pileId: 'T2',
        siltPenalty: 0.35
      }
    ],
    // Power conduit visual lines (thermopile -> auxiliary door)
    conduits: [
      { from: { x: 598, y: 215 }, to: { x: 845, y: 295 }, pileId: 'T1', doorId: 'D1' },
      { from: { x: 598, y: 435 }, to: { x: 845, y: 355 }, pileId: 'T2', doorId: 'D1' }
    ],
    surgeSpawns: [
      { x: 288, y: 325 },
      { x: 500, y: 120 },
      { x: 740, y: 185 }
    ]
  },

  {
    id: 1,
    code: 'L2',
    name: 'BRAIDED SURGE',
    shortName: 'Level 2 · Braided Surge',
    mission:
      'Power both Auxiliary Doors A1 & A2 while frequent EMP pulses lock your most recently used switch and active silted floodgate locks jam the crossings.',
    guided: false,
    spawn: { x: 82, y: 325 },
    exit: { x: 940, y: 325, r: 30, label: 'EXIT SLUICE' },
    emp: {
      interval: 9.5,
      warnTime: 2.4,
      lockDuration: 5.0,
      origin: { x: 560, y: 325 },
      label: 'SURGE EMP'
    },
    coldTemp: 14,
    canals: [
      {
        id: 'b-north',
        type: 'cold',
        width: 44,
        pts: [[0, 220], [200, 220], [390, 160], [575, 160], [740, 220], [1000, 260]]
      },
      {
        id: 'b-mid',
        type: 'cold',
        width: 42,
        pts: [[0, 325], [270, 325], [435, 325], [575, 325], [750, 325], [1000, 325]]
      },
      {
        id: 'b-south',
        type: 'cold',
        width: 44,
        pts: [[0, 430], [200, 430], [390, 490], [575, 490], [740, 430], [1000, 390]]
      },
      {
        id: 'hot-1',
        type: 'hot',
        width: 20,
        switchId: 'S1',
        pts: [[148, 118], [248, 118], [336, 128], [460, 146], [575, 160]]
      },
      {
        id: 'hot-2',
        type: 'hot',
        width: 20,
        switchId: 'S2',
        pts: [[148, 325], [242, 300], [336, 264], [460, 210], [575, 160]]
      },
      {
        id: 'hot-3',
        type: 'hot',
        width: 20,
        switchId: 'S3',
        pts: [[148, 325], [242, 350], [336, 386], [460, 440], [575, 490]]
      },
      {
        id: 'hot-4',
        type: 'hot',
        width: 20,
        switchId: 'S4',
        pts: [[148, 532], [248, 532], [336, 522], [460, 504], [575, 490]]
      },
      {
        id: 'hot-cross-a',
        type: 'hot',
        width: 14,
        switchId: 'S2',
        pts: [[336, 264], [455, 295], [575, 325]]
      },
      {
        id: 'hot-cross-b',
        type: 'hot',
        width: 14,
        switchId: 'S3',
        pts: [[336, 386], [455, 355], [575, 325]]
      }
    ],
    bridges: [
      { x: 224, y: 175, w: 54, h: 300 },
      { x: 525, y: 90, w: 96, h: 470 },
      { x: 744, y: 145, w: 62, h: 360 }
    ],
    embers: [
      { id: 'E1', label: 'EMBER E1', x: 144, y: 118, r: 28, heat: 100, coolRate: 2.35, drawRate: 0.9 },
      { id: 'E2', label: 'EMBER E2', x: 144, y: 325, r: 28, heat: 100, coolRate: 2.55, drawRate: 0.85 },
      { id: 'E3', label: 'EMBER E3', x: 144, y: 532, r: 28, heat: 100, coolRate: 2.35, drawRate: 0.9 }
    ],
    switches: [
      { id: 'S1', label: 'S1', key: '1', x: 336, y: 128, r: 23, on: false, emberId: 'E1', pileId: 'T1' },
      { id: 'S2', label: 'S2', key: '2', x: 336, y: 264, r: 23, on: false, emberId: 'E2', pileId: 'T1' },
      { id: 'S3', label: 'S3', key: '3', x: 336, y: 386, r: 23, on: false, emberId: 'E2', pileId: 'T3' },
      { id: 'S4', label: 'S4', key: '4', x: 336, y: 522, r: 23, on: false, emberId: 'E3', pileId: 'T3' }
    ],
    thermopiles: [
      { id: 'T1', label: 'PILE T1', x: 575, y: 160, r: 28, inputs: ['S1', 'S2'], doorIds: ['D1'], maxRate: 13.0 },
      { id: 'T2', label: 'HUB T2', x: 575, y: 325, r: 28, inputs: ['S2', 'S3'], doorIds: ['D1', 'D2'], maxRate: 11.5 },
      { id: 'T3', label: 'PILE T3', x: 575, y: 490, r: 28, inputs: ['S3', 'S4'], doorIds: ['D2'], maxRate: 13.0 }
    ],
    doors: [
      { id: 'D1', label: 'AUX DOOR A1', short: 'DOOR A1', x: 830, y: 116, w: 30, h: 108, charge: 0, drainRate: 2.1, open: false },
      { id: 'D2', label: 'AUX DOOR A2', short: 'DOOR A2', x: 830, y: 426, w: 30, h: 108, charge: 0, drainRate: 2.1, open: false }
    ],
    walls: [
      { x: 830, y: 20, w: 30, h: 96 },
      { x: 830, y: 224, w: 30, h: 202 },
      { x: 830, y: 534, w: 30, h: 96 },
      { x: 642, y: 116, w: 38, h: 86 },
      { x: 642, y: 448, w: 38, h: 86 }
    ],
    floodgates: [
      {
        id: 'FG-1',
        label: 'SILT LOCK 1',
        x: 432,
        y: 66,
        w: 40,
        h: 156,
        cycle: 9.8,
        phase: 0.4,
        warnTime: 2.2,
        activeTime: 2.8,
        damage: 20,
        pileId: 'T1',
        siltPenalty: 0.45
      },
      {
        id: 'FG-2',
        label: 'SILT LOCK 2',
        x: 682,
        y: 244,
        w: 42,
        h: 162,
        cycle: 9.4,
        phase: 3.5,
        warnTime: 2.2,
        activeTime: 2.9,
        damage: 20,
        pileId: 'T2',
        siltPenalty: 0.5
      },
      {
        id: 'FG-3',
        label: 'SILT LOCK 3',
        x: 432,
        y: 428,
        w: 40,
        h: 156,
        cycle: 10.2,
        phase: 6.4,
        warnTime: 2.2,
        activeTime: 2.8,
        damage: 20,
        pileId: 'T3',
        siltPenalty: 0.45
      }
    ],
    conduits: [
      { from: { x: 575, y: 160 }, to: { x: 845, y: 170 }, pileId: 'T1', doorId: 'D1' },
      { from: { x: 575, y: 325 }, to: { x: 845, y: 192 }, pileId: 'T2', doorId: 'D1' },
      { from: { x: 575, y: 325 }, to: { x: 845, y: 458 }, pileId: 'T2', doorId: 'D2' },
      { from: { x: 575, y: 490 }, to: { x: 845, y: 480 }, pileId: 'T3', doorId: 'D2' }
    ],
    surgeSpawns: [
      { x: 250, y: 195 },
      { x: 250, y: 455 },
      { x: 774, y: 325 },
      { x: 575, y: 78 }
    ]
  }
];

function createLevelState(levelIndex) {
  const def = LEVELS[levelIndex];
  return {
    levelIndex,
    def,
    elapsed: 0,
    worldTime: 0,
    integrity: 100,
    invulnTimer: 0,
    peakDeltaT: 0,
    totalOutput: 0,
    empLocksCount: 0,
    floodHitsCount: 0,
    screenShake: 0,
    lastUsedSwitchId: null,
    player: {
      x: def.spawn.x,
      y: def.spawn.y,
      r: 14,
      speed: 225,
      facingX: 1,
      facingY: 0,
      stepPhase: 0,
      slowed: false
    },
    embers: def.embers.map(e => ({ ...e, stokeCooldown: 0, stokeFlash: 0 })),
    switches: def.switches.map(s => ({ ...s, lockTimer: 0, toggleFlash: 0, flowStrength: 0 })),
    thermopiles: def.thermopiles.map(t => ({ ...t, deltaT: 0, output: 0, active: false, silted: false })),
    doors: def.doors.map(d => ({ ...d, openAnim: 0, receivingPower: 0 })),
    floodgates: def.floodgates.map(f => ({
      ...f,
      timer: f.phase,
      state: 'idle', // 'idle' | 'warning' | 'active'
      stateProgress: 0,
      hitCooldown: 0,
      slickTimer: 0
    })),
    emp: {
      timer: def.emp.interval,
      warning: false,
      flash: 0,
      waves: []
    },
    particles: [],
    popups: [],
    surgeCore: null,
    surgeTimer: def.guided ? 7.5 : 6.0,
    surgeCollected: 0,
    hover: null,
    logText: def.guided
      ? 'Guided start: Toggle Switch S1 (click, press 1, or walk over and press E) to feed Pile T1.'
      : 'Surge sector online! Balance S1–S4, stoke cooling embers, and dodge silted floodgates.'
  };
}
