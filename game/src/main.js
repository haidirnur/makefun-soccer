// Stadium Senja — boot and game loop. Reads ?shot= to stage a frozen scene
// for screenshots (start / play / goal / end); otherwise runs the live game.

import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Match, PHASES } from './match.js';
import { render } from './render.js';
import { pitchPoint } from './pitch.js';
import { PITCH } from './config.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW.W;
canvas.height = VIEW.H;

const sound = new SoundBank();
const input = new Input(canvas);
const match = new Match(sound, seed);

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM') sound.muted = !sound.muted;
  if (['Enter', 'Space'].includes(event.code)) sound.unlock();
});
canvas.addEventListener('pointerdown', () => sound.unlock());

// ---- screenshot scenes: frozen, deterministic renders of the real game ----

function stageShot(kind) {
  const centre = pitchPoint(0.5, 0.5);
  if (kind === 'start') {
    match.phase = PHASES.TITLE;
    match.clock = 180;
    match.ball.reset(centre.x, centre.y);
    return;
  }
  if (kind === 'play') {
    match.phase = PHASES.PLAY;
    match.clock = 134; // 02:14 on the clock
    match.score = { home: 1, away: 0 };
    match.half = 1;
    match.crowd = 0.55;
    // Senja building an attack down the right wing: the winger has the
    // ball, a pass is travelling to the striker, Bulan chase back.
    const home = match.teams.home.players;
    const away = match.teams.away.players;
    const spot = (fx, fy) => pitchPoint(fx, fy);
    home[0].x = pitchPoint(0.04, 0.5).x; home[0].y = pitchPoint(0.04, 0.5).y;
    home[1].x = spot(0.30, 0.22).x; home[1].y = spot(0.30, 0.22).y;
    home[2].x = spot(0.34, 0.78).x; home[2].y = spot(0.34, 0.78).y;
    home[3].x = spot(0.58, 0.30).x; home[3].y = spot(0.58, 0.30).y;
    home[4].x = spot(0.66, 0.62).x; home[4].y = spot(0.66, 0.62).y;
    away[0].x = spot(0.95, 0.5).x; away[0].y = spot(0.95, 0.5).y;
    away[1].x = spot(0.72, 0.30).x; away[1].y = spot(0.72, 0.30).y;
    away[2].x = spot(0.74, 0.74).x; away[2].y = spot(0.74, 0.74).y;
    away[3].x = spot(0.55, 0.52).x; away[3].y = spot(0.55, 0.52).y;
    away[4].x = spot(0.50, 0.70).x; away[4].y = spot(0.50, 0.70).y;
    for (const p of [...home, ...away]) p.facing = p.team === 'home' ? 0 : Math.PI;
    home[3].facing = 0.5;
    // The ball is mid-pass from the midfielder to the striker.
    const from = { x: home[3].x, y: home[3].y };
    const to = { x: home[4].x, y: home[4].y };
    match.ball.reset(from.x + (to.x - from.x) * 0.55, from.y + (to.y - from.y) * 0.55);
    match.ball.z = 6;
    match.ball.trail = [];
    for (let i = 0; i < 10; i++) {
      const f = 0.55 - i * 0.045;
      match.ball.trail.push({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, z: 6 });
    }
    match.switchToNearest();
    return;
  }
  if (kind === 'goal') {
    match.phase = PHASES.GOAL;
    match.phaseTime = 0.8;
    match.clock = 61; // 01:01 left in the second half
    match.half = 2;
    match.score = { home: 2, away: 1 };
    match.goalTeam = 'home';
    match.crowd = 1;
    match.banner = {
      text: 'GOOOL!',
      sub: 'Senja FC mencetak gol — 2 : 1',
      time: 3.2,
    };
    const centre2 = pitchPoint(0.5, 0.5);
    // Second half: Senja attack left, so the goal went into the LEFT net.
    // The scorers celebrate below the banner, clear of it; Bulan's keeper
    // stands beaten on the left line, Senja's keeper far away on the right.
    match.ball.reset(PITCH.x - 12, PITCH.y + PITCH.h / 2 - 20);
    const rnd = match.random;
    for (const p of match.teams.home.players) {
      p.x = PITCH.x + 90 + rnd() * 170;
      p.y = centre2.y + 30 + rnd() * 220;
      p.celebrate = 2.2;
    }
    const awayKeeper = match.teams.away.players[0];
    awayKeeper.x = PITCH.x + 34;
    awayKeeper.y = PITCH.y + PITCH.h / 2 + 60;
    for (const p of match.teams.away.players.slice(1)) {
      p.x = PITCH.x + PITCH.w - 380 + rnd() * 300;
      p.y = centre2.y - 200 + rnd() * 380;
    }
    return;
  }
  if (kind === 'end') {
    match.phase = PHASES.FULLTIME;
    match.clock = 0;
    match.half = 2;
    match.score = { home: 2, away: 1 };
    match.stats = { shots: { home: 9, away: 6 }, passes: { home: 41, away: 35 } };
    match.ball.reset(centre.x, centre.y);
    return;
  }
}

// ---- the loop ----

const ctx = canvas.getContext('2d');
let last = performance.now();
let frozen = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  match.update(dt, input);
  render(ctx, match, now / 1000);
  input.endFrame();
  if (!frozen) requestAnimationFrame(frame);
}

if (shot) {
  stageShot(shot);
  // One frozen frame: the screenshot shows this exact scene.
  render(ctx, match, 1.23);
  frozen = true;
  document.title = `Stadium Senja — ${shot}`;
} else {
  requestAnimationFrame(frame);
}
