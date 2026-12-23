// ชิ้นส่วนรูปทรงพื้นฐานที่สร้างด้วยโค้ด ใช้ร่วมกันได้ทุกธีม
// แกน z ชี้ขึ้น, 1 หน่วย = 1 ช่องกระดาน (view.js เป็นคนหมุนทั้งฉากให้ตรงกับแกนของ three.js)
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const T = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
export const S = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);
export const R = (a, axis) => new THREE.Matrix4()[`makeRotation${axis}`](a);
export const mul = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));
export const range = (n) => Array.from({ length: n }, (_, i) => i);

// เหลือเฉพาะ position + normal เพื่อให้รวมชิ้นส่วนต่างชนิดกันได้
function finish(geo, creaseDeg) {
  geo.deleteAttribute('uv');
  if (creaseDeg !== undefined) {
    geo.deleteAttribute('normal');
    return toCreasedNormals(geo, THREE.MathUtils.degToRad(creaseDeg));
  }
  return geo.index ? geo.toNonIndexed() : geo;
}

export function fromFaces(verts, quads, creaseDeg = 35) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3));
  geo.setIndex(quads.flatMap(([a, b, c, d]) => (d === undefined ? [a, b, c] : [a, b, c, a, c, d])));
  return finish(geo, creaseDeg);
}

// parts: [geometry | [geometry, matrix]]
export function merge(parts) {
  return mergeGeometries(parts.map((p) => (Array.isArray(p) ? p[0].clone().applyMatrix4(p[1]) : p)));
}

// เส้นโค้งผ่านจุด [r, z]; จุดที่เขียน [r, z, 1] เป็นมุมหักคม
export function spline(P, n = 5) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    const ta = a[2] || i === 0 ? [0, 0] : [(b[0] - P[i - 1][0]) / 2, (b[1] - P[i - 1][1]) / 2];
    const tb = b[2] || i + 2 >= P.length ? [0, 0] : [(P[i + 2][0] - a[0]) / 2, (P[i + 2][1] - a[1]) / 2];
    const steps = a[2] && b[2] ? 1 : n;
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const at = (d) => (2 * t3 - 3 * t2 + 1) * a[d] + (t3 - 2 * t2 + t) * ta[d] + (3 * t2 - 2 * t3) * b[d] + (t3 - t2) * tb[d];
      out.push([Math.max(at(0), 0), at(1)]);
    }
  }
  const last = P[P.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

// กลึงรูปทรงรอบแกน z; wave(z, มุม) คูณรัศมีเพื่อทำร่องกลีบ
export function lathe(P, seg = 40, n = 5, wave = null) {
  const pr = spline(P, n), v = [], f = [];
  for (const [r, z] of pr) for (let k = 0; k < seg; k++) {
    const a = TAU * k / seg, q = wave ? r * wave(z, a) : r;
    v.push([q * Math.cos(a), q * Math.sin(a), z]);
  }
  for (let i = 0; i < pr.length - 1; i++) {
    for (let k = 0; k < seg; k++) {
      const k2 = (k + 1) % seg;
      f.push([i * seg + k, i * seg + k2, (i + 1) * seg + k2, (i + 1) * seg + k]);
    }
  }
  return fromFaces(v, f);
}

// ร่องกลีบ n กลีบระหว่างความสูง z0..z1
export const flutes = (z0, z1, n, depth) => (z, a) => {
  if (z <= z0 || z >= z1) return 1;
  return 1 - depth * Math.sqrt(Math.sin(Math.PI * (z - z0) / (z1 - z0))) * (1 - Math.abs(Math.sin(n * a / 2))) ** 2;
};

export const sphere = (r, w = 16, h = 10) => finish(new THREE.SphereGeometry(r, w, h));
export const torus = (R_, r, seg = 40, tube = 8) => finish(new THREE.TorusGeometry(R_, r, tube, seg));
export const box = (x, y, z) => finish(new THREE.BoxGeometry(x, y, z));

export function tube(points, r, seg = points.length * 2, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return finish(new THREE.TubeGeometry(curve, seg, r, radial));
}

// ผ้าม่านจับจีบ กว้างตามแกน x ห้อยลงตามแกน z
export function drape(w, h, folds, depth) {
  const nx = folds * 12, nz = 12, v = [], f = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, t = j / nz, a = u * folds * TAU;
    v.push([(u - 0.5) * w, depth * (Math.sin(a + 0.6 * Math.sin(9 * u) + 0.35 * t * Math.sin(5 * u)) + 0.35 * Math.sin(2.3 * a + t)) * (0.55 + 0.45 * t), h * (1 - t)]);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; f.push([q, q + nx + 1, q + nx + 2, q + 1]); }
  return fromFaces(v, f, 180);
}

