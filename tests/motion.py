"""탁본 3.2 「탁본의 움직임」 시험(docs/acceptance.md I). 사용: python3 tests/motion.py <확장 폴더> <결과 폴더>
privacy.py의 준비 부분(확장 설치 · 시험 페이지 · 캡처 도우미)을 그대로 쓴다."""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'privacy.py'), encoding='utf-8').read()
head = src.split("    run = lambda k:")[0]
body = '''
    def until(pg, js, sec=15):                       # 확장 화면은 CSP 때문에 wait_for_function을 못 쓴다
        t = time.time()
        while time.time() - t < sec:
            if pg.evaluate(js): return
            time.sleep(.03)
        raise Exception('기다려도 안 됨: ' + js)
    # ---------- I1 첫 안내 ----------
    w = ctx.new_page(); w.goto(f'chrome-extension://{eid}/welcome.html'); until(w, "globalThis.takbonFilm && takbonFilm.t > 0")
    t0 = time.time(); w.wait_for_timeout(600); w.screenshot(path=f'{OUT}/welcome_1.png')
    until(w, "!takbonFilm.playing"); took = time.time() - t0
    check('I1 첫 장면이 저절로 재생되고 6초 안팎에 끝난다', took < 7.5 and w.evaluate("takbonFilm.t") == 6, f'{took:.1f}초')
    for v in (.5, 1.1, 2.0, 3.45, 4.0, 4.6, 5.35, 6): w.evaluate("v => takbonFilm.show(v)", v); w.locator('#film').screenshot(path=f'{OUT}/film_{v}.png')
    w.wait_for_timeout(500); check('I1 끝난 뒤 되풀이하지 않는다', not w.evaluate("takbonFilm.playing"))
    w.click('#replay'); w.wait_for_timeout(200); check('I1 다시 보기', w.evaluate("takbonFilm.playing && takbonFilm.t < 2"))
    w.evaluate("takbonFilm.show(6)"); w.screenshot(path=f'{OUT}/welcome_2.png', full_page=True); w.close()

    # ---------- I2 팝업 진행률 ----------
    q = ctx.new_page(); q.goto(f'chrome-extension://{eid}/popup.html'); q.set_viewport_size({'width': 320, 'height': 200}); q.wait_for_timeout(500)
    check('I2 캡처하지 않을 때는 움직임 코드를 불러오지 않는다', q.evaluate("!performance.getEntriesByType('resource').some(r => /rubbing/.test(r.name))"))
    lead = q.evaluate("""async () => { const m = await import('./rubbing.js'), c = document.createElement('canvas'); c.width = 216; c.height = 288; const s = m.sheet(c); let bad = 0, seen = [];
      for (const p of [0, .2, .2, .55, .9, 1]) { s.set(p); for (let i = 0; i < 14; i++) { await new Promise(r => requestAnimationFrame(r)); if (s.shown > s.real + 1e-9) bad++; } seen.push(+s.shown.toFixed(2)); } return [bad, seen]; }""")
    check('I2 먹이 실제 진행률을 앞지르지 않는다', lead[0] == 0 and lead[1][-1] > .9, lead[1])
    for v in (0, .43, 1):
        ctl.evaluate("p => chrome.runtime.sendMessage({ t: 'fs.progress', p })", v); q.wait_for_timeout(900); q.screenshot(path=f'{OUT}/popup_{v}.png')
        if v == .43: check('I2 숫자는 실제 진행률', '43%' in q.inner_text('#busyText'), q.inner_text('#busyText'))
    q.close()

    # ---------- I4 테두리 · I5 가리기 ----------
    RED = """() => { const o = document.querySelector('#ov'), d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 110 && d[i + 2] < 100) n++; return n; }"""
    ANY = """() => { const o = document.querySelector('#ov'), d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }"""
    MAG = """() => { const o = document.querySelector('#base'), d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] - d[i + 1] > 60 && d[i + 2] - d[i + 1] > 60) n++; return n; }"""
    MAGOV = MAG.replace('#base', '#ov')
    tgt, ed = shot('pii.html', 'full'); ed.bring_to_front(); ed.wait_for_timeout(700)
    full = ed.evaluate(RED); url = ed.url; check('I4 테두리가 다 그려져 있다', full > 300, full)
    ed.screenshot(path=f'{OUT}/ed_found.png')
    # 다시 열어 그리는 과정을 프레임마다 잰다
    ed.add_init_script("""(() => { window.__ov = []; const f = () => { const o = document.querySelector('#ov'); if (o && o.width && document.body.dataset.ready === '1') { const d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let n = 0, m = 0; for (let i = 0; i < d.length; i += 16) { if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 110 && d[i + 2] < 100) n++; if (d[i + 3] && d[i] - d[i + 1] > 60 && d[i + 2] - d[i + 1] > 60) m++; } __ov.push([Math.round(performance.now()), n, m]); } requestAnimationFrame(f); }; requestAnimationFrame(f); })()""")
    ed.reload(); until(ed, "document.body.dataset.ready === '1'"); ed.wait_for_timeout(1300)
    tr = ed.evaluate("__ov"); last = tr[-1][1]; done = next(t for t, n, m in tr if n >= last * .99) - tr[0][0]
    check('I4 0.5초 안에 다 그린다', done <= 560 and last > 0, f'{done}ms · 프레임 {len(tr)}'); check('I4 그리는 도중의 모습이 있다', any(0 < n < last * .9 for t, n, m in tr))
    before = downloads()
    r = ed.evaluate("""async () => { document.querySelector('#save').click(); await new Promise(r => setTimeout(r, 50)); const M = %s, V = %s; const b0 = M(); document.querySelector('#heldGo').click(); const now = M(), ov = V(), t0 = performance.now(), mid = []; while (performance.now() - t0 < 900) { await new Promise(r => requestAnimationFrame(r)); mid.push([Math.round(performance.now() - t0), V()]); } return { b0, now, ov, end: mid.filter(m => m[1] > 0).map(m => m[0]).pop() || 0, frames: mid.length }; }""" % (MAG, MAGOV))
    check('I5 누르는 순간 그림에서 글자가 없어진다', r['b0'] > 0 and r['now'] == 0, r); check('I5 화면의 움직임은 0.5초 안에 끝난다', 0 < r['end'] <= 560, f"{r['end']}ms")
    got = fresh(before); check('I5 저장한 파일에 글자가 없다', got and ink_path(got[-1]['f'])[0] == 0, got[-1]['f'].split('/')[-1] if got else '')
    until(ed, "document.querySelector('#toast').classList.contains('on')"); check('I8 저장 알림에 낙관', ed.evaluate("!!document.querySelector('#toast.done .stamp')")); ed.wait_for_timeout(350); ed.screenshot(path=f'{OUT}/ed_saved.png')
    # I7 되돌리기
    r = ed.evaluate("""async () => { const M = %s, V = %s, A = %s; const z = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); document.querySelector('#undo').click(); await new Promise(r => setTimeout(r, 60)); const back = M(); document.querySelector('#piiRedact').click(); await new Promise(r => setTimeout(r, 120)); const mid = V(); document.querySelector('#undo').click(); const base = M(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const ov = V(); return { back, mid, base, ov }; }""" % (MAG, MAGOV, ANY))
    check('I7 가리는 도중 되돌리면 움직임을 버리고 처음 그림으로', r['back'] > 0 and r['mid'] > 0 and r['base'] == r['back'] and r['ov'] == 0, r)
    ed.evaluate("document.querySelector('#piiRedact').click()"); ed.wait_for_timeout(110); ed.screenshot(path=f'{OUT}/ed_mid.png'); ed.wait_for_timeout(700)
    check('I8 가리기 알림에는 낙관이 없다', ed.evaluate("!document.querySelector('#toast .stamp')"))
    # I6 자동으로 가리기
    setting(autoRedact=True); ed.reload(); until(ed, "document.body.dataset.ready === '1'"); ed.wait_for_timeout(900)
    tr = ed.evaluate("__ov"); check('I6 자동으로 가리기에서는 가리기 전 글자가 비치지 않는다', len(tr) > 5 and all(m == 0 for t, n, m in tr) and ed.evaluate(MAG) == 0, len(tr)); setting(autoRedact=False)
    # I9 움직임 줄이기
    ed.emulate_media(reduced_motion='reduce'); ed.reload(); until(ed, "document.body.dataset.ready === '1'"); ed.wait_for_timeout(500)
    tr = ed.evaluate("__ov"); check('I9 테두리가 처음부터 다 보인다', tr[0][1] == tr[-1][1] > 0, (tr[0][1], tr[-1][1]))
    r = ed.evaluate("""() => { document.querySelector('#piiRedact').click(); return [%s(), %s()]; }""".replace('%s()', '(%s)()') % (MAG, ANY)); check('I9 바로 가려진다', r == [0, 0], r)
    ed.close(); tgt.close()
    w = ctx.new_page(); w.emulate_media(reduced_motion='reduce'); w.goto(f'chrome-extension://{eid}/welcome.html'); until(w, "globalThis.takbonFilm && takbonFilm.t === 6"); check('I9 첫 안내는 완성된 한 장', not w.evaluate("takbonFilm.playing")); w.close()
    # I8 바로 복사 알림(페이지 위)
    tgt, ed2 = shot('orders.html', 'visible', after='copy')
    # I11 영어
    setting(lang='en'); w = ctx.new_page(); w.goto(f'chrome-extension://{eid}/welcome.html'); until(w, "globalThis.takbonFilm"); w.evaluate("takbonFilm.show(6)"); w.screenshot(path=f'{OUT}/welcome_en.png', full_page=True)
    import re as _re; check('I11 영어 안내에 한글이 없다', not _re.search('[가-힣]', w.inner_text('body') + w.get_attribute('#film', 'aria-label'))); setting(lang='auto'); w.close()
    check('오류 없음', not errs, errs[:3]); ctx.close()
srv.terminate()
ok = sum(1 for r in results if r[1]); print(f'{ok}/{len(results)}')
sys.exit(0 if ok == len(results) else 1)
'''
exec(compile(head + body, 'motion', 'exec'))
