"""스토어 그림 찍기(docs/store/shot1~5.png). 확장을 실제로 돌린 화면이고, 가게 · 주문 · 사람 · 연락처는 모두 지어낸 것이다.
사용: python3 scripts/site/store.py <확장 폴더>"""
import sys, os, shutil, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); OUTD = f'{ROOT}/docs/store'
site = tempfile.mkdtemp(); shutil.copytree(f'{ROOT}/tests/site', site, dirs_exist_ok=True)
s = open(f'{site}/shop.html', encoding='utf-8').read(); a = 'http://localhost:8766/courier.html'; assert a in s
open(f'{site}/shop.html', 'w', encoding='utf-8').write(s.replace(a, 'http://courier.example/courier.html'))      # 다른 사이트의 삽입 화면
sys.argv = [sys.argv[0], sys.argv[1], tempfile.mkdtemp()]
src = open(f'{ROOT}/tests/acceptance.py', encoding='utf-8').read().split("with sync_playwright() as p:")[0]
src = src.replace("f'--lang={lang}'", "f'--lang={lang}', '--host-resolver-rules=MAP *.example 127.0.0.1'").replace("'8765'", "'80'").replace("SITE = 'http://127.0.0.1:8765'", "SITE = 'http://yeonwoo.example'")
src = src.replace("os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site')", repr(site)); __file__ = f'{ROOT}/tests/acceptance.py'
exec(src)
import atexit; atexit.register(srv.kill)
with sync_playwright() as p:
    ctx, sw, eid = launch(p, test_copy(EXT_SRC)); ctl = ext_page(ctx, eid)
    def card(lang, dark, name):
        ctl.evaluate(f"chrome.storage.sync.set({{ lang: '{lang}' }})"); t = ctx.new_page(); t.set_viewport_size({'width': 1280, 'height': 800}); t.emulate_media(color_scheme='dark' if dark else 'light'); t.goto(f'{SITE}/orders.html'); t.wait_for_timeout(600); t.bring_to_front()
        ctl.evaluate("async u => { const [t] = await chrome.tabs.query({ url: u + '*' }); return chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode: 'visible', after: 'copy' }); }", f'{SITE}/orders.html')
        t.wait_for_selector('#__takbon_gate', state='attached', timeout=15000); t.wait_for_timeout(400); t.screenshot(path=f'{OUTD}/{name}.png'); t.close()
    def editor(page, mode, region=None):
        ctl.evaluate("chrome.storage.sync.set({ lang: 'ko', panelTab: 'file' })"); t, c2, ed, dt = capture(ctx, eid, f'{SITE}/{page}', mode, mode, region=region)
        ed.set_viewport_size({'width': 1280, 'height': 800}); ed.reload(); ed.wait_for_timeout(2400); return t, c2, ed
    done = lambda *x: [i.close() for i in x]
    card('ko', False, 'shot1')
    t, c2, ed = editor('shop.html', 'full'); ed.click('#save'); ed.wait_for_timeout(700); ed.screenshot(path=f'{OUTD}/shot2.png'); print(ed.inner_text('#alerts')); done(ed, c2, t)
    t, c2, ed = editor('orders.html', 'full'); ed.click('#piiRedact'); ed.wait_for_timeout(3600); ed.click('#tabBtnAi'); ed.wait_for_timeout(1500); ed.screenshot(path=f'{OUTD}/shot3.png'); done(ed, c2, t)
    t, c2, ed = editor('demo.html', 'region', [('click', 640, 300), ('wheel', 600), ('click', 640, 420)]); ed.screenshot(path=f'{OUTD}/shot4.png'); done(ed, c2, t)
    card('en', True, 'shot5'); ctx.close()
srv.terminate()
