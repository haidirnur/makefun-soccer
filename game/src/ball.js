// Stadium Senja — the ball: ground physics, height (shots rise and fall),
// spin-free bounce off the pitch edges, a motion trail, and the shadow.

import { BALL, BALL_RADIUS, GOAL, PITCH } from './config.js';
import { goalMouthY, inGoalMouth } from './pitch.js';

export class Ball {
  constructor() {
    this.reset(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0; // height above the ground, px
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // player currently dribbling it, or null when loose
    this.lastTouch = null; // 'home' | 'away' | null
    this.pickupCooldown = 0; // after a kick, the kicker may not grab it back
    this.noPickupPlayer = null; // the player who just kicked it
    this.freeTime = 0; // how long the ball has been loose (keeper reaction)
    this.diveGuess = 0; // the keeper's (fixed, imperfect) read of this shot
    this.trail = [];
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get free() {
    return this.owner === null;
  }

  kick(angle, speed, lift, kicker) {
    this.owner = null;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.vz = lift || 0;
    this.freeTime = 0; // the flight starts now
    // The keeper reads this shot once and commits to the guess — re-rolling
    // it every frame would average out to the true crossing point.
    this.diveGuess = (Math.random() - 0.5) * 96;
    // A kicked ball flies free for a beat: the kicker must not catch it
    // back in the same frame — but anyone else may, so a keeper can save.
    this.pickupCooldown = 0.4;
    this.noPickupPlayer = kicker || null;
  }

  update(dt) {
    if (this.pickupCooldown > 0) this.pickupCooldown -= dt;
    if (this.owner) this.freeTime = 0;
    else this.freeTime += dt;
    if (this.owner) {
      // Dribbled ball: glued a step ahead of its owner, kept on the pitch
      // so a restart taker facing the line never pokes it out of play.
      const o = this.owner;
      const angle = o.facing ?? 0;
      const lead = 20;
      this.x = Math.max(PITCH.x + 4, Math.min(PITCH.x + PITCH.w - 4, o.x + Math.cos(angle) * lead));
      this.y = Math.max(PITCH.y + 4, Math.min(PITCH.y + PITCH.h - 4, o.y + Math.sin(angle) * lead));
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.pushTrail();
      return;
    }

    const damp = Math.exp(-BALL.friction * dt);
    this.vx *= damp;
    this.vy *= damp;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls it back to the ground.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= BALL.gravity * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
      }
    }
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.bounceOffWalls();
    this.pushTrail();
  }

  pushTrail() {
    this.trail.unshift({ x: this.x, y: this.y - this.z, z: this.z });
    if (this.trail.length > 14) this.trail.pop();
  }

  // The ball is free to leave the pitch: the match calls it out (throw-in,
  // corner, goal kick). Only a ball inside a goal mouth is caught by the net.
  bounceOffWalls() {
    const { x, w } = PITCH;
    const r = BALL_RADIUS;
    if (inGoalMouth(this.y) && this.z < GOAL.barHeight) {
      if (this.x < x - GOAL.depth + 6) {
        this.x = x - GOAL.depth + 6;
        this.vx = 0;
        this.vy *= 0.4;
      }
      if (this.x > x + w + GOAL.depth - 6) {
        this.x = x + w + GOAL.depth - 6;
        this.vx = 0;
        this.vy *= 0.4;
      }
    }
    void r;
  }

  // True when the ball has fully crossed a goal line inside the mouth.
  crossedGoalLine() {
    const { x, w } = PITCH;
    const { top, bottom } = goalMouthY();
    if (this.y <= top || this.y >= bottom) return null;
    if (this.z >= GOAL.barHeight) return null; // over the bar: no goal
    if (this.x < x - 2) return 'left';
    if (this.x > x + w + 2) return 'right';
    return null;
  }

  draw(ctx) {
    // Motion trail: fading white ghosts behind a fast ball.
    const n = this.trail.length;
    for (let i = n - 1; i >= 1; i--) {
      const t = this.trail[i];
      const alpha = (1 - i / n) * 0.25;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL_RADIUS * (1 - (i / n) * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the ground, shrinking as the ball rises.
    const shadowScale = Math.max(0.35, 1 - this.z / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, BALL_RADIUS * shadowScale, (BALL_RADIUS * 0.45) * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself: white with dark patches, drawn above its shadow.
    const bx = this.x;
    const by = this.y - this.z;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(bx - 2.5, by - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 3.5, by + 3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 2, by - 4.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}
