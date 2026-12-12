/* =========================================================
   world.js · the explorable desk. Three.js, all procedural.
   If WebGL or the CDN fails, the page quietly stays 2D.
   ========================================================= */
const AB = window.AB || (window.AB = {});
const $ = (s) => document.querySelector(s);
const topEl = $('#top');
const stage = $('#worldStage');
const canvas = $('#worldCanvas');
const pinsEl = $('#worldPins');
const copyEl = $('#worldCopy');
const drawerEl = $('#drawer');

function fallback(err) {
  if (err) console.warn('[desk] showing the 2D view instead:', err);
  if (AB.world && AB.world.ready) return;
  topEl && topEl.classList.add('is-fallback');
}

// three r170 needs WebGL2, so check for it before downloading anything
function webglOK() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    // hand the test context straight back: phones only allow a few at a time
    const x = gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    return true;
  } catch (e) { return false; }
}

async function fontsReady() {
  if (!document.fonts) return;
  const faces = ['500 20px "Geist"', '600 20px "Geist"', '500 20px "Geist Mono"', '600 20px "Geist Mono"', '700 20px "Geist Mono"', '40px "Instrument Serif"', 'italic 40px "Instrument Serif"'];
  await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null))), new Promise((r) => setTimeout(r, 2500))]);
}

// Orders that pop out of the phone (illustrative, like the demo below).
const MSGS = [
  'same as last time 🙏', '5 kilo CTC wala', 'kal subah tak bhejo', 'wohi darjeeling', '2 pkt elaichi',
  'bhaiya urgent hai', '10kg dust wala', 'green tea 500g', 'masala 3 pkt', 'aur 2 kg assam'
];

// Where the camera goes for each object: target, azimuth, elevation, distance.
const FOCUS = {
  pushaan: [[1.45, 1.35, -1.95], 0.45, 0.32, 2.6],
  blend: [[2.1, 1.2, -2.25], 0.5, 0.35, 2.6],
  pivot: [[0.55, 1.4, -1.8], 0.3, 0.3, 3.4],
  sahi: [[-0.4, 1.06, -1.3], 0.35, 0.85, 1.7],
  nexa: [[-0.6, 1.1, -2.05], 0.4, 0.8, 2.2],
  keel: [[-1.05, 1.27, -1.3], 0.5, 0.26, 1.9],
  hacks: [[-3.35, 2.5, -1.0], 1.3, 0.12, 4.0],
  gdg: [[2.0, 1.08, -1.3], 0.4, 0.85, 2.0],
  awards: [[2.6, 1.95, -2.45], -0.12, 0.06, 2.3],
  how: [[-2.3, 2.1, -2.45], 0.12, 0.1, 2.7],
  contact: [[1.2, 1.2, -1.2], 0.5, 0.4, 1.6]
};

async function boot() {
  if (!canvas || !stage) return;
  if (!webglOK()) throw new Error('WebGL2 unavailable');
  // served from this site (js/vendor), not a CDN: some phone networks block or crawl on CDNs
  const [THREE, rb, re, T, R, P] = await Promise.all([
    import('./vendor/three.module.min.js'),
    import('./vendor/RoundedBoxGeometry.js'),
    import('./vendor/RoomEnvironment.js'),
    import('./world/tex.js'),
    import('./world/room.js'),
    import('./world/props.js')
  ]);
  await fontsReady();
  start(THREE, rb.RoundedBoxGeometry, re.RoomEnvironment, T, R.buildRoom, P.buildProps);
}
boot().catch(fallback);

