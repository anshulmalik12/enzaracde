// Slice Street v1.9
// HUD, bubbles over the shop, every panel, rewards, and the loop. Uses game.js and meta.js globals.
// Layout works in landscape (720 tall) and portrait (640 wide): positions come from W, H and PORTRAIT.
'use strict';
let screen = 'title'; // title | play | upgrades | away | complete | pause | settings | daily | quests | wardrobe | map
let mapSel = -1, craft = null, craftResult = null, tipCard = null;
// First time a system shows up, a short card explains it (once per save).
const tipQueue = [];
function tip(key) { if (!meta.tips) meta.tips = {}; if (meta.tips[key] || (tipCard && tipCard.key === key) || tipQueue.includes(key)) return; meta.tips[key] = true; if (tipCard) tipQueue.push(key); else tipCard = { key, t: 12 }; }
function nextTip() { tipCard = tipQueue.length ? { key: tipQueue.shift(), t: 12 } : null; }
let backTo = 'play', deskDismissed = false, away = 0, awayDoubled = false, toast = null, bigPop = null, adPaused = false, wiping = false;
let questTab = 'quests', achPage = 0, resetArm = 0, dailyResult = null;
const moneyPops = [], celebrations = [];
let moneyShown = 0, moneyPulse = 0, metaT = 0, comboPop = null;

// ---- Rewards: rewarded ads on portals, or free with a cooldown when there are no ads ----------------
const FREE_CD = { speed: 240, money: 240, drop: 300, finish: 420, away: 0, reroll: 0 };
const freeCd = { speed: 0, money: 0, drop: 0, finish: 0, away: 0, reroll: 0 };
let adBusy = false;
const offerReady = kind => !adBusy && (PLATFORM.rewardAvailable() || (!PLATFORM.ads && freeCd[kind] <= 0));
function watchAd(kind) {
  if (adBusy) return;
  if (PLATFORM.rewardAvailable()) { adBusy = true; PLATFORM.showRewarded(ok => { adBusy = false; if (ok) giveReward(kind); else say(t('toast_noad')); }); }
  else if (!PLATFORM.ads && freeCd[kind] <= 0) { freeCd[kind] = FREE_CD[kind]; giveReward(kind); }
  else say(t('toast_noad'));
}
function giveReward(kind) {
  if (kind === 'speed') { S.boost.speed = P.boostSeconds; say(t('toast_skates')); sfx('boost'); }
  else if (kind === 'money') { S.boost.money = P.boostSeconds; say(t('toast_double')); sfx('boost'); }
  else if (kind === 'drop') { const amount = SIM.priceOf(S, 'pizza') * P.cashDrop; S.money += amount; S.earned += amount; cashPop(amount, S.player); sfx('delivered'); }
  else if (kind === 'finish') { const u = SIM.nextUnlocks(S).find(x => x.id === S.paying || x.id === adPad()?.id); if (u) { const need = SIM.costOf(S, u) - (S.paid[u.id] || 0); S.money += need; S.earned += need; cashPop(need, S.player); sfx('delivered'); } }
  else if (kind === 'away' && !awayDoubled) { awayDoubled = true; away *= 2; sfx('upgrade'); }
  else if (kind === 'reroll') { if (SIM.rerollCards(S)) { sfx('upgrade'); drawCards.openAt = clock.now(); } }
  persist();
}
PLATFORM.onPause = () => { adPaused = true; adMuted = true; if (audio) audio.out.gain.value = 0; updateMusic(); };
PLATFORM.onResume = () => { adPaused = false; adMuted = false; setMuted(muted); };

// the unlock square the chef stands on, when half of what it still needs is saved
function adPad() { const p = S.player; for (const u of SIM.nextUnlocks(S)) { const at = SIM.padOf(S, u.id), left = SIM.costOf(S, u) - (S.paid[u.id] || 0); if (Math.abs(p.x - at.x) < 1.25 && Math.abs(p.z - at.z) < 1.05 && S.money < left && (S.paid[u.id] || 0) + S.money >= SIM.costOf(S, u) * P.adFinishShare) return u; } return null; }
function say(text, time = 2.2) { toast = { text, t: time, max: time }; }
function cashPop(amount, at) { moneyPops.push({ text: '+' + fmt(amount), x: at.x, z: at.z, t: 1.1 }); }
function celebrate(title, sub, color = 'gold') { celebrations.push({ title, sub, color }); }

// ---- Turning the rules' events into things you see and hear --------------------------------------
const posOf = id => { const st = S.stations[id]; return st ? { x: st.x, z: st.z } : { x: 0, z: 0 }; };
function handleEvents() {
  for (const e of S.events) {
    if (e.type === 'pick') {
      const mine = e.who === S.player, from = S.stations[e.from];
      let at = V(from.x, 0.9, from.z);
      if (from.kind === 'machine') at = V(from.x + from.w / 2 - 0.15, 0.4 + from.ready * 0.18, from.z + from.d / 2);
      else if (views.get(e.from)?.plants[e.plot]) { views.get(e.from).plants[e.plot].getWorldPosition(at); at.y = 0.9; burst(at.x, at.y, at.z, 4, e.item === 'tomato' || e.item === 'chili' ? [0x69db7c, 0xff8787] : [0xffe066, 0xd9a520], 2, 2, 0.6, 0.4); }
      fly(itemClone(e.item), at, () => handOf(e.who), 0.18, 0.9);
      if (mine) sfx('pick', { rate: 0.92 + Math.min(14, S.player.carry.length) * 0.025 });
    } else if (e.type === 'drop') {
      const st = S.stations[e.to]; if (!st) continue;
      const to = st.kind === 'machine' ? V(st.x - st.w / 2, 0.5, st.z + st.d / 2) : st.kind === 'counter' ? V(st.x - 1.7 + Math.max(0, S.menu.indexOf(e.item)) * 1.7, 1.6, st.z) : V(st.x + 2.4, 0.8, st.z - 1.2);
      fly(itemClone(e.item), handOf(e.who), to, 0.18, 0.9);
      if (e.who === S.player) sfx('drop');
    } else if (e.type === 'made') { const st = posOf(e.at); burst(st.x + 1.2, 1.4, st.z + 1, 8, [0xffd43b, 0xffffff, 0xff922b], 2.4, 2.5, 0.6, 0.5); if (Math.hypot(st.x - S.player.x, st.z - S.player.z) < 9) sfx('made'); }
    else if (e.type === 'sale') {
      if (!(e.crafted && e.stars === 5)) sfx('serve'); const r = S.stations.register; cashPop(e.amount, { x: r.x + 2.7, z: r.z }); if (e.combo >= 2) comboPop = { n: e.combo, t: 1 };
      for (let i = 0; i < (e.vip ? 10 : 4); i++) { const b = MOD.bill(); setTimeout(() => fly(b, V(r.x, 1.7, r.z), V(r.x + 2.75, 0.8, r.z - 0.2), 0.28, 1.1), i * 55); }
      seasonXp(meta, 1 + (e.vip ? 2 : 0) + (e.crafted && e.stars === 5 ? 4 : 0)); countToday(meta); if (record(meta, 'combo', e.combo || 0) && e.combo >= 5) say(t('newRecord') + '  ' + t('combo', e.combo));
      questProgress(meta, 'serve', 1); weekProgress(meta, 1, 'serve'); if (e.vip) weekProgress(meta, 1, 'vip'); if (e.crafted) weekProgress(meta, 1, 'craft'); tip('tip_rating'); if (e.combo >= 2) { tip('tip_combo'); if (e.combo > (handleEvents.lastCombo || 0)) sfx('combo', { rate: 0.9 + 0.07 * e.combo }); questBest(meta, 'combo', e.combo); }
      handleEvents.lastCombo = e.combo;
      if (e.crafted) { questProgress(meta, 'craft', 1); if (e.stars === 5) { questProgress(meta, 'perfect', 1); sfx('perfect'); } }
      if (e.vip) { questProgress(meta, 'vip', 1); burst(r.x, 2, r.z, 40, [0xfcc419, 0xffffff, 0x9775fa], 6, 5, 1, 1.2); sfx('win', { vol: 0.5 }); buzz(30); }
    }
    else if (e.type === 'cash') { sfx('cash'); sfx('coin', { delay: 0.08 }); cashPop(e.amount, e.at); moneyPulse = 1; questProgress(meta, 'earn', e.amount); const n = clamp(Math.round(e.amount / (8 * SIM.TIERS[S.tier])), 5, 16); for (let i = 0; i < n; i++) setTimeout(() => fly(MOD.bill(), V(e.at.x + (vr() - 0.5), 0.6, e.at.z + (vr() - 0.5)), () => V(S.player.x, 1.5, S.player.z), 0.26, 1.8), i * 32); }
    else if (e.type === 'unlock') { if (e.id === 'sign') PLATFORM.happy(); sfx('unlock'); burst(e.at.x, 1.2, e.at.z, 60, [0xffd43b, 0x69db7c, 0x4dabf7, 0xff6b6b, 0xffffff], 8, 6, 1, 1.4); bigPop = { text: unlockLabel(S, e.id), sub: t('newTag'), t: 1.9, max: 1.9 }; shake = 0.6; if (String(e.id).startsWith('decor')) tip('tip_decor'); buzz(25); questProgress(meta, 'unlock', 1); persist(); }
    else if (e.type === 'upgrade') { sfx('upgrade'); questProgress(meta, 'upgrade', 1); }
    else if (e.type === 'order') { sfx('order'); say(t('toast_order', S.order.count, itemName(S.order.item)), 3.2); if (S.order.boat) tip('tip_boat'); }
    else if (e.type === 'delivered') { sfx('delivered'); say(t('toast_sent')); questProgress(meta, 'deliver', 1); }
    else if (e.type === 'clean') { sfx('clean'); burst(e.at.x, 1.3, e.at.z, 12, [0xffffff, 0x8ce9ff], 3, 2.5, 0.7, 0.6); questProgress(meta, 'clean', 1); }
    else if (e.type === 'vip') { sfx('order'); say(t('toast_vip'), 3.4); }
    else if (e.type === 'foodie') { sfx('order'); say(t('foodieToast'), 3.4); tip('tip_foodie'); }
    else if (e.type === 'foodieLeft') say(t('foodieGone'), 2.6);
    else if (e.type === 'critic') { sfx('warn'); bigPop = { text: t('criticTitle'), sub: t('criticSub'), t: 2.2, max: 2.2, color: '#ffe066' }; tip('tip_critic'); }
    else if (e.type === 'criticDone') {
      if (e.left) say(t('criticGone'), 3);
      else if (e.stars === 5) { celebrate(t('criticPick'), t('criticPickSub'), '#ffe066'); questProgress(meta, 'perfect', 0); } else say(t('criticSays', e.stars), 3.4);
    }
    else if (e.type === 'rivalOpen') { sfx('warn'); bigPop = { text: t('rivalOpen'), sub: t('rivalSub'), t: 2.4, max: 2.4, color: '#d0bfff' }; shake = 0.3; tip('tip_rival'); setTimeout(() => peekRival(2.6, true), 600); }
    else if (e.type === 'duel') { sfx('order'); bigPop = { text: t('duelTitle'), sub: t('beat', e.target.toFixed(1)), t: 2, max: 2, color: '#d0bfff' }; }
    else if (e.type === 'duelDone') {
      if (e.gone) { celebrate(t('rivalGone'), t('rivalGoneSub'), '#d0bfff'); sfx('win'); setTimeout(() => peekRival(2.4, true), 3200); }
      else if (e.win) say(t('duelWinToast', e.wins, SIM.DUEL_WINS) + (e.prize ? '  +' + fmt(e.prize) : ''), 3.4);
      else { say(t(e.walked ? 'duelWalkToast' : 'duelHeatToast', e.heat || 1, e.drop ? e.drop.toFixed(1) : '0.1'), 3.8); sfx('angry'); shake = 0.35; buzz(60); }
      meta.duels = (meta.duels || 0) + (e.win ? 1 : 0);
    }
    else if (e.type === 'stolen') { sfx('warn', { vol: 0.5 }); say(t('stolenToast'), 2.6); const m = people.get(e.who); if (m) burst(m.position.x, 2.4, m.position.z, 10, [0x7048e8, 0xfcc419], 2, 2.5, 0.6, 0.6); if (!S.craft) setTimeout(() => peekRival(2), 1100); }
    else if (e.type === 'cardOffer') { /* the chime plays when the card screen opens */ }
    else if (e.type === 'card') { sfx('win', { vol: 0.5 }); say(t('cardPicked', t('card_' + e.id)), 2.8); }
    else if (e.type === 'angry') { if (e.quiet) continue; sfx('angry'); say(t('toast_angry')); buzz(60); tip('tip_angry'); } // a critic or judge walking out has its own message
    else if (e.type === 'tideWarn' || e.type === 'stormWarn' || e.type === 'bloomWarn') { sfx('warn'); say(t(e.type), 3.5); tip(e.type === 'tideWarn' ? 'tip_tide' : e.type === 'stormWarn' ? 'tip_storm' : 'tip_bloom'); }
    else if (e.type === 'tide' || e.type === 'storm' || e.type === 'bloom') { sfx('boost'); bigPop = { text: t(e.type), sub: '', t: 1.8, max: 1.8, color: e.type === 'bloom' ? '#fcc2d7' : e.type === 'storm' ? '#e7f5ff' : '#a5d8ff' }; shake = 0.3; }
    else if (e.type === 'tideEnd' || e.type === 'stormEnd' || e.type === 'bloomEnd') say(t(e.type));
    else if (e.type === 'beat') { sfx('coin'); sfx('boost', { vol: 0.5 }); cashPop(e.amount, e.at); burst(e.at.x, 0.5, e.at.z, 24, [0xff6ec7, 0x9775fa, 0x8ce9ff, 0xffffff], 5, 5, 0.9, 0.8); moneyPulse = 1; questProgress(meta, 'earn', e.amount); }
    else if (e.type === 'boatLeft') { sfx('buzz'); say(t('boatLeft')); }
    else if (e.type === 'craftStart') { openCraft(); }
    else if (e.type === 'legacy') { sfx('upgrade'); }
    else if (e.type === 'regular') { sfx('order'); say(`${t('reg_' + e.who)}: “${t('hi_' + e.who)}”`, 3.6); tip('tip_regular'); }
    else if (e.type === 'regularServed') { weekProgress(meta, 1, 'regular'); seasonXp(meta, 3); if (e.n < SIM.FRIEND_AT) say(t('friendPts', t('reg_' + e.who), e.n, SIM.FRIEND_AT), 2.6); }
    else if (e.type === 'friend') { sfx('friend'); celebrate(t('reg_' + e.who), t('friendGift', t('reg_' + e.who), fmt(e.gift))); buzz(40); }
    else if (e.type === 'vipLeft') say(t('toast_vipleft'));
    else if (e.type === 'rush') { sfx('boost'); bigPop = { text: t('rushTag'), sub: t('tip') + ' x2', t: 1.9, max: 1.9 }; shake = 0.4; updateMusic(); }
    else if (e.type === 'rushEnd') { say(t('toast_rushend')); updateMusic(); }
    else if (e.type === 'complete') { const secs = Math.round(S.shopT || 0); if (secs > 30 && record(meta, 'fast_' + S.shop, secs, (a, b) => a < b)) setTimeout(() => say(t('newRecord') + '  ' + t('rec_fast') + ': ' + clockText(secs), 3), 2400); setTimeout(() => { screen = 'complete'; sfx('win'); stick = null; PLATFORM.happy(); persist(); }, 2200); }
  }
  if (S.paying) { sfx('pay', { rate: 0.9 + (S.paid[S.paying] || 0) / SIM.costOf(S, S.unlocks.find(u => u.id === S.paying)) * 0.7 }); const u = SIM.padOf(S, S.paying); if (vr() < 0.35) fly(MOD.bill(), V(S.player.x, 1.6, S.player.z), V(u.x, 0.3, u.z), 0.25, 1.1); }
}

// ---- The guide: the rules decide what to do next (SIM.advice); here it becomes words ----------------
function guide() {
  const a = SIM.advice(S, P);
  if (a) {
    let text;
    if (a.key === 'g_pad') text = t('g_pad', unlockLabel(S, a.args[0]));
    else if (a.key === 'g_take') text = t('g_take', itemName(a.args[0]).toLowerCase(), t('st_' + a.args[1]));
    else if (a.key === 'g_tile') text = t('g_tile');
    else if (a.key === 'g_crop' || a.key === 'g_collect') text = t(a.key, itemName(a.args[0]).toLowerCase());
    else text = t(a.key);
    return { text, at: a.at };
  }
  const next = SIM.nextUnlocks(S)[0]; if (!next) return null;
  return { text: t('g_save', fmt(SIM.costOf(S, next) - (S.paid[next.id] || 0) - S.money), unlockLabel(S, next.id)), at: null };
}

