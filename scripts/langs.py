"""언어 목록 만들기: lang/<코드>.js와 _locales/<코드>가 짝이 맞는지 보고 lang/index.js를 쓴다. 사용: python3 scripts/langs.py
새 언어를 더할 때: ① lang/en.js를 lang/<코드>.js로 복사해 옮긴다(첫 줄의 .en도 코드로) ② _locales/<코드>/messages.json을 만든다 ③ 이 스크립트와 tests/lang.mjs를 돌린다"""
import glob, json, os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
have = sorted(os.path.basename(f)[:-3] for f in glob.glob('lang/*.js') if os.path.basename(f) not in ('index.js', 'pick.js'))
name = lambda c: json.load(open(f'_locales/{c.replace("-", "_")}/messages.json', encoding='utf-8'))['langName']['message']
loc = sorted(os.path.basename(d).replace('_', '-') for d in glob.glob('_locales/*'))
if sorted(have + ['ko']) != loc: sys.exit(f'lang과 _locales의 언어가 다릅니다: {have} / {loc}')
for c in have:
    if not re.search(r"TAKBON_TEXT \|\|= \{\}\)(?:\.%s|\['%s'\]) = " % (c, c), open(f'lang/{c}.js', encoding='utf-8').read()): sys.exit(f'lang/{c}.js 첫 줄의 언어 코드가 다릅니다')
order = ['ko', 'en'] + [c for c in have if c != 'en']
out = '/* scripts/langs.py가 만든 파일이다. 직접 고치지 않는다 */\n' + ''.join(f"import './{c}.js';\n" for c in order[1:]) + 'export const LANGS = ' + json.dumps({c: name(c) for c in order}, ensure_ascii=False) + ';\n'
open('lang/index.js', 'w', encoding='utf-8').write(out); print('언어', len(order), '개:', ', '.join(order))
