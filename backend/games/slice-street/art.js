// Slice Street v1.9
// Hand-drawn interface art: colourful icons, glass cards, the logo. Drawn with canvas paths, no images.
// Uses ctx, rr, INK, FONT, vgrad and clock from game.js and ui.js (looked up when drawn).
'use strict';

// A dark, see-through card like the ones over the shop (money, shop name, rating, guide).
function glass(x, y, w, h, r = 22, dark = true) {
  rr(x, y + 4, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill();
  rr(x, y, w, h, r); ctx.fillStyle = dark ? 'rgba(52,48,44,0.78)' : 'rgba(255,255,255,0.62)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)'; ctx.stroke();
  rr(x + 3, y + 3, w - 6, h * 0.42, r - 3); ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.35)'; ctx.fill();
}
// A square tile for the side menu.
function tile(x, y, s, fn, n = 0) {
  if (!pressedAt(x, y, s, s)) { rr(x, y + 4, s, s, 18); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill(); }
  rr(x, y, s, s, 18); ctx.fillStyle = vgrad(y, y + s, ['rgba(255,255,255,0.95)', 'rgba(226,232,236,0.92)']); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(160,170,180,0.8)'; ctx.stroke();
  if (fn) button(x, y, s, s, () => { sfx('click'); fn(); });
}
function dot(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); }
function outlined(path, fill, line = INK, lw = 3) { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke(); } }