const clockText = s => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
// ---- Drawing kit ---------------------------------------------------------------------------------
const INK = '#2a1a12';
const BTN = { green: ['#8ce99a', '#37b24d', '#1f7a32'], red: ['#ff8787', '#e03131', '#9a1b1b'], blue: ['#74c0fc', '#1c7ed6', '#125a9c'], gold: ['#ffe066', '#fab005', '#c07f00'], grey: ['#ced4da', '#868e96', '#555b63'], purple: ['#d0bfff', '#7950f2', '#4c2fb5'], orange: ['#ffc078', '#fd7e14', '#c2560a'] };
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
// the biggest size, up to `size`, at which `s` fits in `maxW`
function fitSize(s, size, maxW, min = 12) { if (PORTRAIT) { min = Math.max(min, 18); size = Math.max(size, 20); } ctx.font = `600 ${size}px ${FONT}`; const w = ctx.measureText(s).width * 1.06; return w <= maxW ? size : Math.max(min, Math.floor(size * maxW / w)); }
function text(s, x, y, size, color, align = 'center', outline = 0, maxW = 0) { if (PORTRAIT) size = Math.max(size, 20); if (maxW) size = fitSize(s, size, maxW); ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(42,26,18,0.85)'; ctx.strokeText(s, x, y); } ctx.fillStyle = color; ctx.fillText(s, x, y); }
function bigText(s, x, y, size, fill = '#fffaf0', align = 'center', maxW = 0) {
  if (maxW) size = fitSize(s, size, maxW);
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.fontKerning = 'none'; ctx.letterSpacing = Math.round(size * 0.04) + 'px';
  ctx.lineWidth = Math.max(3, size * 0.17); ctx.strokeStyle = INK; ctx.strokeText(s, x, y + Math.max(2, size * 0.08)); ctx.strokeText(s, x, y);
  ctx.fillStyle = fill === 'gold' ? vgrad(y - size * 0.45, y + size * 0.45, ['#fff3bf', '#ffd43b', '#f59f00']) : fill; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; ctx.fontKerning = 'auto';
}
// a soft card: light fill, thin coloured rim, a gloss line at the top
function card(x, y, w, h, r = 20, fill = '#fffdf8', rim = 'rgba(120,90,60,0.3)') {
  rr(x, y + 4, w, h, r); ctx.fillStyle = 'rgba(40,20,5,0.16)'; ctx.fill();
  rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = rim; ctx.stroke();
  if (h > 30) { rr(x + 4, y + 3, w - 8, Math.min(22, h * 0.3), Math.max(2, r - 4)); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); }
}
// pressing: returns true (and has saved the context) if this box is the one being pressed
function pressIn(x, y, w, h) {
  if (!pressedAt(x, y, w, h)) return false;
  pressFx.drawn = true; ctx.save(); ctx.translate(x + w / 2, y + h / 2 + 3); ctx.scale(0.95, 0.95); ctx.translate(-(x + w / 2), -(y + h / 2)); return true;
}
function pressOut(on, x, y, w, h, r) { if (!on) return; rr(x, y, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fill(); ctx.restore(); }
function btn(x, y, w, h, label, kind = 'green', size = 28, fn = null) {
  const c = BTN[kind], r = Math.min(20, h / 2.6), pd = pressIn(x, y, w, h);
  if (!pd) { rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill(); }
  rr(x, y, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(x + 3, y + 3, w - 6, h - 6, r - 2); ctx.fillStyle = vgrad(y + 3, y + h - 3, c); ctx.fill();
  rr(x + 9, y + 8, w - 18, (h - 16) * 0.4, r - 7); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
  if (label) bigText(label, x + w / 2, y + h / 2 + 2, size, '#fffaf0', 'center', w - 22);
  pressOut(pd, x, y, w, h, r); if (fn) button(x, y, w, h, () => { sfx('click'); fn(); });
}
function billIcon(x, y, s) { rr(x - s, y - s * 0.62, s * 2, s * 1.24, s * 0.22); ctx.fillStyle = '#37b24d'; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * 0.36, 0, 7); ctx.fillStyle = '#d3f9d8'; ctx.fill(); }
function itemIcon(type, x, y, s) { const i = icons[type]; if (i && i.complete) ctx.drawImage(i, x - s / 2, y - s / 2, s, s); }
function tag(x, y, label, color) { const fs = PORTRAIT ? 19 : 15, th = PORTRAIT ? 30 : 24; ctx.font = `600 ${fs}px ${FONT}`; const w = Math.max(38, ctx.measureText(label).width + 14); rr(x - w / 2, y - th / 2, w, th, 8); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); text(label, x, y + 1, fs, '#fff'); }
const offerTag = (x, y) => PLATFORM.ads ? tag(x, y, t('ad'), '#e03131') : tag(x, y, t('free'), '#2f9e44');
const dim = a => { ctx.fillStyle = `rgba(35,18,8,${a})`; ctx.fillRect(0, 0, W, H); };
function badge(x, y, n) { ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fillStyle = '#e03131'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); text(n > 0 ? String(n) : '!', x, y + 1, 16, '#fff'); }
function star(x, y, r, fill = '#fcc419') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = Math.max(2, r * 0.18); ctx.strokeStyle = INK; ctx.stroke(); }
function check(x, y, s, color = '#2f9e44') { ctx.beginPath(); ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x - s * 0.12, y + s * 0.4); ctx.lineTo(x + s * 0.55, y - s * 0.4); ctx.lineWidth = s * 0.22; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.stroke(); }
function lock(x, y, s) { ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#868e96'; ctx.beginPath(); ctx.arc(x, y - s * 0.2, s * 0.3, Math.PI, 0); ctx.stroke(); rr(x - s * 0.45, y - s * 0.2, s * 0.9, s * 0.7, s * 0.12); ctx.fillStyle = '#868e96'; ctx.fill(); }
// Small pictures drawn with paths for the round menu buttons.
function glyph(kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'gift') { rr(-s * 0.42, -s * 0.12, s * 0.84, s * 0.55, s * 0.06); ctx.fill(); rr(-s * 0.5, -s * 0.3, s, s * 0.2, s * 0.05); ctx.fill(); ctx.fillStyle = '#e03131'; ctx.fillRect(-s * 0.07, -s * 0.3, s * 0.14, s * 0.73); ctx.beginPath(); ctx.ellipse(-s * 0.16, -s * 0.38, s * 0.16, s * 0.09, -0.5, 0, 7); ctx.ellipse(s * 0.16, -s * 0.38, s * 0.16, s * 0.09, 0.5, 0, 7); ctx.fill(); }
  else if (kind === 'quests') { rr(-s * 0.36, -s * 0.44, s * 0.72, s * 0.88, s * 0.08); ctx.fill(); ctx.strokeStyle = '#7950f2'; ctx.lineWidth = s * 0.09; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.22 + i * s * 0.22); ctx.lineTo(-s * 0.12, -s * 0.13 + i * s * 0.22); ctx.lineTo(0, -s * 0.3 + i * s * 0.22); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 0.06, -s * 0.2 + i * s * 0.22); ctx.lineTo(s * 0.24, -s * 0.2 + i * s * 0.22); ctx.stroke(); } }
  else if (kind === 'hat') { ctx.fillRect(-s * 0.3, s * 0.02, s * 0.6, s * 0.3); for (const [dx, dy, r] of [[-0.2, -0.12, 0.2], [0.2, -0.12, 0.2], [0, -0.26, 0.24]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, 7); ctx.fill(); } }
  else if (kind === 'up') { ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(s * 0.38, 0); ctx.lineTo(s * 0.14, 0); ctx.lineTo(s * 0.14, s * 0.4); ctx.lineTo(-s * 0.14, s * 0.4); ctx.lineTo(-s * 0.14, 0); ctx.lineTo(-s * 0.38, 0); ctx.closePath(); ctx.fill(); }
  else if (kind === 'gear') { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? s * 0.32 : s * 0.44; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, 7); ctx.fillStyle = '#1c7ed6'; ctx.fill(); }
  else if (kind === 'map') { ctx.beginPath(); ctx.moveTo(-s * 0.42, -s * 0.3); ctx.lineTo(-s * 0.14, -s * 0.4); ctx.lineTo(s * 0.14, -s * 0.3); ctx.lineTo(s * 0.42, -s * 0.4); ctx.lineTo(s * 0.42, s * 0.3); ctx.lineTo(s * 0.14, s * 0.4); ctx.lineTo(-s * 0.14, s * 0.3); ctx.lineTo(-s * 0.42, s * 0.4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.arc(s * 0.08, -s * 0.06, s * 0.13, 0, 7); ctx.fill(); }
  else if (kind === 'star') { ctx.restore(); star(x, y, s * 0.45, '#fffaf0'); return; }
  else if (kind === 'pause') { ctx.fillRect(-s * 0.24, -s * 0.3, s * 0.16, s * 0.6); ctx.fillRect(s * 0.08, -s * 0.3, s * 0.16, s * 0.6); }
  ctx.restore();
}
function lerpColor(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(k, 0, 1))).join(',')})`; }
function sauceDot(x, y, r, kind) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = kind === 'red' ? '#d9361e' : '#fff3d0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#b8792e'; ctx.stroke(); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill(); }
function moodFace(x, y, r, mood) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = mood > 0.6 ? '#69db7c' : mood > 0.3 ? '#ffd43b' : '#ff6b6b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * r * 0.35, y - r * 0.2, r * 0.13, 0, 7); ctx.fill(); }
  ctx.beginPath(); if (mood > 0.6) ctx.arc(x, y + r * 0.05, r * 0.45, 0.2, Math.PI - 0.2); else if (mood > 0.3) { ctx.moveTo(x - r * 0.4, y + r * 0.35); ctx.lineTo(x + r * 0.4, y + r * 0.35); } else ctx.arc(x, y + r * 0.7, r * 0.4, Math.PI + 0.3, -0.3); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
}
function roundBtn(x, y, kind, color, fn, n = 0) { btn(x, y, 64, 58, '', color, 20, fn); glyph(kind, x + 32, y + 29, 34); if (n) badge(x + 58, y + 4, n); }
function speaker(x, y, off) { ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 15, y - 6); ctx.lineTo(x - 7, y - 6); ctx.lineTo(x + 3, y - 14); ctx.lineTo(x + 3, y + 14); ctx.lineTo(x - 7, y + 6); ctx.lineTo(x - 15, y + 6); ctx.closePath(); ctx.fill(); if (off) { ctx.beginPath(); ctx.moveTo(x + 8, y - 7); ctx.lineTo(x + 18, y + 7); ctx.moveTo(x + 18, y - 7); ctx.lineTo(x + 8, y + 7); ctx.stroke(); } else for (const r of [9, 16]) { ctx.beginPath(); ctx.arc(x + 4, y, r, -0.9, 0.9); ctx.stroke(); } }
// A centred panel with a title and a close button; returns its box.
function panel(title, w, h, onClose) {
  w = Math.min(w, W - 24); h = Math.min(h, H - 40);
  const x = Math.round((W - w) / 2), y = Math.round(Math.max(20, (H - h) / 2));
  rr(x, y + 10, w, h, 30); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  rr(x, y, w, h, 30); ctx.fillStyle = vgrad(y, y + h, ['#fffdf8', '#f3ede2']); ctx.fill();
  ctx.save(); rr(x, y, w, h, 30); ctx.clip();
  ctx.fillStyle = vgrad(y, y + 92, ['rgba(70,64,58,0.97)', 'rgba(44,40,36,0.97)']); ctx.fillRect(x, y, w, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x, y, w, 40);
  ctx.fillStyle = 'rgba(255,212,59,0.9)'; ctx.fillRect(x, y + 92, w, 4); ctx.restore();
  rr(x, y, w, h, 30); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  rr(x - 1.5, y - 1.5, w + 3, h + 3, 31); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(40,30,20,0.45)'; ctx.stroke();
  bigText(title, W / 2, y + 48, 42, 'gold', 'center', w - 200);
  if (onClose) closeBtn(x + w - 52, y + 46, onClose);
  return { x, y, w, h };
}
// the round red close button
function closeBtn(cx, cy, fn) {
  const r = PORTRAIT ? 36 : 30, pd = pressIn(cx - r, cy - r, r * 2, r * 2);
  ctx.beginPath(); ctx.arc(cx, cy + 3, r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = vgrad(cy - r, cy + r, ['#ff8787', '#e03131', '#b02525']); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  ctx.lineWidth = r * 0.2; ctx.lineCap = 'round'; ctx.strokeStyle = '#fff'; const d = r * 0.36; ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
  pressOut(pd, cx - r, cy - r, r * 2, r * 2, r); button(cx - r, cy - r, r * 2, r * 2, () => { sfx('click'); fn(); });
}
const closeTo = s => () => { screen = s; };

// ---- Bubbles over the shop -----------------------------------------------------------------------
function bubble(x, y, w, h, tail = true, rim = 'rgba(42,26,18,0.6)') {
  rr(x - w / 2, y - h, w, h, 14); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = rim; ctx.stroke();
  if (tail) { ctx.beginPath(); ctx.moveTo(x - 9, y - 1); ctx.lineTo(x, y + 11); ctx.lineTo(x + 9, y - 1); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill(); }
}
function drawWorldLabels() {
  // only the two customers at the front say what they want; the second leans aside so the bubbles never stack up
  S.queue.slice(0, 2).forEach((c, i) => {
    if (c.moving && i > 0) return; const s = toScreen(c.x, 2.75, c.z); if (!s.front) return;
    const big = i === 0, x = s.x - (i ? 86 : 0), y = s.y + (i ? 8 : 0), w = big ? 92 : 74, h = big ? 46 : 38;
    bubble(x, y, w + (c.vip ? 20 : 0), h, !i, c.vip ? '#f59f00' : undefined);
    if (c.foodie) { itemIcon(c.want.item, x - (big ? 20 : 17), y - (big ? 23 : 19), big ? 46 : 36); text('?', x + (big ? 22 : 18), y - (big ? 22 : 18), big ? 28 : 22, '#d9480f'); }
    else { itemIcon(c.want.item, x - (big ? 20 : 17), y - (big ? 23 : 19), big ? 46 : 36); text(`x${c.want.count}`, x + (big ? 22 : 18), y - (big ? 22 : 18), big ? 23 : 19, '#2a1a12'); }
    if (c.regular) tag(x, y - h - 10, t('reg_' + c.regular) + ' ♥' + Math.min(SIM.FRIEND_AT, (S.friends[c.regular] || 0)), '#e64980'); else if (c.critic) tag(x, y - h - 10, t('criticTag'), '#212529'); else if (c.judge) tag(x, y - h - 10, t('judgeTag'), '#7048e8'); else if (c.foodie) tag(x, y - h - 10, t('foodieTag'), '#d9480f'); else if (c.surfer) tag(x, y - h - 10, t('surferTag'), '#1098ad');
    if (!c.vip && c.patienceMax) moodFace(x - w / 2 - 4, y - h / 2, 12, c.patience / c.patienceMax);
    if (c.vip) { tag(x, y - h - 10, t('vipTag'), '#7950f2'); const k = clamp(c.patience / c.patienceMax, 0, 1); ctx.beginPath(); ctx.arc(x + w / 2 + 4, y - h / 2, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.lineWidth = 5; ctx.strokeStyle = k > 0.35 ? '#40c057' : '#fa5252'; ctx.stroke(); }
  });
  // a VIP further back still shows their crown tag
  S.queue.slice(2).forEach(c => { if (!c.vip) return; const s = toScreen(c.x, 2.9, c.z); if (s.front) tag(s.x, s.y, t('vipTag'), '#7950f2'); });
  // a special guest at a table: what they want, who they are, how long they will wait, and "walk here to cook"
  for (const c of S.customers) {
    if (c.state !== 'special' || c.crafting) continue; const s = toScreen(c.x, 2.75, c.z); if (!s.front) continue;
    const x = s.x, y = s.y + Math.sin(clock.now() * 3) * 3, w = 92, h = 46, col = c.critic ? '#212529' : c.judge ? '#7048e8' : '#d9480f';
    bubble(x, y, w, h, true, col); itemIcon(c.want.item, x - 20, y - 23, 46); text('?', x + 22, y - 22, 28, col);
    tag(x, y - h - 10, t(c.critic ? 'criticTag' : c.judge ? 'judgeTag' : 'foodieTag') + (c.judge ? ' · ' + t('beat', c.target.toFixed(1)) : ''), col);
    moodFace(x - w / 2 - 4, y - h / 2, 12, c.patience / c.patienceMax);
    text(t('specialTag'), x, y + 26, 15, '#fffaf0', 'center', 4);
  }
  for (const st of Object.values(S.stations)) {
    if (st.kind === 'machine') {
      const near = Math.hypot(st.x - S.player.x, st.z - S.player.z) < 9.5; if (!near) continue;
      const needs = Object.keys(st.need), s = toScreen(st.x - st.w * 0.12, 3.35, st.z), w = needs.length * 66 + 12;
      bubble(s.x, s.y, w, 40, false);
      needs.forEach((n, k) => { const x = s.x - w / 2 + 28 + k * 66; itemIcon(n, x, s.y - 20, 36); text(String(st.have[n]), x + 27, s.y - 19, 19, st.have[n] ? '#2f9e44' : '#e03131'); });
      if (st.work > 0) { const q = toScreen(st.x + st.w * 0.3, 2.9, st.z + 0.8); ctx.beginPath(); ctx.arc(q.x, q.y, 18, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill(); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.arc(q.x, q.y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - st.work / st.time)); ctx.closePath(); ctx.fillStyle = '#69db7c'; ctx.fill(); itemIcon(st.out, q.x, q.y, 28); }
    }
    if (st.kind === 'table' && st.state === 'dirty') { const s = toScreen(st.x, 2.6, st.z); bubble(s.x, s.y, 80, 38); billIcon(s.x - 18, s.y - 19, 12); text(t('tip'), s.x + 17, s.y - 18, 18, '#2f9e44', 'center', 0, 44); }
    if (st.kind === 'hearth') { const s = toScreen(st.x, 3.6, st.z); bubble(s.x, s.y, 120, 36, false); const k = st.fuel / SIM.HEARTH_MAX; rr(s.x - 50, s.y - 26, 100, 16, 8); ctx.fillStyle = '#e9dcc4'; ctx.fill(); rr(s.x - 50, s.y - 26, Math.max(16, 100 * k), 16, 8); ctx.fillStyle = k < 0.25 ? '#fa5252' : '#fd7e14'; ctx.fill(); }
    if (st.kind === 'delivery' && S.order) { const s = toScreen(st.x + 1.2, 4.4, st.z); s.x = clamp(s.x, 175, W - 250); if (S.order.boat) { tag(s.x, s.y - 74, t('boatTag') + ' ' + Math.ceil(S.order.time) + 's', S.order.time < 20 ? '#e03131' : '#1c7ed6'); } bubble(s.x, s.y, 150, 62); itemIcon(S.order.item, s.x - 44, s.y - 33, 48); text(`${S.order.got}/${S.order.count}`, s.x + 14, s.y - 41, 24, '#2a1a12'); billIcon(s.x - 4, s.y - 15, 10); text(fmt(S.order.pay), s.x + 12, s.y - 14, 18, '#2f9e44', 'left'); }
    if (st.kind === 'register' && !S.serving && S.queue[0] && !S.queue[0].moving && !S.staff.some(w => w.role === 'cashier')) { const z = SIM.zones(st).serve, s = toScreen(z.x, 0.1, z.z); ctx.beginPath(); ctx.ellipse(s.x, s.y, 38, 22, 0, 0, 7); ctx.setLineDash([9, 7]); ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.setLineDash([]); text(t('serve'), s.x, s.y, 17, '#fff', 'center', 4, 90); }
  }
  const p = S.player;
  if (p.carry.length >= SIM.capacity(S, P)) { const s = toScreen(p.x, 2.9 + p.carry.length * 0.2, p.z); bigText(t('max'), s.x, s.y, 26, '#ffe066'); }
  for (const m of moneyPops) { const s = toScreen(m.x, 2 + (1.1 - m.t) * 2, m.z); ctx.globalAlpha = clamp(m.t * 2, 0, 1); billIcon(s.x - 34, s.y, 14); bigText(m.text, s.x - 14, s.y, 28, '#b2f2bb', 'left'); ctx.globalAlpha = 1; }
}

// ---- HUD -----------------------------------------------------------------------------------------
function moneyBar() {
  const s = 1 + moneyPulse * 0.06, mh = PORTRAIT ? 72 : 60, mw = 220;
  ctx.save(); ctx.translate(16, 14); ctx.translate(110, mh / 2); ctx.scale(s, s); ctx.translate(-110, -mh / 2);
  glass(0, 0, mw, mh, 22); icon('bills', 34, mh / 2, 50);
  bigText(fmt(moneyShown), 66, mh / 2 + 2, PORTRAIT ? 34 : 32, '#fffaf0', 'left', 118);
  ctx.restore();
  // the cash-drop "+" only once the side menu is open (not on a brand-new save)
  const early = S.built.length < 3 && !S.stars && S.shop === 0;
  if (screen === 'play' && !early && offerReady('drop')) {
    const ps = PORTRAIT ? 56 : 36, px = PORTRAIT ? 16 + mw + 8 : 192, py = PORTRAIT ? 14 + (mh - ps) / 2 : 26;
    const pd = pressIn(px, py, ps, ps);
    rr(px, py, ps, ps, 12); ctx.fillStyle = PORTRAIT ? 'rgba(52,48,44,0.78)' : 'rgba(255,255,255,0.18)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke(); text('+', px + ps / 2, py + ps / 2 + 1, PORTRAIT ? 40 : 28, '#fffaf0');
    pressOut(pd, px, py, ps, ps, 12); button(px, py, ps, ps, () => { sfx('click'); watchAd('drop'); });
  }
}
function drawHud() {
  buttons = [];
  drawWorldLabels();
  moneyBar();
  // shop name, crown badge and a gradient progress bar (its own row on phones)
  const done = S.built.length + (S.free || []).length, total = S.unlocks.length;
  const sx = PORTRAIT ? 16 : 246, sy = PORTRAIT ? 96 : 14, cw = PORTRAIT ? W - 32 : 330, ch = PORTRAIT ? 66 : 60;
  glass(sx, sy, cw, ch, 22); icon('crown', sx + 34, sy + ch / 2, 50);
  text(shopName(S.shop) + (S.stars ? `  ★${S.stars}` : ''), sx + 66, sy + (PORTRAIT ? 21 : 20), PORTRAIT ? 23 : 19, '#fffaf0', 'left', 0, cw - (PORTRAIT ? 170 : 80));
  const bx = sx + 66, bw = cw - 66 - (PORTRAIT ? 96 : 62), k = done / total, by = sy + ch - 22;
  rr(bx, by, bw, 12, 6); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#3bc9db'); gr.addColorStop(0.6, '#ffd43b'); gr.addColorStop(1, '#ff922b');
  rr(bx, by, Math.max(12, bw * k), 12, 6); ctx.fillStyle = gr; ctx.fill();
  ctx.beginPath(); ctx.arc(bx + Math.max(6, bw * k), by + 6, 9, 0, 7); ctx.fillStyle = '#ffd43b'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff3bf'; ctx.stroke();
  text(`${done}/${total}`, sx + cw - 14, PORTRAIT ? sy + ch / 2 + 1 : by + 6, PORTRAIT ? 24 : 15, 'rgba(255,255,255,0.9)', 'right');
  // the rating card (part stars are drawn part-filled), and the combo badge beside it
  const ry = PORTRAIT ? sy + ch + 10 : 82, rh = PORTRAIT ? 50 : 44, rsx = PORTRAIT ? 16 : 16;
  glass(rsx, ry, 220, rh, 18);
  for (let i = 0; i < 5; i++) {
    const f = clamp(S.rating - i, 0, 1), x = 38 + i * 27, y = ry + rh / 2;
    star(x, y, 11, 'rgba(255,255,255,0.22)');
    if (f > 0.05) { ctx.save(); ctx.beginPath(); ctx.rect(x - 12, y - 13, 24 * (f > 0.9 ? 1 : f), 26); ctx.clip(); star(x, y, 11, '#fcc419'); ctx.restore(); }
  }
  text(S.rating.toFixed(1), 186, ry + rh / 2 + 1, PORTRAIT ? 24 : 20, '#fffaf0', 'left');
  if (S.combo >= 2) {
    const cx = PORTRAIT ? 246 : sx, pop = comboPop ? 1 + comboPop.t * 0.25 : 1, label = t('combo', S.combo); ctx.font = `600 22px ${FONT}`; const w = ctx.measureText(label).width + 72, my = ry + rh / 2;
    ctx.save(); ctx.translate(cx + w / 2, my); ctx.scale(pop, pop); ctx.translate(-(cx + w / 2), -my);
    rr(cx, ry, w, rh, rh / 2); ctx.fillStyle = vgrad(ry, ry + rh, ['#ff6b6b', '#c92a2a']); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffa94d'; ctx.stroke();
    icon('flame', cx + 26, my - 3 + Math.sin(clock.now() * 12) * 1.5, 36); bigText(label, cx + 48, my + 2, 22, '#fffaf0', 'left');
    ctx.restore();
  }
  // top right: sound and pause, round
  const rad = PORTRAIT ? 36 : 30, rcy = PORTRAIT ? 14 + 36 : 42;
  const round = (cx, kind, c1, c2, fn) => {
    const pd = pressIn(cx - rad, rcy - rad, rad * 2, rad * 2);
    ctx.beginPath(); ctx.arc(cx, rcy + 2, rad + 2, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill(); ctx.beginPath(); ctx.arc(cx, rcy, rad, 0, 7); ctx.fillStyle = vgrad(rcy - rad, rcy + rad, [c1, c2]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); icon(kind, cx, rcy, rad * 1.2);
    pressOut(pd, cx - rad, rcy - rad, rad * 2, rad * 2, rad); button(cx - rad, rcy - rad, rad * 2, rad * 2, () => { sfx('click'); fn(); });
  };
  round(W - rad - 16, 'pause', '#ffd43b', '#e8a200', () => { screen = 'pause'; stick = null; });
  round(W - rad * 3 - 30, muted ? 'muted' : 'speaker', muted ? '#adb5bd' : '#74c0fc', muted ? '#6c757d' : '#1c7ed6', () => setMuted(!muted));
  // the side menu: icon tiles (in one see-through panel on wide screens; loose and slim on phones)
  const early = S.built.length < 3 && !S.stars && S.shop === 0, items = [];
  const ds = dailyState(meta);
  // daily gift and quests show from the first unlock, so a first session already sees what tomorrow brings
  const giftsOpen = S.built.length >= 1 || S.stars || S.shop > 0;
  if (giftsOpen) items.push(['gift', () => { screen = 'daily'; stick = null; dailyResult = null; }, ds.ready ? -1 : 0]);
  if (giftsOpen) items.push(['scroll', () => { screen = 'quests'; stick = null; }, questsClaimable(meta)]);
  if (!early) items.push(['hat', () => { screen = 'wardrobe'; stick = null; meta.seenOutfits = meta.owned.length; }, meta.owned.length > (meta.seenOutfits || 1) ? meta.owned.length - meta.seenOutfits : 0]);
  if (S.done.length || S.complete) items.push(['map', () => { screen = 'map'; stick = null; mapSel = -1; }, S.complete || S.bank >= SIM.incomeRate(S) * 300 ? -1 : 0]);
  if (S.starPts > 0 || S.stars || S.done.length || Object.values(S.legacy).some(v => v)) items.push(['star', () => { screen = 'legacy'; stick = null; }, S.starPts > 0 ? S.starPts : 0]);
  if (S.stations.desk) items.push(['upgrade', () => { screen = 'upgrades'; stick = null; }, SIM.UPGRADES.some(u => S.upg[u.id] < u.max && S.money >= SIM.upgradeCost(S, u)) ? -1 : 0]);
  const menuY = PORTRAIT ? ry + rh + 14 : 140;
  if (items.length) {
    const ts = PORTRAIT ? 72 : 64, gap = PORTRAIT ? 8 : 10, tx = PORTRAIT ? 12 : 22;
    if (!PORTRAIT) glass(12, menuY, ts + 20, items.length * (ts + gap) + 12, 24, false);
    items.forEach(([kind, fn, n], i) => {
      const ty = menuY + (PORTRAIT ? 0 : 10) + i * (ts + gap), pd = pressIn(tx, ty, ts, ts);
      tile(tx, ty, ts, null); icon(kind, tx + ts / 2, ty + ts / 2, ts * 0.68); pressOut(pd, tx, ty, ts, ts, 18);
      button(tx, ty, ts, ts, () => { sfx('click'); fn(); }); if (n) badge(tx + ts - 4, ty + 4, n);
    });
  }
  // right column: boosts, as light pills with a picture and a FREE or AD tag
  const offers = [['speed', t('b_speed'), S.boost.speed, 'skate'], ['money', t('b_money'), S.boost.money, 'coins'], ['drop', t('b_drop'), 0, 'parachute']];
  let y = PORTRAIT ? menuY : 96;
  for (const [kind, label, left, pic] of offers) {
    const w = PORTRAIT ? 180 : 164, h = PORTRAIT ? 72 : 58, x = W - w - 16, fs = PORTRAIT ? 20 : 16;
    if (left > 0) { glass(x, y, w, h, 20, false); icon(pic, x + 30, y + h / 2, 42); text(label, x + 58, y + h * 0.34, fs - 1, '#2a1a12', 'left', 0, w - 66); text(`${Math.ceil(left)}s`, x + 58, y + h * 0.7, fs + 2, '#d9480f', 'left'); y += h + 10; }
    else if (!early && offerReady(kind)) { const pd = pressIn(x, y, w, h); glass(x, y, w, h, 20, false); icon(pic, x + 30, y + h / 2, 42); text(label, x + 58, y + h / 2 + 1, fs, '#2a1a12', 'left', 0, w - 66); pressOut(pd, x, y, w, h, 20); button(x, y, w, h, () => { sfx('click'); watchAd(kind); }); offerTag(x + w - 22, y + 2); y += h + 10; }
  }
  // the rival's standing, and the perk cards held in this shop
  const R = S.rival, rw = PORTRAIT ? 180 : 164;
  if (R && !S.complete) {
    const x = W - rw - 16, h = PORTRAIT ? 64 : 52; glass(x, y, rw, h, 18, true);
    ctx.beginPath(); ctx.arc(x + 28, y + h / 2, 17, 0, 7); ctx.fillStyle = R.gone ? '#868e96' : '#7048e8'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fcc419'; ctx.stroke(); text('B', x + 28, y + h / 2 + 1, 18, '#fcc419');
    text(R.gone ? t('rivalClosed') : 'Big Crust', x + 54, y + h * 0.34, PORTRAIT ? 19 : 15, '#fffaf0', 'left', 0, rw - (R.heat && !R.gone ? 110 : 62));
    if (!R.gone) {
      for (let i = 0; i < SIM.DUEL_WINS; i++) star(x + 62 + i * 22, y + h * 0.72, 8, i < R.wins ? '#fcc419' : 'rgba(255,255,255,0.25)');
      // heat 1-3: how hard Big Crust is luring right now (a lost duel makes it hotter)
      if (R.heat) { const hot = R.heat >= 3 ? 0.55 + 0.45 * Math.abs(Math.sin(clock.now() * 5)) : 1; ctx.globalAlpha = hot; const col = R.heat >= 2 ? '#ff6b6b' : '#ff8787'; text(t('rivalHot'), x + rw - 10, y + h * 0.72, PORTRAIT ? 18 : 13, col, 'right', 0, rw - 140); text(`-${Math.round(SIM.UNDERCUT * 100 * R.heat)}%`, x + rw - 10, y + h * 0.34, PORTRAIT ? 19 : 15, col, 'right'); ctx.globalAlpha = 1; }
    }
    button(x, y, rw, h, () => { sfx('click'); peekRival(2.4, true); say(R.gone ? t('rivalClosed') : t('rivalInfo', R.wins, SIM.DUEL_WINS, R.heat || 0), 3); });
    y += h + 10;
  }
  // cards held: tap one to see what it does
  if ((S.cards || []).length) { const s2 = PORTRAIT ? 48 : 38; S.cards.forEach((id, i) => { const cx = W - 16 - s2 / 2 - i * (s2 + 6), cy = y + s2 / 2; medal(CARD_ICON[id] || 'star', cx, cy, s2 / 2, CARD_TINT[id]); button(cx - s2 / 2 - 3, cy - s2 / 2 - 3, s2 + 6, s2 + 6, () => { sfx('click'); say(`${t('card_' + id)}: ${cardDesc(id)}`, 3.2); }); }); }
  // rush hour banner
  const topBanner = PORTRAIT ? 500 : 140;
  if (S.event && !S.rush) { const ev = S.event, label = ev.warn ? t(ev.type + 'Warn') : `${t(ev.type)}  ${Math.ceil(ev.t)}s`; ctx.save(); ctx.translate(W / 2, topBanner + 24); const size = fitSize(label, 22, PORTRAIT ? W - 200 : W - 420, 14); ctx.font = `600 ${size}px ${FONT}`; const w = ctx.measureText(label).width + 50; card(-w / 2, -24, w, 48, 24, ev.warn ? '#fff3bf' : '#a5d8ff', ev.warn ? '#f59f00' : '#1c7ed6'); text(label, 0, 1, size, '#2a1a12'); ctx.restore(); }
  if (S.rush > 0) { const pulse = 1 + Math.sin(clock.now() * 8) * 0.04, label = `${t('rushTag')}  ${Math.ceil(S.rush)}s`; ctx.save(); ctx.translate(W / 2, topBanner + 24); ctx.scale(pulse, pulse); ctx.font = `600 24px ${FONT}`; const w = ctx.measureText(label).width + 50; card(-w / 2, -24, w, 48, 24, '#ff6b6b', '#c92a2a'); bigText(label, 0, 1, 24); ctx.restore(); }
  const pad = screen === 'play' && offerReady('finish') ? adPad() : null;
  if (pad) { const bw = Math.min(400, W - 60); btn(W / 2 - bw / 2, H - 150, bw, 64, '', 'green', 22, () => watchAd('finish')); offerTag(W / 2 + bw / 2 - 20, H - 148); bigText(t('adFinish', unlockLabel(S, pad.id).toUpperCase()), W / 2, H - 116, 22, '#fffaf0', 'center', bw - 60); }
  if (S.complete && screen === 'play') { const bw = Math.min(440, W - 60), last = SIM.canFranchise(S); btn(W / 2 - bw / 2, H - 150, bw, 66, last ? t('franchise') : t('openMap'), last ? 'gold' : 'green', 24, () => { screen = last ? 'complete' : 'map'; stick = null; mapSel = -1; }); }
  if (S.tiles && S.tiles.length) tip('tip_tiles');
  if (S.queue.some(c => c.surfer)) tip('tip_surfer');
  if (S.starPts > 0) tip('tip_legacy');
  if (S.built.length >= 6) tip('tip_weekly');
  if (S.rating > ((meta.records || {}).rating || 0) + 0.05) record(meta, 'rating', Math.round(S.rating * 10) / 10);
  const g = screen === 'play' && !S.complete ? guide() : null;
  arrow.visible = !!(g && g.at) && screen === 'play';
  if (g) {
    const cut = g.text.search(/[:：]\s/), head = cut > 0 ? g.text.slice(0, cut + 1) + ' ' : g.text, tail = cut > 0 ? g.text.slice(cut + 1).trim() : '';
    const size = fitSize(g.text, 22, W - 120, 14); ctx.font = `600 ${size}px ${FONT}`; const hw = ctx.measureText(head).width, tw2 = tail ? ctx.measureText(tail).width : 0, w = Math.min(W - 24, hw + tw2 + 86);
    glass(W / 2 - w / 2, H - 74, w, 52, 26); icon('target', W / 2 - w / 2 + 30, H - 48, 34);
    const x0 = W / 2 - w / 2 + 56; text(head, x0, H - 47, size, '#fffaf0', 'left'); if (tail) text(tail, x0 + hw, H - 47, size, '#ffd43b', 'left');
  }
  if (g && g.at) {
    arrow.position.set(g.at.x, 3.1 + Math.sin(clock.now() * 6) * 0.25, g.at.z); arrow.rotation.y = clock.now() * 2;
    const s = toScreen(g.at.x, 1.5, g.at.z);
    // the target is off screen or under the HUD: a flat arrow on the line from the screen centre to it,
    // inside the safe area and never past the target, turned to point straight at it
    if (s.x < 30 || s.x > W - 30 || s.y < 100 || s.y > H - 90) {
      const cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy, d = Math.hypot(dx, dy) || 1, L = 90, R = W - 90, T = 165, B = H - 140;
      let k = Math.max(0, (d - 75) / d); if (dx) k = Math.min(k, (dx > 0 ? R - cx : L - cx) / dx); if (dy) k = Math.min(k, (dy > 0 ? B - cy : T - cy) / dy);
      const ex = cx + dx * k, ey = cy + dy * k, a = Math.atan2(s.y - ey, s.x - ex); ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-6, -22); ctx.lineTo(-6, -9); ctx.lineTo(-28, -9); ctx.lineTo(-28, 9); ctx.lineTo(-6, 9); ctx.lineTo(-6, 22); ctx.closePath(); ctx.fillStyle = '#ffd43b'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  }
  if (tipCard && screen === 'play') {
    const msg = t(tipCard.key), tw = Math.min(W - 32, 660), size = PORTRAIT ? 22 : 19, lh = size + 8; ctx.font = `600 ${size}px ${FONT}`;
    const words = msg.split(' '), lines = []; let line = '';
    for (const w of words) { const nx = line ? line + ' ' + w : w; if (ctx.measureText(nx).width > tw - 170 && line) { lines.push(line); line = w; } else line = nx; } lines.push(line);
    const th = Math.max(PORTRAIT ? 96 : 80, 30 + lines.length * lh), ty = H - 96 - th - (pad ? 80 : 0), tx = W / 2 - tw / 2;
    glass(tx, ty, tw, th, 22, true);
    ctx.beginPath(); ctx.arc(tx + 34, ty + 34, 20, 0, 7); ctx.fillStyle = '#ffd43b'; ctx.fill(); text('?', tx + 34, ty + 35, 24, INK);
    lines.forEach((l, i) => text(l, tx + 66, ty + 15 + lh / 2 + i * lh, size, '#fffaf0', 'left'));
    const ow = PORTRAIT ? 88 : 84, oh = PORTRAIT ? 72 : 60;
    btn(tx + tw - ow - 12, ty + th / 2 - oh / 2, ow, oh, t('ok'), 'green', 24, nextTip);
  }
  if (stick) { ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 74, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke(); const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(d, 62) / d; ctx.beginPath(); ctx.arc(stick.ox + dx * k, stick.oy + dy * k, 32, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); ctx.stroke(); }
  const toastY = S.rush > 0 || S.event ? topBanner + 62 : topBanner;
  drawPops();
}
function drawPops() {
  // portrait: under the right column (boosts, rival chip, cards) in play, and under the line cam in the kitchen
  const tb = PORTRAIT ? 640 : 140, toastY = screen === 'craft' ? (PORTRAIT ? 566 : 300) : S.rush > 0 || S.event ? tb + 62 : tb;
  if (toast) {
    ctx.globalAlpha = clamp(Math.min(toast.t, toast.max - toast.t) * 5, 0, 1);
    // long messages wrap onto up to 3 lines instead of shrinking or running off the screen
    const maxW = PORTRAIT ? W - 90 : W - 380, size = PORTRAIT ? 24 : 22; ctx.font = `600 ${size}px ${FONT}`;
    const lines = []; let line = '';
    for (const word of toast.text.split(' ')) { const nx = line ? line + ' ' + word : word; if (ctx.measureText(nx).width > maxW && line) { lines.push(line); line = word; } else line = nx; }
    if (line) lines.push(line);
    const shown = lines.slice(0, 3), lh = size + 8, bh = 52 + (shown.length - 1) * lh;
    const w = Math.min(W - 24, Math.max(...shown.map(l => ctx.measureText(l).width)) + 56), ty2 = bigPop ? (PORTRAIT ? 760 : toastY + 150) : toastY;
    glass(W / 2 - w / 2, ty2, w, bh, 26, true);
    shown.forEach((l, i) => text(l, W / 2, ty2 + 27 + i * lh, size, '#fffaf0', 'center', 0, w - 40));
    ctx.globalAlpha = 1;
  }
  if (bigPop) { const k = clamp((bigPop.max - bigPop.t) * 6, 0, 1); ctx.globalAlpha = clamp(bigPop.t * 3, 0, 1); ctx.save(); ctx.translate(W / 2, PORTRAIT ? (screen === 'craft' ? 330 : 640) : (screen === 'craft' ? 230 : 220)); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); bigText(bigPop.sub, 0, -46, 30, '#b2f2bb', 'center', W - 60); bigText(bigPop.text.toUpperCase(), 0, 8, 60, bigPop.color || 'gold', 'center', W - 60); ctx.restore(); ctx.globalAlpha = 1; }
}

// ---- Screens ---------------------------------------------------------------------------------------
function drawTitle() {
  buttons = [];
  const started = S.served > 0 || S.built.length > 0;
  const g = PORTRAIT ? ctx.createLinearGradient(0, 0, 0, H) : ctx.createLinearGradient(0, 0, 760, 0);
  if (PORTRAIT) { g.addColorStop(0, 'rgba(40,24,6,0.78)'); g.addColorStop(0.45, 'rgba(40,24,6,0.2)'); g.addColorStop(0.62, 'rgba(40,24,6,0.15)'); g.addColorStop(1, 'rgba(40,24,6,0.82)'); }
  else { g.addColorStop(0, 'rgba(40,24,6,0.72)'); g.addColorStop(0.75, 'rgba(40,24,6,0.35)'); g.addColorStop(1, 'rgba(40,24,6,0)'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, PORTRAIT ? W : 780, H);
  const cx = PORTRAIT ? W / 2 : 340, s = PORTRAIT ? 0.78 : 0.9;
  logo(cx, PORTRAIT ? 230 : 210, s);
  const ry = PORTRAIT ? 400 : 372; ribbon(cx, ry, PORTRAIT ? 480 : 520, 64, t('tagline'), PORTRAIT ? 28 : 30);
  // the big PLAY button with its arrow
  const pw = PORTRAIT ? 400 : 420, ph = 100, px0 = cx - pw / 2, py0 = PORTRAIT ? H - 470 : 446;
  btn(px0, py0, pw, ph, '', 'green', 40, play);
  const label = started ? t('keep') : t('open'); ctx.font = `600 44px ${FONT}`; const lw = Math.min(pw - 130, ctx.measureText(label).width);
  bigText(label, cx - 26, py0 + ph / 2 + 3, 44, '#fffaf0', 'center', pw - 130);
  const ax = cx - 26 + lw / 2 + 30, ay = py0 + ph / 2 + 2; ctx.beginPath(); ctx.moveTo(ax - 14, ay - 20); ctx.lineTo(ax + 18, ay); ctx.lineTo(ax - 14, ay + 20); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#fffaf0'; ctx.fill();
  let y2 = py0 + ph + 30;
  if (started) { text(t('builtLine', shopName(S.shop), S.built.length + (S.free || []).length, S.unlocks.length, fmt(S.money)), cx, y2, 19, '#fff3e0', 'center', 5, PORTRAIT ? W - 40 : 620); y2 += 30; }
  if (S.stars) { star(cx - 70, y2, 14); text(t('starsLine', Math.round(SIM.STAR_BONUS * 100 * S.stars)), cx - 50, y2 + 1, 18, '#ffe066', 'left', 5); }
  // how to play, as three pictures with words
  const hw = PORTRAIT ? W - 40 : 600, hh = PORTRAIT ? 96 : 84, hx = cx - hw / 2, hy = PORTRAIT ? H - 220 : H - 128;
  glass(hx, hy, hw, hh, 22, true);
  const parts = TOUCH ? [['hand', t('hintDrag')], ['slice', t('hintAuto2')]] : [['keys', t('hintKeys2')], ['hand', t('hintDrag')], ['slice', t('hintAuto2')]];
  const seg = hw / parts.length;
  parts.forEach(([pic, words], i) => {
    const sx = hx + i * seg + (PORTRAIT ? 8 : 14), sy = hy + hh / 2;
    icon(pic, sx + 28, sy, PORTRAIT ? 44 : 48); text(words, sx + 58, sy + 1, PORTRAIT ? 21 : 17, '#fffaf0', 'left', 0, seg - (PORTRAIT ? 70 : 80));
    if (i) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(hx + i * seg, hy + 16, 2, hh - 32); }
  });
  text(t('hintSave2'), cx, hy + hh + 28, PORTRAIT ? 20 : 16, '#ffe8cc', 'center', 4, hw);
  // top right: settings, sound, full screen
  const q = PORTRAIT ? 72 : 64;
  const sq = (x, kind, fn) => { const pd = pressIn(x, 16, q, q); if (!pd) { rr(x, 20, q, q, 16); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill(); } rr(x, 16, q, q, 16); ctx.fillStyle = vgrad(16, 16 + q, ['#6b86a8', '#3f5a7a']); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#c9a86a'; ctx.stroke(); icon(kind, x + q / 2, 16 + q / 2, q * 0.6); pressOut(pd, x, 16, q, q, 16); button(x, 16, q, q, () => { sfx('click'); fn(); }); };
  sq(W - q - 20, 'full', toggleFull);
  sq(W - 2 * q - 32, muted ? 'muted' : 'speaker', () => setMuted(!muted));
  sq(W - 3 * q - 44, 'gear', () => { backTo = 'title'; screen = 'settings'; });
}
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement); } catch (e) { /* not allowed here */ } }
function play() {
  if (S.craft) { S.craft = null; S.customers.forEach(c => { c.crafting = false; }); }
  screen = 'play'; rollQuests(meta, S);
  if (away === 0 && !play.checked) { play.checked = true; away = offlineEarnings(); if (away > 0) { screen = 'away'; return; } }
  if (dailyState(meta).ready && !play.dailyShown && (S.built.length >= 1 || S.shop > 0 || S.stars)) { play.dailyShown = true; screen = 'daily'; dailyResult = null; }
  updateMusic();
}
function drawAway() {
  drawHud(); buttons = []; dim(0.55);
  const canDouble = !awayDoubled && offerReady('away');
  const b = panel(t('welcome'), 540, canDouble ? 420 : 350);
  text(t('awayText'), W / 2, b.y + 122, 24, '#5a3a22', 'center', 0, b.w - 40);
  billIcon(W / 2 - 92, b.y + 196, 34); bigText(fmt(away), W / 2 - 40, b.y + 198, 62, '#b2f2bb', 'left');
  let y = b.y + 260;
  if (canDouble) { btn(W / 2 - 170, y, 340, 60, PLATFORM.ads ? t('doubleAd') : t('doubleFree'), 'blue', 24, () => watchAd('away')); offerTag(W / 2 + 160, y + 2); y += 74; }
  btn(W / 2 - 170, y, 340, 66, t('collect'), 'green', 32, () => { S.money += away; S.earned += away; sfx('cash'); moneyPulse = 1; away = 0; screen = 'play'; persist(); if (dailyState(meta).ready && !play.dailyShown && (S.built.length >= 1 || S.shop > 0 || S.stars)) { play.dailyShown = true; screen = 'daily'; dailyResult = null; } });
}
function drawUpgrades() {
  drawHud(); buttons = []; dim(0.55); arrow.visible = false;
  const rowH = PORTRAIT ? 128 : 96, b = panel(t('upTitle'), 860, 130 + rowH * 5 + 20, closeDesk);
  SIM.UPGRADES.forEach((u, i) => {
    const x = b.x + 20, y = b.y + 110 + i * rowH, w = b.w - 40, lvl = S.upg[u.id], max = lvl >= u.max, cost = SIM.upgradeCost(S, u), can = !max && S.money >= cost;
    card(x, y, w, rowH - 12, 18, '#ffffff', can ? 'rgba(55,178,77,0.8)' : 'rgba(150,120,90,0.3)');
    const cy = y + (rowH - 12) / 2;
    ctx.save(); ctx.translate(x + 48, cy); ctx.scale(0.72, 0.72); upgradeIcon(u.id, 0, 0); ctx.restore();
    const bw = PORTRAIT ? 170 : 180, tx = x + 96, tw = w - 96 - bw - 30;
    text(t('up_' + u.id), tx, cy - (PORTRAIT ? 30 : 22), 23, '#2a1a12', 'left', 0, tw);
    text(t('upd_' + u.id), tx, cy + (PORTRAIT ? 0 : 4), 17, '#7a5a3a', 'left', 0, tw);
    for (let k = 0; k < u.max; k++) { rr(tx + k * 24, cy + (PORTRAIT ? 24 : 24), 18, 12, 5); ctx.fillStyle = k < lvl ? '#fab005' : '#e9dcc4'; ctx.fill(); }
    if (max) text(t('maxed'), x + w - bw / 2 - 16, cy, 22, '#2f9e44', 'center', 0, bw);
    else { const bx = x + w - bw - 16; btn(bx, cy - (PORTRAIT ? 36 : 27), bw, PORTRAIT ? 72 : 54, '', can ? 'green' : 'grey', 22, () => { if (!SIM.buyUpgrade(S, u.id)) sfx('buzz'); else { persist(); burst(S.player.x, 2, S.player.z, 20, [0xffd43b, 0xffffff], 4, 4, 0.8, 0.8); } }); billIcon(bx + 34, cy, 14); bigText(fmt(cost), bx + 54, cy + 2, 24, '#fffaf0', 'left', bw - 64); }
  });
}
const UP_ICON = { speed: 'skate', carry: 'boxes', staff: 'team', ovens: 'flame', price: 'slice' };
const LG_ICON = { start: 'coins', cashier: 'team', rating: 'star', combo: 'flame', income: 'map', speed: 'skate' };
function medal(kind, x, y, r, tint = '#fff4e6') { ctx.beginPath(); ctx.arc(x, y + 3, r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = vgrad(y - r, y + r, ['#ffffff', tint]); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(120,90,60,0.35)'; ctx.stroke(); icon(kind, x, y, r * 1.35); }
function upgradeIcon(id, x, y) { medal(UP_ICON[id] || 'upgrade', x, y, 52); }
function closeDesk() { screen = 'play'; deskDismissed = true; }
function drawPause() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const bh = PORTRAIT ? 80 : 64, gap = PORTRAIT ? 18 : 16, bw = PORTRAIT ? 440 : 300, b = panel(t('paused'), PORTRAIT ? 520 : 440, 130 + 4 * (bh + gap) + 70 + (PORTRAIT ? 86 : 72));
  const x = W / 2 - bw / 2, y0 = b.y + 120;
  const rows = [[t('keep'), 'green', 'slice', () => { screen = 'play'; }], [muted ? t('soundOff') : t('soundOn'), muted ? 'grey' : 'blue', muted ? 'muted' : 'speaker', () => setMuted(!muted)], [t('settings'), 'purple', 'gear', () => { backTo = 'pause'; screen = 'settings'; }], [t('mainMenu'), 'gold', 'crown', () => { persist(); screen = 'title'; }]];
  rows.forEach(([label, kind, pic, fn], i) => { const y = y0 + i * (bh + gap); btn(x, y, bw, bh, '', kind, 26, fn); icon(pic, x + 44, y + bh / 2, bh * 0.56); bigText(label, x + bw / 2 + 24, y + bh / 2 + 2, PORTRAIT ? 30 : 26, '#fffaf0', 'center', bw - 120); });
  text(t('statsLine', S.served, fmt(S.earned)), W / 2, y0 + 4 * (bh + gap) + 24, 19, '#7a5a3a', 'center', 0, b.w - 40);
  // what coming back tomorrow brings (today's gift first, if it is still waiting)
  const ds = dailyState(meta), ty = y0 + 4 * (bh + gap) + 50;
  if (ds.ready) { btn(W / 2 - bw / 2, ty, bw, PORTRAIT ? 70 : 58, t('giftWaiting'), 'gold', 24, () => { screen = 'daily'; dailyResult = null; }); }
  else tomorrowCard(W / 2, ty, b.w - 60);
}
function drawComplete() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const last = SIM.canFranchise(S);
  const b = panel(last ? t('legend') : t('complete'), 620, last ? 560 : 470);
  text(t('talk', shopName(S.shop)), W / 2, b.y + 118, 24, '#5a3a22', 'center', 0, b.w - 40);
  for (let i = 0; i < 3; i++) itemIcon(S.menu[i], W / 2 - 130 + i * 130, b.y + 200, 112);
  text(t('statsLine', S.served, fmt(S.earned)), W / 2, b.y + 280, 21, '#7a5a3a', 'center', 0, b.w - 40);
  const bw = Math.min(440, b.w - 40);
  if (!last) { btn(W / 2 - bw / 2, b.y + 320, bw, 76, t('openMap'), 'green', 28, () => { screen = 'map'; mapSel = -1; }); text(t('perk_' + SIM.SHOPS[S.shop].perk), W / 2, b.y + 420, 18, '#7950f2', 'center', 0, b.w - 40); }
  else {
    text(t('franchiseText'), W / 2, b.y + 300, 19, '#5a3a22', 'center', 0, b.w - 40);
    text(t('franchiseText2') + '  ' + t('plusPts', SIM.STAR_POINTS), W / 2, b.y + 326, 17, '#7a5a3a', 'center', 0, b.w - 40);
    text(t('seed', fmt(SIM.seedMoney(S))), W / 2, b.y + 352, 17, '#2f9e44', 'center', 0, b.w - 40);
    btn(W / 2 - bw / 2, b.y + 372, bw, 74, '', 'gold', 28, () => { const next = SIM.franchise(S, P); if (next) { S = next; afterNewShop(); celebrate(t('a_star'), '★ ' + S.stars); } });
    star(W / 2 - bw / 2 + 50, b.y + 410, 22); bigText(t('franchise') + `  ★${(S.stars || 0) + 1}`, W / 2 + 16, b.y + 410, 26, '#fffaf0', 'center', bw - 110);
    btn(W / 2 - bw / 2, b.y + 462, bw, 64, t('keep'), 'green', 26, () => { screen = 'play'; });
  }
}
function afterNewShop() { persist(); buildWorld(); screen = 'play'; updateMusic(); rollQuests(meta, S); }

// The hand-made pizza: copy the foodie's order (sauce and toppings) before the timer runs out.
const CRAFT_TOPS = { street: ['mushroom', 'olive', 'tomato', 'cheese'], beach: ['pineapple', 'ham', 'tomato', 'cheese'], roof: ['chili', 'sauce', 'cheese', 'mushroom'], harbor: ['fish', 'olive', 'tomato', 'cheese'], alpine: ['truffle', 'fondue', 'mushroom', 'cheese'], sakura: ['corn', 'chicken', 'mushroom', 'cheese'] };
function openCraft() {
  const tops = CRAFT_TOPS[SIM.SHOPS[S.shop].id], recipe = pickRecipe(meta, S.shop, vr);
  const head = (S.craft && S.customers.find(c => c.id === S.craft.id)) || {};
  craft = { tops, recipe, want: { ...recipe.tops }, sauce: recipe.sauce, mySauce: null, placed: [], t: 28, max: 28, kind: head.critic ? 'critic' : head.judge ? 'judge' : null, target: head.target || 0 }; craftResult = null; tip('recipeHow');
  screen = 'craft'; stick = null; sfx('order');
}
// golden window of the oven bar, as a share of the bar
const GOLD_W = 0.12, CUT_LINES = [0, Math.PI / 3, 2 * Math.PI / 3];
function bakeCraft() {
  if (!craft || craftResult) return;
  const c = craft;
  if (c.lockUntil && clock.now() < c.lockUntil) return;
  // 1. into the oven: the crust browns; take it out while it is golden
  if (!c.oven) { c.oven = { x: 0, speed: 0.3 + vr() * 0.2, zone: 0.5 + vr() * 0.24 }; c.lockUntil = clock.now() + 0.35; sfx('made'); tip('bakeTip'); return; }
  // 2. out of the oven: slice it. A knife turns; cut along the three marks
  if (!c.cut) {
    const o = c.oven, dz = o.x < o.zone ? o.zone - o.x : o.x > o.zone + GOLD_W ? o.x - o.zone - GOLD_W : 0;
    c.bakeQ = c.burnt ? 0 : clamp(1 - dz / 0.22, 0, 1);
    if (c.burnt) { finishCraft(); return; }
    // Steady Hands card: the slicing is done for you, perfectly
    if (SIM.hasPerk(S, 'steady')) { c.cut = { a: 0, speed: 0, done: [0, 1, 2], q: [1, 1, 1], cuts: CUT_LINES.slice() }; sfx('pick'); finishCraft(); return; }
    c.cut = { a: vr() * Math.PI, speed: 1.9 + vr() * 0.5, done: [], q: [] }; c.lockUntil = clock.now() + 0.35; sfx('drop'); tip('cutTip'); return;
  }
  // 3. each tap is one cut, scored by how close it lands to a mark not yet cut
  const k = c.cut, a = ((k.a % Math.PI) + Math.PI) % Math.PI;
  let best = -1, err = 9;
  CUT_LINES.forEach((m, i) => { if (k.done.includes(i)) return; const d = Math.abs(a - m), e = Math.min(d, Math.PI - d); if (e < err) { err = e; best = i; } });
  k.done.push(best); k.q.push(clamp(1 - Math.max(0, err - 0.1) / 0.35, 0, 1)); k.cuts = (k.cuts || []).concat([a]);
  sfx(k.q[k.q.length - 1] > 0.9 ? 'pick' : 'click'); buzz(15);
  if (k.done.length >= 3) finishCraft();
}
let lastDuel = null, lastCritic = null;
function finishCraft() {
  const c = craft;
  const total = Object.values(c.want).reduce((a, b) => a + b, 0), have = {}; c.placed.forEach(k => { have[k] = (have[k] || 0) + 1; });
  let miss = 0; for (const k of new Set([...Object.keys(c.want), ...Object.keys(have)])) miss += Math.abs((c.want[k] || 0) - (have[k] || 0));
  const cutQ = c.burnt ? 1 : c.cut ? (c.cut.q.reduce((a, b) => a + b, 0) + 0.3 * (3 - c.cut.q.length)) / 3 : 0.3;
  const bakeQ = c.bakeQ === undefined ? 0.3 : c.bakeQ;
  let q = clamp(((c.mySauce === c.sauce ? 0.3 : 0) + 0.7 * Math.max(0, 1 - miss / total)) * (0.55 + 0.45 * bakeQ) * (0.7 + 0.3 * cutQ), 0, 1);
  if (c.mySauce !== c.sauce) q = Math.min(q, 0.6); // the wrong sauce is the wrong pizza
  if (c.burnt) q = Math.min(q, 0.35); // left in too long
  S.events.length = 0; const pay = SIM.finishCraft(S, q); let extra = 0; for (const e of S.events) { if (e.type === 'duelDone') { lastDuel = e; extra += e.prize || 0; } if (e.type === 'criticDone') { lastCritic = e.stars; extra += e.bonus || 0; } } handleEvents(); S.events.length = 0;
  craftResult = { q, pay, extra, t: c.kind ? 3.4 : 2.2, burnt: !!c.burnt, parts: [1 - miss / total, bakeQ, cutQ], score: Math.round((1 + 4 * q) * 10) / 10, duel: lastDuel, critic: lastCritic }; lastDuel = lastCritic = null;
  if (q >= 0.95 && discover(meta, c.recipe.id)) { craftResult.t = Math.max(craftResult.t, 2.6); celebrate(recipeName(c.recipe), t('recipeNew')); } buzz(40);
  burst(S.player.x, 2, S.player.z, q >= 0.95 ? 60 : 25, [0xffd43b, 0xff6b6b, 0x69db7c, 0xffffff], 7, 6, 1, 1.2);
}
// the crust colour follows the oven's golden window: pale dough, golden inside the window, then burnt
function crustColor(c) {
  if (!c.oven) return '#f3d9a4';
  const x = c.oven.x, z = c.oven.zone;
  if (x < z) return lerpColor('#f3d9a4', '#e3a13f', x / z);
  if (x <= z + GOLD_W) return '#e3a13f';
  return lerpColor('#b8692a', '#3b2414', (x - z - GOLD_W) / Math.max(0.12, 1 - z - GOLD_W));
}
function drawCraft() {
  // the live kitchen: no pause screen. The shop keeps running behind; the pizza is made on the register in 3D
  buttons = []; arrow.visible = false;
  const c = craft; if (!c) { screen = 'play'; return; }
  drawWorldLabels(); moneyBar();
  const locked = !!craftResult, stage = !c.oven ? 0 : !c.cut ? 1 : 2, P_ = PORTRAIT;
  // top strip: who it is for, the timer, the three steps, what to do now
  const tw = P_ ? W - 32 : 640, tx = W / 2 - tw / 2, ty = P_ ? 96 : 12, th = P_ ? 178 : 150;
  glass(tx, ty, tw, th, 24, true);
  const title = c.kind === 'critic' ? t('criticTitle') : c.kind === 'judge' ? t('duelTitle') : t('craftTitle');
  bigText(title, W / 2, ty + 30, P_ ? 30 : 28, c.kind === 'judge' ? '#d0bfff' : c.kind === 'critic' ? '#ffe066' : 'gold', 'center', tw - 220);
  if (c.kind === 'judge') tag(tx + tw - 90, ty + 30, t('beat', c.target.toFixed(1)), '#7048e8'); else if (!(meta.book || {})[c.recipe.id]) tag(tx + tw - 60, ty + 30, t('newTag'), '#e64980');
  const k = clamp(c.t / c.max, 0, 1), by = ty + 56; rr(tx + 20, by, tw - 40, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill(); rr(tx + 20, by, Math.max(14, (tw - 40) * k), 14, 7); ctx.fillStyle = k < 0.3 ? '#ff6b6b' : '#69db7c'; ctx.fill();
  const steps = [t('stepTop'), t('stepBake'), t('stepCut')], sw = (tw - 40) / 3, sy = ty + 80;
  steps.forEach((s, i) => { const on = i === stage, past = i < stage; rr(tx + 20 + i * sw + 3, sy, sw - 6, 34, 17); ctx.fillStyle = on ? '#fd7e14' : past ? '#40c057' : 'rgba(255,255,255,0.14)'; ctx.fill(); text((past ? '✓ ' : (i + 1) + '. ') + s, tx + 20 + i * sw + sw / 2, sy + 18, P_ ? 20 : 17, '#fffaf0', 'center', 0, sw - 16); });
  const how = locked ? '' : [t('craftHow'), t('ovenHow'), t('cutHow')][stage];
  if (how) text(how, W / 2, ty + th - 24, P_ ? 21 : 18, '#ffe8cc', 'center', 0, tw - 40);
  // the order card
  const ox = P_ ? 16 : 16, oy = P_ ? ty + th + 10 : 92, ow = P_ ? W - 32 : 290, oh = P_ ? 104 : 258;
  card(ox, oy, ow, oh, 18, 'rgba(255,253,248,0.95)', 'rgba(217,72,15,0.6)');
  bigText(recipeName(c.recipe), ox + ow / 2, oy + 24, 22, 'gold', 'center', ow - 30);
  const items = [['_sauce', c.sauce === 'red' ? t('sauceTomato') : t('sauceCheese')], ...Object.entries(c.want).map(([kk, n]) => [kk, 'x' + n])];
  const have = {}; c.placed.forEach(kk => { have[kk] = (have[kk] || 0) + 1; });
  const step = P_ ? (ow - 40) / items.length : 46, isz = P_ ? Math.min(44, step * 0.45) : 38;
  items.forEach(([it, label], i) => {
    const ix = P_ ? ox + 20 + step * i + isz / 2 : ox + 36, iy = P_ ? oy + 70 : oy + 66 + i * step;
    if (it === '_sauce') sauceDot(ix, iy, isz * 0.42, c.sauce); else itemIcon(it, ix, iy, isz);
    const ok = it === '_sauce' ? c.mySauce === c.sauce : have[it] === c.want[it];
    text(label, ix + isz / 2 + 6, iy, 20, ok ? '#2f9e44' : i ? '#2a1a12' : '#d9480f', 'left', 0, P_ ? step - isz - 8 : 170);
    if (ok && !P_) check(ox + ow - 30, iy, 20);
  });
  // what waiting costs: the line, live
  const waiting = S.queue.filter(q => !q.crafting).slice(0, 5);
  const wx = P_ ? 16 : 16, wy = P_ ? H - 500 : oy + oh + 12, ww = P_ ? W - 32 : 290, wh = P_ ? 104 : 132;
  card(wx, wy, ww, wh, 18, 'rgba(255,245,245,0.95)', 'rgba(224,49,49,0.45)');
  text(t('waiting') + ` ${waiting.length}`, wx + 16, wy + 22, 19, '#c92a2a', 'left', 0, 150);
  waiting.forEach((q, i) => moodFace(wx + (P_ ? 180 : 34) + i * 42, wy + (P_ ? 22 : 58), 17, q.patience / q.patienceMax));
  text(t('craftStakes', SIM.CRAFT_DRAIN), P_ ? W / 2 : wx + 16, wy + (P_ ? 52 : 96), P_ ? 19 : 15, '#7a5a3a', P_ ? 'center' : 'left', 0, ww - 32);
  text(t('payCurve'), P_ ? W / 2 : wx + 16, P_ ? wy + 82 : wy + 118, P_ ? 19 : 15, '#2f9e44', P_ ? 'center' : 'left', 0, ww - 32);
  // the line cam: the 3D view of the queue is drawn under this frame
  const lr = lineCamRect(); if (lr) { ctx.lineWidth = 5; rr(lr.x - 2, lr.y - 2, lr.w + 4, lr.h + 4, 8); ctx.strokeStyle = 'rgba(42,26,18,0.85)'; ctx.stroke(); ctx.lineWidth = 2.5; rr(lr.x, lr.y, lr.w, lr.h, 6); ctx.strokeStyle = '#fffaf0'; ctx.stroke(); tag(lr.x + 62, lr.y + 18, t('lineCam'), '#c92a2a'); }
  if (!TOUCH && !P_) text(t(stage === 0 ? 'craftKeys' : stage === 1 ? 'craftKeysBake' : 'craftKeysCut'), W / 2, H - 18, 15, '#fffaf0', 'center', 4, 700);
  // controls: right column on wide screens, the bottom on phones
  if (!locked) {
    const cx = P_ ? 16 : W - 316, cw = P_ ? W - 32 : 300, half = (cw - 12) / 2;
    let y = P_ ? H - 380 : 92;
    if (stage === 0) {
      const sh = P_ ? 72 : 62;
      [['red', t('sauceTomato'), 'red'], ['white', t('sauceCheese'), 'gold']].forEach(([s, label, kind], i) => { const x = cx + i * (half + 12); btn(x, y, half, sh, '', c.mySauce === s ? kind : 'grey', 20, () => { c.mySauce = s; sfx('drop'); }); sauceDot(x + 28, y + sh / 2, 13, s); bigText(label, x + half / 2 + 14, y + sh / 2 + 2, 20, '#fffaf0', 'center', half - 56); });
      y += sh + 10;
      const per = P_ ? 4 : 2, tsz = (cw - 12 * (per - 1)) / per, tht = P_ ? 84 : 72;
      c.tops.forEach((it, i) => { const x = cx + (i % per) * (tsz + 12), yy = y + Math.floor(i / per) * (tht + 10); btn(x, yy, tsz, tht, '', 'blue', 20, () => { if (c.placed.length < 12) { c.placed.push(it); sfx('pick'); } }); itemIcon(it, x + tsz / 2, yy + tht / 2 - 2, 46); text(String(i + 1), x + 16, yy + 16, 16, 'rgba(255,255,255,0.85)', 'center'); });
      y += Math.ceil(c.tops.length / per) * (tht + 10);
      const ab = P_ ? 80 : 74;
      btn(cx, y, P_ ? 170 : half, ab, t('undo'), 'grey', 20, () => { c.placed.pop(); sfx('click'); });
      btn(P_ ? cx + 182 : cx + half + 12, y, P_ ? cw - 182 : half, ab, t('bake'), 'green', 28, bakeCraft); buttons[buttons.length - 1].instant = true;
    } else {
      // the oven bar sits under the pizza; the one big button does the timing
      if (stage === 1) {
        const gw = P_ ? W - 120 : 520, gx = W / 2 - gw / 2, gy = P_ ? H - 380 : H - 150, o = c.oven, z = o.zone, over = o.x > z + GOLD_W;
        glass(gx - 16, gy - 16, gw + 32, 62, 20, true);
        rr(gx, gy, gw, 30, 15); ctx.fillStyle = '#fff3d0'; ctx.fill(); rr(gx + gw * z, gy, gw * GOLD_W, 30, 4); ctx.fillStyle = '#ffd43b'; ctx.fill(); rr(gx + gw * (z + GOLD_W), gy, gw * (1 - z - GOLD_W), 30, 4); ctx.fillStyle = 'rgba(73,40,20,0.45)'; ctx.fill();
        rr(gx, gy + 22, Math.max(8, gw * o.x), 8, 4); ctx.fillStyle = over ? '#e03131' : '#fd7e14'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; rr(gx, gy, gw, 30, 15); ctx.stroke();
        ctx.fillStyle = INK; ctx.fillRect(gx + gw * o.x - 2, gy - 6, 4, 42);
      }
      const bw = P_ ? W - 120 : 300, bh = P_ ? 96 : 84, bx = P_ ? W / 2 - bw / 2 : W - 316, byy = P_ ? H - 270 : H - 240;
      if (stage === 1) btn(bx, byy, bw, bh, t('stop'), 'red', 34, bakeCraft);
      else btn(bx, byy, bw, bh, `${t('cut')} ${c.cut.done.length}/3`, 'orange', 34, bakeCraft);
      buttons[buttons.length - 1].instant = true;
    }
  }
  drawPops();
  if (craftResult) {
    const r = craftResult, rw = P_ ? W - 32 : 520, rh = 200, rx = W / 2 - rw / 2, ry = P_ ? H - 380 : H - 230;
    glass(rx, ry, rw, rh, 26, true);
    const label = r.duel ? (r.duel.win ? t('duelWin') : t('duelLose')) : r.burnt ? t('craftBurnt') : r.q >= 0.95 ? t('craftPerfect') : r.q >= 0.7 ? t('craftGood') : r.q >= 0.4 ? t('craftOk') : t('craftBad');
    bigText(label, W / 2, ry + 36, 40, r.duel && !r.duel.win ? '#ff8787' : 'gold', 'center', rw - 40);
    const nst = r.q >= 0.95 ? 5 : r.q >= 0.7 ? 4 : r.q >= 0.4 ? 3 : r.q >= 0.15 ? 2 : 1;
    for (let i = 0; i < 5; i++) star(W / 2 - 150 + i * 44, ry + 84, 17, i < nst ? '#fcc419' : 'rgba(255,255,255,0.25)');
    // the duel score or the critic's verdict gets its own readable line under the stars
    const verdict = r.duel ? `${t('you')} ${r.score.toFixed(1)}  ·  Big Crust ${r.duel.target.toFixed(1)}` + (r.duel.win ? '' : r.duel.drop ? `  ·  ★ -${r.duel.drop.toFixed(1)}` : '') : r.critic ? t('criticSays', r.critic) : '';
    // above the card in landscape; below it in portrait, where the Waiting card sits right above
    const vy = P_ ? ry + rh + 10 : ry - 46;
    if (verdict) { rr(rx + 20, vy, rw - 40, 38, 19); ctx.fillStyle = 'rgba(42,26,18,0.82)'; ctx.fill(); text(verdict, W / 2, vy + 19, P_ ? 22 : 20, r.duel && !r.duel.win ? '#ffa8a8' : '#ffe066', 'center', 0, rw - 64); }
    bigText('+' + fmt(r.pay) + (r.extra ? `   +${fmt(r.extra)} ${t(r.duel ? 'duelPrize' : 'criticBonus')}` : ''), W / 2, ry + 124, 32, '#b2f2bb', 'center', rw - 40);
    const names = [t('stepTop'), t('stepBake'), t('stepCut')];
    names.forEach((n, i) => { const v = r.parts[i], w = (rw - 60) / 3, x = rx + 20 + i * (w + 10); rr(x, ry + 152, w, 34, 17); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); text(`${n} ${Math.round(v * 100)}%`, x + w / 2, ry + 170, 18, v > 0.9 ? '#8ce99a' : v > 0.6 ? '#ffd43b' : '#ff8787', 'center', 0, w - 12); });
  }
}
// Perk cards: pick 1 of 3; it lasts until you leave this shop
const CARD_ICON = { fans: 'crown', tips: 'coins', vip: 'star', zen: 'hand', ship: 'parachute', shoes: 'skate', farm: 'upgrade', oven: 'flame', craft: 'slice', staff: 'team', rush: 'trophy', cash: 'bills', steady: 'target', show: 'speaker', magnet: 'gift' };
const CARD_TINT = { fans: '#ffe3e3', tips: '#fff3bf', vip: '#f3f0ff', zen: '#e6fcf5', ship: '#e7f5ff', shoes: '#e7f5ff', farm: '#ebfbee', oven: '#fff4e6', craft: '#fff0f6', staff: '#e3fafc', rush: '#fff9db', cash: '#ebfbee', steady: '#e5dbff', show: '#ffe8cc', magnet: '#d3f9d8' };
// what a card does; Investor shows its amount
const cardDesc = id => id === 'cash' ? t('cardd_cashN', fmt(SIM.investorCash(S))) : t('cardd_' + id);
function drawCards() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const offer = S.cardOffer; if (!offer) { screen = 'play'; return; }
  const n = offer.length, cw = PORTRAIT ? W - 60 : 300, chh = PORTRAIT ? 200 : 380, gap = 24;
  const b = panel(t('cardsTitle'), PORTRAIT ? W - 24 : n * cw + (n - 1) * gap + 60, PORTRAIT ? 160 + n * (chh + 18) + 130 : 690);
  text(t('cardsSub'), W / 2, b.y + 124, PORTRAIT ? 21 : 19, '#7a5a3a', 'center', 0, b.w - 40);
  const ready = clock.now() - (drawCards.openAt || 0) > 0.6;
  offer.forEach((id, i) => {
    const x = PORTRAIT ? b.x + 30 : b.x + 30 + i * (cw + gap), y = PORTRAIT ? b.y + 156 + i * (chh + 18) : b.y + 160, pd = pressIn(x, y, cw, chh), mech = SIM.MECH_CARDS.includes(id);
    card(x, y, cw, chh, 22, CARD_TINT[id] || '#fff', mech ? 'rgba(121,80,242,0.9)' : 'rgba(245,159,0,0.8)');
    if (PORTRAIT) { medal(CARD_ICON[id] || 'star', x + 70, y + 78, 48); bigText(t('card_' + id), x + 140, y + 42, 26, 'gold', 'left', cw - 160); wrapText(cardDesc(id), x + 140, y + 82, cw - 160, 20, '#2a1a12', 26); }
    else { medal(CARD_ICON[id] || 'star', x + cw / 2, y + 96, 62); bigText(t('card_' + id), x + cw / 2, y + 196, 28, 'gold', 'center', cw - 30); wrapText(cardDesc(id), x + cw / 2, y + 240, cw - 40, 19, '#2a1a12', 26, 'center'); }
    if (mech) tag(PORTRAIT ? x + 96 : x + cw / 2, PORTRAIT ? y + chh - 40 : y + 22, t('cardMech'), '#7048e8');
    pressOut(pd, x, y, cw, chh, 22);
    const pw = PORTRAIT ? 150 : cw - 60, ph = PORTRAIT ? 72 : 60, px2 = PORTRAIT ? x + cw - pw - 16 : x + 30, py2 = PORTRAIT ? y + chh - ph - 14 : y + chh - ph - 20;
    btn(px2, py2, pw, ph, t('pick'), ready ? 'green' : 'grey', 24, () => { if (clock.now() - (drawCards.openAt || 0) < 0.6) return; if (SIM.pickCard(S, id)) { handleEvents(); S.events.length = 0; persist(); } screen = 'play'; });
  });
  // a rewarded reroll (an ad on portals, free once per offer without ads)
  const rw = Math.min(360, b.w - 60), rx = W / 2 - rw / 2, ry = b.y + b.h - 128;
  if (!S.cardRerolled && (PLATFORM.rewardAvailable() || !PLATFORM.ads)) { btn(rx, ry, rw, 66, t('cardReroll'), ready && !adBusy ? 'blue' : 'grey', 24, () => { if (!ready) return; watchAd('reroll'); }); if (PLATFORM.ads) offerTag(rx + rw - 22, ry + 2); }
  text(t('cardsNote'), W / 2, b.y + b.h - 34, 17, '#9a7a5a', 'center', 0, b.w - 40);
}
function wrapText(s, x, y, maxW, size, color, lh, align = 'left') {
  if (PORTRAIT) size = Math.max(size, 20);
  ctx.font = `600 ${size}px ${FONT}`; const words = s.split(' '); let line = '', yy = y;
  for (const w of words) { const nx = line ? line + ' ' + w : w; if (ctx.measureText(nx).width > maxW && line) { text(line, x, yy, size, color, align); line = w; yy += lh; } else line = nx; }
  if (line) text(line, x, yy, size, color, align);
}

// Legacy: permanent upgrades bought with star points from franchising.
function drawLegacy() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const rowH = PORTRAIT ? 118 : 84, b = panel(t('legacy'), 860, 170 + rowH * SIM.LEGACY.length + 20, () => { screen = 'play'; });
  star(W / 2 - 110, b.y + 108, 16); text(t('starPts', S.starPts), W / 2 - 86, b.y + 109, 22, '#7950f2', 'left', 0, 300);
  text(S.starPts || S.stars ? t('legacyText') : t('legacyLocked'), W / 2, b.y + 140, 17, S.starPts || S.stars ? '#7a5a3a' : '#c92a2a', 'center', 0, b.w - 40);
  SIM.LEGACY.forEach((l, i) => {
    const x = b.x + 20, y = b.y + 168 + i * rowH, w = b.w - 40, lvl = S.legacy[l.id], max = lvl >= l.max, cost = SIM.legacyCost(S, l), can = !max && S.starPts >= cost, cy = y + (rowH - 10) / 2;
    card(x, y, w, rowH - 10, 16, '#ffffff', can ? 'rgba(121,80,242,0.8)' : 'rgba(150,120,90,0.3)');
    medal(LG_ICON[l.id] || 'star', x + 38, cy, 28, lvl ? '#f3f0ff' : '#f1f3f5');
    const bw = PORTRAIT ? 170 : 150, tw = w - 80 - bw - 30;
    text(t('lg_' + l.id), x + 76, cy - (PORTRAIT ? 24 : 14), 21, '#2a1a12', 'left', 0, tw); text(t('lgd_' + l.id), x + 76, cy + (PORTRAIT ? 4 : 12), 16, '#7a5a3a', 'left', 0, tw);
    for (let k2 = 0; k2 < l.max; k2++) { rr(x + 76 + k2 * 24, cy + (PORTRAIT ? 26 : 30) - 6, 18, 10, 4); ctx.fillStyle = k2 < lvl ? '#7950f2' : '#e9dcc4'; ctx.fill(); }
    if (max) text(t('maxed'), x + w - bw / 2 - 16, cy, 20, '#7950f2', 'center', 0, bw);
    else { const bx = x + w - bw - 16; btn(bx, cy - (PORTRAIT ? 36 : 26), bw, PORTRAIT ? 72 : 52, '', can ? 'purple' : 'grey', 20, () => { S.events.length = 0; if (SIM.buyLegacy(S, l.id)) { handleEvents(); S.events.length = 0; persist(); } else sfx('buzz'); }); star(bx + 34, cy, 13); bigText(String(cost), bx + 56, cy + 2, 24, '#fffaf0', 'left'); }
  });
}

// City map: where every location stands, franchise income, and choosing the next pizzeria.
function drawMap() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const pw = Math.min(W - 24, 1100), pmh = PORTRAIT ? Math.round((pw - 40) * 1.05) : 0;
  const b = panel(t('map'), 1100, PORTRAIT ? pmh + 96 + 230 : H - 30, () => { screen = 'play'; });
  const mx = b.x + 20, my = b.y + 96, mw = b.w - 40, mh = PORTRAIT ? pmh : b.h - 96 - 200;
  // the land: grass, a coast at the bottom right, mountains at the top right, roads between the places
  ctx.save(); rr(mx, my, mw, mh, 18); ctx.clip();
  ctx.fillStyle = '#a9e08a'; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#4dabf7'; ctx.beginPath(); ctx.moveTo(mx, my + mh); ctx.lineTo(mx + mw * 0.25, my + mh); ctx.bezierCurveTo(mx + mw * 0.45, my + mh * 0.92, mx + mw * 0.6, my + mh * 0.95, mx + mw * 0.68, my + mh * 0.82); ctx.bezierCurveTo(mx + mw * 0.76, my + mh * 0.62, mx + mw * 0.9, my + mh * 0.55, mx + mw, my + mh * 0.5); ctx.lineTo(mx + mw, my + mh); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3dba4'; ctx.lineWidth = 0;
  for (let i = 0; i < 5; i++) { const px = mx + mw * (0.56 + i * 0.1), py = my + mh * 0.32 - (i % 2) * 18; ctx.beginPath(); ctx.moveTo(px - 60, py + 50); ctx.lineTo(px, py - 50); ctx.lineTo(px + 60, py + 50); ctx.closePath(); ctx.fillStyle = '#adb5bd'; ctx.fill(); ctx.beginPath(); ctx.moveTo(px - 20, py - 17); ctx.lineTo(px, py - 50); ctx.lineTo(px + 20, py - 17); ctx.closePath(); ctx.fillStyle = '#f8f9fa'; ctx.fill(); }
  for (let i = 0; i < 14; i++) { const px = mx + mw * ((i * 0.137) % 0.5 + 0.02), py = my + mh * (((i * 0.31) % 0.4) + 0.06); ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.fillStyle = '#69c34a'; ctx.fill(); }
  const pos = SIM.SHOPS.map(sh => ({ x: mx + mw * sh.map.x, y: my + mh * sh.map.y }));
  ctx.strokeStyle = '#f1e3c8'; ctx.lineWidth = 14; ctx.lineCap = 'round';
  for (const [a, c] of [[0, 2], [0, 1], [2, 3], [2, 4], [1, 3], [0, 5], [5, 2]]) { ctx.beginPath(); ctx.moveTo(pos[a].x, pos[a].y); ctx.quadraticCurveTo((pos[a].x + pos[c].x) / 2, (pos[a].y + pos[c].y) / 2 - 30, pos[c].x, pos[c].y); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = '#8a5a2b'; rr(mx, my, mw, mh, 18); ctx.stroke();
  const open = SIM.openLocations(S), pulse = 1 + Math.sin(clock.now() * 5) * 0.06;
  if (mapSel < 0) mapSel = open.length ? open[0] : S.shop;
  SIM.SHOPS.forEach((sh, i) => {
    const p = pos[i], done = S.done.some(d => d.shop === i), here = i === S.shop, can = open.includes(i), r = PORTRAIT ? 40 : 44;
    const ring = here ? '#f59f00' : done ? '#37b24d' : can ? '#1c7ed6' : '#868e96';
    ctx.save(); ctx.translate(p.x, p.y); if (can || here) ctx.scale(pulse, pulse);
    if (i === mapSel) { ctx.beginPath(); ctx.arc(0, 0, r + 12, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#fff8ec'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = ring; ctx.stroke();
    if (!done && !here && !can) ctx.globalAlpha = 0.5; itemIcon(sh.special, 0, -2, r * 1.5); ctx.globalAlpha = 1;
    if (done) check(r * 0.7, -r * 0.7, 24); if (here) tag(0, -r - 14, t('youAreHere'), '#f59f00');
    ctx.restore();
    text(shopName(i), p.x, p.y + r + 22, PORTRAIT ? 24 : 21, '#fffaf0', 'center', 6, PORTRAIT ? 200 : 230);
    button(p.x - r, p.y - r, r * 2, r * 2, () => { mapSel = i; sfx('click'); });
  });
  // franchise income
  const iy = my + mh + 16;
  const rate = SIM.incomeRate(S) * 60;
  if (rate > 0) { billIcon(mx + 26, iy + 26, 16); text(`${t('income')}: ${fmt(S.bank)}  (${t('perMin', fmt(rate))})`, mx + 52, iy + 27, 19, '#2a1a12', 'left', 0, mw - 250); btn(mx + mw - 190, iy, 190, 54, t('collectIncome'), S.bank >= 1 ? 'green' : 'grey', 22, () => { if (S.bank < 1) return; const a = Math.floor(S.bank); S.bank -= a; S.money += a; S.earned += a; cashPop(a, S.player); sfx('cash'); moneyPulse = 1; questProgress(meta, 'earn', a); persist(); }); }
  // the chosen place
  const sh = SIM.SHOPS[mapSel], cy = iy + (rate > 0 ? 72 : 10), done = S.done.some(d => d.shop === mapSel), can = open.includes(mapSel);
  const tw0 = PORTRAIT ? mw - 100 : mw - 360;
  itemIcon(sh.special, mx + 40, cy + 40, 76);
  text(shopName(mapSel), mx + 90, cy + 16, 24, '#2a1a12', 'left', 0, tw0);
  text(`${t('signature')}: ${itemName(sh.special)}`, mx + 90, cy + 44, 17, '#7a5a3a', 'left', 0, tw0);
  text(t('perk_' + sh.perk), mx + 90, cy + 68, 17, '#7950f2', 'left', 0, tw0);
  const bw = 240, bx = PORTRAIT ? mx + mw / 2 - bw / 2 : mx + mw - bw, by = PORTRAIT ? cy + 92 : cy + 14;
  if (can) btn(bx, by, bw, 62, t('openHere'), 'green', 24, () => { const next = SIM.nextShop(S, P, mapSel); if (next) { S = next; afterNewShop(); say(t('toast_welcome', shopName(S.shop)), 3); } });
  else if (done) text(t('finished'), bx + bw / 2, by + 30, 22, '#2f9e44', 'center', 0, bw);
  else if (SIM.canFranchise(S)) btn(bx, by, bw, 62, t('franchise'), 'gold', 22, () => { screen = 'complete'; });
  else if (mapSel === S.shop) text(S.complete ? t('allDone') : t('notYet'), bx + bw / 2, by + 30, 16, '#7a5a3a', 'center', 0, bw + 10);
  else text(t('notYet'), bx + bw / 2, by + 30, 16, '#7a5a3a', 'center', 0, bw + 10);
}

// Settings: volumes, graphics, language, vibration, moving and resetting the save.
function slider(x, y, w, value, set) {
  const sw = PORTRAIT ? 72 : 54, sh = PORTRAIT ? 72 : 50; if (PORTRAIT) y -= 11;
  btn(x, y, sw, sh, '−', 'grey', 30, () => set(clamp(Math.round(value * 10 - 1) / 10, 0, 1)));
  btn(x + w - sw, y, sw, sh, '+', 'green', 30, () => set(clamp(Math.round(value * 10 + 1) / 10, 0, 1)));
  const bx = x + sw + 10, bw = w - 2 * sw - 20, seg = bw / 10;
  for (let i = 0; i < 10; i++) { rr(bx + i * seg + 2, y + sh / 2 - 12, seg - 4, 24, 6); ctx.fillStyle = i < Math.round(value * 10) ? '#40c057' : '#e9dcc4'; ctx.fill(); button(bx + i * seg, y, seg, PORTRAIT ? 72 : 50, () => set((i + 1) / 10), true); }
}
function drawSettings() {
  if (backTo === 'title') { buttons = []; dim(0.5); } else { drawHud(); buttons = []; dim(0.6); }
  arrow.visible = false;
  const b = panel(t('settings'), 640, PORTRAIT ? 980 : 760, () => { screen = backTo; persist(); });
  const lx = b.x + 34, rx = b.x + b.w - 34, cw = b.w - 68; let y = b.y + (PORTRAIT ? 140 : 124); const RG = PORTRAIT ? 96 : 72, BH = PORTRAIT ? 72 : 54, sl = PORTRAIT ? cw * 0.6 : Math.min(340, cw * 0.55);
  const label = s => text(s, lx, y, PORTRAIT ? 24 : 22, '#2a1a12', 'left', 0, cw * 0.45);
  label(t('music')); slider(rx - sl, y - 25, sl, settings.music, v => { settings.music = v; updateMusic(); }); y += RG;
  label(t('sound')); slider(rx - sl, y - 25, sl, settings.sfx, v => { settings.sfx = v; setMuted(muted); sfx('click'); }); y += RG;
  const bw = Math.min(260, cw * 0.5);
  label(t('quality')); btn(rx - bw, y - BH / 2, bw, BH, t('q_' + settings.quality) + (settings.quality === 'auto' ? (lowGfx() ? ' · ' + t('q_low') : ' · ' + t('q_high')) : ''), 'blue', 22, () => { settings.quality = { auto: 'high', high: 'low', low: 'auto' }[settings.quality]; autoLow = false; applyQuality(); }); y += RG;
  label(t('language')); btn(rx - bw, y - BH / 2, bw, BH, LANGS[LANG], 'purple', 22, () => { const ks = Object.keys(LANGS); LANG = ks[(ks.indexOf(LANG) + 1) % ks.length]; settings.lang = LANG; padViews.forEach(p => { p.left = -1; }); }); y += RG;
  if (navigator.vibrate) { label(t('vibration')); btn(rx - bw, y - BH / 2, bw, BH, settings.vib ? t('on') : t('off'), settings.vib ? 'green' : 'grey', 22, () => { settings.vib = !settings.vib; buzz(30); }); } y += 66;
  text(t('transfer'), W / 2, y, 19, '#7a5a3a', 'center', 0, cw); y += 26;
  const hw = (cw - 16) / 2;
  btn(lx, y, hw, BH, t('export'), 'gold', 20, exportSave); btn(lx + hw + 16, y, hw, BH, t('import'), 'gold', 20, importSave); y += BH + 22;
  const arm = resetArm > 0;
  btn(W / 2 - Math.min(300, cw) / 2, y, Math.min(300, cw), BH, arm ? t('resetSure') : t('reset'), arm ? 'red' : 'grey', 20, () => { if (resetArm > 0) resetSave(); else resetArm = 3; }); y += BH + 34;
  text(t('credits'), W / 2, Math.min(y, b.y + b.h - 26), 14, '#9a7a5a', 'center', 0, cw);
}
function exportSave() {
  persist();
  const code = btoa(unescape(encodeURIComponent(saveText())));
  const fallback = () => codeBox(t('copied'), code, null);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => say(t('copied')), fallback); else fallback();
}
function importSave() {
  codeBox(t('importPrompt'), '', applyCode);
}
function applyCode(code) {
  if (!code) return;
  try { const text = decodeURIComponent(escape(atob(code.trim()))); const data = JSON.parse(text); if (!data || !data.game) throw new Error('no game'); data.seen = Date.now(); PLATFORM.save(SAVE_KEY, JSON.stringify(data)); wiping = true; say(t('imported')); setTimeout(() => location.reload(), 400); }
  catch (e) { say(t('importBad')); sfx('buzz'); }
}
// A small text box over the game for save codes: works inside portal frames, where prompt() is often blocked.
function codeBox(title, value, onOk) {
  const old = document.getElementById('codebox'); if (old) old.remove();
  const wrap = document.createElement('div'); wrap.id = 'codebox';
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(35,18,8,.7);display:flex;align-items:center;justify-content:center;z-index:10;touch-action:auto';
  const box = document.createElement('div'); box.style.cssText = 'background:#fff8ec;border:5px solid #e8590c;border-radius:22px;padding:18px;width:min(86vw,520px);font:600 18px Fredoka,Arial,sans-serif;color:#2a1a12;text-align:center';
  const p = document.createElement('div'); p.textContent = title; p.style.marginBottom = '10px';
  const ta = document.createElement('textarea'); ta.value = value; ta.style.cssText = 'width:100%;height:120px;box-sizing:border-box;font:14px monospace;border-radius:10px;border:2px solid #d9c7a8;padding:8px;user-select:text;-webkit-user-select:text';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;margin-top:12px';
  const mk = (label, bg, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `flex:1;padding:12px;border:0;border-radius:14px;background:${bg};color:#fff;font:600 18px Fredoka,Arial,sans-serif`; b.onclick = fn; row.appendChild(b); };
  if (onOk) mk('OK', '#37b24d', () => { const v = ta.value; wrap.remove(); onOk(v); });
  mk('✕', '#e03131', () => wrap.remove());
  box.append(p, ta, row); wrap.appendChild(box); document.body.appendChild(wrap);
  ['pointerdown', 'keydown'].forEach(ev => wrap.addEventListener(ev, e => e.stopPropagation()));
  if (value) { ta.focus(); ta.select(); } else ta.focus();
}
function resetSave() { wiping = true; PLATFORM.wipe(SAVE_KEY); location.reload(); }

