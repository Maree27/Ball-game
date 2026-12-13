// Core game: a buddy hops forward one tile per beat; the child slides a finger
// left/right to steer. Landing on a tile plays the next melody note.
// Missing is never a "game over": a fluffy cloud catches the buddy and the song goes on.
import { audio } from './audio';
import { Buddy, darken, drawBuddy, hexA, lighten } from './buddies';
import { noteToMidi, Song } from './songs';

interface Tile {
  x: number;
  z: number;
  note: string;
  color: string;
  gem: boolean;
  state: 'idle' | 'hit' | 'cloud';
  hitAt: number;
}

interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number;
  color: string; size: number;
  kind: 'dot' | 'star';
}

interface Floater { text: string; t: number; color: string }

export interface Result {
  hits: number;
  total: number;
  gems: number;
  stars: number;
}

const SP = 2.7; // distance between tiles (world units)
const TILE_HW = 0.42; // tile half width
const TILE_HD = 0.62; // tile half depth
const BALL_R = 0.26;
const HOP_H = 1.3;
const CAM_BACK = 5;

export class Game {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private f = 1;
  private camH = 2;
  private horizon = 0;

  song!: Song;
  buddy!: Buddy;
  private tiles: Tile[] = [];
  private spb = 0.7;
  private startTime = 0;
  started = false;
  paused = false;
  private finished = false;
  private finishAt = 0;
  private lastLanded = -1;
  private lastFrame = 0;

  ballX = 0;
  private camX = 0;
  private dragging = false;
  private lastPointerX = 0;
  private squash = 1;
  private mood: 'happy' | 'wow' | 'oops' = 'happy';
  private moodUntil = 0;
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private streak = 0;
  showTutorial = false;

  hits = 0;
  gems = 0;
  private bgClouds: { x: number; y: number; s: number; v: number }[] = [];
  private bgFloat: { x: number; y: number; s: number; v: number; p: number }[] = [];
  private stars: { x: number; y: number; s: number; p: number }[] = [];
  private raf = 0;