// Colourful icons. s is the size in pixels.
function icon(kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const k = s / 100;
  ctx.scale(k, k);
  const P = (pts, fill, lw = 5) => outlined(() => pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))), fill, INK, lw);
  switch (kind) {
    case 'bills':
      for (let i = 2; i >= 0; i--) { ctx.save(); ctx.translate(i * 6 - 6, -i * 8 + 6); ctx.rotate(-0.12); outlined(() => rr(-40, -20, 80, 40, 6), i ? '#2f9e44' : '#40c057', INK, 4); dot(0, 0, 11, i ? '#8ce99a' : '#d3f9d8'); ctx.restore(); }
      break;
    case 'crown':
      P([[0, -46], [40, -23], [40, 23], [0, 46], [-40, 23], [-40, -23], [0, -46]], vgrad(-46, 46, ['#ffe066', '#f59f00']));
      P([[-24, 14], [-24, -12], [-12, 0], [0, -18], [12, 0], [24, -12], [24, 14], [-24, 14]], '#fff3bf', 4);
      break;
    case 'flame':
      outlined(() => { ctx.moveTo(0, 44); ctx.bezierCurveTo(-36, 40, -40, 4, -18, -14); ctx.bezierCurveTo(-14, 0, -6, 4, -4, 0); ctx.bezierCurveTo(-10, -24, 4, -40, 10, -48); ctx.bezierCurveTo(14, -24, 40, -10, 36, 14); ctx.bezierCurveTo(34, 34, 18, 44, 0, 44); }, vgrad(-48, 44, ['#ffd43b', '#fd7e14', '#e03131']), INK, 4);
      outlined(() => { ctx.moveTo(0, 38); ctx.bezierCurveTo(-16, 36, -18, 18, -6, 6); ctx.bezierCurveTo(-4, 16, 6, 14, 6, 6); ctx.bezierCurveTo(16, 14, 18, 34, 0, 38); }, '#fff3bf', INK, 0);
      break;
    case 'scroll':
      outlined(() => rr(-30, -40, 60, 80, 8), '#fff8ec', INK, 4); outlined(() => rr(-34, -46, 68, 14, 7), '#e9d8c4', INK, 4); outlined(() => rr(-34, 34, 68, 14, 7), '#e9d8c4', INK, 4);
      ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { ctx.strokeStyle = '#2f9e44'; ctx.beginPath(); ctx.moveTo(-20, -18 + i * 20); ctx.lineTo(-14, -12 + i * 20); ctx.lineTo(-4, -24 + i * 20); ctx.stroke(); ctx.strokeStyle = '#868e96'; ctx.beginPath(); ctx.moveTo(4, -18 + i * 20); ctx.lineTo(20, -18 + i * 20); ctx.stroke(); }
      break;
    case 'upgrade':
      P([[-14, 40], [-14, -6], [-34, -6], [0, -44], [34, -6], [14, -6], [14, 40], [-14, 40]], vgrad(-44, 40, ['#8ce99a', '#2f9e44']));
      ctx.save(); ctx.translate(20, 24); ctx.rotate(-0.8); outlined(() => { rr(-6, -4, 12, 34, 5); }, '#adb5bd', INK, 4); outlined(() => { ctx.arc(0, -8, 13, 0, 7); }, '#ced4da', INK, 4); dot(0, -14, 5, '#495057'); ctx.restore();
      break;
    case 'gift':
      outlined(() => rr(-38, -8, 76, 50, 6), '#e03131', INK, 4); outlined(() => rr(-44, -24, 88, 20, 6), '#ff6b6b', INK, 4);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(-8, -24, 16, 66); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-8, -24, 16, 66);
      outlined(() => { ctx.ellipse(-16, -34, 16, 9, -0.5, 0, 7); }, '#ffd43b', INK, 3); outlined(() => { ctx.ellipse(16, -34, 16, 9, 0.5, 0, 7); }, '#ffd43b', INK, 3);
      break;
    case 'hat':
      for (const [cx2, cy2, r2] of [[-18, -8, 20], [18, -8, 20], [0, -24, 24]]) outlined(() => ctx.arc(cx2, cy2, r2, 0, 7), '#ffffff', INK, 4);
      for (const [cx2, cy2, r2] of [[-18, -8, 17], [18, -8, 17], [0, -24, 21]]) dot(cx2, cy2, r2, '#ffffff');
      outlined(() => rr(-28, 4, 56, 34, 6), '#ffffff', INK, 4);
      ctx.fillStyle = '#e03131'; ctx.fillRect(-28, 26, 56, 8);
      break;
    case 'map':
      P([[-44, -30], [-16, -40], [14, -30], [44, -40], [44, 32], [14, 42], [-16, 32], [-44, 42], [-44, -30]], '#69db7c', 4);
      ctx.fillStyle = '#4dabf7'; ctx.beginPath(); ctx.moveTo(14, -30); ctx.lineTo(44, -40); ctx.lineTo(44, 32); ctx.lineTo(14, 42); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 4; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(-34, 24); ctx.quadraticCurveTo(-10, -10, 20, 10); ctx.stroke(); ctx.setLineDash([]);
      outlined(() => { ctx.moveTo(0, 6); ctx.bezierCurveTo(-18, -14, -14, -36, 0, -36); ctx.bezierCurveTo(14, -36, 18, -14, 0, 6); }, '#f59f00', INK, 4); dot(0, -24, 6, '#fff');
      break;
    case 'star':
      outlined(() => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 44; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }, vgrad(-44, 40, ['#e5dbff', '#7950f2']), INK, 4);
      break;
    case 'trophy':
      outlined(() => { ctx.moveTo(-28, -38); ctx.lineTo(28, -38); ctx.bezierCurveTo(28, 4, 12, 12, 0, 12); ctx.bezierCurveTo(-12, 12, -28, 4, -28, -38); }, vgrad(-38, 12, ['#ffe066', '#f59f00']), INK, 4);
      outlined(() => rr(-8, 10, 16, 18, 3), '#f59f00', INK, 4); outlined(() => rr(-24, 26, 48, 14, 4), '#f59f00', INK, 4);
      ctx.lineWidth = 5; ctx.strokeStyle = INK; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.arc(sg * 30, -22, 12, sg < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, sg < 0 ? Math.PI * 1.5 : Math.PI * 0.5, sg < 0); ctx.stroke(); }
      outlined(() => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5 : 11; ctx.lineTo(Math.cos(a) * r, -16 + Math.sin(a) * r); } ctx.closePath(); }, '#fff3bf', INK, 0);
      break;
    case 'skate':
      outlined(() => { ctx.moveTo(-30, -36); ctx.lineTo(0, -36); ctx.lineTo(4, 0); ctx.lineTo(34, 8); ctx.lineTo(34, 22); ctx.lineTo(-30, 22); ctx.closePath(); }, '#f783ac', INK, 4);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-18 + i * 6, -24 + i * 9); ctx.lineTo(-4 + i * 6, -24 + i * 9); ctx.stroke(); }
      for (const xx of [-18, 20]) { dot(xx, 34, 12, INK); dot(xx, 34, 8, '#74c0fc'); }
      break;
    case 'coins':
      for (const [cx, cy] of [[-14, 12], [10, -6]]) { outlined(() => ctx.ellipse(cx, cy, 30, 30, 0, 0, 7), vgrad(cy - 30, cy + 30, ['#ffe066', '#f59f00']), INK, 4); outlined(() => ctx.ellipse(cx, cy, 20, 20, 0, 0, 7), '#ffd43b', '#c07f00', 3); }
      ctx.font = `600 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#c07f00'; ctx.fillText('x2', 10, -5);
      break;
    case 'parachute':
      outlined(() => { ctx.moveTo(-44, -10); ctx.quadraticCurveTo(0, -60, 44, -10); ctx.quadraticCurveTo(22, -20, 0, -10); ctx.quadraticCurveTo(-22, -20, -44, -10); }, '#74c0fc', INK, 4);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-14, -14); ctx.quadraticCurveTo(0, -46, 14, -14); ctx.quadraticCurveTo(0, -20, -14, -14); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; for (const xx of [-40, -12, 12, 40]) { ctx.beginPath(); ctx.moveTo(xx, -12); ctx.lineTo(0, 20); ctx.stroke(); }
      outlined(() => rr(-18, 18, 36, 26, 5), '#40c057', INK, 4); dot(0, 31, 6, '#d3f9d8');
      break;
    case 'target':
      for (const [r, c] of [[40, '#e03131'], [30, '#fff'], [20, '#e03131'], [10, '#fff']]) outlined(() => ctx.arc(0, 0, r, 0, 7), c, INK, r === 40 ? 4 : 0);
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(38, -38); ctx.stroke(); P([[30, -46], [46, -46], [46, -30]], '#74c0fc', 3);
      break;
    case 'gear':
      outlined(() => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 30 : 42; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }, '#f1f3f5', INK, 4); dot(0, 0, 13, '#4b6584');
      break;
    case 'speaker': case 'muted':
      P([[-34, -14], [-14, -14], [8, -34], [8, 34], [-14, 14], [-34, 14], [-34, -14]], '#f1f3f5', 4);
      ctx.strokeStyle = '#f1f3f5'; ctx.lineWidth = 7;
      if (kind === 'muted') { ctx.beginPath(); ctx.moveTo(20, -16); ctx.lineTo(40, 16); ctx.moveTo(40, -16); ctx.lineTo(20, 16); ctx.stroke(); }
      else for (const r of [16, 30]) { ctx.beginPath(); ctx.arc(10, 0, r, -0.8, 0.8); ctx.stroke(); }
      break;
    case 'full':
      ctx.strokeStyle = '#f1f3f5'; ctx.lineWidth = 8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(sx * 36, sy * 14); ctx.lineTo(sx * 36, sy * 36); ctx.lineTo(sx * 14, sy * 36); ctx.moveTo(sx * 34, sy * 34); ctx.lineTo(sx * 12, sy * 12); ctx.stroke(); }
      break;
    case 'pause':
      outlined(() => rr(-22, -30, 15, 60, 5), '#fffaf0', INK, 0); outlined(() => rr(7, -30, 15, 60, 5), '#fffaf0', INK, 0);
      break;
    case 'keys':
      for (const [kx, ky, l] of [[0, -22, 'W'], [-30, 14, '←'], [0, 14, '↓'], [30, 14, '→']]) { outlined(() => rr(kx - 13, ky - 13, 26, 26, 5), '#f1f3f5', '#868e96', 3); ctx.fillStyle = '#495057'; ctx.font = `600 16px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l, kx, ky + 1); }
      break;
    case 'hand':
      outlined(() => { ctx.moveTo(-6, 40); ctx.lineTo(-24, 10); ctx.quadraticCurveTo(-28, 0, -18, 2); ctx.lineTo(-8, 14); ctx.lineTo(-8, -30); ctx.quadraticCurveTo(-2, -38, 4, -30); ctx.lineTo(4, -4); ctx.lineTo(28, 0); ctx.quadraticCurveTo(36, 4, 34, 14); ctx.lineTo(28, 40); ctx.closePath(); }, '#f1f3f5', '#495057', 4);
      ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-2, -34, 16, -2.6, -0.5); ctx.stroke();
      break;
    case 'boxes':
      for (const [bx, by, c] of [[-22, 14, '#d9a066'], [22, 14, '#c98b4f'], [0, -22, '#e8b57a']]) { outlined(() => rr(bx - 22, by - 20, 44, 40, 5), c, INK, 4); ctx.fillStyle = 'rgba(42,26,18,0.35)'; ctx.fillRect(bx - 4, by - 20, 8, 40); }
      break;
    case 'team':
      for (const [px, s, c] of [[-24, 0.8, '#74c0fc'], [24, 0.8, '#ffa8a8'], [0, 1, '#69db7c']]) { outlined(() => { ctx.arc(px, 18 * s + 8, 24 * s, Math.PI, 0); ctx.closePath(); }, c, INK, 4); outlined(() => ctx.arc(px, -14 * s, 15 * s, 0, 7), '#ffd8a8', INK, 4); outlined(() => { ctx.ellipse(px, -30 * s, 15 * s, 8 * s, 0, 0, 7); }, '#fff', INK, 3); }
      break;
    case 'slice':
      outlined(() => { ctx.moveTo(-34, -30); ctx.quadraticCurveTo(0, -46, 34, -30); ctx.lineTo(0, 44); ctx.closePath(); }, '#ffc933', INK, 4);
      outlined(() => { ctx.moveTo(-36, -30); ctx.quadraticCurveTo(0, -48, 36, -30); ctx.lineTo(30, -22); ctx.quadraticCurveTo(0, -36, -30, -22); ctx.closePath(); }, '#d68f3c', INK, 3);
      for (const [px, py] of [[-8, -10], [10, 2], [-2, 20]]) dot(px, py, 7, '#d9361e');
      break;
  }
  ctx.restore();
}

