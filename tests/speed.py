"""캡처 시간 비교(docs/acceptance.md I3). 사용: python3 tests/speed.py <예전 폴더> <새 폴더> [번갈아 재는 횟수]
팝업을 띄워 둔 채(움직임이 돌아가는 조건) 긴 페이지를 캡처하고, 캡처 시작부터 도록에 들어갈 때까지를 잰다."""
import sys, os, shutil, json, time, subprocess, tempfile, statistics as st
from playwright.sync_api import sync_playwright
N = int(sys.argv[3]) if len(sys.argv) > 3 else 5
here = os.path.dirname(os.path.abspath(__file__)); srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8767', '--bind', '127.0.0.1'], cwd=here + '/site', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
def start(p, src):
    d = tempfile.mkdtemp(); shutil.copytree(src, d, dirs_exist_ok=True); mf = json.load(open(d + '/manifest.json')); mf['host_permissions'] = ['<all_urls>']; json.dump(mf, open(d + '/manifest.json', 'w'))
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path='/usr/bin/google-chrome', headless=False, args=['--headless=new', f'--disable-extensions-except={d}', f'--load-extension={d}', '--lang=ko-KR'], viewport={'width': 1280, 'height': 800})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    ctl = c.new_page(); ctl.goto(f'chrome-extension://{eid}/history.html'); ctl.wait_for_timeout(800)
    for g in c.pages:
        if 'welcome' in g.url: g.close()
    pg = c.new_page(); pg.goto('http://127.0.0.1:8767/long.html'); pg.wait_for_timeout(800); return c, ctl, pg
def once(ctx, ctl, pg):
    pg.bring_to_front(); ctl.evaluate("chrome.windows.create({ url: 'popup.html', type: 'popup', width: 340, height: 420, focused: false })"); pg.wait_for_timeout(900); pg.bring_to_front(); before = set(ctx.pages)
    ms = ctl.evaluate("""async () => { const db = await import('./db.js'), n = (await db.list()).length, [t] = await chrome.tabs.query({ url: 'http://127.0.0.1:8767/*' }); const t0 = performance.now(); let seen = 0; chrome.runtime.onMessage.addListener(m => { if (m.t === 'fs.progress') seen++; });
      await chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode: 'full' }); while ((await db.list()).length === n) await new Promise(r => setTimeout(r, 10)); return performance.now() - t0; }""")
    pg.wait_for_timeout(1200); anim = any('popup' in g.url for g in ctx.pages)
    for g in list(ctx.pages):
        if 'editor' in g.url or 'popup' in g.url: g.close()
    return ms
with sync_playwright() as p:
    A, B = start(p, sys.argv[1]), start(p, sys.argv[2]); once(*A); once(*B); a, b = [], []
    for i in range(N): a.append(once(*A)); b.append(once(*B))
    f = lambda v: ' '.join(f'{x / 1000:.2f}' for x in v); ma, mb = st.median(a), st.median(b)
    print('예전', f(a), '→ 가운뎃값', round(ma), 'ms'); print('새것', f(b), '→ 가운뎃값', round(mb), 'ms'); print(f'차이 {100 * (mb - ma) / ma:+.1f}%')
srv.terminate()
