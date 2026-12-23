const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const M = window.Makruk;
const FILES = 'abcdefgh';
const COLOR_TH = { w: 'ขาว', b: 'ดำ' };
const LEVEL_TH = { 1: 'ง่าย', 2: 'ปานกลาง', 3: 'ยาก' };
const REASON_TH = {
  checkmate: 'รุกจน', stalemate: 'อับ', timeout: 'หมดเวลา', resign: 'ยอมแพ้',
  agreement: 'ตกลงเสมอ', material: 'เหลือขุนเปล่า',
};
const TIME_MS = 20 * 60 * 1000;
const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

const params = new URLSearchParams(location.search);
const roomId = params.get('room');
const botLevel = +params.get('bot') || 0;

let state = null;     // รูปแบบเดียวกับที่เซิร์ฟเวอร์ส่งมา
let stateAt = 0;
let selected = null;
let lastAnimKey = '';
let controller = null; // { move, resign, offerDraw, rematch, undo }

// ---------- หน้าเมนู ----------
function setupLobby() {
  $('#lobby').hidden = false;
  $('.logo').innerHTML = pieceSVG('K', 'w');
  for (const seg of $$('.seg')) {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    });
  }
  const paintView = () => {
    const on = localStorage.getItem('makruk-view') === '3d';
    for (const b of $$('#viewSeg button')) b.classList.toggle('on', (b.dataset.v === '3d') === on);
    $('#lobbyLooks').hidden = $('#botLooks').hidden = !on;
  };
  $('#viewSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { localStorage.setItem('makruk-view', b.dataset.v); paintView(); }
  });
  Looks.mount($('#lobbyLooks'), [['ตัวหมากของคุณ', 'mine'], ['กระดานและฉาก', 'board']]);
  Looks.mount($('#botLooks'), [['ตัวหมากของบอท', 'bot']]);
  paintView();
  $('#createBtn').onclick = () => {
    const socket = io();
    socket.emit('create', (id) => { location.search = '?room=' + id; });
  };
  $('#joinCode').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    $('#joinErr').hidden = true;
  });
  $('#joinForm').onsubmit = (e) => {
    e.preventDefault();
    const code = $('#joinCode').value;
    const err = (msg) => { $('#joinErr').textContent = msg; $('#joinErr').hidden = false; };
    if (code.length !== 6) return err('ใส่รหัสห้องให้ครบ 6 หลัก');
    const socket = io();
    socket.emit('exists', code, (ok) => {
      if (ok) location.search = '?room=' + code;
      else { err('ไม่พบห้องนี้ ตรวจรหัสอีกครั้ง'); socket.disconnect(); }
    });
  };
  $('#botBtn').onclick = () => {
    const level = $('#levelSeg .on').dataset.v;
    let color = $('#colorSeg .on').dataset.v;
    if (color === 'r') color = Math.random() < 0.5 ? 'w' : 'b';
    location.search = `?bot=${level}&color=${color}`;
  };
}

// ---------- โหมดออนไลน์ ----------
function setupOnline() {
  const socket = io();
  let token = sessionStorage.getItem('makruk-token');
  if (!token) { token = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('makruk-token', token); }
  socket.on('connect', () => socket.emit('join', { roomId, token, pieces: Looks.get('mine') }));
  socket.on('err', (msg) => { $('#status').textContent = msg; });
  socket.on('state', (s) => setState(s));
  $('#modeChip').textContent = `ออนไลน์ · ห้อง ${roomId}`;
  controller = {
    online: true,
    looksChanged: () => socket.emit('pieces', Looks.get('mine')),
    move: (mv) => socket.emit('move', mv),
    resign: () => socket.emit('resign'),
    offerDraw: () => socket.emit('offerDraw'),
    rematch: () => socket.emit('rematch'),
  };
}

