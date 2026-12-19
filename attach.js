/* Claude 탭(claude.ai)에 조각을 첨부하는 일
 * 첨부 입력(input[type=file])에 파일을 넣고 change 이벤트만 한 번 보낸다(input 이벤트까지 보내면 두 번 붙는 사이트가 있다).
 * 붙었는지 섬네일 수로 확인하고, 설명 글이 있으면 입력창 끝에 넣는다. 보내기(Enter)는 누르지 않는다. */

import { t as T } from './i18n.js';

/** 대상 페이지에서 실행되는 함수 — 바깥 변수를 쓰면 안 된다 */
export async function attachInPage(items, text, msg) {
  for (let t = 0; t < 80 && !document.querySelector('input[type=file],[data-testid="chat-input"],div.ProseMirror[contenteditable="true"]'); t++) await new Promise(r => setTimeout(r, 100));   // 채팅 화면이 뜰 때까지 최대 8초
  // 섬네일 세기: 섬네일과 그 안의 지우기 단추를 함께 세면 두 배가 되므로 먼저 맞는 한 가지만 센다
  const THUMBS = ['[data-testid="file-thumbnail"]', '[data-testid*="attachment"]', 'button[aria-label="Remove"],button[aria-label^="Remove "]'];
  const count = () => { for (const s of THUMBS) { const n = document.querySelectorAll(s).length; if (n) return n; } return 0; };
  const BOX = '[data-testid="chat-input"],div.ProseMirror[contenteditable="true"]';
  const files = items.map(it => {
    const bin = atob(it.b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], it.name, { type: it.type || 'image/png', lastModified: Date.now() });
  });
  const dt = new DataTransfer(); files.forEach(f => dt.items.add(f));
  const score = i => (i.matches('[data-testid="file-upload"]') ? 4 : 0) + (/chat-input-file-upload/.test(i.id) ? 4 : 0) + (i.multiple ? 2 : 0) + (!i.accept || /image|png|\*/i.test(i.accept) ? 1 : -20);
  const inputs = [...document.querySelectorAll('input[type=file]')].filter(i => !i.disabled && score(i) > 0 && (files.length === 1 || i.multiple)).sort((a, b) => score(b) - score(a));
  const before = count();
  let method = 'none';
  if (files.length) {
    if (inputs[0]) {
      inputs[0].files = dt.files;
      inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
      method = 'input';
    } else {
      const box = document.querySelector(BOX) || document.querySelector('[contenteditable="true"],textarea');
      if (box) { box.focus(); box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); method = 'paste'; }
    }
  }
  let after = before;
  if (method !== 'none') for (let t = 0; t < 50; t++) { await new Promise(r => setTimeout(r, 100)); after = count(); if (after >= before + files.length) break; }

  let textOk = false;
  if (text) {
    const box = document.querySelector(BOX) || document.querySelector('[contenteditable="true"],textarea');
    if (box) {
      box.focus();
      if (box.tagName === 'TEXTAREA') {
        box.value = (box.value ? box.value + '\n' : '') + text; box.dispatchEvent(new Event('input', { bubbles: true })); textOk = true;
      } else {
        const sel = getSelection(), r = document.createRange();
        r.selectNodeContents(box); r.collapse(false); sel.removeAllRanges(); sel.addRange(r);
        const lead = box.innerText.trim() ? '\n' : '';
        document.execCommand('insertText', false, lead + text);
        textOk = box.innerText.includes(text.split('\n')[0]);
        if (!textOk) {                                   // 편집기가 insertText를 안 받으면 글자 붙여넣기로 한 번 더
          const t = new DataTransfer(); t.setData('text/plain', lead + text);
          box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }));
          await new Promise(r => setTimeout(r, 150));
          textOk = box.innerText.includes(text.split('\n')[0]);
        }
      }
    }
  }
  const added = Math.max(0, after - before);
  try {                                                  // Claude 화면에 결과를 잠깐 알린다
    const note = document.createElement('div');
    const fill = s => s.replace('{n}', files.length);
    note.textContent = method === 'none' ? msg.none : added >= files.length ? fill(textOk ? msg.allText : msg.all) : fill(msg.some);
    note.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:2147483647;background:#25231f;color:#f4f1ea;font:500 13px/1.4 system-ui,"Malgun Gothic",sans-serif;padding:9px 14px;border-radius:4px;pointer-events:none;transition:opacity .3s';
    document.documentElement.appendChild(note);
    setTimeout(() => { note.style.opacity = '0'; setTimeout(() => note.remove(), 400); }, 3400);
  } catch (e) { }
  return { method, before, after, added, textOk, hasBox: !!document.querySelector(BOX) };
}

