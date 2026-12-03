// Captain Menachem and his two trader llamas, built from their in-game skins, turning slowly.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const box = document.getElementById('menachem3d');
if (box) start().catch(() => box.classList.add('fallback'));

// One Minecraft model cube: texture offset (u,v), size (w,h,d), origin corner in model units (y down),
// inflate, mirror. Returns a BufferGeometry in three.js space (x and y flipped, front facing -z).
function cube(tex, u, v, x, y, z, w, h, d, grow = 0, mirror = false) {
  const [TW, TH] = tex;
  const x0 = -(x + w + grow), x1 = -(x - grow), y0 = -(y + h + grow), y1 = -(y - grow), z0 = z - grow, z1 = z + d + grow;
  const r = (a, b, c, e) => [a, b, c, e];
  let right = r(u, v + d, d, h), left = r(u + d + w, v + d, d, h);
  if (mirror) [right, left] = [left, right];
  const faces = [
    { rect: r(u + d, v + d, w, h), c: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]] },   // front (-z)
    { rect: right, c: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]] },                // +x
    { rect: left, c: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]] },                 // -x
    { rect: r(u + 2 * d + w, v + d, w, h), c: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]] }, // back (+z)
    { rect: r(u + d, v, w, d), c: [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0]] },       // top
    { rect: r(u + d + w, v, w, d), c: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]] },   // bottom
  ];
  const pos = [], uv = [], idx = [];
  faces.forEach((f, i) => {
    let [fu, fv, fw, fh] = f.rect;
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

// A model part: pivot in model units (y down) and rotation (radians, Minecraft order Z, Y, X).
function part(parent, pivot = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(-pivot[0], -pivot[1], pivot[2]);
  g.rotation.order = 'ZYX';
  g.rotation.set(-rot[0], -rot[1], rot[2]);
  parent.add(g); return g;
}

function mat(t) {
  return new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
}

function villager(t) {
  const T = [64, 64], m = mat(t), root = new THREE.Group();
  const add = (p, ...a) => p.add(new THREE.Mesh(cube(T, ...a), m));
  const head = part(root);
  add(head, 0, 0, -4, -10, -4, 8, 10, 8);
  const hat = part(head); add(hat, 32, 0, -4, -10, -4, 8, 10, 8, 0.51);
  const rim = part(hat, [0, 0, 0], [-Math.PI / 2, 0, 0]); add(rim, 30, 47, -8, -8, -6, 16, 16, 1);
  const nose = part(head, [0, -2, 0]); add(nose, 24, 0, -1, -1, -6, 2, 4, 2);
  const body = part(root); add(body, 16, 20, -4, 0, -3, 8, 12, 6); add(body, 0, 38, -4, 0, -3, 8, 20, 6, 0.5);
  const arms = part(root, [0, 3, -1], [-0.75, 0, 0]);
  add(arms, 44, 22, -8, -2, -2, 4, 8, 4); add(arms, 44, 22, 4, -2, -2, 4, 8, 4, 0, true); add(arms, 40, 38, -4, 2, -2, 8, 4, 4);
  add(part(root, [-2, 12, 0]), 0, 22, -2, 0, -2, 4, 12, 4);
  add(part(root, [2, 12, 0]), 0, 22, -2, 0, -2, 4, 12, 4, 0, true);
  return root;
}

function llama(base, decor) {
  const T = [128, 64], root = new THREE.Group();
  for (const [t, g] of [[base, 0], [decor, 0.5]]) {
    const m = mat(t), add = (p, ...a) => p.add(new THREE.Mesh(cube(T, ...a), m));
    const head = part(root, [0, 7, -6]);
    add(head, 0, 0, -2, -14, -10, 4, 4, 9, g); add(head, 0, 14, -4, -16, -6, 8, 18, 6, g);
    add(head, 17, 0, -4, -19, -4, 3, 3, 2, g); add(head, 17, 0, 1, -19, -4, 3, 3, 2, g);
    add(part(root, [0, 5, 2], [Math.PI / 2, 0, 0]), 29, 0, -6, -10, -7, 12, 18, 10, g);
    for (const [x, z] of [[-3.5, 6], [3.5, 6], [-3.5, -5], [3.5, -5]]) add(part(root, [x, 10, z]), 29, 29, -2, 0, -2, 4, 14, 4, g);
  }
  return root;
}

async function start() {
  const load = src => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => {
    t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; ok(t);
  }, undefined, no));
  const [skin, wool, carpet] = await Promise.all(['/assets/menachem/menachem.png', '/assets/menachem/llama.png', '/assets/menachem/llama-decor.png'].map(load));

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  box.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(30, 60, -50); scene.add(sun);

  const group = new THREE.Group(); scene.add(group);
  const m = villager(skin); m.position.set(0, 24, -6); group.add(m);
  for (const x of (window.__nollama ? [] : [-22, 22])) { const l = llama(wool, carpet); l.position.set(x, 24, 16); l.rotation.y = x < 0 ? -0.35 : 0.35; group.add(l); }
  group.position.y = -12;

  const camera = new THREE.PerspectiveCamera(24, 2, 1, 1000);
  camera.position.set(0, 14, -138); camera.lookAt(0, 6, 0);

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight || w / 2;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(box); resize();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let a = window.__angle ?? 0.6, last = performance.now();
  const tick = now => {
    a += (still ? 0 : (now - last) / 1000) * (window.__spin ?? 0.45); last = now;
    group.rotation.y = a;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  box.classList.add('ready');
}
