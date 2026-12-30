(() => {
  if (window.__takbon) return;
  const st = (window.__takbon = { saved: new Map(), styleEl: null, scroller: null, orig: null, hiddenBottom: [], outside: [], target: null, opts: {}, modal: null, corners: [], floatLow: [] });
  const ACCENT = '#d9533b', NAVY = '#25231f'; // 고르는 테두리는 인주색, 꼬리표는 먹색
  /* 화면 말: 설정의 화면 언어를 따른다(lang/pick.js) */
  let LANG = TAKBON_PICK('auto', chrome.i18n.getUILanguage());
  chrome.storage.sync.get('lang').then(o => { LANG = TAKBON_PICK(o.lang, chrome.i18n.getUILanguage()); }).catch(() => {});
  const t = (ko, v) => TAKBON_SAY(LANG, ko, v);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const raf2 = () => Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), sleep(150)]);

  /* ---------- 스크롤 대상 ---------- */
  const setScroll = y => { if (st.scroller) st.scroller.scrollTop = y; else if (!st.modal) window.scrollTo(window.scrollX, y); };   // 모달이 떠 있으면 창은 건드리지 않는다
  const getScroll = () => (st.scroller ? st.scroller.scrollTop : st.modal ? 0 : window.scrollY);

  function findInnerScroller() {
    let best = null, bestScore = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (el.scrollHeight - el.clientHeight < 80) continue;
      if (!/(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY)) continue;
      const r = el.getBoundingClientRect();
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (w <= 0 || h <= 0 || w * h < innerWidth * innerHeight * 0.4) continue;
      if (w * h > bestScore) { bestScore = w * h; best = el; }
    }
    return best;
  }

  /* ---------- 열린 모달 ----------
   * 모달(대화 상자)이 떠 있으면 사용자가 보는 것은 모달이다. 창은 그대로 두고 모달 속 스크롤 상자를 펼쳐 찍은 뒤 모달 틀로 잘라 낸다.
   * 모달로 보는 것: ① showModal()로 연 <dialog> ② aria-modal="true"·role="dialog" 가운데 화면을 막고 있는 것
   *   (배경막이 깔렸거나, 화면을 다 덮는 고정 층에 싸여 있거나, aria-modal이면서 긴 페이지의 스크롤이 잠겼을 때)
   * ③ 표시가 없어도 화면 가운데의 고정 층이 배경막 위에 떠 있을 때.
   * 페이지 스크롤 잠금(overflow:hidden)은 사용자 스크롤만 막고 스크립트 scrollTo는 먹으므로, 창을 내려 보기 전에 먼저 본다 */
  const SEEN = { opacityProperty: true, visibilityProperty: true };
  const seen = el => el.checkVisibility ? el.checkVisibility(SEEN) : el.getClientRects().length > 0;
  const visOf = r => { const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return w > 0 && h > 0 ? { w, h } : null; };
  const fullBox = r => { const v = visOf(r); return !!v && v.w >= innerWidth * 0.9 && v.h >= innerHeight * 0.9; };   // 화면을 (거의) 다 덮는가
  const posOf = el => getComputedStyle(el).position;
  const solidBox = el => { const r = el.getBoundingClientRect(); return r.width >= 4 && r.height >= 4; };
  /* 배경막 같은 덮개: 화면을 다 덮고 속에 보이는 것이 없다 */
  const backdropish = el => fullBox(el.getBoundingClientRect()) && ![...el.children].some(c => solidBox(c) && seen(c));
  function tinted(el) {                                   // 반투명하게 칠했는가(rgba 배경, 불투명 배경 + opacity, 배경 흐림)
    const cs = getComputedStyle(el), m = cs.backgroundColor.match(/[\d.]+/g), a = m ? (m.length > 3 ? +m[3] : 1) : 0;
    if (cs.backdropFilter && cs.backdropFilter !== 'none') return true;
    return a > 0 && (a < 1 || +cs.opacity < 1);
  }
  function rootLocked() {                                 // 페이지 스크롤이 잠겼는가(html, 또는 html이 visible일 때 body의 overflow)
    const h = getComputedStyle(document.documentElement).overflowY, b = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    return /hidden|clip/.test(h) || (h === 'visible' && /hidden|clip/.test(b));
  }
  /* (x, y)에서 top(모달) 바로 아래 깔린 것이 배경막인가: 모달과 그 조상을 건너뛰고 처음 만나는 것이 반투명 덮개여야 한다 */
  function scrimAt(x, y, top) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === document.documentElement || el === document.body) return null;
      if (top.contains(el) || el.contains(top) || !seen(el)) continue;
      return backdropish(el) && tinted(el) ? el : null;
    }
    return null;
  }
  /* 화면에 드러난 상자: 자신이 크기 0이면(속이 모두 고정 층인 감싸개) 보이는 자손 가운데 가장 큰 것 */
  function shownBox(el) {
    if (!seen(el)) return null;
    let best = null, area = 0, n = 0;
    for (const c of [el, ...el.querySelectorAll('*')]) {
      if (++n > 3000) break;
      const r = c.getBoundingClientRect(), v = visOf(r);
      if (v && v.w >= 40 && v.h >= 40 && v.w * v.h > area && (c === el || seen(c))) { area = v.w * v.h; best = r; }
      if (c === el && best) break;
    }
    return best;
  }
  /* 모달을 감싼 층: 위로 올라가며 모달(과 배경막·빈 상자)만 품은 조상까지 R로 넓힌다. 다른 내용을 품은 조상(앱 틀)에서 멈춘다.
   * layer: 그 사이 또는 모달 속에 화면을 다 덮는 고정 층이 있으면 그것 */
  function layerOf(D) {
    // 화면을 다 덮고 누르는 것을 막는 고정 층(pointer-events:none인 알림·쿠키 막대 틀은 페이지를 막지 않는다)
    const blocking = el => { const cs = getComputedStyle(el); return cs.position === 'fixed' && cs.pointerEvents !== 'none' && fullBox(el.getBoundingClientRect()); };
    // 모달 곁에 띄워 놓은 작은 단추(닫기·위로)는 다른 내용으로 치지 않는다
    const minor = c => { const p = posOf(c); if (p !== 'absolute' && p !== 'fixed') return false; const r = c.getBoundingClientRect(); return r.width * r.height < innerWidth * innerHeight * 0.05; };
    let R = D, layer = blocking(D) ? D : null;
    for (let child = D, n = D.parentElement; !layer && n && n !== document.body && n !== document.documentElement; child = n, n = n.parentElement) {
      if ([...n.children].some(c => c !== child && solidBox(c) && seen(c) && !backdropish(c) && !minor(c))) break;
      R = n;
      if (blocking(n)) layer = n;
    }
    if (!layer) {
      let k = 0;
      for (const el of D.querySelectorAll('*')) { if (++k > 2000) break; if (blocking(el) && seen(el)) { layer = el; break; } }
    }
    return { R, layer };
  }
  function findModal() {
    if (!document.body) return null;
    const de = document.documentElement, found = [];
    const tall = Math.max(de.scrollHeight, document.body.scrollHeight) > innerHeight + 8, locked = rootLocked();
    for (const D of document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]')) {
      const box = shownBox(D);
      if (!box) continue;
      const cx = (Math.max(box.left, 0) + Math.min(box.right, innerWidth)) / 2, cy = (Math.max(box.top, 0) + Math.min(box.bottom, innerHeight)) / 2;
      let ok = false;
      try { ok = D.localName === 'dialog' && D.matches(':modal'); } catch { }
      const { R, layer } = layerOf(D);
      ok = ok || !!layer || !!scrimAt(cx, cy, D) || (D.getAttribute('aria-modal') === 'true' && locked && tall);
      if (ok) found.push({ D, R, cx, cy });
    }
    if (found.length) {                                  // 여럿이면 맨 위에 보이는 것(가운데를 차지한 것), 그중 문서에서 나중 것
      const top = found.filter(f => { const el = document.elementFromPoint(f.cx, f.cy); return el && (f.D.contains(el) || f.R.contains(el)); });
      return (top.length ? top : found).pop();
    }
    const cx = innerWidth / 2, cy = innerHeight / 2, T = document.elementFromPoint(cx, cy);
    if (!T || T === de || T === document.body) return null;
    let P = null;
    for (let n = T; n && n !== document.body && n !== de; n = n.parentElement) if (posOf(n) === 'fixed') { P = n; break; }   // 가장 가까운 고정 조상
    if (!P || !scrimAt(cx, cy, T)) return null;
    return { D: P, R: layerOf(P).R, cx, cy };
  }
  /* 모달 속 스크롤 상자: 내용이 넘치는 것 가운데 화면에 드러난 넓이가 가장 큰 것(좁은 모달도 고르게 넓이 하한은 두지 않는다) */
  function modalScroller(R) {
    let best = null, area = 0, n = 0;
    for (const el of [R, ...R.querySelectorAll('*')]) {
      if (++n > 6000) break;
      if (/^(TEXTAREA|SELECT|INPUT|IFRAME)$/.test(el.tagName) || el.scrollHeight - el.clientHeight < 8) continue;
      if (!/(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY)) continue;
      const v = visOf(el.getBoundingClientRect());
      if (!v || v.w < 40 || v.h < 40 || !seen(el)) continue;
      if (v.w * v.h > area) { area = v.w * v.h; best = el; }
    }
    return best;
  }
  /* 모달 틀: 대화 상자에서 스크롤 상자로 내려가며 처음 만나는 「화면을 다 덮지 않는」 상자.
   * 그런 것이 없으면(화면 전체가 스크롤되는 모달) 속으로 내려가 가장 큰 상자. 찾은 상자를 품은 틀이 있으면 그 틀까지 넓힌다 */
  function frameOf(D, R, sc) {
    const box = el => { const r = el.getBoundingClientRect(); return r.width >= 8 && r.height >= 8 ? r : null; };
    const real = el => { const r = box(el); return !!r && seen(el) && !fullBox(r); };
    let F = null, from = D;
    if (sc && D.contains(sc)) {
      const path = [];
      for (let n = sc; n && n !== D; n = n.parentElement) path.unshift(n);
      F = [D, ...path].find(real) || null;
      from = sc;
    } else if (real(D)) F = D;
    for (let depth = 0; !F && from && depth < 8; depth++) {
      let best = null, area = 0;
      for (const c of from.children) {
        if (!seen(c) || backdropish(c)) continue;
        const r = box(c);
        if (r && r.width * r.height > area) { area = r.width * r.height; best = c; }
      }
      if (!best) break;
      if (real(best)) F = best; else from = best;
    }
    if (!F) return null;
    for (let n = F.parentElement; n && n !== document.body && R.contains(n); n = n.parentElement) {
      if (real(n)) F = n; else if (box(n)) break;            // 화면 전체 층에서 멈추고, 크기 0인 감싸개는 건너뛴다
    }
    return F;
  }
  /* 모달 뒤 페이지를 가린다: 모달 틀로 자른 가장자리에 뒤쪽 페이지 조각이 화면마다 되풀이돼 찍히지 않게.
   * 배경막(화면을 다 덮는 빈 덮개)은 남기고, 배경막을 품은 덩어리는 속으로 들어가 나머지만 가린다 */
  function hideBehind(R) {
    const scrims = scanPositioned().filter(({ el, cs }) => cs.position === 'fixed' && !R.contains(el) && backdropish(el)).map(p => p.el);
    const cover = el => {
      if (el.id === '__takbon_ui' || /^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT|HEAD|TITLE)$/.test(el.tagName) || scrims.includes(el) || backdropish(el)) return;
      if (scrims.some(s => el.contains(s))) { for (const c of el.children) cover(c); return; }
      hide(el);
    };
    for (let node = R; node && node !== document.body && node !== document.documentElement && node.parentElement; node = node.parentElement)
      for (const sib of node.parentElement.children) if (sib !== node) cover(sib);
  }
  /* 모달 틀 위에 떠서 스크롤해도 움직이지 않는 것(바깥에서 틀에 겹쳐 놓은 닫기 단추, 스크롤 상자 속 고정 요소)은 첫 화면에만 */
  function floatersOver(R, F, sc, top, bottom) {
    const out = [], fr = F.getBoundingClientRect();
    let n = 0;
    for (const el of R.querySelectorAll('*')) {
      if (++n > 4000) break;
      if (el.contains(sc) || out.some(o => o.contains(el))) continue;
      const p = posOf(el);
      if (sc.contains(el) ? p !== 'fixed' : (p !== 'absolute' && p !== 'fixed')) continue;   // 스크롤 상자 속은 고정된 것만, 바깥은 띄워 놓은 것만
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom <= top + 1 || r.top >= bottom - 1 || r.right <= fr.left || r.left >= fr.right) continue;
      if (!seen(el) || backdropish(el)) continue;
      out.push(el);
    }
    return out;
  }
  /* 위·아래 변이 띠 안에 든 상자(스크롤 상자에서 틀까지)는 이어 붙인 곳마다 자국이 남는다.
   * 둥근 모서리는 화면에 따라 펴고(첫 화면은 아래만, 마지막 화면은 위만 편다), 포커스 테두리(outline)는 캡처하는 동안 끈다 */
  function cornersIn(sc, F, top, bottom) {
    const out = [], stop = F && F.contains(sc) ? F : sc;   // 틀이 스크롤 상자 속이면(내용과 함께 움직이면) 스크롤 상자만
    for (let n = sc; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n), r = n.getBoundingClientRect();
      const rad = ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius'].map(p => cs.getPropertyValue(p));
      const vr = v => { const s = v.split(' ')[1] || v.split(' ')[0]; return s.endsWith('%') ? parseFloat(s) / 100 * r.height : parseFloat(s) || 0; };   // 세로 반지름
      const tr = Math.max(vr(rad[0]), vr(rad[1])), br = Math.max(vr(rad[2]), vr(rad[3]));
      const t = tr > 0 && r.top < bottom && r.top + tr > top, b = br > 0 && r.bottom > top && r.bottom - br < bottom;   // 모서리 곡선이 띠에 걸치는가(변이 화면 밖이어도)
      if (t || b) { keep(n); out.push({ el: n, rad, t, b }); }
      const edge = (r.top >= top - 8 && r.top < bottom) || (r.bottom > top && r.bottom <= bottom + 8);
      if (edge && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) { keep(n); n.style.setProperty('outline', 'none', 'important'); }
      if (n === stop) break;
    }
    return out;
  }
  function shapeCorners(first, last) {
    for (const { el, rad, t, b } of st.corners) {
      const flatTop = t && !first, flatBottom = b && !last;
      el.style.setProperty('border-top-left-radius', flatTop ? '0px' : rad[0], 'important');
      el.style.setProperty('border-top-right-radius', flatTop ? '0px' : rad[1], 'important');
      el.style.setProperty('border-bottom-left-radius', flatBottom ? '0px' : rad[2], 'important');
      el.style.setProperty('border-bottom-right-radius', flatBottom ? '0px' : rad[3], 'important');
    }
  }

  /* ---------- 인라인 스타일 저장·복원 ---------- */
  function keep(el) { if (!st.saved.has(el)) st.saved.set(el, el.getAttribute('style')); }
  function hide(el) { keep(el); el.style.setProperty('visibility', 'hidden', 'important'); el.style.setProperty('transition', 'none', 'important'); }
  function unkeep(el) {
    if (!st.saved.has(el)) return;
    const v = st.saved.get(el);
    // 크롬은 인라인 스타일을 늦게 속성에 반영한다: 먼저 읽어서 반영을 끝낸 뒤 지워야 빈 style=""이 남지 않는다
    if (v === null) { el.getAttribute('style'); el.removeAttribute('style'); } else el.setAttribute('style', v);
    st.saved.delete(el);
  }

  function scanPositioned(flat) {                          // flat: 높이가 0이고 속만 넘쳐 보이는 끈끈이(GitHub 코드 화면의 머리글)도
    const out = [];
    if (!document.body) return out;
    for (const el of document.body.querySelectorAll('*')) {
      if (/^__takbon_/.test(el.id)) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const r = el.getBoundingClientRect();
      if ((r.width < 1 || r.height < 1) && !(flat && cs.position === 'sticky' && r.width >= 1 && [...el.children].some(c => c.getBoundingClientRect().height >= 1))) continue;
      out.push({ el, cs, r });
    }
    return out;
  }

  function neutralizeSticky() {
    for (const { el, cs } of scanPositioned(true)) {
      if (cs.position !== 'sticky') continue;
      if (st.target && (el.contains(st.target) || st.target.contains(el))) continue;   // 고른 요소가 걸린 끈끈이는 그대로(잰 자리가 바뀌지 않게)
      keep(el);
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');
    }
  }

  /* 끈끈이가 지금 화면 위나 아래에 붙어 있는가 */
  function stuckNow(el, cs, r) {
    r = r || el.getBoundingClientRect();
    const t = parseFloat(cs.top), b = parseFloat(cs.bottom);
    return (!isNaN(t) && scrollY > 0 && Math.abs(r.top - t) < 2) || (!isNaN(b) && Math.abs(innerHeight - r.bottom - b) < 2);
  }
  /* 상자 겹침(크기 0인 상자도 다룬다) · 화면이나 주어진 상자에 실제로 드러나는가(overflow로 잘라 내는 조상에 가려지지 않았는가) */
  const ov = (a0, a1, b0, b1) => a1 > a0 ? b1 > b0 && a0 < b1 && a1 > b0 : a0 >= b0 && a0 <= b1;   // 크기 0인 것은 경계에 닿아도 겹친 것으로
  const holds = (a, b) => a.left <= b.left + 1 && a.right >= b.right - 1 && a.top <= b.top + 1 && a.bottom >= b.bottom - 1;   // a가 b를 통째로 품는가
  const tallLayer = r => r.height >= innerHeight * 0.6;   // 배경·앱 틀·옆 막대처럼 화면 높이 대부분을 차지하는 고정 층
  const overlaps = (q, a) => ov(q.left, q.right, a.left, a.right) && ov(q.top, q.bottom, a.top, a.bottom);
  function exposed(el, box) {
    const q = el.getBoundingClientRect();
    if (!overlaps(q, box || { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) return false;
    for (let n = el.parentElement; n && n !== document.documentElement && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      if (!overlaps(q, n.getBoundingClientRect())) return false;
    }
    return true;
  }

  /* 안쪽 스크롤 앱: 스크롤 상자 바깥에 있으면서 캡처 띠(top~bottom)에 걸친 덩어리(옆 칸·오른쪽 막대 등).
   * 스크롤해도 제자리에 있으므로 화면마다 되풀이해 찍힌다 → 첫 화면에만 남기고 다음 화면부터 숨긴다.
   * 스크롤 상자를 품은 조상은 건드리지 않고, 띠 위(머리글)·아래(바닥 막대)에만 있는 것도 그대로 둔다.
   * stop: 여기까지만 올라간다(모달은 모달 틀 안쪽만 — 배경막·뒤쪽 페이지는 그대로) */
  function outsideBlocks(scroller, top, bottom, stop) {
    const out = [];
    for (let node = scroller; node && node !== stop && node !== document.body && node.parentElement; node = node.parentElement) {
      for (const sib of node.parentElement.children) {
        if (sib === node || /^__takbon_/.test(sib.id) || /^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT)$/.test(sib.tagName)) continue;
        const cs = getComputedStyle(sib);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;   // 고정 요소는 따로(바닥 막대 규칙)
        const r = sib.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.bottom <= top + 1 || r.top >= bottom - 1 || r.right <= 0 || r.left >= innerWidth) continue;
        out.push(sib);
      }
    }
    return out;
  }

  /* ---------- 준비 · 단계 · 복원 ---------- */
  async function prepare(msg) {
    st.opts = msg.opts || {};
    if (!msg.region) st.target = null;                     // 지난 요소 캡처의 대상이 남아 전체 캡처에 끼어들지 않게
    st.orig = { x: scrollX, y: scrollY, inner: null };
    st.scroller = null; st.hiddenBottom = []; st.outside = []; st.modal = null; st.corners = []; st.floatLow = [];
    st.rect = msg.region && msg.rect ? msg.rect : null;   // 범위 캡처면 찍을 상자(페이지 좌표): 이미지 기다리기는 이 상자와 겹치는 것만
    st.wait = msg.region ? 12000 : 6000;                   // 캡처 한 번에 이미지를 기다리는 시간 총량(ms)
    let css = 'html,body{scroll-behavior:auto!important;scroll-snap-type:none!important}';
    if (!msg.region) css += 'html,body{scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}';
    if (st.opts.disableTransitions) css += '*,*::before,*::after{transition:none!important;scroll-behavior:auto!important}';
    st.styleEl = document.createElement('style');
    st.styleEl.textContent = css;
    document.documentElement.appendChild(st.styleEl);
    await raf2();
    if (msg.region) {                                   // 범위: 끈끈이는 제자리에 두어 한 번만(머리글·탭 막대가 화면마다 찍히거나 빈칸이 생기지 않게)
      neutralizeSticky(); await raf2();
      const ch = document.compatMode === 'CSS1Compat' ? document.documentElement.clientHeight : innerHeight;
      return { vw: innerWidth, vh: Math.min(innerHeight, ch || innerHeight) };   // 가로 스크롤 막대 줄은 빼고 이어 붙인다
    }

    const modal = findModal();
    if (modal) {                                        // 모달: 창은 그대로 두고 모달 속 스크롤 상자를 펼친다(없으면 한 화면)
      st.modal = modal;
      const el = modalScroller(modal.R);
      if (el) useScroller(el);
      hideBehind(modal.R);
      await raf2();
    } else {
      window.scrollTo(scrollX, 1e7); await raf2();
      if (window.scrollY < 8) {
        const el = findInnerScroller();
        if (el) {
          useScroller(el);
          window.scrollTo(st.orig.x, st.orig.y);           // 재 보느라 내린 창은 제자리로
          await raf2();
        }
      }
    }
    if (st.opts.hideFixed) neutralizeSticky();             // 끈끈이(sticky) 요소는 제자리에 두어 한 번만 찍히게(창·안쪽 스크롤 모두)

    const max = Math.max(1, st.opts.maxScreens || 80);
    const stepH = st.scroller ? st.scroller.clientHeight : innerHeight;
    if (st.opts.preScroll) {
      // 끝까지 훑은 뒤, 훑는 동안 받기 시작한 이미지(쿠팡 상세처럼 받기 전 높이 0인 것)가 받아질 때까지 잠깐 기다린다.
      // 받아지며 페이지가 길어졌으면 늘어난 곳을 이어서 훑는다(기다림은 모두 합쳐 5초까지)
      const docH = () => st.scroller ? st.scroller.scrollHeight : Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
      const ALL = { left: -1e7, top: -1e7, right: 1e7, bottom: 1e7 }, t0 = Date.now();
      let from = 0;
      for (let round = 0; round < 4; round++) {
        let prev = -1;
        for (let n = 0; n < max; n++) {
          setScroll(from + n * stepH); await sleep(110);
          const g = getScroll();
          if (g === prev) break;
          prev = g;
        }
        const h0 = docH(), left = 5000 - (Date.now() - t0);
        if (left <= 0) break;
        await settleImages(left, { box: ALL, mark: false });   // 여기서 시간이 다 돼도 '멈춤'으로 표시하지 않는다(화면마다 다시 기다린다)
        if (docH() <= h0 + 2) break;
        from = getScroll();
      }
    }
    setScroll(1e7); await sleep(120);
    let S = getScroll();                                   // 배율 2에서는 0.5px 단위로 멈출 수 있어 반올림하지 않는다
    setScroll(0); await sleep(250); await raf2();

    let rt = 0, rh = innerHeight;
    if (st.scroller) {                                   // 띠 = 스크롤 상자 속 보이는 곳(정수 px로 안쪽에 맞춘다: clientHeight는 반올림돼 0.5px 넘칠 수 있다)
      const r = st.scroller.getBoundingClientRect(), cs = getComputedStyle(st.scroller);
      rt = Math.max(0, Math.ceil(r.top + parseFloat(cs.borderTopWidth) - 0.01));
      rh = Math.max(50, Math.floor(Math.min(r.bottom - parseFloat(cs.borderBottomWidth), innerHeight) + 0.01) - rt);
    }
    const cap = (max - 1) * rh, truncated = S > cap;
    if (truncated) S = cap;

    let clip = null;                                     // 결과로 남길 상자(이어 붙인 그림 좌표). 모달이면 모달 틀 + 둘레의 배경막 조금
    if (st.modal) {
      const F = frameOf(st.modal.D, st.modal.R, st.scroller);
      if (st.scroller) {
        if (st.opts.hideFixed) {
          st.outside = outsideBlocks(st.scroller, rt, rt + rh, F && F.contains(st.scroller) ? F : st.scroller);
          if (F) for (const el of floatersOver(st.modal.R, F, st.scroller, rt, rt + rh)) {   // 띠 위쪽에 뜬 것은 첫 화면에만, 아래쪽은 마지막 화면에만
            if (st.outside.includes(el)) continue;
            const r = el.getBoundingClientRect();
            (r.top + r.bottom > rt * 2 + rh ? st.floatLow : st.outside).push(el);
          }
        }
        st.corners = cornersIn(st.scroller, F, rt, rt + rh);
      }
      if (F) {
        const r = F.getBoundingClientRect(), H = innerHeight + S;
        const top = r.top, bot = r.bottom + (st.scroller && F.contains(st.scroller) ? S : 0);   // 틀의 아래 변은 마지막 화면에서 찍힌다
        const M = Math.max(0, Math.min(24, r.left, innerWidth - r.right, top, H - bot));      // 둘레 폭은 네 변 모두 같게
        const x0 = Math.max(0, Math.floor(r.left - M)), x1 = Math.min(innerWidth, Math.ceil(r.right + M));
        const y0 = Math.max(0, Math.floor(top - M)), y1 = Math.min(H, Math.ceil(bot + M));
        if (x1 - x0 >= 40 && y1 - y0 >= 40) clip = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
    } else if (st.scroller && st.opts.hideFixed) st.outside = outsideBlocks(st.scroller, rt, rt + rh);
    return { vw: innerWidth, vh: innerHeight, rt, rh, S, truncated, clip, modal: !!st.modal };
  }

  function useScroller(el) {                             // 안쪽 스크롤 상자: 스크롤 막대가 화면마다 찍히지 않게 숨기고, 부드러운 스크롤·자석 멈춤은 끈다
    st.scroller = el; st.orig.inner = el.scrollTop;
    keep(el);
    el.style.setProperty('scrollbar-width', 'none', 'important');
    el.style.setProperty('scroll-behavior', 'auto', 'important');
    el.style.setProperty('scroll-snap-type', 'none', 'important');
  }

  /* 화면에 들어온 이미지가 아직 받아지는 중이면 잠깐 기다린다(상품 상세처럼 늦게 불러오는 이미지가 빈칸으로 찍히지 않게) */
  const stuck = new WeakSet();                           // 한 번 기다려도 끝나지 않은 이미지는 다시 기다리지 않는다
  /* limit: 최대로 기다릴 시간 · stall: 이만큼 동안 하나도 끝나지 않으면 그만(브라우저는 한 사이트에서 몇 장씩만 받으므로 줄어드는 동안은 더 기다린다) */
  async function settleImages(limit, { mark = true, box = null, alive = null, stall = 0 } = {}) {
    const t0 = Date.now();
    let least = Infinity, moved = t0;
    for (;;) {
      if (alive && !alive()) return;
      const busy = [];
      for (const img of document.images) {
        if (img.complete || stuck.has(img) || !img.getClientRects().length) continue;   // 숨긴(display:none) 것은 받지 않는다
        if (st.modal && !st.modal.R.contains(img)) continue;                            // 모달이면 모달 속 이미지만(뒤쪽 페이지는 가려 두었다)
        if (exposed(img, box)) busy.push(img);        // 아직 0px인 것도 기다리되, 화면 밖·잘려 가려진 것(접힌 「더보기」·넘긴 슬라이드)은 받아지지 않으니 건너뛴다
      }
      if (!busy.length) return;
      const now = Date.now();
      if (busy.length < least) { least = busy.length; moved = now; }
      if (now - t0 >= limit || (stall && now - moved >= stall)) { if (mark) for (const img of busy) stuck.add(img); return; }
      await sleep(80);
    }
  }

  async function step(msg) {
    setScroll(msg.y);
    await sleep(st.opts.scrollDelay || 150); await raf2();
    if (st.wait > 0) {
      const t = Date.now(), r = st.rect;
      const box = r ? { left: Math.max(0, r.x - scrollX), right: Math.min(innerWidth, r.x + r.w - scrollX), top: Math.max(0, r.y - scrollY), bottom: Math.min(innerHeight, r.y + r.h - scrollY) } : null;
      await settleImages(Math.min(msg.regionMode ? 2500 : 1500, st.wait), { box });
      st.wait -= Date.now() - t;
    }
    if (msg.regionMode) {                                    // 찍을 상자를 덮는 떠 있는 막대만 숨긴다. 상자를 통째로 품은 높은 층(배경·앱 틀)은 보이는 그대로
      const q = st.rect, bv = q ? { left: Math.max(0, q.x - scrollX), right: Math.min(innerWidth, q.x + q.w - scrollX), top: Math.max(0, q.y - scrollY), bottom: Math.min(innerHeight, q.y + q.h - scrollY) } : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      for (const { el, cs, r } of scanPositioned()) {
        if (st.target && (el.contains(st.target) || st.target.contains(el))) continue;
        if (!(cs.position === 'fixed' || stuckNow(el, cs, r))) continue;
        if (!overlaps(r, bv) || (tallLayer(r) && holds(r, bv))) continue;
        hide(el);
      }
      await raf2();
    } else if (st.modal) {                                   // 모달: 창이 그대로라 고정 요소(배경막·모달 층)는 화면마다 같은 자리 — 그대로 둔다
      shapeCorners(!!msg.first || !!msg.single, !!msg.last || !!msg.single);
      if (!msg.first) for (const el of st.outside) hide(el);   // 모달 속 옆 칸·위쪽에 뜬 단추는 첫 화면에만
      for (const el of st.floatLow) if (msg.last || msg.single) unkeep(el); else hide(el);   // 아래쪽에 뜬 단추는 마지막 화면에만
      await raf2();
    } else if (st.opts.hideFixed && !msg.single) {
      for (const { el, cs, r } of scanPositioned()) {
        if (cs.position !== 'fixed') continue;
        if (st.scroller && el.contains(st.scroller)) continue;   // 앱 전체를 감싼 고정 상자는 그대로
        const bottomish = r.top + r.height / 2 > innerHeight / 2 && r.height < innerHeight * 0.5;
        if (msg.first) { if (bottomish) { hide(el); st.hiddenBottom.push(el); } }
        else if (msg.last) { if (!bottomish) hide(el); }
        else { hide(el); if (bottomish) st.hiddenBottom.push(el); }
      }
      if (msg.last) for (const el of st.hiddenBottom) unkeep(el);
      if (!msg.first) for (const el of st.outside) hide(el);   // 안쪽 스크롤 앱의 옆 칸은 첫 화면에만
      await raf2();
    }
    return { y: getScroll(), x: Math.round(scrollX) };       // 실제 스크롤 자리(소수 그대로) — 이어 붙일 자리를 장치 px에서 반올림한다
  }

  function restore() {
    for (const el of [...st.saved.keys()]) unkeep(el);
    if (st.styleEl) st.styleEl.remove();
    st.styleEl = null;
    if (st.orig) {                                           // 페이지가 부드러운 스크롤을 써도 곧바로 제자리로
      if (st.scroller && st.orig.inner != null) st.scroller.scrollTo({ top: st.orig.inner, behavior: 'instant' });
      window.scrollTo({ left: st.orig.x, top: st.orig.y, behavior: 'instant' });
    }
    st.scroller = null; st.target = null; st.hiddenBottom = []; st.outside = []; st.orig = null; st.rect = null; st.modal = null; st.corners = []; st.floatLow = [];
    return { ok: true };
  }


  /* ---------- 개인정보로 보이는 글자의 자리 찾기 ----------
   * 화면을 찍기 바로 앞뒤에 부른다: 그 순간 화면에 보이는 글자의 자리(창 기준 CSS px)만 돌려주므로, 따라다니는 막대 · 안쪽 스크롤 ·
   * 늦게 나타난 글자도 찍힌 그림과 자리가 맞는다. 글자 자체는 밖으로 내보내지 않는다(종류와 자리만).
   * 못 보는 것: 이미지 · 캔버스 속 글자, 다른 사이트의 삽입 화면 → 자리를 open으로 돌려주어 사용자에게 알린다 */
  const PII = globalThis.TAKBON_PII, LABEL = globalThis.TAKBON_LABEL;
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|SELECT|OPTION|HEAD|TITLE|META|LINK)$/;
  const TYPED = /^(text|tel|number|email|search|url)$/;
  const CLEAR = /^rgba\(.*, 0\)$|\/ 0\)$/;                     // 투명한 글자색: rgba(…, 0) · color(… / 0). rgb(0, 0, 0)은 검은색이다
  /** 같은 사이트 삽입 화면의 안쪽 자리를 바깥 자리로 옮기는 값 [왼, 위, 가로 배율, 세로 배율]. 돌리거나 비튼 것이면 null */
  function frameAt(f) {
    const view = f.ownerDocument.defaultView, c = view.getComputedStyle(f), r = f.getBoundingClientRect(), w = f.contentWindow, px = v => parseFloat(v) || 0;
    for (let n = f; n; n = n.parentElement || n.getRootNode().host || null) {
      const q = view.getComputedStyle(n); if (q.rotate && q.rotate !== 'none') return null;
      if (q.transform !== 'none') { const m = new DOMMatrixReadOnly(q.transform); if (!m.is2D || Math.abs(m.b) > 1e-4 || Math.abs(m.c) > 1e-4 || m.a <= 0 || m.d <= 0) return null; }
    }
    const l = f.clientLeft + px(c.paddingLeft), t = f.clientTop + px(c.paddingTop);
    if (!f.offsetWidth || !f.offsetHeight || !w || !w.innerWidth || !w.innerHeight) return [r.left + l, r.top + t, 1, 1];
    const kx = r.width / f.offsetWidth, ky = r.height / f.offsetHeight, near1 = v => Math.abs(v - 1) < .02 ? 1 : v;
    return [r.left + l * kx, r.top + t * ky, near1((f.clientWidth - px(c.paddingLeft) - px(c.paddingRight)) * kx / w.innerWidth), near1((f.clientHeight - px(c.paddingTop) - px(c.paddingBottom)) * ky / w.innerHeight)];
  }
  function scanPII(skip, words) {
    PII.setWords(words); words = !!(words && words.length);
    const rects = [], open = [], t0 = performance.now(), W = innerWidth, H = innerHeight;
    const BY = ['name', 'address', 'birth', 'account', 'license', 'password', 'secret'].filter(k => !(skip || []).includes(k)), wants = t => BY.includes(t), byLabel = !!LABEL && BY.length > 0;   // 이름표로 찾는 종류
    let cut = false, seenNodes = 0;
    const GATE = /[\d@０-９]|pass|pw|비번|비밀 ?번호|암호|패스워드/i;                  // 찾아볼 만한 글자가 있는 글만 본다
    const late = () => cut || (cut = seenNodes > 80000 || rects.length >= 1500 || performance.now() - t0 > 1500);
    const push = (type, r, more) => { if (r.width >= 2 && r.height >= 2 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H) rects.push({ t: type, x: r.left, y: r.top, w: r.width, h: r.height, ...(more ? { c: 1 } : {}) }); };   // c = 앞 조각에 이어진 자리(몇 곳인지 셀 때 뺀다)

    /* 한 문서(본문 · 섀도 루트 · 같은 사이트 삽입 화면). ox·oy = 이 문서 왼쪽 위의 창 좌표, sx·sy = 배율(확대하거나 줄인 삽입 화면), frame = 삽입 화면이 보이는 상자 */
    function doc(root, d, ox, oy, frame, depth, sx = 1, sy = 1) {
      const view = d.defaultView || window, styles = new Map(), done = new Set(), tags = [], hits = [];   // tags = 이름표로 보이는 자리, hits = 개인정보를 찾은 요소
      const css = el => { let c = styles.get(el); if (!c) styles.set(el, c = view.getComputedStyle(el)); return c; };
      const inline = el => /^(inline|contents|ruby)/.test(css(el).display);
      const up = el => el.parentElement || (el.getRootNode() instanceof view.ShadowRoot ? el.getRootNode().host : null);
      /* 창 좌표로 옮기고, 넘친 것을 감추는 조상에 잘린 만큼 줄인다. 다 잘렸으면 null */
      const shown = (el, r) => {
        let L = r.left, T = r.top, R = r.right, B = r.bottom, free = false;
        for (let n = el; n && n !== d.body && n !== d.documentElement; n = up(n)) {
          const c = css(n);
          if (free && c.position === 'static' && c.transform === 'none') continue;     // absolute는 자리를 잡아 주는 조상까지는 잘리지 않는다
          free = false;
          if ((c.overflowX !== 'visible' || c.overflowY !== 'visible') && !inline(n)) {
            const q = n.getBoundingClientRect();
            if (c.overflowX !== 'visible') { L = Math.max(L, q.left); R = Math.min(R, q.right); }
            if (c.overflowY !== 'visible') { T = Math.max(T, q.top); B = Math.min(B, q.bottom); }
          }
          if (c.position === 'fixed') break;
          if (c.position === 'absolute') free = true;
        }
        L = L * sx + ox; R = R * sx + ox; T = T * sy + oy; B = B * sy + oy;
        if (frame) { L = Math.max(L, frame.left); T = Math.max(T, frame.top); R = Math.min(R, frame.right); B = Math.min(B, frame.bottom); }
        return R - L >= 2 && B - T >= 2 ? { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T } : null;
      };
      const near = el => { const r = el.getBoundingClientRect(); return !r.width && !r.height ? true : r.right * sx + ox > -300 && r.left * sx + ox < W + 300 && r.bottom * sy + oy > -300 && r.top * sy + oy < H + 300; };
      /* 회사가 공개한 연락처(페이지 바닥글의 대표 전화 · 이메일)는 알리지 않는다. 휴대전화는 알린다 */
      const company = (type, text, el) => (type === 'email' || (type === 'phone' && !/^\D*(?:82\D*)?0?1[016789]/.test(text))) && !!el.closest('footer,[role="contentinfo"],#footer');

      /* 상자의 글자를 이어 붙인다: <b>010</b>-1234-5678처럼 나뉜 것도 한 글로 본다. deep이면 속에 든 덩어리 상자까지 */
      function textOf(box, deep) {
        const pieces = []; let text = '';
        const gather = el => {
          for (let n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3) { if (n.nodeValue) { pieces.push([text.length, n]); text += n.nodeValue; } }
            else if (n.nodeType === 1) {
              if (SKIP.test(n.tagName)) continue;
              if (n.tagName === 'BR') { text += '\u0000'; continue; }
              if (n.tagName === 'WBR') continue;
              if (inline(n)) gather(n); else { text += '\u0000'; if (deep) { gather(n); text += '\u0000'; } }
            }
          }
        };
        gather(box);
        return { text, pieces, at: pos => { let i = pieces.length - 1; while (i > 0 && pieces[i][0] > pos) i--; return pieces[i]; } };
      }
      const marked = new Map();                            // 같은 글자를 두 번 표시하지 않게
      /* 글의 a~b를 그림의 자리로 바꾼다. 이미 표시한 부분은 빼고 나머지만(주소 뒤에 전화번호가 이어진 글) */
      function markText(type, T, a, b) {
        const taken = []; for (const [at, n] of T.pieces) for (const [x, y] of marked.get(n) || []) if (at + x < b && at + y > a) taken.push([at + x, at + y]);
        if (!taken.length) return markOne(type, T, a, b);
        for (const [x, y] of LABEL.gaps(a, b, taken)) if (/[\p{L}\p{N}]/u.test(T.text.slice(x, y))) markOne(type, T, x, y);
        return true;
      }
      function markOne(type, T, a, b) {
        const p = T.at(a), q = T.at(b - 1); if (!p) return false;
        const el = p[1].parentElement || (p[1].parentNode && p[1].parentNode.host);
        if (!el || !seen(el)) return false;
        const from = a - p[0];
        for (const [at, n] of T.pieces) { const x = Math.max(a, at), y = Math.min(b, at + n.nodeValue.length); if (x < y) marked.set(n, [...(marked.get(n) || []), [x - at, y - at]]); }
        const range = d.createRange();
        range.setStart(p[1], from); range.setEnd(q[1], b - q[0]);
        const lines = [];                                  // 태그로 나뉜 조각은 한 줄로 합친다
        for (const r of range.getClientRects()) {
          const v = shown(el, r); if (!v) continue;
          const l = lines.find(q => Math.min(q.bottom, v.bottom) - Math.max(q.top, v.top) > 0.5 * Math.min(q.height, v.height) && v.left <= q.right + 6 && v.right >= q.left - 6);
          if (!l) { lines.push(v); continue; }
          l.left = Math.min(l.left, v.left); l.top = Math.min(l.top, v.top); l.right = Math.max(l.right, v.right); l.bottom = Math.max(l.bottom, v.bottom); l.width = l.right - l.left; l.height = l.bottom - l.top;
        }
        lines.forEach((v, i) => push(type, v, i > 0));
        return true;
      }
      function block(box) {
        if (done.has(box)) return; done.add(box);
        const T = textOf(box);
        for (const [type, a, b] of PII.find(T.text, skip)) {
          const p = T.at(a), el = p[1].parentElement || (p[1].parentNode && p[1].parentNode.host);
          if (el && !((type === 'account' || type === 'rrn') && coded(el)) && !company(type, T.text.slice(a, b), el) && markText(type, T, a, b)) hits.push(el);
        }
      }

      /* 이 칸의 이름표가 주문번호 · 운송장번호인가: 표의 옆 칸과 머리글, dt, 나란한 칸 */
      function coded(el) {
        const code = n => !!n && n.textContent.length < 40 && LABEL.of(n.textContent)?.t === 'code';
        const cell = el.closest('td,th'), table = cell && cell.closest('table');
        if (table) {
          if (code(cell.previousElementSibling)) return true;
          const g = columns(table), col = g.get(cell);
          for (const tr of [...table.rows].slice(0, 3)) if (headRow(tr)) for (const c of tr.cells) if (g.get(c) <= col && g.get(c) + c.colSpan > col && code(c)) return true;
        }
        const slot = el.closest('[role="gridcell"],[role="cell"]'), grid = slot && slot.closest('[role="grid"],[role="table"],[role="treegrid"]');
        if (grid) {
          const heads = [...grid.querySelectorAll('[role="columnheader"]')], idx = slot.getAttribute('aria-colindex'), i = [...slot.closest('[role="row"]')?.querySelectorAll('[role="gridcell"],[role="cell"],[role="rowheader"]') || []].indexOf(slot);
          if (code((idx && heads.find(h => h.getAttribute('aria-colindex') === idx)) || heads[i])) return true;
        }
        const dd = el.closest('dd'); if (dd) { let n = dd.previousElementSibling; while (n && n.tagName === 'DD') n = n.previousElementSibling; if (code(n)) return true; }
        for (let n = el, i = 0; n && i < 3 && n !== d.body; n = n.parentElement, i++) if (n.previousElementSibling) return code(n.previousElementSibling);
        return false;
      }

      /* ---------- 이름표로 찾는 칸: 이름표(tags)와 값의 짝을 맞춘다(사전과 값 규칙은 label.js) ---------- */
      const FOOT = 'footer,[role="contentinfo"],#footer';
      const kin = (a, up2) => { let n = a; for (let i = 0; n && n.parentElement && i < up2; i++) n = n.parentElement; return n; };
      /* 사람 정보가 함께 있는 묶음인가: 「이름」 「Name」만으로는 상품일 수 있다 */
      const withPerson = (box, self) => !!box && (tags.some(g => g.el !== self && g.k.pair && box.contains(g.el)) || hits.some(el => box.contains(el)));
      const small = box => box && box.textContent.length < 1500 ? box : null;   // 묶음이 너무 넓으면 멀리 있는 연락처까지 짝으로 보게 된다
      function value(k, box, sure) {                       // 값이 든 상자에서 이름 하나 또는 주소 줄들
        if (!box || !near(box) || box.closest(FOOT)) return;
        const T = textOf(box, true); if (T.text.length > 400) return;
        if (k.t !== 'name' && k.t !== 'address') {         // 값의 모양까지 보는 종류. 옆에 「복사」 단추가 붙은 칸은 글 조각마다 다시 본다
          const put = (s, at) => { const r = LABEL.value(k.t, s, sure); return !!r && markText(k.t, T, at + r[0], at + r[1]); };
          let at = 0, any = false; for (const seg of T.text.split('\u0000')) { any = put(seg, at) || any; at += seg.length + 1; }
          if (!any) for (const [p, n] of T.pieces) any = put(n.nodeValue, p) || any;
          if (any && k.pair) hits.push(box);
          if (!any) for (const el of box.querySelectorAll('input,textarea')) if (el.value) typed(k, el, sure);
          return;
        }
        let at = 0, got = false;
        for (const seg of T.text.split('\u0000')) {
          const lead = seg.length - seg.trimStart().length, v = seg.trim(), a = at + lead; at += seg.length + 1;
          if (!v) continue;
          if (k.t === 'name') { const n = LABEL.name(v, sure); if (n) { markText('name', T, a, a + n); return; } }
          else if (k.to && !got && LABEL.who(v)) { const n = LABEL.who(v); if (wants('name')) markText('name', T, a, a + n); }
          else if (LABEL.address(v) || (got && /^[\d\s,동호층()-]+$/.test(v))) { got = true; markText('address', T, a, a + v.length); hits.push(box); }
          else if (got) return;
        }
        if (T.text.replace(/[\u0000\s]/g, '') === '') for (const el of box.querySelectorAll('input,textarea')) if (el.value) typed(k, el, sure);
      }
      function typed(k, el, sure) {                        // 입력칸은 칸 전체를 가린다
        if (marked.has(el) || !wants(k.t) || !(el.tagName === 'TEXTAREA' || TYPED.test(el.type) || el.type === 'date')) return;
        const v = el.value.trim(); if (!v || !(k.t === 'name' ? LABEL.name(v, sure) : k.t === 'address' ? LABEL.address(v) : LABEL.value(k.t, v, 'input'))) return;
        marked.set(el, []); const r = near(el) && seen(el) && shown(el, el.getBoundingClientRect()); if (r) push(k.t, r);
      }
      /* 표: 칸이 몇 번째 열인지(합친 칸까지 센다) */
      const grids = new Map();
      function columns(table) {
        let g = grids.get(table); if (g) return g;
        g = new Map(); grids.set(table, g); const carry = []; let n = 0;
        for (const tr of table.rows) {
          let c = 0; if (++n > 5000) break;
          for (const cell of tr.cells) {
            while (carry[c] > 0) carry[c++]--;
            g.set(cell, c); for (let i = 0; i < cell.colSpan; i++, c++) if (cell.rowSpan > 1) carry[c] = cell.rowSpan - 1;
          }
          while (c < carry.length) { if (carry[c] > 0) carry[c]--; c++; }
        }
        return g;
      }
      const headRow = tr => tr.parentElement.tagName === 'THEAD' || (tr.cells.length > 1 && [...tr.cells].every(c => c.tagName === 'TH')) || (tr === tr.closest('table').rows[0] && tr.cells.length > 1 && [...tr.cells].filter(c => LABEL.of(c.textContent)).length >= 2 && ![...tr.cells].some(c => PII.find(c.textContent).length) && (() => { const next = tr.closest('table').rows[1]; return next && next.cells.length === tr.cells.length && !LABEL.of(next.cells[0].textContent); })());
      function pairs() {
        for (const { el, k, n: word } of [...tags].sort((a, b) => (a.k.t === 'address' ? 0 : 1) - (b.k.t === 'address' ? 0 : 1))) {   // 주소를 먼저: 찾은 주소가 이름의 짝이 된다
          if (!wants(k.t) || late()) continue;
          const cell = el.closest('td,th'), table = cell && cell.closest('table');
          if (cell && table && LABEL.of(cell.textContent)) {
            const tr = cell.parentElement, sure = k.sure; if (!sure && !withPerson(table, el)) continue;
            if (headRow(tr)) {
              const g = columns(table), col = g.get(cell), span = cell.colSpan;
              let below = false; const list = [];
              for (const row of table.rows) {
                if (row === tr) { below = true; continue; }
                if (!below || headRow(row) || !near(row)) continue;
                for (const c of row.cells) { const x = g.get(c); if (x >= col && x < col + span && c.colSpan <= span) list.push(c); }
              }
              const how = sure || (k.t === 'name' && list.some(c => LABEL.name(c.textContent.trim(), false)) ? 'col' : false), col2 = k.t === 'password' && list.some(c => LABEL.value('password', c.textContent, true)) ? 'col' : how;
              for (const c of list) value(k, c, col2);
            } else value(k, tr.cells[cell.cellIndex + 1], sure);
            continue;
          }
          const head = el.closest('[role="columnheader"]');
          if (head) {
            const grid = head.closest('[role="grid"],[role="table"],[role="treegrid"]'), line = head.closest('[role="row"]') || head.parentElement; if (!grid || (!k.sure && !withPerson(grid, el))) continue;
            const idx = head.getAttribute('aria-colindex'), heads = [...line.querySelectorAll('[role="columnheader"]')], i = heads.indexOf(head);
            for (const row of grid.querySelectorAll('[role="row"]')) {
              if (row === line || !near(row)) continue;
              const cells = [...row.querySelectorAll('[role="gridcell"],[role="cell"],[role="rowheader"]')];
              value(k, (idx && cells.find(c => c.getAttribute('aria-colindex') === idx)) || (idx && cells.some(c => c.hasAttribute('aria-colindex')) ? null : cells[i]), k.sure);
            }
            continue;
          }
          const dt = el.closest('dt');
          if (dt) { if (k.sure || withPerson(dt.closest('dl') || dt.parentElement, el)) for (let n = dt.nextElementSibling; n && n.tagName === 'DD'; n = n.nextElementSibling) value(k, n, k.sure); continue; }
          if (el.closest('label')) continue;               // 입력칸의 이름표는 아래 fields에서
          /* 나란한 칸: <span>받는 분</span><span>홍길동</span>, 한 겹 싸여 있어도 */
          if (!LABEL.of(el.textContent)) { const v = word.nextElementSibling; if (v && !LABEL.of(v.textContent) && (k.sure || withPerson(small(kin(el, 1)), el))) value(k, v, k.sure); continue; }   // <p>받는 분 <b>홍길동</b></p>: 값이 같은 상자에 있으면 다음 상자를 보지 않는다
          let n = el; for (let i = 0; i < 2 && n && !n.nextElementSibling && n.parentElement && LABEL.of(n.parentElement.textContent); i++) n = n.parentElement;
          const next = n && n.nextElementSibling; if (!next || LABEL.of(next.textContent)) continue;
          if (k.sure || withPerson(small(kin(n, 2)), el)) value(k, next, k.sure);
        }
      }
      /* 「이름: 홍길동」처럼 이어 적은 글 */
      const COMP = /(?:연락처|전화(?:번호)?|휴대(?:폰|전화)|이메일|생년월일|e-?mail|phone|mobile|tel|date of birth)\s*[:：]/i;
      function lineOf(box) {
        const T = textOf(box);
        for (const [type, a, b, sure] of LABEL.inline(T.text)) {
          if (!wants(type) || box.closest(FOOT) || (!sure && ![box, box.previousElementSibling, box.nextElementSibling].some(b => withPerson(small(b)) || (b && small(b) && COMP.test(b.textContent))))) continue;
          markText(type, T, a, b);
        }
      }

      /* 입력란: 한 칸에 다 든 것 → 칸 전체 · 번호를 나눠 적은 것(010 | 1234 | 5678) · 아이디 @ 도메인 */
      const kindOf = el => LABEL.auto(el.autocomplete || el.getAttribute('autocomplete')) || [...(el.labels || [])].map(l => LABEL.of(l.textContent)).find(Boolean) || LABEL.of(el.getAttribute('aria-label')) || LABEL.of(el.placeholder);
      function fields(list) {
        const val = el => el.tagName === 'SELECT' ? (el.selectedOptions[0] ? el.selectedOptions[0].text.trim() : '') : el.value.trim();
        const mark = (type, el, more) => { const v = seen(el) && shown(el, el.getBoundingClientRect()); if (v) { push(type, v, more); marked.set(el, []); } };
        const items = list.map(el => ({ el, v: val(el) })).filter(x => x.v);
        const used = new Set();
        for (const x of items) if (x.v.length >= 7 || PII.hasWord(x.v)) { const f = PII.find(x.v, skip)[0]; if (f && !((f[0] === 'account' || f[0] === 'rrn') && kindOf(x.el)?.t === 'code')) { used.add(x); mark(f[0], x.el); } }
        const near4 = (a, b) => { for (let n = a, i = 0; n && i < 4; n = up(n), i++) if (n.contains(b)) return n; return null; };   // 가까이 묶인 칸인가
        for (let i = 0; i < items.length; i++) {
          const part = x => !used.has(x) && /^[+()\d]{2,7}$/.test(x.v);
          for (let n = 4; n >= 2; n--) {
            const run = items.slice(i, i + n);
            if (run.length < n || !run.every(part) || !near4(run[0].el, run[n - 1].el)) continue;
            const s = run.map(x => x.v.replace(/\D/g, '')).join('-'), f = PII.find(s, skip).find(r => r[1] === 0 && r[2] === s.length && /^(phone|rrn|card)$/.test(r[0]));
            if (f) { run.forEach((x, j) => { used.add(x); mark(f[0], x.el, j > 0); }); break; }
          }
          const y = items[i + 1], x = items[i];
          if (y && !used.has(x) && /^[A-Za-z0-9._+-]{2,}$/.test(x.v) && /^@?(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(y.v) && !(skip || []).includes('email')) {
            const box = near4(x.el, y.el);
            if (box && (y.v[0] === '@' || box.textContent.includes('@'))) { used.add(x); used.add(y); mark('email', x.el); mark('email', y.el, true); }
          }
        }
      }

      /* 이름표가 있는 입력칸: autocomplete · label · aria-label · placeholder */
      function named(list) {
        const all = list.map(el => [el, kindOf(el)]).filter(x => x[1]);
        for (const [el, k] of all) if (wants(k.t) && !el.closest(FOOT)) {
          const box = el.form || kin(el, 4);
          if (k.sure || all.some(([o, q]) => o !== el && q.t !== 'name' && box.contains(o))) typed(k, el, k.sure);
        }
      }

      /* 줄마다 다른 상자에 든 개인 키(코드 화면): BEGIN과 END 사이의 줄을 모두 가린다 */
      let pem = 0;
      function pemLine(v, el) {
        if (/-----BEGIN [A-Z ]*PRIVATE KEY/.test(v)) { pem = el && !blockOf(el).textContent.includes('-----END') ? 120 : 0; return; }
        if (v.includes('-----END')) { pem = 0; return; }
        if (!pem || !v.trim()) return; pem--;
        if (el && wants('secret') && near(el) && /^\s*[A-Za-z0-9+\/]{4,}={0,2}\s*$/.test(v) && !/^\s*\d{1,5}\s*$/.test(v)) { const T = textOf(blockOf(el)), at = T.pieces.find(p => p[1].nodeValue === v); if (at) markText('secret', T, at[0], at[0] + v.length); }
      }

      /* 탁본이 글자를 읽을 수 없는 자리 */
      const cannot = (kind, el, w, h) => { if (!near(el) || !seen(el)) return; const v = shown(el, el.getBoundingClientRect()); if (v && v.width >= w && v.height >= h && v.right > 0 && v.bottom > 0 && v.left < W && v.top < H) open.push({ k: kind, x: v.left, y: v.top, w: v.width, h: v.height }); };

      const walker = d.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeType === 1 && (SKIP.test(n.tagName) && !/^(TEXTAREA|SELECT)$/.test(n.tagName) || /^__takbon_/.test(n.id)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const inputs = [], lines = new Set();
      const blockOf = el => { while (el.parentElement && el !== d.body && inline(el)) el = el.parentElement; return el; };
      for (let n = walker.nextNode(); n && !late(); n = walker.nextNode()) {
        seenNodes++;
        if (n.nodeType === 3) {
          const v = n.nodeValue, el = n.parentElement;
          if (byLabel && el && !/^(TEXTAREA|SELECT|OPTION)$/.test(el.tagName)) {
            const k = v.length <= 60 && LABEL.of(v); if (k) tags.push({ el, k, n });
            if (/[:：]/.test(v) && near(el)) lines.add(blockOf(el));
          }
          if (pem || v.includes('PRIVATE KEY')) pemLine(v, el);
          if (!GATE.test(v) && !(words && (PII.hasWord(v) || (el && v.trim() && v.length < 12 && el.childNodes.length + el.parentElement?.childNodes.length > 2)))) continue;
          if (!el) { if (n.parentNode === root) block(root); continue; }
          if (/^(TEXTAREA|SELECT)$/.test(el.tagName) || el.closest('select') || !near(el)) continue;
          block(blockOf(el));
        } else {
          const tag = n.tagName;
          if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && (TYPED.test(n.type) || n.type === 'date'))) { if (near(n) && !CLEAR.test(css(n).webkitTextFillColor)) inputs.push(n); }   // 글자를 투명하게 둔 입력칸(GitHub 코드 화면)은 뒤에 보이는 글자를 따로 본다
          else if ((tag === 'IFRAME' || tag === 'FRAME') && depth < 3) {
            let sub = null; try { sub = n.contentDocument; } catch { }
            if (!sub || !sub.body) { cannot('frame', n, 40, 40); continue; }
            if (!near(n) || !seen(n)) continue;
            const v = shown(n, n.getBoundingClientRect()), f = v && frameAt(n);
            if (v && !f) { cannot('frame', n, 40, 40); continue; }                      // 돌린 삽입 화면은 자리를 맞출 수 없다
            if (v) doc(sub.body, sub, ox + sx * f[0], oy + sy * f[1], v, depth + 1, sx * f[2], sy * f[3]);
          } else if (tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO') cannot('image', n, 240, 120);
          else if (tag === 'EMBED' || tag === 'OBJECT' || tag === 'IFRAME') cannot('frame', n, 40, 40);
          else if (n.shadowRoot || tag.includes('-')) {
            let sh = n.shadowRoot; try { sh = sh || (chrome.dom && chrome.dom.openOrClosedShadowRoot(n)); } catch { }
            if (sh) doc(sh, d, ox, oy, frame, depth, sx, sy);
          }
        }
      }
      if (inputs.length) fields(inputs);
      if (byLabel) { if (tags.length) pairs(); for (const b of lines) { if (late()) break; lineOf(b); } if (inputs.length) named(inputs); }
    }
    if (document.body) doc(document.body, document, 0, 0, null, 0);
    return { rects, cut, open };
  }

  /* ---------- 복사하기 전 확인 ----------
   * 편집기를 열지 않는 길(바로 복사)에서 개인정보로 보이는 글자가 있으면, 클립보드에 넣지 않고 화면 오른쪽 위에서 먼저 묻는다.
   * 페이지가 읽거나 건드리지 못하게 닫힌 섀도 DOM에 그리고, 사람이 누른 것만 받는다 */
  const NAMES = { phone: '전화번호', email: '이메일', rrn: '주민등록번호', birth: '생년월일', card: '카드번호', account: '계좌번호', passport: '여권번호', license: '운전면허번호', ip: 'IP 주소', password: '비밀번호', secret: '키 · 토큰', name: '이름', address: '주소지', word: '내 단어' };
  let card = null;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  function closeGate() { if (card) { card.remove(); card = null; } }
  /** 카드의 틀: 페이지 오른쪽 위, 닫힌 섀도 DOM */
  function shell() {
    closeGate();
    const host = card = document.createElement('div'); host.id = '__takbon_gate';
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:12px;right:16px';
    const sh = host.attachShadow({ mode: 'closed' });
    const css = document.createElement('style');
    css.textContent = `
      .c{--p:#fbfaf7;--l:#c6c1b5;--i:#23221e;--i2:#5c5850;--s:#b8402c;--b:#23221e;--ob:#f6f3ec;--h:#ece9e2;box-sizing:border-box;width:312px;background:var(--p);border:1px solid var(--l);border-top:2px solid var(--s);border-radius:4px;padding:13px 14px 12px;font:13px/1.5 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:var(--i2);text-align:left;word-break:keep-all}
      @media (prefers-color-scheme:dark){.c{--p:#22211e;--l:#4a4741;--i:#ece8df;--i2:#b5afa3;--s:#e0694f;--b:#ece8df;--ob:#1a1917;--h:#34322d}}
      h2{all:unset;display:block;font-weight:700;font-size:14px;color:var(--i);padding-right:22px}
      p{margin:3px 0 0}.k{color:var(--i)}
      .r{display:flex;gap:6px;margin-top:12px}
      button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;font-weight:600;font-size:13px;line-height:20px;padding:5px 10px;border-radius:3px;border:1px solid var(--l);color:var(--i);white-space:nowrap}
      button:hover{background:var(--h)}button.m{flex:1;background:var(--b);border-color:var(--b);color:var(--ob)}button.m:hover{opacity:.88}
      button:focus-visible{outline:2px solid var(--s);outline-offset:1px}
      button.x{position:absolute;right:8px;top:9px;border:0;padding:2px 7px;font-weight:400;font-size:16px;line-height:20px;color:var(--i2)}
      .n{border-top:1px solid var(--l)}
      button.e{border:0;padding:6px 0 0;font-weight:500;font-size:12px;color:var(--i2);text-decoration:underline;text-underline-offset:2px}button.e:hover{background:none;color:var(--i)}
      button[disabled]{opacity:.5;cursor:default}`;
    const box = el('div', 'c'); sh.append(css, box);
    return { host, box };
  }
  /** 복사를 마친 뒤: 읽지 못한 삽입 화면이 그대로 담겼다고 알린다. 묻는 것이 아니므로 초점은 옮기지 않고, 10초 뒤 저절로 닫힌다 */
  function note({ id, title, frames }) {
    const { host, box } = shell(); box.classList.add('n'); box.setAttribute('role', 'status');
    const x = el('button', 'x', '×'), edit = el('button', 'e', t('편집기에서 확인하기')); x.setAttribute('aria-label', t('닫기'));
    x.onclick = e => { if (e.isTrusted) closeGate(); };
    edit.onclick = e => { if (!e.isTrusted) return; closeGate(); chrome.runtime.sendMessage({ t: 'fs.gateDo', id, choice: 'edit' }).catch(() => {}); };
    box.append(el('h2', '', title), el('p', '', t('삽입 화면 {n}곳은 글자를 읽지 못해 그대로 담겼어요.', { n: frames })), edit, x);
    document.documentElement.appendChild(host);
    let timer = 0; const go = () => { timer = setTimeout(() => { if (card === host) closeGate(); }, 10000); };
    box.onmouseenter = () => clearTimeout(timer); box.onmouseleave = go; go();
  }
  function gate({ id, counts }) {
    const { host, box } = shell(); box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-labelledby', 'h');
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const h = el('h2', '', t('개인정보로 보이는 글자 {n}곳', { n: total })); h.id = 'h';
    const list = el('p', 'k', Object.entries(counts).map(([ty, n]) => `${t(NAMES[ty] || ty)} ${n}`.replace(/ /g, '\u00a0')).join(' · '));
    const why = el('p', '', t('클립보드에 복사하기 전에 멈췄어요.'));
    const row = el('div', 'r'), hide = el('button', 'm', t('가리고 복사')), raw = el('button', '', t('그대로 복사')), edit = el('button', 'e', t('편집기에서 확인하기')), x = el('button', 'x', '×');
    x.setAttribute('aria-label', t('닫기'));
    const pick = choice => async e => {
      if (!e.isTrusted) return;
      for (const b of [hide, raw, edit, x]) b.disabled = true;
      if (choice === 'close') { closeGate(); chrome.runtime.sendMessage({ t: 'fs.gateDo', id, choice }).catch(() => {}); return; }
      closeGate();                                       // 카드가 초점을 쥐고 있으면 클립보드에 넣지 못한다
      try { window.focus(); await chrome.runtime.sendMessage({ t: 'fs.gateDo', id, choice }); } catch { }
    };
    hide.onclick = pick('hide'); raw.onclick = pick('raw'); edit.onclick = pick('edit'); x.onclick = pick('close');
    const mine = e => { e.stopPropagation(); if (e.type === 'keydown' && e.key === 'Escape') pick('close')(e); };   // 페이지의 단축키로 새지 않게
    for (const ev of ['keydown', 'keyup', 'keypress']) box.addEventListener(ev, mine);
    row.append(hide, raw); box.append(h, list, why, row, edit, x);
    document.documentElement.appendChild(host);
    hide.focus({ preventScroll: true });
  }

  /* ---------- 고르기 공통 ---------- */
  let picker = null;
  function hint(text) {
    const d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = `position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;background:#25231f;color:#f4f1ea;font:500 13px/1.45 system-ui,"Malgun Gothic",sans-serif;padding:9px 14px;border-radius:4px;pointer-events:none;box-shadow:0 1px 0 rgba(0,0,0,.25)`;
    return d;
  }
  function endPick() { const p = picker; picker = null; return p ? p.cleanup() || Promise.resolve() : Promise.resolve(); }
  /* 떠 있는 막대(고정·붙은 끈끈이)가 상자 일부를 덮고 있는가.
   * 상자를 통째로 품은 높은 층(배경·앱 틀)과, 상자가 통째로 감싼 막대(막대를 찍으려는 것)는 보이는 그대로 둔다 */
  function obstructed(box) {
    for (const { el, cs, r } of scanPositioned()) {
      if (!(cs.position === 'fixed' || stuckNow(el, cs, r)) || !overlaps(r, box)) continue;
      if (st.target && (el.contains(st.target) || st.target.contains(el))) continue;
      if ((tallLayer(r) && holds(r, box)) || holds(box, r)) continue;
      return true;
    }
    return false;
  }
  async function submit(kind, docRect, forceViewport, el, asSeen) {
    endPick();
    await raf2(); await sleep(60);
    for (let i = 0, prev = '', same = 0; i < 15 && same < 2; i++) {   // 부드러운 스크롤·휠 관성이 멈출 때까지(최대 약 0.5초)
      await raf2(); const now = scrollX + ',' + scrollY; same = now === prev ? same + 1 : 0; prev = now;
    }
    const x = Math.round(docRect.x), y = Math.round(docRect.y), w = Math.round(docRect.w), h = Math.round(docRect.h);
    let fits = x >= scrollX && y >= scrollY && x + w <= scrollX + innerWidth && y + h <= scrollY + innerHeight;
    if (fits && !forceViewport && !asSeen && obstructed({ left: x - scrollX, top: y - scrollY, right: x + w - scrollX, bottom: y + h - scrollY })) fits = false;   // 막대가 덮으면 스크롤 길로(막대를 치우고 찍는다). 끌어서 그린 상자는 보이는 그대로
    const range = { x, y, w, h };                        // 페이지 속 위치(설명 글에 쓴다)
    const base = { t: 'fs.picked', kind, el, range, sx: scrollX, sy: scrollY, forced: !!forceViewport };
    if (fits || forceViewport) {
      const vx = Math.max(0, x - scrollX), vy = Math.max(0, y - scrollY);
      chrome.runtime.sendMessage({ ...base, viewport: true, vw: innerWidth, region: { x: vx, y: vy, w: Math.min(w, innerWidth - vx), h: Math.min(h, innerHeight - vy) } });
    } else {
      const cx = Math.max(x, scrollX), cw = Math.min(x + w, scrollX + innerWidth) - cx;
      chrome.runtime.sendMessage({ ...base, viewport: false, region: { x: cx, y: Math.max(0, y), w: Math.max(1, cw), h } });
    }
  }


  /* ---------- 고른 요소를 코드에서 찾을 수 있게 설명하기 ---------- */
  function cssPath(el) {
    const out = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement && out.length < 6; n = n.parentElement) {
      if (n.id && /^[A-Za-z][\w-]*$/.test(n.id) && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) { out.unshift('#' + n.id); break; }
      let sel = n.tagName.toLowerCase();
      const cls = [...n.classList].filter(c => /^[A-Za-z_][\w-]*$/.test(c) && c.length < 32).slice(0, 2);
      if (cls.length) sel += '.' + cls.join('.');
      const sib = n.parentElement ? [...n.parentElement.children].filter(c => c.tagName === n.tagName) : [];
      if (sib.length > 1) sel += `:nth-of-type(${sib.indexOf(n) + 1})`;
      out.unshift(sel);
    }
    return out.join(' > ');
  }
  function describe(el) {
    try {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(), css = {};
      const keys = ['display', 'position', 'width', 'height', 'margin', 'padding', 'font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border', 'border-radius', 'box-shadow', 'opacity', 'z-index', 'overflow'];
      if (/flex|grid/.test(cs.display)) keys.push('flex-direction', 'justify-content', 'align-items', 'gap', 'grid-template-columns');
      const skip = { opacity: '1', 'z-index': 'auto', overflow: 'visible', 'box-shadow': 'none', 'border-radius': '0px', position: 'static', 'background-color': 'rgba(0, 0, 0, 0)', gap: 'normal', 'grid-template-columns': 'none' };
      for (const k of keys) { const v = cs.getPropertyValue(k); if (v && skip[k] !== v) css[k] = v.length > 90 ? v.slice(0, 90) + '…' : v; }
      const attrs = {};
      for (const a of [...el.attributes].slice(0, 12)) if (a.name !== 'style') attrs[a.name] = a.value.length > 120 ? a.value.slice(0, 120) + '…' : a.value;
      let html = el.outerHTML.replace(/\s+/g, ' ');
      if (html.length > 1200) html = html.slice(0, 1200) + ' …';
      const chain = []; for (let n = el.parentElement; n && n !== document.body && chain.length < 3; n = n.parentElement) chain.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.classList.length ? '.' + [...n.classList].slice(0, 2).join('.') : ''));
      return { selector: cssPath(el), tag: el.tagName.toLowerCase(), size: `${Math.round(r.width)} × ${Math.round(r.height)}`, text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 100), attrs, css, html, parents: chain, children: el.children.length };
    } catch (e) { return null; }
  }

  /* ---------- 범위 고르기: 눌러서 시작 → 스크롤 → 눌러서 끝 (끌면 상자) · 자석 안내선 ----------
   * 안내선은 커서 가까이(SNAP px)에 있는 요소의 위·아래 변에 붙는다. 상세 이미지가 이어진 상품 페이지라면
   * 이미지 경계에 딱 맞춰 자를 수 있다. 가로는 시작·끝 요소를 함께 담는 칸(상세 이미지 열 등)만 고른다 */
  const SNAP = 12;
  const KIND = { img: '이미지', picture: '이미지', figure: '이미지', video: '동영상', canvas: '그림', svg: '그림', iframe: '삽입 화면', table: '표', thead: '표', tbody: '표', tr: '표 줄', ul: '목록', ol: '목록', dl: '목록', li: '항목', p: '문단', h1: '제목', h2: '제목', h3: '제목', h4: '제목', h5: '제목', h6: '제목', section: '구역', article: '글', main: '구역', aside: '옆 칸', header: '머리글', footer: '바닥글', nav: '메뉴', form: '입력 칸', button: '버튼', hr: '구분선' };
  const MEDIA = /^(img|picture|video|canvas|svg|iframe)$/;
  const rankOf = el => !el ? 0 : MEDIA.test(el.localName) ? 3 : /^(h[1-6]|table|hr|figure)$/.test(el.localName) ? 2 : 1;
  const fmt = n => Math.round(n).toLocaleString('en-US');

  function pickRegion() {
    const de = document.documentElement, body = document.body;
    const mac = /Mac/i.test(navigator.platform), FREE = mac ? '⌘' : 'Ctrl';
    const ui = document.createElement('div');
    ui.id = '__takbon_ui';
    ui.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483646;cursor:crosshair;overflow:hidden;user-select:none;-webkit-user-select:none;background:rgba(16,24,40,.22)';
    const part = css => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;display:none;box-sizing:border-box;' + css; ui.appendChild(d); return d; };
    const band = part(`outline:1.5px solid ${ACCENT};box-shadow:0 0 0 200vmax rgba(16,24,40,.42)`);
    const target = part(`border:1px dashed ${ACCENT};background:rgba(217,83,59,.07)`);
    const level = part('height:0;left:0;right:0;border-top:1px solid rgba(217,83,59,.4)');   // 페이지 가로 전체에 흐린 수평선
    const guide = part('height:0');
    const vguide = part('width:0;top:0;bottom:0');
    const startLine = part(`height:0;border-top:2px solid ${ACCENT}`);
    const chip = part(`background:${ACCENT};color:#fff;font:600 11px/1 system-ui,"Malgun Gothic",sans-serif;padding:4px 7px;border-radius:4px;white-space:nowrap`);
    const tag = part(`background:${NAVY};color:#fff;font:600 11px/1 system-ui,"Malgun Gothic",sans-serif;padding:5px 8px;border-radius:5px;white-space:nowrap`);
    const tip = hint('');
    tip.style.borderRadius = '14px'; tip.style.textAlign = 'center'; tip.style.padding = '9px 18px';
    de.appendChild(ui); de.appendChild(tip);

    let mode = 'start';            // start: 시작점 고르는 중 · end: 끝점 고르는 중 · drag: 끌어서 상자 · busy: 고른 범위의 이미지 불러오는 중
    let cx = -1, cy = -1, shift = false, free = false, dead = false, skip = false;
    let startY = 0, startEl = null, startRef = null, down = null, anchor = null, drag = null, raf = 0, ticking = false;
    let busyRun = null, restoreView = null;
    let memo = new Map();

    /* 떠 있는 것(고정·위나 아래에 붙어 있는 끈끈이)은 캡처에서 빠지므로 자석 대상에서도 뺀다 */
    const floating = el => {
      if (!el || el === de || el === body) return false;
      if (memo.has(el)) return memo.get(el);
      let v = floating(el.parentElement);
      if (!v) { const cs = getComputedStyle(el); v = cs.position === 'fixed' || (cs.position === 'sticky' && stuckNow(el, cs)); }
      memo.set(el, v);
      return v;
    };
    const stack = (x, y) => (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) ? [] :
      document.elementsFromPoint(x, y).filter(el => el !== ui && el !== de && el !== body && !floating(el));

    /* 가까운 경계 찾기: axis가 y면 위·아래 변, x면 왼·오른 변.
     * 거의 같은 거리면 ① 고르는 범위에 들어가는 쪽(prefer: 끝을 아래에 두면 '아래' 변) ② 이미지 > 제목·표 > 나머지 ③ 큰 것 */
    function snap(x, y, axis, prefer) {
      const at = axis === 'y' ? y : x, cands = [], seen = new Set();
      const add = (el, r) => {
        const edges = axis === 'y' ? [['위', r.top], ['아래', r.bottom]] : [['왼쪽', r.left], ['오른쪽', r.right]];
        for (const [side, v] of edges) { const d = Math.abs(v - at); if (d <= SNAP) cands.push({ el, side, v, d, rank: rankOf(el), area: r.width * r.height }); }
      };
      const pts = axis === 'y' ? [[x, y], [x, y - SNAP], [x, y + SNAP]] : [[x, y], [x - SNAP, y], [x + SNAP, y]];
      for (const [px, py] of pts) for (const el of stack(px, py)) {
        if (seen.has(el)) continue; seen.add(el);
        const r = el.getBoundingClientRect();
        if (r.width < 24 || (r.height < 6 && el.localName !== 'hr')) continue;
        add(el, r);
      }
      if (axis === 'y') {
        if (document.images.length <= 2000) for (const img of document.images) {   // pointer-events:none 이라 elementsFromPoint에 잡히지 않는 이미지도 경계로 쓴다(이미지가 아주 많은 페이지는 건너뛴다)
          if (seen.has(img)) continue;
          const r = img.getBoundingClientRect();
          if (r.width < 24 || r.height < 6 || x < r.left || x > r.right || r.bottom < y - SNAP || r.top > y + SNAP) continue;
          if (floating(img) || !exposed(img)) continue;
          seen.add(img); add(img, r);
        }
        const top = -scrollY, bot = Math.max(de.scrollHeight, body ? body.scrollHeight : 0) - scrollY;   // 페이지 맨 위·맨 아래
        for (const [side, v] of [['맨 위', top], ['맨 아래', bot]]) { const d = Math.abs(v - at); if (d <= SNAP) cands.push({ el: null, side, v, d, rank: 0, area: 0 }); }
      }
      if (!cands.length) return null;
      const min = Math.min(...cands.map(c => c.d));
      return cands.filter(c => c.d <= min + 1.5).sort((a, b) => (b.side === prefer) - (a.side === prefer) || b.rank - a.rank || b.area - a.area)[0];
    }
    const label = s => !s ? '' : s.el ? t('{what} {side}에 맞춤', { what: t(KIND[s.el.localName] || (MEDIA.test(s.el.localName) ? '이미지' : '상자')), side: t(s.side) }) : t('페이지 {side}에 맞춤', { side: t(s.side) });

    /* 가로 칸: 시작·끝 요소를 함께 담는 가장 가까운 조상 → 띠에 실제로 그려진 내용의 폭으로 좁힌다.
     * 거의 화면 폭이면 화면 폭 전체(스크롤 막대 제외) */
    const common = (a, b) => { const s = new Set(); for (let n = a; n; n = n.parentElement) s.add(n); for (let n = b; n; n = n.parentElement) if (s.has(n)) return n; return null; };
    const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;
    let bgMemo = new Map(), budget = 0, spanVW = innerWidth;
    const behind = el => {
      if (!el) return 'rgb(255, 255, 255)';
      if (bgMemo.has(el)) return bgMemo.get(el);
      const b = getComputedStyle(el).backgroundColor, v = CLEAR.test(b) ? behind(el.parentElement) : b;
      bgMemo.set(el, v); return v;
    };
    const solid = el => {                                  // 눈에 보이는 판(배경이 뒤와 다르거나 테두리·그림자)이면 통째로
      if (/^(img|picture|video|canvas|svg|iframe|input|textarea|select|button|table|hr)$/.test(el.localName)) return true;
      const cs = getComputedStyle(el);
      if (cs.backgroundImage !== 'none' || parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderRightWidth) > 0 || cs.boxShadow !== 'none') return true;
      return !CLEAR.test(cs.backgroundColor) && cs.backgroundColor !== behind(el.parentElement);
    };
    /* 띠(y0~y1)에 걸친 자식들의 가로 폭. 크기 0인 감싸개(display:contents·float만 든 상자)는 그 자식을 본다.
     * 넘쳐 보이는 자식은 넘친 만큼 넓히고, 잘라 내는(overflow) 부모일 때만 부모 폭으로 자른다. 아무것도 없으면 null */
    function span(el, y0, y1, depth) {
      const r = el.getBoundingClientRect(), empty = r.width < 1 || r.height < 1;
      if (--budget < 0) return empty ? null : [r.left, r.right];
      if (!empty && (depth <= 0 || solid(el))) return [r.left, r.right];
      let l = Infinity, rr = -Infinity;
      for (const n of el.childNodes) {
        if (n.nodeType === 3) { if (!empty && n.nodeValue.trim()) return [r.left, r.right]; continue; }
        if (n.nodeType !== 1 || n === ui) continue;
        const q = n.getBoundingClientRect(), qe = q.width < 1 || q.height < 1;
        if (qe ? !n.firstElementChild : (q.bottom <= y0 || q.top >= y1)) continue;
        const s = span(n, y0, y1, qe ? depth : depth - 1);
        if (s && s[1] > 0 && s[0] < spanVW) { l = Math.min(l, Math.max(0, s[0])); rr = Math.max(rr, Math.min(spanVW, s[1])); }   // 화면 밖으로 밀어 둔 글자(left:-9999px)는 빼고
      }
      if (l === Infinity) return empty ? null : [r.left, r.right];
      if (empty || getComputedStyle(el).overflowX === 'visible') return [l, rr];
      return [Math.max(r.left, l), Math.min(r.right, rr)];
    }
    function column(a, b, y0, y1) {
      const vw = de.clientWidth || innerWidth, full = [0, vw];
      bgMemo = new Map(); budget = 1500; spanVW = vw;      // 아주 긴 목록에서도 한 번에 읽는 요소 수를 묶어 둔다
      if (shift) return full;
      if (a && !a.isConnected) a = null;
      if (b && !b.isConnected) b = null;
      let c = a && b ? common(a, b) : a || b;
      for (; c && c !== de && c !== body; c = c.parentElement) if (c.getBoundingClientRect().width >= 160) break;
      if (!c || c === de || c === body) return full;
      const s = span(c, y0, y1, 4);
      if (!s) return full;
      const l = Math.max(0, s[0]), r = Math.min(vw, s[1]);
      if (r - l >= vw * 0.9 || r - l < 40) return full;
      return [Math.round(l), Math.round(r)];
    }
    /* 미리보기용: 시작·끝 요소와 띠(64px 단위)가 그대로면 지난 결과를 쓴다(누를 때는 새로 잰다) */
    let colKey = null, colVal = null;
    const columnLive = (a, b, y0, y1) => {
      const k = [a, b, shift, scrollX, innerWidth, Math.round((y0 + scrollY) / 64), Math.round((y1 + scrollY) / 64)];
      if (colKey && k.every((v, i) => v === colKey[i])) return colVal;
      colKey = k; return (colVal = column(a, b, y0, y1));
    };

    /* 지금 커서 자리의 안내선 (화면 좌표) */
    const guideNow = () => {
      const s = free ? null : snap(cx, cy, 'y', mode === 'end' && cy + scrollY >= startDocY() ? '아래' : '위');
      return { y: s ? s.v : cy, el: s && s.el ? s.el : stack(cx, cy)[0] || null, s };
    };
    const pointNow = () => {                                      // 끄는 중이면 움직이는 모서리 쪽 변을 먼저
      const right = drag ? cx + scrollX >= drag.x : false, below = drag ? cy + scrollY >= drag.y : false;
      const sx = free ? null : snap(cx, cy, 'x', right ? '오른쪽' : '왼쪽'), sy = free ? null : snap(cx, cy, 'y', below ? '아래' : '위');
      return { x: (sx ? sx.v : cx) + scrollX, y: (sy ? sy.v : cy) + scrollY, sx, sy };
    };

    /* ---- 그리기 ---- */
    const show = (d, on) => { d.style.display = on ? 'block' : 'none'; };
    const place = (d, x, y, w, h) => { d.style.left = x + 'px'; d.style.top = y + 'px'; if (w != null) d.style.width = Math.max(0, w) + 'px'; if (h != null) d.style.height = Math.max(0, h) + 'px'; };
    const line = (d, x0, x1, y, snapped) => {
      d.style.borderTop = snapped ? `2px solid ${ACCENT}` : `1.5px dashed ${ACCENT}`;
      d.style.boxShadow = snapped ? '0 0 0 1px rgba(255,255,255,.55)' : 'none';
      place(d, x0, Math.round(y) - (snapped ? 1 : 0), x1 - x0); show(d, true);
    };
    const outlineOf = el => {
      if (!el) return show(target, false);
      const r = el.getBoundingClientRect();
      place(target, r.left, r.top, r.width, r.height); show(target, true);
    };
    const tagAt = (text, x, y) => {
      if (!text) return show(tag, false);
      tag.textContent = text; show(tag, true);
      const w = tag.offsetWidth;
      place(tag, Math.max(4, Math.min(x + 14, innerWidth - w - 6)), y < 34 ? y + 8 : y - 28);
    };
    function setTip() {
      const [a, b] = mode === 'drag' ? [t('놓으면 캡처해요'), t('화면 끝에 닿으면 저절로 스크롤돼요 · {k} 자석 끄기 · Esc 취소', { k: FREE })]
        : mode === 'busy' ? [t('고른 범위의 이미지를 불러오고 있어요'), t('Enter 바로 캡처 · Esc 취소')]
        : mode === 'end' ? [t('스크롤해서 끝날 곳을 누르세요'), t('Shift 화면 폭 전체 · {k} 자석 끄기 · Enter 여기까지 · Backspace 시작점 다시 · Esc 취소', { k: FREE })]
        : [t('시작할 곳을 누르세요'), t('끌어서 상자로 골라도 돼요 · {k} 누르는 동안 자석 끄기 · Esc 취소', { k: FREE })];
      tip.textContent = '';
      const m = document.createElement('div'); m.textContent = a;
      const s = document.createElement('div'); s.textContent = b; s.style.cssText = 'font-weight:400;font-size:11.5px;color:rgba(244,241,234,.72);margin-top:2px';
      tip.append(m, s);
    }
    function render() {
      raf = 0; memo = new Map();
      if (cy > 0 && cy < 120) { tip.style.top = 'auto'; tip.style.bottom = '16px'; } else { tip.style.bottom = 'auto'; tip.style.top = '16px'; }
      if (cx < 0 || mode === 'busy') return;
      if (mode === 'drag') {
        if (!drag) return;
        const p = pointNow();
        const x = Math.min(drag.x, p.x) - scrollX, y = Math.min(drag.y, p.y) - scrollY, w = Math.abs(p.x - drag.x), h = Math.abs(p.y - drag.y);
        ui.style.background = 'transparent';
        place(band, x, y, w, h); show(band, true);
        show(level, false); show(startLine, false); show(chip, false);
        if (p.sy) line(guide, 0, innerWidth, p.sy.v, true); else show(guide, false);
        if (p.sx) { vguide.style.borderLeft = `2px solid ${ACCENT}`; place(vguide, Math.round(p.sx.v) - 1, 0); show(vguide, true); } else show(vguide, false);
        outlineOf(p.sy && p.sy.el || p.sx && p.sx.el || null);
        tagAt(`${fmt(w)} × ${fmt(h)}`, cx, cy);
        return;
      }
      show(vguide, false);
      const g = guideNow();
      place(level, 0, Math.round(g.y)); show(level, true);
      outlineOf(g.s && g.s.el);
      const note = g.s ? label(g.s) : free ? t('자석 꺼짐') : '';
      if (mode === 'start') {
        ui.style.background = 'rgba(16,24,40,.22)';
        show(band, false); show(startLine, false); show(chip, false);
        const [x0, x1] = columnLive(g.el, g.el, g.y - 1, g.y + 1);
        line(guide, x0, x1, g.y, !!g.s);
        tagAt(note, cx, g.y);
        return;
      }
      const sy = startDocY() - scrollY, top = Math.min(sy, g.y), bot = Math.max(sy, g.y);
      const [x0, x1] = columnLive(startEl, g.el, top, bot);
      ui.style.background = 'transparent';
      place(band, x0, top, x1 - x0, bot - top); show(band, true);
      line(guide, x0, x1, g.y, !!g.s);
      place(startLine, x0, Math.round(sy) - 1, x1 - x0); show(startLine, sy > -4 && sy < innerHeight + 4);
      chip.textContent = sy < 0 ? t('▲ 시작점 {n}px 위', { n: fmt(-sy) }) : sy > innerHeight ? t('▼ 시작점 {n}px 아래', { n: fmt(sy - innerHeight) }) : t('시작점');
      show(chip, true);
      place(chip, Math.max(4, x0), Math.max(6, Math.min(sy - 24, innerHeight - 30)));
      tagAt(`${fmt(x1 - x0)} × ${fmt(bot - top)}${note ? ' · ' + note : ''}`, cx, g.y);
    }
    const schedule = () => { if (!raf && !dead) raf = requestAnimationFrame(render); };

    /* ---- 시작·끝 자리: 요소에 묶어 둔다 ----
     * 늦게 뜨는 이미지 때문에 앞쪽 내용이 늘거나 줄어도 같은 경계를 가리키게. 끈끈이(지금 붙지 않았어도 곧 붙을 수 있다)와
     * 그 자식은 스크롤하면 화면을 따라 움직이므로 끈끈이 바깥 조상에 묶는다. 묶은 요소가 나중에 고정·끈끈이로 바뀌면 누른 때의 높이를 쓴다 */
    const pinned = el => { for (let n = el; n && n !== de && n !== body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
    const stableOf = el => {
      let s = el;
      for (let n = el; n && n !== de && n !== body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') s = n.parentElement; }
      return s && s !== de && s !== body ? s : null;
    };
    function refOf(g) {
      if (g.s && !g.s.el) return g.s.side === '맨 위' ? { el: null } : null;     // 맨 아래는 누른 때의 높이(끝없이 늘어나는 페이지를 따라가지 않게)
      const el0 = g.s ? g.s.el : g.el, el = el0 && stableOf(el0);
      if (!el) return null;
      const p = el.parentElement && el.parentElement !== body && el.parentElement !== de ? el.parentElement : null;
      return { el, edge: el === el0 && g.s ? g.s.side : '', off: g.y - el.getBoundingClientRect().top, p, poff: p ? g.y - p.getBoundingClientRect().top : 0 };
    }
    function refY(r, fallback) {
      if (r && !r.el) return 0;
      if (r && r.el.isConnected && !pinned(r.el)) {
        const q = r.el.getBoundingClientRect();
        if (q.width || q.height) return (r.edge === '위' ? q.top : r.edge === '아래' ? q.bottom : q.top + r.off) + scrollY;
      }
      if (r && r.p && r.p.isConnected && !pinned(r.p)) return r.p.getBoundingClientRect().top + r.poff + scrollY;   // 요소가 나중에 고정으로 바뀌면 부모 기준으로
      return fallback;
    }
    const startDocY = () => refY(startRef, startY);

    /* ---- 고른 범위에서 아직 받지 않은 이미지 ----
     * 가로 칸과 겹치고 잘려 가려지지 않은 것만(접힌 「더보기」에 가려진 이미지나 넘긴 슬라이드는 받아지지 않는다).
     * JS로 늦게 불러오는 이미지는 data-src 같은 속성에 진짜 주소를 두고 자리표시 그림(또는 빈 src)을 쓴다 */
    const lazyAttr = img => { for (const a of img.attributes) if (a.name.startsWith('data-') && /src|lazy|original|url/i.test(a.name) && /\.(jpe?g|png|gif|webp|avif)|^https?:|^\/\//i.test(a.value) && a.value !== img.getAttribute('src')) return true; return false; };
    function pendingIn(y0, y1, x0, x1) {
      const box = { left: x0, right: x1, top: y0 - scrollY, bottom: y1 - scrollY }, out = [];
      for (const img of document.images) {
        if (stuck.has(img) || !img.getClientRects().length) continue;
        if (img.complete && !(lazyAttr(img) && (!img.getAttribute('src') || img.naturalWidth <= 4))) continue;
        if (exposed(img, box)) out.push(img);
      }
      return out;
    }
    /* 범위를 한 번 훑어 내려가며 이미지를 받아 둔다. 이미지가 커지며 끝점이 밀려나도 끝점 요소를 따라간다.
     * 이미지가 계속 받아지는 동안은 기다리고, 4초 동안 하나도 끝나지 않으면 그 이미지는 두고 넘어간다(모두 합쳐 20초까지).
     * 다 훑은 뒤에는 처음에 덜 받아져 있던 것이 받아지는 동안 조금 더 기다린다(8초까지, 4초 동안 진전 없으면 그만) */
    async function loadThrough(range, pend) {
      const x = scrollX, t0 = Date.now(), BUDGET = 20000, alive = () => !dead && !skip;
      let y = Math.min(...range());
      for (let i = 0; i < 400 && alive() && Date.now() - t0 < BUDGET; i++) {
        window.scrollTo({ left: x, top: Math.max(0, y), behavior: 'instant' });
        await sleep(120); await raf2();
        await settleImages(Math.max(0, BUDGET - (Date.now() - t0)), { alive, stall: 4000 });
        if (!alive()) return;
        const bot = Math.max(...range());
        if (scrollY + innerHeight >= bot - 1 || scrollY + innerHeight >= de.scrollHeight - 1) break;
        y = scrollY + Math.round(innerHeight * 0.85);
      }
      const t1 = Date.now(), left = () => pend.filter(img => img.isConnected && !img.complete && !stuck.has(img)).length;
      for (let least = left(), moved = t1; alive() && least && Date.now() - t1 < 8000 && Date.now() - moved < 4000;) {
        await sleep(120);
        const n = left(); if (n < least) { least = n; moved = Date.now(); }
      }
    }

    /* ---- 동작 ---- */
    const stop = e => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
    const mods = e => { shift = e.shiftKey; free = e.ctrlKey || e.metaKey; };
    function setStart() {
      if (cx < 0) return;
      memo = new Map();
      const g = guideNow();
      startY = g.y + scrollY; startEl = g.el; startRef = refOf(g); mode = 'end';
      setTip(); schedule();
    }
    function resetStart() { mode = 'start'; startEl = null; startRef = null; drag = null; down = null; anchor = null; ticking = false; setTip(); schedule(); }
    async function finishRange() {
      if (cx < 0 || mode !== 'end') return;
      memo = new Map();
      const g = guideNow(), endRef = refOf(g), endY = g.y + scrollY, endVY = g.y, endEl = g.el;
      const range = () => [startDocY(), refY(endRef, endY)];
      let [a, b] = range();
      if (Math.abs(b - a) < 4) return;                               // 같은 곳을 또 누르면 무시
      let [x0, x1] = column(startEl, endEl, Math.min(a, b) - scrollY, Math.max(a, b) - scrollY);
      const pend = pendingIn(Math.min(a, b), Math.max(a, b), x0, x1);
      if (pend.length) {
        mode = 'busy'; skip = false; ui.style.background = 'transparent';
        for (const d of ui.children) show(d, false);
        setTip();
        restoreView = () => window.scrollTo({ left: scrollX, top: Math.max(0, refY(endRef, endY) - endVY), behavior: 'instant' });   // 끝점을 누른 그 화면 자리
        busyRun = loadThrough(range, pend);
        await busyRun; busyRun = null;
        if (dead) return;                                            // 다른 캡처가 시작돼 걷혔으면 스크롤을 건드리지 않는다
        restoreView(); restoreView = null; await raf2();
        if (dead) return;
        [a, b] = range();
        if (Math.abs(b - a) < 4) { mode = 'end'; setTip(); schedule(); return; }
        memo = new Map();
        [x0, x1] = column(startEl, endEl, Math.min(a, b) - scrollY, Math.max(a, b) - scrollY);
      }
      const y0 = Math.round(Math.min(a, b)), y1 = Math.round(Math.max(a, b));
      submit('region', { x: x0 + scrollX, y: y0, w: x1 - x0, h: y1 - y0 }, false);
    }
    function finishDrag() {
      memo = new Map();
      if (!drag) { resetStart(); return; }
      const p = pointNow();
      const x0 = Math.round(Math.min(drag.x, p.x)), y0 = Math.round(Math.min(drag.y, p.y)), x1 = Math.round(Math.max(drag.x, p.x)), y1 = Math.round(Math.max(drag.y, p.y));
      ticking = false;
      if (x1 - x0 < 6 || y1 - y0 < 6) { resetStart(); return; }
      submit('region', { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, false, undefined, true);
    }
    const tick = () => {                                              // 끄는 동안 화면 끝에 닿으면 저절로 스크롤
      if (!ticking || mode !== 'drag' || dead) { ticking = false; return; }
      const dy = cy > innerHeight - 36 ? 18 : cy < 36 ? -18 : 0;
      if (dy) { window.scrollBy(0, dy); schedule(); }
      requestAnimationFrame(tick);
    };
    const onDown = e => {
      if (e.target !== ui) return;
      if (e.button === 1) return;                                     // 가운데 단추(자동 스크롤)는 그대로
      stop(e);
      if (e.button !== 0 || mode === 'busy') return;
      mods(e); cx = e.clientX; cy = e.clientY;
      memo = new Map();
      down = { x: cx, y: cy };
      anchor = mode === 'start' ? pointNow() : null;
    };
    const onMove = e => {
      cx = e.clientX; cy = e.clientY; mods(e);
      if (down && anchor && mode === 'start' && Math.hypot(cx - down.x, cy - down.y) > 5) {
        mode = 'drag'; drag = anchor; setTip();
        if (!ticking) { ticking = true; requestAnimationFrame(tick); }
      }
      schedule();
    };
    const onUp = e => {
      if (e.button !== 0 || !down) return;
      stop(e); mods(e); cx = e.clientX; cy = e.clientY; down = null;
      if (mode === 'drag') finishDrag();
      else if (mode === 'start') setStart();
      else if (mode === 'end') finishRange();
    };
    const cancel = () => {
      const back = mode === 'busy' ? restoreView : null;            // 이미지 불러오다 그만두면 끝점을 누른 화면으로 되돌린다
      restoreView = null;
      endPick();
      if (back) back();
      chrome.runtime.sendMessage({ t: 'fs.pickCancel' });
    };
    const onMenu = e => { if (e.target !== ui) return; stop(e); if (mode === 'start') cancel(); else if (mode !== 'busy') resetStart(); };
    const onKey = e => {
      if (e.key === 'Escape') { stop(e); cancel(); }
      else if (mode === 'busy') { if (e.key === 'Enter') { stop(e); skip = true; } else if (/^(Backspace|Delete| |PageDown|PageUp|ArrowDown|ArrowUp|Home|End)$/.test(e.key)) stop(e); }
      else if (e.key === 'Enter') { stop(e); if (mode === 'start') setStart(); else if (mode === 'end') finishRange(); }
      else if ((e.key === 'Backspace' || e.key === 'Delete') && mode === 'end') { stop(e); resetStart(); }
      else if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') { mods(e); schedule(); }
    };
    const onKeyUp = e => { if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') { mods(e); schedule(); } };
    const onBlur = () => { shift = false; free = false; if (mode === 'drag') resetStart(); else { down = null; anchor = null; schedule(); } };
    const onWheel = e => {                                            // Shift·Ctrl을 누른 채 굴려도 옆으로 밀리거나 확대되지 않고 아래위로만
      if (mode === 'busy') { e.preventDefault(); return; }
      if (!(e.shiftKey || e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      window.scrollBy(0, (e.deltaY || e.deltaX) * k);
    };
    const block = e => { if (e.target === ui) stop(e); };
    setTip();
    ui.addEventListener('mousedown', onDown);
    ui.addEventListener('click', block);
    ui.addEventListener('dblclick', block);
    ui.addEventListener('contextmenu', onMenu);
    ui.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mouseup', onUp, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    window.addEventListener('blur', onBlur);
    picker = {
      cleanup() {                                                     // 이미지를 불러오던 중이면 그 작업이 멈출 때 끝나는 약속을 돌려준다
        dead = true; ticking = false; if (raf) cancelAnimationFrame(raf);
        ui.remove(); tip.remove();
        window.removeEventListener('mousemove', onMove, true); window.removeEventListener('mouseup', onUp, true);
        window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKeyUp, true);
        window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule); window.removeEventListener('blur', onBlur);
        return busyRun ? busyRun.catch(() => {}) : Promise.resolve();
      }
    };
  }

  /* ---------- 요소 고르기 (↑ 부모, ↓ 자식) ---------- */
  function pickElement() {
    const de = document.documentElement;
    const box = document.createElement('div');
    box.id = '__takbon_ui';
    box.style.cssText = `position:fixed;z-index:2147483646;pointer-events:none;border:2px solid ${ACCENT};background:rgba(217,83,59,.14);box-sizing:border-box;display:none`;
    const tag = document.createElement('div');
    tag.style.cssText = `position:absolute;left:-2px;top:-24px;background:${NAVY};color:#fff;font:600 11px system-ui;padding:3px 7px;border-radius:4px;white-space:nowrap`;
    box.appendChild(tag);
    const tip = hint(t('캡처할 요소를 누르세요 · ↑ 넓게 · ↓ 좁게 · Esc 취소'));
    de.appendChild(box); de.appendChild(tip);

    let cur = null, trail = [];
    const paint = () => {
      if (!cur) { box.style.display = 'none'; return; }
      const r = cur.getBoundingClientRect();
      box.style.display = 'block';
      box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.width = r.width + 'px'; box.style.height = r.height + 'px';
      tag.style.top = r.top < 26 ? '2px' : '-24px';
      tag.textContent = `${cur.tagName.toLowerCase()}${cur.id ? '#' + cur.id : ''}  ${Math.round(r.width)} × ${Math.round(r.height)}`;
    };
    const move = e => { const el = document.elementFromPoint(e.clientX, e.clientY); if (el && el !== cur && el !== de) { cur = el; trail = []; paint(); } };
    const block = e => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
    const choose = e => {
      block(e);
      if (!cur) return;
      const el = cur, r = el.getBoundingClientRect();
      let fixed = false;
      for (let n = el; n && n !== de; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') { fixed = true; break; }
      st.target = el;
      submit('element', { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }, fixed, describe(el));
    };
    const key = e => {
      if (e.key === 'Escape') { block(e); endPick(); chrome.runtime.sendMessage({ t: 'fs.pickCancel' }); }
      else if (e.key === 'ArrowUp' && cur && cur.parentElement && cur.parentElement !== de) { block(e); trail.push(cur); cur = cur.parentElement; paint(); }
      else if (e.key === 'ArrowDown' && trail.length) { block(e); cur = trail.pop(); paint(); }
      else if (e.key === 'Enter' && cur) choose(e);
    };
    const scroll = () => paint();
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mousedown', block, true);
    window.addEventListener('mouseup', block, true);
    window.addEventListener('click', choose, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('scroll', scroll, true);
    picker = { cleanup() { box.remove(); tip.remove(); window.removeEventListener('mousemove', move, true); window.removeEventListener('mousedown', block, true); window.removeEventListener('mouseup', block, true); window.removeEventListener('click', choose, true); window.removeEventListener('keydown', key, true); window.removeEventListener('scroll', scroll, true); } };
  }

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    switch (msg.t) {
      case 'fs.prepare': closeGate(); prepare(msg).then(reply); return true;
      case 'fs.step': step(msg).then(reply); return true;
      case 'fs.restore': reply(restore()); break;
      case 'fs.scan': { let r; try { r = scanPII(msg.skip, msg.words); } catch (e) { r = { error: String(e && e.message || e) }; } reply(r); break; }
      case 'fs.hi': reply({ v: chrome.runtime.getManifest().version }); break;
      case 'fs.gate': gate(msg); reply({ ok: true }); break;
      case 'fs.note': note(msg); reply({ ok: true }); break;
      case 'fs.ctx': reply({ vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent, docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight }); break;
      case 'fs.pick':
        closeGate();
        Promise.resolve().then(endPick).catch(() => {})
          .then(() => { st.target = null; (msg.kind === 'element' ? pickElement : pickRegion)(); })
          .catch(() => {}).finally(() => reply({ ok: true }));
        return true;
      case 'fs.unpick': closeGate(); Promise.resolve().then(endPick).catch(() => {}).finally(() => reply({ ok: true })); return true;   // 고르던 중에 다른 캡처를 시작하면 고르기 화면을 걷고, 이미지 불러오기가 멈춘 뒤 답한다
      case 'fs.where': reply({ sx: scrollX, sy: scrollY, vw: innerWidth, vh: innerHeight }); break;
      case 'fs.links': {                               // PDF에서 누를 수 있게: 보이는 링크의 문서 좌표
        const out = [];
        for (const a of document.querySelectorAll('a[href]')) {
          let href = ''; try { href = new URL(a.getAttribute('href'), location.href).href; } catch { continue; }
          if (!/^(https?|mailto):/i.test(href)) continue;
          for (const r of a.getClientRects()) {
            if (r.width < 2 || r.height < 2) continue;
            const cs = getComputedStyle(a); if (cs.visibility === 'hidden') break;
            out.push({ href, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
            if (out.length >= 3000) break;
          }
          if (out.length >= 3000) break;
        }
        reply({ sx: scrollX, sy: scrollY, links: out }); break;
      }
    }
  });
})();
