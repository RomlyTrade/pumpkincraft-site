// Slow cinematic pans across island shots (from the live BlueMap), crossfading like the Minecraft title screen.
(function () {
  const host = document.querySelector('.island-bg');
  if (!host) return;
  const shots = host.dataset.shots.split(',');
  const layers = [0, 1].map(() => { const d = document.createElement('div'); d.className = 'ib-layer'; host.appendChild(d); return d; });
  const HOLD = 22000;
  let i = Math.floor(Math.random() * shots.length), cur = 0;
  shots.forEach(s => { const im = new Image(); im.src = s; });
  function show() {
    const L = layers[cur];
    L.style.backgroundImage = 'url(' + shots[i] + ')';
    L.classList.remove('pan'); void L.offsetWidth;
    L.style.setProperty('--dir', Math.random() < 0.5 ? 1 : -1);
    L.classList.add('pan', 'on');
    layers[1 - cur].classList.remove('on');
    cur = 1 - cur; i = (i + 1) % shots.length;
  }
  show();
  if (shots.length > 1) setInterval(show, HOLD);
})();
