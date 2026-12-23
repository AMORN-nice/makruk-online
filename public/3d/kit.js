// ของที่ทุกธีมใช้ร่วมกัน: วัสดุ กระดาน ตัวหมากทรงดั้งเดิม แสงธรรมชาติ และสถาปัตยกรรมฉากหลัง
//
// ธีมหนึ่งไฟล์ต้องส่งออก
//   sky        { top, horizon, ground, fog: [เริ่ม, ทึบ] }
//   labelColor สีตัวอักษรพิกัดบนกรอบ
//   pieces()   { w: { K: [[geometry, material], ...], ... }, b: {...} } ตัวหมากหันหน้าไปทาง +x
//   board()    กลุ่มกระดาน ผิวบนอยู่ที่ z = 0
//   backdrop() โต๊ะและฉากหลัง ผู้เล่นนั่งทาง -y
import * as THREE from 'three';
import {
  TAU, T, S, R, mul, range, merge, lathe, flutes, sphere, torus, box, tube, plate, circle, beads,
  horse, PROFILE, boardFrame, rng, tileNoise, paintedTexture, ramp, wrapUV, boxUV,
} from './geometry.js';

export const once = (fn) => { let v; return () => (v ??= fn()); };

// ---------- วัสดุ ----------
export const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...extra });
export const matte = (color, roughness = 0.9, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const gold = once(() => metal('#e2b04e', 0.24));

export function noiseMap(cells, seed, stops, repeat) {
  const n = tileNoise(512, cells, 5, seed), c = ramp(stops);
  return paintedTexture(512, (x, y) => c(n[y * 512 + x]), { repeat });
}
export const wood = (stops, seed, { cells = [2, 14], repeat, roughness = 0.38 } = {}) => matte('#ffffff', roughness, { map: noiseMap(cells, seed, stops, repeat) });
export const stone = (a, b, seed, repeat) => matte('#ffffff', 0.85, { map: noiseMap([4, 4], seed, [[0.3, a], [0.7, b]], repeat) });

// หินอ่อน: เส้นแร่คือแนวที่ noise ตัดค่ากึ่งกลาง บิดด้วย noise อีกชั้น
export function marble(base, mid, vein, seed, { width = 0.03, repeat, cells = 3, roughness = 0.16 } = {}) {
  const N = 512, n = tileNoise(N, [cells, cells], 6, seed), warp = tileNoise(N, [cells, cells], 3, seed + 1);
  const c = ramp([[0, vein], [width, mid], [width * 4, base]]);
  const map = paintedTexture(N, (x, y) => {
    const k = Math.floor((warp[y * N + x] - 0.5) * 220);
    return c(Math.abs(n[((y + k + N) % N) * N + ((x - k + N) % N)] - 0.5));
  }, { repeat });
  return matte('#ffffff', roughness, { map });
}

// ---------- แสงธรรมชาติ: แดดเฉียงจากซ้าย ท้องฟ้าเติมเงา ----------
export function daylight() {
  const sun = new THREE.DirectionalLight('#fff0d9', 2.5);
  sun.position.set(-7, -3.5, 10);
  return { sun, all: [sun, new THREE.HemisphereLight('#dcebff', '#a89a86', 0.55)] };
}

function skyGradient({ top, horizon, ground }) {
  const canvas = document.createElement('canvas');
  canvas.width = 4; canvas.height = 256;
  const ctx = canvas.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 256);
  [[0, top], [0.49, horizon], [0.52, ground], [1, ground]].forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function skyBackground(sky) {
  const tex = skyGradient(sky);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

// ท้องฟ้าจำลองไว้ให้วัสดุมันวาวสะท้อน
export function daylightEnvironment() {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24),
    new THREE.MeshBasicMaterial({ map: skyGradient({ top: '#86abc9', horizon: '#e9ebe8', ground: '#8f8172' }), side: THREE.BackSide })));
  const panel = (color, k, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel('#fff3e0', 9, 5, 5, [-10, 12, 4]);
  panel('#ffffff', 2.5, 9, 6, [9, 7, 6]);
  panel('#3b332c', 1, 14, 3, [0, 1.5, -13]); // แถบมืดให้โลหะมีมิติ
  panel('#3b332c', 1, 14, 3, [0, 1.5, 13]);
  return scene;
}

export const highlight = { last: '#ffe07a', select: '#ffd23c', target: '#1f9d57', capture: '#e5482d', check: '#ff2a14' };

