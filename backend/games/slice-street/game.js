// Slice Street v1.9
// Screen, saving, controls, sound, and the 3D pizzeria that shows what the rules in sim.js are doing.
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const P = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60;
let W = 1280, H = 720, PORTRAIT = false; // the HUD's own coordinates: 720 tall in landscape, 640 wide in portrait
const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
let vseed = 31;
function vr() { vseed = (vseed + 0x6D2B79F5) | 0; let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); };

// ---- Screen ---------------------------------------------------------------------------------
const stage = document.getElementById('stage'), worldCanvas = document.getElementById('world'), canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const T = THREE, MOD = window.MODELS;
const renderer = new T.WebGLRenderer({ canvas: worldCanvas, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(38, W / H, 0.5, 400);
function fit() {
  // Fill the screen in either orientation: the short side is fixed, the long side follows the screen.
  const iw = Math.max(1, innerWidth), ih = Math.max(1, innerHeight);
  PORTRAIT = ih > iw * 1.05;
  if (PORTRAIT) { W = 640; H = clamp(Math.round(640 * ih / iw), 960, 1500); } else { H = 720; W = clamp(Math.round(720 * iw / ih), 960, 1600); }
  camera.aspect = W / H; camera.fov = PORTRAIT ? 50 : 38; camera.updateProjectionMatrix();
  const k = Math.min(iw / W, ih / H), cw = Math.round(W * k), ch = Math.round(H * k);
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px'; stage.style.marginTop = Math.max(0, Math.floor((innerHeight - ch) / 2)) + 'px';
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; ctx.setTransform(r, 0, 0, r, 0, 0);
  renderer.setPixelRatio(CHEAP ? 0.5 : lowGfx() ? Math.min(1, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1)); renderer.setSize(cw, ch, false); worldCanvas.style.width = cw + 'px'; worldCanvas.style.height = ch + 'px';
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200));

// ---- Saved on this device (and in the CrazyGames cloud when played there), no login ---------------
const SAVE_KEY = 'slice-street-save-v1';
let stored = null, muted = false, S = null, meta = freshMeta(), saveT = 0;
const settings = { music: 0.7, sfx: 1, quality: 'auto', lang: null, vib: true };
let autoLow = false; // set when "auto" graphics finds the device struggling
const lowGfx = () => settings.quality === 'low' || (settings.quality === 'auto' && autoLow);
function loadSave(text) {
  try { stored = text ? JSON.parse(text) : null; } catch (e) { stored = null; }
  muted = !!(stored && stored.muted);
  S = SIM.create(stored && stored.game, P);
  meta = loadMeta(stored && stored.meta);
  // v1.6 timed shops with a clock that restarted on every load: those times are not trustworthy
  if (meta.records && !meta.recV17) { for (const k of Object.keys(meta.records)) if (k.startsWith('fast_')) delete meta.records[k]; } meta.recV17 = 1;
  Object.assign(settings, stored && stored.settings || {});
  LANG = pickLang(settings.lang);
}
// ?reset=1: start as a brand-new player (wipes this device's save once, then drops the flag from the address)
if (params.get('reset') === '1') { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } params.delete('reset'); try { history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '')); } catch (e) { /* ignore */ } }
loadSave((() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })());
const saveText = () => JSON.stringify({ game: SIM.toSave(S), muted, seen: Date.now(), meta, settings });
function persist() { if (S) PLATFORM.save(SAVE_KEY, saveText()); }
addEventListener('pagehide', () => persist());
fit();
// Money earned while away: only with a hired cashier, a share of what a busy shop would make.
function offlineEarnings() {
  // finished locations keep filling the franchise bank while you are away
  if (stored && stored.seen && S.done.length) S.bank = Math.min(SIM.bankCap(S), S.bank + SIM.incomeRate(S) * Math.max(0, (Date.now() - stored.seen) / 1000));
  if (!stored || !stored.seen || !(S.built.includes('cashier') || (S.free || []).includes('cashier'))) return 0;
  const minutes = Math.min(P.offlineCapMin, (Date.now() - stored.seen) / 60000);
  if (minutes < 3) return 0;
  const perMinute = SIM.priceOf(S, S.built.includes('oven3') ? S.menu[2] : S.built.includes('oven2') ? 'cheesy' : 'pizza') * 2 * (60 / Math.max(1.6, P.arriveGap - S.built.length * 0.16));
  // never more than a couple of unlocks' worth: being away must not finish the shop for you
  const goal = SIM.nextUnlocks(S)[0] || S.unlocks[S.unlocks.length - 1];
  return Math.round(Math.min(perMinute * minutes * P.offlineShare * (S.built.includes('farmer') ? 1 : 0.3), SIM.costOf(S, goal) * P.offlineMaxUnlocks) * (SIM.hasPerk(S, 'cozy') ? 2 : 1));
}

// ---- Controls: drag anywhere for a joystick (touch or mouse), or WASD / arrows ---------------------
const down = new Set();
let stick = null; // {id, ox, oy, x, y}
let buttons = [];
const taps = [];
// the drawn box is kept for the pressed look; on phones the touch area grows to at least 44 CSS px
function button(x, y, w, h, fn, tight = false) {
  const m = PORTRAIT && !tight ? 72 : 0, hw = Math.max(w, m), hh = Math.max(h, m);
  buttons.push({ x: x - (hw - w) / 2, y: y - (hh - h) / 2, w: hw, h: hh, vx: x, vy: y, vw: w, vh: h, fn });
}
let pressFx = null; // the button being pressed: it dips for a moment before its action runs
function pressTap(b) { if (b.instant) { pressFx = { x: b.vx, y: b.vy, w: b.vw, h: b.vh, t: 0.16 }; b.fn(); return; } b.wait = 0.08; taps.push(b); pressFx = { x: b.vx, y: b.vy, w: b.vw, h: b.vh, t: 0.16 }; }
const pressedAt = (x, y, w, h) => !!pressFx && Math.abs(pressFx.x - x) < 1 && Math.abs(pressFx.y - y) < 1 && Math.abs(pressFx.w - w) < 1 && Math.abs(pressFx.h - h) < 1;
const hitButton = p => { for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; };
const toHud = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
addEventListener('keydown', e => { startAudio(); down.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (!e.repeat) onKey(e.code); });
addEventListener('keyup', e => down.delete(e.code));
canvas.addEventListener('pointerdown', e => {
  startAudio(); e.preventDefault();
  const p = toHud(e), b = hitButton(p);
  if (b) { pressTap(b); return; }
  if (screen === 'play' && !stick) { stick = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } }
});
canvas.addEventListener('pointermove', e => {
  if (!stick || stick.id !== e.pointerId) return;
  const p = toHud(e); stick.x = p.x; stick.y = p.y;
  const dx = p.x - stick.ox, dy = p.y - stick.oy, d = Math.hypot(dx, dy);
  if (d > 90) { stick.ox += dx * (1 - 90 / d); stick.oy += dy * (1 - 90 / d); } // the base follows a long drag
});
const endStick = e => { if (stick && stick.id === e.pointerId) stick = null; };
addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);
addEventListener('blur', () => { down.clear(); stick = null; });
function readInput() {
  let x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
  let z = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
  if (stick) { const dx = (stick.x - stick.ox) / 70, dy = (stick.y - stick.oy) / 70; if (Math.hypot(dx, dy) > 0.18) { x = clamp(dx, -1, 1); z = clamp(dy, -1, 1); } }
  return { x, z };
}

