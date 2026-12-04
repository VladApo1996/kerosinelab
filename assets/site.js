// Playground on the home page: a tiny level editor with blocks you can drag.
// Pieces snap to a 24 px grid and refuse to overlap, like in a real block puzzle.
(() => {
  const pg = document.getElementById('pg');
  if (!pg) return;

  const inner = pg.querySelector('.pg-inner');
  const field = pg.querySelector('.field');
  const selbox = pg.querySelector('.selbox');
  const crossX = pg.querySelector('.cross-x');
  const crossY = pg.querySelector('.cross-y');
  const mkX = pg.querySelector('.mk-x');
  const mkY = pg.querySelector('.mk-y');
  const readX = document.getElementById('rx');
  const readY = document.getElementById('ry');

  const U = 24; // grid unit
  const C = 48; // block size (2 units)
  const W = 480;
  const H = 360;
  const LOGICAL_W = 500; // field + ruler
  const LOGICAL_H = 380;

  const PIECES = [
    { id: 'piece_01', kind: 'ink', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], at: [2, 2] },
    { id: 'piece_02', kind: 'blue', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], at: [10, 1] },
    { id: 'piece_03', kind: 'hatch', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], at: [15, 4] },
    { id: 'piece_04', kind: 'yellow', cells: [[0, 0], [1, 0], [2, 0]], at: [3, 9] },
    { id: 'piece_05', kind: 'blue', cells: [[0, 0]], at: [11, 7] },
    { id: 'piece_06', kind: 'ink', cells: [[1, 0], [2, 0], [0, 1], [1, 1]], at: [9, 11] },
  ];

  // Rulers: a number every 5 units (120 px).
  const rx = pg.querySelector('.ruler-x');
  const ry = pg.querySelector('.ruler-y');
  for (let i = 0; i < W / 120; i++) {
    const s = document.createElement('span');
    s.textContent = String(i * 5);
    s.style.left = i * 120 + 'px';
    rx.appendChild(s);
  }
  for (let i = 0; i < H / 120; i++) {
    const s = document.createElement('span');
    s.textContent = String(i * 5);
    s.style.top = i * 120 + 'px';
    ry.appendChild(s);
  }

  let scale = 1;
  function fit() {
    const w = pg.clientWidth;
    if (!w) return;
    scale = w / LOGICAL_W;
    inner.style.transform = `scale(${scale})`;
    pg.style.height = LOGICAL_H * scale + 2 + 'px';
  }

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pad2 = (n) => String(Math.max(0, n)).padStart(2, '0');

  let z = 1;
  for (const p of PIECES) {
    const cw = Math.max(...p.cells.map((c) => c[0])) + 1;
    const ch = Math.max(...p.cells.map((c) => c[1])) + 1;
    p.size = `${cw}×${ch}`;
    p.w = cw * C;
    p.h = ch * C;
    const el = document.createElement('div');
    el.className = 'piece p-' + p.kind;
    el.style.width = p.w + 'px';
    el.style.height = p.h + 'px';
    for (const [cx, cy] of p.cells) {
      const cell = document.createElement('i');
      cell.className = 'cell';
      cell.style.left = cx * C + 'px';
      cell.style.top = cy * C + 'px';
      el.appendChild(cell);
    }
    p.el = el;
    p.x = p.at[0] * U;
    p.y = p.at[1] * U;
    place(p);
    field.appendChild(el);
    el.addEventListener('pointerdown', (e) => start(e, p));
    el.addEventListener('pointermove', (e) => move(e, p));
    el.addEventListener('pointerup', (e) => end(e, p, false));
    el.addEventListener('pointercancel', (e) => end(e, p, true));
    el.addEventListener('animationend', () => el.classList.remove('nope'));
  }

  function place(p) {
    p.el.style.left = p.x + 'px';
    p.el.style.top = p.y + 'px';
  }

  let selected = null;
  function select(p) {
    selected = p;
    if (!p) {
      selbox.classList.remove('on');
      return;
    }
    selbox.dataset.label = `${p.id} · ${p.size}`;
    selbox.classList.add('on');
    syncSel();
  }
  function syncSel() {
    if (!selected) return;
    const p = selected;
    selbox.style.left = p.x + 'px';
    selbox.style.top = p.y + 'px';
    selbox.style.width = p.w + 'px';
    selbox.style.height = p.h + 'px';
    selbox.classList.toggle('below', p.y < 30);
  }

  // Grid units covered by a piece at (x, y).
  function units(p, x, y) {
    const out = new Set();
    for (const [cx, cy] of p.cells) {
      const ux = x / U + cx * 2;
      const uy = y / U + cy * 2;
      for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) out.add(`${ux + dx},${uy + dy}`);
    }
    return out;
  }
  function collides(p, x, y) {
    const mine = units(p, x, y);
    for (const q of PIECES) {
      if (q === p) continue;
      for (const u of units(q, q.x, q.y)) if (mine.has(u)) return true;
    }
    return false;
  }

  function local(e) {
    const r = field.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  function showCursor(x, y) {
    const cx = clamp(x, 0, W);
    const cy = clamp(y, 0, H);
    crossX.style.top = cy + 'px';
    crossY.style.left = cx + 'px';
    mkX.style.left = 20 + cx + 'px';
    mkY.style.top = 20 + cy + 'px';
    readX.textContent = pad2(Math.floor(cx / U));
    readY.textContent = pad2(Math.floor(cy / U));
  }

  let drag = null;
  function start(e, p) {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const l = local(e);
    drag = { p, id: e.pointerId, px: l.x, py: l.y, ox: p.x, oy: p.y };
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail for an already-released pointer; dragging still works while over the piece.
    }
    p.el.style.zIndex = String(++z);
    p.el.classList.add('dragging');
    selbox.classList.add('dragging');
    pg.classList.add('hot');
    select(p);
    showCursor(l.x, l.y);
  }
  function move(e, p) {
    if (!drag || drag.p !== p || drag.id !== e.pointerId) return;
    const l = local(e);
    p.x = clamp(drag.ox + l.x - drag.px, 0, W - p.w);
    p.y = clamp(drag.oy + l.y - drag.py, 0, H - p.h);
    place(p);
    syncSel();
    showCursor(l.x, l.y);
  }
  function end(e, p, cancelled) {
    if (!drag || drag.p !== p || drag.id !== e.pointerId) return;
    const nx = clamp(Math.round(p.x / U) * U, 0, W - p.w);
    const ny = clamp(Math.round(p.y / U) * U, 0, H - p.h);
    p.el.classList.remove('dragging');
    selbox.classList.remove('dragging');
    if (cancelled || collides(p, nx, ny)) {
      p.x = drag.ox;
      p.y = drag.oy;
      if (!cancelled) {
        p.el.classList.remove('nope');
        void p.el.offsetWidth; // restart the shake
        p.el.classList.add('nope');
      }
    } else {
      p.x = nx;
      p.y = ny;
    }
    drag = null;
    place(p);
    syncSel();
    if (e.pointerType !== 'mouse') pg.classList.remove('hot');
  }

  // Crosshair follows a hovering mouse.
  field.addEventListener('pointermove', (e) => {
    if (drag || e.pointerType !== 'mouse') return;
    pg.classList.add('hot');
    const l = local(e);
    showCursor(l.x, l.y);
  });
  field.addEventListener('pointerleave', () => {
    if (!drag) pg.classList.remove('hot');
  });
  field.addEventListener('pointerdown', (e) => {
    if (e.target === field) select(null);
  });

  document.getElementById('pg-reset').addEventListener('click', () => {
    for (const p of PIECES) {
      p.x = p.at[0] * U;
      p.y = p.at[1] * U;
      place(p);
    }
    select(PIECES[1]);
  });

  fit();
  select(PIECES[1]);
  window.addEventListener('resize', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(pg);
})();