// Tomorrow's gift: the calendar day after today's claim (or after today's, if today's is still waiting)
function tomorrowGift() {
  const st = dailyState(meta), todayDay = st.ready ? st.day : meta.daily.day, day = (todayDay % 7) + 1, r = DAILY[day - 1];
  const label = r.outfit ? `${t('outfitGift')}: ${t('o_' + r.outfit)}` : r.boost ? t('boostGift') : t('cashAmount', fmt(rewardCash(S, r.cash)));
  return { day, r, label };
}
const untilMidnight = () => { const ms = new Date(new Date().setHours(24, 0, 0, 0)) - Date.now(); return `${Math.floor(ms / 3600000)}h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}m`; };
// a small card: "Tomorrow's gift: ... · in 5h 12m"
function tomorrowCard(cx, y, w) {
  const g = tomorrowGift(), h = PORTRAIT ? 70 : 58;
  card(cx - w / 2, y, w, h, 18, '#fff9db', 'rgba(245,159,0,0.85)'); icon('gift', cx - w / 2 + 36, y + h / 2, PORTRAIT ? 44 : 38);
  text(t('tomorrowGift', g.label), cx - w / 2 + 66, y + h * 0.36, PORTRAIT ? 21 : 18, '#5a3a22', 'left', 0, w - 84);
  text(t('tomorrowIn', untilMidnight()), cx - w / 2 + 66, y + h * 0.72, PORTRAIT ? 19 : 15, '#d9480f', 'left', 0, w - 84);
}
// Daily gift calendar
function drawDaily() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const cols = PORTRAIT ? 4 : 7, tile = PORTRAIT ? 128 : 112, gap = 12, rows = Math.ceil(7 / cols);
  const b = panel(t('daily'), cols * (tile + gap) + 60, 200 + rows * (tile + 34 + gap) + 90, () => { screen = 'play'; });
  const st = dailyState(meta), cur = st.ready ? st.day : meta.daily.day;
  DAILY.forEach((r, i) => {
    const col = i % cols, row = Math.floor(i / cols), n = rows > 1 && row === rows - 1 ? 7 - cols * (rows - 1) : cols;
    const x = W / 2 - (n * (tile + gap) - gap) / 2 + col * (tile + gap), y = b.y + 108 + row * (tile + 34 + gap);
    const got = i + 1 < cur || (!st.ready && i + 1 === cur), today_ = st.ready && i + 1 === cur;
    card(x, y, tile, tile + 34, 16, today_ ? '#fff3bf' : got ? '#ebfbee' : '#ffffff', today_ ? '#f59f00' : got ? '#37b24d' : '#d9c7a8');
    text(t('day', i + 1), x + tile / 2, y + 20, 17, '#7a5a3a', 'center', 0, tile - 10);
    const cy = y + 20 + tile / 2;
    if (r.outfit) { const img = outfitIcons[r.outfit]; if (img && img.complete) ctx.drawImage(img, x + tile / 2 - 38, cy - 44, 76, 76); text(t('outfitGift'), x + tile / 2, y + tile + 18, 15, '#7950f2', 'center', 0, tile - 10); }
    else if (r.boost) { ctx.beginPath(); ctx.arc(x + tile / 2, cy - 8, 30, 0, 7); ctx.fillStyle = '#fff3bf'; ctx.fill(); bigText('2x', x + tile / 2, cy - 6, 34, '#ffe066'); text(t('boostGift'), x + tile / 2, y + tile + 18, 14, '#d9480f', 'center', 0, tile - 10); }
    else { billIcon(x + tile / 2, cy - 8, 24); text(fmt(rewardCash(S, r.cash)), x + tile / 2, y + tile + 18, 18, '#2f9e44', 'center', 0, tile - 10); }
    if (got) { ctx.globalAlpha = 0.85; check(x + tile - 24, y + 22, 26); ctx.globalAlpha = 1; }
    if (!st.ready && i + 1 === (cur % 7) + 1) { ctx.lineWidth = 4 + 2 * Math.abs(Math.sin(clock.now() * 3)); rr(x, y, tile, tile + 34, 16); ctx.strokeStyle = '#f59f00'; ctx.stroke(); tag(x + tile / 2, y - 2, t('tomorrowTag'), '#f59f00'); }
  });
  const by = b.y + b.h - 92;
  if (dailyResult) text(dailyResult, W / 2, by - 30, 20, '#2f9e44', 'center', 0, b.w - 40);
  if (st.ready) btn(W / 2 - 160, by, 320, 70, t('claim'), 'green', 30, () => {
    const got = claimDaily(meta, S); if (!got) return;
    sfx('unlock'); buzz(40); moneyPulse = 1; burst(S.player.x, 2, S.player.z, 50, [0xffd43b, 0xff6b6b, 0x69db7c, 0xffffff], 7, 6, 1, 1.3);
    if (got.cash) cashPop(got.cash, S.player);
    if (got.boost) S.boost.money = Math.max(S.boost.money, got.boost);
    if (got.outfit) celebrate(t('o_' + got.outfit), t('toast_outfit', ''), 'gold');
    dailyResult = got.cash ? '+' + fmt(got.cash) : got.boost ? t('boostGift') : ''; persist();
  });
  else { tomorrowCard(W / 2, by - 4, Math.min(520, b.w - 60)); text(t('streakNote'), W / 2, by + (PORTRAIT ? 84 : 72), PORTRAIT ? 18 : 15, '#9a7a5a', 'center', 0, b.w - 40); }
}