// ---- Sound: CC0 recordings (assets/audio/CREDITS.md) ----------------------------------------------
const SOUND_FILES = { combo: 1, perfect: 1, angry: 1, warn: 1, friend: 1, pick: 3, drop: 3, cash: 2, coin: 1, pay: 1, unlock: 1, made: 1, order: 1, delivered: 1, clean: 1, click: 1, buzz: 1, upgrade: 1, serve: 1, win: 1, step: 2, boost: 1 };
const SOUND_VOL = { combo: 0.45, perfect: 0.7, angry: 0.55, warn: 0.6, friend: 0.7, pick: 0.32, drop: 0.3, cash: 0.42, coin: 0.28, pay: 0.2, unlock: 0.75, made: 0.3, order: 0.55, delivered: 0.65, clean: 0.45, click: 0.4, buzz: 0.4, upgrade: 0.65, serve: 0.38, win: 0.8, step: 0.14, boost: 0.6 };
const SOUND_GAP = { pick: 0.07, drop: 0.07, cash: 0.1, coin: 0.05, pay: 0.09, made: 0.35, serve: 0.15, step: 0.24, clean: 0.2 };
const names = []; for (const [k, n] of Object.entries(SOUND_FILES)) for (let i = 1; i <= n; i++) names.push(n === 1 ? k : k + i);
const url = n => `assets/audio/${n}.mp3`;
const raw = {};
const fetched = location.protocol === 'file:' ? Promise.resolve(false) : Promise.all(names.map(n => fetch(url(n)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => { raw[n] = b; }))).then(() => true, () => false);
let audio = null, voices = 0, adMuted = false;
const MUSIC_OF = { street: 'street', beach: 'beach', roof: 'roof', harbor: 'harbor', alpine: 'alpine', sakura: 'sakura' };
const buffers = {}, elements = {}, lastSfx = {}, music = {}, musicGain = {};
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume * settings.sfx; out.connect(ac.destination); audio = { ac, out, mode: 'loading' };
    const useElements = () => { for (const n of names) { const el = new Audio(url(n)); el.preload = 'auto'; elements[n] = el; } audio.mode = 'elements'; };
    fetched.then(ok => { if (!ok) { useElements(); return; } Promise.all(names.map(n => ac.decodeAudioData(raw[n].slice(0)).then(b => { buffers[n] = b; }))).then(() => { audio.mode = 'buffers'; }, useElements); });
    for (const shop of SIM.SHOPS) {
      const el = new Audio(); el.src = url('music-' + MUSIC_OF[shop.id]); el.loop = true; el.preload = 'none'; el.volume = 0; music[shop.id] = el;
      // iPhones ignore an audio element's volume, so on a web server the music goes through a gain node like the sounds do
      if (location.protocol.startsWith('http')) try { const g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(el).connect(g).connect(ac.destination); el.volume = 1; musicGain[shop.id] = g; } catch (e) { /* element volume it is */ }
    }
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
  updateMusic();
}
function sfx(name, { vol = 1, rate = 0, delay = 0 } = {}) {
  if (!audio || muted || adMuted || audio.mode === 'loading') return;
  const now = clock.now(), gap = SOUND_GAP[name] || 0;
  if (!delay && lastSfx[name] && now - lastSfx[name] < gap) return;
  lastSfx[name] = now;
  const n = SOUND_FILES[name]; if (!n) return;
  const file = n === 1 ? name : name + (1 + Math.floor(vr() * n)), r = rate || (n > 1 ? 0.94 + vr() * 0.12 : 1), v = vol * SOUND_VOL[name];
  if (audio.mode === 'buffers') {
    const b = buffers[file]; if (!b || voices > 20) return;
    const src = audio.ac.createBufferSource(), g = audio.ac.createGain(); src.buffer = b; src.playbackRate.value = r; g.gain.value = v; src.connect(g).connect(audio.out); voices++; src.onended = () => { voices--; }; src.start(audio.ac.currentTime + delay);
  } else { const el = elements[file]; if (!el) return; const go = () => { const c = el.cloneNode(); c.volume = clamp(v * tune.volume * settings.sfx, 0, 1); c.playbackRate = r; c.play().catch(() => {}); }; delay ? setTimeout(go, delay * 1000) : go(); }
}
function updateMusic() {
  if (!audio) return;
  const want = SIM.SHOPS[S.shop].id, hidden = document.visibilityState === 'hidden';
  for (const [k, el] of Object.entries(music)) {
    const on = k === want && !muted && !adMuted && !hidden && settings.music > 0;
    const vol = on ? clamp(0.3 * tune.volume * settings.music * (screen === 'play' ? 1 : 0.6) * (S.rush > 0 ? 1.25 : 1), 0, 1) : 0;
    if (musicGain[k]) musicGain[k].gain.value = vol; else el.volume = vol;
    if (on && el.playbackRate !== (S.rush > 0 ? 1.08 : 1)) el.playbackRate = S.rush > 0 ? 1.08 : 1;
    if (on && el.paused) el.play().catch(() => {});
    if (!on && !el.paused) el.pause();
  }
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = muted || adMuted ? 0 : tune.volume * settings.sfx; updateMusic(); persist(); }
const buzz = ms => { if (settings.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* ignore */ } };
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); stick = null; down.clear(); } updateMusic(); });

// ---- The world ----------------------------------------------------------------------------------
const world = new T.Scene();
world.fog = new T.Fog(0xbfe3ff, 70, 150);
const hemi = new T.HemisphereLight(0xffffff, 0xb08a66, 1.55); world.add(hemi);
const sun = new T.DirectionalLight(0xfff0d6, 1.9);
sun.castShadow = !CHEAP; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 80 });
world.add(sun, sun.target);
function applyQuality() { sun.castShadow = !CHEAP && !lowGfx(); fit(); }

const THEMES = {
  street: { sky: 0xbfe3ff, fog: 0xbfe3ff, outer: 0x8fd46a, farm: 0x9bdc72, floor: ['#f2cf9d', '#eac18a'], patio: ['#d9d2c5', '#cfc7b8'], road: 0x555b66, hemi: [0xffffff, 0xb08a66, 1.55], sun: [0xfff0d6, 1.9], wall: 0xfff4e0, trim: 0xe03131 },
  beach: { sky: 0x9fe3f5, fog: 0xbdeaf2, outer: 0xf3dba4, farm: 0xa5d96f, floor: ['#e8f4f6', '#cde8ee'], patio: ['#d8a86a', '#cc9a5c'], road: 0xe3c386, hemi: [0xffffff, 0xcfae70, 1.65], sun: [0xfff4cf, 2.0], wall: 0xffffff, trim: 0x1098ad },
  harbor: { sky: 0xa5d8ff, fog: 0xc5e4f7, outer: 0x9c8a6e, farm: 0x94c973, floor: ['#d8c3a5', '#cbb38f'], patio: ['#a9876a', '#9c7b5f'], road: 0x7b6a58, hemi: [0xffffff, 0x9a8a70, 1.6], sun: [0xfff0d6, 1.9], wall: 0xf1f3f5, trim: 0x1c3d6e },
  alpine: { sky: 0xd0ebff, fog: 0xe7f5ff, outer: 0xf1f3f5, farm: 0xb7d7a8, floor: ['#c9a27a', '#b98f66'], patio: ['#e9ecef', '#dee2e6'], road: 0xced4da, hemi: [0xffffff, 0xb0bec5, 1.7], sun: [0xfff4e6, 1.8], wall: 0x8a5a3a, trim: 0xc92a2a },
  sakura: { sky: 0xffe3ec, fog: 0xfff0f6, outer: 0xc3e6a6, farm: 0xa9d98a, floor: ['#e9d8c4', '#dcc7ae'], patio: ['#d0c4b4', '#c2b5a3'], road: 0x9c9285, hemi: [0xffffff, 0xd6b8c2, 1.7], sun: [0xfff0f6, 1.8], wall: 0xfdfdfd, trim: 0xe03131 },
  roof: { sky: 0x171335, fog: 0x1d1844, outer: 0x141029, farm: 0x35506a, floor: ['#6d5a86', '#62507a'], patio: ['#4c4466', '#453d5e'], road: 0x2b2548, hemi: [0xcfc2ff, 0x3a2a60, 1.55], sun: [0xffc9a0, 1.5], wall: 0x4a3c6e, trim: 0xff6ec7 },
};

function checker(w, d, a, b, tile) {
  const c = MOD.canvasTex(Math.round(w / tile) * 32, Math.round(d / tile) * 32, (x, cw, ch) => {
    for (let i = 0; i < cw / 32; i++) for (let j = 0; j < ch / 32; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 32, j * 32, 32, 32); x.strokeStyle = 'rgba(80,50,20,0.14)'; x.strokeRect(i * 32 + 0.5, j * 32 + 0.5, 31, 31); }
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: c })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}
const flat = (w, d, color) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), MOD.M(color)); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };

let root = null, scenery = null;
const views = new Map();   // station id -> its models
const people = new Map();  // sim object -> its model
const padViews = new Map();
let cars = [], waves = [], tide = null, snow = null, rivalView = null, kitchen = null, seasonFx = null;
// a round, soft-edged dot for snow, petals, confetti and sparks (plain points draw as squares)
let softDotTex = null;
const THEME_Z = 9.4; // where the theme's lights and hanging props sit: inside the usual camera view
function softDot() {
  if (softDotTex) return softDotTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); softDotTex = new T.CanvasTexture(cv); return softDotTex;
}
const tileViews = [];
function put(obj, x, y, z, ry = 0, parent = root) { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; }

