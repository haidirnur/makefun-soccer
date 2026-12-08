// Stadium Senja — the brains: how the AI team and the off-ball teammates
// move, press, mark, support, dribble, pass and shoot. The player-controlled
// team uses the same support logic for its other four players.

import { GOAL, PITCH } from './config.js';
import { anchorFor, distance, nearestPlayer } from './players.js';
import { goalMouthY } from './pitch.js';

function attackDirection(match, teamKey) {
  // Home attacks right in the first half, left in the second; away mirrors.
  const homeRight = match.half === 1;
  if (teamKey === 'home') return homeRight ? 1 : -1;
  return homeRight ? -1 : 1;
}

function opponentGoalX(match, teamKey) {
  const dir = attackDirection(match, teamKey);
  return dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
}

function ownGoalX(match, teamKey) {
  const dir = attackDirection(match, teamKey);
  return dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
}

export function goalkeeperTarget(match, keeper, ball) {
  // Stand on the goal line, tracking the ball's height on the pitch, and
  // rush out when a slow ball rolls close to the box.
  const gx = ownGoalX(match, keeper.team);
  const cy = PITCH.y + PITCH.h / 2;
  // The keeper stands just inside the pitch, in front of the goal line,
  // shading toward the ball — but only a little: a keeper glued to the
  // ball's height covers the whole mouth, so the corners stay open.
  const dir = gx === PITCH.x ? 1 : -1;
  const lineX = gx + dir * 26;
  const trackY = cy + (ball.y - cy) * 0.18;
  const ballDist = Math.hypot(ball.x - gx, ball.y - cy);
  // Dive: a fast ball heading for our goal gets a lunge to its projected
  // crossing point — but the keeper guessed once when the shot was struck
  // and commits to that (imperfect) read, and only starts after a short
  // reaction beat, so a close, placed shot beats them more often than not,
  // while a long shot gives them time to get set.
  if (ball.free && ball.speed > 380 && ball.z < 40 && ball.freeTime > 0.12) {
    const towardGoal = keeper.team === 'home'
      ? (match.half === 1 ? ball.vx < 0 : ball.vx > 0)
      : (match.half === 1 ? ball.vx > 0 : ball.vx < 0);
    if (towardGoal && Math.abs(ball.vx) > 50) {
      const timeToLine = (gx - ball.x) / ball.vx;
      // Only react once the shot is close: a keeper who starts moving the
      // instant a shot is struck is never beaten from close range.
      if (timeToLine > 0 && timeToLine < 0.45) {
        const crossY = ball.y + ball.vy * timeToLine;
        const { top, bottom } = goalMouthY();
        return {
          x: lineX,
          y: Math.max(top - 10, Math.min(bottom + 10, crossY + ball.diveGuess)),
          sprint: true,
        };
      }
    }
  }
  // During the reaction beat the keeper holds their ground: no shuffling
  // toward the ball's path before they have even seen the shot.
  if (ball.free && ball.speed > 380 && ball.freeTime <= 0.12) {
    return { x: keeper.x, y: keeper.y, sprint: false };
  }
  // Only rush out for a slow ball rolling close to the box — a keeper who
  // charges at every shot is never beaten.
  if (ball.free && ball.speed < 320 && ballDist < 200 && Math.abs(ball.x - gx) < 260) {
    return { x: ball.x, y: ball.y, sprint: false }; // smother the loose ball
  }
  return { x: lineX, y: trackY, sprint: false };
}

function supportTarget(match, player, ball) {
  // Off-ball teammates hold a shifted formation: the anchor slides toward
  // the ball, and the two nearest outfielders push up as passing options.
  const anchor = anchorFor(player, match.half);
  const dir = attackDirection(match, player.team);
  const ballPull = 0.28;
  const tx = anchor.x + (ball.x - anchor.x) * ballPull;
  const ty = anchor.y + (ball.y - anchor.y) * ballPull;
  // Forwards stay high when their team has the ball.
  const hasBall = ball.owner && ball.owner.team === player.team;
  const push = hasBall && player.role === 'FW' ? 90 * dir : 0;
  const pushMid = hasBall && player.role === 'MF' ? 45 * dir : 0;
  return { x: tx + push + pushMid, y: ty };
}

function pressTarget(match, player, ball) {
  // Defenders chase the carrier; the second-nearest cuts the passing lane
  // to the carrier's likeliest receiver instead of piling in.
  const carrier = ball.owner;
  if (!carrier) return { x: ball.x, y: ball.y, sprint: true };
  const dx = carrier.x - player.x;
  const dy = carrier.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: carrier.x - (dx / d) * 6, y: carrier.y - (dy / d) * 6, sprint: true };
}

