// Slice Street v1.9
// The whole pizzeria as rules with no drawing: the game and tools/bot.mjs run this same code, so the
// bot can prove every unlock is reachable and measure how long a shop takes. World units are metres;
// +x is right, +z is toward the street.
(function (root) {
  'use strict';

  const ITEMS = ['wheat', 'tomato', 'dough', 'milk', 'cheese', 'mushroom', 'pineapple', 'ham', 'chili', 'sauce', 'olive', 'fish', 'truffle', 'fondue', 'corn', 'chicken', 'pizza', 'cheesy', 'veggie', 'hawaii', 'spicy', 'seafood', 'royale', 'teriyaki'];
  const PIZZAS = ['pizza', 'cheesy', 'veggie', 'hawaii', 'spicy', 'seafood', 'royale', 'teriyaki'];
  const PRICE = { pizza: 12, cheesy: 24, veggie: 38, hawaii: 46, spicy: 50, seafood: 54, royale: 60, teriyaki: 66 };
  // Prices and costs grow with how many shops you have finished in this franchise run, not with which
  // location you pick, so every location on the city map is a fair choice.
  const TIERS = [1, 2.5, 6, 14, 30, 60];

  // Five locations. Each has its own crop, its own extra station, a three-part signature pizza, its own
  // floor plan, and a perk that stays with you once the location is finished.
  const SHOPS = [
    { id: 'street', name: 'Corner Slice', crop: 'mushroom', unique: null, special: 'veggie', recipe: { dough: 1, mushroom: 1 }, perk: 'fans', map: { x: 0.2, y: 0.6 } },
    { id: 'beach', name: 'Beach Pizzeria', crop: 'pineapple', unique: 'pigs', special: 'hawaii', recipe: { dough: 1, pineapple: 1, ham: 1 }, perk: 'tips', map: { x: 0.4, y: 0.8 } },
    { id: 'roof', name: 'Rooftop Nights', crop: 'chili', unique: 'sauce', special: 'spicy', recipe: { dough: 1, sauce: 1, cheese: 1 }, perk: 'vip', map: { x: 0.5, y: 0.42 } },
    { id: 'harbor', name: 'Harbor Market', crop: 'olive', unique: 'pier', special: 'seafood', recipe: { dough: 1, fish: 1, olive: 1 }, perk: 'ship', map: { x: 0.82, y: 0.7 } },
    { id: 'alpine', name: 'Alpine Chalet', crop: 'truffle', unique: 'fondue', special: 'royale', recipe: { dough: 1, truffle: 1, fondue: 1 }, perk: 'cozy', map: { x: 0.76, y: 0.18 } },
    { id: 'sakura', name: 'Sakura Garden', crop: 'corn', unique: 'coop', special: 'teriyaki', recipe: { dough: 1, corn: 1, chicken: 1 }, perk: 'zen', map: { x: 0.16, y: 0.2 } },
  ];
  const STAR_BONUS = 0.15; // each franchise star: +15% on every sale, forever
  const NAMES = Object.fromEntries(ITEMS.map(i => [i, i]));

  // What each thing is and how big it is. Where it stands comes from the shop's floor plan (LAYOUTS).
  // farm: ripe plots that regrow. machine: inputs -> one output.
  const KINDS = {
    wheat: { kind: 'farm', item: 'wheat', w: 5.4, d: 4.4, plots: 6, grow: 3.4 },
    wheat2: { kind: 'plots', of: 'wheat', plots: 6 },
    tomato: { kind: 'farm', item: 'tomato', w: 5.4, d: 4.4, plots: 6, grow: 3.8 },
    tomato2: { kind: 'plots', of: 'tomato', plots: 6 },
    cows: { kind: 'machine', out: 'milk', need: { wheat: 1 }, time: 3.2, w: 5.4, d: 3.6 },
    mushroom: { kind: 'farm', item: 'crop', w: 5.4, d: 4.4, plots: 8, grow: 4.4 }, // the shop's own crop
    pigs: { kind: 'machine', out: 'ham', need: { wheat: 1 }, time: 3.6, w: 5.4, d: 3.6 },
    coop: { kind: 'machine', out: 'chicken', need: { wheat: 1 }, time: 3.4, w: 5.4, d: 3.6 }, // sakura: chickens for the teriyaki
    pier: { kind: 'farm', item: 'fish', w: 5.4, d: 4.4, plots: 6, grow: 4.8 },
    sauce: { kind: 'machine', out: 'sauce', need: { chili: 1 }, time: 2.6, w: 2.6, d: 2 },
    hearth: { kind: 'hearth', w: 2.4, d: 1.6 },
    decor1: { kind: 'decor', effect: 'patience', w: 1.6, d: 1.2 }, decor2: { kind: 'decor', effect: 'tips', w: 1.2, d: 1.2 }, decor3: { kind: 'decor', effect: 'fame', w: 2, d: 2 }, // alpine: a fireplace fed with wheat straw; keeps guests warm in a snowstorm
    fondue: { kind: 'machine', out: 'fondue', need: { cheese: 1 }, time: 2.8, w: 2.6, d: 2.2 },
    mixer: { kind: 'machine', out: 'dough', need: { wheat: 1 }, time: 1.7, w: 2.4, d: 2 },
    press: { kind: 'machine', out: 'cheese', need: { milk: 1 }, time: 2.4, w: 2.4, d: 2 },
    oven: { kind: 'machine', out: 'pizza', need: { dough: 1, tomato: 1 }, time: 3.4, w: 3, d: 2.2 },
    oven2: { kind: 'machine', out: 'cheesy', need: { dough: 1, cheese: 1 }, time: 4, w: 3, d: 2.2 },
    oven3: { kind: 'machine', out: 'special', need: {}, time: 4.6, w: 3, d: 2.2 },
    counter: { kind: 'counter', w: 5.4, d: 1.5 },
    register: { kind: 'register', w: 2.6, d: 1.5 },
    table1: { kind: 'table', w: 2, d: 2 }, table2: { kind: 'table', w: 2, d: 2 }, table3: { kind: 'table', w: 2, d: 2 }, table4: { kind: 'table', w: 2, d: 2 },
    delivery: { kind: 'delivery', w: 3.2, d: 2.2 },
    desk: { kind: 'desk', w: 2, d: 1.2 },
    sign: { kind: 'sign', w: 4, d: 1 },
    cashier: { kind: 'hire', role: 'cashier' }, farmer: { kind: 'hire', role: 'farmer' }, baker: { kind: 'hire', role: 'baker' },
    farmer2: { kind: 'hire', role: 'farmer' }, waiter: { kind: 'hire', role: 'waiter' },
  };
  // Floor plans: x, z of every station. North (z < -3.5) is the farm, the row at z = -1.2 holds the
  // machines and ovens, the shop floor and patio are south. `flip` mirrors the register and delivery hut.
  const LAYOUTS = [
    { door: 2.5, flip: false, at: { wheat: [-13, -9.5], tomato: [-5.5, -9.5], cows: [4, -9.8], mushroom: [13, -9.5],
      mixer: [-12.5, -1.2], oven: [-5.5, -1.2], oven2: [0.5, -1.2], oven3: [6.2, -1.2], press: [11.5, -1.2],
      counter: [-4.5, 4.6], register: [1.6, 4.6], table1: [8.2, 5.4], table2: [12.6, 5.4], table3: [8.2, 10], table4: [12.6, 10], delivery: [-13.5, 7], desk: [-15.4, 3.8], sign: [-3.6, 11.8], decor1: [-9, 12.6], decor2: [15.8, 2.4], decor3: [-16.2, 11.8],
      farmer: [-9, -4.6], farmer2: [8.8, -4.6], baker: [-2.6, 1.6], waiter: [10.4, 2.8] } },
    { door: -2.5, flip: true, at: { pigs: [-13.5, -9.8], mushroom: [-7, -9.5], cows: [-0.5, -9.8], tomato: [6, -9.5], wheat: [12.5, -9.5],
      press: [-11.5, -1.2], oven3: [-6.2, -1.2], oven2: [-0.5, -1.2], oven: [5.5, -1.2], mixer: [12.5, -1.2],
      register: [-1.6, 4.6], counter: [4.5, 4.6], table1: [-8.2, 5.4], table2: [-12.6, 5.4], table3: [-8.2, 10], table4: [-12.6, 10], delivery: [13.5, 7], desk: [15.4, 3.8], sign: [3.6, 11.8], decor1: [9, 12.6], decor2: [-15.8, 2.4], decor3: [16.2, 11.8],
      farmer: [9, -4.6], farmer2: [-8.8, -4.6], baker: [2.6, 1.6], waiter: [-10.4, 2.8] } },
    { door: 7.4, flip: true, at: { wheat: [-13, -9.5], mushroom: [-6.5, -9.5], tomato: [0, -9.5], cows: [6.5, -9.8],
      mixer: [-14.3, -1.2], oven: [-9.2, -1.2], oven2: [-3.6, -1.2], sauce: [1.6, -1.2], oven3: [6.8, -1.2], press: [12.2, -1.2],
      counter: [1.5, 4.6], register: [7.4, 4.6], table1: [-8.4, 5.6], table2: [-12.8, 5.6], table3: [-8.4, 10.2], table4: [-12.8, 10.2], delivery: [14.2, 8.5], desk: [15.4, 3.6], sign: [-3, 12], decor1: [-16, 2.6], decor2: [-7.2, 13], decor3: [11.5, 12.8],
      farmer: [-9.8, -4.6], farmer2: [3.2, -4.6], baker: [-6.4, 1.6], waiter: [-10.6, 2.8] } },
    { door: -0.2, flip: false, at: { wheat: [-13.5, -9.5], tomato: [-7, -9.5], cows: [-0.5, -9.8], mushroom: [6, -9.5], pier: [12.5, -9.5],
      oven: [-12.5, -1.2], mixer: [-7.8, -1.2], oven2: [-3, -1.2], press: [1.6, -1.2], oven3: [6.4, -1.2],
      counter: [-6, 4.6], register: [-0.2, 4.6], table1: [6.6, 5.6], table2: [11, 5.6], table3: [6.6, 10.2], table4: [11, 10.2], delivery: [-14, 8.2], desk: [-15.6, 3.4], sign: [3, 12.4], decor1: [15.8, 2.4], decor2: [-9, 12.8], decor3: [14.5, 12.8],
      farmer: [-10, -4.6], farmer2: [9, -4.6], baker: [-5.5, 1.6], waiter: [8.8, 2.8] } },
    { door: 9.8, flip: true, at: { mushroom: [-13, -9.5], wheat: [-6.5, -9.5], tomato: [0, -9.5], cows: [6.5, -9.8],
      mixer: [-14.4, -1.2], oven: [-9.4, -1.2], fondue: [-4.4, -1.2], oven3: [0.6, -1.2], oven2: [5.6, -1.2], press: [11, -1.2],
      counter: [4, 4.6], register: [9.8, 4.6], table1: [-8.6, 5.6], table2: [-13, 5.6], table3: [-4.2, 5.6], table4: [-8.6, 10.2], delivery: [14.4, 9], desk: [-15.4, 9.8], sign: [0, 12.4], decor1: [-16.2, 2.6], decor2: [-12.6, 13], decor3: [5, 12.8],
      hearth: [-4, 10.8], farmer: [-10, -4.6], farmer2: [3.2, -4.6], baker: [-2, 1.6], waiter: [-6.4, 2.8] } },
    { door: 2.8, flip: false, at: { wheat: [-13.5, -9.5], mushroom: [-7, -9.5], coop: [-0.5, -9.8], tomato: [6, -9.5], cows: [12.5, -9.8],
      mixer: [-14.2, -1.2], oven: [-9.2, -1.2], oven3: [-3.6, -1.2], oven2: [1.8, -1.2], press: [7, -1.2],
      counter: [-3, 4.6], register: [2.8, 4.6], table1: [-13, 5.8], table2: [-8.6, 5.8], table3: [9.4, 10.2], table4: [13.6, 10.2], delivery: [13.8, 5.6], desk: [-15.6, 10.8], sign: [-3, 12.4],
      decor1: [-12.6, 12.8], decor2: [6.4, 12.8], decor3: [16, 2.2], farmer: [-10, -4.6], farmer2: [8.8, -4.6], baker: [-6.4, 1.6], waiter: [-10.8, 2.8] } },
  ];
  // the station table for one shop: sizes from KINDS, places from its floor plan
  function stationsFor(shop) {
    const L = LAYOUTS[shop], out = {}, reg = L.at.register;
    for (const [id, k] of Object.entries(KINDS)) {
      const at = L.at[id] || (id === 'cashier' ? [reg[0] - 2.35 * (L.flip ? -1 : 1), 3.1] : null);
      out[id] = { ...k, x: at ? at[0] : 0, z: at ? at[1] : 0, placed: !!at || k.kind === 'plots', flip: L.flip };
    }
    return out;
  }
  // Walkways through the row of machines: the middle of every free stretch of that row.
  function gapsFor(stations) {
    const row = Object.values(stations).filter(s => s.placed && s.kind === 'machine' && s.z > -3 && s.z < 0.5).map(s => [s.x - s.w / 2 - 0.35, s.x + s.w / 2 + 0.35]).sort((a, b) => a[0] - b[0]);
    const gaps = []; let x = -17.4;
    for (const [a, b] of row) { if (a - x > 1.3) gaps.push((x + a) / 2); x = Math.max(x, b); }
    if (17.4 - x > 1.3) gaps.push((x + 17.4) / 2);
    return gaps;
  }

  // The order a shop grows in. Only the next two squares show at once. `unique` is the location's own station.
  const BASE_UNLOCKS = [
    { id: 'wheat2', cost: 40 }, { id: 'cashier', cost: 80 }, { id: 'tomato2', cost: 100 }, { id: 'table1', cost: 130 }, { id: 'farmer', cost: 200 },
    { id: 'desk', cost: 150 }, { id: 'cows', cost: 240 }, { id: 'press', cost: 260 }, { id: 'oven2', cost: 380 }, { id: 'table2', cost: 300 },
    { id: 'baker', cost: 480 }, { id: 'delivery', cost: 560 }, { id: 'mushroom', cost: 700 }, { id: 'unique', cost: 780 }, { id: 'oven3', cost: 850 },
    { id: 'farmer2', cost: 950 }, { id: 'table3', cost: 900 }, { id: 'waiter', cost: 1100 }, { id: 'table4', cost: 1200 }, { id: 'sign', cost: 2600 },
  ];
  // Decor: flower boxes (guests wait longer), lights (bigger tips), a centerpiece (more customers).
  const DECOR = [{ id: 'decor1', cost: 420, after: 'table2' }, { id: 'decor2', cost: 1000, after: 'farmer2' }, { id: 'decor3', cost: 1600, after: 'table4' }];
  // One regular per location: serve them five times and they become a friend (and bring a gift).
  const REGULARS = [['rosa', 'tony'], ['kai', 'mia'], ['lumi', 'zed'], ['bo', 'marina'], ['heidi', 'olaf'], ['yuki', 'hiro']]; // two per location
  const FRIEND_AT = 5;
  const unlocksFor = shop => { const list = BASE_UNLOCKS.filter(u => u.id !== 'unique' || SHOPS[shop].unique).map(u => (u.id === 'unique' ? { ...u, id: SHOPS[shop].unique } : u)); if (SHOPS[shop].id === 'alpine') list.splice(4, 0, { id: 'hearth', cost: 160 }); for (const d of DECOR) list.splice(list.findIndex(u => u.id === d.after) + 1, 0, { id: d.id, cost: d.cost }); return list; };
  const UNLOCKS = unlocksFor(0);
  const BASE = ['wheat', 'tomato', 'mixer', 'oven', 'counter', 'register'];
  // Perks from finished locations, for the rest of this franchise run.
  const PERKS = { fans: 'fans', tips: 'tips', vip: 'vip', ship: 'ship', cozy: 'cozy' };
  const hasPerk = (S, p) => S.done.some(d => SHOPS[d.shop].perk === p) || (S.cards || []).includes(p);
  // Perk cards: every 5 builds, pick 1 of 3. They last until you leave this shop.
  // The last three change how you play: Steady Hands slices for you, Showman pays double for hand-made pizzas
  // but the line drains faster, Foodie Magnet brings foodies twice as often.
  const CARDS = ['fans', 'tips', 'vip', 'zen', 'ship', 'shoes', 'farm', 'oven', 'craft', 'staff', 'rush', 'cash', 'steady', 'show', 'magnet'];
  const MECH_CARDS = ['steady', 'show', 'magnet'];
  const CARD_EVERY = 5;
  const investorCash = S => Math.round(priceOf(S, 'pizza') * 20);
  // three cards not held yet, and at least one that changes how you play when one is left
  function dealCards(S, without = []) {
    const left = CARDS.filter(c => !(S.cards || []).includes(c) && !without.includes(c) && !S.done.some(d => SHOPS[d.shop].perk === c));
    const offer = [], mech = left.filter(c => MECH_CARDS.includes(c));
    if (mech.length) { const m = mech[Math.floor(S.rng() * mech.length)]; offer.push(m); left.splice(left.indexOf(m), 1); }
    while (offer.length < 3 && left.length) offer.push(left.splice(Math.floor(S.rng() * left.length), 1)[0]);
    for (let i = offer.length - 1; i > 0; i--) { const j = Math.floor(S.rng() * (i + 1)); [offer[i], offer[j]] = [offer[j], offer[i]]; }
    return offer;
  }
  // a rewarded reroll: three new cards (once per offer)
  function rerollCards(S) {
    if (!S.cardOffer || S.cardRerolled) return false;
    const next = dealCards(S, S.cardOffer); if (!next.length) return false;
    S.cardOffer = next; S.cardRerolled = true; return true;
  }
  function pickCard(S, id) {
    if (!S.cardOffer || !S.cardOffer.includes(id)) return false;
    S.cards.push(id); S.cardOffer = null; S.cardRerolled = false;
    if (id === 'cash') { const g = investorCash(S); S.money += g; S.earned += g; }
    S.events.push({ type: 'card', id }); return true;
  }
  // The rival: once a shop is busy, Big Crust opens next door, pulls customers away, and challenges you to pizza duels.
  const RIVAL_AT = 7, DUEL_WINS = 3;
  const rivalSpot = S => ({ x: (LAYOUTS[S.shop].door > 0 ? -1 : 1) * 21.5, z: 12 });
  // while Big Crust is hot it undercuts you: sales and tips pay 6% less per heat level (heat 3: -18%)
  const UNDERCUT = 0.06;
  const undercut = S => (S.rival && !S.rival.gone && S.rival.heat ? 1 - UNDERCUT * S.rival.heat : 1);

  const UPGRADES = [
    { id: 'speed', name: 'Quick Shoes', text: 'You move faster.', base: 120, max: 5 },
    { id: 'carry', name: 'Strong Arms', text: 'Carry 2 more items.', base: 150, max: 6 },
    { id: 'staff', name: 'Staff Training', text: 'Staff move faster and carry more.', base: 260, max: 5 },
    { id: 'ovens', name: 'Hot Bricks', text: 'Machines and ovens work faster.', base: 300, max: 5 },
    { id: 'price', name: 'Secret Recipe', text: 'Pizzas sell for 10% more.', base: 400, max: 5 },
  ];

  const mulberry = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function create(saved, P, seed) {
    if (seed === undefined) seed = P && P.seed ? P.seed : 11;
    const S = {
      t: 0, shop: 0, tier: 0, done: [], bank: 0, money: 0, earned: 0, served: 0, built: [], paid: {}, upg: { speed: 0, carry: 0, staff: 0, ovens: 0, price: 0 },
      stations: {}, player: { x: -2, z: 1.4, vx: 0, vz: 0, face: 0, carry: [], timer: 0 }, staff: [], customers: [], queue: [], cash: { register: 0, delivery: 0 }, tips: {},
      spawnT: 2, order: null, orderT: 25, boost: { speed: 0, money: 0 }, events: [], rng: mulberry(seed), nextId: 1, complete: false,
      stars: 0, rush: 0, rushT: 150, vipT: 70, stats: { vip: 0, delivered: 0, cleaned: 0, rushes: 0, crafted: 0, beats: 0, angry: 0, perfect: 0 },
      rating: 4, combo: 0, starPts: 0, legacy: { start: 0, cashier: 0, rating: 0, combo: 0, income: 0, speed: 0 },
      event: null, eventT: 120, tiles: [], tileT: 8, foodieT: 100, craft: null, regularT: 120, friends: {}, bestCombo: 0,
      cards: [], cardOffer: null, critic: null, rival: null,
    };
    // saved values sit on top of the defaults, so an older save that lacks a newer field still works
    if (saved) for (const k of ['shop', 'tier', 'done', 'bank', 'money', 'earned', 'served', 'built', 'paid', 'upg', 'cash', 'stars', 'stats', 'rating', 'starPts', 'legacy', 'friends', 'bestCombo', 'shopT', 'regNext', 'cards', 'cardOffer', 'cardRerolled', 'critic', 'rival']) if (saved[k] !== undefined) { const v = JSON.parse(JSON.stringify(saved[k])); S[k] = k === 'upg' || k === 'cash' || k === 'stats' || k === 'legacy' ? { ...S[k], ...v } : v; }
    if (S.rival && S.rival.duelT > 1e8) S.rival.duelT = 30;
    if (S.critic && S.critic.visit && !S.critic.stars) S.critic = null;
    if (!saved || saved.rating === undefined) S.rating = 4 + 0.3 * S.legacy.rating;
    // legacy: a cashier already hired in every new shop
    S.free = S.legacy.cashier && !S.built.includes('cashier') ? ['cashier'] : [];
    // saves from 1.1 and older went through the shops in order
    if (saved && saved.tier === undefined) { S.tier = S.shop; S.done = Array.from({ length: S.shop }, (_, i) => ({ shop: i, tier: i })); }
    const sh = SHOPS[S.shop]; S.menu = ['pizza', 'cheesy', sh.special]; S.crop = sh.crop;
    S.defs = stationsFor(S.shop); S.gaps = gapsFor(S.defs); S.unlocks = unlocksFor(S.shop);
    S.built = S.built.filter(id => S.defs[id] && (S.defs[id].placed));
    S.door = { x: LAYOUTS[S.shop].door, z: 16.5 };
    const reg = S.defs.register; S.player.x = reg.x - 3.5 * (LAYOUTS[S.shop].flip ? -1 : 1); S.player.z = 1.4;
    for (const id of BASE) add(S, id);
    for (const id of S.built.slice()) add(S, id);
    for (const id of S.free) add(S, id);
    S.complete = S.built.includes('sign');
    return S;
  }
  const toSave = S => ({ shop: S.shop, tier: S.tier, done: S.done, bank: Math.floor(S.bank), money: Math.floor(S.money), earned: Math.floor(S.earned), served: S.served, built: S.built, paid: S.paid, upg: S.upg, cash: S.cash, stars: S.stars, stats: S.stats, rating: Math.round(S.rating * 100) / 100, starPts: S.starPts, legacy: S.legacy, friends: S.friends, bestCombo: S.bestCombo, shopT: Math.round(S.shopT || 0), regNext: S.regNext || 0, cards: S.cards, cardOffer: S.cardOffer, cardRerolled: !!S.cardRerolled, critic: S.critic, rival: S.rival });

  function add(S, id) {
    const d = S.defs[id];
    if (!d) return;
    if (d.kind === 'plots') { const f = S.stations[d.of]; if (f) for (let i = 0; i < d.plots; i++) f.plots.push(1); return; }
    if (d.kind === 'hire') { S.staff.push({ id: S.nextId++, role: d.role, x: d.x, z: d.z, home: { x: d.x, z: d.z }, face: 0, carry: [], timer: 0, task: null, idle: 0 }); return; }
    const st = { id, ...d };
    // the signature crop and oven of this shop
    if (id === 'mushroom') st.item = S.crop;
    if (id === 'oven3') { st.out = SHOPS[S.shop].special; st.need = { ...SHOPS[S.shop].recipe }; }
    if (d.kind === 'farm') st.plots = Array.from({ length: d.plots }, () => 1);
    if (d.kind === 'machine') { st.have = {}; for (const k in st.need) st.have[k] = 0; st.ready = 0; st.work = 0; }
    if (d.kind === 'counter') { st.stock = {}; for (const k of PIZZAS) st.stock[k] = 0; }
    if (d.kind === 'table') { st.state = 'free'; st.eat = 0; S.tips[id] = 0; }
    if (d.kind === 'hearth') st.fuel = 4;
    S.stations[id] = st;
  }

  const shopMult = S => TIERS[Math.min(S.tier, TIERS.length - 1)];
  const costOf = (S, u) => Math.round(u.cost * shopMult(S) * (S.tier ? 1.9 : 1)); // later shops ask more, since upgrades, combo and crafting carry over
  const decor = (S, effect) => Object.values(S.stations).some(st => st.kind === 'decor' && st.effect === effect);
  const priceOf = (S, item) => Math.round(PRICE[item] * shopMult(S) * (1 + 0.1 * S.upg.price) * (1 + STAR_BONUS * (S.stars || 0)) * (S.boost.money > 0 ? 2 : 1));
  const comboMax = S => 5 + 2 * S.legacy.combo;
  const ratingMult = S => clampN(S.rating / 4, 0.5, 1.25); // tips follow your stars
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const upgradeCost = (S, u) => Math.round(u.base * shopMult(S) * Math.pow(1.75, S.upg[u.id]));
  const capacity = (S, P) => P.carryBase + 2 * S.upg.carry;
  const nextUnlocks = S => S.unlocks.filter(u => !S.built.includes(u.id) && !(S.free || []).includes(u.id)).slice(0, 2);
  function padOf(S, id) { const d = S.defs[id]; if (d.kind === 'plots') { const f = S.defs[d.of]; return { x: f.x + 2.9, z: f.z + f.d / 2 + 1.1 }; } return { x: d.x, z: d.z }; }
  // Franchise income: every finished location keeps earning, a little, up to 30 minutes' worth.
  const incomeRate = S => S.done.reduce((n, d) => n + PRICE.pizza * TIERS[d.tier] * 3, 0) * (1 + STAR_BONUS * (S.stars || 0)) * (1 + 0.5 * S.legacy.income) / 60; // per second
  const bankCap = S => incomeRate(S) * 1800;

  // ---------- Where you stand to use a station ----------
  // A machine takes ingredients on its left front and gives its product on its right front.
  function zones(st) {
    const front = st.z + st.d / 2 + 0.85, f = st.flip ? -1 : 1;
    if (st.kind === 'machine') return { in: { x: st.x - st.w * 0.28, z: front, r: 1.15 }, out: { x: st.x + st.w * 0.38, z: front, r: 1.05 } };
    if (st.kind === 'counter') return { in: { x: st.x, z: st.z - st.d / 2 - 0.85, r: 2.4 } };
    if (st.kind === 'register') return { serve: { x: st.x, z: st.z - 1.55, r: 1.1 }, cash: { x: st.x + 2.45 * f, z: st.z - 1, r: 1.75 } };
    if (st.kind === 'table') return { use: { x: st.x, z: st.z, r: 1.9 } };
    if (st.kind === 'delivery') return { in: { x: st.x + 2.5 * f, z: st.z, r: 1.4 }, cash: { x: st.x + 2.2 * f, z: st.z + 2.4, r: 1.3 } };
    if (st.kind === 'hearth') return { in: { x: st.x + 1.9, z: st.z, r: 1.3 } };
    if (st.kind === 'desk') return { use: { x: st.x + 0.2, z: st.z + 1.5, r: 1.1 } };
    return {};
  }
  const HEARTH_MAX = 8;
  const within = (a, z) => z && (a.x - z.x) ** 2 + (a.z - z.z) ** 2 < z.r * z.r;
  const ripe = f => f.plots.reduce((n, g) => n + (g >= 1 ? 1 : 0), 0);

  // How many of an item a station will still accept.
  function room(S, st, item, P) {
    if (st.kind === 'machine') return st.need[item] ? P.machineIn - st.have[item] : 0;
    if (st.kind === 'counter') return PIZZAS.includes(item) ? P.counterCap - st.stock[item] : 0;
    if (st.kind === 'delivery') { const o = S.order; return o && o.item === item ? o.count - o.got : 0; }
    if (st.kind === 'hearth') return item === 'wheat' ? HEARTH_MAX - Math.ceil(st.fuel) : 0;
    return 0;
  }
  function accept(S, st, item) {
    if (st.kind === 'machine') st.have[item]++;
    else if (st.kind === 'hearth') st.fuel = Math.min(HEARTH_MAX, st.fuel + 1);
    else if (st.kind === 'counter') st.stock[item]++;
    else if (st.kind === 'delivery') {
      const o = S.order; o.got++;
      if (o.got >= o.count) { S.cash.delivery += o.pay * (S.boost.money > 0 ? 2 : 1); S.stats.delivered++; S.events.push({ type: 'delivered', pay: o.pay }); S.order = null; S.orderT = 32 + S.rng() * 20; }
    }
  }

  // How many more of an item the whole shop could use. The chef never picks up more than that,
  // so hands can't fill up with things nothing wants.
  function demand(S, item, P) { let n = 0; for (const st of Object.values(S.stations)) n += Math.max(0, room(S, st, item, P)); return n; }
  const useful = (S, a, item, P) => demand(S, item, P) > a.carry.reduce((n, i) => n + (i === item ? 1 : 0), 0);

  // Picking up and putting down, shared by the chef and the staff. One item per beat.
  function work(S, P, a, dt, cap, wants) {
    a.timer -= dt;
    if (a.timer > 0) return;
    for (const st of Object.values(S.stations)) {
      const z = zones(st);
      // put down
      if (within(a, z.in)) {
        for (let i = a.carry.length - 1; i >= 0; i--) if (room(S, st, a.carry[i], P) > 0) {
          const item = a.carry.splice(i, 1)[0]; accept(S, st, item); a.timer = P.beat;
          S.events.push({ type: 'drop', item, who: a, to: st.id }); return;
        }
      }
      // pick up
      if (a.carry.length >= cap) continue;
      if (st.kind === 'farm' && Math.abs(a.x - st.x) < st.w / 2 + 0.7 && Math.abs(a.z - st.z) < st.d / 2 + 0.9 && (!wants || wants.includes(st.item)) && useful(S, a, st.item, P)) {
        const i = st.plots.findIndex(g => g >= 1);
        if (i >= 0) { st.plots[i] = 0; a.carry.push(st.item); a.timer = P.beat; S.events.push({ type: 'pick', item: st.item, who: a, from: st.id, plot: i }); return; }
      }
      if (st.kind === 'machine' && st.ready > 0 && within(a, z.out) && (!wants || wants.includes(st.out)) && useful(S, a, st.out, P)) {
        st.ready--; a.carry.push(st.out); a.timer = P.beat; S.events.push({ type: 'pick', item: st.out, who: a, from: st.id }); return;
      }
    }
  }

  // ---------- Staff: find the most starved place, fetch for it, deliver ----------
  const ROLE_ITEMS = { farmer: ITEMS.filter(i => !PIZZAS.includes(i)), baker: PIZZAS };
  function sources(S, item) {
    const out = [];
    for (const st of Object.values(S.stations)) {
      if (st.kind === 'farm' && st.item === item && ripe(st) > 0) out.push({ st, count: ripe(st), at: { x: st.x, z: st.z + st.d / 2 - 0.3 } });
      if (st.kind === 'machine' && st.out === item && st.ready > 0) out.push({ st, count: st.ready, at: zones(st).out });
    }
    return out;
  }
  function plan(S, P, w) {
    const cap = P.staffCarry + S.upg.staff;
    let best = null;
    for (const item of ROLE_ITEMS[w.role]) {
      const src = sources(S, item); if (!src.length) continue;
      for (const st of Object.values(S.stations)) {
        if (st.kind === 'hearth') continue; // the chef keeps the fire going
        const free = room(S, st, item, P); if (free <= 0) continue;
        const limit = st.kind === 'machine' ? P.machineIn : st.kind === 'delivery' ? S.order.count : st.kind === 'hearth' ? HEARTH_MAX : P.counterCap;
        // others already heading there count against its room
        const coming = S.staff.reduce((n, o) => n + (o !== w && o.task && o.task.to === st.id && o.task.item === item ? o.task.n : 0), 0);
        if (free - coming <= 0) continue;
        const need = (free - coming) / limit + (st.kind === 'delivery' ? 0.2 : 0) + S.rng() * 0.05;
        const source = src.reduce((a, b) => (Math.hypot(a.at.x - w.x, a.at.z - w.z) < Math.hypot(b.at.x - w.x, b.at.z - w.z) ? a : b));
        const score = need - Math.hypot(source.at.x - w.x, source.at.z - w.z) * 0.006;
        if (!best || score > best.score) best = { score, item, to: st.id, from: source.st.id, n: Math.min(cap, free - coming), phase: 'get', t: 0 };
      }
    }
    return best;
  }
  // The row of ovens splits the farm from the shop floor; these are the walkways through it.
  let GAPS = [-15.3, -9.2, -2.6, 3.4, 9.1, 15]; const NORTH = -3.3, SOUTH = 1.2; // GAPS follows the shop being stepped
  function route(a, to) {
    const side = z => (z < -2.6 ? -1 : z > 0.28 ? 1 : 0);
    const from = side(a.z), want = side(to.z);
    if (from === want && from !== 0) return to;
    if (from === 0 && Math.abs(to.x - a.x) < 1.3) return to;
    // a spot inside the oven row (an unlock square): line up with it first, then step straight in
    if (want === 0 && from !== 0) return Math.abs(a.x - to.x) < 0.6 ? to : { x: to.x, z: from < 0 ? NORTH : SOUTH };
    const gap = GAPS.reduce((best, g) => (Math.abs(g - a.x) + Math.abs(g - to.x) < Math.abs(best - a.x) + Math.abs(best - to.x) ? g : best), GAPS[0]);
    const inLane = Math.abs(a.x - gap) < 0.35;
    if (from === -1) return inLane && a.z > NORTH - 0.5 ? { x: gap, z: SOUTH } : { x: gap, z: NORTH };
    if (from === 1) return inLane && a.z < SOUTH + 0.5 ? { x: gap, z: NORTH } : { x: gap, z: SOUTH };
    return inLane ? { x: gap, z: want < 0 ? NORTH : SOUTH } : { x: a.x, z: want < 0 ? NORTH : SOUTH };
  }
  function walk(a, to, speed, dt) {
    if (Math.hypot(to.x - a.x, to.z - a.z) >= 0.15) {
      const via = route(a, to);
      if (via !== to) { const dx = via.x - a.x, dz = via.z - a.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, speed * dt); a.x += dx / d * s; a.z += dz / d * s; a.face = Math.atan2(dx, dz); a.moving = true; return false; }
    }
    const dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { a.moving = false; return true; }
    const s = Math.min(d, speed * dt); a.x += dx / d * s; a.z += dz / d * s; a.face = Math.atan2(dx, dz); a.moving = true;
    return false;
  }
  function stepStaff(S, P, dt) {
    const speed = P.staffSpeed * (1 + 0.14 * S.upg.staff) * (hasPerk(S, 'staff') ? 1.2 : 1), cap = P.staffCarry + S.upg.staff;
    for (const w of S.staff) {
      if (w.role === 'cashier') { const r = zones(S.stations.register).serve; walk(w, { x: r.x, z: r.z }, speed, dt); if (!w.moving) w.face = 0; continue; }
      if (w.role === 'waiter') {
        const dirty = Object.values(S.stations).find(s => s.kind === 'table' && s.state === 'dirty');
        if (dirty) { if (walk(w, { x: dirty.x - 1.5, z: dirty.z }, speed, dt)) clean(S, dirty); }
        else walk(w, w.home, speed, dt);
        continue;
      }
      if (!w.task) {
        w.idle -= dt;
        if (w.idle > 0) continue;
        if (w.carry.length) { // finish off what is left in hand
          const st = Object.values(S.stations).find(s => w.carry.some(i => room(S, s, i, P) > 0));
          if (st) w.task = { item: w.carry.find(i => room(S, st, i, P) > 0), to: st.id, from: null, n: w.carry.length, phase: 'give', t: 0 };
          else if (w.carry.length >= cap) w.carry.length = 0;
        }
        if (!w.task) w.task = plan(S, P, w);
        if (!w.task) { w.idle = 0.6; w.moving = false; continue; }
      }
      const k = w.task, to = S.stations[k.to]; k.t += dt;
      if (k.t > 16) { w.task = null; continue; }
      if (k.phase === 'get') {
        const from = S.stations[k.from];
        const at = from.kind === 'farm' ? { x: from.x + Math.sin(w.id * 2.4) * 1.4, z: from.z + from.d / 2 - 0.3 } : zones(from).out;
        const have = w.carry.filter(i => i === k.item).length;
        if (have >= k.n || w.carry.length >= cap) k.phase = 'give';
        else if (walk(w, at, speed, dt)) {
          work(S, P, w, dt, Math.min(cap, w.carry.length + k.n - have), [k.item]);
          const left = from.kind === 'farm' ? ripe(from) : from.ready;
          if (left === 0 && w.timer <= 0) { k.phase = have ? 'give' : 'get'; if (!have) w.task = null; }
        }
      } else {
        const z = zones(to).in;
        if (walk(w, { x: z.x, z: z.z }, speed, dt)) {
          work(S, P, w, dt, 0, [k.item]);
          if (!w.carry.some(i => room(S, to, i, P) > 0) && w.timer <= 0) w.task = null;
        }
      }
    }
  }

  // ---------- Customers ----------
  const DOOR = { x: 2.5, z: 16.5 };
  let QX = 1.6; // the register's x in the shop being stepped
  const queueSpot = i => ({ x: QX + (i > 4 ? 1.5 : 0), z: 6.35 + (i > 4 ? (i - 5) : i) * 1.35 });
  function wantFor(S) {
    const menu = [['pizza', 1]];
    if (S.stations.oven2) menu.push(['cheesy', 1.2]);
    if (S.stations.oven3) menu.push([S.menu[2], 1.3]);
    let total = 0; for (const m of menu) total += m[1];
    let r = S.rng() * total, item = 'pizza';
    for (const [k, w] of menu) { r -= w; if (r <= 0) { item = k; break; } }
    return { item, count: 1 + (S.rng() < 0.4 ? 1 : 0) + (S.rng() < 0.12 + 0.02 * S.built.length ? 1 : 0) };
  }
  function clean(S, t) {
    const tip = S.tips[t.id] || 0;
    if (tip) { S.money += tip; S.earned += tip; S.tips[t.id] = 0; S.events.push({ type: 'cash', amount: tip, at: { x: t.x, z: t.z } }); }
    t.state = 'free'; S.stats.cleaned++; S.events.push({ type: 'clean', at: { x: t.x, z: t.z } });
  }
  // A review from 1 to 5 stars moves the shop's rating a little.
  function review(S, stars) { S.rating = clampN(S.rating + (stars - S.rating) * 0.08, 1, 5); S.events.push({ type: 'review', stars }); }
  function stepCustomers(S, P, dt) {
    S.spawnT -= dt; S.vipT -= dt; S.foodieT -= dt; S.regularT -= dt;
    // Special guests (the critic, a duel judge, a foodie) never join the line: they take a free table and wait
    // there for a hand-made pizza. The line keeps moving; cooking for them is the player's choice.
    const freeTable = Object.values(S.stations).find(s => s.kind === 'table' && s.state === 'free');
    if (freeTable && !S.craft && !S.customers.some(o => o.foodie && o.state !== 'leave')) {
      const best = S.stations.oven3 ? S.menu[2] : S.stations.oven2 ? 'cheesy' : 'pizza';
      const half = S.built.length >= Math.ceil(S.unlocks.length * 0.45), duel = S.rival && !S.rival.gone && S.rival.duelT <= 0;
      const kind = !S.critic && half ? 'critic' : duel ? 'judge' : S.foodieT <= 0 ? 'foodie' : null;
      if (kind) {
        const g = { id: S.nextId++, x: S.door.x + (S.rng() - 0.5) * 2, z: S.door.z, face: Math.PI, want: { item: best, count: 1 }, state: 'toSpecial', table: freeTable.id, look: Math.floor(S.rng() * 1000), foodie: true, patience: kind === 'foodie' ? 120 : 150 };
        freeTable.state = 'taken';
        if (kind === 'critic') { S.critic = { visit: true }; g.critic = true; S.events.push({ type: 'critic' }); }
        else if (kind === 'judge') { const r = S.rival; r.duelT = 1e9; g.judge = true; g.target = Math.round(Math.min(4.8, 3.5 + 0.4 * r.wins + S.rng() * 0.5) * 10) / 10; S.events.push({ type: 'duel', target: g.target }); }
        else { S.foodieT = (140 + S.rng() * 80) * (hasPerk(S, 'magnet') ? 0.5 : 1); S.events.push({ type: 'foodie' }); }
        if (decor(S, 'patience')) g.patience *= 1.25;
        if (hasPerk(S, 'zen')) g.patience *= 1.2;
        g.patienceMax = g.patience; S.customers.push(g);
      }
    }
    const maxQueue = 3 + Math.min(5, Math.floor(S.built.length / 3)) + (S.rush > 0 ? 2 : 0) + (hasPerk(S, 'fans') ? 2 : 0);
    if (S.spawnT <= 0 && S.queue.length < maxQueue) {
      // a well-rated shop draws a crowd; a badly rated one goes quiet
      const fame = clampN(1.25 - (S.rating - 3) * 0.25, 0.7, 1.5) * (decor(S, 'fame') ? 0.85 : 1) * (S.rival && !S.rival.gone ? 1 + 0.12 * (S.rival.heat || 0) : 1);
      S.spawnT = Math.max(1.6, P.arriveGap - S.built.length * 0.16) * (0.75 + S.rng() * 0.5) * (S.rush > 0 ? 0.45 : 1) * fame;
      const early = S.built.length < 3 && !S.tier;
      const c = { id: S.nextId++, x: S.door.x + (S.rng() - 0.5) * 2, z: S.door.z, face: Math.PI, want: wantFor(S), state: 'queue', look: Math.floor(S.rng() * 1000), moving: true, patience: early ? 120 : 70 };
      // a VIP now and then: a big order of the best pizza you make, paid three times over, if you are quick
      if (S.vipT <= 0 && S.built.length >= 4 && S.rating >= 3.5) {
        S.vipT = (80 + S.rng() * 60) * (hasPerk(S, 'vip') ? 0.5 : 1);
        const best = S.stations.oven3 ? S.menu[2] : S.stations.oven2 ? 'cheesy' : 'pizza';
        c.vip = true; c.want = { item: best, count: 3 + (S.rng() < 0.5 ? 1 : 0) }; c.patience = 60;
        S.events.push({ type: 'vip' });
      } else if (S.regularT <= 0 && S.built.includes('table1') && !S.customers.some(o => o.regular)) {
        // the location's regular: a familiar face who pays well
        S.regularT = 120 + S.rng() * 60; c.regular = REGULARS[S.shop][(S.regNext || 0) % 2]; S.regNext = (S.regNext || 0) + 1; c.patience = 90; c.want = { item: S.menu[Math.min(2, Object.keys(S.stations).filter(k => k.startsWith('oven')).length - 1)], count: 2 };
        S.events.push({ type: 'regular', who: c.regular });
      } else if (SHOPS[S.shop].id === 'beach' && S.built.length >= 3 && S.rng() < 0.25) {
        // beach surfers: in a hurry, but they pay double
        c.surfer = true; c.patience = 35;
      }
      if (decor(S, 'patience')) c.patience *= 1.25;
      if (hasPerk(S, 'zen')) c.patience *= 1.2;
      c.patienceMax = c.patience;
      S.customers.push(c); S.queue.push(c);
    }
    // the rival: opens once the shop is busy, and while it is hot it lures the back of the line away
    if (!S.rival && S.built.length >= RIVAL_AT && !S.complete) { S.rival = { wins: 0, losses: 0, heat: 1, duelT: 50, stealT: 45 }; S.events.push({ type: 'rivalOpen' }); }
    const R = S.rival;
    if (R && !R.gone && !S.complete) {
      if (!S.craft && R.duelT < 1e8) R.duelT -= dt;
      if (R.heat) {
        R.stealT -= dt;
        const back = S.queue[S.queue.length - 1];
        // every lost duel makes Big Crust hotter (heat 1-3): it lures more often, and from shorter lines
        if (R.stealT <= 0 && back && S.queue.length >= (R.heat >= 2 ? 2 : 3) && !back.moving && !back.foodie && !back.vip && !back.regular && !back.judge && !back.critic) {
          R.stealT = (30 + S.rng() * 20) / (1 + 0.5 * (R.heat - 1)); S.queue.pop(); back.state = 'toRival'; back.mood = 'rival'; S.events.push({ type: 'stolen', who: back });
        }
      }
    }
    // the first few in the queue lose patience; anyone who runs out walks off and leaves a bad review
    const cold = S.event && S.event.type === 'storm' && S.stations.hearth && S.stations.hearth.fuel <= 0;
    for (let i = S.queue.length - 1; i >= 0; i--) {
      // while the chef cooks a hand-made pizza the line holds its patience (they are watching the show)
      const c = S.queue[i]; if (i >= 3 || S.craft || c.moving || c.crafting) continue;
      c.patience -= dt * (cold || (S.event && S.event.type === 'storm' && !S.stations.hearth) ? 2 : 1);
      if (c.patience <= 0) { S.queue.splice(i, 1); c.state = 'leave'; c.left = true; S.combo = 0; S.stats.angry++; review(S, 1); S.events.push({ type: c.vip ? 'vipLeft' : 'angry', at: { x: c.x, z: c.z } }); }
    }
    // a special guest at a table: walk up to them to cook (they wait a long time; ignoring them is allowed)
    for (const g of S.customers) {
      if (g.state === 'toSpecial') { const tb = S.stations[g.table]; if (walk(g, { x: tb.x + 1.15, z: tb.z }, P.customerSpeed, dt)) { g.state = 'special'; g.face = -Math.PI / 2; } }
      else if (g.state === 'special' && !g.crafting) { g.patience -= dt; if (g.patience <= 0) specialLeaves(S, g); }
    }
    const guest = !S.craft && S.customers.find(g => g.state === 'special');
    if (guest && Math.hypot(S.player.x - guest.x, S.player.z - guest.z) < 1.2) { guest.crafting = true; S.craft = { id: guest.id, item: guest.want.item }; S.events.push({ type: 'craftStart' }); }
    S.queue.forEach((c, i) => walk(c, queueSpot(i), P.customerSpeed, dt));
    const reg = S.stations.register, counter = S.stations.counter, head = S.queue[0];
    const chefThere = within(S.player, zones(reg).serve);
    const serving = S.staff.some(w => w.role === 'cashier' && !w.moving) || chefThere;
    S.serving = serving;
    if (head && !head.moving) head.face = Math.PI;
    if (head && !head.foodie && !head.moving && serving && counter.stock[head.want.item] >= head.want.count) {
      head.serveT = (head.serveT || 0) + dt;
      if (head.serveT >= P.serveTime) {
        counter.stock[head.want.item] -= head.want.count;
        const mood = head.patience / head.patienceMax, stars = mood > 0.6 ? 5 : mood > 0.3 ? 4 : 3;
        S.combo = mood > 0.5 || blooming(S) ? Math.min(comboMax(S), S.combo + 1) : 0; // in full bloom every serve keeps the combo going
        const pay = Math.round(priceOf(S, head.want.item) * head.want.count * (head.vip ? 3 : head.surfer || head.regular ? 2 : 1) * (1 + 0.1 * S.combo) * undercut(S));
        S.bestCombo = Math.max(S.bestCombo, S.combo);
        if (head.regular) { const n = S.friends[head.regular] = (S.friends[head.regular] || 0) + 1; S.events.push({ type: 'regularServed', who: head.regular, n }); if (n === FRIEND_AT) { const gift = Math.round(priceOf(S, 'pizza') * 40); S.cash.register += gift; S.events.push({ type: 'friend', who: head.regular, gift }); } }
        S.cash.register += pay; S.served++; if (head.vip) S.stats.vip++;
        review(S, stars);
        S.events.push({ type: 'sale', amount: pay, item: head.want.item, vip: !!head.vip, count: head.want.count, stars, combo: S.combo });
        seat(S, S.queue.shift());
      }
    }
    for (let i = S.customers.length - 1; i >= 0; i--) {
      const c = S.customers[i];
      if (c.state === 'leave') { if (walk(c, S.door, P.customerSpeed, dt)) S.customers.splice(i, 1); }
      else if (c.state === 'toRival') { if (walk(c, S.door, P.customerSpeed * 1.2, dt)) c.state = 'toRival2'; }
      else if (c.state === 'toRival2') { const r = rivalSpot(S); if (walk(c, { x: r.x - Math.sign(r.x) * 2.2, z: r.z + 2 }, P.customerSpeed * 1.2, dt)) S.customers.splice(i, 1); }
      else if (c.state === 'toTable') { const t = S.stations[c.table]; if (walk(c, { x: t.x + 1.15, z: t.z }, P.customerSpeed, dt)) { c.state = 'eat'; t.eat = P.eatTime; c.face = -Math.PI / 2; } }
      else if (c.state === 'eat') {
        const t = S.stations[c.table]; t.eat -= dt;
        const storm = S.event && S.event.type === 'storm', warm = S.stations.hearth && S.stations.hearth.fuel > 0;
        if (t.eat <= 0) { t.state = 'dirty'; S.tips[t.id] = Math.round(priceOf(S, c.want.item) * c.want.count * P.tipShare * (c.vip ? 2 : 1) * (S.rush > 0 ? 2 : 1) * (hasPerk(S, 'tips') ? 1.25 : 1) * ratingMult(S) * (storm ? (warm ? 2 : 0.5) : 1) * (decor(S, 'tips') ? 1.2 : 1) * (S.critic && S.critic.stars === 5 ? 1.15 : 1) * (S.rival && S.rival.gone ? 1.1 : 1) * undercut(S) * (blooming(S) ? 1.5 : 1)); c.state = 'leave'; }
      }
    }
  }
  function seat(S, c) {
    const table = Object.values(S.stations).find(s => s.kind === 'table' && s.state === 'free');
    if (table && (S.rng() < 0.6 || c.foodie)) { c.state = 'toTable'; c.table = table.id; table.state = 'taken'; } else c.state = 'leave';
  }
  // A special guest gave up waiting. A foodie just goes; the critic leaves without a review (no harm, but no
  // bonus); a duel judge leaving means the duel is lost, so Big Crust heats up.
  function specialLeaves(S, g) {
    g.state = 'leave'; g.crafting = false; const tb = S.stations[g.table]; if (tb && tb.state === 'taken') tb.state = 'free';
    if (g.judge && S.rival) { const drop = loseDuel(S); S.rival.duelT = 120 + S.rng() * 60; S.events.push({ type: 'duelDone', win: false, score: 0, target: g.target, wins: S.rival.wins, gone: false, heat: S.rival.heat, drop, walked: true }); }
    else if (g.critic) { S.critic = { stars: 0, score: 0, left: true }; S.events.push({ type: 'criticDone', stars: 0, left: true, drop: 0 }); }
    else S.events.push({ type: 'foodieLeft' });
  }
  // A lost duel: Big Crust gets hotter (up to 3) and the town hears about it, so the rating drops.
  function loseDuel(S) {
    const R = S.rival; R.losses++; R.heat = Math.min(3, (R.heat || 0) + 1);
    const before = S.rating; S.rating = clampN(S.rating - 0.1 - 0.1 * R.heat, 1, 5);
    return Math.round((before - S.rating) * 10) / 10;
  }
  // The interface calls this when the hand-made pizza is done; quality goes from 0 to 1.
  function finishCraft(S, quality) {
    quality = Math.max(0, Math.min(1, quality));
    const c = S.craft && S.customers.find(o => o.id === S.craft.id); if (!c || c.state !== 'special') { S.craft = null; return 0; }
    const stars = quality >= 0.95 ? 5 : quality >= 0.7 ? 4 : quality >= 0.4 ? 3 : quality >= 0.15 ? 2 : 1;
    const pay = Math.round(priceOf(S, c.want.item) * (0.25 + 2.75 * quality * quality * quality) * (1 + 0.1 * S.combo) * (hasPerk(S, 'craft') ? 1.4 : 1) * (hasPerk(S, 'show') ? 2 : 1)); // below about 0.65 quality it pays less than a normal sale
    if (stars === 5) S.stats.perfect++;
    if (stars <= 2) S.combo = 0;
    S.cash.register += pay; S.served++; S.stats.crafted++; if (stars >= 4) S.combo = Math.min(comboMax(S), S.combo + 1); S.bestCombo = Math.max(S.bestCombo, S.combo);
    review(S, stars); S.events.push({ type: 'sale', amount: pay, item: c.want.item, crafted: true, stars, combo: S.combo });
    const score = Math.round((1 + 4 * quality) * 10) / 10;
    if (c.critic) {
      // the critic's review counts for a lot more than one customer's
      S.rating = clampN(S.rating + (stars - S.rating) * 0.45, 1, 5); S.critic = { stars, score };
      const bonus = stars === 5 ? pay : 0; S.cash.register += bonus;
      S.events.push({ type: 'criticDone', stars, score, bonus });
    }
    if (c.judge && S.rival) {
      const R = S.rival, win = score >= c.target; let prize = 0, drop = 0;
      if (win) { R.wins++; R.heat = 0; prize = Math.round(priceOf(S, c.want.item) * 4 * (1 + R.wins)); S.cash.register += prize; } else drop = loseDuel(S);
      R.duelT = 170 + S.rng() * 70; R.stealT = win ? 30 : 15;
      if (R.wins >= DUEL_WINS) { R.gone = true; R.heat = 0; }
      S.events.push({ type: 'duelDone', win, score, target: c.target, wins: R.wins, gone: !!R.gone, prize, heat: R.heat, drop });
    }
    S.craft = null; c.crafting = false; c.state = 'toTable'; // already at the table: sits down to eat, tips as usual
    return pay;
  }

  // ---------- Each location's own twist ----------
  // beach: high tide floods the farm for a while (farms and animals stop); roof: DJ tiles light up on the
  // floor (step on them for cash and a dash); harbor: boats want big orders against the clock;
  // alpine: snowstorms (keep the fireplace fed or guests get cold and impatient).
  function stepEvents(S, P, dt) {
    const id = SHOPS[S.shop].id;
    if (S.dash > 0) S.dash -= dt;
    if (id === 'roof') {
      S.tileT -= dt;
      for (let i = S.tiles.length - 1; i >= 0; i--) { const tl = S.tiles[i]; tl.t -= dt; if (Math.hypot(S.player.x - tl.x, S.player.z - tl.z) < 1.1) { const cash = Math.round(priceOf(S, 'pizza') * 2 * (1 + 0.2 * S.combo)); S.money += cash; S.earned += cash; S.dash = 3; S.stats.beats++; S.tiles.splice(i, 1); S.events.push({ type: 'beat', amount: cash, at: { x: tl.x, z: tl.z } }); } else if (tl.t <= 0) S.tiles.splice(i, 1); }
      if (S.tileT <= 0 && S.built.length >= 2) { const x = -14 + S.rng() * 28, z = 2.2 + S.rng() * 10; if (!Object.values(S.stations).some(st => st.w && Math.abs(st.x - x) < st.w / 2 + 1 && Math.abs(st.z - z) < st.d / 2 + 1)) { S.tiles.push({ x, z, t: 5, max: 5 }); S.tileT = 6 + S.rng() * 5; } else S.tileT = 0.3; }
      return;
    }
    if (id !== 'beach' && id !== 'alpine' && id !== 'sakura') return;
    if (S.built.length < (id === 'alpine' ? 6 : 5)) return;
    const kind = id === 'beach' ? 'tide' : id === 'sakura' ? 'bloom' : 'storm', len = id === 'beach' ? 15 : id === 'sakura' ? 20 : 25;
    if (S.event) { S.event.t -= dt; if (S.event.t <= 0) { if (S.event.warn) { S.event = { type: kind, t: len, max: len }; S.events.push({ type: kind }); } else { S.events.push({ type: kind + 'End' }); S.event = null; S.eventT = 140 + S.rng() * 60; } } }
    else { S.eventT -= dt; if (S.eventT <= 0) { S.event = { type: kind, warn: true, t: 6, max: 6 }; S.events.push({ type: kind + 'Warn' }); } }
    if (S.stations.hearth) S.stations.hearth.fuel = Math.max(0, S.stations.hearth.fuel - dt / (S.event && S.event.type === 'storm' && !S.event.warn ? 3.5 : 14));
  }
  const flooded = S => S.event && S.event.type === 'tide' && !S.event.warn;
  const blooming = S => S.event && S.event.type === 'bloom' && !S.event.warn;

  function stepDelivery(S, P, dt) {
    if (S.order && S.order.boat) { S.order.time -= dt; if (S.order.time <= 0) { S.order = null; S.orderT = 30 + S.rng() * 20; S.combo = 0; review(S, 2); S.events.push({ type: 'boatLeft' }); } }
    if (!S.stations.delivery || S.order) return;
    S.orderT -= dt;
    if (S.orderT > 0) return;
    const menu = S.menu.filter((p, i) => [S.stations.oven, S.stations.oven2, S.stations.oven3][i]);
    const boat = SHOPS[S.shop].id === 'harbor';
    const item = menu[Math.floor(S.rng() * menu.length)], count = (boat ? 6 : 4) + Math.floor(S.rng() * 4);
    S.order = { item, count, got: 0, pay: Math.round(priceOf(S, item) * count * P.deliveryBonus * (boat ? 1.6 : 1) * (hasPerk(S, 'ship') ? 1.5 : 1) / (S.boost.money > 0 ? 2 : 1)), boat, time: boat ? 80 : 0, max: 80 };
    S.events.push({ type: 'order' });
  }

  function buy(S, P, u) {
    S.built.push(u.id); delete S.paid[u.id]; add(S, u.id);
    if (S.built.length % CARD_EVERY === 0 && u.id !== 'sign') {
      const offer = dealCards(S);
      if (offer.length) { S.cardOffer = offer; S.events.push({ type: 'cardOffer' }); }
    }
    S.events.push({ type: 'unlock', id: u.id, label: u.label, at: padOf(S, u.id) });
    if (u.id === 'sign') { S.complete = true; S.events.push({ type: 'complete' }); }
  }
  function buyUpgrade(S, id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u || S.upg[id] >= u.max) return false;
    const cost = upgradeCost(S, u);
    if (S.money < cost) return false;
    S.money -= cost; S.upg[id]++; S.events.push({ type: 'upgrade', id });
    return true;
  }
  // The city map: after a shop is finished, open any location you haven't finished yet in this run.
  const openLocations = S => S.complete ? SHOPS.map((_, i) => i).filter(i => i !== S.shop && !S.done.some(d => d.shop === i)) : [];
  function nextShop(S, P, loc) {
    if (loc === undefined) loc = openLocations(S)[0];
    if (!openLocations(S).includes(loc)) return null;
    const leftover = Math.floor(S.money) + S.cash.register + S.cash.delivery;
    const tier = S.tier + 1;
    return create({ shop: loc, tier, done: [...S.done, { shop: S.shop, tier: S.tier }], bank: S.bank, money: Math.round(150 * TIERS[tier] * (1 + 2 * S.legacy.start)) + leftover, earned: S.earned, served: S.served, built: [], paid: {}, upg: S.upg, cash: { register: 0, delivery: 0 }, stars: S.stars, stats: S.stats, rating: S.rating, starPts: S.starPts, legacy: S.legacy, friends: S.friends, bestCombo: S.bestCombo }, P, 11 + tier * 7 + loc);
  }
  // Franchise: once every location is finished, start again from the corner with one more star (+15% on every sale forever).
  const canFranchise = S => S.complete && openLocations(S).length === 0;
  const seedMoney = S => Math.round((Math.floor(S.money) + S.cash.register + S.cash.delivery) * 0.1 + Math.floor(S.bank) * 0.5);
  function franchise(S, P) {
    if (!canFranchise(S)) return null;
    return create({ shop: 0, tier: 0, done: [], bank: 0, money: seedMoney(S) + Math.round(150 * 2 * S.legacy.start), earned: S.earned, served: S.served, built: [], paid: {}, upg: { speed: 0, carry: 0, staff: 0, ovens: 0, price: 0 }, cash: { register: 0, delivery: 0 }, stars: (S.stars || 0) + 1, starPts: (S.starPts || 0) + STAR_POINTS, stats: S.stats, legacy: S.legacy, friends: S.friends, bestCombo: S.bestCombo }, P, 21 + (S.stars || 0));
  }
  // Legacy: star points from each franchise buy permanent upgrades that change how every run plays.
  const STAR_POINTS = 3;
  const CRAFT_DRAIN = 3.2;
  const LEGACY = [{ id: 'start', max: 3 }, { id: 'cashier', max: 1 }, { id: 'rating', max: 3 }, { id: 'combo', max: 3 }, { id: 'income', max: 3 }, { id: 'speed', max: 3 }];
  const legacyCost = (S, l) => S.legacy[l.id] + 1;
  function buyLegacy(S, id) {
    const l = LEGACY.find(x => x.id === id); if (!l || S.legacy[id] >= l.max || S.starPts < legacyCost(S, l)) return false;
    S.starPts -= legacyCost(S, l); S.legacy[id]++; if (id === 'rating') S.rating = Math.min(5, S.rating + 0.3); S.events.push({ type: 'legacy', id }); return true;
  }

  // ---------- The guide: the single most useful thing to do next ----------
  // Shared by the game (as hint text) and the test bot. Returns { key, args, at } or null.
  function advice(S, P) {
    const st = S.stations, p = S.player, z = id => zones(st[id]), has = i => p.carry.includes(i), staff = r => S.staff.some(w => w.role === r);
    const cap = capacity(S, P), next = nextUnlocks(S)[0];
    if (next && S.money >= costOf(S, next) - (S.paid[next.id] || 0)) return { key: 'g_pad', args: [next.id], at: padOf(S, next.id) };
    if (S.cash.register >= priceOf(S, 'pizza') * 2 || (S.cash.register > 0 && S.money < priceOf(S, 'pizza'))) return { key: 'g_cash', at: z('register').cash };
    if (st.delivery && S.cash.delivery > 0) return { key: 'g_dcash', at: z('delivery').cash };
    const head = S.queue[0];
    if (!staff('cashier') && head && !head.moving && st.counter.stock[head.want.item] >= head.want.count) return { key: 'g_serve', at: z('register').serve };
    const guest = S.customers.find(g => g.state === 'special');
    if (guest) return { key: 'g_foodie', at: { x: guest.x, z: guest.z } };
    if (st.hearth && st.hearth.fuel < 2 && S.event && S.event.type === 'storm') { if (has('wheat')) return { key: 'g_hearth', at: z('hearth').in }; if (ripe(st.wheat)) return { key: 'g_wheat', at: st.wheat }; }
    const dirty = Object.values(st).find(s => s.kind === 'table' && s.state === 'dirty');
    if (dirty && !staff('waiter')) return { key: 'g_clean', at: dirty };
    if (S.tiles && S.tiles.length) { const tl = S.tiles.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)); if (Math.hypot(tl.x - p.x, tl.z - p.z) < 9) return { key: 'g_tile', at: { x: tl.x, z: tl.z } }; }
    if (PIZZAS.some(has)) { if (st.delivery && S.order && has(S.order.item)) return { key: 'g_load', at: z('delivery').in }; return { key: 'g_counter', at: z('counter').in }; }
    // carrying an ingredient: take it where it is needed (ovens first, so pizzas keep coming)
    const machines = Object.values(st).filter(m => m.kind === 'machine').sort((a, b) => (b.id.startsWith('oven') ? 1 : 0) - (a.id.startsWith('oven') ? 1 : 0));
    if (st.hearth && has('wheat') && room(S, st.hearth, 'wheat', P) > 2) return { key: 'g_hearth', at: z('hearth').in };
    for (const item of [...new Set(p.carry)]) { const m = machines.find(m => room(S, m, item, P) > 0); if (m) return item === 'dough' && m.id.startsWith('oven') ? { key: 'g_dough', at: z(m.id).in } : { key: 'g_take', args: [item, m.id], at: z(m.id).in }; }
    if (p.carry.length >= cap) return null;
    for (const id of ['oven', 'oven2', 'oven3']) if (st[id] && st[id].ready >= (staff('baker') ? 6 : 2) && demand(S, st[id].out, P) > 0) return { key: 'g_ready', at: z(id).out };
    if (staff('farmer')) return null;
    // otherwise fetch what an oven is short of, following the chain back to a farm or a machine
    const fetch = (item, depth) => {
      const farm = Object.values(st).find(f => f.kind === 'farm' && f.item === item);
      if (farm) return ripe(farm) ? { key: item === 'wheat' ? 'g_wheat' : item === 'tomato' ? 'g_tomato' : 'g_crop', args: [item], at: farm } : null;
      const m = Object.values(st).find(m => m.kind === 'machine' && m.out === item);
      if (!m || depth > 3) return null;
      if (m.ready > 0) return { key: item === 'dough' ? 'g_pickdough' : item === 'cheese' ? 'g_cheese' : item === 'milk' ? 'g_milk' : 'g_collect', args: [item], at: z(m.id).out };
      for (const k in m.need) if (m.have[k] < 1) { const r = fetch(k, depth + 1); if (r) return r; }
      return null;
    };
    for (const id of ['oven', 'oven2', 'oven3']) { const o = st[id]; if (!o) continue; for (const k in o.need) if (o.have[k] < 2) { const r = fetch(k, 0); if (r) return r; } }
    return null;
  }

  // One step. `input` is the chef's walking direction, each from -1 to 1.
  function step(S, P, dt, input) {
    S.t += dt; S.events.length = 0; GAPS = S.gaps; QX = S.defs.register.x;
    if (S.done.length) S.bank = Math.min(bankCap(S), S.bank + incomeRate(S) * dt);
    const p = S.player;
    let ix = input ? input.x : 0, iz = input ? input.z : 0;
    const mag = Math.hypot(ix, iz); if (mag > 1) { ix /= mag; iz /= mag; }
    const speed = P.playerSpeed * (hasPerk(S, 'shoes') ? 1.15 : 1) * (1 + 0.1 * S.upg.speed) * (1 + 0.06 * S.legacy.speed) * (S.boost.speed > 0 || S.dash > 0 ? 1.6 : 1);
    const k = Math.min(1, dt * 14);
    p.vx += (ix * speed - p.vx) * k; p.vz += (iz * speed - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.moving = Math.hypot(p.vx, p.vz) > 0.6;
    if (p.moving) p.face = Math.atan2(p.vx, p.vz);
    // solid things push the chef out
    for (const st of Object.values(S.stations)) {
      if (!['machine', 'counter', 'register', 'delivery', 'desk', 'table', 'hearth'].includes(st.kind)) continue;
      const hw = (st.kind === 'table' ? 0.75 : st.w / 2) + 0.45, hd = (st.kind === 'table' ? 0.75 : st.d / 2) + 0.45;
      const dx = p.x - st.x, dz = p.z - st.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) { if (hw - Math.abs(dx) < hd - Math.abs(dz)) p.x = st.x + Math.sign(dx || 1) * hw; else p.z = st.z + Math.sign(dz || 1) * hd; }
    }
    const bx = Math.max(-17.2, Math.min(17.2, p.x)), bz = Math.max(-12.6, Math.min(13.6, p.z));
    if (bx !== p.x) { p.x = bx; p.vx = 0; }
    if (bz !== p.z) { p.z = bz; p.vz = 0; }

    // farms regrow, machines work
    const faster = (1 + 0.15 * S.upg.ovens) * (hasPerk(S, 'oven') ? 1.2 : 1), grows = hasPerk(S, 'farm') ? 1.3 : 1;
    for (const st of Object.values(S.stations)) {
      if (flooded(S) && st.z < -3) continue;
      if (st.kind === 'farm') for (let i = 0; i < st.plots.length; i++) { if (st.plots[i] < 1) { const before = st.plots[i]; st.plots[i] = Math.min(1, before + dt * grows / st.grow); } }
      if (st.kind === 'machine') {
        const can = st.ready < P.machineOut && Object.keys(st.need).every(n => st.have[n] >= st.need[n]);
        if (st.work > 0) { st.work -= dt * faster; if (st.work <= 0) { st.work = 0; st.ready++; S.events.push({ type: 'made', item: st.out, at: st.id }); } }
        else if (can) { for (const n in st.need) st.have[n] -= st.need[n]; st.work = st.time; S.events.push({ type: 'start', at: st.id }); }
      }
    }

    work(S, P, p, dt, capacity(S, P), null);
    stepStaff(S, P, dt);
    stepCustomers(S, P, dt);
    stepDelivery(S, P, dt);
    stepEvents(S, P, dt);

    // walking over money takes it; walking up to a dirty table cleans it
    for (const [key, id] of [['register', 'register'], ['delivery', 'delivery']]) {
      const st = S.stations[id];
      if (st && S.cash[key] > 0 && within(p, zones(st).cash)) { const amount = S.cash[key]; S.cash[key] = 0; S.money += amount; S.earned += amount; S.events.push({ type: 'cash', amount, at: zones(st).cash, from: key }); }
    }
    for (const st of Object.values(S.stations)) if (st.kind === 'table' && st.state === 'dirty' && within(p, zones(st).use)) clean(S, st);

    // unlock squares drain money while the chef stands on them
    S.paying = null;
    for (const u of nextUnlocks(S)) {
      const pad = padOf(S, u.id);
      if (Math.abs(p.x - pad.x) < 1.25 && Math.abs(p.z - pad.z) < 1.05 && Math.hypot(p.vx, p.vz) < speed * 0.55) {
        const cost = costOf(S, u), done = S.paid[u.id] || 0;
        const take = Math.min(S.money, cost - done, Math.max(1, Math.ceil(cost * dt / P.payTime)));
        if (take > 0) { S.money -= take; S.paid[u.id] = done + take; S.paying = u.id; }
        if ((S.paid[u.id] || 0) >= cost) buy(S, P, u);
        break;
      }
    }
    for (const b in S.boost) S.boost[b] = Math.max(0, S.boost[b] - dt);
    // rush hour: every few minutes a crowd arrives and tips double for a short while
    if (S.built.length >= 5) {
      if (S.rush > 0) { S.rush -= dt; if (S.rush <= 0) { S.rush = 0; S.events.push({ type: 'rushEnd' }); } }
      else { S.rushT -= dt; if (S.rushT <= 0) { S.rush = hasPerk(S, 'rush') ? 45 : 30; S.rushT = (150 + S.rng() * 60) * (hasPerk(S, 'rush') ? 0.7 : 1); S.stats.rushes++; S.spawnT = Math.min(S.spawnT, 0.5); S.events.push({ type: 'rush' }); } }
    }
    return S;
  }

  const SIM = { ITEMS, PIZZAS, NAMES, PRICE, SHOPS, TIERS, KINDS, LAYOUTS, UNLOCKS, BASE, UPGRADES, DOOR, STAR_BONUS, create, toSave, step, zones, room, ripe, nextUnlocks, padOf, costOf, priceOf, upgradeCost, buyUpgrade, nextShop, openLocations, canFranchise, seedMoney, franchise, finishCraft, CRAFT_DRAIN, CARDS, MECH_CARDS, CARD_EVERY, pickCard, rerollCards, investorCash, rivalSpot, undercut, UNDERCUT, RIVAL_AT, DUEL_WINS, DECOR, REGULARS, FRIEND_AT, buyLegacy, LEGACY, legacyCost, STAR_POINTS, comboMax, flooded, blooming, HEARTH_MAX, advice, capacity, queueSpot, demand, route, hasPerk, incomeRate, bankCap, unlocksFor, stationsFor, gapsFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.SIM = SIM;
})(this);
