import { DEFAULTS, getSettings, setSettings } from './settings.js';
import { ownDownload, inboxNow, joinPath, sepOf, CAP_SPLIT, CAP_OLD, DL_SPLIT } from './inbox.js';
import { t, loadLang, applyDom, LANGS } from './i18n.js';
import { STORE } from './links.js';
import './pii.js';
import './label.js';
await loadLang(); applyDom();
document.title = t('설정') + ' — ' + t('탁본');
const f = document.querySelector('#f'), $ = q => document.querySelector(q);
f.elements.lang.append(...Object.entries(LANGS).map(([c, n]) => new Option(n, c)));
const CLAUDE = { origins: ['https://claude.ai/*'] };

async function load() {
  const s = await getSettings();
  if (s.integClaude && !(await chrome.permissions.contains(CLAUDE))) s.integClaude = false;   // 권한을 거둔 뒤면 꺼진 것으로 본다
  for (const el of f.elements) { if (!el.name) continue; if (el.type === 'checkbox') el.checked = !!s[el.name]; else el.value = s[el.name]; }
  kinds(s.piiSkip || []);
  words = s.piiWords; drawWords();
  shows();
}
/* 찾을 항목: 끈 종류만 기억한다(새 종류가 생기면 저절로 켜져 있게) */
const KINDS = { name: '이름', address: '주소지', phone: '전화번호', email: '이메일', rrn: '주민등록번호', birth: '생년월일', card: '카드번호', account: '계좌번호', passport: '여권번호', license: '운전면허번호', ip: 'IP 주소', password: '비밀번호', secret: '키 · 토큰' };
function kinds(skip) {
  $('#kinds').replaceChildren(...Object.keys(KINDS).filter(k => globalThis.TAKBON_PII.TYPES.includes(k)).map(k => {
    const l = document.createElement('label'), c = document.createElement('input'), s = document.createElement('span');
    c.type = 'checkbox'; c.value = k; c.checked = !skip.includes(k); s.textContent = t(KINDS[k]); l.className = 'check'; l.append(c, s); return l;
  }));
}
/* 켜진 연동에 딸린 줄만 보인다 */
function shows() {
  const on = n => { const el = f.elements[n]; return el && (el.type === 'checkbox' ? el.checked : el.value); };
  for (const r of document.querySelectorAll('[data-show]')) {
    const [a, b] = r.dataset.show.split(' ');
    r.hidden = !on(a) || (b === 'app' && on('claudeWhere') !== 'app');
  }
  for (const o of document.querySelectorAll('option[data-integ]')) o.hidden = !on('integClaude');
}
const status = $('#status'), timers = {};
const IDLE = t('바꾸면 바로 저장돼요.');
function saved() { status.textContent = t('저장했어요'); status.classList.add('ok'); clearTimeout(saved.t); saved.t = setTimeout(() => { status.textContent = IDLE; status.classList.remove('ok'); }, 1600); }
function oops(m) { status.textContent = m; status.classList.remove('ok'); }
async function commit(el) {
  let v = el.type === 'checkbox' ? el.checked : el.name === 'keepDays' ? +el.value : el.value;
  if (el.type === 'number') {                  // 비우거나 잘못 넣으면 처음 값, 범위 밖이면 끝값
    const raw = String(el.value).trim(); let n = raw === '' ? NaN : Math.round(Number(raw));
    if (!Number.isFinite(n)) n = DEFAULTS[el.name];
    if (el.min !== '') n = Math.max(+el.min, n); if (el.max !== '') n = Math.min(+el.max, n);
    v = n; el.value = n;
  }
  if (el.name === 'filename' && !String(v).trim()) { v = DEFAULTS.filename; el.value = v; }
  if (el.name === 'integClaude') {             // 켤 때만 claude.ai 권한을 묻는다. 끄면 권한도 돌려준다
    if (v) { let ok = false; try { ok = await chrome.permissions.request(CLAUDE); } catch { } if (!ok) { el.checked = false; shows(); return oops(t('claude.ai 권한을 허락해야 켤 수 있어요.')); } }
    else { try { await chrome.permissions.remove(CLAUDE); } catch { } const a = f.elements.afterCapture; if (a.value === 'ai') { a.value = 'editor'; await setSettings({ afterCapture: 'editor' }); } }
  }
  shows();
  setSettings({ [el.name]: v }).then(() => { saved(); if (el.name === 'lang') location.reload(); if (el.name === 'inboxSplit') where(v ? 'force' : 'read'); }, () => oops(t('저장하지 못했어요. 잠시 뒤 다시 바꿔 보세요.')));
}
f.addEventListener('change', e => {
  const el = e.target;
  if (el.closest('#kinds')) { setSettings({ piiSkip: [...document.querySelectorAll('#kinds input')].filter(c => !c.checked).map(c => c.value) }).then(saved, () => oops(t('저장하지 못했어요. 잠시 뒤 다시 바꿔 보세요.'))); return; }
  if (!el.name) return;
  if (el.type === 'number') { clearTimeout(timers[el.name]); timers[el.name] = setTimeout(() => commit(el), 400); }  // 화살표를 누르고 있어도 한 번만 저장
  else commit(el);
});

