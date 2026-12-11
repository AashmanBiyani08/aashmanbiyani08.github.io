/* =========================================================
   world/tex.js · every texture in the room is drawn here,
   in code, on 2D canvases. No image files.
   ========================================================= */

export const F = {
  serif: '"Instrument Serif", Georgia, serif',
  sans: '"Geist", system-ui, -apple-system, sans-serif',
  mono: '"Geist Mono", ui-monospace, Menlo, monospace'
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/* ---------- the view through the window ---------- */
export function sky(night) {
  const W = 1024, H = 460;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const rnd = seeded(night ? 77 : 41);

  const g = x.createLinearGradient(0, 0, 0, H);
  if (night) { g.addColorStop(0, '#0B1230'); g.addColorStop(0.7, '#2B2550'); g.addColorStop(1, '#4A2F55'); }
  else { g.addColorStop(0, '#8FC1E6'); g.addColorStop(0.62, '#D9E6E8'); g.addColorStop(1, '#F7D9B5'); }
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  if (night) {
    for (let i = 0; i < 140; i++) {
      x.globalAlpha = 0.3 + rnd() * 0.7;
      x.fillStyle = '#FFF6E0';
      const s = rnd() < 0.1 ? 2.2 : 1.2;
      x.fillRect(rnd() * W, rnd() * H * 0.62, s, s);
    }
    x.globalAlpha = 1;
    const mx = W * 0.7, my = H * 0.28;
    const halo = x.createRadialGradient(mx, my, 10, mx, my, 120);
    halo.addColorStop(0, 'rgba(255,244,214,.35)');
    halo.addColorStop(1, 'rgba(255,244,214,0)');
    x.fillStyle = halo;
    x.fillRect(mx - 130, my - 130, 260, 260);
    x.fillStyle = '#FFF4D6';
    x.beginPath(); x.arc(mx, my, 26, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1B1A3A';
    x.beginPath(); x.arc(mx + 11, my - 7, 23, 0, Math.PI * 2); x.fill();
  } else {
    const sx = W * 0.58, sy = H * 0.34;
    const glow = x.createRadialGradient(sx, sy, 20, sx, sy, 210);
    glow.addColorStop(0, 'rgba(255,236,190,.95)');
    glow.addColorStop(0.25, 'rgba(255,220,160,.45)');
    glow.addColorStop(1, 'rgba(255,220,160,0)');
    x.fillStyle = glow;
    x.fillRect(sx - 220, sy - 220, 440, 440);
    x.fillStyle = '#FFF3D6';
    x.beginPath(); x.arc(sx, sy, 34, 0, Math.PI * 2); x.fill();
    // kites
    const kites = [[0.22, 0.2, '#D9445F'], [0.36, 0.12, '#F2B33D'], [0.82, 0.18, '#1E7A53'], [0.68, 0.08, '#2F5DA8']];
    kites.forEach(([kx, ky, col], i) => {
      const px = kx * W, py = ky * H, s = 11 + i * 2;
      x.strokeStyle = 'rgba(60,50,40,.35)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(px, py + s); x.quadraticCurveTo(px + 40, py + 120, px - 20 + i * 30, H * 0.75); x.stroke();
      x.fillStyle = col;
      x.beginPath(); x.moveTo(px, py - s); x.lineTo(px + s * 0.8, py); x.lineTo(px, py + s); x.lineTo(px - s * 0.8, py); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.moveTo(px, py - s); x.lineTo(px, py + s); x.stroke();
    });
  }

  // far hills with a fort on the ridge
  const ridge = (y0, amp, col, seed) => {
    const r = seeded(seed);
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(0, H);
    for (let i = 0; i <= 32; i++) {
      const px = (i / 32) * W;
      x.lineTo(px, y0 - Math.sin(i * 0.55 + seed) * amp - r() * amp * 0.6);
    }
    x.lineTo(W, H);
    x.closePath();
    x.fill();
  };
  ridge(H * 0.58, 26, night ? '#262340' : '#C7B2A3', 3);
  ridge(H * 0.66, 20, night ? '#1E1B33' : '#B59684', 9);
  // fort wall along the second ridge
  x.fillStyle = night ? '#2B2640' : '#A9806A';
  const fy = H * 0.6;
  x.fillRect(W * 0.08, fy, W * 0.34, 10);
  for (let px = W * 0.08; px < W * 0.42; px += 14) x.fillRect(px, fy - 6, 8, 6);
  x.fillRect(W * 0.2, fy - 26, 34, 28);
  x.beginPath(); x.arc(W * 0.2 + 17, fy - 26, 17, Math.PI, 0); x.fill();
  if (night) {
    x.fillStyle = '#FFC46B';
    for (let px = W * 0.1; px < W * 0.42; px += 26) x.fillRect(px, fy + 2, 2.5, 2.5);
  }

  // the pink city
  const pinks = night ? ['#2C2236', '#33283F', '#271F31'] : ['#E7A08E', '#DC8F7B', '#EFB4A0', '#D98475'];
  let bx = -10;
  while (bx < W) {
    const bw = 70 + rnd() * 90;
    const bh = 70 + rnd() * 80;
    const by = H - bh;
    x.fillStyle = pinks[(rnd() * pinks.length) | 0];
    x.fillRect(bx, by, bw, bh);
    // parapet + chhatri
    x.fillRect(bx - 3, by - 6, bw + 6, 6);
    if (rnd() > 0.45) {
      const cx = bx + bw * (0.3 + rnd() * 0.4);
      x.fillRect(cx - 14, by - 22, 3, 16);
      x.fillRect(cx + 11, by - 22, 3, 16);
      x.beginPath(); x.arc(cx, by - 22, 16, Math.PI, 0); x.fill();
      x.fillRect(cx - 1.5, by - 46, 3, 8);
    }
    // arched windows
    for (let wy = by + 16; wy < H - 20; wy += 34) {
      for (let wx = bx + 12; wx < bx + bw - 18; wx += 24) {
        const lit = night && rnd() > 0.55;
        x.fillStyle = lit ? '#FFC46B' : night ? '#1A1424' : 'rgba(120,60,50,.38)';
        x.beginPath();
        x.moveTo(wx, wy + 18); x.lineTo(wx, wy + 6); x.arc(wx + 6, wy + 6, 6, Math.PI, 0); x.lineTo(wx + 12, wy + 18);
        x.closePath(); x.fill();
      }
    }
    bx += bw + 4;
  }
  return c;
}

/* ---------- floor tiles (terracotta, 4×4 per texture) ---------- */
export function tiles() {
  const S = 512, n = 4, t = S / n;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const rnd = seeded(12);
  const base = ['#C97B55', '#C27450', '#CE8460', '#C47A58'];
  x.fillStyle = '#E6D3BC';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      x.fillStyle = base[(rnd() * base.length) | 0];
      x.fillRect(i * t + 3, j * t + 3, t - 6, t - 6);
      for (let k = 0; k < 90; k++) {
        x.fillStyle = rnd() > 0.5 ? 'rgba(255,230,200,.06)' : 'rgba(90,40,20,.07)';
        x.fillRect(i * t + 3 + rnd() * (t - 6), j * t + 3 + rnd() * (t - 6), 2 + rnd() * 3, 2 + rnd() * 3);
      }
      x.fillStyle = 'rgba(255,240,220,.08)';
      x.fillRect(i * t + 3, j * t + 3, t - 6, 4);
    }
  }
  x.fillStyle = '#F2E6D6';
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      x.save(); x.translate(i * t, j * t); x.rotate(Math.PI / 4); x.fillRect(-7, -7, 14, 14); x.restore();
    }
  }
  return c;
}

