/* 화면 언어 고르기 — 확장 화면(i18n.js)과 캡처하는 페이지(content.js)가 함께 쓴다.
 * 원문은 한국어다. 다른 언어는 lang/<코드>.js가 TAKBON_TEXT에 담고, 빠진 문장은 영어로 나온다 */
globalThis.TAKBON_TEXT ||= {};
/** want = 설정값(auto 또는 언어 코드), ui = 크롬 언어. 가진 언어 가운데 하나를 준다 */
globalThis.TAKBON_PICK = (want, ui) => {
  const have = ['ko', ...Object.keys(globalThis.TAKBON_TEXT)], fold = s => String(s || '').replace('_', '-').toLowerCase();
  for (const w of want && want !== 'auto' ? [want, ui] : [ui]) {
    const x = fold(w), base = x.split('-')[0];
    const hit = have.find(h => fold(h) === x) || have.find(h => fold(h) === base) || have.find(h => fold(h).split('-')[0] === base);
    if (hit) return hit;
  }
  return 'en';
};
globalThis.TAKBON_SAY = (lang, ko, vars) => {
  const X = globalThis.TAKBON_TEXT; if (lang !== 'ko' && vars && +vars.n === 1) { const L = X[lang] || {}, one = L[ko + '#1'] || (L[ko] == null && X.en && X.en[ko + '#1']); if (one) ko += '#1'; }   // 하나일 때 모양이 다른 말은 「문장#1」에 따로 적는다
  let s = lang === 'ko' ? ko : X[lang] && X[lang][ko] != null ? X[lang][ko] : X.en && X.en[ko] != null ? X.en[ko] : ko;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
};
