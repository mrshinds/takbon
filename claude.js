/* Claude에 보낼 조각 만들기
 * Claude는 한도보다 큰 이미지를 비율 그대로 줄여서 본다. 세로로 긴 캡처는 폭까지 같이 줄어 글자가 뭉개지므로
 * 한도 이내의 조각으로 미리 나눈다. 시각 토큰 = ceil(w/28) × ceil(h/28)
 * - 2000px: 대화에 이미지가 20장을 넘으면 모든 이미지가 한 변 2000px 이하여야 한다(API 규칙, Claude Code 세션도 같음)
 * - 2576px·4784토큰: Opus 4.7 이후·Fable 5 등 고해상도 모델의 최대
 * - 1568px·1568토큰: 그 밖의 모델 */
export const PROFILES = {
  '2000': { edge: 2000, tokens: 4784 },
  '2576': { edge: 2576, tokens: 4784 },
  '1568': { edge: 1568, tokens: 1568 }
};
export const LABEL_H = 22;          // 조각 위쪽 번호 띠 높이(px)
const OVERLAP = 32;                 // 조용한 줄을 못 찾아 글자를 가로질러 자를 때 다음 조각과 겹칠 높이(px)
const cells = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28);
export const fits = (w, h, p) => w <= p.edge && h <= p.edge && cells(w, h) <= p.tokens;

/** 한 장(파트)의 조각 계획. W·H는 이미지 픽셀, k는 화면 배율(1 CSS px = k 이미지 px) */
export function plan(W, H, k, p, labels) {
  let scale = Math.min(1, 1 / k, p.edge / W);            // 화면에 보이던 크기(1배율)가 기준. 키우지는 않는다
  let w = Math.max(1, Math.round(W * scale));
  while (Math.ceil(w / 28) * 12 > p.tokens && w > 200) { scale *= 0.92; w = Math.round(W * scale); }  // 아주 넓으면 조각이 최소 336px은 되게
  let h = Math.max(1, Math.round(H * scale));
  const lh = labels ? LABEL_H : 0;                        // 번호 띠를 붙일 거면 그 높이까지 한도에 넣는다
  if (fits(w, h + lh, p)) return { scale, w, h, tileH: h, count: 1 };
  // 한도를 조금만 넘으면 나누지 않고 살짝 줄인다(최대 20%)
  for (let s = scale * 0.99; s >= scale * 0.8; s *= 0.985) {
    const w2 = Math.round(W * s), h2 = Math.round(H * s);
    if (fits(w2, h2 + lh, p)) return { scale: s, w: w2, h: h2, tileH: h2, count: 1 };
  }
  const rows = Math.floor(p.tokens / Math.ceil(w / 28));
  const tileH = Math.min(p.edge, rows * 28) - lh;
  return { scale, w, h, tileH, count: Math.ceil(h / tileH) };
}

/** 나눌 자리 찾기: 위아래 줄이 서로 똑같은 "조용한 띠"(여백·세로 테두리만 지나는 곳)를 찾는다.
 *  글자나 사진이 지나는 줄은 바로 윗줄과 달라지므로 걸러진다. 여러 띠 가운데 넓은 띠(문단·구역 사이)를 고르되,
 *  조각이 너무 짧아지지 않게 아래쪽에 가까운 띠를 조금 더 쳐준다. 못 찾으면 end를 그대로 돌려준다 */
export function findBreak(ctx, start, end) {
  const w = ctx.canvas.width, range = Math.floor((end - start) * 0.22);
  if (range < 16) return end;
  const d = ctx.getImageData(0, end - range, w, range).data;
  const step = Math.max(2, Math.floor(w / 700));
  const same = (a, b) => {
    let diff = 0, n = 0;
    for (let x = 0; x < w; x += step, n++) {
      const i = (a * w + x) * 4, j = (b * w + x) * 4;
      if (Math.abs(d[i] - d[j]) > 8 || Math.abs(d[i + 1] - d[j + 1]) > 8 || Math.abs(d[i + 2] - d[j + 2]) > 8) diff++;
    }
    return diff <= n * 0.004;
  };
  let best = null;
  for (let row = range - 1; row > 0; row--) {
    if (!same(row, row - 1)) continue;
    let top = row - 1;
    while (top > 0 && row - top < 160 && same(top, top - 1)) top--;
    const h = row - top;
    if (h >= 5) {
      const mid = Math.round((row + top) / 2);
      const score = Math.min(h, 48) - (range - mid) / range * 12;
      if (!best || score > best.score) best = { score, y: end - range + mid };
    }
    row = top;
  }
  return best ? best.y : end;
}

/** 조각 경계 계산: [{y0, y1, overlap}] (조각 좌표 = 이미지 × scale) */
export function cuts(ctx, H, tileH) {
  const out = [];
  for (let y = 0; y < H;) {
    let end = Math.min(y + tileH, H), ov = 0;
    if (end < H) {
      const b = findBreak(ctx, y, end);
      if (b < end) end = Math.max(y + Math.floor(tileH * 0.6), b);
      else ov = OVERLAP;                                   // 글자를 가로질러 자를 수밖에 없으면 다음 조각과 겹치게
    }
    out.push({ y0: y, y1: end, overlap: ov });
    if (end >= H) break;
    y = end - ov;
  }
  return out;
}

export const fmtNum = n => Math.round(n).toLocaleString('en-US');

