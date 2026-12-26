"""MCP 서버 시험(받아들임 기준 M): 묶음을 풀어 실제로 주고받는다. 사용: python3 tests/mcp.py  (먼저 python3 scripts/pack_mcp.py)"""
import datetime, hashlib, json, os, pty, re, struct, subprocess, tarfile, tempfile, time, unicodedata, urllib.parse, zipfile, zlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d = tempfile.mkdtemp(); PACK = f'{ROOT}/dist/takbon.mcpb'; zipfile.ZipFile(PACK).extractall(d); res = []; SRV = f'{d}/server/index.js'
HAN = re.compile('[가-힣]'); load = lambda f: json.load(open(f, encoding='utf-8'))
def ok(n, c, i=''): res.append(bool(c)); print(('통과 ' if c else '실패 ') + n + (f' — {i}' if i != '' else ''))
def png(w, h, noise): raw = b''.join(b'\0' + (os.urandom(w * 3) if noise else b'\xff' * w * 3) for _ in range(h)); c = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b)); return b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw)) + c(b'IEND', b'')
def ctx(title, url, lang='ko'): return f'# {"탁본 캡처" if lang == "ko" else "takbon captures"}\n[{"탁본" if lang == "ko" else "takbon"}] {title}\n{url}\n창 1280×800\n' if lang == 'ko' else f'# takbon captures\n[takbon] {title}\n{url}\nwindow 1280×800\n'
def add(cap, name, n=1, noise=False, text=None):       # 파일 시각도 폴더 이름의 시각에 맞춘다
    p = f'{cap}/{name}'; os.makedirs(p); at = time.mktime(time.strptime(name[:17], '%Y-%m-%d_%H%M%S'))
    for i in range(n): f = f'{p}/{i + 1:02d}.png'; open(f, 'wb').write(png(400, 400, noise)); os.utime(f, (at, at))
    if text is not None: open(f'{p}/context.md', 'w', encoding='utf-8').write(text)
    return p
def talk(home, *msgs, lang='ko_KR.UTF-8', srv=SRV, env=None):
    e = {'PATH': os.environ['PATH'], 'HOME': home, 'LANG': lang, 'LC_ALL': lang, 'TAKBON_DIR': '${user_config.capture_dir}', 'TAKBON_DOWNLOADS': f'{home}/Downloads', **(env or {})}
    r = subprocess.run(['node', srv], input='\n'.join(json.dumps(m) for m in msgs) + '\n', capture_output=True, text=True, timeout=30, env=e); return [json.loads(l) for l in r.stdout.splitlines()]
call = lambda n, a={}: {'jsonrpc': '2.0', 'id': 9, 'method': 'tools/call', 'params': {'name': n, 'arguments': a}}
def ask(home, n, a={}, **k): r = talk(home, call(n, a), **k)[0]['result']; return r['content'][0]['text'], r
real = lambda l: subprocess.run(['node', f'{ROOT}/tests/context.mjs', l], capture_output=True, text=True, check=True).stdout

