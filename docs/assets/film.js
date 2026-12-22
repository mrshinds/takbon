// scripts/site/build.py가 rubbing.js에서 만든 파일입니다. 고칠 때는 원본을 고치세요.
/* 탁본의 움직임 — 한지 · 먹 · 낙관을 캔버스에 그린다.
 * film(): 첫 안내에서 한 번 보여 주는 6초 장면. 시각 t만으로 한 장면이 정해져서 어디서 멈춰도 같은 그림이 나온다.
 * sheet(): 팝업의 캡처 진행. 실제 진행률만큼만 먹이 오른다.
 * 그림 파일을 쓰지 않고, 정해진 난수로 종이와 돌의 얼룩을 만든다. */
import { SEAL } from './seal.js';

export const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a));
const io = u => u * u * (3 - 2 * u), out = u => 1 - (1 - u) ** 3, lerp = (a, b, u) => a + (b - a) * u;
let seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, J = n => (R() - .5) * 2 * n;
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
/** 작은 난수 그림을 크게 늘려 겹친 얼룩. cells = [[얼룩 크기, 진하기], …] */
function blot(w, h, cells) {
  const [c, x] = make(w, h);
  for (const [n, a] of cells) {
    const cw = Math.max(2, Math.round(w / n)), ch = Math.max(2, Math.round(h / n)), [s, y] = make(cw, ch), d = y.createImageData(cw, ch);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = R() * 255; d.data[i + 3] = 255; }
    y.putImageData(d, 0, 0); x.globalAlpha = a; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h);
  }
  return c;
}
/** 먹방망이가 한 번 닿은 자국 */
function dab(n) {
  const f = n / 330, [c, x] = make(n, n), px = (cells) => blot(n, n, cells).getContext('2d').getImageData(0, 0, n, n).data;
  const b = px([[60 * f, 1], [18 * f, .5], [5 * f, .4]]), g = px([[Math.max(1.2, 2.2 * f), 1]]), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = b[i * 4] / 255, r = Math.hypot(i % n - n / 2, (i / n | 0) - n / 2) / (n / 2), e = clamp((.93 - r + (v - .5) * .4) / .34);
    d.data[i * 4] = 33; d.data[i * 4 + 1] = 32; d.data[i * 4 + 2] = 29;
    d.data[i * 4 + 3] = 255 * clamp(e * (.5 + .42 * v + .26 * (g[i * 4] / 255 - .5)));
  }
  x.putImageData(d, 0, 0); return c;
}
/** 한지: 발 자국 · 닥 섬유 · 뜯긴 가장자리(둘레 10px은 비워 둔다) */
function hanji(w, h, fibers) {
  const [c, x] = make(w + 20, h + 20), edge = (a, b, f) => { const n = Math.ceil(Math.abs(b - a) / 7); for (let i = 0; i <= n; i++) f(lerp(a, b, i / n)); };
  x.beginPath();
  edge(10, w + 10, v => x.lineTo(v, 10 + J(1.7))); edge(10, h + 10, v => x.lineTo(w + 10 + J(2), v));
  edge(w + 10, 10, v => x.lineTo(v, h + 10 + J(2.4))); edge(h + 10, 10, v => x.lineTo(10 + J(2), v));
  x.closePath(); x.clip();
  x.fillStyle = '#ebe4d4'; x.fillRect(0, 0, w + 20, h + 20);
  x.globalCompositeOperation = 'soft-light'; x.globalAlpha = .5; x.drawImage(blot(w + 20, h + 20, [[120, 1], [34, .4], [5, .3]]), 0, 0);
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  x.fillStyle = 'rgba(110,92,60,.055)'; for (let y = 0; y < h + 20; y += 5) x.fillRect(0, y, w + 20, 1.4);
  x.fillStyle = 'rgba(110,92,60,.09)'; for (let v = 40; v < w; v += 92) x.fillRect(v, 0, 1.6, h + 20);
  for (let i = 0; i < fibers; i++) {
    const X = R() * w, Y = R() * h, a = R() * 6.3, l = 12 + R() * 46;
    x.strokeStyle = i % 3 ? 'rgba(255,252,242,.55)' : 'rgba(120,98,62,.24)'; x.lineWidth = .6 + R() * .9;
    x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l * .5 + J(12), Y + Math.sin(a) * l * .5 + J(12), X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke();
  }
  return c;
}

