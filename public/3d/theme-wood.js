// ธีมไม้แกะสลัก: ไม้บ็อกซ์วูดสีอ่อนกับไม้แดงเข้ม บนโต๊ะทำงานของช่าง
import * as THREE from 'three';
import { T, S, R, mul, range, merge, lathe, sphere, torus, box, tube, boxUV, drape } from './geometry.js';
import { once, metal, matte, wood, finishPieces, classicGeometry, buildBoard, mesher } from './kit.js';

export const sky = { top: '#a9c3d8', horizon: '#e9ece8', ground: '#7a6a55', fog: [40, 90] };
export const labelColor = '#f3d9a6';

const brass = once(() => metal('#cf9c48', 0.3));

export const pieces = once(() => finishPieces(classicGeometry({ fluted: false }),
  { body: wood([[0.3, '#c99a5c'], [0.5, '#e0b67a'], [0.7, '#f0d3a0']], 22, { cells: [6, 2] }), trim: brass() },
  { body: wood([[0.3, '#3d120b'], [0.5, '#6b2415'], [0.7, '#8f3a22']], 32, { cells: [6, 2], roughness: 0.3 }), trim: brass() }));

export const board = () => buildBoard({
  surface: wood([[0.3, '#8f5a2c'], [0.5, '#ad7440'], [0.7, '#c38b52']], 42, { cells: [2, 10] }),
  line: matte('#efd9a8', 0.5), frame: wood([[0.3, '#2f150c'], [0.5, '#512715'], [0.7, '#6e3a21']], 52, { cells: [6, 6], roughness: 0.3 }), edge: brass(), lineWidth: 0.04,
  corner: [merge([[sphere(0.16), S(1, 1, 0.5)], torus(0.24, 0.03)]), brass()],
});

export function backdrop() {
  const g = new THREE.Group(), add = mesher(g);
  add(new THREE.PlaneGeometry(60, 40), wood([[0.3, '#4a2b18'], [0.5, '#6e4629'], [0.7, '#8d6140']], 62, { cells: [2, 20], repeat: [5, 5], roughness: 0.45 }), T(0, -8, -0.46));
  add(drape(60, 18, 34, 0.42), matte('#5d7350', 0.95, { side: THREE.DoubleSide }), T(0, 12.2, -4));

  // หนังสือกองซ้อน
  const page = matte('#efe0bd', 0.9), books = [[3.2, 2.3, 0.5, '#7a2a20'], [2.9, 2.1, 0.42, '#2d5240'], [2.6, 1.9, 0.55, '#8a6428'], [2.3, 1.7, 0.36, '#2f4468']];
  let z = -0.46;
  books.forEach(([L, W, H, color], i) => {
    const M = mul(T(3.0 + 0.08 * i, 8.6, z), R(1.75 + 0.13 * Math.sin(i * 2), 'Z'));
    add(merge([[box(L, W, 0.06), T(0, 0, 0.03)], [box(L, W, 0.06), T(0, 0, H - 0.03)], [box(0.1, W, H), T(-L / 2 + 0.03, 0, H / 2)]]), matte(color, 0.6), M, true);
    add(box(L - 0.18, W - 0.16, H - 0.12), page, mul(M, T(0.02, 0, H / 2)));
    add(merge([-0.3, 0.3].map((k) => [box(0.13, 0.05, H + 0.02), T(-L / 2 + 0.03, W * k, H / 2)])), brass(), M);
    z += H;
  });

  // ลูกโลกดาราศาสตร์
  const P = T(-2.6, 8.6, -0.46), C = mul(P, T(0, 0, 2.45), R(0.35, 'Y'));
  add(lathe([[0, 0, 1], [0.7, 0, 1], [0.72, 0.08], [0.6, 0.14, 1], [0.2, 0.25], [0.1, 0.5], [0.18, 0.75], [0.08, 1.0], [0, 1.05, 1]], 32), brass(), P, true);
  add(merge([...[[0, 'X', 1.45, 0.05], [1.571, 'X', 1.42, 0.045], [1.571, 'Y', 1.38, 0.04], [0.41, 'X', 1.3, 0.06], [-0.6, 'Y', 1.2, 0.03]].map(([a, ax, r, t]) => [torus(r, t, 64), R(a, ax)]),
    sphere(0.3), tube([[0, 0, -1.5], [0, 0, 1.6]], 0.025, 2)]), brass(), C, true);

  // เชิงเทียน (กลางวันไม่ได้จุด)
  const stick = lathe([[0, 0, 1], [0.62, 0, 1], [0.64, 0.08], [0.55, 0.13, 1], [0.25, 0.2], [0.12, 0.35], [0.2, 0.5], [0.1, 0.65], [0.13, 1.0], [0.09, 1.3], [0.22, 1.42], [0.34, 1.5, 1], [0.34, 1.55, 1], [0, 1.56, 1]], 32);
  const wax = matte('#f4ead0', 0.6), wick = matte('#2a2018');
  for (const [x, y, H] of [[-6.2, 7.4, 1.9], [-7.4, 5.8, 1.2], [6.6, 6.8, 1.7], [7.8, 5.0, 1.1]]) {
    add(stick, brass(), T(x, y, -0.46), true);
    add(lathe([[0, 0, 1], [0.13, 0, 1], [0.125, H - 0.03], [0.1, H, 1], [0, H - 0.05, 1]], 20), wax, T(x, y, 1.1), true);
    add(tube([[x, y, 1.05 + H], [x + 0.02, y, 1.22 + H]], 0.012, 2, 5), wick);
  }

  // ม้วนกระดาษ
  const roll = lathe([[0.1, 0, 1], [0.17, 0, 1], [0.17, 2.8, 1], [0.1, 2.8, 1], [0.1, 0, 1]], 24), paper = matte('#dcc08c');
  add(merge([[0.5, 7.0, 1.6], [0.35, 7.3, 0.9]].map(([a, x, y]) => [roll, mul(T(x, y, -0.29), R(a + 1.57, 'Z'), R(1.571, 'X'))])), paper, null, true);
  return g;
}
