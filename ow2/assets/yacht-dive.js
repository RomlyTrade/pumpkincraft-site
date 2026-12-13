// Menachem's yacht in one scene: the page opens on the captain, his guest and the llama at the hot tub, and the scroll
// pulls the camera back off the stern, down through the water surface and into a tropical reef behind the stat panels.
// Blocks and mobs use the real Minecraft 26.1 textures (assets/dive) and the Java Edition mob geometry.
import * as THREE from 'three';

const deep = document.querySelector('.deep'), cv = document.getElementById('dive');
const STILL = /[?&]divestill/.test(location.search);   // test hook: no draw loop, frames on request

const A = '/assets/dive/', VER = '?v=7';
const WL = 7.875;                 // water surface: the navy band sits on it
const FLOOR = -11;                // sand level
const END = new THREE.Vector3(-74, -6.2, 6);                    // where the camera settles
const VIEW = new THREE.Vector3(0.5, -0.07, 0.87).normalize();   // and where it looks
const TUB = { x0: -52, x1: -46, z0: -2, z1: 2, floor: 14, top: 14.875, x: -49.5, z: 0.55 };   // the sunken hot tub at the stern, where it is on the server (x, z: where the guest stands)
const C = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);   // colours stay in Minecraft's gamma space

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function loadTex(name, repeat) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(A + name + '.png' + VER, t => {
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    res(t);
  }, undefined, rej));
}

/* ---------- block geometry: merged quads on one atlas, shaded per face like the game ---------- */
class Quads {
  constructor(info) { this.info = info; this.p = []; this.u = []; this.c = []; this.i = []; }
  quad(v, tile, f, col, shade, both) {
    const { cols, rows } = this.info, tx = tile % cols, ty = Math.floor(tile / cols), b = this.p.length / 3;
    for (let k = 0; k < 4; k++) {
      this.p.push(v[k][0], v[k][1], v[k][2]);
      this.u.push((tx + 0.002 + f[k][0] * 0.996) / cols, 1 - (ty + 0.002 + (1 - f[k][1]) * 0.996) / rows);
      this.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    if (both) this.i.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  plane(v, tile, shade = 1, col = WHITE) { this.quad(v, tile, UV01, col, shade, true); }
  // an axis-aligned box inside one block; skip = faces hidden by neighbours (+x -x +y -y +z -z)
  box(x0, y0, z0, x1, y1, z1, tile, col = WHITE, skip = 0, light = 0) {
    const bx = Math.floor(x0 + 1e-6), by = Math.floor(y0 + 1e-6), bz = Math.floor(z0 + 1e-6);
    const X0 = x0 - bx, X1 = x1 - bx, Y0 = y0 - by, Y1 = y1 - by, Z0 = z0 - bz, Z1 = z1 - bz, s = d => light || d;
    if (!(skip & 1)) this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], tile, [[Z1, Y0], [Z0, Y0], [Z0, Y1], [Z1, Y1]], col, s(0.6));
    if (!(skip & 2)) this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], tile, [[Z0, Y0], [Z1, Y0], [Z1, Y1], [Z0, Y1]], col, s(0.6));
    if (!(skip & 4)) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], tile, [[X0, Z1], [X1, Z1], [X1, Z0], [X0, Z0]], col, s(1));
    if (!(skip & 8)) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], tile, [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], col, s(0.5));
    if (!(skip & 16)) this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], tile, [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], col, s(0.8));
    if (!(skip & 32)) this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], tile, [[X1, Y0], [X0, Y0], [X0, Y1], [X1, Y1]], col, s(0.8));
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
}
const WHITE = [1, 1, 1], UV01 = [[0, 0], [1, 0], [1, 1], [0, 1]];
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);

function buildYacht(model, info, solidMat, glassMat) {
  const T = info.tiles, Q = new Quads(info), G = new Quads(info), solid = new Set(), glass = new Set(), panes = new Set();
  // the two dinghies the original build had hanging off the stern are gone on the server
  const keep = v => !(v[0] < -59 && v[1] < 10);
  model = { pal: model.pal, cube: model.cube.filter(keep), slab: model.slab.filter(keep), carpet: model.carpet.filter(keep), glass: model.glass.filter(keep) };
  const FLAT = { ladder: 1, iron_bars: 1, iron_trapdoor: 1, acacia_trapdoor: 1 };
  const tint = c => { if (!info.pal[c][1]) return WHITE; const k = C(parseInt(model.pal[c].slice(1), 16)); return [k.r / 0.82, k.g / 0.84, k.b / 0.84]; };
  for (const [x, y, z, c] of model.cube) if (!FLAT[info.pal[c][0]] && Number.isInteger(y)) solid.add(key(Math.floor(x), y, Math.floor(z)));
  for (const [x, y, z, c] of model.glass) (info.pal[c][0] !== 'iron_bars' ? glass : panes).add(key(Math.floor(x), y, Math.floor(z)));
  const hidden = (set, x, y, z) => { let m = 0; for (let k = 0; k < 6; k++) if (set.has(key(x + NB[k][0], y + NB[k][1], z + NB[k][2]))) m |= 1 << k; return m; };
  const flat = (name, x, y, z) => {
    const t = T[name];
    if (name === 'ladder') {
      const e = 1 / 16;
      if (solid.has(key(x + 1, y, z))) Q.plane([[x + 1 - e, y, z], [x + 1 - e, y, z + 1], [x + 1 - e, y + 1, z + 1], [x + 1 - e, y + 1, z]], t, 0.8);
      else if (solid.has(key(x - 1, y, z))) Q.plane([[x + e, y, z + 1], [x + e, y, z], [x + e, y + 1, z], [x + e, y + 1, z + 1]], t, 0.8);
      else if (solid.has(key(x, y, z + 1))) Q.plane([[x + 1, y, z + 1 - e], [x, y, z + 1 - e], [x, y + 1, z + 1 - e], [x + 1, y + 1, z + 1 - e]], t, 0.8);
      else Q.plane([[x, y, z + e], [x + 1, y, z + e], [x + 1, y + 1, z + e], [x, y + 1, z + e]], t, 0.8);
    } else if (name === 'iron_bars') {   // the model still says iron bars; the server has white stained glass panes there
      const g = T.white_stained_glass, joins = (dx, dz) => { const k = key(x + dx, y, z + dz); return panes.has(k) || solid.has(k) || glass.has(k); };
      const arm = (a, b, alongX, shade) => {   // a pane from a to b (0..1) through the middle of the block
        const v = alongX ? [[x + a, y, z + 0.5], [x + b, y, z + 0.5], [x + b, y + 1, z + 0.5], [x + a, y + 1, z + 0.5]] : [[x + 0.5, y, z + a], [x + 0.5, y, z + b], [x + 0.5, y + 1, z + b], [x + 0.5, y + 1, z + a]];
        G.quad(v, g, [[a, 0], [b, 0], [b, 1], [a, 1]], WHITE, shade, true);
      };
      const w = joins(-1, 0), e = joins(1, 0), n = joins(0, -1), s2 = joins(0, 1), post = 7 / 16;
      if (w || e) arm(w ? 0 : post, e ? 1 : 1 - post, true, 0.9);
      if (n || s2) arm(n ? 0 : post, s2 ? 1 : 1 - post, false, 0.8);
      if (!(w || e || n || s2)) { arm(post, 1 - post, true, 0.9); arm(post, 1 - post, false, 0.8); }
    } else Q.box(x, y, z, x + 1, y + 3 / 16, z + 1, t);
  };
  for (const [x, y, z, c] of model.cube) {
    const xi = Math.floor(x), zi = Math.floor(z), name = info.pal[c][0];
    if (FLAT[name]) { flat(name, xi, y, zi); continue; }
    const skip = Number.isInteger(y) ? hidden(solid, xi, y, zi) : 0;
    if (skip !== 63) Q.box(xi, y, zi, xi + 1, y + 1, zi + 1, T[name], tint(c), skip);
  }
  for (const [x, y, z, c] of model.slab) { const xi = Math.floor(x), zi = Math.floor(z); Q.box(xi, y, zi, xi + 1, y + 0.5, zi + 1, T[info.pal[c][0]], tint(c)); }
  for (const [x, y, z, c] of model.carpet) { const xi = Math.floor(x), zi = Math.floor(z); Q.box(xi, y, zi, xi + 1, y + 1 / 16, zi + 1, T[info.pal[c][0]], tint(c)); }
  for (const [x, y, z, c] of model.glass) {
    const xi = Math.floor(x), zi = Math.floor(z), name = info.pal[c][0];
    if (name === 'iron_bars') { flat(name, xi, y, zi); continue; }
    G.box(xi, y, zi, xi + 1, y + 1, zi + 1, T[name], WHITE, hidden(glass, xi, y, zi) | hidden(solid, xi, y, zi));
  }
  const g = new THREE.Group(); g.add(Q.mesh(solidMat), G.mesh(glassMat)); return g;
}