// เนินเขา คืนค่าทั้งรูปทรงและฟังก์ชันความสูง (ไว้วางต้นไม้และบ้าน)
export function hills({ y0, y1, halfWidth, z, amp, seed, base = z, ramp: rise = 14 }) {
  const rand = rng(seed), waves = range(7).map(() => [0.03 + 0.1 * rand(), 0.03 + 0.07 * rand(), 6 * rand()]);
  const height = (x, y) => {
    const q = z + (amp * waves.reduce((s, [a, b, c]) => s + Math.sin(a * x + b * y + c), 0)) / 3.2 + (y - y0) * 0.02;
    const k = Math.min(1, Math.max(0, (y - y0) / rise));
    return base + (q - base) * k * k * (3 - 2 * k);
  };
  const nx = 70, ny = 32, v = [], f = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = -halfWidth + (2 * halfWidth * i) / nx, y = y0 + ((y1 - y0) * j) / ny;
    v.push([x, y, height(x, y)]);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; f.push([q, q + 1, q + nx + 2, q + nx + 1]); }
  return { geo: fromFaces(v, f, 180), height };
}

// แผ่นแบนมีรูเจาะ กึ่งกลางความหนาอยู่ที่ z = 0
export function plate(outer, holes, depth) {
  const v2 = (L) => L.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(v2(outer));
  shape.holes = holes.map((h) => new THREE.Path(v2(h)));
  return finish(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2));
}

export const circle = (r, n = 40, a0 = 0, a1 = TAU) =>
  range(a1 - a0 < TAU ? n + 1 : n).map((i) => [r * Math.cos(a0 + (a1 - a0) * i / n), r * Math.sin(a0 + (a1 - a0) * i / n)]);

export function gear(r, teeth, d, h, { hole = 0, spokes = 0 } = {}) {
  const w = TAU / teeth;
  const outline = range(teeth).flatMap((i) =>
    [[-0.27, r - d], [-0.17, r], [0.17, r], [0.27, r - d]].map(([t, q]) => [q * Math.cos((i + t) * w), q * Math.sin((i + t) * w)]));
  const holes = hole ? [circle(r * hole, 24)] : [];
  if (spokes) {
    const a = TAU / spokes, ri = r * 0.32, ro = (r - d) * 0.8, g = 0.16, gi = (g * ro / ri) * 0.9;
    for (const i of range(spokes)) {
      holes.push([...circle(ro, 12, i * a + g, (i + 1) * a - g), ...circle(ri, 12, i * a + gi, (i + 1) * a - gi).reverse()]);
    }
  }
  return plate(outline, holes, h);
}

// ใส่พิกัดลาย (uv) ให้ชิ้นที่รวมแล้ว: พันรอบแกน z สำหรับตัวหมาก
export function wrapUV(geo, around = 2, up = 1) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const u = [0, 1, 2].map((k) => Math.atan2(p.getY(i + k), p.getX(i + k)) / TAU);
    const top = Math.max(...u);
    for (const k of [0, 1, 2]) {
      uv[(i + k) * 2] = (top - u[k] > 0.5 ? u[k] + 1 : u[k]) * around;
      uv[(i + k) * 2 + 1] = p.getZ(i + k) * up;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// ฉายลายจากด้านที่แต่ละหน้าหันไป สำหรับของทรงเหลี่ยม
export function boxUV(geo, scale = 1) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const n = b.cross(c), [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    for (const k of [0, 1, 2]) {
      a.fromBufferAttribute(p, i + k);
      const [u, v] = z >= x && z >= y ? [a.x, a.y] : x > y ? [a.y, a.z] : [a.x, a.z];
      uv.set([u * scale, v * scale], (i + k) * 2);
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// เม็ดกลมเรียงเป็นวง
export const beads = (z, r, n, size) => {
  const b = sphere(size, 6, 4);
  return merge(range(n).map((i) => [b, T(r * Math.cos(TAU * i / n), r * Math.sin(TAU * i / n), z)]));
};

// ---------- หัวม้า: ปั้นจากสนามระยะ (signed distance field) แล้วแปลงเป็นผิวด้วย surface nets ----------
const smin = (a, b, k) => {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
};

// แคปซูลปลายสองข้างรัศมีไม่เท่ากัน; sy บีบให้แบนตามแกน y
function capsule(a, b, ra, rb, sy = 1) {
  const bx = b[0] - a[0], by = (b[1] - a[1]) / sy, bz = b[2] - a[2];
  const L = bx * bx + by * by + bz * bz;
  const scale = Math.min(1, sy);
  return (x, y, z) => {
    const px = x - a[0], py = (y - a[1]) / sy, pz = z - a[2];
    const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / L));
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h)) * scale;
  };
}

