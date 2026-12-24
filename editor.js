import { get, put, OUTBOX } from './db.js';
import { getSettings, setSettings, countPII, tally, asked } from './settings.js';
import { keepCovered } from './keep.js';
import { STORE } from './links.js';
import { buildPdf } from './pdf.js';
import { PROFILES, LABEL_H, plan, cuts, findBreak, drawLabel, contextText, elementText, bareEl, maskText, inUrl, fmtNum, when } from './claude.js';
import { attachTo, claudeTabs, chatListInPage } from './attach.js';
import { ownDownload, inboxNow, CAP_SPLIT, CAP_OLD, DL_SPLIT } from './inbox.js';
import { t as T, loadLang, applyDom } from './i18n.js';
import { still, sweep } from './rubbing.js';
await loadLang(); applyDom();

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = $('#base'), bctx = base.getContext('2d');
const ov = $('#ov'), octx = ov.getContext('2d');
const stage = $('#stage'), wrap = $('#wrap'), textInput = $('#textInput');
const FONT = '"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif';

/* ---------- 아이콘 ---------- */
const I = {
  pan: '<path d="M12 3v18M3 12h18"/><path d="M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>',
  crop: '<path d="M6 2.5v13.5a2 2 0 0 0 2 2h13.5"/><path d="M2.5 6H16a2 2 0 0 1 2 2v13.5"/>',
  pen: '<path d="M4 20l1.2-4.4L15.5 5.3a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.4 18.8z"/><path d="M13.6 7.2l3.2 3.2"/>',
  marker: '<path d="M8.5 14.5 4 20h6.5l1.8-2.2"/><path d="M9 15l-1.6-1.6a1 1 0 0 1 0-1.4l7.8-7.8a1.5 1.5 0 0 1 2.1 0l1.5 1.5a1.5 1.5 0 0 1 0 2.1l-7.8 7.8a1 1 0 0 1-1.4 0z"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="2"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>',
  arrow: '<path d="M5 19 19 5"/><path d="M10 5h9v9"/>',
  line: '<path d="M5 19 19 5"/>',
  text: '<path d="M5 6.5V4.5h14v2"/><path d="M12 4.5v15"/><path d="M9 19.5h6"/>',
  step: '<circle cx="12" cy="12" r="8.5"/><path d="M11 9.2l1.7-1.2v8"/>',
  mosaic: '<rect x="4" y="4" width="16" height="16" rx="2"/><path fill="currentColor" stroke="none" d="M4 4h5.3v5.3H4zM14.7 4H20v5.3h-5.3zM9.3 9.3h5.4v5.4H9.3zM4 14.7h5.3V20H4zM14.7 14.7H20V20h-5.3z"/>',
  redact: '<rect x="3" y="8" width="18" height="8" rx="2" fill="currentColor"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M12 5v14M5 12h14"/>'
};
const svg = p => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TOOLS = [
  ['pan', '옮기기', 'V'], ['crop', '자르기', 'C'], null,
  ['pen', '펜', 'P'], ['marker', '형광펜', 'H'], ['rect', '사각형', 'R'], ['ellipse', '원', 'O'], ['arrow', '화살표', 'A'], ['line', '선', 'L'], ['text', '글자', 'T'], ['step', '번호', 'N'], null,
  ['mosaic', '모자이크', 'M'], ['redact', '가리기', 'B']
];
const COLORS = ['#D23A2A', '#F2B01E', '#2E8B57', '#2D6CDF', '#1C1B19', '#FFFFFF'];
const SIZES = [[2, '가늘게'], [4, '보통'], [8, '굵게']];

let rec, settings, parts = [], cur = 0, k = 1, meTab = null;
let tool = 'pan', color = COLORS[0], size = 4, zoom = 'fit';
let integ = false;                               // Claude 연동(설정 › 연동)을 켰는가
let draft = null, pendingCrop = null, cropDrag = null, lastEv = null, pan = null, textAt = null;
const piiOff = new Set();
let held = null;                                 // 내보내기 전에 멈춰 둔 일(가리지 않은 개인정보가 있을 때)
let lastIds = [], folderPath = '', folderFirstId = null;
const exp = { format: 'png', pdfMode: 'a4', scale: 1, stamp: false, smart: true, links: true };

/* ---------- 상태 ---------- */
const part = () => parts[cur];
const state = () => part().states[part().idx];
/* 상태 하나 = { bitmap, objects: 그린 것, pii: 아직 가리지 않은 개인정보, open: 확인하지 못한 자리, cov: 가린 자리(자른 뒤에도 남는다), off: 잘려 나간 만큼 } */
const next = patch => pushState({ ...state(), ...patch });
const hides = o => o.type === 'redact' || o.type === 'mosaic';
function pushState(s) { const p = part(); p.states.length = p.idx + 1; p.states.push(s); p.idx++; syncHist(); changed(); }
function syncHist() { $('#undo').disabled = !parts.length || part().idx === 0; $('#redo').disabled = !parts.length || part().idx >= part().states.length - 1; }
/** done = 저장 · 복사를 마친 알림: 작은 낙관을 찍는다 */
function toast(m, ms = 2600, done = false) { const t = $('#toast'); t.textContent = m; if (done) { const i = document.createElement('i'); i.className = 'stamp'; t.prepend(i); } t.classList.toggle('done', done); t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }

/* ---------- 그리기 ---------- */
const norm = o => ({ x: Math.min(o.x0, o.x1), y: Math.min(o.y0, o.y1), w: Math.abs(o.x1 - o.x0), h: Math.abs(o.y1 - o.y0) });
function drawObj(ctx, o, preview) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = o.color; ctx.fillStyle = o.color; ctx.lineWidth = o.size * k;
  const r = o.x1 === undefined ? null : norm(o);
  switch (o.type) {
    case 'marker':
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.55; ctx.lineWidth = o.size * k * 4; ctx.lineCap = 'butt';
    // fallthrough
    case 'pen':
      ctx.beginPath(); ctx.moveTo(o.pts[0].x, o.pts[0].y);
      if (o.pts.length === 1) ctx.lineTo(o.pts[0].x + 0.1, o.pts[0].y);
      for (let i = 1; i < o.pts.length; i++) ctx.lineTo(o.pts[i].x, o.pts[i].y);
      ctx.stroke(); break;
    case 'rect': ctx.strokeRect(r.x, r.y, r.w, r.h); break;
    case 'ellipse': ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); ctx.stroke(); break;
    case 'line': ctx.beginPath(); ctx.moveTo(o.x0, o.y0); ctx.lineTo(o.x1, o.y1); ctx.stroke(); break;
    case 'arrow': {
      const a = Math.atan2(o.y1 - o.y0, o.x1 - o.x0), len = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
      const head = Math.min(len, Math.max(12 * k, o.size * k * 4));
      const bx = o.x1 - Math.cos(a) * head * 0.8, by = o.y1 - Math.sin(a) * head * 0.8;
      ctx.beginPath(); ctx.moveTo(o.x0, o.y0); ctx.lineTo(bx, by); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o.x1, o.y1);
      ctx.lineTo(o.x1 - Math.cos(a - 0.42) * head, o.y1 - Math.sin(a - 0.42) * head);
      ctx.lineTo(o.x1 - Math.cos(a + 0.42) * head, o.y1 - Math.sin(a + 0.42) * head);
      ctx.closePath(); ctx.fill(); break;
    }
    case 'text':
      ctx.font = `600 ${o.fs}px ${FONT}`; ctx.textBaseline = 'top';
      o.text.split('\n').forEach((ln, i) => ctx.fillText(ln, o.x, o.y + i * o.fs * 1.25 + o.fs * 0.12));
      break;
    case 'step': {
      const rad = (11 + o.size * 1.6) * k;
      ctx.beginPath(); ctx.arc(o.x, o.y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(1.5, 2 * k); ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = ['#FFFFFF', '#FFC42E'].includes(o.color.toUpperCase()) ? '#101828' : '#fff';
      ctx.font = `700 ${rad * 1.15}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(o.n), o.x, o.y + rad * 0.06); break;
    }
    case 'redact': ctx.fillStyle = '#111418'; ctx.fillRect(r.x, r.y, r.w, r.h); break;
    case 'mosaic': {
      if (preview) { ctx.setLineDash([6 * k, 4 * k]); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#101828'; ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeRect(r.x, r.y, r.w, r.h); break; }
      const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
      if (w < 2 || h < 2) break;
      const block = Math.max(6, Math.round((6 + o.size * 1.5) * k));
      const tw = Math.max(1, Math.round(w / block)), th = Math.max(1, Math.round(h / block));
      const t = document.createElement('canvas'); t.width = tw; t.height = th;
      const tc = t.getContext('2d'); tc.imageSmoothingEnabled = true;
      tc.drawImage(ctx.canvas, x, y, w, h, 0, 0, tw, th);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(t, 0, 0, tw, th, x, y, w, h); break;
    }
  }
  ctx.restore();
}
function renderTo(ctx, s) {
  const c = ctx.canvas;
  if (c.width !== s.bitmap.width || c.height !== s.bitmap.height) { c.width = s.bitmap.width; c.height = s.bitmap.height; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(s.bitmap, 0, 0);
  for (const o of s.objects) drawObj(ctx, o);
}
function renderBase() { renderTo(bctx, state()); applyZoom(); syncHist(); renderAlerts(); }

/* ---------- 확대 · 미리보기 레이어 ---------- */
function zoomValue() { const cssW = base.width / k; return zoom === 'fit' ? Math.min(1, (stage.clientWidth - 56) / cssW) : zoom; }
function applyZoom() {
  const z = zoomValue();
  base.style.width = (base.width / k * z) + 'px';
  base.style.height = (base.height / k * z) + 'px';
  $('#zoomv').textContent = zoom === 'fit' ? T('맞춤 {p}%', { p: Math.round(z * 100) }) : Math.round(z * 100) + '%';
  drawOverlay();
}
function setZoom(z) { zoom = z === 'fit' ? 'fit' : Math.min(4, Math.max(0.1, z)); applyZoom(); }
function sizeOverlay() {
  const d = devicePixelRatio || 1, w = stage.clientWidth, h = stage.clientHeight;
  ov.style.width = w + 'px'; ov.style.height = h + 'px';
  if (ov.width !== Math.round(w * d) || ov.height !== Math.round(h * d)) { ov.width = Math.round(w * d); ov.height = Math.round(h * d); }
}
function drawOverlay() {
  sizeOverlay();
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height);
  if (!parts.length) return;
  const pii = piiPending(), cutsHere = showCuts() ? tileSet.tiles.map((t, i) => ({ t, i })).filter(({ t, i }) => i > 0 && t.part === cur) : [];
  if (ink && (ink.s !== state() || performance.now() - ink.t0 > ink.ms)) ink = null;       // 그사이 되돌리거나 고쳤으면 움직임을 버린다
  const open = state().open;
  if (!draft && !pendingCrop && !pii.length && !open.length && !cutsHere.length && !ink) return;
  const br = base.getBoundingClientRect(), or = ov.getBoundingClientRect(), d = devicePixelRatio || 1, z = br.width / base.width;
  octx.setTransform(z * d, 0, 0, z * d, (br.left - or.left) * d, (br.top - or.top) * d);
  if (cutsHere.length && !pendingCrop) {                 // Claude에 보낼 때 나뉘는 자리
    octx.save();
    for (const { t, i } of cutsHere) {
      octx.setLineDash([8 / z, 5 / z]); octx.lineWidth = 1.5 / z; octx.strokeStyle = '#b8402c';
      octx.beginPath(); octx.moveTo(0, t.y0); octx.lineTo(base.width, t.y0); octx.stroke();
      octx.setLineDash([]);
      const label = T('{n}번째 장', { n: i + 1 }), fs = 12 / z;
      octx.font = `700 ${fs}px ${FONT}`;
      const tw = octx.measureText(label).width + 14 / z, th = 20 / z;
      octx.fillStyle = '#b8402c'; roundRect(octx, 8 / z, t.y0 - th / 2, tw, th, 2 / z); octx.fill();
      octx.fillStyle = '#fff'; octx.textBaseline = 'middle'; octx.fillText(label, 8 / z + 7 / z, t.y0 + 0.5 / z);
    }
    octx.restore();
  }
  if (open.length && !pendingCrop) {                     // 확인하지 못한 자리: 점선과 꼬리표
    octx.save();
    const fs = 11.5 / z, label = T('확인 못 함'); octx.font = `600 ${fs}px ${FONT}`; octx.textBaseline = 'middle';
    const tw = octx.measureText(label).width + 14 / z, th = 20 / z;
    for (const r of open) {
      octx.strokeStyle = '#a87a1e'; octx.lineWidth = 2 / z; octx.setLineDash([6 / z, 4 / z]); octx.strokeRect(r.x, r.y, r.w, r.h); octx.setLineDash([]);
      if (r.c) continue;
      const x = Math.max(0, r.x + r.w - tw), y = r.y >= th ? r.y - th : r.y;   // 꼬리표는 상자 위에. 자리가 없으면 상자 속에
      octx.fillStyle = '#7a4f05'; octx.fillRect(x, y, tw, th); octx.fillStyle = '#fff'; octx.fillText(label, x + 7 / z, y + th / 2 + 0.5 / z);
    }
    octx.restore();
  }
  if (pii.length && !pendingCrop) {
    octx.save();
    for (const r of pii) outline(r, z, ink && ink.at.has(r) ? inkAt(r, 240) : 1);
    octx.restore();
  }
  if (ink && ink.old) {                                  // 그림은 이미 가려졌다. 화면에서만 가리기 전 모습 위로 먹이 지나간다
    octx.save();
    ink.old.forEach(({ r, c }, i) => {
      const p = inkAt(r, 200); if (p >= 1) return;
      octx.drawImage(c, r.x, r.y, r.w, r.h); outline(r, z, 1); sweep(octx, r.x, r.y, r.w, r.h, p, i, '#111418');
    });
    octx.restore();
  }
  if (pendingCrop) drawCropFrame(z);
  else if (draft) drawObj(octx, draft, true);
}
/** 인주로 두른 테두리. p = 어디까지 그었는가(0–1) */
function outline(r, z, p) {
  const L = 2 * (r.w + r.h), q = p * p * (3 - 2 * p);
  octx.fillStyle = `rgba(184,64,44,${.12 * p})`; octx.fillRect(r.x, r.y, r.w, r.h);
  if (!q) return;
  octx.strokeStyle = '#b8402c'; octx.lineWidth = 1.5 / z; octx.lineJoin = 'round'; octx.setLineDash(p < 1 ? [L * q, L] : []);
  octx.beginPath(); octx.rect(r.x, r.y, r.w, r.h); octx.stroke();
}
/* ---------- 움직임 ----------
 * ink = { s: 이 움직임이 속한 상태, t0, ms, at: 상자 → 늦게 시작하는 만큼(ms), old: 가리기 전 조각(가릴 때만) }
 * 몇 곳이든 모두 0.5초 안에 끝난다. 그림 · 저장 · 복사는 움직임을 기다리지 않는다 */
let ink = null;
const inkAt = (r, ms) => Math.min(1, Math.max(0, (performance.now() - ink.t0 - ink.at.get(r)) / ms));
function inkStart(list, old) {
  if (still() || document.hidden || !list.length) return;
  const by = [...list].sort((a, b) => a.y - b.y || a.x - b.x);
  ink = { s: state(), t0: performance.now(), ms: 480, at: new Map(by.map((r, i) => [r, i / by.length * 220])), old };
  const tick = () => { if (!ink) return; drawOverlay(); requestAnimationFrame(tick); };
  tick();
}
/** 지금 화면에 보이는 곳의 가리기 전 조각 */
function peel(list) {
  const b = base.getBoundingClientRect(), v = stage.getBoundingClientRect(), z = b.height / base.height;
  return list.filter(r => b.top + (r.y + r.h) * z > v.top && b.top + r.y * z < v.bottom && r.w >= 1 && r.h >= 1).slice(0, 160).map(r => {
    const c = document.createElement('canvas'); c.width = Math.ceil(r.w); c.height = Math.ceil(r.h);
    c.getContext('2d').drawImage(base, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    return { r, c };
  });
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
/** 갤러리·PPT식 자르기 틀: 바깥은 어둡게, 3등분 안내선, 모서리·변 손잡이 */
function drawCropFrame(z) {
  const c = pendingCrop, u = 1 / z, L = 22 * u, T = 4 * u, S = 30 * u;
  octx.save();
  octx.fillStyle = 'rgba(20,19,17,.55)';
  octx.beginPath(); octx.rect(0, 0, base.width, base.height); octx.rect(c.x, c.y, c.w, c.h); octx.fill('evenodd');
  octx.strokeStyle = 'rgba(255,255,255,.5)'; octx.lineWidth = u;
  octx.beginPath();
  for (let i = 1; i < 3; i++) { octx.moveTo(c.x + c.w * i / 3, c.y); octx.lineTo(c.x + c.w * i / 3, c.y + c.h); octx.moveTo(c.x, c.y + c.h * i / 3); octx.lineTo(c.x + c.w, c.y + c.h * i / 3); }
  octx.stroke();
  octx.shadowColor = 'rgba(0,0,0,.55)'; octx.shadowBlur = 4;
  octx.strokeStyle = '#fff'; octx.lineWidth = 1.5 * u; octx.strokeRect(c.x, c.y, c.w, c.h);
  octx.fillStyle = '#fff';
  for (const [cx, cy, dx, dy] of [[c.x, c.y, 1, 1], [c.x + c.w, c.y, -1, 1], [c.x, c.y + c.h, 1, -1], [c.x + c.w, c.y + c.h, -1, -1]]) {
    const l = Math.min(L, c.w / 2, c.h / 2);
    octx.fillRect(Math.min(cx, cx + dx * l), cy - T / 2, l, T);
    octx.fillRect(cx - T / 2, Math.min(cy, cy + dy * l), T, l);
  }
  if (c.w > 3 * L) { octx.fillRect(c.x + c.w / 2 - S / 2, c.y - T / 2, S, T); octx.fillRect(c.x + c.w / 2 - S / 2, c.y + c.h - T / 2, S, T); }
  if (c.h > 3 * L) { octx.fillRect(c.x - T / 2, c.y + c.h / 2 - S / 2, T, S); octx.fillRect(c.x + c.w - T / 2, c.y + c.h / 2 - S / 2, T, S); }
  octx.restore();
}

/* ---------- 포인터 ---------- */
function toImg(e) {
  const r = base.getBoundingClientRect();
  return { x: Math.max(0, Math.min(base.width, (e.clientX - r.left) * base.width / r.width)), y: Math.max(0, Math.min(base.height, (e.clientY - r.top) * base.height / r.height)) };
}
function commit(o) { const s = state(); next({ objects: [...s.objects, o], ...(hides(o) ? { cov: [...s.cov, norm(o)] } : {}) }); drawObj(bctx, o); drawOverlay(); }
const CURSORS = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', move: 'move', new: 'crosshair' };
function hitCrop(p) {
  const c = pendingCrop; if (!c) return 'new';
  const t = 14 / (base.getBoundingClientRect().width / base.width);
  if (p.x < c.x - t || p.x > c.x + c.w + t || p.y < c.y - t || p.y > c.y + c.h + t) return 'new';
  const m = (Math.abs(p.y - c.y) <= t ? 'n' : Math.abs(p.y - c.y - c.h) <= t ? 's' : '') + (Math.abs(p.x - c.x) <= t ? 'w' : Math.abs(p.x - c.x - c.w) <= t ? 'e' : '');
  return m || 'move';
}
function dragCrop(p) {
  const d = cropDrag, o = d.orig, MIN = 12;
  let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
  if (d.mode === 'move') {
    const dx = Math.max(-o.x, Math.min(base.width - o.x - o.w, p.x - d.p.x)), dy = Math.max(-o.y, Math.min(base.height - o.y - o.h, p.y - d.p.y));
    x0 += dx; x1 += dx; y0 += dy; y1 += dy;
  } else if (d.mode === 'new') { x0 = Math.min(d.p.x, p.x); x1 = Math.max(d.p.x, p.x); y0 = Math.min(d.p.y, p.y); y1 = Math.max(d.p.y, p.y); }
  else {
    if (d.mode.includes('w')) x0 = Math.min(p.x, x1 - MIN); if (d.mode.includes('e')) x1 = Math.max(p.x, x0 + MIN);
    if (d.mode.includes('n')) y0 = Math.min(p.y, y1 - MIN); if (d.mode.includes('s')) y1 = Math.max(p.y, y0 + MIN);
  }
  pendingCrop = { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
  cropLabel(); drawOverlay();
}
function cropLoop() {                       // 끌다가 화면 끝에 닿으면 자동으로 스크롤
  if (!cropDrag) return;
  const r = stage.getBoundingClientRect(), e = lastEv;
  const dy = e.clientY > r.bottom - 40 ? 18 : e.clientY < r.top + 40 ? -18 : 0;
  if (dy) { stage.scrollTop += dy; dragCrop(toImg(e)); }
  requestAnimationFrame(cropLoop);
}
wrap.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target === textInput || !parts.length) return;
  if (textAt) { commitText(); return; }
  const p = toImg(e);
  if (tool === 'crop') { e.preventDefault(); if (!pendingCrop) startCrop(); cropDrag = { mode: hitCrop(p), p, orig: { ...pendingCrop } }; lastEv = e; cropLoop(); }
  else if (tool === 'pan') { pan = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; wrap.style.cursor = 'grabbing'; }
  else if (tool === 'text') { e.preventDefault(); openText(p); }
  else if (tool === 'step') commit({ type: 'step', x: p.x, y: p.y, color, size, n: state().objects.filter(o => o.type === 'step').length + 1 });
  else { draft = { type: tool, color, size, x0: p.x, y0: p.y, x1: p.x, y1: p.y, pts: [p] }; if (tool === 'pen' || tool === 'marker') { delete draft.x1; delete draft.y1; } }
  wrap.setPointerCapture(e.pointerId);
});
wrap.addEventListener('pointermove', e => {
  lastEv = e;
  if (cropDrag) { dragCrop(toImg(e)); return; }
  if (tool === 'crop' && pendingCrop) { wrap.style.cursor = CURSORS[hitCrop(toImg(e))]; return; }
  if (pan) { stage.scrollLeft = pan.l - (e.clientX - pan.x); stage.scrollTop = pan.t - (e.clientY - pan.y); return; }
  if (!draft) return;
  const p = toImg(e);
  if (draft.type === 'pen' || draft.type === 'marker') {
    if (draft.type === 'marker' && e.shiftKey) p.y = draft.pts[0].y;
    draft.pts.push(p);
  } else {
    draft.x1 = p.x; draft.y1 = p.y;
    if (e.shiftKey && (draft.type === 'rect' || draft.type === 'ellipse')) {
      const s = Math.max(Math.abs(p.x - draft.x0), Math.abs(p.y - draft.y0));
      draft.x1 = draft.x0 + Math.sign(p.x - draft.x0 || 1) * s; draft.y1 = draft.y0 + Math.sign(p.y - draft.y0 || 1) * s;
    } else if (e.shiftKey && (draft.type === 'line' || draft.type === 'arrow')) {
      if (Math.abs(p.x - draft.x0) > Math.abs(p.y - draft.y0)) draft.y1 = draft.y0; else draft.x1 = draft.x0;
    }
  }
  drawOverlay();
});
const endPointer = () => {
  if (cropDrag) { cropDrag = null; if (pendingCrop.w < 12 || pendingCrop.h < 12) startCrop(); return; }
  if (pan) { pan = null; wrap.style.cursor = 'grab'; return; }
  if (!draft) return;
  const d = draft; draft = null;
  const isPath = d.type === 'pen' || d.type === 'marker';
  const r = isPath ? null : norm(d);
  if (isPath || r.w > 3 || r.h > 3) { if (!isPath) delete d.pts; commit(d); }
  drawOverlay();
};
wrap.addEventListener('pointerup', endPointer);
wrap.addEventListener('pointercancel', endPointer);
stage.addEventListener('scroll', drawOverlay);
addEventListener('resize', applyZoom);

/* ---------- 자르기 ---------- */
function cropLabel() { if (pendingCrop) $('#cropSize').textContent = `${fmtNum(pendingCrop.w / k)} × ${fmtNum(pendingCrop.h / k)}`; }
function startCrop() { pendingCrop = { x: 0, y: 0, w: base.width, h: base.height }; $('#cropbar').hidden = false; cropLabel(); drawOverlay(); }
function cancelCrop() { pendingCrop = null; cropDrag = null; $('#cropbar').hidden = true; drawOverlay(); }
async function applyCrop() {
  if (!pendingCrop) return;
  const r = pendingCrop, s = state();
  if (r.x === 0 && r.y === 0 && r.w === base.width && r.h === base.height) { toast(T('모서리나 변의 손잡이를 끌어서 남길 범위를 정해 주세요')); return; }
  const w = Math.min(r.w, base.width - r.x), h = Math.min(r.h, base.height - r.y);
  const bitmap = await createImageBitmap(base, r.x, r.y, w, h);
  const keep = list => list.map(q => { const x0 = Math.max(q.x, r.x), y0 = Math.max(q.y, r.y), x1 = Math.min(q.x + q.w, r.x + w), y1 = Math.min(q.y + q.h, r.y + h); return x1 - x0 > 2 && y1 - y0 > 2 ? { ...q, x: x0 - r.x, y: y0 - r.y, w: x1 - x0, h: y1 - y0 } : null; }).filter(Boolean);
  const o = s.off || { x: 0, y: 0 };
  next({ bitmap, objects: [], pii: keep(s.pii), open: keep(s.open), cov: keep(s.cov), off: { x: o.x + r.x, y: o.y + r.y } });   // 처음 그림에서 얼마나 잘려 나갔는지(PDF 링크 자리에 쓴다)
  setTool('pan'); renderBase(); stage.scrollTop = 0;
  toast(T('잘랐어요. 되돌리려면 Ctrl+Z'));
}
$('#cropOk').onclick = applyCrop; $('#cropNo').onclick = () => setTool('pan');

/* ---------- 알림: 잘린 캡처 · 개인정보 ---------- */
const PII_NAMES = { phone: '전화번호', email: '이메일', rrn: '주민등록번호', birth: '생년월일', card: '카드번호', account: '계좌번호', passport: '여권번호', license: '운전면허번호', ip: 'IP 주소', password: '비밀번호', secret: '키 · 토큰', name: '이름', address: '주소지', word: '내 단어' };
function piiPending() { return parts.length && state().pii ? state().pii.filter(r => !piiOff.has(r.t)) : []; }
function allPending() { return parts.reduce((n, p) => n + countPII((p.states[p.idx].pii || []).filter(r => !piiOff.has(r.t))), 0); }
async function comeBack() {                          // 편집기 탭과 그 창을 앞으로
  if (!meTab) return;
  await chrome.tabs.update(meTab.id, { active: true }).catch(() => {});
  await chrome.windows.update(meTab.windowId, { focused: true }).catch(() => {});
}
function renderAlerts() {
  if (held && !held.blind && !parts.some(p => (p.states[p.idx].pii || []).length)) held = null;   // 그사이 직접 가렸거나 잘라 냈으면 멈춤을 푼다
  const box = $('#alerts'), keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.t || document.activeElement.id : null;
  box.innerHTML = '';
  if (rec.truncated) {
    const n = document.createElement('div'); n.className = 'note';
    n.textContent = T(rec.modal ? '모달 속이 길어서 화면 {n}장 분량까지만 캡처했어요. 설정 › 고급에서 늘릴 수 있어요.' : '페이지가 길어서 화면 {n}장 분량까지만 캡처했어요. 설정 › 고급에서 늘릴 수 있어요.', { n: settings.maxScreens });
    box.appendChild(n);
  }
  if (after) box.append(afterBox());
  const all = parts.length ? state().pii : [];
  if (all.length) {
    const counts = {}; for (const ty of new Set(all.map(r => r.t))) counts[ty] = countPII(all.filter(r => r.t === ty));
    const a = document.createElement('div'); a.className = 'alert';
    const head = document.createElement('div'); head.className = 'alert-head';
    const b = document.createElement('b'); b.textContent = T('개인정보로 보이는 글자 {n}곳', { n: countPII(all) });
    head.append(b);
    if (!held) {                                     // 멈춰 둔 일이 있으면 아래에서 가리면서 이어 하므로 단추를 하나만 둔다
      const go = document.createElement('button'); go.className = 'btn sm primary'; go.textContent = T('모두 가리기'); go.id = 'piiRedact';
      go.onclick = () => redactAll('redact', true);
      head.append(go);
    }
    const chips = document.createElement('div'); chips.className = 'pchips';
    for (const ty of Object.keys(counts)) {
      const c = document.createElement('button'); c.className = 'pchip' + (piiOff.has(ty) ? ' off' : '');
      c.textContent = `${PII_NAMES[ty] ? T(PII_NAMES[ty]) : ty} ${counts[ty]}`; c.setAttribute('aria-pressed', String(!piiOff.has(ty)));
      c.title = piiOff.has(ty) ? T('누르면 다시 가릴 대상에 넣어요') : T('누르면 가릴 대상에서 빼요');
      c.dataset.t = ty; c.onclick = () => { piiOff.has(ty) ? piiOff.delete(ty) : piiOff.add(ty); renderAlerts(); drawOverlay(); };
      chips.appendChild(c);
    }
    const sub = document.createElement('p'); sub.className = 'alert-sub';
    sub.textContent = T('그림에 붉은 선으로 표시했어요.');
    a.append(head, chips);
    if (held) a.append(...askRow()); else a.append(sub, tell('wrong', 'missed'));
    if (held) a.classList.add('held');
    box.appendChild(a);
  } else if (held) {                                 // 찾지 못해서(확인 실패) 멈췄다
    const a = document.createElement('div'); a.className = 'alert held';
    const b = document.createElement('b'); b.textContent = T('개인정보가 있는지 확인하지 못했어요'); b.style.color = 'var(--ink)';
    a.append(b, ...askRow());
    box.appendChild(a);
  } else if (rec.scan === 'fail') quiet(T('이 화면에서는 개인정보를 확인하지 못했어요. 내보내기 전에 직접 살펴봐 주세요.'), true);
  else if (!after && settings.detectPII && !allPending() && (rec.scan === 'ok' || rec.scan === 'part')) {
    quiet(T((rec.pii || []).length || rec.covered ? '개인정보로 보이는 글자가 남아 있지 않아요.' : '개인정보로 보이는 글자를 찾지 못했어요.') + (rec.open ? '' : ' ' + T('이미지 속 글자는 직접 확인해 주세요.')));   // 예전 판의 캡처는 이미지가 있었는지 모른다
    const p = tell('missed'); p.classList.add('bare'); box.append(p);
  }
  if (rec.scan === 'part') quiet(T('글자가 아주 많은 페이지라 일부만 확인했어요. 내보내기 전에 직접 살펴봐 주세요.'), true);
  const open = parts.length ? state().open : [];
  if (open.length) box.append(openBox(open));
  function quiet(m, warn) { const n = document.createElement('p'); n.className = warn ? 'note' : 'quiet'; n.textContent = m; box.appendChild(n); }
  if (keep) { const el = box.querySelector(`[data-t="${keep}"]`) || document.getElementById(keep); if (el) el.focus(); }
  renderSendButtons();
}
/** 의견 쓰기로 가는 말: wrong = 잘못 찾았어요 · missed = 놓쳤어요 */
function tell(...whats) {
  const p = document.createElement('p'); p.className = 'tell';
  for (const w of whats) { const b = document.createElement('button'); b.className = 'link'; b.id = 'tell-' + w; b.textContent = w === 'wrong' ? T('잘못 찾았어요') : T('놓쳤어요'); b.onclick = () => feedback(w); p.append(b); }
  return p;
}
const feedback = what => { quietReturn(); chrome.tabs.create({ url: chrome.runtime.getURL('feedback.html' + (what ? '?what=' + what : '')) }); };
/** 탁본이 글자를 읽을 수 없는 자리. 알리기만 하고 내보내기를 멈추지는 않는다 */
function openBox(open) {
  const n = k => open.filter(q => q.k === k && !q.c).length || (open.some(q => q.k === k) ? 1 : 0), f = n('frame'), i = n('image');
  const a = document.createElement('div'); a.className = 'unread';
  const head = document.createElement('div'); head.className = 'alert-head';
  const b = document.createElement('b'); b.textContent = T('확인하지 못한 곳 {n}곳', { n: f + i });
  const go = document.createElement('button'); go.className = 'btn sm'; go.id = 'openHide'; go.textContent = T('이곳도 가리기'); go.onclick = hideOpen;
  const p = document.createElement('p'); p.className = 'alert-sub';
  p.append([f && T('삽입 화면 {n}', { n: f }), i && T('큰 이미지 {n}', { n: i })].filter(Boolean).join(' · '), document.createElement('br'), T('탁본이 글자를 읽을 수 없는 자리예요. 점선으로 표시한 곳은 직접 살펴봐 주세요.'));
  head.append(b, go); a.append(head, p); return a;
}
function hideOpen() {
  const was = cur; let n = 0;
  for (const i of [...parts.keys()].filter(i => i !== was).concat(was)) {
    if (i !== cur) selectPart(i);
    const s = state(), list = s.open; if (!list.length) continue;
    const old = i === was && !still() && !document.hidden ? peel(list) : null;
    next({ objects: [...s.objects, ...list.map(boxOf)], open: [], cov: [...s.cov, ...list] });
    renderBase(); if (old) inkStart(old.map(q => q.r), old);
    n += list.filter(q => !q.c).length;
  }
  if (n) toast(T('{n}곳을 가렸어요. 되돌리려면 Ctrl+Z', { n }));
}
/* ---------- 내보낸 뒤 ----------
 * 가려서 내보냈으면 도록에 원본이 남아 있다고 알리고, 그 자리에서 지울 수 있게 한다(설정에서 켰으면 저절로 지운다) */
let after = null;                                 // { how, n, gone }
const AFTER = { save: '{n}곳을 가리고 저장했어요', copy: '{n}곳을 가리고 복사했어요', send: '{n}곳을 가리고 보냈어요', folder: '{n}곳을 가리고 내보냈어요' };
function afterBox() {
  const a = document.createElement('div'); a.className = 'after'; a.id = 'after';
  const b = document.createElement('b'); b.textContent = T(AFTER[after.how], { n: after.n });
  a.append(b, after.gone ? T('도록에는 가린 그림만 남아 있어요.') : T('도록에는 가리기 전 원본이 남아 있어요. 지우면 되살릴 수 없어요.'));
  if (!after.gone) {
    const row = document.createElement('div'); row.className = 'row2';
    const go = document.createElement('button'); go.className = 'btn sm'; go.id = 'dropOriginal'; go.textContent = T('원본 지우기');
    go.onclick = () => busy(go, T('지우는 중…'), async () => { const now = after; await dropOriginal(); if (now) now.gone = true; after = now; renderAlerts(); });
    row.append(go); a.append(row);
  }
  return a;
}
async function exported(how, list = parts) {
  const n = list.reduce((m, p) => m + countPII(p.states[p.idx].cov), 0);
  after = n ? { how, n } : null;
  if (n && settings.dropOriginal) { const now = after; try { await dropOriginal(); now.gone = true; } catch { } }
  renderAlerts();
  if (await tally() && !document.hidden && !(after && !after.gone) && !allPending()) { await asked(); $('#rate').hidden = false; }
}
/** 도록의 원본을 지금 보이는 그림으로 바꾼다. 편집기의 되돌리기에도 원본을 남기지 않는다 */
async function dropOriginal() {
  if (textAt) commitText();
  const cs = parts.map((_, i) => sourceCanvas(i)), pad = 2 * k, pii = [], open = [], links = [];
  let top = 0;
  parts.forEach((p, i) => {
    const s = p.states[p.idx], c = cs[i];
    for (const q of s.pii) pii.push({ ...q, x: (q.x + pad) / k, y: (q.y + pad + top) / k, w: (q.w - 2 * pad) / k, h: (q.h - 2 * pad) / k });
    for (const q of s.open) open.push({ ...q, x: q.x / k, y: (q.y + top) / k, w: q.w / k, h: q.h / k });
    for (const l of rec.links || []) {
      const x = l.x * k - s.off.x, y = l.y * k - p.top - s.off.y, w = l.w * k, h = l.h * k;
      if (x + w < 1 || y + h < 1 || x > c.width - 1 || y > c.height - 1 || s.cov.some(q => q.x < x + w - 1 && q.x + q.w > x + 1 && q.y < y + h - 1 && q.y + q.h > y + 1)) continue;
      links.push({ ...l, x: x / k, y: (y + top) / k });
    }
    top += c.height;
  });
  const off = parts.map(p => p.states[p.idx].off), cut = parts.length === 1 && off[0], g = rec.range;
  const range = g && cut ? { ...g, x: g.x + off[0].x / k, y: g.y + off[0].y / k, w: cs[0].width / k, h: cs[0].height / k } : off.some(o => o.x || o.y) ? null : g;
  const bitmaps = []; for (const c of cs) bitmaps.push(await createImageBitmap(c));
  rec = await keepCovered(rec, cs, { pii, open, links, range });
  top = 0;
  parts.forEach((p, i) => {
    const s = p.states[p.idx];
    p.states = [{ bitmap: bitmaps[i], objects: [], pii: s.pii, open: s.open, cov: [], off: { x: 0, y: 0 } }]; p.idx = 0; p.top = top; top += bitmaps[i].height;
  });
  ink = null; renderBase();
}
$('#rateGo').onclick = () => { $('#rate').hidden = true; quietReturn(); chrome.tabs.create({ url: STORE + '/reviews' }); };
$('#rateTell').onclick = () => { $('#rate').hidden = true; feedback(); };
$('#rateClose').onclick = () => { $('#rate').hidden = true; };
/* ---------- 내보내기 전 확인 ----------
 * 저장 · 복사 · 보내기는 모두 이 문을 지난다. 가리지 않은 개인정보가 있으면 일을 멈추고 묻는다.
 * 「그대로」를 고르면 같은 그림 · 같은 쪽(내 컴퓨터에 저장 · 복사 / AI에 보내기)에서는 다시 묻지 않는다 */
const passed = new Set();
let blindOk = false;
const mark = (zone, scope) => zone + ':' + parts.map((p, i) => scope === 'cur' && i !== cur ? '' : (p.states[p.idx].pii || []).filter(r => !piiOff.has(r.t)).map(r => [r.t, Math.round(r.x), Math.round(r.y)].join()).join(';')).join('|');
/** job: { zone: 'file'|'ai', scope, go, raw, why, run, auto } — 지나가도 되면 true */
function gate(job) {
  const n = job.scope === 'cur' ? piiPending().length : allPending();
  const blind = !n && job.auto && rec.scan === 'fail' && settings.detectPII && !blindOk;    // 찾지 못한 그림은 저절로 내보내지 않는다(직접 누른 것은 알림만)
  if (!n && !blind) return true;
  if (n && passed.has(mark(job.zone, job.scope))) return true;
  held = { ...job, blind }; after = null;
  if (!piiPending().length && n) selectPart(parts.findIndex(p => (p.states[p.idx].pii || []).some(r => !piiOff.has(r.t))));   // 나눠 담은 다른 부분에 있으면 그 부분을 보인다
  renderAlerts(); drawOverlay();
  comeBack().then(() => { const b = $('#heldGo') || $('#heldRaw'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); } });
  return false;
}
function askRow() {
  const p = document.createElement('p'); p.className = 'alert-sub'; p.textContent = T(held.why);
  const row = document.createElement('div'); row.className = 'alert-go';
  const val = v => T(typeof v === 'function' ? v() : v);
  const raw = document.createElement('button'); raw.id = 'heldRaw'; raw.textContent = val(held.raw); raw.onclick = () => resume(false);
  if (held.blind) { raw.className = 'btn sm'; row.append(raw); return [p, row]; }
  const go = document.createElement('button'); go.className = 'btn sm primary'; go.id = 'heldGo'; go.textContent = val(held.go); go.onclick = () => resume(true);
  raw.className = 'link'; row.append(go, raw);
  return [p, row];
}
function redactAll(kind, say) {                   // 나눠 담은 부분까지 전부 가리기
  const was = cur; let n = 0;
  for (const i of [...parts.keys()].filter(i => i !== was).concat(was)) { if (i !== cur) selectPart(i); n += applyPII(kind, true, i === was); }   // 보던 부분을 맨 나중에: 화면은 그대로 있고 움직임도 여기서만 보인다
  if (say && n) toast(T('{n}곳을 가렸어요. 되돌리려면 Ctrl+Z', { n }));
  return n;
}
async function resume(redact) {
  const job = held; if (!job) return;
  held = null;
  if (redact) redactAll('redact'); else if (job.blind) blindOk = true; else passed.add(mark(job.zone, job.scope));
  renderAlerts();
  await job.run();
}
const JOBS = {
  save: { zone: 'file', go: '가리고 저장', raw: '그대로 저장', why: '저장하기 전에 멈췄어요.' },
  copy: { zone: 'file', scope: 'cur', go: '가리고 복사', raw: '그대로 복사', why: '복사하기 전에 멈췄어요.' },
  tile: { zone: 'ai', go: '가리고 한 장씩 복사', raw: '그대로 복사', why: '복사하기 전에 멈췄어요.' },
  folder: { zone: 'ai', go: '가리고 내보내기', raw: '그대로 내보내기', why: '내보내기 전에 멈췄어요.' },
  app: { zone: 'ai', go: '가리고 Claude 앱으로 보내기', raw: '그대로 보내기', why: '보내기 전에 멈췄어요.' },
  tab: { zone: 'ai', go: '가리고 Claude 탭에 넣기', raw: '그대로 보내기', why: '보내기 전에 멈췄어요.' },
  auto: { zone: 'ai', go: () => !integ ? '가리고 한 장씩 복사' : where() === 'app' ? '가리고 Claude 앱으로 보내기' : '가리고 Claude 탭에 넣기', raw: '그대로 보내기', why: '보내기 전에 멈췄어요.' }
};
async function autoSend() {                        // 캡처한 다음 = AI로
  if (!gate({ ...JOBS.auto, auto: true, run: autoSend })) { switchTab('ai'); return; }
  await ensureTiles();
  if (!integ) { await comeBack(); switchTab('ai'); await copyTile(0, 6); return; }   // 연동 없이: 첫 장을 복사해 두고 한 장씩 붙이게
  if (where() === 'app') {                         // Claude 앱: 탁본 폴더에 넣어 두고 편집기에서 알린다
    await comeBack(); switchTab('ai');
    await sendApp();
    return;
  }
  if (await sendTab()) return;                     // 브라우저: 고른 채팅(열린 탭이 없으면 새 채팅)에 넣는다
  await comeBack(); await sleep(250);
  switchTab('ai');
  await copyTile(0, 6);
}
const boxOf = r => ({ type: 'redact', color: '#000000', size: 6, x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h });
function applyPII(kind, quiet, move = !quiet) {
  const s = state(), list = piiPending(); if (!list.length) return 0;
  const old = move && kind === 'redact' && !still() && !document.hidden ? peel(list) : null;
  next({ objects: [...s.objects, ...list.map(r => ({ ...boxOf(r), type: kind }))], pii: s.pii.filter(r => piiOff.has(r.t)), cov: [...s.cov, ...list] });
  renderBase();
  if (old) inkStart(old.map(q => q.r), old);
  const n = countPII(list);
  if (!quiet) toast(T('{n}곳을 가렸어요. 되돌리려면 Ctrl+Z', { n }));
  return n;
}

/* ---------- 글자 ---------- */
function openText(p) {
  const z = base.getBoundingClientRect().width / base.width, fs = (12 + size * 3) * k;
  textAt = { x: p.x, y: p.y, fs };
  Object.assign(textInput.style, { display: 'block', left: p.x * z + 'px', top: p.y * z + 'px', fontSize: fs * z + 'px', color, width: Math.max(80, (base.width - p.x) * z - 4) + 'px', height: fs * z * 1.35 + 'px' });
  textInput.value = '';
  setTimeout(() => textInput.focus(), 0);
}
function commitText() {
  if (!textAt) return;
  const text = textInput.value.replace(/\s+$/, ''), t = textAt;
  textAt = null; textInput.style.display = 'none';
  if (text) commit({ type: 'text', x: t.x, y: t.y, fs: t.fs, text, color, size });
}
textInput.addEventListener('input', () => { const z = base.getBoundingClientRect().width / base.width; textInput.style.height = textInput.value.split('\n').length * textAt.fs * z * 1.25 + 6 + 'px'; });
textInput.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); }
  else if (e.key === 'Escape') { textAt = null; textInput.style.display = 'none'; }
});
textInput.addEventListener('blur', () => setTimeout(commitText, 0));

/* ---------- 도구 막대 ---------- */
function setTool(t) {
  if (textAt) commitText();
  if (t !== 'crop') cancelCrop();
  tool = t;
  document.querySelectorAll('#tools button').forEach(b => { b.classList.toggle('on', b.dataset.tool === t); b.setAttribute('aria-pressed', String(b.dataset.tool === t)); });
  wrap.style.cursor = t === 'pan' ? 'grab' : t === 'text' ? 'text' : 'crosshair';
  if (t === 'crop' && parts.length) startCrop();
}
for (const t of TOOLS) {
  if (!t) { const s = document.createElement('div'); s.className = 'gap'; $('#tools').appendChild(s); continue; }
  const [id, label, key] = t;
  const b = document.createElement('button');
  b.className = 'tool'; b.dataset.tool = id; b.innerHTML = svg(I[id]); b.setAttribute('aria-label', T(label));
  b.dataset.tip = `${T(label)} · ${key}` + (['rect', 'ellipse', 'line', 'arrow', 'marker'].includes(id) ? T(' · Shift 반듯하게') : '');
  b.onclick = () => setTool(id);
  $('#tools').appendChild(b);
}
function setColor(c) {
  color = c; $('#color').value = c.length === 7 ? c : '#000000';
  document.querySelectorAll('.sw').forEach(s => { const on = s.dataset.c.toLowerCase() === c.toLowerCase(); s.classList.toggle('on', on); s.setAttribute('aria-pressed', String(on)); });
  if (textAt) textInput.style.color = c;
}
for (const c of COLORS) {
  const b = document.createElement('button');
  b.className = 'sw'; b.dataset.c = c; b.style.setProperty('--c', c); b.dataset.tip = T({ '#D23A2A': '빨강', '#F2B01E': '노랑', '#2E8B57': '초록', '#2D6CDF': '파랑', '#1C1B19': '검정', '#FFFFFF': '흰색' }[c]);
  b.setAttribute('aria-label', b.dataset.tip);
  b.onclick = () => setColor(c);
  $('#swatches').appendChild(b);
}
$('#color').oninput = e => setColor(e.target.value);
for (const [v, label] of SIZES) {
  const b = document.createElement('button');
  b.className = 'sz'; b.dataset.v = v; b.dataset.tip = T('굵기: {s}', { s: T(label) }); b.setAttribute('aria-label', T('굵기: {s}', { s: T(label) }));
  b.innerHTML = `<i style="height:${Math.max(1, v * 0.75)}px"></i>`;
  b.onclick = () => { size = v; document.querySelectorAll('.sz').forEach(x => { x.classList.toggle('on', +x.dataset.v === v); x.setAttribute('aria-pressed', String(+x.dataset.v === v)); }); };
  $('#sizes').appendChild(b);
}
$('#undo').innerHTML = svg(I.undo); $('#redo').innerHTML = svg(I.redo); $('#zout').innerHTML = svg(I.minus); $('#zin').innerHTML = svg(I.plus);
$('#undo').onclick = () => { if (part().idx > 0) { part().idx--; cancelCrop(); renderBase(); changed(); if (tool === 'crop') startCrop(); } };
$('#redo').onclick = () => { if (part().idx < part().states.length - 1) { part().idx++; cancelCrop(); renderBase(); changed(); if (tool === 'crop') startCrop(); } };
$('#zin').onclick = () => setZoom(zoomValue() * 1.25);
$('#zout').onclick = () => setZoom(zoomValue() / 1.25);
$('#zoomv').onclick = () => setZoom('fit');
$('#z100').onclick = () => setZoom(1);
stage.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); setZoom(zoomValue() * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });

/* 말풍선 도움말 */
const tip = $('#tip');
document.addEventListener('mouseover', e => {
  const el = e.target.closest('[data-tip]'); if (!el) { tip.classList.remove('on'); return; }
  tip.textContent = el.dataset.tip; tip.classList.add('on');
  const r = el.getBoundingClientRect(), side = el.closest('.rail');
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  const x = side ? r.right + 8 : Math.min(innerWidth - tw - 8, Math.max(8, r.left + r.width / 2 - tw / 2));
  const y = side ? r.top + r.height / 2 - th / 2 : r.bottom + 8;
  tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
});
document.addEventListener('mousedown', () => tip.classList.remove('on'));

const typing = el => el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|email|url|number|password|tel)$/i.test(el.type));
addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
  if (mod && key === 's') { e.preventDefault(); if (parts.length) save(); return; }
  if (typing(e.target) || (e.target.tagName === 'SELECT' && !mod)) return;
  if (!parts.length) return;
  if (mod && key === 'z') { e.preventDefault(); (e.shiftKey ? $('#redo') : $('#undo')).click(); }
  else if (mod && key === 'y') { e.preventDefault(); $('#redo').click(); }
  else if (mod && key === 'c') { if (String(getSelection())) return; e.preventDefault(); clipNext(); }
  else if (key === 'enter' && pendingCrop) applyCrop();
  else if (key === 'escape') { draft = null; if (tool === 'crop') setTool('pan'); else cancelCrop(); drawOverlay(); }
  else if (!mod && !e.altKey) { const t = TOOLS.find(x => x && x[2].toLowerCase() === key); if (t) setTool(t[0]); }
});

/* ---------- 합성 · 파일 ---------- */
const pad = n => String(n).padStart(2, '0');
function stampTime(ms) { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
const safe = s => s.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim();
/** 폴더·파일 이름 한 토막: Chrome·Windows가 거부하는 것 정리 — 제어·서식 문자(이모지의 ZWJ 등), 앞뒤 공백·점·물결, 예약 이름(CON·NUL…) */
const seg = (s, max = 60) => {
  let t = safe(s).slice(0, max).replace(/^[\s.~]+|[\s.~]+$/g, '');
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(t)) t = '_' + t;
  return t || 'capture';
};
const DLERR = { FILE_NO_SPACE: '저장 공간이 부족해요', FILE_ACCESS_DENIED: '다운로드 폴더에 쓸 권한이 없어요', FILE_NAME_TOO_LONG: '폴더 경로가 너무 길어요', FILE_TOO_LARGE: '파일이 너무 커요', FILE_VIRUS_INFECTED: '백신 프로그램이 막았어요', FILE_BLOCKED: '보안 정책이 막았어요', FILE_SECURITY_CHECK_FAILED: '보안 검사에서 막혔어요', USER_CANCELED: '저장을 취소했어요' };
const dlerr = c => (DLERR[c] ? T(DLERR[c]) : c || T('까닭을 알 수 없어요'));
const kerr = e => { const m = (e && e.message) || String(e); return /Invalid filename/i.test(m) ? T('파일 이름에 쓸 수 없는 글자가 있어요. 파일 이름을 바꿔 보세요') : /space|quota|disk/i.test(m) ? T('저장 공간이 부족해요') : /NotAllowed|Document is not focused|focus/i.test(m) ? T('이 창을 한 번 누른 뒤 다시 해 보세요') : m; };
function fileBase() {
  const d = new Date(rec.createdAt); let host = '';
  try { host = new URL(rec.url).hostname; } catch { }
  const name = (settings.filename || '{title}_{date}_{time}')
    .replaceAll('{title}', rec.title || host || 'capture').replaceAll('{host}', host)
    .replaceAll('{date}', `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`)
    .replaceAll('{time}', `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`);
  return seg(clean(name), 110);
}
const clean = s => (settings.detectPII ? maskText(s) : s);   // 그림 밖으로 나가는 글(낙관 · 띠 · 이름)의 개인정보를 가린다
const decodeSafe = s => { try { return decodeURIComponent(s); } catch { return s; } };
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
function sourceCanvas(i) {
  if (i === cur) return base;
  const c = document.createElement('canvas'), p = parts[i]; renderTo(c.getContext('2d'), p.states[p.idx]); return c;
}
function compose(i, { scale, stamp }) {
  const src = sourceCanvas(i);
  const w = Math.max(1, Math.round(src.width * scale)), h = Math.max(1, Math.round(src.height * scale));
  const sh = stamp ? Math.round(30 * k * scale) : 0;
  const c = document.createElement('canvas'); c.width = w; c.height = h + sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  if (stamp) {
    const u = k * scale, fs = 12 * u;
    ctx.fillStyle = '#F4F5F7'; ctx.fillRect(0, h, w, sh);
    ctx.fillStyle = '#DCE0E6'; ctx.fillRect(0, h, w, Math.max(1, u));
    ctx.fillStyle = '#3A424F'; ctx.font = `500 ${fs}px ${FONT}`; ctx.textBaseline = 'middle';
    const tail = `   |   ${T('{at} 캡처', { at: stampTime(rec.createdAt) })}`;
    let url = clean(rec.url || '');
    const room = w - 20 * u - ctx.measureText(tail).width;
    while (url.length > 8 && ctx.measureText(url).width > room) url = url.slice(0, -6) + '…';
    ctx.fillText(url + tail, 10 * u, h + sh / 2);
  }
  return { c, ctx };
}
/** 이 부분(파트)의 링크를 합성한 그림(c) 좌표로: 잘라 낸 만큼 옮기고 크기 배율을 곱한다 */
function linksOf(i, c) {
  if (!exp.links || !rec.links || !rec.links.length) return [];
  const p = parts[i], st = p.states[p.idx], o = st.off || { x: 0, y: 0 }, s = exp.scale;
  const out = [], hid = st.cov;
  for (const l of rec.links) {
    if (settings.detectPII && inUrl(l.href)) continue;          // 주소에 개인정보가 든 링크는 남기지 않는다(글자를 가려도 누르면 드러난다)
    const x = (l.x * k - o.x) * s, y = (l.y * k - p.top - o.y) * s, w = l.w * k * s, h = l.h * k * s;
    if (hid.some(q => q.x * s < x + w - 1 && (q.x + q.w) * s > x + 1 && q.y * s < y + h - 1 && (q.y + q.h) * s > y + 1)) continue;   // 가린 자리의 링크도
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(c.width, x + w), y1 = Math.min(st.bitmap.height * s, y + h);
    if (x1 - x0 > 1 && y1 - y0 > 1) out.push({ x0, y0, x1, y1, uri: l.href });
  }
  return out;
}
/** 그림 좌표의 링크를 PDF 쪽 좌표(pt, 원점 왼쪽 아래)로. 그림의 sy0–sy1 줄이 쪽의 (px, py, pw, ph) 상자에 놓인다 */
function placeLinks(list, sy0, sy1, cw, box) {
  const fx = box.w / cw, fy = box.h / (sy1 - sy0), out = [];
  for (const l of list) {
    const a = Math.max(l.y0, sy0), b = Math.min(l.y1, sy1);
    if (b - a < 1) continue;
    out.push({ x0: box.x + l.x0 * fx, x1: box.x + l.x1 * fx, y1: box.y + box.h - (a - sy0) * fy, y0: box.y + box.h - (b - sy0) * fy, uri: l.uri });
  }
  return out;
}
async function makePdf() {
  const pages = [], q = settings.jpegQuality / 100;
  const jpegOf = async c => new Uint8Array(await (await toBlob(c, 'image/jpeg', q)).arrayBuffer());
  for (let i = 0; i < parts.length; i++) {
    const { c, ctx } = compose(i, { scale: exp.scale, stamp: exp.stamp && i === parts.length - 1 });
    const links = linksOf(i, c);
    if (exp.pdfMode === 'long') {
      let pw = c.width / (k * exp.scale) * 0.75, ph = c.height / (k * exp.scale) * 0.75;
      if (ph > 14400) { pw *= 14400 / ph; ph = 14400; }
      const box = { x: 0, y: 0, w: pw, h: ph };
      pages.push({ jpeg: await jpegOf(c), iw: c.width, ih: c.height, pw, ph, ...box, links: placeLinks(links, 0, c.height, c.width, box) });
    } else {
      const PW = 595.28, PH = 841.89, M = 24, cw = PW - 2 * M, ch = PH - 2 * M;
      const slice = Math.floor(c.width * ch / cw);
      for (let y = 0; y < c.height;) {
        let end = Math.min(y + slice, c.height);
        if (end < c.height && exp.smart) end = Math.max(y + Math.floor(slice * 0.5), findBreak(ctx, y, end));
        const s = document.createElement('canvas'); s.width = c.width; s.height = end - y;
        s.getContext('2d').drawImage(c, 0, y, c.width, end - y, 0, 0, c.width, end - y);
        const h = (end - y) * cw / c.width, box = { x: M, y: PH - M - h, w: cw, h };
        pages.push({ jpeg: await jpegOf(s), iw: s.width, ih: s.height, pw: PW, ph: PH, ...box, links: placeLinks(links, y, end, c.width, box) });
        y = end;
      }
    }
  }
  return buildPdf(pages);
}
async function download(blob, filename, { quiet = false, conflict = 'uniquify' } = {}) {
  const url = URL.createObjectURL(blob);
  const id = await ownDownload({ url, filename, saveAs: !quiet && !!settings.saveAs, conflictAction: conflict });   // 이름을 적어 두고 받는다(탁본 칸 나눠 넣기를 들을 때도 그대로)
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  return id;
}
async function asking(id) {                       // 저장 위치를 묻는 창이 떠 있으면 파일 이름이 정해지지 않은 채로 머문다
  for (let t = 0; t < 10; t++) {
    const [d] = await chrome.downloads.search({ id });
    if (!d || d.filename || d.state !== 'in_progress') return false;
    await sleep(150);
  }
  return true;
}
async function waitDone(id, ms = 8000) {
  for (let t = 0; t < ms / 150; t++) { const [d] = await chrome.downloads.search({ id }); if (d && (d.state === 'complete' || d.state === 'interrupted')) return d; await sleep(150); }
  const [d] = await chrome.downloads.search({ id }); return d;
}
async function clipWrite(blob, tries = 1) {
  for (let i = 0; ; i++) {
    try { await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]); return; }
    catch (e) { if (i + 1 >= tries) throw e; await sleep(250); }
  }
}
let lastClip = '', quietAt = 0;                     // 마지막으로 클립보드에 넣은 것(tile|text|full), 다른 창을 연 시각
const quietReturn = () => { quietAt = Date.now(); };
async function clipText(t, msg) { try { await navigator.clipboard.writeText(t); lastClip = 'text'; if (msg) toast(msg); return true; } catch { toast(T('복사하지 못했어요. 이 창을 한 번 누른 뒤 다시 해 보세요'), 4000); return false; } }
const running = new Set();
async function busy(btn, label, fn) {
  if (running.has(btn)) return;                     // 같은 일을 두 번 겹쳐 하지 않게(Ctrl+S 연타 등)
  running.add(btn); const old = btn.innerHTML; btn.disabled = true; btn.textContent = label;
  try { return await fn(); } catch (e) { toast(T('하지 못했어요') + ' — ' + kerr(e), 5500); } finally { btn.disabled = false; btn.innerHTML = old; running.delete(btn); if (rec) renderSendButtons(); }
}

async function save(auto) {
  if (textAt) commitText();
  if (running.has($('#save')) || !gate({ ...JOBS.save, auto, run: save })) return;
  const name = seg($('#fname').value || fileBase(), 150);
  const sub = (settings.subfolder || '').split(/[\\/]+/).filter(x => x.trim()).map(x => seg(x)).join('/');
  await busy($('#save'), T('저장하는 중…'), async () => {
    const { split } = await inboxNow();             // 다운로드 위치가 수신함이면 탁본 칸에(하위 폴더 설정은 그 아래)
    const dir = (split ? CAP_SPLIT + '/' : '') + (sub ? sub + '/' : '');
    lastIds = [];
    if (exp.format === 'pdf') lastIds.push(await download(await makePdf(), dir + name + '.pdf'));
    else {
      const type = exp.format === 'jpeg' ? 'image/jpeg' : 'image/png', ext = exp.format === 'jpeg' ? '.jpg' : '.png';
      for (let i = 0; i < parts.length; i++) {
        const { c } = compose(i, { scale: exp.scale, stamp: exp.stamp });
        lastIds.push(await download(await toBlob(c, type, settings.jpegQuality / 100), dir + name + (parts.length > 1 ? `_${i + 1}` : '') + ext));
      }
    }
    const last = lastIds[lastIds.length - 1];
    if (await asking(last)) { quietReturn(); $('#savedRow').hidden = false; finishLater([...lastIds]); return; }   // 저장 위치를 고르는 창이 떠 있다
    const d = await waitDone(last, 6000);
    if (d && d.state === 'interrupted') { toast(T('저장하지 못했어요') + ' — ' + dlerr(d.error), 6000); return; }
    finishLater([...lastIds]);
    $('#savedRow').hidden = false;
    toast(lastIds.length > 1 ? T('파일 {n}개로 저장했어요', { n: lastIds.length }) : T('저장했어요'), 2600, true);
  });
}
/** 파일이 모두 저장된 것을 보고 마무리한다. 그사이 그림을 고쳤으면 하지 않는다 */
async function finishLater(ids) {
  const ver = tileVer, all = await Promise.all(ids.map(id => waitDone(id, 600000)));
  if (ver === tileVer && all.every(d => d && d.state === 'complete')) await exported('save');
}
async function copyFull() {
  if (textAt) commitText();
  if (!gate({ ...JOBS.copy, run: copyFull })) return;
  await busy($('#copyFull'), T('복사하는 중…'), async () => {
    const { c } = compose(cur, { scale: 1, stamp: exp.stamp });
    try { await clipWrite(await toBlob(c, 'image/png')); lastClip = 'full'; toast(T('{w}×{h} 그림을 복사했어요', { w: c.width, h: c.height }) + (parts.length > 1 ? ` (${cur + 1}/${parts.length})` : ''), 2600, true); }
    catch { toast(T('복사하지 못했어요. 그림이 너무 크면 자르거나 크기를 줄여 보세요'), 5000); return; }
    await exported('copy', [part()]);
  });
}
$('#save').onclick = () => save(); $('#copyFull').onclick = copyFull;
$('#reveal').onclick = () => { if (lastIds.length) { quietReturn(); chrome.downloads.show(lastIds[0]); } };
$('#pathCopy').onclick = async () => {
  const paths = [];
  for (const id of lastIds) { const d = await waitDone(id, 3000); if (d && d.filename) paths.push(/\s/.test(d.filename) ? `"${d.filename}"` : d.filename); }
  if (paths.length) clipText(paths.join('\n'), paths.length > 1 ? T('파일 경로 {n}개를 복사했어요', { n: paths.length }) : T('파일 경로를 복사했어요')); else toast(T('아직 저장하고 있어요. 잠시 뒤에 다시 눌러 주세요'));
};
function bindPick(id, key, cast = v => v) {
  const box = $(id);
  const sync = () => {
    box.querySelectorAll('button').forEach(b => { const on = cast(b.dataset.v) === exp[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('#pdfBox').hidden = exp.format !== 'pdf';
    const tall = rec && rec.height / k > 2000;
    $('#copyHint').textContent = exp.format === 'pdf' ? T('PDF는 클립보드에 올릴 수 없어서 그림으로 복사돼요.')
      : tall ? T('세로로 긴 그림이에요. AI 채팅에 붙이면 글자가 뭉개져 보여요. 「AI에 보내기」로 나눠 붙이세요.') : '';
  };
  box.querySelectorAll('button').forEach(b => b.onclick = () => { exp[key] = cast(b.dataset.v); sync(); if (key === 'format' || key === 'pdfMode') setSettings({ [key]: exp[key] }); });
  sync();
}

/* ---------- Claude에 보내기 ---------- */
let tileSet = null, tileVer = 0, building = null, tileTimer = 0;
let step = -1;                                   // 지금 클립보드에 있는 조각 번호(-1 = 없음)
let targets = [], pickedId = null;
const claudeVisible = () => !$('#tab-ai').hidden;
const showCuts = () => claudeVisible() && tileSet && tileSet.tiles.length > 1;
function changed() {                              // 그림이 바뀌면 조각을 다시 만든다
  if (tileSet && tileSet.urls) tileSet.urls.forEach(u => URL.revokeObjectURL(u));
  tileVer++; tileSet = null; step = -1; after = null; $('#rate').hidden = true;
  renderClaude(); renderStepper();
  clearTimeout(tileTimer); tileTimer = setTimeout(() => buildTiles().catch(() => {}), 450);
}
function ensureTiles() { if (tileSet && tileSet.ver === tileVer) return Promise.resolve(tileSet); clearTimeout(tileTimer); return buildTiles(); }
function buildTiles() {
  if (building && building.ver === tileVer) return building.p;
  const ver = tileVer;
  const p = (async () => {
    await sleep(0);
    const prof = PROFILES[settings.claudeEdge] || PROFILES['2000'];
    const cut = [];
    let cssOff = 0;
    // 번호 띠는 여러 장일 때만 붙는다: 먼저 띠 없이 계획해 보고 여러 장이면 띠 높이를 넣어 다시 계획
    const srcs = parts.map((_, i) => sourceCanvas(i));
    const multi = parts.length > 1 || srcs.some(c => plan(c.width, c.height, k, prof, false).count > 1);
    const withLabel = settings.tileLabels && multi;
    for (let i = 0; i < parts.length; i++) {
      const src = srcs[i];
      const pl = plan(src.width, src.height, k, prof, withLabel);
      const { c, ctx } = compose(i, { scale: pl.scale, stamp: false });
      const cs = pl.count === 1 ? [{ y0: 0, y1: c.height, overlap: 0 }] : cuts(ctx, c.height, pl.tileH);
      for (const q of cs) cut.push({ ...q, part: i, c, scale: pl.scale, cssOff });
      cssOff += src.height / k;
      if (ver !== tileVer) return null;
    }
    const n = cut.length, label = withLabel && n > 1;
    let where = ''; try { const u = new URL(rec.url); where = clean(u.host + (u.pathname === '/' ? '' : decodeSafe(u.pathname))); } catch { }
    const tiles = [];
    for (let j = 0; j < n; j++) {
      const t = cut[j], h = t.y1 - t.y0, lh = label ? LABEL_H : 0;
      const cssY0 = t.cssOff + t.y0 / (t.scale * k), cssY1 = t.cssOff + t.y1 / (t.scale * k);
      const tc = document.createElement('canvas'); tc.width = t.c.width; tc.height = h + lh;
      const x = tc.getContext('2d');
      if (lh) drawLabel(x, tc.width, `${j + 1} / ${n}   ·   ${fmtNum(cssY0)}–${fmtNum(cssY1)}px   ·   ${where}`, FONT);
      x.drawImage(t.c, 0, t.y0, t.c.width, h, 0, lh, t.c.width, h);
      const blob = await toBlob(tc, 'image/png');
      if (ver !== tileVer) return null;
      tiles.push({ blob, w: tc.width, h: tc.height, part: t.part, y0: t.y0 / t.scale, y1: t.y1 / t.scale, cssY0, cssY1, overlap: t.overlap, scaled: t.scale < 1 / k - 1e-6 });
    }
    tileSet = { ver, tiles, urls: tiles.map(t => (t.url = URL.createObjectURL(t.blob))) };
    renderClaude(); renderStepper();
    const sent = tiles.slice(0, 20);
    put({ id: OUTBOX, recId: rec.id, createdAt: Date.now(), capturedAt: rec.createdAt, title: rec.title, url: rec.url, names: sent.map((_, i) => tileName(i)), tiles: sent.map(t => t.blob), text: contextText(rec, sent, { mask: settings.detectPII, total: tiles.length }), thumb: rec.thumb, pending: allPending() }).catch(() => {});
    return tileSet;
  })();
  building = { ver, p };
  return p;
}
const tileName = i => `${fileBase()}_${pad(i + 1)}.png`;
function renderClaude() {
  const ts = tileSet, box = $('#tiles');
  box.innerHTML = '';
  if (!ts) { $('#planTitle').textContent = T('보낼 조각을 만드는 중…'); $('#planSub').textContent = ''; renderSendButtons(); drawOverlay(); return; }
  const n = ts.tiles.length, t0 = ts.tiles[0];
  $('#planTitle').textContent = n === 1 ? T('한 장으로 보내요') : T('{n}장으로 나눠 보내요', { n });
  $('#planSub').textContent = n === 1
    ? T(t0.scaled ? '{w}×{h}px로 줄였어요. AI가 글자까지 읽을 수 있어요.' : '{w}×{h}px 그대로예요. AI가 글자까지 읽을 수 있어요.', { w: t0.w, h: t0.h })
    : T(ts.tiles.some(x => x.overlap) ? '통째로 붙이면 AI에게는 글자가 뭉개져 보여요. 글자가 없는 줄에서 나눴고, 일부는 조금 겹쳐요.' : '통째로 붙이면 AI에게는 글자가 뭉개져 보여요. 글자가 없는 줄에서 나눴어요.') + (n > 20 ? ' ' + T('한 번에 20장까지 붙일 수 있는 채팅이 많아요.') : '');
  if (n > 1) ts.tiles.forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'tile'; b.dataset.tip = T('{n}번째 장', { n: i + 1 }) + ` · ${fmtNum(t.cssY0)}–${fmtNum(t.cssY1)}px`;
    b.setAttribute('aria-label', T('{n}번째 장으로 가기', { n: i + 1 }));
    const img = document.createElement('img'); img.src = t.url; img.alt = ''; img.draggable = false;   // 끌어다 놓으면 확인을 건너뛰므로
    const s = document.createElement('span'); s.textContent = i + 1;
    b.append(img, s); b.onclick = () => scrollToTile(i);
    box.appendChild(b);
  });
  renderSendButtons(); drawOverlay();
}
function scrollToTile(i) {
  const t = tileSet.tiles[i];
  if (t.part !== cur) selectPart(t.part);
  const z = base.getBoundingClientRect().width / base.width;
  stage.scrollTo({ top: Math.max(0, t.y0 * z + 28 - 40), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const shortTitle = s => (s || 'Claude').replace(/\s*[-–|]\s*Claude\s*$/i, '').trim() || 'Claude';
const where = () => (settings && settings.claudeWhere === 'web' ? 'web' : 'app');
let chats = [], chatsAt = 0, chatsBusy = null;
async function loadChats(force) {                  // 고정·최근 채팅 목록은 열린 Claude 탭을 통해 읽는다(1분에 한 번, 5초 넘으면 포기)
  if (!targets.length || (!force && Date.now() - chatsAt < 60000)) return false;
  if (chatsBusy) return chatsBusy;
  chatsBusy = (async () => {
    try {
      const run = chrome.scripting.executeScript({ target: { tabId: targets[0].id }, func: chatListInPage });
      const [res] = await Promise.race([run, sleep(5000).then(() => [null])]);
      if (res && Array.isArray(res.result)) { chats = res.result; chatsAt = Date.now(); return true; }
      chatsAt = Date.now() - 45000;                // 못 읽었으면 15초 뒤에 다시
    } catch { chatsAt = Date.now() - 45000; } finally { chatsBusy = null; }
    return false;
  })();
  return chatsBusy;
}
function fillTargets() {
  const sel = $('#targetSel'), keep = pickedId;
  sel.innerHTML = '';
  const opt = (parent, value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; parent.appendChild(o); };
  const group = label => { const g = document.createElement('optgroup'); g.label = label; sel.appendChild(g); return g; };
  const open = new Set();
  if (targets.length) {
    const g = group(T('열린 탭'));
    for (const t of targets) { opt(g, 'tab:' + t.id, shortTitle(t.title).slice(0, 40)); const m = (t.url || '').match(/\/chat\/([0-9a-f-]{36})/i); if (m) open.add(m[1]); }
  }
  const rest = chats.filter(c => !open.has(c.uuid));
  const star = rest.filter(c => c.starred), recent = rest.filter(c => !c.starred).sort((a, b) => b.at - a.at).slice(0, 12);
  if (star.length) { const g = group(T('고정한 채팅')); star.forEach(c => opt(g, 'chat:' + c.uuid, c.name.slice(0, 40))); }
  if (recent.length) { const g = group(T('최근 채팅')); recent.forEach(c => opt(g, 'chat:' + c.uuid, c.name.slice(0, 40))); }
  opt(sel, 'new', T('새 채팅'));
  const values = [...sel.options].map(o => o.value);
  pickedId = values.includes(keep) ? keep : targets.length ? 'tab:' + targets[0].id : 'new';
  sel.value = pickedId;
}
function targetInfo() {
  const v = pickedId || 'new';
  if (v.startsWith('tab:')) { const t = targets.find(x => 'tab:' + x.id === v); if (t) return { kind: 'tab', tab: t, label: shortTitle(t.title) }; }
  if (v.startsWith('chat:')) { const c = chats.find(x => 'chat:' + x.uuid === v); if (c) return { kind: 'chat', uuid: c.uuid, label: c.name }; }
  return { kind: 'new', label: T('새 채팅') };
}
const redraw = () => { if (held) renderAlerts(); else renderSendButtons(); };
async function refreshTargets(force) {
  if (!integ) { targets = []; redraw(); return; }
  try { targets = await claudeTabs(); } catch { targets = []; }
  if (document.activeElement !== $('#targetSel')) fillTargets();   // 목록을 펼친 채면 바꾸지 않는다
  redraw();
  if (where() === 'web') loadChats(force).then(got => { if (got && document.activeElement !== $('#targetSel')) { fillTargets(); redraw(); } });
}
$('#targetSel').onchange = e => { pickedId = e.target.value; renderSendButtons(); };
document.querySelectorAll('#where button').forEach(b => b.onclick = () => {
  settings.claudeWhere = b.dataset.v; setSettings({ claudeWhere: b.dataset.v });
  if (held) renderAlerts(); else renderSendButtons();
  if (b.dataset.v === 'web') refreshTargets(true);
});
let refreshTimer = 0; const refreshSoon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refreshTargets, 300); };
chrome.tabs.onCreated.addListener(refreshSoon); chrome.tabs.onRemoved.addListener(refreshSoon);
chrome.tabs.onUpdated.addListener((id, info) => { if (info.url || info.title || info.status === 'complete') refreshSoon(); });
addEventListener('focus', refreshSoon);

function renderSendButtons() {
  if (!rec) return;
  const app = where() === 'app', ts = tileSet, n = ts ? ts.tiles.length : 0, many = n ? T('{n}장', { n: Math.min(n, 20) }) : '';
  document.querySelectorAll('#where button').forEach(b => { const on = b.dataset.v === where(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const sendApp = $('#sendApp'), sendTab = $('#sendTab'), clip = $('#sendClip'), fold = $('#sendFolder');
  $('#integBox').hidden = !integ;
  sendApp.hidden = !integ || !app; sendTab.hidden = !integ || app; $('#targetBox').hidden = !integ || app;
  const sub = $('#sendTabSub');                     // 넣는 동안에는 단추 글이 「넣는 중…」으로 바뀌어 없다
  if (!app && sub) {
    const t = targetInfo();
    sub.textContent = (t.kind === 'new' ? T('새 채팅') : t.label.slice(0, 26)) + (many ? ' · ' + many : '');
  }
  clip.textContent = n > 1 ? T('한 장씩 복사') : T('클립보드에 복사');
  clip.classList.toggle('primary', !integ); clip.classList.toggle('big', !integ);
  [sendApp, sendTab, clip, fold].forEach(b => { b.disabled = !ts || running.has(b); });
  const pend = countPII(piiPending());
  $('#sendHint').textContent = pend ? T('붉은 선으로 표시한 {n}곳을 아직 가리지 않았어요.', { n: pend }) : '';
  $('#sendHint').classList.toggle('warn', !!pend);
}

/* 1) 열린 Claude 탭에 바로 넣기 */
async function sendTab() {
  if (!gate({ ...JOBS.tab, run: sendTab })) return false;
  const btn = $('#sendTab');
  if (running.has(btn)) return false;               // 두 번 눌러도 탭을 두 개 열지 않게
  const r = await busy(btn, T('넣는 중…'), async () => {
    const ts = await ensureTiles(); if (!ts) return { skip: true };
    await refreshTargets();
    const t = targetInfo();
    let tab = t.tab;
    if (!tab) {                                    // 열려 있지 않은 채팅·새 채팅은 탭을 열어서 넣는다
      try { tab = await chrome.tabs.create({ url: t.kind === 'chat' ? `https://claude.ai/chat/${t.uuid}` : 'https://claude.ai/new', active: true }); } catch { }
      if (!tab) return { method: 'none', error: T('Claude 탭을 열지 못했어요') };
      pickedId = 'tab:' + tab.id;
    }
    const list = ts.tiles.slice(0, 20);
    const text = $('#sendContext').checked ? contextText(rec, list, { mask: settings.detectPII, total: ts.tiles.length }) : '';
    return attachTo(tab, list.map(x => x.blob), list.map((_, k) => tileName(k)), text);
  });
  if (r && r.skip) return false;
  if (!r || r.method === 'none') {
    await comeBack();
    toast(r && r.error ? T('Claude 탭에 넣지 못했어요. 탭을 새로 고친 뒤 다시 해 보세요') : T('Claude 탭에서 입력창을 찾지 못했어요. 채팅 화면인지 확인하거나 한 장씩 복사해 주세요'), 5500);
    return false;
  }
  await exported('send');
  return true;
}
/* 2) 클립보드로 한 장씩 */
async function copyTile(i, tries = 1) {
  if (!gate({ ...JOBS.tile, run: () => copyTile(i) })) return false;
  const ts = await ensureTiles(); if (!ts) return false;
  try { await clipWrite(ts.tiles[i].blob, tries); lastClip = 'tile'; step = i; renderStepper(); if (ts.tiles.length === 1 && !$('#sendContext').checked) toast(T('{w}×{h} 그림을 복사했어요. 채팅 입력창에 붙여 넣으세요', { w: ts.tiles[i].w, h: ts.tiles[i].h }), 3200); }
  catch { toast(T('복사하지 못했어요. 이 창을 한 번 누른 뒤 다시 해 보세요'), 4000); return false; }
  if (i === ts.tiles.length - 1) await exported('copy');   // 마지막 장까지 옮겼을 때
  return true;
}
function clipNext() {                             // Ctrl+C: 다음 장(마지막 뒤에는 설명 글)
  if (held) return;
  if (!tileSet) { ensureTiles().then(() => copyTile(0)); return; }
  const n = tileSet.tiles.length;
  if (step >= 0 && step < n - 1) copyTile(step + 1);
  else if (step === n - 1 && $('#sendContext').checked) copyContext();
  else copyTile(0);
}
function copyContext() { if (tileSet) clipText(contextText(rec, tileSet.tiles, { mask: settings.detectPII }), T('설명 글을 복사했어요. 채팅 입력창에 붙여 넣으세요')); }
function renderStepper() {
  const ts = tileSet, n = ts ? ts.tiles.length : 0;
  const on = step >= 0 && (n > 1 || $('#sendContext').checked);
  $('#stepper').hidden = !on; $('#sendIdle').hidden = on;
  if (!on) return;
  const last = step === n - 1;
  $('#stepTitle').textContent = n > 1 ? T('붙여넣기 {i} / {n}', { i: step + 1, n }) : T('그림을 복사했어요');
  const chips = $('#chips'), keepI = document.activeElement && chips.contains(document.activeElement) ? document.activeElement.dataset.i : null; chips.innerHTML = '';
  if (n > 1) ts.tiles.forEach((_, i) => {
    const c = document.createElement('button'); c.textContent = i < step ? `${i + 1} ✓` : String(i + 1);
    c.className = i === step ? 'now' : i < step ? 'done' : ''; c.dataset.tip = T('{n}번째 장 다시 복사', { n: i + 1 });
    c.dataset.i = i; c.onclick = () => copyTile(i); chips.appendChild(c);
  });
  if (keepI != null) { const el = chips.querySelector(`[data-i="${step}"]`); if (el) el.focus(); }
  $('#stepHow').innerHTML = last
    ? T(n > 1 ? '마지막 장이 클립보드에 있어요. 채팅 입력창에 <kbd>Ctrl</kbd>+<kbd>V</kbd> 하세요.' : '그림이 클립보드에 있어요. 채팅 입력창에 <kbd>Ctrl</kbd>+<kbd>V</kbd> 하세요.') + ' ' + T($('#sendContext').checked ? '그다음 설명 글도 복사해 붙이면 끝이에요.' : '그러면 끝이에요.')
    : T('<b>{n}번째 장</b>이 클립보드에 있어요. 채팅 입력창에 <kbd>Ctrl</kbd>+<kbd>V</kbd> 한 뒤 이 창으로 돌아오면 다음 장이 저절로 복사돼요.', { n: step + 1 });
  $('#stepNext').hidden = last; $('#stepNext').textContent = T('{n}번째 장 복사', { n: step + 2 });
  $('#stepText').hidden = !(last && $('#sendContext').checked);
}
$('#stepNext').onclick = () => copyTile(step + 1);
let awayAt = 0;                                     // Claude 앱(다른 창)이나 Claude 탭에 붙여 넣고 돌아오면 다음 장을 저절로 복사한다
const away = () => { if (!awayAt) awayAt = Date.now(); };
function back() {
  const was = awayAt; awayAt = 0;
  if (!was || Date.now() - was < 700 || !tileSet || $('#stepper').hidden || !claudeVisible() || lastClip !== 'tile') return;
  if (Date.now() - quietAt < 60000) { quietAt = 0; return; }   // 탐색기·저장 창 같은 다른 창을 열었다 온 것
  if (document.activeElement && typing(document.activeElement)) return;
  const n = tileSet.tiles.length;
  if (step >= 0 && step < n - 1) copyTile(step + 1, 8).then(ok => ok && toast(T('{n}번째 장을 복사했어요', { n: step + 1 })));
}
addEventListener('blur', away);
addEventListener('focus', back);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away(); else back(); });
$('#stepText').onclick = copyContext;
$('#stepClose').onclick = () => { step = -1; renderStepper(); };
/* 3) 폴더로 내보내기 — <다운로드 위치>\takbon\<날짜_시각_제목>\01.png … + context.md
 *    다운로드 위치가 「…수신함」이면 <위치>\탁본\<날짜_시각_제목>\ (탁본 칸)
 * 4) Claude 앱으로 보내기 — 같은 폴더에 조용히 저장해 두면 Claude 앱의 탁본 확장이 「탁본 봐」에 가져간다 */
