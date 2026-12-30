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
  /* 앞머리가 정해진 키들. 맨 끝은 이름 없는 긴 16진수 */
  const KEYED = [String.raw`\b(?:sk|pk|rk)[-_](?:ant[-_]|live[-_]|test[-_]|proj[-_])?[A-Za-z0-9_-]{16,}`, String.raw`\bgh[pousr]_[A-Za-z0-9]{20,}`, String.raw`\bgithub_pat_[A-Za-z0-9_]{20,}`, String.raw`\bA[KS]IA[0-9A-Z]{16}\b`, String.raw`\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}`, String.raw`\b(?:sbp|sb_secret|sb_publishable|re|xox[a-z]|xapp)[-_][A-Za-z0-9_-]{16,}`,
    String.raw`\bAIza[A-Za-z0-9_-]{33,60}`, String.raw`\bGOCSPX-[A-Za-z0-9_-]{20,}`, String.raw`\bya29\.[A-Za-z0-9_-]{20,}`,                    // Google
    String.raw`\b(?:npm|hf|gsk|ntn|whsec|dop_v1|shp(?:at|ca|pa|ss)|lin_api|npg|vercel_blob_rw|figd|sntry[su]|tvly|xai|r8)[-_][A-Za-z0-9_+\/=-]{24,}`, String.raw`\bgl(?:pat|ptt|dt|rt|cbt|soat|ft)-[A-Za-z0-9_.-]{20,}`, String.raw`\bpypi-[A-Za-z0-9_-]{40,}`,
    String.raw`https:\/\/hooks\.slack\.com\/(?:services|workflows|triggers)\/[A-Za-z0-9_\/-]{20,}`, String.raw`https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{20,}`, String.raw`\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}`, String.raw`(?<!\d)\d{8,10}:AA[A-Za-z0-9_-]{30,}`,
    String.raw`\b[A-Fa-f0-9]{40,}\b`];
  /* 이름=값: 비밀번호와 키는 모양이 정해져 있지 않으므로 앞에 붙은 이름을 본다 */
  const PW = 'pass(?:word|wd|phrase|code)|pwd|(?<![A-Za-z])pw|(?<=[_-])pass|비밀 ?번호|패스워드|비번|암호';
  const SK = 'secret(?:[ _-]?(?:access)?[ _-]?key)?|(?:api|access|account|private|encryption|signing|auth|master|service|role|anon|rest|admin|app)[ _-]?key|token|시크릿(?: ?키)?|토큰|(?:API|비밀|인증|액세스|엑세스|어드민|admin|javascript|앱) ?키';
  const SEP = '(?:_(?:base(?:64)?|b64|value))?\\d?["\'\\]]?[ \\t\\u00a0]{0,3}(?:=>|:=|[:=：])[ \\t\\u00a0]{0,3}(?:"([^"\\u0000\\n]{1,4000})"|\'([^\'\\u0000\\n]{1,4000})\'|`([^`\\u0000\\n]{1,4000})`|([^\\s"\'`\\u0000]{1,4000}))';
  const RULES = [
    ['secret', new RegExp(KEYED.join('|'), 'g')],
    ['secret', /-----BEGIN (?:[A-Z]+ ){0,3}PRIVATE KEY(?: BLOCK)?-----(?:[^-]|-(?!----))*(?:-----END (?:[A-Z]+ ){0,3}PRIVATE KEY(?: BLOCK)?-----)?/g, 'pem'],
    ['password', /(?<![A-Za-z0-9])[a-z][a-z0-9+.-]{1,15}:\/\/[^\s:@\/?#\u0000]{0,64}:([^\s@\/\u0000]{3,128})@(?=[\w[])/gi, 'url'],
    ['password', /\bcurl\b[^\n\u0000]{0,160}?\s(?:-u|--user)[ =]{1,2}["']?[^\s:"'\u0000]{1,64}:([^\s"'\u0000]{3,128})/g, 'url'],
    ['password', new RegExp(`(${PW})${SEP}`, 'gi'), 'set'],
    ['password', /--(?:pass(?:word|wd|phrase)?|pwd)[ \t]{1,2}()()()()([^\s"'`\u0000-][^\s"'`\u0000]{0,200})/g, 'set'],
    ['secret', new RegExp(`(${SK})${SEP}`, 'gi'), 'set'],
    ['secret', /\b(Bearer|Basic|KakaoAK)[ \t]{1,2}([A-Za-z0-9._~+\/=-]{8,4000})/g, 'auth'],
    ['email', /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,6}[A-Za-z]{2,24}(?![A-Za-z0-9-])/g],
    ['rrn', /(?<!\d)\d{6}\s?[-\u2010-\u2015]\s?[1-8]\d{6}(?!\d)|(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?[1-8]\d{6}(?!\d)/g],
    ['card', /(?<!\d)\d{4}(?:[-\u2010-\u2015\s]\d{4}){3,5}(?!\d)|(?<!\d)[3-69]\d{14,15}(?!\d)/g],
    ['phone', new RegExp(`(?<![A-Za-z0-9+])[+\\uff0b](${CC})${D}{0,2}(?:\\(\\d{1,5}\\)${D}{0,2}|\\((?=\\d{5,9}\\)))?\\d{1,13}(?:(?:${D}{1,3}|${D}?\\(|\\)${D}?)\\d{1,8}){0,6}(?!\\d)`, 'g'), 'world'],
    ['phone', new RegExp(`(?<!\\d)(?:\\+82${D}{0,3}\\(?0?\\)?|82-|\\(?0)1[016789]\\)?${D}{0,3}\\d{3,4}${D}{0,3}\\d{4}(?!\\d)|(?<!\\d)(?:\\+82${D}{0,3}(?:2|[3-6]\\d|70)|\\(?0(?:2|70|50\\d|[3-6]\\d))(?:\\)${D}{0,2}|${D}{1,3})\\d{3,4}${D}{1,3}\\d{4}(?!\\d)`, 'g')],
    /* 미국 · 캐나다: +1이나 괄호가 있으면 빈칸으로 나뉜 것도, 없으면 하이픈 · 점으로 나뉜 것만(빈칸으로 나뉜 숫자는 표의 값일 때가 많다) */
    ['phone', new RegExp(`(?<![A-Za-z0-9+]|[A-Za-z0-9]${H})(?:[+\\uff0b]1${D}{0,2}\\(?${AREA}\\)?${D}{0,2}${EXCH}${D}{0,2}|(?:1${D}{1,2})?\\(${AREA}\\)${D}{0,2}${EXCH}${D}{1,2}|(?:1${H})?${AREA}(${H})${EXCH}\\1)\\d{4}(?!\\d|${H}\\d)`, 'g')],
    ['phone', new RegExp(`(?<!\\d)(?:1 )?${AREA} ${EXCH} \\d{4}(?!\\d)`, 'g'), 'said'],
    ['ip', /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.]\d|\d)/g],
    ['license', /(?<![\d-])(?:1[1-9]|2[0-8])-\d{2}-\d{6}-\d{2}(?![\d-])|(?:서울|부산|경기|강원|충북|충남|전북|전남|경북|경남|제주|대구|인천|광주|대전|울산)[ ]?\d{2}-\d{6}-\d{2}(?![\d-])/g],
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
  /* ---------- 비밀번호 · 키의 값 ---------- */
  const HIDDEN = /[*•●○◦∙⋅·]{2,}|^(.)\1+$|x{4,}|\.{3}|…/i;                             // 이미 가려진 값
  const SAMPLE = /^(?:your|my|the|some|insert|enter|put|replace)[-_ ]|example|placeholder|change[-_ ]?(?:me|it|this)|dummy|sample|redacted|^<.*>?$|^\[.*\]?$|^\(|^\{.*\}?$|\$\{|\{\{|\$\(|^\$\w+$|^%\w+%$|^!\w+$/i;   // 예시 값 · 다른 곳에서 가져오는 값
  const PLAIN = /^(?:pass(?:word|wd|phrase|code)?|pwd|pw|secret|token|string|text|varchar|char|number|integer|boolean|object|array|required|optional|nullable|hidden|(?:secret|access)_?key|none|null|nil|true|false|yes|no|undefined|empty|default|enabled?|disabled?|unchanged|expired|forgot|confirm|invalid|incorrect|reset|change|update|show|hide|copy|edit|must|cannot|should|root|admin|user|username|postgres|mysql|test|plaintext|basic|bearer|encrypted|protected|private|public)$/i;
  const ISDAY = /^(?:19|20)\d{2}[-./]\d{1,2}[-./]\d{1,2}/, TAIL = /^(?:입니다|이에요|예요|이고|으로|로|를|을|야|임)/;
  /** 비밀번호(또는 키)로 보이는 만큼의 길이. 아니면 0. how: env = 대문자 이름과 = 로 적은 값, quoted = 따옴표 속, col = 비밀번호 열, input = 입력칸 */
  function looks(type, v, how = {}) {
    const ko = v.search(/[가-힣ㄱ-ㅎ]/); if (ko >= 0) { if (!TAIL.test(v.slice(ko)) && !(/\d/.test(v.slice(0, ko)) && /[A-Za-z]/.test(v.slice(0, ko)) && ko >= 6)) return 0; v = v.slice(0, ko); }
    const len = v.length, num = /\d/.test(v), abc = /[A-Za-z]/.test(v);
    if (len < 4 || HIDDEN.test(v) || SAMPLE.test(v) || PLAIN.test(v) || ISDAY.test(v)) return 0;
    if (!how.quoted && !how.env && !how.input && /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$|^[A-Za-z_$][\w$.]*[([]|^\/|\?\./.test(v)) return 0;   // form.password · getpass(…)
    if (/^\w+:\/\//.test(v)) return 0;
    if (!how.quoted && !how.env && !how.input && /^[A-Za-z][A-Za-z0-9]*(?:Key|Token|Secret|Password|Type|String|Config|Provider|Schema|Field)s?$/.test(v)) return 0;   // private_key: Ed25519PrivateKey
    if (type === 'secret') return len >= 10 && num && abc && !/\s/.test(v) && !/^(?:[~.]{0,2}\/[\w.-]+){2,}$/.test(v) && !(len < 32 && /^[a-z]+(?:[-_.][a-z]+)*(?:[-_.]?v?\d{1,2})?$/.test(v)) ? len : 0;
    if (how.input) return len;
    if (/\s/.test(v) && !(how.env && how.quoted)) return 0;
    if (/^\d+[-~–]\d+$|^\d+\/[a-z]|^0x[\da-f]+$/i.test(v) || /^(?:required|nullable|string|sometimes|min|max)[|:,]/i.test(v)) return 0;   // 8-20 · required|min:8
    if (/^[a-z_-]*pass(?:word|wd)?[a-z_-]*$/i.test(v)) return 0;                                                   // mysecretpassword 같은 설명서의 값
    if (how.env) return len;
    if (/^[A-Za-z_]\w*$/.test(v) && /pass(?:word|wd)|pwd|secret|token/i.test(v)) return 0;                      // password2 · db_password1
    if (num) return len;
    if (len < 6) return 0;
    if (/[!@#$%^&+=~]/.test(v)) return len;
    return (how.quoted || how.col) && len >= 8 && /^[a-z]+$/.test(v) ? len : 0;                                   // 글자뿐인 값은 안내 글과 구별하기 어렵다
  }
  /* 이름=값 하나를 보고 값의 자리를 준다 */
  function set(type, m, text, at) {
    const q = m[2] ?? m[3] ?? m[4], quoted = !!q; let v = q || m[5]; if (!v) return false;
    const from = m[0].length - v.length - (quoted ? 1 : 0), flag = m[1] === '', sep = m[0].slice(m[1].length, from);
    let b = at; while (b > 0 && at - b < 60 && /[\w.-]/.test(text[b - 1])) b--;
    const name = text.slice(b, at + m[1].length), code = !quoted && /,$/.test(v), env = !code && !/\s/.test(sep) && sep.includes('=') && !sep.includes('>') && ((/^[A-Z0-9_]+$/.test(name) && /[A-Z]/.test(name)) || name.startsWith('--')) || (flag && /\d/.test(v));
    if (!quoted) {
      const next = v.match(/&[\w.-]+=/) || (/[?&]/.test(text[b - 1] || '') && v.match(/&/)) || v.match(/;[A-Za-z][\w]*=?/) ; if (next) v = v.slice(0, next.index);   // 주소의 다음 항목 · 연결 문자열의 다음 항목
      v = v.replace(/[,;]+$/, ''); if (!env && !/[([{]/.test(v)) v = v.replace(/[)\]}>,;]+$/, '');
      if (/^(?:Bearer|Basic|KakaoAK)$/i.test(v)) return false;
    }
    if (/^secret$/i.test(m[1]) && text[at - 1] === ':') return false;                    // arn:…:secret:이름
    if (!quoted && !env && /^\s+=\s/.test(sep) && /^\d+$/.test(v)) return false;         // ER_NOT_VALID_PASSWORD = 1819
    const n = looks(type, v, { env: env && !/^[a-z_]\w*\(/.test(v), quoted }); return n ? [from, from + n] : false;
  }
  const UUID = /(?<![A-Za-z0-9])[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}(?![A-Za-z0-9])/i;
  const DIGEST = [40, 56, 64, 96, 128];                                                // 커밋 해시와 체크섬의 길이
  /* 앞말 · 머리말로 보아 주문 · 배송 · 문서에 붙은 번호인가 */
  const NUMBERED = /(?:(?:운송장|송장|등기)(?:\s?번호)?|(?:주문|예약|접수|승인|발주|반품|교환|거래|영수증|문서|택배|배송|청구서?|견적|티켓|문의|고지|전표|관리|추적|신청|사업자(?:등록)?|법인(?:등록)?)\s?(?:번호|코드|no\.?)|\b(?:order|tracking|invoice|waybill)(?:\s?(?:no|number|num|id|code)\b\.?)?|\b(?:shipment|shipping|booking|reservation|confirmation|receipt|reference|ref|ticket|case|rma|po|parcel|transaction|quote|delivery)\s?(?:(?:no|number|num|id|code)\b\.?|#))[\s:：#]*$/i;
  const LETTERED = /(?<![A-Za-z])(?!(?:KB|NH|IBK|SC|KEB|KDB|SHB|HANA|WOORI|KAKAO|TOSS|BANK|ACCT|ACCOUNT)[-_])[A-Za-z]{2,12}[-_]$/i;
  /* 모양은 맞지만 개인정보가 아닌 것을 거른다. 숫자를 주면 그 길이까지만, [시작, 끝]을 주면 그 사이만 해당한다 */
  function fine(type, M, text, at, kind) {
    const m = M[0];
    if (kind === 'set') return set(type, M, text, at);
    if (kind === 'url') { const a = m.lastIndexOf(M[1]); return HIDDEN.test(M[1]) || SAMPLE.test(M[1]) || PLAIN.test(M[1]) ? false : [a, a + M[1].length]; }
    if (kind === 'auth') { const v = M[2], known = /authorization["']?\s{0,3}[:=]\s{0,3}["']?$/i.test(text.slice(Math.max(0, at - 24), at)); return !HIDDEN.test(v) && !SAMPLE.test(v) && (known || M[1] === 'KakaoAK' || (v.length >= 16 && /\d/.test(v) && /[A-Za-z]/.test(v) && (M[1] !== 'Basic' || /=$/.test(v)))) && [m.length - v.length, m.length]; }
    if (kind === 'pem') { const all = /-----END [A-Z ]+-----$/.test(m) ? m : (m.match(/^-----BEGIN [A-Z ]+-----(?:(?:\s|\\n)*[A-Za-z0-9+\/=]{16,})+/) || [''])[0]; return /[A-Za-z0-9+\/]{40,}/.test(all) && all.length; }
    if (kind === 'world') return world(m, text, at);
    if (kind === 'said') return SAID.test(text.slice(Math.max(0, at - 24), at));   // 빈칸으로만 나뉜 번호는 앞에 전화를 뜻하는 말이 있을 때만
    const n = digits(m);
    switch (type) {
      case 'secret': if (DIGEST.includes(m.length) && /^[A-Fa-f0-9]+$/.test(m)) return false;             // 이름이 있으면 아래 「이름=값」 규칙이 잡는다
        return /\d/.test(m) && /[A-Za-z]/.test(m) && !/^sk-(?:ecdsa|ssh)-/.test(m);            // re_engagement_campaign 같은 낱말 묶음 제외
      case 'email': return !FILEISH.test(m);                               // icon@2x.png
      case 'rrn': if (/법인(?:등록)?\s?번호[\s:：]*$/.test(text.slice(Math.max(0, at - 14), at))) return false;   // 법인등록번호는 공개 정보
        return /[-\u2010-\u2015]/.test(m) || (rrnOk(n) && !(+n.slice(0, 2) <= 26 && /[1256]/.test(n[6])));   // 하이픈이 없으면 검증식과 태어난 해까지 맞아야(13자리 시각값과 구별)
      case 'card': return n.length === m.length ? luhn(n) : true;
      case 'ip': {
        const o = m.split('.').map(Number);
        if (o.every(x => x < 20) || m === '127.0.0.1' || m === '0.0.0.0' || o[0] === 255) return false;   // 버전 번호 · 자기 자신 · 넷마스크
        return !/(?:\b(?:v|ver\.?|version)|버전)[\s:]*$/i.test(text.slice(Math.max(0, at - 12), at));
      }
      case 'account':
        if (n.length < 9 || DATE.test(m) || /^97[89]-/.test(m)) return false;                               // 짧은 번호 · 날짜 · ISBN
        if (/^080-\d{3,4}-\d{4}$/.test(m) || /^20\d\d-(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])-\d+$/.test(m)) return false;   // 수신자 부담 번호 · 날짜로 시작하는 주문번호
        if (UUID.test(text.slice(Math.max(0, at - 36), at + 36))) { const u = text.slice(Math.max(0, at - 36), at + 36).match(UUID), a = Math.max(0, at - 36) + u.index; if (a <= at && a + u[0].length >= at + m.length) return false; }
        { const pre = text.slice(Math.max(0, at - 32), at); if (NUMBERED.test(pre) || LETTERED.test(pre)) return false; }
        return !(/^\d{3}-\d{2}-\d{5}$/.test(m) && bizOk(n));                                                 // 사업자등록번호는 공개 정보
      case 'passport': return /여권|passport/i.test(text);
    }
    return true;
  }
  /* 내 단어: 사용자가 설정에 적어 둔 이름 · 프로젝트명. 띄어쓰기와 대소문자는 달라도 되고, 영어 · 숫자는 낱말 전체가 같아야 한다 */
  let WORDS = null;
  const wordRe = w => {
    const s = w.normalize('NFC').replace(/\s+/g, ' ').trim(); if ([...s].length < 2) return '';
    const esc = c => c === ' ' ? '\\s*' : c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), loose = (s.match(/[가-힣]/g) || []).length >= 4;
    const body = [...s].map((c, i, a) => esc(c) + (loose && /[가-힣]/.test(c) && /[가-힣]/.test(a[i + 1] || '') ? '\\s?' : '')).join('');
    return (/^[A-Za-z0-9]/.test(s) ? '(?<![A-Za-z0-9])' : '') + body + (/[A-Za-z0-9]$/.test(s) ? '(?![A-Za-z0-9])' : '');
  };
  function setWords(list) { const r = (list || []).map(String).sort((a, b) => b.length - a.length).map(wordRe).filter(Boolean); WORDS = r.length ? new RegExp(r.join('|'), 'giu') : null; }
  const hasWord = s => { if (!WORDS) return false; WORDS.lastIndex = 0; return WORDS.test(s); };
  /* 전각 숫자 · 빼기 기호는 보통 글자로, 폭 없는 빈칸은 빼고 본다. at[i] = 고친 글의 i번째가 원래 글의 몇 번째였는가 */
  const ODD = /[０-９＋－．（）＠−]/g, ZERO = /[\u00ad\u200b-\u200d\u2060\ufeff]/, SAME = { '−': '-', '－': '-', '＋': '+', '．': '.', '（': '(', '）': ')', '＠': '@' };
  function tidy(text) {
    let s = text.replace(ODD, c => SAME[c] || String.fromCharCode(c.charCodeAt(0) - 0xfee0)), at = null;
    if (ZERO.test(s)) { at = []; let o = ''; for (let i = 0; i < s.length; i++) if (!ZERO.test(s[i])) { at.push(i); o += s[i]; } s = o; }
    return { s, at };
  }
  /** 글에서 개인정보로 보이는 자리: [[종류, 시작, 끝], …]. skip = 찾지 않을 종류 */
  function find(raw, skip) {
    const out = [], { s: text, at } = tidy(raw);
    for (const [type, re, kind] of RULES) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(text))) {
        const ok = fine(type, m, text, m.index, kind); if (!ok) { if (kind === 'set') re.lastIndex = m.index + m[1].length + 1; continue; }   // 값이 아니면 이름 바로 뒤부터 다시 본다
        const a = m.index + (Array.isArray(ok) ? ok[0] : 0), b = Array.isArray(ok) ? m.index + ok[1] : a + (ok === true ? m[0].length : ok); re.lastIndex = b;
        if (!out.some(r => a < r[2] && b > r[1])) out.push([type, a, b]);
      }
    }
    if (at) for (const r of out) { r[2] = at[r[2] - 1] + 1; r[1] = at[r[1]]; }
    const kept = skip && skip.length ? out.filter(r => !skip.includes(r[0])) : out;   // 뺀 종류도 먼저 찾아 두어야 다른 종류로 잘못 잡히지 않는다
    if (WORDS && !(skip || []).includes('word')) {                           // 내 단어: 다른 종류와 겹친 부분은 그쪽을 따르고, 나머지를 가린다
      WORDS.lastIndex = 0; let m; const own = [];
      while ((m = WORDS.exec(raw))) {
        let left = [[m.index, m.index + m[0].length]]; for (const [, a, b] of kept) left = left.flatMap(([x, y]) => a >= y || b <= x ? [[x, y]] : [[x, a], [b, y]].filter(r => r[1] > r[0]));
        for (const [x, y] of left) if (left.length === 1 && y - x === m[0].length || /[\p{L}\p{N}]/u.test(raw.slice(x, y))) own.push(['word', x, y]);
      }
      kept.push(...own);
    }
    return kept;
  }
  const dots = s => s.replace(/[A-Za-z0-9０-９]/g, '•');
  const KEYS = /([?&#](?:token|access_token|id_token|refresh_token|key|api_key|apikey|secret|password|passwd|pw|auth|session|sessionid|sig|signature|code)=)[^&#\s]+/gi;
  /** 글로 나가는 정보(설명 글 · 낙관 · 파일 이름)에서 개인정보를 •로 가린다 */
  function mask(text, hits = null) {
    if (!text) return text;
    let s = '', at = 0;
    for (const [ty, a, b] of (hits || find(text)).slice().sort((x, y) => x[1] - y[1])) { s += text.slice(at, a) + (/^(?:word|password|name|address)$/.test(ty) ? text.slice(a, b).replace(/\S/gu, '•') : dots(text.slice(a, b))); at = b; }
    s += text.slice(at);
    return s.replace(/[A-Za-z0-9._+-]{1,64}%40(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,24}/gi, dots).replace(KEYS, '$1•••');
  }
  /** 주소에 개인정보가 들어 있는가(PDF 링크로 남기지 않으려고 본다) */
  function inUrl(href) {
    let s = href; try { s = decodeURIComponent(href); } catch { }
    return find(s, ['ip', 'account', 'passport', 'license']).some(([t, a, b]) => t !== 'secret' || !/^[A-Fa-f0-9]+$/.test(s.slice(a, b)))   // 커밋 주소의 해시는 비밀 키가 아니다
      || /[?&#](?:token|access_token|id_token|refresh_token|api_key|apikey|secret|password|passwd|session|sessionid)=/i.test(s);
  }
  return { find, mask, inUrl, looks, setWords, hasWord, TYPES: [...new Set(RULES.map(r => r[0]))] };
})();