// field สมมาตรซ้ายขวา (แกน y) จึงคำนวณแค่ครึ่งเดียว
function surfaceNets(field, [x0, x1], yMax, [z0, z1], d) {
  const nx = Math.ceil((x1 - x0) / d) + 1, half = Math.ceil(yMax / d), ny = 2 * half + 1, nz = Math.ceil((z1 - z0) / d) + 1;
  const id = (i, j, k) => (i * ny + j) * nz + k;
  const F = new Float32Array(nx * ny * nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j <= half; j++) for (let k = 0; k < nz; k++) {
    // ขอบกล่องนับเป็นด้านนอกเสมอ ผิวจึงปิดสนิท
    const edge = i === 0 || i === nx - 1 || j === 0 || k === 0 || k === nz - 1;
    const v = edge ? 1 : field(x0 + i * d, j * d - half * d, z0 + k * d);
    F[id(i, j, k)] = F[id(i, ny - 1 - j, k)] = v;
  }
  const verts = [], quads = [], cell = new Int32Array(F.length).fill(-1);
  const corners = range(8).map((n) => [n & 1, (n >> 1) & 1, (n >> 2) & 1]);
  const edges = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  const val = new Float32Array(8);
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let inside = 0;
    corners.forEach(([a, b, c], n) => { val[n] = F[id(i + a, j + b, k + c)]; if (val[n] < 0) inside++; });
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if (val[a] < 0 === val[b] < 0) continue;
      const t = val[a] / (val[a] - val[b]), A = corners[a], B = corners[b];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++;
    }
    cell[id(i, j, k)] = verts.length;
    verts.push([x0 + (i + sx / n) * d, (j + sy / n - half) * d, z0 + (k + sz / n) * d]);
  }
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
    const here = F[id(i, j, k)] < 0;
    const face = (next, q) => { if (here !== next < 0) quads.push(here ? q : q.reverse()); };
    face(F[id(i + 1, j, k)], [cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)]]);
    face(F[id(i, j + 1, k)], [cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)]]);
    face(F[id(i, j, k + 1)], [cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)]]);
  }
  return fromFaces(verts, quads, 60);
}

