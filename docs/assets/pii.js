/* 개인정보로 보이는 글자 찾기 — 규칙 한 벌.
 * 캡처하는 페이지(content.js)와 확장 화면(claude.js · editor.js)이 같은 규칙을 쓰게 전역에 둔다.
 * 찾은 글자는 이 함수 밖으로 내보내지 않는다: 쓰는 쪽은 자리(시작 · 끝)와 종류만 받는다. */
globalThis.TAKBON_PII = (() => {
  const D = '[-\\u2010-\\u2015.\\s]';                    // 번호 사이: 하이픈(긴 줄표 포함) · 점 · 빈칸
  /* 나라마다 국가번호 뒤에 오는 자릿수(짧은 것-긴 것:국가번호들). 국제 표준 번호 계획을 정리한 libphonenumber의 값을 옮겼다.
   * 1(북미)과 82(한국)는 모양이 정해져 있어 아래 규칙에 따로 둔다 */
  const LEN = {};
  for (const g of '8-8:45 47 65 216 222 223 226 227 228 232 235 236 253 257 266 268 350 356 357 370 371 373 374 382 386 389 502 503 504 505 506 509 591 598 689 852 853 965 968 973 974 993|9-9:27 33 34 41 56 61 93 94 211 212 218 221 233 237 240 242 244 245 249 251 255 256 260 261 262 263 351 375 380 420 590 594 596 966 992 994 995 996 998|8-9:32 36 51 66 213 224 250 258 264 355 377 385 387 593 855 886 962 963 970 971|7-7:238 239 246 248 269 291 297 501 592 673 674 679 680 691 692 960|8-10:20 57 60 64 378 850 856 964 976 977|7-9:46 48 220 231 254 265 354 423 595 967|7-8:230 241 267 372 507 599 670 675 961 975|10-10:7 30 52 58 90 91 225 229 234|6-9:40 252 359 376 421 508|7-10:53 63 95 98 243 353 880|6-6:298 299 672 681 687|9-10:44 81 84 92|5-7:676 677 678 683 688 690|5-5:247 290 500 682|10-11:54 55 86|7-12:43 49 62 381|6-10:358 685|8-12:383 972|9-11:31|6-12:39|5-11:352|6-7:597|5-8:686 907'.split('|')) { const [k, v] = g.split(':'); for (const c of v.split(' ')) LEN[c] = k.split('-').map(Number); }
  const CC = Object.keys(LEN).sort((a, b) => b.length - a.length).join('|');
  const H = '[-\\u2010-\\u2015.]', AREA = '[2-9](?!11)[0-8]\\d', EXCH = '[2-9](?!11)\\d\\d';
  const RULES = [
    ['secret', /\b(?:sk|pk|rk)[-_](?:ant[-_]|live[-_]|test[-_]|proj[-_])?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}|\bAKIA[0-9A-Z]{16}\b|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}|\b(?:sbp|sb_secret|sb_publishable|re|xox[bap])[-_][A-Za-z0-9_-]{16,}|\b[A-Fa-f0-9]{40,}\b/g],
    ['email', /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,6}[A-Za-z]{2,24}(?![A-Za-z0-9-])/g],
    ['rrn', /(?<!\d)\d{6}\s?[-\u2010-\u2015]\s?[1-8]\d{6}(?!\d)|(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?[1-8]\d{6}(?!\d)/g],
    ['card', /(?<!\d)\d{4}(?:[-\u2010-\u2015\s]\d{4}){3,5}(?!\d)|(?<!\d)[3-69]\d{14,15}(?!\d)/g],
    ['phone', new RegExp(`(?<![A-Za-z0-9+])[+\\uff0b](${CC})${D}{0,2}(?:\\(\\d{1,5}\\)${D}{0,2}|\\((?=\\d{5,9}\\)))?\\d{1,13}(?:(?:${D}{1,3}|${D}?\\(|\\)${D}?)\\d{1,8}){0,6}(?!\\d)`, 'g'), 'world'],
    ['phone', new RegExp(`(?<!\\d)(?:\\+82${D}{0,3}\\(?0?\\)?|\\(?0)1[016789]\\)?${D}{0,3}\\d{3,4}${D}{0,3}\\d{4}(?!\\d)|(?<!\\d)(?:\\+82${D}{0,3}(?:2|[3-6]\\d|70)|\\(?0(?:2|70|50\\d|[3-6]\\d))(?:\\)${D}{0,2}|${D}{1,3})\\d{3,4}${D}{1,3}\\d{4}(?!\\d)`, 'g')],
    /* 미국 · 캐나다: +1이나 괄호가 있으면 빈칸으로 나뉜 것도, 없으면 하이픈 · 점으로 나뉜 것만(빈칸으로 나뉜 숫자는 표의 값일 때가 많다) */
    ['phone', new RegExp(`(?<![A-Za-z0-9+]|[A-Za-z0-9]${H})(?:[+\\uff0b]1${D}{0,2}\\(?${AREA}\\)?${D}{0,2}${EXCH}${D}{0,2}|(?:1${D}{1,2})?\\(${AREA}\\)${D}{0,2}${EXCH}${D}{1,2}|(?:1${H})?${AREA}(${H})${EXCH}\\1)\\d{4}(?!\\d|${H}\\d)`, 'g')],
    ['phone', new RegExp(`(?<!\\d)(?:1 )?${AREA} ${EXCH} \\d{4}(?!\\d)`, 'g'), 'said'],
    ['ip', /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.]\d|\d)/g],
    ['account', /(?<!\d)\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,8}){0,2}(?!\d)/g],
    ['passport', /(?<![A-Za-z0-9])[MSROD]\d{3}(?:\d|[A-Z])\d{4}(?![A-Za-z0-9])/g]
  ];
  const digits = s => s.replace(/\D/g, '');
  const luhn = s => { let n = 0; for (let i = 0; i < s.length; i++) { let d = +s[s.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } n += d; } return n % 10 === 0; };
  const rrnOk = s => { const w = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5]; let n = 0; for (let i = 0; i < 12; i++) n += +s[i] * w[i]; const c = (11 - n % 11) % 10, last = +s[12]; return c === last || (c + 2) % 10 === last; };   // 외국인등록번호는 끝자리에 2를 더한다
  const bizOk = s => { const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]; let n = 0; for (let i = 0; i < 9; i++) n += +s[i] * w[i]; n += Math.floor(+s[8] * 5 / 10); return (10 - n % 10) % 10 === +s[9]; };
  const DATE = /^(?:19|20)\d{2}-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12]\d|3[01])(?:-|$)/;
  const FILEISH = /\.(?:png|jpe?g|gif|webp|svg|avif|js|css|ts|mjs|json|html?)$/i;
  const HEAD = new RegExp(`^.(${CC})`), SAID = /(?:tel|phone|mobile|cell|call|fax|contact|전화|연락처)(?: ?(?:no\.?|number|번호))?[\s:.]{1,3}$/i;
  const DAY = new RegExp(`^(?:19|20)\\d{2}${D}{1,2}(?:0?[1-9]|1[0-2])${D}{1,2}(?:0?[1-9]|[12]\\d|3[01])(?!\\d)`);
  const UNIT = /^\s?(?:원|만|억|천|명|개|건|회|점|위|배|초|분|%|％|KRW|USD|EUR|JPY|[,.:]\d)/;
  /** 국제 번호: 뒤에 붙은 다른 숫자를 떼고 번호의 길이를 준다. 번호가 아니면 0 */
  function world(m, text, at) {
    const cc = m.match(HEAD)[1], head = 1 + cc.length, [min, max] = LEN[cc], body = m.slice(head), lead = body.match(/^\D*/)[0].length;
    if (DAY.test(body.slice(lead)) || DAY.test(body.replace(/^\d{1,2}\D{1,2}/, ''))) return 0;      // +30 2026-12-22 · +845 2026.12.22
    if (/^.\d+[.]\d+$/.test(m) && (body[0] !== '.' || /^(?:[A-Za-z%]|\s?[,;/]?\s?[-+]?\d+\.\d)/.test(text.slice(at + m.length, at + m.length + 8)))) return 0;   // +35236450.6 · 위도와 경도(+40.7127753, -74.0059728). +44.2079460958은 도메인 등록 정보의 전화번호 꼴
    const zero = /^\D*0/.test(body), trunk = zero && !/^(?:39|225|229|241|242|378)$/.test(cc) ? 1 : 0;                 // +44 (0)20 …, +44 020 …: 국내에서만 거는 0
    if (trunk && !/^\D*(?:0\)|0\d{0,4}\D)/.test(body)) return 0;                        // +950000000 같은 증가량
    let end = m.length;
    for (;;) {
      const n = digits(m.slice(head, end)).length - trunk;
      if (n < min) return 0;
      if (n <= max) break;
      const cut = m.slice(head, end).match(/^(.*\d)\D+\d+\)?$/s); if (!cut) return 0;
      end = head + cut[1].length;
    }
    if (!/\D/.test(body) && (m.length < 10 || UNIT.test(text.slice(at + end, at + end + 5)))) return 0;   // +3521234, +4412345678원: 띄지 않은 짧은 수나 단위가 붙은 수는 늘어난 양일 때가 많다
    return end;
  }
  /* 모양은 맞지만 개인정보가 아닌 것을 거른다. 숫자를 주면 그 길이까지만 번호다 */
  function fine(type, m, text, at, kind) {
    if (kind === 'world') return world(m, text, at);
    if (kind === 'said') return SAID.test(text.slice(Math.max(0, at - 24), at));   // 빈칸으로만 나뉜 번호는 앞에 전화를 뜻하는 말이 있을 때만
    const n = digits(m);
    switch (type) {
      case 'secret': return /\d/.test(m) && /[A-Za-z]/.test(m);            // re_engagement_campaign 같은 낱말 묶음 제외
      case 'email': return !FILEISH.test(m);                               // icon@2x.png
      case 'rrn': return /[-\u2010-\u2015]/.test(m) || (rrnOk(n) && !(+n.slice(0, 2) <= 26 && /[1256]/.test(n[6])));   // 하이픈이 없으면 검증식과 태어난 해까지 맞아야(13자리 시각값과 구별)
      case 'card': return n.length === m.length ? luhn(n) : true;
      case 'ip': {
        const o = m.split('.').map(Number);
        if (o.every(x => x < 20) || m === '127.0.0.1' || m === '0.0.0.0' || o[0] === 255) return false;   // 버전 번호 · 자기 자신 · 넷마스크
        return !/(?:\b(?:v|ver\.?|version)|버전)[\s:]*$/i.test(text.slice(Math.max(0, at - 12), at));
      }
      case 'account':
        if (n.length < 9 || DATE.test(m) || /^97[89]-/.test(m)) return false;                               // 짧은 번호 · 날짜 · ISBN
        return !(/^\d{3}-\d{2}-\d{5}$/.test(m) && bizOk(n));                                                 // 사업자등록번호는 공개 정보
      case 'passport': return /여권|passport/i.test(text);
    }
    return true;
  }
  /* 내 단어: 사용자가 설정에 적어 둔 이름 · 프로젝트명. 띄어쓰기와 대소문자는 달라도 되고, 영어 · 숫자는 낱말 전체가 같아야 한다 */
  let WORDS = null;
  const wordRe = w => {
    const s = w.normalize('NFC').replace(/\s+/g, ' ').trim(); if ([...s].length < 2) return '';
    const esc = c => c === ' ' ? '\\s*' : c.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&'), loose = (s.match(/[가-힣]/g) || []).length >= 4;
    const body = [...s].map((c, i, a) => esc(c) + (loose && /[가-힣]/.test(c) && /[가-힣]/.test(a[i + 1] || '') ? '\\s?' : '')).join('');
    return (/^[A-Za-z0-9]/.test(s) ? '(?<![A-Za-z0-9])' : '') + body + (/[A-Za-z0-9]$/.test(s) ? '(?![A-Za-z0-9])' : '');
  };
  function setWords(list) { const r = (list || []).map(String).sort((a, b) => b.length - a.length).map(wordRe).filter(Boolean); WORDS = r.length ? new RegExp(r.join('|'), 'giu') : null; }
  const hasWord = s => { if (!WORDS) return false; WORDS.lastIndex = 0; return WORDS.test(s); };
  /** 글에서 개인정보로 보이는 자리: [[종류, 시작, 끝], …]. skip = 찾지 않을 종류 */
  function find(text, skip) {
    const out = [];
    for (const [type, re, kind] of RULES) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(text))) {
        const a = m.index, ok = fine(type, m[0], text, a, kind); if (!ok) continue;
        const b = a + (ok === true ? m[0].length : ok); re.lastIndex = b;
        if (!out.some(r => a < r[2] && b > r[1])) out.push([type, a, b]);
      }
    }
    if (WORDS) { WORDS.lastIndex = 0; let m; while ((m = WORDS.exec(text))) { const a = m.index, b = a + m[0].length; if (!out.some(r => a < r[2] && b > r[1])) out.push(['word', a, b]); } }   // 다른 규칙이 찾은 자리와 겹치면 그쪽을 따른다
    return skip && skip.length ? out.filter(r => !skip.includes(r[0])) : out;   // 뺀 종류도 먼저 찾아 두어야 다른 종류로 잘못 잡히지 않는다
  }
  const dots = s => s.replace(/[A-Za-z0-9]/g, '•');
  const KEYS = /([?&#](?:token|access_token|id_token|refresh_token|key|api_key|apikey|secret|password|passwd|pw|auth|session|sessionid|sig|signature|code)=)[^&#\s]+/gi;
  /** 글로 나가는 정보(설명 글 · 낙관 · 파일 이름)에서 개인정보를 •로 가린다 */
  function mask(text) {
    if (!text) return text;
    let s = '', at = 0;
    for (const [ty, a, b] of find(text).sort((x, y) => x[1] - y[1])) { s += text.slice(at, a) + (ty === 'word' ? text.slice(a, b).replace(/\S/gu, '•') : dots(text.slice(a, b))); at = b; }
    s += text.slice(at);
    return s.replace(/[A-Za-z0-9._+-]{1,64}%40(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,24}/gi, dots).replace(KEYS, '$1•••');
  }
  /** 주소에 개인정보가 들어 있는가(PDF 링크로 남기지 않으려고 본다) */
  function inUrl(href) {
    let s = href; try { s = decodeURIComponent(href); } catch { }
    return find(s, ['ip', 'account', 'passport']).some(([t, a, b]) => t !== 'secret' || !/^[A-Fa-f0-9]+$/.test(s.slice(a, b)))   // 커밋 주소의 해시는 비밀 키가 아니다
      || /[?&#](?:token|access_token|id_token|refresh_token|api_key|apikey|secret|password|passwd|session|sessionid)=/i.test(s);
  }
  return { find, mask, inUrl, setWords, hasWord, TYPES: [...new Set(RULES.map(r => r[0]))] };
})();
