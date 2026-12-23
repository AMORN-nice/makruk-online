// ธีมเซรามิกเขียนสี: ขาวกับน้ำเงิน บนระเบียงมองเห็นเนินเขาทัสคานี
import * as THREE from 'three';
import { TAU, T, S, R, mul, range, merge, lathe, flutes, sphere, box, tube, rng, hills } from './geometry.js';
import { once, matte, noiseMap, stone, finishPieces, classicGeometry, buildBoard, mesher, cypresses } from './kit.js';

export const sky = { top: '#4a8fd0', horizon: '#e6eef0', ground: '#a9a860', fog: [80, 280] };
export const labelColor = '#ffffff';

const glaze = (a, b, seed) => matte('#ffffff', 0.12, { map: noiseMap([4, 4], seed, [[0.35, a], [0.7, b]]) });
const white = once(() => glaze('#f8f3e8', '#efe7d6', 23)), blue = once(() => glaze('#0f348f', '#2150bd', 33));
const yellow = once(() => glaze('#e09c1e', '#f0b83a', 43)), sky2 = once(() => glaze('#2a5cc4', '#4a84dd', 53));
const terra = once(() => matte('#ffffff', 0.5, { map: noiseMap([3, 3], 63, [[0.3, '#b9603a'], [0.7, '#d5855a']]) }));

export const pieces = once(() => finishPieces(classicGeometry({ fluted: true, bands: true }),
  { body: white(), trim: sky2(), band: yellow() }, { body: blue(), trim: yellow(), band: white() }));

export function board() {
  const petal = sphere(0.09, 8, 5), flower = merge(range(4).map((k) => [petal, mul(R(TAU * k / 4, 'Z'), T(0.08, 0, 0), S(1, 0.5, 0.25))]));
  // ดอกไม้บนกรอบอยู่ที่แนวเส้นช่อง ไม่ทับป้ายพิกัด
  const ring = (parity) => merge(range(7).filter((i) => i % 2 === parity).flatMap((i) => [-1, 1].flatMap((s) => [[flower, T(i - 3, s * 4.42, 0.055)], [flower, T(s * 4.42, i - 3, 0.055)]])));
  return buildBoard({
    surface: terra(), line: white(), frame: blue(), edge: yellow(), lineWidth: 0.04,
    corner: [merge([[sphere(0.1), S(1, 1, 0.6)], ...range(8).map((k) => [sphere(0.1, 10, 6), mul(R(TAU * k / 8, 'Z'), T(0.19, 0, 0), S(1.1, 0.6, 0.4))])]), yellow()],
    extras: [[ring(0), yellow()], [ring(1), white()]],
  });
}