function start(THREE, RBox, RoomEnvironment, T, buildRoom, buildProps) {
  const reduce = !!AB.reduceMotion;
  // phones and tablets (either way up), small windows and weak CPUs get the lighter desk
  const low = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760 || (navigator.hardwareConcurrency || 8) <= 4;
  // on those, the desk draws at 30 fps while nothing moves (smoother scrolling, cooler battery);
  // a touch, a scroll or a camera move brings back every frame for a moment
  let busyUntil = 0;
  const wake = (ms = 1600) => { busyUntil = Math.max(busyUntil, performance.now() + ms); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- renderer & scene ---------- */
  // some phone GPUs turn down antialiasing or the high-power hint, so try once more without them
  let renderer;
  for (const o of [{ antialias: true, powerPreference: low ? 'default' : 'high-performance' }, { antialias: false, powerPreference: 'default' }]) {
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, ...o }); break; } catch (e) { if (!o.antialias) throw e; }
  }
  // pixel density: capped on phones, and lowered further if frames come slowly (adapt() below)
  let dpr = Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  // the room's soft reflections; rebuilt if a phone drops the GPU context and hands it back
  let envRT = null;
  function setEnv() {
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    if (envRT) envRT.dispose();
    envRT = pm.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    room.dispose();
    pm.dispose();
  }
  setEnv();
  scene.environmentIntensity = 0.6;

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const W = {
    THREE, RBox, T, low,
    tex(c, o = {}) {
      const t = new THREE.CanvasTexture(c);
      if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
      return t;
    },
    std(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o }); },
    mesh(geo, mat, o = {}) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = o.cast !== false;
      m.receiveShadow = o.receive !== false;
      return m;
    },
    objects: {}, updaters: [], night: [], screens: {}, lights: {},
    addObject(key, group, anchor) {
      group.userData.key = key;
      W.objects[key] = { key, group, anchor, baseY: group.position.y, hover: 0 };
    }
  };
  W.glowTex = W.tex(T.glow(), { srgb: false });
  W.puffTex = W.tex(T.puff(), { srgb: false });

  buildRoom(W, scene);
  buildProps(W, scene);
  scene.updateMatrixWorld(true);

  /* ---------- light ---------- */
  const hemi = new THREE.HemisphereLight(0xFFF4E2, 0xB98A6A, 1);
  const key = new THREE.DirectionalLight(0xFFF1DE, 2.2);
  key.position.set(6, 9, 7);
  key.target.position.set(0, 0.8, -0.8);
  key.castShadow = true;
  key.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  scene.add(hemi, key, key.target);

  const sun = new THREE.SpotLight(0xFFDDA8, 0, 0, 0.42, 0.35, 0);
  sun.position.set(2.2, 4.9, -6.2);
  sun.target.position.set(-0.2, 0.5, -0.4);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 14;
  scene.add(sun, sun.target);

  const C = (h) => new THREE.Color(h);
  const DAY = { hemi: 1.0, key: 2.3, sun: low ? 0 : 3.0, env: 0.6, hc: C(0xFFF4E2), hg: C(0xB98A6A), kc: C(0xFFF1DE) };
  const NIGHT = { hemi: 0.2, key: 0.3, sun: 0, env: 0.12, hc: C(0x6F7BB0), hg: C(0x2A2238), kc: C(0x8FA3E0) };
  function applyMix(m) {
    hemi.intensity = lerp(DAY.hemi, NIGHT.hemi, m);
    hemi.color.copy(DAY.hc).lerp(NIGHT.hc, m);
    hemi.groundColor.copy(DAY.hg).lerp(NIGHT.hg, m);
    key.intensity = lerp(DAY.key, NIGHT.key, m);
    key.color.copy(DAY.kc).lerp(NIGHT.kc, m);
    sun.intensity = lerp(DAY.sun, NIGHT.sun, m);
    scene.environmentIntensity = lerp(DAY.env, NIGHT.env, m);
    W.night.forEach((f) => f(m));
  }
  let mix = AB.theme && AB.theme() === 'dark' ? 1 : 0;
  let mixTarget = mix;
  let isNight = mix > 0.5;
  applyMix(mix);

  /* ---------- camera rig ---------- */
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const fitCam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const HOME = { target: new THREE.Vector3(-0.05, 1.5, -0.3), az: 0.62, el: 0.5 };
  const corners = [];
  [-3.72, 3.5].forEach((x) => [-0.26, 3.86].forEach((y) => [-2.72, 2.5].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
  const tmp = new THREE.Vector3();
  let Wc = 1, Hc = 1;

  function place(cam, target, az, el, dist) {
    const ce = Math.cos(el);
    cam.position.set(target.x + dist * Math.sin(az) * ce, target.y + dist * Math.sin(el), target.z + dist * Math.cos(az) * ce);
    cam.lookAt(target);
    cam.updateMatrixWorld();
  }

  function project(az, el, dist) {
    place(fitCam, HOME.target, az, el, dist);
    const tanV = Math.tan(THREE.MathUtils.degToRad(15));
    const aspect = Wc / Hc;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const c of corners) {
      tmp.copy(c).applyMatrix4(fitCam.matrixWorldInverse);
      const u = tmp.x / -tmp.z / (tanV * aspect);
      const v = tmp.y / -tmp.z / tanV;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    return { w: ((u1 - u0) * Wc) / 2, h: ((v1 - v0) * Hc) / 2, uc: (((u1 + u0) / 2) * Wc) / 2, vc: (((v1 + v0) / 2) * Hc) / 2 };
  }

  function fitHome(az, el, R) {
    let dist = 14;
    for (let i = 0; i < 4; i++) {
      const p = project(az, el, dist);
      dist *= Math.max(p.w / (R.w * 0.94), p.h / (R.h * 0.92));
    }
    const p = project(az, el, dist);
    return { dist, px: R.x + R.w / 2 - p.uc, py: R.y + R.h / 2 + p.vc };
  }

  function freeRect() {
    const r = stage.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const nav = 64;
    const open = !!(AB.panel && AB.panel.isOpen && AB.panel.isOpen());
    const mobile = vw <= 760;
    // the drawer is a full-width bottom sheet on phones, and a side panel on wider or sideways screens
    const sheet = drawerEl.offsetWidth >= vw - 2;
    let R;
    if (open && sheet) {
      R = { x: 0, y: nav - r.top, w: Wc, h: vh - drawerEl.offsetHeight - nav };
    } else if (open) {
      R = { x: -r.left + 8, y: nav + 8 - r.top, w: vw - 14 - drawerEl.offsetWidth - 24, h: vh - nav - 30 };
    } else if (mobile) {
      const cb = copyEl.getBoundingClientRect();
      const y = cb.bottom - r.top + 6;
      R = { x: 0, y, w: Wc, h: Hc - y - 28 };
    } else {
      const cb = copyEl.getBoundingClientRect();
      const x = Math.min(cb.right - r.left + 28, Wc * 0.52);
      R = { x, y: nav + 10, w: Wc - x - 20, h: Hc - nav - 60 };
    }
    R.w = Math.max(R.w, 160);
    R.h = Math.max(R.h, 110);
    return R;
  }

  let rect = { x: 0, y: 0, w: 1, h: 1 };
  let rectDirty = true;
  setInterval(() => { rectDirty = true; }, 700);

  function resize() {
    const r = stage.getBoundingClientRect();
    Wc = Math.max(1, Math.round(r.width));
    Hc = Math.max(1, Math.round(r.height));
    renderer.setSize(Wc, Hc, false);
    camera.aspect = Wc / Hc;
    camera.updateProjectionMatrix();
    rectDirty = true;
    wake();
  }
  resize();
  rect = freeRect();

  const drag = { az: 0, el: 0 };
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  let focusKey = null;
  let lastInput = 0;
  const homeFit = fitHome(HOME.az, HOME.el, rect);
  const rig = {
    target: HOME.target.clone(),
    az: HOME.az + (reduce ? 0 : 0.38),
    el: HOME.el + (reduce ? 0 : 0.22),
    dist: homeFit.dist * (reduce ? 1 : 1.75),
    px: homeFit.px,
    py: homeFit.py
  };
  const focusTargets = {};
  Object.entries(FOCUS).forEach(([k, f]) => { focusTargets[k] = new THREE.Vector3(...f[0]); });

  function clampDrag() {
    if (focusKey) {
      drag.az = clamp(drag.az, -0.35, 0.35);
      drag.el = clamp(drag.el, -0.15, 0.25);
    } else {
      drag.az = clamp(drag.az, 0.26 - HOME.az, 1.13 - HOME.az);
      drag.el = clamp(drag.el, 0.24 - HOME.el, 0.74 - HOME.el);
    }
  }

  function updateCamera(dt, t, intro) {
    if (rectDirty) { rect = freeRect(); rectDirty = false; }
    if (!down && performance.now() - lastInput > 6000) {
      const d = Math.exp(-dt * 0.8);
      drag.az *= d;
      drag.el *= d;
    }
    par.x = lerp(par.x, par.tx, 1 - Math.exp(-dt * 3));
    par.y = lerp(par.y, par.ty, 1 - Math.exp(-dt * 3));
    let tgt, az, el, dist, px, py;
    const f = focusKey && FOCUS[focusKey];
    if (f) {
      const s = clamp((0.85 * Hc) / rect.h, 0.9, 3.5) * clamp((rect.h * 1.05) / rect.w, 1, 2);
      tgt = focusTargets[focusKey];
      az = f[1] + drag.az;
      el = clamp(f[2] + drag.el, 0.04, 1.2);
      dist = f[3] * s;
      px = rect.x + rect.w / 2;
      py = rect.y + rect.h / 2;
    } else {
      const baseAz = HOME.az + drag.az;
      const baseEl = HOME.el + drag.el;
      const fit = fitHome(baseAz, baseEl, rect);
      // leaving the desk: as the page scrolls on, the camera rises, steps back and lets the room linger
      // (scroll.js sets AB.heroScroll from 0 at the top to 1 once the room has scrolled away)
      const leave = reduce ? 0 : AB.heroScroll || 0;
      tgt = HOME.target;
      az = baseAz + (reduce ? 0 : par.x * 0.05 + Math.sin(t * 0.21) * 0.012) - leave * 0.12;
      el = baseEl + (reduce ? 0 : par.y * 0.03) + leave * 0.3;
      dist = fit.dist * (1 + leave * 0.22);
      px = fit.px;
      py = fit.py + leave * rect.h * 0.16;
    }
    const k = reduce ? 1 : 1 - Math.exp(-dt * (intro ? 1.5 : 3.2));
    rig.target.lerp(tgt, k);
    rig.az = lerp(rig.az, az, k);
    rig.el = lerp(rig.el, el, k);
    rig.dist = lerp(rig.dist, dist, k);
    rig.px = lerp(rig.px, px, k);
    rig.py = lerp(rig.py, py, k);
    place(camera, rig.target, rig.az, rig.el, rig.dist);
    camera.setViewOffset(Wc, Hc, Wc / 2 - rig.px, Hc / 2 - rig.py, Wc, Hc);
  }

  /* ---------- screens ---------- */
  const phoneState = { msgs: [{ text: 'bhaiya rate same?', done: true }, { text: 'kal 5 kg bhejna', done: true }], unread: 0 };
  function drawPhone() {
    T.phoneScreen(W.screens.phone.canvas, { msgs: phoneState.msgs, unread: phoneState.unread, auto: true, night: isNight });
    W.screens.phone.tex.needsUpdate = true;
  }
  // The laptop runs the Document AI pipeline on a loop: a page comes in, gets sorted, read and translated.
  let laptopLast = -1e9;
  function drawLaptop(now) {
    T.docScreen(W.screens.laptop.canvas, { t: reduce ? 12.8 : now / 1000, night: isNight });
    W.screens.laptop.tex.needsUpdate = true;
    laptopLast = now;
  }
  drawPhone();
  drawLaptop(performance.now());

  const overEl = $('#overcharge');
  let calcCheck = 0;
  function syncCalc(dt) {
    calcCheck += dt;
    if (calcCheck < 0.5 || !overEl) return;
    calcCheck = 0;
    const txt = overEl.textContent.trim();
    if (!txt || txt === W.screens.calc.text) return;
    W.screens.calc.text = txt;
    const c = T.calcFace(txt);
    W.screens.calc.tex.image = c;
    W.screens.calc.tex.needsUpdate = true;
  }

  /* ---------- WhatsApp orders popping out of the phone ---------- */
  const PHONE_TOP = new THREE.Vector3(1.47, 1.86, -1.88);
  const slot = (i) => tmp.set(1.68 + (i % 2 ? 0.05 : -0.05), 2.0 + i * 0.19, -1.8);
  const bubbleCache = new Map();
  const pile = [], dying = [];
  let msgIdx = 0, spawnT = 1.4;

  function bubbleSprite(i) {
    let b = bubbleCache.get(i);
    if (!b) {
      const out = T.bubble(MSGS[i]);
      b = { tex: W.tex(out.canvas), aspect: out.aspect };
      bubbleCache.set(i, b);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: b.tex, transparent: true, depthWrite: false, toneMapped: false }));
    const h = 0.15;
    s.userData = { i, bw: h * b.aspect, bh: h, pop: 0, age: 0, msg: null, die: 1 };
    s.scale.set(0.0001, 0.0001, 1);
    s.renderOrder = 10;
    scene.add(s);
    return s;
  }
  function newMessage() {
    const i = msgIdx++ % MSGS.length;
    const s = bubbleSprite(i);
    s.position.copy(PHONE_TOP);
    const msg = { text: MSGS[i], done: false };
    s.userData.msg = msg;
    phoneState.msgs.push(msg);
    while (phoneState.msgs.length > 8) phoneState.msgs.shift();
    phoneState.unread++;
    pile.push(s);
    if (pile.length > 4) dying.push(pile.shift());
    drawPhone();
  }
  function updateBubbles(dt) {
    spawnT -= dt;
    if (spawnT <= 0) {
      newMessage();
      spawnT = reduce ? 4.5 : 2.8;
    }
    const k = 1 - Math.exp(-dt * 6);
    pile.forEach((s, i) => {
      s.position.lerp(slot(i), k);
      const u = s.userData;
      u.age += dt;
      // the agent has read it and drafted the order: blue ticks on the phone
      if (u.msg && !u.msg.done && u.age > 1.3) {
        u.msg.done = true;
        phoneState.unread = Math.max(0, phoneState.unread - 1);
        drawPhone();
      }
    });
    pile.concat(dying).forEach((s) => {
      const u = s.userData;
      u.pop = Math.min(1, u.pop + dt / 0.35);
      const f = (reduce ? 1 : easeOutBack(u.pop)) * u.die;
      s.scale.set(Math.max(0.0001, u.bw * f), Math.max(0.0001, u.bh * f), 1);
    });
    for (let j = dying.length - 1; j >= 0; j--) {
      const s = dying[j];
      s.userData.die -= dt * 3;
      s.position.y += dt * 0.2;
      if (s.userData.die <= 0) { dying.splice(j, 1); scene.remove(s); s.material.dispose(); }
    }
  }

  /* ---------- picking ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = Object.values(W.objects).map((o) => o.group);
  let hoverKey = null, pinHover = null, down = null, pointerInside = false, pointerDirty = false, lampBump = 0;

  function setNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function pick() {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.key) o = o.parent;
      if (o) return o.userData.key;
    }
    return null;
  }
  function activate(k) {
    if (k === 'lamp') {
      lampBump = 1;
      if (AB.toggleTheme) AB.toggleTheme();
      return;
    }
    if (k) { if (AB.panel) AB.panel.open(k); return; }
    if (AB.panel && AB.panel.isOpen()) AB.panel.close();
  }

  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), az: drag.az, el: drag.el, id: e.pointerId, moved: false };
    lastInput = performance.now();
    wake();
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      par.tx = (e.clientX / window.innerWidth) * 2 - 1;
      par.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) > 6) {
        down.moved = true;
        canvas.classList.add('dragging');
        try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      if (down.moved) {
        drag.az = down.az - dx * 0.0045;
        drag.el = down.el + dy * 0.003;
        clampDrag();
        lastInput = performance.now();
        wake();
      }
    }
    if (e.target === canvas) { setNdc(e); pointerInside = true; pointerDirty = true; }
  });
  window.addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const click = !down.moved && performance.now() - down.t < 600 && e.target === canvas;
    canvas.classList.remove('dragging');
    down = null;
    if (click) { setNdc(e); activate(pick()); }
  });
  window.addEventListener('pointercancel', () => { down = null; canvas.classList.remove('dragging'); });
  canvas.addEventListener('pointerleave', () => { pointerInside = false; hoverKey = null; canvas.classList.remove('hovering'); });

  /* ---------- pins ---------- */
  const pinEls = {};
  const tour = AB.TOUR || [];
  const pinDefs = tour.map((t, i) => ({ key: t.key, num: String(i + 1).padStart(2, '0'), label: t.label, where: t.where }));
  pinDefs.push({ key: 'lamp', num: '☾', label: 'Night shift', where: 'the lamp' });
  pinDefs.forEach((p, i) => {
    if (!W.objects[p.key]) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pin' + (p.key === 'lamp' ? ' pin-lamp' : '');
    b.style.setProperty('--d', (i * 0.23).toFixed(2) + 's');
    const dot = document.createElement('span');
    dot.className = 'pin-dot';
    dot.textContent = p.num;
    const lbl = document.createElement('span');
    lbl.className = 'pin-label';
    lbl.textContent = p.label;
    b.append(dot, lbl);
    b.setAttribute('aria-label', p.key === 'lamp' ? 'Toggle night shift' : `${p.label}, on ${p.where}`);
    b.addEventListener('click', () => activate(p.key));
    b.addEventListener('mouseenter', () => { pinHover = p.key; });
    b.addEventListener('mouseleave', () => { pinHover = null; });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pinHover = p.key; });
    b.addEventListener('blur', () => { pinHover = null; });
    pinsEl.appendChild(b);
    pinEls[p.key] = { el: b, dot, lbl };
  });
  function syncLampPin() {
    const p = pinEls.lamp;
    if (!p) return;
    p.dot.textContent = isNight ? '☀' : '☾';
    p.lbl.textContent = isNight ? 'Lights on' : 'Night shift';
  }
  syncLampPin();
  const pv = new THREE.Vector3();
  const pinPts = Object.keys(pinEls).map((k) => ({ k, x: 0, y: 0, off: false }));
  function updatePins() {
    for (const p of pinPts) {
      const o = W.objects[p.k];
      pv.copy(o.anchor);
      pv.y += o.group.position.y - o.baseY;
      pv.project(camera);
      p.off = pv.z > 1 || pv.x < -1.02 || pv.x > 1.02 || pv.y < -1.02 || pv.y > 1.02;
      p.x = ((pv.x + 1) / 2) * Wc;
      p.y = ((1 - pv.y) / 2) * Hc;
    }
    // nudge pins apart when the room is small and their dots would overlap
    const minD = Wc < 520 ? 25 : 28;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < pinPts.length; i++) {
        for (let j = i + 1; j < pinPts.length; j++) {
          const a = pinPts[i], b = pinPts[j];
          if (a.off || b.off) continue;
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d >= minD) continue;
          if (d < 0.5) { dx = 0.6; dy = 0.8; d = 1; }
          const push = (minD - d) / 2;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
    for (const p of pinPts) {
      const el = pinEls[p.k].el;
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.classList.toggle('off', p.off);
      el.classList.toggle('left', p.x > Wc - 200);
      el.classList.toggle('hot', hoverKey === p.k || pinHover === p.k);
    }
  }

  /* ---------- events from the page ---------- */
  document.addEventListener('ab:theme', () => {
    mixTarget = AB.theme() === 'dark' ? 1 : 0;
  });
  document.addEventListener('ab:panel', (e) => {
    focusKey = e.detail && e.detail.open ? e.detail.key : null;
    drag.az = 0;
    drag.el = 0;
    rectDirty = true;
    wake(2600); // the camera flies to the object: every frame for that
  });
  // scrolling moves the camera too (it rises as the room leaves), so draw every frame meanwhile
  window.addEventListener('scroll', () => { if (visible) wake(600); }, { passive: true });

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let t = 0, introT = reduce ? 10 : 0, shadowFrames = 3;
  const objs = Object.values(W.objects);
  if (!reduce) objs.forEach((o) => o.group.scale.setScalar(0.0001));

  // If frames still come slowly, draw fewer pixels: a quarter step at a time, never below 1×,
  // never back up (so it can't flicker between the two)
  const perf = { s: 0, n: 0, hold: 0 };
  function adapt(gap) {
    if (dpr <= 1 || introT < 3 || performance.now() < perf.hold) return;
    perf.s += gap;
    perf.n++;
    if (perf.s < 2) return;
    const slow = perf.s / perf.n > 1 / 42;
    perf.s = 0;
    perf.n = 0;
    if (!slow) return;
    dpr = Math.max(1, dpr - 0.25);
    renderer.setPixelRatio(dpr);
    perf.hold = performance.now() + 1500;
  }

  let lastTick = 0, lastDraw = 0;
  function frame() {
    const now = performance.now();
    const gap = (now - lastTick) / 1000;
    lastTick = now;
    if (gap > 0 && gap < 0.25) adapt(gap);
    if (low && now - lastDraw < 30 && now > busyUntil && introT >= 2.6 && mix === mixTarget) return;
    lastDraw = now;
    // capped so a returning tab doesn't jump, but loose enough that slow devices still finish the intro
    const dt = Math.min(0.1, clock.getDelta());
    t += dt;
    const intro = introT < 2.6;
    introT += dt;

    if (mix !== mixTarget) {
      mix = lerp(mix, mixTarget, 1 - Math.exp(-dt * 2.6));
      if (Math.abs(mix - mixTarget) < 0.003) mix = mixTarget;
      applyMix(mix);
      const n = mix > 0.5;
      if (n !== isNight) { isNight = n; drawLaptop(now); drawPhone(); syncLampPin(); }
    }

    updateCamera(dt, t, intro);

    if (pointerDirty && pointerInside && !(down && down.moved)) {
      pointerDirty = false;
      const k = pick();
      if (k !== hoverKey) { hoverKey = k; canvas.classList.toggle('hovering', !!k); }
    }

    objs.forEach((o, i) => {
      const want = hoverKey === o.key || pinHover === o.key || focusKey === o.key ? 1 : 0;
      const prev = o.hover;
      o.hover = lerp(o.hover, want, 1 - Math.exp(-dt * 10));
      if (Math.abs(o.hover - prev) > 0.0005) shadowFrames = Math.max(shadowFrames, 1);
      o.group.position.y = o.baseY + o.hover * 0.04;
      if (intro && !reduce) {
        const p = clamp((introT - 0.45 - i * 0.08) / 0.6, 0, 1);
        o.group.scale.setScalar(Math.max(0.0001, p === 0 ? 0 : easeOutBack(p)));
        shadowFrames = Math.max(shadowFrames, 1);
      } else if (o.group.scale.x !== 1 && !reduce && introT < 3) {
        o.group.scale.setScalar(1);
        shadowFrames = Math.max(shadowFrames, 1);
      }
    });

    if (lampBump > 0 && W.objects.lamp) {
      lampBump = Math.max(0, lampBump - dt * 1.6);
      W.objects.lamp.group.rotation.z = Math.sin(t * 24) * 0.05 * lampBump;
      shadowFrames = Math.max(shadowFrames, 1);
    }

    W.updaters.forEach((f) => f(dt, t));
    updateBubbles(dt);
    syncCalc(dt);

    // the laptop screen is a canvas re-sent to the GPU each time: half as often on phones, where it's tiny anyway
    if (!reduce && now - laptopLast > (low ? 220 : 110)) drawLaptop(now);

    if (shadowFrames > 0) { renderer.shadowMap.needsUpdate = true; shadowFrames--; }
    renderer.render(scene, camera);
    updatePins();
  }

  let visible = true, running = false, lost = false, started = false;
  function setLoop() {
    const want = started && visible && !document.hidden && !lost;
    if (want && !running) { clock.getDelta(); renderer.setAnimationLoop(frame); running = true; }
    else if (!want && running) { renderer.setAnimationLoop(null); running = false; }
  }
  if ('IntersectionObserver' in window) {
    // stop drawing once the room has (almost) scrolled away
    new IntersectionObserver(([e]) => { visible = e.isIntersecting && e.intersectionRatio >= 0.05; setLoop(); }, { threshold: [0, 0.05, 0.1] }).observe(topEl);
  }
  document.addEventListener('visibilitychange', setLoop);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);

  // Phones drop the GPU context when memory runs low or the tab sleeps, and usually hand it back.
  // Meanwhile the loader shows; only if it never comes back does the page switch to the classic view.
  let lostTimer = 0;
  function giveUp() {
    if (!lost) return;
    if (AB.world) AB.world.ready = false;
    topEl.classList.add('is-fallback');
  }
  function armGiveUp() {
    clearTimeout(lostTimer);
    if (lost && !document.hidden) lostTimer = setTimeout(giveUp, 5000);
  }
  document.addEventListener('visibilitychange', armGiveUp);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // without this the browser never offers the context back
    lost = true;
    setLoop();
    topEl.classList.remove('ready', 'pins-on');
    armGiveUp();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    // three.js has already rebuilt its own GL state; refill what lived only on the GPU
    lost = false;
    clearTimeout(lostTimer);
    setEnv();
    shadowFrames = 3;
    drawPhone();
    drawLaptop(performance.now());
    perf.hold = performance.now() + 3000;
    if (AB.world) AB.world.ready = true;
    topEl.classList.remove('is-fallback');
    topEl.classList.add('ready', 'pins-on');
    setLoop();
  });

  /* ---------- go ---------- */
  function go() {
    started = true;
    AB.world = { ready: true, scene, camera, renderer, objects: W.objects };
    topEl.classList.remove('is-fallback');
    topEl.classList.add('ready');
    setTimeout(() => topEl.classList.add('pins-on'), reduce ? 0 : 1700);
    setLoop();
  }
  // compile the shaders off the main thread where the browser can (a phone can otherwise freeze for a second)
  Promise.resolve(renderer.compileAsync ? renderer.compileAsync(scene, camera) : renderer.compile(scene, camera))
    .catch(() => {}).then(go);
}
