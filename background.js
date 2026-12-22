import { sealSvg } from './seal.js';
import { put, prune, get, OUTBOX } from './db.js';
import { thumbOf, keepCovered } from './keep.js';
import { getSettings, countPII, tally } from './settings.js';
import { attachTo } from './attach.js';
import { t, loadLang, lang } from './i18n.js';
import { isInbox, rootNow, setRoot, rootFrom, intend, intentOf, dropIntent, DL_SPLIT } from './inbox.js';

loadLang();
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'sync' && ch.lang) loadLang(); });
let job = null;        // { tabId, cancel, progress }
let lastShot = 0;
let lastError = '';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const send = (tabId, msg) => chrome.tabs.sendMessage(tabId, msg);
const tell = msg => chrome.runtime.sendMessage(msg).catch(() => {});

/* ---------- 진입점: 메뉴 · 단축키 · 팝업 ---------- */
chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  if (reason === 'update' && previousVersion && +previousVersion.split('.')[0] < 3) { await migrate2(); await chrome.storage.local.set({ v3: 1 }); }
  else if (reason === 'install') await chrome.storage.local.set({ v3: 1 });
  await menus();
  const st = await getSettings();
  if (st.inboxSplit) probeRoot(true);              // 수신함 나눠 넣기를 켠 설치만: 다운로드 위치를 알아 둔다(첫 다운로드부터 맞게)
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});
/* 2.x에서 올라온 설치(만든 사람의 PC들): 그때 쓰던 Claude 연동 · 수신함 나눠 넣기를 그대로 켜 둔다.
 * onInstalled를 놓치는 경우(명령줄로 올린 확장 등)도 있어, 깨어날 때 한 번 더 본다: 3.0 표시가 없고 예전 설정 흔적이 있으면 옮긴다 */
async function ensureMigrated() {
  const { v3 } = await chrome.storage.local.get('v3').catch(() => ({}));
  if (v3) return;
  const sync = await chrome.storage.sync.get(null).catch(() => ({})), { dlRoot } = await chrome.storage.local.get('dlRoot').catch(() => ({}));
  if (Object.keys(sync).length || dlRoot) await migrate2();
  await chrome.storage.local.set({ v3: 1 });
}
ensureMigrated();
chrome.runtime.onStartup.addListener(async () => { const st = await getSettings(); if (st.keepDays) await prune(st.historyLimit, st.keepDays); });   // 보관 기간이 지난 캡처는 크롬을 켤 때도 지운다
async function migrate2() {
  const s = await chrome.storage.sync.get(null), { dlRoot } = await chrome.storage.local.get('dlRoot').catch(() => ({}));
  const patch = {};
  if (s.integClaude == null) { patch.integClaude = true; if (s.claudeWhere == null) patch.claudeWhere = 'app'; }
  if (s.inboxSplit == null && dlRoot && dlRoot.path && isInbox(dlRoot.path)) patch.inboxSplit = true;
  if (s.afterCapture === 'claude') patch.afterCapture = 'ai';
  if (s.panelTab == null || s.panelTab === 'claude') patch.panelTab = 'ai';
  if (Object.keys(patch).length) await chrome.storage.sync.set(patch);
}
async function menus() {
  await loadLang();
  const st = await getSettings();
  const items = [['full', t('전체 페이지 캡처')], ['visible', t('보이는 화면 캡처')], ['region', t('범위를 골라 캡처')], ['element', t('요소를 골라 캡처')], ['copy', t('전체 페이지를 캡처해 바로 복사')]];
  if (st.integClaude) items.push(['ai', t('전체 페이지를 캡처해 Claude로 보내기')]);
  await new Promise(r => chrome.contextMenus.removeAll(r));
  for (const [id, title] of items) chrome.contextMenus.create({ id: 'fs-' + id, title, contexts: ['page', 'image', 'link', 'selection'] });
}
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'sync' && (ch.lang || ch.integClaude)) menus(); if (area === 'sync' && ch.inboxSplit) applySplit(); });
const route = id => id === 'ai' ? ['full', 'ai'] : id === 'copy' ? ['full', 'copy'] : [id, null];      // 바로 복사 · AI로 = 전체 페이지 + 캡처한 다음
chrome.contextMenus.onClicked.addListener((info, tab) => { if (tab) { const [mode, after] = route(String(info.menuItemId).replace('fs-', '')); start(tab, mode, 0, after); } });
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) { const [mode, after] = route(cmd.replace('capture-', '')); start(tab, mode, 0, after); }
});
const pickAfter = new Map();   // 범위·요소 고르기가 끝난 뒤 쓸 "캡처한 다음" 값(탭별)

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  switch (msg.t) {
    case 'fs.start':
      chrome.tabs.get(msg.tabId).then(tab => start(tab, msg.mode, msg.delay || 0, msg.after || null));
      reply({ ok: !job });
      break;
    case 'fs.cancel': if (job) job.cancel = true; reply({ ok: true }); break;
    case 'fs.status': reply({ busy: !!job, progress: job ? job.progress : 0, error: lastError }); lastError = ''; break;
    case 'fs.picked': if (sender.tab) startRegion(sender.tab, msg); break;
    case 'fs.gateDo': if (sender.tab) gateDo(sender.tab, msg).catch(fail).finally(() => reply({ ok: true })); return true;
    case 'fs.attachOutbox':                     // 팝업의 「이 채팅에 넣기」: 팝업은 곧 닫히므로 여기서 넣는다
      (async () => {
        try {
          const ob = await get(OUTBOX), tab = await chrome.tabs.get(msg.tabId), st = await getSettings();
          if (!ob || !ob.tiles || !ob.tiles.length) return reply({ method: 'none' });
          reply(await attachTo(tab, ob.tiles.slice(0, 20), ob.names || [], st.sendContext ? ob.text || '' : '', { activate: false }));
        } catch (e) { reply({ method: 'none', error: e.message }); }
      })();
      return true;
    case 'fs.pickCancel': if (sender.tab) pickAfter.delete(sender.tab.id); break;
    case 'fs.inbox':                             // 설정 · 편집기: 다운로드 위치(필요하면 다시 알아본 뒤)
      (async () => {
        const st = await getSettings();
        if (msg.probe && st.inboxSplit) await probeRoot(!!msg.force);
        const r = await rootNow(), { probeAsk } = await chrome.storage.local.get('probeAsk').catch(() => ({}));
        reply({ root: r ? r.path : '', how: r ? r.how : '', at: r ? r.at : 0, split: st.inboxSplit && !!r && isInbox(r.path), on: st.inboxSplit, ask: !!probeAsk });
      })();
      return true;
  }
});

