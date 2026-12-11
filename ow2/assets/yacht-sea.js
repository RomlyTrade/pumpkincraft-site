// Tropical fish and bubbles behind the stats, below the yacht.
(function () {
  const cv = document.getElementById('sea'), deep = document.querySelector('.deep');
  if (!cv || !deep) return;
  const ctx = cv.getContext('2d');
  const kinds = ['tropical_fish', 'tropical_fish', 'tropical_fish', 'pufferfish', 'cod', 'salmon'].map(n => { const i = new Image(); i.src = '/assets/items/' + n + '.png'; return i; });
  const rnd = (a, b) => a + Math.random() * (b - a);
  let W = 0, H = 0, fish = [], bubbles = [];
  function size() {
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    const n = Math.max(6, Math.min(16, Math.round(W / 110)));
    while (fish.length < n) fish.push(spawn(true));
    fish.length = n;
  }
  function spawn(anywhere) {
    const depth = Math.random(), dir = Math.random() < 0.5 ? -1 : 1, s = Math.round(2 + depth * 4);
    return { img: kinds[Math.floor(Math.random() * kinds.length)], s, depth, dir,
      x: anywhere ? rnd(0, W) : (dir > 0 ? -s * 16 : W + s * 16), y: rnd(0.1, 0.95), v: rnd(18, 34) * (0.6 + depth), ph: rnd(0, 6) };
  }
  addEventListener('resize', size); size();
  let prev = performance.now();
  function frame(ms) {
    const dt = Math.min(0.05, (ms - prev) / 1000); prev = ms;
    const r = deep.getBoundingClientRect();
    ctx.clearRect(0, 0, W, H);
    if (r.top < H && r.bottom > 0) {
      const top = Math.max(0, r.top + 70), bottom = Math.min(H, r.bottom);
      ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, bottom - top); ctx.clip();
      ctx.imageSmoothingEnabled = false;
      fish.sort((a, b) => a.depth - b.depth);
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        f.x += f.v * f.dir * dt; f.ph += dt * 2;
        const sz = 16 * f.s, y = f.y * H + Math.sin(f.ph) * 6;
        if ((f.dir > 0 && f.x > W + sz) || (f.dir < 0 && f.x < -sz)) { fish[i] = spawn(false); continue; }
        ctx.globalAlpha = 0.35 + f.depth * 0.6;
        ctx.save(); ctx.translate(Math.round(f.x), Math.round(y));
        if (f.dir > 0) ctx.scale(-1, 1);
        if (f.img.complete && f.img.naturalWidth) ctx.drawImage(f.img, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      if (bubbles.length < 26 && Math.random() < 0.15) bubbles.push({ x: rnd(0, W), y: H + 10, v: rnd(30, 70), s: Math.round(rnd(3, 8)), ph: rnd(0, 6) });
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#dff6ff';
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i]; b.y -= b.v * dt; b.ph += dt * 3;
        if (b.y < top - 10) { bubbles.splice(i, 1); continue; }
        ctx.fillRect(Math.round(b.x + Math.sin(b.ph) * 4), Math.round(b.y), b.s, b.s);
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    if (!document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { prev = performance.now(); requestAnimationFrame(frame); } });
  requestAnimationFrame(frame);
})();