/* ---------- 팝업: 진행률만큼 먹이 오르는 작은 종이 ---------- */
export function sheet(canvas) {
  const W = canvas.width, H = canvas.height, x = canvas.getContext('2d'); seed = 91;
  const paper = hanji(W * 2 - 20, H * 2 - 20, 90), marks = [0, 1, 2].map(() => dab(96)), [ink, y] = make(W, H), dabs = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) dabs.push([W * (.1 + (j % 2 ? 4 - i : i) * .2) + J(7), H * (.09 + j * .118) + J(6), R() * 6.3, i % 3]);
  let real = 0, shown = 0, raf = 0;
  const draw = () => {
    const n = shown * dabs.length;
    x.clearRect(0, 0, W, H); x.drawImage(paper, 0, 0, W, H);
    y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, W, H);
    dabs.forEach(([X, Y, r, v], i) => {
      const f = still() ? +(i < n) : clamp((n - i) * 1.4); if (!f) return;
      const q = W * .2 * (.86 + .14 * f); y.save(); y.translate(X, Y); y.rotate(r); y.globalAlpha = f; y.drawImage(marks[v], -q, -q, 2 * q, 2 * q); y.restore();
    });
    y.globalCompositeOperation = 'destination-out'; y.globalAlpha = 1;                // 새긴 글자와 종이 가장자리에는 먹이 닿지 않는다
    y.fillRect(26, 28, 64, 13); y.fillRect(26, 56, W - 52, 3);
    for (let i = 0; i < 7; i++) { y.fillRect(26, 80 + i * 25, 40 + (i * 29) % 34, 8); y.fillRect(112, 80 + i * 25, 34, 8); y.fillRect(164, 80 + i * 25, 26, 8); }
    for (const r of [[0, 0, W, 12], [0, 0, 12, H], [W - 12, 0, 12, H], [0, H - 24, W, 24]]) y.fillRect(...r);
    x.drawImage(ink, 0, 0);
  };
  const step = () => { raf = 0; shown = Math.min(real, shown + Math.max(.012, (real - shown) * .22)); draw(); if (shown < real) raf = requestAnimationFrame(step); };
  draw();
  return {
    set(p) { real = clamp(p || 0); if (real < shown || still()) { shown = real; draw(); } else if (!raf && shown < real) raf = requestAnimationFrame(step); },
    get shown() { return shown; }, get real() { return real; }
  };
}