function buildWorld() {
  if (root) { world.remove(root); }
  root = new T.Group(); world.add(root); scenery = new T.Group(); root.add(scenery);
  views.clear(); people.clear(); padViews.clear(); rivalView = null; kitchen = null; seasonFx = null; cars = []; waves = []; tide = null; snow = null; tileViews.length = 0;
  const id = SIM.SHOPS[S.shop].id, th = THEMES[id];
  world.background = new T.Color(th.sky); world.fog.color.setHex(th.fog);
  hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2]; sun.color.setHex(th.sun[0]); sun.intensity = th.sun[1];
  put(flat(220, 160, th.outer), 0, -0.04, 0, 0, scenery);
  put(flat(35.6, 10.6, th.farm), 0, 0.0, -8.4, 0, scenery);
  put(checker(35.6, 7, th.floor[0], th.floor[1], 1.2), 0, 0.012, 0.4, 0, scenery);
  put(checker(35.6, 10.2, th.patio[0], th.patio[1], 1.5), 0, 0.006, 9, 0, scenery);
  // kitchen walls: a low back-room wall at the sides, open in the middle to the farm
  const wall = (w, x, z, ry) => { put(MOD.rbox(new T.Group(), w, 1.1, 0.4, 0.08, MOD.M(th.wall), 0, 0, 0).parent, x, 0.55, z, ry, scenery); const cap = new T.Group(); MOD.box(cap, w, 0.16, 0.5, MOD.M(th.trim), 0, 0, 0); put(cap, x, 1.14, z, ry, scenery); };
  wall(10.4, -17.9, -0.6, Math.PI / 2); wall(10.4, 17.9, -0.6, Math.PI / 2);
  // stepping stones through the gaps in the fence, out to the farm
  for (const x of S.gaps.filter(g => Math.abs(g) < 16)) for (let i = 0; i < 4; i++) { const s = new T.Group(); MOD.cyl(s, 0.42 - (i % 2) * 0.07, 0.45 - (i % 2) * 0.07, 0.06, 9, MOD.M(0xcfc4ae), 0, 0, 0); put(s, x + (i % 2 ? 0.32 : -0.28), 0.03, -2.9 - i * 0.85, i, scenery); }
  { const g = S.gaps; for (let i = 0; i <= g.length; i++) { const a = i ? g[i - 1] + 0.85 : -17.9, b = i < g.length ? g[i] - 0.85 : 17.9; if (b - a > 0.8) put(MOD.fence(b - a), (a + b) / 2, 0, -3.55, 0, scenery); } }
  put(MOD.fence(35.8), 0, 0, -13.5, 0, scenery);
  for (const sx of [-1, 1]) put(MOD.fence(10), sx * 18, 0, -8.4, Math.PI / 2, scenery);
  // the street front and its surroundings
  put(flat(220, 6, th.road), 0, -0.02, 20.4, 0, scenery);
  const rnd = (() => { let s = 77 + S.shop * 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (id === 'street') {
    for (let x = -34; x <= 34; x += 4.6) { put(MOD.tree(rnd() < 0.5 ? 0x51cf66 : 0x37b24d), x + rnd() * 2, 0, -16 - rnd() * 5, 0, scenery).scale.setScalar(0.9 + rnd() * 0.5); }
    for (let i = 0; i < 18; i++) put(i % 2 ? MOD.bush() : MOD.flowers(i), (i % 2 ? 1 : -1) * (19.5 + rnd() * 5), 0, -12 + rnd() * 26, rnd() * 6, scenery);
    for (let x = -30; x <= 30; x += 12) put(MOD.lamp(false), x, 0, 16.2, 0, scenery);
    for (let i = 0; i < 3; i++) { const c = put(MOD.car([0x4dabf7, 0xffd43b, 0x69db7c][i]), -30 + i * 22, 0, 19.2 + (i % 2) * 2.4, i % 2 ? Math.PI : 0, scenery); cars.push({ m: c, v: (i % 2 ? -1 : 1) * (6 + i) }); }
    for (let x = -30; x <= 30; x += 3) put(flat(1.4, 0.16, 0xf1f3f5), x, -0.005, 20.4, 0, scenery);
  } else if (id === 'beach') {
    put(flat(220, 40, 0x22b8cf), 0, -0.015, -38, 0, scenery);
    for (let i = 0; i < 9; i++) { const f = put(flat(8 + rnd() * 16, 0.28, 0xe3fafc), (rnd() - 0.5) * 70, -0.005, -18.5 - i * 1.6, 0, scenery); waves.push({ m: f, x: f.position.x, ph: i }); }
    for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; put(MOD.palm(), s * (19.5 + rnd() * 10), 0, -14 + rnd() * 30, rnd() * 6, scenery); }
    for (let i = 0; i < 8; i++) put(MOD.umbrella([0xe03131, 0x1c7ed6, 0xf59f00, 0x7048e8][i % 4]), -26 + i * 7.4, 0, 19.5 + rnd() * 3, rnd() * 6, scenery);
    for (let x = -14; x <= 14; x += 14) put(MOD.umbrella(0x1098ad), x + 4, 0, 14.2, 0, scenery);
  } else if (id === 'harbor') {
    put(flat(220, 40, 0x1c7ed6), 0, -0.015, -38, 0, scenery);
    for (let i = 0; i < 7; i++) { const f = put(flat(8 + rnd() * 14, 0.24, 0xd0ebff), (rnd() - 0.5) * 70, -0.005, -19 - i * 1.8, 0, scenery); waves.push({ m: f, x: f.position.x, ph: i }); }
    put(flat(10, 4, 0x8a6b4e), 0, 0.0, -17, 0, scenery); // a jetty out to the boats
    for (let i = 0; i < 4; i++) { const b = put(MOD.boat([0xe03131, 0xfdfdfd, 0x1c7ed6, 0xf59f00][i]), -24 + i * 15 + rnd() * 3, 0, -23 - rnd() * 6, rnd() * 0.6 - 0.3, scenery); cars.push({ m: b, bob: i }); }
    put(MOD.lighthouse(), 26, 0, -18, 0, scenery);
    for (let i = 0; i < 16; i++) put(MOD.crate(), (i % 2 ? 1 : -1) * (19.5 + rnd() * 6), 0, -12 + rnd() * 26, rnd() * 3, scenery);
    for (let x = -30; x <= 30; x += 12) put(MOD.lamp(false), x, 0, 16.2, 0, scenery);
  } else if (id === 'sakura') {
    put(MOD.torii(), 2.8, 0, 17.5, 0, scenery);
    for (let x = -34; x <= 34; x += 4.6) put(MOD.cherryTree(), x + rnd() * 2, 0, -16 - rnd() * 5, rnd() * 3, scenery).scale.setScalar(0.9 + rnd() * 0.5);
    for (let i = 0; i < 18; i++) put(MOD.cherryTree(), (i % 2 ? 1 : -1) * (19.5 + rnd() * 8), 0, -12 + rnd() * 28, rnd() * 3, scenery).scale.setScalar(0.8 + rnd() * 0.4);
    for (const x of [-12, -4, 8, 16]) put(MOD.stoneLantern(), x, 0, 15.6, 0, scenery);
    put(MOD.koiPond(), -24, 0, 6, 0, scenery); put(MOD.koiPond(), 25, 0, -2, 0, scenery);
  } else if (id === 'alpine') {
    for (let i = 0; i < 9; i++) put(MOD.mountain(14 + rnd() * 14), -60 + i * 15 + rnd() * 6, -0.1, -42 - rnd() * 14, rnd() * 3, scenery);
    for (let x = -34; x <= 34; x += 3.8) put(MOD.pine(true), x + rnd() * 2, 0, -16 - rnd() * 6, 0, scenery).scale.setScalar(0.9 + rnd() * 0.6);
    for (let i = 0; i < 22; i++) put(MOD.pine(rnd() < 0.6), (i % 2 ? 1 : -1) * (19.5 + rnd() * 9), 0, -12 + rnd() * 28, 0, scenery).scale.setScalar(0.8 + rnd() * 0.5);
    for (let x = -30; x <= 30; x += 12) put(MOD.lamp(false), x, 0, 16.2, 0, scenery);
  } else {
    const cols = ['#3d3566', '#4a2f5e', '#2c3d68', '#53365c'];
    for (let i = 0; i < 44; i++) { const t = MOD.tower(7 + rnd() * 16, 3 + rnd() * 4, cols[i % 4]); const behind = i < 24; put(t, behind ? -46 + i * 4 + rnd() * 2 : (i % 2 ? 1 : -1) * (24 + rnd() * 18), -9 - rnd() * 4, behind ? -23 - rnd() * 16 : -16 + rnd() * 40, 0, scenery); }
    for (const [z, y] of [[-3.4, 4.6], [7.8, 4.9], [-13.2, 4.2]]) { put(MOD.stringLights(34), 0, y, z, 0, scenery); for (const x of [-17.4, 17.4]) { const pole = new T.Group(); MOD.cyl(pole, 0.09, 0.11, y, 8, MOD.M(0x2b2440), 0, y / 2, 0); put(pole, x, 0, z, 0, scenery); } }
    put(MOD.fence(35.8), 0, 0, 14.6, 0, scenery);
  }
  for (const x of [-17.2, 17.2]) for (const z of [3.4, 12.6]) put(MOD.flowers(z | 0), x, 0, z, 0, scenery);
  mergeStatic(scenery, new Set([...cars.map(c => c.m), ...waves.map(w => w.m)]));
  if (id === 'beach') { tide = new T.Mesh(new T.PlaneGeometry(36, 10.4), new T.MeshLambertMaterial({ color: 0x3bc9db, transparent: true, opacity: 0.0, depthWrite: false })); tide.rotation.x = -Math.PI / 2; tide.position.set(0, 0.05, -8.4); tide.renderOrder = 3; root.add(tide); }
  if (id === 'alpine' || id === 'sakura') { const n = CHEAP ? 300 : 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (vr() - 0.5) * 60; pos[i * 3 + 1] = vr() * 20; pos[i * 3 + 2] = (vr() - 0.5) * 50; } const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(pos, 3)); snow = new T.Points(g2, new T.PointsMaterial({ color: id === 'sakura' ? 0xffa8c5 : 0xffffff, map: softDot(), alphaTest: 0.02, size: id === 'sakura' ? 0.42 : 0.32, transparent: true, opacity: 0.9, depthWrite: false })); root.add(snow); }
  if (id === 'roof') for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), new T.MeshBasicMaterial({ color: 0xff6ec7, transparent: true, opacity: 0.8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; root.add(m); tileViews.push(m); }
  // this month's theme: lights across the patio, weather, and a few props
  const st = seasonTheme();
  // two strands: one over the dining area where the camera usually looks, one at the patio front
  for (const [z, y] of [[THEME_Z, 3.6], [13.6, 3.2]]) { put(MOD.stringLights(34, st.lights), 0, y, z, 0, scenery); for (const x of [-17.4, 17.4]) { const pole = new T.Group(); MOD.cyl(pole, 0.09, 0.09, y + 0.4, 6, MOD.M(0x343a40), 0, (y + 0.4) / 2, 0); put(pole, x, 0, z, 0, scenery); } }
  if (st.prop) for (let i = 0; i < 8; i++) { const x = -15 + i * 4.3 + (i % 2) * 0.6, k = st.prop; const m = k === 'diya' ? MOD.diya() : k === 'pumpkin' ? MOD.pumpkin() : k === 'gift' ? MOD.giftBox([0xe03131, 0x2f9e44, 0x1c7ed6][i % 3]) : k === 'lantern' ? MOD.paperLantern(0xff6b6b) : MOD.kiteToy([0xff922b, 0x40c057, 0x4dabf7, 0xf783ac][i % 4]); if (k === 'diya' || k === 'pumpkin' || k === 'gift') { if (Math.abs(x - SIM.LAYOUTS[S.shop].door) > 2.2) put(m, x, 0, 14.6, i, scenery); } else put(m, x, k === 'lantern' ? 3.0 : 5 + (i % 3), THEME_Z, 0, scenery); }
  if (st.fx && !snow) {
    const n = CHEAP ? 250 : 700, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), pal = st.fx === 'confetti' ? [0xf783ac, 0x4dabf7, 0xffd43b, 0x69db7c, 0x9775fa] : st.fx === 'sparks' ? [0xffd43b, 0xffe8a3, 0xff922b] : st.fx === 'leaves' ? [0xff922b, 0xd9480f, 0xfab005] : st.fx === 'petals' ? [0xffa8c5, 0xfcc2d7] : st.fx === 'rain' ? [0xa5d8ff] : [0xffffff];
    for (let i = 0; i < n; i++) { pos[i * 3] = (vr() - 0.5) * 60; pos[i * 3 + 1] = vr() * 20; pos[i * 3 + 2] = (vr() - 0.5) * 50; const c = new T.Color(pal[i % pal.length]); col.set([c.r, c.g, c.b], i * 3); }
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(pos, 3)); g2.setAttribute('color', new T.BufferAttribute(col, 3));
    seasonFx = new T.Points(g2, new T.PointsMaterial({ vertexColors: true, map: softDot(), alphaTest: 0.02, size: st.fx === 'rain' ? 0.2 : st.fx === 'snow' ? 0.34 : 0.4, transparent: true, opacity: st.fx === 'rain' ? 0.6 : 0.85, depthWrite: false })); seasonFx.userData.kind = st.fx; root.add(seasonFx);
  }
  baseLight = { hemi: th.hemi[2], sun: th.sun[1], sky: new T.Color(th.sky), fog: new T.Color(th.fog), night: id === 'roof' };
  // the doormat where customers come in
  const welcome = new T.Mesh(new T.PlaneGeometry(3.4, 1.5), new T.MeshLambertMaterial({ transparent: true, map: MOD.canvasTex(408, 180, (x) => { x.fillStyle = '#' + th.trim.toString(16).padStart(6, '0'); x.beginPath(); x.roundRect(0, 0, 408, 180, 36); x.fill(); x.strokeStyle = '#fff4e0'; x.lineWidth = 8; x.beginPath(); x.roundRect(16, 16, 376, 148, 26); x.stroke(); x.fillStyle = '#fff4e0'; x.font = '600 62px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WELCOME', 204, 94); }) }));
  welcome.rotation.x = -Math.PI / 2; welcome.position.set(S.door.x, 0.05, 13); welcome.receiveShadow = true; scenery.add(welcome);
  syncStations(false);
  arrow.visible = false; for (const f of flyers) { world.remove(f.m); } flyers.length = 0;
  put(chefModel, S.player.x, 0, S.player.z);
}

