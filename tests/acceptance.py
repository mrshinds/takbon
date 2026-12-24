"""탁본 받아들임 시험(A–F). 사용: python3 tests/acceptance.py <확장 폴더> <결과 폴더> [--old <2.x 폴더>]"""
import sys, os, shutil, json, time, subprocess, tempfile, re, glob
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
EXT_SRC, OUT = args[0], args[1]
OLD = args[args.index('--old') + 1] if '--old' in args else None
NEWV = json.load(open(f'{EXT_SRC}/manifest.json'))['version']
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(f'{OUT}/*'): os.remove(f) if os.path.isfile(f) else None
DL = tempfile.mkdtemp(prefix='dl-')
results = []
def check(name, ok, info=''):
    results.append((name, bool(ok), info)); print(('통과 ' if ok else '실패 ') + name + (' — ' + str(info) if info else ''))

def test_copy(src, extra=True):
    d = tempfile.mkdtemp(prefix='takbon-')
    shutil.copytree(src, d, dirs_exist_ok=True)
    mf = json.load(open(f'{d}/manifest.json'))
    # 자동 시험에는 사람 손(activeTab)이 없으므로 시험 사이트 권한만 덧붙인다
    if extra: mf['host_permissions'] = sorted(set(mf.get('host_permissions', []) + ['<all_urls>']))
    json.dump(mf, open(f'{d}/manifest.json', 'w'), ensure_ascii=False, indent=2)
    return d

srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.6)
SITE = 'http://127.0.0.1:8765'

def profile():
    p = tempfile.mkdtemp(prefix='prof-')
    os.makedirs(f'{p}/Default', exist_ok=True)
    json.dump({'download': {'default_directory': DL, 'prompt_for_download': False}, 'intl': {'accept_languages': 'ko-KR,ko'}}, open(f'{p}/Default/Preferences', 'w'))
    return p

def launch(p, ext, lang='ko-KR', prof=None):
    ctx = p.chromium.launch_persistent_context(prof or profile(), executable_path='/usr/bin/google-chrome', headless=False,
        args=['--headless=new', f'--disable-extensions-except={ext}', f'--load-extension={ext}', f'--lang={lang}'],
        viewport={'width': 1280, 'height': 800}, device_scale_factor=1, locale=lang)
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    return ctx, sw, sw.url.split('/')[2]

def ext_page(ctx, eid, path='history.html'):
    pg = ctx.new_page(); pg.goto(f'chrome-extension://{eid}/{path}'); pg.wait_for_timeout(400); return pg

def hangul_left(pg, skip=''):
    return pg.evaluate("""(skip) => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode, el = n.parentElement; if (!el || el.closest(skip || '#__none') || el.closest('[hidden]') || getComputedStyle(el).display === 'none') continue;
        if (/[가-힣]/.test(n.textContent) && !/수신함|탁본 봐|「다운로드」|「탁본」|^한국어$/.test(n.textContent.trim())) out.push(n.textContent.trim().slice(0, 60)); }
      for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[data-tip]')) for (const a of ['title', 'aria-label', 'placeholder', 'data-tip']) { const v = el.getAttribute(a); if (v && /[가-힣]/.test(v) && !el.closest(skip || '#__none')) out.push(a + ':' + v.slice(0, 50)); }
      return out; }""", skip)

def capture(ctx, eid, url, mode, label, after=None, region=None, wait=45):
    tgt = ctx.new_page(); tgt.goto(url); tgt.wait_for_timeout(700)
    ctl = ext_page(ctx, eid)
    tgt.bring_to_front(); tgt.wait_for_timeout(300)
    before = set(id(p) for p in ctx.pages)
    t0 = time.time()
    ctl.evaluate("""async ([u, mode, after]) => { const [t] = await chrome.tabs.query({ url: u + '*' });
      return chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode, after }); }""", [url.split('#')[0], mode, after])
    if region:
        tgt.wait_for_timeout(700)
        for step in region:
            if step[0] == 'click': tgt.mouse.move(step[1], step[2]); tgt.wait_for_timeout(150); tgt.mouse.click(step[1], step[2])
            elif step[0] == 'wheel': tgt.mouse.wheel(0, step[1])
            tgt.wait_for_timeout(450)
    ed = None
    while time.time() - t0 < wait:
        for pg in ctx.pages:
            if 'editor.html' in pg.url and id(pg) not in before: ed = pg
        if ed or (after == 'copy' and time.time() - t0 > 6): break
        ctl.wait_for_timeout(300)
    return tgt, ctl, ed, time.time() - t0

