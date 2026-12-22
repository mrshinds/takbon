/* 탁본 칸 — 크롬 다운로드 위치가 「…수신함」이면 나눠 넣는다
 *   탁본이 내보내는 것(저장 · 폴더로 내보내기 · Claude 앱으로 보내기) → <위치>\탁본\
 *   그 밖의 다운로드 → <위치>\다운로드\
 * 크롬은 다운로드 위치를 확장에 알려 주지 않는다. 그래서 끝난 다운로드의 경로(와 설치 때 받아 보는 빈 파일)로 알아내 기억해 둔다.
 * 다운로드 이름 정하기(onDeterminingFilename)를 듣는 동안에는 크롬이 확장들이 download()에 준 이름을 쓰지 않으므로,
 * 탁본은 받기 전에 이름을 적어 두고(intend) 듣는 쪽이 그 이름을 그대로 돌려준다. */

export const segs = p => String(p || '').normalize('NFC').split(/[\\/]+/).filter(Boolean);
/** 나눠 넣을 위치인가: 마지막 폴더 이름이 「수신함」으로 끝난다(04_수신함 등) */
export const isInbox = root => { const s = segs(root); return s.length > 0 && /수신함$/.test(s[s.length - 1].trim()); };
export const CAP_SPLIT = '탁본', CAP_OLD = 'takbon', DL_SPLIT = '다운로드';

export async function rootNow() {
  try { const { dlRoot } = await chrome.storage.local.get('dlRoot'); return dlRoot && dlRoot.path ? dlRoot : null; } catch { return null; }
}
export async function setRoot(path, how) {
  const cur = await rootNow();
  if (cur && cur.path.normalize('NFC').toLowerCase() === path.normalize('NFC').toLowerCase()) return false;
  await chrome.storage.local.set({ dlRoot: { path, how, at: Date.now() } });
  return true;
}

/** 끝난 다운로드의 절대 경로와, 위치 기준으로 준 상대 경로에서 위치를 거꾸로 구한다.
 *  폴더 부분만 맞춰 본다(같은 이름이 있어 「 (1)」이 붙어도). 폴더가 안 맞으면(묻는 창에서 다른 곳을 골랐으면) ''. */
export function rootFrom(abs, rel) {
  const a = segs(abs), r = segs(rel);
  if (!a.length || !r.length || a.length < r.length + 1) return '';
  const dirA = a.slice(0, -1), dirR = r.slice(0, -1);
  for (let i = 1; i <= dirR.length; i++) if (dirA[dirA.length - i].toLowerCase() !== dirR[dirR.length - i].toLowerCase()) return '';
  let s = String(abs).normalize('NFC').replace(/[\\/]+$/, '');
  for (let i = 0; i <= dirR.length; i++) s = s.replace(/[\\/][^\\/]*$/, '');   // 파일 이름 + 상대 경로의 폴더만큼 떼어 낸다
  return s;
}

/* 탁본 자신의 다운로드에 줄 이름 — URL마다 적어 두고 듣는 쪽 · 끝난 뒤 위치 따라가기에서 읽는다 */
const KEY = url => 'dl:' + url;
export async function intend(url, filename, extra = {}) {
  try { await chrome.storage.session.set({ [KEY(url)]: { filename, at: Date.now(), ...extra } }); } catch { }
}
export async function intentOf(url) {
  try { const k = KEY(url), o = await chrome.storage.session.get(k); return o[k] || null; } catch { return null; }
}
export async function dropIntent(url) { try { await chrome.storage.session.remove(KEY(url)); } catch { } }

/** 탁본이 받을 때 쓴다: 적어 두고 → 받는다. 나눠 넣기를 듣지 않을 때는 크롬이 filename을 그대로 쓴다 */
export async function ownDownload(opts) {
  await intend(opts.url, opts.filename, { conflict: opts.conflictAction || 'uniquify', saveAs: !!opts.saveAs });
  return chrome.downloads.download(opts);
}

/** 확장 페이지(편집기 · 설정)에서: 지금 나눠 넣는가. 위치를 아직 모르면 배경에 한 번 알아보게 한다 */
export async function inboxNow() {
  const { inboxSplit } = await chrome.storage.sync.get('inboxSplit').catch(() => ({}));
  if (!inboxSplit) return { split: false, root: '' };   // 나눠 넣기를 켜지 않았으면 위치 이름이 무엇이든 그대로
  let r = await rootNow();
  if (!r) { try { await chrome.runtime.sendMessage({ t: 'fs.inbox', probe: true }); } catch { } r = await rootNow(); }
  return { split: !!r && isInbox(r.path), root: r ? r.path : '' };
}
/** 사람에게 보일 경로: <위치>\<칸>(구분자는 위치가 쓰는 것으로) */
export const sepOf = root => /\\/.test(root) || /^[A-Za-z]:/.test(root) ? '\\' : '/';
export function joinPath(root, ...names) {
  if (!root) return '';
  return [String(root).replace(/[\\/]+$/, ''), ...names].join(sepOf(root));
}
