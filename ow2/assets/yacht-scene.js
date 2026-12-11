// Captain Menachem's hot tub, animated live over the yacht picture.
import * as THREE from 'three';

const W0 = 1123, H0 = 986;
const scene = document.querySelector('.scene');
const rock = scene && scene.querySelector('.rock');
const img = rock && rock.querySelector('img');
const gl = rock && rock.querySelector('.gl');
const fx = rock && rock.querySelector('.fx');
if (rock) start().catch(() => {});

function cube(tex, u, v, x, y, z, w, h, d, grow = 0, mirror = false) {
  const [TW, TH] = tex;
  const x0 = -(x + w + grow), x1 = -(x - grow), y0 = -(y + h + grow), y1 = -(y - grow), z0 = z - grow, z1 = z + d + grow;
  const r = (a, b, c, e) => [a, b, c, e];
  let right = r(u, v + d, d, h), left = r(u + d + w, v + d, d, h);
  if (mirror) [right, left] = [left, right];
  const faces = [
    { rect: r(u + d, v + d, w, h), c: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]] },
    { rect: right, c: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]] },
    { rect: left, c: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]] },
    { rect: r(u + 2 * d + w, v + d, w, h), c: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]] },
    { rect: r(u + d, v, w, d), c: [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0]] },
    { rect: r(u + d + w, v, w, d), c: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]] },
  ];
  const pos = [], uv = [], idx = [];
  faces.forEach((f, i) => {
    const [fu, fv, fw, fh] = f.rect;
    let uL = fu / TW, uR = (fu + fw) / TW;
    if (mirror) [uL, uR] = [uR, uL];
    const vT = 1 - fv / TH, vB = 1 - (fv + fh) / TH;
    f.c.forEach(p => pos.push(...p));
    uv.push(uL, vT, uR, vT, uR, vB, uL, vB);
    const b = i * 4; idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function part(parent, pivot = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(-pivot[0], -pivot[1], pivot[2]);
  g.rotation.order = 'ZYX';
  g.rotation.set(-rot[0], -rot[1], rot[2]);
  parent.add(g); return g;
}
const mat = (t, o = {}) => new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, ...o });
const solid = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });

// Captain Menachem sitting on the edge, arms crossed, cigar in his mouth.
function captain(t) {
  const T = [64, 64], m = mat(t), root = new THREE.Group(), add = (p, ...a) => p.add(new THREE.Mesh(cube(T, ...a), m));
  const head = part(root, [0, 0, 0], [0.05, -0.2, 0]);
  add(head, 0, 0, -4, -10, -4, 8, 10, 8);
  add(part(head, [0, -2, 0]), 24, 0, -1, -1, -6, 2, 4, 2);
  const cg = new THREE.Group(); cg.position.set(-1.7, 0.9, -4); cg.rotation.set(0.28, -0.35, 0); head.add(cg);
  const seg = (len, z, mt, s = 1.3) => { const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, len), mt); b.position.z = z; cg.add(b); return b; };
  seg(1.0, -0.5, solid(0x5a3418)); seg(0.7, -1.35, solid(0xe0b020)); seg(4.2, -3.8, solid(0x6b3e1c)); seg(0.5, -6.15, solid(0x8f8f8f), 1.32);
  const emberMat = solid(0xff5a10, 0xff3a00), ember = seg(0.35, -6.55, emberMat, 1.2);
  const body = part(root); add(body, 16, 20, -4, 0, -3, 8, 12, 6);
  const arms = part(root, [0, 3, -1], [-0.75, 0, 0]);
  add(arms, 44, 22, -8, -2, -2, 4, 8, 4); add(arms, 44, 22, 4, -2, -2, 4, 8, 4, 0, true); add(arms, 40, 38, -4, 2, -2, 8, 4, 4);
  { const th = part(root, [-2, 12, 0], [-2.1, 0.35, 0]); add(th, 0, 22, -2, 0, -2, 4, 6, 4); add(part(th, [0, 6, 0], [2.35, 0, 0]), 0, 28, -2, 0, -2, 4, 6, 4); }
  const leg = part(root, [2, 12, 0], [-0.9, -0.3, 0]); add(leg, 0, 22, -2, 0, -2, 4, 6, 4, 0, true);
  const shin = part(leg, [0, 6, 0], [0.3, 0, 0]); add(shin, 0, 28, -2, 0, -2, 4, 6, 4, 0, true);
  const mark = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
  const lens = [mark(head, -2, 5, -4.3), mark(head, 2, 5, -4.3)], chain = mark(body, 0.5, -2.5, -3.4);
  return { root, head, ember, emberMat, mouth: cg, shin, lens, chain };
}