/* ---------- 탁본 칸: 다운로드 위치가 「…수신함」이면 나눠 넣기 ----------
 * 이름 정하기를 듣는 확장이 하나라도 있으면 크롬은 모든 확장이 download()에 준 이름을 쓰지 않는다(P0 실측).
 * 그래서 나눠 넣을 때만 듣고, 그 밖에는 바로 뗀다. 탁본 자신의 다운로드는 적어 둔 이름을 돌려준다. */
let splitNow = null;                               // 지금 나눠 넣는가(아직 모르면 null)
let pending = 0, wantOff = false;                  // 아직 답하지 않은 이름 정하기 수 · 듣기를 떼야 하는가
function routeName(item, suggest) {
  let done = false;
  pending++;
  const answer = s => {
    if (done) return; done = true; clearTimeout(timer);
    try { if (s) suggest(s); else suggest(); } catch { }
    pending--; if (!pending && wantOff) settle();   // 다 답한 뒤에 뗀다
  };
  const timer = setTimeout(() => answer(), 3000);  // 무슨 일이 있어도 다운로드를 붙잡아 두지 않는다
  (async () => {
    if (item.byExtensionId === chrome.runtime.id) {   // 탁본 자신: 받기 전에 적어 둔 이름 그대로
      const it = await intentOf(item.url);
      return it ? { filename: it.filename, conflictAction: it.conflict || 'uniquify' } : null;
    }
    const on = splitNow != null ? splitNow : await applySplit();
    if (!on || !item.filename) return null;
    await chrome.storage.session.set({ ['rt:' + item.id]: 1 }).catch(() => {});   // 다운로드 칸으로 보냄(끝나면 위치를 따라가는 데 쓴다)
    return { filename: DL_SPLIT + '/' + item.filename, conflictAction: 'uniquify' };
  })().then(answer, () => answer());
  return true;
}
chrome.downloads.onDeterminingFilename.addListener(routeName);   // 깨어날 때 바로 받을 수 있게 맨 위에서 걸고, 나눠 넣지 않으면 곧 뗀다
async function applySplit() {
  const st = await getSettings(), r = st.inboxSplit ? await rootNow() : null, on = !!r && isInbox(r.path);
  splitNow = on; wantOff = !on;
  settle();
  return on;
}
/* 듣기를 붙이거나 뗀다. 답하지 않은 이름 정하기가 남아 있을 때 떼면 크롬이 그 몫을 거둬 가서, 늦게 한 답이
 * 「Unchecked runtime.lastError: Unexpected determineFilename call」로 남는다(실측) — 그래서 다 답한 뒤에 뗀다 */
function settle() {
  const ev = chrome.downloads.onDeterminingFilename, has = ev.hasListener(routeName);
  if (!wantOff && !has) ev.addListener(routeName);
  if (wantOff && has && !pending) ev.removeListener(routeName);
}
applySplit();
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.dlRoot) applySplit(); });