// ---------- โหมดเล่นกับบอท ----------
function setupBot() {
  let you = params.get('color') === 'b' ? 'b' : 'w';
  const worker = new Worker('bot.js');
  let g, history, thinking = false, gameId = 0;
  $('#modeChip').textContent = `เล่นกับบอท · ${LEVEL_TH[botLevel]}`;

  const remaining = (c) => (g.running && g.turn === c && !g.result ? Math.max(0, g.clock[c] - (Date.now() - g.turnStartedAt)) : g.clock[c]);

  function newGame() {
    gameId++;
    g = { board: M.initialBoard(), turn: 'w', clock: { w: TIME_MS, b: TIME_MS }, running: false,
          turnStartedAt: 0, lastMove: null, result: null };
    history = [];
    thinking = false;
    publish();
    maybeBot();
  }

  function finish(winner, reason) {
    if (g.result) return;
    if (g.running) g.clock[g.turn] = remaining(g.turn);
    g.running = false;
    g.result = { winner, reason };
  }

  function play(mv) {
    if (g.result) return;
    history.push(JSON.parse(JSON.stringify(g)));
    if (g.running) g.clock[g.turn] = remaining(g.turn);
    g.board = M.applyMove(g.board, mv.from, mv.to);
    g.lastMove = { from: mv.from, to: mv.to };
    const mover = g.turn;
    g.turn = M.other(mover);
    g.running = true;
    g.turnStartedAt = Date.now();
    const replies = M.legalMoves(g.board, g.turn);
    if (!replies.length) finish(M.inCheck(g.board, g.turn) ? mover : null, M.inCheck(g.board, g.turn) ? 'checkmate' : 'stalemate');
    else if (M.onlyKings(g.board)) finish(null, 'material');
    publish();
    maybeBot();
  }

  function maybeBot() {
    if (g.result || g.turn === you || thinking) return;
    thinking = true;
    publish();
    const id = gameId;
    const started = Date.now();
    worker.onmessage = (e) => {
      // หน่วงเล็กน้อยให้ดูเป็นธรรมชาติ
      setTimeout(() => {
        if (id !== gameId || g.result) return;
        thinking = false;
        play(e.data);
      }, Math.max(0, 450 - (Date.now() - started)));
    };
    worker.postMessage({ board: g.board, color: g.turn, level: botLevel });
  }

  function publish() {
    const myTurn = g.turn === you && !g.result && !thinking;
    setState({
      board: g.board, turn: g.turn, you, legal: myTurn ? M.legalMoves(g.board, you) : [],
      lastMove: g.lastMove, check: M.inCheck(g.board, g.turn) ? M.findKing(g.board, g.turn) : null,
      result: g.result, clock: { w: remaining('w'), b: remaining('b') }, running: g.running && !g.result,
      seated: { w: true, b: true }, online: { w: true, b: true }, drawOffer: null, rematch: [],
      sets: { [you]: Looks.get('mine'), [M.other(you)]: Looks.get('bot') },
      thinking, canUndo: history.length > 0 && !thinking,
    });
  }

  // ตรวจธงหมดเวลา
  setInterval(() => {
    if (g.running && !g.result && remaining(g.turn) <= 0) {
      g.clock[g.turn] = 0;
      gameId++; thinking = false;
      finish(M.other(g.turn), 'timeout');
      publish();
    }
  }, 250);

  controller = {
    online: false,
    looksChanged: publish,
    move: play,
    resign: () => { gameId++; thinking = false; finish(M.other(you), 'resign'); publish(); },
    rematch: () => { you = M.other(you); newGame(); },
    undo: () => {
      if (thinking || !history.length) return;
      // ย้อนกลับไปตาที่เป็นของผู้เล่น
      let prev = history.pop();
      while (prev.turn !== you && history.length) prev = history.pop();
      if (prev.turn !== you) return;
      g = prev;
      if (g.running) g.turnStartedAt = Date.now();
      gameId++;
      publish();
    },
  };
  newGame();
}

// ---------- วาดหน้าจอ ----------
// มุมมอง 3D เป็นแค่อีกวิธีวาดกระดาน ใช้ state และ clickSquare ชุดเดียวกับ 2D
let view3d = null;      // มีค่าเฉพาะตอนที่กำลังแสดง 3D
let view3dReady = null; // promise โหลดครั้งแรกครั้งเดียว
let want3d = false;