// ---------- fewer draw calls ----------
// Bakes every mesh under `root` that never moves into one mesh per material. `keep` holds parts that
// animate (and everything under them), which are left alone.
function mergeStatic(root, keep = new Set()) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), victims = [];
  const skip = o => { for (let p = o; p && p !== root; p = p.parent) if (keep.has(p)) return true; return false; };
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent || skip(o)) return;
    const key = o.material.uuid + (o.castShadow ? 's' : '');
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, list: [] });
    groups.get(key).list.push(o); victims.push(o);
  });
  for (const { mat, cast, list } of groups.values()) {
    if (list.length < 2) { const i = victims.indexOf(list[0]); victims.splice(i, 1); continue; }
    let n = 0; const parts = list.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o3 = 0, o2 = 0;
    for (const g of parts) { pos.set(g.attributes.position.array, o3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o2); o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2; g.dispose(); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, mat); mesh.castShadow = cast; mesh.receiveShadow = true; root.add(mesh);
  }
  for (const m of victims) m.parent.remove(m);
  return root;
}

// A person animates by part (legs, arms, head, body), so each part is merged on its own.
function mergePerson(m) {
  const u = m.userData; if (!u || !u.body) return m;
  const moving = new Set([...(u.mouth ? [u.mouth] : []), ...(u.brows || [])]);
  for (const part of [...u.legs, ...u.arms]) mergeStatic(part);
  mergeStatic(u.head, moving);
  mergeStatic(u.body, new Set([...u.legs, ...u.arms, u.head]));
  return m;
}
const chefMerge = () => mergePerson(chefModel);

// ---------- station models ----------
let chefModel = MOD.chef(meta.outfit); chefModel.scale.setScalar(1.08); mergePerson(chefModel);
function setOutfit(id) {
  meta.outfit = id; const old = chefModel; chefModel = MOD.chef(id); mergePerson(chefModel); chefModel.scale.setScalar(1.08); chefModel.rotation.y = old.rotation.y;
  if (old.parent) { old.parent.remove(old); root.add(chefModel); } popIn(chefModel); persist();
}
function popIn(m) { m.userData.pop = 0; popping.push(m); }
const popping = [];
function farmView(st) {
  const v = { group: new T.Group(), plants: [] }; const g = v.group; g.position.set(st.x, 0, st.z);
  g.add(MOD.soil(st.w, st.d, { mushroom: 0x6a4a3a, pineapple: 0xc9a86a, fish: 0x5c7c8a, truffle: 0x5c3d2e, olive: 0xa08a6a, corn: 0x9a7a4a }[st.item] || 0x8a5a34));
  return v;
}
const plotAt = (i, n, st) => { const base = S.defs[st.id].plots, cols = st.id === 'mushroom' ? 4 : 3, big = n > base; const rows = Math.ceil(n / (big ? cols * 2 : cols)), per = big ? cols * 2 : cols; return { x: -st.w / 2 + (st.w / per) * (i % per + 0.5), z: -st.d / 2 + (st.d / rows) * (Math.floor(i / per) + 0.5), s: big ? 0.8 : 1 }; };
function machineView(st) {
  const build = { mixer: MOD.mixer, press: MOD.press, oven: () => MOD.oven(0xe03131), oven2: () => MOD.oven(0xfab005), oven3: () => MOD.oven([0x2f9e44, 0x1098ad, 0x9c36b5, 0x1c3d6e, 0xc92a2a, 0xe64980][S.shop]), sauce: MOD.sauceMaker, fondue: MOD.fonduePot };
  const g = new T.Group(); g.position.set(st.x, 0, st.z);
  let model;
  if (st.id === 'cows') {
    model = new T.Group(); model.add(MOD.soil(st.w, st.d, 0xc9a86a));
    const c1 = MOD.cow(); c1.position.set(-1.2, 0, -0.3); c1.rotation.y = -0.35; const c2 = MOD.cow(); c2.position.set(1.35, 0, 0.1); c2.rotation.y = Math.PI + 0.4; c2.scale.setScalar(0.92); model.add(c1, c2);
    const trough = new T.Group(); MOD.rbox(trough, 1.5, 0.35, 0.6, 0.12, MOD.M(0x8a5a2b), 0, 0.3, 0); trough.position.set(-1.5, 0, 1.5); model.add(trough);
    model.userData.cows = [c1, c2];
  } else if (st.id === 'coop') {
    model = new T.Group(); model.add(MOD.soil(st.w, st.d, 0xb08a5a));
    const hut = new T.Group(); MOD.rbox(hut, 1.6, 1.1, 1.2, 0.1, MOD.M(0xc0392b), 0, 0.55, 0); MOD.box(hut, 1.9, 0.15, 1.5, MOD.M(0x5c3d2e), 0, 1.2, 0); hut.position.set(-1.7, 0, -0.6); model.add(hut);
    const hens = [[0.2, -0.3, 0.4], [1.4, 0.4, 2.2], [-0.4, 0.8, -0.8], [1.8, -0.6, 1.2]].map(([x, z, r], i) => { const c = MOD.chicken(i === 2 ? 0xc9773a : 0xfdfdfd); c.position.set(x, 0.1, z); c.rotation.y = r; model.add(c); return c; });
    model.userData.cows = hens;
  } else if (st.id === 'pigs') {
    model = new T.Group(); model.add(MOD.soil(st.w, st.d, 0x9a7b5a));
    const pigs = [[-1.3, -0.4, -0.4], [0.2, 0.2, 2.6], [1.5, -0.5, 0.3]].map(([x, z, r]) => { const p = MOD.pig(); p.position.set(x, 0.1, z); p.rotation.y = r; model.add(p); return p; });
    const trough = new T.Group(); MOD.rbox(trough, 1.5, 0.35, 0.6, 0.12, MOD.M(0x8a5a2b), 0, 0.3, 0); trough.position.set(-1.5, 0, 1.5); model.add(trough);
    model.userData.cows = pigs;
  } else model = build[st.id]();
  // fewer pieces to draw: everything that never moves becomes one mesh per material
  const moving = new Set(Object.values(model.userData).flatMap(v => (Array.isArray(v) ? v : [v])).filter(v => v && v.isObject3D).flatMap(v => (v.userData && v.userData.head ? [v] : [v])));
  mergeStatic(model, moving);
  g.add(model);
  const inGroup = new T.Group(), outGroup = new T.Group(); g.add(inGroup, outGroup);
  return { group: g, model, inGroup, outGroup, sig: '', puffT: 0 };
}
function stationView(st) {
  if (st.kind === 'farm') return farmView(st);
  if (st.kind === 'machine') return machineView(st);
  const g = new T.Group(); g.position.set(st.x, 0, st.z);
  const v = { group: g, sig: '' };
  if (st.flip && (st.kind === 'register' || st.kind === 'delivery')) g.scale.x = -1;
  if (st.kind === 'counter') { v.model = MOD.counter(); g.add(v.model); v.stock = new T.Group(); g.add(v.stock); const aw = new T.Group(); for (const x of [-2.6, 2.6]) MOD.cyl(aw, 0.07, 0.07, 2.9, 8, MOD.M(0x495057), x, 1.45, -0.55); MOD.awning(aw, 5.6, 3.0, -0.25, 0xe03131, 0xfff4e0, 0.95); g.add(aw); aw.traverse(o => { o.castShadow = false; }); }
  else if (st.kind === 'register') { v.model = MOD.register(); g.add(v.model); const pal = MOD.pallet(); pal.position.set(2.75, 0, -0.2); g.add(pal); v.money = new T.Group(); v.money.position.set(2.75, 0.2, -0.2); g.add(v.money); }
  else if (st.kind === 'table') { v.model = MOD.table(); g.add(v.model); }
  else if (st.kind === 'delivery') { v.model = MOD.deliveryHut(); g.add(v.model); v.scooter = MOD.scooter(); v.scooter.position.set(-6, 0, 3); g.add(v.scooter); v.scootX = -9; v.boxes = new T.Group(); v.boxes.position.set(2.4, 0, -1.2); g.add(v.boxes); const pal = MOD.pallet(); pal.position.set(2.2, 0, 2.4); g.add(pal); v.money = new T.Group(); v.money.position.set(2.2, 0.2, 2.4); g.add(v.money); }
  else if (st.kind === 'desk') { v.model = MOD.desk(); g.add(v.model); }
  else if (st.kind === 'sign') { v.model = MOD.neonSign(); g.add(v.model); }
  else if (st.kind === 'hearth') { v.model = MOD.hearth(); g.add(v.model); v.puffT = 0; }
  else if (st.kind === 'decor') { v.model = st.effect === 'patience' ? MOD.planter() : st.effect === 'tips' ? MOD.lightPost() : MOD.centerpiece(SIM.SHOPS[S.shop].id); g.add(v.model); }
  if (v.model) mergeStatic(v.model, new Set(Object.values(v.model.userData).filter(o => o && o.isObject3D)));
  return v;
}
function syncStations(animate) {
  for (const st of Object.values(S.stations)) if (!views.has(st.id)) { const v = stationView(st); views.set(st.id, v); root.add(v.group); if (animate) popIn(v.group); }
}

