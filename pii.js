/* 개인정보로 보이는 글자 찾기 — 규칙 한 벌.
 * 캡처하는 페이지(content.js)와 확장 화면(claude.js · editor.js)이 같은 규칙을 쓰게 전역에 둔다.
 * 찾은 글자는 이 함수 밖으로 내보내지 않는다: 쓰는 쪽은 자리(시작 · 끝)와 종류만 받는다. */
globalThis.TAKBON_PII = (() => {
  const D = '[-\\u2010-\\u2015.\\s]';                    // 번호 사이: 하이픈(긴 줄표 포함) · 점 · 빈칸
  const RULES = [
    ['secret', /\b(?:sk|pk|rk)[-_](?:ant[-_]|live[-_]|test[-_]|proj[-_])?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}|\bAKIA[0-9A-Z]{16}\b|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}|\b(?:sbp|sb_secret|sb_publishable|re|xox[bap])[-_][A-Za-z0-9_-]{16,}|\b[A-Fa-f0-9]{40,}\b/g],
    ['email', /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,6}[A-Za-z]{2,24}(?![A-Za-z0-9-])/g],
    ['rrn', /(?<!\d)\d{6}\s?[-\u2010-\u2015]\s?[1-8]\d{6}(?!\d)|(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?[1-8]\d{6}(?!\d)/g],
    ['card', /(?<!\d)\d{4}(?:[-\u2010-\u2015\s]\d{4}){3,5}(?!\d)|(?<!\d)[3-69]\d{14,15}(?!\d)/g],
    ['phone', new RegExp(`(?<!\\d)(?:\\+82${D}{0,3}\\(?0?\\)?|\\(?0)1[016789]\\)?${D}{0,3}\\d{3,4}${D}{0,3}\\d{4}(?!\\d)|(?<!\\d)(?:\\+82${D}{0,3}(?:2|[3-6]\\d|70)|\\(?0(?:2|70|50\\d|[3-6]\\d))(?:\\)${D}{0,2}|${D}{1,3})\\d{3,4}${D}{1,3}\\d{4}(?!\\d)`, 'g')],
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
  /* 모양은 맞지만 개인정보가 아닌 것을 거른다 */
  function fine(type, m, text, at) {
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
  /** 글에서 개인정보로 보이는 자리: [[종류, 시작, 끝], …]. skip = 찾지 않을 종류 */
  function find(text, skip) {
    const out = [];
    for (const [type, re] of RULES) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(text))) {
        const a = m.index, b = a + m[0].length;
        if (!fine(type, m[0], text, a) || out.some(r => a < r[2] && b > r[1])) continue;
        out.push([type, a, b]);
      }
    }
    return skip && skip.length ? out.filter(r => !skip.includes(r[0])) : out;   // 뺀 종류도 먼저 찾아 두어야 다른 종류로 잘못 잡히지 않는다
  }
  const dots = s => s.replace(/[A-Za-z0-9]/g, '•');
  const KEYS = /([?&#](?:token|access_token|id_token|refresh_token|key|api_key|apikey|secret|password|passwd|pw|auth|session|sessionid|sig|signature|code)=)[^&#\s]+/gi;
  /** 글로 나가는 정보(설명 글 · 낙관 · 파일 이름)에서 개인정보를 •로 가린다 */
  function mask(text) {
    if (!text) return text;
    let s = '', at = 0;
    for (const [, a, b] of find(text).sort((x, y) => x[1] - y[1])) { s += text.slice(at, a) + dots(text.slice(a, b)); at = b; }
    s += text.slice(at);
    return s.replace(/[A-Za-z0-9._+-]{1,64}%40(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,24}/gi, dots).replace(KEYS, '$1•••');
  }
  /** 주소에 개인정보가 들어 있는가(PDF 링크로 남기지 않으려고 본다) */
  function inUrl(href) {
    let s = href; try { s = decodeURIComponent(href); } catch { }
    return find(s, ['ip', 'account', 'passport']).some(([t, a, b]) => t !== 'secret' || !/^[A-Fa-f0-9]+$/.test(s.slice(a, b)))   // 커밋 주소의 해시는 비밀 키가 아니다
      || /[?&#](?:token|access_token|id_token|refresh_token|api_key|apikey|secret|password|passwd|session|sessionid)=/i.test(s);
  }
  return { find, mask, inUrl, TYPES: RULES.map(r => r[0]) };
})();