// The chef's face that peeks over the logo.
function chefFace(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.lineJoin = 'round';
  outlined(() => { ctx.arc(-24, -60, 26, 0, 7); ctx.moveTo(50, -60); ctx.arc(24, -60, 26, 0, 7); ctx.moveTo(30, -80); ctx.arc(0, -80, 30, 0, 7); }, '#ffffff', INK, 5);
  outlined(() => rr(-34, -50, 68, 22, 6), '#ffffff', INK, 5);
  outlined(() => ctx.arc(0, -4, 36, 0, 7), '#ffd8b5', INK, 5);
  for (const sx of [-1, 1]) { ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(sx * 13, -10, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); dot(sx * 26, 6, 7, 'rgba(255,120,120,0.45)'); }
  outlined(() => { ctx.moveTo(0, 6); ctx.bezierCurveTo(-10, 0, -28, 4, -30, 14); ctx.bezierCurveTo(-18, 12, -8, 16, 0, 12); ctx.bezierCurveTo(8, 16, 18, 12, 30, 14); ctx.bezierCurveTo(28, 4, 10, 0, 0, 6); }, '#5c3d2e', INK, 3);
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(0, 18, 9, 0.2, Math.PI - 0.2); ctx.stroke();
  outlined(() => { ctx.moveTo(-20, 32); ctx.lineTo(0, 44); ctx.lineTo(20, 32); ctx.lineTo(10, 52); ctx.lineTo(0, 46); ctx.lineTo(-10, 52); ctx.closePath(); }, '#e03131', INK, 4);
  ctx.restore();
}