// ---------- Big Crust, the rival next door ----------
function syncRival(dt) {
  if (!S.rival) { if (rivalView) { root.remove(rivalView); rivalView = null; } return; }
  if (!rivalView) { const r = SIM.rivalSpot(S); rivalView = MOD.rivalShop(); rivalView.position.set(r.x + Math.sign(r.x) * 1.5, 0, r.z); rivalView.rotation.y = r.x > 0 ? -Math.PI / 2 : Math.PI / 2; root.add(rivalView); popIn(rivalView); }
  const u = rivalView.userData; u.sign.rotation.y += dt * (S.rival.gone ? 0 : S.rival.heat ? 2.2 : 0.7); u.closed.visible = !!S.rival.gone;
}
// ---------- the live kitchen: the hand-made pizza is made right on the register, in the shop ----------
const KM = {};
function kmat(k, c) { return KM[k] || (KM[k] = new T.MeshLambertMaterial({ color: c })); }
function syncKitchen(dt) {
  const on = screen === 'craft' && craft && S.stations.register;
  if (!on) { if (kitchen) { root.remove(kitchen.g); kitchen = null; } return; }
  const reg = S.stations.register;
  if (!kitchen || kitchen.id !== craft) {
    if (kitchen) root.remove(kitchen.g);
    const g = new T.Group(); g.position.set(reg.x + (reg.flip ? -1.05 : 1.05), 1.3, reg.z - 0.3); root.add(g);
    const board = new T.Mesh(new T.CylinderGeometry(0.82, 0.82, 0.06, 28), kmat('board', 0xc99a5b)); board.castShadow = true; g.add(board);
    const handle = new T.Mesh(new T.BoxGeometry(0.6, 0.06, 0.22), kmat('board', 0xc99a5b)); handle.position.set(1.05, 0, 0); g.add(handle);
    const pz = new T.Group(); g.add(pz);
    const crustMat = new T.MeshLambertMaterial({ color: 0xf3d9a4 });
    const dough = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.06, 32), crustMat); dough.position.y = 0.06; pz.add(dough);
    const rim = new T.Mesh(new T.TorusGeometry(0.66, 0.07, 8, 32), crustMat); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; pz.add(rim);
    const sauce = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.02, 32), new T.MeshLambertMaterial({ color: 0xd9361e })); sauce.position.y = 0.1; sauce.visible = false; pz.add(sauce);
    const tint = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.01, 32), new T.MeshBasicMaterial({ color: 0x3b2414, transparent: true, opacity: 0, depthWrite: false })); tint.position.y = 0.2; pz.add(tint);
    const tops = new T.Group(); pz.add(tops);
    const ring = new T.Mesh(new T.TorusGeometry(0.86, 0.05, 8, 40), new T.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    // the slicing: three dotted guides, the cuts made, and the knife
    const guides = new T.Group(); g.add(guides); const cuts = new T.Group(); g.add(cuts);
    const gm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) { const line = new T.Group(); line.rotation.y = -[0, Math.PI / 3, 2 * Math.PI / 3][i]; for (let k = -5; k <= 5; k++) { const d = new T.Mesh(new T.BoxGeometry(0.07, 0.02, 0.025), gm); d.position.set(k * 0.13, 0.2, 0); line.add(d); } for (const s of [-1, 1]) { const b = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), kmat('gold', 0xffd43b)); b.position.set(s * 0.82, 0.18, 0); line.add(b); } guides.add(line); }
    // a dark blade with a gold edge, so it reads against the cream pizza and the white guides
    const knife = new T.Group(); const blade = new T.Mesh(new T.BoxGeometry(1.7, 0.03, 0.09), new T.MeshLambertMaterial({ color: 0x212529, emissive: 0x111111 })); blade.position.y = 0.25; knife.add(blade);
    const edge = new T.Mesh(new T.BoxGeometry(1.7, 0.035, 0.022), new T.MeshBasicMaterial({ color: 0xffd43b })); edge.position.set(0, 0.255, 0.05); knife.add(edge); const hub = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.06, 12), kmat('hub', 0x343a40)); hub.position.y = 0.27; knife.add(hub); g.add(knife);
    guides.visible = knife.visible = false;
    kitchen = { g, pz, dough, crustMat, sauce, tint, tops, ring, guides, cuts, knife, id: craft, placed: -1, cutN: 0, t: 0 };
  }
  const k = kitchen, c = craft; k.t += dt;
  // the dough toss when the order starts
  const toss = Math.max(0, 1.1 - k.t); k.pz.position.y = toss > 0 ? Math.abs(Math.sin(toss * Math.PI * 1.8)) * 1.1 * toss : 0; k.pz.rotation.y += dt * (toss > 0 ? 14 : 0);
  k.sauce.visible = !!c.mySauce; k.sauce.material.color.setHex(c.mySauce === 'red' ? 0xd9361e : 0xfff0c8);
  if (k.placed !== c.placed.length) {
    k.placed = c.placed.length; while (k.tops.children.length) k.tops.remove(k.tops.children[0]);
    c.placed.forEach((it, i) => { const m = MOD.item(it); m.scale.setScalar(0.62); const a = i * 2.39996, r = 0.5 * Math.sqrt((i + 0.6) / Math.max(8, c.placed.length + 1)); m.position.set(Math.cos(a) * r, 0.13, Math.sin(a) * r); m.rotation.y = i; k.tops.add(m); });
    if (k.placed) k.tops.children[k.placed - 1].scale.setScalar(0.9);
  }
  for (const m of k.tops.children) m.scale.setScalar(lerp(m.scale.x, 0.62, 1 - Math.exp(-dt * 10)));
  k.crustMat.color.set(crustColor(c));
  const o = c.oven, burnt = o && o.x > o.zone + GOLD_W;
  k.tint.material.opacity = !o ? 0 : o.x < o.zone ? 0.2 * o.x / o.zone : burnt ? 0.2 + 0.5 * clamp((o.x - o.zone - GOLD_W) / 0.2, 0, 1) : 0.2;
  k.tint.material.color.setHex(burnt || (craftResult && craftResult.burnt) ? 0x2a1608 : 0x9a5a1e);
  const gold = o && !c.cut && o.x >= o.zone && !burnt;
  k.ring.material.opacity = gold ? 0.55 + 0.4 * Math.sin(clock.now() * 14) : 0;
  if (o && !c.cut && Math.random() < dt * 10) burst(k.g.position.x + (Math.random() - 0.5), k.g.position.y + 0.4, k.g.position.z, 1, [burnt ? 0x495057 : 0xf1f3f5], 1.2, 0.5, 0.5, 0.25);
  k.guides.visible = k.knife.visible = !!c.cut && !craftResult;
  if (c.cut) {
    k.knife.rotation.y = -c.cut.a; k.guides.children.forEach((l, i) => { l.visible = !c.cut.done.includes(i); });
    const cuts = c.cut.cuts || [];
    while (k.cutN < cuts.length) { const a = cuts[k.cutN], ok = c.cut.q[k.cutN] > 0.9; const m = new T.Mesh(new T.BoxGeometry(1.45, 0.03, 0.05), kmat(ok ? 'cutok' : 'cutbad', ok ? 0x2a1a12 : 0xc92a2a)); m.position.y = 0.17; m.rotation.y = -a; k.cuts.add(m); k.cutN++; }
  }
}
// ---------- people and what they carry ----------
function modelFor(a, kind) {
  let m = people.get(a);
  if (!m) { m = kind === 'staff' ? MOD.staff(a.role, a.id) : a.vip ? MOD.vip(a.look) : a.regular ? MOD.regular(a.regular) : a.critic ? MOD.critic(a.look) : a.judge ? MOD.judge(a.look) : a.foodie ? MOD.foodie(a.look) : MOD.customer(a.look);
    mergePerson(m);
    if (a.surfer) { const b = MOD.surfboard(); b.position.set(0, 1.1, -0.5); b.rotation.x = 0.25; m.userData.body.add(b); } people.set(a, m); root.add(m); m.position.set(a.x, 0, a.z); if (kind === 'staff') popIn(m); }
  return m;
}
const itemProto = {};
// Piles of identical things (pizzas on the counter, cash, ingredients waiting at a machine) are drawn with
// instancing: one draw per material for the whole pile instead of one per item.
let billProto = null;
const _pm = new T.Matrix4(), _pq = new T.Quaternion(), _ps = new T.Vector3(), _pp = new T.Vector3(), _pe = new T.Euler();
function protoOf(type) { return type === 'bill' ? (billProto || (billProto = mergeStatic(MOD.bill()))) : (itemProto[type] || (itemProto[type] = mergeStatic(MOD.item(type)))); }
function makePool(type, cap) {
  const proto = protoOf(type), g = new T.Group(), parts = []; proto.updateMatrixWorld(true);
  proto.traverse(o => { if (!o.isMesh) return; const im = new T.InstancedMesh(o.geometry, o.material, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.userData.base = o.matrixWorld.clone(); g.add(im); parts.push(im); });
  return { g, parts, cap };
}
function setPool(pool, list) {
  for (const im of pool.parts) { list.forEach((e, i) => { _pq.setFromEuler(_pe.set(0, e.ry || 0, 0)); _ps.setScalar(e.s || 1); _pm.compose(_pp.set(e.x, e.y, e.z), _pq, _ps).multiply(im.userData.base); im.setMatrixAt(i, _pm); }); im.count = list.length; im.instanceMatrix.needsUpdate = true; }
}
// list: [{ type, x, y, z, ry, s }]
function drawPile(group, list) {
  const pools = group.userData.pools || (group.userData.pools = {}), byType = {};
  for (const e of list) (byType[e.type] || (byType[e.type] = [])).push(e);
  for (const type in pools) if (!byType[type]) setPool(pools[type], []);
  for (const type in byType) { let pool = pools[type]; if (!pool || pool.cap < byType[type].length) { if (pool) group.remove(pool.g); pool = pools[type] = makePool(type, Math.max(8, byType[type].length * 2)); group.add(pool.g); } setPool(pool, byType[type]); }
}
const itemH = type => protoOf(type).userData.h || 0.2;
function itemClone(type) { return (itemProto[type] || (itemProto[type] = mergeStatic(MOD.item(type)))).clone(); }
// A stack in front of the chest that lags behind a little as its owner moves.
function syncStack(m, list, vx, vz, dt) {
  if (!m.userData.stack) { const s = new T.Group(); s.position.set(0, 0.92, 0.66); m.add(s); m.userData.stack = s; m.userData.lean = 0; }
  const s = m.userData.stack, sig = list.join();
  if (s.userData.sig !== sig) {
    s.userData.sig = sig; s.clear(); let y = 0;
    list.forEach((type, i) => { const it = itemClone(type); it.position.y = y; it.rotation.y = ((i * 37) % 9 - 4) * 0.04; y += MOD.item.h?.[type] || (itemProto[type].userData.h || 0.2); s.add(it); });
  }
  const sp = Math.hypot(vx, vz); m.userData.lean = lerp(m.userData.lean, clamp(sp / 14, 0, 0.5), 1 - Math.exp(-dt * 6));
  s.children.forEach((c, i) => { c.position.z = -m.userData.lean * i * i * 0.007 + Math.sin(clock.now() * 7 + i * 0.5) * 0.004 * i * (sp > 1 ? 1 : 0.15); });
}
function animatePerson(m, moving, speed, carrying, t, seed) {
  const u = m.userData, w = moving ? Math.sin(t * (speed * 1.75) + seed) : 0;
  u.legs[0].rotation.x = w * 0.75; u.legs[1].rotation.x = -w * 0.75;
  u.arms[0].rotation.x = carrying ? -1.35 : -w * 0.6; u.arms[1].rotation.x = carrying ? -1.35 : w * 0.6;
  u.body.position.y = moving ? Math.abs(w) * 0.08 : Math.sin(t * 2.2 + seed) * 0.012;
}
const turn = (m, face, dt) => { let d = face - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * (1 - Math.exp(-dt * 14)); };

// ---------- flying items, money and sparkle ----------
const flyers = [];
function fly(mesh, from, to, dur = 0.2, arc = 1.2, done) { const m = mesh; world.add(m); m.position.copy(from); flyers.push({ m, from: from.clone(), to, t: 0, dur, arc, done }); }
const bitGeo = new T.PlaneGeometry(0.2, 0.2), bits = [];
for (let i = 0; i < 240; i++) { const m = new T.Mesh(bitGeo, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, transparent: true })); m.visible = false; world.add(m); bits.push({ m, life: 0 }); }
let bitNext = 0;
function burst(x, y, z, n, colors, speed, up, size = 1, life = 1, gravity = 9) {
  for (let i = 0; i < n; i++) { const b = bits[bitNext = (bitNext + 1) % bits.length]; Object.assign(b, { x, y, z, vx: (vr() - 0.5) * speed, vy: up * (0.4 + vr()), vz: (vr() - 0.5) * speed, life: life * (0.6 + vr() * 0.6), g: gravity, spin: 3 + vr() * 8 }); b.m.material.color.setHex(colors[Math.floor(vr() * colors.length)]); b.m.scale.setScalar(size * (0.6 + vr() * 0.7)); b.m.visible = true; }
}
const puffs = [];
const puffGeo = new T.SphereGeometry(0.22, 8, 6);
function smoke(x, y, z) { const m = new T.Mesh(puffGeo, new T.MeshBasicMaterial({ color: 0xf1f3f5, transparent: true, opacity: 0.5, depthWrite: false })); m.scale.setScalar(0.7); m.position.set(x, y, z); world.add(m); puffs.push({ m, life: 1.2 }); }
function updateFx(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; const k = clamp(f.t / f.dur, 0, 1), to = typeof f.to === 'function' ? f.to() : f.to; f.m.position.lerpVectors(f.from, to, k); f.m.position.y += Math.sin(k * Math.PI) * f.arc; f.m.rotation.y += dt * 8; if (k >= 1) { world.remove(f.m); flyers.splice(i, 1); if (f.done) f.done(); } }
  for (const b of bits) { if (b.life <= 0) continue; b.life -= dt; if (b.life <= 0) { b.m.visible = false; continue; } b.vy -= b.g * dt; b.vx *= 0.985; b.vz *= 0.985; b.x += b.vx * dt; b.y = Math.max(0.05, b.y + b.vy * dt); b.z += b.vz * dt; b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.spin * dt; b.m.rotation.y += b.spin * 0.7 * dt; b.m.material.opacity = Math.min(1, b.life * 2.5); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt; p.m.position.y += dt * 1.1; p.m.position.x += dt * 0.35; p.m.scale.multiplyScalar(1 + dt * 0.9); p.m.material.opacity = Math.max(0, p.life * 0.42); if (p.life <= 0) { world.remove(p.m); p.m.material.dispose(); puffs.splice(i, 1); } }
  for (let i = popping.length - 1; i >= 0; i--) { const m = popping[i]; m.userData.pop += dt * 2.6; const k = m.userData.pop; const base = m === chefModel ? 1.08 : 1; if (k >= 1) { m.scale.setScalar(base); popping.splice(i, 1); } else m.scale.setScalar(base * Math.max(0.01, 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.5 - Math.pow(1 - k, 3))); }
}