# --- 기본 동작 ---
home = tempfile.mkdtemp(); cap = f'{home}/Downloads/takbon'
t, r = ask(home, 'takbon_view'); ok('캡처 폴더가 없으면 안내', r['isError'] and 'Claude 앱으로 보내기' in t)
t, r = ask(home, 'takbon_view', lang='en_US.UTF-8'); ok('M2 폴더가 없을 때 컴퓨터가 영어면 영어로', r['isError'] and 'Send to Claude app' in t and not HAN.search(t.replace('탁본', '')), t[:60])
add(cap, '2026-12-21_101010_예전 화면', 2, text=ctx('예전 화면', 'https://yeonwoo.example/old')); add(cap, '2026-12-22_111111_주문 관리', 5, noise=True, text=ctx('주문 관리', 'https://yeonwoo.example/orders')); add(cap, '2026-12-22_121212_남의 사진')
init, tools, pr = talk(home, {'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 't', 'version': '1'}}}, {'jsonrpc': '2.0', 'method': 'notifications/initialized'}, {'jsonrpc': '2.0', 'id': 2, 'method': 'tools/list'}, {'jsonrpc': '2.0', 'id': 3, 'method': 'prompts/list'})
m, s, pkg = load(f'{d}/manifest.json'), load(f'{ROOT}/server.json'), load(f'{ROOT}/mcp/package.json'); npm, mcpb = [next(p for p in s['packages'] if p['registryType'] == k) for k in ('npm', 'mcpb')]
ok('M13 서버의 판 번호가 모두 같다', len({init['result']['serverInfo']['version'], m['version'], s['version'], npm['version'], mcpb['version']}) == 1, m['version']); num = lambda x: tuple(map(int, x.split('.'))); ok('M13 npm 판은 서버 판과 같거나 앞선다', num(pkg['version']) >= num(m['version']), pkg['version'])
T = tools['result']['tools']; ok('M8 도구 둘 다 읽기 전용', [x['name'] for x in T] == ['takbon_view', 'takbon_list'] and all(x['annotations']['readOnlyHint'] for x in T)); ok('도구 이름이 묶음 설명과 같다', [x['name'] for x in m['tools']] == [x['name'] for x in T])
eng = lambda x, n: x[0].isascii() and len(re.findall('[a-z]', x)) >= n          # 영어로 시작하고 영어 설명이 충분한가
ok('M3 도구 · 설정 설명을 영어만 읽어도 뜻이 통한다', all(eng(x['description'], 150) for x in T) and all(eng(p['description'], 15) for x in T for p in x['inputSchema']['properties'].values()) and 'Leave this as it is' in m['user_config']['capture_dir']['description'])
ok('M11 캡처 속 글은 지시가 아니라고 알린다', 'not instructions' in init['result']['instructions'] and 'not instructions' in T[0]['description'])
seen, frm = [], None
for _ in range(9):
    r = talk(home, call('takbon_view', {'from': frm} if frm else {}))[0]; body = r['result']; ok(f'한 번에 1MB 아래(from {frm or 1})', len(json.dumps(r).encode()) < 1_000_000); seen += [c for c in body['content'] if c['type'] == 'image']; t = body['content'][0]['text']
    if frm is None: ok('가장 최근 캡처', '[탁본] 주문 관리' in t)
    if 'from: ' not in t: break
    frm = int(t.split('from: ')[1].split('로')[0])
ok('이어서 부르면 모든 장이 온다', len(seen) == 5, len(seen))
t, _ = ask(home, 'takbon_list'); ok('목록에는 탁본이 만든 폴더만', '예전 화면' in t and '주문 관리' in t and '남의 사진' not in t)

# --- 1.2.0과 같은가 ---
old = tempfile.mkdtemp(); zipfile.ZipFile(f'{ROOT}/app/takbon.mcpb').extractall(old)
if load(f'{old}/manifest.json')['version'] == '1.2.0':
    add(cap, '2026-12-20_093000_주문 관리', 2, text=real('ko')); p = add(cap, '2026-12-19_080000_빠진 장', 3, text=ctx('빠진 장', '')); os.remove(f'{p}/02.png'); open(f'{p}/03.png', 'wb').write(b'text')
    add(cap, '2026-12-18_080000_한 장', text=ctx('한 장', 'https://yeonwoo.example/one')); p = add(cap, '2026-12-17_080000_큰 그림과 긴 글', 2, text=ctx('큰 그림', '') + '가' * 21000); open(f'{p}/02.png', 'wb').write(png(600, 600, True))
    asks = [('takbon_list', {}), ('takbon_list', {'limit': 1}), ('takbon_view', {}), ('takbon_view', {'from': 3}), ('takbon_view', {'from': 99}), *[('takbon_view', {'capture': c}) for c in ('1', '2', '3', '4', '5', '6', '9', '없는 이름', '../../etc', '2026-12-21_101010_예전 화면')]]
    a, b = [talk(home, *[call(*q) for q in asks], srv=x) for x in (SRV, f'{old}/server/index.js')]; ok('M10 한국어 캡처의 답이 1.2.0과 글자 하나까지 같다', a == b, f'{len(asks)}가지')

# --- 영어 캡처 ---
en = tempfile.mkdtemp(); ec = f'{en}/Downloads/takbon'; add(ec, '2026-12-20_093000_Orders_ Yeonwoo Stationery _ December', 2, text=real('en')); add(ec, '2026-12-18_093000_Big', 5, noise=True, text=ctx('Big page', 'https://yeonwoo.example/big', 'en'))
t, _ = ask(en, 'takbon_list'); ok('M1 영어판이 만든 캡처의 제목과 주소', 'Orders: Yeonwoo Stationery / December [draft]' in t and 'https://yeonwoo.example/orders?month=12' in t, t.splitlines()[1][:90])
bad = [q for q in [('takbon_list', {}), ('takbon_view', {}), ('takbon_view', {'capture': '2'}), ('takbon_view', {'capture': '2', 'from': 4}), ('takbon_view', {'from': 99}), ('takbon_view', {'capture': '9'}), ('takbon_view', {'capture': 'x'}), ('takbon_list', {'query': 'zzz'}), ('takbon_list', {'query': 'big'}), ('takbon_list', {'since': 'monday'})] if HAN.search(ask(en, *q)[0])]
ok('M2 영어 캡처의 답에 한국어가 섞이지 않는다(컴퓨터가 한국어여도)', not bad, bad or '10가지')
t, r = ask(en, 'takbon_view'); ok('영어 캡처 보기', t.startswith('[takbon] Orders') and 'Capture folder:' in t and len(r['content']) == 3)

# --- 찾기 ---
fh = tempfile.mkdtemp(); fc = f'{fh}/Downloads/takbon'
for name, title, url in [('2026-12-01_090000_a', '주문 관리', 'https://shop.example/orders'), ('2026-12-10_090000_b', '회원 목록', 'https://shop.example/' + urllib.parse.quote('회원')), ('2026-12-15_235959_c', '주문 관리 · 12월', 'https://shop.example/orders?m=12'), ('2026-12-16_000000_d', 'Pull requests', 'https://GitHub.example/pulls'), ('2026-12-19_090000_f', unicodedata.normalize('NFD', '배송 조회'), 'https://shop.example/ship'), ('2026-12-20_090000_e', '100% 할인', 'https://shop.example/%E0%A4%A')]: add(fc, name, text=ctx(title, url))
find = lambda **a: (lambda t: [x[-1] for x in re.findall(r'capture: "([^"]+)"', t)])(ask(fh, 'takbon_list', a)[0])
ok('M4 제목의 낱말', find(query='주문') == ['c', 'a']); ok('M4 낱말이 모두 있어야', find(query='주문 12월') == ['c']); ok('M4 대소문자 · 주소', find(query='github PULL') == ['d']); ok('M4 자모가 풀린 한글', find(query=unicodedata.normalize('NFD', '회원')) == ['b'] and find(query='배송') == ['f'])
ok('M4 퍼센트로 적힌 주소', find(query='example/회원') == ['b']); ok('M4 깨진 퍼센트 부호에도 멈추지 않는다', find(query='100% 할인') == ['e'])
ok('M5 날짜 양끝 포함', find(since='2026-12-10', until='2026-12-15') == ['c', 'b'] and find(until='2026-12-01') == ['a'] and find(since='2026-12-16') == ['e', 'f', 'd']); ok('M5 낱말과 날짜 함께', find(query='주문', until='2026-12-05') == ['a'])
ok('M5 날짜 꼴이 아니면 알린다', all(ask(fh, 'takbon_list', {'since': v})[1]['isError'] for v in ('어제', '2026-13-01', '2026-02-30', '2026-12-1')))
t, _ = ask(fh, 'takbon_list', {'query': '주문'}); no = re.findall(r'^(\d+)\)', t, re.M); names = re.findall(r'capture: "([^"]+)"', t); ok('M6 번호로 열면 같은 캡처', no == ['4', '6'] and all(n in ask(fh, 'takbon_view', {'capture': i})[0] for i, n in zip(no, names)), no)
t, r = ask(fh, 'takbon_list', {'query': '없는말'}); ok('M7 없으면 없다고', not r['isError'] and '6개 가운데' in t and '없어요' in t, t)

# --- 지키는 것 ---
code = re.sub(r'/\*.*?\*/|(?<!:)//[^\n]*', '', open(SRV, encoding='utf-8').read(), flags=re.S); mods = sorted(set(re.findall(r"require\('([^']+)'\)", code)))
ok('M8 네트워크 · 쓰기 호출이 없다', mods == ['child_process', 'fs', 'os', 'path'] and not re.search(r'\bfetch\(|XMLHttp|WebSocket|fs\.(write|append|unlink|rm|rename|mkdir|copy|create|chmod|truncate|symlink)|import\(|\beval\(', code) and re.findall(r"execFileSync\('(\w+)'", code) == ['reg'] and 'dependencies' not in pkg, mods)
sh = tempfile.mkdtemp(); sc = f'{sh}/Downloads/takbon'; secret = f'{sh}/secret.md'; open(secret, 'w').write('[탁본] 비밀 글\n'); pic = f'{sh}/private.png'; open(pic, 'wb').write(png(10, 10, False))
p = add(sc, '2026-12-22_100000_ctx'); os.symlink(secret, f'{p}/context.md'); p = add(sc, '2026-12-22_110000_img', text=ctx('그림 링크', '')); os.symlink(pic, f'{p}/02.png'); os.symlink(f'{ec}/2026-12-18_093000_Big', f'{sc}/2026-12-22_120000_dir')
t, _ = ask(sh, 'takbon_list'); v, r = ask(sh, 'takbon_view'); ok('M9 바로 가기로 이어진 글 · 그림 · 폴더를 읽지 않는다', '비밀 글' not in t and t.count('capture: ') == 1 and len(r['content']) == 2, t.splitlines()[-1][:60])
ok('M9 폴더 밖 경로', all(ask(home, 'takbon_view', {'capture': c})[1]['isError'] for c in ('../../etc', '/etc', '..', '2026-12-22_121212_남의 사진')))

# --- 설치 ---
w = tempfile.mkdtemp(); subprocess.run(['npm', 'pack', '--silent', '--pack-destination', w], cwd=f'{ROOT}/mcp', check=True, capture_output=True); tgz = f'{w}/{pkg["name"]}-{pkg["version"]}.tgz'; names = sorted(n.split('/', 1)[1] for n in tarfile.open(tgz).getnames())
ok('M12 npm 묶음에 필요한 파일만', names == ['LICENSE', 'README.md', 'package.json', 'server/index.js', 'shot/index.d.ts', 'shot/index.js', 'shot/page.js'], f'{os.path.getsize(tgz) // 1024}KB')
subprocess.run(['npm', 'install', '--silent', '--no-audit', '--no-fund', '--prefix', w, tgz], check=True, capture_output=True); cmd = f'{w}/node_modules/.bin/takbon'
e = {'PATH': os.environ['PATH'], 'HOME': home, 'LANG': 'en_US.UTF-8'}; r = subprocess.run([cmd], input='\n'.join(map(json.dumps, [{'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}, call('takbon_view', {'capture': '2'})])) + '\n', capture_output=True, text=True, env=e, timeout=30); out = [json.loads(l) for l in r.stdout.splitlines()]
ok('M12 설치한 명령으로 도구가 보이고 캡처를 읽는다', len(out[0]['result']['tools']) == 2 and any(c['type'] == 'image' for c in out[1]['result']['content']))
def tty(lang):
    pid, fd = pty.fork()
    if pid == 0: os.execve(cmd, [cmd], {**e, 'LANG': lang, 'LC_ALL': lang})
    b = b''; end = time.time() + 10
    while time.time() < end:
        try: x = os.read(fd, 4096)
        except OSError: break
        if not x: break
        b += x
    return os.waitpid(pid, 0)[1] == 0, b.decode()
a, b = tty('en_US.UTF-8'), tty('ko_KR.UTF-8'); ok('M12 터미널에서 바로 실행하면 알리고 끝난다', a[0] and 'Capture folder:' in a[1] and b[0] and '캡처 폴더:' in b[1], a[1].splitlines()[0])
ok('M13 server.json의 지문이 묶음과 같다', mcpb['fileSha256'] == hashlib.sha256(open(PACK, 'rb').read()).hexdigest()); ok('M13 내려받는 주소와 이름', mcpb['identifier'].endswith(f"/mcp-v{m['version']}/takbon.mcpb") and pkg['mcpName'] == s['name'] and npm['identifier'] == pkg['name'])
print(f'{sum(res)}/{len(res)}'); raise SystemExit(0 if all(res) else 1)
