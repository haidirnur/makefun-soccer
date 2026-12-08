// Stadium Senja — everything the eye sees: the stands and crowd, the pitch,
// the players and ball in depth order, the scoreboard, the banners and the
// title / half-time / full-time screens.

import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { drawPitch, goalMouthY } from './pitch.js';
import { drawPlayer } from './players.js';
import { PHASES } from './match.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];

export function drawCrowd(ctx, match, time) {
  // Four stands around the pitch, packed with dots that jump when excited.
  const { x, y, w, h } = PITCH;
  const excite = match.crowd;
  const jump = (cx, cy, seed) => {
    const phase = time * 6 + seed * 1.7;
    const bounce = excite > 0.55 ? Math.abs(Math.sin(phase)) * 9 * excite : Math.sin(phase) * 1.2;
    return cy - bounce;
  };
  let seed = 0;
  const dot = (cx, cy) => {
    seed += 1;
    ctx.fillStyle = CROWD_COLORS[seed % CROWD_COLORS.length];
    ctx.beginPath();
    ctx.arc(cx, jump(cx, cy, seed), 3.2, 0, Math.PI * 2);
    ctx.fill();
  };
  // Top and bottom stands.
  for (let cx = x - 20; cx < x + w + 20; cx += 13) {
    dot(cx, y - 26);
    dot(cx, y - 44);
    dot(cx, y + h + 26);
    dot(cx, y + h + 44);
  }
  // Left and right stands.
  for (let cy = y; cy < y + h; cy += 13) {
    dot(x - 26, cy);
    dot(x - 44, cy);
    dot(x + w + 26, cy);
    dot(x + w + 44, cy);
  }
  // Header title over the dusk sky (the sky itself is painted by render.js).
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ STADION SENJA ★', VIEW.W / 2, 20);
  ctx.fillStyle = 'rgba(245,158,11,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('sore di tepi kota — lima lawan lima di bawah lampu sorot', VIEW.W / 2, 38);
}

export function drawScoreboard(ctx, match) {
  const cx = VIEW.W / 2;
  const top = 56;
  const w = 460;
  const h = 52;
  ctx.fillStyle = 'rgba(2, 20, 34, 0.92)';
  roundRect(ctx, cx - w / 2, top, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,158,11,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home name + score + away name.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText('SENJA', cx - 150, top + h / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${match.score.home} — ${match.score.away}`, cx, top + h / 2 + 1);
  ctx.fillStyle = TEAMS.away.color;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('BULAN', cx + 150, top + h / 2 + 1);
  // Clock + half, in a pill under the score.
  const pillW = 150;
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, cx - pillW / 2, top + h - 6, pillW, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${match.clockText}  ·  ${match.halfLabel}`, cx, top + h + 8);
}

export function drawBanner(ctx, match) {
  if (!match.banner || match.banner.time <= 0) return;
  const cx = VIEW.W / 2;
  const cy = 300;
  ctx.save();
  ctx.globalAlpha = Math.min(1, match.banner.time);
  ctx.fillStyle = 'rgba(2, 20, 34, 0.88)';
  const w = 640;
  roundRect(ctx, cx - w / 2, cy - 58, w, 116, 14);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(match.banner.text, cx, cy - 16);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(match.banner.sub, cx, cy + 30);
  ctx.restore();
}

function drawTitle(ctx, match, time) {
  ctx.fillStyle = 'rgba(2, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('STADIUM SENJA', VIEW.W / 2, 250);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Senja FC lawan Bulan FC — lima lawan lima, tiga menit, satu pemenang.', VIEW.W / 2, 320);
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.fillStyle = `rgba(253,230,138,${pulse.toFixed(2)})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Tekan ENTER atau klik untuk kick-off', VIEW.W / 2, 400);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / panah — bergerak   ·   SHIFT — sprint (stamina)   ·   SPASI — operan', VIEW.W / 2, 470);
  ctx.fillText('Klik mouse / J — tembak ke arah klik atau ke gawang   ·   M — suara', VIEW.W / 2, 498);
  ctx.fillText('Rebut bola dengan menabrak pembawa bola lawan.', VIEW.W / 2, 526);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(2, 12, 24, 0.78)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const { home, away } = match.score;
  const result =
    home > away ? 'SENJA FC MENANG!' : home < away ? 'BULAN FC MENANG!' : 'IMBANG!';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PELUIT PANJANG', VIEW.W / 2, 220);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${home} — ${away}`, VIEW.W / 2, 300);
  ctx.fillStyle = home >= away ? TEAMS.home.color : TEAMS.away.color;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(result, VIEW.W / 2, 360);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(
    `Tembakan: Senja ${match.stats.shots.home} · Bulan ${match.stats.shots.away}      Operan: Senja ${match.stats.passes.home} · Bulan ${match.stats.passes.away}`,
    VIEW.W / 2,
    420,
  );
  const pulse = 0.65 + Math.sin(Date.now() / 300) * 0.35;
  ctx.fillStyle = `rgba(253,230,138,${pulse.toFixed(2)})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Tekan R untuk main lagi', VIEW.W / 2, 480);
}

function drawCountdown(ctx, match) {
  const n = 3 - Math.floor(match.phaseTime / 0.37);
  const label = n > 0 ? String(n) : 'AYO!';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2, 20, 34, 0.75)';
  ctx.beginPath();
  ctx.arc(VIEW.W / 2, 330, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(label, VIEW.W / 2, 332);
}

function drawRestartHint(ctx, match) {
  if (match.phase !== PHASES.RESTART || !match.restartInfo) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Oper dengan SPASI untuk melanjutkan permainan', VIEW.W / 2, PITCH.y + PITCH.h + 78);
}

export function render(ctx, match, time) {
  ctx.save();
  if (match.shake > 0) {
    const s = match.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  // Dusk sky behind the stands, then the stands themselves, crowd, pitch.
  const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.6, '#7c2d12');
  sky.addColorStop(1, '#f59e0b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.W, 54);
  ctx.fillStyle = '#052e16';
  ctx.fillRect(0, 54, VIEW.W, VIEW.H - 54);
  drawCrowd(ctx, match, time);
  drawPitch(ctx, time);

  // Depth order: players and ball sorted by their ground y.
  const actors = [];
  for (const key of ['home', 'away']) {
    for (const p of match.teams[key].players) {
      actors.push({ y: p.y, draw: () => drawPlayer(ctx, p, match.teams[key]) });
    }
  }
  actors.push({ y: match.ball.y, draw: () => match.ball.draw(ctx) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // Goal-mouth glow when the ball is near a goal.
  const { x, w } = PITCH;
  const { top, bottom } = goalMouthY();
  if (match.ball.x < x + 260 || match.ball.x > x + w - 260) {
    ctx.fillStyle = 'rgba(251,191,36,0.10)';
    ctx.fillRect(match.ball.x < x + 260 ? x : x + w - 90, top, 90, bottom - top);
  }

  ctx.restore();

  drawScoreboard(ctx, match);
  drawBanner(ctx, match);
  drawRestartHint(ctx, match);
  if (match.phase === PHASES.COUNTDOWN) drawCountdown(ctx, match);
  if (match.phase === PHASES.TITLE) drawTitle(ctx, match, time);
  if (match.phase === PHASES.FULLTIME) drawFullTime(ctx, match);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