/* 내 단어: 이 컴퓨터에만 둔다(chrome.storage.local) */
const WORD_MAX = 100, fold = s => s.normalize('NFC').replace(/\s+/g, '').toLowerCase();
let words = [];
function drawWords() {
  $('#words').replaceChildren(...words.map(w => {
    const li = document.createElement('li'), b = document.createElement('button'); li.textContent = w;
    b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', t('{w} 지우기', { w })); b.onclick = () => putWords(words.filter(x => x !== w)).then(() => $('#word').focus());
    li.append(b); return li;
  }));
}
async function putWords(list) { try { await chrome.storage.local.set({ piiWords: list }); words = list; drawWords(); saved(); return true; } catch { oops(t('저장하지 못했어요. 잠시 뒤 다시 바꿔 보세요.')); return false; } }
async function addWord() {                         // 쉼표나 줄바꿈으로 여러 개를 한 번에 넣어도 된다
  const box = $('#word'), warn = m => { $('#wordWarn').textContent = m; box.focus(); };
  const got = box.value.split(/[,，\n]/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!got.length || got.some(w => [...fold(w)].length < 2)) return warn(t('두 글자 이상 적어 주세요.'));
  const list = [...words]; for (const w of got) if (!list.some(x => fold(x) === fold(w))) list.push(w);
  if (list.length === words.length) return warn(t('이미 있는 단어예요.'));
  if (list.length > WORD_MAX) return warn(t('단어는 {n}개까지 넣을 수 있어요.', { n: WORD_MAX }));
  if (await putWords(list)) { box.value = ''; warn(''); }
}
$('#wordAdd').onclick = addWord;
$('#word').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addWord(); } };
$('#word').oninput = () => { $('#wordWarn').textContent = ''; };

/* 의견 */
$('#tellUs').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('feedback.html') });
$('#rateUs').onclick = () => chrome.tabs.create({ url: STORE + '/reviews' });

/* 단축키 */
const NAMES = { 'capture-full': '전체 페이지', 'capture-visible': '보이는 화면', 'capture-region': '범위', 'capture-element': '요소', 'capture-copy': '전체 페이지 → 바로 복사' };
async function keys() {
  const box = $('#keyList'); box.innerHTML = '';
  const all = await chrome.commands.getAll(), order = Object.keys(NAMES);
  for (const c of all.filter(c => NAMES[c.name]).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))) {
    const k = document.createElement('kbd'); k.textContent = c.shortcut || t('지정 안 함');
    const n = document.createElement('span'); n.textContent = t(NAMES[c.name]);
    box.append(k, n);
  }
}
$('#keys').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