// The big logo: chunky golden letters on a brown slab, a pizza slice, the chef, sparkles.
function logo(cx, cy, s) {
  const big = 128 * s;
  ctx.save();
  ctx.font = `600 ${big}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const lines = [['SLICE', cy - big * 0.5], ['STREET', cy + big * 0.48]];
  for (const [w, y] of lines) { ctx.lineWidth = big * 0.42; ctx.strokeStyle = '#5c2e12'; ctx.strokeText(w, cx, y + big * 0.06); ctx.lineWidth = big * 0.3; ctx.strokeStyle = '#7a3e18'; ctx.strokeText(w, cx, y); }
  for (const [w, y] of lines) {
    ctx.lineWidth = big * 0.12; ctx.strokeStyle = '#3b1d0b'; ctx.strokeText(w, cx, y);
    ctx.fillStyle = vgrad(y - big * 0.45, y + big * 0.45, ['#fff3bf', '#ffd43b', '#f59f00', '#e8590c']); ctx.fillText(w, cx, y);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.rect(cx - big * 3, y - big * 0.45, big * 6, big * 0.28); ctx.clip(); ctx.fillText(w, cx, y); ctx.restore();
  }
  ctx.font = `600 ${big}px ${FONT}`; const sw = ctx.measureText('SLICE').width;
  ctx.save(); ctx.translate(cx - sw / 2 - big * 0.32, cy - big * 0.52); ctx.rotate(-0.5); icon('slice', 0, 0, big * 0.95); ctx.restore();
  chefFace(cx + sw / 2 + big * 0.5, cy - big * 0.38, big * 0.85);
  const tw = clock.now();
  for (const [dx, dy, r] of [[-sw / 2 - big * 0.2, -big * 1.25, 14], [sw / 2 + big * 0.2, big * 0.95, 18], [-sw / 2 - big * 0.55, big * 0.3, 10]]) { const k = 0.7 + 0.3 * Math.sin(tw * 3 + dx); sparkle(cx + dx, cy + dy, r * s * k); }
  ctx.restore();
}
function sparkle(x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * 0.25 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } ctx.closePath(); ctx.fillStyle = '#fff9db'; ctx.fill(); }

// A cream ribbon banner with folded ends, for the tagline.
function ribbon(cx, cy, w, h, label, size) {
  ctx.save(); ctx.lineJoin = 'round';
  for (const sgn of [-1, 1]) outlined(() => { const x0 = cx + sgn * (w / 2 - 10); ctx.moveTo(x0, cy - h * 0.2); ctx.lineTo(x0 + sgn * h * 0.9, cy - h * 0.2); ctx.lineTo(x0 + sgn * h * 0.55, cy + h * 0.3); ctx.lineTo(x0 + sgn * h * 0.9, cy + h * 0.8); ctx.lineTo(x0, cy + h * 0.8); ctx.closePath(); }, '#e9d8c4', INK, 4);
  outlined(() => { ctx.moveTo(cx - w / 2, cy - h / 2); ctx.quadraticCurveTo(cx, cy - h / 2 - 14, cx + w / 2, cy - h / 2); ctx.lineTo(cx + w / 2, cy + h / 2); ctx.quadraticCurveTo(cx, cy + h / 2 - 14, cx - w / 2, cy + h / 2); ctx.closePath(); }, vgrad(cy - h / 2, cy + h / 2, ['#fffaf0', '#f3e3cc']), INK, 4);
  text(label, cx, cy - 4, size, '#3b1d0b', 'center', 0, w - 40);
  ctx.restore();
}
