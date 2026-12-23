const path = require('path');
const crypto = require('crypto');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const M = require('./makruk');

const PORT = process.env.PORT || 3000;
const TIME_MS = 20 * 60 * 1000; // 20 นาทีต่อฝ่าย

// ชุดหมาก 3D ที่ผู้เล่นเลือกได้ (ต้องตรงกับ public/looks.js)
const PIECE_SETS = ['marble', 'wood', 'maiolica', 'steampunk'];
const DEFAULT_SET = 'steampunk';

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/makruk.js', (_req, res) => res.sendFile(path.join(__dirname, 'makruk.js')));
// three.js สำหรับโหมด 3D (เบราว์เซอร์โหลดเฉพาะเมื่อเปิดโหมดนี้)
const THREE_DIR = path.join(__dirname, 'node_modules/three');
app.use('/vendor/three/addons', express.static(path.join(THREE_DIR, 'examples/jsm')));
app.use('/vendor/three', express.static(path.join(THREE_DIR, 'build')));
app.get('/healthz', (_req, res) => res.send('ok'));
const server = http.createServer(app);
const io = new Server(server);

const rooms = new Map();

function newGame(room) {
  room.board = M.initialBoard();
  room.turn = 'w';
  room.clock = { w: TIME_MS, b: TIME_MS };
  room.running = false; // นาฬิกาเริ่มเดินหลังขาวเดินตาแรก
  room.turnStartedAt = null;
  room.lastMove = null;
  room.result = null; // { winner: 'w'|'b'|null, reason }
  room.drawOffer = null;
  room.rematch = new Set();
  room.moves = 0;
  clearTimeout(room.flagTimer);
}

function createRoom() {
  let id;
  // รหัสห้องเป็นตัวเลข 6 หลัก พิมพ์บนมือถือง่าย
  do { id = String(crypto.randomInt(100000, 1000000)); } while (rooms.has(id));
  const room = { id, seats: { w: null, b: null }, online: { w: 0, b: 0 }, sets: { w: DEFAULT_SET, b: DEFAULT_SET }, lastActive: Date.now() };
  newGame(room);
  rooms.set(id, room);
  return room;
}

function remaining(room, color) {
  if (room.running && room.turn === color && !room.result) {
    return Math.max(0, room.clock[color] - (Date.now() - room.turnStartedAt));
  }
  return room.clock[color];
}

function finish(room, winner, reason) {
  if (room.result) return;
  if (room.running) room.clock[room.turn] = remaining(room, room.turn);
  room.running = false;
  room.result = { winner, reason };
  room.drawOffer = null;
  clearTimeout(room.flagTimer);
}

function armFlag(room) {
  clearTimeout(room.flagTimer);
  if (!room.running || room.result) return;
  room.flagTimer = setTimeout(() => {
    if (remaining(room, room.turn) <= 0) {
      room.clock[room.turn] = 0;
      finish(room, M.other(room.turn), 'timeout');
      broadcast(room);
    } else armFlag(room);
  }, remaining(room, room.turn) + 50);
}

function stateFor(room, color) {
  const myTurn = color === room.turn && !room.result && room.seats.w && room.seats.b;
  return {
    id: room.id,
    board: room.board,
    turn: room.turn,
    you: color,
    legal: myTurn ? M.legalMoves(room.board, room.turn) : [],
    lastMove: room.lastMove,
    check: M.inCheck(room.board, room.turn) ? M.findKing(room.board, room.turn) : null,
    result: room.result,
    clock: { w: remaining(room, 'w'), b: remaining(room, 'b') },
    running: room.running && !room.result,
    seated: { w: !!room.seats.w, b: !!room.seats.b },
    online: { w: room.online.w > 0, b: room.online.b > 0 },
    sets: room.sets,
    drawOffer: room.drawOffer,
    rematch: [...room.rematch],
  };
}

function broadcast(room) {
  for (const s of io.sockets.adapter.rooms.get(room.id) || []) {
    const sock = io.sockets.sockets.get(s);
    if (sock) sock.emit('state', stateFor(room, sock.data.color));
  }
}

