/* 의견 쓰기. 탁본에는 서버가 없으므로 사용자가 스토어나 GitHub에 직접 올린다.
 * 함께 넣는 것은 화면에 보이는 한 줄뿐이다: 무엇 · 종류 · 탁본 판 · 크롬 판 · 화면 언어. 캡처나 찾은 글자는 이 화면이 알지 못한다 */
import { getSettings } from './settings.js';
import { STORE, REPO } from './links.js';
import { t, loadLang, applyDom, lang, LANGS } from './i18n.js';
import './pii.js';
await loadLang(); applyDom(); document.title = t('의견 보내기') + ' — ' + t('탁본');
const $ = q => document.querySelector(q), PII = globalThis.TAKBON_PII;
PII.setWords((await getSettings()).piiWords);

const WHAT = {
  wrong: [t('잘못 찾았어요'), t('어떤 글자를 개인정보로 잘못 봤나요?'), t('예: 부품 번호 0000-0000-0000을 계좌번호로 봤어요')],
  missed: [t('놓쳤어요'), t('어떤 모양을 놓쳤나요?'), t('예: 00-000-0000처럼 두 자리로 시작하는 번호')],
  trouble: [t('불편해요'), t('어떤 점이 불편했나요?'), t('예: 긴 표를 캡처하면 마지막 줄이 빠져요')],
  wish: [t('바라는 점'), t('어떤 기능이 있으면 좋을까요?'), t('예: 캡처에 날짜 도장을 찍고 싶어요')]
};
const KINDS = [t('전화번호'), t('이름'), t('주소지'), t('이메일'), t('주민등록번호'), t('카드번호'), t('계좌번호'), t('여권번호'), t('IP 주소'), t('키 · 토큰'), t('내 단어'), t('그 밖의 것')];
$('#kind').append(...KINDS.map(k => new Option(k, k)));
let what = new URLSearchParams(location.search).get('what'); if (!Object.hasOwn(WHAT, what || '')) what = 'trouble';

const chromeVer = (navigator.userAgent.match(/Chrom(?:e|ium)\/(\d+)/) || [])[1] || '?';
const head = () => [WHAT[what][0], what === 'wrong' || what === 'missed' ? $('#kind').value : ''].filter(Boolean).join(' · ');
const meta = () => `${head()} · ${t('탁본 {v}', { v: chrome.runtime.getManifest().version })} · ${t('크롬 {v}', { v: chromeVer })} · ${t('화면 언어 {l}', { l: LANGS[lang] })}`;
function draw() {
  $('#what').replaceChildren(...Object.entries(WHAT).map(([k, [name]]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = k; b.textContent = name; b.className = k === what ? 'on' : ''; b.setAttribute('aria-pressed', String(k === what)); b.onclick = () => { what = k; draw(); $(`#what [data-v=${k}]`).focus(); }; return b; }));
  $('#kindBox').hidden = what !== 'wrong' && what !== 'missed';
  $('#ask').textContent = WHAT[what][1]; $('#msg').placeholder = WHAT[what][2]; $('#meta').textContent = meta();
}
$('#kind').onchange = draw; draw();
$('#msg').oninput = () => { $('#msgWarn').textContent = ''; };

/** 모양은 남기고 글자만 지운다: 숫자는 0, 글자는 ○ */
function blot(s) {
  let out = '', at = 0, n = 0;
  for (const [, a, b] of PII.find(s).sort((x, y) => x[1] - y[1])) { const v = s.slice(a, b), w = v.replace(/\d/g, '0').replace(/\p{L}/gu, '○'); if (v !== w) n++; out += s.slice(at, a) + w; at = b; }
  return { text: out + s.slice(at), n };
}
/** 보낼 글. 비었거나 방금 가린 것이 있으면 멈추고 다시 보게 한다 */
function ready() {
  const box = $('#msg'), r = blot(box.value.trim());
  if (!r.text) { $('#msgWarn').textContent = t('내용을 적어 주세요.'); box.focus(); return null; }
  if (r.n) { box.value = r.text; $('#msgWarn').textContent = t('개인정보로 보이는 글자 {n}곳을 가렸어요. 확인한 뒤 다시 눌러 주세요.', { n: r.n }); box.focus(); return null; }
  return r.text;
}
const flash = (b, m) => { const old = b.textContent; b.textContent = m; setTimeout(() => { b.textContent = old; }, 1600); };
$('#toStore').onclick = async e => {
  const s = ready(); if (!s) return;
  try { await navigator.clipboard.writeText(`${s}\n\n${meta()}`); } catch { $('#msgWarn').textContent = t('복사하지 못했어요. 이 창을 한 번 누른 뒤 다시 해 보세요'); return; }
  flash(e.target, t('복사했어요')); chrome.tabs.create({ url: STORE + '/support' });
};
$('#toGit').onclick = () => {
  const s = ready(); if (!s) return;
  chrome.tabs.create({ url: `${REPO}/issues/new?${new URLSearchParams({ title: head(), body: `${s}\n\n---\n${meta()}` })}` });
};