// Quests (today's three) and achievements (paged list)
function drawQuests() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const b = panel(questTab === 'quests' ? t('quests') : questTab === 'book' ? t('recipes') : questTab === 'season' ? t('season') : t('achievements'), 760, PORTRAIT ? Math.min(H - 60, 1100) : H - 30, () => { screen = 'play'; });
  // tabs: one row of four on wide screens, two rows of two on phones
  const tabs = [['quests', t('quests')], ['ach', t('achievements')], ['book', t('recipes')], ['season', t('season')]], per = PORTRAIT ? 2 : 4, tw = (b.w - 40 - 12 * (per - 1)) / per, th = PORTRAIT ? 64 : 52;
  tabs.forEach(([k, label], i) => { const tx = b.x + 20 + (i % per) * (tw + 12), ty = b.y + 110 + Math.floor(i / per) * (th + 10); btn(tx, ty, tw, th, label, questTab === k ? 'purple' : 'grey', PORTRAIT ? 22 : 18, () => { questTab = k; }); if (k === 'season' && seasonClaimable(meta)) badge(tx + tw - 6, ty + 4, seasonClaimable(meta)); });
  const top = b.y + 110 + (PORTRAIT ? 2 * th + 10 : th) + 26, rowH = PORTRAIT ? 92 : 78, x = b.x + 20, w = b.w - 40;
  if (questTab === 'book') { drawBook(b, top); return; }
  if (questTab === 'season') { drawSeason(b, top); return; }
  if (questTab === 'quests') {
    rollQuests(meta, S);
    meta.quests.list.forEach((q, i) => {
      const y = top + i * (rowH + 10), can = !q.claimed && q.p >= q.n;
      card(x, y, w, rowH, 16, q.claimed ? '#ebfbee' : '#ffffff', can ? '#37b24d' : '#d9c7a8');
      const bw = 150, tw2 = w - bw - 60;
      text(questText(q), x + 22, y + 30, 21, '#2a1a12', 'left', 0, tw2);
      rr(x + 22, y + 56, tw2, 16, 8); ctx.fillStyle = '#e9dcc4'; ctx.fill(); rr(x + 22, y + 56, Math.max(16, tw2 * q.p / q.n), 16, 8); ctx.fillStyle = '#7950f2'; ctx.fill();
      text(`${fmt(q.p)}/${fmt(q.n)}`, x + 22 + tw2 / 2, y + 64, 13, '#fff', 'center', 3);
      if (q.claimed) { check(x + w - bw / 2 - 20, y + rowH / 2, 30); }
      else { const bx = x + w - bw - 16; btn(bx, y + rowH / 2 - 27, bw, 54, '', can ? 'green' : 'grey', 20, () => { const c = claimQuest(meta, S, i); if (c) { cashPop(c, S.player); sfx('delivered'); moneyPulse = 1; buzz(20); persist(); } else sfx('buzz'); }); billIcon(bx + 30, y + rowH / 2, 13); bigText(fmt(rewardCash(S, q.reward)), bx + 50, y + rowH / 2 + 2, 22, '#fffaf0', 'left', bw - 60); }
    });
    const ms = new Date(new Date().setHours(24, 0, 0, 0)) - Date.now();
    text(t('newQuests', `${Math.floor(ms / 3600000)}h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}m`), W / 2, top + 3 * (rowH + 10) + 26, 19, '#7a5a3a', 'center', 0, w);
    const wk = rollWeek(meta), wy = top + 3 * (rowH + 10) + 56, wh = 150, can = !wk.claimed && wk.p >= wk.n;
    if (wy + wh < b.y + b.h - 10) {
      card(x, wy, w, wh, 18, '#fff0f6', can ? '#e64980' : '#f783ac');
      bigText(t('weekly'), x + 24, wy + 30, 24, '#ff6ec7', 'left', w - 200);
      const wl = weekLeft(); text(t('weeklyEnds', `${Math.floor(wl / 86400000)}d ${Math.floor(wl / 3600000) % 24}h`), x + w - 20, wy + 30, 16, '#a61e4d', 'right');
      text(t('weekly_' + wk.kind, wk.n), x + 24, wy + 64, 19, '#2a1a12', 'left', 0, w - 220);
      rr(x + 24, wy + 86, w - 240, 18, 9); ctx.fillStyle = '#ffdeeb'; ctx.fill(); rr(x + 24, wy + 86, Math.max(18, (w - 240) * wk.p / wk.n), 18, 9); ctx.fillStyle = '#e64980'; ctx.fill(); text(`${wk.p}/${wk.n}`, x + 24 + (w - 240) / 2, wy + 95, 13, '#fff', 'center', 3);
      text(t('weeklyReward'), x + 24, wy + 126, 15, '#a61e4d', 'left', 0, w - 220);
      const img = outfitIcons.festival; if (img && img.complete) ctx.drawImage(img, x + w - 196, wy + 40, 90, 90);
      if (wk.claimed) check(x + w - 50, wy + 90, 30);
      else btn(x + w - 100, wy + 66, 84, 54, t('claim'), can ? 'green' : 'grey', 16, () => { const got = claimWeek(meta, S); if (got) { sfx('perfect'); buzz(40); if (got.outfit) celebrate(t('o_festival'), t('toast_outfit', '').replace(/[:：]\s*$/, '').trim()); persist(); } else sfx('buzz'); });
    }
  } else {
    const per = Math.max(1, Math.floor((b.y + b.h - 90 - top) / (rowH - 10))), pages = Math.ceil(ACHIEVEMENTS.length / per);
    achPage = clamp(achPage, 0, pages - 1);
    ACHIEVEMENTS.slice(achPage * per, achPage * per + per).forEach((a, i) => {
      const y = top + i * (rowH - 10), got = !!meta.ach[a.id], p = Math.min(a.n, progressOf(meta, S, a));
      card(x, y, w, rowH - 18, 14, got ? '#fff9db' : '#ffffff', got ? '#f59f00' : '#e2d4bc');
      if (got) star(x + 38, y + (rowH - 18) / 2, 20); else lock(x + 38, y + (rowH - 18) / 2 + 4, 30);
      text(t('a_' + a.id), x + 72, y + 24, 20, '#2a1a12', 'left', 0, w - 240);
      text(achDesc(a), x + 72, y + 50, 16, '#7a5a3a', 'left', 0, w - 240);
      const outfit = OUTFIT_LIST.find(o => o.ach === a.id);
      if (!got && a.n > 1) text(`${fmt(p)}/${fmt(a.n)}`, x + w - (outfit ? 84 : 20), y + 24, 17, '#7a5a3a', 'right');
      if (outfit) { const img = outfitIcons[outfit.id]; if (img && img.complete) ctx.drawImage(img, x + w - 70, y + 6, 60, 60); }
      else if (a.cash) { billIcon(x + w - 110, y + 50, 11); text(fmt(rewardCash(S, a.cash)), x + w - 92, y + 51, 16, '#2f9e44', 'left'); }
    });
    const py = b.y + b.h - 74;
    btn(b.x + 20, py, 120, 54, '◀', achPage > 0 ? 'blue' : 'grey', 26, () => { achPage = Math.max(0, achPage - 1); });
    btn(b.x + b.w - 140, py, 120, 54, '▶', achPage < pages - 1 ? 'blue' : 'grey', 26, () => { achPage = Math.min(pages - 1, achPage + 1); });
    text(`${Object.keys(meta.ach).length}/${ACHIEVEMENTS.length}  ·  ${t('page', achPage + 1, pages)}`, W / 2, py + 28, 20, '#7a5a3a');
  }
}

