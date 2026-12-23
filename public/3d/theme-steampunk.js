// ธีมสตรีมพังก์: ทองเหลือง ทองแดง เหล็กดำ เฟือง และหลอดแก้วเรืองแสง ในโรงช่างที่แสงกลางวันส่องถึง
import * as THREE from 'three';
import {
  TAU, T, S, R, mul, range, merge, spline, lathe, sphere, torus, box, tube, plate, circle, gear, beads,
  horse, PROFILE, rng, tileNoise, paintedTexture,
} from './geometry.js';

import { metal, once, finishPieces, buildBoard, mesher, noiseMap } from './kit.js';

const glow = (color, intensity) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
const glass = (color) => new THREE.MeshStandardMaterial({
  color, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false,
});
const mat = {
  brass: metal('#d9a950', 0.27), copper: metal('#c9704a', 0.32), iron: metal('#4b4f56', 0.42),
  gun: metal('#46525f', 0.3), gunTrim: metal('#76828e', 0.3), dark: metal('#221d19', 0.55),
  amber: glow('#ff7a1a', 1.5), teal: glow('#12cfc0', 1.2), glassW: glass('#fff0d8'), glassB: glass('#d6fffb'),
};

export const sky = { top: '#8fb4d4', horizon: '#dfe7ea', ground: '#6b5a4a', fog: [40, 90] };
export const labelColor = '#f0cf8c';

export const board = () => {
  const rivet = sphere(0.028, 6, 4), stud = sphere(0.05, 8, 5), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  return buildBoard({
    surface: metal('#ffffff', 0.5, { map: noiseMap([5, 5], 11, [[0.3, '#5a4433'], [0.5, '#8a6e55'], [0.7, '#ab8b69']]), metalness: 0.75 }),
    line: mat.brass, frame: mat.iron, edge: mat.brass,
    corner: [merge([[gear(0.33, 14, 0.06, 0.07, { hole: 0.3 }), T()], [sphere(0.09), T(0, 0, 0.02)]]), mat.copper],
    extras: [
      [merge(range(8).flatMap((i) => range(8).flatMap((k) =>
        corners.map(([sx, sy]) => [rivet, mul(T(i + sx * 0.4 - 3.5, k + sy * 0.4 - 3.5, 0), S(1, 1, 0.6))])))), mat.iron],
      // หมุดบนกรอบ เว้นตำแหน่งกึ่งกลางช่องไว้ให้ป้ายพิกัด
      [merge(range(9).flatMap((t) => [-1, 1].flatMap((s) =>
        [[stud, mul(T(t - 4, s * 4.42, 0.055), S(1, 1, 0.6))], [stud, mul(T(s * 4.42, t - 4, 0.055), S(1, 1, 0.6))]]))), mat.brass],
    ],
  });
};

