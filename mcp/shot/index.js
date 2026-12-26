'use strict';
/* 찾아서 가리고 찍기 — Playwright의 Chromium 페이지에서 개인정보와 링크를 찾아 가린 그림을 만든다.
 * 네트워크와 파일을 쓰지 않는다(page.js를 읽는 것 말고는). 찾은 글자와 자리, 가리기 전 그림은 돌려주지 않는다 */
const { readFileSync } = require('fs');
const { join } = require('path');

const TYPES = Object.freeze(['phone', 'email', 'messenger', 'link', 'name', 'address', 'birth', 'rrn', 'card', 'account', 'passport', 'license', 'ip', 'password', 'secret']);
const MAX_SIDE = 16000, TRIES = 4;
let PAGE = null;

const TEXT = {
  BAD_PAGE: 'shoot() needs a Playwright page running on Chromium.',
  BAD_OPTION: '',
  NO_TARGET: 'The target was not found, or it is not visible.',
  MANY_TARGETS: 'The selector matches more than one element. Use a narrower selector or pass a Locator such as page.locator(...).first().',
  TOO_BIG: 'The area is too large to check and capture in one image.',
  PAGE_CHANGED: 'The page navigated or closed while it was being captured.',
  TIMEOUT: 'The capture did not finish in time.',
  FAILED: 'The capture failed.'
};
class TakbonError extends Error {
  constructor(code, detail) { super(detail || TEXT[code]); this.name = 'TakbonError'; this.code = code; }
}
const bad = m => new TakbonError('BAD_OPTION', m);
const num = v => typeof v === 'number' && Number.isFinite(v);

function readOptions(o) {
  if (o === undefined) o = {};
  if (o === null || typeof o !== 'object') throw bad('Options must be an object.');
  const known = ['target', 'hide', 'words', 'type', 'quality', 'color', 'timeout'], odd = Object.keys(o).find(k => !known.includes(k));
  if (odd) throw bad(`Unknown option "${odd}". Options: ${known.join(', ')}.`);
  const { target, hide = 'all', words = [], type = 'jpeg', quality = 85, color = '#1f1f1f', timeout = 30000 } = o;
  if (hide !== 'all' && !Array.isArray(hide)) throw bad('hide must be "all" or an array of types.');
  if (hide !== 'all') for (const t of hide) if (!TYPES.includes(t)) throw bad(`Unknown type in hide. Types: ${TYPES.join(', ')}.`);
  if (!Array.isArray(words)) throw bad('words must be an array of strings.');
  words.forEach((w, i) => { if (typeof w !== 'string' || [...w.trim()].length < 2) throw bad(`words[${i}] must be a string of at least 2 characters.`); });   // 낱말 자체는 오류 문구에 넣지 않는다
  if (type !== 'jpeg' && type !== 'png') throw bad('type must be "jpeg" or "png".');
  if (!num(quality) || quality < 1 || quality > 100) throw bad('quality must be a number from 1 to 100.');
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) throw bad('color must be an opaque color such as "#1f1f1f".');
  if (!num(timeout) || timeout <= 0) throw bad('timeout must be a positive number of milliseconds.');
  const rect = target && typeof target === 'object' && typeof target.boundingBox !== 'function';
  if (rect && !(num(target.x) && num(target.y) && num(target.width) && num(target.height) && target.width > 0 && target.height > 0)) throw bad('target must be a selector, a Locator, or { x, y, width, height }.');
  if (target !== undefined && !rect && !(typeof target === 'string' && target.trim()) && !(target && typeof target.boundingBox === 'function')) throw bad('target must be a selector, a Locator, or { x, y, width, height }.');
  return { target, rect, skip: hide === 'all' ? [] : TYPES.filter(t => !hide.includes(t)), words, mime: `image/${type}`, type, quality: quality / 100, color, timeout };
}

const busy = new WeakMap();
/** 페이지에서 찾아 가린 그림을 만든다. 한 페이지에서는 한 번에 하나씩 */
function shoot(page, options) {
  if (!page || typeof page.context !== 'function' || typeof page.locator !== 'function') return Promise.reject(new TakbonError('BAD_PAGE'));
  let o; try { o = readOptions(options); } catch (e) { return Promise.reject(e); }
  const run = (busy.get(page) || Promise.resolve()).then(() => work(page, o));
  busy.set(page, run.catch(() => {}));
  return run;
}