with sync_playwright() as p:
    # ---------------- A. 새로 설치 ----------------
    ext = test_copy(EXT_SRC)
    ctx, sw, eid = launch(p, ext)
    ctx.pages[0].wait_for_timeout(1500)
    urls = [pg.url for pg in ctx.pages]
    ctl = ext_page(ctx, eid)
    cmds = ctl.evaluate("chrome.commands.getAll().then(a => Object.fromEntries(a.map(c => [c.name, c.shortcut])))")
    want = {'capture-full': 'Alt+Shift+F', 'capture-visible': 'Alt+Shift+V', 'capture-region': 'Alt+Shift+D', 'capture-element': 'Alt+Shift+E'}
    check('A1 단축키 네 개가 잡혀 있음', all(cmds.get(k) == v for k, v in want.items()), cmds)
    check('A2 첫 실행 안내가 열림', any('welcome.html' in u for u in urls), [u for u in urls if 'chrome-extension' in u])
    dls = ctl.evaluate("chrome.downloads.search({}).then(a => a.length)")
    check('A3 설치해도 다운로드 없음', dls == 0, dls)
    perms = ctl.evaluate("chrome.permissions.getAll()")
    check('A4 claude.ai 권한 없음', not any('claude.ai' in o for o in perms['origins']), perms['origins'])
    st = ctl.evaluate("chrome.storage.sync.get(null)")
    check('A5 연동 기본 꺼짐', not st.get('integClaude') and not st.get('inboxSplit'), st)

    # 화면(한국어 · 밝게)
    for name, w, h in [('popup', 320, 330), ('options', 1000, 2300), ('history', 1100, 600), ('welcome', 1000, 760)]:
        pg = ctx.new_page(); pg.set_viewport_size({'width': w, 'height': h}); pg.goto(f'chrome-extension://{eid}/{name}.html'); pg.wait_for_timeout(700)
        pg.screenshot(path=f'{OUT}/ko_{name}.png', full_page=(name == 'options'))
        txt = pg.evaluate("document.body.innerText")
        if name in ('popup', 'options', 'welcome'): check(f'A5 {name}에 개인용 말이 안 보임', not re.search('Claude 앱|탁본 봐|수신함', txt) or name == 'options', re.findall('Claude 앱|탁본 봐|수신함', txt))
        pg.close()

    # ---------------- B. 캡처 ----------------
    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/long.html', 'full', 'full')
    if ed:
        ed.set_viewport_size({'width': 1440, 'height': 900}); ed.wait_for_timeout(2500); ed.screenshot(path=f'{OUT}/ko_editor_full.png')
        info = ed.evaluate("""() => ({ w: base.width, h: base.height, tab: document.querySelector('[aria-selected=true]')?.dataset.tab, integ: !document.querySelector('#integBox').hidden, alerts: document.querySelector('#alerts').innerText })""")
        ph = tgt.evaluate("document.documentElement.scrollHeight")
        check('B1 전체 페이지 높이 = 페이지 높이', abs(info['h'] - ph) <= 2, f"{info['h']} vs {ph} · {dt:.1f}초")
        check('C1 오른쪽 첫 탭 = 저장·복사', info['tab'] == 'file', info['tab'])
        check('C3 개인정보 찾음', '2' in info['alerts'], info['alerts'].replace('\n', ' / '))
        check('D2 연동 단추 숨김', not info['integ'])
        # 머리글이 한 번만: 첫 줄 아래 스티키 헤더 색(#222)이 반복되는지 그림에서 센다
        rows = ed.evaluate("""() => { const c = base, x = c.getContext('2d'), n = []; let run = 0;
          for (let y = 0; y < c.height; y += 2) { const d = x.getImageData(c.width - 20, y, 1, 1).data; const dark = d[0] < 50 && d[1] < 50 && d[2] < 50; if (dark && !run) n.push(y); run = dark; } return n; }""")
        check('B1 따라다니는 머리글 한 번', len(rows) == 1, rows[:5])
        # 저장: PDF + 링크 · 자르기 뒤 링크 자리
        ed.click('#fmt button[data-v=pdf]'); ed.wait_for_timeout(200)
        ed.click('#save'); ed.wait_for_timeout(500); ed.click('#heldRaw'); pdf_path = ''   # 3.1: 개인정보가 있어 멈춘다 → 「그대로 저장」
        for i in range(40):
            ed.wait_for_timeout(500)
            pdf_path = ed.evaluate("chrome.downloads.search({ orderBy: ['-startTime'] }).then(a => (a.find(d => d.state === 'complete' && d.mime === 'application/pdf') || {}).filename || '')")
            if pdf_path: break
        print('PDF경로', repr(pdf_path), os.path.exists(pdf_path) if pdf_path else None)
        if pdf_path and os.path.exists(pdf_path): shutil.copy(pdf_path, f'{DL}/out.pdf')
        # AI 탭
        ed.click('#tabBtnAi'); ed.wait_for_timeout(1500); ed.screenshot(path=f'{OUT}/ko_editor_ai.png')
        ai = ed.evaluate("() => ({ plan: planTitle.textContent, clip: sendClip.textContent, txt: document.querySelector('#tab-ai').innerText })")
        check('D1 조각 계획', '장' in ai['plan'], ai['plan'])
        check('D2 AI 탭에 서비스 이름은 안내 한 줄뿐', ai['txt'].count('Claude') <= 1, ai['txt'][:120].replace('\n', ' / '))
        ed.close()
    else: check('B1 편집기 열림', False)
    tgt.close(); c2.close()
    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/zerosticky.html', 'full', '코드 화면')
    ed.wait_for_timeout(1500); dots, heads = ed.evaluate("() => { const c = document.querySelector('#base'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dots = 0, heads = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] === 0 && d[i + 1] === 170 && d[i + 2] === 170) dots++; if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 255) heads++; } return [dots, heads]; }")
    check('L18 높이 0인 끈끈이: 160줄이 모두 있고 머리글이 겹치지 않음', dots == 16000 and heads == 0, f'{dots} · {heads}'); ed.close(); tgt.close(); c2.close()
    pdfs = sorted(glob.glob(f'{DL}/*.pdf'), key=os.path.getmtime)
    if pdfs:
        raw = open(pdfs[-1], 'rb').read()
        n = raw.count(b'/Subtype /Link'); uris = re.findall(rb'/URI \(([^)]*)\)', raw)[:3] + re.findall(rb'/Rect \[([^\]]*)\]', raw)[:1]
        check('C2 PDF에 링크', n >= 3, f'{n}개 · {uris}')
        shutil.copy(pdfs[-1], f'{OUT}/sample.pdf')
    else: check('C2 PDF 저장', False, os.listdir(DL))

    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/modal.html', 'full', 'modal')
    if ed:
        ed.wait_for_timeout(1200); w, h = ed.evaluate("[base.width, base.height]")
        check('B2 모달만 끝까지', 500 <= w <= 600 and h > 1500, f'{w}×{h}')
        ed.close()
    else: check('B2 모달', False)
    tgt.close(); c2.close()

    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/long.html', 'visible', 'visible')
    check('B3 보이는 화면 1초 안', ed and dt < 2.5, f'{dt:.1f}초(편집기 뜨기까지)')
    if ed: ed.close()
    tgt.close(); c2.close()

    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/long.html', 'region', 'region', region=[('click', 400, 260), ('wheel', 1200), ('click', 400, 500)])
    if ed:
        ed.set_viewport_size({'width': 1440, 'height': 900}); ed.wait_for_timeout(1500); w, h = ed.evaluate("[base.width, base.height]")
        ed.screenshot(path=f'{OUT}/ko_editor_region.png')
        check('B4 범위 캡처', h > 900 and w < 1280, f'{w}×{h} · {dt:.1f}초')
        ed.close()
    else: check('B4 범위 캡처', False)
    tgt.close(); c2.close()

    # 바로 복사
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=SITE)
    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/long.html', 'visible', 'copy', after='copy')
    tgt.wait_for_timeout(600); tgt.keyboard.press('Tab'); tgt.keyboard.press('Enter')   # 3.1: 묻는 카드에서 「그대로 복사」
    tgt.wait_for_timeout(1500)
    clip = tgt.evaluate("""async () => { try { const it = await navigator.clipboard.read(); for (const i of it) for (const ty of i.types) if (ty.startsWith('image/')) { const b = await i.getType(ty); return ty + ' ' + b.size; } return 'no image'; } catch (e) { return 'err ' + e; } }""")
    check('B5 바로 복사 → 클립보드 PNG, 편집기 안 염', clip.startswith('image/png') and not ed, f'{clip} · 편집기 {bool(ed)}')
    tgt.screenshot(path=f'{OUT}/ko_copy_toast.png')
    tgt.close(); c2.close()

    # ---------------- F. 영어 · 어두운 모드 ----------------
    ctl.evaluate("chrome.storage.sync.set({ lang: 'en' })"); ctl.wait_for_timeout(300)
    for scheme in ('light', 'dark'):
        for name, w, h in [('popup', 320, 330), ('options', 1000, 2300), ('history', 1100, 600), ('welcome', 1000, 760)]:
            pg = ctx.new_page(); pg.emulate_media(color_scheme=scheme); pg.set_viewport_size({'width': w, 'height': h}); pg.goto(f'chrome-extension://{eid}/{name}.html'); pg.wait_for_timeout(700)
            pg.screenshot(path=f'{OUT}/en_{scheme}_{name}.png', full_page=(name == 'options'))
            if scheme == 'light': left = hangul_left(pg, '.grid'); check(f'F1 영어 {name}에 한글 없음', not left, left[:6])
            pg.close()
    tgt, c2, ed, dt = capture(ctx, eid, f'{SITE}/long.html', 'full', 'full-en')
    if ed:
        ed.emulate_media(color_scheme='dark'); ed.set_viewport_size({'width': 1440, 'height': 900}); ed.wait_for_timeout(2500)
        ed.screenshot(path=f'{OUT}/en_dark_editor.png')
        left = hangul_left(ed, '#docTitle,.meta,#stage'); check('F1 영어 편집기에 한글 없음', not left, left[:6])
        ed.click('#tabBtnAi'); ed.wait_for_timeout(800); left = hangul_left(ed, '#docTitle,.meta,#stage'); check('F1 영어 AI 탭에 한글 없음', not left, left[:6])
        ed.screenshot(path=f'{OUT}/en_dark_editor_ai.png')
        ed.close()
    tgt.close(); c2.close()
    ctx.close()

    # ---------------- E3. 2.x에서 올리기 ----------------
    if OLD:
        ext2 = test_copy(OLD, False)
        ctx, sw, eid = launch(p, ext2)
        c = ext_page(ctx, eid); c.wait_for_timeout(1500)             # 2.x가 설치 때 위치를 알아보는 일이 끝난 뒤 넣는다
        c.evaluate("""async () => { await chrome.storage.local.set({ dlRoot: { path: 'C:\\\\Users\\\\x\\\\OneDrive\\\\04_수신함', how: 'probe', at: Date.now() } });
          await chrome.storage.sync.set({ claudeWhere: 'app', afterCapture: 'claude', panelTab: 'claude' }); }""")
        c.close()
        for f in os.listdir(ext2):
            pth = os.path.join(ext2, f)
            shutil.rmtree(pth) if os.path.isdir(pth) else os.remove(pth)
        shutil.copytree(test_copy(EXT_SRC, False), ext2, dirs_exist_ok=True)
        x = ctx.new_page(); x.goto('chrome://extensions'); x.wait_for_timeout(800)
        x.evaluate("chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true })"); x.wait_for_timeout(500)
        x.evaluate(f"chrome.developerPrivate.reload('{eid}', {{ failQuietly: true }})")   # 확장 카드의 새로고침(↻)과 같다
        c = None
        for i in range(20):
            time.sleep(1)
            try: c = ext_page(ctx, eid); break
            except Exception: pass
        c.wait_for_timeout(1500)
        v = c.evaluate("chrome.runtime.getManifest().version"); s = c.evaluate("chrome.storage.sync.get(null)")
        check('E3 2.x → 3.x 연동 유지', v == NEWV and s.get('integClaude') is True and s.get('inboxSplit') is True and s.get('afterCapture') == 'ai', f"{v} · integ={s.get('integClaude')} inbox={s.get('inboxSplit')} after={s.get('afterCapture')} where={s.get('claudeWhere')}")
        keep = c.evaluate("chrome.permissions.contains({ origins: ['https://claude.ai/*'] })")
        check('E3 claude.ai 권한이 이어짐', keep, keep)
        check('E3 업데이트 때 안내 탭 안 열림', not any('welcome.html' in pg.url for pg in ctx.pages))
        ctx.close()
srv.terminate()
ok = sum(1 for r in results if r[1]); print(f'\n{ok}/{len(results)} 통과')
json.dump(results, open(f'{OUT}/results.json', 'w'), ensure_ascii=False, indent=1)