/* 끝난 다운로드로 위치를 따라간다: 탁본 자신의 것(상대 경로를 안다) · 다운로드 칸으로 보낸 것 · 묻는 창 없이 바로 끝난 웹 다운로드 */
chrome.downloads.onChanged.addListener(delta => {
  const s = delta.state && delta.state.current;
  if (s === 'complete') learnFrom(delta.id).catch(() => {});
  else if (s === 'interrupted') forget(delta.id).catch(() => {});
});
async function forget(id) {                        // 끊긴 다운로드: 적어 둔 것만 치운다
  await chrome.storage.session.remove('rt:' + id).catch(() => {});
  const [d] = await chrome.downloads.search({ id });
  if (d && d.byExtensionId === chrome.runtime.id) await dropIntent(d.url);
}
async function learnFrom(id) {
  const [d] = await chrome.downloads.search({ id });
  if (!d || !d.filename) return;
  const k = 'rt:' + id, routed = (await chrome.storage.session.get(k).catch(() => ({})))[k];
  if (routed) await chrome.storage.session.remove(k).catch(() => {});
  const quick = d.startTime && d.endTime && Date.parse(d.endTime) - Date.parse(d.startTime) < 3000;   // 저장 위치를 묻는 창이 떴다면 이보다 오래 걸린다
  let root = '', how = '';
  if (d.byExtensionId === chrome.runtime.id) {
    const it = await intentOf(d.url);
    if (!it) return;
    await dropIntent(d.url);
    if (it.probe || it.saveAs) return;
    if (quick || /[\\/]/.test(it.filename)) { root = rootFrom(d.filename, it.filename); how = 'own'; }
  } else if (routed) { root = rootFrom(d.filename, DL_SPLIT + '/x'); how = 'route'; }
  else if (!d.byExtensionId && quick) { root = rootFrom(d.filename, 'x'); how = 'plain'; }
  if (root) await setRoot(root, how);
}

/* 빈 파일 하나를 받아 다운로드 위치를 알아낸 뒤 바로 지운다(그동안 다운로드 표시는 감춘다).
 * 크롬이 파일마다 저장 위치를 묻게 되어 있으면 창이 뜨므로 멈추고, 그 뒤로는 스스로 알아보지 않는다(설정의 「다시 확인」 · 새로고침 때만) */
let probing = null;
async function probeRoot(force = false) {
  if (!force && (await chrome.storage.local.get('probeAsk').catch(() => ({}))).probeAsk) return 'ask';
  return probing || (probing = doProbe().finally(() => { probing = null; }));
}
async function doProbe() {
  const rel = 'takbon-위치확인.txt', url = 'data:text/plain;charset=utf-8,takbon%20' + Date.now();
  await intend(url, rel, { conflict: 'overwrite', probe: true });
  let ui = false, id = null, out = 'fail';
  try { await chrome.downloads.setUiOptions({ enabled: false }); ui = true; } catch { }
  try {
    id = await chrome.downloads.download({ url, filename: rel, conflictAction: 'overwrite', saveAs: false });
    let d = null;
    for (let i = 0; i < 40; i++) {
      [d] = await chrome.downloads.search({ id });
      if (!d || d.state !== 'in_progress') break;
      if (i >= 12 && !d.filename) { out = 'ask'; break; }   // 이름이 안 정해진 채 머물면 저장 위치를 묻는 창이 떠 있다 — 그만둔다
      await sleep(150);
    }
    if (d && d.state === 'complete' && d.filename) { const root = rootFrom(d.filename, rel); if (root) { await setRoot(root, 'probe'); out = 'ok'; } }
  } catch { }
  finally {
    if (id != null) {
      try { const [d] = await chrome.downloads.search({ id }); if (d && d.state === 'in_progress') await chrome.downloads.cancel(id); else if (d && d.exists) await chrome.downloads.removeFile(id); } catch { }
      try { await chrome.downloads.erase({ id }); } catch { }
    }
    await dropIntent(url);
    if (ui) try { await chrome.downloads.setUiOptions({ enabled: true }); } catch { }
    if (out === 'ask') await chrome.storage.local.set({ probeAsk: Date.now() }).catch(() => {});
    else if (out === 'ok') await chrome.storage.local.remove('probeAsk').catch(() => {});
  }
  return out;
}