// ---------- กระดาน ----------
export function mesher(group) {
  return (geo, material, matrix, cast = false) => {
    const o = new THREE.Mesh(geo, material);
    if (matrix) o.applyMatrix4(matrix);
    o.receiveShadow = true;
    o.castShadow = cast;
    group.add(o);
    return o;
  };
}

export function buildBoard({ surface, line, frame, edge, corner, lineWidth = 0.05, extras = [] }) {
  const g = new THREE.Group(), add = mesher(g);
  add(new THREE.PlaneGeometry(8.12, 8.12), surface);
  add(merge(range(9).flatMap((i) => {
    const w = i % 8 ? lineWidth : lineWidth * 1.8;
    return [[box(w, 8.09, 0.016), T(i - 4, 0, 0)], [box(8.09, w, 0.016), T(0, i - 4, 0)]];
  })), line);
  add(boxUV(boardFrame(), 0.25), frame, null, true);
  const rail = [];
  for (const [q, w, z] of [[0.1, 0.05, 0.078], [0.64, 0.06, 0.085]]) {
    const o = 4.06 + q, L = 2 * o + w;
    for (const s of [-1, 1]) rail.push([box(L, w, 0.03), T(0, s * o, z)], [box(w, L, 0.03), T(s * o, 0, z)]);
  }
  add(merge(rail), edge);
  add(merge([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [corner[0], T(sx * 4.425, sy * 4.425, 0.08)])), corner[1]);
  for (const [geo, material] of extras) add(geo, material);
  return g;
}

export function label(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 46px Kanit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(25,14,8,.75)'; // ขอบเข้มให้อ่านออกบนลายหินและไม้
  ctx.strokeText(text, 32, 34);
  ctx.fillStyle = color;
  ctx.fillText(text, 32, 34);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
}

// ---------- ตัวหมาก ----------
export const horseParts = once(() => horse());

export const star = (r) => range(10).map((i) => { const q = i % 2 ? r * 0.42 : r, a = TAU * i / 10; return [q * Math.cos(a), q * Math.sin(a)]; });

export function finishPieces(geo, white, black) {
  for (const parts of Object.values(geo)) for (const g of Object.values(parts)) wrapUV(g);
  const side = (m) => Object.fromEntries(Object.entries(geo).map(([k, parts]) => [k, Object.entries(parts).map(([part, g]) => [g, m[part]])]));
  return { w: side(white), b: side(black) };
}

// ชุดหมากไทยทรงดั้งเดิม; body = เนื้อหลัก, trim = ยอด/ขลิบ, band = เส้นคาดที่เขียนสี (ถ้ามี)
export function classicGeometry({ fluted, bands }) {
  const rings = (list) => list.map(([z, r, t]) => [torus(r, t * 0.8, 40, 6), T(0, 0, z)]);
  const TRIM = {
    K: [[0.34, 0.235, 0.018], [0.945, 0.232, 0.02], [1.152, 0.145, 0.014]], B: [[0.29, 0.203, 0.015], [0.76, 0.18, 0.016]],
    Q: [[0.212, 0.145, 0.012], [0.52, 0.15, 0.011]], R: [[0.10, 0.372, 0.016], [0.457, 0.17, 0.014]],
  };
  const FLUTE = { K: [0.38, 0.90, 16, 0.10], B: [0.32, 0.725, 14, 0.10], Q: [0.23, 0.50, 12, 0.10], R: [0.12, 0.43, 20, 0.07] };
  const FINIAL = { K: 1.17, B: 0.78, Q: 0.535, R: 0.475 };
  const geo = {};
  for (const k of ['K', 'B', 'Q', 'R']) {
    const P = PROFILE[k], z = FINIAL[k], lower = P.filter((p) => p[1] <= z + 1e-6), upper = P.filter((p) => p[1] > z - 1e-6);
    const body = [...lower, [0, lower[lower.length - 1][1], 1]], [bz, br] = TRIM[k][0];
    geo[k] = {
      body: fluted ? lathe(body, FLUTE[k][2] * 6, 4, flutes(...FLUTE[k])) : lathe(body, 48),
      trim: merge([lathe([[0, upper[0][1] - 0.004, 1], ...upper], 32), ...rings(TRIM[k]), beads(bz, br + 0.012, Math.round(br * 150), 0.013)]),
    };
  }
  const { head, mane } = horseParts();
  geo.N = { body: merge([head, lathe(PROFILE.N)]), trim: merge([mane, beads(0.205, 0.29, 40, 0.014), ...rings([[0.175, 0.335, 0.02]])]) };
  const edge = [[0, 0, 1], [0.32, 0, 1], [0.345, 0.03], [0.345, 0.12], [0.32, 0.15, 1]];
  geo.P = {
    body: lathe([...edge, [0.27, 0.152, 1], [0.255, 0.135, 1], [0.235, 0.135, 1], [0.22, 0.155, 1], [0.17, 0.158, 1], [0.155, 0.14, 1], [0.13, 0.14, 1], [0.115, 0.165], [0.06, 0.185], [0, 0.19, 1]], 48),
    trim: merge([...rings([[0.137, 0.245, 0.012]]), beads(0.135, 0.143, 18, 0.011)]),
  };
  // เบี้ยหงาย: หน้าเรียบ มีดาวนูน
  geo.F = {
    body: lathe([...edge, [0.29, 0.15, 1], [0.28, 0.135, 1], [0, 0.135, 1]], 48),
    trim: merge([...rings([[0.15, 0.30, 0.018]]), [plate(star(0.25), [], 0.05), T(0, 0, 0.145)]]),
  };
  if (bands) {
    const at = { K: [0.105, 0.352], B: [0.09, 0.302], Q: [0.067, 0.225], R: [0.225, 0.432], N: [0.05, 0.405], P: [0.075, 0.349], F: [0.075, 0.349] };
    for (const [k, [z, r]] of Object.entries(at)) geo[k].band = torus(r - 0.008, 0.022, 48, 6).translate(0, 0, z);
  }
  return geo;
}

