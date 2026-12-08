// Stadium Senja — shared constants: pitch geometry, teams, match rules.
// All distances are in canvas pixels; the view is a fixed 1280x800 stage.

export const VIEW = { W: 1280, H: 800 };

// The pitch rectangle on the canvas. The crowd stands sit around it.
export const PITCH = { x: 64, y: 118, w: 1152, h: 596 };

// Goal mouth: centred on the pitch's left/right edges.
export const GOAL = { half: 82, depth: 30, barHeight: 30 };

export const MATCH_SECONDS = 180; // a full match lasts 3:00 of play
export const HALF_SECONDS = MATCH_SECONDS / 2;
export const TEAM_SIZE = 5; // 1 goalkeeper + 4 outfield players a side

export const TEAMS = {
  home: {
    key: 'home',
    short: 'SENJA',
    full: 'Senja FC',
    color: '#f59e0b', // amber kit
    dark: '#92400e',
    trim: '#fffbeb',
    number: '#7c2d12',
  },
  away: {
    key: 'away',
    short: 'BULAN',
    full: 'Bulan FC',
    color: '#0ea5e9', // sky kit
    dark: '#0c4a6e',
    trim: '#f0f9ff',
    number: '#082f49',
  },
};

export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;

export const SPEEDS = {
  walk: 235, // px per second
  sprint: 335,
  dribble: 215,
};

export const STAMINA = {
  max: 100,
  drainPerSecond: 24, // while sprinting
  regenPerSecond: 14, // while not sprinting
  tiredBelow: 25, // below this the player visibly slows
};

export const BALL = {
  friction: 0.62, // exponential damping per second on the ground
  passSpeed: 560,
  shotSpeed: 780,
  maxSpeed: 900,
  gravity: 1500, // px/s^2 pulling the ball's height back down
};

// Formation anchors, as fractions of the pitch (0..1 across, 0..1 down),
// for the team attacking to the right. The away team mirrors them.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.24 },
  { role: 'DF', x: 0.24, y: 0.76 },
  { role: 'MF', x: 0.46, y: 0.38 },
  { role: 'FW', x: 0.62, y: 0.55 },
];

export const PLAYER_NAMES = {
  home: ['Arka', 'Bimo', 'Cakra', 'Damar', 'Elang'],
  away: ['Fajar', 'Gilang', 'Hendra', 'Irfan', 'Joko'],
};
