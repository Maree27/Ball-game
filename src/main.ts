import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './style.css';
import { audio } from './audio';
import { BUDDIES, buddyCanvas } from './buddies';
import { Game, Result } from './game';
import { SONGS } from './songs';
import { load, persist } from './storage';
import { initAds, maybeShowAdAfterLevel } from './ads';
import { APP_CONFIG } from './app.config';

const save = load();
audio.musicOn = save.music;
audio.sfxOn = save.sfx;

const ui = document.getElementById('ui')!;
const game = new Game(document.getElementById('game') as HTMLCanvasElement);
let currentSong = 0;

const buddy = () => BUDDIES.find((b) => b.id === save.buddy) ?? BUDDIES[0];
const unlocked = (i: number) => i < 2 || (save.stars[SONGS[i - 1].id] ?? 0) > 0;
const starStr = (n: number) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

function h(html: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

function show(el: HTMLElement) {
  ui.innerHTML = '';
  ui.appendChild(el);
}

function tap(el: Element, sel: string, fn: () => void) {
  el.querySelector(sel)!.addEventListener('click', () => {
    audio.unlock();
    audio.pop();
    fn();
  });
}

// background demo behind menus: buddy bouncing on the first world
game.load(SONGS[0], buddy());

// ---------------- Home ----------------
function home() {
  game.quit();
  game.load(SONGS[currentSong], buddy());
  const el = h(`
    <div class="screen menu">
      <div class="topbar">
        <div class="pill">💎 ${save.gems}</div>
        <button class="btn small blue" id="parents" aria-label="Grown-ups">👪</button>
      </div>
      <div class="logo">Bouncy<br><span>Buddy</span></div>
      <div class="hero" id="hero"></div>
      <button class="btn big" id="play">▶ Play</button>
      <div class="row">
        <button class="btn round yellow" id="buddies" aria-label="Buddies">😊</button>
        <button class="btn round green" id="music" aria-label="Music">${save.music ? '🎵' : '🔇'}</button>
      </div>
      <div class="brand">by ${APP_CONFIG.developer}</div>
    </div>`);
  el.querySelector('#hero')!.appendChild(buddyCanvas(buddy(), 170));
  tap(el, '#play', levels);
  tap(el, '#buddies', buddies);
  tap(el, '#parents', () => parentGate(parents));
  tap(el, '#music', () => {
    save.music = !save.music;
    audio.musicOn = save.music;
    audio.applyToggles();
    persist(save);
    home();
  });
  show(el);
}

// ---------------- Level select ----------------
function levels() {
  const el = h(`
    <div class="screen menu">
      <div class="topbar">
        <button class="btn small blue" id="back" aria-label="Back">⬅</button>
        <div class="pill">💎 ${save.gems}</div>
      </div>
      <div class="title">Pick a song!</div>
      <div class="cards"></div>
    </div>`);
  const cards = el.querySelector('.cards')!;
  SONGS.forEach((s, i) => {
    const open = unlocked(i);
    const c = h(`
      <button class="card ${open ? '' : 'locked'}" style="background:linear-gradient(${s.theme.skyTop}, ${s.theme.accent})">
        ${open ? '' : '<span class="lock">🔒</span>'}
        <span class="emoji">${s.emoji}</span>
        <span>${s.title}</span>
        <span class="stars">${starStr(save.stars[s.id] ?? 0)}</span>
      </button>`);
    c.addEventListener('click', () => {
      audio.unlock();
      if (!open) {
        audio.boing();
        c.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 300 });
        return;
      }
      audio.pop();
      currentSong = i;
      play();
    });
    cards.appendChild(c);
  });
  tap(el, '#back', home);
  show(el);
}