// ---------- unlock squares and the guide arrow ----------
const arrow = new T.Group();
{ const mat = new T.MeshBasicMaterial({ color: 0xffd43b }); const cone = new T.Mesh(new T.ConeGeometry(0.55, 0.8, 4), mat); cone.rotation.x = Math.PI; cone.position.y = 0.1; const shaft = new T.Mesh(new T.BoxGeometry(0.34, 0.65, 0.34), mat); shaft.position.y = 0.8; arrow.add(cone, shaft); }
world.add(arrow);
function padTexture(u, left, progress) {
  return MOD.canvasTex(320, 270, (x) => drawPad(x, u, left, progress));
}
function drawPad(x, u, left, progress) {
  x.clearRect(0, 0, 320, 270);
  x.beginPath(); x.roundRect(10, 10, 300, 250, 44); x.fillStyle = 'rgba(255,255,255,0.9)'; x.fill();
  if (progress > 0) { x.save(); x.beginPath(); x.roundRect(10, 10, 300, 250, 44); x.clip(); x.fillStyle = 'rgba(105,219,124,0.75)'; x.fillRect(10, 260 - 250 * progress, 300, 250 * progress); x.restore(); }
  x.setLineDash([26, 18]); x.lineWidth = 10; x.strokeStyle = '#2f9e44'; x.beginPath(); x.roundRect(22, 22, 276, 226, 34); x.stroke(); x.setLineDash([]);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#212529';
  const label = unlockLabel(S, u.id), words = label.split(' '), lines = label.length > 12 && words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [label];
  x.font = '600 38px Fredoka, sans-serif'; lines.forEach((l) => { const w = x.measureText(l).width; if (w > 280) x.font = `600 ${Math.floor(38 * 280 / w)}px Fredoka, sans-serif`; }); lines.forEach((l, i) => x.fillText(l, 160, (lines.length > 1 ? 68 : 90) + i * 40));
  x.fillStyle = '#2f9e44'; x.beginPath(); x.roundRect(58, 168, 62, 38, 6); x.fill(); x.fillStyle = '#d3f9d8'; x.beginPath(); x.arc(89, 187, 11, 0, 7); x.fill();
  x.fillStyle = '#1b5e20'; x.font = '600 54px Fredoka, sans-serif'; x.textAlign = 'left'; x.fillText(fmt(left), 136, 190);
}
function syncPads() {
  const want = SIM.nextUnlocks(S), ids = new Set(want.map(u => u.id));
  for (const [id, p] of padViews) if (!ids.has(id)) { root.remove(p.mesh); padViews.delete(id); }
  for (const u of want) {
    const at = SIM.padOf(S, u.id), cost = SIM.costOf(S, u), left = cost - (S.paid[u.id] || 0);
    let p = padViews.get(u.id);
    if (!p) { const mesh = new T.Mesh(new T.PlaneGeometry(2.45, 2.07), new T.MeshBasicMaterial({ map: padTexture(u, left, 0), transparent: true, depthWrite: false })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, 0.24, at.z); mesh.renderOrder = 2; root.add(mesh); p = { mesh, left }; padViews.set(u.id, p); popIn(mesh); }
    if (p.left !== left) { p.left = left; drawPad(p.mesh.material.map.userData.canvas.getContext('2d'), u, left, 1 - left / cost); p.mesh.material.map.needsUpdate = true; }
  }
}