// The guest in the hot tub (player model).
function guest(t, o) {
  const T = [64, 64], m = mat(t, o), root = new THREE.Group(), add = (p, ...a) => p.add(new THREE.Mesh(cube(T, ...a), m));
  const head = part(root, [0, 0, 0], [0, 0.2, 0.08]); add(head, 0, 0, -4, -8, -4, 8, 8, 8); add(head, 32, 0, -4, -8, -4, 8, 8, 8, 0.5);
  const body = part(root); add(body, 16, 16, -4, 0, -2, 8, 12, 4); add(body, 16, 32, -4, 0, -2, 8, 12, 4, 0.25);
  const ra = part(root, [-5, 2, 0], [-0.5, 0, 0.55]); add(ra, 40, 16, -3, -2, -2, 4, 12, 4);
  const la = part(root, [5, 2, 0], [-0.5, 0, -0.55]); add(la, 32, 48, -1, -2, -2, 4, 12, 4);
  add(part(root, [-1.9, 12, 0]), 0, 16, -2, 0, -2, 4, 12, 4); add(part(root, [1.9, 12, 0]), 16, 48, -2, 0, -2, 4, 12, 4);
  return { root, head, ra, la };
}

// The llama on security duty, in his DASSOM suit.
function llama(base, decor) {
  const T = [128, 64], root = new THREE.Group(), heads = [];
  for (const [t, g] of [[base, 0], [decor, 0.5]]) {
    const m = mat(t), add = (p, ...a) => p.add(new THREE.Mesh(cube(T, ...a), m));
    const head = part(root, [0, 7, -6]); heads.push(head);
    add(head, 0, 0, -2, -14, -10, 4, 4, 9, g); add(head, 0, 14, -4, -16, -6, 8, 18, 6, g);
    add(head, 17, 0, -4, -19, -4, 3, 3, 2, g); add(head, 17, 0, 1, -19, -4, 3, 3, 2, g);
    add(part(root, [0, 5, 2], [Math.PI / 2, 0, 0]), 29, 0, -6, -10, -7, 12, 18, 10, g);
    for (const [x, z] of [[-3.5, 6], [3.5, 6], [-3.5, -5], [3.5, -5]]) add(part(root, [x, 10, z]), 29, 29, -2, 0, -2, 4, 14, 4, g);
  }
  const lens = [-2, 2].map(x => { const o = new THREE.Object3D(); o.position.set(x, 14.5, -6.3); heads[0].add(o); return o; });
  return { root, heads, lens };
}

// Each character sits in its own 900x1200 frame, placed over the picture where the still image has it.
function stage(obj, yaw, camy, look, dist, rect) {
  const s = new THREE.Scene();
  s.add(new THREE.AmbientLight(0xfff4e6, 1.5));
  const sun = new THREE.DirectionalLight(0xffe2b8, 1.9); sun.position.set(-40, 70, -60); s.add(sun);
  const g = new THREE.Group(); g.add(obj); g.rotation.y = yaw; s.add(g);
  const cam = new THREE.PerspectiveCamera(22, 900 / 1200, 1, 2000); cam.position.set(0, camy, -dist); cam.lookAt(0, look, 0);
  return { s, cam, rect };
}