  onProgress: (p: number, gems: number) => void = () => {};
  onFinish: (r: Result) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastPointerX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging || this.paused) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      // finger movement maps 1:1-ish to buddy movement on screen
      this.ballX += (dx / (this.f / CAM_BACK)) * 1.1;
      this.ballX = Math.max(-1.35, Math.min(1.35, this.ballX));
      if (this.started && Math.abs(dx) > 2) this.showTutorial = false;
    });
    const up = () => (this.dragging = false);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    for (let i = 0; i < 5; i++)
      this.bgClouds.push({ x: Math.random(), y: 0.05 + Math.random() * 0.22, s: 0.6 + Math.random() * 0.7, v: 0.004 + Math.random() * 0.008 });
    for (let i = 0; i < 18; i++)
      this.bgFloat.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), v: 0.02 + Math.random() * 0.04, p: Math.random() * 6 });
    for (let i = 0; i < 60; i++)
      this.stars.push({ x: Math.random(), y: Math.random() * 0.4, s: 0.5 + Math.random() * 1.5, p: Math.random() * 6 });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.horizon = this.H * 0.33;
    this.f = Math.min(this.W * 1.7, this.H * 1.0);
    this.camH = Math.max(1.6, (this.H * 0.42 * CAM_BACK) / this.f);
  }

  /** Prepare a song. The buddy waits on the first tile until start() is called. */
  load(song: Song, buddy: Buddy) {
    this.song = song;
    this.buddy = buddy;
    this.spb = 60 / song.bpm;
    const mids = song.melody.map(noteToMidi);
    const lo = Math.min(...mids);
    const hi = Math.max(...mids);
    const range = Math.max(1, hi - lo);
    let prevX = 0;
    this.tiles = song.melody.map((note, i) => {
      let x = i === 0 ? 0 : ((noteToMidi(note) - lo) / range) * 2 - 1;
      x *= 0.72;
      // keep jumps gentle for small hands
      x = Math.max(prevX - 0.75, Math.min(prevX + 0.75, x));
      prevX = x;
      return {
        x,
        z: i * SP,
        note,
        color: song.theme.tileColors[i % song.theme.tileColors.length],
        gem: i > 2 && i % 4 === 2,
        state: 'idle' as const,
        hitAt: 0,
      };
    });
    this.started = false;
    this.paused = false;
    this.finished = false;
    this.lastLanded = -1;
    this.hits = 0;
    this.gems = 0;
    this.streak = 0;
    this.ballX = 0;
    this.camX = 0;
    this.particles = [];
    this.floaters = [];
    this.mood = 'happy';
    this.onProgress(0, 0);
    if (!this.raf) this.loop();
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.startTime = audio.startSong(this.song, this.spb);
  }

  pause() {
    if (!this.started || this.finished) return;
    this.paused = true;
    audio.pause();
  }

  resume() {
    this.paused = false;
    audio.resume();
  }

  quit() {
    this.started = false;
    this.finished = true;
    audio.stopSong();
  }

  private get beat(): number {
    if (!this.started) return -1;
    return (audio.now - this.startTime) / this.spb;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - (this.lastFrame || now));
    this.lastFrame = now;
    if (!this.paused) this.update(dt);
    this.draw(now);
  };

  private update(dt: number) {
    const total = this.tiles.length;
    const b = this.beat;
    const k = Math.floor(b);
    while (this.started && !this.finished && this.lastLanded < Math.min(k, total)) {
      this.land(this.lastLanded + 1);
    }

    // gentle steering help: when close to the next tile, ease toward it
    if (this.started && !this.finished && b >= 0) {
      const next = this.tiles[Math.min(total - 1, k + 1)];
      const u = b - k;
      if (next && u > 0.35) {
        const d = next.x - this.ballX;
        if (Math.abs(d) < 0.55) this.ballX += d * Math.min(1, dt * (this.dragging ? 1.5 : 4));
      }
    }
    if (this.finished) this.ballX += (0 - this.ballX) * Math.min(1, dt * 3);

    this.camX += (this.ballX * 0.35 - this.camX) * Math.min(1, dt * 4);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= 4 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const fl of this.floaters) fl.t += dt;
    this.floaters = this.floaters.filter((fl) => fl.t < 1.3);

    if (this.finished && this.finishAt && audio.now - this.finishAt > 1.6) {
      this.finishAt = 0;
      const playable = total - 1;
      const ratio = this.hits / playable;
      const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1; // always at least one star
      this.onFinish({ hits: this.hits, total: playable, gems: this.gems, stars });
    }
  }

  private land(i: number) {
    this.lastLanded = i;
    const total = this.tiles.length;
    this.squash = 1.35;
    if (i >= total) {
      // final hop onto the rainbow pad
      this.finished = true;
      this.finishAt = audio.now;
      this.mood = 'wow';
      this.moodUntil = Infinity;
      audio.fanfare();
      for (let n = 0; n < 70; n++) this.burst(0, total * SP, this.song.theme.tileColors[n % 5], 1, true);
      this.onProgress(1, this.gems);
      return;
    }
    const t = this.tiles[i];
    const ok = i === 0 || Math.abs(this.ballX - t.x) < TILE_HW + BALL_R * 0.75;
    t.hitAt = audio.now;
    if (ok) {
      t.state = 'hit';
      if (i > 0) this.hits++;
      this.streak++;
      audio.playNote(t.note, this.song.instrument);
      for (let n = 0; n < 12; n++) this.burst(t.x, t.z, t.color, 0.6, n % 3 === 0);
      if (t.gem) {
        this.gems++;
        audio.sparkle();
        for (let n = 0; n < 10; n++) this.burst(t.x, t.z, '#fff27a', 0.9, true);
      }
      if (this.streak > 0 && this.streak % 8 === 0) {
        const words = ['Yay!', 'Super!', 'Wow!', 'Great!', 'Hooray!'];
        this.floaters.push({ text: words[(this.streak / 8) % words.length], t: 0, color: this.song.theme.accent });
        this.mood = 'wow';
        this.moodUntil = audio.now + 0.6;
      }
    } else {
      // a friendly cloud pops up and catches the buddy
      t.state = 'cloud';
      t.x = this.ballX;
      this.streak = 0;
      this.mood = 'oops';
      this.moodUntil = audio.now + 0.7;
      audio.boing();
      for (let n = 0; n < 8; n++) this.burst(t.x, t.z, '#ffffff', 0.5, false);
    }
    this.onProgress(i / total, this.gems);
  }

  private burst(x: number, z: number, color: string, power: number, star: boolean) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.8 + Math.random() * 1.6) * power;
    this.particles.push({
      x, y: 0.1, z,
      vx: Math.cos(a) * s, vy: 1.5 + Math.random() * 2.5 * power, vz: Math.sin(a) * s,
      life: 0.6 + Math.random() * 0.6, max: 1.2,
      color, size: 0.05 + Math.random() * 0.06, kind: star ? 'star' : 'dot',
    });
  }

  // ---------------- rendering ----------------
  private proj(x: number, y: number, z: number, camZ: number) {
    const zr = z - camZ;
    const s = this.f / zr;
    return { x: this.W / 2 + (x - this.camX) * s, y: this.horizon + (this.camH - y) * s, s };
  }

  private draw(time: number) {
    const ctx = this.ctx;
    const th = this.song?.theme;
    if (!th) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const W = this.W, H = this.H;

    // ball position
    const total = this.tiles.length;
    const b = this.beat;
    let ballZ: number, ballY: number;
    if (!this.started || b < -1) {
      ballZ = 0;
      ballY = Math.abs(Math.sin(time * 3)) * 0.25;
    } else if (b < 0) {
      ballZ = 0;
      const u = b + 1;
      ballY = HOP_H * 0.6 * 4 * u * (1 - u);
    } else if (b < total) {
      const k = Math.floor(b);
      const u = b - k;
      ballZ = (k + u) * SP;
      const big = k === total - 1 ? 1.5 : 1;
      ballY = HOP_H * big * 4 * u * (1 - u);
    } else {
      ballZ = total * SP;
      ballY = Math.abs(Math.sin(time * 5)) * 0.5;
    }
    const camZ = ballZ - CAM_BACK;
    if (this.mood !== 'happy' && audio.now > this.moodUntil) this.mood = 'happy';

    this.drawSky(time, th);

    this.drawGroundDecor(camZ, th, time);

    // finish rainbow + pad
    const finZ = total * SP;
    if (finZ - camZ < 60) this.drawFinish(finZ, camZ, th);

    // tiles far -> near, ball inserted at its depth
    const vis = this.tiles.filter((t) => t.z - camZ > 0.8 && t.z - camZ < 52);
    vis.sort((a, b2) => b2.z - a.z);
    let ballDrawn = false;
    for (const t of vis) {
      if (!ballDrawn && t.z < ballZ - TILE_HD - 0.1) {
        this.drawBall(ballZ, ballY, camZ);
        ballDrawn = true;
      }
      this.drawTile(t, camZ, time);
    }
    if (!ballDrawn) this.drawBall(ballZ, ballY, camZ);

    // particles
    for (const p of this.particles) {
      if (p.z - camZ < 0.5) continue;
      const q = this.proj(p.x, p.y, p.z, camZ);
      const r = Math.min(this.W * 0.02, Math.max(1.5, p.size * q.s));
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      if (p.kind === 'star') star(ctx, q.x, q.y, r * 1.6, time * 4 + p.x);
      else {
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // floating words
    for (const fl of this.floaters) {
      const a = 1 - fl.t / 1.3;
      const sc = 1 + Math.min(fl.t * 4, 0.3);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(W / 2, H * 0.3 - fl.t * 40);
      ctx.scale(sc, sc);
      ctx.font = `700 ${Math.round(W * 0.12)}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#fff';
      ctx.lineJoin = 'round';
      ctx.strokeText(fl.text, 0, 0);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, 0, 0);
      ctx.restore();
    }

    if (this.showTutorial && this.started) this.drawTutorial(time);
  }

  private drawSky(time: number, th: Song['theme']) {
    const ctx = this.ctx, W = this.W, H = this.H;
    const g = ctx.createLinearGradient(0, 0, 0, this.horizon);
    g.addColorStop(0, th.skyTop);
    g.addColorStop(1, th.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, this.horizon + 2);

    if (th.sun === 'moon') {
      for (const s of this.stars) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + s.p);
        ctx.fillStyle = '#fff';
        star(ctx, s.x * W, s.y * H, s.s * 2, 0);
      }
      ctx.globalAlpha = 1;
      const mx = W * 0.8, my = H * 0.1, mr = W * 0.08;
      ctx.fillStyle = hexA('#fff6c8', 0.25);
      ctx.beginPath(); ctx.arc(mx, my, mr * 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(230,210,140,0.55)';
      for (const [cx, cy, cr] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.25], [0.1, -0.45, 0.12]])
        { ctx.beginPath(); ctx.arc(mx + cx * mr, my + cy * mr, cr * mr, 0, Math.PI * 2); ctx.fill(); }
      // sleepy face
      ctx.strokeStyle = '#c9a94a'; ctx.lineWidth = mr * 0.07; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(mx - mr * 0.3, my, mr * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.moveTo(mx + mr * 0.42, my);
      ctx.arc(mx + mr * 0.3, my, mr * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.moveTo(mx + mr * 0.12, my + mr * 0.38);
      ctx.arc(mx, my + mr * 0.3, mr * 0.14, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    } else {
      const sx = W * 0.8, sy = H * 0.1, sr = W * 0.075;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 0.3);
      ctx.fillStyle = hexA('#fff3a0', 0.45);
      for (let i = 0; i < 10; i++) {
        ctx.rotate((Math.PI * 2) / 10);
        ctx.beginPath();
        ctx.moveTo(-sr * 0.25, sr * 1.15);
        ctx.lineTo(0, sr * 1.8);
        ctx.lineTo(sr * 0.25, sr * 1.15);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffeb85';
      ctx.beginPath(); ctx.arc(sx - sr * 0.2, sy - sr * 0.2, sr * 0.6, 0, Math.PI * 2); ctx.fill();
    }

    // drifting clouds
    for (const c of this.bgClouds) {
      c.x += c.v / 60;
      if (c.x > 1.3) c.x = -0.3;
      cloud(ctx, c.x * W, c.y * H, W * 0.09 * c.s, th.sun === 'moon' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.9)');
    }

    // hills on the horizon
    const hz = this.horizon;
    ctx.fillStyle = th.hill;
    ctx.beginPath();
    ctx.moveTo(0, hz + 1);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, hz - 18 - 14 * Math.sin(x / 70 + 1) - 8 * Math.sin(x / 23));
    ctx.lineTo(W, hz + 1);
    ctx.fill();
    // ground
    const gg = ctx.createLinearGradient(0, hz, 0, H);
    gg.addColorStop(0, th.hill2);
    gg.addColorStop(1, lighten(th.hill, 0.35));
    ctx.fillStyle = gg;
    ctx.fillRect(0, hz, W, H - hz);

    // floating ambient things
    for (const p of this.bgFloat) {
      p.y -= p.v / 60;
      if (th.particles === 'snow' || th.particles === 'petals') p.y += (2 * p.v) / 60;
      if (p.y < -0.05) p.y = 1.05;
      if (p.y > 1.05) p.y = -0.05;
      const x = p.x * W + Math.sin(time + p.p) * 12;
      const y = p.y * H;
      const r = p.s * W * 0.012;
      ctx.globalAlpha = 0.55;
      switch (th.particles) {
        case 'bubbles':
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.stroke();
          break;
        case 'petals':
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, time + p.p, 0, Math.PI * 2); ctx.fill();
          break;
        case 'sparkles':
          ctx.fillStyle = '#fff';
          star(ctx, x, y, r * 1.3, time + p.p);
          break;
        case 'snow':
          ctx.fillStyle = '#fffbe0';
          ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, Math.PI * 2); ctx.fill();
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawGroundDecor(camZ: number, th: Song['theme'], time: number) {
    const ctx = this.ctx;
    const step = 1.6;
    const first = Math.ceil((camZ + 1) / step);
    for (let i = first + 30; i >= first; i--) {
      const z = i * step;
      for (const side of [-1, 1]) {
        const h1 = Math.abs(Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
        const x = side * (1.7 + h1 * 1.6);
        const q = this.proj(x, -0.9, z, camZ);
        const zr = z - camZ;
        const r = Math.min(this.W * 0.05, 0.14 * q.s);
        if (r < 0.8) continue;
        ctx.globalAlpha = Math.min(1, (34 - zr) / 8, (zr - 0.5) / 1.5);
        if (ctx.globalAlpha <= 0) continue;
        const col = th.tileColors[i % th.tileColors.length];
        if (th.particles === 'bubbles') {
          // shells / starfish
          ctx.fillStyle = col;
          star(ctx, q.x, q.y, r * 1.2, i);
        } else if (th.particles === 'snow') {
          ctx.fillStyle = hexA('#fff6a3', 0.6 + 0.4 * Math.sin(time * 3 + i));
          star(ctx, q.x, q.y - r, r * 0.9, 0);
        } else {
          // little flowers / candies
          ctx.fillStyle = col;
          for (let pI = 0; pI < 5; pI++) {
            const a = (pI / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(q.x + Math.cos(a) * r * 0.6, q.y + Math.sin(a) * r * 0.3, r * 0.45, r * 0.25, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fff6b0';
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, r * 0.3, r * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawTile(t: Tile, camZ: number, time: number) {
    const ctx = this.ctx;
    const zr = t.z - camZ;
    // tiles rise up gently as they come into view
    const appear = Math.min(1, Math.max(0, (50 - zr) / 12));
    const ease = 1 - Math.pow(1 - appear, 3);
    let y = -(1 - ease) * 2.5;
    const since = audio.now - t.hitAt;
    if (t.state !== 'idle' && since < 0.3) y -= Math.sin((since / 0.3) * Math.PI) * 0.18;
    // fade out tiles we've passed so they never cover the screen
    const behind = Math.max(0, Math.min(1, (zr - 1.6) / 2));
    const fog = Math.min(1, ease * 1.2) * behind;
    if (fog <= 0.01) return;
    ctx.globalAlpha = fog;

    if (t.state === 'cloud') {
      const p = this.proj(t.x, y - 0.1, t.z, camZ);
      cloud(ctx, p.x, p.y, p.s * 0.42, '#ffffff');
      ctx.globalAlpha = 1;
      return;
    }

    const hw = TILE_HW, hd = TILE_HD;
    const a = this.proj(t.x - hw, y, t.z + hd, camZ); // far left
    const bq = this.proj(t.x + hw, y, t.z + hd, camZ); // far right
    const c = this.proj(t.x + hw, y, t.z - hd, camZ); // near right
    const d = this.proj(t.x - hw, y, t.z - hd, camZ); // near left
    const th = 0.2;
    const c2 = this.proj(t.x + hw, y - th, t.z - hd, camZ);
    const d2 = this.proj(t.x - hw, y - th, t.z - hd, camZ);

    // shadow
    const sh = this.proj(t.x, -0.9, t.z, camZ);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, (c.x - d.x) * 0.55, (c.x - d.x) * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // front face
    const rr = (c.x - d.x) * 0.18;
    ctx.fillStyle = darken(t.color, 0.22);
    ctx.beginPath();
    ctx.moveTo(d.x, d.y - rr);
    ctx.lineTo(c.x, c.y - rr);
    ctx.lineTo(c2.x, c2.y - rr * 0.3);
    ctx.quadraticCurveTo(c2.x, c2.y, c2.x - rr, c2.y);
    ctx.lineTo(d2.x + rr, d2.y);
    ctx.quadraticCurveTo(d2.x, d2.y, d2.x, d2.y - rr * 0.3);
    ctx.closePath();
    ctx.fill();

    // top face (rounded)
    const flash = t.state === 'hit' && since < 0.25 ? 1 - since / 0.25 : 0;
    ctx.fillStyle = flash > 0 ? mix(t.color, '#ffffff', flash * 0.8) : t.color;
    roundQuad(ctx, [a, bq, c, d], 0.22);
    ctx.fill();
    // highlight
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    const hl = [a, bq, c, d].map((p, i) => ({ x: p.x + (i === 1 || i === 2 ? -(c.x - d.x) * 0.12 : (c.x - d.x) * 0.12), y: p.y }));
    ctx.beginPath();
    ctx.moveTo(hl[0].x, hl[0].y + (d.y - a.y) * 0.15);
    ctx.lineTo(hl[1].x, hl[1].y + (d.y - a.y) * 0.15);
    ctx.lineTo(hl[1].x, hl[1].y + (d.y - a.y) * 0.3);
    ctx.lineTo(hl[0].x, hl[0].y + (d.y - a.y) * 0.3);
    ctx.fill();

    // ripple ring after a hit
    if (t.state === 'hit' && since < 0.6) {
      const m = this.proj(t.x, y, t.z, camZ);
      const k = since / 0.6;
      ctx.strokeStyle = hexA('#ffffff', 1 - k);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, (c.x - d.x) * (0.5 + k * 0.8), (d.y - a.y) * (0.5 + k * 0.8), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // floating gem
    if (t.gem && t.state === 'idle') {
      const gp = this.proj(t.x, y + 0.55 + Math.sin(time * 3 + t.z) * 0.08, t.z, camZ);
      gem(ctx, gp.x, gp.y, gp.s * 0.16, time);
    }
    ctx.globalAlpha = 1;
  }

  private drawFinish(finZ: number, camZ: number, th: Song['theme']) {
    const ctx = this.ctx;
    if (finZ - camZ < 0.8) return;
    // big round pad
    const p = this.proj(0, 0, finZ, camZ);
    const rx = 1.0 * p.s, ry = 0.45 * p.s;
    ctx.fillStyle = darken(th.accent, 0.2);
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 0.18 * p.s, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6';
    star(ctx, p.x, p.y, ry * 0.7, 0);
    // rainbow arch behind
    const q = this.proj(0, 0, finZ + 2.5, camZ);
    const cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'];
    ctx.lineWidth = q.s * 0.22;
    cols.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.s * (2.6 - i * 0.2), Math.PI, 0);
      ctx.stroke();
    });
    cloud(ctx, q.x - q.s * 2.4, q.y, q.s * 0.55, '#fff');
    cloud(ctx, q.x + q.s * 2.4, q.y, q.s * 0.55, '#fff');
  }

  private drawBall(z: number, y: number, camZ: number) {
    const ctx = this.ctx;
    // shadow on the tile/ground
    const s = this.proj(this.ballX, 0, z, camZ);
    const shrink = 1 / (1 + y * 0.6);
    ctx.fillStyle = `rgba(0,0,0,${0.18 * shrink})`;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, BALL_R * s.s * shrink, BALL_R * s.s * 0.35 * shrink, 0, 0, Math.PI * 2);
    ctx.fill();
    const p = this.proj(this.ballX, y + BALL_R, z, camZ);
    const r = BALL_R * p.s;
    const sq = y < 0.2 ? this.squash : 1 - Math.min(0.08, y * 0.03);
    const blink = Math.sin(performance.now() / 900) > 0.985;
    drawBuddy(ctx, this.buddy, p.x, p.y + r * (sq - 1) * 0.5, r, sq, this.mood, blink);
  }

  private drawTutorial(time: number) {
    const ctx = this.ctx;
    const x = this.W / 2 + Math.sin(time * 2.5) * this.W * 0.22;
    const y = this.H * 0.86;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.roundRect(this.W * 0.18, y - 40, this.W * 0.64, 80, 40);
    ctx.fill();
    ctx.font = `${Math.round(this.W * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👆', x, y + 6);
    ctx.font = `700 ${Math.round(this.W * 0.06)}px Fredoka, sans-serif`;
    ctx.fillStyle = '#ff7aa8';
    ctx.fillText('⬅️', this.W * 0.24, y);
    ctx.fillText('➡️', this.W * 0.76, y);
    ctx.restore();
  }
}

// ---------- small drawing helpers ----------
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - r, y, r * 0.7, 0, Math.PI * 2);
  ctx.arc(x, y - r * 0.35, r, 0, Math.PI * 2);
  ctx.arc(x + r, y, r * 0.75, 0, Math.PI * 2);
  ctx.ellipse(x, y + r * 0.2, r * 1.6, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function gem(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.75 + 0.25 * Math.cos(time * 3), 1);
  ctx.fillStyle = 'rgba(255,240,120,0.35)';
  ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5ee7ff';
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, -r * 0.3); ctx.lineTo(0, r * 1.1); ctx.lineTo(-r * 0.8, -r * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c4f7ff';
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.35, -r * 0.3); ctx.lineTo(0, r * 0.5); ctx.lineTo(-r * 0.35, -r * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function roundQuad(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], k: number) {
  ctx.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const a = { x: p1.x + (p0.x - p1.x) * k, y: p1.y + (p0.y - p1.y) * k };
    const b = { x: p1.x + (p2.x - p1.x) * k, y: p1.y + (p2.y - p1.y) * k };
    if (i === 0) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
    ctx.quadraticCurveTo(p1.x, p1.y, b.x, b.y);
  }
  ctx.closePath();
}

function mix(c1: string, c2: string, t: number) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
