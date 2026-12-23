// รูปแบบกระดาน 3D ที่ผู้เล่นเลือก: ชุดหมากของตัวเอง ชุดของบอท และกระดาน (จำไว้ในเบราว์เซอร์)
window.Looks = (function () {
  const OPTIONS = { marble: 'หินอ่อน', wood: 'ไม้แกะสลัก', maiolica: 'เซรามิก', steampunk: 'สตรีมพังก์' };
  const DEFAULTS = { mine: 'steampunk', bot: 'steampunk', board: 'steampunk' };
  const listeners = [];

  function get(key) {
    const v = localStorage.getItem('makruk-look-' + key);
    return Object.hasOwn(OPTIONS, v) ? v : DEFAULTS[key];
  }
  function set(key, value) {
    localStorage.setItem('makruk-look-' + key, value);
    paint();
    listeners.forEach((fn) => fn(key));
  }
  function paint() {
    for (const b of document.querySelectorAll('[data-look]')) b.setAttribute('aria-pressed', String(get(b.dataset.look) === b.dataset.v));
  }

  // แถวให้เลือก 1 แถว: ภาพตัวอย่าง 4 แบบ
  function row(title, key) {
    const el = document.createElement('div');
    el.className = 'field';
    const kind = key === 'board' ? 'board' : 'pieces';
    el.innerHTML = `<span>${title}</span><div class="looks">${Object.entries(OPTIONS).map(([id, name]) =>
      `<button type="button" data-look="${key}" data-v="${id}"><img src="/3d/thumbs/${kind}-${id}.webp" alt="" loading="lazy">${name}</button>`).join('')}</div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) set(key, b.dataset.v);
    });
    return el;
  }
  // วางแถวตัวเลือกลงใน container
  function mount(container, rows) {
    container.replaceChildren(...rows.map(([title, key]) => row(title, key)));
    paint();
  }
  return { get, mount, onChange: (fn) => listeners.push(fn) };
})();
