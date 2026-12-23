// ธีมหินอ่อน: ชุดขาวคาร์ราราและเขียวแวร์เด บนโต๊ะหินอ่อนในระเบียงวัง
import * as THREE from 'three';
import { T, S, R, mul, merge, gear, sphere, hills, drape } from './geometry.js';
import { once, gold, marble, stone, matte, finishPieces, classicGeometry, buildBoard, mesher, arcade, cypresses } from './kit.js';

export const sky = { top: '#3f7fc4', horizon: '#dbe8f0', ground: '#a3b56e', fog: [70, 230] };
export const labelColor = '#ffe2a0';

export const pieces = once(() => finishPieces(classicGeometry({ fluted: true }),
  { body: marble('#f4f1eb', '#dcdad6', '#9599a0', 21, { width: 0.02 }), trim: gold() },
  { body: marble('#12442f', '#2f7a58', '#b4d2bb', 31, { width: 0.012 }), trim: gold() }));

export const board = () => buildBoard({
  surface: marble('#d9ab66', '#c59350', '#97683a', 41, { cells: 4, roughness: 0.22 }),
  line: gold(), frame: marble('#8a3329', '#ab5a4d', '#e8d3c4', 51, { width: 0.014 }), edge: gold(), lineWidth: 0.04,
  corner: [merge([gear(0.27, 8, 0.09, 0.05), [sphere(0.1), mul(T(0, 0, 0.03), S(1, 1, 0.6))]]), gold()],
});

export function backdrop() {
  const g = new THREE.Group(), add = mesher(g);
  add(new THREE.BoxGeometry(19, 17, 0.5), marble('#e9e3d9', '#d3ccbf', '#a09688', 61, { repeat: [1.6, 1.4], roughness: 0.25 }), T(0, -0.5, -0.71));
  add(new THREE.PlaneGeometry(60, 60), marble('#d8cbb6', '#c4b59b', '#9b8b73', 71, { repeat: [5, 5], roughness: 0.4 }), T(0, -14, -7));
  const wall = stone('#d3bf9a', '#eadcc0', 81), trim = matte('#f0e6d2', 0.7), column = marble('#d9b9a4', '#cda592', '#f2e4d6', 91);
  const shape = { n: 5, open: 4.6, pier: 1.5, z0: -7, spring: 1.6, top: 6.8, wall, trim, column };
  arcade(add, { ...shape, matrix: T(0, 16, 0) });
  arcade(add, { ...shape, matrix: mul(T(16.5, 1.5, 0), R(-Math.PI / 2, 'Z')) });
  arcade(add, { ...shape, matrix: mul(T(-16.5, 1.5, 0), R(Math.PI / 2, 'Z')) });
  add(drape(4.6, 15, 5, 0.32), matte('#a01826', 0.8, { side: THREE.DoubleSide }), T(-11.5, 14, -7));

  const grass = matte('#8a9e5c', 1);
  add(new THREE.PlaneGeometry(500, 500), grass, T(0, 200, -9));
  for (const a of [0, -Math.PI / 2, Math.PI / 2]) {
    const near = hills({ y0: 21, y1: 90, halfWidth: 80, z: -6.5, amp: 3.2, seed: 4, base: -9.1 });
    const M = R(a, 'Z');
    add(near.geo, grass, M);
    cypresses((geo, m) => add(geo, m, M), matte('#3f6238'), near.height, 36, 8, [-50, 50], [26, 70]);
  }
  add(hills({ y0: 90, y1: 160, halfWidth: 190, z: -1, amp: 8, seed: 9, base: -9.1, ramp: 25 }).geo, matte('#a9c0d2', 1));
  return g;
}