// The season: 20 levels this month, claimed one by one, and your personal records.
function drawSeason(b, top) {
  const s = rollSeason(meta), lv = seasonLevel(meta), x = b.x + 20, w = b.w - 40;
  const th = seasonTheme(); bigText(t('th_' + th.id) + ' · ' + t('seasonLevel', lv, SEASON_LEVELS), x + 10, top + 14, 26, th.color, 'left', w * 0.62);
  const sl = seasonLeft(); text(t('seasonEnds', `${Math.floor(sl / 86400000)}d ${Math.floor(sl / 3600000) % 24}h`), x + w - 10, top + 14, 16, '#7a5a3a', 'right', 0, w / 2 - 20);
  const into = lv >= SEASON_LEVELS ? 1 : (s.xp % SEASON_XP) / SEASON_XP;
  rr(x + 10, top + 38, w - 20, 16, 8); ctx.fillStyle = '#e9dcc4'; ctx.fill(); rr(x + 10, top + 38, Math.max(16, (w - 20) * into), 16, 8); ctx.fillStyle = '#7950f2'; ctx.fill();
  text(t('seasonHow'), W / 2, top + 72, 15, '#7a5a3a', 'center', 0, w);
  const cols = PORTRAIT ? 5 : 10, gap = 8, cw = (w - gap * (cols - 1)) / cols, ch = PORTRAIT ? 96 : 84;
  for (let i = 1; i <= SEASON_LEVELS; i++) {
    const col = (i - 1) % cols, row = Math.floor((i - 1) / cols), cx = x + col * (cw + gap), cy = top + 92 + row * (ch + gap);
    const got = s.claimed.includes(i), can = i <= lv && !got, r = seasonReward(i);
    card(cx, cy, cw, ch, 12, got ? '#ebfbee' : can ? '#fff3bf' : '#f1f3f5', got ? '#37b24d' : can ? '#f59f00' : '#ced4da');
    text(String(i), cx + 12, cy + 16, 14, '#7a5a3a', 'left');
    if (r.outfit) { const img = outfitIcons[r.outfit]; if (img && img.complete) ctx.drawImage(img, cx + cw / 2 - 26, cy + 16, 52, 52); }
    else if (r.pts) { star(cx + cw / 2, cy + ch / 2, 16); text('+' + r.pts, cx + cw / 2 + 18, cy + ch / 2 + 2, 15, '#7950f2', 'left'); }
    else billIcon(cx + cw / 2, cy + ch / 2, 13);
    if (got) check(cx + cw - 16, cy + 16, 16);
    if (can) { badge(cx + cw - 10, cy + 10, -1); button(cx, cy, cw, ch, () => { const g2 = claimSeason(meta, S, i); if (g2) { sfx(g2.pts ? 'perfect' : 'cash'); if (g2.cash) { cashPop(g2.cash, S.player); moneyPulse = 1; } if (g2.outfit) celebrate(t('o_' + g2.outfit), t('toast_outfit', '').replace(/[:：]\s*$/, '').trim()); persist(); } }); }
  }
  // records
  const ry = top + 92 + Math.ceil(SEASON_LEVELS / cols) * (ch + gap) + 6, rh = b.y + b.h - 14 - ry;
  if (rh < 90) return;
  card(x, ry, w, rh, 16, '#ffffff', '#e2d4bc');
  bigText(t('records'), x + 18, ry + 26, 20, 'gold', 'left', w - 40);
  const rec = meta.records || {}, fast = SIM.SHOPS.map((_, i) => rec['fast_' + i]).filter(v => v), best = fast.length ? Math.min(...fast) : 0;
  const rows = [[t('rec_combo'), rec.combo ? 'x' + rec.combo : '—'], [t('rec_rating'), (Math.max(rec.rating || 0, S.rating)).toFixed(1)], [t('rec_fast'), best ? clockText(best) : '—'], [t('rec_day'), rec.bestDay || '—'], [t('rec_perfect'), S.stats.perfect || 0]];
  const per = PORTRAIT ? 1 : 2, colW = (w - 36) / per;
  rows.forEach(([k, v], i) => { const yy = ry + 56 + Math.floor(i / per) * (PORTRAIT ? 34 : 28); if (yy > ry + rh - 10) return; const xx = x + 18 + (i % per) * colW; text(k, xx, yy, 16, '#7a5a3a', 'left', 0, colW - 90); text(String(v), xx + colW - 20, yy, 17, '#2a1a12', 'right'); });
}

