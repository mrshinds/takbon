/* 화면 말 — 한국어가 원문이고, 한국어 크롬이 아니면 strings.js의 영어를 쓴다.
 * t('{n}장으로 나눠 보내요', { n }) 처럼 {이름}에 값을 넣는다.
 * HTML은 data-t(글자) · data-t-title · data-t-label · data-t-tip · data-t-ph(placeholder) 속성의 원문을 바꾼다. */
import './strings.js';

const EN = globalThis.TAKBON_EN || {};
const ui = (globalThis.chrome && chrome.i18n && chrome.i18n.getUILanguage ? chrome.i18n.getUILanguage() : navigator.language) || 'en';
const auto = () => (/^ko\b/i.test(ui) ? 'ko' : 'en');
export let lang = auto();
/** 설정의 화면 언어(auto · ko · en)를 읽어 맞춘다. 서비스 워커는 최상위 await을 쓸 수 없어 따로 부른다 */
export async function loadLang() {
  let pick = 'auto';
  try { pick = (await chrome.storage.sync.get('lang')).lang || 'auto'; } catch { }
  lang = pick === 'ko' || pick === 'en' ? pick : auto();
  return lang;
}

export function t(ko, vars) {
  let s = lang === 'en' && EN[ko] != null ? EN[ko] : ko;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
}
const ATTR = { 'data-t-title': 'title', 'data-t-label': 'aria-label', 'data-t-tip': 'data-tip', 'data-t-ph': 'placeholder' };
export function applyDom(root = document) {
  document.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-t]')) {
    const k = el.dataset.t || el.innerHTML.trim();
    el.dataset.t = k;
    if (/<[a-z]/i.test(k)) el.innerHTML = t(k); else el.textContent = t(k);
  }
  for (const [a, to] of Object.entries(ATTR))
    for (const el of root.querySelectorAll(`[${a}]`)) el.setAttribute(to, t(el.getAttribute(a)));
}
/** 숫자 · 시각 */
export const fmt = n => Math.round(n).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
