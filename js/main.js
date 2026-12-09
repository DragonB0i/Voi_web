(() => {
  const $ = (sel) => document.querySelector(sel);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const N = {
    eL: $('#eL'), eR: $('#eR'), d1: $('#d1'), d2: $('#d2'),
    mouth: $('#mouth'), bL: $('#bL'), bR: $('#bR'), rot: $('#rot'),
    z1: $('#z1'), n1: $('#n1'), n2: $('#n2'),
    lens: $('#lens'), ti: $('#ti'), base: $('#base'), box: $('#box'),
    stage: $('#stage'), bar: $('#bar'), chapter: $('#chapter'),
    repo: $('#repo'),
  };
  const fades = [...document.querySelectorAll('[data-k]')];
  const chapterNames = ['', 'Intro', 'Music', 'Email', 'Reminders', 'Host', 'Desktop', 'Download'];

  let W = innerWidth, H = innerHeight;
  let mx = W / 2, my = H / 2, hot = false;
  let sTarget = 0, sCur = 0;

  // ----- layout helpers -----

  const unit = () => clamp(W * 0.08, 40, 125);
  const mobile = () => W < 760;

  const measureCtx = document.createElement('canvas').getContext('2d');
  function xHeight(fs) {
    measureCtx.font = `${fs}px "Instrument Serif", Georgia, serif`;
    const m = measureCtx.measureText('x');
    return m.actualBoundingBoxAscent || fs * 0.42;
  }

  // where the dot of the "i" should sit: above the x-height, centred on the stem
  function dot() {
    const r = N.ti.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(N.ti).fontSize) || 200;
    const baseline = N.base.getBoundingClientRect().top;
    const dR = fs * 0.085;
    return { x: r.left + r.width / 2, y: baseline - xHeight(fs) - dR * 1.7, r: dR };
  }

  function boxRect() {
    const r = N.box.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
  }

  // ----- Voi's shape for each scene -----
  // 0 hero eyes · 1 dot on the i · 2 singing (left) · 3 surprised (right)
  // 4 sleeping (left) · 5 talking (right) · 6 eyes in the desktop tower · 7 huge eyes at the bottom
  function specs(k) {
    const u = unit();
    const L = mobile() ? 0.5 : 0.27;
    const R = mobile() ? 0.5 : 0.73;
    const Y = mobile() ? 0.38 : 0.5;
    const base = {
      x: W / 2, y: H * 0.5, gap: 0, rx: u * 0.95, ry: u * 2.3, rot: 0,
      mo: 0, mrx: 0, mry: 0, mOp: 0, brow: 0, bOp: 0, gaze: 0, talk: 0, zOp: 0, nOp: 0,
    };
    switch (k) {
      case 0: return { ...base, gap: u * 1.35, gaze: 1 };
      case 1: {
        const d = dot();
        return { ...base, x: d.x, y: d.y, gap: 0, rx: d.r, ry: d.r };
      }
      case 2: return { ...base, x: W * L, y: H * Y, gap: u * 1.25, rx: u * 0.9, ry: u * 0.18,
        mo: u * 1.5, mrx: u * 0.36, mry: u * 0.34, mOp: 1, gaze: 0.3, nOp: 1 };
      case 3: return { ...base, x: W * R, y: H * Y, gap: u * 1.3, rx: u * 0.85, ry: u * 1.35,
        mo: u * 2.1, mrx: u * 0.26, mry: u * 0.36, mOp: 1, brow: -u * 1.95, bOp: 1, gaze: 0.5 };
      case 4: return { ...base, x: W * L, y: H * Y + u * 0.4, gap: u * 1.25, rx: u * 0.9, ry: u * 0.1,
        rot: -8, mo: u * 1.05, mrx: u * 0.12, mry: u * 0.06, mOp: 1, zOp: 1 };
      case 5: return { ...base, x: W * R, y: H * Y, gap: u * 1.2, rx: u * 0.9, ry: u * 2.0,
        mo: u * 2.5, mrx: u * 0.3, mry: u * 0.12, mOp: 1, talk: 1, gaze: 0.5 };
      case 6: {
        const b = boxRect();
        return { ...base, x: b.cx, y: b.cy, gap: b.w * 0.2, rx: b.h * 0.16, ry: b.h * 0.36, gaze: 0.4 };
      }
      case 7: return { ...base, x: W / 2, y: H, gap: u * 1.35, rx: u * 0.95, ry: u * 2.3, gaze: 1 };
    }
  }

  function blend(f) {
    const i = Math.min(Math.floor(f), 6);
    const t = f - i;
    const e = easeIO(t);
    const A = specs(i), B = specs(i + 1), o = {};
    for (const key in A) o[key] = lerp(A[key], B[key], e);
    // the blob pinches into one drop while travelling between the desktop and the finale
    if (i === 5 || i === 6) o.gap *= 1 - 0.85 * Math.sin(Math.PI * t);
    return o;
  }

  // ----- attribute helpers -----

  function setE(n, cx, cy, rx, ry) {
    n.setAttribute('cx', cx); n.setAttribute('cy', cy);
    n.setAttribute('rx', rx); n.setAttribute('ry', ry);
  }
  function setC(n, cx, cy, r, op) {
    n.setAttribute('cx', cx); n.setAttribute('cy', cy);
    n.setAttribute('r', r); n.setAttribute('opacity', op);
  }
  function setRect(n, x, y, w, h) {
    n.setAttribute('x', x); n.setAttribute('y', y);
    n.setAttribute('width', w); n.setAttribute('height', h);
    n.setAttribute('rx', h / 2);
  }

  // ----- scroll -----

  function onScroll() {
    const max = N.stage.offsetHeight - H;
    sTarget = clamp(scrollY / Math.max(1, max), 0, 1) * 7;
  }

  // ----- liquid cursor -----

  let lx = W / 2, ly = H / 2, vx = 0, vy = 0, ls = 1;

  function updateLens(now) {
    // the lens trails the pointer with inertia
    const nx = lx + (mx - lx) * 0.16;
    const ny = ly + (my - ly) * 0.16;
    vx += ((nx - lx) - vx) * 0.3;
    vy += ((ny - ly) - vy) * 0.3;
    lx = nx; ly = ny;

    const speed = Math.hypot(vx, vy);
    const angle = Math.atan2(vy, vx) * 180 / Math.PI;
    // stretch along the direction of travel, squash across it
    const stretch = clamp(1 + speed * 0.01, 1, 1.35);
    const squash = clamp(1 - speed * 0.005, 0.8, 1);

    ls += ((hot ? 1.25 : 1) - ls) * 0.12;

    // organic, constantly breathing outline
    const t = now * 0.001;
    const r = (i) => 50 + Math.sin(t * 1.3 + i * 1.7) * 10 + Math.sin(t * 2.3 + i * 2.9) * 5;
    N.lens.style.borderRadius =
      `${r(0)}% ${r(1)}% ${r(2)}% ${r(3)}% / ${r(4)}% ${r(5)}% ${r(6)}% ${r(7)}%`;

    N.lens.style.transform =
      `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(-50%, -50%) ` +
      `rotate(${angle.toFixed(1)}deg) scale(${(ls * stretch).toFixed(3)}, ${(ls * squash).toFixed(3)})`;
  }

  // ----- main loop -----

  let prevX = null, prevY = null;
  let d1x = 0, d1y = 0, d2x = 0, d2y = 0;
  let lastChapter = '';

  function frame(now) {
    sCur += (sTarget - sCur) * 0.075; // the whole scene lags behind the scroll for a liquid feel
    const s = blend(clamp(sCur, 0, 7));
    const u = unit();

    if (prevX === null) {
      prevX = s.x; prevY = s.y;
      d1x = d2x = s.x; d1y = d2y = s.y;
    }
    const speed = Math.hypot(s.x - prevX, s.y - prevY);
    prevX = s.x; prevY = s.y;

    // eyes look toward the pointer
    const gx = clamp((mx - s.x) / (W * 0.5), -1, 1) * u * 0.35 * s.gaze;
    const gy = clamp((my - s.y) / (H * 0.5), -1, 1) * u * 0.2 * s.gaze;
    setE(N.eL, s.x - s.gap + gx, s.y + gy, Math.max(0.5, s.rx), Math.max(0.5, s.ry));
    setE(N.eR, s.x + s.gap + gx, s.y + gy, Math.max(0.5, s.rx), Math.max(0.5, s.ry));

    // two drips trail the blob while it moves
    d1x += (s.x - d1x) * 0.06; d1y += (s.y - d1y) * 0.06;
    d2x += (s.x - d2x) * 0.03; d2y += (s.y - d2y) * 0.03;
    const dop = clamp(speed / 14, 0, 0.9);
    const dr = clamp(s.rx * 0.45, 3, u * 0.3);
    setC(N.d1, d1x, d1y, dr, dop);
    setC(N.d2, d2x, d2y, dr * 0.7, dop * 0.7);

    // mouth, with a talking bob
    const bob = s.talk * Math.abs(Math.sin(now * 0.014)) * u * 0.14;
    setE(N.mouth, s.x + gx * 0.3, s.y + s.mo + bob,
      Math.max(0.5, s.mrx), Math.max(0.5, s.mry + bob * 0.6));
    N.mouth.setAttribute('opacity', s.mOp);

    // raised eyebrows that hover
    const hover = Math.sin(now * 0.003) * u * 0.06 * s.bOp;
    const by = s.y + s.brow + hover;
    const bw = u * 0.95, bh = u * 0.1;
    setRect(N.bL, s.x - s.gap - bw / 2 + gx, by - bh / 2, bw, bh);
    setRect(N.bR, s.x + s.gap - bw / 2 + gx, by - bh / 2, bw, bh);
    N.bL.setAttribute('opacity', s.bOp);
    N.bR.setAttribute('opacity', s.bOp);

    // sleepy tilt
    N.rot.setAttribute('transform', `rotate(${s.rot.toFixed(2)} ${s.x.toFixed(1)} ${s.y.toFixed(1)})`);

    // sleeping z and singing notes
    N.z1.setAttribute('x', s.x + u * 0.95);
    N.z1.setAttribute('y', s.y - u * 2.3 + Math.sin(now * 0.002) * u * 0.1);
    N.z1.setAttribute('font-size', u * 0.6);
    N.z1.setAttribute('opacity', s.zOp);

    N.n1.setAttribute('x', s.x + u * 1.2);
    N.n1.setAttribute('y', s.y - u * 2.1 + Math.sin(now * 0.0025) * u * 0.12);
    N.n1.setAttribute('font-size', u * 0.5);
    N.n1.setAttribute('opacity', s.nOp);

    N.n2.setAttribute('x', s.x + u * 1.75);
    N.n2.setAttribute('y', s.y - u * 1.2 + Math.cos(now * 0.0022) * u * 0.1);
    N.n2.setAttribute('font-size', u * 0.5);
    N.n2.setAttribute('opacity', s.nOp);

    // copy blocks fade and drift with their scene
    for (const c of fades) {
      const k = +c.dataset.k;
      const d = sCur - k;
      const op = clamp(1 - Math.abs(d) * 1.7, 0, 1);
      c.style.opacity = op.toFixed(3);
      c.style.setProperty('--dy', (-d * 26).toFixed(1) + 'px');
      c.style.visibility = op > 0.01 ? 'visible' : 'hidden';
    }

    // top bar label and progress line
    const idx = Math.round(sCur);
    const label = sCur < 0.5 ? '' : chapterNames[clamp(idx, 1, 7)];
    if (label !== lastChapter) {
      N.chapter.textContent = label;
      lastChapter = label;
    }
    N.bar.style.transform = `scaleX(${(sTarget / 7).toFixed(4)})`;

    updateLens(now);
    requestAnimationFrame(frame);
  }

  // ----- input -----

  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    hot = !!(e.target.closest && e.target.closest('a, button'));
  });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => {
    W = innerWidth; H = innerHeight;
    onScroll();
  });

  // placeholder link: swap the href in index.html for the real repository URL
  N.repo.addEventListener('click', (e) => {
    if (N.repo.getAttribute('href') === '#') e.preventDefault();
  });

  onScroll();
  sCur = sTarget;
  requestAnimationFrame(frame);
})();
