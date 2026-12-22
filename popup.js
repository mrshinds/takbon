import { getSettings, setSettings } from './settings.js';
import { get, OUTBOX } from './db.js';
import { t, loadLang, applyDom } from './i18n.js';
await loadLang(); applyDom();
const $ = s => document.querySelector(s);
let delay = 0;
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const AFTER = {
  editor: '캡처가 끝나면 편집기가 열려요. 표시하고 가린 뒤 저장하거나 복사하세요.',
  copy: '클립보드에 바로 복사해요. 개인정보로 보이는 글자가 있으면 먼저 물어봐요.',
  download: '설정한 형식으로 바로 저장해요. 개인정보로 보이는 글자가 있으면 먼저 물어봐요.',
  app: '캡처가 끝나면 Claude 앱이 가져갈 수 있게 넣어 둬요. 앱 채팅에서 「탁본 봐」라고 하세요.',
  web: '캡처가 끝나면 열린 Claude 탭(없으면 새 채팅)에 바로 넣어요.'
};

let paper = null, at = 0;                        // 진행률만큼 먹이 오르는 종이. 캡처할 때만 불러와서 팝업 여는 시간은 그대로다
function busy(p, label) {
  document.body.classList.add('busy');
  at = p || 0;
  if (!paper) paper = import('./rubbing.js').then(m => { const s = m.sheet($('#sheet')); s.set(at); return s; });
  else paper.then(s => s.set(at));
  $('#busyText').textContent = label && /^\d+$/.test(label) ? t('{n}초 뒤에 캡처해요', { n: label }) : t('캡처하고 있어요 {p}%', { p: Math.round((p || 0) * 100) });
}
function error(m) { document.body.classList.remove('busy'); const e = $('#err'); e.textContent = m; e.style.display = 'block'; }

for (const b of document.querySelectorAll('.mode[data-mode]')) b.onclick = async () => {
  const mode = b.dataset.mode;
  await chrome.runtime.sendMessage({ t: 'fs.start', tabId: tab.id, mode, delay: mode === 'full' || mode === 'visible' ? delay : 0 });
  if (mode === 'region' || mode === 'element' || delay) window.close(); else busy(0);
};
for (const b of document.querySelectorAll('#delay button')) b.onclick = () => {
  delay = +b.dataset.v;
  document.querySelectorAll('#delay button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
};
const st = await getSettings();
$('#afterAi').hidden = !st.integClaude;
function setAfter(v) {
  if (v === 'ai' && !st.integClaude) v = 'editor';
  document.querySelectorAll('#after button').forEach(x => { x.classList.toggle('on', x.dataset.v === v); x.setAttribute('aria-pressed', String(x.dataset.v === v)); });
  $('#afterHint').textContent = t(AFTER[v === 'ai' ? (st.claudeWhere === 'web' ? 'web' : 'app') : v] || '');
}
for (const b of document.querySelectorAll('#after button')) b.onclick = () => { setSettings({ afterCapture: b.dataset.v }); setAfter(b.dataset.v); };
setAfter(st.afterCapture);
$('#stop').onclick = () => chrome.runtime.sendMessage({ t: 'fs.cancel' });

chrome.runtime.onMessage.addListener(m => {
  if (m.t === 'fs.progress') busy(m.p, m.label);
  else if (m.t === 'fs.done') window.close();
  else if (m.t === 'fs.error') error(m.message);
});
for (const c of await chrome.commands.getAll()) {
  const el = document.querySelector(`kbd[data-cmd="${c.name}"]`);
  if (!el) continue;
  if (c.shortcut) { el.textContent = c.shortcut; el.hidden = false; }
  else {                                         // 비어 있으면 「단축키 지정」: 누르면 크롬 단축키 화면을 연다(캡처는 시작하지 않는다)
    el.textContent = t('단축키 지정'); el.classList.add('set'); el.hidden = false;
    el.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); window.close(); });
  }
}

/* ----- Claude 연동: Claude 채팅 탭에서 열었으면 최근 캡처를 이 채팅에 넣기 ----- */
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? t('방금') : m < 60 ? t('{n}분 전', { n: m }) : t('{n}시간 전', { n: Math.round(m / 60) }); };
try {
  const ob = st.integClaude && /^https:\/\/claude\.ai\//.test(tab.url || '') ? await get(OUTBOX) : null;
  if (ob && ob.tiles && ob.tiles.length && Date.now() - ob.createdAt < 6 * 60 * 60 * 1000) {
    $('#outbox').hidden = false;
    $('#obThumb').src = URL.createObjectURL(ob.thumb || ob.tiles[0]);
    $('#obTitle').textContent = t('보낼 캡처 {n}장', { n: Math.min(ob.tiles.length, 20) });
    $('#obSub').textContent = `${ago(ob.capturedAt || ob.createdAt)} · ${ob.title || ''}`;
    if (ob.pending) { $('#obWarn').hidden = false; $('#obWarn').textContent = t('개인정보로 보이는 글자 {n}곳을 아직 가리지 않았어요', { n: ob.pending }); }
    const put = async () => {
      $('#obRaw').hidden = true; $('#obSend').disabled = true; $('#obSend').textContent = t('넣는 중…');
      chrome.runtime.sendMessage({ t: 'fs.attachOutbox', tabId: tab.id }).catch(() => {});
      setTimeout(() => window.close(), 150);                   // 결과는 Claude 화면에 알림으로 뜬다
    };
    if (ob.pending) {                                         // 가리지 않은 조각은 바로 넣지 않는다: 편집기에서 가리는 길을 앞에 둔다
      $('#obSend').textContent = t('편집기에서 가리기'); $('#obRaw').hidden = false;
      $('#obSend').onclick = () => { chrome.tabs.create({ url: chrome.runtime.getURL('editor.html?id=' + ob.recId) }); window.close(); };
      $('#obRaw').onclick = put;
    } else $('#obSend').onclick = put;
  }
} catch { }
const s = await chrome.runtime.sendMessage({ t: 'fs.status' });
if (s && s.busy) busy(s.progress); else if (s && s.error) error(s.error);
