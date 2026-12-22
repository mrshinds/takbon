import { list, remove, clear, forgetOutbox, prune } from './db.js';
import { getSettings } from './settings.js';
import { t, loadLang, applyDom, fmt } from './i18n.js';
await loadLang(); applyDom();
document.title = t('도록') + ' — ' + t('탁본');
const grid = document.querySelector('#grid'), sum = document.querySelector('#sum');
const MODES = { full: '전체 페이지', visible: '보이는 화면', region: '범위', element: '요소' };
const pad = n => String(n).padStart(2, '0');
const when = ms => { const d = new Date(ms); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

async function render() {
  const all = await list();
  grid.innerHTML = '';
  let bytes = 0;
  for (const r of all) {
    bytes += r.parts.reduce((a, b) => a + b.size, 0);
    const k = r.scale || 1;
    const card = document.createElement('div'); card.className = 'card';
    const a = document.createElement('a'); a.className = 'thumb'; a.href = 'editor.html?id=' + r.id;
    const img = document.createElement('img'); img.src = URL.createObjectURL(r.thumb); img.alt = ''; a.appendChild(img);
    const info = document.createElement('div'); info.className = 'info';
    const b = document.createElement('b'); b.textContent = r.title || r.url || t('(제목 없음)'); b.title = r.url;
    const m = document.createElement('div'); m.textContent = `${t(MODES[r.mode] || r.mode)} · ${fmt(r.width / k)}×${fmt(r.height / k)} · ${when(r.createdAt)}`;
    info.append(b, m);
    const acts = document.createElement('div'); acts.className = 'acts';
    const open = document.createElement('button'); open.textContent = t('열기'); open.onclick = () => { location.href = a.href; };
    const del = document.createElement('button'); del.textContent = t('지우기'); del.onclick = async () => { await remove(r.id); await forgetOutbox(r.id); render(); };
    acts.append(open, del);
    card.append(a, info, acts); grid.appendChild(card);
  }
  sum.textContent = all.length ? t('{n}개 · {mb}MB · 이 컴퓨터에만 있어요', { n: all.length, mb: (bytes / 1048576).toFixed(1) }) : '';
  document.querySelector('#clear').hidden = !all.length;
  if (!all.length) {
    const e = document.createElement('div'); e.className = 'blank';
    const b = document.createElement('b'); b.textContent = t('아직 캡처가 없어요');
    e.append(b, t('캡처할 페이지에서 탁본 아이콘을 누르거나 Alt+Shift+F를 눌러 보세요.'));
    grid.appendChild(e);
  }
}
document.querySelector('#clear').onclick = async () => { if (confirm(t('도록을 모두 지울까요? 이미 저장한 파일은 그대로 남아요.'))) { await clear(); render(); } };
const st = await getSettings(); if (st.keepDays) await prune(st.historyLimit, st.keepDays);
render();