export function backdrop() {
  const g = new THREE.Group(), add = mesher(g);
  const slab = stone('#cbb896', '#e8dcc2', 73, [2, 2]);
  add(new THREE.BoxGeometry(17, 14, 0.6), slab, T(0, 0.2, -0.76), true);
  add(new THREE.PlaneGeometry(120, 32), stone('#b8a88c', '#d2c4a8', 83, [12, 3]), T(0, -3.4, -4.4));

  // ราวระเบียง
  const y = 12.5, z0 = -2.6, plain = matte('#e2d5b8', 0.85);
  const post = lathe([[0, 0, 1], [0.24, 0, 1], [0.24, 0.16, 1], [0.13, 0.2, 1], [0.12, 0.3], [0.24, 0.62], [0.2, 0.95], [0.09, 1.4], [0.09, 1.62, 1], [0.16, 1.66, 1], [0.16, 1.74, 1], [0.1, 1.78, 1], [0.2, 1.9, 1], [0.2, 2.0, 1], [0, 2.0, 1]], 12, 3);
  const rail = [[box(80, 1, 2), T(0, y, z0 - 1)], [box(80, 0.8, 0.3), T(0, y, z0 + 2.15)]];
  for (const i of range(81)) {
    const x = (i - 40) * 0.72;
    if ((i - 40) % 8 !== 4 && (i - 40) % 8 !== -4) rail.push([post, T(x, y, z0)]);
    else rail.push([box(0.95, 0.95, 2.5), T(x, y, z0 + 1.2)], [box(1.2, 1.2, 0.18), T(x, y, z0 + 2.45)]);
  }
  add(merge(rail), plain);

  // กระถางต้นเลมอน
  const urn = lathe([[0, 0, 1], [0.35, 0, 1], [0.36, 0.1], [0.16, 0.2, 1], [0.16, 0.3, 1], [0.5, 0.55], [0.66, 0.95], [0.6, 1.15, 1], [0.72, 1.2, 1], [0.72, 1.32, 1], [0.55, 1.32, 1], [0.5, 1.1, 1], [0, 1.1, 1]], 54, 4, flutes(0.32, 1.1, 18, 0.08));
  const leaf = matte('#3d7030', 0.6, { side: THREE.DoubleSide }), lemon = matte('#f2c722', 0.4), bark = matte('#5a4028'), rand = rng(5);
  const onBall = (r) => { const a = TAU * rand(), h = 2 * rand() - 1, q = Math.sqrt(1 - h * h); return [r * q * Math.cos(a), r * q * Math.sin(a), r * h]; };
  const blade = new THREE.CircleGeometry(0.12, 5).scale(1, 0.5, 1).toNonIndexed();
  blade.deleteAttribute('uv');
  for (const x of [-8.64, 8.64]) {
    const at = T(x, y, z0 + 4.75);
    add(urn, terra(), T(x, y, z0 + 2.54));
    add(merge(range(420).map(() => [blade, mul(T(...onBall(0.55 + 0.4 * rand())), R(TAU * rand(), 'X'), R(TAU * rand(), 'Y'))])), leaf, at);
    add(merge(range(16).map(() => [sphere(0.1, 8, 6), T(...onBall(0.93))])), lemon, at);
    add(tube([[0, 0, -1.1], [0, 0, 0]], 0.06, 2, 6), bark, at);
  }

  // เนินเขาและเมือง
  const near = hills({ y0: 24, y1: 95, halfWidth: 130, z: -4.5, amp: 3, seed: 12, base: -9 });
  add(near.geo, matte('#ffffff', 1, { color: '#93994f' }));
  add(new THREE.PlaneGeometry(400, 60), matte('#93994f', 1), T(0, 0, -9.05));
  cypresses(add, matte('#2f4f2c'), near.height, 90, 6, [-70, 70], [28, 85]);
  add(hills({ y0: 105, y1: 170, halfWidth: 260, z: 1, amp: 5, seed: 3 }).geo, matte('#8d9f9a', 1));
  add(hills({ y0: 180, y1: 250, halfWidth: 420, z: 3, amp: 9, seed: 8 }).geo, matte('#a3b4c6', 1));

  const wall = matte('#e3c49c'), roof = matte('#b4553a'), rib = matte('#f0e2c8'), [tx, ty] = [9, 62], tz = near.height(tx, ty) - 0.4, r2 = rng(2);
  const cone = lathe([[1, 0, 1], [0, 1, 1]], 4, 1).applyMatrix4(R(Math.PI / 4, 'Z'));
  const walls = [[lathe([[3, 0, 1], [3, 3.2, 1], [2.9, 3.3, 1], [0, 3.3, 1]], 8, 1), T(tx, ty, tz)], [box(1.3, 1.3, 8), T(tx - 5.2, ty, tz + 3)]];
  const dome = range(10).map((i) => { const a = (i / 9) * (Math.PI / 2) * 0.93; return [2.75 * Math.cos(a), 3.3 + 3.7 * Math.sin(a)]; });
  const roofs = [[lathe(dome, 8, 1), T(tx, ty, tz)], [cone, T(tx - 5.2, ty, tz + 7)]];
  for (let i = 0; i < 40; i++) {
    const x = tx - 15 + 28 * r2(), yy = ty - 7 + 12 * r2(), a = 1.2 + 1.4 * r2(), b = 1.2 + 1.2 * r2(), c = 1.2 + 1.2 * r2(), z = near.height(x, yy) - 0.3;
    walls.push([box(a, b, c), T(x, yy, z + c / 2)]);
    roofs.push([cone, mul(T(x, yy, z + c), S(a * 0.75, b * 0.75, 0.6))]);
  }
  add(merge(walls), wall);
  add(merge(roofs), roof);
  add(merge([...range(8).map((k) => [tube(dome.map(([r, z]) => [r + 0.04, 0, z]), 0.11, 12, 5), mul(T(tx, ty, tz), R(TAU * k / 8, 'Z'))]),
    [lathe([[0.45, 6.9, 1], [0.45, 7.9, 1], [0.6, 7.95, 1], [0, 8.9, 1]], 8, 1), T(tx, ty, tz)]]), rib);
  return g;
}