/* ---------- the reef: sand, coral blocks, corals, fans, sea pickles (static) and kelp + seagrass (animated) ---------- */
function buildReef(info, lite, solidMat) {
  const T = info.tiles, Q = new Quads(info), R = rng(2026), CORAL = ['tube', 'brain', 'bubble', 'fire', 'horn'];
  const x0 = lite ? -118 : -134, x1 = lite ? -28 : -8, z0 = lite ? -30 : -48, z1 = lite ? 70 : 88;
  const blocks = new Map(), top = new Map(), plants = [], pickles = [];
  const ground = (x, z) => FLOOR - 1 + Math.round(noise2(x * 0.09 + 3, z * 0.09 + 7) * 2.6 + noise2(x * 0.31, z * 0.31) * 0.9 - 0.9);
  const colKey = (x, z) => (x + 512) * 1024 + (z + 512);
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) top.set(colKey(x, z), ground(x, z));
  // how far a spot is from the line the camera sinks and drifts along
  const clear = (x, z) => { let best = 1e9; for (let i = 0; i <= 12; i++) { const k = i - 4; best = Math.min(best, Math.hypot(x - END.x - VIEW.x * k, z - END.z - VIEW.z * k)); } return Math.min(best, Math.hypot(x + 69, z - 2)); };
  // coral mounds, mostly where the camera ends up looking
  const mounds = [], nM = lite ? 20 : 44;
  for (let i = 0; i < nM; i++) {
    let cx, cz;
    if (i < nM * 0.72) { const d = 7 + R() * 36, a = (R() - 0.5) * 1.5; cx = END.x + (VIEW.x * Math.cos(a) - VIEW.z * Math.sin(a)) * d; cz = END.z + (VIEW.x * Math.sin(a) + VIEW.z * Math.cos(a)) * d; }
    else { cx = x0 + 8 + R() * (x1 - x0 - 16); cz = z0 + 8 + R() * (z1 - z0 - 16); }
    const r = 1.6 + R() * 3.6, m = { cx, cz, r, h: 1 + R() * 3.4, a: Math.floor(R() * 5), b: Math.floor(R() * 5), s: R() * 50 };
    if (clear(cx, cz) > r + 5.5) mounds.push(m);
  }
  for (const m of mounds) {
    for (let x = Math.floor(m.cx - m.r); x <= m.cx + m.r; x++) for (let z = Math.floor(m.cz - m.r); z <= m.cz + m.r; z++) {
      const k = colKey(x, z); if (!top.has(k)) continue;
      const d = Math.hypot(x + 0.5 - m.cx, z + 0.5 - m.cz) / m.r; if (d > 1) continue;
      const h = Math.round(m.h * (1 - d * d) + (hash2(x + m.s, z) - 0.5) * 1.3); if (h < 1) continue;
      const g = top.get(k);
      for (let y = g + 1; y <= g + h; y++) blocks.set(key(x, y, z), CORAL[hash2(x * 0.45 + m.s, z * 0.45 + y * 0.3) < 0.55 ? m.a : m.b] + '_coral_block');
      top.set(k, g + h);
    }
  }
  const isBlock = (x, y, z) => blocks.has(key(x, y, z)) || (top.has(colKey(x, z)) ? y <= top.get(colKey(x, z)) && !blocks.has(key(x, top.get(colKey(x, z)), z)) : false);
  const sandTop = (x, z) => { let y = top.get(colKey(x, z)); while (blocks.has(key(x, y, z))) y--; return y; };
  // sand: top faces, and sides where the neighbour is lower
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const g = sandTop(x, z), covered = blocks.has(key(x, g + 1, z));
    if (!covered) Q.box(x, g, z, x + 1, g + 1, z + 1, T.sand, WHITE, 59);
    for (let k = 0; k < 6; k++) { if (k === 2 || k === 3) continue;
      const nx = x + NB[k][0], nz = z + NB[k][2]; if (!top.has(colKey(nx, nz))) continue;
      for (let y = sandTop(nx, nz) + 1; y <= g; y++) if (!blocks.has(key(nx, y, nz))) Q.box(x, y, z, x + 1, y + 1, z + 1, T.sand, WHITE, 63 ^ (1 << k));
    }
  }
  for (const [k, name] of blocks) {
    const x = Math.floor(k / 1048576) - 512, y = Math.floor(k / 1024) % 1024 - 512, z = k % 1024 - 512;
    let skip = 0; for (let n = 0; n < 6; n++) if (isBlock(x + NB[n][0], y + NB[n][1], z + NB[n][2])) skip |= 1 << n;
    if (skip !== 63) Q.box(x, y, z, x + 1, y + 1, z + 1, T[name], WHITE, skip);
  }
  // things growing on top
  const cross = (x, y, z, tile) => {
    Q.plane([[x + 0.18, y, z + 0.18], [x + 0.82, y, z + 0.82], [x + 0.82, y + 1, z + 0.82], [x + 0.18, y + 1, z + 0.18]], tile, 0.95);
    Q.plane([[x + 0.18, y, z + 0.82], [x + 0.82, y, z + 0.18], [x + 0.82, y + 1, z + 0.18], [x + 0.18, y + 1, z + 0.82]], tile, 0.95);
  };
  const fan = (x, y, z, tile) => {   // four leaves hinged at the middle, lifted 22.5 degrees
    const c = Math.cos(Math.PI / 8), s = Math.sin(Math.PI / 8), mx = x + 0.5, mz = z + 0.5, e = y + 0.01;
    Q.plane([[x, e, mz], [x + 1, e, mz], [x + 1, e + s, mz + c], [x, e + s, mz + c]], tile);
    Q.plane([[x + 1, e, mz], [x, e, mz], [x, e + s, mz - c], [x + 1, e + s, mz - c]], tile);
    Q.plane([[mx, e, z + 1], [mx, e, z], [mx + c, e + s, z], [mx + c, e + s, z + 1]], tile);
    Q.plane([[mx, e, z], [mx, e, z + 1], [mx - c, e + s, z + 1], [mx - c, e + s, z]], tile);
  };
  const pickle = (x, y, z) => {
    const t = T.sea_pickle, n = 1 + Math.floor(R() * 4), spots = [[6, 6, 6], [3, 3, 4], [9, 9, 5], [9, 2, 4]].slice(0, n), px = 1 / 16;
    if (n > 1) spots[0] = [2, 8, 6];
    for (const [ox, oz, h] of spots) {
      const a = x + ox * px, b = z + oz * px, w = 4 * px, hh = h * px, f = (u0, v0, u1, v1) => [[u0 / 16, 1 - v1 / 16], [u1 / 16, 1 - v1 / 16], [u1 / 16, 1 - v0 / 16], [u0 / 16, 1 - v0 / 16]];
      const side = f(4, 5, 8, 5 + h), cap = f(4, 1, 8, 5);
      Q.quad([[a + w, y, b + w], [a + w, y, b], [a + w, y + hh, b], [a + w, y + hh, b + w]], t, side, WHITE, 1);
      Q.quad([[a, y, b], [a, y, b + w], [a, y + hh, b + w], [a, y + hh, b]], t, side, WHITE, 1);
      Q.quad([[a, y, b + w], [a + w, y, b + w], [a + w, y + hh, b + w], [a, y + hh, b + w]], t, side, WHITE, 1);
      Q.quad([[a + w, y, b], [a, y, b], [a, y + hh, b], [a + w, y + hh, b]], t, side, WHITE, 1);
      Q.quad([[a, y + hh, b + w], [a + w, y + hh, b + w], [a + w, y + hh, b], [a, y + hh, b]], t, cap, WHITE, 1);
      const sx = a + w / 2, sz = b + w / 2, st = f(1, 0, 3, 5), sh = 5 * px, r = px;
      Q.quad([[sx - r, y + hh, sz], [sx + r, y + hh, sz], [sx + r, y + hh + sh * 0.4, sz], [sx - r, y + hh + sh * 0.4, sz]], t, st, WHITE, 1, true);
    }
    pickles.push(x + 0.5, y + 0.3, z + 0.5);
  };
  const nearView = (x, z) => { const dx = x - END.x, dz = z - END.z, d = Math.hypot(dx, dz); return d < 46 && (dx * VIEW.x + dz * VIEW.z) / (d + 0.01) > 0.3; };
  for (let x = x0 + 1; x < x1 - 1; x++) for (let z = z0 + 1; z < z1 - 1; z++) {
    const g = top.get(colKey(x, z)), onCoral = blocks.has(key(x, g, z)), r = R(), busy = nearView(x, z) ? 1 : 0.55;
    if (onCoral) {
      const kind = CORAL[Math.floor(R() * 5)];
      if (r < 0.26) cross(x, g + 1, z, T[kind + '_coral']);
      else if (r < 0.46) fan(x, g + 1, z, T[kind + '_coral_fan']);
      else if (r < 0.54) pickle(x, g + 1, z);
    } else {
      const patch = noise2(x * 0.13 + 40, z * 0.13 + 9), kelpy = noise2(x * 0.07 + 90, z * 0.07 + 31);
      if (kelpy > 0.63 && r < 0.3 * busy && clear(x, z) > 5) { const h = Math.min(WL - 2 - g, 4 + Math.floor(R() * 10)); plants.push({ t: 'kelp', x, y: g + 1, z, h }); }
      else if (patch > 0.52 && r < 0.42 * busy) plants.push({ t: R() < 0.3 ? 'tall' : 'grass', x, y: g + 1, z });
      else if (r < 0.012 * busy) { const kind = CORAL[Math.floor(R() * 5)]; if (R() < 0.5) cross(x, g + 1, z, T[kind + '_coral']); else fan(x, g + 1, z, T[kind + '_coral_fan']); }
      else if (r < 0.018 * busy) pickle(x, g + 1, z);
    }
  }
  return { mesh: Q.mesh(solidMat), plants, pickles, top: (x, z) => top.get(colKey(Math.floor(x), Math.floor(z))) ?? FLOOR };
}


