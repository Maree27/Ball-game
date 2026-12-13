// The Bouncy Buddy characters, drawn with canvas shapes (original art).

export interface Buddy {
  id: string;
  name: string;
  body: string;
  shade: string;
  cheek: string;
  cost: number; // gems needed to unlock
  extra: 'none' | 'tuft' | 'frog' | 'bunny' | 'cat' | 'bear';
}

export const BUDDIES: Buddy[] = [
  { id: 'sunny', name: 'Sunny', body: '#ffd23f', shade: '#f4a300', cheek: '#ff8fa3', cost: 0, extra: 'tuft' },
  { id: 'ribbit', name: 'Ribbit', body: '#7ee26b', shade: '#3fb04a', cheek: '#ff9fb2', cost: 15, extra: 'frog' },
  { id: 'berry', name: 'Berry', body: '#ff9ccf', shade: '#e8679f', cheek: '#ff5c8a', cost: 35, extra: 'bunny' },
  { id: 'mochi', name: 'Mochi', body: '#ffffff', shade: '#cfd8ea', cheek: '#ffadc0', cost: 60, extra: 'cat' },
  { id: 'cocoa', name: 'Cocoa', body: '#c98b5a', shade: '#9a6239', cheek: '#ff9f9f', cost: 90, extra: 'bear' },
];

/**
 * Draw a buddy centred at (x, y) with radius r.
 * squash > 1 = flatter/wider (landing), < 1 = taller (flying).
 * mood: 'happy' | 'wow' | 'oops'
 */
export function drawBuddy(
  ctx: CanvasRenderingContext2D,
  b: Buddy,
  x: number,
  y: number,
  r: number,
  squash = 1,
  mood: 'happy' | 'wow' | 'oops' = 'happy',
  blink = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(squash, 1 / squash);

  // ears / extras behind the body
  ctx.fillStyle = b.body;
  ctx.strokeStyle = b.shade;
  ctx.lineWidth = r * 0.06;
  if (b.extra === 'bunny') {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.rotate(s * 0.25);
      ellipse(ctx, s * r * 0.35, -r * 1.15, r * 0.22, r * 0.55, b.body);
      ellipse(ctx, s * r * 0.35, -r * 1.12, r * 0.11, r * 0.38, '#ffd6e8');
      ctx.restore();
    }
  } else if (b.extra === 'cat') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.85, -r * 0.35);
      ctx.lineTo(s * r * 0.7, -r * 1.15);
      ctx.lineTo(s * r * 0.2, -r * 0.85);
      ctx.closePath();
      ctx.fillStyle = b.body;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * r * 0.72, -r * 0.5);
      ctx.lineTo(s * r * 0.66, -r * 0.95);
      ctx.lineTo(s * r * 0.36, -r * 0.8);
      ctx.closePath();
      ctx.fillStyle = '#ffc4d6';
      ctx.fill();
    }
  } else if (b.extra === 'bear') {
    for (const s of [-1, 1]) {
      circle(ctx, s * r * 0.68, -r * 0.72, r * 0.3, b.body);
      circle(ctx, s * r * 0.68, -r * 0.72, r * 0.16, b.shade);
    }
  } else if (b.extra === 'frog') {
    for (const s of [-1, 1]) circle(ctx, s * r * 0.45, -r * 0.82, r * 0.34, b.body);
  }

  // body with soft shading
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, lighten(b.body));
  g.addColorStop(0.6, b.body);
  g.addColorStop(1, b.shade);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  if (b.extra === 'bear') ellipse(ctx, 0, r * 0.32, r * 0.38, r * 0.26, '#ecc8a4');
  if (b.extra === 'tuft') {
    ctx.strokeStyle = b.shade;
    ctx.lineWidth = r * 0.12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.quadraticCurveTo(-r * 0.1, -r * 1.35, r * 0.2, -r * 1.3);
    ctx.moveTo(0, -r * 0.92);
    ctx.quadraticCurveTo(r * 0.25, -r * 1.2, r * 0.4, -r * 1.05);
    ctx.stroke();
  }

  // shine
  ellipse(ctx, -r * 0.4, -r * 0.5, r * 0.22, r * 0.13, 'rgba(255,255,255,0.7)', -0.6);

  // eyes
  const ey = b.extra === 'frog' ? -r * 0.78 : -r * 0.12;
  const ex = b.extra === 'frog' ? r * 0.45 : r * 0.33;
  for (const s of [-1, 1]) {
    if (b.extra === 'frog') circle(ctx, s * ex, ey, r * 0.24, '#fff');
    if (blink) {
      ctx.strokeStyle = '#3a2a3a';
      ctx.lineWidth = r * 0.08;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * ex - r * 0.1, ey);
      ctx.lineTo(s * ex + r * 0.1, ey);
      ctx.stroke();
    } else if (mood === 'oops') {
      ctx.strokeStyle = '#3a2a3a';
      ctx.lineWidth = r * 0.08;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * ex - r * 0.1, ey - r * 0.08);
      ctx.lineTo(s * ex + r * 0.1, ey);
      ctx.lineTo(s * ex - r * 0.1, ey + r * 0.08);
      ctx.stroke();
    } else {
      const er = mood === 'wow' ? r * 0.17 : r * 0.14;
      circle(ctx, s * ex, ey, er, '#3a2a3a');
      circle(ctx, s * ex + er * 0.35, ey - er * 0.4, er * 0.4, '#fff');
    }
  }

  // cheeks
  const cy = b.extra === 'frog' ? r * 0.05 : r * 0.12;
  for (const s of [-1, 1]) ellipse(ctx, s * r * 0.6, cy, r * 0.15, r * 0.1, hexA(b.cheek, 0.75));

  // mouth
  const my = b.extra === 'frog' ? r * 0.1 : r * 0.2;
  ctx.fillStyle = '#5a2a3a';
  ctx.strokeStyle = '#5a2a3a';
  ctx.lineWidth = r * 0.07;
  ctx.lineCap = 'round';
  if (mood === 'wow' || mood === 'oops') {
    ellipse(ctx, 0, my + r * 0.05, r * 0.12, r * 0.14, '#5a2a3a');
  } else if (b.extra === 'tuft') {
    // little beak
    ctx.beginPath();
    ctx.moveTo(-r * 0.13, my - r * 0.04);
    ctx.lineTo(r * 0.13, my - r * 0.04);
    ctx.lineTo(0, my + r * 0.12);
    ctx.closePath();
    ctx.fillStyle = '#ff8a3d';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, my - r * 0.05, r * (b.extra === 'frog' ? 0.3 : 0.16), 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, c: string, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}

export function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function lighten(hex: string, amt = 0.45) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v + (255 - v) * amt);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function darken(hex: string, amt = 0.25) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * (1 - amt));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Render a buddy into a small standalone canvas (for menus). */
export function buddyCanvas(b: Buddy, size: number, locked = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  if (locked) ctx.filter = 'grayscale(1) brightness(1.15) opacity(0.55)';
  drawBuddy(ctx, b, size / 2, size * 0.56, size * 0.34);
  return c;
}