/* ---------- 첫 안내: 6초 장면 ---------- */
const H = 900, BW = 1440, STONE = 3400, S = { x: 170, y: 44, w: 1100, h: 812 }, K = { x: 216, y: 86, w: 1008, h: 656 };
const COLS = [262, 350, 532, 770, 1178];
export const END = 9.4;
const AT = { lay: [.12, 1.3], damp: [1.05, 1.75], pad: 1.5, dab: 1.9, mark: 5.7, hide: 6.8, stamp: 7.8, hit: 8.42, lift: 8.66, off: 9.3 };
/** text = { shop, nav:[3], title, head:[5], rows:[[5]…], foot } · 개인정보는 셋째 · 넷째 칸 */
export async function film(canvas, text, font) {
  const all = JSON.stringify(text);
  await Promise.race([Promise.all([500, 600, 650, 750, 800].map(w => document.fonts.load(`${w} 24px ${font}`, all))).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  seed = 7;
  const boxes = [];
  const page = x => {
    const T = (s, X, Y, f) => { x.font = `${f} ${font}`; x.fillText(s, X, Y); return x.measureText(s).width; };
    x.fillStyle = '#000'; x.textBaseline = 'middle';
    let nx = 262 + T(text.shop, 262, 132, '800 32px') + 52;
    text.nav.forEach((s, i) => { nx += T(s, nx, 133, (i === 1 ? 750 : 500) + ' 23px') + 26; });
    x.fillRect(262, 168, 916, 3); T(text.title, 262, 226, '800 42px');
    text.head.forEach((s, i) => { x.textAlign = i === 4 ? 'right' : 'left'; T(s, COLS[i], 294, '650 21px'); });
    x.fillRect(262, 318, 916, 2.5);
    text.rows.forEach((r, j) => {
      const Y = 354 + j * 62;
      r.forEach((s, i) => { x.textAlign = i === 4 ? 'right' : 'left'; const w = T(s, COLS[i], Y, '600 24px'); if (i === 2 || i === 3) boxes.push({ x: COLS[i] - 9, y: Y - 21, w: w + 18, h: 41 }); });
      x.fillRect(262, Y + 30, 916, 1.5);
    });
  };
  const [letters, lx] = make(BW, H); page(lx);
  const tint = col => { const [a, b] = make(BW, H); b.drawImage(letters, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(0, 0, BW, H); return a; };

  // 비석과 새긴 글자
  let [stone, x] = make(STONE, H); const ox = (STONE - BW) / 2;
  x.fillStyle = '#625f57'; x.fillRect(0, 0, STONE, H); x.globalCompositeOperation = 'overlay';
  x.globalAlpha = .42; x.drawImage(blot(STONE / 2, H / 2, [[150, 1], [46, .45], [12, .3], [3, .22]]), 0, 0, STONE, H);
  x.globalAlpha = .3; x.drawImage(blot(STONE / 2, H, [[1.6, 1]]), 0, 0, STONE, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  for (let i = 0; i < 260; i++) {
    const X = R() * STONE, Y = R() * H, r = 1 + R() * 3.2;
    x.fillStyle = 'rgba(30,28,24,.5)'; x.beginPath(); x.ellipse(X, Y, r * 1.4, r, R() * 3, 0, 7); x.fill();
    x.fillStyle = 'rgba(190,184,170,.35)'; x.beginPath(); x.ellipse(X + 1, Y + 1.6, r * 1.2, r * .6, 0, 0, 7); x.fill();
  }
  x.drawImage(tint('rgba(176,170,155,.75)'), ox + 1.8, 2); x.drawImage(tint('#34322c'), ox, 0);
  const paper = hanji(S.w, S.h, 620);
  // 젖은 종이가 글자 홈으로 내려앉은 자국
  const [emb, ex] = make(BW, H);
  ex.drawImage(tint('rgba(96,82,56,.5)'), -1.4, -1.6); ex.drawImage(tint('rgba(255,253,246,.9)'), 1.4, 1.6); ex.drawImage(tint('rgb(214,204,182)'), 0, 0);
  // 먹이 닿지 않는 곳: 글자와 가장자리 바깥
  const [mask, mx] = make(BW, H); mx.fillRect(0, 0, BW, H); mx.globalCompositeOperation = 'destination-out'; mx.beginPath();
  const rag = (a, b, f) => { let k = 0; const n = Math.ceil(Math.abs(b - a) / 7.6); for (let i = 0; i <= n; i++) { k = k * .72 + J(4.5); f(lerp(a, b, i / n), k); } };
  rag(K.x, K.x + K.w, (v, k) => mx.lineTo(v, K.y + k)); rag(K.y, K.y + K.h, (v, k) => mx.lineTo(K.x + K.w + k, v));
  rag(K.x + K.w, K.x, (v, k) => mx.lineTo(v, K.y + K.h + k)); rag(K.y + K.h, K.y, (v, k) => mx.lineTo(K.x + k, v)); mx.fill();
  mx.globalCompositeOperation = 'source-over'; lx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5200; i++) { lx.globalAlpha = .25 + R() * .6; lx.fillRect(K.x + R() * K.w, K.y + R() * K.h, 1 + R() * 1.8, 1 + R() * 1.6); }
  mx.drawImage(letters, 0, 0);

  // 두드리는 순서: 지그재그로 훑고, 옅은 곳을 세 번 더
  const marks = [0, 1, 2].map(() => dab(330)), cols = 6, rows = 4, dabs = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j % 2 ? cols - 1 - i : i;
    dabs.push({ x: K.x + (k + .5 + (j % 2 ? .24 : -.24)) * K.w / cols + J(20), y: K.y + (j + .5) * K.h / rows + J(16), r: 200 });
  }
  for (let i = 0; i < 6; i++) dabs.push({ x: K.x + K.w * (.05 + .18 * i) + J(20), y: K.y + K.h * (i % 2 ? .34 : .66) + J(24), r: 235, lite: 1 });
  let at = AT.dab; dabs.forEach((d, i) => { d.t = at; d.a = R() * 6.3; at += i < 1 ? .34 : i < 3 ? .22 : .097 + R() * .03; });
  const [ink, ix] = make(BW, H); let inked = 0;
  const inkTo = t => {
    let n = 0; while (n < dabs.length && dabs[n].t <= t) n++;
    if (n < inked) { ix.clearRect(0, 0, BW, H); inked = 0; }
    if (n === inked) return;
    for (; inked < n; inked++) { const d = dabs[inked]; ix.save(); ix.translate(d.x, d.y); ix.rotate(d.a); ix.globalAlpha = d.lite ? .5 : .94; ix.drawImage(marks[inked % 3], -d.r, -d.r, 2 * d.r, 2 * d.r); ix.restore(); }
    ix.globalCompositeOperation = 'destination-out'; ix.drawImage(mask, 0, 0); ix.globalCompositeOperation = 'source-over';
  };
  const pad = padSprite(), [print, block] = sealSprites();
  const padAt = t => {
    const a = dabs[0], z = dabs[dabs.length - 1]; if (t < AT.pad || t > z.t + .4) return null;
    if (t < a.t) { const u = seg(t, AT.pad, a.t); return { x: lerp(1500, a.x, out(u)), y: lerp(-160, a.y, out(u)), z: 140 * (1 - u * u * u) }; }
    if (t >= z.t) { const u = seg(t, z.t + .04, z.t + .4); return { x: lerp(z.x, 1720, u * u), y: lerp(z.y, z.y + 200, u * u), z: 120 * io(u) }; }
    let i = 0; while (dabs[i + 1].t <= t) i++;
    const p = dabs[i], q = dabs[i + 1], u = seg(t, p.t + .025, q.t);
    return { x: lerp(p.x, q.x, io(u)), y: lerp(p.y, q.y, io(u)), z: Math.sin(Math.PI * u) * Math.min(74, 300 * (q.t - p.t)) };
  };

  const X = canvas.getContext('2d'); let W = BW, sc = 1, t = 0, raf = 0, last = 0;
  const draw = () => {
    X.setTransform(sc, 0, 0, sc, 0, 0); const ox = canvas.dataset.side === 'right' && W > 1600 ? W - 1330 : (W - BW) / 2;                    // 넓은 화면에서는 왼쪽에 글이 들어갈 돌을 남긴다
    X.drawImage(stone, ox - (STONE - BW) / 2, 0); X.translate(ox, 0);
    const p = io(seg(t, ...AT.lay)), h = S.h * p;                                     // 두루마리를 위에서 아래로 편다
    if (p > 0) {
      X.fillStyle = 'rgba(18,16,12,.34)'; X.fillRect(S.x + 7, S.y + 9, S.w, h);
      X.drawImage(paper, 0, 0, S.w + 20, h + 10, S.x - 10, S.y - 10, S.w + 20, h + 10);
      const e = seg(t, ...AT.damp); if (e > 0 && t < AT.mark) { X.globalAlpha = e * .85; X.drawImage(emb, 0, 0); X.globalAlpha = 1; }
      if (p < 1) {
        const r = lerp(62, 20, p), y = S.y + h; X.fillStyle = 'rgba(18,16,12,.36)'; X.fillRect(S.x + 4, y + r - 4, S.w + 14, 16);
        for (const [c, a, b] of [['#a99c80', 0, 1], ['#cbbfa5', .1, .72], ['#e9e1cf', .2, .42], ['#f6f0e2', .28, .16], ['#8f8267', .88, .12]]) { X.fillStyle = c; X.fillRect(S.x - 7, y - r * .35 + r * a, S.w + 14, r * b); }
      }
    }
    inkTo(t); if (inked) X.drawImage(ink, 0, 0);
    boxes.forEach((b, i) => {
      const u = io(seg(t, AT.mark + i * .06, AT.mark + .32 + i * .06)), c = seg(t, AT.hide + i * .055, AT.hide + .26 + i * .055); if (u <= 0) return;
      if (c < 1) {
        const L = 2 * (b.w + b.h); X.lineJoin = 'round'; X.strokeStyle = '#d2482f'; X.setLineDash([L * u * 1.02, L]);
        for (const [w, a, o] of [[3.6, 1, 0], [1.6, .55, 1.6]]) { X.lineWidth = w; X.globalAlpha = a; X.beginPath(); X.moveTo(b.x - o, b.y + o * .4); X.lineTo(b.x + b.w + 1, b.y - o + (i % 3) - 1); X.lineTo(b.x + b.w + o, b.y + b.h); X.lineTo(b.x + (i % 2), b.y + b.h + o); X.closePath(); X.stroke(); }
        X.setLineDash([]); X.globalAlpha = 1;
      }
      if (c > 0) sweep(X, b.x - 5, b.y - 5, b.w + 10, b.h + 10, c, i, '#0d0c0a');
    });
    const sx = S.x + S.w - 134, sy = S.y + S.h - 102;
    if (t >= AT.hit) {
      X.globalAlpha = .95; X.drawImage(print, sx, sy, 86, 86); X.globalAlpha = seg(t, AT.hit, AT.hit + .12) * .92;
      X.fillStyle = '#2a2823'; X.font = `500 21px ${font}`; X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(text.foot, sx - 20, sy + 45); X.textAlign = 'left'; X.globalAlpha = 1;
    }
    const d = padAt(t);
    if (d) {
      const k = 1 + d.z * .0016, q = d.z < 3 ? 1.035 : 1;
      X.fillStyle = `rgba(14,12,9,${lerp(.42, .16, clamp(d.z / 140))})`; X.beginPath(); X.ellipse(d.x + 9 + d.z * .55, d.y + 12 + d.z * .75, 102 * k, 99 * k, 0, 0, 7); X.fill();
      X.drawImage(pad, d.x - 160 * k * q, d.y - 180 * k / q, 340 * k * q, 340 * k / q);
    }
    if (t > AT.stamp && t < AT.off) {
      const a = seg(t, AT.stamp, AT.hit), b = seg(t, AT.lift, AT.off), down = t < AT.hit, z = down ? 190 * (1 - a * a * a) : 210 * b * b, m = down ? lerp(230, 0, out(a)) : lerp(0, 260, b * b * b), k = .74 * (1 + z * .0016);
      X.fillStyle = `rgba(14,12,9,${lerp(.5, .14, clamp(z / 160))})`; X.fillRect(sx + m + 6 + z * .5, sy + 8 + z * .55, 90, 88);
      X.drawImage(block, sx + 43 + m - 80 * k, sy + 43 - z * .25 - 156 * k, 240 * k, 240 * k);
    }
  };
  const fit = () => {
    const r = canvas.getBoundingClientRect(); if (!r.height) return;
    sc = clamp(r.height * Math.min(2, devicePixelRatio || 1) / H, .3, 1.25); W = Math.min(STONE, H * r.width / r.height);
    canvas.width = Math.round(W * sc); canvas.height = Math.round(H * sc); draw();
  };
  const tick = n => { t = Math.min(END, t + Math.min(50, n - last) / 1000); last = n; draw(); raf = t < END ? requestAnimationFrame(tick) : 0; };
  new ResizeObserver(fit).observe(canvas);
  return {
    play() { cancelAnimationFrame(raf); if (still()) { t = END; raf = 0; draw(); return; } t = 0; last = performance.now(); raf = requestAnimationFrame(tick); },
    show(v) { cancelAnimationFrame(raf); raf = 0; t = clamp(v, 0, END); draw(); },
    get t() { return t; }, get playing() { return !!raf; }
  };
}
/** 붓이 지나간 자리: 앞쪽 끝만 갈라지고, 다 지나가면 빈틈없이 덮는다 */
export function sweep(x, X, Y, w, h, p, i, color) {
  const k = 9; x.fillStyle = color;
  if (p >= 1) { x.fillRect(X, Y, w, h); }
  for (let j = 0; j < k; j++) { const lag = ((j * 37 + i * 11) % 10) / 10 * .24; x.fillRect(X - (j * 7 + i) % 3, Y + j * h / k, w * clamp(p * 1.24 - lag) + (j * 5 + i) % 4 * p, h / k + 1.6); }
}
function padSprite() {
  const [c, x] = make(340, 340), cs = Math.cos, sn = Math.sin, ring = (f, s) => { x.beginPath(); for (let a = 0; a < 6.28; a += s) x.lineTo(...f(a)); x.closePath(); }; x.translate(160, 180);
  ring(a => [cs(a) * (104 + sn(a * 7) * 2.5 + J(1)), sn(a) * (101 + cs(a * 5) * 2.5)], .13); x.fillStyle = '#2b2925'; x.fill(); x.save(); x.clip();
  x.fillStyle = '#4b473e'; x.beginPath(); x.ellipse(-5, -6, 93, 90, 0, 0, 7); x.fill();
  ring(a => [-7 + cs(a) * (82 + sn(a * 11) * 5), -9 + sn(a) * (79 + cs(a * 9) * 5)], .1); x.fillStyle = '#b9ae98'; x.fill();
  x.save(); x.clip(); x.fillStyle = '#8e846f'; x.beginPath(); x.ellipse(-46, -52, 128, 124, 0, 0, 7); x.rect(140, -140, -300, 300); x.fill('evenodd'); x.restore();
  x.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = i * .2856 + J(.07), q = 66 + R() * 26; x.strokeStyle = i % 2 ? 'rgba(70,62,46,.55)' : 'rgba(232,224,206,.6)'; x.lineWidth = 2.2 + R() * 2.6;
    x.beginPath(); x.moveTo(18 + cs(a) * 15, -20 + sn(a) * 15); x.quadraticCurveTo(6 + cs(a + .16) * 42, -12 + sn(a + .16) * 42, -5 + cs(a + .05) * q, -7 + sn(a + .05) * q); x.stroke();
  }
  x.restore();
  // 묶은 목과 끈
  x.fillStyle = 'rgba(40,34,24,.45)'; x.beginPath(); x.ellipse(27, -15, 30, 27, 0, 0, 7); x.fill();
  x.fillStyle = '#a3977f'; x.beginPath(); x.moveTo(-2, -32); x.bezierCurveTo(10, -54, 30, -84, 50, -112); for (const q of [[66, -104], [78, -114], [92, -94], [110, -90]]) x.lineTo(...q); x.bezierCurveTo(88, -62, 62, -30, 42, -6); x.bezierCurveTo(26, 4, -2, -8, -2, -32); x.fill();
  x.fillStyle = '#cfc5af'; x.beginPath(); x.moveTo(2, -34); x.bezierCurveTo(14, -56, 32, -82, 50, -112); x.lineTo(64, -104); x.bezierCurveTo(48, -78, 30, -52, 16, -24); x.fill();
  x.strokeStyle = 'rgba(74,64,46,.6)'; x.lineWidth = 2; for (const [a, b, d, e] of [[24, -22, 76, -108], [34, -14, 94, -92]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + d) / 2 - 6, (b + e) / 2 - 4, d, e); x.stroke(); }
  x.strokeStyle = '#5a4630'; x.lineWidth = 6; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(4 + i * 5, -44 - i * 7); x.quadraticCurveTo(30 + i * 5, -38 - i * 7, 46 + i * 5, -14 - i * 7); x.stroke(); }
  return c;
}
function sealSprites() {
  const [p, x] = make(200, 200); x.scale(2, 2); x.fillStyle = '#b23a26'; x.beginPath(); x.roundRect(1, 1, 98, 98, 9); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.lineWidth = 3.6; x.strokeRect(9.5, 9.5, 81, 81); x.fill(new Path2D(SEAL));
  for (let i = 0; i < 340; i++) { x.globalAlpha = R() * .6; x.fillRect(R() * 100, R() * 100, .6 + R() * 1.3, .6 + R()); }                                // 인주가 덜 묻은 자리
  x.globalAlpha = .9; for (let i = 0; i < 26; i++) { const e = R() * 4 | 0, v = R() * 100; x.beginPath(); x.arc(e < 2 ? v : e === 2 ? 0 : 100, e === 0 ? 0 : e === 1 ? 100 : v, .8 + R() * 2, 0, 7); x.fill(); }
  const [b, y] = make(240, 240), face = (col, ...q) => { y.fillStyle = col; y.beginPath(); for (const v of q) y.lineTo(...v); y.fill(); };
  face('#6e6350', [20, 96], [70, 46], [70, 166], [20, 216]); face('#887b64', [20, 216], [70, 166], [190, 166], [140, 216]); face('#b5a78c', [70, 46], [190, 46], [190, 166], [70, 166]); face('#c9bc9f', [70, 46], [190, 46], [182, 54], [78, 54], [78, 158], [70, 166]);
  y.strokeStyle = 'rgba(90,76,54,.4)'; y.lineWidth = 2; for (const [a, c, d, e, f, g] of [[86, 150, 120, 96, 176, 82], [92, 70, 130, 84, 184, 132]]) { y.beginPath(); y.moveTo(a, c); y.quadraticCurveTo(d, e, f, g); y.stroke(); }
  return [p, b];
}