/* ---------- the crew at the hot tub: Captain Menachem, his guest and the llama ---------- */
function skinCube(tex, u, v, x, y, z, w, h, d, grow = 0, mirror = false) {
  const [TW, TH] = tex;
  const x0 = -(x + w + grow), x1 = -(x - grow), y0 = -(y + h + grow), y1 = -(y - grow), z0 = z - grow, z1 = z + d + grow;
  let right = [u, v + d, d, h], left = [u + d + w, v + d, d, h];
  if (mirror) [right, left] = [left, right];
  const faces = [
    { rect: [u + d, v + d, w, h], c: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]] },
    { rect: right, c: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]] },
    { rect: left, c: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]] },
    { rect: [u + 2 * d + w, v + d, w, h], c: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]] },
    { rect: [u + d, v, w, d], c: [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0]] },
    { rect: [u + d + w, v, w, d], c: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]] },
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
function bone(parent, pivot = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(-pivot[0], -pivot[1], pivot[2]);
  g.rotation.order = 'ZYX';
  g.rotation.set(-rot[0], -rot[1], rot[2]);
  parent.add(g); return g;
}
const skin = t => new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
const flatCol = (c, e = 0) => new THREE.MeshLambertMaterial({ color: C(c), emissive: C(e) });
// Captain Menachem sitting on the edge, arms crossed, cigar in his mouth.
function captain(t) {
  const T = [64, 64], m = skin(t), root = new THREE.Group(), add = (p, ...a) => p.add(new THREE.Mesh(skinCube(T, ...a), m));
  const head = bone(root, [0, 0, 0], [0.05, -0.2, 0]);
  add(head, 0, 0, -4, -10, -4, 8, 10, 8);
  add(bone(head, [0, -2, 0]), 24, 0, -1, -1, -6, 2, 4, 2);
  const cg = new THREE.Group(); cg.position.set(-1.7, 0.9, -4); cg.rotation.set(0.28, -0.35, 0); head.add(cg);
  const seg = (len, z, mt, s = 1.3) => { const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, len), mt); b.position.z = z; cg.add(b); return b; };
  seg(1.0, -0.5, flatCol(0x5a3418)); seg(0.7, -1.35, flatCol(0xe0b020)); seg(4.2, -3.8, flatCol(0x6b3e1c)); seg(0.5, -6.15, flatCol(0x8f8f8f), 1.32);
  const emberMat = flatCol(0xff5a10, 0xff3a00), ember = seg(0.35, -6.55, emberMat, 1.2);
  const body = bone(root); add(body, 16, 20, -4, 0, -3, 8, 12, 6);
  const arms = bone(root, [0, 3, -1], [-0.75, 0, 0]);
  add(arms, 44, 22, -8, -2, -2, 4, 8, 4); add(arms, 44, 22, 4, -2, -2, 4, 8, 4, 0, true); add(arms, 40, 38, -4, 2, -2, 8, 4, 4);
  { const th = bone(root, [-2, 12, 0], [-2.1, 0.35, 0]); add(th, 0, 22, -2, 0, -2, 4, 6, 4); add(bone(th, [0, 6, 0], [2.35, 0, 0]), 0, 28, -2, 0, -2, 4, 6, 4); }
  const leg = bone(root, [2, 12, 0], [-0.9, -0.3, 0]); add(leg, 0, 22, -2, 0, -2, 4, 6, 4, 0, true);
  const shin = bone(leg, [0, 6, 0], [0.3, 0, 0]); add(shin, 0, 28, -2, 0, -2, 4, 6, 4, 0, true);
  const mark = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
  return { root, head, ember, emberMat, mouth: cg, shin, lens: mark(head, -2, 5, -4.3), chain: mark(body, 0.5, -2.5, -3.4) };
}
// The guest in the hot tub (player model).
function guest(t) {
  const T = [64, 64], m = skin(t), root = new THREE.Group(), add = (p, ...a) => p.add(new THREE.Mesh(skinCube(T, ...a), m));
  const head = bone(root, [0, 0, 0], [0, 0.2, 0.08]); add(head, 0, 0, -4, -8, -4, 8, 8, 8); add(head, 32, 0, -4, -8, -4, 8, 8, 8, 0.5);
  const body = bone(root); add(body, 16, 16, -4, 0, -2, 8, 12, 4); add(body, 16, 32, -4, 0, -2, 8, 12, 4, 0.25);
  const ra = bone(root, [-5, 2, 0], [-0.5, 0, 0.55]); add(ra, 40, 16, -3, -2, -2, 4, 12, 4);
  const la = bone(root, [5, 2, 0], [-0.5, 0, -0.55]); add(la, 32, 48, -1, -2, -2, 4, 12, 4);
  add(bone(root, [-1.9, 12, 0]), 0, 16, -2, 0, -2, 4, 12, 4); add(bone(root, [1.9, 12, 0]), 16, 48, -2, 0, -2, 4, 12, 4);
  return { root, head, ra, la };
}
// The llama on security duty, in his DASSOM suit.
function llama(base, decor) {
  const T = [128, 64], root = new THREE.Group(), heads = [];
  for (const [t, g] of [[base, 0], [decor, 0.5]]) {
    const m = skin(t), add = (p, ...a) => p.add(new THREE.Mesh(skinCube(T, ...a), m));
    const head = bone(root, [0, 7, -6]); heads.push(head);
    add(head, 0, 0, -2, -14, -10, 4, 4, 9, g); add(head, 0, 14, -4, -16, -6, 8, 18, 6, g);
    add(head, 17, 0, -4, -19, -4, 3, 3, 2, g); add(head, 17, 0, 1, -19, -4, 3, 3, 2, g);
    add(bone(root, [0, 5, 2], [Math.PI / 2, 0, 0]), 29, 0, -6, -10, -7, 12, 18, 10, g);
    for (const [x, z] of [[-3.5, 6], [3.5, 6], [-3.5, -5], [3.5, -5]]) add(bone(root, [x, 10, z]), 29, 29, -2, 0, -2, 4, 14, 4, g);
  }
  const lens = new THREE.Object3D(); lens.position.set(2, 14.5, -6.3); heads[0].add(lens);
  return { root, heads, lens };
}
function loadSkin(src) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(src, t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; res(t); }, undefined, rej));
}
// everyone on deck, with the same idle behaviour as before: glances, cigar puffs, arm sways and splashes, the llama's scan
function buildCrew(scene, capT, guestT, llamaT, decorT, dot, waterMat, bubbleT) {
  const crew = new THREE.Group(); scene.add(crew);
  crew.add(new THREE.AmbientLight(C(0xfff4e6), 1.75)); const sun = new THREE.DirectionalLight(C(0xffe2b8), 1.7); sun.position.set(-60, 80, 30); crew.add(sun);
  const lc = document.createElement('canvas'); lc.width = 128; lc.height = 64; const lx = lc.getContext('2d'); lx.drawImage(llamaT.image, 0, 0);
  const llamaBase = lx.getImageData(0, 0, 128, 64), llamaC = new THREE.CanvasTexture(lc); llamaC.magFilter = llamaC.minFilter = THREE.NearestFilter; llamaC.generateMipmaps = false; llamaC.colorSpace = THREE.NoColorSpace;
  const SHADES = [[6, 21], [7, 21], [8, 21], [9, 21], [10, 21], [11, 21], [12, 21], [13, 21], [7, 22], [8, 22], [11, 22], [12, 22]];
  let lastTint = -1;
  const tintShades = k => {   // 0 = plain black shades, 1 = full mirrored sheen
    if (Math.abs(k - lastTint) < 0.04) return; lastTint = k;
    const d = new ImageData(new Uint8ClampedArray(llamaBase.data), 128, 64);
    SHADES.forEach(([u, v], i) => { const o = (v * 128 + u) * 4, hi = (i % 3 === 0 && v === 21) ? 1 : 0.75; d.data[o] = 15 + k * hi * 150; d.data[o + 1] = 15 + k * hi * 200; d.data[o + 2] = 18 + k * hi * 237; });
    lx.putImageData(d, 0, 0); llamaC.needsUpdate = true;
  };
  const cap = captain(capT), gst = guest(guestT), lam = llama(llamaC, decorT);
  const stand = (o, x, y, z, yaw) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(1 / 16); g.add(o.root); crew.add(g); return g; };
  stand(cap, TUB.x1 + 0.42, 15.93, -1.0, 1.75);          // on the carpeted end wall, legs over the water
  stand(gst, TUB.x, TUB.top + 0.22, TUB.z, 1.7);        // chest deep
  stand(lam, -45.7, 15.5, -3.95, 2.2);                 // on the side deck, watching over the tub
  const tubMesh = new THREE.Mesh(new THREE.BufferGeometry(), waterMat); crew.userData.tubMesh = tubMesh;

  // smoke, spray and the ember glow: little squares, like the game's particles
  const N = 110, pp = new Float32Array(N * 3), pc = new Float32Array(N * 4), ps = new Float32Array(N), parts = [];
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('aCol', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('aSize', new THREE.BufferAttribute(ps, 1));
  const pm = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aCol; attribute float aSize; uniform float uScale; varying vec4 vC; void main() { vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec4 vC; void main() { gl_FragColor = vC; }' });
  const points = new THREE.Points(pg, pm); points.frustumCulled = false; points.renderOrder = 6; crew.add(points);
  const rings = [0, 1, 2, 3].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(0xebfaff), transparent: true, opacity: 0, depthWrite: false, fog: false })); r.position.set(TUB.x, TUB.top + 0.012, TUB.z); r.renderOrder = 5; r.userData.age = 9; crew.add(r); return r; });
  const glint = () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: C(0xffffff), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); sp.renderOrder = 7; crew.add(sp); return sp; };
  const g1 = glint(), g2 = glint(), g3 = glint(), glow = glint(); glow.material.color = C(0xff8c28);

  const rnd = (a, b) => a + Math.random() * (b - a), ease = (a, b, k) => a + (b - a) * Math.min(1, k), v = new THREE.Vector3();
  // the tub bubbles like a bubble column: the game's bubble particle rising from the floor to the surface
  const NB2 = 90, bp = new Float32Array(NB2 * 3), bub = [], bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const newBub = (b, anywhere) => { b.x = rnd(TUB.x0 + 0.15, TUB.x1 - 0.15); b.z = rnd(TUB.z0 + 0.15, TUB.z1 - 0.15); b.y = anywhere ? rnd(TUB.floor, TUB.top) : TUB.floor + 0.05; b.v = rnd(0.35, 0.8); b.ph = rnd(0, 6.28); return b; };
  for (let i = 0; i < NB2; i++) bub.push(newBub({}, true));
  const bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ map: bubbleT, size: 0.13, transparent: true, alphaTest: 0.3, depthWrite: false, color: C(0xffffff) }));
  bubbles.frustumCulled = false; bubbles.renderOrder = 5; crew.add(bubbles);
  const look = { yaw: -0.2, pitch: 0.05, ty: -0.2, tp: 0.05, next: 2 }, scan = { yaw: 0, target: 0.5, side: 1, next: 2 };
  let puff = { at: rnd(4, 8), t: -1 }, splash = { at: rnd(5, 10), t: -1 }, lastSmoke = 0, lastRing = 0;
  const ring = big => { const r = rings.find(r => r.userData.age >= r.userData.life) || rings[0]; r.userData = { age: 0, life: big ? 1.6 : 2.4, big }; };
  rings.forEach(r => r.userData.life = 0);
  const emit = o => { if (parts.length < N) parts.push(o); };
  const spark = (sp, at, k, size) => { sp.material.opacity = Math.min(1, k); if (k <= 0) return; at.getWorldPosition(sp.position); sp.scale.setScalar(size * (0.6 + 0.4 * k)); };

  crew.userData.tick = (t, dt, scale) => {
    pm.uniforms.uScale.value = scale;
    // Menachem glances around and swings a foot
    if (t > look.next) { look.ty = rnd(-0.75, 0.35); look.tp = rnd(-0.08, 0.18); look.next = t + rnd(2.2, 5.5); }
    look.yaw = ease(look.yaw, look.ty, dt * 1.6); look.pitch = ease(look.pitch, look.tp, dt * 1.6);
    cap.head.rotation.y = -look.yaw; cap.head.rotation.x = -look.pitch;
    cap.shin.rotation.x = -0.3 - 0.12 * Math.sin(t * 0.9);
    // the occasional puff: the ember flares, then a cloud
    let hot = 0.6 + 0.15 * Math.sin(t * 3.1);
    if (t > puff.at && puff.t < 0) puff.t = t;
    if (puff.t >= 0) {
      const p = t - puff.t;
      if (p < 1.2) { hot = 1 + p; cap.head.rotation.x -= 0.12 * Math.sin(p / 1.2 * Math.PI); }
      else if (!puff.done) { puff.done = true; cap.mouth.getWorldPosition(v); for (let i = 0; i < 9; i++) emit({ x: v.x + rnd(-0.04, 0.04), y: v.y + rnd(-0.03, 0.04), z: v.z + rnd(-0.04, 0.04), vx: rnd(-0.16, -0.02), vy: rnd(0.06, 0.2), vz: rnd(-0.06, 0.1), s: rnd(0.07, 0.12), g: rnd(0.02, 0.035), a: 0.6, life: rnd(3, 5), age: 0, smoke: 1 }); }
      if (p > 1.3) puff = { at: t + rnd(8, 16), t: -1 };
    }
    cap.emberMat.emissive.setRGB(Math.min(1, hot), 0.23 * hot, 0);
    if (t - lastSmoke > 0.28) { lastSmoke = t; cap.ember.getWorldPosition(v); emit({ x: v.x, y: v.y + 0.03, z: v.z, vx: rnd(-0.05, 0.02), vy: rnd(0.15, 0.22), vz: rnd(-0.03, 0.03), s: 0.045, g: rnd(0.012, 0.018), a: 0.6, life: rnd(4.5, 6.5), age: 0, smoke: 1 }); }
    // the guest sways her arms; now and then she splashes
    let ra = 0.55 + 0.14 * Math.sin(t * 1.3), rx = -0.5 + 0.12 * Math.sin(t * 0.8), la = 0.55 + 0.14 * Math.sin(t * 1.3 + 1.4), lax = -0.5 + 0.12 * Math.sin(t * 0.8 + 2);
    if (t > splash.at && splash.t < 0) splash.t = t;
    if (splash.t >= 0) {
      const p = t - splash.t;
      if (p < 0.5) { const k = Math.sin(p / 0.5 * Math.PI); ra += 0.5 * k; la += 0.5 * k; }
      if (p >= 0.45 && !splash.done) {
        splash.done = true; const c = rings[0].position;
        for (const side of [-1, 1]) for (let i = 0; i < 14; i++) emit({ x: c.x + rnd(-0.15, 0.15), y: TUB.top + 0.02, z: c.z + side * rnd(0.45, 0.7), vx: rnd(-0.25, 0.25), vy: rnd(0.9, 2.0), vz: side * rnd(0.1, 0.45), s: rnd(0.03, 0.055), g: 0, a: 0.9, life: rnd(0.6, 1.1), age: 0 });
        ring(true);
      }
      if (p > 0.8) splash = { at: t + rnd(6, 14), t: -1 };
    }
    gst.ra.rotation.z = ra; gst.la.rotation.z = -la; gst.ra.rotation.x = -rx; gst.la.rotation.x = -lax;
    gst.root.position.y = 0.35 * Math.sin(t * 1.1); gst.head.rotation.y = -0.2 + 0.18 * Math.sin(t * 0.45);
    if (t - lastRing > 1.7) { lastRing = t; ring(false); }
    for (const r of rings) { const u = r.userData; u.age += dt; const k = u.age / u.life; if (!(k < 1)) { r.material.opacity = 0; continue; } r.material.opacity = (u.big ? 0.8 : 0.5) * (1 - k); r.scale.setScalar(0.42 + k * (u.big ? 0.75 : 0.45)); }
    // the llama scans the deck left to right, shades catching the light
    if (t > scan.next) { scan.side = -scan.side; scan.target = scan.side * rnd(0.45, 0.7); scan.next = t + rnd(2.5, 4.5); }
    scan.yaw = ease(scan.yaw, scan.target, dt * 1.4);
    const shine = Math.max(0, 1 - Math.abs(scan.yaw - 0.42) / 0.16); tintShades(shine);
    lam.heads.forEach(h => { h.rotation.y = -scan.yaw; h.rotation.x = 0.04 * Math.sin(t * 0.7); });
    // glints: Menachem's shades when he looks towards the light, his chain now and then, the llama's shades mid scan
    spark(g1, cap.lens, Math.max(0, 1 - Math.abs(look.yaw + 0.55) / 0.14), 0.42);
    spark(g2, cap.chain, Math.max(0, (Math.sin(t * 0.55 + 0.6) - 0.9) / 0.1), 0.36);
    spark(g3, lam.lens, shine > 0.3 ? (shine - 0.3) / 0.7 : 0, 0.32);
    spark(glow, cap.ember, 0.3 * hot, 0.22 + 0.1 * hot);
    bub.forEach((b, i) => { b.y += b.v * dt; if (b.y > TUB.top + 0.04) newBub(b); bp[i * 3] = b.x + Math.sin(t * 3 + b.ph) * 0.03; bp[i * 3 + 1] = b.y; bp[i * 3 + 2] = b.z + Math.cos(t * 2.6 + b.ph) * 0.03; });
    bg.attributes.position.needsUpdate = true;
    // particles
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.age += dt; const k = q.age / q.life; if (k >= 1) { parts.splice(i, 1); continue; }
      if (q.smoke) { q.x += (q.vx + 0.05 * Math.sin(q.age * 1.7 + i)) * dt; q.s += q.g * dt; } else { q.vy -= 2.6 * dt; q.x += q.vx * dt; if (q.y < TUB.top && q.vy < 0) { parts.splice(i, 1); continue; } }
      q.y += q.vy * dt; q.z += q.vz * dt;
      const c = q.smoke ? (125 + 70 * k) / 255 : 0.93, a = q.smoke ? q.a * Math.pow(1 - k, 1.3) : q.a * (1 - k);
      pp[n * 3] = q.x; pp[n * 3 + 1] = q.y; pp[n * 3 + 2] = q.z; pc[n * 4] = c; pc[n * 4 + 1] = c + (q.smoke ? 0 : 0.04); pc[n * 4 + 2] = c + (q.smoke ? 0 : 0.07); pc[n * 4 + 3] = a; ps[n] = q.s; n++;
    }
    pg.setDrawRange(0, n); pg.attributes.position.needsUpdate = pg.attributes.aCol.needsUpdate = pg.attributes.aSize.needsUpdate = true;
  };
  return crew;
}