async function setView(to3d) {
  want3d = to3d;
  localStorage.setItem('makruk-view', to3d ? '3d' : '2d');
  $('#viewBtn').textContent = to3d ? '2D' : '3D';
  $('#viewBtn').title = to3d ? 'เปลี่ยนเป็นกระดาน 2D' : 'เปลี่ยนเป็นกระดาน 3D';
  let view = null;
  if (to3d) {
    if (!view3dReady) toast('กำลังโหลดกระดาน 3D…');
    try {
      view3dReady ||= import('/3d/view.js').then((m) => m.createView($('#board3d'), clickSquare, Looks.get('board')));
      view = await view3dReady;
    } catch (e) {
      console.error(e);
      view3dReady = null;
      $('#board3d').replaceChildren();
      if (want3d) { setView(false); toast('เปิดโหมด 3D บนอุปกรณ์นี้ไม่ได้'); }
      return;
    }
    if (!want3d) return; // กดกลับเป็น 2D ระหว่างรอโหลด
  }
  if (view3d && !view) view3d.setActive(false);
  view3d = view;
  $('#board').hidden = !!view;
  $('#board3d').hidden = !view;
  $('#boardWrap').classList.toggle('is-3d', !!view);
  $('#lookBtn').hidden = !view;
  if (view) { view.setActive(true); view.setBoard(Looks.get('board')); }
  if (state) render();
}

function countPieces(b) { let n = 0; for (const row of b) for (const p of row) if (p) n++; return n; }

// เล่นเสียงตามสิ่งที่เปลี่ยนไประหว่างสถานะเก่ากับใหม่
function playSounds(prev, s) {
  if (!prev) return;
  const key = (x) => (x.lastMove ? JSON.stringify(x.lastMove) + x.turn : '');
  const bothIn = (x) => x.seated.w && x.seated.b;
  if (prev.result && !s.result) return Sound.play('start');           // เริ่มเกมใหม่
  if (!bothIn(prev) && bothIn(s)) Sound.play('join');                 // คู่แข่งเข้าห้อง
  if (s.lastMove && key(s) !== key(prev)) {
    const { from, to } = s.lastMove;
    const before = prev.board[from[0]][from[1]];
    const after = s.board[to[0]][to[1]];
    if (countPieces(s.board) < countPieces(prev.board)) Sound.play('capture');
    else Sound.play('move');
    if (before && before.t === 'P' && after && after.t === 'F') setTimeout(() => Sound.play('promote'), 120);
    if (s.check && !s.result) setTimeout(() => Sound.play('check'), 150);
  } else if (!s.lastMove && prev.lastMove && !s.result) {
    Sound.play('move'); // ย้อนตา
  }
  if (s.result && !prev.result) {
    const w = s.result.winner;
    setTimeout(() => Sound.play(!w ? 'draw' : !s.you || w === s.you ? 'win' : 'lose'), 250);
  }
}

function setState(s) {
  playSounds(state, s);
  state = s; stateAt = performance.now();
  if (selected && !s.legal.some((m) => same(m.from, selected))) selected = null;
  render();
}

