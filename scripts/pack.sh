#!/bin/sh
# 스토어에 올릴 zip 만들기: dist/takbon-<판>.zip
# - 저장소에 커밋된 파일만 담는다(시험 · 문서 · 스크립트는 뺀다)
# - manifest.json의 key를 지운다(스토어는 key가 든 매니페스트를 받지 않는다)
set -e
cd "$(dirname "$0")/.."
python3 - <<'PY'
import json, os, re, subprocess, sys, zipfile
run = lambda *a: subprocess.check_output(a, text=True)
if run('git', 'status', '--porcelain', '--untracked-files=no').strip(): sys.exit('커밋하지 않은 변경이 있습니다. 커밋한 뒤 다시 실행하세요.')
skip = re.compile(r'^(docs|tests|scripts|mcp)/|^server\.json$|^\.git|^CHANGELOG\.md$')
files = [f for f in run('git', '-c', 'core.quotepath=off', 'ls-files').splitlines() if not skip.match(f)]
mf = json.load(open('manifest.json', encoding='utf-8')); mf.pop('key', None)
out = f"dist/takbon-{mf['version']}.zip"
os.makedirs('dist', exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in files:
        data = (json.dumps(mf, ensure_ascii=False, indent=2) + '\n').encode() if f == 'manifest.json' else open(f, 'rb').read()
        i = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16; z.writestr(i, data)
names = set(zipfile.ZipFile(out).namelist())
# 묶음 점검: 부르는 파일이 모두 들어 있는가 · 개인 경로가 없는가
need = {'pii.js', 'lang/pick.js', 'lang/index.js', 'lang/en.js', 'content.js', 'background.js', 'LICENSE', '_locales/ko/messages.json', '_locales/en/messages.json'}
for f in files:
    if f.endswith(('.js', '.html')):
        s = open(f, encoding='utf-8').read()
        need |= {os.path.normpath(os.path.join(os.path.dirname(f), m)) for m in re.findall(r"from '\./([\w./-]+)'|import '\./([\w./-]+)'|src=\"([\w./-]+\.js)\"|href=\"([\w./-]+\.(?:css|html))\"", s) for m in m if m}
        if re.search(r'[A-Z]:\\+Users\\+\w', s): sys.exit(f'개인 경로가 있습니다: {f}')
miss = need - names
if miss: sys.exit(f'빠진 파일: {miss}')
print(out, len(names), '개', os.path.getsize(out) // 1024, 'KB')
PY