const FOG_V = '#include <fog_pars_vertex>\n', FOG_F = '#include <fog_pars_fragment>\n';
function shader(o) {
  o.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]);
  Object.assign(o.uniforms, o.u); delete o.u; o.fog = true;
  return new THREE.ShaderMaterial(o);
}

function buildPlants(list, tex, time) {
  const COL = { kelp_plant: 0, kelp: 1, seagrass: 2, tall_bottom: 3, tall_top: 4 }, FR = [20, 20, 18, 19, 19];
  const p = [], u = [], a = [], idx = [];
  const quad = (v, col, root, ph, k) => {
    const b = p.length / 3, f = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < 4; i++) { p.push(v[i][0], v[i][1], v[i][2]); u.push((col + 0.01 + f[i][0] * 0.98) / 5, f[i][1]); a.push(FR[col], Math.min(0.55, (v[i][1] - root) * k), ph); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const pl of list) {
    const { x, y, z } = pl, ph = hash2(x, z) * 6.283;
    if (pl.t === 'kelp') {
      for (let i = 0; i < pl.h; i++) { const c = i === pl.h - 1 ? COL.kelp : COL.kelp_plant, yy = y + i;
        quad([[x + 0.18, yy, z + 0.18], [x + 0.82, yy, z + 0.82], [x + 0.82, yy + 1, z + 0.82], [x + 0.18, yy + 1, z + 0.18]], c, y, ph, 0.05);
        quad([[x + 0.18, yy, z + 0.82], [x + 0.82, yy, z + 0.18], [x + 0.82, yy + 1, z + 0.18], [x + 0.18, yy + 1, z + 0.82]], c, y, ph, 0.05);
      }
    } else {
      const parts = pl.t === 'tall' ? [[COL.tall_bottom, 0], [COL.tall_top, 1]] : [[COL.seagrass, 0]];
      for (const [c, dy] of parts) { const yy = y + dy;
        for (const o of [0.25, 0.75]) {
          quad([[x, yy, z + o], [x + 1, yy, z + o], [x + 1, yy + 1, z + o], [x, yy + 1, z + o]], c, y, ph, 0.09);
          quad([[x + o, yy, z], [x + o, yy, z + 1], [x + o, yy + 1, z + 1], [x + o, yy + 1, z]], c, y, ph, 0.09);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(idx);
  const mat = shader({
    u: { map: { value: tex }, uTime: time }, side: THREE.DoubleSide,
    vertexShader: FOG_V + `attribute vec3 aInfo; uniform float uTime; varying vec2 vUv; varying float vFr;
      void main() { vUv = uv; vFr = aInfo.x; vec3 q = position; float w = aInfo.y;
        q.x += sin(uTime * 1.25 + aInfo.z + q.y * 0.55) * w; q.z += cos(uTime * 1.05 + aInfo.z * 1.7 + q.y * 0.45) * w * 0.7;
        vec4 mvPosition = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: FOG_F + `uniform sampler2D map; uniform float uTime; varying vec2 vUv; varying float vFr;
      void main() { float fr = floor(mod(uTime * 10.0, vFr));
        vec4 c = texture2D(map, vec2(vUv.x, 1.0 - (fr + 1.0 - clamp(vUv.y, 0.01, 0.99)) / 20.0));
        if (c.a < 0.4) discard; gl_FragColor = vec4(c.rgb, 1.0);
        #include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}

/* ---------- mobs: Java Edition model parts, merged per species, animated in the vertex shader ---------- */
// boxes are [u, v, x, y, z, dx, dy, dz] in model pixels (y down), exactly as in the game's layer definitions
function mobGeo(tw, th, parts) {
  const P = [], N = [], U = [], PV = [], AX = [], AN = [], idx = [], v3 = new THREE.Vector3();
  for (const part of parts) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.rot || [0, 0, 0]), 'ZYX')), at = part.at;
    const an = part.anim || {}, axis = new THREE.Vector3(...(an.axis || [0, 0, 0])).applyQuaternion(q);
    const push = (c, n, uvs, flip, off) => {
      const b = P.length / 3;
      for (let k = 0; k < 4; k++) {
        v3.set(c[k][0] + n[0] * off, c[k][1] + n[1] * off, c[k][2] + n[2] * off).applyQuaternion(q); P.push(v3.x + at[0], v3.y + at[1], v3.z + at[2]);
        v3.set(n[0], n[1], n[2]).multiplyScalar(flip ? -1 : 1).applyQuaternion(q); N.push(v3.x, v3.y, v3.z);
        U.push(uvs[k][0] / tw, 1 - uvs[k][1] / th); PV.push(at[0], at[1], at[2]); AX.push(axis.x, axis.y, axis.z);
        AN.push(an.base || 0, an.amp || 0, an.freq || 0, an.phase || 0, an.aux || 0);
      }
      if (flip) idx.push(b, b + 2, b + 1, b, b + 3, b + 2); else idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (const [u, v, x, y, z, dx, dy, dz] of part.boxes) {
      const x1 = x + dx, y1 = y + dy, z1 = z + dz;
      const V = [null, [x, y, z], [x1, y, z], [x1, y1, z], [x, y1, z], [x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]];
      const face = (ids, ua, va, ub, vb, n) => ({ c: ids.map(i => V[i]), uv: [[ub, va], [ua, va], [ua, vb], [ub, vb]], n });
      const F = [   // same order and texture layout as ModelPart.Cube
        face([6, 2, 3, 7], u + dz + dx, v + dz, u + dz + dx + dz, v + dz + dy, [1, 0, 0]),
        face([1, 5, 8, 4], u, v + dz, u + dz, v + dz + dy, [-1, 0, 0]),
        face([6, 5, 1, 2], u + dz, v, u + dz + dx, v + dz, [0, -1, 0]),
        face([3, 4, 8, 7], u + dz + dx, v + dz, u + dz + dx + dx, v, [0, 1, 0]),
        face([2, 1, 4, 3], u + dz, v + dz, u + dz + dx, v + dz + dy, [0, 0, -1]),
        face([5, 6, 7, 8], u + dz + dx + dz, v + dz, u + dz + dx + dz + dx, v + dz + dy, [0, 0, 1]),
      ];
      const flat = dx === 0 ? 0 : dy === 0 ? 1 : dz === 0 ? 2 : -1;
      if (flat < 0) { for (const f of F) push(f.c, f.n, f.uv, false, 0); continue; }
      // a flat part: the game draws both faces in the same place with no culling, and the later one wins where it is opaque
      const lose = F[flat * 2], win = F[flat * 2 + 1], e = 0.012;
      push(lose.c, lose.n, lose.uv, false, 0); push(lose.c, lose.n, lose.uv, true, 0);
      push(win.c, win.n, win.uv, false, e); push(win.c, win.n, win.uv, true, -e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(PV, 3));
  g.setAttribute('aAxis', new THREE.Float32BufferAttribute(AX, 3));
  const an = new THREE.InterleavedBuffer(new Float32Array(AN), 5);
  g.setAttribute('aAnim', new THREE.InterleavedBufferAttribute(an, 4, 0));
  g.setAttribute('aAux', new THREE.InterleavedBufferAttribute(an, 1, 4));
  g.setIndex(idx);
  return g;
}
const Q4 = Math.PI / 4, H = Math.PI / 2;
const wag = (amp, freq = 0.6) => ({ axis: [0, 1, 0], amp: -amp, freq });
const MODELS = {
  cod: () => mobGeo(32, 32, [
    { at: [0, 22, 0], boxes: [[0, 0, -1, -2, 0, 2, 4, 7], [11, 0, -1, -2, -3, 2, 4, 3]] },
    { at: [0, 22, -3], boxes: [[0, 0, -1, -2, -1, 2, 3, 1]] },
    { at: [-1, 23, 0], rot: [0, 0, -Q4], boxes: [[22, 1, -2, 0, -1, 2, 0, 2]] },
    { at: [1, 23, 0], rot: [0, 0, Q4], boxes: [[22, 4, 0, 0, -1, 2, 0, 2]] },
    { at: [0, 22, 7], boxes: [[22, 3, 0, -2, 0, 0, 4, 4]], anim: wag(0.45) },
    { at: [0, 20, 0], boxes: [[20, -6, 0, -1, -1, 0, 1, 6]] },
  ]),
  salmon: () => mobGeo(32, 32, [
    { at: [0, 20, 0], boxes: [[0, 0, -1.5, -2.5, 0, 3, 5, 8], [22, 0, -1, -2, -3, 2, 4, 3], [2, 1, 0, -4.5, 5, 0, 2, 3]] },
    { at: [0, 20, 8], boxes: [[0, 13, -1.5, -2.5, 0, 3, 5, 8], [20, 10, 0, -2.5, 8, 0, 5, 6], [0, 2, 0, -4.5, -1, 0, 2, 4]], anim: wag(0.25) },
    { at: [-1.5, 21.5, 0], rot: [0, 0, -Q4], boxes: [[-4, 0, -2, 0, 0, 2, 0, 2]] },
    { at: [1.5, 21.5, 0], rot: [0, 0, Q4], boxes: [[0, 0, 0, 0, 0, 2, 0, 2]] },
  ]),
  tropical_a: () => mobGeo(32, 32, [   // the small body: kob, sunstreak, snooper, dasher, brinely, spotty
    { at: [0, 22, 0], boxes: [[0, 0, -1, -1.5, -3, 2, 3, 6]] },
    { at: [0, 22, 3], boxes: [[22, -6, 0, -1.5, 0, 0, 3, 6]], anim: wag(0.45) },
    { at: [-1, 22.5, 0], rot: [0, Q4, 0], boxes: [[2, 16, -2, -1, 0, 2, 2, 0]] },
    { at: [1, 22.5, 0], rot: [0, -Q4, 0], boxes: [[2, 12, 0, -1, 0, 2, 2, 0]] },
    { at: [0, 20.5, -3], boxes: [[10, -5, 0, -3, 0, 0, 3, 6]] },
  ]),
  tropical_b: () => mobGeo(32, 32, [   // the large body: flopper, stripey, glitter, blockfish, betty, clayfish
    { at: [0, 19, 0], boxes: [[0, 20, -1, -3, -3, 2, 6, 6]] },
    { at: [0, 19, 3], boxes: [[21, 16, 0, -3, 0, 0, 6, 5]], anim: wag(0.45) },
    { at: [-1, 20, 0], rot: [0, Q4, 0], boxes: [[2, 16, -2, 0, 0, 2, 2, 0]] },
    { at: [1, 20, 0], rot: [0, -Q4, 0], boxes: [[2, 12, 0, 0, 0, 2, 2, 0]] },
    { at: [0, 16, -3], boxes: [[20, 11, 0, -4, 0, 0, 4, 6]] },
    { at: [0, 22, -3], boxes: [[20, 21, 0, 0, 0, 0, 4, 6]] },
  ]),
  puffer_small: () => mobGeo(32, 32, [
    { at: [0, 23, 0], boxes: [[0, 27, -1.5, -2, -1.5, 3, 2, 3]] },
    { at: [0, 20, 0], boxes: [[24, 6, -1.5, 0, -1.5, 1, 1, 1], [28, 6, 0.5, 0, -1.5, 1, 1, 1]] },
    { at: [0, 22, 1.5], boxes: [[-3, 0, -1.5, 0, 0, 3, 0, 3]] },
    { at: [-1.5, 22, -1.5], boxes: [[25, 0, -1, 0, 0, 1, 0, 2]], anim: { axis: [0, 0, 1], base: -0.2, amp: 0.4, freq: 0.2 } },
    { at: [1.5, 22, -1.5], boxes: [[25, 0, 0, 0, 0, 1, 0, 2]], anim: { axis: [0, 0, 1], base: 0.2, amp: -0.4, freq: 0.2 } },
  ]),
  puffer_mid: () => mobGeo(32, 32, [
    { at: [0, 22, 0], boxes: [[12, 22, -2.5, -5, -2.5, 5, 5, 5]] },
    { at: [-2.5, 17, -1.5], boxes: [[24, 0, -2, 0, 0, 2, 0, 2]], anim: { axis: [0, 0, 1], base: -0.2, amp: 0.4, freq: 0.2 } },
    { at: [2.5, 17, -1.5], boxes: [[24, 3, 0, 0, 0, 2, 0, 2]], anim: { axis: [0, 0, 1], base: 0.2, amp: -0.4, freq: 0.2 } },
    { at: [0, 17, -2.5], rot: [Q4, 0, 0], boxes: [[15, 16, -2.5, -1, 0, 5, 1, 1]] },
    { at: [0, 17, 2.5], rot: [-Q4, 0, 0], boxes: [[10, 16, -2.5, -1, -1, 5, 1, 1]] },
    { at: [-2.5, 22, -2.5], rot: [0, -Q4, 0], boxes: [[8, 16, -1, -5, 0, 1, 5, 1]] },
    { at: [-2.5, 22, 2.5], rot: [0, Q4, 0], boxes: [[8, 16, -1, -5, 0, 1, 5, 1]] },
    { at: [2.5, 22, 2.5], rot: [0, -Q4, 0], boxes: [[4, 16, 0, -5, 0, 1, 5, 1]] },
    { at: [2.5, 22, -2.5], rot: [0, Q4, 0], boxes: [[0, 16, 0, -5, 0, 1, 5, 1]] },
    { at: [0, 22, 2.5], rot: [Q4, 0, 0], boxes: [[8, 22, 0, 0, 0, 1, 1, 1]] },
    { at: [0, 22, -2.5], rot: [-Q4, 0, 0], boxes: [[17, 16, -2.5, 0, 0, 5, 1, 1]] },
  ]),
  puffer_big: () => mobGeo(32, 32, [
    { at: [0, 22, 0], boxes: [[0, 0, -4, -8, -4, 8, 8, 8]] },
    { at: [-4, 15, -2], boxes: [[24, 0, -2, 0, -1, 2, 1, 2]], anim: { axis: [0, 0, 1], base: -0.2, amp: 0.4, freq: 0.2 } },
    { at: [4, 15, -2], boxes: [[24, 3, 0, 0, -1, 2, 1, 2]], anim: { axis: [0, 0, 1], base: 0.2, amp: -0.4, freq: 0.2 } },
    { at: [0, 14, -4], rot: [Q4, 0, 0], boxes: [[15, 17, -4, -1, 0, 8, 1, 0]] },
    { at: [0, 14, 0], boxes: [[14, 16, -4, -1, 0, 8, 1, 1]] },
    { at: [0, 14, 4], rot: [-Q4, 0, 0], boxes: [[23, 18, -4, -1, 0, 8, 1, 0]] },
    { at: [-4, 22, -4], rot: [0, -Q4, 0], boxes: [[5, 17, -1, -8, 0, 1, 8, 0]] },
    { at: [4, 22, -4], rot: [0, Q4, 0], boxes: [[1, 17, 0, -8, 0, 1, 8, 0]] },
    { at: [0, 22, -4], rot: [-Q4, 0, 0], boxes: [[15, 20, -4, 0, 0, 8, 1, 0]] },
    { at: [0, 22, 0], boxes: [[15, 20, -4, 0, 0, 8, 1, 0]] },
    { at: [0, 22, 4], rot: [Q4, 0, 0], boxes: [[15, 20, -4, 0, 0, 8, 1, 0]] },
    { at: [-4, 22, 4], rot: [0, Q4, 0], boxes: [[9, 17, -1, -8, 0, 1, 8, 0]] },
    { at: [4, 22, 4], rot: [0, -Q4, 0], boxes: [[9, 17, 0, -8, 0, 1, 8, 0]] },
  ]),
  squid: () => {
    const parts = [{ at: [0, 8, 0], boxes: [[0, 0, -6, -8, -6, 12, 16, 12]] }];
    for (let i = 0; i < 8; i++) { const d = i * Math.PI * 2 / 8;
      parts.push({ at: [Math.cos(d) * 5, 15, Math.sin(d) * 5], rot: [0, i * Math.PI * -2 / 8 + H, 0], boxes: [[48, 0, -1, 0, -1, 2, 18, 2]], anim: { axis: [1, 0, 0], aux: 1 } }); }
    return mobGeo(64, 32, parts);
  },
  turtle: () => {
    const leg = (ph, a) => ({ axis: a, amp: 0.5, freq: 0.4, phase: ph + H });
    return mobGeo(128, 64, [
      { at: [0, 19, -10], boxes: [[3, 0, -3, -1, -3, 6, 5, 6]] },
      { at: [0, 11, -10], rot: [H, 0, 0], boxes: [[7, 37, -9.5, 3, -10, 19, 20, 6], [31, 1, -5.5, 3, -13, 11, 18, 3]] },
      { at: [-3.5, 22, 11], boxes: [[1, 23, -2, 0, 0, 4, 1, 10]], anim: leg(0, [1, 0, 0]) },
      { at: [3.5, 22, 11], boxes: [[1, 12, -2, 0, 0, 4, 1, 10]], anim: leg(Math.PI, [1, 0, 0]) },
      { at: [-5, 21, -4], boxes: [[27, 30, -13, 0, -2, 13, 1, 5]], anim: leg(Math.PI, [0, 0, 1]) },
      { at: [5, 21, -4], boxes: [[27, 24, 0, 0, -2, 13, 1, 5]], anim: leg(0, [0, 0, 1]) },
    ]);
  },
};
const MOB_V = FOG_V + `attribute vec3 aPivot, aAxis; attribute vec4 aAnim; attribute float aAux; attribute vec2 iT; attribute vec3 iColA; attribute vec4 iColB;
  varying vec2 vUv; varying float vShade; varying vec3 vA; varying vec4 vB;
  vec3 turn(vec3 p, vec3 k, float a) { float c = cos(a), s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c); }
  void main() { vUv = uv; vA = iColA; vB = iColB; vec3 p = position, n = normal;
    float a = aAnim.x + aAnim.y * sin(iT.x * aAnim.z + aAnim.w) + aAux * iT.y;
    if (dot(aAxis, aAxis) > 0.5) { p = turn(p - aPivot, aAxis, a) + aPivot; n = turn(n, aAxis, a); }
    vec3 q = vec3(-p.x, 24.0 - p.y, p.z) / 16.0; vec3 wn = normalize(mat3(instanceMatrix) * vec3(-n.x, -n.y, n.z));
    vShade = 0.66 + 0.34 * clamp(wn.y * 0.6 + abs(wn.z) * 0.25 + 0.5, 0.0, 1.0);
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const MOB_F = FOG_F + `uniform sampler2D map; uniform sampler2D map2; uniform float uGlow; varying vec2 vUv; varying float vShade; varying vec3 vA; varying vec4 vB;
  void main() { vec4 c = texture2D(map, vUv); c.rgb *= vA;
    #ifdef PATTERN
      vec4 p = texture2D(map2, vec2(fract(vUv.x), (fract(vUv.y) + 5.0 - vB.a) / 6.0)); c = vec4(mix(c.rgb, p.rgb * vB.rgb, p.a), max(c.a, p.a));
    #endif
    if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb * mix(vShade, 1.0, uGlow), 1.0);
    #ifdef USE_FOG
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - uGlow * 0.45); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
    #endif
  }`;
function mobMesh(geo, tex, n, o = {}) {
  const g = geo.clone();
  const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4);
  t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', t); g.setAttribute('iColA', a); g.setAttribute('iColB', b);
  const mat = shader({ u: { map: { value: tex }, map2: { value: o.pattern || tex }, uGlow: { value: o.glow ? 1 : 0 } }, vertexShader: MOB_V, fragmentShader: MOB_F, defines: o.pattern ? { PATTERN: 1 } : {} });
  const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData = { t, a, b };
  return m;
}

// the sixteen dye colours, and the named tropical fish the game spawns most ([body, pattern, base, pattern colour])
const DYE = { white: 0xF9FFFE, orange: 0xF9801D, magenta: 0xC74EBD, light_blue: 0x3AB3DA, yellow: 0xFED83D, lime: 0x80C71F, pink: 0xF38BAA, gray: 0x474F52, light_gray: 0x9D9D97, cyan: 0x169C9C, purple: 0x8932B8, blue: 0x3C44AA, brown: 0x835432, green: 0x5E7C16, red: 0xB02E26, black: 0x1D1D21 };
const KINDS_A = [[0, 'orange', 'white'], [0, 'red', 'white'], [1, 'blue', 'gray'], [1, 'gray', 'white'], [2, 'gray', 'red'], [3, 'cyan', 'pink'], [3, 'cyan', 'yellow'], [4, 'lime', 'light_blue'], [5, 'pink', 'light_blue'], [5, 'white', 'yellow']];
const KINDS_B = [[1, 'orange', 'gray'], [0, 'gray', 'blue'], [0, 'white', 'yellow'], [0, 'yellow', 'yellow'], [5, 'white', 'gray'], [5, 'white', 'red'], [5, 'white', 'orange'], [3, 'purple', 'yellow'], [3, 'red', 'white'], [2, 'white', 'gray'], [4, 'red', 'white']];

async function start() {
  const lite = Math.min(innerWidth, screen.width || 1e9) < 700;
  const [info, model, atlas, plantsTex, waterTex, cloudTex, cod, salmon, puffer, tropA, tropB, patA, patB, squid, glow, turtle] = await Promise.all([
    fetch(A + 'blocks.json' + VER).then(r => r.json()), fetch('/assets/yacht-model.json').then(r => r.json()),
    loadTex('blocks'), loadTex('plants'), loadTex('water'), loadTex('clouds', true), loadTex('cod', true), loadTex('salmon', true), loadTex('pufferfish', true),
    loadTex('tropical_a', true), loadTex('tropical_b', true), loadTex('tropical_a_patterns'), loadTex('tropical_b_patterns'), loadTex('squid', true), loadTex('glow_squid', true), loadTex('turtle', true)]);
  const bubbleT = await loadTex('bubble');
  const [capT, guestT, llamaT, decorT] = await Promise.all(['/assets/yacht/captain.png', '/assets/yacht/babe.png', '/assets/yacht/llama.png', '/assets/menachem/llama-decor.png'].map(loadSkin));

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.08, 2600);
  const SKY = C(0x7ba9ff), HAZE = C(0xc3dbff), SEA_HI = C(0x55c3f2), SEA_LO = C(0x2c9fe2);
  scene.fog = new THREE.Fog(HAZE.clone(), 60, 420);
  scene.background = HAZE.clone();
  const time = { value: 0 };

  // sky dome and the flat Minecraft clouds
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 16, 8), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: SKY }, b: { value: HAZE } },
    vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 a, b; varying float h; void main() { gl_FragColor = vec4(mix(b, a, smoothstep(0.0, 0.32, h)), 1.0); }' }));
  cloudTex.repeat.set(1, 1);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(3072, 3072).rotateX(H), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, alphaTest: 0.5, fog: false, color: C(0xffffff), side: THREE.DoubleSide }));
  clouds.position.set(-200, 128, 0);
  const above = new THREE.Group(); above.add(sky, clouds); scene.add(above);

  const solidMat = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5 });
  const glassMat = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false });
  const yacht = buildYacht(model, info, solidMat, glassMat); scene.add(yacht);
  const reef = buildReef(info, lite, solidMat);
  scene.add(reef.mesh, buildPlants(reef.plants, plantsTex, time));

  // the water surface: the game's animated still-water texture in the warm ocean tint, seen from both sides
  const waterMat = (top, alpha) => shader({
    u: { map: { value: waterTex }, uTime: time, tint: { value: C(0x43d5ee) }, deepTint: { value: C(top) }, uA: { value: alpha } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: FOG_V + `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader: FOG_F + `uniform sampler2D map; uniform float uTime; uniform vec3 tint, deepTint; uniform float uA; varying vec3 vW;
      void main() { float fr = floor(mod(uTime * 10.0, 32.0)); vec2 f = fract(vW.xz);
        vec4 c = texture2D(map, vec2(f.x, 1.0 - (fr + clamp(f.y, 0.01, 0.99)) / 32.0));
        vec3 col = c.rgb * deepTint * 1.22; float a = uA;
        if (!gl_FrontFacing) { col = c.rgb * tint * 1.18; float d = length(vW.xz - cameraPosition.xz); col = mix(vec3(0.86, 0.98, 1.0), col * 1.25, smoothstep(1.0, 16.0, d) * 0.7 + 0.3); a = 0.92; }
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-H), waterMat(0x3f76e4, 0.88));
  water.position.set(-70, WL, 0); water.renderOrder = 2; scene.add(water);

  // light shafts from the surface
  const under = new THREE.Group(); scene.add(under);
  if (!lite) {
    const R = rng(7), p = [], u = [], ph = [], idx = [], side = new THREE.Vector3(VIEW.z, 0, -VIEW.x).normalize();
    for (let i = 0; i < 26; i++) {
      const d = 7 + R() * 44, s = (R() - 0.5) * d * 1.9, w = 1.2 + R() * 3.6, len = 17 + R() * 6, b = p.length / 3, phase = R() * 6.28;
      const cx = END.x + VIEW.x * d + side.x * s, cz = END.z + VIEW.z * d + side.z * s, lx = -3.2, lz = 1.6;
      for (const [uu, vv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        p.push(cx + side.x * (uu - 0.5) * w + lx * vv, WL - len * vv, cz + side.z * (uu - 0.5) * w + lz * vv); u.push(uu, vv); ph.push(phase);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1)); g.setIndex(idx);
    const rays = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float ph; varying vec2 vUv; varying float vP; void main() { vUv = uv; vP = ph; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vP;
        void main() { float e = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x), f = pow(1.0 - vUv.y, 1.4) * smoothstep(0.0, 0.04, vUv.y);
          float fl = 0.6 + 0.4 * sin(uTime * 0.7 + vP + vUv.x * 3.0) * sin(uTime * 0.43 + vP * 2.0);
          gl_FragColor = vec4(vec3(0.85, 1.0, 0.95) * e * f * fl * 0.2, 1.0); }` }));
    rays.frustumCulled = false; rays.renderOrder = 3; under.add(rays); under.userData.rays = rays;
  }

  // drifting specks, and the glow around sea pickles
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  {
    const n = lite ? 90 : 260, R = rng(11), p = new Float32Array(n * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < n * 3; i++) p[i] = R() * 28;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const specks = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: time, uScale: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime, uScale; varying float vA;
        void main() { vec3 q = position + vec3(sin(uTime * 0.3 + position.y) * 0.4, uTime * 0.22, cos(uTime * 0.25 + position.x) * 0.4);
          q = mod(q - cameraPosition + 14.0, 28.0) - 14.0 + cameraPosition; vec4 mv = viewMatrix * vec4(q, 1.0);
          vA = (q.y < ${WL.toFixed(3)} - 0.3 ? 1.0 : 0.0) * smoothstep(14.0, 9.0, -mv.z) * smoothstep(0.4, 1.5, -mv.z);
          gl_PointSize = uScale * 0.055 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.92, 1.0, 1.0, 0.7 * vA); }' }));
    specks.frustumCulled = false; specks.renderOrder = 4; under.add(specks); under.userData.specks = specks;
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(reef.pickles, 3));
    const halo = new THREE.Points(pg, new THREE.PointsMaterial({ map: dot, color: C(0xc8ff7a), size: 2.6, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
    halo.renderOrder = 4; under.add(halo);
  }
  // the hot tub: water in the sunken pit at the stern, and the crew around it
  const crew = buildCrew(scene, capT, guestT, llamaT, decorT, dot, waterMat(0x58c8f0, 0.62), bubbleT);
  {
    const p = [], idx = [];
    p.push(TUB.x0, TUB.top, TUB.z1, TUB.x1, TUB.top, TUB.z1, TUB.x1, TUB.top, TUB.z0, TUB.x0, TUB.top, TUB.z0); idx.push(0, 1, 2, 0, 2, 3);
    const g = crew.userData.tubMesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
    crew.userData.tubMesh.renderOrder = 4; crew.add(crew.userData.tubMesh);
  }

  /* ---- the swimmers ---- */
  const R = rng(99), rnd = (a, b) => a + R() * (b - a);
  const ZONE = { c: END.clone().addScaledVector(VIEW, lite ? 11 : 14), hx: lite ? 12 : 18, hz: lite ? 12 : 16, y0: FLOOR + 3.2, y1: WL - 2.2 };
  ZONE.c.y = (ZONE.y0 + ZONE.y1) / 2;
  const fishKinds = {
    cod: { mesh: mobMesh(MODELS.cod(), cod, lite ? 7 : 14), speed: 1.25, turn: 1.6 },
    salmon: { mesh: mobMesh(MODELS.salmon(), salmon, lite ? 3 : 6), speed: 1.6, turn: 1.2 },
    tropA: { mesh: mobMesh(MODELS.tropical_a(), tropA, lite ? 12 : 26, { pattern: patA }), speed: 1.05, turn: 2.4 },
    tropB: { mesh: mobMesh(MODELS.tropical_b(), tropB, lite ? 8 : 16, { pattern: patB }), speed: 0.95, turn: 2.1 },
    turtle: { mesh: mobMesh(MODELS.turtle(), turtle, lite ? 1 : 2), speed: 0.8, turn: 0.5, wagRate: 0.55 },
  };
  const fish = [], schools = [], poolA = KINDS_A.slice(), poolB = KINDS_B.slice();
  const newSchool = (kind, n, spread, depth) => {
    const s = { p: new THREE.Vector3(ZONE.c.x + rnd(-1, 1) * ZONE.hx, 0, ZONE.c.z + rnd(-1, 1) * ZONE.hz), yaw: rnd(0, 6.28), w: rnd(0, 9), y: depth, ph: rnd(0, 9), speed: fishKinds[kind].speed * rnd(0.85, 1.15) };
    s.p.y = depth; schools.push(s);
    const pool = kind === 'tropA' ? poolA : kind === 'tropB' ? poolB : null, k = pool ? pool.splice(Math.floor(R() * pool.length), 1)[0] : null;
    for (let i = 0; i < n; i++) {
      const K = fishKinds[kind], id = K.n = (K.n || 0) + 1;
      if (id > K.mesh.count) return;
      const off = new THREE.Vector3(rnd(-1, 1), rnd(-0.45, 0.45), rnd(-1, 1)).multiplyScalar(spread);
      const f = { K, i: id - 1, s, off, p: s.p.clone().add(off), yaw: s.yaw + rnd(-0.5, 0.5), pitch: 0, roll: 0, sp: rnd(0.9, 1.15), age: rnd(0, 100), ph: rnd(0, 9) };
      if (k) { const mix = R() < 0.14 ? (kind === 'tropA' ? KINDS_A : KINDS_B)[Math.floor(R() * 10)] : k, a = C(DYE[mix[1]]), b = C(DYE[mix[2]]);
        K.mesh.userData.a.setXYZ(f.i, a.r, a.g, a.b); K.mesh.userData.b.setXYZW(f.i, b.r, b.g, b.b, mix[0]); }
      fish.push(f);
    }
  };
  const depth = () => rnd(ZONE.y0, ZONE.y1);
  if (lite) { newSchool('tropA', 7, 1.3, depth()); newSchool('tropA', 5, 1.1, depth()); newSchool('tropB', 5, 1.5, depth()); newSchool('tropB', 3, 1.2, depth()); newSchool('cod', 7, 1.8, depth()); newSchool('salmon', 3, 2, depth()); newSchool('turtle', 1, 0, depth()); }
  else {
    for (const n of [8, 7, 6, 3, 2]) newSchool('tropA', n, 0.9 + n * 0.09, depth());
    for (const n of [6, 5, 3, 1, 1]) newSchool('tropB', n, 1 + n * 0.12, depth());
    newSchool('cod', 8, 2.1, depth()); newSchool('cod', 6, 1.8, depth());
    newSchool('salmon', 4, 2.4, depth()); newSchool('salmon', 2, 1.6, depth());
    newSchool('turtle', 1, 0, WL - 4); newSchool('turtle', 1, 0, FLOOR + 5);
  }
  for (const k in fishKinds) under.add(fishKinds[k].mesh);

  // pufferfish: three models, the game swaps between them as it puffs up
  const nP = lite ? 2 : 4, puffM = [mobMesh(MODELS.puffer_small(), puffer, nP), mobMesh(MODELS.puffer_mid(), puffer, nP), mobMesh(MODELS.puffer_big(), puffer, nP)];
  under.add(...puffM);
  const puffs = []; for (let i = 0; i < nP; i++) puffs.push({ p: new THREE.Vector3(ZONE.c.x + rnd(-0.7, 0.7) * ZONE.hx, rnd(ZONE.y0, ZONE.y1 - 2), ZONE.c.z + rnd(-0.7, 0.7) * ZONE.hz), yaw: rnd(0, 6.28), w: rnd(0, 9), age: rnd(0, 99), state: 0, next: rnd(4, 16), seq: 0 });
  // squid and glow squid, moving the way the game moves them: a tentacle stroke, a burst, a glide
  const nS = lite ? 2 : 4, nG = lite ? 1 : 3, squidGeo = MODELS.squid(), squidM = mobMesh(squidGeo, squid, nS), glowM = mobMesh(squidGeo, glow, nG, { glow: true });
  under.add(squidM, glowM);
  const squids = []; for (let i = 0; i < nS + nG; i++) { const g = i >= nS;
    squids.push({ m: g ? glowM : squidM, i: g ? i - nS : i, p: new THREE.Vector3(ZONE.c.x + rnd(-0.9, 0.9) * ZONE.hx, g ? rnd(ZONE.y0, ZONE.y0 + 4) : rnd(ZONE.y0 + 2, ZONE.y1 - 1), ZONE.c.z + rnd(-0.2, 1) * ZONE.hz), t: new THREE.Vector3(0, 0, 0), dir: new THREE.Vector3(0, 1, 0), mov: rnd(0, 6.28), ts: 0.12, speed: 0, rot: 0, spin: rnd(0, 6), ang: 0 }); }

  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0);
  const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const steer = (cur, want, max) => cur + Math.max(-max, Math.min(max, wrap(want - cur)));
  const inZone = (p, m = 0) => Math.abs(p.x - ZONE.c.x) < ZONE.hx - m && Math.abs(p.z - ZONE.c.z) < ZONE.hz - m;
  const place = (mesh, i, p, yaw, pitch, roll, s = 1) => { E.set(pitch, yaw, roll); Qa.setFromEuler(E); M.compose(p, Qa, V2.set(s, s, s)); mesh.setMatrixAt(i, M); };

  function swim(dt, t) {
    for (const s of schools) {
      s.w += dt; let want = s.yaw + (noise2(s.w * 0.25, s.ph) - 0.5) * 2.2;
      if (!inZone(s.p, 3)) want = Math.atan2(ZONE.c.x - s.p.x, ZONE.c.z - s.p.z);
      s.yaw = steer(s.yaw, want, 0.7 * dt);
      s.p.x += Math.sin(s.yaw) * s.speed * dt; s.p.z += Math.cos(s.yaw) * s.speed * dt;
      const ty = Math.max(reef.top(s.p.x, s.p.z) + 2.5, Math.min(ZONE.y1, s.y + Math.sin(s.w * 0.21 + s.ph) * 1.6));
      s.p.y += (ty - s.p.y) * Math.min(1, dt * 0.5);
    }
    for (const f of fish) {
      const K = f.K, s = f.s; f.age += dt * 20 * (K.wagRate || 1) * (0.8 + f.sp * 0.3);
      V.copy(f.off).applyAxisAngle(UP, s.yaw * 0.6 + Math.sin(t * 0.13 + f.ph) * 0.7).add(s.p).addScaledVector(V2.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)), 1.8);
      const here = reef.top(f.p.x, f.p.z), ahead = reef.top(f.p.x + Math.sin(f.yaw) * 1.6, f.p.z + Math.cos(f.yaw) * 1.6);
      V.y = Math.max(V.y, here + 1.3, ahead + 1.3); if (f.p.y < Math.max(here, ahead) + 0.9) f.p.y += dt * 1.6;
      const dx = V.x - f.p.x, dy = V.y - f.p.y, dz = V.z - f.p.z, d = Math.hypot(dx, dz);
      const before = f.yaw; f.yaw = steer(f.yaw, d > 0.5 ? Math.atan2(dx, dz) : s.yaw, K.turn * dt);
      f.pitch += (Math.max(-0.5, Math.min(0.5, Math.atan2(dy, d + 1.5))) - f.pitch) * Math.min(1, dt * 2.5);
      f.roll += (Math.max(-0.5, Math.min(0.5, wrap(f.yaw - before) / dt * -0.22)) - f.roll) * Math.min(1, dt * 4);
      const sp = s.speed * f.sp * (d > 3 ? 1.35 : d < 0.6 ? 0.8 : 1), ch = Math.cos(f.pitch);
      f.p.x += Math.sin(f.yaw) * ch * sp * dt; f.p.z += Math.cos(f.yaw) * ch * sp * dt; f.p.y += Math.sin(f.pitch) * sp * dt;
      const sway = K === fishKinds.turtle ? 0 : Math.sin(f.age * 0.6) * 0.07;
      // the models face -z, so yaw is turned half a circle
      place(K.mesh, f.i, V.set(f.p.x, f.p.y - 0.14, f.p.z), f.yaw + Math.PI + sway, f.pitch, f.roll);
      K.mesh.userData.t.setXY(f.i, f.age, 0);
    }
    for (const k in fishKinds) { const m = fishKinds[k].mesh; m.instanceMatrix.needsUpdate = true; m.userData.t.needsUpdate = true; }

    puffs.forEach((p, i) => {
      p.w += dt; p.age += dt * 20; p.next -= dt;
      if (p.next <= 0) { p.seq = (p.seq + 1) % 4; p.state = [0, 1, 2, 1][p.seq]; p.next = [rnd(7, 18), 0.5, rnd(3.5, 6), 0.5][p.seq]; }
      let want = p.yaw + (noise2(p.w * 0.3, i * 9.1) - 0.5) * 2; if (!inZone(p.p, 4)) want = Math.atan2(ZONE.c.x - p.p.x, ZONE.c.z - p.p.z);
      p.yaw = steer(p.yaw, want, 0.9 * dt); const sp = p.state === 2 ? 0.12 : 0.45;
      p.p.x += Math.sin(p.yaw) * sp * dt; p.p.z += Math.cos(p.yaw) * sp * dt;
      p.p.y = Math.max(reef.top(p.p.x, p.p.z) + 1.5, p.p.y + Math.sin(p.w * 0.5 + i) * 0.12 * dt);
      for (let k = 0; k < 3; k++) { place(puffM[k], i, V.set(p.p.x, p.p.y - 0.2, p.p.z), p.yaw + Math.PI, 0, 0, k === p.state ? 1 : 0.0001); puffM[k].userData.t.setXY(i, p.age, 0); }
    });
    for (const m of puffM) { m.instanceMatrix.needsUpdate = true; m.userData.t.needsUpdate = true; }

    const ticks = dt * 20;
    for (const q of squids) {
      q.mov += q.ts * ticks;
      if (q.mov > Math.PI * 2) { q.mov -= Math.PI * 2; if (R() < 0.35) q.ts = 1 / (R() + 1) * 0.2; }
      if (q.mov < Math.PI) {
        const f = q.mov / Math.PI; q.ang = Math.sin(f * f * Math.PI) * Math.PI * 0.25;
        if (f > 0.75) { q.speed = 1; q.rot = 1; } else q.rot *= Math.pow(0.8, ticks);
      } else { q.ang = 0; q.speed *= Math.pow(0.9, ticks); q.rot *= Math.pow(0.99, ticks); }
      const out = !inZone(q.p, 2) || q.p.y > ZONE.y1 + 0.5 || q.p.y < reef.top(q.p.x, q.p.z) + 2.2;
      if (q.t.lengthSq() < 0.0001 || (out && q.t.dot(V.copy(ZONE.c).sub(q.p)) < 0) || R() < 0.004 * ticks) {
        const a = out ? Math.atan2(ZONE.c.z - q.p.z, ZONE.c.x - q.p.x) + rnd(-0.6, 0.6) : rnd(0, 6.28);
        q.t.set(Math.cos(a) * 0.2, out ? Math.sign(ZONE.c.y - q.p.y) * 0.06 : -0.1 + R() * 0.2, Math.sin(a) * 0.2);
      }
      q.p.addScaledVector(q.t, q.speed * ticks * 0.42);
      V.copy(q.t).normalize(); q.dir.lerp(V, 1 - Math.pow(0.9, ticks)).normalize();
      q.spin += Math.PI * q.rot * 1.5 * ticks * 0.05;
      Qa.setFromUnitVectors(UP, q.dir); Qb.setFromAxisAngle(UP, q.spin); Qa.multiply(Qb);
      M.compose(q.p, Qa, ONE); M2.makeTranslation(0, -1, 0); M.multiply(M2); q.m.setMatrixAt(q.i, M); q.m.userData.t.setXY(q.i, 0, q.ang);
    }
    for (const m of [squidM, glowM]) { m.instanceMatrix.needsUpdate = true; m.userData.t.needsUpdate = true; }
  }

  /* ---- the camera path: [progress, position, look-at] ---- */
  const PATH = [
    [0.00, [-53.6, 16.05, 0.6], [-47.6, 15.3, -1.0]],
    [0.05, [-54.4, 16.15, 0.7], [-47.8, 15.25, -0.9]],
    [0.14, [-60.0, 16.0, 0.9], [-50, 14.2, 0]],
    [0.23, [-66.0, 14.6, 0.6], [-55, 11.4, 0]],
    [0.31, [-70.5, 12.9, 0.4], [-57, 10.3, 0]],
    [0.40, [-69.0, 9.4, 0.8], [-57, 8.8, 0.3]],
    [0.46, [-69.0, 6.6, 1.3], [-57, 5.4, 1.2]],
    [0.64, [-71.0, 0.5, 3.0], [-55, -2.5, 13]],
    [1.00, [END.x, END.y, END.z], [END.x + VIEW.x * 22, END.y + VIEW.y * 22, END.z + VIEW.z * 22]],
  ];
  const cr = (a, b, c, d, s) => 0.5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (3 * b - 3 * c + d - a) * s * s * s);
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  function pose(t, extra, sec) {
    let i = 0; while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++;
    const s = Math.max(0, Math.min(1, (t - PATH[i][0]) / (PATH[i + 1][0] - PATH[i][0])));
    const k = j => PATH[Math.max(0, Math.min(PATH.length - 1, j))];
    for (let c = 0; c < 3; c++) { pos.setComponent(c, cr(k(i - 1)[1][c], k(i)[1][c], k(i + 1)[1][c], k(i + 2)[1][c], s)); look.setComponent(c, cr(k(i - 1)[2][c], k(i)[2][c], k(i + 1)[2][c], k(i + 2)[2][c], s)); }
    const tall = Math.max(0, 1 / camera.aspect - 0.7), open = 1 - Math.min(1, t / 0.15), o2 = open * open * (3 - 2 * open);
    const back = tall * 9 * (1 - Math.min(1, t / 0.5)) * (1 - o2);   // step back on tall screens so the whole stern fits
    pos.x -= back; pos.y += back * 0.12;
    if (o2 > 0 && tall > 0) pos.addScaledVector(V.copy(pos).sub(look), tall * 0.22 * o2);
    // at the top the trade menu covers part of the screen, so the crew is framed in what is left of it
    const fov = (W < Hh ? 78 : 70) - 22 * o2; if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const shift = frameShift(); camera.setViewOffset(W, Hh, -shift[0] * o2, -shift[1] * o2, W, Hh);
    const drift = Math.min(4, extra) * 1.6; pos.addScaledVector(VIEW, drift); look.addScaledVector(VIEW, drift); pos.y -= drift * 0.2;
    const bob = (Math.sin(sec * 0.9) * 0.05 + Math.sin(sec * 0.37) * 0.04) * (1 - o2 * 0.6); pos.y += bob; look.y += bob * 0.5;
    if (Math.abs(pos.y - WL) < 0.14) pos.y = WL + (pos.y > WL ? 0.14 : -0.14);   // never sit exactly in the surface
    camera.position.copy(pos); camera.lookAt(look);
  }

  let W = 0, Hh = 0, eNow = -1, tNow = -1, onScreen = true, raf = 0, last = 0, clock = 0;
  const gap = deep.querySelector('.dive-gap'), top = deep.querySelector('.scene'), menu = deep.querySelector('.tr');
  const frameShift = () => {   // how far to slide the picture so its middle lands in the space beside (or above) the trade menu
    if (!menu) return [0, 0];
    const m = menu.getBoundingClientRect(), s = top.getBoundingClientRect();
    return m.width > W * 0.7 ? [0, (m.top - s.top - Hh) / 2 * 0.8] : [(m.left - W) / 2 * 0.8, 0];
  };
  function size() {
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    if (w === W && h === Hh) return; W = w; Hh = h;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 70; camera.updateProjectionMatrix();
    under.userData.specks.material.uniforms.uScale.value = renderer.getPixelRatio() * h / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  function progress() {
    // the dive runs from the hot tub section to the first stat section; after that the camera drifts on over the reef
    const r = deep.getBoundingClientRect(), vh = innerHeight, first = deep.querySelector('main > section.block');
    const span = first ? Math.max(vh * 0.5, first.getBoundingClientRect().top - r.top) : vh, into = -r.top;
    return [Math.max(0, Math.min(1, into / span)), Math.max(0, (into - span) / vh), r.top < vh && r.bottom > 0];
  }
  function frame(dt) {
    size();
    const [target, extra, vis] = progress();
    if (!vis && !STILL) return;
    const k = 1 - Math.exp(-dt * 6);
    tNow = tNow < 0 || STILL ? target : tNow + (target - tNow) * k;
    eNow = eNow < 0 || STILL ? extra : eNow + (extra - eNow) * k;
    clock += dt; time.value = clock;
    pose(tNow, eNow, clock);
    const sub = camera.position.y < WL;
    if (sub) {
      const d = Math.max(0, Math.min(1, (WL - camera.position.y) / 14));
      scene.fog.color.copy(SEA_HI).lerp(SEA_LO, d); scene.fog.near = lite ? 3 : 2; scene.fog.far = lite ? 40 : 50;
    } else { scene.fog.color.copy(HAZE); scene.fog.near = 60; scene.fog.far = 420; }
    scene.background.copy(scene.fog.color);
    above.visible = !sub; under.visible = sub || tNow > 0.3; if (under.userData.rays) under.userData.rays.visible = sub;
    crew.visible = !sub && tNow < 0.46; if (crew.visible) crew.userData.tick(clock, Math.min(dt, 0.05), renderer.getPixelRatio() * Hh / (2 * Math.tan(camera.fov * Math.PI / 360)));
    if (under.visible) swim(Math.min(dt, 0.05), clock);
    cloudTex.offset.x = clock * 0.0004;
    renderer.render(scene, camera);
  }
  function loop(ms) {
    raf = 0;
    if (document.hidden || !onScreen) return;
    const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms;
    frame(dt);
    raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!raf && !STILL && !document.hidden && onScreen) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; wake(); }).observe(deep);
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => { size(); });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); deep.classList.remove('live'); deep.classList.add('nogl'); });

  for (let i = 0; i < 40; i++) swim(0.05, i * 0.05);   // let the schools spread out before anyone looks
  deep.classList.add('live'); deep.classList.remove('nogl');
  sections();
  if (!STILL) frame(1 / 60);   // draw the first frame before the canvas is shown, so it fades in on the finished picture
  if (STILL) window.__dive = { frame: (dt = 0.05, n = 1) => { for (let i = 0; i < n; i++) frame(dt); }, camera, scene, renderer, fish, puffs, squids,
    view: (p, l) => { camera.clearViewOffset(); camera.position.set(...p); camera.lookAt(...l); const sub = p[1] < WL; above.visible = !sub; under.visible = true; crew.visible = !sub; renderer.render(scene, camera); } };
  else wake();
}

