// Every tuning number, layout slot and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule depends on the screen size. Left: the maze itself. Right: the atlas
// panel whose minimap fills in as you walk, the counters, and touch controls.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** Where the maze board is drawn (the cell size follows from the level). */
export const MAZE_RECT = { x: 28, y: 92, width: 848, height: 600 };
/** The right-hand atlas panel: minimap, counters, objective, touch pad. */
export const PANEL = { x: 900, y: 92, width: 352, height: 600 };
export const MINIMAP_RECT = { x: 916, y: 136, width: 320, height: 228 };

/**
 * The eight atlas pages. Each is bigger, with more keys to fetch before the
 * exit gate opens, more wardens patrolling, and a tighter par time. `braid`
 * is the share of dead ends knocked through into loops: early pages are pure
 * trees (every wrong turn is a real detour), later pages loop so a warden
 * can be shaken off around a ring.
 */
export const LEVELS = [
  { name: 'Page I · The Drowned Stair', cols: 15, rows: 11, keys: 1, wardens: 1, gems: 6, par: 45, braid: 0.06 },
  { name: 'Page II · Hedge of Bells', cols: 17, rows: 13, keys: 1, wardens: 1, gems: 8, par: 60, braid: 0.08 },
  { name: 'Page III · The Brass Conservatory', cols: 19, rows: 13, keys: 2, wardens: 2, gems: 9, par: 85, braid: 0.10 },
  { name: 'Page IV · Sunken Cloisters', cols: 21, rows: 15, keys: 2, wardens: 2, gems: 11, par: 110, braid: 0.12 },
  { name: 'Page V · The Warden’s Garden', cols: 21, rows: 15, keys: 2, wardens: 3, gems: 12, par: 115, braid: 0.14 },
  { name: 'Page VI · Vault of Echoes', cols: 23, rows: 17, keys: 2, wardens: 3, gems: 14, par: 140, braid: 0.16 },
  { name: 'Page VII · The Cartographer’s Regret', cols: 25, rows: 17, keys: 3, wardens: 4, gems: 15, par: 165, braid: 0.18 },
  { name: 'Page VIII · Heart of the Atlas', cols: 27, rows: 19, keys: 3, wardens: 4, gems: 18, par: 200, braid: 0.20 },
];

export const PLAYER = {
  speed: 5.6, // cells per second
  hearts: 3,
  invulnerableSeconds: 2.2,
  lanternRevealCells: 2.3, // how far the lantern inks the atlas around you
  flareRevealCells: 4.6,
  flareStunCells: 5.5,
  flareStunSeconds: 3,
  startFlares: 2,
};

export const WARDEN = {
  speed: 2.7, // cells per second, +0.16 per page
  speedPerLevel: 0.16,
  chaseCells: 7, // BFS distance at which a warden smells the lantern oil
  catchCells: 0.46,
  timePenaltySeconds: 5, // being caught costs time as well as a heart
};

export const SCORE = { gem: 50, key: 100, oil: 25, page: 500, heartKept: 100, parSecond: 10 };

/** On-screen touch pad (also clickable with the mouse), bottom of the panel. */
const PAD_CX = PANEL.x + 92;
const PAD_CY = PANEL.y + PANEL.height - 86;
const PAD = 44;
export const TOUCH_BUTTONS = [
  { id: 'up', label: '▲', x: PAD_CX - PAD / 2, y: PAD_CY - PAD - 6, width: PAD, height: PAD },
  { id: 'left', label: '◀', x: PAD_CX - PAD - 6 - PAD / 2, y: PAD_CY - PAD / 2, width: PAD, height: PAD },
  { id: 'down', label: '▼', x: PAD_CX - PAD / 2, y: PAD_CY + 6, width: PAD, height: PAD },
  { id: 'right', label: '▶', x: PAD_CX + 6 + PAD / 2, y: PAD_CY - PAD / 2, width: PAD, height: PAD },
  { id: 'flare', label: 'FLARE', x: PANEL.x + 196, y: PAD_CY - 52, width: 128, height: 46 },
  { id: 'chalk', label: 'CHALK', x: PANEL.x + 196, y: PAD_CY + 6, width: 128, height: 46 },
];

export const PALETTE = {
  backdrop: '#0a1418',
  backdropGlow: '#12303a',
  panel: '#10222b',
  panelEdge: '#2b4a56',
  parchment: '#e8d9b0',
  parchmentDim: '#b7a67e',
  ink: '#20303a',
  floorSeen: '#274b52',
  floorSeenAlt: '#22434a',
  floorUnseen: '#12242c',
  floorUnseenAlt: '#102028',
  wallSeen: '#3f7a6a',
  wallSeenTop: '#69b08e',
  wallUnseen: '#1d3a40',
  wallUnseenTop: '#274b4e',
  trail: '#e9c46a',
  exit: '#7bf1a8',
  exitDeep: '#1d7a4c',
  key: '#f2c94c',
  gem: '#5ee1e6',
  gemAlt: '#f28bb4',
  oil: '#ffb35c',
  warden: '#3a2438',
  wardenEye: '#ff5d5d',
  playerCoat: '#e76f51',
  playerHat: '#264653',
  lantern: '#ffd97a',
  text: '#f4ecd8',
  muted: '#9db8b5',
  danger: '#ff7a6b',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where campaign progress and the best score are kept (this browser only). */
export const SAVE_KEY = 'sunken-atlas.save.v1';