// ---------------- Buddies ----------------
function buddies() {
  const el = h(`
    <div class="screen menu">
      <div class="topbar">
        <button class="btn small blue" id="back" aria-label="Back">⬅</button>
        <div class="pill">💎 ${save.gems}</div>
      </div>
      <div class="title">Choose your buddy!</div>
      <div class="buddygrid"></div>
      <div class="muted">Collect 💎 gems in songs to meet new buddies</div>
    </div>`);
  const grid = el.querySelector('.buddygrid')!;
  BUDDIES.forEach((b) => {
    const open = save.gems >= b.cost;
    const c = h(`<button class="card ${b.id === save.buddy ? 'selected' : ''}"></button>`);
    c.appendChild(buddyCanvas(b, 92, !open));
    c.appendChild(h(open ? `<span>${b.name}</span>` : `<span class="cost">💎 ${b.cost}</span>`));
    c.addEventListener('click', () => {
      audio.unlock();
      if (!open) {
        audio.boing();
        return;
      }
      audio.sparkle();
      save.buddy = b.id;
      persist(save);
      buddies();
    });
    grid.appendChild(c);
  });
  tap(el, '#back', home);
  show(el);
}

// ---------------- Playing ----------------
function play() {
  const song = SONGS[currentSong];
  game.quit();
  game.load(song, buddy());
  game.showTutorial = !save.tutorialDone || currentSong === 0;
  const el = h(`
    <div class="screen" style="justify-content:flex-start">
      <div class="topbar">
        <button class="btn small yellow" id="pause" aria-label="Pause"><svg width="26" height="28" viewBox="0 0 26 28"><rect x="2" y="2" width="8" height="24" rx="3" fill="#7a4a00"/><rect x="16" y="2" width="8" height="24" rx="3" fill="#7a4a00"/></svg></button>
        <div class="progress"><div></div></div>
        <div class="pill">💎 <b id="gems">0</b></div>
      </div>
      <div class="tapstart" id="tapstart">Tap to hop! 👆</div>
    </div>`);
  const bar = el.querySelector('.progress > div') as HTMLElement;
  const gemsEl = el.querySelector('#gems')!;
  game.onProgress = (p, g) => {
    bar.style.width = `${Math.round(p * 100)}%`;
    gemsEl.textContent = String(g);
  };
  game.onFinish = finish;
  // let touches pass to the canvas for steering; the first tap starts the song
  el.style.pointerEvents = 'none';
  const startOnce = () => {
    audio.unlock();
    game.start();
    el.querySelector('#tapstart')?.remove();
    window.removeEventListener('pointerdown', startOnce);
  };
  window.addEventListener('pointerdown', startOnce);
  el.querySelector('#pause')!.addEventListener('pointerdown', (e) => e.stopPropagation());
  tap(el, '#pause', pauseMenu);
  show(el);
  // keep the HUD for the game; pause overlay is added on top
  currentHud = el;
}
let currentHud: HTMLElement | null = null;

function pauseMenu() {
  if (!game.started) return;
  game.pause();
  const el = h(`
    <div class="screen dim">
      <div class="panel">
        <div class="title" style="font-size:40px">Resting… 😴</div>
        <button class="btn big green" id="go">▶</button>
        <div class="row">
          <button class="btn round blue" id="again" aria-label="Start again">🔁</button>
          <button class="btn round yellow" id="home" aria-label="Home">🏠</button>
        </div>
      </div>
    </div>`);
  tap(el, '#go', () => {
    el.remove();
    game.resume();
  });
  tap(el, '#again', () => {
    game.resume();
    play();
  });
  tap(el, '#home', () => {
    game.resume();
    home();
  });
  ui.appendChild(el);
}