function render() {
  const s = state;
  const flip = s.you === 'b';
  const board = $('#board');
  board.innerHTML = '';
  const targets = selected ? s.legal.filter((m) => same(m.from, selected)).map((m) => m.to) : [];
  const animKey = s.lastMove ? JSON.stringify(s.lastMove) + s.turn : '';
  let animEl = null;

  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const r = flip ? vr : 7 - vr;
      const c = flip ? 7 - vc : vc;
      const sq = document.createElement('div');
      sq.className = 'sq';
      const p = s.board[r][c];
      if (s.lastMove && (same(s.lastMove.from, [r, c]) || same(s.lastMove.to, [r, c]))) sq.classList.add('last');
      if (same(selected, [r, c])) sq.classList.add('sel');
      if (s.check && same(s.check, [r, c])) sq.classList.add('check');
      if (targets.some((t) => same(t, [r, c]))) sq.classList.add(p ? 'capture' : 'target');
      if (p && p.c === s.you && s.legal.some((m) => same(m.from, [r, c]))) sq.classList.add('movable');
      if (p) sq.innerHTML = pieceSVG(p.t, p.c);
      if (vc === 0) sq.insertAdjacentHTML('beforeend', `<span class="coord rank">${r + 1}</span>`);
      if (vr === 7) sq.insertAdjacentHTML('beforeend', `<span class="coord file">${FILES[c]}</span>`);
      sq.onclick = () => clickSquare(r, c);
      board.appendChild(sq);
      if (p && animKey && animKey !== lastAnimKey && same(s.lastMove.to, [r, c])) animEl = sq.querySelector('.piece');
    }
  }

  // เลื่อนตัวหมากจากช่องเดิมไปช่องใหม่
  if (animEl) {
    const { from, to } = s.lastMove;
    const size = (flip ? -1 : 1) * board.firstChild.getBoundingClientRect().width;
    const dx = (from[1] - to[1]) * size;
    const dy = (to[0] - from[0]) * size;
    animEl.style.transform = `translate(${dx}px, ${dy}px)`;
    animEl.getBoundingClientRect();
    animEl.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
    animEl.style.transform = '';
  }
  lastAnimKey = animKey;
  if (view3d) view3d.update(s, selected, targets);

  const me = s.you || 'w';
  const opp = M.other(me);
  fillPlayer('.player.bottom', me, s.you ? 'คุณ' : '');
  fillPlayer('.player.top', opp, controller.online ? '' : `บอท (${LEVEL_TH[botLevel]})`);

  // สถานะ
  const st = $('#status');
  let msg = '', cls = '';
  if (s.result) {
    const win = s.result.winner;
    const head = !win ? 'เสมอ' : !s.you ? `ฝ่าย${COLOR_TH[win]}ชนะ` : win === s.you ? 'คุณชนะ!' : 'คุณแพ้';
    msg = `<strong>${head}</strong><small>${REASON_TH[s.result.reason] || s.result.reason}</small>`;
    cls = 'over ' + (!win ? 'draw' : win === s.you ? 'win' : 'lose');
  } else if (!s.seated.w || !s.seated.b) {
    msg = 'รอคู่แข่งเข้าห้อง…'; cls = 'wait';
  } else if (!s.you) {
    msg = `กำลังดูเกม · ตาฝ่าย${COLOR_TH[s.turn]}`;
  } else if (s.thinking) {
    msg = '<span class="spinner"></span> บอทกำลังคิด…'; cls = 'wait';
  } else {
    msg = s.turn === s.you ? 'ตาคุณเดิน' : 'รอคู่แข่งเดิน…';
    cls = s.turn === s.you ? 'mine' : 'wait';
    if (s.check) msg = (s.turn === s.you ? 'คุณโดนรุก! ' : 'รุก! ') + msg;
    if (!s.running && s.turn === 'w' && s.you === 'w') msg += '<small>นาฬิกาจะเริ่มเมื่อเดินตาแรก</small>';
  }
  if (s.drawOffer && s.drawOffer !== s.you && !s.result && s.you) msg += '<small>คู่แข่งขอเสมอ</small>';
  st.innerHTML = msg;
  st.className = cls;

  const waiting = !s.seated.w || !s.seated.b;
  $('#share').hidden = !controller.online || !waiting || !s.you;
  $('#shareLink').value = shareUrl();
  $('#shareCode').textContent = roomId;

  const playing = s.you && !s.result && !waiting;
  $('#drawBtn').hidden = !playing || !controller.online;
  $('#resignBtn').hidden = !playing;
  $('#undoBtn').hidden = controller.online;
  $('#undoBtn').disabled = !s.canUndo;
  $('#drawBtn').textContent = s.drawOffer && s.drawOffer !== s.you ? '½ รับเสมอ' : s.drawOffer === s.you ? '½ ส่งคำขอแล้ว' : '½ ขอเสมอ';
  $('#rematchBtn').hidden = !(s.you && s.result);
  $('#rematchBtn').textContent = !controller.online ? 'เล่นใหม่ (สลับสี)'
    : s.rematch.includes(s.you) ? 'รอคู่แข่งตอบรับ…'
    : s.rematch.length ? 'คู่แข่งขอเล่นอีกตา — ตกลง' : 'เล่นอีกตา (สลับสี)';
  tickClocks();
}

const START_COUNT = { P: 8, N: 2, B: 2, Q: 1, R: 2 };
function capturedBy(color) {
  // นับตัวหมากของฝ่ายตรงข้ามที่หายไปจากกระดาน (เบี้ยหงายนับเป็นเบี้ย)
  const opp = M.other(color);
  const left = { P: 0, N: 0, B: 0, Q: 0, R: 0 };
  for (const row of state.board) for (const p of row) if (p && p.c === opp && p.t !== 'K') left[p.t === 'F' ? 'P' : p.t]++;
  let html = '';
  for (const t of ['R', 'N', 'B', 'Q', 'P']) {
    const n = Math.max(0, START_COUNT[t] - left[t]);
    for (let i = 0; i < n; i++) html += pieceSVG(t, opp);
  }
  return html;
}