// ---------- ตัวหมาก ----------
// คืนค่า { w: { K: [[geometry, material], ...], ... }, b: {...} } ตัวหมากหันหน้าไปทาง +x
export const pieces = once(() => {
  const upTo = (P, z) => [...P.filter((p) => p[1] <= z + 1e-6), [0, z, 1]];
  const from = (P, z) => { const q = P.filter((p) => p[1] >= z - 1e-6); return [[0, q[0][1] - 0.003, 1], ...q]; };
  const base = (s) => [gear(0.435 * s, 22, 0.045 * s, 0.085 * s), T(0, 0, 0.0425 * s)];
  const geo = {}; // ชนิด -> { body, trim, glow, glass }

  // ขุนและโคน: โคมแก้วมีซี่โครงโลหะ แกนเรืองแสงข้างใน
  for (const [k, s, z0, z1, collar, ringR, ringZ] of [['K', 1, 0.365, 0.91, 0.945, 0.385, 0.60], ['B', 0.86, 0.31, 0.735, 0.76, 0.325, 0.505]]) {
    const P = PROFILE[k], bulb = spline(P, 8).filter(([, z]) => z >= z0 && z <= z1);
    const core = bulb.map(([r, z]) => [r * 0.5, z0 + (z - z0) * 0.9 + 0.02]);
    const rib = tube(bulb.map(([r, z]) => [r + 0.006, 0, z]), 0.018 * s, 14, 6);
    geo[k] = {
      body: merge([lathe(upTo(P, z0)), lathe(from(P, z1)), ...range(8).map((i) => [rib, R(TAU * i / 8, 'Z')])]),
      trim: merge([base(s), [gear(0.29 * s, 16, 0.045 * s, 0.045 * s), T(0, 0, collar)], [torus(ringR, 0.02 * s), T(0, 0, ringZ)], beads(0.12 * s, 0.352 * s, 14, 0.019 * s)]),
      glow: lathe([[0, core[0][1], 1], ...core, [0, core[core.length - 1][1], 1]], 24, 1),
      glass: lathe(bulb, 32, 1),
    };
  }

  // เม็ด: เล็ก มีวงแหวนเรืองแสงคาดกลาง
  geo.Q = {
    body: lathe(PROFILE.Q),
    trim: merge([base(0.66), [gear(0.19, 12, 0.035, 0.035), T(0, 0, 0.52)]]),
    glow: torus(0.234, 0.022).translate(0, 0, 0.36),
  };

  // เรือ: หม้อไอน้ำ มีช่องหน้าต่างรอบตัวและปล่อง
  const ports = range(8).map((i) => mul(R(TAU * i / 8, 'Z'), T(0.405, 0, 0.27), R(1.05, 'Y')));
  geo.R = {
    body: merge([lathe(upTo(PROFILE.R, 0.48)), lathe([[0, 0.47, 1], [0.10, 0.47, 1], [0.09, 0.52, 1], [0.075, 0.60, 1], [0.11, 0.63, 1], [0.11, 0.66, 1], [0.075, 0.66, 1], [0.07, 0.6, 1], [0, 0.6, 1]], 24)]),
    trim: merge([[gear(0.45, 26, 0.04, 0.085), T(0, 0, 0.0425)], [torus(0.365, 0.02), T(0, 0, 0.10)], beads(0.40, 0.265, 16, 0.016), ...ports.map((M) => [torus(0.052, 0.015, 16, 6), M])]),
    glow: merge(ports.map((M) => [sphere(0.046, 10, 6), mul(M, S(1, 1, 0.45))])),
  };

  // ม้า: แผงคอทองแดง เฟืองข้างลำคอ ตาเรืองแสง
  const { head, mane } = horse();
  const cogs = [-1, 1].flatMap((s) => [[0.13, 12, 0.03, 0.03, 0.52, 0.215], [0.075, 9, 0.022, 0, 0.70, 0.185], [0.075, 10, 0.022, 0.10, 1.09, 0.082]]
    .map(([r, n, d, x, z, y]) => [gear(r, n, d, 0.05, { hole: 0.3 }), mul(T(x, s * y, z), R(Math.PI / 2, 'X'))]));
  geo.N = {
    body: merge([head, lathe(PROFILE.N)]),
    trim: merge([base(1), mane, ...cogs, beads(0.205, 0.29, 24, 0.02),
      [torus(0.158, 0.022), mul(T(-0.035, 0, 1.0), R(-0.18, 'Y'), S(1.18, 0.93, 1))],
      [torus(0.22, 0.02), mul(T(-0.03, 0, 0.80), R(-0.12, 'Y'), S(1, 0.8, 1))]]),
    glow: merge([-1, 1].map((s) => [sphere(0.027, 10, 6), T(0.172, s * 0.093, 1.165)])),
  };

  // เบี้ย: แผ่นเฟืองมีวงแหวนเรืองแสง / เบี้ยหงาย: แผ่นเดียวกันพลิกด้าน เป็นดาวเรืองแสง
  const disc = [gear(0.37, 20, 0.04, 0.10), T(0, 0, 0.05)];
  geo.P = {
    body: lathe([[0, 0, 1], [0.29, 0, 1], [0.29, 0.11, 1], [0.27, 0.125, 1], [0.19, 0.125, 1], [0.18, 0.11, 1], [0.13, 0.11, 1], [0.12, 0.125, 1], [0.09, 0.13], [0, 0.13, 1]]),
    trim: merge([disc, beads(0.125, 0.235, 10, 0.018)]),
    glow: torus(0.155, 0.02).translate(0, 0, 0.112),
  };
  const star = range(10).map((i) => { const r = i % 2 ? 0.105 : 0.25, a = TAU * i / 10; return [r * Math.cos(a), r * Math.sin(a)]; });
  geo.F = {
    body: lathe([[0, 0, 1], [0.31, 0, 1], [0.31, 0.115, 1], [0.28, 0.115, 1], [0.28, 0.105, 1], [0, 0.105, 1]]),
    trim: merge([disc, [torus(0.295, 0.018), T(0, 0, 0.118)]]),
    glow: plate(star, [], 0.05).translate(0, 0, 0.12),
  };

  return finishPieces(geo,
    { body: mat.brass, trim: mat.copper, glow: mat.amber, glass: mat.glassW },
    { body: mat.gun, trim: mat.gunTrim, glow: mat.teal, glass: mat.glassB });
});