const FILE_MAX = 600 * 1024;
const FOLDER_HOW = $('#folderHow').innerHTML;
async function fileTile(blob) {                    // 600KB 넘는 PNG는 JPG로: Claude 앱 도구 결과 1MB 한도·Claude Code 재압축(500KB) 대비
  if (blob.size <= FILE_MAX) return { blob, ext: 'png' };
  const bm = await createImageBitmap(blob);
  let out = null;
  for (let scale = 1; scale >= 0.5 && !(out && out.size <= FILE_MAX); scale *= 0.85) {   // 화질을 낮추고, 그래도 크면 조금씩 줄인다
    const c = document.createElement('canvas'); c.width = Math.round(bm.width * scale); c.height = Math.round(bm.height * scale);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height);
    for (const q of [0.9, 0.8, 0.7]) { out = await toBlob(c, 'image/jpeg', q); if (out.size <= FILE_MAX) break; }
  }
  return { blob: out, ext: 'jpg' };
}
async function exportFolder() {                    // → { firstId, path, complete } | null
  const ts = await ensureTiles(); if (!ts) return null;
  const d = new Date(), { split } = await inboxNow();   // 내보낼 때마다 새 폴더(다시 내보내도 예전 파일과 섞이지 않게)
  const dir = `${split ? CAP_SPLIT : CAP_OLD}/${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}_${seg(clean(rec.title || 'capture'), 40)}`;
  const ids = [], names = [];
  ['#folderDone', '#folderAsk', '#appDone'].forEach(q => { $(q).hidden = true; });
  for (let i = 0; i < ts.tiles.length; i++) {
    const f = await fileTile(ts.tiles[i].blob), name = `${pad(i + 1)}.${f.ext}`;
    names.push(name);
    ids.push(await download(f.blob, `${dir}/${name}`, { quiet: true }));
    if (i === 0 && await asking(ids[0])) {           // 파일마다 창이 뜨게 두지 않는다
      try { await chrome.downloads.cancel(ids[0]); } catch { }
      $('#folderAsk').hidden = false; reveal($('#folderAsk')); $('#askSettings').focus();
      return null;
    }
  }
  const md = contextText(rec, ts.tiles, { heading: '# ' + T('탁본 캡처'), mask: settings.detectPII }) + '\n\n' + T('파일: {list} (위에서 아래 순서)', { list: names.join(', ') }) + '\n';
  ids.push(await download(new Blob([md], { type: 'text/markdown' }), `${dir}/context.md`, { quiet: true }));
  const done = await Promise.all(ids.map(id => waitDone(id, 15000)));   // 「탁본 봐」가 바로 와도 파일이 다 있게
  const bad = done.find(d => d && d.state === 'interrupted');
  if (bad) { toast(T('폴더에 저장하지 못했어요') + ' — ' + dlerr(bad.error), 6000); return null; }
  const first = done[0];
  return { firstId: ids[0], path: first && first.filename ? first.filename.replace(/[\\/][^\\/]+$/, '') : '', complete: done.every(d => d && d.state === 'complete') };
}
async function sendFolder() {
  if (!gate({ ...JOBS.folder, run: sendFolder })) return;
  await busy($('#sendFolder'), T('내보내는 중…'), async () => {
    const r = await exportFolder(); if (!r) return;
    folderFirstId = r.firstId; folderPath = r.path;
    if (r.complete) { quietReturn(); chrome.downloads.show(r.firstId); }
    $('#folderTitle').textContent = r.complete ? T('폴더를 열었어요') : T('폴더에 저장하고 있어요');
    if (r.complete) $('#folderHow').innerHTML = FOLDER_HOW;
    else $('#folderHow').textContent = T('저장이 끝나면 「폴더 다시 열기」를 누르세요. 열린 폴더에서 Ctrl+A, Ctrl+C 한 뒤 채팅 입력창에 Ctrl+V 하면 한 번에 들어가요.');
    $('#folderDone').hidden = false; reveal($('#folderDone'));
    if (r.complete) await exported('folder');
  });
}
const reveal = el => el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
async function sendApp() {
  if (!gate({ ...JOBS.app, run: sendApp })) return false;
  return busy($('#sendApp'), T('보내는 중…'), async () => {
    const r = await exportFolder(); if (!r) return false;
    folderFirstId = r.firstId; folderPath = r.path;
    $('#appSetup').hidden = !!settings.appSetupDone;
    $('#appTitle').textContent = r.complete ? T('Claude 앱에서 「탁본 봐」라고 하세요') : T('저장이 조금 늦어지고 있어요');
    const root = r.path ? r.path.replace(/[\\/][^\\/]+$/, '') : '';          // …\takbon
    $('#appHow').textContent = T(r.complete ? '방금 캡처를 탁본 폴더에 넣어 뒀어요. Claude 앱 채팅에서 「탁본 봐」라고 하면 Claude가 가져가요.' : '다운로드가 끝나면 Claude 앱에서 「탁본 봐」라고 하세요. 다운로드 목록(Ctrl+J)에서 확인할 수 있어요.') + (root ? ' ' + T('저장한 곳: {p}', { p: root }) : '');
    $('#appDone').hidden = false; reveal($('#appDone'));
    if (r.complete) toast(T('Claude 앱 채팅에서 「탁본 봐」라고 하세요'), 4000);
    if (r.complete) await exported('send');
    return true;
  });
}
async function getAppExt() {                       // Claude 앱용 탁본 확장(.mcpb)을 다운로드 폴더에 받는다
  try {
    const { split } = await inboxNow();
    const id = await ownDownload({ url: chrome.runtime.getURL('app/takbon.mcpb'), filename: (split ? DL_SPLIT + '/' : '') + 'takbon.mcpb', conflictAction: 'overwrite', saveAs: false });
    const d = await waitDone(id, 6000);
    if (d && d.state === 'complete') { quietReturn(); chrome.downloads.show(id); }
    toast(T('받은 takbon.mcpb를 Claude 앱 설정 › 확장 프로그램 화면에 끌어 놓으세요'), 6500);
  } catch (e) { toast(T('받지 못했어요') + ' — ' + kerr(e), 5000); }
}
$('#sendTab').onclick = () => sendTab();
$('#sendApp').onclick = () => sendApp();
$('#appGet').onclick = getAppExt;
$('#appInstalled').onclick = () => { settings.appSetupDone = true; setSettings({ appSetupDone: true }); $('#appSetup').hidden = true; toast(T('이제 「Claude 앱으로 보내기」 뒤에 앱에서 「탁본 봐」라고만 하면 돼요')); };
$('#appPath').onclick = () => folderPath ? clipText(folderPath, T('폴더 경로를 복사했어요')) : toast(T('아직 보내는 중이에요'));
$('#appClose').onclick = () => { $('#appDone').hidden = true; };
$('#sendClip').onclick = () => copyTile(0);
$('#sendFolder').onclick = () => sendFolder();
$('#folderPath').onclick = () => folderPath ? clipText(folderPath, T('폴더 경로를 복사했어요')) : toast(T('아직 내보내는 중이에요'));
$('#folderOpen').onclick = () => { if (folderFirstId != null) { quietReturn(); chrome.downloads.show(folderFirstId); } };
$('#askSettings').onclick = () => { quietReturn(); chrome.tabs.create({ url: 'chrome://settings/downloads' }); };
$('#askClose').onclick = () => { $('#folderAsk').hidden = true; };
$('#sendContext').onchange = e => { setSettings({ sendContext: e.target.checked }); renderStepper(); };

