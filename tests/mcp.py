"""Claude 앱 확장(app/takbon.mcpb) 시험: 묶음을 풀어 실제로 주고받는다. 사용: python3 tests/mcp.py"""
import json, os, subprocess, tempfile, zipfile, struct, zlib, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d = tempfile.mkdtemp(); zipfile.ZipFile(f'{ROOT}/app/takbon.mcpb').extractall(d); res = []
def ok(n, c, i=''): res.append(bool(c)); print(('통과 ' if c else '실패 ') + n + (f' — {i}' if i != '' else ''))
def png(w, h, noise): raw = b''.join(b'\0' + (os.urandom(w * 3) if noise else b'\xff' * w * 3) for _ in range(h)); c = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b)); return b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw)) + c(b'IEND', b'')
home = tempfile.mkdtemp(); cap = f'{home}/Downloads/takbon'
def add(name, n, noise=False, ctx=True):
    p = f'{cap}/{name}'; os.makedirs(p)
    for i in range(n): open(f'{p}/{i + 1:02d}.png', 'wb').write(png(400, 400, noise))
    if ctx: open(f'{p}/context.md', 'w', encoding='utf-8').write(f'# 탁본 캡처\n\n[탁본] {name[18:]}\nhttps://yeonwoo.example/orders\n창 1280×800\n')
def talk(*msgs, env=None):
    e = {'PATH': os.environ['PATH'], 'HOME': home, 'TAKBON_DIR': '${user_config.capture_dir}', 'TAKBON_DOWNLOADS': f'{home}/Downloads'}
    r = subprocess.run(['node', f'{d}/server/index.js'], input='\n'.join(json.dumps(m) for m in msgs) + '\n', capture_output=True, text=True, timeout=30, env=e); return [json.loads(l) for l in r.stdout.splitlines()]
call = lambda n, a={}: {'jsonrpc': '2.0', 'id': 9, 'method': 'tools/call', 'params': {'name': n, 'arguments': a}}
r = talk(call('takbon_view'))[0]['result']; ok('캡처 폴더가 없으면 안내', r['isError'] and 'Claude 앱으로 보내기' in r['content'][0]['text'])
add('2026-12-21_101010_예전 화면', 2); os.utime(f'{cap}/2026-12-21_101010_예전 화면/01.png', (1, 1)); add('2026-12-22_111111_주문 관리', 5, noise=True); add('2026-12-22_121212_남의 사진', 1, ctx=False)
init, tools = talk({'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 't', 'version': '1'}}}, {'jsonrpc': '2.0', 'method': 'notifications/initialized'}, {'jsonrpc': '2.0', 'id': 2, 'method': 'tools/list'})
m = json.load(open(f'{d}/manifest.json', encoding='utf-8')); ok('판 번호가 같다(묶음 · 서버 · server.json)', init['result']['serverInfo']['version'] == m['version'] == json.load(open(f'{ROOT}/server.json'))['version'], m['version'])
T = tools['result']['tools']; ok('도구 둘 다 읽기 전용', [t['name'] for t in T] == ['takbon_view', 'takbon_list'] and all(t['annotations']['readOnlyHint'] for t in T)); ok('도구 이름이 묶음 설명과 같다', [t['name'] for t in m['tools']] == [t['name'] for t in T])
seen, frm = [], None
for _ in range(9):
    r = talk(call('takbon_view', {'from': frm} if frm else {}))[0]; body = r['result']; ok(f'한 번에 1MB 아래(from {frm or 1})', len(json.dumps(r).encode()) < 1_000_000); seen += [c for c in body['content'] if c['type'] == 'image']; t = body['content'][0]['text']
    if 'from: ' not in t: break
    frm = int(t.split('from: ')[1].split('로')[0])
ok('이어서 부르면 모든 장이 온다', len(seen) == 5, len(seen)); ok('가장 최근 캡처', '주문 관리' in t or len(seen) == 5)
t = talk(call('takbon_list'))[0]['result']['content'][0]['text']; ok('목록에는 탁본이 만든 폴더만', '예전 화면' in t and '주문 관리' in t and '남의 사진' not in t)
r = talk(call('takbon_view', {'capture': '../../etc'}))[0]['result']; ok('폴더 밖은 볼 수 없다', r['isError'])
s = json.load(open(f'{ROOT}/server.json')); ok('server.json의 지문이 묶음과 같다', s['packages'][0]['fileSha256'] == hashlib.sha256(open(f'{ROOT}/app/takbon.mcpb', 'rb').read()).hexdigest()); ok('확장 판과 내려받는 주소가 맞다', f"/v{json.load(open(f'{ROOT}/manifest.json'))['version']}/" in s['packages'][0]['identifier'])
print(f'{sum(res)}/{len(res)}'); raise SystemExit(0 if all(res) else 1)