// คืนค่า { head, mane } หันหน้าไปทาง +x
export function horse(detail = 0.018) {
  const NECK = [[0, 0.18, 0.30], [0.04, 0.38, 0.285], [0, 0.60, 0.245], [-0.06, 0.82, 0.21], [-0.06, 1.02, 0.18], [0, 1.19, 0.155], [0.07, 1.27, 0.13]];
  const neck = range(NECK.length - 1).map((i) => {
    const [p, q] = [NECK[i], NECK[i + 1]];
    return capsule([p[0], 0, p[1]], [q[0], 0, q[1]], p[2], q[2], 0.8);
  });
  const skull = [[capsule([0.07, 0, 1.25], [0.36, 0, 0.93], 0.125, 0.072, 0.78), 0.05],
    [capsule([0.09, 0, 1.13], [0.17, 0, 1.05], 0.135, 0.105, 0.68), 0.05],
    [capsule([0.355, 0, 0.93], [0.375, 0, 0.885], 0.082, 0.07, 0.88), 0.03],
    [capsule([0.28, 0, 0.865], [0.33, 0, 0.845], 0.045, 0.043, 0.95), 0.02]];
  const ears = [], cuts = [];
  for (const s of [-1, 1]) {
    skull.push([capsule([0.135, s * 0.085, 1.215], [0.20, s * 0.075, 1.165], 0.036, 0.026), 0.025],
      [capsule([0.17, s * 0.066, 1.12], [0.32, s * 0.05, 0.965], 0.022, 0.018), 0.03]);
    ears.push(capsule([0.02, s * 0.065, 1.33], [0.035, s * 0.085, 1.50], 0.046, 0.012));
    cuts.push(capsule([0.065, s * 0.078, 1.37], [0.062, s * 0.09, 1.46], 0.022, 0.006),
      capsule([0.405, s * 0.05, 0.935], [0.385, s * 0.085, 0.915], 0.014, 0.02),
      capsule([0.40, s * 0.075, 0.873], [0.26, s * 0.085, 0.915], 0.011, 0.01));
  }
  const headField = (x, y, z) => {
    let D = neck[0](x, y, z);
    for (let i = 1; i < neck.length; i++) D = smin(D, neck[i](x, y, z), 0.05);
    let H = skull[0][0](x, y, z);
    for (let i = 1; i < skull.length; i++) H = smin(H, skull[i][0](x, y, z), skull[i][1]);
    D = smin(D, H, 0.05);
    for (const e of ears) D = smin(D, e(x, y, z), 0.025);
    for (const c of cuts) D = Math.max(D, -c(x, y, z));
    return D;
  };

  const crest = [[0.12, 1.40], [0.02, 1.42], [-0.09, 1.35], [-0.18, 1.22], [-0.23, 1.07], [-0.25, 0.91], [-0.24, 0.75], [-0.215, 0.60], [-0.20, 0.46]];
  const P = range(crest.length - 1).flatMap((i) => [crest[i], [(crest[i][0] + crest[i + 1][0]) / 2, (crest[i][1] + crest[i + 1][1]) / 2]]);
  const neckWidth = (z) => {
    let i = 0;
    while (i < NECK.length - 2 && NECK[i + 1][1] < z) i++;
    const [p, q] = [NECK[i], NECK[i + 1]], t = Math.min(1, Math.max(0, (z - p[1]) / (q[1] - p[1])));
    return p[2] + (q[2] - p[2]) * t;
  };
  const locks = [];
  P.forEach(([x, z], i) => {
    const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    let nx = tz, nz = -tx;
    if (nx * (x + 0.02) + nz * (z - 0.95) < 0) { nx = -nx; nz = -nz; }
    nx = nx * 0.8 + tx * 0.6; nz = nz * 0.8 + tz * 0.6;
    locks.push(capsule([x - nx * 0.05, 0, z - nz * 0.05], [x + nx * 0.075, 0, z + nz * 0.075], 0.062, 0.026, 0.95));
    if (i < 5) return;
    const w = neckWidth(z - 0.06) * 0.8;
    for (const s of [-1, 1]) {
      locks.push(capsule([x - nx * 0.01, s * 0.04, z], [x - nx * 0.10, s * w * 0.86, z - 0.075], 0.040, 0.030),
        capsule([x - nx * 0.10, s * w * 0.86, z - 0.075], [x - nx * 0.15, s * (w * 0.93 + 0.004), z - 0.16], 0.030, 0.014));
    }
  });
  const maneField = (x, y, z) => {
    let D = locks[0](x, y, z);
    for (let i = 1; i < locks.length; i++) D = smin(D, locks[i](x, y, z), 0.013);
    return D;
  };
  return {
    head: surfaceNets(headField, [-0.36, 0.50], 0.30, [0.16, 1.56], detail),
    mane: surfaceNets(maneField, [-0.42, 0.26], 0.30, [0.22, 1.56], detail),
  };
}

