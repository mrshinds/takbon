/* 화면 말 시험: 언어마다 빠진 문장 · 남는 문장 · {값} 자리가 다른 문장 찾기. 사용: node tests/lang.mjs */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); process.chdir(ROOT);
await import('../lang/pick.js'); const { LANGS } = await import('../lang/index.js');
let bad = 0; const fail = m => { bad++; console.log('실패 ' + m); };
const files = fs.readdirSync('.').filter(f => /\.(js|html)$/.test(f)), used = new Set();
const un = s => s.replace(/\\(.)/g, (m, c) => c === 'n' ? '\n' : c);
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  if (f.endsWith('.js')) for (const m of s.matchAll(/(?<![\w$.])[tT]\((?:[^()'`]*\? ?)?'((?:[^'\\]|\\.)*)'(?: : '((?:[^'\\]|\\.)*)')?/g)) for (const k of [m[1], m[2]]) if (k && /[가-힣]/.test(k)) used.add(un(k));
  if (f.endsWith('.html')) {
    for (const m of s.matchAll(/<(\w+)[^>]*\sdata-t(?=[\s>])[^>]*>([\s\S]*?)<\/\1>/g)) if (/[가-힣]/.test(m[2])) used.add(m[2].trim());
    for (const m of s.matchAll(/\sdata-t-\w+="([^"]+)"/g)) if (/[가-힣]/.test(m[1])) used.add(m[1]);
  }
}
const slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
const EN = TAKBON_TEXT.en;
for (const k of used) if (EN[k] == null) fail(`영어에 없는 문장: ${k}`);
for (const [c, X] of Object.entries(TAKBON_TEXT)) {
  if (!LANGS[c]) fail(`lang/index.js에 없는 언어: ${c}`);
  for (const k of Object.keys(X)) if (k.endsWith('#1') && (X[k.slice(0, -2)] == null || slots(X[k]) !== slots(k))) fail(`${c}: 하나일 때 문장의 짝이 없음 ${k}`);
  for (const k of Object.keys(EN)) if (k.endsWith('#1')) continue; else if (X[k] == null) fail(`${c}: 빠진 문장 ${k}`); else if (slots(k) !== slots(X[k])) fail(`${c}: 값 자리가 다름 ${k}`);
  for (const k of Object.keys(X)) if (!k.endsWith('#1') && EN[k] == null) fail(`${c}: 남는 문장 ${k}`);
}
/* 고르는 규칙과 되돌아가는 길: 있지도 않은 언어를 잠깐 넣어 본다 */
TAKBON_TEXT.ja = { '설정': '設定' }; TAKBON_TEXT['zh-TW'] = {};
const P = [['auto', 'ko-KR', 'ko'], ['auto', 'en-GB', 'en'], ['auto', 'fr', 'en'], ['auto', 'ja', 'ja'], ['auto', 'zh_TW', 'zh-TW'], ['ko', 'en-US', 'ko'], ['en', 'ko', 'en'], ['ja', 'ko', 'ja'], ['xx', 'ko', 'ko'], [undefined, 'en', 'en']];
for (const [w, ui, r] of P) if (TAKBON_PICK(w, ui) !== r) fail(`고르기 ${w} · ${ui} → ${TAKBON_PICK(w, ui)}`);
if (TAKBON_SAY('ja', '설정') !== '設定' || TAKBON_SAY('ja', '저장') !== EN['저장'] || TAKBON_SAY('ko', '{n}곳', { n: 3 }) !== '3곳') fail('빠진 문장은 영어로');
if (TAKBON_SAY('en', '{n}장', { n: 1 }) !== '1 image' || TAKBON_SAY('en', '{n}장', { n: 2 }) !== '2 images' || TAKBON_SAY('ja', '{n}장', { n: 1 }) !== '1 image' || TAKBON_SAY('ko', '{n}장', { n: 1 }) !== '1장') fail('하나일 때');
console.log(bad ? `${bad}건 실패` : `문장 ${Object.keys(EN).length}개 · 화면에서 찾은 문장 ${used.size}개 · 언어 ${Object.keys(LANGS).length}개 통과`); process.exit(bad ? 1 : 0);