/* ---------- 바로 복사 ---------- */
const COPY_MAX = 36e6;                                 // 이보다 큰 그림(약 3,000×12,000px)은 클립보드에 올리지 않는다
const PAD = 2;                                         // 글자 자리보다 이만큼(CSS px) 넓게 덮는다
/** 찾은 자리를 불투명하게 덮는다(편집기의 「가리기」와 같은 색) */
function cover(canvas, pii, scale) {
  const x = canvas.getContext('2d'); x.fillStyle = '#111418';
  for (const q of pii) x.fillRect(Math.floor((q.x - PAD) * scale), Math.floor((q.y - PAD) * scale), Math.ceil((q.w + 2 * PAD) * scale), Math.ceil((q.h + 2 * PAD) * scale));
}
/** 묻는 카드의 답: 도록에 넣어 둔 그림을 다시 읽어 가리고(또는 그대로) 복사한다 */
async function gateDo(tab, { id, choice }) {
  badgeAsk(tab.id, null);
  if (choice === 'close') return;
  const rec = await get(id);
  const openEditor = auto => chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html?id=${id}${auto ? '&auto=' + encodeURIComponent(auto) : ''}`), index: tab.index + 1, openerTabId: tab.id });
  if (!rec || choice === 'edit') { await openEditor(''); return; }
  const bmp = await createImageBitmap(rec.parts[0]), c = new OffscreenCanvas(bmp.width, bmp.height);
  c.getContext('2d').drawImage(bmp, 0, 0); bmp.close();
  const n = choice === 'hide' ? countPII(rec.pii) : 0;
  if (n) cover(c, rec.pii, rec.scale || 1);
  const why = await copyDone(tab, rec, c, n);
  if (why) await openEditor('copyfail:' + why); else { progress(1, '✓'); setTimeout(clearBadge, 1800); }
}
/** 복사하고 마무리한다: 확인하지 못한 삽입 화면이 담겼으면 알리고, 정해 두었으면 도록의 원본을 지운다. n = 가린 곳 */
async function copyDone(tab, rec, canvas, n) {
  const msg = n ? t('{n}곳을 가리고 복사했어요', { n }) : t('클립보드에 복사했어요'), frames = (rec.open || []).filter(q => q.k === 'frame').length;
  const why = await copyInTab(tab, canvas, msg, !frames);
  if (why) return why;
  if (frames) await send(tab.id, { t: 'fs.note', id: rec.id, title: msg, frames }).catch(() => {});
  const st = await getSettings();
  if (n && st.dropOriginal) {
    globalThis.TAKBON_PII.setWords(st.piiWords);
    const hit = l => rec.pii.some(q => q.x < l.x + l.w && q.x + q.w > l.x && q.y < l.y + l.h && q.y + q.h > l.y);
    await keepCovered(rec, [canvas], { open: rec.open, links: (rec.links || []).filter(l => !hit(l)) }).catch(() => {});
  }
  await tally();
  return '';
}
/** 캡처한 탭에서 클립보드에 넣는다. 됐으면 '' · 안 됐으면 'clip' */
async function copyInTab(tab, canvas, msg, toast = true) {
  try {
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [btoa(bin), msg, `${canvas.width}×${canvas.height}`, sealSvg(24), toast], func: async (b64, msg, size, seal, toast) => {
      try {
        const raw = atob(b64), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([u], { type: 'image/png' }) })]);
        if (!toast) return '';
        const host = document.createElement('div'), sh = host.attachShadow({ mode: 'closed' });   // 페이지 스타일과 섞이지 않게
        sh.innerHTML = `<style>div{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;background:#25231f;color:#f4f1ea;font:500 13px/1.4 system-ui,sans-serif;padding:7px 14px 7px 8px;border-radius:4px;box-shadow:0 1px 0 rgba(0,0,0,.2);transition:opacity .2s;display:flex;align-items:center}svg{flex:none;margin-right:9px;animation:p .3s cubic-bezier(.5,0,.9,.6) backwards}@keyframes p{0%{transform:scale(1.9);opacity:0}55%{transform:scale(.93);opacity:1}}@media (prefers-reduced-motion:reduce){svg{animation:none}}span{opacity:.6;margin-left:8px;font-variant-numeric:tabular-nums}</style><div>${seal}${msg}<span>${size}</span></div>`;
        document.documentElement.appendChild(host);
        setTimeout(() => { sh.querySelector('div').style.opacity = '0'; setTimeout(() => host.remove(), 250); }, 1800);
        return '';
      } catch (e) { return String(e && e.name || e); }
    } });
    return r && r.result ? 'clip' : '';
  } catch { return 'clip'; }
}

/* ---------- 상태 표시 ---------- */
function progress(p, label) {
  if (job) job.progress = p;
  chrome.action.setBadgeBackgroundColor({ color: '#25231f' });
  chrome.action.setBadgeTextColor && chrome.action.setBadgeTextColor({ color: '#ffffff' });
  chrome.action.setBadgeText({ text: label || Math.round(p * 100) + '%' });
  tell({ t: 'fs.progress', p, label });
}
/** 복사하기 전에 묻는 동안 그 탭의 아이콘에 몇 곳인지 띄워 둔다(null이면 지운다. 페이지를 떠나면 크롬이 저절로 지운다) */
function badgeAsk(tabId, n) { if (n) chrome.action.setBadgeBackgroundColor({ color: '#b8402c', tabId }).catch(() => {}); chrome.action.setBadgeText({ text: n ? String(n) : null, tabId }).catch(() => {}); }
function clearBadge() { chrome.action.setBadgeText({ text: '' }); }
function fail(e) {
  let m = (e && e.message) || String(e);
  if (/cannot access|chrome:\/\/|cannot be scripted|extensions gallery|Missing host permission|Cannot access contents/i.test(m))
    m = t('크롬이 확장 프로그램을 막아 둔 페이지라 캡처할 수 없어요. 새 탭, 설정, 웹 스토어 같은 페이지예요.');
  lastError = m;
  chrome.action.setBadgeBackgroundColor({ color: '#b8402c' });
  chrome.action.setBadgeText({ text: '!' });
  setTimeout(clearBadge, 6000);
  tell({ t: 'fs.error', message: m });
}