// ---------- ฉากหลัง ----------
// ซุ้มโค้งเรียงกัน n ช่อง หันหน้าไปทาง -y
export function arcade(add, { n, open, pier, z0, spring, top, wall, trim, column, matrix }) {
  const p = open + pier, W = n * p + pier, r = open / 2, xs = range(n).map((i) => -W / 2 + pier + r + i * p);
  add(boxUV(plate([[-W / 2, z0], [W / 2, z0], [W / 2, top], [-W / 2, top]],
    xs.map((x) => [[x - r, z0 + 0.02], [x + r, z0 + 0.02], ...circle(r, 24, 0, Math.PI).map(([a, b]) => [x + a, spring + b])]), 1.2).applyMatrix4(R(Math.PI / 2, 'X')), 0.12), wall, matrix);
  const H = spring - z0, c = pier * 0.3;
  const shaft = lathe([[0, 0, 1], [c * 1.5, 0, 1], [c * 1.5, 0.25, 1], [c * 1.4, 0.42], [c * 1.05, 0.6, 1], [c * 0.88, H - 0.75, 1], [c, H - 0.72, 1], [c, H - 0.64, 1], [c * 0.9, H - 0.6, 1], [c * 1.45, H - 0.16, 1], [0, H - 0.15, 1]], 24, 3);
  add(wrapUV(merge(range(n + 1).map((i) => [shaft, T(-W / 2 + pier / 2 + i * p, -0.6 - c * 1.2, z0)])), 2, 0.4), column, matrix);
  add(merge([
    ...range(n + 1).map((i) => [box(c * 3.1, c * 3.1, 0.16), T(-W / 2 + pier / 2 + i * p, -0.6 - c * 1.2, spring - 0.07)]),
    ...xs.map((x) => [tube(range(21).map((k) => [(r + 0.1) * Math.cos(Math.PI * k / 20), 0, (r + 0.1) * Math.sin(Math.PI * k / 20)]), 0.1, 40, 6), T(x, -0.62, spring)]),
    ...xs.map((x) => [box(0.42, 0.3, 0.75), T(x, -0.65, spring + r + 0.25)]),
    [box(W, 0.3, 0.2), T(0, -0.7, top - 0.5)],
  ]), trim, matrix);
}

// ต้นไซปรัสกระจายบนเนิน
export function cypresses(add, material, height, count, seed, [x0, x1], [y0, y1]) {
  const rand = rng(seed);
  const tree = lathe([[0, 0, 1], [0.12, 0, 1], [0.12, 0.4, 1], [0.42, 0.7], [0.55, 1.6], [0.42, 3.2], [0.2, 4.6], [0, 5.4]], 8, 2);
  add(merge(range(count).map(() => {
    const x = x0 + (x1 - x0) * rand(), y = y0 + (y1 - y0) * rand();
    return [tree, mul(T(x, y, height(x, y) - 0.2), S(0.6 + 0.55 * rand()))];
  })), material);
}
