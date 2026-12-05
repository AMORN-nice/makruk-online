// ตัวหมากสไตล์ "สติกเกอร์มินิมอล": สีเรียบ ขอบขาวหนา ขลิบทอง
// ตัวกรอง #sticker อยู่ใน <defs> ของ index.html
(function () {
  const BASE = 'M30 89 h40 a4.5 4.5 0 0 0 0-9 h-40 a4.5 4.5 0 0 0 0 9z';
  const SHAPE = {
    // ขุน: ตัวระฆัง + ยอดชฎาซ้อนชั้น
    K: { body: 'M27 80 c0-11 4-19 9-25 c-4-2-6-5-5-9 h38 c1 4-1 7-5 9 c5 6 9 14 9 25z',
         top: 'M33 46 c3-7 9-11 17-13 c8 2 14 6 17 13z M40 33 h20 l-3-7 h-14z M43 26 h14 l-7-17z',
         trim: 'M31 50 h38 M36 33 h28', gem: [50, 64, 4], fat: 1.2 },
    // เม็ด: เล็ก ยอดกลม
    Q: { body: 'M32 80 c0-9 3-16 7-21 c-3-2-5-4-4-7 h30 c1 3-1 5-4 7 c4 5 7 12 7 21z',
         top: 'M38 52 c2-6 7-9 12-10 c5 1 10 4 12 10z M50 42 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0-14 0',
         trim: 'M36 56 h28', gem: [50, 68, 3] },
    // โคน: ยอดดอกบัวตูม
    B: { body: 'M30 80 c0-10 3-18 8-23 c-3-2-5-5-4-8 h32 c1 3-1 6-4 8 c5 5 8 13 8 23z',
         top: 'M36 49 c0-12 6-22 14-29 c8 7 14 17 14 29z',
         trim: 'M34 53 h32 M43 40 c4-3 10-3 14 0', gem: [50, 66, 3.5], fat: 1.2 },
    // ม้า: หัวม้า หูสองข้าง แผงคอ
    N: { body: 'M30 80 c-1-12 2-21 8-30 l-5-2 c-4 3-8 5-12 5 c-6 0-8-5-6-9 l9-15 c4-7 11-12 20-14 l0-11 c1-3 4-3 5 0 l1 7 l2-9 c1-3 5-3 6 0 l-4 13 c8 4 15 13 19 24 c5 12 6 25 5 40z',
         trim: 'M58 22 c7 6 11 15 13 26 M62 30 c5 6 8 14 9 22 M46.5 7 v5 M53.5 5 l-1 6', eye: [46, 34, 3] },
    // เรือ: ลำเรือปลายงอน + หลังคาทรงไทย
    R: { body: 'M8 56 c6 2 10 6 13 11 h58 c3-5 7-9 13-11 c-1 13-9 23-21 23 h-42 c-12 0-20-10-21-23z',
         top: 'M26 64 l24-28 l24 28z M50 36 v-10',
         trim: 'M22 73 h56 M34 64 v-8 M66 64 v-8', gem: [50, 54, 3], boatBase: true },
  };

  window.pieceSVG = function (t, c) {
    const fill = c === 'w' ? '#fbf6ec' : '#2b2622';
    const edge = c === 'w' ? '#3a2c20' : '#14100d';
    const trim = c === 'w' ? '#e39a3b' : '#f2b25c';
    const gem = c === 'w' ? '#e5484d' : '#f2b25c';
    const stroke = `stroke="${edge}" stroke-width="3" stroke-linejoin="round"`;
    let g = '';
    if (t === 'P' || t === 'F') {
      // เบี้ย: แผ่นกลม / เบี้ยหงาย: ลายดาว
      g += `<circle cx="50" cy="54" r="32" fill="${fill}" ${stroke}/>`;
      g += `<circle cx="50" cy="54" r="22" fill="none" stroke="${trim}" stroke-width="3"/>`;
      g += t === 'F'
        ? `<path d="M50 40 l4 9 h10 l-8 6 l3 10 l-9-6 l-9 6 l3-10 l-8-6 h10z" fill="${trim}"/>`
        : `<circle cx="50" cy="54" r="9" fill="${trim}"/>`;
    } else {
      const sh = SHAPE[t];
      if (sh.boatBase) g += `<path d="M24 90 h52 a4 4 0 0 0 4-4 v-3 h-60 v3 a4 4 0 0 0 4 4z" fill="${fill}" ${stroke}/>`;
      else {
        g += `<path d="${BASE}" fill="${fill}" ${stroke}/>`;
        g += `<path d="M34 84.5 h32" stroke="${trim}" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      if (sh.fat) g += `<g transform="translate(50 0) scale(${sh.fat} 1) translate(-50 0)">`;
      if (sh.top) g += `<path d="${sh.top}" fill="${fill}" ${stroke}/>`;
      g += `<path d="${sh.body}" fill="${fill}" ${stroke}/>`;
      g += `<path d="${sh.trim}" fill="none" stroke="${trim}" stroke-width="3.5" stroke-linecap="round"/>`;
      if (sh.fat) g += `</g>`;
      if (sh.gem) g += `<circle cx="${sh.gem[0]}" cy="${sh.gem[1]}" r="${sh.gem[2]}" fill="${gem}" stroke="${edge}" stroke-width="2"/>`;
      if (sh.eye) g += `<circle cx="${sh.eye[0]}" cy="${sh.eye[1]}" r="${sh.eye[2]}" fill="${edge}"/>`;
    }
    return `<svg viewBox="0 0 100 100" class="piece ${c}"><g filter="url(#sticker)">${g}</g></svg>`;
  };
})();