// ---------- ฉากหลัง: โต๊ะช่าง ผนังอิฐ นาฬิกา เฟือง ท่อ หลอดไฟ ----------
export function backdrop() {
  const g = new THREE.Group();
  const add = mesher(g);
  const face = R(Math.PI / 2, 'X'); // ตั้งแผ่นแบนให้หันเข้าหากระดาน

  add(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({
    map: noiseMap([2, 24], 5, [[0.3, '#3a2417'], [0.5, '#5f3f28'], [0.7, '#80593a']], [5, 5]), roughness: 0.55,
  }), T(0, -8, -0.46));

  const bn = tileNoise(512, [16, 16], 3, 9), rand = rng(4), tint = range(64).map(() => 0.75 + 0.4 * rand());
  const brick = paintedTexture(512, (x, y) => {
    const row = Math.floor(y / 64), bx = (x + (row % 2) * 64) % 512, col = Math.floor(bx / 128);
    const k = (0.7 + 0.6 * bn[y * 512 + x]) * tint[row * 4 + col];
    return y % 64 < 5 || bx % 128 < 5 ? [96, 84, 74] : [150 * k, 88 * k, 66 * k];
  }, { repeat: [0.23, 0.3] });
  const Y = 11.5, Z = 3.4, clockR = 3.1;
  const wall = new THREE.ShapeGeometry(Object.assign(new THREE.Shape([[-30, -6], [30, -6], [30, 14], [-30, 14]].map((p) => new THREE.Vector2(...p))),
    { holes: [new THREE.Path(circle(clockR, 64).map((p) => new THREE.Vector2(...p)))] }));
  add(wall, new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }), mul(T(0, Y, Z), face));

  // นาฬิกาหน้าต่างกลม
  const W = mul(T(0, Y, Z), face);
  add(new THREE.CircleGeometry(clockR, 64), new THREE.MeshBasicMaterial({ color: '#dcebf2' }), mul(T(0, Y + 0.3, Z), face));
  add(merge([[torus(clockR + 0.05, 0.2, 80), T(0, 0, 0.2)], [torus(clockR - 0.3, 0.07, 80), T(0, 0, 0.1)], [torus(1.1, 0.06, 48), T(0, 0, 0.1)],
    ...range(28).map((k) => [sphere(0.08, 8, 5), mul(R(TAU * k / 28, 'Z'), T(clockR + 0.05, 0, 0.4))]),
    ...range(12).map((k) => [box(k % 3 ? 0.09 : 0.16, 0.55, 0.1), mul(R(TAU * k / 12, 'Z'), T(0, clockR - 0.62, 0.1))])]), mat.brass, W);
  const hand = (w, L, a, z) => [box(w, L, 0.05), mul(R(a, 'Z'), T(0, L * 0.4, z))];
  add(merge([hand(0.15, 2.3, -0.9, 0.3), hand(0.2, 1.6, 0.75, 0.36), [sphere(0.2), T(0, 0, 0.32)]]), mat.dark, W);

  const cog = (x, z, r, teeth, m, dy = 0, spokes = 6, a = 0) => {
    const M = mul(T(x, Y - 0.45 - dy, z), face, R(a, 'Z'));
    add(gear(r, teeth, r * 0.09 + 0.03, 0.28, { hole: 0.13, spokes }), m, M);
    add(merge([[sphere(r * 0.17), S(1, 1, 0.7)], [torus(r * 0.86, 0.03), T(0, 0, 0.14)]]), m === mat.brass ? mat.copper : mat.brass, mul(T(0, -0.1, 0), M));
  };
  cog(-5.6, 4.6, 2.0, 32, mat.brass); cog(-8.3, 2.9, 1.3, 20, mat.copper, 0, 5, 0.1); cog(-8.1, 6.2, 1.4, 22, mat.iron, 0.1, 5);
  cog(-4.6, 1.5, 1.1, 18, mat.iron, 0.1, 5, 0.1); cog(6.1, 4.9, 1.8, 28, mat.copper); cog(8.4, 2.5, 1.5, 24, mat.brass, 0.1, 5, 0.08); cog(5.1, 1.7, 1.2, 18, mat.iron, 0, 5);

  add(tube([[-24, Y - 1, 0.3], [24, Y - 1, 0.3]], 0.15, 2), mat.brass);
  add(tube([[-24, Y - 0.9, 0.95], [-4.2, Y - 0.9, 0.95], [-3.75, Y - 0.9, 0.78], [-3.6, Y - 0.9, 0.35], [-3.6, Y - 0.9, -0.46]], 0.2, 40), mat.copper);
  add(tube([[3.7, Y - 0.9, -0.46], [3.7, Y - 0.9, 12]], 0.22, 2), mat.copper);
  add(merge([...range(16).map((k) => [torus(0.17, 0.035, 20), mul(T(k * 3 - 22.5, Y - 1, 0.3), R(Math.PI / 2, 'Y'))]),
    ...range(4).map((k) => [torus(0.25, 0.045, 24), T(3.7, Y - 0.9, k * 2.6 + 0.6)])]), mat.brass);

  // หลอดไฟเอดิสัน
  const lamp = (x, y, s) => {
    const M = mul(T(x, y, -0.46), S(s));
    add(merge([lathe([[0, 0, 1], [0.6, 0, 1], [0.6, 0.1, 1], [0.45, 0.16, 1], [0.2, 0.3], [0.16, 0.7, 1], [0.26, 0.72, 1], [0.26, 1.0, 1], [0.2, 1.05, 1], [0, 1.05, 1]], 32),
      [gear(0.62, 20, 0.06, 0.1), T(0, 0, 0.05)]]), mat.brass, M, true);
    add(tube(range(13).map((i) => [0.13 * Math.cos(TAU * i / 12), 0.13 * Math.sin(TAU * i / 12), 1.45 + 0.65 * (i % 2)]), 0.016, 60, 5), mat.copper, M);
    add(lathe([[0.18, 1.04, 1], [0.2, 1.2], [0.42, 1.7], [0.46, 2.05], [0.3, 2.45], [0.08, 2.6], [0, 2.62, 1]], 32), mat.glassW, M);
  };
  lamp(-6.3, 7.4, 1.2); lamp(6.3, 7.4, 1.2);

  // เฟืองวางกระจายบนโต๊ะ
  for (const [x, y, r, n, m] of [[6.3, 1.4, 0.7, 18, mat.brass], [7.0, 2.7, 0.5, 14, mat.copper], [-6.3, 0.6, 0.55, 14, mat.copper], [-6.9, 2.0, 0.75, 18, mat.iron]]) {
    add(gear(r, n, 0.09, 0.14, { hole: 0.2, spokes: 5 }), m, mul(T(x, y, -0.39), R(x, 'Z')), true);
  }
  return g;
}