/** 조각 위에 번호 띠 그리기 */
export function drawLabel(ctx, w, text, font) {
  ctx.fillStyle = '#25231f'; ctx.fillRect(0, 0, w, LABEL_H);
  ctx.fillStyle = '#ffffff'; ctx.font = `600 12px ${font}`; ctx.textBaseline = 'middle';
  let t = text;
  while (t.length > 12 && ctx.measureText(t).width > w - 16) t = t.slice(0, -2);
  if (t !== text) t = t.slice(0, -1) + '…';
  ctx.fillText(t, 8, LABEL_H / 2 + 0.5);
}

/* 글로 보내는 정보에도 개인정보·비밀 키가 섞이지 않게 가린다(이미지 쪽 찾기 규칙과 같은 계열) */
const MASKS = [
  /\b(?:sk|pk|rk)[-_](?:ant[-_]|live[-_]|test[-_]|proj[-_])?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}|\bAKIA[0-9A-Z]{16}\b|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}|\b(?:sbp|sb_secret|sb_publishable|re|xox[bap])_[A-Za-z0-9_-]{16,}/g,
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g,
  /(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g,
  /(?<!\d)\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}(?!\d)/g,
  /(?<!\d)(?:\+82[-\s]?)?0?1[016789][-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)|(?<!\d)0(?:2|[3-6]\d)[-.\s]\d{3,4}[-.\s]\d{4}(?!\d)/g
];
export function maskText(t) {
  if (!t) return t;
  for (const re of MASKS) t = t.replace(re, m => m.replace(/[A-Za-z0-9]/g, '•'));
  return t.replace(/([?&](?:token|access_token|id_token|key|api_key|apikey|secret|password|pw|auth|session|sig|signature|code)=)[^&#\s]+/gi, '$1•••');
}

import { t as T } from './i18n.js';
const MODES = { full: '전체 페이지', visible: '보이는 화면', region: '범위', element: '요소' };
const pad = n => String(n).padStart(2, '0');
export function when(ms) { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }

/** Claude에 함께 보낼 짧은 설명(입력창·context.md 공용) */
export function contextText(rec, tiles, { el = true, heading = '', mask = true, total = 0 } = {}) {
  const out = contextRaw(rec, tiles, { el, heading, total });
  return mask ? maskText(out) : out;
}
function contextRaw(rec, tiles, { el, heading, total }) {
  const c = rec.ctx || {}, k = rec.scale || 1;
  const L = [];
  if (heading) L.push(heading);
  L.push(`[${T('탁본')}] ${rec.title || T('(제목 없음)')}`, rec.url);
  const size = `${fmtNum(rec.width / k)}×${fmtNum(rec.height / k)}px`;
  const win = c.vw ? ' · ' + T('창 {w}×{h}, 배율 {x}', { w: c.vw, h: c.vh, x: +(+c.dpr).toFixed(2) }) : '';
  L.push(T('{mode} 캡처', { mode: T(MODES[rec.mode] || rec.mode) }) + ` · ${size}${win} · ${when(rec.createdAt)}`);
  if (rec.modal) L.push(T('열린 모달: 모달 속을 끝까지 펼쳐 모달 틀만 담음(뒤쪽 페이지는 가림)'));
  const g = rec.range;
  if (g && (rec.mode === 'region' || rec.mode === 'element')) L.push(T('페이지 속 위치: 위에서 {a}–{b}px, 왼쪽에서 {c}–{d}px', { a: fmtNum(g.y), b: fmtNum(g.y + g.h), c: fmtNum(g.x), d: fmtNum(g.x + g.w) }));
  if (tiles && tiles.length > 1) L.push(T(total > tiles.length ? '그림 {n}장(전체 {m}장 가운데 앞부분), 위에서 아래 순서:' : '그림 {n}장, 위에서 아래 순서:', { n: tiles.length, m: total }) + ' ' + tiles.map((t, i) => `${i + 1}) ${fmtNum(t.cssY0)}–${fmtNum(t.cssY1)}px`).join(' '));
  if (el && rec.el) L.push('', elementText(rec.el, false, false));
  return L.join('\n');
}

export function elementText(e, full = false, mask = true) {
  const out = elementRaw(e, full);
  return mask ? maskText(out) : out;
}
function elementRaw(e, full) {
  const L = [T('고른 요소:') + ` \`${e.selector}\` (${e.size}${e.children ? ', ' + T('자식 {n}개', { n: e.children }) : ''})`];
  if (e.parents && e.parents.length) L.push(T('부모:') + ' ' + e.parents.join(' ← '));
  if (e.text) L.push(T('글자:') + ` "${e.text}"`);
  const keep = full ? Object.entries(e.attrs || {}) : Object.entries(e.attrs || {}).filter(([a]) => /^(id|class|role|href|type|name|aria-|data-test)/.test(a));
  if (keep.length) L.push(T('속성:') + ' ' + keep.map(([a, v]) => `${a}="${v}"`).join(' '));
  const css = Object.entries(e.css || {});
  if (css.length) L.push(T('스타일:') + ' ' + css.map(([a, v]) => `${a}: ${v}`).join('; '));
  if (full && e.html) L.push('', '```html', e.html, '```');
  else if (e.html) L.push('HTML: ' + (e.html.length > 500 ? e.html.slice(0, 500) + ' …' : e.html));
  return L.join('\n');
}