// ---------- keeping the 3D scene in step with the rules ----------
const V = (x, y, z) => new T.Vector3(x, y, z);
const handOf = a => V(a.x + Math.sin(a.face || 0) * 0.66, 1.1 + Math.min(a.carry ? a.carry.length : 0, 14) * 0.18, a.z + Math.cos(a.face || 0) * 0.66);
function stack(group, types, cols, dx, y0, gap) {
  drawPile(group, types.map((type, i) => ({ type, x: (i % cols) * dx - (cols - 1) * dx / 2, y: y0 + Math.floor(i / cols) * gap, z: 0 })));
}
function syncWorld(dt) {
  const t = S.t;
  syncStations(true); syncPads(); syncRival(dt); syncKitchen(dt);
  for (const st of Object.values(S.stations)) {
    const v = views.get(st.id);
    if (st.kind === 'farm') {
      while (v.plants.length < st.plots.length) { const pl = MOD.plant(st.item); mergeStatic(pl.userData.fruit); mergeStatic(pl, new Set([pl.userData.fruit])); pl.traverse(o => { o.castShadow = false; }); v.group.add(pl); v.plants.push(pl); v.layout = 0; }
      if (v.layout !== st.plots.length) { v.layout = st.plots.length; v.plants.forEach((pl, i) => { const at = plotAt(i, st.plots.length, st); pl.position.set(at.x, 0.18, at.z); pl.userData.base = at.s; pl.scale.setScalar(at.s); }); }
      v.plants.forEach((pl, i) => { const g = st.plots[i]; const f = pl.userData.fruit; f.scale.setScalar(g >= 1 ? 1 : 0.12 + g * 0.55); f.visible = g > 0.12; f.rotation.z = Math.sin(t * 1.8 + i) * 0.04; });
    } else if (st.kind === 'machine') {
      const needs = Object.keys(st.need), sig = needs.map(n => st.have[n]).join() + '|' + st.ready;
      if (v.sig !== sig) {
        v.sig = sig; const ins = [], outs = [];
        needs.forEach((n, k) => { for (let i = 0; i < Math.min(8, st.have[n]); i++) ins.push({ type: n, x: -st.w / 2 - 0.05 + k * 0.62, y: 0.1 + Math.floor(i / 2) * itemH(n) * 0.9, z: st.d / 2 - 0.05 + (i % 2) * 0.45, s: 0.72 }); });
        // finished food waits in two short piles
        for (let i = 0; i < st.ready; i++) outs.push({ type: st.out, x: st.w / 2 - 0.5 + (i % 2) * 0.58, y: 0.12 + Math.floor(i / 2) * itemH(st.out), z: st.d / 2 + 0.1, s: 0.85 });
        drawPile(v.inGroup, ins); drawPile(v.outGroup, outs);
      }
      const busy = st.work > 0, u = v.model.userData;
      if (u.fire) { u.fire.visible = busy; u.fire.children.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 11 + i * 2)) * 0.55; }); v.puffT -= dt; if (busy && v.puffT <= 0) { v.puffT = 0.45; smoke(st.x + u.chimney.x, u.chimney.y, st.z + u.chimney.z); } }
      if (u.whisk && busy) { u.whisk.rotation.y += dt * 14; v.model.position.x = Math.sin(t * 45) * 0.012; }
      if (u.screw) { u.screw.position.y = 2.2 - (busy ? Math.abs(Math.sin(t * 5)) * 0.3 : 0); if (busy) u.screw.rotation.y += dt * 4; }
      if (u.cows) u.cows.forEach((c, i) => { c.userData.head.rotation.z = busy ? -0.5 + Math.sin(t * 6 + i * 2) * 0.12 : Math.sin(t * 1.3 + i * 3) * 0.08; });
    } else if (st.kind === 'counter') {
      const sig = S.menu.map(k => st.stock[k]).join();
      if (v.sig !== sig) { v.sig = sig; const list = []; S.menu.forEach((k, c) => { for (let i = 0; i < st.stock[k]; i++) list.push({ type: k, x: -1.7 + c * 1.7 + (i % 2) * 0.04, y: 1.14 + Math.floor(i / 2) * 0.17, z: i % 2 ? -0.3 : 0.3, s: 0.88 }); }); drawPile(v.stock, list); }
    } else if (st.kind === 'register' || st.kind === 'delivery') {
      const key = st.kind === 'register' ? 'register' : 'delivery', n = Math.min(72, Math.ceil(S.cash[key] / (6 * SIM.TIERS[S.tier])));
      if (v.cashN !== n) { v.cashN = n; const list = []; for (let i = 0; i < n; i++) list.push({ type: 'bill', x: -0.56 + (i % 3) * 0.56, y: 0.07 + Math.floor(i / 12) * 0.13, z: -0.5 + (Math.floor(i / 3) % 4) * 0.32 }); drawPile(v.money, list); }
      if (st.kind === 'delivery') {
        const o = S.order, target = o ? -3.4 : -16; v.scootX = lerp(v.scootX, target, 1 - Math.exp(-dt * 2.4)); v.scooter.position.set(v.scootX, o && Math.abs(v.scootX - target) > 0.5 ? Math.abs(Math.sin(t * 20)) * 0.04 : 0, 2.9); v.scooter.visible = v.scootX > -14;
        const sig = o ? o.item + o.got : ''; if (v.sig !== sig) { v.sig = sig; stack(v.boxes, o ? Array(o.got).fill(o.item) : [], 1, 0, 0.1, 0.17); }
      }
    } else if (st.kind === 'table') { v.model.userData.mess.visible = st.state === 'dirty'; v.model.userData.meal.visible = st.state === 'taken' && st.eat > 0; }
    else if (st.kind === 'desk') { v.model.userData.arrow.position.y = 2.35 + Math.sin(t * 3) * 0.14; v.model.userData.arrow.rotation.y = t * 1.5; }
    else if (st.kind === 'sign') v.model.userData.slice.rotation.z = t * 0.8;
    else if (st.kind === 'decor' && v.model.userData.ball) v.model.userData.ball.rotation.y = t * 1.5;
    else if (st.kind === 'hearth') { const u = v.model.userData, lit = st.fuel > 0; u.fire.visible = lit; u.fire.scale.setScalar(0.5 + Math.min(1, st.fuel / 4) * 0.7); u.fire.children.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.6; }); v.puffT -= dt; if (lit && v.puffT <= 0) { v.puffT = 0.6; smoke(st.x, 3.1, st.z - 0.3); } }
  }
  // the chef
  const p = S.player;
  if (chefModel.parent !== root) root.add(chefModel);
  chefModel.position.set(p.x, 0, p.z); turn(chefModel, p.face, dt);
  const sp = Math.hypot(p.vx, p.vz);
  animatePerson(chefModel, p.moving, Math.max(4, sp), p.carry.length > 0, t, 0);
  // in the live kitchen the chef works the pizza: arms up for the dough toss, then busy hands
  if (kitchen && screen === 'craft' && chefModel.userData.arms) {
    const ar = chefModel.userData.arms, tossing = kitchen.t < 1.1, busy = craft && !craftResult;
    ar.forEach((a, i) => { a.rotation.x = tossing ? -2.7 + Math.sin(kitchen.t * 11) * 0.35 : busy ? -1.25 + Math.sin(t * 9 + i * Math.PI) * 0.3 : -0.4; });
    const kg = kitchen.g.position; chefModel.rotation.y = Math.atan2(kg.x - p.x, kg.z - p.z);
  }
  syncStack(chefModel, p.carry, p.vx, p.vz, dt);
  if (p.moving && screen === 'play') { chefModel.userData.stepT = (chefModel.userData.stepT || 0) - dt; if (chefModel.userData.stepT <= 0) { chefModel.userData.stepT = 0.28; sfx('step'); if (S.boost.speed > 0) burst(p.x, 0.15, p.z, 3, [0x8ce9ff, 0xffffff], 1.5, 1, 0.8, 0.4); } }
  // staff and customers
  const alive = new Set([...S.staff, ...S.customers]);
  for (const [a, m] of people) if (!alive.has(a)) { root.remove(m); people.delete(a); }
  for (const w of S.staff) { const m = modelFor(w, 'staff'); m.position.set(w.x, 0, w.z); turn(m, w.face || 0, dt); animatePerson(m, w.moving, P.staffSpeed, w.carry.length > 0, t, w.id); syncStack(m, w.carry, w.moving ? 3 : 0, 0, dt); }
  for (const c of S.customers) {
    const m = modelFor(c, 'customer'), sitting = c.state === 'eat';
    m.position.set(c.x, sitting ? 0.05 : 0, c.z); turn(m, c.face || 0, dt); animatePerson(m, c.moving && !sitting, P.customerSpeed, c.state === 'leave' && !c.table, t, c.id);
    if (sitting) { m.userData.legs.forEach(l => { l.rotation.x = -1.4; }); m.userData.arms[0].rotation.x = -1.2 + Math.sin(t * 8 + c.id) * 0.4; }
    // the face: a smile, a flat mouth, or a frown with angry brows
    const mood = c.left ? 0 : c.state === 'queue' && c.patienceMax ? c.patience / c.patienceMax : 1, u = m.userData;
    if (u.mouth) { u.mouth.rotation.z = mood > 0.3 ? Math.PI : 0; u.mouth.position.y = mood > 0.3 ? -0.09 : -0.14; u.mouth.scale.y = mood > 0.6 || mood <= 0.3 ? 1 : 0.2; u.brows.forEach((b, k) => { b.visible = mood <= 0.3; b.rotation.z = (k ? -1 : 1) * 0.45; }); }
    if (c.left && !c.moving) { /* standing still when leaving: nothing */ }
    syncStack(m, c.state === 'leave' && !c.table && !c.left ? Array(Math.min(3, c.want.count)).fill(c.want.item) : [], 0, 0, dt);
  }
  for (const c of cars) { if (c.bob !== undefined) { c.m.position.y = Math.sin(t * 1.4 + c.bob) * 0.12; c.m.rotation.z = Math.sin(t * 1.1 + c.bob) * 0.05; continue; } c.m.position.x += c.v * dt; if (c.m.position.x > 36) c.m.position.x = -36; if (c.m.position.x < -36) c.m.position.x = 36; }
  for (const w of waves) w.m.position.x = w.x + Math.sin(t * 0.5 + w.ph) * 1.6;
  // beach: the tide rolls over the farm; alpine: snow, heavy in a storm; roof: DJ tiles
  const ev = S.event;
  if (tide) { const want = ev && ev.type === 'tide' ? (ev.warn ? 0.15 + Math.sin(t * 8) * 0.1 : 0.7) : 0; tide.material.opacity = lerp(tide.material.opacity, want, 1 - Math.exp(-dt * 3)); tide.position.y = 0.05 + tide.material.opacity * 0.5; tide.visible = tide.material.opacity > 0.01; }
  // weather stays out of the close kitchen camera, so nothing drifts over the pizza
  if (seasonFx) seasonFx.visible = screen !== 'craft'; if (snow) snow.visible = screen !== 'craft';
  if (seasonFx) { const k = seasonFx.userData.kind, a = seasonFx.geometry.attributes.position, sp = k === 'rain' ? 16 : k === 'sparks' ? -1.2 : k === 'snow' ? 2.2 : 1.4, sway = k === 'rain' ? 1 : 0.8; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - sp * dt, x = a.getX(i) + Math.sin(clock.now() * 1.3 + i) * sway * dt; if (y < 0) y += 20; if (y > 20) y -= 20; a.setY(i, y); a.setX(i, x); } a.needsUpdate = true; seasonFx.position.set(camAt.x, 0, camAt.z); }
  if (snow) { const storm = ev && (ev.type === 'storm' || ev.type === 'bloom') && !ev.warn, a = snow.geometry.attributes.position, sp = storm ? 9 : 2.5; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - sp * dt, x = a.getX(i) + (storm ? 6 : 0.5) * dt * (0.5 + (i % 7) / 7); if (y < 0) y += 20; if (x > 30) x -= 60; a.setY(i, y); a.setX(i, x); } a.needsUpdate = true; snow.material.opacity = storm ? 1 : SIM.SHOPS[S.shop].id === 'sakura' ? 0.25 : 0.55; snow.position.set(camAt.x, 0, camAt.z); }
  tileViews.forEach((m, i) => { const tl = S.tiles[i]; m.visible = !!tl; if (tl) { m.position.set(tl.x, 0.06, tl.z); const k = tl.t / tl.max; m.material.color.setHSL((t * 0.5 + i * 0.25) % 1, 0.9, 0.6); m.material.opacity = 0.45 + Math.abs(Math.sin(t * 6)) * 0.45; m.scale.setScalar(0.7 + 0.3 * k); } });
  // day turns to evening and back (the rooftop is always night)
  if (baseLight) {
    const night = baseLight.night ? 0 : (1 - Math.cos(t / 300 * Math.PI * 2)) / 2, k = 1 - night * 0.45, stormDim = snow && ev && ev.type === 'storm' && !ev.warn ? 0.75 : 1;
    hemi.intensity = baseLight.hemi * k * stormDim; sun.intensity = baseLight.sun * (1 - night * 0.6) * stormDim;
    world.background.copy(baseLight.sky).lerp(DUSK, night * 0.75); world.fog.color.copy(baseLight.fog).lerp(DUSK, night * 0.7);
  }
}
let baseLight = null;
const DUSK = new T.Color(0x3b3a72);

