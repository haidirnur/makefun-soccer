// Stadium Senja — the match: state machine, clock, score, kickoffs, goals,
// restarts, player switching, passing, shooting, tackling and the crowd.

import {
  BALL,
  GOAL,
  HALF_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { Ball } from './ball.js';
import { anchorFor, createTeams, distance, movePlayer, nearestPlayer } from './players.js';
import { aiDecide, attackDirection, choosePassTarget, opponentGoalX } from './ai.js';
import { goalMouthY, inGoalMouth, pitchPoint } from './pitch.js';
import { mulberry32 } from './random.js';

export const PHASES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  RESTART: 'restart', // short dead-ball pause before a throw-in / corner / goal kick
};

export class Match {
  constructor(sound, seed) {
    this.sound = sound;
    this.random = mulberry32(seed ?? ((Math.random() * 1e9) | 0));
    this.teams = createTeams();
    this.ball = new Ball();
    this.phase = PHASES.TITLE;
    this.phaseTime = 0;
    this.clock = MATCH_SECONDS; // counts down
    this.half = 1;
    this.score = { home: 0, away: 0 };
    this.controlled = null; // the Senja player the human drives
    this.goalScorer = null;
    this.goalTeam = null;
    this.banner = null; // { text, sub, time }
    this.crowd = 0.25; // excitement 0..1, drives the crowd bed + the stands
    this.shake = 0; // camera shake, px
    this.kickoffTeam = 'home';
    this.restartInfo = null; // { kind, team, x, y }
    this.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
    this.switchToNearest();
  }

  get clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  get halfLabel() {
    return this.half === 1 ? 'BABAK 1' : 'BABAK 2';
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.half = 1;
    this.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
    this.kickoffTeam = 'home';
    this.kickoff();
  }

