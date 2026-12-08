// Stadium Senja — pitch geometry and the painted pitch: mowing stripes,
// marked areas (centre circle, boxes, penalty spots, arcs, corner arcs)
// and the two goals with their nets.

import { GOAL, PITCH } from './config.js';

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + fy * PITCH.h };
}

export function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL.half, bottom: cy + GOAL.half, cy };
}

export function inGoalMouth(y) {
  const { top, bottom } = goalMouthY();
  return y > top && y < bottom;
}

export function clampToPitch(x, y, margin) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

export function drawPitch(ctx, time) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;

  // The playing surface: mowing stripes inside the pitch only.
  // (The stands and sky behind it are painted by render.js first.)
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(x + (i * w) / stripes, y, w / stripes, h);
  }

  // White markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    const boxW = 150;
    const boxH = 330;
    ctx.strokeRect(
      side === 0 ? gx : gx - boxW,
      cy - boxH / 2,
      boxW,
      boxH,
    );
    const sixW = 62;
    const sixH = 190;
    ctx.strokeRect(
      side === 0 ? gx : gx - sixW,
      cy - sixH / 2,
      sixW,
      sixH,
    );
    // Penalty spot and arc.
    const spotX = gx + dir * 108;
    ctx.beginPath();
    ctx.arc(spotX, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcR = 92;
    const a0 = side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2;
    const a1 = side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2;
    ctx.arc(spotX, cy, arcR, a0, a1, side === 1);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cy2, 16, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }

  drawGoals(ctx, time);
}

function drawGoals(ctx, time) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const { top, bottom } = goalMouthY();

  for (const side of [0, 1]) {
    const lineX = side === 0 ? x : x + w;
    const out = side === 0 ? -1 : 1;
    // Net box behind the line, with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(
      side === 0 ? lineX - GOAL.depth : lineX,
      top,
      GOAL.depth,
      bottom - top,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gy = top + 12; gy < bottom; gy += 14) {
      ctx.beginPath();
      ctx.moveTo(side === 0 ? lineX - GOAL.depth : lineX, gy);
      ctx.lineTo(side === 0 ? lineX : lineX + GOAL.depth, gy);
      ctx.stroke();
    }
    for (let gx = lineX + out * 8; side === 0 ? gx > lineX - GOAL.depth : gx < lineX + GOAL.depth; gx += out * 8) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
    }
    // Posts and crossbar: white, with a soft shadow.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(lineX + out * GOAL.depth, top);
    ctx.lineTo(lineX + out * GOAL.depth, bottom);
    ctx.lineTo(lineX, bottom);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  void time;
}
