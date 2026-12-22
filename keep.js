/* 도록에 가린 그림만 남기기 — 편집기(원본 지우기)와 배경(바로 복사)이 함께 쓴다 */
import { get, put, OUTBOX } from './db.js';
import './pii.js';
const PII = globalThis.TAKBON_PII;
const blobOf = (c, type, quality) => c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise(r => c.toBlob(r, type, quality));

/** 도록에 보일 작은 그림 */
export async function thumbOf(first) {
  const tw = 360, th = Math.max(1, Math.min(440, Math.round(first.height * tw / first.width)));
  const c = new OffscreenCanvas(tw, th);
  c.getContext('2d').drawImage(first, 0, 0, first.width, Math.round(th * first.width / tw), 0, 0, tw, th);
  return c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
}
const veil = v => typeof v === 'string' ? PII.mask(v) : Array.isArray(v) ? v.map(veil) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, veil(x)])) : v;

/** rec의 원본을 canvases(가린 그림)로 바꿔 넣는다. 작은 그림 · 제목 · 주소 · 요소 정보에 남은 것도 함께 지운다.
 *  more: 바뀐 자리(pii · open · links · range). 그사이 도록에서 지운 캡처는 되살리지 않는다 */
export async function keepCovered(rec, canvases, more = {}) {
  const parts = []; for (const c of canvases) parts.push(await blobOf(c, 'image/png'));
  const out = { ...rec, pii: [], open: [], ...more, parts, thumb: await thumbOf(canvases[0]), width: canvases[0].width, height: canvases.reduce((n, c) => n + c.height, 0), covered: 1, title: veil(rec.title || ''), url: veil(rec.url || '') };
  out.links = (out.links || []).filter(l => !PII.inUrl(l.href));
  if (out.el) { const { text, html, ...rest } = out.el; out.el = veil(rest); }      // 가린 이름이 글자로 남지 않게 글자와 HTML은 통째로 뺀다
  if (!await get(rec.id)) return out;
  await put(out);
  const ob = await get(OUTBOX);                                                    // 팝업에 보이는 작은 그림도 같은 것으로
  if (ob && ob.recId === rec.id) await put({ ...ob, thumb: out.thumb, title: out.title, url: out.url });
  return out;
}