io.on('connection', (socket) => {
  socket.on('create', (cb) => {
    const room = createRoom();
    cb && cb(room.id);
  });

  socket.on('exists', (code, cb) => cb && cb(rooms.has(String(code))));

  socket.on('join', ({ roomId, token, pieces }) => {
    const room = rooms.get(roomId);
    if (!room) return socket.emit('err', 'ไม่พบห้องนี้ (ห้องอาจหมดอายุแล้ว)');
    room.lastActive = Date.now();
    let color = null;
    if (room.seats.w === token) color = 'w';
    else if (room.seats.b === token) color = 'b';
    else if (!room.seats.w) { room.seats.w = token; color = 'w'; }
    else if (!room.seats.b) { room.seats.b = token; color = 'b'; }
    socket.data = { roomId, color };
    socket.join(roomId);
    if (color) {
      room.online[color]++;
      if (PIECE_SETS.includes(pieces)) room.sets[color] = pieces;
    }
    broadcast(room);
  });

  const withRoom = (fn) => (...args) => {
    const { roomId, color } = socket.data || {};
    const room = rooms.get(roomId);
    if (!room || !color) return;
    room.lastActive = Date.now();
    fn(room, color, ...args);
    broadcast(room);
  };

  socket.on('move', withRoom((room, color, { from, to }) => {
    if (room.result || color !== room.turn || !room.seats.w || !room.seats.b) return;
    const ok = M.legalMoves(room.board, color).some(
      (m) => m.from[0] === from[0] && m.from[1] === from[1] && m.to[0] === to[0] && m.to[1] === to[1]
    );
    if (!ok) return;
    if (room.running) {
      const left = remaining(room, color);
      if (left <= 0) { room.clock[color] = 0; return finish(room, M.other(color), 'timeout'); }
      room.clock[color] = left;
    }
    room.board = M.applyMove(room.board, from, to);
    room.lastMove = { from, to };
    room.turn = M.other(color);
    room.moves++;
    room.drawOffer = null;
    room.running = true;
    room.turnStartedAt = Date.now();

    const replies = M.legalMoves(room.board, room.turn);
    if (replies.length === 0) {
      if (M.inCheck(room.board, room.turn)) finish(room, color, 'checkmate');
      else finish(room, null, 'stalemate');
    } else if (M.onlyKings(room.board)) finish(room, null, 'material');
    armFlag(room);
  }));

  socket.on('pieces', withRoom((room, color, id) => {
    if (PIECE_SETS.includes(id)) room.sets[color] = id;
  }));

  socket.on('resign', withRoom((room, color) => {
    if (!room.result) finish(room, M.other(color), 'resign');
  }));

  socket.on('offerDraw', withRoom((room, color) => {
    if (room.result) return;
    if (room.drawOffer && room.drawOffer !== color) finish(room, null, 'agreement');
    else room.drawOffer = color;
  }));

  socket.on('declineDraw', withRoom((room, color) => {
    if (room.drawOffer && room.drawOffer !== color) room.drawOffer = null;
  }));

  socket.on('rematch', withRoom((room, color) => {
    if (!room.result) return;
    room.rematch.add(color);
    if (room.rematch.size === 2) {
      // สลับสี
      const { w, b } = room.seats;
      room.seats = { w: b, b: w };
      room.online = { w: room.online.b, b: room.online.w };
      room.sets = { w: room.sets.b, b: room.sets.w };
      newGame(room);
      for (const s of io.sockets.adapter.rooms.get(room.id) || []) {
        const sock = io.sockets.sockets.get(s);
        if (sock && sock.data.color) sock.data.color = M.other(sock.data.color);
      }
    }
  }));

  socket.on('disconnect', () => {
    const { roomId, color } = socket.data || {};
    const room = rooms.get(roomId);
    if (room && color) { room.online[color] = Math.max(0, room.online[color] - 1); broadcast(room); }
  });
});

// ลบห้องที่ไม่มีใครใช้นานเกิน 3 ชั่วโมง
setInterval(() => {
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  for (const [id, room] of rooms) {
    if (room.lastActive < cutoff && room.online.w + room.online.b === 0) {
      clearTimeout(room.flagTimer);
      rooms.delete(id);
    }
  }
}, 10 * 60 * 1000);

server.listen(PORT, () => console.log(`Makruk server on http://localhost:${PORT}`));
