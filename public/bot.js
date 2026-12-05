// บอทหมากรุกไทย — ทำงานใน Web Worker เพื่อไม่ให้หน้าเว็บค้างตอนคิด
importScripts('/makruk.js');
const M = self.Makruk;

const VALUE = { P: 100, F: 210, Q: 200, B: 260, N: 300, R: 500, K: 0 };
const MATE = 100000;

function evaluate(board, color) {
  let score = 0;
  const mat = { w: 0, b: 0 }, king = {};
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (!p) continue;
    if (p.t === 'K') king[p.c] = [r, c]; else mat[p.c] += VALUE[p.t];
  }
  // ช่วงท้ายเกม: ฝ่ายที่ได้เปรียบมาก ไล่ขุนฝ่ายตรงข้ามเข้ามุม และเอาขุนตัวเองเข้าใกล้
  for (const side of ['w', 'b']) {
    const opp = side === 'w' ? 'b' : 'w';
    if (mat[side] - mat[opp] >= 300 && mat[opp] <= 400 && king[opp] && king[side]) {
      const [kr, kc] = king[opp];
      const edge = Math.max(Math.abs(kr - 3.5), Math.abs(kc - 3.5)) * 25;
      const near = (14 - Math.abs(kr - king[side][0]) - Math.abs(kc - king[side][1])) * 8;
      score += (side === color ? 1 : -1) * (edge + near);
    }
  }
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (!p) continue;
    let v = VALUE[p.t];
    const center = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); // 0..3
    const adv = p.c === 'w' ? r : 7 - r; // ระยะที่เดินหน้ามา
    if (p.t === 'P') v += (adv - 2) * 10 + (c >= 2 && c <= 5 ? 6 : 0);
    else if (p.t === 'N') v += center * 10;
    else if (p.t === 'B' || p.t === 'Q' || p.t === 'F') v += center * 6 + Math.min(adv, 4) * 3;
    else if (p.t === 'R') v += adv >= 5 ? 12 : 0;
    else if (p.t === 'K') v += adv === 0 ? 8 : 0;
    score += p.c === color ? v : -v;
  }
  return score;
}

function orderMoves(board, moves) {
  return moves
    .map((m) => {
      const victim = board[m.to[0]][m.to[1]];
      const attacker = board[m.from[0]][m.from[1]];
      m.s = victim ? VALUE[victim.t] * 10 - VALUE[attacker.t] : 0;
      return m;
    })
    .sort((a, b) => b.s - a.s);
}

let nodes = 0;
let deadline = Infinity;
class Timeout extends Error {}

function quiesce(board, color, alpha, beta, qd) {
  if (++nodes % 2048 === 0 && Date.now() > deadline) throw new Timeout();
  const stand = evaluate(board, color);
  if (stand >= beta || qd === 0) return stand;
  if (stand > alpha) alpha = stand;
  const caps = orderMoves(board, M.legalMoves(board, color).filter((m) => board[m.to[0]][m.to[1]]));
  for (const m of caps) {
    const s = -quiesce(M.applyMove(board, m.from, m.to), M.other(color), -beta, -alpha, qd - 1);
    if (s >= beta) return s;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function negamax(board, color, depth, alpha, beta, ply) {
  if (++nodes % 2048 === 0 && Date.now() > deadline) throw new Timeout();
  const moves = M.legalMoves(board, color);
  if (moves.length === 0) return M.inCheck(board, color) ? -MATE + ply : 0;
  if (depth === 0) return quiesce(board, color, alpha, beta, 4);
  let best = -Infinity;
  for (const m of orderMoves(board, moves)) {
    const s = -negamax(M.applyMove(board, m.from, m.to), M.other(color), depth - 1, -beta, -alpha, ply + 1);
    if (s > best) best = s;
    if (s > alpha) alpha = s;
    if (alpha >= beta) break;
  }
  return best;
}

// คะแนนของทุกตาเดินที่ความลึกหนึ่ง
function scoreRoot(board, color, moves, depth, exact) {
  const out = [];
  let alpha = -Infinity;
  for (const m of moves) {
    const s = -negamax(M.applyMove(board, m.from, m.to), M.other(color), depth - 1, -Infinity, exact ? Infinity : -alpha, 1);
    out.push({ m, s });
    if (s > alpha) alpha = s;
  }
  return out.sort((a, b) => b.s - a.s);
}

const LEVELS = {
  1: { depth: 1, noise: 120, random: 0.3, time: 1000 },   // ง่าย
  2: { depth: 1, noise: 40, random: 0.05, time: 2000 },  // ปานกลาง
  3: { depth: 6, noise: 0, random: 0, time: 3000 },       // ยาก (เพิ่มความลึกจนหมดเวลา)
};

function choose(board, color, level) {
  const cfg = LEVELS[level];
  let moves = orderMoves(board, M.legalMoves(board, color));
  if (moves.length === 1) return moves[0];
  if (Math.random() < cfg.random) return moves[Math.floor(Math.random() * moves.length)];

  nodes = 0;
  deadline = Date.now() + cfg.time;
  let scored = null;
  for (let d = 1; d <= cfg.depth; d++) {
    try {
      scored = scoreRoot(board, color, moves, d, cfg.noise > 0);
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
    moves = scored.map((x) => x.m); // ตาที่ดีที่สุดคิดก่อนในรอบถัดไป
    if (scored[0].s > MATE / 2) break;
  }
  if (cfg.noise) {
    for (const x of scored) x.s += (Math.random() * 2 - 1) * cfg.noise;
    scored.sort((a, b) => b.s - a.s);
  }
  return scored[0].m;
}

self.onmessage = (e) => {
  const { board, color, level } = e.data;
  const m = choose(board, color, level);
  self.postMessage({ from: m.from, to: m.to });
};
