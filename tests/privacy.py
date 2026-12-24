"""탁본 3.1 「안심 캡처」 시험(docs/acceptance.md H). 사용: python3 tests/privacy.py <확장 폴더> <결과 폴더> [--dpr 1.5]
시험 페이지는 개인정보로 보여야 하는 글자를 자홍색, 아니어야 하는 글자를 청록색으로 적어 두었다.
→ 나간 그림에 자홍색이 한 점도 없으면 다 가린 것이고, 청록색이 줄지 않았으면 엉뚱한 곳을 가리지 않은 것이다."""
import sys, os, shutil, json, time, subprocess, tempfile, re, glob, io
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np

EXT_SRC, OUT = sys.argv[1], sys.argv[2]
DPR = float(sys.argv[sys.argv.index('--dpr') + 1]) if '--dpr' in sys.argv else 1
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else ''
os.makedirs(OUT, exist_ok=True)
SITE = 'http://127.0.0.1:8766'
results = []
def check(name, ok, info=''):
    results.append((name, bool(ok), str(info))); print(('통과 ' if ok else '실패 ') + name + (' — ' + str(info) if info != '' else ''), flush=True)

def ink(img):
    """(자홍 점 수, 청록 점 수, 먹색으로 덮은 점 수)"""
    a = np.asarray(img.convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return int(((r - g > 60) & (b - g > 60)).sum()), int(((g - r > 60) & (b - r > 60)).sum()), int(((r == 17) & (g == 20) & (b == 24)).sum())
def ink_path(p): return ink(Image.open(p))

d = tempfile.mkdtemp(prefix='takbon-'); shutil.copytree(EXT_SRC, d, dirs_exist_ok=True)
mf = json.load(open(f'{d}/manifest.json')); mf['host_permissions'] = ['<all_urls>']; json.dump(mf, open(f'{d}/manifest.json', 'w'), ensure_ascii=False)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8766', '--bind', '127.0.0.1'], cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.6)

with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='prof-'), executable_path='/usr/bin/google-chrome', headless=False,
        args=['--headless=new', f'--disable-extensions-except={d}', f'--load-extension={d}', '--lang=ko-KR'], viewport={'width': 1280, 'height': 800}, device_scale_factor=DPR, locale='ko-KR')
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    eid = sw.url.split('/')[2]; errs = []
    ctx.on('weberror', lambda e: errs.append(str(e.error)[:300]))
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=SITE)
    ctl = ctx.new_page(); ctl.goto(f'chrome-extension://{eid}/history.html'); ctl.wait_for_timeout(800)
    for pg in ctx.pages:
        if 'welcome' in pg.url: pg.close()
    def setting(**kw): ctl.evaluate("o => chrome.storage.sync.set(o)", kw); ctl.wait_for_timeout(150)
    def downloads(): return ctl.evaluate("chrome.downloads.search({ orderBy: ['startTime'] }).then(a => a.map(d => ({ id: d.id, f: d.filename, s: d.state, u: d.url, m: d.mime })))")
    def fresh(before):
        """before 뒤에 끝난 다운로드"""
        ids = {x['id'] for x in before}
        for _ in range(40):
            new = [x for x in downloads() if x['id'] not in ids]
            if new and all(x['s'] == 'complete' for x in new): return new
            ctl.wait_for_timeout(200)
        return [x for x in downloads() if x['id'] not in ids]
    def clip(pg):
        """클립보드 그림. 비었으면 None"""
        b = pg.evaluate("""async () => { try { for (const i of await navigator.clipboard.read()) if (i.types.includes('image/png')) { const u = new Uint8Array(await (await i.getType('image/png')).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); } } catch (e) { return 'ERR ' + e; } return ''; }""")
        if b.startswith('ERR'): raise Exception(b)
        import base64; return Image.open(io.BytesIO(base64.b64decode(b))) if b else None
    def wipe(pg): pg.evaluate("navigator.clipboard.writeText('비움')")
    def shot(url, mode, after=None, region=None, scroll=0, wait=60, same=None):
        """캡처하고 (페이지, 편집기 또는 None)을 돌려준다"""
        tgt = same or ctx.new_page()
        if not same: tgt.goto(f'{SITE}/{url}'); tgt.wait_for_timeout(700)
        if scroll: tgt.mouse.wheel(0, scroll); tgt.wait_for_timeout(500)
        tgt.bring_to_front(); tgt.wait_for_timeout(200)
        if after == 'copy': wipe(tgt)
        before = set(ctx.pages); n0 = ctl.evaluate("import('./db.js').then(m => m.list()).then(a => a.length)")
        ctl.evaluate("async ([u, mode, after]) => { const [t] = await chrome.tabs.query({ url: u + '*' }); return chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode, after }); }", [tgt.url.split('#')[0], mode, after])
        if region:
            tgt.wait_for_timeout(700)
            for s in region:
                if s[0] == 'click': tgt.mouse.move(s[1], s[2]); tgt.wait_for_timeout(150); tgt.mouse.click(s[1], s[2])
                else: tgt.mouse.wheel(0, s[1])
                tgt.wait_for_timeout(450)
        ed, t0 = None, time.time()
        while time.time() - t0 < wait and not ed:
            ed = next((x for x in ctx.pages if x not in before and 'editor.html' in x.url), None)
            if after == 'copy' and not ed and ctl.evaluate("import('./db.js').then(m => m.list()).then(a => a.length)") > n0: ctl.wait_for_timeout(900); ed = next((x for x in ctx.pages if x not in before and 'editor.html' in x.url), None); break
            ctl.wait_for_timeout(200)
        if ed: [ed.wait_for_timeout(200) for _ in range(60) if ed.evaluate("document.body.dataset.ready") != '1']; ed.set_viewport_size({'width': 1440, 'height': 900}); ed.wait_for_timeout(700)
        return tgt, ed
    asks = lambda ed: ed.evaluate("() => { const g = document.querySelector('#heldGo'); return g ? g.textContent + ' / ' + document.querySelector('#heldRaw').textContent : ''; }")
    def rec_of(ed): return ctl.evaluate("id => import('./db.js').then(m => m.get(id)).then(r => ({ pii: r.pii, scan: r.scan, w: r.width, h: r.height, scale: r.scale }))", re.search(r'id=([^&]+)', ed.url).group(1))
    def latest(): return ctl.evaluate("import('./db.js').then(m => m.list()).then(a => ({ pii: a[0].pii, scan: a[0].scan, scale: a[0].scale }))")
    run = lambda k: not ONLY or k in ONLY.split(',')

    # ---------- 자리: 전체 · 안쪽 스크롤 · 모달 · 범위 · 스크롤된 화면 ----------
    if run('pos'):
        setting(format='png', afterCapture='editor')
        for name, url, mode, kw in [('전체 페이지', 'pii.html', 'full', {}), ('안쪽 스크롤', 'inner.html', 'full', {}), ('모달', 'modalpii.html', 'full', {}),
                                    ('범위(스크롤)', 'pii.html', 'region', {'region': [('click', 400, 90), ('wheel', 700), ('click', 400, 700)]}),
                                    ('범위(한 화면)', 'pii.html', 'region', {'region': [('click', 400, 120), ('click', 400, 420)]}),
                                    ('스크롤된 화면', 'pii.html', 'visible', {'scroll': 260}), ('안쪽 스크롤된 화면', 'inner.html', 'visible', {}), ('해외 전화번호', 'world.html', 'full', {}), ('이름 · 주소 칸', 'names.html', 'full', {}), ('이름이 아닌 칸', 'notnames.html', 'full', {}), ('비밀번호 · 키 · 이름표', 'exact.html', 'full', {}), ('주문번호 · 해시 · 예시 값', 'exactno.html', 'full', {})]:
            tgt, ed = shot(url, mode, **kw)
            if not ed: check(f'H9 {name}', False, '편집기 안 열림'); tgt.close(); continue
            rec = rec_of(ed); n = {}
            for q in rec['pii']: n[q['t']] = n.get(q['t'], 0) + 1
            raw = ed.locator('#base'); get = lambda: Image.open(io.BytesIO(__import__('base64').b64decode(ed.evaluate("base.toDataURL('image/png').split(',')[1]"))))
            a = ink(get()); get().save(f'{OUT}/{name}_원본.png')
            ed.screenshot(path=f'{OUT}/{name}_편집기.png')
            if ed.query_selector('#piiRedact'): ed.click('#piiRedact'); ed.wait_for_timeout(300)
            b = ink(get()); get().save(f'{OUT}/{name}_가림.png')
            check(f'H9 {name}: 가리면 개인정보가 한 점도 안 남음', a[0] > 100 and b[0] == 0, f'자홍 {a[0]}→{b[0]} · {n} · {rec["scan"]}')
            check(f'H8 {name}: 아닌 글자는 그대로', b[1] == a[1], f'청록 {a[1]}→{b[1]}')
            if name == '전체 페이지':
                want = {'phone', 'email', 'rrn', 'card', 'account', 'passport', 'ip'}
                check('H7 종류를 모두 찾음', want <= set(n), n)
            ed.close(); tgt.close()

    # ---------- 3.4: 내 단어 · 확인하지 못한 자리 ----------
    if run('gap'):
        setting(format='png', afterCapture='editor')
        ctl.evaluate("chrome.storage.local.set({ piiWords: ['가람 프로젝트', 'Hanji'] })")
        for name, url, mode in [('내 단어', 'words.html', 'full'), ('확인 못 한 자리', 'gaps.html', 'full'), ('확인 못 한 자리 없음', 'orders.html', 'visible')]:
            tgt, ed = shot(url, mode)
            r = ctl.evaluate("import('./db.js').then(m => m.list()).then(a => ({ pii: a[0].pii, open: a[0].open, w: a[0].width, h: a[0].height, scale: a[0].scale }))")
            if name == '내 단어':
                get = lambda: Image.open(io.BytesIO(__import__('base64').b64decode(ed.evaluate("base.toDataURL('image/png').split(',')[1]"))))
                a = ink(get()); ed.click('#piiRedact'); ed.wait_for_timeout(300); b = ink(get()); get().save(f'{OUT}/내단어_가림.png')
                check('K10 내 단어: 모두 가리고 다른 글자는 그대로', a[0] > 100 and b[0] == 0 and a[1] == b[1], f'{a} → {b}')
                check('K11 내 단어: 동기화 저장소에 없음', ctl.evaluate("chrome.storage.sync.get(null).then(o => !JSON.stringify(o).includes('가람'))"))
                check('K11 파일 이름에서도 가림', '가람' not in ed.evaluate("document.querySelector('#fname, [name=fname], input[type=text]').value"), ed.evaluate("document.querySelector('#fname, [name=fname], input[type=text]').value"))
            elif url == 'gaps.html':
                k = [(q['k'], round(q['x']), round(q['y']), round(q['w']), round(q['h'])) for q in r['open']]; ed.screenshot(path=f'{OUT}/확인못한자리.png')
                check('K1 다른 사이트 삽입 화면 1곳(작은 틀 · 숨은 틀 · 같은 사이트는 빼고)', [q[0] for q in k].count('frame') == 1, k)
                check('K2 큰 이미지 · 그림판(작은 그림은 빼고, 화면에 걸쳐도 한 곳)', [q[0] for q in k].count('image') == 2 and any(q[4] > 1500 for q in k), k)
            else: check('K2 이미지가 없는 페이지에는 없음', r['open'] == [], r['open'])
            ed and ed.close(); tgt.close()
        ctl.evaluate("chrome.storage.local.remove('piiWords')")

    # ---------- 3.4: 새 화면 ----------
    if run('new'):
        base = lambda ed: Image.open(io.BytesIO(__import__('base64').b64decode(ed.evaluate("base.toDataURL('image/png').split(',')[1]"))))
        recs = lambda: ctl.evaluate("import('./db.js').then(m => m.list()).then(a => a.map(r => ({ id: r.id, covered: r.covered || 0, pii: r.pii.length, title: r.title, links: r.links.map(l => l.href), w: r.width, h: r.height, scale: r.scale })))")
        def stored(i=0, what='parts[0]'):
            b = ctl.evaluate("async ([i, w]) => { const m = await import('./db.js'), r = (await m.list())[i], b = w === 'thumb' ? r.thumb : r.parts[0], u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); }", [i, what])
            return Image.open(io.BytesIO(__import__('base64').b64decode(b)))
        han = lambda pg, sel='body': [x for x in pg.evaluate("s => [...document.querySelectorAll(s)].map(e => e.innerText).join('\\n').split('\\n')", sel) if re.search('[가-힣]', x) and x.strip() != '한국어' and '수신함' not in x]   # 언어 이름과 실제 폴더 이름은 그대로 둔다
        out = []; ctx.on('request', lambda r: out.append(r.url) if not r.url.startswith(('chrome-extension:', 'http://127.0.0.1', 'http://localhost', 'data:', 'blob:', 'chrome:')) else None)
        setting(format='png', afterCapture='editor', autoRedact=False)
        tgt, ed = shot('gaps.html', 'full'); txt = ed.inner_text('#alerts'); ed.screenshot(path=f'{OUT}/34_확인못한곳.png')
        check('K1 편집기: 몇 곳인지 알린다', '확인하지 못한 곳 3곳' in txt and '삽입 화면 1 · 큰 이미지 2' in txt, txt.replace('\n', ' / '))
        ed.click('#piiRedact'); ed.wait_for_timeout(300); n0 = downloads(); ed.click('#save'); check('K3 확인하지 못한 곳만 남았으면 멈추지 않고 저장된다', len(fresh(n0)) == 1 and not asks(ed) and ed.query_selector('.unread') is not None)
        ed.click('#openHide'); ed.wait_for_timeout(700); ed.screenshot(path=f'{OUT}/34_이곳도가림.png'); check('K4 한 번에 가린다', ed.query_selector('.unread') is None and ink(base(ed))[2] > 100000, ink(base(ed)))
        ed.keyboard.press('Control+z'); ed.wait_for_timeout(400); check('K4 되돌리기', ed.query_selector('.unread') is not None and ink(base(ed))[2] < 20000, ink(base(ed))); ed.close(); tgt.close()
        gate = "!!document.querySelector('#__takbon_gate')"
        tgt, ed = shot('gaps.html', 'full', 'copy'); tgt.keyboard.press('Enter'); tgt.wait_for_timeout(2500); check('K3 바로 복사: 가리고 복사한 뒤 알림 카드가 뜬다', clip(tgt) is not None and not ed and tgt.evaluate(gate)); tgt.evaluate('scrollTo(0, 0)'); tgt.screenshot(path=f'{OUT}/34_복사뒤카드.png')
        n = len(ctx.pages); tgt.mouse.click(1280 - 16 - 312 + 40, 12 + 72); tgt.wait_for_timeout(1500); e2 = next((x for x in ctx.pages if 'editor.html' in x.url), None); check('K3 카드에서 편집기로', bool(e2) and not tgt.evaluate(gate)); e2 and e2.close(); tgt.close()
        tgt, ed = shot('modal.html', 'visible', 'copy'); check('K3 삽입 화면이 없으면 카드도 없다', clip(tgt) is not None and not tgt.evaluate(gate)); tgt.close()

        # 도록 원본
        tgt, ed = shot('pii.html', 'full'); ed.click('#piiRedact'); ed.wait_for_timeout(700); n0 = downloads(); ed.click('#save'); fresh(n0); ed.wait_for_selector('#after', timeout=8000); ed.wait_for_timeout(300); ed.screenshot(path=f'{OUT}/34_저장뒤.png')
        check('K12 저장 뒤 알림', '가리고 저장했어요' in ed.inner_text('#after') and '원본이 남아 있어요' in ed.inner_text('#after') and ink(stored())[0] > 100, ed.inner_text('#after').replace('\n', ' / '))
        before = ink(base(ed)); t0 = time.time(); ed.click('#dropOriginal'); ed.wait_for_selector('#after:has-text("가린 그림만")', timeout=20000); check('원본 지우기 걸린 시간', time.time() - t0 < 5, round(time.time() - t0, 2)); r = recs()[0]
        check('K12 원본 지우기: 도록 그림에 개인정보가 없다', ink(stored())[0] == 0 and ink(stored(0, 'thumb'))[0] == 0 and ink(stored())[1] == before[1] and r['covered'] == 1, (ink(stored()), ink(stored(0, 'thumb'))))
        check('K12 링크 · 제목에도 남지 않는다', r['links'] == ['https://example.com/ok'] and 'kim.test' not in r['title'], (r['links'], r['title']))
        check('K12 되돌리기로도 나오지 않는다', ed.evaluate("document.querySelector('#undo').disabled") and '가린 그림만' in ed.inner_text('#after')); ed.screenshot(path=f'{OUT}/34_원본지운뒤.png')
        ob = ctl.evaluate("import('./db.js').then(async m => { const o = await m.get(m.OUTBOX); return o ? [o.title, o.thumb.size] : null; })"); check('K12 팝업에 보일 조각에도 남지 않는다', ob is None or 'kim.test' not in ob[0], ob)
        ed.reload(); ed.wait_for_timeout(2000); check('K12 다시 열어도 가린 그림', ink(base(ed))[0] == 0 and '남아 있지 않아요' in ed.inner_text('#alerts'), ed.inner_text('#alerts')); ed.close(); tgt.close()
        # 가린 뒤 잘라도 링크가 남지 않는다 · 자른 채로 원본 지우기
        tgt, ed = shot('pii.html', 'full'); ed.click('#piiRedact'); ed.wait_for_timeout(600); ed.evaluate("document.querySelector('[data-tool=crop]').click()"); ed.wait_for_timeout(200)
        b = ed.evaluate("(() => { const r = document.querySelector('#base').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"); ed.mouse.move(b[0] + b[2] / 2, b[1]); ed.mouse.down(); ed.mouse.move(b[0] + b[2] / 2, b[1] + 60, steps=4); ed.mouse.up(); ed.click('#cropOk'); ed.wait_for_timeout(800)
        ed.click('#copyFull'); ed.wait_for_selector('#dropOriginal', timeout=8000); size = ed.evaluate("[base.width, base.height]"); ed.click('#dropOriginal'); ed.wait_for_selector('#after:has-text("가린 그림만")', timeout=20000); r = recs()[0]
        check('K12 자른 그림도 자른 그대로 남는다', [r['w'], r['h']] == size == list(stored().size) and ink(stored())[0] == 0 and set(r['links']) <= {'https://example.com/ok'}, (size, r['w'], r['h'], r['links'])); ed.close(); tgt.close()
        setting(dropOriginal=True)
        tgt, ed = shot('pii.html', 'full'); n0 = downloads(); ed.click('#save'); ed.click('#heldGo'); f = fresh(n0); ed.wait_for_timeout(2000); check('K12 저절로 지우기(편집기)', ink(stored())[0] == 0 and '가린 그림만' in ed.inner_text('#after') and ink_path(f[0]['f'])[0] == 0, ed.inner_text('#after')); ed.close(); tgt.close()
        tgt, ed = shot('pii.html', 'full'); n0 = downloads(); ed.click('#save'); ed.click('#heldRaw'); fresh(n0); ed.wait_for_timeout(1200); check('K12 그대로 저장하면 지우지 않는다', ink(stored())[0] > 100 and not ed.query_selector('#after')); ed.close(); tgt.close()
        setting(autoRedact=True); tgt, ed = shot('pii.html', 'visible', 'copy'); tgt.wait_for_timeout(1200); check('K12 저절로 지우기(바로 복사)', ink(stored())[0] == 0 and ink(stored(0, 'thumb'))[0] == 0 and recs()[0]['covered'] == 1, ink(stored())); tgt.close()
        setting(autoRedact=False, dropOriginal=False)
        aged = "async d => { const m = await import('./db.js'), r = (await m.list())[0]; for (const n of d) await m.put({ ...r, id: 'old' + n, createdAt: Date.now() - n * 864e5 }); }"
        has = lambda: ctl.evaluate("import('./db.js').then(m => m.list()).then(a => a.map(r => r.id).filter(i => i.startsWith('old')).sort())")
        ctl.evaluate(aged, [3, 10, 400]); setting(historyLimit=300); tgt, ed = shot('orders.html', 'visible'); check('K13 정하지 않으면 그대로', has() == ['old10', 'old3', 'old400'], has()); ed.close(); tgt.close()
        op = ctx.new_page(); op.goto(f'chrome-extension://{eid}/options.html'); op.wait_for_timeout(700); op.select_option('[name=keepDays]', '7'); op.wait_for_timeout(400)
        tgt, ed = shot('orders.html', 'visible'); check('K13 기간이 지난 캡처만 지운다', has() == ['old3'], has()); ed.close(); tgt.close(); op.bring_to_front(); op.select_option('[name=keepDays]', '0'); op.wait_for_timeout(300)
        check('K13 다시 열어도 고른 값', (op.reload(), op.wait_for_timeout(600), op.input_value('[name=keepDays]'))[2] == '0')

        # 내 단어 화면
        op.fill('#word', '가람 프로젝트, Hanji'); op.keyboard.press('Enter'); op.wait_for_timeout(300); loc = ctl.evaluate("chrome.storage.local.get('piiWords')")
        check('K11 단어 넣기(쉼표로 여러 개)', loc.get('piiWords') == ['가람 프로젝트', 'Hanji'] and op.locator('#words li').count() == 2 and op.input_value('#word') == '', loc)
        op.fill('#word', 'hanji'); op.click('#wordAdd'); check('같은 단어는 알린다', '이미 있는' in op.inner_text('#wordWarn')); op.fill('#word', '가'); op.click('#wordAdd'); check('한 글자는 알린다', '두 글자' in op.inner_text('#wordWarn')); op.fill('#word', '')
        op.set_viewport_size({'width': 820, 'height': 900}); op.screenshot(path=f'{OUT}/34_설정.png', full_page=True); op.click('#words li:nth-child(1) button'); op.wait_for_timeout(200); check('단어 지우기', ctl.evaluate("chrome.storage.local.get('piiWords')")['piiWords'] == ['Hanji']); check('K11 동기화 저장소에 없음', 'anji' not in json.dumps(ctl.evaluate("chrome.storage.sync.get(null)"), ensure_ascii=False))
        op.click('#words li button'); op.close()

        # 의견
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
        fb = ctx.new_page(); fb.set_viewport_size({'width': 640, 'height': 720}); fb.add_init_script("window.made = []; chrome.tabs.create = async o => { window.made.push(o.url); return {}; };"); fb.goto(f'chrome-extension://{eid}/feedback.html?what=wrong'); fb.wait_for_timeout(600); fb.screenshot(path=f'{OUT}/34_의견.png')
        fb.click('#toGit'); check('K14 빈 글은 넘기지 않는다', fb.evaluate('made.length') == 0 and '내용을' in fb.inner_text('#msgWarn'))
        fb.fill('#msg', '홍보 전화 010-2737-4571과 kim@test.com을 잘못 봤어요'); fb.click('#toGit'); v = fb.input_value('#msg'); check('K15 적은 글의 개인정보를 가리고 다시 보게 한다', fb.evaluate('made.length') == 0 and '2737' not in v and 'kim' not in v and '000-0000-0000' in v, v); fb.screenshot(path=f'{OUT}/34_의견_가림.png')
        fb.click('#toGit'); import urllib.parse as U; q = U.parse_qs(U.urlparse(fb.evaluate('made[0]')).query); check('K14 GitHub 글: 보이는 것만 담는다', set(q) == {'title', 'body'} and q['body'][0].split('---')[1].strip() == fb.inner_text('#meta') and 'http' not in q['body'][0], q)
        fb.bring_to_front(); fb.click('#toStore'); fb.wait_for_timeout(300); c = fb.evaluate('navigator.clipboard.readText()'); check('K14 스토어 지원 탭: 글을 복사하고 연다', fb.evaluate('made[1]').endswith('lgbhgofghgmknfmkikhbofkllionlifb/support') and fb.inner_text('#meta') in c, c)
        fb.click('#what [data-v=wish]'); check('바라는 점에는 종류가 없다', not fb.is_visible('#kindBox') and '전화번호' not in fb.inner_text('#meta'), fb.inner_text('#meta')); fb.close()

        # 별점 부탁: 한 번만
        ctl.evaluate("chrome.storage.local.set({ thanks: { n: 0, since: Date.now() } })"); tgt, ed = shot('modal.html', 'visible')
        def keep(): n0 = downloads(); ed.bring_to_front(); ed.click('#tabBtnFile'); ed.click('#save'); ed.wait_for_timeout(300); ed.query_selector('#heldRaw') and ed.click('#heldRaw'); fresh(n0); ed.wait_for_timeout(900)
        keep(); check('K16 처음에는 부탁하지 않는다', not ed.is_visible('#rate')); ctl.evaluate("chrome.storage.local.set({ thanks: { n: 9, since: Date.now() - 4 * 864e5 } })")
        keep(); ed.screenshot(path=f'{OUT}/34_별점.png'); check('K16 일이 끝난 뒤 한 번', ed.is_visible('#rate')); ed.click('#rateClose'); keep(); check('K16 닫으면 다시 나오지 않는다', not ed.is_visible('#rate') and ctl.evaluate("chrome.storage.local.get('thanks')") == {'thanks': {'done': 1}}); ed.close(); tgt.close()

        # 영어 · 어두운 화면
        setting(lang='en'); ctl.evaluate("chrome.storage.local.set({ piiWords: ['Hanji'] })")
        for path in ('options.html', 'feedback.html?what=missed'):
            pg = ctx.new_page(); pg.set_viewport_size({'width': 820, 'height': 900}); pg.emulate_media(color_scheme='dark'); pg.goto(f'chrome-extension://{eid}/{path}'); pg.wait_for_timeout(700); pg.screenshot(path=f'{OUT}/34_en_{path.split(".")[0]}.png', full_page=True); check(f'K19 영어 {path.split(".")[0]}에 한글 없음', not han(pg), han(pg)); pg.close()
        tgt, ed = shot('gaps.html', 'full'); check('K19 영어 알림에 한글 없음', not han(ed, '#side'), han(ed, '#side')); ed.screenshot(path=f'{OUT}/34_en_편집기.png'); ed.close(); tgt.close()
        setting(lang='ko'); ctl.evaluate("chrome.storage.local.remove('piiWords')")
        check('K17 밖으로 나가는 요청 없음', not [u for u in out if 'example' not in u], out[:3])

    # ---------- 바로 복사 ----------
    if run('copy'):
        setting(autoRedact=False)
        tgt, ed = shot('pii.html', 'visible', 'copy')
        tgt.screenshot(path=f'{OUT}/카드.png')
        check('H1 바로 복사: 멈추고 클립보드는 그대로', clip(tgt) is None and not ed and tgt.evaluate("!!document.querySelector('#__takbon_gate')"))
        check('H1 카드 속은 페이지가 못 읽음', tgt.evaluate("document.querySelector('#__takbon_gate').shadowRoot === null"))
        tabtext = lambda: ctl.evaluate("async u => { const [t] = await chrome.tabs.query({ url: u + '*' }); return chrome.action.getBadgeText({ tabId: t.id }); }", tgt.url); check('아이콘에 몇 곳인지', tabtext().isdigit(), tabtext())
        tgt.keyboard.press('Enter'); tgt.wait_for_timeout(1500)
        im = clip(tgt); r = ink(im) if im else None
        check('H2 「가리고 복사」 → 가려진 그림', r and r[0] == 0 and r[2] > 500, r)
        tgt.screenshot(path=f'{OUT}/카드_복사뒤.png')
        tgt.wait_for_timeout(1500); check('답하면 아이콘 숫자가 사라짐', tabtext() == '', tabtext())
        check('카드가 사라짐', not tgt.evaluate("!!document.querySelector('#__takbon_gate')"))
        _, ed = shot('', 'visible', 'copy', same=tgt); tgt.keyboard.press('Tab'); tgt.keyboard.press('Enter'); tgt.wait_for_timeout(1500)
        im = clip(tgt); r = ink(im) if im else None; check('H2 「그대로 복사」 → 원본', r and r[0] > 100 and r[2] == 0, r)
        _, ed = shot('', 'visible', 'copy', same=tgt); tgt.keyboard.press('Escape'); tgt.wait_for_timeout(700)
        check('닫으면 아무것도 복사 안 함', clip(tgt) is None and not tgt.evaluate("!!document.querySelector('#__takbon_gate')"))
        _, ed = shot('', 'visible', 'copy', same=tgt); n = len(ctx.pages); tgt.keyboard.press('Tab'); tgt.keyboard.press('Tab'); tgt.keyboard.press('Enter'); tgt.wait_for_timeout(1500)
        e2 = next((x for x in ctx.pages if 'editor.html' in x.url), None); check('「편집기에서 확인하기」 → 편집기', bool(e2)); e2 and e2.close()
        _, ed = shot('', 'visible', 'copy', same=tgt); shot('', 'visible', 'copy', same=tgt)
        check('다시 캡처하면 앞 카드는 찍히지 않고 하나만 남음', tgt.evaluate("document.querySelectorAll('#__takbon_gate').length") == 1)
        tgt.keyboard.press('Tab'); tgt.keyboard.press('Enter'); tgt.wait_for_timeout(1200); im = clip(tgt); im and im.save(f'{OUT}/카드위캡처.png')
        a = np.asarray(im.convert('RGB').crop((int(960 * DPR), 0, int(1264 * DPR), int(14 * DPR)))).astype(int) if im else None
        check('카드가 그림에 안 들어감', a is not None and not ((abs(a - [184, 64, 44]).sum(-1)) < 20).any())
        tgt.close()
        setting(autoRedact=True)
        tgt, ed = shot('pii.html', 'visible', 'copy'); im = clip(tgt); r = ink(im) if im else None
        check('H4 자동 가리기 + 바로 복사: 묻지 않고 가려서', r and r[0] == 0 and r[2] > 500 and not ed and not tgt.evaluate("!!document.querySelector('#__takbon_gate')"), r)
        tgt.screenshot(path=f'{OUT}/자동가리기_복사.png'); tgt.close()
        setting(autoRedact=False)
        tgt, ed = shot('modal.html', 'visible', 'copy'); im = clip(tgt)
        check('H3 개인정보 없는 화면: 묻지 않고 복사', im is not None and not ed and not tgt.evaluate("!!document.querySelector('#__takbon_gate')"), len(latest()['pii'])); tgt.close()
        setting(piiSkip=['phone', 'email', 'rrn', 'card', 'account', 'passport', 'ip', 'secret', 'license', 'birth', 'password'])
        tgt, ed = shot('pii.html', 'visible', 'copy'); check('H5 모두 뺀 항목: 묻지 않음', clip(tgt) is not None and not tgt.evaluate("!!document.querySelector('#__takbon_gate')")); tgt.close()
        setting(piiSkip=['phone']); tgt, ed = shot('pii.html', 'visible', 'copy'); ks = {q['t'] for q in latest()['pii']}
        check('H5 전화번호만 뺌', 'phone' not in ks and 'email' in ks, ks); tgt.close(); setting(piiSkip=[])

    # ---------- 바로 저장 ----------
    if run('save'):
        for fmt in ('png', 'jpeg', 'pdf'):
            setting(format=fmt, autoRedact=False, stamp=True, pdfMode='a4'); n0 = downloads()
            tgt, ed = shot('pii.html', 'full', 'download'); ed.wait_for_timeout(1500)
            check(f'H1 바로 저장({fmt}): 멈추고 파일 없음', len(downloads()) == len(n0) and '가리고 저장' in asks(ed), asks(ed))
            if fmt == 'png': ed.screenshot(path=f'{OUT}/편집기_멈춤.png'); check('초점이 「가리고 저장」에', ed.evaluate("document.activeElement.id") == 'heldGo')
            fn = ed.evaluate("document.querySelector('#fname').value"); check(f'H10 기본 파일 이름의 이메일을 가림({fmt})', 'kim.test' not in fn and '•' in fn, fn)
            ed.click('#heldGo'); new = fresh(n0)
            if fmt == 'pdf':
                import pymupdf as fitz
                doc = fitz.open(new[0]['f']); m = 0; uris = []
                for i, page in enumerate(doc):
                    px = page.get_pixmap(dpi=110); im = Image.frombytes('RGB', (px.width, px.height), px.samples); m += ink(im)[0]; uris += [l.get('uri') for l in page.get_links()]
                    if i == 0: im.save(f'{OUT}/저장_pdf.png')
                check('H2 PDF: 가려짐', m == 0, m); check('H10 PDF 링크: 가린 자리 · 개인정보 주소 없음', uris == ['https://example.com/ok'], uris)
            else:
                shutil.copy(new[0]['f'], f'{OUT}/저장.{fmt}'); r = ink_path(new[0]['f']); check(f'H2 {fmt}: 가려짐', r[0] == 0, r)
            ed.close(); tgt.close()
        setting(format='pdf', autoRedact=False); n0 = downloads(); tgt, ed = shot('pii.html', 'full', 'download'); ed.click('#heldRaw'); new = fresh(n0)
        import pymupdf as fitz
        doc = fitz.open(new[0]['f']); uris = [l.get('uri') for pg in doc for l in pg.get_links()]; px = doc[0].get_pixmap(dpi=110); r = ink(Image.frombytes('RGB', (px.width, px.height), px.samples))
        check('H2 「그대로 저장」 → 원본', r[0] > 100, r); check('H10 그대로여도 개인정보 주소 링크는 없음', uris == ['https://example.com/ok'], uris)
        [ed.wait_for_timeout(200) for _ in range(40) if ed.evaluate("document.querySelector('#save').disabled")]; n1 = downloads(); ed.keyboard.press('Control+s'); check('H2 같은 저장은 다시 묻지 않음', len(fresh(n1)) == 1 and not asks(ed)); ed.close(); tgt.close()
        setting(format='png', autoRedact=True); n0 = downloads(); tgt, ed = shot('pii.html', 'full', 'download'); new = fresh(n0)
        check('H4 자동 가리기 + 바로 저장', len(new) == 1 and ink_path(new[0]['f'])[0] == 0 and not asks(ed), len(new)); ed.close(); tgt.close()
        setting(autoRedact=False, stamp=False); n0 = downloads(); tgt, ed = shot('modal.html', 'full', 'download'); check('H3 개인정보 없는 화면: 바로 저장', len(fresh(n0)) == 1 and not asks(ed)); ed.close(); tgt.close()

    # ---------- 편집기 단추 ----------
    if run('editor'):
        setting(format='png', autoRedact=False, afterCapture='editor')
        tgt, ed = shot('pii.html', 'full'); n0 = downloads()
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
        ed.evaluate("navigator.clipboard.writeText('비움')")
        check('J8 알림에 모자이크로 가리는 길이 없음', '모자이크' not in ed.evaluate("document.querySelector('#alerts').innerText") and ed.query_selector('[data-tool=mosaic], [title*=모자이크]') is not None)
        for name, act, want in [('저장 단추', lambda: ed.click('#save'), '가리고 저장 / 그대로 저장'), ('Ctrl+S', lambda: ed.keyboard.press('Control+s'), '가리고 저장 / 그대로 저장'), ('클립보드에 복사', lambda: ed.click('#copyFull'), '가리고 복사 / 그대로 복사'),
                                ('AI 탭 한 장씩', lambda: (ed.click('#tabBtnAi'), ed.wait_for_timeout(1500), ed.click('#sendClip')), '가리고 한 장씩 복사 / 그대로 복사'), ('폴더로 내보내기', lambda: ed.click('#sendFolder'), '가리고 내보내기 / 그대로 내보내기')]:
            ed.evaluate("document.activeElement.blur()"); act(); ed.wait_for_timeout(700)
            check(f'H1 편집기 {name}: 멈춤', asks(ed) == want and len(downloads()) == len(n0) and clip(ed) is None, asks(ed))
        ed.screenshot(path=f'{OUT}/편집기_AI_멈춤.png')
        ed.click('#heldGo'); ed.wait_for_selector('#folderDone:not([hidden])', timeout=20000); new = fresh(n0); isimg = lambda f: open(f, 'rb').read(4)[:2] in (b'\x89P', b'\xff\xd8'); pngs = [x for x in new if isimg(x['f'])]
        ed.wait_for_timeout(800); check('H2 폴더: 조각마다 가려짐', len(pngs) >= 1 and all(ink_path(x['f'])[0] == 0 for x in pngs), len(pngs))
        md = [open(x['f'], encoding='utf-8').read() for x in new if not isimg(x['f'])]; md = next((m for m in md if '탁본' in m), ''); check('H10 설명 글에 개인정보 없음', md and 'kim.test' not in md, md[:80])
        ed.screenshot(path=f'{OUT}/편집기_가린뒤.png')
        q = ed.evaluate("document.querySelector('#alerts').innerText"); check('K12 내보낸 뒤 안내: 가린 곳과 남은 원본', '곳을 가리고 내보냈어요' in q and '원본이 남아 있어요' in q, q)
        ed.keyboard.press('Control+z'); ed.wait_for_timeout(500); ed.click('#tabBtnFile'); ed.click('#save'); ed.wait_for_timeout(500); check('되돌리면 다시 묻는다', '가리고 저장' in asks(ed), asks(ed))
        ed.click('#heldRaw'); ed.wait_for_timeout(1500); ed.click('#tabBtnAi'); ed.wait_for_timeout(1500); ed.click('#sendClip'); ed.wait_for_timeout(500); check('저장을 그대로 했어도 AI에 보낼 때는 다시 묻는다', '한 장씩' in asks(ed), asks(ed))
        ed.close(); tgt.close()

    # ---------- 영어 · 어두운 모드 ----------
    if run('en'):
        setting(lang='en', autoRedact=False, format='png'); tgt = ctx.new_page(); tgt.emulate_media(color_scheme='dark'); tgt.goto(f'{SITE}/pii.html'); tgt.wait_for_timeout(600); shot('', 'visible', 'copy', same=tgt); tgt.screenshot(path=f'{OUT}/en_카드.png'); tgt.keyboard.press('Escape'); tgt.close()
        han = lambda pg, sel: [x for x in pg.evaluate("s => [...document.querySelectorAll(s)].map(e => e.innerText).join('\\n').split('\\n')", sel) if re.search('[가-힣]', x)]
        tgt, ed = shot('pii.html', 'full'); ed.click('#tabBtnFile'); ed.click('#save'); ed.wait_for_timeout(500); check('H12 영어 편집기(멈춤)에 한글 없음', not han(ed, '#alerts'), han(ed, '#alerts')); ed.screenshot(path=f'{OUT}/en_멈춤.png'); ed.click('#heldGo'); ed.wait_for_timeout(1200); check('H12 저장한 뒤 안내도 영어', 'spots hidden' in ed.inner_text('#alerts') and not han(ed, '#alerts'), ed.inner_text('#alerts')); ed.close(); tgt.close(); setting(lang='ko')
    # ---------- 찾지 못한 경우 ----------
    if run('fail'):
        ctl.evaluate("""async () => { const m = await import('./db.js'); const c = new OffscreenCanvas(300, 200); c.getContext('2d').fillRect(0, 0, 300, 200); const b = await c.convertToBlob();
          await m.put({ id: 'blind1', createdAt: Date.now(), url: 'https://example.com/', title: 't', mode: 'visible', width: 300, height: 200, scale: 1, pii: [], scan: 'fail', links: [], parts: [b], thumb: b }); }""")
        n0 = downloads(); ed = ctx.new_page(); ed.goto(f'chrome-extension://{eid}/editor.html?id=blind1&auto=download'); ed.wait_for_timeout(1500)
        check('H6 확인 실패 + 바로 저장: 멈춤', len(downloads()) == len(n0) and '확인하지 못했어요' in ed.inner_text('#alerts'), ed.inner_text('#alerts').replace('\n', ' / ')); ed.screenshot(path=f'{OUT}/확인실패.png')
        ed.click('#heldRaw'); check('H6 「그대로 저장」', len(fresh(n0)) == 1); check('H6 알림은 남음', '확인하지 못했어요' in ed.inner_text('#alerts'), ed.inner_text('#alerts')); ed.close()
    print('페이지 오류', errs)
    check('화면 오류 없음', not errs, errs[:3])
    ctx.close()
srv.terminate()
ok = sum(1 for r in results if r[1]); print(f'\n{ok}/{len(results)} 통과')
json.dump(results, open(f'{OUT}/results.json', 'w'), ensure_ascii=False, indent=1)