/* ---------- 개인정보로 보이는 글자의 자리 ----------
 * 한 화면을 찍기 바로 앞뒤에 찾아(shoot의 look) 그 화면이 그려지는 자리로 옮겨 모은다 → 찍힌 그림과 자리가 맞는다.
 * state: ok(다 봤다) · part(너무 커서 일부만) · fail(찾지 못했다) · off(찾기를 껐다). 실패를 「없음」으로 넘기지 않는다 */
class Finder {
  constructor(tabId, opts) { this.tabId = tabId; this.skip = opts.piiSkip || []; this.words = opts.piiWords || []; this.rects = []; this.open = []; this.state = opts.detectPII ? 'ok' : 'off'; }
  /** map: 창 좌표의 자리 → 결과 그림의 자리(CSS px). 그 화면에서 쓰지 않는 자리면 null */
  look(map) {
    if (this.state === 'off') return null;
    return async () => {
      let r = null;
      try { r = await send(this.tabId, { t: 'fs.scan', skip: this.skip, words: this.words }); } catch { }
      if (!r || r.error || !r.rects) { this.state = 'fail'; return; }
      if (r.cut && this.state === 'ok') this.state = 'part';
      for (const q of r.rects) { const m = map(q); if (m) this.add({ t: q.t, ...m, ...(q.c ? { c: 1 } : {}) }); }
      for (const q of r.open || []) { const m = map(q); if (m) this.addOpen({ k: q.k, ...m }); }
    };
  }
  add(q) {                                             // 앞뒤로 찾은 같은 자리 · 이어진 두 화면에 걸친 같은 글자는 하나로
    for (const o of this.rects) {
      if (o.t !== q.t) continue;
      const w = Math.min(o.x + o.w, q.x + q.w) - Math.max(o.x, q.x), h = Math.min(o.y + o.h, q.y + q.h) - Math.max(o.y, q.y);
      const seam = h > -1.5 && Math.abs(o.x - q.x) < 1 && Math.abs(o.w - q.w) < 1 && o.h + q.h < 40;   // 한 줄이 두 화면에 반씩 나뉘어 찍힌 것
      if (!seam && (w <= 0 || h <= 0 || w * h < 0.6 * Math.min(o.w * o.h, q.w * q.h))) continue;
      const x = Math.min(o.x, q.x), y = Math.min(o.y, q.y);
      o.w = Math.max(o.x + o.w, q.x + q.w) - x; o.h = Math.max(o.y + o.h, q.y + q.h) - y; o.x = x; o.y = y;
      return;
    }
    this.rects.push(q);
  }
  addOpen(q) {                                         // 확인하지 못한 자리: 두 화면에 걸친 한 상자를 잇는다
    for (const o of this.open) {
      if (o.k !== q.k || Math.abs(o.x - q.x) > 2 || Math.abs(o.w - q.w) > 2 || Math.min(o.y + o.h, q.y + q.h) - Math.max(o.y, q.y) < -2) continue;
      const y = Math.min(o.y, q.y); o.h = Math.max(o.y + o.h, q.y + q.h) - y; o.y = y; return;
    }
    this.open.push(q);
  }
  /** 결과 그림에 들어온 것만 */
  within(W, H, list = this.rects) { return list.filter(q => q.x + q.w > 1 && q.y + q.h > 1 && q.x < W - 1 && q.y < H - 1); }
}

/* ---------- 캡처 실행 ---------- */
async function inject(tabId) {
  await loadLang();
  const files = ['lang/pick.js', 'lang/en.js', ...(lang === 'ko' || lang === 'en' ? [] : [`lang/${lang}.js`]), 'pii.js', 'label.js', 'content.js'];
  await chrome.scripting.executeScript({ target: { tabId }, files });
  // 확장이 업데이트되면 열려 있던 탭에는 답하지 못하는 옛 스크립트가 남는다 → 치우고 다시 넣는다(새로 고침 없이 캡처되게)
  const hi = await send(tabId, { t: 'fs.hi' }).catch(() => null);
  if (hi && hi.v === chrome.runtime.getManifest().version) return;
  await chrome.scripting.executeScript({ target: { tabId }, func: () => { delete window.__takbon; } });
  await chrome.scripting.executeScript({ target: { tabId }, files });
}

async function shoot(tab, look) {
  const t = await chrome.tabs.get(tab.id);
  if (!t.active) throw new Error(t('다른 탭으로 넘어가서 캡처를 멈췄어요. 끝날 때까지 이 탭을 그대로 두세요.'));
  const wait = 560 - (Date.now() - lastShot);        // Chrome 제한: 초당 2회
  if (wait > 0) await sleep(wait);
  for (let i = 0; ; i++) {
    try {
      if (look) await look();
      const url = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
      lastShot = Date.now();
      if (look) await look();                          // 찍는 사이 움직인 글자까지
      return await createImageBitmap(await (await fetch(url)).blob());
    } catch (e) {
      if (i < 4 && /MAX_CAPTURE|quota/i.test(e.message)) { await sleep(650); continue; }
      throw e;
    }
  }
}

