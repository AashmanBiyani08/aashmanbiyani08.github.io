/* =========================================================
   world/room.js · the room itself: floor, walls, the arched
   jharokha window, desk, chair, rug and everything on the walls.
   Floor spans x[-3.5, 3.5], z[-2.5, 2.5]; walls are 3.8 high.
   ========================================================= */

export const WIN = { x: 0.55, y0: 1.45, w: 1.6, yS: 2.45, apex: 3.15 };

function arch(THREE, w, grow = 0, Cls = THREE.Path) {
  const p = new Cls();
  const l = w.x - w.w / 2 - grow, r = w.x + w.w / 2 + grow;
  const b = w.y0 - grow, s = w.yS, a = w.apex + grow * 1.25;
  p.moveTo(l, b);
  p.lineTo(r, b);
  p.lineTo(r, s);
  p.quadraticCurveTo(r, s + (a - s) * 0.72, w.x, a);
  p.quadraticCurveTo(l, s + (a - s) * 0.72, l, s);
  p.lineTo(l, b);
  return p;
}

export function buildRoom(W, scene) {
  const { THREE, RBox, T } = W;
  const room = new THREE.Group();
  room.name = 'room';
  scene.add(room);

  /* ---------- floor slab ---------- */
  const tileTex = W.tex(T.tiles(), { repeat: [3.61, 2.61] });
  const floorTop = W.std(0xffffff, { map: tileTex, roughness: 0.8 });
  const slabSide = W.std(0xA65A3C, { roughness: 0.9 });
  const floor = W.mesh(new THREE.BoxGeometry(7.22, 0.26, 5.22), [slabSide, slabSide, floorTop, slabSide, slabSide, slabSide], { cast: false });
  floor.position.set(-0.11, -0.13, -0.11);
  room.add(floor);

  const shadowTex = W.tex(T.glow(), { srgb: false });
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 8.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, -0.34, 0.05);
  contact.renderOrder = -1;
  room.add(contact);
  W.contact = contact;

  /* ---------- walls ---------- */
  const wallMat = W.std(0xF1E6D6, { roughness: 0.93 });
  const capMat = W.std(0xD9C6A9, { roughness: 0.9 });

  const backShape = new THREE.Shape();
  backShape.moveTo(-3.72, 0);
  backShape.lineTo(3.5, 0);
  backShape.lineTo(3.5, 3.8);
  backShape.lineTo(-3.72, 3.8);
  backShape.closePath();
  backShape.holes.push(arch(THREE, WIN));
  const back = W.mesh(new THREE.ExtrudeGeometry(backShape, { depth: 0.22, bevelEnabled: false, curveSegments: 28 }), [wallMat, capMat]);
  back.position.z = -2.72;
  room.add(back);

  const left = W.mesh(new THREE.BoxGeometry(0.22, 3.8, 5.22), [wallMat, wallMat, capMat, capMat, capMat, capMat]);
  left.position.set(-3.61, 1.9, -0.11);
  room.add(left);

  // caps along the top edges
  const capTop = W.std(0xC9B392, { roughness: 0.85 });
  const cap1 = W.mesh(new THREE.BoxGeometry(7.3, 0.06, 0.3), capTop, { receive: false });
  cap1.position.set(-0.11, 3.83, -2.61);
  const cap2 = W.mesh(new THREE.BoxGeometry(0.3, 0.06, 5.3), capTop, { receive: false });
  cap2.position.set(-3.61, 3.83, -0.07);
  room.add(cap1, cap2);

  // pink dado, cream trim, baseboard
  const dado = W.std(0xE2A29B, { roughness: 0.9 });
  const trim = W.std(0xF7EEDC, { roughness: 0.7 });
  const base = W.std(0xA8684A, { roughness: 0.8 });
  const strip = (w, h, d, x, y, z, m) => { const s = W.mesh(new THREE.BoxGeometry(w, h, d), m, { cast: false }); s.position.set(x, y, z); room.add(s); };
  strip(7.0, 0.95, 0.014, 0, 0.475, -2.493, dado);
  strip(0.014, 0.95, 5.0, -3.493, 0.475, 0, dado);
  strip(7.0, 0.04, 0.03, 0, 0.96, -2.485, trim);
  strip(0.03, 0.04, 5.0, -3.485, 0.96, 0, trim);
  strip(7.0, 0.1, 0.03, 0, 0.05, -2.485, base);
  strip(0.03, 0.1, 5.0, -3.485, 0.05, 0, base);

  /* ---------- the jharokha window ---------- */
  const frameMat = W.std(0x2F6F6B, { roughness: 0.55 });
  const frameShape = arch(THREE, WIN, 0.075, THREE.Shape);
  frameShape.holes.push(arch(THREE, WIN, 0));
  const frame = W.mesh(new THREE.ExtrudeGeometry(frameShape, { depth: 0.3, bevelEnabled: false, curveSegments: 28 }), frameMat);
  frame.position.z = -2.76;
  room.add(frame);
  const bar = (w, h, x, y) => { const b = W.mesh(new THREE.BoxGeometry(w, h, 0.05), frameMat); b.position.set(x, y, -2.6); room.add(b); };
  bar(0.045, WIN.apex - WIN.y0 - 0.05, WIN.x, (WIN.apex + WIN.y0) / 2 - 0.02);
  bar(WIN.w, 0.045, WIN.x, WIN.yS);
  const sill = W.mesh(new RBox(WIN.w + 0.36, 0.06, 0.24, 2, 0.015), trim);
  sill.position.set(WIN.x, WIN.y0 - 0.03, -2.44);
  room.add(sill);
  const ledge = W.mesh(new RBox(WIN.w + 0.7, 0.06, 0.18, 2, 0.015), trim);
  ledge.position.set(WIN.x, WIN.apex + 0.2, -2.42);
  room.add(ledge);
  [-1, 1].forEach((s) => {
    const br = W.mesh(new THREE.BoxGeometry(0.05, 0.14, 0.1), trim);
    br.position.set(WIN.x + s * (WIN.w / 2 + 0.22), WIN.apex + 0.1, -2.45);
    room.add(br);
  });

  // the city outside (two planes, cross-faded for day and night)
  const outGeo = new THREE.PlaneGeometry(5.0, 2.3);
  const outDay = new THREE.Mesh(outGeo, new THREE.MeshBasicMaterial({ map: W.tex(T.sky(false)), toneMapped: false }));
  const outNight = new THREE.Mesh(outGeo, new THREE.MeshBasicMaterial({ map: W.tex(T.sky(true)), toneMapped: false, transparent: true, opacity: 0, depthWrite: false }));
  outDay.position.set(WIN.x, 2.15, -2.95);
  outNight.position.set(WIN.x, 2.15, -2.94);
  room.add(outDay, outNight);
  W.night.push((m) => { outNight.material.opacity = m; outNight.visible = m > 0.01; });

  /* ---------- rug ---------- */
  const rugMesh = W.mesh(new THREE.PlaneGeometry(3.0, 2.06), W.std(0xffffff, { map: W.tex(T.rug()), roughness: 0.95 }), { cast: false });
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.position.set(0.5, 0.006, -0.3);
  room.add(rugMesh);

  /* ---------- desk ---------- */
  const wood = W.std(0x9A6440, { roughness: 0.6 });
  const woodDark = W.std(0x6B4128, { roughness: 0.7 });
  const desk = new THREE.Group();
  const top = W.mesh(new RBox(3.8, 0.08, 1.5, 3, 0.025), wood);
  top.position.set(0, 1.0, 0);
  desk.add(top);
  [[-1.78, -0.64], [1.78, -0.64], [-1.78, 0.64], [1.78, 0.64]].forEach(([x, z]) => {
    const leg = W.mesh(new RBox(0.08, 0.96, 0.08, 2, 0.015), woodDark);
    leg.position.set(x, 0.48, z);
    desk.add(leg);
  });
  const apron = W.mesh(new THREE.BoxGeometry(3.5, 0.1, 0.03), woodDark);
  apron.position.set(0, 0.91, 0.7);
  desk.add(apron);
  const drawers = W.mesh(new RBox(0.9, 0.56, 1.3, 2, 0.02), wood);
  drawers.position.set(1.28, 0.66, -0.02);
  desk.add(drawers);
  [0.8, 0.52].forEach((y) => {
    const front = W.mesh(new RBox(0.82, 0.22, 0.02, 2, 0.008), woodDark);
    front.position.set(1.28, y, 0.645);
    const knob = W.mesh(new THREE.SphereGeometry(0.022, 12, 8), W.std(0xE2B04A, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(1.28, y, 0.67);
    desk.add(front, knob);
  });
  desk.position.set(0.55, 0, -1.72);
  room.add(desk);

  /* ---------- chair ---------- */
  const cane = W.std(0xCFA26A, { roughness: 0.75 });
  const chair = new THREE.Group();
  const seat = W.mesh(new RBox(0.62, 0.07, 0.58, 2, 0.025), cane);
  seat.position.y = 0.55;
  const cushion = W.mesh(new RBox(0.52, 0.07, 0.48, 3, 0.03), W.std(0xD9445F, { roughness: 0.85 }));
  cushion.position.y = 0.62;
  const backrest = W.mesh(new RBox(0.62, 0.62, 0.06, 2, 0.025), cane);
  backrest.position.set(0, 0.95, 0.27);
  chair.add(seat, cushion, backrest);
  [[-0.27, -0.24], [0.27, -0.24], [-0.27, 0.26], [0.27, 0.26]].forEach(([x, z]) => {
    const leg = W.mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 10), woodDark);
    leg.position.set(x, 0.275, z);
    chair.add(leg);
  });
  chair.position.set(0.6, 0, -0.45);
  chair.rotation.y = 0.3;
  room.add(chair);

  /* ---------- corkboard: “how I work” ---------- */
  const board = new THREE.Group();
  const bFrame = W.mesh(new RBox(1.3, 0.9, 0.05, 2, 0.015), woodDark);
  const corkMesh = W.mesh(new THREE.PlaneGeometry(1.18, 0.78), W.std(0xffffff, { map: W.tex(T.cork()), roughness: 1 }), { cast: false });
  corkMesh.position.z = 0.027;
  board.add(bFrame, corkMesh);
  const NOTES = [
    ['Ask why first.', '#F6D776', -0.36, 0.16, 0.06],
    ['Trust is a feature.', '#F4A7B5', 0.06, 0.18, -0.05],
    ['Own the logic.', '#A9D9B8', -0.16, -0.18, -0.04],
    ['Batch, don’t grind.', '#AFC8F0', 0.36, -0.14, 0.07]
  ];
  const pinCols = [0xD9445F, 0x1E7A53, 0x2F5DA8, 0xC47F1A];
  NOTES.forEach(([text, col, x, y, r], i) => {
    const n = W.mesh(new THREE.PlaneGeometry(0.3, 0.3), W.std(0xffffff, { map: W.tex(T.note(text, col)), roughness: 0.9 }), { cast: false });
    n.position.set(x, y, 0.031 + i * 0.002);
    n.rotation.z = r;
    const pin = W.mesh(new THREE.SphereGeometry(0.018, 12, 8), W.std(pinCols[i], { roughness: 0.35 }));
    pin.position.set(x - Math.sin(r) * 0.12, y + Math.cos(r) * 0.12, 0.05);
    board.add(n, pin);
  });
  board.position.set(-2.3, 2.1, -2.475);
  room.add(board);
  W.addObject('how', board, new THREE.Vector3(-2.3, 2.62, -2.42));

  /* ---------- the clock (India time) ---------- */
  const clock = new THREE.Group();
  const rim = W.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 48), W.std(0x1A1712, { roughness: 0.4 }));
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.27, 48), W.std(0xffffff, { map: W.tex(T.clockFace()), roughness: 0.6 }));
  face.position.z = 0.027;
  const hand = (w, h, col) => {
    const g = new THREE.BoxGeometry(w, h, 0.008);
    g.translate(0, h / 2 - 0.02, 0);
    const m = new THREE.Mesh(g, W.std(col, { roughness: 0.4 }));
    m.position.z = 0.034;
    return m;
  };
  const hourHand = hand(0.022, 0.15, 0x1A1712);
  const minuteHand = hand(0.014, 0.22, 0x1A1712);
  minuteHand.position.z = 0.04;
  const capDot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 16), W.std(0xD9445F));
  capDot.rotation.x = Math.PI / 2;
  capDot.position.z = 0.046;
  clock.add(rim, face, hourHand, minuteHand, capDot);
  clock.position.set(2.6, 2.85, -2.47);
  room.add(clock);
  W.updaters.push(() => {
    const min = window.AB && window.AB.istMinutes ? window.AB.istMinutes() : 600;
    hourHand.rotation.z = -((min % 720) / 720) * Math.PI * 2;
    minuteHand.rotation.z = -((min % 60) / 60) * Math.PI * 2;
  });

  /* ---------- framed honours: the awards ---------- */
  const art = new THREE.Group();
  const aFrame = W.mesh(new RBox(0.86, 0.66, 0.04, 2, 0.01), W.std(0x2A2520, { roughness: 0.5 }));
  const matte = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.58), W.std(0xFBF6EC, { roughness: 0.9 }));
  matte.position.z = 0.021;
  const printMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.495), W.std(0xffffff, { map: W.tex(T.awards()), roughness: 0.85 }));
  printMesh.position.z = 0.023;
  art.add(aFrame, matte, printMesh);
  art.position.set(2.6, 1.95, -2.475);
  room.add(art);
  W.addObject('awards', art, new THREE.Vector3(2.6, 2.36, -2.45));

  /* ---------- hackathon shelf on the left wall ---------- */
  const shelf = new THREE.Group();
  const plank = W.mesh(new RBox(0.3, 0.05, 2.1, 2, 0.012), wood);
  shelf.add(plank);
  [-0.8, 0.8].forEach((z) => {
    const br = W.mesh(new THREE.BoxGeometry(0.2, 0.14, 0.04), woodDark);
    br.position.set(-0.04, -0.09, z);
    shelf.add(br);
  });
  const gold = W.std(0xE2B04A, { metalness: 0.85, roughness: 0.28 });
  const bronze = W.std(0xC57D4B, { metalness: 0.8, roughness: 0.32 });
  const silver = W.std(0xD8D8DC, { metalness: 0.75, roughness: 0.3 });
  const pink = W.std(0xD9445F, { roughness: 0.5 });
  const green = W.std(0x1E7A53, { roughness: 0.6 });
  const plinth = (z) => { const p = W.mesh(new RBox(0.14, 0.04, 0.14, 2, 0.01), W.std(0x2A2520, { roughness: 0.5 })); p.position.set(0, 0.045, z); shelf.add(p); };

  // Exasol Hackathon, 1st: gold cup
  const cupPts = [[0, 0], [0.06, 0], [0.06, 0.02], [0.02, 0.03], [0.016, 0.09], [0.03, 0.11], [0.07, 0.15], [0.08, 0.22], [0.075, 0.22], [0.064, 0.16], [0.02, 0.125], [0, 0.125]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = W.mesh(new THREE.LatheGeometry(cupPts, 32), gold);
  cup.position.set(0, 0.065, 0.75);
  [-1, 1].forEach((s) => {
    const h = W.mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 16, Math.PI), gold);
    h.position.set(0, 0.235, 0.75 + s * 0.07);
    h.rotation.set(0, -s * Math.PI / 2, -Math.PI / 2);
    shelf.add(h);
  });
  plinth(0.75);
  shelf.add(cup);

  // ExaThon India, 3rd: bronze medal
  const medal = new THREE.Group();
  const disc = W.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.016, 32), bronze);
  disc.rotation.z = Math.PI / 2;
  const three = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: W.tex(T.glyph('3', '#5A2E12')), transparent: true, roughness: 0.5 }));
  three.position.x = 0.009;
  three.rotation.y = Math.PI / 2;
  const ribbonA = W.mesh(new THREE.BoxGeometry(0.008, 0.16, 0.04), pink);
  ribbonA.position.set(-0.004, 0.13, -0.02);
  ribbonA.rotation.x = 0.35;
  const ribbonB = W.mesh(new THREE.BoxGeometry(0.008, 0.16, 0.04), green);
  ribbonB.position.set(-0.004, 0.13, 0.02);
  ribbonB.rotation.x = -0.35;
  medal.add(disc, three, ribbonA, ribbonB);
  medal.position.set(0, 0.15, 0.25);
  plinth(0.25);
  shelf.add(medal);

  // WEHack, best in track: gold star
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.04 : 0.095;
    const a = (i / 10) * Math.PI * 2;
    if (i === 0) star.moveTo(Math.sin(a) * r, Math.cos(a) * r); else star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  star.closePath();
  const starMesh = W.mesh(new THREE.ExtrudeGeometry(star, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), gold);
  starMesh.rotation.y = Math.PI / 2;
  starMesh.position.set(-0.01, 0.17, -0.25);
  plinth(-0.25);
  shelf.add(starMesh);

  // PUSHPAK, selected: a rocket still on the pad
  const rocket = new THREE.Group();
  const bodyPts = [[0, 0], [0.035, 0.01], [0.04, 0.06], [0.038, 0.14], [0, 0.14]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = W.mesh(new THREE.LatheGeometry(bodyPts, 24), silver);
  const nose = W.mesh(new THREE.ConeGeometry(0.038, 0.07, 24), pink);
  nose.position.y = 0.175;
  rocket.add(body, nose);
  for (let i = 0; i < 3; i++) {
    const fin = W.mesh(new THREE.BoxGeometry(0.006, 0.05, 0.04), pink);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 0.04, 0.025, Math.cos(a) * 0.04);
    fin.rotation.y = a;
    rocket.add(fin);
  }
  rocket.position.set(0, 0.065, -0.75);
  rocket.rotation.z = -0.12;
  plinth(-0.75);
  shelf.add(rocket);

  shelf.position.set(-3.35, 2.35, -1.0);
  room.add(shelf);
  W.addObject('hacks', shelf, new THREE.Vector3(-3.3, 2.82, -1.0));

  return { room, floor, back, left, desk, chair, clock };
}
