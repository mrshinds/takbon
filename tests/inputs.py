"""3.5.1 「놓친 입력칸」 시험(docs/acceptance.md O). 사용: python3 tests/inputs.py <확장 폴더> <결과 폴더>
실제 확장으로 캡처해 도록에 적힌 자리와, 편집기에서 가린 그림을 본다. 검은 글자는 색으로 셀 수 없으므로 칸마다 먹색으로 덮였는지 본다."""
import sys, os, shutil, json, time, subprocess, tempfile, io, base64
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
EXT, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); SITE = 'http://127.0.0.1:8768'; res = []
def check(n, ok, i=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (f' — {i}' if i != '' else ''), flush=True)
d = tempfile.mkdtemp(prefix='takbon-'); shutil.copytree(EXT, d, dirs_exist_ok=True); m = json.load(open(f'{d}/manifest.json')); m['host_permissions'] = ['<all_urls>']; json.dump(m, open(f'{d}/manifest.json', 'w'), ensure_ascii=False)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8768', '--bind', '127.0.0.1'], cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='prof-'), executable_path='/usr/bin/google-chrome', headless=False, args=['--headless=new', f'--disable-extensions-except={d}', f'--load-extension={d}', '--lang=ko-KR'], viewport={'width': 1200, 'height': 900}, locale='ko-KR')
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000); eid = sw.url.split('/')[2]; errs = []; ctx.on('weberror', lambda e: errs.append(str(e.error)[:200]))
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=SITE)
    ctl = ctx.new_page(); ctl.goto(f'chrome-extension://{eid}/history.html'); ctl.wait_for_timeout(800)
    for g in ctx.pages:
        if 'welcome' in g.url: g.close()
    def setup(words=[], skip=[]): ctl.evaluate("([w, s]) => Promise.all([chrome.storage.local.set({ piiWords: w }), chrome.storage.sync.set({ piiSkip: s, format: 'png', afterCapture: 'editor' })])", [words, skip]); ctl.wait_for_timeout(200)
    def shot(url, mode='full'):
        """(페이지, 편집기, 도록 기록, 원본, 가린 그림)"""
        t = ctx.new_page(); t.goto(f'{SITE}/{url}') if '<' not in url else (t.goto(f'{SITE}/words.html'), t.set_content(url)); t.wait_for_timeout(500); t.bring_to_front(); before = set(ctx.pages)
        ctl.evaluate("async ([u, mode]) => { const [t] = await chrome.tabs.query({ url: u + '*' }); return chrome.runtime.sendMessage({ t: 'fs.start', tabId: t.id, mode, after: 'editor' }); }", [t.url, mode])
        e, t0 = None, time.time()
        while time.time() - t0 < 25 and not e: e = next((x for x in ctx.pages if x not in before and 'editor.html' in x.url), None); ctl.wait_for_timeout(150)
        if not e: return t, None, None, None, None
        for _ in range(40):
            if e.evaluate("document.body.dataset.ready") == '1': break
            e.wait_for_timeout(200)
        ready = e.evaluate("document.body.dataset.ready") == '1'; e.set_viewport_size({'width': 1440, 'height': 900}); e.wait_for_timeout(600)
        r = ctl.evaluate("import('./db.js').then(m => m.list()).then(a => ({ pii: a[0].pii, scan: a[0].scan, open: a[0].open, scale: a[0].scale }))"); r['ready'] = ready
        img = lambda: Image.open(io.BytesIO(base64.b64decode(e.evaluate("document.querySelector('#base').toDataURL('image/png').split(',')[1]")))).convert('RGB')
        if not ready: return t, e, r, None, None
        a = img(); g = e.query_selector('#piiRedact')
        if g: g.click(); e.wait_for_timeout(400)
        return t, e, r, a, img()
    def close(*x): [q.close() for q in x if q]
    dark = lambda img, r: (lambda a: float(((abs(a[..., 0] - 17) < 3) & (abs(a[..., 1] - 20) < 3) & (abs(a[..., 2] - 24) < 3)).mean()))(np.asarray(img.crop(r)).astype(int))
    pink = lambda img: (lambda a: int(((a[..., 0] - a[..., 1] > 60) & (a[..., 2] - a[..., 1] > 60)).sum()))(np.asarray(img).astype(int))
    boxes = lambda t, q: t.evaluate("q => [...document.querySelectorAll(q)].map(e => { const r = e.getBoundingClientRect(); return [e.dataset.y || '', e.value.slice(0, 14), r.left + 4 + scrollX, r.top + 4 + scrollY, r.right - 4 + scrollX, r.bottom - 4 + scrollY]; })", q)

    # O1 · O2 · O3 글자색
    setup(); t, e, r, a, b = shot('inputs.html'); b.save(f'{OUT}/입력칸_가림.png'); a.save(f'{OUT}/입력칸_원본.png')
    miss = [f'{y}:{v}' for y, v, *q in boxes(t, '[data-y]') if dark(b, q) < .98]; check('O1 글자색과 상관없이 입력칸을 모두 찾아 가린다', not miss, miss or len(boxes(t, '[data-y]')))
    kinds = {}; [kinds.__setitem__(q['t'], kinds.get(q['t'], 0) + 1) for q in r['pii'] if not q.get('c')]; check('O1 종류와 개수', kinds == {'phone': 11, 'email': 1, 'name': 1, 'address': 1, 'birth': 1}, kinds)
    bad = [v for _, v, *q in boxes(t, '[data-n]') if dark(b, q) > .01]; check('O2 글자가 투명한 칸은 덮지 않는다', not bad, bad); close(t, e)
    t, e, r, a, b = shot('exact.html'); q = t.evaluate("(() => { const r = document.querySelector('.code').getBoundingClientRect(); return [r.left, r.top + scrollY, r.right, r.bottom + scrollY]; })()"); f = dark(b, q); check('O2 코드 화면이 통째로 덮이지 않는다', 0 < f < .3 and pink(b) == 0, f'{f:.0%} · 자홍 {pink(b)}'); close(t, e)

    # O4 하이픈이 든 내 단어
    for ws, text in [(['가-나'], '우리 가-나 모임'), (['Project-X', '가람'], '이번 project-x 회의'), (['A.B*C(D)[E]{F}^$|/\\+?-'], '값 A.B*C(D)[E]{F}^$|/\\+?- 끝')]:
        setup(ws); t, e, r, a, b = shot(f'<meta charset=utf-8><title>시험</title><p style="font:20px sans-serif">앞 글</p><p id=x style="font:20px sans-serif">{text}</p><p>전화 010-1234-5678</p>', 'visible')
        ok = bool(e and r['ready'] and r['scan'] == 'ok'); n = [q['t'] for q in r['pii']] if r else None; check(f'O4 내 단어 {ws[0]}', ok and sorted(n) == ['phone', 'word'], f"{r and r['scan']} · {n} · 편집기 {'열림' if r and r['ready'] else '열리지 않음'}"); close(t, e)
    setup(['가-나']); g = ctx.new_page(); g.goto(f'chrome-extension://{eid}/feedback.html'); g.wait_for_timeout(500); g.close()
    # O5 다른 종류와 겹친 내 단어
    for skip, w, text, want in [(['phone'], '홍길동 010-1234-5678', '오늘 홍길동 010-1234-5678 끝', ['word']), ([], '홍길동 010', '오늘 홍길동 010-1234-5678 끝', ['phone', 'word']), (['email'], 'example', '메일 a@example.com', ['word'])]:
        setup([w], skip); t, e, r, a, b = shot(f'<meta charset=utf-8><title>시험</title><p style="font:20px sans-serif">{text.replace(w, "<b style=color:#f0f>" + w + "</b>", 1)}</p>', 'visible')
        check(f'O5 「{w}」 · 끈 종류 {skip}', r and sorted(q['t'] for q in r['pii']) == want and pink(a) > 50 and pink(b) == 0, f"{[q['t'] for q in r['pii']]} · 자홍 {a and pink(a)}→{b and pink(b)}" if r else '편집기 안 열림'); close(t, e)
    # O6 크기를 바꾼 삽입 화면
    setup(); t, e, r, a, b = shot('scaled.html'); b.save(f'{OUT}/크기바꾼틀_가림.png'); check('O6 크기를 바꾼 삽입 화면', pink(a) > 500 and pink(b) == 0, f"{pink(a)}→{pink(b)} · {len(r['pii'])}곳"); close(t, e)
    t, e, r, a, b = shot('<meta charset=utf-8><title>시험</title><iframe style="transform:rotate(12deg);margin:60px" srcdoc="<p>010-1234-5678</p>"></iframe>', 'visible'); check('O6 돌린 삽입 화면은 확인하지 못한 곳으로 알린다', [q['k'] for q in r['open']] == ['frame'], r['open'] and [q['k'] for q in r['open']]); close(t, e)
    check('확장 화면에 오류가 없다', not errs, errs); ctx.close()
srv.terminate(); print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