async function work(page, o) {
  const until = Date.now() + o.timeout, left = () => Math.max(1, until - Date.now());
  let cdp = null, world = null, rate = 0, gone = false, leave = null;
  /* 다른 페이지로 넘어가거나 닫히면 답이 오지 않는 채로 기다리지 않게 */
  const away = new Promise((_, no) => { leave = () => { gone = true; no(new TakbonError('PAGE_CHANGED')); }; }); away.catch(() => {});
  page.on('close', leave); page.on('crash', leave);
  /* 바깥에서 온 오류 문구에는 페이지의 글이 섞일 수 있으므로 그대로 넘기지 않는다 */
  const guard = (job, code) => {
    let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new TakbonError('TIMEOUT')), left()); });
    return Promise.race([job, late, away]).catch(async e => {
      if (e.code !== 'PAGE_CHANGED' && e.code !== 'TIMEOUT' && !gone) await new Promise(r => setTimeout(r, 120));   // 넘어가는 중이면 실패가 먼저 오기도 한다
      if (gone) throw new TakbonError('PAGE_CHANGED');
      if (e instanceof TakbonError) throw e;
      const m = String(e && e.message || '');
      if (/context (?:with specified id|was destroyed)|Cannot find context|Target (?:page|closed)|has been closed|Session closed|detached|navigat/i.test(m)) throw new TakbonError('PAGE_CHANGED');
      throw new TakbonError(/timeout/i.test(m) && Date.now() >= until - 50 ? 'TIMEOUT' : code || 'FAILED');
    }).finally(() => clearTimeout(timer));
  };
  const send = (m, p) => guard(cdp.send(m, p));
  const call = async (name, ...args) => {
    const r = await send('Runtime.callFunctionOn', { functionDeclaration: 'function (name, ...args) { return TAKBON_SHOT[name](...args); }', executionContextId: world, arguments: [name, ...args].map(value => ({ value })), returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) await guard(Promise.reject(new TakbonError('FAILED')));
    return r.result.value;
  };
  const check = async s => { if (s === 'big') throw new TakbonError('TOO_BIG'); if (s === 'fail') await guard(Promise.reject(new TakbonError('FAILED'))); return s; };
  try {
    try { cdp = await guard(page.context().newCDPSession(page)); } catch (e) { throw page.isClosed && page.isClosed() ? new TakbonError('PAGE_CHANGED') : e.code === 'TIMEOUT' ? e : new TakbonError('BAD_PAGE'); }
    cdp.on('Page.frameNavigated', e => { if (!e.frame.parentId) leave(); }); await send('Page.enable');
    /* 페이지의 스크립트가 볼 수도 바꿀 수도 없는 자리에서 찾는다 */
    const { frameTree } = await send('Page.getFrameTree');
    world = (await send('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: 'takbon' })).executionContextId;
    const loaded = await send('Runtime.evaluate', { expression: PAGE || (PAGE = readFileSync(join(__dirname, 'page.js'), 'utf8')) + '\n;0', contextId: world, returnByValue: true });
    if (loaded.exceptionDetails) throw new TakbonError('FAILED');
    if (o.target && !o.rect) await bring(page, o, guard, left);
    await openClosed(send, world);
    /* CSS 움직임과 전환을 멈춘다(스크립트로 움직이는 것은 page.js가 따라간다) */
    await call('ready'); await send('Animation.enable'); rate = (await send('Animation.getPlaybackRate')).playbackRate || 1; await send('Animation.setPlaybackRate', { playbackRate: 0 });
    await call('start', o.skip, o.words);

    for (let i = 1; ; i++) {
      const { box, beyond } = await area(page, o, send, guard);
      await check(await call('before', box));
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: beyond, clip: { ...box, scale: 1 } });
      const state = await check(await call('after', box));
      /* 그대로였으면 끝. 움직였으면 한 번 더 찍어 보고, 그래도 움직이면 지나간 자리를 모두 덮는다 */
      if (state !== 'still' && i < (state === 'moved' ? 2 : TRIES) && left() > 1500) { await new Promise(r => setTimeout(r, 60 * i * i)); continue; }
      const r = await call('paint', shot.data, box, o.mime, o.quality, o.color);
      if (!r) throw new TakbonError('FAILED');
      if (gone) throw new TakbonError('PAGE_CHANGED');
      const unread = r.unread, clean = !Object.keys(r.missed).length && !unread.images && !unread.frames;
      return { image: Buffer.from(r.data, 'base64'), type: o.type, width: r.width, height: r.height, masked: r.masked, missed: r.missed, unread, clean };
    }
  } finally {
    page.off('close', leave); page.off('crash', leave);
    const soon = job => { let t; return Promise.race([job, new Promise(r => { t = setTimeout(r, 1000); })]).catch(() => {}).finally(() => clearTimeout(t)); };
    if (rate) { await soon(cdp.send('Animation.setPlaybackRate', { playbackRate: rate })); await soon(call('end')); }
    if (cdp) await soon(cdp.detach());
  }
}
/* 요소를 찾아 화면으로 데려온다 */
async function bring(page, o, guard, left) {
  if (typeof o.target === 'string') {
    const all = page.locator(o.target);
    await guard(all.first().waitFor({ state: 'visible', timeout: left() }), 'NO_TARGET').catch(e => { throw e.code === 'PAGE_CHANGED' ? e : new TakbonError('NO_TARGET'); });
    if (await guard(all.count()) > 1) throw new TakbonError('MANY_TARGETS');
    o.el = all;
  } else o.el = o.target;
  const wait = { timeout: left() };
  await guard(o.el.scrollIntoViewIfNeeded(wait), 'NO_TARGET').catch(e => { throw e.code === 'PAGE_CHANGED' ? e : new TakbonError('NO_TARGET'); });
}

