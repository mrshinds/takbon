/* npm 「찾아서 가리고 찍기」의 페이지 쪽 파일을 만든다: 확장의 규칙(pii.js · label.js)과 찾는 함수(content.js의 scanPII)를 그대로 옮기고,
 * 서버에서 달라지는 곳만 바꾼다. 바꿀 자리를 찾지 못하면 멈춘다 — 확장이 바뀌면 여기도 다시 보라는 뜻이다.
 * 사용: node scripts/shot/build.mjs [--check] */
import { readFileSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '../..'), OUT = join(ROOT, 'mcp/shot/page.js');
const read = f => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const content = read('content.js'), from = content.indexOf('  function scanPII(skip, words) {'), to = content.indexOf('  /* ---------- 복사하기 전 확인');
if (from < 0 || to < from) throw new Error('content.js에서 scanPII를 찾지 못했습니다');
let scan = content.slice(from, to).trimEnd();
const swap = (what, a, b, times = 1) => { const n = scan.split(a).length - 1; if (n !== times) throw new Error(`「${what}」: 바꿀 자리가 ${n}곳입니다(${times}곳이어야 합니다)`); scan = scan.split(a).join(b); };

swap('찾을 범위를 창이 아니라 찍을 네모로', 'function scanPII(skip, words) {', 'function scanPII(skip, words, box) {');
swap('범위와 따라갈 글', 'const rects = [], open = [], t0 = performance.now(), W = innerWidth, H = innerHeight;', 'const rects = [], open = [], live = [], docs = [], odd = {}, t0 = performance.now(), { x0: X0, y0: Y0, x1: W, y1: H } = box;');
swap('이름표로 찾는 종류에 메신저', "'password', 'secret'].filter(", "'password', 'secret', 'messenger'].filter(");
swap('모든 글을 살펴본다', "const GATE = /[\\d@０-９]|pass|pw|비번|비밀 ?번호|암호|패스워드/i;", 'const GATE = /\\S/;');
swap('살펴볼 양', 'seenNodes > 80000 || rects.length >= 1500 || performance.now() - t0 > 1500', 'seenNodes > 400000 || rects.length >= 20000 || performance.now() - t0 > 15000');
swap('범위에 걸친 것만', 'if (r.width >= 2 && r.height >= 2 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H)', 'if (r.right > X0 && r.bottom > Y0 && r.left < W && r.top < H)');
swap('가까이 있는 요소', 'r.right + ox > -300 && r.left + ox < W + 300 && r.bottom + oy > -300 && r.top + oy < H + 300', 'r.right + ox > X0 - 2000 && r.left + ox < W + 2000 && r.bottom + oy > Y0 - 2000 && r.top + oy < H + 2000');
swap('바닥글의 연락처도 가린다', "const company = (type, text, el) => (type === 'email' || (type === 'phone' && !/^\\D*(?:82\\D*)?0?1[016789]/.test(text))) && !!el.closest('footer,[role=\"contentinfo\"],#footer');", 'const company = () => false;');
swap('바닥글의 이름표도 본다', "const FOOT = 'footer,[role=\"contentinfo\"],#footer';", "const FOOT = ':not(*)';");
swap('여백 · 그림자까지 덮고, 따라갈 글로 적는다', 'lines.forEach((v, i) => push(type, v, i > 0));', 'const g = glow(el, css, up); if (g.odd) odd[type] = (odd[type] || 0) + 1; if (lines.length) live.push({ of: range, d, g: g.by(lines[0].height) }); lines.forEach((v, i) => push(type, grow(v, g.by(v.height)), i > 0));');
swap('지금 숨은 글도 따라간다(찍는 사이에 나타날 수 있다)', "        if (!el || !seen(el)) return false;\n        const from", "        if (el && !seen(el)) { const z = T.at(b - 1), r = d.createRange(); r.setStart(p[1], a - p[0]); r.setEnd(z[1], b - z[0]); live.push({ of: r, d, el, g: glow(el, css, up).by(20) }); }\n        if (!el || !seen(el)) return false;\n        const from");
swap('입력칸도 따라간다', "if (v) { push(type, v, more); marked.set(el, []); } };", "if (v) { live.push({ of: el, d, g: [1, 1, 1, 1] }); push(type, grow(v, [1, 1, 1, 1]), more); marked.set(el, []); } };");
swap('이름표가 있는 입력칸도 따라간다', "shown(el, el.getBoundingClientRect()); if (r) push(k.t, r);", "shown(el, el.getBoundingClientRect()); if (r) { live.push({ of: el, d, g: [1, 1, 1, 1] }); push(k.t, grow(r, [1, 1, 1, 1])); }");
swap('짧은 값과 안내 글도 본다', 'if (x.v.length >= 7 || PII.hasWord(x.v))', 'if (x.v.length >= 4 || PII.hasWord(x.v))');
swap('빈 칸의 안내 글', "const val = el => el.tagName === 'SELECT' ? (el.selectedOptions[0] ? el.selectedOptions[0].text.trim() : '') : el.value.trim();", "const val = el => el.tagName === 'SELECT' ? (el.multiple || el.size > 1 ? [...el.options].map(o => o.text.trim()).join('\\u0000') : el.selectedOptions[0] ? el.selectedOptions[0].text.trim() : '') : el.value.trim() || (el.placeholder || '').trim();");
swap('단추에 적힌 글', "(tag === 'INPUT' && (TYPED.test(n.type) || n.type === 'date'))", "(tag === 'INPUT' && (TYPED.test(n.type) || /^(?:date|button|submit|reset)$/.test(n.type)))");
swap('투명한 글자만 건너뛴다(3.5의 식은 검은 글자도 투명하다고 본다)', '/, 0\\)$/.test(css(n).webkitTextFillColor)', '/^rgba\\(.*, 0\\)$/.test(css(n).webkitTextFillColor)');
swap('읽지 못한 자리: 범위', 'v.right > 0 && v.bottom > 0 && v.left < W && v.top < H) open.push', 'v.right > X0 && v.bottom > Y0 && v.left < W && v.top < H) open.push');
swap('읽지 못한 그림의 크기', "cannot('image', n, 240, 120);", "{ cannot('image', n, 60, 14); if (tag === 'IMG' && !n.naturalWidth && n.alt) whole(n, n.alt); }");
swap('읽지 못한 프레임의 크기', "cannot('frame', n, 40, 40)", "cannot('frame', n, 24, 14)", 2);
swap('섀도 루트(닫힌 것까지)', "else if (n.shadowRoot || tag.includes('-')) {\n            let sh = n.shadowRoot; try { sh = sh || (chrome.dom && chrome.dom.openOrClosedShadowRoot(n)); } catch { }", 'else {\n            const sh = n.shadowRoot || TAKBON_CLOSED.get(n);');
swap('요소마다 더 볼 것', 'const tag = n.tagName;\n', 'const tag = n.tagName; extra(n, tag);\n');
swap('문서 모으기', '      const inputs = [], lines = new Set();\n', '      docs.push(root === d.body ? d : root);\n      const inputs = [], lines = new Set();\n');
swap('나란한 조각 잇기', '      if (inputs.length) fields(inputs);\n', '      for (const b of rows) { if (late()) break; joined(b); }\n      if (inputs.length) fields(inputs);\n');
swap('돌려주는 것', 'return { rects, cut, open };', 'return { rects, cut, open, live, docs, odd };');
/* 크기를 바꾼(zoom · scale) 삽입 화면: 자리에 배율까지 곱한다 */
swap('배율 받기', 'function doc(root, d, ox, oy, frame, depth) {', 'function doc(root, d, ox, oy, frame, depth, sx = 1, sy = 1) {');
swap('배율 곱하기', 'L += ox; R += ox; T += oy; B += oy;', 'L = L * sx + ox; R = R * sx + ox; T = T * sy + oy; B = B * sy + oy;');
swap('배율이 있으면 가까운지 따지지 않는다', 'const near = el => { const r', 'const near = el => { if (sx !== 1 || sy !== 1) return true; const r');
swap('삽입 화면의 자리', "const r = n.getBoundingClientRect(), c = css(n), v = shown(n, r);\n            if (v) doc(sub.body, sub, ox + r.left + n.clientLeft + parseFloat(c.paddingLeft || 0), oy + r.top + n.clientTop + parseFloat(c.paddingTop || 0), v, depth + 1);", "const r = n.getBoundingClientRect(), v = shown(n, r), f = TAKBON_FRAME(n);\n            if (v && !f) { cannot('frame', n, 24, 14); continue; }                       // 돌린 삽입 화면은 자리를 맞출 수 없다\n            if (v) doc(sub.body, sub, ox + sx * f[0], oy + sy * f[1], v, depth + 1, sx * f[2], sy * f[3]);");
swap('섀도 루트에도 배율', 'if (sh) doc(sh, d, ox, oy, frame, depth);', 'if (sh) doc(sh, d, ox, oy, frame, depth, sx, sy);');
swap('더 보는 함수', '      const walker = d.createTreeWalker(', `      /* 상자 전체를 덮는다(글자마다의 자리를 알 수 없는 것) */
      function whole(el, text, unsure) {
        const f = PII.find(text, skip); if (!f.length || !near(el) || !seen(el)) return;
        const v = shown(el, el.getBoundingClientRect()); if (!v || v.right <= X0 || v.bottom <= Y0 || v.left >= W || v.top >= H) return;
        live.push({ of: el, d, g: [2, 2, 2, 2] }); push(f[0][0], grow(v, [2, 2, 2, 2]), unsure); if (unsure) odd[f[0][0]] = (odd[f[0][0]] || 0) + 1;
      }
      const rows = [], url = s => /url\\(/.test(s || '');
      function extra(n, tag) {
        if (n.nodeType !== 1 || !near(n)) return;
        const c = css(n);
        if (url(c.backgroundImage)) cannot('image', n, 60, 14);                       // 배경 그림
        if (tag === 'svg' && n.querySelector('path,image,use,polygon')) cannot('image', n, 60, 14);   // 글자를 선으로 그렸을 수 있다
        const add = ['::before', '::after'].map(p => { const q = view.getComputedStyle(n, p); if (q.content === 'none' || q.content === 'normal') return ''; if ((url(q.content) || url(q.backgroundImage)) && parseFloat(q.width) >= 60 && parseFloat(q.height) >= 14) cannot('image', n, 0, 0); return said(q.content, n); });
        if (add[0] || add[1]) { const own = n.textContent.length < 300 ? n.textContent : ''; const t = add[0] + own + add[1]; if (PII.find(t, skip).some(([, a, b]) => a < add[0].length || b > add[0].length + own.length)) whole(n, t, true); }   // 스타일로 넣은 글은 자리를 정확히 알 수 없다
        const k = n.childElementCount; if (k > 1 && k <= 40 && !/^(?:TBODY|THEAD|TABLE|SELECT)$/.test(tag)) { const s = n.textContent; if (s.length >= 4 && s.length <= 240) rows.push(n); }
      }
      const said = (s, n) => [...s.matchAll(/"((?:[^"\\\\]|\\\\.)*)"|attr\\(\\s*([\\w-]+)[^)]*\\)/g)].map(m => m[2] ? n.getAttribute(m[2]) || '' : m[1].replace(/\\\\(.)/g, '$1')).join('');
      /* 칸마다 나뉜 조각(010 | 1234 | 5678): 같은 줄에 바짝 붙은 것끼리 이어서 본다 */
      function joined(box) {
        const pieces = []; let text = '', was = null; const w = d.createTreeWalker(box, NodeFilter.SHOW_TEXT), r = d.createRange();
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!n.nodeValue.trim() || SKIP.test(n.parentElement?.tagName || '')) continue;
          r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (!q.width) continue;
          if (was && !(Math.min(was.bottom, q.bottom) - Math.max(was.top, q.top) > .5 * Math.min(was.height, q.height) && q.left - was.right < 1.2 * q.height && q.left - was.right > -3)) text += '\\u0000';
          pieces.push([text.length, n]); text += n.nodeValue; was = q;
        }
        if (pieces.length < 2) return;
        const T = { text, pieces, at: pos => { let i = pieces.length - 1; while (i > 0 && pieces[i][0] > pos) i--; return pieces[i]; } };
        for (const [type, a, b] of PII.find(text, skip)) if (/^(?:phone|rrn|card|email|account|messenger|link|word)$/.test(type) && T.at(a) !== T.at(b - 1) && !(type === 'account' && coded(T.at(a)[1].parentElement))) {
          /* 조각 하나에서 이미 찾은 것은 다시 세지 않는다. 표의 칸은 칸 전체가 번호의 조각일 때만 잇는다 */
          const used = pieces.filter(([at, n]) => at < b && at + n.nodeValue.length > a), fresh = used.every(([, n]) => !(marked.get(n) || []).length) && (box.tagName !== 'TR' || (!text.slice(used[0][0], a).trim() && !text.slice(b, used[used.length - 1][0] + used[used.length - 1][1].nodeValue.length).trim()));
          if (fresh) markText(type, T, a, b);
        }
      }

      const walker = d.createTreeWalker(`);