// The recipe book: every named pizza, by location; the ones you haven't made perfectly are hidden.
function drawBook(b, top) {
  const n = Object.keys(meta.book || {}).length;
  text(t('bookCount', n, RECIPES.length) + '  ·  ' + t('recipeHow'), W / 2, top - 4, PORTRAIT ? 19 : 16, '#7a5a3a', 'center', 0, b.w - 40);
  // every recipe fits: the card height follows the room left in the panel
  const cols = PORTRAIT ? 3 : 6, rows = Math.ceil(RECIPES.length / cols), gap = 10, cw = (b.w - 40 - gap * (cols - 1)) / cols;
  const ch = Math.min(150, (b.y + b.h - 16 - (top + 18) - gap * (rows - 1)) / rows);
  RECIPES.forEach((r, i) => {
    const col = i % cols, row = Math.floor(i / cols), x = b.x + 20 + col * (cw + gap), y = top + 18 + row * (ch + gap), got = (meta.book || {})[r.id];
    card(x, y, cw, ch, 14, got ? '#fff9db' : '#f1f3f5', got ? 'rgba(245,159,0,0.8)' : 'rgba(150,150,150,0.4)');
    const is = Math.min(34, ch * 0.3);
    itemIcon(SIM.SHOPS[r.shop].special, x + 10 + is / 2, y + 8 + is / 2, is);
    text(got ? recipeName(r) : '???', x + 16 + is, y + 8 + is / 2, PORTRAIT ? 19 : 17, '#2a1a12', 'left', 0, cw - is - 22);
    text(shopName(r.shop), x + 10, y + 18 + is, PORTRAIT ? 17 : 14, '#7a5a3a', 'left', 0, cw - 16);
    const ry = y + ch - Math.min(24, ch * 0.2) - 4;
    if (got) { const tops = Object.entries(r.tops), step = Math.min(46, (cw - 40) / tops.length), isz = Math.min(26, step * 0.6); sauceDot(x + 18, ry, Math.min(11, isz * 0.42), r.sauce); tops.forEach(([k, m], j) => { const ix = x + 40 + j * step; itemIcon(k, ix, ry, isz); text('x' + m, ix + isz * 0.4, ry + isz * 0.45, PORTRAIT ? 16 : 13, '#2a1a12', 'left'); }); }
    else lock(x + cw / 2, ry - 2, Math.min(30, ch * 0.26));
  });
}