/** 아주 긴 페이지를 위해 여러 캔버스(파트)로 나눠 그리는 표면 */
class Surface {
  constructor(w, h) {
    this.w = w; this.h = h; this.maxY = 0; this.parts = [];
    this.partH = Math.max(2000, Math.min(32000, Math.floor(200e6 / w)));
  }
  part(i) {
    if (!this.parts[i]) {
      const ph = Math.max(1, Math.min(this.partH, this.h - i * this.partH));
      const c = new OffscreenCanvas(this.w, ph), ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, this.w, ph);
      this.parts[i] = { c, ctx };
    }
    return this.parts[i];
  }
  draw(bmp, sx, sy, sw, sh, dx, dy) {
    sx = Math.max(0, sx); sy = Math.max(0, sy);
    sw = Math.min(sw, bmp.width - sx); sh = Math.min(sh, bmp.height - sy, this.h - dy);
    if (sw <= 0 || sh <= 0 || dy < 0) return;
    const a = Math.floor(dy / this.partH), b = Math.floor((dy + sh - 1) / this.partH);
    for (let i = a; i <= b; i++) {
      const pTop = i * this.partH, top = Math.max(dy, pTop), bot = Math.min(dy + sh, pTop + this.partH);
      this.part(i).ctx.drawImage(bmp, sx, sy + (top - dy), sw, bot - top, dx, top - pTop, sw, bot - top);
    }
    this.maxY = Math.max(this.maxY, dy + sh);
  }
  canvases() {
    const n = Math.max(1, Math.ceil(this.maxY / this.partH)), out = [];
    for (let i = 0; i < n; i++) {
      const p = this.part(i), need = Math.min(this.partH, this.maxY - i * this.partH);
      if (need > 0 && need < p.c.height) {
        const c = new OffscreenCanvas(this.w, need);
        c.getContext('2d').drawImage(p.c, 0, 0);
        out.push(c);
      } else out.push(p.c);
    }
    return out;
  }
}

async function countdown(sec) {
  for (let s = sec; s > 0; s--) {
    if (job.cancel) throw new Error(t('캡처를 그만뒀어요.'));
    progress(0, String(s));
    await sleep(1000);
  }
}

async function start(tab, mode, delay = 0, after = null) {
  if (job) { tell({ t: 'fs.error', message: t('앞의 캡처가 아직 끝나지 않았어요. 끝나면 다시 해 주세요.') }); return; }
  lastError = ''; badgeAsk(tab.id, null);
  job = { tabId: tab.id, cancel: false, progress: 0 };
  try {
    if (mode === 'region' || mode === 'element') {
      await inject(tab.id);
      if (after) pickAfter.set(tab.id, after); else pickAfter.delete(tab.id);
      await send(tab.id, { t: 'fs.pick', kind: mode });
      return;                                   // 사용자가 고르면 fs.picked 로 이어짐
    }
    try { await inject(tab.id); await send(tab.id, { t: 'fs.unpick' }); pickAfter.delete(tab.id); } catch { }   // 범위·요소를 고르던 화면이 찍히지 않게
    if (delay) await countdown(delay);
    progress(0);
    const result = mode === 'visible' ? await captureVisible(tab) : await captureFull(tab);
    await finish(tab, mode, { ...result, after });
  } catch (e) { fail(e); }
  finally { job = null; if (!lastError) clearBadge(); }
}

async function captureVisible(tab) {
  const opts = await getSettings();
  const find = new Finder(tab.id, opts);
  try { await inject(tab.id); } catch { }
  const bmp = await shoot(tab, find.look(q => ({ x: q.x, y: q.y, w: q.w, h: q.h })));
  const surf = new Surface(bmp.width, bmp.height);
  surf.draw(bmp, 0, 0, bmp.width, bmp.height, 0, 0);
  let scale = 1;
  try {
    const r = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.innerWidth });
    scale = bmp.width / r[0].result;
  } catch { }
  bmp.close();
  const links = await linksIn(tab.id, 'view', 'view');
  return { surf, scale, pii: find.within(surf.w / scale, surf.maxY / scale), open: find.within(surf.w / scale, surf.maxY / scale, find.open), scan: find.state, links };
}
/** 페이지 링크의 자리(이미지 기준 CSS px). ox·oy = 이미지 왼쪽 위의 문서 좌표 · 'view'면 지금 화면의 왼쪽 위 */
async function linksIn(tabId, ox, oy, dx = 0, dy = 0) {
  try {
    const r = await send(tabId, { t: 'fs.links' });
    const x0 = ox === 'view' ? r.sx : ox, y0 = oy === 'view' ? r.sy : oy;
    return r.links.map(l => ({ href: l.href, x: l.x - x0 - dx, y: l.y - y0 - dy, w: l.w, h: l.h }));
  } catch { return []; }
}