/* ---------- block-print rug ---------- */
export function rug() {
  const W = 744, H = 512;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = '#F1E4CC';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#B4442F';
  x.fillRect(22, 22, W - 44, H - 44);
  x.fillStyle = '#F1E4CC';
  x.fillRect(46, 46, W - 92, H - 92);
  x.fillStyle = '#2E3F6E';
  x.fillRect(58, 58, W - 116, H - 116);
  // border motifs
  x.fillStyle = '#F1E4CC';
  for (let px = 40; px < W - 30; px += 26) { x.beginPath(); x.arc(px, 34, 5, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(px, H - 34, 5, 0, Math.PI * 2); x.fill(); }
  for (let py = 60; py < H - 50; py += 26) { x.beginPath(); x.arc(34, py, 5, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(W - 34, py, 5, 0, Math.PI * 2); x.fill(); }
  // buti grid
  const buti = (cx, cy, s, col) => {
    x.fillStyle = col;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      x.beginPath(); x.ellipse(cx + Math.cos(a) * s, cy + Math.sin(a) * s, s * 0.7, s * 0.4, a, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#E0A33A';
    x.beginPath(); x.arc(cx, cy, s * 0.55, 0, Math.PI * 2); x.fill();
  };
  for (let px = 100; px < W - 80; px += 64) {
    for (let py = 98; py < H - 80; py += 64) {
      const d = Math.hypot(px - W / 2, py - H / 2);
      if (d > 120) buti(px + ((py / 64) % 2) * 0, py, 7, 'rgba(241,228,204,.85)');
    }
  }
  // medallion
  x.save();
  x.translate(W / 2, H / 2);
  x.fillStyle = '#B4442F';
  x.beginPath(); x.ellipse(0, 0, 120, 86, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#F1E4CC';
  x.beginPath(); x.ellipse(0, 0, 100, 68, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#2E3F6E';
  for (let k = 0; k < 12; k++) {
    x.save(); x.rotate((k / 12) * Math.PI * 2);
    x.beginPath(); x.ellipse(0, -40, 9, 22, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  buti(0, 0, 12, '#B4442F');
  x.restore();
  return c;
}

/* ---------- small things ---------- */
export function glyph(text, color) {
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.font = `86px ${F.serif}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 64, 70);
  return c;
}

export function glow() {
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}

export function puff() {
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}

export function cork() {
  const c = canvas(512, 352);
  const x = c.getContext('2d');
  const rnd = seeded(5);
  x.fillStyle = '#C99A66';
  x.fillRect(0, 0, 512, 352);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = rnd() > 0.5 ? 'rgba(120,80,40,.25)' : 'rgba(240,210,160,.25)';
    x.fillRect(rnd() * 512, rnd() * 352, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  return c;
}

export function note(text, color) {
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.fillRect(0, 0, 256, 256);
  const g = x.createLinearGradient(0, 200, 0, 256);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.08)');
  x.fillStyle = g;
  x.fillRect(0, 200, 256, 56);
  x.fillStyle = '#2A231B';
  x.font = `italic 44px ${F.serif}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? line + ' ' + w : w;
    if (x.measureText(test).width > 210 && line) { lines.push(line); line = w; } else line = test;
  });
  lines.push(line);
  lines.forEach((l, i) => x.fillText(l, 128, 128 + (i - (lines.length - 1) / 2) * 46));
  return c;
}

export function tinLabel(text, bg) {
  const c = canvas(512, 160);
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, 512, 160);
  x.strokeStyle = 'rgba(255,245,225,.7)';
  x.lineWidth = 3;
  x.strokeRect(150, 22, 212, 116);
  x.fillStyle = '#FFF5E1';
  x.font = `600 ${text.length > 8 ? 30 : 38}px ${F.mono}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 256, 72);
  x.font = `italic 26px ${F.serif}`;
  x.fillText('Pushaan · Jaipur', 256, 112);
  return c;
}

export function clockFace() {
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  x.fillStyle = '#FBF5EA';
  x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#1A1712';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r1 = i % 5 ? 112 : 102;
    x.lineWidth = i % 5 ? 2 : 5;
    x.beginPath();
    x.moveTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1);
    x.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118);
    x.stroke();
  }
  x.fillStyle = '#1A1712';
  x.font = `40px ${F.serif}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  [['12', 0, -78], ['3', 80, 2], ['6', 0, 82], ['9', -80, 2]].forEach(([t, dx, dy]) => x.fillText(t, 128 + dx, 128 + dy));
  x.fillStyle = '#D9445F';
  x.font = `600 15px ${F.mono}`;
  x.fillText('IST', 128, 168);
  return c;
}

/* ---------- the framed honours on the wall ---------- */
export function awards() {
  const c = canvas(800, 600);
  const x = c.getContext('2d');
  x.fillStyle = '#F7F0E3';
  x.fillRect(0, 0, 800, 600);
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  x.fillStyle = '#857D6E';
  x.font = `500 24px ${F.mono}`;
  x.fillText('HONOURS · AB', 64, 84);
  x.fillStyle = '#1A1712';
  x.font = `78px ${F.serif}`;
  x.fillText('Four awards,', 60, 176);
  x.fillStyle = '#D9445F';
  x.font = `italic 82px ${F.serif}`;
  x.fillText('four skills.', 60, 256);
  x.strokeStyle = '#D9445F';
  x.lineWidth = 6;
  x.lineCap = 'round';
  x.beginPath(); x.moveTo(64, 278); x.bezierCurveTo(170, 264, 250, 290, 392, 272); x.stroke();
  [
    ['Ignatian Award', 'RANGE'],
    ['Merit Scholarship', 'DISCIPLINE'],
    ['General Captain & Chief Editor', 'LEADERSHIP'],
    ['English Olympiad · Rank 11', 'LANGUAGE']
  ].forEach(([name, skill], i) => {
    const y = 352 + i * 62;
    x.fillStyle = 'rgba(26,23,18,.12)';
    x.fillRect(64, y + 22, 672, 2);
    x.fillStyle = '#E2B04A';
    x.beginPath(); x.arc(76, y - 11, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1A1712';
    x.font = `36px ${F.serif}`;
    x.textAlign = 'left';
    x.fillText(fitText(x, name, 480), 100, y);
    x.fillStyle = '#857D6E';
    x.font = `500 20px ${F.mono}`;
    x.textAlign = 'right';
    x.fillText(skill, 736, y - 3);
  });
  x.textAlign = 'left';
  return c;
}

export function calcFace(text) {
  const c = canvas(256, 352);
  const x = c.getContext('2d');
  x.fillStyle = '#26221D';
  x.fillRect(0, 0, 256, 352);
  rr(x, 18, 18, 220, 74, 10);
  x.fillStyle = '#B9C4A6';
  x.fill();
  x.fillStyle = '#1D2418';
  x.font = `600 36px ${F.mono}`;
  x.textAlign = 'right';
  x.textBaseline = 'middle';
  x.fillText(text, 226, 60);
  x.font = `500 11px ${F.mono}`;
  x.textAlign = 'left';
  x.fillStyle = 'rgba(29,36,24,.65)';
  x.fillText('OVERCHARGED', 28, 34);
  x.fillStyle = '#857D6E';
  x.font = `600 12px ${F.mono}`;
  x.fillText('SAHI BYAAJ', 22, 112);
  const keys = ['C', '÷', '×', '−', '7', '8', '9', '+', '4', '5', '6', '%', '1', '2', '3', '=', '0', '00', '.', '₹'];
  keys.forEach((k, i) => {
    const col = i % 4, row = (i / 4) | 0;
    const kx = 18 + col * 56, ky = 128 + row * 44;
    rr(x, kx, ky, 48, 36, 8);
    x.fillStyle = k === '=' ? '#D9445F' : k === 'C' ? '#C47F1A' : '#3B362F';
    x.fill();
    x.fillStyle = '#F2ECDF';
    x.font = `500 18px ${F.mono}`;
    x.textAlign = 'center';
    x.fillText(k, kx + 24, ky + 19);
  });
  return c;
}

export function cover(title, sub, bg, fg, o = {}) {
  const c = canvas(256, 340);
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, 256, 340);
  x.fillStyle = fg;
  x.textBaseline = 'top';
  // wrap long titles onto two lines, shrinking only if they still don't fit;
  // a headline too long for two lines gets up to four, still as large as possible
  let size = 46, lines = [title];
  fit: for (let maxL = 2; maxL <= 4; maxL++) {
    for (size = maxL === 2 ? 46 : 34; size >= (maxL === 2 ? 26 : 22); size -= 2) {
      x.font = `italic ${size}px ${F.serif}`;
      lines = wrap(x, title, 220);
      if (lines.length <= maxL && lines.every((l) => x.measureText(l).width <= 220)) break fit;
    }
  }
  let y = 18;
  lines.forEach((l) => { x.fillText(l, 18, y); y += Math.round(size * 1.02); });
  y += 8;
  x.fillRect(18, y, 220, 3);
  x.font = `500 13px ${F.mono}`;
  x.fillText(fitText(x, sub, 220), 18, y + 12);
  const top = y + 44;
  x.globalAlpha = 0.22;
  x.fillRect(18, top, 220, Math.max(56, 268 - top));
  x.globalAlpha = 1;
  if (o.dots) {
    ['#4285F4', '#EA4335', '#FBBC04', '#34A853'].forEach((col, i) => {
      x.fillStyle = col;
      x.beginPath(); x.arc(40 + i * 26, top + Math.max(56, 268 - top) / 2, 9, 0, Math.PI * 2); x.fill();
    });
    x.fillStyle = fg;
  }
  for (let i = 0; i < 4; i++) x.fillRect(18, 284 + i * 11, 150 - i * 25, 4);
  return c;
}

/* ---------- chat bubble sprite ---------- */
export function bubble(text) {
  const font = `500 34px ${F.sans}`;
  const m = canvas(10, 10).getContext('2d');
  m.font = font;
  const tw = Math.ceil(m.measureText(text).width);
  const W = tw + 64, H = 108;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.18)';
  rr(x, 6, 8, W - 10, H - 26, 26);
  x.fill();
  x.fillStyle = '#FFFFFF';
  rr(x, 2, 2, W - 10, H - 26, 26);
  x.fill();
  x.beginPath(); x.moveTo(22, H - 26); x.lineTo(14, H - 6); x.lineTo(44, H - 26); x.closePath(); x.fill();
  x.fillStyle = '#1A1712';
  x.font = font;
  x.textBaseline = 'middle';
  x.fillText(text, 30, (H - 24) / 2 + 2);
  return { canvas: c, aspect: W / H };
}

/* ---------- the laptop: the Document AI pipeline, routing pages on a loop ---------- */
// The same four illustrative pages as the demo on the page; the routes are the pipeline's real ones.
const DOC_RUNS = [
  { file: 'invoice.pdf', kind: 'invoice', read: 1, steps: ['Sort · text + table', 'Read the PDF text', 'Rebuild the table', 'Find the main fields', 'Language · English'], out: 'Done. No OCR needed.' },
  { file: 'notice_scan.jpg', kind: 'scan', read: 2, steps: ['Sort · scanned', 'Clean it up', 'OCR ladder', 'Language · Hindi', 'Translate → English'], out: 'Same layout, now in English.' },
  { file: 'receipt_photo.jpg', kind: 'photo', read: 2, steps: ['Sort · photo', 'Straighten, even the light', 'OCR ladder', 'Unsure, so flag it'], out: 'Flagged for a person.', warn: true },
  { file: 'kyc_form.pdf', kind: 'kyc', read: 1, steps: ['Sort · text', 'Read it', 'Find personal data', 'Hide it in a copy'], out: 'Personal data hidden.' }
];
const DOC_CYCLE = 6.5;

export function docScreen(c, d) {
  const x = c.getContext('2d');
  const W = c.width, H = c.height;
  const P = d.night
    ? { bg: '#15130F', bar: '#211E18', panel: '#1E1B16', ink: '#EFE8DA', ink3: '#8C8473', line: 'rgba(239,232,218,.16)', paper: '#ECE5D6' }
    : { bg: '#FBF8F2', bar: '#F0EADF', panel: '#F3EEE5', ink: '#1A1712', ink3: '#857D6E', line: 'rgba(26,23,18,.16)', paper: '#FFFFFF' };
  const t = Math.max(0, d.t);
  const run = DOC_RUNS[Math.floor(t / DOC_CYCLE) % DOC_RUNS.length];
  const ph = (t % DOC_CYCLE) / DOC_CYCLE;
  const n = run.steps.length;
  const work = 0.76;
  const prog = (ph / work) * n;
  const cur = Math.min(n, Math.floor(prog));
  const has = (k) => cur > k;
  const on = (k) => cur >= k;
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);

  // window chrome
  x.fillStyle = P.bg;
  x.fillRect(0, 0, W, H);
  x.fillStyle = P.bar;
  x.fillRect(0, 0, W, 44);
  ['#E96B5B', '#E8B44C', '#5DBB72'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(22 + i * 18, 22, 6, 0, Math.PI * 2); x.fill(); });
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.fillStyle = P.ink3;
  x.font = `500 15px ${F.mono}`;
  x.fillText('document-ai-pipeline', 86, 23);
  x.font = `600 14px ${F.mono}`;
  const pill = '₹0 a page';
  const pw = x.measureText(pill).width + 22;
  x.fillStyle = 'rgba(30,122,83,.16)';
  rr(x, W - pw - 16, 11, pw, 24, 12);
  x.fill();
  x.fillStyle = '#1E7A53';
  x.fillText(pill, W - pw - 5, 23);

  // the page
  const X = 30, Y = 72, PW = 204, PH = 300;
  x.fillStyle = P.ink3;
  x.font = `500 13px ${F.mono}`;
  x.fillText(run.file, X, 58);
  x.save();
  if (run.kind === 'photo' && !has(1)) {
    x.translate(X + PW / 2, Y + PH / 2);
    x.rotate(-0.07);
    x.translate(-(X + PW / 2), -(Y + PH / 2));
  }
  x.fillStyle = 'rgba(0,0,0,.14)';
  rr(x, X + 4, Y + 6, PW, PH, 6);
  x.fill();
  x.fillStyle = run.kind === 'scan' && !has(1) ? '#E6DECD' : P.paper;
  rr(x, X, Y, PW, PH, 6);
  x.fill();
  const ink = '#2A2520', soft = 'rgba(42,37,32,.26)';
  const bars = (y0, rows, gap, w0 = PW - 36, x0 = X + 18) => {
    x.fillStyle = soft;
    for (let i = 0; i < rows; i++) x.fillRect(x0, y0 + i * gap, w0 * [0.92, 0.78, 0.86, 0.64, 0.88, 0.72, 0.8][i % 7], 6);
  };
  const box = (bx, by, bw, bh, col) => { x.strokeStyle = col; x.lineWidth = 2.5; rr(x, bx, by, bw, bh, 4); x.stroke(); };
  x.textBaseline = 'alphabetic';

  if (run.kind === 'invoice') {
    x.fillStyle = ink;
    x.font = `700 19px ${F.sans}`;
    x.fillText('INVOICE', X + 18, Y + 34);
    x.font = `500 12px ${F.mono}`;
    x.fillText('#0412', X + PW - 60, Y + 32);
    bars(Y + 52, 2, 14, 110);
    const tY = Y + 98, rows = 5, cw = (PW - 36) / 3;
    x.strokeStyle = has(2) ? '#2F5DA8' : soft;
    x.lineWidth = has(2) ? 2 : 1;
    for (let r = 0; r <= rows; r++) { x.beginPath(); x.moveTo(X + 18, tY + r * 24); x.lineTo(X + PW - 18, tY + r * 24); x.stroke(); }
    for (let k = 0; k <= 3; k++) { x.beginPath(); x.moveTo(X + 18 + k * cw, tY); x.lineTo(X + 18 + k * cw, tY + rows * 24); x.stroke(); }
    x.fillStyle = soft;
    for (let r = 0; r < rows; r++) for (let k = 0; k < 3; k++) x.fillRect(X + 26 + k * cw, tY + 9 + r * 24, cw * (k ? 0.45 : 0.7), 6);
    x.fillStyle = ink;
    x.font = `700 14px ${F.sans}`;
    x.fillText('Total ₹', X + PW - 92, Y + PH - 40);
    bars(Y + PH - 26, 1, 10, 80, X + PW - 98);
    if (on(3)) {
      const col = has(3) ? '#1E7A53' : `rgba(217,68,95,${0.55 + pulse * 0.45})`;
      box(X + 12, Y + 14, 96, 28, col);
      box(X + PW - 66, Y + 16, 54, 24, col);
      box(X + PW - 100, Y + PH - 60, 90, 46, col);
    }
  } else if (run.kind === 'scan') {
    if (has(4)) {
      x.fillStyle = '#D9445F';
      x.font = `italic 30px ${F.serif}`;
      x.fillText('Notice', X + 18, Y + 42);
    } else {
      x.fillStyle = ink;
      x.font = `600 26px ${F.sans}`;
      x.fillText('सूचना', X + 18, Y + 42);
    }
    bars(Y + 66, 9, 22);
    if (!has(1)) {
      x.fillStyle = 'rgba(42,37,32,.45)';
      [[0.2, 0.3], [0.74, 0.46], [0.4, 0.78], [0.84, 0.16], [0.12, 0.62], [0.6, 0.9]].forEach(([a, b]) => { x.beginPath(); x.arc(X + a * PW, Y + b * PH, 2.2, 0, Math.PI * 2); x.fill(); });
    }
    if (has(3) && !has(4)) {
      x.fillStyle = '#2F5DA8';
      x.font = `600 12px ${F.mono}`;
      x.fillText('HI', X + PW - 34, Y + 30);
    }
  } else if (run.kind === 'photo') {
    x.fillStyle = ink;
    x.font = `700 16px ${F.mono}`;
    x.fillText('CHAI POINT', X + 18, Y + 36);
    for (let i = 0; i < 6; i++) {
      const y = Y + 64 + i * 26;
      x.fillStyle = soft;
      x.fillRect(X + 18, y, 96 - (i % 3) * 14, 6);
      x.fillRect(X + PW - 58, y, 40, 6);
    }
    x.strokeStyle = ink;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(X + 20, Y + 250);
    for (let i = 1; i <= 8; i++) x.quadraticCurveTo(X + 20 + i * 18 - 9, Y + 250 + (i % 2 ? -12 : 10), X + 20 + i * 18, Y + 250);
    x.stroke();
    if (!has(1)) {
      const g = x.createLinearGradient(X, Y, X + PW, Y + PH);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.28)');
      x.fillStyle = g;
      rr(x, X, Y, PW, PH, 6);
      x.fill();
    }
    if (on(3)) {
      x.fillStyle = `rgba(217,154,43,${has(3) ? 1 : 0.6 + pulse * 0.4})`;
      rr(x, X + 14, Y + 268, 120, 22, 11);
      x.fill();
      x.fillStyle = '#1A1712';
      x.font = `600 12px ${F.mono}`;
      x.fillText('check by hand', X + 24, Y + 283);
    }
  } else {
    x.fillStyle = ink;
    x.font = `700 17px ${F.sans}`;
    x.fillText('KYC FORM', X + 18, Y + 34);
    ['Name', 'Aadhaar', 'PAN', 'Phone', 'E-mail', 'City'].forEach((lab, i) => {
      const y = Y + 62 + i * 38;
      const pii = i >= 1 && i <= 4;
      x.fillStyle = '#857D6E';
      x.font = `500 11px ${F.mono}`;
      x.fillText(lab.toUpperCase(), X + 18, y + 4);
      x.fillStyle = soft;
      x.fillRect(X + 18, y + 12, PW - 60 - (i % 2) * 30, 7);
      if (pii && has(3)) { x.fillStyle = '#1A1712'; x.fillRect(X + 14, y + 8, PW - 50, 15); }
      else if (pii && on(2)) box(X + 12, y + 6, PW - 46, 19, has(2) ? '#D9445F' : `rgba(217,68,95,${0.5 + pulse * 0.5})`);
    });
  }
  // the read head sweeping the page
  if (cur === run.read) {
    const f = prog - cur;
    const sy = Y + 10 + f * (PH - 20);
    const g = x.createLinearGradient(0, sy - 18, 0, sy + 2);
    g.addColorStop(0, 'rgba(217,68,95,0)');
    g.addColorStop(1, 'rgba(217,68,95,.28)');
    x.fillStyle = g;
    x.fillRect(X, sy - 18, PW, 20);
    x.fillStyle = '#D9445F';
    x.fillRect(X, sy, PW, 2);
  }
  x.restore();

  // the steps
  const RX = 262, RY = 72, RW = W - RX - 28, RH = 300;
  x.fillStyle = P.panel;
  rr(x, RX, RY, RW, RH, 10);
  x.fill();
  x.textBaseline = 'middle';
  x.fillStyle = P.ink3;
  x.font = `500 13px ${F.mono}`;
  x.fillText('PAGE ROUTER', RX + 18, RY + 24);
  run.steps.forEach((s, k) => {
    const y = RY + 60 + k * 42;
    const cx = RX + 28;
    if (k < n - 1) {
      x.fillStyle = has(k) ? 'rgba(30,122,83,.5)' : P.line;
      x.fillRect(cx - 1, y + 10, 2, 22);
    }
    const flag = run.warn && k === n - 1;
    if (has(k)) {
      x.fillStyle = flag ? '#D99A2B' : '#1E7A53';
      x.beginPath(); x.arc(cx, y, 9, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#fff';
      x.fillStyle = '#fff';
      x.lineWidth = 2.4;
      x.lineCap = 'round';
      if (flag) { x.fillRect(cx - 1.2, y - 5, 2.4, 6); x.fillRect(cx - 1.2, y + 3, 2.4, 2.4); }
      else { x.beginPath(); x.moveTo(cx - 4, y); x.lineTo(cx - 1, y + 3); x.lineTo(cx + 4, y - 3); x.stroke(); }
    } else if (k === cur) {
      x.strokeStyle = '#D9445F';
      x.lineWidth = 2.4;
      x.beginPath(); x.arc(cx, y, 9, 0, Math.PI * 2); x.stroke();
      x.fillStyle = `rgba(217,68,95,${0.35 + pulse * 0.65})`;
      x.beginPath(); x.arc(cx, y, 4.5, 0, Math.PI * 2); x.fill();
    } else {
      x.strokeStyle = P.line;
      x.lineWidth = 2;
      x.beginPath(); x.arc(cx, y, 8, 0, Math.PI * 2); x.stroke();
    }
    x.fillStyle = k > cur ? P.ink3 : P.ink;
    x.font = `${k === cur ? 600 : 500} 17px ${F.sans}`;
    x.fillText(fitText(x, s, RW - 64), RX + 48, y + 1);
  });
  if (cur >= n) {
    x.fillStyle = run.warn ? '#B7791F' : '#1E7A53';
    x.font = `600 16px ${F.sans}`;
    x.fillText('→ ' + run.out, RX + 18, RY + RH - 26);
  }
}

/* ---------- the phone: incoming orders ---------- */
export function phoneScreen(c, d) {
  const x = c.getContext('2d');
  const W = c.width, H = c.height;
  x.fillStyle = d.night ? '#12100C' : '#EDE5D7';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#1E7A53';
  x.fillRect(0, 0, W, 86);
  x.fillStyle = '#F2ECDF';
  x.font = `600 24px ${F.sans}`;
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.fillText('Orders', 22, 50);
  x.font = `500 14px ${F.mono}`;
  x.fillStyle = 'rgba(242,236,223,.75)';
  x.fillText('agent reading…', 22, 74);
  if (d.unread > 0) {
    const t = String(d.unread);
    x.fillStyle = '#D9445F';
    x.beginPath(); x.arc(W - 36, 46, 20, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff';
    x.font = `700 20px ${F.sans}`;
    x.textAlign = 'center';
    x.fillText(t, W - 36, 47);
    x.textAlign = 'left';
  }
  let y = H - 24;
  const msgs = d.msgs.slice(-6).reverse();
  x.font = `500 19px ${F.sans}`;
  for (const m of msgs) {
    const tw = Math.min(W - 70, x.measureText(m.text).width);
    const bh = 50;
    y -= bh;
    if (y < 96) break;
    x.fillStyle = d.night ? '#25221C' : '#FFFFFF';
    rr(x, 16, y, tw + 34, bh - 8, 14);
    x.fill();
    x.fillStyle = d.night ? '#EFE8DA' : '#1A1712';
    x.fillText(fitText(x, m.text, W - 80), 32, y + 21);
    if (m.done) {
      x.fillStyle = '#3FA0E8';
      x.font = `700 13px ${F.mono}`;
      x.fillText('✓✓', tw + 34, y + 34);
      x.font = `500 19px ${F.sans}`;
    }
    y -= 8;
  }
}