async function finish(r: Result) {
  const song = SONGS[currentSong];
  save.stars[song.id] = Math.max(save.stars[song.id] ?? 0, r.stars);
  save.gems += r.gems;
  save.tutorialDone = true;
  save.plays++;
  persist(save);
  const hasNext = currentSong + 1 < SONGS.length;
  const el = h(`
    <div class="screen dim">
      <div class="confetti"></div>
      <div class="panel">
        <div class="title">Hooray! 🎉</div>
        <div class="hero" id="hero"></div>
        <div class="bigstars"><span>⭐</span><span>⭐</span><span>⭐</span></div>
        <div class="pill">💎 +${r.gems}</div>
        <div class="row">
          <button class="btn round blue" id="again" aria-label="Play again">🔁</button>
          ${hasNext ? '<button class="btn round green" id="next" aria-label="Next song">▶</button>' : ''}
          <button class="btn round yellow" id="home" aria-label="Home">🏠</button>
        </div>
      </div>
    </div>`);
  el.querySelector('#hero')!.appendChild(buddyCanvas(buddy(), 120));
  const stars = el.querySelectorAll('.bigstars span');
  stars.forEach((s, i) => {
    if (i < r.stars) setTimeout(() => { s.classList.add('on'); audio.sparkle(); }, 400 + i * 450);
  });
  const conf = el.querySelector('.confetti')!;
  const cols = ['#ff6fa8', '#ffd23f', '#7bdff2', '#8ef07a', '#c3a6ff'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = cols[i % cols.length];
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 1.5 + 's';
    conf.appendChild(c);
  }
  const after = (fn: () => void) => async () => {
    await maybeShowAdAfterLevel(); // only between songs, never during play
    fn();
  };
  tap(el, '#again', after(play));
  if (hasNext)
    tap(el, '#next', after(() => {
      currentSong++;
      play();
    }));
  tap(el, '#home', after(home));
  if (currentHud) currentHud.remove();
  ui.appendChild(el);
}

// ---------------- Grown-ups ----------------
function parentGate(onPass: () => void) {
  const a = 2 + Math.floor(Math.random() * 6);
  const b = 1 + Math.floor(Math.random() * 3);
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const el = h(`
    <div class="screen dim">
      <div class="panel gate">
        <div>Grown-ups only</div>
        <div class="q">${words[a]} + ${words[b]} = ?</div>
        <div class="numpad"></div>
        <button class="link" id="cancel">Cancel</button>
      </div>
    </div>`);
  const pad = el.querySelector('.numpad')!;
  for (let n = 1; n <= 9; n++) {
    const btn = h(`<button class="btn blue">${n}</button>`);
    btn.addEventListener('click', () => {
      audio.unlock();
      if (n === a + b) {
        el.remove();
        onPass();
      } else {
        audio.boing();
        el.remove();
      }
    });
    pad.appendChild(btn);
  }
  tap(el, '#cancel', () => el.remove());
  ui.appendChild(el);
}

function parents() {
  const el = h(`
    <div class="screen dim">
      <div class="panel">
        <div class="title" style="font-size:34px">For grown-ups</div>
        <div class="setting">Music <button class="btn small green" id="music">${save.music ? '✔' : '✖'}</button></div>
        <div class="setting">Sounds <button class="btn small green" id="sfx">${save.sfx ? '✔' : '✖'}</button></div>
        <button class="link" id="privacy">Privacy policy</button>
        <button class="link" id="reset">Reset progress</button>
        <div class="muted">${APP_CONFIG.appName} v${APP_CONFIG.version} by ${APP_CONFIG.developer}. No accounts, no chat, no in-app purchases. Progress is saved only on this device.</div>
        <button class="btn blue" id="close">OK</button>
      </div>
    </div>`);
  tap(el, '#music', () => {
    save.music = !save.music;
    audio.musicOn = save.music;
    audio.applyToggles();
    persist(save);
    el.remove();
    parents();
  });
  tap(el, '#sfx', () => {
    save.sfx = !save.sfx;
    audio.sfxOn = save.sfx;
    audio.applyToggles();
    persist(save);
    el.remove();
    parents();
  });
  tap(el, '#privacy', () => window.open(APP_CONFIG.privacyPolicyUrl, '_blank'));
  tap(el, '#reset', () => {
    if ((el.querySelector('#reset') as HTMLElement).dataset.armed) {
      localStorage.clear();
      location.reload();
    } else {
      (el.querySelector('#reset') as HTMLElement).dataset.armed = '1';
      el.querySelector('#reset')!.textContent = 'Tap again to erase all stars & gems';
    }
  });
  tap(el, '#close', home);
  ui.appendChild(el);
}

// pause automatically when the app goes to the background
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.started && !game.paused && currentHud?.isConnected) pauseMenu();
});

if (import.meta.env.DEV) (window as any).__game = game;
initAds();
home();