/** 대상 페이지(claude.ai)에서 실행 — 고정·최근 채팅 목록. 내 계정 목록을 같은 사이트 주소로 읽기만 한다.
 *  못 읽으면 왼쪽 목록의 채팅 링크로 대신한다. 바깥 변수를 쓰면 안 된다 */
export async function chatListInPage() {
  const J = async u => {                           // 3.5초 넘게 걸리면 포기하고 옆 목록으로
    const r = await fetch(u, { credentials: 'include', headers: { accept: 'application/json' }, signal: AbortSignal.timeout ? AbortSignal.timeout(3500) : undefined });
    if (!r.ok) throw new Error(String(r.status)); return r.json();
  };
  let out = [];
  try {
    let org = decodeURIComponent((document.cookie.match(/(?:^|;\s*)lastActiveOrg=([^;]+)/) || [])[1] || '');
    if (!org) {
      const orgs = await J('/api/organizations');
      const o = (orgs || []).find(x => (x.capabilities || []).includes('chat')) || (orgs || [])[0];
      org = o && o.uuid;
    }
    if (org) {
      const r = await J(`/api/organizations/${org}/chat_conversations?limit=40`);
      const arr = Array.isArray(r) ? r : (r && (r.data || r.conversations)) || [];
      out = arr.filter(c => c && c.uuid).map(c => ({ uuid: c.uuid, name: String(c.name || '').trim() || '—', starred: !!c.is_starred, at: Date.parse(c.updated_at || c.created_at || '') || 0 }));
    }
  } catch (e) { }
  if (!out.length) {
    const seen = new Set();
    for (const a of document.querySelectorAll('a[href*="/chat/"]')) {
      const m = (a.getAttribute('href') || '').match(/\/chat\/([0-9a-f-]{36})/i);
      if (!m || seen.has(m[1])) continue;
      seen.add(m[1]);
      out.push({ uuid: m[1], name: (a.textContent || '').trim().slice(0, 80) || '—', starred: !!a.closest('[data-starred],[aria-label*="Starred"],[aria-label*="고정"]'), at: 0 });
    }
  }
  return out.slice(0, 40);
}

export async function toB64(blob) {          // 서비스 워커에서도 쓰므로 FileReader 없이
  const u = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
async function waitLoaded(tabId, ms = 12000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms;) {
    const t = await chrome.tabs.get(tabId).catch(() => null);
    if (!t || (t.status === 'complete' && !t.discarded)) return;
    await new Promise(r => setTimeout(r, 200));
  }
}

/** 열린 claude.ai 탭 — 최근에 본 채팅부터 */
export async function claudeTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://claude.ai/*' });
  const chatty = t => /claude\.ai\/(new|chat\/|project\/)/.test(t.url || '') ? 1 : 0;
  return tabs.sort((a, b) => chatty(b) - chatty(a) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
}

/** Claude 탭으로 넘어가서 첨부 · 결과 { method, added, textOk, error? }
 *  activate:false = 이미 앞에 있는 탭(팝업에서 부를 때 창을 건드리면 팝업이 닫힌다) */
export async function attachTo(tab, blobs, names, text, { activate = true } = {}) {
  const items = [];
  for (let i = 0; i < blobs.length; i++) items.push({ name: names[i] || `takbon_${i + 1}.png`, type: blobs[i].type || 'image/png', b64: await toB64(blobs[i]) });
  if (activate) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  }
  await waitLoaded(tab.id);
  try {
    const msg = { none: T('탁본 · 입력창을 찾지 못했어요'), all: T('탁본 · 그림 {n}장을 넣었어요'), allText: T('탁본 · 그림 {n}장과 설명 글을 넣었어요'), some: T('탁본 · 그림 {n}장을 넣었어요. 입력창에 모두 붙었는지 확인해 주세요') };
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: attachInPage, args: [items, text || '', msg] });
    return res && res.result ? res.result : { method: 'none', added: 0 };
  } catch (e) {
    return { method: 'none', added: 0, error: e.message };
  }
}