// Wardrobe: outfits you own can be worn; locked ones say how to earn them.
let wardPage = 0;
function drawWardrobe() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  // pages, so a growing wardrobe always fits: 12 per page on phones, 16 on wide screens
  const all = wardrobeList(meta), per = PORTRAIT ? 12 : 16, pages = Math.ceil(all.length / per); wardPage = clamp(wardPage, 0, pages - 1);
  const list = all.slice(wardPage * per, wardPage * per + per), cols = PORTRAIT ? 3 : 8, gap = 10, tw = PORTRAIT ? 180 : Math.min(146, (W - 70) / cols - gap), th = PORTRAIT ? 200 : 196, rows = PORTRAIT ? 4 : 2;
  const b = panel(t('wardrobe'), cols * (tw + gap) + 50, 120 + rows * (th + gap) + (pages > 1 ? 100 : 20), () => { screen = 'play'; });
  if (pages > 1) { const by = b.y + b.h - 86; btn(b.x + 30, by, 120, 72, '◀', wardPage ? 'blue' : 'grey', 30, () => { wardPage = Math.max(0, wardPage - 1); }); btn(b.x + b.w - 150, by, 120, 72, '▶', wardPage < pages - 1 ? 'blue' : 'grey', 30, () => { wardPage = Math.min(pages - 1, wardPage + 1); }); text(`${wardPage + 1} / ${pages}`, W / 2, by + 36, 22, '#7a5a3a'); }
  list.forEach((o, i) => {
    const col = i % cols, row = Math.floor(i / cols), x = W / 2 - (cols * (tw + gap) - gap) / 2 + col * (tw + gap), y = b.y + 100 + row * (th + gap);
    const own = meta.owned.includes(o.id), on = meta.outfit === o.id;
    card(x, y, tw, th, 16, on ? '#fff3bf' : '#ffffff', on ? 'rgba(245,159,0,0.9)' : own ? 'rgba(55,178,77,0.8)' : 'rgba(150,120,90,0.3)');
    const img = outfitIcons[o.id];
    if (img && img.complete) { if (!own) ctx.globalAlpha = 0.35; ctx.drawImage(img, x + tw / 2 - 54, y + 4, 108, 108); ctx.globalAlpha = 1; }
    if (!own) lock(x + tw / 2, y + 66, 34);
    text(t('o_' + o.id), x + tw / 2, y + 126, 21, '#2a1a12', 'center', 0, tw - 16);
    if (on) text(t('wearing'), x + tw / 2, y + th - 32, 19, '#d9480f', 'center', 0, tw - 16);
    else if (own) btn(x + 12, y + th - 58, tw - 24, 48, t('wear'), 'green', 20, () => { setOutfit(o.id); sfx('upgrade'); });
    else { const how = o.daily ? t('lk_daily', o.daily) : o.ach ? t('lk_ach', t('a_' + o.ach)) : o.weekly ? t('weekly') : o.theme ? t('th_' + o.theme) + ' 20' : o.season ? t('season') + ' 10' : t('lk_star'); const words = PORTRAIT ? how.replace(/^[^:：]{4,}[:：]\s*/, '') : how; text(words, x + tw / 2, y + th - 30, 15, '#7a5a3a', 'center', 0, tw - 12); }
  });
}