/* ---------- four sections: the hot tub and trades, then each stat board. A small scroll in either direction glides
   to the next one (the dive plays on the way); the trade list, the mob book and any board taller than the screen
   still scroll normally. ---------- */
function sections() {
  const els = () => [...deep.querySelectorAll('.scene, main > section.block')];
  const stops = () => els().map(e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), h: e.offsetHeight }; });
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  const here = () => { const s = stops(); let i = 0; s.forEach((x, k) => { if (x.top <= scrollY + innerHeight * 0.5) i = k; }); return [i, s]; };
  let busy = false, lock = 0, acc = 0, accT = 0, anim = 0, idle = 0;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function go(i, fromBelow, slow = 0) {
    const s = stops(); if (i < 0 || i >= s.length) return false;
    const x = s[i], tall = x.h > innerHeight + 4;
    const to = Math.max(0, Math.min(maxY(), fromBelow && tall ? x.top + x.h - innerHeight : x.top));
    const from = scrollY, d = to - from; if (Math.abs(d) < 2) return false;
    const dur = Math.min(1500, 850 + Math.abs(d) / innerHeight * 250) + slow, t0 = performance.now();
    busy = true; cancelAnimationFrame(anim);
    const step = now => { const k = Math.min(1, (now - t0) / dur); scrollTo(0, from + d * ease(k)); if (k < 1) anim = requestAnimationFrame(step); else { busy = false; lock = performance.now() + 450; } };
    anim = requestAnimationFrame(step); return true;
  }
  // inside a board taller than the screen, let the page scroll until its edge is reached
  const native = dir => { const [i, s] = here(), x = s[i]; if (x.h <= innerHeight + 4) return false; return dir > 0 ? scrollY + innerHeight < x.top + x.h - 2 : scrollY > x.top + 2; };
  const free = t => t && t.closest && (t.closest('.tr-list') || t.closest('.book-wrap'));
  // the dive between the hot tub and the first board takes 0.8 s longer than the other glides
  const move = dir => { const [i] = here(), j = i + dir; go(j, dir < 0, Math.min(i, j) === 0 ? 800 : 0); };
  addEventListener('wheel', e => {
    if (e.ctrlKey || free(e.target) || !deep.classList.contains('live')) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1); if (!dy) return;
    if (native(Math.sign(dy))) return;
    e.preventDefault();
    const now = performance.now();
    if (busy || now < lock) { if (!busy) lock = Math.min(now + 220, lock + 220); return; }   // swallow trackpad momentum after a glide
    if (now - accT > 250) acc = 0; acc += dy; accT = now;
    if (Math.abs(acc) >= 24) { acc = 0; move(Math.sign(dy)); }
  }, { passive: false });
  let ty = null;
  addEventListener('touchstart', e => { ty = free(e.target) ? null : e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => {
    if (ty === null || !deep.classList.contains('live')) return;
    const dir = Math.sign(ty - e.touches[0].clientY); if (!dir || native(dir)) return;
    e.preventDefault();
  }, { passive: false });
  addEventListener('touchend', e => {
    if (ty === null) return; const dy = ty - e.changedTouches[0].clientY; ty = null;
    if (Math.abs(dy) > 36 && !busy && !native(Math.sign(dy))) move(Math.sign(dy));
  });
  addEventListener('keydown', e => {
    if (!deep.classList.contains('live') || e.target.closest('input, textarea, select, [contenteditable]') || !document.getElementById('book').hidden) return;
    const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); go(e.key === 'Home' ? 0 : stops().length - 1, e.key === 'End'); return; }
    if (!dir || native(dir)) return;
    e.preventDefault(); if (!busy) move(dir);
  });
  // after dragging the scrollbar, settle on the nearest section
  addEventListener('scroll', () => {
    if (busy) return; clearTimeout(idle);
    idle = setTimeout(() => {
      if (busy || ty !== null) return; const [i, s] = here(), x = s[i];
      if (x.h > innerHeight + 4 && scrollY >= x.top - 2 && scrollY + innerHeight <= x.top + x.h + 2) return;
      let best = 0; s.forEach((y, k) => { if (Math.abs(y.top - scrollY) < Math.abs(s[best].top - scrollY)) best = k; });
      go(best, false);
    }, 220);
  }, { passive: true });
}

if (deep && cv) start().catch(e => { deep.classList.remove('live'); deep.classList.add('nogl'); console.warn('dive:', e); });
