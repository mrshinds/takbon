"""예전 3.x → 새 판 업데이트와 AI 보내기 길(docs/acceptance.md H1 · H4 · H11). 사용: python3 tests/upgrade.py <새 폴더> <예전 폴더(key 뺀 것)> <결과 폴더>"""
import sys, os, shutil, json, time, subprocess, tempfile, io, base64
from playwright.sync_api import sync_playwright
NEW, OLD, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
SITE = 'http://127.0.0.1:8767'; results = []
def check(n, ok, i=''): results.append((n, bool(ok))); print(('통과 ' if ok else '실패 ') + n + (f' — {i}' if i != '' else ''), flush=True)
def put(src, d):
    for f in os.listdir(d): q = os.path.join(d, f); shutil.rmtree(q) if os.path.isdir(q) else os.remove(q)
    shutil.copytree(src, d, dirs_exist_ok=True); m = json.load(open(f'{d}/manifest.json')); m['host_permissions'] = ['<all_urls>']; json.dump(m, open(f'{d}/manifest.json', 'w'), ensure_ascii=False)
d = tempfile.mkdtemp(prefix='takbon-'); put(OLD, d)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8767', '--bind', '127.0.0.1'], cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='prof-'), executable_path='/usr/bin/google-chrome', headless=False, args=['--headless=new', f'--disable-extensions-except={d}', f'--load-extension={d}', '--lang=ko-KR'], viewport={'width': 1280, 'height': 800}, locale='ko-KR')
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000); eid = sw.url.split('/')[2]
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=SITE)
    page = lambda path: (lambda g: (g.goto(f'chrome-extension://{eid}/{path}'), g.wait_for_timeout(500), g)[2])(ctx.new_page())
    go = lambda c, mode, after, u: c.evaluate("async ([u, mode, after]) => { const [t] = await chrome.tabs.query({ url: u + '*' }); return chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode, after }); }", [u, mode, after])
    def editor(before, wait=40):
        t0 = time.time()
        while time.time() - t0 < wait:
            e = next((x for x in ctx.pages if x not in before and 'editor.html' in x.url), None)
            if e: [e.wait_for_timeout(200) for _ in range(60) if e.evaluate("document.body.dataset.ready") != '1']; e.set_viewport_size({'width': 1440, 'height': 900}); e.wait_for_timeout(900); return e
            ctx.pages[0].wait_for_timeout(200)
    c = page('history.html'); c.evaluate("chrome.storage.sync.set({ format: 'jpeg', stamp: true, historyLimit: 77, afterCapture: 'copy', autoRedact: true })")
    t = ctx.new_page(); t.goto(f'{SITE}/pii.html'); t.wait_for_timeout(600); b = set(ctx.pages); go(c, 'visible', 'editor', f'{SITE}/pii.html'); e = editor(b); check('예전 판으로 먼저 캡처', bool(e)); e.close(); c.close()
    put(NEW, d); x = ctx.new_page(); x.goto('chrome://extensions'); x.wait_for_timeout(800)
    x.evaluate("chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true })"); x.wait_for_timeout(500); x.evaluate(f"chrome.developerPrivate.reload('{eid}', {{ failQuietly: true }})"); time.sleep(3)
    c = page('history.html'); s = c.evaluate("chrome.storage.sync.get(null)"); v = c.evaluate("chrome.runtime.getManifest().version")
    check('H11 설정이 그대로', v == json.load(open(f'{NEW}/manifest.json'))['version'] and s.get('format') == 'jpeg' and s.get('stamp') and s.get('historyLimit') == 77 and s.get('autoRedact') and not s.get('integClaude'), (v, s)); check('업데이트 때 안내 탭 없음', not any('welcome' in q.url for q in ctx.pages))
    c.evaluate("chrome.storage.sync.set({ autoRedact: false })"); t.bring_to_front(); b = set(ctx.pages); go(c, 'visible', 'editor', f'{SITE}/pii.html'); e = editor(b, 15)
    check('H11 열려 있던 탭도 새로 고침 없이 캡처 · 찾기', e and '개인정보로 보이는 글자' in e.inner_text('#alerts'), e and e.inner_text('#alerts').split('\n')[0]); e and e.close()
    b = set(ctx.pages); t.bring_to_front(); go(c, 'full', 'editor', f'{SITE}/pii.html'); e = editor(b, 25); check('H11 전체 캡처도', bool(e)); e and e.close()
    # 예전 캡처(3.0 기록)를 열어도 그대로
    ids = c.evaluate("import('./db.js').then(m => m.list()).then(a => a.map(r => [r.id, r.scan || null]))"); old = ids[-1][0]; e = page(f'editor.html?id={old}'); e.wait_for_timeout(1000); check('예전 판의 캡처도 열리고 확인 단계가 붙음', (e.click('#save'), e.wait_for_timeout(500), e.query_selector('#heldGo'))[2]); e.close()
    # AI로: 연동 없음 → 멈춘 뒤 한 장씩
    b = set(ctx.pages); t.bring_to_front(); go(c, 'full', 'ai', f'{SITE}/pii.html'); e = editor(b); check('H1 캡처 뒤 AI로(연동 없음): 멈춤', e.query_selector('#heldGo') and e.inner_text('#heldGo') == '가리고 한 장씩 복사', e.inner_text('#alerts').replace('\n', ' / ')); e.screenshot(path=f'{OUT}/ai_멈춤.png'); e.close()
    # 연동 켬
    ctx.route('https://claude.ai/**', lambda r: r.fulfill(content_type='text/html', body='<title>채팅 - Claude</title><div class="ProseMirror" contenteditable="true"></div><input type="file" multiple onchange="window.got=[...this.files].length"><script>document.querySelector("input").addEventListener("change",e=>{for(const f of e.target.files){const i=document.createElement("div");i.dataset.testid="file-thumbnail";document.body.append(i)}})</script>'))
    c.evaluate("chrome.storage.sync.set({ integClaude: true, claudeWhere: 'web' })"); ai = ctx.new_page(); ai.goto('https://claude.ai/new'); ai.wait_for_timeout(400)
    b = set(ctx.pages); t.bring_to_front(); go(c, 'full', 'ai', f'{SITE}/pii.html'); e = editor(b); e.wait_for_timeout(800)
    check('H1 캡처 뒤 Claude 탭으로: 멈추고 넣지 않음', e.query_selector('#heldGo') and e.inner_text('#heldGo') == '가리고 Claude 탭에 넣기' and not ai.evaluate("window.got || 0"), e.query_selector('#heldGo') and e.inner_text('#heldGo'))
    pop = ctx.new_page(); pop.set_viewport_size({'width': 320, 'height': 480}); pop.add_init_script("const q = chrome.tabs.query; chrome.tabs.query = async o => o.active ? [{ id: 1, url: 'https://claude.ai/new', index: 0 }] : q.call(chrome.tabs, o);"); pop.goto(f'chrome-extension://{eid}/popup.html'); pop.wait_for_timeout(900)
    pop.screenshot(path=f'{OUT}/팝업_가리지않은조각.png'); check('H1 팝업: 가리지 않은 조각은 편집기로 먼저', pop.inner_text('#obSend') == '편집기에서 가리기' and pop.is_visible('#obRaw'), pop.inner_text('#outbox').replace('\n', ' / ')); pop.close()
    e.bring_to_front(); e.click('#heldGo'); ai.wait_for_timeout(4000); check('H2 가리고 Claude 탭에 넣기', ai.evaluate("window.got || 0") >= 1, ai.evaluate("window.got || 0")); txt = ai.evaluate("document.querySelector('.ProseMirror').innerText"); check('H10 함께 넣은 글에 개인정보 없음', '탁본' in txt and 'kim.test' not in txt, txt[:60]); e.close()
    c.evaluate("chrome.storage.sync.set({ autoRedact: true })"); ai.evaluate("window.got = 0"); b = set(ctx.pages); t.bring_to_front(); go(c, 'full', 'ai', f'{SITE}/pii.html'); e = editor(b); ai.wait_for_timeout(4000); check('H4 자동 가리기 + Claude 탭: 묻지 않고 넣음', ai.evaluate("window.got || 0") >= 1 and not e.query_selector('#heldGo'))
    ctx.close()
srv.terminate(); ok = sum(r[1] for r in results); print(f'\n{ok}/{len(results)} 통과')