  kickoff() {
    // Reset everyone to formation around the centre spot.
    const centre = pitchPoint(0.5, 0.5);
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key].players) {
        const anchor = anchorFor(p, this.half);
        p.x = anchor.x;
        p.y = anchor.y;
        p.vx = 0;
        p.vy = 0;
        p.stamina = 100;
        p.celebrate = 0;
      }
    }
    this.ball.reset(centre.x, centre.y);
    const kickers = this.teams[this.kickoffTeam].players;
    const fw = kickers.find((p) => p.role === 'FW');
    this.ball.owner = fw;
    const dir = attackDirection(this, this.kickoffTeam);
    fw.x = centre.x - 24 * dir;
    fw.y = centre.y + 6;
    fw.facing = dir === 1 ? 0 : Math.PI;
    this.phase = PHASES.COUNTDOWN;
    this.phaseTime = 0;
    this.banner = null;
    this.switchToNearest();
  }

  // The human drives an outfielder, never the goalkeeper: if the ball ends
  // up with the keeper, control passes to the nearest outfielder instead,
  // so the keeper stays on the goal line where they belong.
  setControlled(player) {
    let next = player;
    if (!next || next.role === 'GK') {
      const outfield = this.teams.home.players.filter((p) => p.role !== 'GK');
      next = nearestPlayer(outfield, this.ball.x, this.ball.y).player;
    }
    if (this.controlled) this.controlled.controlled = false;
    this.controlled = next;
    if (next) next.controlled = true;
  }

  switchToNearest() {
    // The human drives the Senja outfielder nearest the ball (never the GK).
    const outfield = this.teams.home.players.filter((p) => p.role !== 'GK');
    const { player } = nearestPlayer(outfield, this.ball.x, this.ball.y);
    this.setControlled(player);
  }

  // ---- actions the human or the AI can take with the ball ----

  passBall(carrier, target) {
    if (!target) return;
    const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
    // Lead the receiver: aim where they will be, not where they stand.
    const dist = distance(carrier, target);
    const lead = Math.min(0.35, dist / BALL.passSpeed);
    const aimX = target.x + target.vx * lead;
    const aimY = target.y + target.vy * lead;
    const a2 = Math.atan2(aimY - carrier.y, aimX - carrier.x);
    this.ball.kick(a2, BALL.passSpeed, 0, carrier);
    this.ball.lastTouch = carrier.team;
    this.stats.passes[carrier.team] += 1;
    target.passCooldown = 2.0; // the receiver dribbles before passing on
    this.sound.kick(0.4);
    // Control follows the pass (to an outfielder, never the keeper).
    if (carrier.team === 'home') this.setControlled(target);
    void angle;
  }

  humanPass() {
    const carrier = this.ball.owner;
    if (!carrier || carrier.team !== 'home') return;
    const target = choosePassTarget(this, carrier);
    if (target) this.passBall(carrier, target);
  }

  shootBall(shooter, tx, ty) {
    const angle = Math.atan2(ty - shooter.y, tx - shooter.x);
    const dist = Math.hypot(tx - shooter.x, ty - shooter.y);
    const power = Math.min(1, 0.55 + dist / 900);
    const speed = BALL.shotSpeed * (0.75 + power * 0.35);
    // Shots rise a little but stay under the crossbar at the goal line.
    this.ball.kick(angle, speed, 120 + power * 90, shooter);
    this.ball.lastTouch = shooter.team;
    this.stats.shots[shooter.team] += 1;
    shooter.shootCooldown = 2.5; // no machine-gun shooting after a shot
    this.sound.kick(1);
    this.crowd = Math.min(1, this.crowd + 0.25);
  }

  humanShoot(tx, ty) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.team !== 'home') return;
    this.shootBall(carrier, tx, ty);
  }

  aiShoot(shooter) {
    const gx = opponentGoalX(this, shooter.team);
    const { top, bottom } = goalMouthY();
    const cy = PITCH.y + PITCH.h / 2;
    // Aim inside the mouth, away from the goalkeeper — but not every shot
    // is on target: about a third sail wide of the post.
    const keeper = this.teams[shooter.team === 'home' ? 'away' : 'home'].players[0];
    const aimY = keeper.y > cy ? top + 26 : bottom - 26;
    const jitter = (this.random() - 0.5) * 70;
    const wide = this.random() < 0.3;
    const miss = wide ? (aimY < cy ? -42 : 42) : 0;
    this.shootBall(shooter, gx, aimY + jitter + miss);
  }

  // ---- goals, restarts, halves ----

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.goalTeam = scoringTeam;
    this.goalScorer = this.ball.lastTouch === scoringTeam ? this.ball.owner : null;
    this.phase = PHASES.GOAL;
    this.phaseTime = 0;
    this.crowd = 1;
    this.shake = 10;
    this.sound.cheer();
    this.sound.whistle(1);
    // The scorers jump; the crowd will too.
    for (const p of this.teams[scoringTeam].players) p.celebrate = 2.6;
    this.banner = {
      text: 'GOOOL!',
      sub: `${TEAMS[scoringTeam].full} mencetak gol — ${this.score.home} : ${this.score.away}`,
      time: 3.2,
    };
  }

  startRestart(kind, team, x, y) {
    this.phase = PHASES.RESTART;
    this.phaseTime = 0;
    this.restartInfo = { kind, team, x, y };
    this.banner = {
      text: kind,
      sub: `${TEAMS[team].full} menguasai bola`,
      time: 1.4,
    };
    this.ball.reset(x, y);
  }

  checkOutOfBounds() {
    const b = this.ball;
    if (b.owner) return; // a dribbled ball never leaves the pitch
    const { x, y, w, h } = PITCH;
    // Goals first: the ball crossed a line inside the mouth, under the bar.
    const crossed = b.crossedGoalLine();
    if (crossed) {
      const scoring = crossed === 'left' ? 'away' : 'home';
      // In the second half the teams swapped ends, so map by attack direction.
      const homeAttacksRight = this.half === 1;
      const homeScored = homeAttacksRight ? crossed === 'right' : crossed === 'left';
      this.onGoal(homeScored ? 'home' : 'away');
      void scoring;
      return;
    }
    // Touchline: throw-in to the team that did not touch it last.
    if (b.y <= y + 2 || b.y >= y + h - 2) {
      const taker = b.lastTouch === 'home' ? 'away' : 'home';
      const px = Math.max(x + 40, Math.min(x + w - 40, b.x));
      const py = b.y <= y + 2 ? y + 14 : y + h - 14;
      this.startRestart('LEMPARAN KE DALAM', taker, px, py);
      return;
    }
    // Goal line outside the mouth: corner or goal kick. A ball inside the
    // mouth, under the bar, is still live — it is a goal, not out of play.
    const inMouthUnderBar = inGoalMouth(b.y) && b.z < GOAL.barHeight;
    if (!inMouthUnderBar && (b.x <= x + 2 || b.x >= x + w - 2)) {
      const last = b.lastTouch;
      const left = b.x <= x + 2;
      // The team defending the side the ball left gets the goal kick when
      // the attackers touched it last; otherwise it is a corner.
      const homeDefendsLeft = this.half === 1;
      const defendingLeft = homeDefendsLeft ? 'home' : 'away';
      const defending = left ? defendingLeft : (defendingLeft === 'home' ? 'away' : 'home');
      if (last === defending) {
        // The defender touched it last: corner for the attackers.
        const taker = defending === 'home' ? 'away' : 'home';
        const cx = left ? x + 18 : x + w - 18;
        const cy = b.y < PITCH.y + PITCH.h / 2 ? y + 18 : y + h - 18;
        this.startRestart('TENDANGAN SUDUT', taker, cx, cy);
      } else {
        const gx = left ? x + 150 : x + w - 150;
        this.startRestart('TENDANGAN GAWANG', defending, gx, PITCH.y + PITCH.h / 2);
      }
    }
  }

  resumeFromRestart() {
    const info = this.restartInfo;
    if (!info) return;
    const team = this.teams[info.team];
    const taker = nearestPlayer(
      team.players.filter((p) => p.role !== 'GK'),
      info.x,
      info.y,
    ).player;
    taker.x = info.x;
    taker.y = info.y;
    this.ball.owner = taker;
    this.ball.lastTouch = info.team;
    if (info.team === 'home') this.setControlled(taker);
    this.restartInfo = null;
    this.banner = null;
    this.phase = PHASES.PLAY;
    this.phaseTime = 0;
  }

  endHalf() {
    if (this.half === 1) {
      this.half = 2;
      this.phase = PHASES.HALFTIME;
      this.phaseTime = 0;
      this.clock = HALF_SECONDS;
      this.kickoffTeam = 'away';
      this.banner = { text: 'BABAK PERTAMA SELESAI', sub: 'Senja FC bertukar sisi — babak kedua segera dimulai', time: 3.5 };
      this.sound.whistle(2);
    } else {
      this.phase = PHASES.FULLTIME;
      this.phaseTime = 0;
      this.banner = null;
      this.sound.whistle(3);
    }
  }

  // ---- per-frame update ----

  update(dt, input) {
    this.phaseTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.banner && this.banner.time > 0) this.banner.time -= dt;
    // The crowd calms down slowly between excitements.
    this.crowd = Math.max(0.12, this.crowd - dt * 0.05);
    this.sound.setCrowd(this.phase === PHASES.PLAY ? 0.25 + this.crowd * 0.55 : 0.2);

    switch (this.phase) {
      case PHASES.TITLE:
        this.idleUpdate(dt);
        if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouse.clicked) {
          this.sound.unlock();
          this.startMatch();
        }
        break;
      case PHASES.COUNTDOWN:
        this.idleUpdate(dt);
        if (this.phaseTime > 1.1) {
          this.phase = PHASES.PLAY;
          this.phaseTime = 0;
          this.sound.whistle(1);
          // The kickoff pass goes safely back to a defender, not into the
          // press — a team that loses the ball from its own kickoff
          // concedes within seconds.
          const fw = this.ball.owner;
          if (fw) {
            const dir = attackDirection(this, fw.team);
            const mates = this.teams[fw.team].players.filter(
              (p) => p !== fw && p.role !== 'GK',
            );
            mates.sort((a, b) => (a.x - fw.x) * dir - (b.x - fw.x) * dir);
            const back = mates[0];
            if (back) this.passBall(fw, back);
          }
        }
        break;
      case PHASES.PLAY:
        this.clock -= dt;
        if (this.clock <= 0) {
          this.clock = 0;
          this.endHalf();
          break;
        }
        this.playUpdate(dt, input);
        break;
      case PHASES.GOAL:
        this.idleUpdate(dt);
        if (this.phaseTime > 3.4) {
          this.kickoffTeam = this.goalTeam === 'home' ? 'away' : 'home';
          this.kickoff();
        }
        break;
      case PHASES.HALFTIME:
        this.idleUpdate(dt);
        if (this.phaseTime > 3.8) this.kickoff();
        break;
      case PHASES.RESTART:
        this.idleUpdate(dt);
        if (this.phaseTime > 1.5) this.resumeFromRestart();
        break;
      case PHASES.FULLTIME:
        this.idleUpdate(dt);
        if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.mouse.clicked) {
          this.startMatch();
        }
        break;
    }
  }

  // Players drift back to their spots while play is paused; the ball rests.
  idleUpdate(dt) {
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key].players) {
        const anchor = anchorFor(p, this.half);
        const dx = anchor.x - p.x;
        const dy = anchor.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 8) movePlayer(p, dx / d, dy / d, dt, false);
      }
    }
    this.ball.update(dt);
  }

  playUpdate(dt, input) {
    // Human input: move the controlled player, pass, shoot, sprint.
    const ctrl = this.controlled;
    if (ctrl && this.ball.owner === ctrl) {
      const mv = input.moveVector();
      const sprint = input.sprinting;
      movePlayer(ctrl, mv.x, mv.y, dt, sprint);
      if (input.wasPressed('Space') || input.wasPressed('KeyX')) this.humanPass();
      if (input.wasPressed('KeyJ')) this.aiShoot(ctrl);
      if (input.mouse.clicked) this.humanShoot(input.mouse.clickX, input.mouse.clickY);
    } else if (ctrl) {
      const mv = input.moveVector();
      movePlayer(ctrl, mv.x, mv.y, dt, input.sprinting);
      // Pressing tackle: bump the carrier to win a loose ball. A tackle can
      // miss — a failed lunge leaves the tackler flat-footed for a second.
      if (this.ball.owner && this.ball.owner.team === 'away') {
        const carrier = this.ball.owner;
        if (distance(ctrl, carrier) < PLAYER_RADIUS + 8 && ctrl.pressCooldown <= 0) {
          ctrl.pressCooldown = 1.0;
          if (this.random() < 0.65) {
            carrier.stealCooldown = 0.4;
            // A clean tackle pops the ball loose toward the tackler's team.
            this.ball.owner = null;
            const angle = Math.atan2(ctrl.y - carrier.y, ctrl.x - carrier.x);
            this.ball.kick(angle, 260, 40, ctrl);
            this.ball.lastTouch = 'home';
            this.sound.kick(0.5);
          }
        }
      }
      // Auto-switch to the outfielder nearest the ball when defending.
      if (this.ball.owner && this.ball.owner.team === 'away') {
        const outfield = this.teams.home.players.filter((p) => p.role !== 'GK');
        const { player } = nearestPlayer(outfield, this.ball.x, this.ball.y);
        if (player && player !== ctrl && distance(player, this.ball) < distance(ctrl, this.ball) - 60) {
          ctrl.controlled = false;
          this.controlled = player;
          player.controlled = true;
        }
      }
    }

    // AI for everyone else.
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key].players) {
        if (p === this.controlled) continue;
        const decision = aiDecide(this, p, dt);
        movePlayer(p, decision.move.x, decision.move.y, dt, decision.sprint);
        if (decision.action) {
          if (decision.action.type === 'pass') this.passBall(p, decision.action.target);
          if (decision.action.type === 'shoot') this.aiShoot(p);
        }
      }
    }

    // AI tackles: a defender closing on the carrier can win the ball, the
    // same as the human's tackle, with the same miss chance.
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key].players) {
        if (p === this.controlled || p.role === 'GK') continue;
        const carrier = this.ball.owner;
        if (carrier && carrier.team !== p.team && p.pressCooldown <= 0) {
          if (distance(p, carrier) < PLAYER_RADIUS + 10) {
            p.pressCooldown = 1.0;
            if (this.random() < 0.6) {
              carrier.stealCooldown = 0.4;
              this.ball.owner = null;
              const angle = Math.atan2(p.y - carrier.y, p.x - carrier.x);
              this.ball.kick(angle, 260, 40, p);
              this.ball.lastTouch = p.team;
              this.sound.kick(0.5);
            }
          }
        }
      }
    }

    // Ball pickup: a loose ball close to a player at ground level is theirs.
    // The kicker may not catch their own kick back for a beat; anyone else
    // may take it at once, so a goalkeeper can still make a save.
    if (this.ball.free && this.ball.z < 26) {
      let best = null;
      let bestD = 26;
      for (const key of ['home', 'away']) {
        for (const p of this.teams[key].players) {
          if (p.stealCooldown > 0) continue;
          if (p === this.ball.noPickupPlayer && this.ball.pickupCooldown > 0) continue;
          const d = distance(p, this.ball);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
      }
      if (best) {
        this.ball.owner = best;
        this.ball.lastTouch = best.team;
        best.passCooldown = Math.max(best.passCooldown, 1.2);
        if (best.team === 'home') this.setControlled(best);
      }
    }

    this.ball.update(dt);
    this.checkOutOfBounds();
  }
}