async function start() {
  const load = src => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => {
    t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; ok(t);
  }, undefined, no));
  const [capT, guestT, llamaT, decorT] = await Promise.all(['/assets/yacht/captain.png', '/assets/yacht/babe.png', '/assets/yacht/llama.png', '/assets/menachem/llama-decor.png'].map(load));
  const lc = document.createElement('canvas'); lc.width = 128; lc.height = 64; const lx = lc.getContext('2d'); lx.drawImage(llamaT.image, 0, 0);
  const llamaBase = lx.getImageData(0, 0, 128, 64);
  const llamaC = new THREE.CanvasTexture(lc); llamaC.magFilter = llamaC.minFilter = THREE.NearestFilter; llamaC.colorSpace = THREE.SRGBColorSpace;
  const SHADES = [[6, 21], [7, 21], [8, 21], [9, 21], [10, 21], [11, 21], [12, 21], [13, 21], [7, 22], [8, 22], [11, 22], [12, 22]];
  let lastTint = -1;
  const tintShades = k => {   // 0 = plain black shades, 1 = full mirrored sheen
    if (Math.abs(k - lastTint) < 0.04) return; lastTint = k;
    const d = new ImageData(new Uint8ClampedArray(llamaBase.data), 128, 64);
    SHADES.forEach(([u, v], i) => {
      const o = (v * 128 + u) * 4, hi = (i % 3 === 0 && v === 21) ? 1 : 0.75;
      d.data[o] = 15 + k * hi * 150; d.data[o + 1] = 15 + k * hi * 200; d.data[o + 2] = 18 + k * hi * 237;
    });
    lx.putImageData(d, 0, 0); llamaC.needsUpdate = true;
  };
  await new Promise((ok, no) => { const p = new Image(); p.onload = ok; p.onerror = no; p.src = '/assets/yacht/plate.jpg?v=2'; });

  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true });
  renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.autoClear = false;

  const cap = captain(capT), gst = guest(guestT), wet = guest(guestT, { color: 0xa8dcff, opacity: 0.38, depthWrite: false }), lam = llama(llamaC, decorT);
  const box = (x, y, H, bx, by, bh) => { const s = H / bh; return [x - bx * s, y - by * s, 900 * s, 1200 * s]; };
  const S = {
    cap: stage(cap.root, 0.7, 20, -6, 280, box(250, 470, 330, 369, 420, 358)),
    lam: stage(lam.root, -0.45, 10, -14, 330, box(432, 392, 185, 358, 356, 348)),
    gst: stage(gst.root, 0.3, -10, -2, 260, box(455, 600, 300, 314, 466, 398)),
  };
  const wetS = stage(wet.root, 0.3, -10, -2, 260, S.gst.rect);
  const WATER = 759, DEEP = 860;

  const ctx = fx.getContext('2d');
  let f = 1, centered = true;
  function size() {
    const w = rock.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.min(2600, Math.round(w * dpr)), ch = Math.round(cw * H0 / W0);
    if (gl.width !== cw) { renderer.setSize(cw, ch, false); fx.width = cw; fx.height = ch; }
    f = cw / W0;
    centered = getComputedStyle(rock).position === 'absolute';
  }
  addEventListener('resize', size); size();
  img.src = '/assets/yacht/plate.jpg?v=2';
  rock.classList.add('live');

  const v = new THREE.Vector3();
  const screen = (o, st) => {   // object's position in picture pixels
    o.getWorldPosition(v); v.project(st.cam);
    const [x, y, w, h] = st.rect;
    return [x + (v.x + 1) / 2 * w, y + (1 - v.y) / 2 * h];
  };
  function draw(st, top = 0, bottom = H0) {
    const [x, y, w, h] = st.rect;
    renderer.setViewport(x * f, (H0 - y - h) * f, w * f, h * f);
    renderer.setScissor(0, (H0 - bottom) * f, W0 * f, (bottom - top) * f);
    renderer.clearDepth(); renderer.render(st.s, st.cam);
  }

  // random idle behaviour
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = (a, b, k) => a + (b - a) * k;
  const look = { yaw: -0.2, pitch: 0.05, ty: -0.2, tp: 0.05, next: 2 };
  let puff = { at: rnd(4, 8), t: -1 }, splash = { at: rnd(5, 10), t: -1 };
  const scan = { yaw: 0, target: 0.5, side: 1, next: 2 };
  const smoke = [], drops = [], rings = [];
  let lastSmoke = 0, lastRing = 0, prev = performance.now() / 1000;

  function sparkle(x, y, k, size) {
    const r = size * (0.6 + 0.4 * k);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.9);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.85 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + k.toFixed(3) + ')';
    const w = Math.max(1.5, r * 0.12);
    ctx.fillRect(x - r, y - w / 2, r * 2, w); ctx.fillRect(x - w / 2, y - r, w, r * 2);
    ctx.fillRect(x - w, y - w, w * 2, w * 2);
  }
  function frame(ms) {
    const t = ms / 1000, dt = Math.min(0.05, t - prev); prev = t;

    // the yacht rocks
    rock.style.transform = (centered ? 'translate(-50%, -50%) ' : '') + 'scale(1.045) rotate(' + (0.55 * Math.sin(t * 0.55)).toFixed(3) + 'deg) translateY(' + (4 * Math.sin(t * 0.37)).toFixed(2) + 'px)';

    // Menachem glances around
    if (t > look.next) { look.ty = rnd(-0.75, 0.35); look.tp = rnd(-0.08, 0.18); look.next = t + rnd(2.2, 5.5); }
    look.yaw = ease(look.yaw, look.ty, dt * 1.6); look.pitch = ease(look.pitch, look.tp, dt * 1.6);
    cap.head.rotation.y = -look.yaw; cap.head.rotation.x = -look.pitch;
    cap.shin.rotation.x = -0.3 - 0.12 * Math.sin(t * 0.9);
    // the occasional puff: the ember flares, then a cloud
    let glow = 0.6 + 0.15 * Math.sin(t * 3.1);
    if (t > puff.at && puff.t < 0) puff.t = t;
    if (puff.t >= 0) {
      const p = t - puff.t;
      if (p < 1.2) { glow = 1 + p; cap.head.rotation.x -= 0.12 * Math.sin(p / 1.2 * Math.PI); }
      else if (p < 1.25) { const [mx, my] = screen(cap.mouth, S.cap); for (let i = 0; i < 9; i++) smoke.push({ x: mx + rnd(-4, 10), y: my + rnd(-4, 6), vx: rnd(-25, 10), vy: rnd(-30, -10), r: rnd(5, 10), g: rnd(0.9, 1.6), a: 0.6, life: rnd(3, 5), age: 0 }); }
      else if (p > 1.3) { puff = { at: t + rnd(8, 16), t: -1 }; }
    }
    cap.emberMat.emissive.setRGB(Math.min(1, glow), 0.23 * glow, 0);
    const [ex, ey] = screen(cap.ember, S.cap);
    if (t - lastSmoke > 0.28) { lastSmoke = t; smoke.push({ x: ex + 2, y: ey - 4, vx: rnd(-12, -3), vy: rnd(-34, -24), r: 3.5, g: rnd(1.6, 2.4), a: 0.6, life: rnd(4.5, 6.5), age: 0 }); }

    // the guest sways her arms; now and then she splashes
    let ra = 0.55 + 0.14 * Math.sin(t * 1.3), rx = -0.5 + 0.12 * Math.sin(t * 0.8);
    let la = 0.55 + 0.14 * Math.sin(t * 1.3 + 1.4), lx = -0.5 + 0.12 * Math.sin(t * 0.8 + 2);
    if (t > splash.at && splash.t < 0) splash.t = t;
    if (splash.t >= 0) {
      const p = t - splash.t;
      if (p < 0.5) { const k = Math.sin(p / 0.5 * Math.PI); ra += 0.5 * k; la += 0.5 * k; }
      if (p >= 0.45 && p < 0.5 && !splash.done) {
        splash.done = true;
        for (const side of [-1, 1]) for (let i = 0; i < 14; i++) drops.push({ x: 565 + side * rnd(70, 110), y: WATER, vx: side * rnd(10, 60), vy: rnd(-160, -70), age: 0, life: rnd(0.6, 1.1), s: rnd(3, 6) });
        rings.push({ age: 0, big: 1 });
      }
      if (p > 0.8) splash = { at: t + rnd(6, 14), t: -1 };
    }
    for (const b of [gst, wet]) {
      b.ra.rotation.z = ra; b.la.rotation.z = -la; b.ra.rotation.x = -rx; b.la.rotation.x = -lx;
      b.root.position.y = 0.35 * Math.sin(t * 1.1);
      b.head.rotation.y = -0.2 + 0.18 * Math.sin(t * 0.45);
    }
    if (t - lastRing > 1.7) { lastRing = t; rings.push({ age: 0, big: 0 }); }

    // the llama scans the deck left to right, shades catching the light
    if (t > scan.next) { scan.side = -scan.side; scan.target = scan.side * rnd(0.45, 0.7); scan.next = t + rnd(2.5, 4.5); }
    scan.yaw = ease(scan.yaw, scan.target, dt * 1.4);
    const shine = Math.max(0, 1 - Math.abs(scan.yaw - 0.42) / 0.16);
    tintShades(shine);
    lam.heads.forEach(h => { h.rotation.y = -scan.yaw; h.rotation.x = 0.04 * Math.sin(t * 0.7); });

    // 3D
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, gl.width, gl.height); renderer.clear();
    draw(wetS, WATER, DEEP); draw(S.gst, 0, WATER); draw(S.lam); draw(S.cap);
    renderer.setScissorTest(false);

    // 2D: rings, splashes, smoke
    ctx.setTransform(f, 0, 0, f, 0, 0); ctx.clearRect(0, 0, W0, H0);
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.age += dt; const life = r.big ? 1.6 : 2.4, k = r.age / life;
      if (k >= 1) { rings.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(235,250,255,' + ((r.big ? 0.8 : 0.55) * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = r.big ? 3 : 2;
      ctx.beginPath(); ctx.ellipse(565, WATER + 1, 70 + k * (r.big ? 120 : 70), 8 + k * (r.big ? 14 : 9), 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.age += dt; if (d.age > d.life) { drops.splice(i, 1); continue; }
      d.vy += (d.white ? 120 : 420) * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      ctx.fillStyle = d.white ? 'rgba(245,250,255,' + (1 - d.age / d.life).toFixed(3) + ')' : 'rgba(225,245,255,' + (0.9 * (1 - d.age / d.life)).toFixed(3) + ')';
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s);
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i]; s.age += dt; const k = s.age / s.life;
      if (k >= 1) { smoke.splice(i, 1); continue; }
      s.x += (s.vx + 10 * Math.sin(s.age * 1.7 + i)) * dt; s.y += s.vy * dt; s.r += s.g * dt * 4;
      const c = Math.round(125 + 70 * k);
      ctx.fillStyle = 'rgba(' + c + ',' + c + ',' + c + ',' + (s.a * (1 - k) ** 1.3).toFixed(3) + ')';
      ctx.fillRect(Math.round(s.x - s.r), Math.round(s.y - s.r), Math.round(s.r * 2), Math.round(s.r * 2));
    }
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 10 + 6 * glow);
    eg.addColorStop(0, 'rgba(255,140,40,' + (0.45 * glow).toFixed(3) + ')'); eg.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = eg; ctx.fillRect(ex - 30, ey - 30, 60, 60);

    // glints: Menachem's shades when he looks towards the light, the chain as the yacht rolls, the llama's shades mid scan
    const lensGlint = Math.max(0, 1 - Math.abs(look.yaw + 0.55) / 0.14);
    if (lensGlint > 0) sparkle(...screen(cap.lens[0], S.cap), lensGlint, 13);
    const chainGlint = Math.max(0, (Math.sin(t * 0.55 + 0.6) - 0.9) / 0.1);
    if (chainGlint > 0) sparkle(...screen(cap.chain, S.cap), chainGlint, 11);
    if (shine > 0.3) sparkle(...screen(lam.lens[1], S.lam), (shine - 0.3) / 0.7, 9);

    if (!document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { prev = performance.now() / 1000; requestAnimationFrame(frame); } });
  requestAnimationFrame(frame);
}