// ---------- camera ----------
const camAt = new T.Vector3(-2, 0, 0.5);
let camZoom = 1, shake = 0, camLift = 0;
// The live kitchen's "line cam": a small second view of the queue, so you see who is waiting while you cook.
// rect is in HUD coordinates; the HUD draws only a frame around it.
const pipCam = new T.PerspectiveCamera(42, 1.6, 0.5, 120), pipAt = new T.Vector3();
function lineCamRect() {
  if (!(kitchen && screen === 'craft')) return null;
  return PORTRAIT ? { x: W - 236, y: 404, w: 220, h: 150 } : { x: 16, y: 506, w: 290, h: 170 };
}
function renderLineCam() {
  const r = lineCamRect(); if (!r) return;
  const line = S.queue.filter(c => !c.crafting).slice(0, 4), spots = line.length ? line : [SIM.queueSpot(0), SIM.queueSpot(2)];
  let x = 0, z = 0; for (const c of spots) { x += c.x; z += c.z; } x /= spots.length; z /= spots.length;
  pipAt.lerp(V(x, 1, z), pipAt.lengthSq() ? 0.12 : 1);
  // from the counter side, a little above, so the faces show
  pipCam.position.set(pipAt.x + 2.6, 4.2, pipAt.z - 5.2); pipCam.lookAt(pipAt.x, 0.9, pipAt.z + 0.6);
  pipCam.aspect = r.w / r.h; pipCam.updateProjectionMatrix();
  const k = parseFloat(worldCanvas.style.width) / W, vx = r.x * k, vy = (H - r.y - r.h) * k, vw = r.w * k, vh = r.h * k;
  renderer.setScissorTest(true); renderer.setScissor(vx, vy, vw, vh); renderer.setViewport(vx, vy, vw, vh);
  renderer.render(world, pipCam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, parseFloat(worldCanvas.style.width), parseFloat(worldCanvas.style.height));
}
// a short look over at Big Crust next door (when it opens, lures someone away, or closes)
let rivalPeek = 0, rivalPeekNext = 0;
function peekRival(len = 2.2, force = false) { if (!S.rival || (!force && clock.now() < rivalPeekNext)) return; rivalPeek = len; rivalPeekNext = clock.now() + 75; }
function updateCamera(dt) {
  const p = S.player, title = screen === 'title';
  // on the title the shop sits right of the logo (landscape) or under it (portrait)
  const want = title ? (PORTRAIT ? V(-1 + Math.sin(clock.now() * 0.12) * 4, 0, -2.5) : V(-9 + Math.sin(clock.now() * 0.12) * 3, 0, 0.5))
    : PORTRAIT ? V(clamp(p.x, -12.5, 12.5), 0, clamp(p.z - 0.4, -6, 7)) : V(clamp(p.x, -9.5, 9.5), 0, clamp(p.z - 0.8, -6.5, 6.5));
  if (rivalPeek > 0) { rivalPeek -= dt; if (screen === 'play' && S.rival) { const r = SIM.rivalSpot(S); want.set(r.x * (PORTRAIT ? 0.95 : 0.8), 0, r.z - (PORTRAIT ? 1.5 : 3)); } }
  const live = kitchen && screen === 'craft';
  if (live) want.set(kitchen.g.position.x, 0, kitchen.g.position.z - (PORTRAIT ? 0.2 : 0.35));
  camAt.lerp(want, params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 5));
  camZoom = lerp(camZoom, (title ? 1.38 : live ? (PORTRAIT ? 0.3 : 0.29) : 1) * (PORTRAIT ? 1.28 : 1), params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 2.5));
  shake = Math.max(0, shake - dt * 2.5); const sx = (vr() - 0.5) * shake * 0.5, sz = (vr() - 0.5) * shake * 0.5;
  camLift = lerp(camLift, live ? 1.2 : 0, params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 4));
  camera.position.set(camAt.x + sx, camLift + 19.5 * camZoom, camAt.z + 15.5 * camZoom + sz); camera.lookAt(camAt.x + sx, camLift, camAt.z + sz);
  sun.position.set(camAt.x - 9, 24, camAt.z + 11); sun.target.position.set(camAt.x, 0, camAt.z);
}
const projV = new T.Vector3();
function toScreen(x, y, z) { projV.set(x, y, z).project(camera); return { x: (projV.x + 1) / 2 * W, y: (1 - projV.y) / 2 * H, front: projV.z < 1 }; }

// Small pictures of each food, rendered from the real models, for speech bubbles and signs.
const icons = {};
function makeIcons() {
  const size = 128, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x9a7a60, 1.8)); const d = new T.DirectionalLight(0xffffff, 1.6); d.position.set(-2, 4, 3); sc.add(d);
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 20);
  for (const type of SIM.ITEMS) {
    const m = MOD.item(type); if (SIM.PIZZAS.includes(type)) m.rotation.y = 0.5; else if (type === 'wheat') m.rotation.y = 0.9;
    sc.add(m); const box = new T.Box3().setFromObject(m), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()).length();
    cam.position.set(c.x, c.y + s * 1.5, c.z + s * 1.55); cam.lookAt(c); r.render(sc, cam);
    const img = new Image(); img.src = r.domElement.toDataURL(); icons[type] = img; sc.remove(m);
  }
  // chef outfits for the wardrobe
  cam.fov = 30; cam.updateProjectionMatrix();
  for (const id of Object.keys(MOD.OUTFITS)) {
    const m = MOD.chef(id); m.rotation.y = 0.45; sc.add(m);
    cam.position.set(0, 1.55, 4.6); cam.lookAt(0, 1.2, 0); r.render(sc, cam);
    const img = new Image(); img.src = r.domElement.toDataURL(); outfitIcons[id] = img; sc.remove(m);
  }
  r.dispose(); r.forceContextLoss();
}
const outfitIcons = {};
