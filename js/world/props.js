/* =========================================================
   world/props.js · everything that sits on the desk or floor.
   Each clickable object registers itself with W.addObject.
   Desk surface is at y = 1.04.
   ========================================================= */

const DESK_Y = 1.04;

export function buildProps(W, scene) {
  const { THREE, RBox, T } = W;
  const props = new THREE.Group();
  props.name = 'props';
  scene.add(props);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const rod = (a, b, r, mat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const m = W.mesh(new THREE.CylinderGeometry(r, r, dir.length(), 10), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  };
  const ink = W.std(0x2A2520, { roughness: 0.45 });
  const pink = W.std(0xD9445F, { roughness: 0.5 });

  /* ---------- laptop: the Pivot Path document pipeline, running ---------- */
  const laptop = new THREE.Group();
  const alu = W.std(0xC4BEB5, { metalness: 0.55, roughness: 0.35 });
  const lBase = W.mesh(new RBox(0.92, 0.03, 0.62, 2, 0.012), alu);
  lBase.position.y = 0.015;
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), W.std(0x2B2825, { roughness: 0.85 }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.031, -0.07);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), W.std(0xB3ADA4, { metalness: 0.4, roughness: 0.4 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.031, 0.19);
  const lid = new THREE.Group();
  lid.position.set(0, 0.03, -0.3);
  lid.rotation.x = -0.26;
  const shell = W.mesh(new RBox(0.92, 0.6, 0.02, 2, 0.01), alu);
  shell.position.y = 0.3;
  const docCanvas = T.canvas(640, 400);
  const docTex = W.tex(docCanvas);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.525), new THREE.MeshBasicMaterial({ map: docTex, toneMapped: false }));
  screen.position.set(0, 0.3, 0.0115);
  lid.add(shell, screen);
  laptop.add(lBase, keys, pad, lid);
  laptop.position.set(0.55, DESK_Y, -1.74);
  laptop.rotation.y = 0.12;
  props.add(laptop);
  W.screens.laptop = { canvas: docCanvas, tex: docTex, mesh: screen, lid };
  W.addObject('pivot', laptop, V(0.55, 1.8, -1.88));

  const laptopGlow = new THREE.PointLight(0xFFF1DC, 0, 2.6, 2);
  laptopGlow.position.set(0.55, 1.42, -1.38);
  props.add(laptopGlow);
  W.night.push((m) => { laptopGlow.intensity = 0.15 + m * 1.6; });

  /* ---------- phone on a stand: incoming orders ---------- */
  const phone = new THREE.Group();
  const standMat = W.std(0x6B4128, { roughness: 0.6 });
  const sBase = W.mesh(new RBox(0.3, 0.025, 0.24, 2, 0.008), standMat);
  sBase.position.y = 0.0125;
  const lip = W.mesh(new RBox(0.3, 0.04, 0.03, 2, 0.008), standMat);
  lip.position.set(0, 0.035, 0.07);
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.03, 0.04);
  tilt.rotation.x = -0.28;
  const body = W.mesh(new RBox(0.34, 0.7, 0.03, 3, 0.04), W.std(0x1F1D1B, { roughness: 0.3, metalness: 0.3 }));
  body.position.y = 0.35;
  const phoneCanvas = T.canvas(300, 620);
  const phoneTex = W.tex(phoneCanvas);
  const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.64), new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false }));
  pScreen.position.set(0, 0.35, 0.0161);
  tilt.add(body, pScreen);
  // back support: rises from the rear of the base and stops just behind the phone
  const prop = W.mesh(new THREE.BoxGeometry(0.2, 0.27, 0.02), standMat);
  prop.position.set(0, 0.16, -0.095);
  prop.rotation.x = 0.18;
  phone.add(sBase, lip, tilt, prop);
  phone.position.set(1.45, DESK_Y, -1.95);
  phone.rotation.y = 0.22;
  props.add(phone);
  W.screens.phone = { canvas: phoneCanvas, tex: phoneTex, mesh: pScreen };
  W.addObject('pushaan', phone, V(1.45, 1.98, -1.95));

  /* ---------- desk lamp (click it: night shift) ---------- */
  const lamp = new THREE.Group();
  const lb = W.mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.03, 32), ink);
  lb.position.y = 0.015;
  const j0 = V(0, 0.03, 0), j1 = V(0, 0.52, 0.1), j2 = V(0, 0.62, 0.42);
  lamp.add(lb, rod(j0, j1, 0.013, ink), rod(j1, j2, 0.013, ink));
  [j1, j2].forEach((p) => { const k = W.mesh(new THREE.SphereGeometry(0.024, 12, 10), pink); k.position.copy(p); lamp.add(k); });
  const aim = V(0, -1, 0.38).normalize();
  const shade = W.mesh(new THREE.ConeGeometry(0.14, 0.2, 32, 1, true), W.std(0xD9445F, { roughness: 0.45, side: THREE.DoubleSide }));
  shade.quaternion.setFromUnitVectors(V(0, 1, 0), aim.clone().negate());
  shade.position.copy(j2).addScaledVector(aim, 0.05);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xFFF3D6, emissive: 0xFFC97A, emissiveIntensity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), bulbMat);
  bulb.position.copy(j2).addScaledVector(aim, 0.09);
  lamp.add(shade, bulb);
  const lampLight = new THREE.SpotLight(0xFFC98A, 0, 0, 0.95, 0.65, 2);
  lampLight.position.copy(bulb.position);
  lampLight.target.position.set(0, 0, 0.62);
  lamp.add(lampLight, lampLight.target);
  const lampGlowMat = new THREE.SpriteMaterial({ map: W.glowTex, color: 0xFFB45E, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampGlow = new THREE.Sprite(lampGlowMat);
  lampGlow.scale.setScalar(0.7);
  lampGlow.position.copy(bulb.position);
  lamp.add(lampGlow);
  lamp.position.set(-1.05, DESK_Y, -2.25);
  lamp.rotation.y = 0.25;
  props.add(lamp);
  W.addObject('lamp', lamp, V(-1.05, 1.9, -2.0));
  W.night.push((m) => {
    lampLight.intensity = m * 9;
    bulbMat.emissiveIntensity = 0.2 + m * 3.2;
    lampGlowMat.opacity = m * 0.85;
  });
  W.lights.lamp = lampLight;

  /* ---------- folders + magnifier: semantic file search ---------- */
  const folders = new THREE.Group();
  [[0x2F5DA8, 0.0, 0.06], [0xE0A33A, 0.028, -0.05], [0x1E7A53, 0.056, 0.1]].forEach(([col, y, r], i) => {
    const f = W.mesh(new RBox(0.42, 0.024, 0.32, 2, 0.006), W.std(col, { roughness: 0.7 }));
    f.position.y = 0.012 + y;
    f.rotation.y = r;
    const tab = W.mesh(new THREE.BoxGeometry(0.12, 0.024, 0.04), W.std(col, { roughness: 0.7 }));
    tab.position.set(-0.1 + i * 0.09, 0.012 + y, -0.17);
    tab.rotation.y = r;
    folders.add(f, tab);
  });
  const mag = new THREE.Group();
  const ring = W.mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 32), ink);
  ring.rotation.x = Math.PI / 2;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.072, 32), new THREE.MeshStandardMaterial({ color: 0xBFE3FF, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1 }));
  glass.rotation.x = -Math.PI / 2;
  const handle = W.mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.15, 12), W.std(0x6B4128));
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 0.15;
  mag.add(ring, glass, handle);
  mag.position.set(0.02, 0.1, 0.02);
  mag.rotation.set(0.12, -0.5, 0);
  folders.add(mag);
  folders.position.set(-0.6, DESK_Y, -2.05);
  props.add(folders);
  W.addObject('nexa', folders, V(-0.6, 1.42, -2.05));

  /* ---------- toy sailboat on a stand: Keel ---------- */
  const boat = new THREE.Group();
  {
  const standWood = W.std(0x8A5A3B, { roughness: 0.6 });
  const sBase = W.mesh(new RBox(0.24, 0.02, 0.09, 2, 0.006), standWood);
  sBase.position.y = 0.01;
  boat.add(sBase);
  [-0.075, 0.085].forEach((x) => {
    const post = W.mesh(new THREE.BoxGeometry(0.014, 0.13, 0.014), standWood);
    post.position.set(x, 0.085, 0);
    boat.add(post);
  });
  const hullY = 0.2;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.15, 0);
  hullShape.lineTo(0.16, 0);
  hullShape.quadraticCurveTo(0.12, -0.05, 0.04, -0.056);
  hullShape.lineTo(-0.11, -0.052);
  hullShape.quadraticCurveTo(-0.15, -0.045, -0.15, 0);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 12 });
  hullGeo.translate(0, 0, -0.025);
  const hull = W.mesh(hullGeo, W.std(0xF1EAE0, { roughness: 0.45 }));
  hull.position.y = hullY;
  const stripe = W.mesh(new THREE.BoxGeometry(0.27, 0.012, 0.068), W.std(0x2F5DA8, { roughness: 0.5 }));
  stripe.position.set(0.005, hullY - 0.016, 0);
  // the keel itself: the part under the water that keeps it steady, in the accent colour
  const keelShape = new THREE.Shape();
  keelShape.moveTo(-0.035, 0);
  keelShape.lineTo(0.05, 0);
  keelShape.lineTo(0.022, -0.1);
  keelShape.lineTo(-0.012, -0.1);
  keelShape.closePath();
  const keelGeo = new THREE.ExtrudeGeometry(keelShape, { depth: 0.01, bevelEnabled: false });
  keelGeo.translate(0, 0, -0.005);
  const keel = W.mesh(keelGeo, pink);
  keel.position.y = hullY - 0.05;
  const bulb = W.mesh(new THREE.SphereGeometry(0.018, 16, 10), pink);
  bulb.scale.set(2.3, 0.85, 0.85);
  bulb.position.set(0.006, hullY - 0.152, 0);
  const mast = W.mesh(new THREE.CylinderGeometry(0.0045, 0.0055, 0.34, 8), ink);
  mast.position.set(0.02, hullY + 0.17, 0);
  const sailMat = W.std(0xFBF7EF, { roughness: 0.85, side: THREE.DoubleSide });
  const main = new THREE.Shape();
  main.moveTo(0, 0.018); main.lineTo(0, 0.31); main.lineTo(-0.135, 0.022); main.closePath();
  const mainSail = W.mesh(new THREE.ShapeGeometry(main), sailMat);
  mainSail.position.set(0.012, hullY, 0);
  const jib = new THREE.Shape();
  jib.moveTo(0, 0.25); jib.lineTo(0.125, 0.012); jib.lineTo(0, 0.02); jib.closePath();
  const jibSail = W.mesh(new THREE.ShapeGeometry(jib), W.std(0xF4C9CF, { roughness: 0.85, side: THREE.DoubleSide }));
  jibSail.position.set(0.028, hullY, 0);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0); flagShape.lineTo(0.07, -0.016); flagShape.lineTo(0, -0.032); flagShape.closePath();
  const flag = W.mesh(new THREE.ShapeGeometry(flagShape), W.std(0xD9445F, { roughness: 0.5, side: THREE.DoubleSide }));
  flag.position.set(0.02, hullY + 0.335, 0);
  boat.add(hull, stripe, keel, bulb, mast, mainSail, jibSail, flag);
  boat.position.set(-1.05, DESK_Y, -1.3);
  boat.rotation.y = -0.45;
  props.add(boat);
  W.addObject('keel', boat, V(-1.05, 1.62, -1.3));
  W.updaters.push((dt, t) => { flag.rotation.y = Math.sin(t * 2.6) * 0.35; });
  }

  /* ---------- calculator: Sahi Byaaj ---------- */
  const calc = new THREE.Group();
  const cBody = W.mesh(new RBox(0.3, 0.035, 0.42, 2, 0.012), W.std(0x26221D, { roughness: 0.5 }));
  cBody.position.y = 0.0175;
  const calcCanvas = T.calcFace('₹10,479');
  const calcTex = W.tex(calcCanvas);
  const cFace = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.385), W.std(0xffffff, { map: calcTex, roughness: 0.55 }));
  cFace.rotation.x = -Math.PI / 2;
  cFace.position.y = 0.0356;
  calc.add(cBody, cFace);
  calc.position.set(-0.4, DESK_Y, -1.3);
  calc.rotation.y = 0.35;
  props.add(calc);
  W.screens.calc = { tex: calcTex, text: '₹10,479' };
  W.addObject('sahi', calc, V(-0.4, 1.36, -1.3));

  /* ---------- kulhad: let’s talk ---------- */
  const kulhad = new THREE.Group();
  const kPts = [[0, 0], [0.065, 0], [0.07, 0.012], [0.093, 0.16], [0.085, 0.164], [0.064, 0.018], [0, 0.018]].map(([x, y]) => new THREE.Vector2(x, y));
  const kMesh = W.mesh(new THREE.LatheGeometry(kPts, 36), W.std(0xB8643A, { roughness: 0.95 }));
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.08, 32), W.std(0xC8955E, { roughness: 0.35 }));
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.13;
  kulhad.add(kMesh, tea);
  const steamMat = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.SpriteMaterial({ map: W.puffTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.userData.off = i / 3;
    kulhad.add(s);
    steamMat.push(s);
  }
  kulhad.position.set(1.2, DESK_Y, -1.2);
  props.add(kulhad);
  W.addObject('contact', kulhad, V(1.2, 1.5, -1.2));
  W.updaters.push((dt, t) => {
    steamMat.forEach((s) => {
      const p = (t * 0.28 + s.userData.off) % 1;
      s.position.set(Math.sin(p * 6 + s.userData.off * 9) * 0.025, 0.17 + p * 0.32, 0);
      s.scale.setScalar(0.07 + p * 0.14);
      s.material.opacity = Math.sin(p * Math.PI) * 0.42;
    });
  });

  /* ---------- magazines: GDG On Campus VIT and the two blogs ---------- */
  const mags = new THREE.Group();
  const COVERS = [
    ['A New Era of PC', 'BLOG · GDG VIT · JUN 2026', '#22304D', '#F3EEE4', -0.12],
    ['Dad Called Me a Failure. I Built His Replacement Instead.', 'BLOG · GDG VIT · OCT 2026', '#2F6F6B', '#F7EEDC', 0.18],
    ['GDG On Campus', 'VIT VELLORE · INNER CORE', '#FFFFFF', '#1A1712', 0.05, { dots: true }]
  ];
  COVERS.forEach(([title, sub, bg, fg, r, o], i) => {
    const m = new THREE.Group();
    const page = W.mesh(new RBox(0.36, 0.014, 0.48, 2, 0.004), W.std(0xF6F0E4, { roughness: 0.9 }));
    page.position.y = 0.007;
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(0.355, 0.475), W.std(0xffffff, { map: W.tex(T.cover(title, sub, bg, fg, o)), roughness: 0.7 }));
    cv.rotation.x = -Math.PI / 2;
    cv.position.y = 0.0145;
    m.add(page, cv);
    m.position.y = i * 0.016;
    m.rotation.y = r;
    mags.add(m);
  });
  mags.position.set(2.0, DESK_Y, -1.3);
  props.add(mags);
  W.addObject('gdg', mags, V(2.0, 1.32, -1.3));

  /* ---------- tea tins: the blending system ---------- */
  const tins = new THREE.Group();
  const lidMat = W.std(0xD6B36A, { metalness: 0.75, roughness: 0.3 });
  [['ASSAM', '#2F7A55', 0.12, 0.32, -0.24, 0.0], ['DARJEELING', '#C2405A', 0.11, 0.27, 0.03, -0.08], ['MASALA', '#D99A2B', 0.1, 0.23, 0.27, 0.06]].forEach(([name, col, r, h, x, z]) => {
    const tin = new THREE.Group();
    const c = new THREE.Color(col);
    const can = W.mesh(new THREE.CylinderGeometry(r, r, h, 40), W.std(c, { roughness: 0.45, metalness: 0.25 }));
    can.position.y = h / 2;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.002, r + 0.002, h * 0.5, 40, 1, true),
      W.std(0xffffff, { map: W.tex(T.tinLabel(name, col)), roughness: 0.6 })
    );
    label.position.y = h * 0.47;
    label.rotation.y = 0.6 - Math.PI;
    const lidM = W.mesh(new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.035, 40), lidMat);
    lidM.position.y = h + 0.012;
    const knob = W.mesh(new THREE.SphereGeometry(0.022, 12, 8), lidMat);
    knob.position.y = h + 0.04;
    tin.add(can, label, lidM, knob);
    tin.position.set(x, 0, z);
    tins.add(tin);
  });
  tins.position.set(2.1, DESK_Y, -2.22);
  props.add(tins);
  W.addObject('blend', tins, V(2.1, 1.62, -2.22));

  /* ---------- snake plant ---------- */
  const plant = new THREE.Group();
  const potPts = [[0, 0], [0.17, 0], [0.19, 0.03], [0.23, 0.36], [0.25, 0.37], [0.25, 0.4], [0.21, 0.4], [0.2, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = W.mesh(new THREE.LatheGeometry(potPts, 36), W.std(0xF1E8DA, { roughness: 0.6 }));
  const band = W.mesh(new THREE.CylinderGeometry(0.224, 0.214, 0.06, 36, 1, true), W.std(0x2F5DA8, { roughness: 0.6 }));
  band.position.y = 0.26;
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.205, 28), W.std(0x4A3424, { roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.37;
  plant.add(pot, band, soil);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(-0.045, 0);
  leafShape.quadraticCurveTo(-0.06, 0.5, 0, 1);
  leafShape.quadraticCurveTo(0.06, 0.5, 0.045, 0);
  leafShape.closePath();
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
  const leafMats = [W.std(0x2E6B3C, { roughness: 0.6 }), W.std(0x3F7F45, { roughness: 0.6 }), W.std(0x285E35, { roughness: 0.6 })];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.3;
    const h = 0.55 + ((i * 37) % 10) / 22;
    const leaf = W.mesh(leafGeo, leafMats[i % 3]);
    leaf.scale.set(1, h, 1);
    leaf.position.set(Math.cos(a) * 0.07, 0.36, Math.sin(a) * 0.07);
    leaf.rotation.set(Math.sin(a) * 0.18, -a + Math.PI / 2, -Math.cos(a) * 0.18);
    plant.add(leaf);
  }
  plant.position.set(3.0, 0, -2.0);
  props.add(plant);

  /* ---------- string lights ---------- */
  const wireMat = W.std(0x2A2520, { roughness: 0.6 });
  const bulbMats = [];
  const glowMats = [];
  const strand = (pts, count) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    props.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.006, 5, false), wireMat));
    for (let i = 1; i < count; i++) {
      const p = curve.getPoint(i / count);
      const m = new THREE.MeshStandardMaterial({ color: 0xFFF1D6, emissive: 0xFFB45E, emissiveIntensity: 0.3 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), m);
      b.position.copy(p).y -= 0.035;
      bulbMats.push(m);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.glowTex, color: 0xFFB45E, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.position.copy(b.position);
      g.scale.setScalar(0.34);
      glowMats.push(g.material);
      props.add(b, g);
    }
  };
  const swag = (a, b, n, sag, fixed) => {
    const pts = [];
    for (let i = 0; i <= n * 6; i++) {
      const u = i / (n * 6);
      const local = (u * n) % 1;
      const p = new THREE.Vector3().lerpVectors(a, b, u);
      p.y -= Math.sin(local * Math.PI) * sag;
      if (fixed === 'z') p.z = a.z; else p.x = a.x;
      pts.push(p);
    }
    return pts;
  };
  strand(swag(V(-3.38, 3.72, -2.44), V(3.4, 3.72, -2.44), 4, 0.22, 'z'), 22);
  strand(swag(V(-3.44, 3.72, -2.38), V(-3.44, 3.72, 2.4), 3, 0.2, 'x'), 16);
  const warm1 = new THREE.PointLight(0xFFB45E, 0, 6, 2);
  warm1.position.set(0.3, 3.05, -1.15);
  const warm2 = new THREE.PointLight(0xFFB45E, 0, 6, 2);
  warm2.position.set(-2.55, 3.05, 0.3);
  props.add(warm1, warm2);
  W.night.push((m) => {
    bulbMats.forEach((b) => { b.emissiveIntensity = 0.35 + m * 2.6; });
    glowMats.forEach((g) => { g.opacity = 0.08 + m * 0.8; });
    warm1.intensity = m * 1.9;
    warm2.intensity = m * 1.4;
  });

  return { props, laptop, phone, lamp, boat };
}