// ---- Loop ----------------------------------------------------------------------------------------
function onKey(code) {
  if (screen === 'craft' && craft && !craftResult) {
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
    if (i >= 0 && !craft.oven && craft.tops[i] && craft.placed.length < 12) { craft.placed.push(craft.tops[i]); sfx('pick'); return; }
    if (code === 'KeyQ' && !craft.oven) { craft.mySauce = 'red'; sfx('drop'); return; }
    if (code === 'KeyE' && !craft.oven) { craft.mySauce = 'white'; sfx('drop'); return; }
    if (code === 'Backspace' && !craft.oven) { craft.placed.pop(); return; }
    if (code === 'Space' || code === 'Enter') { bakeCraft(); return; }
  }
  if (code === 'KeyM') setMuted(!muted);
  if (code === 'KeyP' || code === 'Escape') { if (screen === 'play') { screen = 'pause'; stick = null; } else if (screen === 'pause') screen = 'play'; else if (screen === 'upgrades') closeDesk(); else if (screen === 'settings') screen = backTo; else if (['daily', 'quests', 'wardrobe', 'map', 'legacy'].includes(screen)) screen = 'play'; }
  if ((code === 'Enter' || code === 'Space') && screen === 'title') play();
}
let lastScreen = '', fpsT = 0, fpsN = 0, slowRuns = 0;
function update(dt) {
  if (screen === 'play' || screen === 'craft') S.shopT = (S.shopT || 0) + dt;
  for (const b of taps) b.wait -= dt;
  while (taps.length && taps[0].wait <= 0) taps.shift().fn();
  if (screen !== lastScreen) { lastScreen = screen; updateMusic(); }
  PLATFORM.gameplay((screen === 'play' || screen === 'craft') && !adPaused);
  for (const k in freeCd) freeCd[k] = Math.max(0, freeCd[k] - dt);
  if (comboPop) { comboPop.t -= dt * 2; if (comboPop.t <= 0) comboPop = null; }
  if (tipCard && screen === 'play') { tipCard.t -= dt; if (tipCard.t <= 0) nextTip(); }
  if (screen === 'craft' && craft) { if (craftResult) { craftResult.t -= dt; if (craftResult.t <= 0) { craft = null; craftResult = null; screen = 'play'; persist(); } } else { if (craft.cut) craft.cut.a += dt * craft.cut.speed; else if (craft.oven) { craft.oven.x += dt * craft.oven.speed; if (craft.oven.x >= 1) { craft.oven.x = 1; craft.burnt = true; bakeCraft(); return; } } craft.t -= dt; if (craft.t <= 0) { if (!craft.oven) craft.bakeQ = 0.3; finishCraft(); } } }
  resetArm = Math.max(0, resetArm - dt);
  if ((screen === 'play' || screen === 'craft') && !adPaused) {
    SIM.step(S, P, dt, screen === 'play' ? readInput() : { x: 0, z: 0 }); handleEvents(); meta.play += dt;
    const desk = S.stations.desk;
    if (desk && screen === 'play') { const at = SIM.zones(desk).use, on = (S.player.x - at.x) ** 2 + (S.player.z - at.z) ** 2 < at.r * at.r; if (!on) deskDismissed = false; else if (!deskDismissed && Math.hypot(S.player.vx, S.player.vz) < 1) { screen = 'upgrades'; stick = null; } }
    saveT -= dt; if (saveT <= 0) { saveT = 4; persist(); }
    metaT -= dt;
    if (metaT <= 0) {
      metaT = 0.5;
      for (const n of checkMeta(meta, S)) {
        if (n.type === 'ach') { celebrate(t('a_' + n.id), t('toast_ach', '').replace(/[:：]\s*$/, '').trim() + (n.cash ? '  +' + fmt(n.cash) : '')); if (n.cash) moneyPulse = 1; }
        else celebrate(t('o_' + n.id), t('toast_outfit', '').replace(/[:：]\s*$/, '').trim());
      }
    }
  } else if (screen === 'title') { SIM.step(S, P, dt, { x: 0, z: 0 }); if (S.events.some(e => e.type !== 'cash')) S.events.length = 0; }
  // celebrations wait their turn so two never overlap
  // a first session: the daily gift opens once, right after the first unlock (later sessions open it at start)
  if (!play.dailyShown && screen === 'play' && S.built.length >= 1 && !S.craft && !S.cardOffer && !bigPop && !tipCard && dailyState(meta).ready) { play.dailyShown = true; screen = 'daily'; dailyResult = null; stick = null; }
  // open right after the unlock pop (not after every tip card), with a short tap guard
  if (S.cardOffer && screen === 'play' && !S.craft && (!bigPop || bigPop.t < bigPop.max - 1.1)) { screen = 'cards'; stick = null; bigPop = null; drawCards.openAt = clock.now(); sfx('upgrade'); }
  if (!bigPop && celebrations.length && screen === 'play') { const c = celebrations.shift(); bigPop = { text: c.title, sub: c.sub, t: 2.4, max: 2.4, color: c.color }; sfx('upgrade'); buzz(30); burst(S.player.x, 2.2, S.player.z, 40, [0xffd43b, 0xffffff, 0x9775fa], 6, 5, 1, 1.2); persist(); }
  if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
  if (bigPop) { bigPop.t -= dt; if (bigPop.t <= 0) bigPop = null; }
  for (let i = moneyPops.length - 1; i >= 0; i--) { moneyPops[i].t -= dt; if (moneyPops[i].t <= 0) moneyPops.splice(i, 1); }
  moneyPulse = Math.max(0, moneyPulse - dt * 4);
  moneyShown = Math.abs(S.money - moneyShown) < 1 ? S.money : lerp(moneyShown, S.money, 1 - Math.exp(-dt * 14));
  syncWorld(dt); updateFx(dt);
}
function draw(dt) {
  updateCamera(dt); renderer.render(world, camera); renderLineCam(); ctx.clearRect(0, 0, W, H);
  if (screen === 'title') { arrow.visible = false; drawTitle(); }
  else if (screen === 'play') drawHud();
  else if (screen === 'upgrades') drawUpgrades();
  else if (screen === 'away') drawAway();
  else if (screen === 'complete') drawComplete();
  else if (screen === 'settings') drawSettings();
  else if (screen === 'daily') drawDaily();
  else if (screen === 'quests') drawQuests();
  else if (screen === 'wardrobe') drawWardrobe();
  else if (screen === 'map') drawMap();
  else if (screen === 'craft') drawCraft();
  else if (screen === 'legacy') drawLegacy();
  else if (screen === 'cards') drawCards();
  else drawPause();
  if (pressFx) {
    if (!pressFx.drawn && buttons.some(b => pressedAt(b.vx, b.vy, b.vw, b.vh))) { rr(pressFx.x + 2, pressFx.y + 2, pressFx.w - 4, pressFx.h - 4, Math.min(22, pressFx.h / 2)); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill(); }
    pressFx.drawn = false; pressFx.t -= dt; if (pressFx.t <= 0) pressFx = null;
  }
}
let last = 0, acc = 0, drawT = 0;
function tick() {
  const now = clock.now(), frameDt = now - last; acc += Math.min(0.1, frameDt); last = now;
  let n = 0; while (acc >= STEP && n++ < 6) { update(STEP); acc -= STEP; }
  draw(clamp(now - drawT, 0, 0.1)); drawT = now;
  // "auto" graphics: if frames stay slow for a few seconds, drop shadows and resolution
  if (settings.quality === 'auto' && !autoLow && document.visibilityState === 'visible') { fpsT += frameDt; fpsN++; if (fpsT >= 3) { if (fpsN / fpsT < 40) { if (++slowRuns >= 2) { autoLow = true; applyQuality(); } } else slowRuns = 0; fpsT = 0; fpsN = 0; } }
}
function frame() { tick(); requestAnimationFrame(frame); }
window.game = {
  get scene() { return screen; }, set scene(s) { screen = s; }, get state() { return S; }, get meta() { return meta; },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  step(n = 1, render = true) { for (let i = 0; i < n; i++) update(STEP); if (render) draw(0.1); },
  tap(x, y) { const b = hitButton({ x, y }); if (b) { pressTap(b); return true; } return false; },
};
// wipe or import must not be undone by the save that runs when the page closes
const persistInner = persist; persist = () => { if (!wiping) persistInner(); };
function boot() {
  PLATFORM.ready.then(() => {
    PLATFORM.loadingStart();
    const cloud = PLATFORM.load(SAVE_KEY);
    if (cloud && PLATFORM.name === 'crazygames') { loadSave(cloud); chefModel = MOD.chef(meta.outfit); chefModel.scale.setScalar(1.08); }
    applyQuality(); makeIcons(); buildWorld(); const bootEl = document.getElementById('boot'); if (bootEl) bootEl.remove(); moneyShown = S.money; last = clock.now(); rollQuests(meta, S);
    PLATFORM.loadingDone();
    // On portals the game starts straight in the shop: no title screen to click through (the title stays
    // reachable from pause -> main menu). Brand-new players get the controls as a hint instead.
    if (params.get('title') !== '1') {
      const fresh = !S.served && !S.built.length && !S.shop && !S.stars;
      play(); if (fresh) say(TOUCH ? t('hintDrag') : t('hintKeys2') + ' · ' + t('hintDrag'), 5);
    }
    if (params.get('manual') === '1') draw(0.1);
    else { requestAnimationFrame(frame); setInterval(() => { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }, 50); }
  });
}
(document.fonts ? Promise.all([document.fonts.load('600 40px Fredoka')]).catch(() => {}) : Promise.resolve()).then(boot);
