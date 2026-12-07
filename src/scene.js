// Home page 3D remedy table. Built into assets/scene.js with: npm run build
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector2, Vector3, Group, Mesh, InstancedMesh, Object3D,
  DirectionalLight, HemisphereLight, PointLight, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  ShadowMaterial, LatheGeometry, CylinderGeometry, SphereGeometry, BoxGeometry, TorusGeometry, PlaneGeometry,
  CircleGeometry, ExtrudeGeometry, TubeGeometry, BufferGeometry, Float32BufferAttribute, Shape, CatmullRomCurve3,
  CanvasTexture, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, PMREMGenerator, DoubleSide, BackSide, MathUtils,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import labelLogo from './label-logo.png'; // inlined by the build, so it also works when the page is opened as a file

const world = document.getElementById('approach');
const canvas = document.getElementById('scene');
if (world && canvas) boot();

async function boot() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.classList.remove('gl'); world.classList.remove('live'); return; } // the poster and the plain layout take over
  // building is split into short steps, so the page keeps moving while the table is put together
  const breathe = () => new Promise(r => setTimeout(r));
  let W = 1, H = 1, pos = 0, visible = true, mx = 0, my = 0, px = 0, py = 0, drag = 0, dragTo = 0, hourUser = null, hour = 10.5, intro = still ? 1 : 0, shownYet = false;

  const $ = s => world.querySelector(s), $$ = s => [...world.querySelectorAll(s)];
  const clamp = MathUtils.clamp, lerp = MathUtils.lerp, smooth = t => t * t * t * (t * (6 * t - 15) + 10);
  const small = () => innerWidth < 900;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  await breathe();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);

  /* ---------- materials ---------- */
  const std = (color, roughness = .8, metalness = 0, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const M = {
    stone: std('#d8cdb8', .95), stone2: std('#e4dccd', .92), forest: std('#17584a', .75), gold: std('#c59a55', .28, 1),
    steel: std('#d9dcda', .22, 1), cork: std('#a88866', .95), wood: std('#7d5a40', .75), pearl: std('#fffdf6', .45),
    clay: std('#8f5642', .9), leather: std('#12493d', .6), rubber: std('#123f36', .45), soil: std('#3d2c20', 1),
    leaf: std('#3c7f58', .6, 0, { side: DoubleSide }), leaf2: std('#6a9f62', .6, 0, { side: DoubleSide }), ceramic: std('#f7f1e6', .35),
    amber: new MeshPhysicalMaterial({ color: '#a8580f', roughness: .06, transparent: true, opacity: .5, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5, depthWrite: false }),
    clear: new MeshPhysicalMaterial({ color: '#dfeee6', roughness: .05, transparent: true, opacity: .26, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }),
    flame: new MeshBasicMaterial({ color: '#ffd27a', transparent: true, toneMapped: false }),
  };
  const add = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], cast = true) => {
    const m = new Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const lathe = (pts, seg = 72) => new LatheGeometry(pts.map(p => new Vector2(p[0], p[1])), seg);
  const disc = (r, h, b = .06) => lathe([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b * .3, h - b * .3], [r - b, h], [0, h]], 128);
  const dummy = new Object3D();
  const pearls = (list, r, parent, mat = M.pearl) => {
    const im = new InstancedMesh(new SphereGeometry(r, 14, 10), mat, list.length);
    list.forEach((p, i) => { dummy.position.set(...p); dummy.scale.setScalar(1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = im.receiveShadow = true; parent.add(im); return im;
  };
  const fill = (R, y0, y1, r) => { // loosely packed globules in a cylinder
    const out = []; let k = 0;
    for (let y = y0 + r; y < y1; y += r * 1.66, k++) for (let x = -R; x <= R; x += r * 2) for (let z = -R; z <= R; z += r * 2) {
      const px = x + (k % 2) * r + (rnd() - .5) * r * .5, pz = z + (k % 2) * r + (rnd() - .5) * r * .5;
      if (Math.hypot(px, pz) < R - r && y < y1 - (px + R) * .12) out.push([px, y + (rnd() - .5) * r * .4, pz]);
    } return out;
  };
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; const go = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; go(); return { t, go }; };

  /* ---------- table ---------- */
  const ground = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ color: '#3a2a12', opacity: .26 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  add(disc(4.9, .28), M.stone, scene);
  add(disc(1.75, .34), M.stone2, scene, [0, .28, -.25]);
  add(new TorusGeometry(4.35, .018, 8, 160), M.gold, scene, [0, .285, 0], [Math.PI / 2, 0, 0], false);

  // the site's arch, standing behind the bottle
  const archShape = (w, h) => { const s = new Shape(); s.moveTo(-w, 0); s.lineTo(-w, h); s.absarc(0, h, w, Math.PI, 0, true); s.lineTo(w, 0); s.closePath(); return s; };
  const ex = { depth: .3, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 4, curveSegments: 64 };
  add(new ExtrudeGeometry(archShape(1.75, 3.15), ex), M.forest, scene, [0, .28, -2.55]);
  const ringPts = []; for (let i = 0; i <= 20; i++) ringPts.push(new Vector3(-1.45, i / 20 * 3.15, 0));
  for (let i = 1; i <= 40; i++) { const a = Math.PI - i / 40 * Math.PI; ringPts.push(new Vector3(Math.cos(a) * 1.45, 3.15 + Math.sin(a) * 1.45, 0)); }
  for (let i = 1; i <= 20; i++) ringPts.push(new Vector3(1.45, 3.15 - i / 20 * 3.15, 0));
  add(new TubeGeometry(new CatmullRomCurve3(ringPts), 200, .022, 8), M.gold, scene, [0, .3, -2.19]);

  /* ---------- remedy bottle ---------- */
  const bottle = new Group(); bottle.position.set(0, .62, -.25); scene.add(bottle);
  const prof = [[0, 0], [.78, 0], [.86, .05], [.88, .14], [.88, 1.72], [.85, 1.9], [.74, 2.06], [.5, 2.2], [.38, 2.28], [.36, 2.36], [.36, 2.58], [.42, 2.6], [.42, 2.7], [.36, 2.72]];
  pearls(fill(.8, .06, 1.62, .088), .088, bottle);
  const back = M.amber.clone(); back.side = BackSide; back.opacity = .38;
  add(lathe(prof), back, bottle).renderOrder = 1;
  const glass = add(lathe(prof), M.amber, bottle); glass.renderOrder = 3;
  add(new CylinderGeometry(.35, .31, .5, 40), M.cork, bottle, [0, 2.74, 0]);
  add(new CylinderGeometry(.4, .4, .1, 48), M.gold, bottle, [0, 3.02, 0]);
  const logo = new Image();
  const label = paint(1024, 560, (g, w, h) => {
    g.fillStyle = '#faf5ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b08d57'; g.lineWidth = 5; g.strokeRect(26, 26, w - 52, h - 52); g.lineWidth = 2; g.strokeRect(40, 40, w - 80, h - 80);
    if (logo.complete && logo.naturalWidth) { const lh = h - 124, lw = lh * logo.naturalWidth / logo.naturalHeight; g.drawImage(logo, (w - lw) / 2, 62, lw, lh); }
  });
  const lab = add(new CylinderGeometry(.892, .892, 1.02, 64, 1, true, -1.07, 2.14), std('#ffffff', .8, 0, { map: label.t }), bottle, [0, .98, 0]); lab.renderOrder = 4;
  logo.src = labelLogo; const art = [logo.decode().then(label.go)]; // pictures and lettering that must be in place before the scene shows
  await breathe();

  // loose globules on the plinth, and a ribbon of them circling the bottle
  const loose = []; for (let i = 0; i < 34; i++) { const a = .2 + rnd() * 1.5, r = 1.05 + rnd() * .55; loose.push([Math.cos(a) * r, .62 + .075, -.25 + Math.sin(a) * r]); }
  pearls(loose, .075, scene);
  const ORB = 46, orbit = new InstancedMesh(new SphereGeometry(.07, 16, 12), M.pearl, ORB); orbit.castShadow = true; orbit.frustumCulled = false; scene.add(orbit);
  const orb = Array.from({ length: ORB }, (_, i) => ({ a: i / ORB * Math.PI * 4, y: i / ORB, j: rnd(), s: .45 + rnd() * .9 }));

  /* ---------- case book and stethoscope ---------- */
  const book = new Group(); book.position.set(-2.75, .28, 1.35); book.rotation.y = .42; scene.add(book);
  add(new BoxGeometry(2.1, .05, 1.42), M.leather, book, [0, .025, 0]);
  const page = side => paint(512, 700, (g, w, h) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ddd2bd'; g.lineWidth = 2;
    for (let y = 130; y < h - 50; y += 44) { g.beginPath(); g.moveTo(44, y); g.lineTo(w - 44, y); g.stroke(); }
    g.fillStyle = '#0d3b32'; g.font = 'italic 600 54px "Cormorant Garamond",Georgia,serif'; g.fillText(side ? 'Lifestyle' : 'Case history', 44, 92);
    g.strokeStyle = '#2c5c50'; g.lineWidth = 3; g.lineCap = 'round';
    for (let y = 122, n = 0; y < (side ? 360 : h - 90); y += 44, n++) { let x = 50; const end = w - 70 - ((n * 73) % 170); while (x < end) { const l = 26 + ((x * 7 + n * 31) % 46); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < l; k += 7) g.quadraticCurveTo(x + k + 2, y - 15 - ((k * 5 + x) % 9), x + k + 7, y); g.stroke(); x += l + 18; } }
  });
  [-1, 1].forEach(s => {
    const geo = new BoxGeometry(1, .1, 1.32, 16, 1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) * s + .5); if (p.getY(i) > 0) p.setY(i, .02 + Math.sin(Math.min(u * 1.25, 1) * Math.PI) * .07 + .03); }
    geo.computeVertexNormals();
    const tex = page(s > 0); art.push(document.fonts.load('italic 600 40px "Cormorant Garamond"').then(tex.go));
    const edge = std('#efe6d4', .9), top = std('#ffffff', .9, 0, { map: tex.t });
    add(geo, [edge, edge, top, edge, edge, edge], book, [s * .505, .1, 0]);
  });
  const pen = new Group(); pen.position.set(.52, .27, .18); pen.rotation.set(0, .7, 0); book.add(pen);
  add(new CylinderGeometry(.035, .035, .85, 20), M.leather, pen, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(new CylinderGeometry(.037, .037, .1, 20), M.gold, pen, [-.1, 0, 0], [0, 0, Math.PI / 2]);
  add(new CylinderGeometry(.035, .004, .16, 20), M.gold, pen, [-.5, 0, 0], [0, 0, -Math.PI / 2]);

  const st = new Group(); st.position.set(-2.35, .28, 2.75); scene.add(st);
  const tube = (pts, r, mat) => add(new TubeGeometry(new CatmullRomCurve3(pts.map(p => new Vector3(...p))), 90, r, 12), mat, st);
  tube([[1.25, .1, -.35], [1.1, .07, .15], [.55, .06, .5], [-.1, .06, .42], [-.45, .06, .05], [-.95, .06, .05]], .055, M.rubber);
  tube([[-.95, .06, .05], [-1.25, .06, .22], [-1.5, .06, .1], [-1.7, .06, -.15]], .045, M.rubber);
  tube([[-.95, .06, .05], [-1.2, .06, -.2], [-1.4, .06, -.5], [-1.45, .06, -.75]], .045, M.rubber);
  tube([[-1.7, .06, -.15], [-1.85, .06, -.4], [-1.86, .08, -.75], [-1.76, .12, -.98]], .025, M.steel);
  tube([[-1.45, .06, -.75], [-1.47, .07, -.95], [-1.54, .09, -1.1], [-1.64, .12, -1.16]], .025, M.steel);
  add(new SphereGeometry(.06, 16, 12), M.rubber, st, [-1.75, .12, -1.0]); add(new SphereGeometry(.06, 16, 12), M.rubber, st, [-1.66, .12, -1.17]);
  add(lathe([[0, 0], [.27, 0], [.29, .03], [.29, .08], [.2, .12], [.1, .15], [.1, .2], [0, .2]]), M.steel, st, [1.25, 0, -.5]);
  add(new TorusGeometry(.275, .02, 10, 60), M.gold, st, [1.25, .07, -.5], [Math.PI / 2, 0, 0]);

  await breathe();
  /* ---------- follow-up rack: one vial emptier than the last ---------- */
  const rack = new Group(); rack.position.set(2.75, .28, 1.3); rack.rotation.y = -.46; scene.add(rack);
  add(new BoxGeometry(2.35, .26, .62), M.wood, rack, [0, .13, 0]); add(new BoxGeometry(2.35, .07, .62), M.wood, rack, [0, .66, 0]);
  [-1.13, 1.13].forEach(x => add(new BoxGeometry(.09, .72, .62), M.wood, rack, [x, .36, 0]));
  for (let i = 0; i < 5; i++) {
    const x = -.84 + i * .42, g = new Group(); g.position.set(x, .27, 0); rack.add(g);
    pearls(fill(.135, .02, .94 - i * .19, .042), .042, g);
    add(lathe([[0, 0], [.13, 0], [.15, .03], [.15, .98], [.12, 1.05], [.12, 1.12]], 36), M.clear, g, [0, 0, 0], [0, 0, 0], false).renderOrder = 3;
    add(new CylinderGeometry(.115, .105, .2, 24), M.cork, g, [0, 1.17, 0]);
    add(new CylinderGeometry(.154, .154, .16, 36, 1, true), i % 2 ? M.gold : M.forest, g, [0, .62, 0], [0, 0, 0], false);
  }

  await breathe();
  /* ---------- plant, mortar ---------- */
  const leafGeo = (() => { // folded, drooping leaf along +z
    const pos = [], idx = [], N = 10;
    for (let i = 0; i <= N; i++) { const t = i / N, w = Math.sin(Math.pow(t, .72) * Math.PI) * .2, y = -t * t * .22; pos.push(-w, y + w * .4, t, 0, y, t, w, y + w * .4, t); if (i < N) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const plant = new Group(); plant.position.set(2.85, .28, -1.35); scene.add(plant);
  add(lathe([[0, 0], [.46, 0], [.5, .04], [.66, .82], [.7, .84], [.7, .94], [.6, .94], [.58, .82], [0, .8]]), M.ceramic, plant);
  add(new CircleGeometry(.6, 40), M.soil, plant, [0, .83, 0], [-Math.PI / 2, 0, 0], false);
  const stems = [];
  for (let s = 0; s < 11; s++) {
    const g = new Group(), a = s * 2.4, H = 1.15 + rnd() * 1.25, lean = .25 + rnd() * .55; g.position.y = .82; g.rotation.y = a; plant.add(g); stems.push({ g, p: rnd() * 6, a });
    const c = new CatmullRomCurve3([new Vector3(0, 0, .08), new Vector3(0, H * .5, .08 + lean * .25), new Vector3(0, H, .1 + lean)]);
    add(new TubeGeometry(c, 16, .016, 6), M.leaf, g);
    for (let l = 0; l < 8; l++) {
      const t = .25 + l / 8 * .75, p = c.getPoint(t), k = (1 - Math.abs(t - .6) * .9) * .62, m = add(leafGeo, (l + s) % 3 ? M.leaf : M.leaf2, g, [p.x, p.y, p.z]);
      m.rotation.order = 'YXZ'; m.rotation.set(-.45 + rnd() * .3, (l % 2 ? 1 : -1) * (1.15 - t * .5), 0); m.scale.setScalar(k);
    }
  }
  const mortar = new Group(); mortar.position.set(3.75, .28, -.25); mortar.scale.setScalar(.8); scene.add(mortar);
  add(lathe([[0, 0], [.36, 0], [.38, .06], [.28, .14], [.3, .2], [.52, .42], [.6, .78], [.55, .8], [.47, .46], [.26, .28], [0, .25]]), M.ceramic, mortar);
  add(lathe([[0, 0], [.1, .02], [.13, .1], [.07, .26], [.055, .9], [.08, 1.0], [.06, 1.08], [0, 1.1]], 32), M.ceramic, mortar, [-.05, .3, .05], [.25, 0, -.5]);

  await breathe();
  /* ---------- clay lamps ---------- */
  const lamps = [[-1.55, 2.55], [1.35, 2.9], [-3.6, -.7], [3.95, .75], [-1.95, -1.15]].map(([x, z], i) => {
    const g = new Group(); g.position.set(x, .28, z); if (i === 0) g.position.set(-.2, .28, 2.95); scene.add(g);
    add(lathe([[0, 0], [.13, 0], [.27, .13], [.25, .15], [.14, .06], [0, .05]], 36), M.clay, g);
    const f = add(lathe([[0, 0], [.05, .05], [.055, .1], [.03, .19], [0, .28]], 16), M.flame, g, [0, .1, 0], [0, 0, 0], false); f.receiveShadow = false;
    return { f, p: i * 1.7 };
  });
  const lampA = new PointLight('#ffc27a', 0, 9, 1.7); lampA.position.set(.4, 1, 3); scene.add(lampA);
  const lampB = new PointLight('#ffc27a', 0, 9, 1.7); lampB.position.set(-3.2, 1.1, .1); scene.add(lampB);
  const lampC = new PointLight('#ffc27a', 0, 9, 1.7); lampC.position.set(3.8, 1.2, 1); scene.add(lampC);
  const inner = new PointLight('#ff9a35', 0, 5, 1.5); inner.position.set(0, 1.9, .9); scene.add(inner);

  /* ---------- daylight ---------- */
  const sun = new DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(small() ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const hemi = new HemisphereLight('#fff', '#cbb58d', .5); scene.add(hemi);
  //        hour  sky top    sky foot   sun colour power env  hemi lamps
  const DAY = [
    [7,    '#f6e3cb', '#f3d9ba', '#ffd3a2', 2.3, .34, .4, .12],
    [10.5, '#f5f0e5', '#eee5d4', '#fff1dc', 2.7, .36, .42, 0],
    [14,   '#f1f3ec', '#ebe7da', '#fff8ec', 2.7, .4, .45, 0],
    [17,   '#f8e8cd', '#f2d8b0', '#ffdcae', 2.5, .34, .38, .1],
    [18.3, '#f3d3a8', '#ebba86', '#ffb984', 2.1, .3, .34, .4],
    [19.1, '#16483e', '#2a5145', '#ffb48a', .9, .24, .45, .9],
    [21,   '#071f1b', '#0f332c', '#a9c6dc', .8, .2, .4, .9],
  ].map(r => [r[0], new Color(r[1]), new Color(r[2]), new Color(r[3]), ...r.slice(4)]);
  const cA = new Color(), cB = new Color(); let lampPow = 0, lastHour = -1;
  const stage = $('.stage');
  function daylight(h) {
    if (Math.abs(h - lastHour) < .002) return; lastHour = h;
    let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1][0]) i++;
    const a = DAY[i], b = DAY[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), n = k => lerp(a[k], b[k], t);
    stage.style.setProperty('--sky', cA.lerpColors(a[1], b[1], t).getStyle()); stage.style.setProperty('--foot', cB.lerpColors(a[2], b[2], t).getStyle());
    sun.color.lerpColors(a[3], b[3], t); sun.intensity = n(4); scene.environmentIntensity = n(5); hemi.intensity = n(6); lampPow = n(7);
    const d = (h - 7) / 14, az = lerp(-1.95, 1.75, d), el = .36 + Math.sin(clamp(d * 1.12, 0, 1) * Math.PI) * .62;
    sun.position.set(Math.sin(az) * Math.cos(el) * 16, Math.sin(el) * 16, Math.cos(az) * Math.cos(el) * 9 + 1.5);
    ground.material.opacity = lerp(.26, .5, lampPow);
    world.classList.toggle('dark', h > 18.72);
  }

  /* ---------- camera stops: look-at point, angle, distance, height, side shift ---------- */
  const STOPS = [
    { t: [0, 1.75, 0],       a: .16,  r: 18.6, y: 5.2, s: .215,  h: 10.5 },
    { t: [-2.45, .4, 1.85],  a: -.3,  r: 6.8,  y: 5.0, s: .19,  h: 12.5 },
    { t: [0, 2.05, -.2],     a: .06,  r: 8.8,  y: 1.0, s: .2,  h: 15.5 },
    { t: [2.75, .95, 1.2],   a: -.34, r: 7.2,  y: 1.9, s: -.19,   h: 17.8 },
    { t: [2.7, 1.5, -.9],    a: .72,  r: 8.6,  y: 2.0, s: -.2,  h: 20 },
  ];
  const N = STOPS.length - 1, tgt = new Vector3();

  function frameCamera(f) {
    const i = Math.min(Math.floor(f), N - 1), k = smooth(clamp((f - i - .16) / .68, 0, 1)), A = STOPS[i], B = STOPS[i + 1], mob = small();
    const n = key => lerp(A[key], B[key], k), far = mob ? clamp(1.02 / camera.aspect, 1, 1.9) * (f < 1 ? lerp(.9, 1, k) : 1) : clamp(1.6 / camera.aspect, 1, 1.35);
    tgt.set(lerp(A.t[0], B.t[0], k), lerp(A.t[1], B.t[1], k), lerp(A.t[2], B.t[2], k));
    const arc = Math.sin(k * Math.PI) * 1.3; // pull back a little mid-flight
    const e = 1 - Math.pow(1 - intro, 3), ang = n('a') + px * .09 + drag + (1 - e) * -.34, r = (n('r') + arc) * far + (1 - e) * 1.8;
    camera.position.set(tgt.x + Math.sin(ang) * r, tgt.y + n('y') * (mob ? 1.15 : 1) - py * .35 + (1 - e) * .9, tgt.z + Math.cos(ang) * r);
    camera.lookAt(tgt);
    if (mob) camera.setViewOffset(W, H, 0, H * lerp(f < 1 ? (H < 760 ? -.31 : -.23) : .17, f < 1 ? .17 : .17, f < 1 ? k : 1), W, H);
    else camera.setViewOffset(W, H, -n('s') * W, f < 1 ? lerp(-.02, 0, k) * H : 0, W, H);
    camera.updateMatrixWorld();
    return lerp(A.h, B.h, k);
  }

  /* ---------- page interface ---------- */
  const panels = $$('.beat'), pills = $$('.stops button'), pins = $$('.pin'), range = $('#hour'), out = $('#hourOut'), v = new Vector3();
  const anchors = [[-2.75, .6, 1.35], [0, 3.7, -.25], [2.75, 1.75, 1.3], [3.0, 3.1, -1.35]];
  const clock = h => { const m = Math.round(h * 4) * 15, H24 = Math.floor(m / 60); return `${(H24 + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H24 < 12 ? 'am' : 'pm'}`; };
  let shown = '';
  function readout(h) {
    const q = Math.round(h * 4) / 4, open = (q >= 10.5 && q < 13.5) || (q >= 17 && q < 20.5), txt = clock(h) + (open ? ', clinic open' : ', clinic closed');
    if (hourUser === null) range.value = h; range.style.setProperty('--p', (h - 7) / 14 * 100 + '%');
    if (txt !== shown) { shown = txt; out.textContent = txt; out.classList.toggle('open', open); range.setAttribute('aria-valuetext', txt); }
  }
  range.addEventListener('input', () => { hourUser = +range.value; if (still) paintOnce(); });
  const goTo = i => { const top = world.offsetTop + i * (world.offsetHeight - stage.offsetHeight) / N; window.lenis ? window.lenis.scrollTo(top, { duration: 1.6 }) : scrollTo({ top, behavior: 'smooth' }); };
  pills.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  pins.forEach((b, i) => b.addEventListener('click', () => goTo(i + 1)));

  let active = -1;
  function ui(f) {
    const near = Math.round(f);
    if (near !== active) { active = near; pills.forEach((b, i) => i === near ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); world.dataset.stop = near; }
    panels.forEach((el, i) => {
      const d = f - i, o = clamp(1 - (Math.abs(d) - .2) / .22, 0, 1), side = i < 3 ? -1 : 1, k = (1 - o) * Math.sign(d || 1);
      el.style.opacity = o; el.style.visibility = o < .01 ? 'hidden' : 'visible';
      el.style.transform = small() ? `translate3d(0,${-k * 40}px,0)` : i ? `perspective(1100px) translate3d(0,${-k * 70}px,${-(1 - o) * 160}px) rotateY(${-side * (1 - o) * 22}deg)` : `perspective(1100px) translate3d(0,${-k * 90}px,${-(1 - o) * 200}px)`;
    });
    const po = small() ? 0 : clamp(1 - f / .22, 0, 1) * smooth(clamp((intro - .6) / .4, 0, 1));
    pins.forEach((el, i) => {
      el.style.opacity = po; el.style.visibility = po < .01 ? 'hidden' : 'visible'; if (po < .01) return;
      v.set(...anchors[i]).project(camera); el.style.transform = `translate3d(${((v.x * .5 + .5) * W).toFixed(1)}px,${((-v.y * .5 + .5) * H).toFixed(1)}px,0)`;
    });
  }

  /* ---------- loop ---------- */
  function animate(t) {
    const spread = smooth(clamp(1 - Math.abs(pos - 2) / 1.1, 0, 1));
    orb.forEach((o, i) => {
      const a = o.a + t * .16 + pos * 1.1, r = 1.3 + o.j * .28 + spread * .25, y = .95 + o.y * 3.1 + Math.sin(t * .7 + i) * .05;
      dummy.position.set(Math.cos(a) * r, y, -.25 + Math.sin(a) * r * .92); dummy.scale.setScalar(o.s); dummy.updateMatrix(); orbit.setMatrixAt(i, dummy.matrix);
    }); orbit.instanceMatrix.needsUpdate = true;
    stems.forEach(s => { s.g.rotation.x = Math.sin(t * .9 + s.p) * .022; s.g.rotation.z = Math.cos(t * .7 + s.p) * .02; });
    const fl = 1 + Math.sin(t * 9) * .04 + Math.sin(t * 13.7) * .04;
    lamps.forEach(l => { const k = lampPow * (1 + Math.sin(t * 11 + l.p) * .08); l.f.visible = lampPow > .02; l.f.scale.set(Math.min(1, k * 1.3), k, Math.min(1, k * 1.3)); });
    lampA.intensity = lampPow * 9 * fl; lampB.intensity = lampPow * 8 * fl; lampC.intensity = lampPow * 7 * fl; inner.intensity = lampPow * 5;
  }
  const progress = () => clamp((scrollY - world.offsetTop) / Math.max(1, world.offsetHeight - stage.offsetHeight), 0, 1) * N;
  let quality = 1, slowFor = 0;
  function resize() {
    const r = canvas.getBoundingClientRect(); if (r.width === W && r.height === H) return; W = r.width; H = r.height; renderer.setPixelRatio(Math.min(devicePixelRatio, small() ? 1.5 : 1.75) * quality); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    if (still) paintOnce(); else if (shownYet) { frameCamera(pos); renderer.render(scene, camera); } // resizing clears the canvas, so never leave it empty for a frame
  }
  function paintOnce() { hour = hourUser ?? 10.5; daylight(hour); readout(hour); animate(0); frameCamera(0); renderer.render(scene, camera); }
  let last = 0, raf = 0;
  function tick(ms) {
    raf = requestAnimationFrame(tick); const gap = ms - last, dt = clamp(gap / 1000, 0, .05); last = ms;
    // a device that cannot keep up gets a slightly softer picture instead of a stuttering one
    slowFor = gap > 24 && gap < 200 ? slowFor + 1 : Math.max(0, slowFor - .5);
    if (slowFor > 20 && quality > .7) { slowFor = 0; quality *= .82; W = 0; resize(); }
    const damp = (a, b, l) => MathUtils.damp(a, b, l, dt);
    intro = Math.min(1, intro + dt / 2.8); pos = progress(); // Lenis already smooths the scroll itself
    px = damp(px, mx, 3); py = damp(py, my, 3); drag = damp(drag, dragTo, 5);
    const auto = frameCamera(pos); hour = damp(hour, hourUser ?? auto, 7); daylight(hour); readout(hourUser ?? hour);
    animate(ms / 1000); ui(pos); renderer.render(scene, camera);
  }
  const run = () => { const on = visible && !document.hidden; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };

  await breathe();
  world.classList.add(still ? 'still' : 'live');
  new ResizeObserver(resize).observe(stage); resize();
  const artReady = Promise.race([Promise.allSettled(art), new Promise(r => setTimeout(r, 1500))]);
  if (still) { paintOnce(); Promise.allSettled(art).then(paintOnce); world.classList.add('ready'); return; }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; document.body.classList.toggle('in-world', visible); if (shownYet) run(); }).observe(world);
  document.addEventListener('visibilitychange', () => { if (shownYet) run(); });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  let from = null; // drag the scene to look around
  canvas.addEventListener('pointerdown', e => { from = e.clientX + dragTo * 400; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
  canvas.addEventListener('pointermove', e => { if (from !== null) dragTo = clamp(-(e.clientX - from) / 400, -.75, .75); });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { from = null; dragTo = 0; canvas.classList.remove('held'); }));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; run(); world.classList.remove('ready'); });
  canvas.addEventListener('webglcontextrestored', () => { visible = true; lastHour = -1; run(); world.classList.add('ready'); });
  // warm up out of sight: shaders, textures and shadows are all on the graphics card before anything is shown
  await artReady; pos = progress(); hour = frameCamera(pos); daylight(hour); readout(hour); animate(0); ui(pos);
  lamps.forEach(l => { l.f.visible = true; });
  await renderer.compileAsync(scene, camera);
  for (let n = 0, calm = 0, then = performance.now(); n < 20 && calm < 3 && !document.hidden; n++) {
    renderer.render(scene, camera); await new Promise(r => requestAnimationFrame(r));
    const now = performance.now(); calm = now - then < 24 ? calm + 1 : 0; then = now;
  }
  // if the still picture is already up, fade straight into the same view; otherwise glide in
  if (document.documentElement.classList.contains('slow')) intro = 1;
  shownYet = true; run(); world.classList.add('ready');
  // a link such as index.html#approach lands on the first step
  if (location.hash === '#approach') setTimeout(() => goTo(1), 300);
}
