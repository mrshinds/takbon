"""시연 영상의 재료 찍기: 확장을 실제로 돌려 화면을 낱장으로 남긴다. 사용: python3 scripts/site/shoot.py <확장 폴더> <결과 폴더> ko|en
움직임은 시계를 멈춰 두고 1/30초씩 넘기며 찍는다. 페이지의 가게 · 주문 · 연락처는 모두 지어낸 것이다."""
import sys, os, shutil, json, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); LANG = sys.argv[3]; OUTF = sys.argv[2]; os.makedirs(OUTF, exist_ok=True)
site = tempfile.mkdtemp(); shutil.copytree(f'{ROOT}/tests/site', site, dirs_exist_ok=True)
if LANG == 'en':
    s = open(f'{site}/orders.html', encoding='utf-8').read()
    for a, b in [('lang="ko"', 'lang="en"'), ('<title>연우 문방 — 주문 관리', '<title>Yeonwoo Paper — Orders'), ('<b>연우 문방', '<b>Yeonwoo Paper'), ('<span>상품', '<span>Items'), ('600">주문', '600">Orders'), ('<span>정산', '<span>Payouts'), ('<h1>주문 관리', '<h1>Orders'), ('오늘 들어온 주문 <span id="n"></span>건', '<span id="n"></span> orders today'),
                 ('<th>주문', '<th>No.'), ('<th>상품', '<th>Item'), ('<th>연락처', '<th>Phone'), ('<th>이메일', '<th>Email'), ('<th>환불 계좌', '<th>Refund account'), ('<th>금액', '<th>Total'), ('송연먹 · 열두 해 숙성', 'Ink stick, aged 12 years'), ('세필 붓 · 족제비털', 'Fine brush'), ('순지 한지 20장', 'Hanji paper, 20 sheets'), ('단계연 벼루', 'Inkstone'), ('문진 · 놋쇠', 'Brass paperweight'), ('화선지 두루마리', 'Paper roll'), ("toLocaleString()}원", "toLocaleString()} KRW")]:
        assert a in s, a; s = s.replace(a, b)
    open(f'{site}/orders.html', 'w', encoding='utf-8').write(s)
ARGS = sys.argv; sys.argv = [ARGS[0], ARGS[1], tempfile.mkdtemp()]
src = open(f'{ROOT}/tests/acceptance.py', encoding='utf-8').read().split("with sync_playwright() as p:")[0]
src = src.replace("f'--lang={lang}'", "f'--lang={lang}', '--host-resolver-rules=MAP yeonwoo.example 127.0.0.1', '--force-device-scale-factor=2'").replace("'8765'", "'80'").replace("SITE = 'http://127.0.0.1:8765'", "SITE = 'http://yeonwoo.example'")
src = src.replace("device_scale_factor=1", "device_scale_factor=2")
src = src.replace("os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site')", repr(site)); __file__ = f'{ROOT}/tests/acceptance.py'
exec(src)
import atexit; atexit.register(srv.kill)            # 도중에 멈춰도 서버가 남지 않게(다음 언어를 찍을 때 앞 언어 화면이 나온다)
CLOCK = """(() => { let T = 1000, q = [], free = true; const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
  performance.now = () => T; window.requestAnimationFrame = f => { q.push(f); return q.length; }; window.setTimeout = (f, ms, ...a) => ms >= 2000 ? 0 : st(f, ms, ...a);
  const run = () => { const a = q; q = []; a.forEach(f => f(T)); }; const pump = () => { if (document.body && document.body.dataset.ready === '1') free = false; if (free) { run(); raf(pump); } }; raf(pump);
  window.__step = ms => { T += ms; run(); for (const a of document.getAnimations()) { a.pause(); a.__t = (a.__t || 0) + ms; const e = a.effect.getComputedTiming().endTime; if (a.__t >= e) a.finish(); else a.currentTime = a.__t; } }; })()"""