/* Claude 연동 */
$('#appGet').onclick = async () => {
  try {
    const { split } = await inboxNow();             // 앱 확장 파일은 캡처가 아니므로 나눠 넣을 때는 다운로드 칸에
    const id = await ownDownload({ url: chrome.runtime.getURL('app/takbon.mcpb'), filename: (split ? DL_SPLIT + '/' : '') + 'takbon.mcpb', conflictAction: 'overwrite', saveAs: false });
    for (let i = 0; i < 40; i++) { const [d] = await chrome.downloads.search({ id }); if (d && d.state === 'complete') { chrome.downloads.show(id); break; } if (d && d.state === 'interrupted') break; await new Promise(r => setTimeout(r, 150)); }
    status.textContent = t('받았어요. takbon.mcpb를 Claude 앱 설정 › 확장 프로그램 화면에 끌어 놓으세요.'); status.classList.add('ok');
  } catch (e) { oops(t('받지 못했어요.') + ' ' + e.message); }
};
let place = { root: '', split: false, ask: false };
const capDir = () => (place.root ? joinPath(place.root, place.split ? CAP_SPLIT : CAP_OLD) : '');
$('#copyLine').onclick = async e => {
  const cap = capDir(), sep = sepOf(place.root);
  const line = t('탁본 캡처: {dir} 아래 가장 최근 폴더를 본다. context.md를 먼저 읽고 01.png부터 차례로 본다.', { dir: cap ? cap + sep : t('다운로드 폴더의 takbon\\') });
  await navigator.clipboard.writeText(line);
  e.target.textContent = t('복사했어요'); setTimeout(() => (e.target.textContent = t('Claude Code용 한 줄 복사')), 1600);
};

/* 수신함 나눠 넣기 — 크롬 다운로드 위치와 탁본이 쓰는 칸 */
function row(k, v) { const a = document.createElement('span'), b = document.createElement('span'); a.textContent = k; b.textContent = v; return [a, b]; }
function renderWhere() {
  const { root, split, ask } = place, box = $('#where'), hint = $('#whereHint');
  box.replaceChildren(...row(t('다운로드 위치'), root || t('아직 몰라요')));
  if (!root) hint.textContent = ask ? t('크롬이 파일마다 저장 위치를 묻게 되어 있어 알아보지 못했어요. 크롬 설정에서 「다운로드 전에 각 파일의 저장 위치 확인」을 끈 뒤 「다시 확인」을 누르세요.')
    : t('「다시 확인」을 누르면 빈 파일 하나를 받았다 바로 지워서 위치를 알아봐요.');
  else if (split) {
    box.append(...row(t('탁본 캡처'), capDir()), ...row(t('그 밖의 다운로드'), joinPath(root, DL_SPLIT)));
    hint.textContent = t('나눠 넣고 있어요. 다른 확장이 정한 파일 이름은 크롬 기본 이름이 돼요.');
  } else hint.textContent = t('다운로드 위치가 「…수신함」으로 끝나지 않아 나눠 넣지 않아요. 크롬 설정에서 위치를 바꾼 뒤 「다시 확인」을 누르세요.');
  $('#subHint').textContent = split ? t('탁본 폴더 아래에 만들어요. 비워 두면 탁본 폴더에 바로 저장해요.') : t('다운로드 폴더 아래에 만들어요. 비워 두면 다운로드 폴더에 바로 저장해요.');
}
async function where(how = 'read') {                // read: 기억한 것만 · force: 알아본다(나눠 넣기를 켰을 때만 배경이 실제로 알아본다)
  const btn = $('#whereCheck');
  if (how === 'force') { btn.disabled = true; btn.textContent = t('확인하는 중…'); }
  try { place = (await chrome.runtime.sendMessage({ t: 'fs.inbox', probe: how !== 'read', force: how === 'force' })) || place; } catch { }
  btn.disabled = false; btn.textContent = t('다시 확인');
  renderWhere();
}
$('#whereCheck').onclick = () => where('force');
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && (ch.dlRoot || ch.probeAsk)) where('read'); });

$('#reset').onclick = async () => {
  const keep = await chrome.storage.sync.get(['integClaude', 'inboxSplit', 'claudeWhere', 'appSetupDone', 'lang']);   // 연동은 그대로 둔다
  await chrome.storage.sync.clear(); await setSettings({ ...DEFAULTS, ...keep }); await load(); saved();
};
addEventListener('focus', keys);
keys(); await load(); where('read');