/* ---------- 오른쪽 탭 ---------- */
function switchTab(t) {
  $('#tab-ai').hidden = t !== 'ai'; $('#tab-file').hidden = t !== 'file';
  $('#tabBtnAi').setAttribute('aria-selected', String(t === 'ai')); $('#tabBtnFile').setAttribute('aria-selected', String(t === 'file'));
  drawOverlay();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { switchTab(b.dataset.tab); setSettings({ panelTab: b.dataset.tab }); });

/* ---------- 캡처 정보 ---------- */
$('#ctxCopy').onclick = () => clipText(contextText(rec, tileSet ? tileSet.tiles : null, { el: false, mask: settings.detectPII }), T('화면 정보를 복사했어요'));
$('#elCopy').onclick = () => clipText(contextText(rec, null, { el: false, mask: settings.detectPII }) + '\n\n' + elementText(bareEl(rec, settings.detectPII), true, settings.detectPII), T('요소 정보를 복사했어요'));

/* ---------- 시작 ---------- */
function selectPart(i) {
  if (textAt) commitText(); cancelCrop();
  cur = i;
  document.querySelectorAll('#parts button').forEach((b, n) => b.classList.toggle('on', n === i));
  renderBase(); stage.scrollTop = 0;
  if (tool === 'crop') startCrop();
}
function empty(msg, sub) {
  document.body.classList.add('empty-state');
  stage.innerHTML = `<div class="empty"><b></b><span></span><a class="btn" href="history.html">${T('도록 보기')}</a></div>`;
  stage.querySelector('b').textContent = msg; stage.querySelector('span').textContent = sub;
  $('#side').hidden = true; $('#docTitle').textContent = T('탁본');
  document.body.dataset.ready = '1';
}
async function init() {
  const q = new URLSearchParams(location.search);
  settings = await getSettings(); globalThis.TAKBON_PII.setWords(settings.piiWords);
  integ = !!settings.integClaude && await chrome.permissions.contains({ origins: ['https://claude.ai/*'] }).catch(() => false);
  meTab = await chrome.tabs.getCurrent().catch(() => null);
  rec = await get(q.get('id')).catch(() => null);
  if (!rec) return empty(T('이 캡처를 찾을 수 없어요'), T('도록에서 지워졌을 수 있어요.'));
  k = rec.scale || 1;
  let offY = 0;
  for (const blob of rec.parts) {
    const bitmap = await createImageBitmap(blob), padPx = 2 * k;
    const pii = (rec.pii || []).map(r => ({ t: r.t, ...(r.c ? { c: 1 } : {}), x: r.x * k - padPx, y: r.y * k - padPx - offY, w: r.w * k + 2 * padPx, h: r.h * k + 2 * padPx }))
      .filter(r => r.y + r.h > 0 && r.y < bitmap.height && r.x + r.w > 0 && r.x < bitmap.width);
    const open = (rec.open || []).map(r => { const y = r.y * k - offY, y0 = Math.max(0, y), y1 = Math.min(bitmap.height, y + r.h * k), x0 = Math.max(0, r.x * k), x1 = Math.min(bitmap.width, (r.x + r.w) * k); return y1 - y0 > 2 && x1 - x0 > 2 ? { k: r.k, ...(y < -1 && offY ? { c: 1 } : {}), x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null; }).filter(Boolean);
    parts.push({ states: [{ bitmap, objects: [], pii, open, cov: [], off: { x: 0, y: 0 } }], idx: 0, top: offY });
    offY += bitmap.height;
  }
  try { await Promise.race([document.fonts.load(`600 12px ${FONT}`), sleep(800)]); } catch { }

  document.title = (rec.title || T('캡처')) + ' — ' + T('탁본');
  let host = ''; try { host = new URL(rec.url).host; } catch { }
  $('#docTitle').textContent = rec.title || T('(제목 없음)'); $('#docTitle').title = rec.url;
  $('#docSub').textContent = [host, `${fmtNum(rec.width / k)}×${fmtNum(rec.height / k)}`, when(rec.createdAt).slice(5)].filter(Boolean).join(' · ');
  if (parts.length > 1) {
    $('#parts').hidden = false;
    parts.forEach((_, n) => { const pb = document.createElement('button'); pb.textContent = `${n + 1}/${parts.length}`; pb.dataset.tip = T('아주 길어서 나눠 담은 {n}번째 부분', { n: n + 1 }); pb.onclick = () => selectPart(n); $('#parts').appendChild(pb); });
  }
  const MODES = { full: '전체 페이지', visible: '보이는 화면', region: '범위', element: '요소' };
  const meta = $('#meta'); meta.innerHTML = '';
  const add = (label, value) => { const r = document.createElement('div'); const a = document.createElement('span'); a.textContent = label; const b = document.createElement('span'); b.textContent = value; r.append(a, b); meta.appendChild(r); };
  add(T('주소'), rec.url); add(T('방식'), T(MODES[rec.mode] || rec.mode) + (rec.modal ? ' · ' + T('열린 모달만') : '')); add(T('크기'), `${fmtNum(rec.width / k)}×${fmtNum(rec.height / k)}px · ` + T('그림 {w}×{h}', { w: fmtNum(rec.width), h: fmtNum(rec.height) }));
  if (rec.ctx && rec.ctx.vw) add(T('창'), `${rec.ctx.vw}×${rec.ctx.vh} · ` + T('배율 {x}', { x: +(+rec.ctx.dpr).toFixed(2) }));
  if (rec.range) add(T('위치'), T('위에서 {a}–{b}px · 왼쪽에서 {c}–{d}px', { a: fmtNum(rec.range.y), b: fmtNum(rec.range.y + rec.range.h), c: fmtNum(rec.range.x), d: fmtNum(rec.range.x + rec.range.w) }));
  add(T('시각'), stampTime(rec.createdAt));
  if (rec.el) { add(T('요소'), rec.el.selector); $('#elCopy').hidden = false; }

  Object.assign(exp, { format: settings.format, pdfMode: settings.pdfMode, stamp: settings.stamp, smart: settings.smartBreak });
  bindPick('#fmt', 'format'); bindPick('#pdfMode', 'pdfMode'); bindPick('#scale', 'scale', Number);
  $('#stamp').checked = exp.stamp; $('#stamp').onchange = e => { exp.stamp = e.target.checked; };
  $('#smart').checked = exp.smart; $('#smart').onchange = e => { exp.smart = e.target.checked; };
  exp.links = settings.pdfLinks !== false; $('#links').checked = exp.links; $('#links').disabled = !(rec.links && rec.links.length);
  $('#links').onchange = e => { exp.links = e.target.checked; setSettings({ pdfLinks: exp.links }); };
  $('#fname').value = fileBase();
  $('#sendContext').checked = !!settings.sendContext;
  const auto = q.get('auto');
  const toAi = auto === 'ai' || auto === 'ai-clip';
  switchTab(toAi ? 'ai' : auto === 'download' ? 'file' : settings.panelTab === 'ai' ? 'ai' : 'file');
  setColor(color); setTool('pan'); document.querySelector('.sz[data-v="4"]').click();
  selectPart(0);
  if (settings.autoRedact && rec.pii && rec.pii.length) {
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) { selectPart(i); n += applyPII('redact', true); }
    if (n) toast(T('개인정보로 보이는 {n}곳을 가려 뒀어요. 되돌리려면 Ctrl+Z', { n }), 3500);
  }
  if (document.hidden) document.addEventListener('visibilitychange', () => inkStart(piiPending()), { once: true }); else inkStart(piiPending());
  changed();
  if (integ) await refreshTargets(); else renderSendButtons();
  document.body.dataset.ready = '1';

  if (auto && auto.startsWith('copyfail:')) {               // 바로 복사가 안 됐으면 편집기에서 이어 하게
    const why = auto.slice(9);
    if (why === 'blind' || why === 'ask') { switchTab('file'); if (gate({ ...JOBS.copy, auto: true, run: copyFull })) copyFull(); }
    else toast(T(why === 'big' ? '그림이 너무 길어서 클립보드에 바로 넣지 못했어요. 「AI에 보내기」로 나눠 복사하거나 저장하세요.' : '클립보드에 바로 넣지 못했어요. 「클립보드에 복사」를 눌러 주세요.'), 6000);
  } else if (toAi) await autoSend();                          // 가리지 않은 개인정보가 있으면 그 안에서 멈추고 묻는다. 열린 Claude 탭에 넣었으면 편집기는 뒤에 남는다
  else if (auto === 'download') save(true);
}
init();
