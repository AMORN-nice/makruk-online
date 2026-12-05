// กติกาหมากรุกไทย (Makruk)
// board[r][c]: r=0 คือแถว 1 (ฝั่งขาว), c=0 คือคอลัมน์ a
// ตัวหมาก: { t, c }  t = K ขุน, Q เม็ด, B โคน, N ม้า, R เรือ, P เบี้ย, F เบี้ยหงาย(เดินแบบเม็ด)  c = 'w' | 'b'

const BACK_W = ['R', 'N', 'B', 'K', 'Q', 'B', 'N', 'R'];
const BACK_B = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

function initialBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    b[0][c] = { t: BACK_W[c], c: 'w' };
    b[2][c] = { t: 'P', c: 'w' };
    b[5][c] = { t: 'P', c: 'b' };
    b[7][c] = { t: BACK_B[c], c: 'b' };
  }
  return b;
}

const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const fwd = (color) => (color === 'w' ? 1 : -1);
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KNIGHT = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];

// ช่องที่หมากตัวนี้ "โจมตี" ได้ (ใช้ทั้งตรวจรุกและสร้างตาเดิน)
function attackSquares(board, r, c) {
  const p = board[r][c];
  const out = [];
  const step = (dr, dc) => { const nr = r + dr, nc = c + dc; if (inside(nr, nc)) out.push([nr, nc]); };
  const f = fwd(p.c);
  switch (p.t) {
    case 'K': [...DIAG, ...ORTHO].forEach(([a, b]) => step(a, b)); break;
    case 'Q': case 'F': DIAG.forEach(([a, b]) => step(a, b)); break;
    case 'B': DIAG.forEach(([a, b]) => step(a, b)); step(f, 0); break;
    case 'N': KNIGHT.forEach(([a, b]) => step(a, b)); break;
    case 'P': step(f, 1); step(f, -1); break;
    case 'R':
      for (const [dr, dc] of ORTHO) {
        let nr = r + dr, nc = c + dc;
        while (inside(nr, nc)) {
          out.push([nr, nc]);
          if (board[nr][nc]) break;
          nr += dr; nc += dc;
        }
      }
      break;
  }
  return out;
}

function pseudoMoves(board, r, c) {
  const p = board[r][c];
  const moves = [];
  if (p.t === 'P') {
    const f = fwd(p.c);
    if (inside(r + f, c) && !board[r + f][c]) moves.push([r + f, c]);
    for (const dc of [1, -1]) {
      const nr = r + f, nc = c + dc;
      if (inside(nr, nc) && board[nr][nc] && board[nr][nc].c !== p.c) moves.push([nr, nc]);
    }
    return moves;
  }
  for (const [nr, nc] of attackSquares(board, r, c)) {
    const q = board[nr][nc];
    if (!q || q.c !== p.c) moves.push([nr, nc]);
  }
  return moves;
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p && p.t === 'K' && p.c === color) return [r, c];
  }
  return null;
}

// ตรวจย้อนจากช่องเป้าหมาย (เร็วกว่าการไล่ทุกตัว — สำคัญสำหรับบอท)
function isAttacked(board, r, c, byColor) {
  const at = (i, j) => (inside(i, j) ? board[i][j] : null);
  const enemy = (p, ...types) => p && p.c === byColor && types.includes(p.t);
  for (const [dr, dc] of KNIGHT) if (enemy(at(r + dr, c + dc), 'N')) return true;
  for (const [dr, dc] of DIAG) if (enemy(at(r + dr, c + dc), 'K', 'Q', 'F', 'B')) return true;
  for (const [dr, dc] of ORTHO) if (enemy(at(r + dr, c + dc), 'K')) return true;
  const f = fwd(byColor);
  if (enemy(at(r - f, c), 'B')) return true; // โคนกินตรงไปข้างหน้าได้
  if (enemy(at(r - f, c - 1), 'P') || enemy(at(r - f, c + 1), 'P')) return true;
  for (const [dr, dc] of ORTHO) {
    let i = r + dr, j = c + dc;
    while (inside(i, j)) {
      const p = board[i][j];
      if (p) { if (p.c === byColor && p.t === 'R') return true; break; }
      i += dr; j += dc;
    }
  }
  return false;
}

const other = (color) => (color === 'w' ? 'b' : 'w');

function inCheck(board, color) {
  const k = findKing(board, color);
  return k ? isAttacked(board, k[0], k[1], other(color)) : false;
}

function applyMove(board, from, to) {
  const nb = board.map((row) => row.map((p) => (p ? { ...p } : null)));
  const p = nb[from[0]][from[1]];
  nb[from[0]][from[1]] = null;
  // เบี้ยถึงแถว 6 ของฝ่ายตัวเอง (แถวเบี้ยฝ่ายตรงข้าม) จะหงายเป็นเม็ด
  if (p.t === 'P' && ((p.c === 'w' && to[0] === 5) || (p.c === 'b' && to[0] === 2))) p.t = 'F';
  nb[to[0]][to[1]] = p;
  return nb;
}

function legalMoves(board, color) {
  const list = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (!p || p.c !== color) continue;
    for (const to of pseudoMoves(board, r, c)) {
      if (!inCheck(applyMove(board, [r, c], to), color)) list.push({ from: [r, c], to });
    }
  }
  return list;
}

function onlyKings(board) {
  for (const row of board) for (const p of row) if (p && p.t !== 'K') return false;
  return true;
}

const Makruk = { initialBoard, legalMoves, applyMove, inCheck, findKing, onlyKings, other };
if (typeof module !== 'undefined' && module.exports) module.exports = Makruk;
else self.Makruk = Makruk;