function fillPlayer(sel, color, who) {
  const el = $(sel);
  el.dataset.color = color;
  const status = !state.seated[color] ? 'รอผู้เล่น' : state.online[color] ? '' : 'หลุดการเชื่อมต่อ';
  el.querySelector('.label').innerHTML =
    `ฝ่าย${COLOR_TH[color]}${who ? ` <b>${who}</b>` : ''}${status ? ` <em>${status}</em>` : ''}`;
  el.querySelector('.avatar').innerHTML = pieceSVG('K', color);
  el.querySelector('.captured').innerHTML = capturedBy(color);
  el.classList.toggle('active', !state.result && state.turn === color && state.seated.w && state.seated.b);
}

function clickSquare(r, c) {
  const s = state;
  if (!s || !s.legal.length) return;
  if (selected) {
    const mv = s.legal.find((m) => same(m.from, selected) && same(m.to, [r, c]));
    if (mv) { selected = null; controller.move({ from: mv.from, to: mv.to }); return; }
  }
  const p = s.board[r][c];
  selected = p && p.c === s.you && !same(selected, [r, c]) ? [r, c] : null;
  if (selected) Sound.play('select');
  render();
}

function fmt(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function tickClocks() {
  if (!state) return;
  const elapsed = performance.now() - stateAt;
  for (const el of $$('.player')) {
    const color = el.dataset.color;
    if (!color) continue;
    let ms = state.clock[color];
    if (state.running && state.turn === color) ms -= elapsed;
    const clock = el.querySelector('.clock');
    clock.textContent = fmt(ms);
    clock.classList.toggle('low', ms < 60000);
    // ติ๊กเตือนทุกวินาทีเมื่อเวลาของเราเหลือไม่ถึง 10 วินาที
    if (state.running && state.turn === color && color === state.you && ms > 0 && ms < 10000) {
      const sec = Math.ceil(ms / 1000);
      if (sec !== tickClocks.lastSec) { tickClocks.lastSec = sec; Sound.play('tick'); }
    }
  }
}
setInterval(tickClocks, 200);

function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 1600);
}

function shareUrl() { return `${location.origin}/?room=${roomId}`; }
$('#copyBtn').onclick = () => { navigator.clipboard.writeText(shareUrl()); toast('คัดลอกลิงก์แล้ว'); };
$('#copyCodeBtn').onclick = () => { navigator.clipboard.writeText(roomId); toast('คัดลอกรหัสแล้ว'); };
$('#resignBtn').onclick = () => { if (confirm('ยืนยันยอมแพ้?')) controller.resign(); };
$('#drawBtn').onclick = () => controller.offerDraw();
$('#rematchBtn').onclick = () => controller.rematch();
$('#undoBtn').onclick = () => controller.undo();
function paintMute() {
  $('#muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
  $('#muteBtn').setAttribute('aria-label', Sound.muted ? 'เปิดเสียง' : 'ปิดเสียง');
}
$('#muteBtn').onclick = () => { Sound.toggle(); paintMute(); if (!Sound.muted) Sound.play('select'); };
paintMute();
$('#viewBtn').onclick = () => setView(!want3d);
$('#lookBtn').onclick = () => $('#lookDialog').showModal();
if (roomId || botLevel) {
  Looks.mount($('#gameLooks'), [['ตัวหมากของคุณ', 'mine'], ...(botLevel && !roomId ? [['ตัวหมากของบอท', 'bot']] : []), ['กระดานและฉาก', 'board']]);
  Looks.onChange((key) => {
    if (key !== 'board') controller.looksChanged();
    else if (view3d) view3d.setBoard(Looks.get('board'));
  });
  setView(localStorage.getItem('makruk-view') === '3d');
}

if (roomId) { $('#game').hidden = false; setupOnline(); }
else if (botLevel) { $('#game').hidden = false; setupBot(); }
else setupLobby();