with sync_playwright() as p:
    ext = test_copy(EXT_SRC); ctx, sw, eid = launch(p, ext)
    ctl = ext_page(ctx, eid); ctl.evaluate(f"chrome.storage.sync.set({{ lang: '{LANG}', panelTab: 'file' }})")
    t = ctx.new_page(); t.set_viewport_size({'width': 1280, 'height': 800}); t.goto(f'{SITE}/orders.html'); t.wait_for_timeout(700); assert t.evaluate('document.documentElement.lang') == LANG; t.screenshot(path=f'{OUTF}/page.png', full_page=True)
    t.close()
    # 팝업: 고르는 화면 → 진행
    q = ctx.new_page(); q.set_viewport_size({'width': 320, 'height': 600}); q.add_init_script("const o = chrome.tabs.query; chrome.tabs.query = async a => a.active ? [{ id: 1, url: 'http://yeonwoo.example/orders.html', index: 0 }] : o.call(chrome.tabs, a);"); q.goto(f'chrome-extension://{eid}/popup.html'); q.wait_for_timeout(900)
    size = lambda: q.evaluate("Math.ceil(document.body.getBoundingClientRect().height)")
    meta = {'menu': size()}; q.screenshot(path=f'{OUTF}/pop_menu.png', clip={'x': 0, 'y': 0, 'width': 320, 'height': meta['menu']})
    meta['full'] = q.evaluate("(() => { const b = document.querySelector('[data-mode=full]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()")
    for i in range(0, 13):
        ctl.evaluate("p => chrome.runtime.sendMessage({ t: 'fs.progress', p })", i / 12); q.wait_for_timeout(700); meta['busy'] = size(); q.screenshot(path=f'{OUTF}/pop_{i:02d}.png', clip={'x': 0, 'y': 0, 'width': 320, 'height': meta['busy']})
    q.close()
    # 편집기
    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/orders.html', 'full', 'full'); ed.set_viewport_size({'width': 1280, 'height': 800}); ed.bring_to_front(); ed.add_init_script(CLOCK); ed.reload()
    for _ in range(80):
        if ed.evaluate("document.body.dataset.ready === '1'"): break
        ed.wait_for_timeout(100)
    ed.wait_for_timeout(500); center = lambda s: ed.evaluate("s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }", s)
    def seq(name, n):
        for i in range(n): ed.screenshot(path=f'{OUTF}/{name}_{i:02d}.png'); ed.evaluate("__step(1000 / 30)")
    seq('mark', 16); ed.wait_for_timeout(200); ed.screenshot(path=f'{OUTF}/mark_16.png')
    meta['save'] = center('#save'); ed.evaluate("document.querySelector('#save').click()"); ed.wait_for_timeout(400); ed.evaluate("__step(500)"); ed.screenshot(path=f'{OUTF}/held.png'); meta['go'] = center('#heldGo')
    ed.evaluate("document.querySelector('#toast').style.visibility = 'hidden'")
    ed.evaluate("(() => { const s = document.createElement('style'); s.id = '__wait'; s.textContent = '#after, #savedRow { display: none !important; }'; document.head.append(s); })()")   # 시계를 늦춰 찍는 동안 저장이 먼저 끝난다. 저장한 뒤의 안내는 가리는 움직임 다음에 보인다
    ed.evaluate("document.querySelector('#heldGo').click()"); seq('hide', 16)
    for _ in range(60):
        if ed.evaluate("document.querySelector('#toast').classList.contains('done')"): break
        ed.wait_for_timeout(100)
    ed.evaluate("document.querySelector('#__wait').remove()")
    ed.evaluate("(() => { const t = document.querySelector('#toast'); t.classList.remove('on'); void t.offsetWidth; t.style.visibility = ''; t.classList.add('on'); })()"); seq('done', 14)
    # 소개 페이지의 「AI에 보내기」 화면: 주문을 늘린 긴 페이지를 조각으로 나눈 모습
    long = open(f'{site}/orders.html', encoding='utf-8').read().replace('length:26', 'length:96'); open(f'{site}/orders96.html', 'w', encoding='utf-8').write(long)
    t3, c3, e3, _ = capture(ctx, eid, f'{SITE}/orders96.html', 'full', 'full2'); e3.set_viewport_size({'width': 1180, 'height': 760}); e3.wait_for_timeout(500); e3.click('#piiRedact'); e3.wait_for_timeout(3400); e3.click('#tabBtnAi'); e3.wait_for_timeout(1500)
    e3.evaluate("(() => { const s = document.querySelector('#stage'); s.scrollTop = 1010; })()"); e3.wait_for_timeout(600); e3.mouse.move(5, 5); e3.screenshot(path=f'{OUTF}/ai.png'); print(e3.inner_text('aside') if e3.query_selector('aside') else '')
    meta['head'] = [ed.inner_text('#alerts'), ed.inner_text('#toast')]
    json.dump(meta, open(f'{OUTF}/meta.json', 'w'), ensure_ascii=False); print(meta); ctx.close()
srv.terminate()