async function captureFull(tab) {
  const opts = await getSettings();
  await inject(tab.id);
  const find = new Finder(tab.id, opts);
  let surf = null, scale = 1, truncated = false, modal = false, clipX = 0, clipY = 0;
  try {
    progress(0, '···');
    const m = await send(tab.id, { t: 'fs.prepare', opts });
    truncated = m.truncated; modal = !!m.modal;
    const ys = [];
    for (let y = 0; y < m.S; y += m.rh) ys.push(y);
    if (m.S > 0) ys.push(m.S);
    if (!ys.length) ys.push(0);
    const total = m.vh + m.S;
    const clip = m.clip || { x: 0, y: 0, w: m.vw, h: total };
    clipX = clip.x; clipY = clip.y;   // 이어 붙인 그림에서 남길 상자(CSS px). 모달이면 모달 틀로 자른다

    let C = null;                                            // 남길 상자(장치 px)
    for (let k = 0; k < ys.length; k++) {
      if (job.cancel) break;
      const first = k === 0, last = k === ys.length - 1;
      const r = await send(tab.id, { t: 'fs.step', y: ys[k], first, last, single: ys.length === 1 });
      const band0 = first ? 0 : m.rt + r.y, band1 = first ? m.vh : m.rt + r.y + (last ? m.vh - m.rt : m.rh);   // 이 화면에서 쓰는 줄(이어 붙인 그림의 CSS px)
      const bmp = await shoot(tab, find.look(q => {
        const y = q.y + (first ? 0 : r.y);
        return y + q.h > band0 + 0.5 && y < band1 - 0.5 ? { x: q.x - clip.x, y: y - clip.y, w: q.w, h: q.h } : null;
      }));
      if (!surf) {
        scale = bmp.width / m.vw;
        const x = Math.round(clip.x * scale), y = Math.round(clip.y * scale);
        C = { x, y, w: Math.max(1, Math.min(Math.round(clip.w * scale), bmp.width - x)), h: Math.max(1, Math.min(Math.round(clip.h * scale), Math.round(total * scale) - y)) };
        surf = new Surface(C.w, C.h);
      }
      // 이 화면에서 쓸 줄(sy부터 sh줄)이 이어 붙인 그림의 dy에 놓인다 → 남길 상자와 겹치는 만큼만 그린다
      const sy = first ? 0 : Math.round(m.rt * scale);
      const sh = first ? bmp.height : last ? bmp.height - sy : Math.round(m.rh * scale);
      const dy = first ? 0 : Math.round((m.rt + r.y) * scale);
      const top = Math.max(dy, C.y), bot = Math.min(dy + sh, C.y + C.h);
      if (bot > top) surf.draw(bmp, C.x, sy + (top - dy), C.w, bot - top, 0, top - C.y);
      bmp.close();
      progress((k + 1) / ys.length);
    }
  } finally {
    await send(tab.id, { t: 'fs.restore' }).catch(() => {});
  }
  if (!surf) throw new Error(t('캡처를 그만뒀어요.'));
  const links = modal ? [] : await linksIn(tab.id, 0, 0, clipX, clipY);
  return { surf, scale, truncated, pii: find.within(surf.w / scale, surf.maxY / scale), open: find.within(surf.w / scale, surf.maxY / scale, find.open), scan: find.state, modal, links };
}

async function startRegion(tab, msg) {
  if (job) return;
  lastError = ''; badgeAsk(tab.id, null);
  job = { tabId: tab.id, cancel: false, progress: 0 };
  try {
    const opts = await getSettings();
    let R = msg.region, viewport = msg.viewport, vw = msg.vw;
    const find = new Finder(tab.id, opts);
    let surf, scale, truncated = false;
    if (viewport) {
      await sleep(120);                                   // 고르기 화면이 걷힌 뒤에 찍는다
      if (!msg.forced && msg.range) {                     // 고른 뒤 스크롤이 움직였으면 지금 자리에서 다시 잰다(화면을 벗어났으면 스크롤 길로)
        try {
          const w = await send(tab.id, { t: 'fs.where' });
          if (w.sx !== msg.sx || w.sy !== msg.sy) {
            const g = msg.range, vx = g.x - w.sx, vy = g.y - w.sy;
            if (vx >= 0 && vy >= 0 && vx + g.w <= w.vw && vy + g.h <= w.vh) { R = { x: vx, y: vy, w: g.w, h: g.h }; vw = w.vw; }
            else { viewport = false; const cx = Math.max(g.x, w.sx); R = { x: cx, y: g.y, w: Math.max(1, Math.min(g.x + g.w, w.sx + w.vw) - cx), h: g.h }; }
          }
        } catch { }
      }
    }
    if (viewport) {
      const bmp = await shoot(tab, find.look(q => ({ x: q.x - R.x, y: q.y - R.y, w: q.w, h: q.h })));
      scale = bmp.width / vw;
      surf = new Surface(Math.max(1, Math.round(R.w * scale)), Math.max(1, Math.round(R.h * scale)));
      surf.draw(bmp, Math.round(R.x * scale), Math.round(R.y * scale), surf.w, surf.h, 0, 0);
      bmp.close();
    } else {
      try {
        const m = await send(tab.id, { t: 'fs.prepare', opts, region: true, rect: R });
        let cover = R.y, guard = 0;
        const end = R.y + R.h;
        while (cover < end && !job.cancel) {
          if (guard++ >= opts.maxScreens) { truncated = true; break; }   // 설정한 최대 길이에서 멈춘다
          const r = await send(tab.id, { t: 'fs.step', y: cover, regionMode: true });
          const from = Math.max(r.y, cover), to = Math.min(r.y + m.vh, end);
          const bmp = await shoot(tab, find.look(q => {
            const y = q.y + r.y;
            return y + q.h > from + 0.5 && y < to - 0.5 ? { x: q.x + r.x - R.x, y: y - R.y, w: q.w, h: q.h } : null;
          }));
          if (!surf) { scale = bmp.width / m.vw; surf = new Surface(Math.max(1, Math.round(R.w * scale)), Math.max(1, Math.round(R.h * scale))); }
          const top = Math.max(r.y, cover), bot = Math.min(r.y + m.vh, end);
          if (bot <= top) { bmp.close(); break; }
          surf.draw(bmp, Math.round((R.x - r.x) * scale), Math.round((top - r.y) * scale), surf.w, Math.round((bot - top) * scale), 0, Math.round((top - R.y) * scale));
          bmp.close();
          cover = bot;
          progress((cover - R.y) / R.h);
        }
      } finally {
        await send(tab.id, { t: 'fs.restore' }).catch(() => {});
      }
    }
    if (!surf) throw new Error(t('캡처를 그만뒀어요.'));
    const range = msg.range ? { ...msg.range } : null;
    if (range && (truncated || job.cancel)) range.h = Math.round(surf.maxY / scale);   // 다 찍지 못했으면 실제로 담긴 만큼만
    const after = pickAfter.get(tab.id) || null; pickAfter.delete(tab.id);
    const links = viewport ? await linksIn(tab.id, 'view', 'view', R.x, R.y) : await linksIn(tab.id, R.x, R.y);
    await finish(tab, msg.kind, { surf, scale, truncated, pii: find.within(surf.w / scale, surf.maxY / scale), open: find.within(surf.w / scale, surf.maxY / scale, find.open), scan: find.state, el: msg.el || null, range, after, links });
  } catch (e) { fail(e); }
  finally { job = null; if (!lastError) clearBadge(); }
}

