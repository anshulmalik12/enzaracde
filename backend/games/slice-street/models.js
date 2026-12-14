// Slice Street v1.9
// Low-poly pizzeria models: soft rounded people, food you can read at a glance, warm Italian colours.
'use strict';
(function () {
  const T = THREE;
  const mats = new Map();
  function M(color, extra) {
    const key = color + (extra ? JSON.stringify(extra) : '');
    if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial(Object.assign({ color }, extra || {})));
    return mats.get(key);
  }
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: T.DoubleSide });
  const geos = new Map();
  const G = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
  function add(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; p.add(m); return m;
  }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), mat, x, y, z, rx, ry, rz);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`c${rt},${rb},${h},${seg}`, () => new T.CylinderGeometry(rt, rb, h, seg)), mat, x, y, z, rx, ry, rz);
  const ball = (p, r, mat, x, y, z, seg = 12) => add(p, G(`s${r},${seg}`, () => new T.SphereGeometry(r, seg, Math.max(6, seg - 3))), mat, x, y, z);
  const cap = (p, r, len, mat, x, y, z, rx, ry, rz) => add(p, G(`k${r},${len}`, () => new T.CapsuleGeometry(r, len, 4, 12)), mat, x, y, z, rx, ry, rz);
  const cone = (p, r, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`n${r},${h},${seg}`, () => new T.ConeGeometry(r, h, seg)), mat, x, y, z, rx, ry, rz);
  const torus = (p, r, t, mat, x, y, z, rx, ry, rz, arc = Math.PI * 2) => add(p, G(`t${r},${t},${arc}`, () => new T.TorusGeometry(r, t, 8, 24, arc)), mat, x, y, z, rx, ry, rz);
  const roundBox = (w, h, d, r) => G(`r${w},${h},${d},${r}`, () => {
    const s = new T.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new T.ExtrudeGeometry(s, { depth: h - 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-Math.PI / 2); g.translate(0, -(h - 0.08) / 2, 0); return g;
  });
  const rbox = (p, w, h, d, r, mat, x, y, z, ry = 0) => add(p, roundBox(w, h, d, r), mat, x, y, z, 0, ry, 0);
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData = { canvas: c }; return t; }

  // ---------- People ----------
  const SKIN = [0xf3c6a0, 0xd9a074, 0xb57a50, 0x86573a];
  const SHIRTS = [0xff6b6b, 0x4dabf7, 0xffd43b, 0x69db7c, 0xb197fc, 0xff922b, 0xf783ac, 0x38d9a9];
  const HAIR = [0x2b1b12, 0x6b3f20, 0xd9a441, 0x1a1a22, 0xa83a24];
  function person(opt) {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const skin = M(opt.skin), shirt = M(opt.shirt), pants = M(opt.pants || 0x34405c);
    const legs = [], arms = [];
    for (const s of [-1, 1]) {
      const leg = new T.Group(); leg.position.set(s * 0.19, 0.55, 0); body.add(leg); legs.push(leg);
      cap(leg, 0.13, 0.26, pants, 0, -0.24, 0); rbox(leg, 0.26, 0.15, 0.38, 0.1, M(0x2a2228), 0, -0.47, 0.06);
    }
    cap(body, 0.36, 0.34, shirt, 0, 0.98, 0);
    for (const s of [-1, 1]) {
      const arm = new T.Group(); arm.position.set(s * 0.43, 1.2, 0); body.add(arm); arms.push(arm);
      cap(arm, 0.105, 0.34, shirt, 0, -0.22, 0); ball(arm, 0.115, skin, 0, -0.48, 0);
    }
    const head = new T.Group(); head.position.y = 1.72; body.add(head);
    ball(head, 0.33, skin, 0, 0, 0, 18);
    for (const s of [-1, 1]) { ball(head, 0.045, M(0x20180f), s * 0.12, 0.03, 0.3, 8); ball(head, 0.055, M(0xf2928a), s * 0.19, -0.07, 0.27, 8).scale.set(1, 0.6, 0.35); }
    const mouth = torus(head, 0.075, 0.017, M(0x7a2f22), 0, -0.09, 0.305, 0, 0, Math.PI, Math.PI);
    const brows = [-1, 1].map(s => box(head, 0.1, 0.025, 0.02, M(0x3b2a1e), s * 0.12, 0.13, 0.31)); brows.forEach(b => { b.visible = false; });
    if (opt.beret) { const b = ball(head, 0.3, M(opt.beret), -0.02, 0.24, -0.02, 14); b.scale.set(1.15, 0.38, 1.15); cyl(head, 0.02, 0.02, 0.08, 6, M(opt.beret), 0, 0.35, 0); }
    if (opt.glasses) { const gm = M(opt.glasses); for (const s of [-1, 1]) rbox(head, 0.17, 0.1, 0.05, 0.03, gm, s * 0.12, 0.04, 0.31); box(head, 0.1, 0.025, 0.03, gm, 0, 0.06, 0.32); }
    if (opt.crown) { // a little gold crown
      const gold = M(0xfcc419, { emissive: 0x6b4a00 });
      cyl(head, 0.2, 0.22, 0.14, 12, gold, 0, opt.toque ? 0.74 : 0.36, -0.02);
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; cone(head, 0.06, 0.14, 6, gold, Math.sin(a) * 0.17, (opt.toque ? 0.74 : 0.36) + 0.13, Math.cos(a) * 0.17 - 0.02); ball(head, 0.03, M(0xe03131), Math.sin(a) * 0.17, (opt.toque ? 0.74 : 0.36) + 0.22, Math.cos(a) * 0.17 - 0.02, 6); }
    }
    if (opt.toque) { // the chef's tall white hat
      cyl(head, 0.25, 0.25, 0.2, 16, M(0xffffff), 0, 0.31, -0.02);
      for (const [x, z] of [[-0.15, 0], [0.15, 0], [0, 0.12], [0, -0.14], [0, 0]]) ball(head, 0.19, M(0xffffff), x, 0.5 + (x === 0 && z === 0 ? 0.08 : 0), z, 12);
      torus(head, 0.252, 0.035, M(opt.band || 0xe03131), 0, 0.24, -0.02, Math.PI / 2);
    } else if (opt.capColor) {
      ball(head, 0.345, M(opt.capColor), 0, 0.09, -0.03, 16).scale.set(1, 0.68, 1);
      rbox(head, 0.36, 0.09, 0.26, 0.12, M(opt.capColor), 0, 0.14, 0.31);
    } else {
      const hair = M(opt.hair);
      ball(head, 0.35, hair, 0, 0.09, -0.06, 14).scale.set(1.02, 0.82, 1);
      if (opt.style === 1) for (const s of [-1, 1]) ball(head, 0.16, hair, s * 0.29, -0.05, -0.1, 10);
      if (opt.style === 2) ball(head, 0.17, hair, 0, 0.38, -0.12, 10);
    }
    if (opt.apron) {
      rbox(body, 0.52, 0.62, 0.08, 0.03, M(opt.apron), 0, 0.86, 0.34);
      box(body, 0.07, 0.34, 0.05, M(opt.apron), -0.2, 1.3, 0.33, 0, 0, -0.18); box(body, 0.07, 0.34, 0.05, M(opt.apron), 0.2, 1.3, 0.33, 0, 0, 0.18);
      for (const y of [1.05, 0.88]) ball(body, 0.035, M(0xffffff), 0, y, 0.39, 8);
    }
    torus(body, 0.2, 0.05, M(opt.scarf || opt.shirt), 0, 1.4, 0.02, Math.PI / 2);
    g.userData = { body, legs, arms, head, mouth, brows };
    return g;
  }
  // Chef outfits: unlocked by daily gifts, achievements and franchise stars.
  const OUTFITS = {
    classic: { shirt: 0xfdfdfd, apron: 0xe03131, toque: true, pants: 0x2b3350, scarf: 0xe03131 },
    basil: { shirt: 0xfdfdfd, apron: 0x2f9e44, toque: true, band: 0x2f9e44, pants: 0x2b3350, scarf: 0x2f9e44 },
    sunny: { shirt: 0xffe066, apron: 0xf76707, toque: true, band: 0xf76707, pants: 0x5c3d2e, scarf: 0xf76707 },
    surfer: { shirt: 0x22b8cf, apron: 0xfdfdfd, capColor: 0x1098ad, pants: 0xf59f00, scarf: 0xfdfdfd, glasses: 0x212529 },
    neon: { shirt: 0x212529, apron: 0xff6ec7, toque: true, band: 0x9775fa, pants: 0x1a1a22, scarf: 0x9775fa, glasses: 0x9775fa },
    tomato: { shirt: 0xe03131, apron: 0xfdfdfd, capColor: 0xe03131, pants: 0x2b3350, scarf: 0x2f9e44 },
    ninja: { shirt: 0x1a1a22, apron: 0x343a40, capColor: 0x1a1a22, pants: 0x1a1a22, scarf: 0xe03131, glasses: 0xe03131 },
    royal: { shirt: 0x7048e8, apron: 0xfcc419, toque: true, band: 0xfcc419, pants: 0x3b1f8a, scarf: 0xfcc419, crown: true },
    captain: { shirt: 0x1c3d6e, apron: 0xfdfdfd, capColor: 0x1c3d6e, pants: 0x1c3d6e, scarf: 0xfcc419 },
    skier: { shirt: 0xe03131, apron: 0xfdfdfd, capColor: 0x74c0fc, pants: 0x343a40, scarf: 0xfdfdfd, glasses: 0xf59f00 },
    sensei: { shirt: 0xfdfdfd, apron: 0xe03131, toque: true, band: 0xe03131, pants: 0x212529, scarf: 0xffa8c5 },
    champion: { shirt: 0x1c7ed6, apron: 0xfcc419, toque: true, band: 0xfcc419, pants: 0x212529, scarf: 0xfcc419, crown: true },
    festival: { shirt: 0xff6ec7, apron: 0xffd43b, toque: true, band: 0x22b8cf, pants: 0x7048e8, scarf: 0x40c057, glasses: 0xff6ec7 },
    party: { shirt: 0x212529, apron: 0xfcc419, toque: true, band: 0xfcc419, pants: 0x212529, scarf: 0xfcc419, glasses: 0xfcc419 },
    sweet: { shirt: 0xffc9e3, apron: 0xe64980, toque: true, band: 0xe64980, pants: 0x862e9c, scarf: 0xe64980 },
    holi: { shirt: 0xfdfdfd, apron: 0x40c057, capColor: 0xf783ac, pants: 0x4dabf7, scarf: 0xfcc419, glasses: 0x9775fa },
    gardener: { shirt: 0x8ce99a, apron: 0x2b8a3e, capColor: 0x2b8a3e, pants: 0x5c3d2e, scarf: 0xffd43b },
    mango: { shirt: 0xffd43b, apron: 0xff922b, toque: true, band: 0x40c057, pants: 0x5c3d2e, scarf: 0x40c057 },
    raincoat: { shirt: 0xfcc419, apron: 0xfab005, capColor: 0xfcc419, pants: 0x1c3d6e, scarf: 0x1c7ed6 },
    lifeguard: { shirt: 0xe03131, apron: 0xfdfdfd, capColor: 0xe03131, pants: 0xfcc419, scarf: 0xfdfdfd, glasses: 0x212529 },
    kite: { shirt: 0xfdfdfd, apron: 0xff922b, toque: true, band: 0x2f9e44, pants: 0x2f9e44, scarf: 0xff922b },
    harvest: { shirt: 0xd9480f, apron: 0x8a5a2b, capColor: 0xd9a520, pants: 0x1c3d6e, scarf: 0xd9a520 },
    spooky: { shirt: 0x5f3dc4, apron: 0xff922b, toque: true, band: 0x212529, pants: 0x212529, scarf: 0xff922b, glasses: 0x40c057 },
    diwali: { shirt: 0xa61e4d, apron: 0xfcc419, toque: true, band: 0xfcc419, pants: 0xfdfdfd, scarf: 0xfcc419 },
    santa: { shirt: 0xe03131, apron: 0xfdfdfd, capColor: 0xe03131, pants: 0xe03131, scarf: 0xfdfdfd },
    legend: { shirt: 0xfcc419, apron: 0xfdfdfd, toque: true, band: 0xfcc419, pants: 0x5c3d2e, scarf: 0xe03131, crown: true, glasses: 0x212529 },
  };
  const chef = (outfit = 'classic') => person({ skin: SKIN[0], ...(OUTFITS[outfit] || OUTFITS.classic) });
  const vip = look => person({ skin: SKIN[look % 4], shirt: 0x5f3dc4, pants: 0x212529, hair: HAIR[(look >> 3) % 5], style: look % 3, crown: true, glasses: 0x212529, scarf: 0xfcc419 });
  const staff = (role, n) => person(role === 'baker' ? { skin: SKIN[2], shirt: 0xfdfdfd, apron: 0x2b8a3e, toque: true, band: 0x2b8a3e, scarf: 0x2b8a3e }
    : role === 'cashier' ? { skin: SKIN[1], shirt: 0x7048e8, apron: 0xffd43b, capColor: 0x7048e8 }
    : role === 'waiter' ? { skin: SKIN[3], shirt: 0x212529, apron: 0xf8f9fa, hair: HAIR[0], scarf: 0xe03131 }
    : { skin: SKIN[n % 4], shirt: 0x74b816, apron: 0x8a5a2b, capColor: 0xf08c00, pants: 0x1864ab });
  const REG_LOOK = {
    rosa: { skin: SKIN[0], shirt: 0x7048e8, apron: 0xfdfdfd, pants: 0x343a40, hair: 0xdee2e6, style: 2, glasses: 0x868e96, scarf: 0xe03131 },
    kai: { skin: SKIN[2], shirt: 0xff922b, pants: 0x1098ad, hair: 0xd9a441, style: 1, scarf: 0x22b8cf, glasses: 0x212529 },
    lumi: { skin: SKIN[1], shirt: 0x9775fa, pants: 0x212529, hair: 0xff6ec7, style: 0, glasses: 0x40c057, scarf: 0xff6ec7 },
    bo: { skin: SKIN[3], shirt: 0x1c3d6e, pants: 0x1c3d6e, capColor: 0xfdfdfd, scarf: 0xfcc419 },
    yuki: { skin: SKIN[0], shirt: 0xf783ac, apron: 0xfdfdfd, pants: 0x343a40, hair: 0x1a1410, style: 2, scarf: 0xe03131 },
    hiro: { skin: SKIN[1], shirt: 0x1c3d6e, pants: 0x343a40, hair: 0x1a1410, style: 0, glasses: 0x212529, scarf: 0xfdfdfd },
    tony: { skin: SKIN[1], shirt: 0xfcc419, pants: 0x343a40, capColor: 0x212529, scarf: 0x212529 },
    mia: { skin: SKIN[1], shirt: 0xe03131, pants: 0xe03131, hair: 0x2b1b12, style: 2, glasses: 0x212529, scarf: 0xfdfdfd },
    zed: { skin: SKIN[3], shirt: 0x40c057, pants: 0x1864ab, capColor: 0xff6ec7, scarf: 0x212529 },
    marina: { skin: SKIN[2], shirt: 0x1098ad, apron: 0xfdfdfd, pants: 0x343a40, hair: 0x6b3f20, style: 1, scarf: 0xfcc419 },
    olaf: { skin: SKIN[0], shirt: 0x1c7ed6, pants: 0x343a40, capColor: 0xe03131, glasses: 0xf59f00, scarf: 0xfdfdfd },
    heidi: { skin: SKIN[0], shirt: 0xe03131, apron: 0xfdfdfd, pants: 0x2b8a3e, hair: 0xfcc419, style: 1, scarf: 0x2b8a3e },
  };
  const regular = who => person(REG_LOOK[who] || REG_LOOK.rosa);
  const foodie = look => person({ skin: SKIN[look % 4], shirt: 0x212529, pants: 0x495057, hair: HAIR[(look >> 3) % 5], style: look % 3, beret: 0xc92a2a, scarf: 0xfdfdfd });
  // the food critic: black beret, round glasses, a notebook
  const critic = look => { const g = person({ skin: SKIN[look % 4], shirt: 0x343a40, pants: 0x212529, hair: HAIR[(look >> 3) % 5], style: look % 3, beret: 0x212529, glasses: 0xfcc419, scarf: 0xe03131 }); const pad = new T.Group(); rbox(pad, 0.32, 0.42, 0.06, 0.03, M(0xfff3bf), 0, 0, 0); box(pad, 0.33, 0.06, 0.07, M(0xe03131), 0, 0.2, 0); pad.position.set(0.5, 0.95, 0.22); pad.rotation.x = -0.5; g.add(pad); return g; };
  // Big Crust's duel judge: purple jacket and cap
  const judge = look => person({ skin: SKIN[look % 4], shirt: 0x7048e8, pants: 0x343a40, hair: HAIR[(look >> 3) % 5], style: look % 3, capColor: 0xfcc419, scarf: 0xfcc419 });
  // Big Crust: the rival pizzeria next door, with a spinning pizza on the roof
  function rivalShop() {
    const g = new T.Group(), purple = M(0x7048e8), dark = M(0x5f3dc4), yel = M(0xfcc419);
    rbox(g, 6, 4.2, 5, 0.2, purple, 0, 2.1, 0); rbox(g, 6.3, 0.35, 5.3, 0.12, dark, 0, 4.3, 0);
    rbox(g, 1.5, 2.4, 0.12, 0.06, M(0x3b2a1e), 0, 1.2, 2.52);
    for (const x of [-1.9, 1.9]) { const w = box(g, 1.3, 1.2, 0.08, glow(0xffe8a3), x, 1.9, 2.52); w.castShadow = false; box(g, 1.45, 0.12, 0.12, yel, x, 1.25, 2.56); }
    awning(g, 6, 3.1, 2.55, 0x7048e8, 0xfdfdfd);
    const tex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#e0a24f'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.fillStyle = '#d9361e'; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 52px sans-serif'; x.textAlign = 'center'; x.fillText('BIG', 128, 118); x.fillText('CRUST', 128, 170); });
    const sign = new T.Group(); sign.position.set(0, 6.1, 0); g.add(sign);
    for (const s of [1, -1]) { const d = new T.Mesh(new T.CircleGeometry(1.5, 28), new T.MeshLambertMaterial({ map: tex })); d.position.z = s * 0.06; if (s < 0) d.rotation.y = Math.PI; sign.add(d); }
    cyl(g, 0.08, 0.08, 1.4, 6, M(0x343a40), 0, 4.9, 0);
    const closed = new T.Group(); closed.visible = false; g.add(closed);
    for (const r of [0.6, -0.6]) box(closed, 2.2, 0.3, 0.1, M(0xb07a45), 0, 1.3, 2.62, 0, 0, r);
    g.userData = { sign, closed };
    return g;
  }
  function diya() { const g = new T.Group(); const b = cyl(g, 0.22, 0.12, 0.14, 10, M(0xc2552b), 0, 0.07, 0); b.castShadow = false; const f = cone(g, 0.06, 0.2, 8, glow(0xffd43b), 0, 0.26, 0); f.castShadow = false; return g; }
  function pumpkin() { const g = new T.Group(); const p = ball(g, 0.45, M(0xff922b), 0, 0.4, 0, 12); p.scale.y = 0.75; cyl(g, 0.05, 0.06, 0.2, 6, M(0x2b8a3e), 0, 0.78, 0); for (const s of [-1, 1]) box(g, 0.1, 0.1, 0.02, glow(0xffe066), s * 0.14, 0.48, 0.44); return g; }
  function giftBox(c) { const g = new T.Group(); rbox(g, 0.7, 0.55, 0.7, 0.05, M(c), 0, 0.28, 0); box(g, 0.72, 0.57, 0.12, M(0xfcc419), 0, 0.28, 0); box(g, 0.12, 0.57, 0.72, M(0xfcc419), 0, 0.28, 0); return g; }
  function paperLantern(c) { const g = new T.Group(); const b = ball(g, 0.35, glow(c), 0, 0, 0, 12); b.scale.y = 1.25; b.castShadow = false; cyl(g, 0.2, 0.2, 0.08, 10, M(0x343a40), 0, 0.44, 0); cyl(g, 0.2, 0.2, 0.08, 10, M(0x343a40), 0, -0.44, 0); return g; }
  function kiteToy(c) { const g = new T.Group(); const d = box(g, 0.8, 0.8, 0.03, M(c), 0, 0, 0, 0, 0, Math.PI / 4); d.castShadow = false; box(g, 0.03, 1.2, 0.03, M(0x343a40), 0, -0.9, 0); return g; }
  const surfboard = () => { const g = new T.Group(); const b = rbox(g, 0.5, 0.08, 1.9, 0.22, M(0xffd43b), 0, 0, 0); b.castShadow = true; box(g, 0.52, 0.09, 0.12, M(0xe03131), 0, 0, 0.3); return g; };
  const customer = look => person({ skin: SKIN[look % 4], shirt: SHIRTS[(look >> 2) % 8], pants: [0x34405c, 0x495057, 0x5f3dc4, 0x7c4a2d][(look >> 5) % 4], hair: HAIR[(look >> 3) % 5], style: look % 3, capColor: look % 7 === 0 ? SHIRTS[(look >> 4) % 8] : 0 });

  // ---------- Food ----------
  const doughMat = () => M(0xf6dfae);
  function pizzaDisc(type, r) {
    const g = new T.Group();
    cyl(g, r, r, 0.07, 20, M(0xe0a24f), 0, 0, 0); torus(g, r * 0.92, r * 0.1, M(0xd68f3c), 0, 0.035, 0, Math.PI / 2);
    cyl(g, r * 0.84, r * 0.84, 0.03, 20, M(type === 'cheesy' || type === 'hawaii' ? 0xffc933 : type === 'spicy' ? 0xb02a14 : type === 'royale' ? 0xfff0c8 : type === 'seafood' ? 0xe8590c : type === 'teriyaki' ? 0x8a4b1f : 0xd9361e), 0, 0.045, 0);
    const spots = [[0, 0], [0.45, 0.12], [-0.4, 0.28], [-0.18, -0.46], [0.32, -0.38], [0.1, 0.48], [-0.52, -0.1]];
    spots.forEach(([x, z], i) => {
      if (type === 'teriyaki') { if (i % 2) { const c2 = rbox(g, r * 0.2, 0.05, r * 0.15, 0.02, M(0xa0522d), x * r, 0.075, z * r); c2.rotation.y = i; } else ball(g, r * 0.06, M(0xffd43b), x * r, 0.07, z * r, 6); if (i % 3 === 0) box(g, r * 0.3, 0.015, r * 0.04, M(0x1b3a1b), (x - 0.1) * r, 0.09, (z + 0.1) * r, 0, i, 0); }
      else if (type === 'seafood') { if (i % 2) { const f = cap(g, r * 0.07, r * 0.16, M(0xffa8a8), x * r, 0.075, z * r, Math.PI / 2, i, 0); f.scale.y = 0.8; } else ball(g, r * 0.07, M(0x343a40), x * r, 0.07, z * r, 8); }
      else if (type === 'royale') { cyl(g, r * 0.13, r * 0.13, 0.025, 10, M(i % 2 ? 0x5c3d2e : 0xfff3d0), x * r, 0.066, z * r); if (i % 3 === 0) box(g, r * 0.2, 0.02, r * 0.05, M(0x2f9e44), x * r, 0.08, z * r, 0, i, 0); }
      else if (type === 'hawaii') { if (i % 2) box(g, r * 0.16, 0.04, r * 0.16, M(0xffe066), x * r, 0.07, z * r, 0, i, 0); else cyl(g, r * 0.15, r * 0.15, 0.03, 10, M(0xf783ac), x * r, 0.066, z * r); }
      else if (type === 'spicy') { cyl(g, r * 0.15, r * 0.15, 0.03, 12, M(0x9a1b1b), x * r, 0.066, z * r); if (i % 2) box(g, r * 0.22, 0.03, r * 0.06, M(i % 3 ? 0x2f9e44 : 0xff6b00), (x + 0.12) * r, 0.085, (z - 0.12) * r, 0, i, 0); }
      else if (type === 'veggie') { const m = cyl(g, r * 0.14, r * 0.14, 0.035, 10, M(i % 2 ? 0xcdb08a : 0x2f9e44), x * r, 0.068, z * r); m.scale.z = i % 2 ? 0.75 : 1; }
      else if (type === 'cheesy') cyl(g, r * (0.1 + (i % 3) * 0.03), r * 0.12, 0.035, 10, M(i % 2 ? 0xffe680 : 0xf59f00), x * r, 0.066, z * r);
      else if (i % 2) box(g, r * 0.2, 0.025, r * 0.12, M(0x2f9e44), x * r, 0.07, z * r, 0, i, 0); else cyl(g, r * 0.17, r * 0.17, 0.03, 12, M(0xfff3d0), x * r, 0.065, z * r);
    });
    return g;
  }
  // The small versions that get carried and stacked; `h` is how much height each adds to a stack.
  function item(type) {
    const g = new T.Group();
    if (type === 'wheat') {
      for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.07; cyl(g, 0.018, 0.018, 0.5, 5, M(0xd9a520), x, 0.08, (i % 2) * 0.07 - 0.03, Math.PI / 2, 0, 0); cap(g, 0.045, 0.11, M(0xffd43b), x, 0.08, 0.3 + (i % 2) * 0.04, Math.PI / 2, 0, 0); }
      box(g, 0.52, 0.07, 0.08, M(0x9c5b22), 0, 0.09, -0.06); g.userData.h = 0.17;
    } else if (type === 'tomato') {
      for (const [x, z] of [[-0.15, 0], [0.15, 0.02]]) { ball(g, 0.15, M(0xf03e3e), x, 0.13, z, 12).scale.y = 0.88; for (let i = 0; i < 4; i++) box(g, 0.13, 0.02, 0.04, M(0x2f9e44), x, 0.27, z, 0, i * Math.PI / 4, 0); }
      g.userData.h = 0.25;
    } else if (type === 'dough') { ball(g, 0.24, doughMat(), 0, 0.12, 0, 14).scale.set(1.15, 0.58, 1.1); ball(g, 0.08, M(0xfff0cc), -0.08, 0.2, 0.06, 8).scale.y = 0.35; g.userData.h = 0.23; }
    else if (type === 'milk') { cyl(g, 0.13, 0.13, 0.28, 14, M(0xf8f9fa), 0, 0.16, 0); cyl(g, 0.07, 0.12, 0.1, 14, M(0xf8f9fa), 0, 0.35, 0); cyl(g, 0.078, 0.078, 0.05, 14, M(0x228be6), 0, 0.42, 0); cyl(g, 0.134, 0.134, 0.09, 14, M(0x74c0fc), 0, 0.15, 0); g.userData.h = 0.42; }
    else if (type === 'cheese') {
      const geo = G('wedge', () => { const s = new T.Shape(); s.moveTo(-0.28, -0.2); s.lineTo(0.3, 0); s.lineTo(-0.28, 0.2); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }); e.rotateX(-Math.PI / 2); return e; });
      add(g, geo, M(0xffd43b), 0, 0.01, 0); for (const [x, z] of [[-0.14, -0.04], [0.02, 0.03], [-0.17, 0.08]]) cyl(g, 0.04, 0.04, 0.012, 10, M(0xf08c00), x, 0.214, z); g.userData.h = 0.22;
    } else if (type === 'mushroom') {
      for (const [x, z, s] of [[-0.14, 0, 1], [0.15, 0.03, 0.85]]) { cyl(g, 0.065 * s, 0.085 * s, 0.17 * s, 10, M(0xfff0d6), x, 0.085 * s, z); const cp = ball(g, 0.16 * s, M(0xa05a2c), x, 0.19 * s, z, 12); cp.scale.y = 0.62; ball(g, 0.035 * s, M(0xf4dcc0), x + 0.07 * s, 0.27 * s, z + 0.04, 6).scale.y = 0.3; }
      g.userData.h = 0.27;
    } else if (type === 'pineapple') {
      const b = ball(g, 0.15, M(0xe8a317), 0, 0.17, 0, 10); b.scale.set(1, 1.25, 1);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; cone(g, 0.045, 0.24, 4, M(i % 2 ? 0x2f9e44 : 0x40c057), Math.sin(a) * 0.04, 0.44, Math.cos(a) * 0.04, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35); }
      g.userData.h = 0.5;
    } else if (type === 'chili') {
      for (const [x, ry] of [[-0.09, 0.3], [0.09, -0.25]]) { cap(g, 0.06, 0.26, M(0xe8300c), x, 0.07, 0, Math.PI / 2, ry, 0); cyl(g, 0.02, 0.025, 0.1, 6, M(0x2f9e44), x - Math.sin(ry) * 0.2, 0.08, -0.2, Math.PI / 2, ry, 0); }
      g.userData.h = 0.15;
    } else if (type === 'corn') {
      const cob = cap(g, 0.09, 0.28, M(0xffd43b), 0, 0.1, 0, 0, 0, Math.PI / 2); for (const sgn of [-1, 1]) { const l = cone(g, 0.08, 0.36, 4, M(0x82c91e), -0.08, 0.12, sgn * 0.06, 0, 0, Math.PI / 2 + sgn * 0.3); l.scale.z = 0.4; } g.userData.h = 0.22;
    } else if (type === 'chicken') {
      const m2 = ball(g, 0.15, M(0xc9773a), 0.05, 0.13, 0, 10); m2.scale.set(1.3, 0.9, 1); cyl(g, 0.035, 0.035, 0.2, 6, M(0xfff3d0), -0.18, 0.12, 0, 0, 0, Math.PI / 2); ball(g, 0.05, M(0xfff3d0), -0.29, 0.12, 0, 6); g.userData.h = 0.26;
    } else if (type === 'ham') {
      const h = cap(g, 0.15, 0.22, M(0xf783ac), 0, 0.16, 0, 0, 0, Math.PI / 2); h.scale.z = 0.85; cyl(g, 0.04, 0.05, 0.18, 6, M(0xfff3d0), 0.3, 0.16, 0, 0, 0, Math.PI / 2); g.userData.h = 0.3;
    } else if (type === 'sauce') {
      cyl(g, 0.12, 0.12, 0.3, 12, M(0xc92a2a), 0, 0.15, 0); cyl(g, 0.05, 0.1, 0.1, 12, M(0xc92a2a), 0, 0.35, 0); cyl(g, 0.055, 0.055, 0.07, 10, M(0x2f9e44), 0, 0.43, 0); cyl(g, 0.125, 0.125, 0.12, 12, M(0xfff3d0), 0, 0.16, 0); g.userData.h = 0.45;
    } else if (type === 'olive') {
      cyl(g, 0.24, 0.16, 0.12, 14, M(0xdee2e6), 0, 0.06, 0); for (let i = 0; i < 7; i++) { const a = i * 0.9; ball(g, 0.07, M(i % 2 ? 0x5c940d : 0x2b3a12), Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12, 8).scale.z = 1.3; } g.userData.h = 0.22;
    } else if (type === 'fish') {
      const b = ball(g, 0.16, M(0x74c0fc), 0, 0.12, 0, 12); b.scale.set(1.9, 0.75, 0.7); cone(g, 0.12, 0.2, 4, M(0x4dabf7), -0.38, 0.12, 0, 0, 0, Math.PI / 2); ball(g, 0.03, M(0x212529), 0.22, 0.17, 0.08, 6); g.userData.h = 0.22;
    } else if (type === 'truffle') {
      for (const [x, z, s] of [[-0.1, 0, 1], [0.12, 0.05, 0.8]]) { const t = ball(g, 0.13 * s, M(0x3d2a1e), x, 0.11 * s, z, 9); t.scale.y = 0.85; } g.userData.h = 0.22;
    } else if (type === 'fondue') {
      cyl(g, 0.2, 0.15, 0.22, 14, M(0x495057), 0, 0.11, 0); cyl(g, 0.18, 0.18, 0.04, 14, M(0xffe066), 0, 0.22, 0); g.userData.h = 0.26;
    } else { // a pizza on its board
      box(g, 0.68, 0.045, 0.68, M(0xc99a5b), 0, 0.025, 0); const p = pizzaDisc(type, 0.31); p.position.y = 0.085; g.add(p); g.userData.h = 0.17;
    }
    return g;
  }

  // ---------- Farms ----------
  function soil(w, d, color = 0x8a5a34) {
    const g = new T.Group();
    rbox(g, w + 0.3, 0.16, d + 0.3, 0.45, M(0x6e4426), 0, 0.06, 0); rbox(g, w, 0.16, d, 0.35, M(color), 0, 0.1, 0);
    for (let x = -w / 2 + 0.55; x < w / 2 - 0.2; x += 0.9) box(g, 0.14, 0.05, d - 0.35, M(0x75492a), x, 0.19, 0);
    return g;
  }
  function plant(kind) { // `fruit` is the part that regrows
    const g = new T.Group(), fruit = new T.Group();
    if (kind === 'wheat') {
      for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = 0.08 + (i % 5) * 0.075; const stalk = new T.Group(); stalk.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); stalk.rotation.set(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12); fruit.add(stalk); cyl(stalk, 0.022, 0.026, 0.7, 5, M(0xcf9f1f), 0, 0.35, 0); cap(stalk, 0.052, 0.16, M(i % 3 ? 0xffd43b : 0xfcc419), 0, 0.77, 0); }
      for (let i = 0; i < 4; i++) box(g, 0.3, 0.04, 0.07, M(0x9a7b1a), Math.cos(i * 1.6) * 0.2, 0.05, Math.sin(i * 1.6) * 0.2, 0, i, 0);
    } else if (kind === 'tomato') {
      cyl(g, 0.03, 0.03, 0.9, 6, M(0xa07040), 0, 0.45, 0);
      for (let i = 0; i < 7; i++) { const a = i * 2.1; ball(g, 0.2, M(i % 2 ? 0x37b24d : 0x2b8a3e), Math.cos(a) * 0.2, 0.22 + i * 0.09, Math.sin(a) * 0.2, 8).scale.y = 0.65; }
      for (let i = 0; i < 6; i++) { const a = i * 2.39996; ball(fruit, 0.14, M(0xf03e3e), Math.cos(a) * 0.34, 0.3 + (i % 3) * 0.22, Math.sin(a) * 0.34, 10); }
    } else if (kind === 'corn') {
      cyl(g, 0.05, 0.07, 1.4, 6, M(0x5c940d), 0, 0.7, 0);
      for (let i = 0; i < 4; i++) { const l = cone(g, 0.08, 0.7, 4, M(i % 2 ? 0x82c91e : 0x66a80f), Math.cos(i * 1.6) * 0.18, 0.55 + i * 0.22, Math.sin(i * 1.6) * 0.18, Math.cos(i * 1.6) * 1.1, 0, -Math.sin(i * 1.6) * 1.1); l.scale.z = 0.35; }
      cone(g, 0.06, 0.3, 5, M(0xe8d39a), 0, 1.5, 0);
      for (const [a, y] of [[0.5, 0.75], [3.3, 0.95]]) { const c2 = cap(fruit, 0.08, 0.24, M(0xffd43b), Math.cos(a) * 0.14, y, Math.sin(a) * 0.14, 0.4, a, 0); c2.rotation.z = 0.35; }
    } else if (kind === 'olive') {
      cyl(g, 0.08, 0.11, 0.9, 7, M(0x8a6b4e), 0, 0.45, 0);
      for (let i = 0; i < 5; i++) { const a = i * 1.3; ball(g, 0.3, M(i % 2 ? 0x82a35c : 0x6a8a48), Math.cos(a) * 0.22, 0.95 + (i % 2) * 0.15, Math.sin(a) * 0.22, 8).scale.y = 0.7; }
      for (let i = 0; i < 7; i++) { const a = i * 2.39996; ball(fruit, 0.07, M(i % 2 ? 0x5c940d : 0x2b3a12), Math.cos(a) * 0.42, 0.8 + (i % 3) * 0.12, Math.sin(a) * 0.42, 6); }
    } else if (kind === 'truffle') {
      cyl(g, 0.22, 0.28, 0.32, 9, M(0x6b4a2e), 0, 0.16, 0); cyl(g, 0.23, 0.23, 0.02, 9, M(0xc9a37a), 0, 0.33, 0);
      for (let i = 0; i < 4; i++) { const a = i * 1.7; ball(g, 0.1, M(0x37b24d), Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3, 6).scale.y = 0.5; }
      for (const [x, z] of [[0.35, 0.1], [-0.3, 0.22], [0.05, -0.36]]) { const tr = ball(fruit, 0.11, M(0x3d2a1e), x, 0.08, z, 8); tr.scale.y = 0.75; }
    } else if (kind === 'fish') {
      const water = cyl(g, 0.42, 0.42, 0.06, 14, M(0x339af0), 0, 0.2, 0); water.receiveShadow = true; torus(g, 0.42, 0.05, M(0x8a6b4e), 0, 0.22, 0, Math.PI / 2);
      for (const [x, z, r] of [[0.12, 0.05, 0.4], [-0.14, -0.1, -0.8]]) { const f = ball(fruit, 0.09, M(0xffa94d), x, 0.25, z, 8); f.scale.set(1.8, 0.6, 0.7); f.rotation.y = r; }
    } else if (kind === 'pineapple') {
      for (let i = 0; i < 9; i++) { const a = i * 0.7; cone(g, 0.07, 0.55, 4, M(i % 2 ? 0x2b8a3e : 0x40c057), Math.sin(a) * 0.18, 0.22, Math.cos(a) * 0.18, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7); }
      const f = ball(fruit, 0.19, M(0xe8a317), 0, 0.42, 0, 10); f.scale.set(1, 1.3, 1);
      for (let i = 0; i < 5; i++) { const a = i * 1.26; cone(fruit, 0.05, 0.26, 4, M(0x37b24d), Math.sin(a) * 0.05, 0.76, Math.cos(a) * 0.05, Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); }
    } else if (kind === 'chili') {
      cyl(g, 0.03, 0.03, 0.5, 6, M(0x2b8a3e), 0, 0.25, 0);
      for (let i = 0; i < 6; i++) { const a = i * 2.1; ball(g, 0.2, M(i % 2 ? 0x37b24d : 0x2b8a3e), Math.cos(a) * 0.16, 0.3 + i * 0.07, Math.sin(a) * 0.16, 8).scale.y = 0.6; }
      for (let i = 0; i < 5; i++) { const a = i * 2.39996; cap(fruit, 0.05, 0.16, M(i % 2 ? 0xe8300c : 0xf03e3e), Math.cos(a) * 0.3, 0.32 + (i % 3) * 0.16, Math.sin(a) * 0.3, 0.3, 0, 0.2); }
    } else {
      cyl(g, 0.42, 0.46, 0.2, 12, M(0x5c3a20), 0, 0.1, 0);
      for (const [x, z, s] of [[0, 0, 1.35], [0.3, 0.16, 0.95], [-0.28, 0.12, 0.8], [0.02, -0.3, 0.9], [-0.2, -0.14, 0.6]]) { cyl(fruit, 0.06 * s, 0.08 * s, 0.32 * s, 9, M(0xfff0d6), x, 0.2 + 0.16 * s, z); const c = ball(fruit, 0.19 * s, M(0xb0602e), x, 0.2 + 0.34 * s, z, 12); c.scale.y = 0.62; ball(fruit, 0.04 * s, M(0xf4dcc0), x + 0.09 * s, 0.2 + 0.43 * s, z + 0.05, 6); }
    }
    g.add(fruit); g.userData.fruit = fruit; return g;
  }
  function fence(len) {
    const g = new T.Group();
    for (let x = -len / 2; x <= len / 2 + 0.01; x += len / Math.max(1, Math.round(len / 1.1))) { cyl(g, 0.08, 0.09, 0.75, 7, M(0xe8b06a), x, 0.37, 0); ball(g, 0.1, M(0xf2c283), x, 0.77, 0, 8); }
    for (const y of [0.3, 0.55]) box(g, len, 0.09, 0.07, M(0xd99a52), 0, y, 0);
    return g;
  }
  function cow() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    cap(body, 0.52, 0.72, M(0xfdfdfd), 0, 0.92, 0, 0, 0, Math.PI / 2);
    for (const [x, y, z, s] of [[-0.35, 1.28, 0.2, 0.24], [0.2, 1.08, 0.45, 0.2], [0.35, 1.36, -0.16, 0.22], [-0.1, 0.8, -0.47, 0.19]]) ball(body, s, M(0x2b2b30), x, y, z, 10).scale.set(1, 0.5, 0.75);
    for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.3]) { cyl(body, 0.12, 0.11, 0.55, 8, M(0xf4f4f4), x, 0.28, z); cyl(body, 0.125, 0.125, 0.13, 8, M(0x3a2a20), x, 0.06, z); }
    const head = new T.Group(); head.position.set(1.05, 1.28, 0); body.add(head);
    ball(head, 0.36, M(0xfdfdfd), 0, 0, 0, 14); rbox(head, 0.32, 0.28, 0.42, 0.12, M(0xf7a8b8), 0.28, -0.12, 0);
    for (const s of [-1, 1]) { ball(head, 0.05, M(0x1a1410), 0.29, 0.1, s * 0.17, 8); cone(head, 0.07, 0.22, 7, M(0xe8d3a8), -0.02, 0.36, s * 0.19, s * 0.4, 0, 0); ball(head, 0.13, M(0x2b2b30), -0.08, 0.1, s * 0.37, 8).scale.set(0.5, 0.65, 1); ball(head, 0.03, M(0x8a3a4a), 0.45, -0.1, s * 0.09, 6); }
    cyl(body, 0.025, 0.025, 0.55, 5, M(0xf4f4f4), -0.98, 0.95, 0, 0, 0, -0.5); ball(body, 0.09, M(0x2b2b30), -1.1, 0.68, 0, 8);
    ball(body, 0.2, M(0xf7a8b8), -0.3, 0.46, 0, 10).scale.y = 0.6;
    g.userData = { body, head }; return g;
  }

  function pig() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const pink = M(0xf7a8b8);
    const b = ball(body, 0.48, pink, 0, 0.62, 0, 14); b.scale.set(1.35, 0.95, 0.95);
    for (const x of [-0.35, 0.35]) for (const z of [-0.22, 0.22]) cyl(body, 0.09, 0.09, 0.3, 8, pink, x, 0.16, z);
    const head = new T.Group(); head.position.set(0.62, 0.72, 0); body.add(head);
    ball(head, 0.3, pink, 0, 0, 0, 12); cyl(head, 0.13, 0.13, 0.1, 12, M(0xf783ac), 0.28, -0.04, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) { ball(head, 0.04, M(0x1a1410), 0.22, 0.1, s * 0.13, 6); cone(head, 0.09, 0.16, 4, M(0xf783ac), 0, 0.28, s * 0.16, s * 0.3, 0, 0); }
    torus(body, 0.07, 0.02, M(0xf783ac), -0.66, 0.72, 0, 0, Math.PI / 2, 0);
    g.userData = { body, head }; return g;
  }
  function chicken(color = 0xfdfdfd) {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const b = ball(body, 0.26, M(color), 0, 0.38, 0, 12); b.scale.set(1.2, 1, 0.95);
    const head = new T.Group(); head.position.set(0.26, 0.62, 0); body.add(head);
    ball(head, 0.13, M(color), 0, 0, 0, 10); cone(head, 0.05, 0.1, 4, M(0xf59f00), 0.13, -0.02, 0, 0, 0, -Math.PI / 2); box(head, 0.03, 0.1, 0.06, M(0xe03131), 0, 0.12, 0);
    for (const sgn of [-1, 1]) ball(head, 0.025, M(0x1a1410), 0.08, 0.04, sgn * 0.08, 6);
    cone(body, 0.12, 0.22, 4, M(color), -0.3, 0.5, 0, 0, 0, 0.9);
    for (const z of [-0.08, 0.08]) cyl(body, 0.02, 0.02, 0.18, 4, M(0xf59f00), 0, 0.09, z);
    g.userData = { body, head }; return g;
  }
  function cherryTree() { const g = new T.Group(); cyl(g, 0.16, 0.24, 1.6, 7, M(0x5c3d2e), 0, 0.8, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05; ball(g, 0.7 + (i % 2) * 0.2, M(i % 2 ? 0xffc9de : 0xffa8c5), Math.cos(a) * 0.6, 1.9 + (i % 3) * 0.25, Math.sin(a) * 0.6, 8); } return g; }
  function torii() { const g = new T.Group(), red = M(0xe03131); for (const x of [-1.6, 1.6]) cyl(g, 0.16, 0.18, 3.2, 10, red, x, 1.6, 0); box(g, 4.4, 0.25, 0.4, M(0x212529), 0, 3.3, 0); box(g, 3.8, 0.2, 0.3, red, 0, 2.7, 0); return g; }
  function stoneLantern() { const g = new T.Group(), st = M(0xadb5bd); cyl(g, 0.3, 0.35, 0.15, 8, st, 0, 0.07, 0); cyl(g, 0.09, 0.12, 0.7, 8, st, 0, 0.5, 0); box(g, 0.5, 0.4, 0.5, st, 0, 1.05, 0); box(g, 0.26, 0.22, 0.52, glow(0xfff3bf), 0, 1.05, 0); cone(g, 0.5, 0.35, 4, st, 0, 1.42, 0, 0, Math.PI / 4, 0); return g; }
  function koiPond() { const g = new T.Group(); cyl(g, 2.2, 2.2, 0.08, 20, M(0x4dabf7), 0, 0.04, 0); torus(g, 2.2, 0.18, M(0x868e96), 0, 0.08, 0, Math.PI / 2); for (const [x, z, c] of [[0.6, 0.3, 0xff922b], [-0.7, -0.4, 0xfdfdfd], [0.1, -0.9, 0xff6b6b]]) { const f = ball(g, 0.12, M(c), x, 0.1, z, 8); f.scale.set(2, 0.6, 0.8); } for (let i = 0; i < 3; i++) cyl(g, 0.25, 0.25, 0.03, 10, M(0x40c057), -1 + i * 0.9, 0.1, 1.2 - i * 0.4); return g; }
  function sauceMaker() { // a red chili grinder that fills bottles
    const g = new T.Group();
    rbox(g, 2.4, 0.8, 1.8, 0.3, M(0x862e9c), 0, 0.4, 0); rbox(g, 2.5, 0.12, 1.9, 0.32, M(0xdee2e6), 0, 0.86, 0);
    cyl(g, 0.5, 0.3, 0.9, 16, M(0xe03131), -0.3, 1.4, -0.2); cyl(g, 0.52, 0.52, 0.1, 16, M(0x495057), -0.3, 1.88, -0.2);
    const screw = new T.Group(); screw.position.set(-0.3, 2.2, -0.2); g.add(screw); cyl(screw, 0.06, 0.06, 0.6, 8, M(0xadb5bd), 0, 0, 0); cyl(screw, 0.04, 0.04, 0.7, 8, M(0xffd43b), 0, 0.3, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) { cyl(g, 0.09, 0.09, 0.28, 10, M(0xc92a2a), 0.5 + i * 0.26, 1.06, 0.3); cyl(g, 0.04, 0.04, 0.08, 8, M(0x2f9e44), 0.5 + i * 0.26, 1.24, 0.3); }
    g.userData = { screw }; return g;
  }
  function fonduePot() { // a copper pot over a little fire
    const g = new T.Group();
    rbox(g, 2.4, 0.8, 2, 0.3, M(0x5c3d2e), 0, 0.4, 0); rbox(g, 2.5, 0.12, 2.1, 0.32, M(0xe9d8c3), 0, 0.86, 0);
    for (const a of [0, 2.1, 4.2]) cyl(g, 0.05, 0.05, 0.7, 6, M(0x343a40), Math.cos(a) * 0.45, 1.2, Math.sin(a) * 0.45 - 0.15, Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    cyl(g, 0.62, 0.45, 0.6, 18, M(0xd9480f), 0, 1.5, -0.15); cyl(g, 0.6, 0.6, 0.05, 18, M(0xffe066), 0, 1.79, -0.15);
    torus(g, 0.62, 0.05, M(0xf08c00), 0, 1.8, -0.15, Math.PI / 2);
    const fire = new T.Group(); fire.position.set(0, 0.95, -0.15); g.add(fire);
    for (let i = 0; i < 3; i++) cone(fire, 0.12, 0.35, 6, glow(i % 2 ? 0xffa94d : 0xffd43b), (i - 1) * 0.14, 0.17, 0);
    g.userData = { fire, chimney: { x: 0, y: 2, z: -0.15 } }; return g;
  }

  // ---------- Kitchen ----------
  function mixer() {
    const g = new T.Group();
    rbox(g, 2.2, 0.9, 1.8, 0.3, M(0x495a78), 0, 0.45, 0); rbox(g, 2.3, 0.12, 1.9, 0.32, M(0xdee2e6), 0, 0.96, 0);
    rbox(g, 0.62, 1.4, 0.6, 0.2, M(0xe03131), -0.72, 1.7, -0.35); rbox(g, 1.5, 0.46, 0.6, 0.22, M(0xe03131), -0.1, 2.42, -0.35);
    ball(g, 0.1, M(0xffd43b), -0.72, 1.9, -0.02, 10);
    const bowl = add(g, G('bowl', () => new T.SphereGeometry(0.62, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), M(0xced4da, { side: T.DoubleSide }), 0.22, 1.62, -0.25); torus(g, 0.62, 0.045, M(0xf1f3f5), 0.22, 1.62, -0.25, Math.PI / 2);
    const whisk = new T.Group(); whisk.position.set(0.22, 1.9, -0.25); g.add(whisk);
    cyl(whisk, 0.05, 0.05, 0.5, 8, M(0x868e96), 0, 0.14, 0); for (let i = 0; i < 3; i++) torus(whisk, 0.19, 0.022, M(0xadb5bd), 0, -0.18, 0, 0, i * Math.PI / 3, 0);
    ball(g, 0.34, M(0xf6dfae), 0.22, 1.36, -0.25, 12).scale.y = 0.55;
    g.userData = { whisk, bowl }; return g;
  }
  function press() {
    const g = new T.Group();
    rbox(g, 2.2, 0.8, 1.8, 0.3, M(0x2b8a3e), 0, 0.4, 0); rbox(g, 2.3, 0.12, 1.9, 0.32, M(0xdee2e6), 0, 0.86, 0);
    cyl(g, 0.62, 0.55, 0.8, 18, M(0xc07a3a), 0, 1.32, -0.15); for (const y of [1.05, 1.6]) torus(g, 0.61, 0.05, M(0x6c757d), 0, y, -0.15, Math.PI / 2);
    for (const s of [-1, 1]) cyl(g, 0.07, 0.07, 1.7, 8, M(0x6c757d), s * 0.82, 1.75, -0.15);
    box(g, 1.85, 0.16, 0.22, M(0x495057), 0, 2.62, -0.15);
    const screw = new T.Group(); screw.position.set(0, 2.2, -0.15); g.add(screw);
    cyl(screw, 0.09, 0.09, 1.1, 10, M(0xadb5bd), 0, 0.2, 0); cyl(screw, 0.5, 0.5, 0.12, 18, M(0x8a5a2b), 0, -0.36, 0); cyl(screw, 0.05, 0.05, 0.95, 8, M(0xe03131), 0, 0.72, 0, 0, 0, Math.PI / 2);
    g.userData = { screw }; return g;
  }
  function oven(accent) { // a wood-fired brick dome
    const g = new T.Group();
    rbox(g, 2.8, 0.85, 2.1, 0.22, M(0x8d5a42), 0, 0.42, 0); rbox(g, 2.95, 0.16, 2.25, 0.24, M(0xe9d8c3), 0, 0.92, 0);
    const brick = canvasTex(256, 128, (x) => { x.fillStyle = '#d9c2a3'; x.fillRect(0, 0, 256, 128); for (let r = 0; r < 6; r++) for (let c = -1; c < 9; c++) { x.fillStyle = ['#c0492c', '#b04027', '#cd5836', '#a83a22'][(r * 3 + c + 8) % 4]; x.fillRect(c * 32 + (r % 2) * 16 + 2, r * 21.5 + 2, 28, 18); } });
    brick.wrapS = brick.wrapT = T.RepeatWrapping; brick.repeat.set(2, 1);
    const dome = add(g, G('dome', () => new T.SphereGeometry(1.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)), new T.MeshLambertMaterial({ map: brick }), 0, 0.98, -0.18); dome.scale.set(1.12, 1.06, 0.86);
    // the mouth, facing the street
    torus(g, 0.55, 0.15, M(0x6e3320), 0, 1.02, 0.8, 0, 0, 0, Math.PI);
    const hole = add(g, G('mouth', () => new T.CircleGeometry(0.52, 20, 0, Math.PI)), glow(0x200b05), 0, 1.02, 0.79);
    const fire = new T.Group(); fire.position.set(0, 1.04, 0.8); g.add(fire);
    for (const [x, s, c] of [[-0.22, 0.8, 0xff6a00], [0, 1.15, 0xff9500], [0.22, 0.85, 0xff6a00], [0, 0.6, 0xffe066]]) { const f = cone(fire, 0.14 * s, 0.36 * s, 8, glow(c), x, 0.16 * s, 0.02 + (c === 0xffe066 ? 0.05 : 0)); f.castShadow = false; }
    cyl(g, 0.2, 0.24, 1.0, 10, M(0x6e3320), 0.62, 2.22, -0.45); cyl(g, 0.27, 0.27, 0.12, 10, M(0x4a2216), 0.62, 2.74, -0.45);
    const sign = box(g, 1.5, 0.22, 0.08, M(accent), 0, 0.5, 1.07); sign.castShadow = false;
    for (const x of [-1.1, -0.92]) cyl(g, 0.09, 0.09, 0.55, 8, M(0x7a4a26), x, 1.12, 0.62, Math.PI / 2, 0, 0.3);
    g.userData = { fire, chimney: new T.Vector3(0.62, 2.85, -0.45) }; return g;
  }
  function awning(g, w, y, z, c1, c2, depth = 0.9) {
    const n = Math.round(w / 0.55), sw = w / n;
    for (let i = 0; i < n; i++) { const m = M(i % 2 ? c2 : c1); box(g, sw, 0.07, depth, m, -w / 2 + sw * (i + 0.5), y, z, 0.28, 0, 0); cyl(g, sw / 2, sw / 2, 0.07, 12, m, -w / 2 + sw * (i + 0.5), y - 0.17, z + depth / 2 - 0.02, Math.PI / 2, 0, 0).scale.z = 0.7; }
  }
  function counter() {
    const g = new T.Group();
    rbox(g, 5.3, 1.0, 1.35, 0.16, M(0xc92a2a), 0, 0.5, 0); rbox(g, 5.5, 0.14, 1.55, 0.18, M(0xfff4e0), 0, 1.07, 0);
    for (let x = -2.2; x <= 2.3; x += 1.1) { rbox(g, 0.8, 0.55, 0.06, 0.02, M(0xffe3c2), x, 0.5, 0.7); const pz = pizzaDisc('pizza', 0.22); pz.position.set(x, 0.5, 0.75); pz.rotation.x = Math.PI / 2; g.add(pz); }
    return g;
  }
  function register() {
    const g = new T.Group();
    rbox(g, 2.5, 1.0, 1.35, 0.16, M(0x0b7285), 0, 0.5, 0); rbox(g, 2.7, 0.14, 1.55, 0.18, M(0xfff4e0), 0, 1.07, 0);
    rbox(g, 0.8, 0.28, 0.6, 0.1, M(0x343a40), -0.3, 1.28, -0.1); box(g, 0.66, 0.5, 0.08, M(0x212529), -0.3, 1.7, -0.2, -0.28, 0, 0);
    const screen = box(g, 0.56, 0.4, 0.02, glow(0x63e6be), -0.3, 1.71, -0.14, -0.28, 0, 0); screen.castShadow = false;
    for (let i = 0; i < 9; i++) box(g, 0.11, 0.04, 0.09, M(0xdee2e6), -0.48 + (i % 3) * 0.17, 1.44, -0.02 + Math.floor(i / 3) * 0.13);
    ball(g, 0.13, M(0xffd43b), 0.75, 1.24, 0.2, 12).scale.y = 0.75; cyl(g, 0.16, 0.16, 0.05, 12, M(0xb8860b), 0.75, 1.16, 0.2);
    return g;
  }
  function pallet() { const g = new T.Group(); for (const x of [-0.6, 0, 0.6]) box(g, 0.45, 0.12, 1.3, M(0xb07a45), x, 0.08, 0); return g; }
  function bill() { const g = new T.Group(); box(g, 0.52, 0.12, 0.28, M(0x51cf66), 0, 0, 0); box(g, 0.14, 0.125, 0.285, M(0xf8f9fa), 0, 0, 0); return g; }
  function table() {
    const g = new T.Group();
    cyl(g, 0.78, 0.78, 0.1, 24, M(0xfff4e0), 0, 0.92, 0); torus(g, 0.76, 0.045, M(0xc92a2a), 0, 0.93, 0, Math.PI / 2);
    cyl(g, 0.09, 0.09, 0.85, 10, M(0x495057), 0, 0.46, 0); cyl(g, 0.42, 0.46, 0.08, 16, M(0x495057), 0, 0.05, 0);
    for (const s of [-1, 1]) { const ch = new T.Group(); ch.position.x = s * 1.25; ch.rotation.y = -s * Math.PI / 2; g.add(ch); rbox(ch, 0.66, 0.1, 0.62, 0.12, M(0xe8590c), 0, 0.55, 0); rbox(ch, 0.66, 0.72, 0.1, 0.04, M(0xe8590c), 0, 0.98, -0.28); for (const x of [-0.24, 0.24]) for (const z of [-0.22, 0.22]) cyl(ch, 0.045, 0.045, 0.52, 6, M(0x7c4a2d), x, 0.26, z); }
    cyl(g, 0.06, 0.07, 0.26, 10, M(0x8ce99a, { transparent: true, opacity: 0.8 }), 0, 1.1, -0.3); ball(g, 0.08, M(0xf03e3e), 0, 1.28, -0.3, 8);
    const meal = pizzaDisc('pizza', 0.4); meal.position.y = 1.01; g.add(meal);
    const mess = new T.Group(); g.add(mess);
    for (const [x, z] of [[0.28, 0.14], [-0.3, -0.04]]) { cyl(mess, 0.27, 0.24, 0.05, 18, M(0xf1f3f5), x, 1.0, z); box(mess, 0.2, 0.05, 0.07, M(0xd68f3c), x + 0.05, 1.05, z, 0, x * 5, 0); }
    ball(mess, 0.12, M(0xffffff), 0.05, 1.05, 0.38, 6).scale.y = 0.6;
    g.userData = { meal, mess }; return g;
  }
  function deliveryHut() {
    const g = new T.Group();
    rbox(g, 2.6, 2.2, 1.9, 0.15, M(0xf08c00), -0.3, 1.1, 0); box(g, 1.5, 0.95, 0.1, M(0x2b2f3a), -0.3, 1.45, 0.98); box(g, 1.75, 0.14, 0.36, M(0xfff4e0), -0.3, 0.95, 1.06);
    awning(g, 2.9, 2.35, 1.25, 0xe8590c, 0xfff4e0);
    const board = box(g, 2.0, 0.5, 0.12, M(0x2b2f3a), -0.3, 2.9, 0.4), side = board.material, face = new T.MeshLambertMaterial({ map: canvasTex(256, 64, (x) => { x.fillStyle = '#2b2f3a'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffd43b'; x.font = '600 36px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '2px'; x.fillText('DELIVERY', 128, 34); }) });
    board.material = [side, side, side, side, face, side]; // the name on the front only
    return g;
  }
  function scooter() {
    const g = new T.Group();
    for (const x of [-0.75, 0.75]) { torus(g, 0.3, 0.12, M(0x212529), x, 0.42, 0); cyl(g, 0.14, 0.14, 0.14, 12, M(0xced4da), x, 0.42, 0, Math.PI / 2); }
    rbox(g, 1.35, 0.28, 0.46, 0.18, M(0xe03131), -0.05, 0.62, 0); rbox(g, 0.62, 0.3, 0.44, 0.16, M(0xe03131), -0.52, 0.86, 0); rbox(g, 0.66, 0.1, 0.38, 0.15, M(0x2b2b30), -0.4, 1.05, 0);
    box(g, 0.16, 0.85, 0.34, M(0xe03131), 0.6, 0.98, 0, 0, 0, 0.28); cyl(g, 0.04, 0.04, 0.72, 8, M(0xced4da), 0.48, 1.45, 0, Math.PI / 2); ball(g, 0.1, glow(0xfff3bf), 0.74, 1.3, 0, 10);
    rbox(g, 0.7, 0.6, 0.62, 0.08, M(0xffd43b), -1.05, 1.28, 0);
    const rider = person({ skin: SKIN[1], shirt: 0xe8590c, capColor: 0x212529 }); rider.position.set(-0.32, 0.6, 0); rider.rotation.y = Math.PI / 2; rider.scale.setScalar(0.8); g.add(rider);
    rider.userData.legs.forEach(l => { l.rotation.x = -1.3; }); rider.userData.arms.forEach(a => { a.rotation.x = -1.15; });
    return g;
  }
  function desk() {
    const g = new T.Group();
    rbox(g, 1.9, 0.14, 1.05, 0.12, M(0xb07a45), 0, 1.0, 0); for (const x of [-0.78, 0.78]) rbox(g, 0.18, 0.96, 0.9, 0.05, M(0x8a5a2b), x, 0.48, 0);
    box(g, 0.74, 0.5, 0.07, M(0x212529), 0.2, 1.46, -0.16, -0.12, 0, 0); box(g, 0.62, 0.38, 0.02, glow(0x74c0fc), 0.2, 1.47, -0.12, -0.12, 0, 0); box(g, 0.1, 0.18, 0.08, M(0x212529), 0.2, 1.16, -0.2);
    for (const [x, y, c] of [[-0.55, 1.14, 0xffd43b], [-0.55, 1.27, 0x69db7c], [-0.55, 1.4, 0x4dabf7]]) rbox(g, 0.42, 0.12, 0.3, 0.05, M(c), x, y, 0.05, y);
    const arrow = new T.Group(); arrow.position.set(0, 2.35, 0); g.add(arrow); cone(arrow, 0.34, 0.45, 4, M(0x40c057), 0, 0.2, 0); box(arrow, 0.24, 0.4, 0.14, M(0x40c057), 0, -0.2, 0);
    g.userData = { arrow }; return g;
  }
  function neonSign() {
    const g = new T.Group();
    for (const x of [-1.8, 1.8]) cyl(g, 0.1, 0.12, 3.2, 8, M(0x343a40), x, 1.6, 0);
    const tex = canvasTex(512, 192, (x) => { x.fillStyle = '#1b1530'; x.fillRect(0, 0, 512, 192); x.strokeStyle = '#ff6ec7'; x.lineWidth = 10; x.shadowColor = '#ff6ec7'; x.shadowBlur = 22; x.strokeRect(14, 14, 484, 164); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 70px Fredoka, sans-serif'; x.letterSpacing = '4px'; x.fillStyle = '#ffe066'; x.shadowColor = '#ffa94d'; x.fillText('SLICE STREET', 256, 80); x.font = '600 38px Fredoka, sans-serif'; x.fillStyle = '#8ce9ff'; x.shadowColor = '#3bc9db'; x.fillText('HOT PIZZA', 256, 142); });
    const face = new T.MeshBasicMaterial({ map: tex });
    add(g, new T.BoxGeometry(4.2, 1.55, 0.2), [M(0x2b2440), M(0x2b2440), M(0x2b2440), M(0x2b2440), face, M(0x2b2440)], 0, 3.1, 0);
    const slice = pizzaDisc('pizza', 0.55); slice.rotation.x = Math.PI / 2; slice.position.set(0, 4.25, 0); g.add(slice);
    g.userData = { slice }; return g;
  }

  // ---------- Scenery ----------
  function tree(color = 0x51cf66) { const g = new T.Group(); cyl(g, 0.18, 0.24, 1.2, 8, M(0x8a5a2b), 0, 0.6, 0); ball(g, 0.95, M(color), 0, 1.85, 0, 10); ball(g, 0.62, M(color), 0.55, 1.55, 0.25, 8); ball(g, 0.58, M(color), -0.5, 1.6, -0.15, 8); return g; }
  function bush(color = 0x40c057) { const g = new T.Group(); for (const [x, z, s] of [[0, 0, 0.55], [0.45, 0.1, 0.38], [-0.42, 0.05, 0.4]]) ball(g, s, M(color), x, s * 0.7, z, 8); return g; }
  function flowers(i) { const g = new T.Group(); for (let k = 0; k < 6; k++) { const x = Math.cos(k * 2.4) * 0.4, z = Math.sin(k * 2.4) * 0.4; cyl(g, 0.02, 0.02, 0.3, 4, M(0x2f9e44), x, 0.15, z); ball(g, 0.1, M([0xff6b6b, 0xffd43b, 0xffffff, 0xf783ac][(i + k) % 4]), x, 0.33, z, 7); } return g; }
  function palm() { const g = new T.Group(); let y = 0, x = 0; for (let i = 0; i < 6; i++) { cyl(g, 0.17 - i * 0.012, 0.2 - i * 0.012, 0.75, 7, M(i % 2 ? 0x9a6a3a : 0x8a5c30), x, y + 0.37, 0, 0, 0, -i * 0.05); y += 0.7; x += i * 0.04; } for (let i = 0; i < 7; i++) { const leaf = new T.Group(); leaf.position.set(x, y + 0.1, 0); leaf.rotation.y = i / 7 * Math.PI * 2; g.add(leaf); box(leaf, 1.25, 0.07, 0.48, M(i % 2 ? 0x2f9e52 : 0x3cb564), 0.62, 0, 0, 0, 0, -0.22); box(leaf, 0.95, 0.06, 0.32, M(0x2f9e52), 1.62, -0.34, 0, 0, 0, -0.55); } return g; }
  function umbrella(c) { const g = new T.Group(); cyl(g, 0.05, 0.05, 2.1, 6, M(0xf8f9fa), 0, 1.05, 0); for (let i = 0; i < 8; i++) add(g, G('um' + i, () => new T.ConeGeometry(1.25, 0.55, 2, 1, true, i * Math.PI / 4, Math.PI / 4)), M(i % 2 ? c : 0xffffff, { side: T.DoubleSide }), 0, 2.15, 0); return g; }
  function car(color) { const g = new T.Group(); rbox(g, 2.6, 0.6, 1.35, 0.35, M(color), 0, 0.62, 0); rbox(g, 1.5, 0.55, 1.22, 0.32, M(color), -0.15, 1.14, 0); box(g, 1.28, 0.34, 1.27, M(0x1c2a3a), -0.15, 1.18, 0); for (const x of [-0.85, 0.85]) for (const z of [-0.68, 0.68]) cyl(g, 0.33, 0.33, 0.24, 14, M(0x16181d), x, 0.33, z, Math.PI / 2); for (const z of [-0.42, 0.42]) box(g, 0.06, 0.16, 0.26, glow(0xfff3bf), 1.31, 0.66, z); return g; }
  function pine(snow) { const g = new T.Group(); cyl(g, 0.16, 0.22, 0.9, 7, M(0x7a4a2a), 0, 0.45, 0); for (let i = 0; i < 3; i++) { cone(g, 1.1 - i * 0.28, 1.2, 8, M(0x2b8a3e), 0, 1.2 + i * 0.7, 0); if (snow) cone(g, (1.1 - i * 0.28) * 0.55, 0.5, 8, M(0xf8f9fa), 0, 1.55 + i * 0.7, 0); } return g; }
  function mountain(h, snow = true) { const g = new T.Group(); cone(g, h * 0.8, h, 7, M(0x868e96), 0, h / 2, 0); if (snow) cone(g, h * 0.33, h * 0.42, 7, M(0xf8f9fa), 0, h * 0.8, 0); g.traverse(o => { o.castShadow = false; }); return g; }
  function boat(color) { const g = new T.Group(); rbox(g, 3.2, 0.7, 1.3, 0.4, M(color), 0, 0.35, 0); rbox(g, 2.8, 0.1, 1.0, 0.3, M(0xc99a5b), 0, 0.72, 0); cyl(g, 0.06, 0.06, 2.6, 6, M(0x8a6b4e), 0.2, 1.9, 0); const sail = add(g, new T.PlaneGeometry(1.4, 1.8), M(0xfdfdfd, { side: T.DoubleSide }), 0.95, 2.1, 0); sail.rotation.y = Math.PI / 2; return g; }
  function lighthouse() { const g = new T.Group(); for (let i = 0; i < 4; i++) cyl(g, 0.9 - i * 0.12, 1 - i * 0.12, 1.4, 12, M(i % 2 ? 0xfdfdfd : 0xe03131), 0, 0.7 + i * 1.4, 0); cyl(g, 0.6, 0.6, 0.7, 10, glow(0xfff3bf), 0, 6.1, 0); cone(g, 0.8, 0.8, 10, M(0x343a40), 0, 6.85, 0); return g; }
  function crate() { const g = new T.Group(); rbox(g, 0.9, 0.7, 0.9, 0.08, M(0xb07a45), 0, 0.35, 0); box(g, 0.95, 0.1, 0.12, M(0x8a5a2b), 0, 0.55, 0.42); return g; }
  // ---------- Decor ----------
  function planter() { const g = new T.Group(); rbox(g, 1.6, 0.5, 1, 0.12, M(0xb07a45), 0, 0.25, 0); rbox(g, 1.5, 0.08, 0.9, 0.1, M(0x5c3d2e), 0, 0.52, 0); for (let i = 0; i < 6; i++) { const x = -0.55 + (i % 3) * 0.55, z = i < 3 ? -0.2 : 0.2; cyl(g, 0.02, 0.02, 0.35, 5, M(0x2f9e44), x, 0.7, z); ball(g, 0.14, M([0xff6b6b, 0xffd43b, 0xf783ac, 0x9775fa, 0xff922b, 0x74c0fc][i]), x, 0.9, z, 8); ball(g, 0.12, M(0x40c057), x + 0.1, 0.62, z, 6).scale.y = 0.5; } return g; }
  function lightPost() { const g = new T.Group(); cyl(g, 0.06, 0.08, 2.6, 8, M(0x343a40), 0, 1.3, 0); for (let i = 0; i < 5; i++) { const a = i * 1.26; cyl(g, 0.01, 0.01, 0.6, 4, M(0x343a40), Math.cos(a) * 0.25, 2.3, Math.sin(a) * 0.25, 0, 0, Math.cos(a) * 0.5); ball(g, 0.12, glow([0xffe066, 0xff8787, 0x8ce9ff, 0xb2f2bb, 0xffc078][i]), Math.cos(a) * 0.45, 2.05, Math.sin(a) * 0.45, 8); } ball(g, 0.18, glow(0xfff3bf), 0, 2.7, 0, 10); return g; }
  function centerpiece(theme) {
    const g = new T.Group();
    if (theme === 'street') { cyl(g, 0.95, 1, 0.45, 18, M(0xced4da), 0, 0.22, 0); cyl(g, 0.82, 0.82, 0.05, 18, M(0x4dabf7), 0, 0.44, 0); cyl(g, 0.15, 0.2, 1, 10, M(0xced4da), 0, 0.9, 0); cyl(g, 0.45, 0.3, 0.2, 14, M(0xced4da), 0, 1.4, 0); ball(g, 0.18, M(0x74c0fc), 0, 1.6, 0, 10); }
    else if (theme === 'beach') { rbox(g, 0.8, 2.2, 0.6, 0.2, M(0x8a5a2b), 0, 1.1, 0); for (const [y, c] of [[1.75, 0xffd43b], [1.2, 0xe03131], [0.6, 0x22b8cf]]) { box(g, 0.6, 0.12, 0.1, M(c), 0, y, 0.31); } for (const s of [-1, 1]) ball(g, 0.09, M(0xfff3bf), s * 0.18, 1.95, 0.3, 6); }
    else if (theme === 'roof') { cyl(g, 0.05, 0.05, 2.2, 6, M(0x868e96), 0, 1.1, 0); const b = ball(g, 0.55, M(0xdee2e6, { emissive: 0x6741d9 }), 0, 2.5, 0, 10); b.userData.spin = true; g.userData.ball = b; cyl(g, 0.5, 0.6, 0.2, 12, M(0x343a40), 0, 0.1, 0); }
    else if (theme === 'harbor') { cyl(g, 0.12, 0.12, 1.8, 8, M(0x495057), 0, 1.2, 0); torus(g, 0.28, 0.07, M(0x495057), 0, 2.2, 0, 0, 0, 0); box(g, 1.2, 0.14, 0.14, M(0x495057), 0, 1.75, 0); torus(g, 0.6, 0.1, M(0x495057), 0, 0.6, 0, 0, 0, 0, Math.PI); for (const s of [-1, 1]) cone(g, 0.15, 0.3, 4, M(0x495057), s * 0.62, 0.7, 0, 0, 0, s * 0.6); cyl(g, 0.7, 0.8, 0.2, 12, M(0xa9876a), 0, 0.1, 0); }
    else if (theme === 'sakura') { const k = koiPond(); k.scale.setScalar(0.55); g.add(k); }
    else { for (const [y, r] of [[0.5, 0.6], [1.25, 0.45], [1.85, 0.32]]) ball(g, r, M(0xf8f9fa), 0, y, 0, 14); cone(g, 0.08, 0.35, 8, M(0xff922b), 0, 1.85, 0.42, Math.PI / 2, 0, 0); for (const s of [-1, 1]) ball(g, 0.04, M(0x212529), s * 0.12, 1.95, 0.28, 6); torus(g, 0.33, 0.07, M(0xe03131), 0, 1.6, 0, Math.PI / 2); }
    return g;
  }
  function hearth() { // a stone fireplace with a chimney
    const g = new T.Group();
    rbox(g, 2.4, 1.3, 1.4, 0.2, M(0x868e96), 0, 0.65, -0.1); box(g, 1.2, 0.8, 0.2, M(0x212529), 0, 0.5, 0.52);
    rbox(g, 2.6, 0.18, 1.6, 0.2, M(0x5c3d2e), 0, 1.36, -0.1); box(g, 0.7, 1.5, 0.7, M(0x868e96), 0, 2.2, -0.3);
    rbox(g, 1.8, 0.14, 0.9, 0.06, M(0x495057), 0, 0.08, 1.05);
    for (let i = 0; i < 3; i++) cyl(g, 0.08, 0.08, 0.9, 6, M(0x6b4a2e), 0, 0.22, 0.95 + (i - 1) * 0.14, 0, 0.5 * i, Math.PI / 2);
    const fire = new T.Group(); fire.position.set(0, 0.25, 1.05); g.add(fire);
    for (let i = 0; i < 5; i++) cone(fire, 0.26 - (i % 2) * 0.06, 1.0 - (i % 2) * 0.25, 6, glow([0xff6b00, 0xffd43b, 0xff922b, 0xffe066, 0xff6b00][i]), (i - 2) * 0.2, 0.5, 0.1 + (i % 2) * 0.1);
    g.userData = { fire, chimney: { x: 0, y: 3, z: -0.3 } }; return g;
  }
  function lamp(lit) { const g = new T.Group(); cyl(g, 0.07, 0.11, 3.4, 8, M(0x343a40), 0, 1.7, 0); ball(g, 0.25, glow(lit ? 0xffe8a3 : 0xfff9db), 0, 3.5, 0, 10); cone(g, 0.34, 0.2, 10, M(0x343a40), 0, 3.78, 0); return g; }
  function stringLights(len, cols = [0xffe066, 0xff8787, 0x8ce9ff, 0xb2f2bb]) { const g = new T.Group(); for (let i = 0; i <= 24; i++) { const k = i / 24, x = -len / 2 + len * k, y = -Math.sin(k * Math.PI) * 0.7; const b = ball(g, 0.11, glow(cols[i % cols.length]), x, y, 0, 8); b.castShadow = false; if (i < 24) { const x2 = -len / 2 + len * (i + 1) / 24, y2 = -Math.sin((i + 1) / 24 * Math.PI) * 0.7; box(g, Math.hypot(x2 - x, y2 - y), 0.025, 0.025, M(0x2b2440), (x + x2) / 2, (y + y2) / 2 + 0.07, 0, 0, 0, Math.atan2(y2 - y, x2 - x)).castShadow = false; } } return g; }
  function tower(h, w, base) { const g = new T.Group(); const tex = canvasTex(128, 256, (x) => { x.fillStyle = base; x.fillRect(0, 0, 128, 256); for (let r = 0; r < 10; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r * 7 + c * 13) % 5 < 2 ? '#ffd98a' : '#1d2440'; x.fillRect(11 + c * 29, 9 + r * 24.5, 18, 15); } }); const wall = new T.MeshLambertMaterial({ map: tex }), top = M(0x241f38); add(g, new T.BoxGeometry(w, h, w), [wall, wall, top, top, wall, wall], 0, h / 2, 0); return g; }

  window.MODELS = { diya, pumpkin, giftBox, paperLantern, kiteToy, critic, judge, rivalShop, M, glow, box, cyl, ball, cap, cone, torus, rbox, canvasTex, awning, person, chef, vip, foodie, surfboard, hearth, OUTFITS, chicken, cherryTree, torii, stoneLantern, koiPond, regular, planter, lightPost, centerpiece, pig, sauceMaker, fonduePot, pine, mountain, boat, lighthouse, crate, staff, customer, item, pizzaDisc, soil, plant, fence, cow, mixer, press, oven, counter, register, pallet, bill, table, deliveryHut, scooter, desk, neonSign, tree, bush, flowers, palm, umbrella, car, lamp, stringLights, tower };
})();