// Pick the best pass target: the teammate most open in the direction the
// carrier is facing, weighted by how free they are.
export function choosePassTarget(match, carrier) {
  const mates = match.teams[carrier.team].players.filter((p) => p !== carrier && p.role !== 'GK');
  const foes = match.teams[carrier.team === 'home' ? 'away' : 'home'].players;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40 || dist > 620) continue;
    // Prefer forward passes and passes toward open space.
    const dir = attackDirection(match, carrier.team);
    const forward = (dx * dir) / dist;
    let nearestFoe = Infinity;
    for (const foe of foes) nearestFoe = Math.min(nearestFoe, distance(foe, mate));
    const score = forward * 60 + Math.min(nearestFoe, 220) * 0.45 - dist * 0.08;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function aiDecide(match, player, dt) {
  const ball = match.ball;
  const myTeam = match.teams[player.team];
  const foeTeam = match.teams[player.team === 'home' ? 'away' : 'home'];
  const dir = attackDirection(match, player.team);
  const gx = opponentGoalX(match, player.team);

  // Goalkeeper: hold the line, smother loose balls — and distribute when
  // the ball ends up in the keeper's hands. A keeper covers ground more
  // slowly than an outfielder, so a placed shot can beat them.
  if (player.role === 'GK') {
    if (ball.owner === player) {
      const target = choosePassTarget(match, player);
      if (target && player.passCooldown <= 0) {
        return { move: { x: 0, y: 0 }, sprint: false, action: { type: 'pass', target } };
      }
      // No pass on yet: walk the ball out toward the edge of the box.
      const dir = attackDirection(match, player.team);
      return { move: { x: dir * 0.6, y: 0 }, sprint: false, action: null };
    }
    const t = goalkeeperTarget(match, player, ball);
    const m = toward(player, t.x, t.y);
    // A dive is a full-speed lunge toward the keeper's (imperfect) read of
    // the shot: the guess, not the pace, is what lets a placed shot in.
    // Holding the line is a slower shuffle.
    if (t.sprint) return { move: m, sprint: true, action: null };
    return { move: { x: m.x * 0.75, y: m.y * 0.75 }, sprint: false, action: null };
  }

  // I have the ball: dribble upfield, pass when pressed, shoot in range.
  if (ball.owner === player) {
    const goalDist = Math.hypot(gx - player.x, (PITCH.y + PITCH.h / 2) - player.y);
    const nearestFoe = nearestPlayer(foeTeam.players, player.x, player.y);
    const pressed = nearestFoe.dist < 55;
    if (goalDist < 300 && !pressed && player.shootCooldown <= 0) {
      return { move: { x: 0, y: 0 }, sprint: false, action: { type: 'shoot' } };
    }
    if (pressed && player.stealCooldown <= 0 && player.passCooldown <= 0) {
      const target = choosePassTarget(match, player);
      if (target) return { move: { x: 0, y: 0 }, sprint: false, action: { type: 'pass', target } };
    }
    // Dribble toward the goal, steering around the nearest defender.
    // A dribbler never outruns a sprinting presser: sprint only in space.
    let mx = dir;
    let my = ((PITCH.y + PITCH.h / 2) - player.y) / (PITCH.h / 2) * 0.5;
    if (nearestFoe.player && nearestFoe.dist < 90) {
      const away = Math.atan2(player.y - nearestFoe.player.y, player.x - nearestFoe.player.x);
      mx += Math.cos(away) * 0.7;
      my += Math.sin(away) * 0.7;
    }
    const inSpace = !nearestFoe.player || nearestFoe.dist > 130;
    return { move: normalise(mx, my), sprint: inSpace && goalDist > 380, action: null };
  }

  // My team has the ball: support the carrier.
  if (ball.owner && ball.owner.team === player.team) {
    const t = supportTarget(match, player, ball);
    return { move: toward(player, t.x, t.y, 26), sprint: false, action: null };
  }

  // Loose ball: the nearest outfielder goes for it, the rest hold shape.
  // The chaser runs to where the ball will be, not where it is now.
  if (ball.free) {
    const { player: closest, dist } = nearestPlayer(
      myTeam.players.filter((p) => p.role !== 'GK'),
      ball.x,
      ball.y,
    );
    if (closest === player) {
      const lead = Math.min(0.6, dist / 335);
      const ix = ball.x + ball.vx * lead;
      const iy = ball.y + ball.vy * lead;
      return { move: toward(player, ix, iy), sprint: true, action: null };
    }
    const t = supportTarget(match, player, ball);
    return { move: toward(player, t.x, t.y, 30), sprint: false, action: null };
  }

  // Defending: the two nearest press, the rest mark space behind them.
  const foes = foeTeam.players;
  const sorted = [...myTeam.players]
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a, ball.owner) - distance(b, ball.owner));
  const pressers = sorted.slice(0, 2);
  if (pressers.includes(player)) {
    const t = pressTarget(match, player, ball);
    return { move: toward(player, t.x, t.y), sprint: true, action: null };
  }
  // Drop toward our own goal, between the ball and the net.
  const ownX = ownGoalX(match, player.team);
  const gx2 = ownX;
  const anchor = anchorFor(player, match.half);
  const t = {
    x: anchor.x * 0.55 + ball.x * 0.2 + gx2 * 0.25,
    y: anchor.y * 0.7 + ball.y * 0.3,
  };
  return { move: toward(player, t.x, t.y, 22), sprint: false, action: null };
}

function toward(player, x, y, dead = 6) {
  const dx = x - player.x;
  const dy = y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < dead) return { x: 0, y: 0 };
  return normalise(dx, dy);
}

function normalise(x, y) {
  const d = Math.hypot(x, y) || 1;
  return { x: x / d, y: y / d };
}

// The goal a team attacks, for rendering and for shot direction.
export { attackDirection, opponentGoalX, ownGoalX };
