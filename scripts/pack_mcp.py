"""Claude 앱 확장 묶기: mcp/ → app/takbon.mcpb, 그리고 MCP 레지스트리 등록 파일 server.json의 판 · 주소 · 지문을 맞춘다.
같은 내용이면 언제 묶어도 지문(SHA-256)이 같다. 사용: python3 scripts/pack_mcp.py"""
import json, os, zipfile, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
with zipfile.ZipFile('app/takbon.mcpb', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in ('manifest.json', 'icon.png', 'server/index.js'):
        i = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16; z.writestr(i, open(f'mcp/{f}', 'rb').read().replace(b'\r\n', b'\n') if not f.endswith('.png') else open(f'mcp/{f}', 'rb').read())
sha = hashlib.sha256(open('app/takbon.mcpb', 'rb').read()).hexdigest(); m = json.load(open('mcp/manifest.json', encoding='utf-8')); ext = json.load(open('manifest.json', encoding='utf-8'))['version']
s = {'$schema': 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json', 'name': 'io.github.mrshinds/takbon', 'title': 'takbon (탁본)',
     'description': 'Read web page captures you checked and exported with the takbon Chrome extension. Local only.', 'version': m['version'],
     'repository': {'url': 'https://github.com/mrshinds/takbon', 'source': 'github'}, 'websiteUrl': 'https://mrshinds.github.io/takbon/',
     'icons': [{'src': 'https://mrshinds.github.io/takbon/assets/icon.png', 'mimeType': 'image/png', 'sizes': ['128x128']}],
     'packages': [{'registryType': 'mcpb', 'identifier': f'https://github.com/mrshinds/takbon/releases/download/v{ext}/takbon.mcpb', 'version': m['version'], 'fileSha256': sha, 'transport': {'type': 'stdio'}}]}
assert len(s['description']) <= 100, len(s['description'])
open('server.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(s, ensure_ascii=False, indent=2) + '\n'); print(m['version'], sha)
