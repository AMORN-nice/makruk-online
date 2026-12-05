// ตัวหมากแบบเงาทึบ ไล่เฉดนุ่ม ๆ (gradient อยู่ใน <defs> ของ index.html)
window.pieceSVG = function (type, color) {
  const fill = color === 'w' ? 'url(#gW)' : 'url(#gB)';
  const line = color === 'w' ? '#b8ad9c' : '#d39a52';
  const edge = color === 'w' ? '#d8cfc0' : '#000';
  const sw = 1.4;
  let body = '';

  const bell = (s, details) => `
    <g transform="translate(50 86) scale(${s}) translate(-50 -86)">
      <path d="M24 86 h52 v-5 c0-3-3-5-7-5 c5-6 9-15 9-24 c0-15-12-26-28-33 c-16 7-28 18-28 33 c0 9 4 18 9 24 c-4 0-7 2-7 5z"
            fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>
      <circle cx="50" cy="14" r="4" fill="${fill}" stroke="${edge}" stroke-width="1"/>
      ${details}
    </g>`;

  switch (type) {
    case 'K':
      body = bell(1.0, `
        <path d="M36 70 h28 M38 63 h24" stroke="${line}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M26 81 h48" stroke="${line}" stroke-width="1.6"/>`);
      break;
    case 'B':
      body = bell(0.86, `<path d="M38 66 h24 M40 59 h20" stroke="${line}" stroke-width="2.8" stroke-linecap="round"/>`);
      break;
    case 'Q':
      body = bell(0.68, `<path d="M40 64 h20" stroke="${line}" stroke-width="3" stroke-linecap="round"/>`);
      break;
    case 'F':
      body = bell(0.62, `<circle cx="50" cy="56" r="7" fill="none" stroke="${line}" stroke-width="3"/>`);
      break;
    case 'R':
      body = `
        <path d="M12 80 h76 v-6 c0-4-4-7-9-8 c-3-15-15-25-29-25 s-26 10-29 25 c-5 1-9 4-9 8z"
              fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>
        <circle cx="50" cy="38" r="5" fill="${fill}" stroke="${edge}" stroke-width="1.2"/>
        <path d="M22 72 h56" stroke="${line}" stroke-width="2.6" stroke-linecap="round"/>`;
      break;
    case 'N':
      body = `
        <path d="M30 86 h48 c1-16-1-30-6-41 c-5-11-12-19-19-23 l-3-9 l-6 8 c-9 2-16 7-20 13 l-9 15 c-2 5 1 9 6 9 c4 0 8-2 12-5 l5 2 c-6 9-9 19-8 31z"
              fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>
        <circle cx="45" cy="35" r="2.8" fill="${line}"/>
        <path d="M58 30 c6 6 9 14 10 24" stroke="${line}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <path d="M31 80 h46" stroke="${line}" stroke-width="1.6"/>`;
      break;
    case 'P':
      body = `
        <circle cx="50" cy="52" r="31" fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>
        <circle cx="50" cy="52" r="20" fill="none" stroke="${line}" stroke-width="2.6"/>
        <circle cx="50" cy="52" r="10" fill="none" stroke="${line}" stroke-width="2.6"/>`;
      break;
  }
  return `<svg viewBox="0 0 100 100" class="piece ${color}">${body}</svg>`;
};