// ---------- โครงร่างตัวหมากไทยแบบดั้งเดิม [รัศมี, ความสูง, มุมคม?] ----------
const FOOT = [[0, 0, 1], [0.40, 0, 1], [0.405, 0.05], [0.385, 0.085, 1], [0.345, 0.09, 1], [0.355, 0.12], [0.33, 0.155, 1], [0.24, 0.20], [0.185, 0.27], [0.18, 0.31, 1]];
const foot = (s) => FOOT.map(([r, z, k]) => [r * s, z * s, k]);
export const PROFILE = {
  K: [...FOOT, [0.225, 0.315, 1], [0.235, 0.34], [0.225, 0.365, 1], [0.31, 0.45], [0.385, 0.59], [0.365, 0.73], [0.27, 0.85], [0.19, 0.91, 1], [0.225, 0.92, 1], [0.235, 0.945], [0.225, 0.97, 1], [0.16, 0.98, 1], [0.185, 1.04], [0.155, 1.10], [0.115, 1.13, 1], [0.145, 1.14, 1], [0.145, 1.165, 1], [0.095, 1.175, 1], [0.105, 1.22], [0.06, 1.30], [0.03, 1.42], [0.012, 1.52], [0, 1.535, 1]],
  B: [...foot(0.86), [0.20, 0.27, 1], [0.205, 0.29], [0.195, 0.31, 1], [0.27, 0.39], [0.325, 0.50], [0.30, 0.61], [0.21, 0.70], [0.15, 0.735, 1], [0.18, 0.745, 1], [0.18, 0.775, 1], [0.12, 0.785, 1], [0.13, 0.83], [0.085, 0.89], [0.04, 0.97], [0.014, 1.05], [0, 1.06, 1]],
  Q: [...foot(0.64), [0.145, 0.20, 1], [0.145, 0.225, 1], [0.20, 0.285], [0.235, 0.36], [0.205, 0.44], [0.13, 0.505, 1], [0.15, 0.51, 1], [0.15, 0.53, 1], [0.085, 0.54, 1], [0.09, 0.575], [0.045, 0.63], [0.012, 0.70], [0, 0.71, 1]],
  R: [[0, 0, 1], [0.42, 0, 1], [0.425, 0.05], [0.405, 0.08, 1], [0.365, 0.09, 1], [0.37, 0.11, 1], [0.415, 0.16], [0.43, 0.225], [0.40, 0.305], [0.31, 0.375], [0.20, 0.42], [0.15, 0.435, 1], [0.17, 0.445, 1], [0.17, 0.47, 1], [0.11, 0.48, 1], [0.115, 0.515], [0.06, 0.57], [0.015, 0.64], [0, 0.65, 1]],
  N: [[0, 0, 1], [0.40, 0, 1], [0.405, 0.05], [0.385, 0.085, 1], [0.35, 0.09, 1], [0.36, 0.12], [0.33, 0.16, 1], [0.33, 0.19, 1], [0.28, 0.22, 1], [0, 0.23, 1]],
};

// กรอบกระดานมีบัว; surface อยู่ที่ z = 0
export function boardFrame(width = 0.75, height = 0.45) {
  const a = 4.06, w = width;
  const prof = [[0, -0.02], [0, 0.05], [0.05, 0.08], [0.12, 0.08], [0.15, 0.05], [w - 0.2, 0.05], [w - 0.16, 0.09], [w - 0.06, 0.09], [w, 0.04], [w, -0.12],
    [w + 0.06, -0.16], [w + 0.06, -height + 0.12], [w + 0.16, -height + 0.06], [w + 0.16, -height], [0, -height]];
  const n = prof.length, v = [], f = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [o, z] of prof) v.push([sx * (a + o), sy * (a + o), z]);
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, k2 = (k + 1) % 4;
    f.push([k * n + i, k * n + j, k2 * n + j, k2 * n + i]);
  }
  return fromFaces(v, f, 25);
}

// ---------- ลายพื้นผิววาดด้วยโค้ด ----------
export function rng(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

// noise ต่อขอบได้ ค่า 0..1
export function tileNoise(size, cells, octaves, seed) {
  const rand = rng(seed), out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++, amp /= 2) {
    const [cx, cy] = cells.map((c) => c << o);
    const grid = Float32Array.from({ length: cx * cy }, rand);
    const ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cy, y0 = Math.floor(gy), ty = ease(gy - y0), y1 = (y0 + 1) % cy;
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cx, x0 = Math.floor(gx), tx = ease(gx - x0), x1 = (x0 + 1) % cx;
        const top = grid[y0 * cx + x0] * (1 - tx) + grid[y0 * cx + x1] * tx;
        const bottom = grid[y1 * cx + x0] * (1 - tx) + grid[y1 * cx + x1] * tx;
        out[y * size + x] += amp * (top * (1 - ty) + bottom * ty);
      }
    }
    total += amp;
  }
  return out.map((v) => v / total);
}

// paint(x, y) -> [r, g, b] 0..255
export function paintedTexture(size, paint, { color = true, repeat = [1, 1] } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = paint(i % size, Math.floor(i / size));
    img.data.set([r, g, b, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.anisotropy = 8;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ไล่สีระหว่างหลายสี
export function ramp(stops) {
  const cs = stops.map(([p, hex]) => [p, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))]);
  return (t) => {
    let i = 0;
    while (i < cs.length - 2 && cs[i + 1][0] < t) i++;
    const [p, a] = cs[i], [q, b] = cs[i + 1], u = Math.min(1, Math.max(0, (t - p) / (q - p)));
    return a.map((v, k) => v + (b[k] - v) * u);
  };
}
