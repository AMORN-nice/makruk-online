// มุมมอง 3D ของกระดาน: รับ state เดียวกับกระดาน 2D มาวาด และแจ้งช่องที่ถูกแตะกลับไป ไม่มีกติกาอยู่ในนี้
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { daylight, daylightEnvironment, skyBackground, highlight, label } from './kit.js';
import * as marble from './theme-marble.js';
import * as wood from './theme-wood.js';
import * as maiolica from './theme-maiolica.js';
import * as steampunk from './theme-steampunk.js';

const THEMES = { marble, wood, maiolica, steampunk };

const FILES = 'abcdefgh';
const MOVE_MS = 420;
const at = (r, c) => [c - 3.5, r - 3.5]; // ฝั่งขาวอยู่ทาง -y

export function createView(container, onSquare, boardId) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(daylightEnvironment(), 0.02).texture;
  pmrem.dispose();

  const root = new THREE.Group(); // แกน z ชี้ขึ้น
  root.rotation.x = -Math.PI / 2;
  scene.add(root);
  const seat = new THREE.Group(); // ส่วนที่หันตามฝั่งของผู้เล่น: ฉาก ไฟ ป้ายพิกัด
  const marks = new THREE.Group();
  const men = new THREE.Group();
  root.add(seat, marks, men);
  const { sun, all } = daylight();
  for (const l of all) { seat.add(l); if (l.target) seat.add(l.target); }
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.03;

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 420);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 19;
  controls.minPolarAngle = 0.05;
  controls.maxPolarAngle = 1.3;

  // ---------- วาดเฉพาะเมื่อมีอะไรเปลี่ยน เพื่อประหยัดแบตเตอรี่ ----------
  let queued = false, active = true, anim = null;
  function invalidate() {
    if (queued || !active) return;
    queued = true;
    requestAnimationFrame((now) => {
      queued = false;
      if (!active) return;
      if (anim) stepAnim(now);
      renderer.render(scene, camera);
      if (anim) invalidate();
    });
  }
  controls.addEventListener('change', invalidate);
  canvas.addEventListener('webglcontextrestored', invalidate);
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    invalidate();
  }).observe(container);

  // ---------- กระดานและฉาก (เลือกได้ ไม่ผูกกับชุดหมาก) ----------
  const stages = {}; // สร้างเมื่อเลือกครั้งแรก แล้วเก็บไว้
  let stage = null, theme = null;
  function setBoard(id) {
    if (stage && theme === THEMES[id]) return;
    theme = THEMES[id];
    if (stage) { root.remove(stage.board); seat.remove(stage.backdrop); }
    stage = stages[id] ??= { board: theme.board(), backdrop: theme.backdrop(), sky: skyBackground(theme.sky) };
    root.add(stage.board);
    seat.add(stage.backdrop);
    scene.background = stage.sky;
    scene.fog = new THREE.Fog(theme.sky.horizon, ...theme.sky.fog);
    drawLabels();
    invalidate();
  }

  // ---------- ฝั่งที่นั่ง ----------
  let flip = null;
  const labels = new THREE.Group();
  seat.add(labels);
  function drawLabels() {
    for (const l of labels.children) { l.geometry.dispose(); l.material.map.dispose(); l.material.dispose(); }
    labels.clear();
    for (let i = 0; i < 8; i++) {
      const n = flip ? 7 - i : i;
      const file = label(FILES[n], theme.labelColor), rank = label(String(n + 1), theme.labelColor);
      file.position.set(i - 3.5, -4.42, 0.065);
      rank.position.set(-4.42, i - 3.5, 0.065);
      labels.add(file, rank);
    }
  }
  function sit(black) {
    if (flip === black) return;
    flip = black;
    seat.rotation.z = black ? Math.PI : 0;
    drawLabels();
    const s = black ? -1 : 1;
    controls.target.set(0, 0, 0.1 * s);
    camera.position.set(0, 11.6, 10.9 * s);
    const front = black ? Math.PI : 0;
    // กันไม่ให้หมุนไปหลังผนังฉาก
    controls.minAzimuthAngle = front - 1.1;
    controls.maxAzimuthAngle = front + 1.1;
    controls.update();
  }

  // ---------- ตัวหมาก ----------
  let sets = { w: 'steampunk', b: 'steampunk' }; // ชุดหมากของแต่ละฝ่าย
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));

  function makePiece({ t, c }, r, col) {
    const g = new THREE.Group();
    for (const [geo, material] of THEMES[sets[c]].pieces()[c][t]) {
      const m = new THREE.Mesh(geo, material);
      m.castShadow = !material.transparent;
      m.receiveShadow = !material.transparent;
      g.add(m);
    }
    // หันหน้าเข้าหาคู่ต่อสู้ ม้าเอียงข้างให้เห็นรูปหัวชัด
    g.rotation.z = (c === 'w' ? Math.PI / 2 : -Math.PI / 2) + (t === 'N' ? 0.8 : 0);
    g.userData = { t, c, r, col, set: sets[c] };
    g.position.set(...at(r, col), 0);
    men.add(g);
    return g;
  }

  function sync(target) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const want = target[r][c], have = board[r][c];
      if (have && (!want || want.t !== have.userData.t || want.c !== have.userData.c || sets[want.c] !== have.userData.set)) { men.remove(have); board[r][c] = null; }
      if (want && !board[r][c]) board[r][c] = makePiece(want, r, c);
    }
  }

  function startMove({ from, to }, next) {
    const piece = board[from[0]][from[1]], result = next[to[0]][to[1]];
    if (!piece || !result || piece.userData.c !== result.c) return;
    const captured = board[to[0]][to[1]];
    board[from[0]][from[1]] = null;
    board[to[0]][to[1]] = piece;
    piece.userData.r = to[0]; piece.userData.col = to[1];
    anim = {
      piece, captured, start: null, from: at(...from), to: at(...to), promote: piece.userData.t !== result.t,
      lift: piece.userData.t === 'N' ? 1.5 : 0.35, next,
    };
  }

  function stepAnim(now) {
    anim.start ??= now;
    const t = Math.min(1, (now - anim.start) / MOVE_MS), e = t * t * (3 - 2 * t);
    const { piece, from, to } = anim;
    piece.position.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e, Math.sin(Math.PI * t) * anim.lift);
    if (anim.promote) piece.rotation.x = Math.PI * e; // เบี้ยพลิกหงาย
    if (anim.captured && t > 0.6) { men.remove(anim.captured); anim.captured = null; }
    if (t === 1) endAnim();
  }

  function endAnim() {
    if (!anim) return;
    const { piece, captured, to, next } = anim;
    anim = null;
    piece.position.set(...to, 0);
    piece.rotation.x = 0;
    if (captured) men.remove(captured);
    sync(next);
  }

  // ---------- ไฮไลต์ช่อง ----------
  const markGeo = { fill: new THREE.PlaneGeometry(0.93, 0.93), dot: new THREE.CircleGeometry(0.16, 32), ring: new THREE.RingGeometry(0.42, 0.485, 48) };
  const markMat = Object.fromEntries(Object.entries({ last: 0.45, select: 0.65, target: 0.9, capture: 0.95, check: 0.75 }).map(([k, opacity]) =>
    [k, new THREE.MeshBasicMaterial({ color: highlight[k], transparent: true, opacity, depthWrite: false, toneMapped: false })]));
  function mark(shape, kind, [r, c], z) {
    const m = new THREE.Mesh(markGeo[shape], markMat[kind]);
    m.position.set(...at(r, c), z);
    marks.add(m);
  }

  // ---------- แตะเลือกช่อง ----------
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function squareAt(e) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
    const first = ray.intersectObject(men, true)[0];
    if (first) { const { r, col } = first.object.parent.userData; return [r, col]; }
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const r = Math.floor(4 - hit.z), c = Math.floor(hit.x + 4);
    return r >= 0 && r < 8 && c >= 0 && c < 8 ? [r, c] : null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || !e.isPrimary || e.button !== 0) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (moved > 8) return; // เป็นการลากหมุนกล้อง
    const sq = squareAt(e);
    if (sq) onSquare(...sq);
  });

  let lastKey = null;
  setBoard(boardId);
  return {
    setBoard,
    update(s, selected, targets) {
      const key = s.lastMove ? JSON.stringify(s.lastMove) + s.turn : '';
      const isNewMove = active && lastKey !== null && key && key !== lastKey;
      if (key !== lastKey || s.sets.w !== sets.w || s.sets.b !== sets.b) endAnim();
      sets = s.sets;
      sit(s.you === 'b');
      if (isNewMove && !matchMedia('(prefers-reduced-motion: reduce)').matches) startMove(s.lastMove, s.board);
      lastKey = key;
      if (anim) anim.next = s.board; else sync(s.board);

      for (const p of men.children) if (p !== anim?.piece) p.position.z = 0;
      marks.clear();
      if (s.lastMove) { mark('fill', 'last', s.lastMove.from, 0.011); mark('fill', 'last', s.lastMove.to, 0.011); }
      if (s.check) mark('fill', 'check', s.check, 0.013);
      if (selected) {
        mark('fill', 'select', selected, 0.012);
        board[selected[0]][selected[1]].position.z = 0.16;
      }
      for (const t of targets) mark(...(s.board[t[0]][t[1]] ? ['ring', 'capture'] : ['dot', 'target']), t, 0.014);
      invalidate();
    },
    setActive(on) {
      active = on;
      if (!on) { endAnim(); lastKey = null; } // กลับมาอีกครั้งให้วางตัวหมากตามจริงทันที ไม่เล่นแอนิเมชันย้อนหลัง
      invalidate();
    },
  };
}