const HEAD = `/* 이 파일은 scripts/shot/build.mjs가 만든다. 직접 고치지 않는다.
 * 크롬 확장 탁본의 찾기 규칙(pii.js · label.js · content.js)에 서버용 규칙을 얹은 것으로, 찍을 페이지 쪽에서 돈다. 네트워크를 쓰지 않는다 */
'use strict';
globalThis.TAKBON_CLOSED = new WeakMap();
/** 삽입 화면의 안쪽 좌표를 바깥 좌표로 옮기는 값 [왼, 위, 가로 배율, 세로 배율]. 돌리거나 비튼 것이면 null */
globalThis.TAKBON_FRAME = f => {
  const view = f.ownerDocument.defaultView, c = view.getComputedStyle(f), r = f.getBoundingClientRect(), w = f.contentWindow;
  for (let n = f; n; n = n.parentElement || (n.getRootNode().host || null)) { const q = view.getComputedStyle(n), m = q.transform === 'none' ? null : new DOMMatrixReadOnly(q.transform); if (m && (!m.is2D || Math.abs(m.b) > 1e-4 || Math.abs(m.c) > 1e-4 || m.a <= 0 || m.d <= 0) || (q.rotate && q.rotate !== 'none')) return null; }
  if (!f.offsetWidth || !f.offsetHeight || !w || !w.innerWidth || !w.innerHeight) return [r.left, r.top, 1, 1];
  const px = v => parseFloat(v) || 0, kx = r.width / f.offsetWidth, ky = r.height / f.offsetHeight, l = f.clientLeft + px(c.paddingLeft), t = f.clientTop + px(c.paddingTop);
  const near1 = v => Math.abs(v - 1) < .02 ? 1 : v, sx = near1((f.clientWidth - px(c.paddingLeft) - px(c.paddingRight)) * kx / w.innerWidth), sy = near1((f.clientHeight - px(c.paddingTop) - px(c.paddingBottom)) * ky / w.innerHeight);
  return [r.left + l * kx, r.top + t * ky, sx, sy];
};
`;
const SCAN = `/* ---------- 화면에서 찾기(content.js) ---------- */
globalThis.TAKBON_SCAN = (() => {
  const PII = globalThis.TAKBON_PII, LABEL = globalThis.TAKBON_LABEL;
  ${content.match(/const SEEN = \{[^\n]*/)[0]}
  ${content.match(/const seen = el => el\.checkVisibility[^\n]*/)[0]}
  ${content.match(/const SKIP = \/\^\(SCRIPT[^\n]*/)[0].replace('|NOSCRIPT', '')}   // 스크립트를 끈 페이지에서는 NOSCRIPT의 글이 보인다
  ${content.match(/const TYPED = [^\n]*/)[0]}
  const grow = (v, [l, t, r, b]) => ({ left: v.left - l, top: v.top - t, right: v.right + r, bottom: v.bottom + b, width: v.width + l + r, height: v.height + t + b });
  /** 글자 상자 밖으로 나온 획 · 그림자까지 덮을 여백 [왼, 위, 오른, 아래]. odd = 다른 자리에 비친 글(반사)이 있다 */
  function glow(el, css, up) {
    let l = 0, t = 0, r = 0, b = 0, odd = false;
    const add = s => { for (const one of s.replace(/(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\\([^)]*\\)/g, '').split(',')) { const n = (one.match(/-?[\\d.]+px/g) || []).map(parseFloat); if (n.length > 1) { const w = (n[2] || 0) * 1.5; l = Math.max(l, w - n[0]); r = Math.max(r, w + n[0]); t = Math.max(t, w - n[1]); b = Math.max(b, w + n[1]); } } };
    const c = css(el); if (c.textShadow !== 'none') add(c.textShadow);
    const pen = parseFloat(c.webkitTextStrokeWidth) || 0, size = parseFloat(c.fontSize) || 16, lean = c.fontStyle !== 'normal' ? .25 : .08;
    for (let n = el; n; n = up(n)) { const q = css(n); if (n.tagName === 'MARQUEE') { const m = 50 * (n.scrollAmount || 6) / Math.max(n.trueSpeed ? 1 : 60, n.scrollDelay || 85) + 4; if (/^(?:up|down)$/i.test(n.direction)) { t = Math.max(t, m); b = Math.max(b, m); } else { l = Math.max(l, m); r = Math.max(r, m); } }   // 흐르는 글은 그려진 자리가 몇 장면 앞서 있을 수 있다\n      if (q.textDecorationLine !== 'none') { b = Math.max(b, size * .3); t = Math.max(t, size * .1); } for (const m of (q.filter || '').matchAll(/drop-shadow\\(((?:[^()]|\\([^)]*\\))*)\\)/g)) add(m[1]); if (q.webkitBoxReflect && q.webkitBoxReflect !== 'none') odd = true; }
    return { odd, by: h => { const k = Math.max(2, h * .1, size * .08) + pen; return [l + Math.max(k, size * lean), t + k, r + Math.max(k, size * lean), b + k]; } };
  }
${scan}
  return scanPII;
})();
`;
const extra = readFileSync(join(HERE, 'extra.js'), 'utf8'), run = readFileSync(join(HERE, 'run.js'), 'utf8');
const all = [HEAD, read('pii.js'), read('label.js'), extra, SCAN, run].map(s => s.trimEnd() + '\n').join('\n');
if (process.argv.includes('--check')) { let now = ''; try { now = readFileSync(OUT, 'utf8'); } catch { } if (now !== all) { console.error('mcp/shot/page.js가 지금 규칙과 다릅니다. node scripts/shot/build.mjs를 돌리세요'); process.exit(1); } console.log('같음'); }
else { writeFileSync(OUT, all); console.log('mcp/shot/page.js', all.length); }