async function finish(tab, mode, { surf, scale, truncated, pii, open, scan, el, range, after, modal, links }) {
  let ctx = null;
  try { ctx = await send(tab.id, { t: 'fs.ctx' }); } catch { }
  progress(1, '···');
  const opts = await getSettings();
  const canvases = surf.canvases();
  const parts = [];
  for (const c of canvases) parts.push(await c.convertToBlob({ type: 'image/png' }));

  const thumb = await thumbOf(canvases[0]);

  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const rec = { id, createdAt: Date.now(), url: tab.url || '', title: tab.title || '', mode, width: surf.w, height: surf.maxY, scale, truncated: !!truncated, pii: pii || [], open: open || [], scan: scan || 'fail', ctx, el: el || null, range: range || null, modal: !!modal, links: (links || []).filter(l => l.x + l.w > 0 && l.y + l.h > 0 && l.x < surf.w / scale && l.y < surf.maxY / scale), parts, thumb };
  await put(rec);
  await prune(opts.historyLimit, opts.keepDays);
  tell({ t: 'fs.done', id });
  let auto = after || opts.afterCapture;
  if (auto === 'ai' && !opts.integClaude) auto = 'ai-clip';               // 연동 없이 AI로: 편집기에서 한 장씩 복사로 시작
  if (auto === 'copy') {                                                // 바로 복사: 캡처한 탭에서 클립보드에 넣는다(크면 편집기로)
    const n = countPII(pii || []);
    let why = canvases.length > 1 || surf.w * surf.maxY > COPY_MAX ? 'big' : '';
    if (!why && scan === 'fail') why = 'blind';                         // 개인정보를 확인하지 못한 그림은 묻지 않고 내보내지 않는다
    if (!why && n && !opts.autoRedact) {                                // 먼저 묻는다. 답은 fs.gateDo로 온다(서비스 워커가 잠들어도 되게 그림은 도록에서 다시 읽는다)
      const counts = {}; for (const ty of new Set(pii.map(q => q.t))) counts[ty] = countPII(pii.filter(q => q.t === ty));
      try { await send(tab.id, { t: 'fs.gate', id, counts }); badgeAsk(tab.id, n); return; } catch { why = 'ask'; }
    }
    if (!why) {
      if (n) cover(canvases[0], pii, scale);
      why = await copyDone(tab, rec, canvases[0], n);
    }
    if (!why) { progress(1, '✓'); setTimeout(clearBadge, 1800); return; }
    auto = 'copyfail:' + why;
  }
  const q = auto && auto !== 'editor' ? '&auto=' + encodeURIComponent(auto) : '';
  // AI로(Claude 탭): 열린 Claude 탭이 있으면 편집기는 뒤에서 조각을 만들어 그 탭에 넣는다
  let active = true;
  if (auto === 'ai' && opts.claudeWhere === 'web') { try { active = !(await chrome.tabs.query({ url: 'https://claude.ai/*' })).length; } catch { } }
  await chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html?id=${id}${q}`), index: tab.index + 1, openerTabId: tab.id, active });
}
