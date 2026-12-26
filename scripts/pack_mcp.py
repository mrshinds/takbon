"""Claude 앱 확장 묶기: mcp/ → dist/takbon.mcpb, 그리고 MCP 레지스트리 등록 파일 server.json의 판 · 주소 · 지문을 맞춘다.
압축하지 않고 담아, 같은 내용이면 어느 컴퓨터에서 묶어도 지문(SHA-256)이 같다. 크롬 확장 속 app/takbon.mcpb는 확장의 새 판을 낼 때만 --ext로 함께 바꾼다.
사용: python3 scripts/pack_mcp.py [--ext]"""
import json, os, sys, shutil, zipfile, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); os.makedirs('dist', exist_ok=True); OUT = 'dist/takbon.mcpb'
load = lambda f: json.load(open(f, encoding='utf-8'))
m, pkg = load('mcp/manifest.json'), load('mcp/package.json'); v = m['version']
# npm 패키지에는 서버 말고 「찾아서 가리고 찍기」도 들어 있어, npm 판이 서버 판보다 앞설 수 있다. 레지스트리에는 서버가 바뀐 판만 적는다
num = lambda x: tuple(map(int, x.split('.')))
if not (num(v) <= num(pkg['version']) and f"const VERSION = '{v}';" in open('mcp/server/index.js', encoding='utf-8').read()): sys.exit('판 번호가 맞지 않습니다: mcp/manifest.json · mcp/package.json · mcp/server/index.js')
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_STORED) as z:
    for f in ('manifest.json', 'icon.png', 'server/index.js'):
        i = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_STORED; i.external_attr = 0o644 << 16; z.writestr(i, open(f'mcp/{f}', 'rb').read().replace(b'\r\n', b'\n') if not f.endswith('.png') else open(f'mcp/{f}', 'rb').read())
sha = hashlib.sha256(open(OUT, 'rb').read()).hexdigest()
s = {'$schema': 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json', 'name': pkg['mcpName'], 'title': 'takbon (탁본)',
     'description': 'Read web page captures you checked and exported with the takbon Chrome extension. Local only.', 'version': v,
     'repository': {'url': 'https://github.com/mrshinds/takbon', 'source': 'github', 'subfolder': 'mcp'}, 'websiteUrl': 'https://mrshinds.github.io/takbon/',
     'icons': [{'src': 'https://mrshinds.github.io/takbon/assets/icon.png', 'mimeType': 'image/png', 'sizes': ['128x128']}],
     'packages': [
         {'registryType': 'npm', 'registryBaseUrl': 'https://registry.npmjs.org', 'identifier': pkg['name'], 'version': v, 'transport': {'type': 'stdio'},
          'environmentVariables': [{'name': 'TAKBON_DIR', 'description': 'Folder where takbon saves captures. Found automatically if not set.', 'isRequired': False, 'isSecret': False}]},
         {'registryType': 'mcpb', 'identifier': f'https://github.com/mrshinds/takbon/releases/download/mcp-v{v}/takbon.mcpb', 'version': v, 'fileSha256': sha, 'transport': {'type': 'stdio'}}]}
assert len(s['description']) <= 100, len(s['description'])
open('server.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(s, ensure_ascii=False, indent=2) + '\n'); print(v, sha, OUT)
if '--ext' in sys.argv: shutil.copyfile(OUT, 'app/takbon.mcpb'); print('app/takbon.mcpb도 바꿨습니다')