/* 찍을 네모(페이지 기준 CSS px, 정수)와, 지금 화면 밖까지 걸치는지 */
async function area(page, o, send, guard) {
  let b = o.rect ? o.target : null;
  if (o.el) b = await guard(o.el.boundingBox(), 'NO_TARGET');
  if (o.target && !b) throw new TakbonError('NO_TARGET');
  const m = await send('Page.getLayoutMetrics'), v = m.cssLayoutViewport, full = m.cssContentSize;
  if (!b) b = { x: 0, y: 0, width: v.clientWidth, height: v.clientHeight };
  const x = Math.max(0, Math.floor(b.x + v.pageX)), y = Math.max(0, Math.floor(b.y + v.pageY));
  const x2 = Math.min(Math.max(Math.ceil(full.width), v.pageX + v.clientWidth), Math.ceil(b.x + v.pageX + b.width)), y2 = Math.min(Math.max(Math.ceil(full.height), v.pageY + v.clientHeight), Math.ceil(b.y + v.pageY + b.height));
  const box = { x, y, width: Math.round(x2 - x), height: Math.round(y2 - y) };
  if (box.width < 1 || box.height < 1) throw new TakbonError('NO_TARGET');
  const dpr = (await send('Runtime.evaluate', { expression: 'devicePixelRatio', returnByValue: true })).result.value;
  const k = num(dpr) && dpr > 0 && dpr < 16 ? dpr : 1;
  if (box.width * k > MAX_SIDE || box.height * k > MAX_SIDE) throw new TakbonError('TOO_BIG');
  return { box, beyond: x < v.pageX || y < v.pageY || x2 > v.pageX + v.clientWidth || y2 > v.pageY + v.clientHeight };
}

/* 닫힌 섀도 루트는 페이지에서 열 수 없으므로 브라우저에 물어 넘겨준다 */
async function openClosed(send, world) {
  const { root } = await send('DOM.getDocument', { depth: -1, pierce: true }), ids = [], todo = [root];
  while (todo.length) {
    const n = todo.pop();
    for (const s of n.shadowRoots || []) { if (s.shadowRootType === 'closed') ids.push(s.backendNodeId); if (s.shadowRootType !== 'user-agent') todo.push(s); }
    if (n.children) for (const c of n.children) todo.push(c);
    if (n.contentDocument) todo.push(n.contentDocument);
  }
  for (const backendNodeId of ids.slice(0, 2000)) {
    const { object } = await send('DOM.resolveNode', { backendNodeId, executionContextId: world });
    await send('Runtime.callFunctionOn', { functionDeclaration: 'function () { TAKBON_CLOSED.set(this.host, this); }', objectId: object.objectId });
  }
}

exports.shoot = shoot;
exports.TYPES = TYPES;
exports.TakbonError = TakbonError;
