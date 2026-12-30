/* 페이지 쪽 진행: 움직임 멈추기 → 찾기 → (찍기) → 다시 찾기 → 칠하기.
 * 페이지의 스크립트와 떨어진 자리(isolated world)에서 돈다. 찾은 자리는 여기에만 두고, 밖으로는 개수만 준다 */
globalThis.TAKBON_SHOT = (() => {
  const S = { skip: [], words: [], first: [], trail: [], last: [] };
  const tick = () => new Promise(done => { let n = 0; const f = () => ++n < 2 ? requestAnimationFrame(f) : done(); requestAnimationFrame(f); setTimeout(done, 250); });
  /* 문서 · 섀도 루트 · 같은 사이트 삽입 화면을 모두 모은다 */
  function roots() {
    const out = [], visit = r => {
      out.push(r);
      for (const el of r.querySelectorAll('*')) {
        const sh = el.shadowRoot || TAKBON_CLOSED.get(el); if (sh) visit(sh);
        if (/^I?FRAME$/.test(el.tagName)) { let d = null; try { d = el.contentDocument; } catch { } if (d && d.body) visit(d); }
      }
    };
    visit(document); return out;
  }
  /* 삽입 화면의 왼쪽 위(바깥 창 기준)와 배율 */
  function offset(d) {
    const up = []; for (let w = d.defaultView; w && w !== window && w.frameElement; w = w.parent) up.push(TAKBON_FRAME(w.frameElement) || [0, 0, 1, 1]);
    return up.reduceRight(([x, y, sx, sy], f) => [x + sx * f[0], y + sy * f[1], sx * f[2], sy * f[3]], [0, 0, 1, 1]);
  }
  const moves = () => roots().flatMap(r => { try { return r.getAnimations ? r.getAnimations().filter(a => a.playState === 'running') : []; } catch { return []; } });
  /* 시간이 멈춘 사이에 시작한 움직임은 시작 신호를 놓치거나, 아주 먼 뒤의 시각을 시작 시각으로 받아 영영 서 있게 된다(Chromium). 시작 시각을 다시 적어 준다 */
  const settle = () => { for (const a of moves()) try {
    const now = a.timeline.currentTime;
    if (a.pending) a.startTime = now - (a.currentTime || 0) / (a.playbackRate || 1); else if (typeof a.startTime === 'number' && a.startTime - now > 1e5) a.startTime = now;
  } catch { } };
  const page = r => ({ ...r, x: r.x + scrollX, y: r.y + scrollY });      // 창 기준 → 페이지 기준. 찍는 동안 스크롤되어도 그림과 맞는다
  function scan(box) {
    const r = TAKBON_SCAN(S.skip, S.words, { x0: box.x - scrollX, y0: box.y - scrollY, x1: box.x + box.width - scrollX, y1: box.y + box.height - scrollY });
    if (r.cut) throw 0;
    return { ...r, rects: r.rects.map(page) };
  }

  /* 찾은 글을 찍는 동안 따라간다: 그려질 때마다 자리를 적고, 이어진 두 자리는 사이까지 덮는다 */
  let watch = null;
  const shows = el => el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
  function follow(live, docs) {
    const prev = new Map(), trail = []; let on = true;
    const look = () => {
      for (const it of live) {
        if (it.el && !shows(it.el)) { prev.delete(it); continue; }
        const [ox, oy, sx, sy] = offset(it.d), now = [...it.of.getClientRects()].filter(r => r.width >= 1 && r.height >= 1).map(r => { const k = it.h ? Math.max(1, r.height * sy / it.h) : 1, g = it.g.map(v => v * k); return { x: r.left * sx + ox + scrollX - g[0], y: r.top * sy + oy + scrollY - g[1], w: r.width * sx + g[0] + g[2], h: r.height * sy + g[1] + g[3] }; })   /* 찍는 동안 글자가 커지면 여백도 함께 키운다 */ , was = prev.get(it);
        if (was) now.forEach((r, i) => { const q = was[Math.min(i, was.length - 1)]; if (q && (Math.abs(q.x - r.x) > .25 || Math.abs(q.y - r.y) > .25 || Math.abs(q.w - r.w) > .25 || Math.abs(q.h - r.h) > .25)) { const x = Math.min(q.x, r.x), y = Math.min(q.y, r.y); trail.push({ x, y, w: Math.max(q.x + q.w, r.x + r.w) - x, h: Math.max(q.y + q.h, r.y + r.h) - y }); } });
        else if (it.el) trail.push(...now);                                       // 숨어 있던 글이 나타났다
        prev.set(it, now);
      }
    };
    /* 찍는 사이에 나타났다가 사라진 글 */
    const born = new Set(), seen = new Set(); let flash = 0;
    const hit = s => !!s && s.length < 20000 && TAKBON_PII.find(s, S.skip).length > 0;
    const read = ms => { for (const m of ms) {
      if (m.type === 'characterData') { if (seen.has(m.target)) { if (hit(m.oldValue)) flash++; } else seen.add(m.target); continue; }
      for (const n of m.removedNodes) if (born.has(n) && hit(n.textContent)) flash++;
      for (const n of m.addedNodes) born.add(n);
    } };
    const mo = new MutationObserver(read); for (const d of docs) try { mo.observe(d, { childList: true, characterData: true, characterDataOldValue: true, subtree: true }); } catch { }
    const ch = new MessageChannel(); ch.port1.onmessage = () => { if (on) look(); };
    const f = () => { if (!on) return; look(); ch.port2.postMessage(0); requestAnimationFrame(f); }; look(); requestAnimationFrame(f);
    return () => { on = false; look(); read(mo.takeRecords()); mo.disconnect(); ch.port1.close(); return { trail, flash }; };
  }
  const near = (a, b) => a.t === b.t && Math.abs(a.x - b.x) < .5 && Math.abs(a.y - b.y) < .5 && Math.abs(a.w - b.w) < .5 && Math.abs(a.h - b.h) < .5;
  const inside = (r, list) => list.some(q => r.x >= q.x - 1 && r.y >= q.y - 1 && r.x + r.w <= q.x + q.w + 1 && r.y + r.h <= q.y + q.h + 1);

  return {
    /* CSS 움직임: ready → (브라우저가 시간의 빠르기를 0으로) → start → … → (빠르기를 되돌림) → end */
    async ready() { await Promise.race([Promise.allSettled(moves().map(a => a.ready)), new Promise(r => setTimeout(r, 400))]); return true; },
    async start(skip, words) {
      S.skip = skip; S.words = words; await tick();
      settle();
      /* 화면에 그려진 자리는 계산된 자리보다 한 장면 앞서 있을 수 있어, 조금 옮겼다가 되돌려 둘을 맞춘다 */
      const list = moves().filter(a => typeof a.currentTime === 'number').map(a => [a, a.currentTime]); if (!list.length) return true;
      const put = (a, t) => { try { a.currentTime = t; } catch { } };
      for (const [a, t] of list) { let end = Infinity; try { end = a.effect.getComputedTiming().endTime; } catch { } put(a, t >= 50 ? t - 50 : t + Math.min(50, Math.max(0, end - t) / 2)); }   // 끝을 넘겨 끝났다는 신호가 나가지 않게
      await tick(); for (const [a, t] of list) put(a, t);
      await tick(); return true;
    },
    end() { settle(); (async () => { for (let i = 0; i < 6; i++) { await tick(); settle(); } })(); return true; },
    /* 찾은 뒤 두 번 그려질 때까지 따라가고 나서 찍는다: 찍힌 화면이 찾기 전의 것이 되지 않게 */
    async before(box) { try { settle(); const r = scan(box); S.first = r.rects; watch = follow(r.live, r.docs); await tick(); return 'ok'; } catch (e) { return e === 0 ? 'big' : 'fail'; } },
    after(box) {
      const w = watch ? watch() : { trail: [], flash: 0 }; watch = null;
      try {
        const r = scan(box); S.trail = w.trail; S.last = r.rects; S.open = r.open; S.odd = r.odd; S.flash = w.flash;
        S.new = r.rects.filter(q => !inside(q, S.first) && !inside(q, S.trail));
        const still = !w.trail.length && !w.flash && S.first.length === S.last.length && S.first.every((q, i) => near(q, S.last[i]));
        return still ? 'still' : S.new.length || w.flash ? 'unsure' : 'moved';
      } catch (e) { return e === 0 ? 'big' : 'fail'; }
    },
    /** 찍은 그림(PNG)에 찾은 자리를 불투명하게 칠해 돌려준다 */
    async paint(b64, box, type, quality, color) {
      const raw = atob(b64), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const pic = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = pic.width, H = pic.height, kx = W / box.width, ky = H / box.height;
      const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { alpha: false, willReadFrequently: true }); g.drawImage(pic, 0, 0); pic.close();
      g.fillStyle = color;
      for (const r of [...S.first, ...S.trail, ...S.last]) {
        const x = Math.max(0, Math.floor((r.x - box.x) * kx)), y = Math.max(0, Math.floor((r.y - box.y) * ky)), x2 = Math.min(W, Math.ceil((r.x + r.w - box.x) * kx)), y2 = Math.min(H, Math.ceil((r.y + r.h - box.y) * ky));
        if (x2 > x && y2 > y) g.fillRect(x, y, x2 - x, y2 - y);
      }
      const blob = await cv.convertToBlob({ type, quality }); if (blob.type !== type) return null;
      const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      /* 세기: 앞 조각에 이어진 자리(c)는 빼고, 처음과 나중 가운데 많은 쪽 */
      const count = list => { const n = {}; for (const r of list) if (!r.c) n[r.t] = (n[r.t] || 0) + 1; return n; }, a = count(S.first), b = count(S.last), masked = {}, missed = { ...S.odd };
      for (const q of S.new) if (!q.c) missed[q.t] = (missed[q.t] || 0) + 1;
      if (S.flash) missed.other = S.flash;
      for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) { const n = Math.max(a[t] || 0, b[t] || 0) - (S.new.filter(q => q.t === t && !q.c).length); if (n > 0) masked[t] = n; }
      return { data: btoa(s), width: W, height: H, masked, missed, unread: { images: S.open.filter(o => o.k === 'image').length, frames: S.open.filter(o => o.k === 'frame').length } };
    }
  };
})();
