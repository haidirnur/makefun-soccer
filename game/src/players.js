// Stadium Senja — the players: team creation from the formation, movement
// with sprint stamina, and the kit rendering (shirt, number, direction).

import {
  FORMATION,
  PITCH,
  PLAYER_NAMES,
  PLAYER_RADIUS,
  SPEEDS,
  STAMINA,
  TEAMS,
} from './config.js';
import { pitchPoint } from './pitch.js';

export function createTeams() {
  const teams = {};
  for (const key of ['home', 'away']) {
    const team = TEAMS[key];
    const players = FORMATION.map((slot, i) => {
      const anchor = pitchPoint(
        key === 'home' ? slot.x : 1 - slot.x,
        slot.y,
      );
      return {
        id: `${key}-${i}`,
        team: key,
        name: PLAYER_NAMES[key][i],
        number: i + 1,
        role: slot.role,
        x: anchor.x,
        y: anchor.y,
        anchorX: anchor.x,
        anchorY: anchor.y,
        vx: 0,
        vy: 0,
        facing: key === 'home' ? 0 : Math.PI,
        stamina: STAMINA.max,
        sprinting: false,
        controlled: false,
        pressCooldown: 0,
        stealCooldown: 0,
        shootCooldown: 0,
        passCooldown: 0,
        celebrate: 0, // counts down while the player jumps after a goal
      };
    });
    teams[key] = { ...team, players };
  }
  return teams;
}

// Move a player toward a direction at walk or sprint speed. Stamina drains
// while sprinting and refills while walking; a tired player slows down.
export function movePlayer(player, dx, dy, dt, wantSprint) {
  // A unit vector runs at full speed; a shorter one runs slower in
  // proportion (the goalkeeper's decisions use this to move deliberately).
  const mag = Math.hypot(dx, dy);
  const moving = mag > 0;
  if (moving) {
    dx /= mag;
    dy /= mag;
    player.facing = Math.atan2(dy, dx);
  }
  const tired = player.stamina < STAMINA.tiredBelow;
  const canSprint = wantSprint && player.stamina > 1 && moving;
  player.sprinting = canSprint;
  let speed = canSprint ? SPEEDS.sprint : SPEEDS.walk;
  if (tired) speed *= 0.72;
  // A short move vector means a slower run (see the note above).
  if (moving) speed *= Math.min(1, mag);
  player.stamina += (canSprint ? -STAMINA.drainPerSecond : STAMINA.regenPerSecond) * dt;
  player.stamina = Math.max(0, Math.min(STAMINA.max, player.stamina));
  player.vx = dx * speed;
  player.vy = dy * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Keep everyone on the pitch (goalkeepers may step a little behind the
  // line into their own box, never into the net).
  const m = PLAYER_RADIUS;
  player.x = Math.max(PITCH.x - 8 + m, Math.min(PITCH.x + PITCH.w + 8 - m, player.x));
  player.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, player.y));
  if (player.pressCooldown > 0) player.pressCooldown -= dt;
  if (player.stealCooldown > 0) player.stealCooldown -= dt;
  if (player.shootCooldown > 0) player.shootCooldown -= dt;
  if (player.passCooldown > 0) player.passCooldown -= dt;
  if (player.celebrate > 0) player.celebrate -= dt;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// A player's formation anchor for the current half: the teams swap ends
// at half-time, so in the second half every anchor mirrors across the
// pitch. Without this, a second-half kickoff would strand both teams
// deep in the half they attack.
export function anchorFor(player, half) {
  if (half === 1) return { x: player.anchorX, y: player.anchorY };
  return { x: PITCH.x + PITCH.w - (player.anchorX - PITCH.x), y: player.anchorY };
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

export function drawPlayer(ctx, player, team) {
  const bob = player.celebrate > 0 ? Math.abs(Math.sin(player.celebrate * 9)) * 10 : 0;
  const x = player.x;
  const y = player.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 8, PLAYER_RADIUS * 0.9, PLAYER_RADIUS * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: kit-coloured disc with a darker ring, white trim.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.controlled ? '#fefce8' : team.dark;
  ctx.lineWidth = player.controlled ? 3.5 : 2;
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = team.number;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 0.5);
  // Facing tick: a small nose so direction reads at a glance.
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(
    x + Math.cos(player.facing) * (PLAYER_RADIUS - 2),
    y + Math.sin(player.facing) * (PLAYER_RADIUS - 2),
    3,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // Controlled player: a bright ring and a name tag.
  if (player.controlled) {
    ctx.strokeStyle = 'rgba(254,252,232,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = player.name;
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(x - w / 2, y - PLAYER_RADIUS - 24, w, 16);
    ctx.fillStyle = '#fefce8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, x, y - PLAYER_RADIUS - 15.5);
  }
  // Tired player: a small stamina bar under the boots.
  if (player.stamina < STAMINA.tiredBelow) {
    const w = 26;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - w / 2, player.y + PLAYER_RADIUS + 4, w, 4);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(player.x - w / 2, player.y + PLAYER_RADIUS + 4, w * (player.stamina / STAMINA.max), 4);
  }
}
