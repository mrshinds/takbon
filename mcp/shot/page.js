/* 이 파일은 scripts/shot/build.mjs가 만든다. 직접 고치지 않는다.
 * 크롬 확장 탁본의 찾기 규칙(pii.js · label.js · content.js)에 서버용 규칙을 얹은 것으로, 찍을 페이지 쪽에서 돈다. 네트워크를 쓰지 않는다 */
'use strict';
globalThis.TAKBON_CLOSED = new WeakMap();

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

/* 이름표로 알아보기(이름 · 주소 · 생년월일 · 계좌 · 면허 · 비밀번호 · 키) — 글자 모양만으로는 알 수 없으므로 옆에 붙은 이름표(표 머리글 · 입력칸 이름)를 본다.
 * 여기에는 이름표 사전과 값이 그럴듯한지 보는 규칙만 있고, 화면에서 짝을 맞추는 일은 content.js가 한다.
 * 이름표는 글자 전체가 같아야 한다: 「상품 이름」 「파일명」 「웹 주소」는 사전에 없으므로 잡지 않는다 */
globalThis.TAKBON_LABEL = (() => {
  const list = s => s.split('|').map(x => x.trim());
  /* sure = 사람에게만 쓰는 말 · maybe = 상품이나 회사에도 쓰는 말(연락처 같은 짝이 함께 있을 때만 본다) */
  const NAME_SURE = list('성명|성함|고객명|고객 이름|고객 성명|회원명|회원 이름|예금주|예금주명|예금주 성명|수취인|수취인명|수령인|수령인명|수령자|수령자명|받는 분|받는 사람|받으실 분|받는 분 성함|받는 분 이름|보내는 분|보내는 사람|주문자|주문자명|주문인|주문하신 분|구매자|구매자명|신청자|신청자명|신청인|신청인명|계약자|계약자명|피보험자|환자명|환자 이름|학생명|학생 이름|보호자|보호자명|보호자 이름|입금자|입금자명|직원명|직원 이름|사원명|예약자|예약자명|참석자명|참가자명|민원인|신고인|영문 이름|영문 성명|한글 이름|한글 성명|이름(한글)|이름(영문)|성명(한글)|성명(영문)|성(영문)|full name|first name|last name|given name|given names|family name|surname|middle name|legal name|customer name|client name|recipient|recipient name|recipient\'s name|contact name|account holder|account holder name|cardholder|cardholder name|name on card|patient|patient name|student name|employee name|buyer|buyer name|billing name|shipping name|guest name|passenger|passenger name|applicant|applicant name|beneficiary|beneficiary name|your name');
  const NAME_MAYBE = list('이름|담당자|담당자명|담당|작성자|고객|회원|등록자|요청자|name|customer|client|contact|contact person|user|owner|assignee|author|employee|member|attendee|guest|student|reporter|requester');
  const ADDR = list('주소|배송지|배송 주소|배송지 주소|배송받을 주소|받는 주소|받는 곳|수령지|집 주소|자택 주소|거주지|거주지 주소|실거주지|상세 주소|나머지 주소|기본 주소|도로명 주소|지번 주소|청구지|청구지 주소|고객 주소|address|address 1|address 2|address line 1|address line 2|street|street address|shipping address|billing address|home address|delivery address|mailing address|postal address|residential address|customer address|ship to|bill to|deliver to');
  /* 사람 정보와 함께 다니는 이름표 */
  const PAIR = list('연락처|전화|전화번호|휴대폰|휴대폰 번호|휴대전화|휴대전화 번호|휴대전화번호|핸드폰|핸드폰 번호|이메일|이메일 주소|메일|메일 주소|e-mail|email|email address|e-mail address|phone|phone number|phone no|mobile|mobile number|cell|cell phone|tel|telephone|주민등록번호|우편번호|zip|zip code|postcode|postal code');
  /* 값의 모양을 함께 보는 이름표. pair = 사람 정보와 함께 다닌다 */
  const BIRTH = list('생년월일|생일|출생일|date of birth|birth date|birthday|birthdate|dob');
  const ACCOUNT = list('계좌번호|계좌 번호|환불 계좌|환불 계좌번호|입금 계좌|입금 계좌번호|출금 계좌|출금 계좌번호|급여 계좌|급여 계좌번호|정산 계좌|정산 계좌번호|수취 계좌|받는 계좌|가상계좌|가상계좌번호|은행 계좌|account number|account no|account no.|bank account|bank account number|refund account|iban');
  const LICENSE = list("운전면허번호|운전면허 번호|운전면허|운전 면허번호|면허번호|driver's license|driver's license number|driver license|driver license number|driving licence number|license number (driver)");
  const PASSWORD = list('비밀번호|임시 비밀번호|초기 비밀번호|현재 비밀번호|새 비밀번호|비밀번호 확인|관리자 비밀번호|패스워드|비번|암호|password|passwd|temporary password|initial password|current password|new password|confirm password|passcode|passphrase|pw');
  const SECRET = list('api 키|api key|rest api 키|rest api key|javascript 키|네이티브 앱 키|admin 키|어드민 키|비밀 키|시크릿|시크릿 키|클라이언트 시크릿|client secret|secret|secret key|private key|access key|secret access key|access token|refresh token|api token|personal access token|bearer token|auth token|token|토큰|액세스 토큰|api 토큰|인증키|인증 키|서비스 키|service key|webhook secret|signing secret');
  /* 계좌번호로 잘못 보기 쉬운 번호의 이름표: 이 칸의 번호는 알리지 않는다 */
  const CODE = list('주문번호|주문 번호|주문 no|운송장번호|운송장 번호|운송장|송장번호|송장 번호|송장|배송 번호|택배 번호|등기번호|예약번호|접수번호|승인번호|발주번호|반품번호|교환번호|거래번호|영수증 번호|문서번호|청구번호|청구서 번호|견적번호|전표번호|관리번호|신청번호|고지번호|문의번호|티켓번호|상품번호|상품 코드|품목 코드|사업자번호|사업자등록번호|법인번호|법인등록번호|통신판매업신고번호|order|order no|order no.|order number|order id|order #|tracking|tracking no|tracking no.|tracking number|tracking id|tracking #|invoice|invoice no|invoice no.|invoice number|invoice #|shipment id|shipment number|booking number|booking reference|reservation number|confirmation number|receipt number|reference|reference number|ref|ref.|ticket number|case number|po number|transaction id|waybill|sku|product id|item number|part number|serial number|isbn');
  /* 받는 곳: 이름이 올 수도, 주소가 올 수도 있다 */
  const TO = new Set(list('ship to|bill to|deliver to|받는 곳'));
  const fold = s => s.normalize('NFC').replace(/[\s\u00a0]+/g, ' ').trim();
  const clean = s => fold(s).toLowerCase().replace(/\s*(?:\(필수\)|\(선택\)|\(required\)|\(optional\)|필수 입력|필수|\*|※|[▲▼△▽↑↓⇅↕])+$/u, '').replace(/^(?:\*|※|•|·|-)\s*/, '').replace(/\s*[:：]$/, '').replace(/\s*\((?:앞 ?)?(?:\d{1,2} ?자리|yy[y.\-/ md]*|mm[./-]dd[./-]yyyy|dd[./-]mm[./-]yyyy|숫자만)\)$/, '').trim();
  const DICT = new Map(), put = (a, v) => { for (const w of a) for (const k of [w, w.replace(/ /g, '')]) if (!DICT.has(k)) DICT.set(k, v); };
  put(NAME_SURE, { t: 'name', sure: true }); put(NAME_MAYBE, { t: 'name', sure: false }); put(ADDR, { t: 'address', sure: true }); put(PAIR, { t: 'pair', pair: true });
  put(BIRTH, { t: 'birth', sure: true, pair: true }); put(ACCOUNT, { t: 'account', sure: true, pair: true }); put(LICENSE, { t: 'license', sure: true, pair: true }); put(PASSWORD, { t: 'password', sure: true }); put(SECRET, { t: 'secret', sure: true }); put(CODE, { t: 'code' });
  for (const w of TO) for (const k of [w, w.replace(/ /g, '')]) DICT.set(k, { t: 'address', sure: true, to: true });
  const LONGEST = Math.max(...[...DICT.keys()].map(k => k.length)) + 12;
  /** 글자 전체가 이름표인가: { t: name · address · pair, sure } */
  const of = s => { if (!s || s.length > LONGEST + 20) return null; const k = clean(s); return k.length > 1 && k.length <= LONGEST ? DICT.get(k) || null : null; };

  const SUR = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용';
  const TWO = '남궁|황보|제갈|사공|선우|서문|독고|동방';
  const HANGUL = new RegExp(`^(?:(?:${TWO})[가-힣]{1,2}|[${SUR}][가-힣]{2})$`), HANGUL_ANY = new RegExp(`^(?:(?:${TWO})[가-힣]{1,2}|[${SUR}] ?[가-힣]{1,3})$`);
  const LATIN = /^(?:(?:Mr|Mrs|Ms|Dr|Prof)\.? )?\p{Lu}[\p{L}'’-]*\.?(?:,? (?:(?:de|da|del|van|von|der|den|bin|al|la|le|di) )*\p{Lu}[\p{L}'’-]*\.?){1,3}$/u;
  const LATIN_ONE = /^\p{L}[\p{L}'’. -]{0,38}\p{L}\.?$/u;
  const EMPTY = /^(?:[-–—_.·*/\s]*|없음|미입력|미등록|미지정|미정|해당 ?없음|비공개|선택(?:하세요)?|동일|상동|위와 ?같음|전체|합계|소계|총계|기타|n\/?a|none|null|undefined|unknown|unassigned|same as .*|total|all|select.*|-+)$/i;
  const FIRM = /주식회사|유한회사|\(주\)|㈜|\(유\)|재단|협회|법인|은행|학교|병원|센터|지점|팀$|부서$|\b(?:inc|llc|ltd|corp|co|gmbh|company|bank|team|dept|department|store|shop)\b\.?/i;
  /** 이름 칸의 값에서 이름만큼의 길이(앞에서부터). 이름이 아니면 0. sure가 아니면 사람 이름 모양이어야 한다(col = 같은 열에 사람 이름이 있을 때: 두 글자 이름도) */
  function name(s, sure) {
    const m = s.match(/^(.*?)(?=\s*(?:님|씨|고객님|외 ?\d+ ?[명인]|귀하|[(（[/|,·]|\d|$))/u); let v = (m ? m[1] : s).trim();
    if (LATIN.test(s)) v = s;                                               // Kim, Garam처럼 쉼표가 든 이름
    if (v.length < 2 || v.length > 40 || EMPTY.test(v) || FIRM.test(s) || of(v) || /[@:/\\_#=<>{}*○●]|\.\w{2,4}$/.test(v)) return 0;
    if (sure === 'col') return HANGUL_ANY.test(v) || LATIN.test(v) ? v.length : 0;
    if (!sure) return HANGUL.test(v) || LATIN.test(v) || (HANGUL_ANY.test(v) && /^\s*(?:님|씨)/.test(s.slice(v.length))) ? v.length : 0;
    if (/[가-힣]/.test(v)) return HANGUL_ANY.test(v) || /^[가-힣]{2,5}$/.test(v) || /^[가-힣A-Za-z ]{2,20}$/.test(v) && v.split(' ').length <= 3 ? v.length : 0;
    return LATIN.test(v) || LATIN_ONE.test(v) && v.split(' ').length <= 5 || /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・ ]{2,20}$/u.test(v) ? v.length : 0;
  }
  const KO_UNIT = /[가-힣]+(?:특별자치도|특별자치시|특별시|광역시|시|도|군|구|읍|면|동|리|로|길|가)(?=[\s\d,)]|$)/g;
  /** 주소 칸의 값이 주소로 보이는가 */
  function address(s) {
    const v = fold(s); if (v.length < 4 || v.length > 160 || EMPTY.test(v) || /:\/\/|@|^www\.|^\d+(?:\.\d+){3}|^0x[0-9a-f]+$|^(?:[0-9a-f]{2}[:-]){5}/i.test(v)) return false;
    if (/[가-힣]/.test(v)) { const u = (v.match(KO_UNIT) || []).length; return u >= 2 || (u >= 1 && /\d/.test(v)) || /^\S{0,20}\s?\d+\s?(?:동|호|층)(?:\s|$)/.test(v) || /\d+동\s?\d+호/.test(v); }
    return /^(?:p\.? ?o\.? box|apt|apartment|unit|suite|ste|floor|fl|#)\b.*\d/i.test(v) || (/\d/.test(v) && /\p{L}{2,}/u.test(v) && v.length >= 8 && /[\s,]/.test(v) && !/^\d[\d,. ]*\s?\p{L}+$/u.test(v)) || /^〒?\d{3}-\d{4}/.test(v);
  }
  /* ---------- 모양을 함께 보는 값 ---------- */
  const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', G = '\\s?[-./]\\s?';
  const DAYS = [new RegExp(`^(\\d{4})(?:${G}(\\d{1,2})${G}(\\d{1,2})\\.?|년\\s?(\\d{1,2})월\\s?(\\d{1,2})일)(?!\\d)`), /^((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/, new RegExp(`^(\\d{2})(?:${G}(\\d{2})${G}(\\d{2})|(\\d{2})(\\d{2}))(?![\\d./-])`), new RegExp(`^(\\d{1,2})${G}(\\d{1,2})${G}(\\d{4})(?!\\d)`), new RegExp(`^${MON} \\d{1,2}(?:st|nd|rd|th)?,? (\\d{4})(?!\\d)`, 'i'), new RegExp(`^\\d{1,2}(?:st|nd|rd|th)? ${MON},? (\\d{4})(?!\\d)`, 'i'), /^\d{1,2}월\s?\d{1,2}일/];
  function day(s) {
    const top = new Date().getFullYear(), year = y => y >= 1900 && y <= top, md = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;
    for (let i = 0; i < DAYS.length; i++) {
      const m = s.match(DAYS[i]); if (!m) continue; const n = m.slice(1).filter(x => x !== undefined).map(Number);
      if (i < 2 ? year(n[0]) && md(n[1], n[2]) : i === 2 ? md(n[1], n[2]) : i === 3 ? year(n[2]) && (md(n[0], n[1]) || md(n[1], n[0])) : i < 6 ? year(n[0]) : true) return m[0].length;
    }
    return 0;
  }
  /** 이름표가 정해진 값의 자리: [시작, 끝]. 모양이 맞지 않으면 null. how = true · 'col'(같은 열에 확실한 값이 있을 때) · 'input' */
  function value(type, s, how) {
    const lead = s.length - s.trimStart().length, v = s.trim(); if (!v || EMPTY.test(v) || /[*•●○]{2,}/.test(v)) return null;
    const at = (a, n) => n ? [lead + a, lead + a + n] : null;
    if (type === 'birth') return at(0, day(v));
    if (type === 'account') {
      if (/^(?:19|20)\d{2}[-./]\d{1,2}[-./]\d{1,2}(?!\d)/.test(v)) return null;
      const m = v.match(/(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?(?![A-Za-z0-9])/) || v.match(/(?<![\d,.])\d(?:[-\u2010-\u2015 ]?\d){7,19}(?![\d,])/); return m ? at(m.index, m[0].length) : null;
    }
    if (type === 'license') { const m = v.match(/^(?:\d{2}|[가-힣]{2,3})[- ]?\d{2}-?\d{6}-?\d{2}(?!\d)/) || (/^(?:19|20)\d{2}[-./]/.test(v) ? null : v.match(/^[A-Z]{0,3}\d[\dA-Z]{5,17}(?![\w가-힣])/)); return m ? at(0, m[0].length) : null; }
    if (type === 'password' || type === 'secret') {
      const m = v.match(/^\S+/)[0], rest = v.slice(m.length); if (rest && !(type === 'password' && /^\s*[(（]/.test(rest))) return null;
      return at(0, globalThis.TAKBON_PII.looks(type, m, how === 'col' ? { col: true } : how === 'input' ? { input: true } : {}));
    }
    return null;
  }
  /* 「이름: 홍길동」 — 한 줄에 이어 적은 것 */
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' ?');
  const long = a => [...a].sort((x, y) => y.length - x.length).map(esc).join('|');
  const INLINE = new RegExp(`(?<![\\p{L}\\p{N}])(${long([...NAME_SURE, ...NAME_MAYBE, ...ADDR, ...BIRTH, ...ACCOUNT, ...LICENSE])})(?: ?\\*)?\\s*[:：]\\s*(?=\\S)`, 'giu');
  const WHO = /^(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]*\.?){1,3}|[가-힣]{2,4}(?=님|\s?[,(]))(?:님)?(?:\s*,\s*|\s+(?=[(+\d])|$)/u;
  const NOT_HOME = /(?:ip|mac|web|e-?mail|url|site|wallet|웹|메일|사이트|홈페이지|지갑|사업장|회사|본사|본점|매장)\s?$/i;
  /** 이어 적은 글에서 [[종류, 시작, 끝, sure], …] */
  function inline(text) {
    const out = []; INLINE.lastIndex = 0; let m;
    while ((m = INLINE.exec(text))) {
      const L = of(m[1]); if (!L) continue;
      const before = text.slice(Math.max(0, m.index - 14), m.index);
      if (L.t === 'name' && !L.sure && /[\p{L}\p{N}_] $/u.test(before)) continue;           // File name · 상품 이름
      if (L.t === 'address' && NOT_HOME.test(before)) continue;
      const a = m.index + m[0].length, rest = text.slice(a, a + 170).split(/\u0000|\n/)[0];
      if (L.t === 'name') {
        let v = rest.split(/\s{2,}|[/|·,;(（]/)[0].trim(); const ko = v.match(new RegExp(`^(?:(?:${TWO})[가-힣]{1,2}|[${SUR}][가-힣]{1,2}(?=\\s|님|씨|$))`)), en = v.match(/^\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]*\.?){1,3}/u);
        const one = ko ? ko[0] : en ? en[0] : '';
        v = one && !L.sure && !/^ ?(?:님|씨)?$/.test(v.slice(one.length)) ? '' : one; const n = v ? name(v, L.sure) : 0;
        if (n) out.push(['name', a, a + n, L.sure]);
      } else if (L.t === 'address') {
        const line = rest.split(/\s{2,}|\s[/|·]\s|;/)[0], who = L.to ? line.match(WHO) : null, off = who ? who[0].length : 0;      // Ship to: Garam Han, 10 Example Street
        if (who) out.push(['name', a, a + who[1].length, true]);
        const v = line.slice(off).replace(/[\s.,]+$/, '');
        if (address(v) && !/^[+(]?\d[\d\s().-]+$/.test(v)) out.push(['address', a + off, a + off + v.length, true]);
      } else {
        const r = value(L.t, rest.split(/\s{2,}|\s[/|·]\s|;/)[0], true); if (r) out.push([L.t, a + r[0], a + r[1], true]);
      }
    }
    return out;
  }
  /* 입력칸의 autocomplete */
  const AUTO = s => { const w = String(s || '').toLowerCase().split(/\s+/).pop(); return /^(?:name|given-name|family-name|additional-name|cc-name|cc-given-name|cc-family-name)$/.test(w) ? { t: 'name', sure: true } : /^(?:street-address|address-line[123])$/.test(w) ? { t: 'address', sure: true } : w === 'bday' ? { t: 'birth', sure: true, pair: true } : /^(?:current|new)-password$/.test(w) ? { t: 'password', sure: true } : /^(?:tel|tel-national|email|postal-code)$/.test(w) ? { t: 'pair', pair: true } : null; };
  /* 페이지가 아니라 글만 있을 때(소개 페이지의 시연): 글자 모양과 이어 적은 이름표를 함께 본다 */
  const WITH = /(?:연락처|전화(?:번호)?|휴대(?:폰|전화)|이메일|생년월일|e-?mail|phone|mobile|tel|date of birth)\s*[:：]/i;
  function find(text, skip) {
    const P = globalThis.TAKBON_PII, out = P.find(text), near = WITH.test(text);
    for (const [type, a, b, sure] of inline(text)) if (sure || near) for (const [x, y] of gaps(a, b, out)) if (/[\p{L}\p{N}]/u.test(text.slice(x, y))) out.push([type, x, y]);
    return out.filter(r => !(skip || []).includes(r[0])).sort((p, q) => p[1] - q[1]);
  }
  /** a~b에서 이미 찾은 자리를 뺀 나머지 */
  function gaps(a, b, taken) { let left = [[a, b]]; for (const t of taken) { const x = t.length > 2 ? t[1] : t[0], y = t.length > 2 ? t[2] : t[1]; left = left.flatMap(([p, q]) => x >= q || y <= p ? [[p, q]] : [[p, x], [y, q]].filter(r => r[1] > r[0])); } return left; }
  const P = globalThis.TAKBON_PII; if (P && !P.TYPES.includes('name')) P.TYPES.push('name', 'address', 'birth');
  return { of, name, address, value, inline, find, gaps, who: s => { const m = s.match(WHO); return m ? m[1].length : 0; }, auto: AUTO };
})();

/* 웹 주소의 끝자리(최상위 도메인) 전체. IANA 목록을 옮긴 것이다(2026-12, npm tlds 1.261.0에서 가져옴). 새로 생긴 끝자리는 여기에 더한다 */
globalThis.TAKBON_TLDS = `aaa aarp abb abbott abbvie abc able abogado abudhabi ac academy accenture accountant accountants aco actor ad ads adult ae aeg aero aetna af afl africa ag agakhan agency
ai aig airbus airforce airtel akdn al alibaba alipay allfinanz allstate ally alsace alstom am amazon americanexpress americanfamily amex amfam amica amsterdam analytics
android anquan anz ao aol apartments app apple aq aquarelle ar arab aramco archi army arpa art arte as asda asia associates at athleta attorney au auction audi audible
audio auspost author auto autos aw aws ax axa az azure ba baby baidu banamex band bank bar barcelona barclaycard barclays barefoot bargains baseball basketball bauhaus
bayern bb bbc bbt bbva bcg bcn bd be beats beauty beer berlin best bestbuy bet bf bg bh bharti bi bible bid bike bing bingo bio biz bj black blackfriday blockbuster blog
bloomberg blue bm bms bmw bn bnpparibas bo boats boehringer bofa bom bond boo book booking bosch bostik boston bot boutique box br bradesco bridgestone broadway broker
brother brussels bs bt build builders business buy buzz bv bw by bz bzh ca cab cafe cal call calvinklein cam camera camp canon capetown capital capitalone car caravan
cards care career careers cars casa case cash casino cat catering catholic cba cbn cbre cc cd center ceo cern cf cfa cfd cg ch chanel channel charity chase chat cheap
chintai christmas chrome church ci cipriani circle cisco citadel citi citic city ck cl claims cleaning click clinic clinique clothing cloud club clubmed cm cn co coach
codes coffee college cologne com commbank community company compare computer comsec condos construction consulting contact contractors cooking cool coop corsica country
coupon coupons courses cpa cr credit creditcard creditunion cricket crown crs cruise cruises cu cuisinella cv cw cx cy cymru cyou cz dad dance data date dating datsun day
dclk dds de deal dealer deals degree delivery dell deloitte delta democrat dental dentist desi design dev dhl diamonds diet digital direct directory discount discover
dish diy dj dk dm dnp do docs doctor dog domains dot download drive dtv dubai dupont durban dvag dvr dz earth eat ec eco edeka edu education ee eg email emerck energy
engineer engineering enterprises epson equipment er ericsson erni es esq estate et eu eurovision eus events exchange expert exposed express extraspace fage fail fairwinds
faith family fan fans farm farmers fashion fast fedex feedback ferrari ferrero fi fidelity fido film final finance financial fire firestone firmdale fish fishing fit
fitness fj fk flickr flights flir florist flowers fly fm fo foo food football ford forex forsale forum foundation fox fr free fresenius frl frogans frontier ftr fujitsu
fun fund furniture futbol fyi ga gal gallery gallo gallup game games gap garden gay gb gbiz gd gdn ge gea gent genting george gf gg ggee gh gi gift gifts gives giving gl
glass gle global globo gm gmail gmbh gmo gmx gn godaddy gold goldpoint golf goo goodyear goog google gop got gov gp gq gr grainger graphics gratis green gripe grocery
group gs gt gu gucci guge guide guitars guru gw gy hair hamburg hangout haus hbo hdfc hdfcbank health healthcare help helsinki here hermes hiphop hisamitsu hitachi hiv hk
hkt hm hn hockey holdings holiday homedepot homegoods homes homesense honda horse hospital host hosting hot hotels hotmail house how hr hsbc ht hu hughes hyatt hyundai
ibm icbc ice icu id ie ieee ifm ikano il im imamat imdb immo immobilien in inc industries infiniti info ing ink institute insurance insure int international intuit
investments io ipiranga iq ir irish is ismaili ist istanbul it itau itv jaguar java jcb je jeep jetzt jewelry jio jll jm jmp jnj jo jobs joburg jot joy jp jpmorgan jprs
juegos juniper kaufen kddi ke kerryhotels kerryproperties kfh kg kh ki kia kids kim kindle kitchen kiwi km kn koeln komatsu kosher kp kpmg kpn kr krd kred kuokgroup kw ky
kyoto kz la lacaixa lamborghini lamer land landrover lanxess lasalle lat latino latrobe law lawyer lb lc lds lease leclerc lefrak legal lego lexus lgbt li lidl life
lifeinsurance lifestyle lighting like lilly limited limo lincoln link live living lk llc llp loan loans locker locus lol london lotte lotto love lpl lplfinancial lr ls lt
ltd ltda lu lundbeck luxe luxury lv ly ma madrid maif maison makeup man management mango map market marketing markets marriott marshalls mattel mba mc mckinsey md me med
media meet melbourne meme memorial men menu merckmsd mg mh miami microsoft mil mini mint mit mitsubishi mk ml mlb mls mm mma mn mo mobi mobile moda moe moi mom monash
money monster mormon mortgage moscow moto motorcycles mov movie mp mq mr ms msd mt mtn mtr mu museum music mv mw mx my mz na nab nagoya name navy nba nc ne nec net
netbank netflix network neustar new news next nextdirect nexus nf nfl ng ngo nhk ni nico nike nikon ninja nissan nissay nl no nokia norton now nowruz nowtv np nr nra nrw
ntt nu nyc nz obi observer office okinawa olayan olayangroup ollo om omega one ong onl online ooo open oracle orange org organic origins osaka otsuka ott ovh pa page
panasonic paris pars partners parts party pay pccw pe pet pf pfizer pg ph pharmacy phd philips phone photo photography photos physio pics pictet pictures pid pin ping
pink pioneer pizza pk pl place play playstation plumbing plus pm pn pnc pohl poker politie porn post pr praxi press prime pro prod productions prof progressive promo
properties property protection pru prudential ps pt pub pw pwc py qa qpon quebec quest racing radio re read realestate realtor realty recipes red redumbrella rehab reise
reisen reit reliance ren rent rentals repair report republican rest restaurant review reviews rexroth rich richardli ricoh ril rio rip ro rocks rodeo rogers room rs rsvp
ru rugby ruhr run rw rwe ryukyu sa saarland safe safety sakura sale salon samsclub samsung sandvik sandvikcoromant sanofi sap sarl sas save saxo sb sbi sbs sc scb
schaeffler schmidt scholarships school schule schwarz science scot sd se search seat secure security seek select sener services seven sew sex sexy sfr sg sh shangrila
sharp shell shia shiksha shoes shop shopping shouji show si silk sina singles site sj sk ski skin sky skype sl sling sm smart smile sn sncf so soccer social softbank
software sohu solar solutions song sony soy spa space sport spot sr srl ss st stada staples star statebank statefarm stc stcgroup stockholm storage store stream studio
study style su sucks supplies supply support surf surgery suzuki sv swatch swiss sx sy sydney systems sz tab taipei talk taobao target tatamotors tatar tattoo tax taxi tc
tci td tdk team tech technology tel temasek tennis teva tf tg th thd theater theatre tiaa tickets tienda tips tires tirol tj tjmaxx tjx tk tkmaxx tl tm tmall tn to today
tokyo tools top toray toshiba total tours town toyota toys tr trade trading training travel travelers travelersinsurance trust trv tt tube tui tunes tushu tv tvs tw tz ua
ubank ubs ug uk unicom university uno uol ups us uy uz va vacations vana vanguard vc ve vegas ventures verisign vermögensberater vermögensberatung versicherung vet vg vi
viajes video vig viking villas vin vip virgin visa vision viva vivo vlaanderen vn vodka volvo vote voting voto voyage vu wales walmart walter wang wanggou watch watches
weather weatherchannel webcam weber website wed wedding weibo weir wf whoswho wien wiki williamhill win windows wine winners wme wolterskluwer woodside work works world
wow ws wtc wtf xbox xerox xihuan xin xxx xyz yachts yahoo yamaxun yandex ye yodobashi yoga yokohama you youtube yt yun za zappos zara zero zip zm zone zuerich zw ελ ευ бг
бел дети ею католик ком мкд мон москва онлайн орг рус рф сайт срб укр қаз հայ ישראל קום ابوظبي ارامكو الاردن البحرين الجزائر السعودية العليان المغرب امارات ایران بارت
بازار بيتك بھارت تونس سودان سورية شبكة عراق عرب عمان فلسطين قطر كاثوليك كوم مصر مليسيا موريتانيا موقع همراه پاکستان ڀارت कॉम नेट भारत भारतम् भारोत संगठन বাংলা ভারত ভাৰত
ਭਾਰਤ ભારત ଭାରତ இந்தியா இலங்கை சிங்கப்பூர் భారత్ ಭಾರತ ഭാരതം ලංකා คอม ไทย ລາວ გე みんな アマゾン クラウド グーグル コム ストア セール ファッション ポイント 世界 中信 中国 中國 中文网 亚马逊 企业 佛山 信息 健康 八卦 公司 公益 台湾 台灣 商城
商店 商标 嘉里 嘉里大酒店 在线 大拿 天主教 娱乐 家電 广东 微博 慈善 我爱你 手机 招聘 政务 政府 新加坡 新闻 时尚 書籍 机构 淡马锡 游戏 澳門 点看 移动 组织机构 网址 网店 网站 网络 联通 谷歌 购物 通販 集团 電訊盈科 飞利浦 食品 餐厅 香格里拉 香港 닷넷 닷컴 삼성 한국`;

/* 서버용 「찾아서 가리고 찍기」에만 있는 찾기 규칙: 메신저 아이디 · 웹 주소 · 대표 번호 · 더 찾을 낱말.
 * 확장의 규칙(pii.js · label.js)은 그대로 두고 그 위에 얹는다. 찾은 글자는 밖으로 내보내지 않고 종류와 자리만 준다 */
(() => {
  const BASE = globalThis.TAKBON_PII, NAMES = globalThis.TAKBON_LABEL;
  const list = s => s.split('|');

  /* ---------- 메신저 아이디 ----------
   * 메신저 이름 뒤에 온 아이디를 찾는다. 이름이 다른 뜻으로도 쓰이는 말(라인 · line · signal)은 「아이디」 「:」 「@」 같은 표시가 있을 때만 본다 */
  const STRONG_KO = '카카오 ?톡|카톡|깨톡|까톡|오픈 ?(?:채팅|톡|카톡)|텔레 ?그램|(?<![가-힣])텔레|위 ?챗|왓츠 ?앱|와츠 ?앱|바이버|스카이프|디스코드|인스타(?:그램)?|微信|메신저';
  const STRONG_EN = 'kakao ?talk|kakao|telegram|we ?chat|weixin|whats ?app|viber|skype|zalo|instagram|insta';
  const WEAK_KO = '(?<![가-힣])(?:카카오|라인|시그널|잘로|디엠)', WEAK_EN = 'line|tg|tele|signal|discord|messenger|imo|dm';
  const IS_ID = '아이디|\\bid\\b|(?<=[가-힣])id\\b|계정|추가|친추|검색|account|handle|user ?name|\\badd\\b';
  const APP = new RegExp(`(?:(${STRONG_KO})|(?<![A-Za-z0-9])(${STRONG_EN})(?![A-Za-z])|(${WEAK_KO})|(?<![A-Za-z0-9.-])(${WEAK_EN})(?![A-Za-z]))`
    + `((?:[\\s:：=→▶►☞>()\\[\\]【】「」|/,.~*★☆♥♡_-]{0,6}(?:${IS_ID}|문의|상담|채널|주소|연락처?|친구|톡|으?로|contact|chat|at|us|me|no\\.?)(?![a-z])){0,4}[\\s:：=→▶►☞>()\\[\\]【】「」|/,~*★☆♥♡-]{0,8})`
    + `(@?[A-Za-z0-9][A-Za-z0-9._-]{2,39})`, 'gi');
  const STOP = new Set(list('contact|channel|channels|group|groups|bot|bots|desktop|app|apps|application|web|website|login|logout|sign|signin|signup|download|downloads|now|with|from|here|support|available|free|messenger|message|messages|messaging|business|official|android|iphone|ipad|ios|windows|macos|linux|pc|mobile|beta|premium|plus|chat|chats|call|calls|video|voice|sticker|stickers|theme|themes|friend|friends|share|shared|sharing|store|play|google|apple|and|the|for|you|your|our|qr|code|api|sdk|bank|pay|page|link|links|url|http|https|www|open|click|join|follow|help|team|news|today|service|services|status|update|updates|version|none|null|true|false|unknown|height|width|break|through|number|numbers|item|items|chart|graph|protocol|privacy|integration|integrations|webhook|notification|notifications|alerts|users|inc|corp|corporation|co|ltd|com|net|org'));
  /* 앞의 이름과 표시를 보고, 뒤의 말이 아이디로 보이는가 */
  function idOk(v, { ko, weak, said, mark }) {
    const w = v.replace(/^@/, ''), num = /\d/.test(w), abc = /[A-Za-z]/.test(w);
    if (STOP.has(w.toLowerCase()) || /^v?\d+(?:\.\d+)+$/i.test(w) || /^\d+(?:px|em|rem|pt|h|hr|hrs|min|kg|cm|mm|k|m|gb|mb|kb|th|st|nd|rd)$/i.test(w)) return false;
    if (/^01\d{8,9}$/.test(w)) return !weak || said || mark;                        // 전화번호로 등록한 아이디
    if (v[0] === '@' || said) return abc || (said && w.length >= 4);
    if (mark) return abc && w.length >= 3;
    if (weak) return false;
    return abc && w.length >= 4 && (ko || num || /_/.test(w));
  }
  const HOSTS = 't\\.me|telegram\\.(?:me|dog)|open\\.kakao\\.com|pf\\.kakao\\.com|qr\\.kakao\\.com|line\\.me|lin\\.ee|page\\.line\\.me|wa\\.me|(?:api|chat|web)\\.whatsapp\\.com|m\\.me|discord\\.gg|discord(?:app)?\\.com\\/(?:invite|users)|zalo\\.me|u\\.wechat\\.com|signal\\.(?:me|group)|join\\.skype\\.com|(?:www\\.)?instagram\\.com|threads\\.net';
  const END = '[^\\s\\u0000<>"“”「」『』]';
  const CHAT_URL = new RegExp(`(?<![A-Za-z0-9.-])(?:(?:h(?:tt|xx)ps?:\\/\\/)?(?:www\\.)?(?:${HOSTS})[\\/?#]${END}+|(?:tg|kakaotalk|kakaoopen|line|whatsapp|viber|skype|weixin):(?:\\/\\/)?[A-Za-z0-9?@][^\\s\\u0000<>"“”「」『』]{3,})`, 'gi');
  /* @아이디: 이메일의 뒷부분, 패키지 이름(@org/name), 코드의 표시(@media · @param)는 뺀다 */
  const HANDLE = /(?<![A-Za-z0-9._%+\-/@])@(?!(?:media|import|font-face|keyframes|supports|charset|layer|property|container|page|namespace|apply|tailwind|include|mixin|extend|param|params|return|returns|throws|type|typedef|override|deprecated|author|since|see|link|example|default|private|public|component|injectable|input|output|autowired|test|before|after|everyone|here|channel|todo)\b)[A-Za-z0-9_][A-Za-z0-9._]{3,31}(?![A-Za-z0-9_-]*[/@])/gi;

  /* ---------- 웹 주소 ----------
   * 끝자리는 전체 목록(tlds.js)으로 본다. 뒤에 「/」가 이어지면 모두 주소로 보고, 이름만 있을 때는 파일 이름 · 코드와 헷갈리는 것을 뺀다 */
  const COMMON = new Set(list('com|net|org|edu|gov|int|biz|info|name|pro|mobi|asia|app|dev|page|link|click|live|life|news|blog|site|website|online|store|shop|mall|market|club|vip|win|bet|fun|game|games|top|xyz|icu|cyou|sbs|cfd|bond|lol|pics|quest|rest|monster|space|tech|cloud|digital|network|support|help|services|service|company|group|team|agency|center|world|today|run|work|works|zone|plus|one|email|chat|social|finance|loan|loans|credit|money|cash|trade|trading|exchange|fund|capital|bank|insure|art|design|studio|media|video|tv|fm|kr|jp|cn|hk|tw|sg|my|th|vn|ph|id|in|pk|bd|lk|kh|la|mm|mn|kz|uz|ru|su|ua|by|cz|sk|hu|ro|bg|hr|si|gr|tr|il|ae|sa|qa|ir|eg|ma|ng|ke|za|gh|de|fr|es|it|pt|nl|be|lu|ch|at|se|no|dk|fi|is|ie|uk|eu|us|ca|mx|br|ar|cl|pe|ve|au|nz|io|ai|co|me|cc|gg|ly|to|im|ws|gl|gle|google|ink|ee|lt|lv|st|sx|pw|tk|ml|ga|cf|gq|nu|vc|ac|re|한국|닷컴|닷넷'));
  const FILES = new Set(list('md|py|rs|sh|pl|ps|zip|mov|so|java|cab|map|tf|ms|do|sc|삼성'));      // 파일 이름 끝자리이거나 흔한 낱말
  const CODE = /^(?:window|document|this|self|console|math|array|object|event|node|process|module|exports|req|res|request|response|props|state|data|obj|args|item|el|fs|path|os|np|pd|std|app|user|config|string|date|map|list|\$)\./i;
  const TLDS = globalThis.TAKBON_TLDS.split(/\s+/), re = l => l.map(x => x.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')).join('|');
  const ASCII = re(TLDS.filter(x => /^[a-z]+$/.test(x))) + '|xn--[a-z0-9-]{2,59}|mall|service', OTHER = re(TLDS.filter(x => /[^\x00-\x7f]/.test(x)));
  const DOT = '(?:\\.|\\[\\.\\]|\\(\\.\\)|。)', L = '\\p{L}\\p{M}\\p{N}', HOST = `[${L}](?:[${L}-]{0,61}[${L}])?`;
  const JOSA = '(?:에서|에는|에|으로|로|은|는|이|가|을|를|의|도|과|와|입니다|이에요|예요)(?![가-힣])';           // 「가나다.한국에서」
  const LINK = new RegExp(`(?<![A-Za-z0-9])(?:h(?:tt|xx)ps?|ftp):\\/\\/${END}+|(?<![A-Za-z0-9@._-])www\\.${END}{3,}|(?<![${L}@._\\/\\\\-])(?:${HOST}${DOT}){1,6}(?:(${ASCII})(?![A-Za-z0-9-]|\\.[A-Za-z])|(${OTHER})(?!-|(?!${JOSA})[${L}]))((?::\\d{2,5})?(?:[\\/?#]${END}*)?)`, 'giu');
  /** 「https://」 없이 적힌 이름이 웹 주소로 보이는가. more = 뒤에 이어진 포트 · 경로 */
  function hostOk(all, tld, more, next) {
    const t = tld.toLowerCase(), name = all.slice(0, all.length - more.length - tld.length);
    if (/[/:]/.test(more) && /\p{L}/u.test(name)) return true;
    if (COMMON.has(t) || t.startsWith('xn--')) return true;
    if (FILES.has(t) || next === '(' || CODE.test(all) || !/\p{L}/u.test(name)) return false;
    return !/^[A-Z][a-z]/.test(tld);                                                                  // 「끝.Next」처럼 띄지 않은 문장
  }
  const TAIL = /[.,;:!?'’)\]}…·]+$/;
  const NOT_LINK = /^(?:e\.g|i\.e|a\.m|p\.m|no|vs)\b\.?|^\d+(?:\.\d+)*$/i;

  /* ---------- 대표 번호 ----------
   * 확장은 회사가 공개한 번호로 보고 넘긴다. 여기서는 무엇을 가릴지 부르는 쪽이 정하므로 함께 찾는다 */
  const D = '[-\\u2010-\\u2015. ]';
  const TOLL = new RegExp(`(?<![\\d-])(?:1(?:5(?:22|33|44|66|77|88|99)|6(?:00|11|22|33|44|55|60|61|66|70|77|80|88|99)|8(?:00|11|33|44|51|55|66|70|77|99))(${D}?)\\d{4}|080${D}\\d{3,4}${D}\\d{4})(?![\\d-])`, 'g');
  const CALL = /(?:tel|phone|call|fax|contact|전화|연락처|대표|상담|고객센터|콜센터|문의|번호)[^\d\n\u0000]{0,8}$/i;

  /* 숫자를 띄우거나 비슷한 글자로 바꿔 적은 휴대전화 번호: 0 1 0 1 2 3 4 …, O1O-1234-5678, 공일공 1234 5678 */
  const Z = '[0OoＯ영공○]', ONE = '[1lIＩ일]', GAP = '[\\s\\-\\u2010-\\u2015._·~*/)]{0,3}', ANY = '[0-9OoＯlI영공○일이삼사오육륙칠팔구]';
  const LOOSE = new RegExp(`(?<![0-9A-Za-z가-힣])${Z}${GAP}${ONE}${GAP}(?:${Z}|[16789육륙칠팔구])(?:${GAP}${ANY}){8}(?![0-9A-Za-z])`, 'g');

  /* ---------- 더 찾을 낱말 ---------- */
  let WORDS = null;
  const esc = c => c === ' ' ? '\\s*' : c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const wordRe = w => {
    const s = w.normalize('NFC').replace(/\s+/g, ' ').trim(), a = [...s], loose = (s.match(/[가-힣]/g) || []).length >= 4;
    const body = a.map((c, i) => { const k = c.normalize('NFD'); return (k === c ? esc(c) : `(?:${esc(c)}|${[...k].map(esc).join('')})`) + (loose && /[가-힣]/.test(c) && /[가-힣]/.test(a[i + 1] || '') ? '\\s?' : ''); }).join('');
    return (/^[A-Za-z0-9]/.test(s) ? '(?<![A-Za-z0-9])' : '') + body + (/[A-Za-z0-9]$/.test(s) ? '(?![A-Za-z0-9])' : '');
  };
  const setWords = ws => { const r = (ws || []).map(String).sort((a, b) => b.length - a.length).map(wordRe); WORDS = r.length ? new RegExp(r.join('|'), 'giu') : null; };
  const hasWord = s => { if (!WORDS) return false; WORDS.lastIndex = 0; return WORDS.test(s); };

  /* 전각 글자는 보통 글자로, 폭 없는 빈칸은 빼고 본다. at[i] = 고친 글의 i번째가 원래 글의 몇 번째였는가 */
  const ZERO = /[\u00ad\u200b-\u200d\u2060\ufeff]/;
  function tidy(text) {
    let s = text.replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)), at = null;
    if (ZERO.test(s)) { at = []; let o = ''; for (let i = 0; i < s.length; i++) if (!ZERO.test(s[i])) { at.push(i); o += s[i]; } s = o; }
    return { s, at };
  }
  const all = (re, s, f) => { re.lastIndex = 0; let m; while ((m = re.exec(s))) { if (!m[0]) { re.lastIndex++; continue; } f(m); } };
  function more(raw) {
    const { s, at } = tidy(raw), out = [], put = (t, a, b) => { if (b > a) out.push(at ? [t, at[a], at[b - 1] + 1] : [t, a, b]); };
    const cut = v => v.length - v.replace(TAIL, '').length;
    all(CHAT_URL, s, m => put('messenger', m.index, m.index + m[0].length - cut(m[0])));
    all(APP, s, m => {
      const [, k1, , k3, e4, mid, tok] = m, id = tok.replace(/[._-]+$/, ''), a = m.index + m[0].length - tok.length;
      const ok = !(tok[0] !== '@' && s[a + id.length] === '@') && !(s.slice(a).match(/^[A-Za-z0-9-]+\.(?:com|net|org|kr|io|me)\b/) && tok[0] !== '@') && idOk(id, { ko: !!k1, weak: !!(k3 || e4), said: new RegExp(IS_ID, 'i').test(mid), mark: /[:：=→▶►☞>]/.test(mid) });
      if (ok) put('messenger', a, a + id.length); else APP.lastIndex = a;         // 아이디가 아니면 그 말부터 다시 본다
    });
    all(HANDLE, s, m => { const v = m[0].replace(/[.]+$/, ''); if (/[A-Za-z]/.test(v) && !/\.(?:com|net|org|kr|png|jpg)$/i.test(v)) put('messenger', m.index, m.index + v.length); });
    if (/[.。]|:\/\//.test(s)) all(LINK, s, m => { const tld = m[1] || m[2]; if (!NOT_LINK.test(m[0]) && (!tld || hostOk(m[0], tld, m[3], s[m.index + m[0].length]))) put('link', m.index, m.index + m[0].length - cut(m[0])); });
    all(LOOSE, s, m => { if ((m[0].match(/\d/g) || []).length >= 4 || /[영공일]/.test(m[0])) put('phone', m.index, m.index + m[0].length); });
    all(TOLL, s, m => {
      if (m[0].startsWith('1') && ((m[1] === '' || m[1] === ' ') ? !CALL.test(s.slice(Math.max(0, m.index - 24), m.index)) : /^\s?(?:년|원|만|억|명|개|px)/.test(s.slice(m.index + m[0].length)))) return;
      put('phone', m.index, m.index + m[0].length);
    });
    return out;
  }
  const gaps = (a, b, taken) => { let left = [[a, b]]; for (const [, x, y] of taken) left = left.flatMap(([p, q]) => x >= q || y <= p ? [[p, q]] : [[p, x], [y, q]].filter(r => r[1] > r[0])); return left; };
  /** [[종류, 시작, 끝], …]. 뺀 종류가 겹쳐 있어도, 가릴 종류에 드는 글은 모두 준다 */
  function find(raw, skip) {
    const no = new Set(skip || []), out = BASE.find(raw).filter(r => r[0] !== 'word' && !no.has(r[0]));
    const add = (t, a, b) => { for (const [x, y] of gaps(a, b, out)) if (/[\p{L}\p{N}]/u.test(raw.slice(x, y))) out.push([t, x, y]); };
    for (const [t, a, b] of more(raw)) if (!no.has(t)) add(t, a, b);
    if (WORDS) all(WORDS, raw, m => add('word', m.index, m.index + m[0].length));
    return out;
  }

  /* 이름표: 표 머리글 · 나란한 칸의 「카톡 ID」 「텔레그램」 */
  const APPS = list('카카오톡|카톡|카카오|오픈채팅|오픈톡|라인|텔레그램|텔레|위챗|왓츠앱|바이버|시그널|스카이프|디스코드|잘로|인스타그램|인스타|메신저|sns|kakaotalk|kakao|line|telegram|wechat|whatsapp|viber|signal|skype|discord|zalo|instagram|messenger');
  const TAG = new Set(APPS.flatMap(a => [a, ...['id', '아이디', '계정', '주소', '문의', '상담', 'account', 'handle', 'username'].map(x => a + x)]).concat(['sns계정', 'im']));
  const fold = s => s.normalize('NFC').toLowerCase().replace(/[\s\u00a0]+/g, '').replace(/^[*※•·-]/, '').replace(/[:：*]$/, '');
  const MSG = { t: 'messenger', sure: true };
  const of = s => NAMES.of(s) || (s && s.length <= 40 && TAG.has(fold(s)) ? MSG : null);
  function value(type, s, how) {
    if (type !== 'messenger') return NAMES.value(type, s, how);
    const lead = s.length - s.trimStart().length, m = s.trim().match(/^@?[A-Za-z0-9][A-Za-z0-9._-]{2,39}(?![A-Za-z0-9._@-])/);
    return m && !STOP.has(m[0].replace(/^@/, '').toLowerCase()) && !/^v?\d+(?:\.\d+)+$/i.test(m[0]) && (m[0].length >= 4 || how) ? [lead, lead + m[0].length] : null;
  }
  globalThis.TAKBON_PII = { ...BASE, find, setWords, hasWord, TYPES: [...new Set([...BASE.TYPES, 'messenger', 'link'])] };
  globalThis.TAKBON_LABEL = { ...NAMES, of, value };
})();

/* ---------- 화면에서 찾기(content.js) ---------- */
globalThis.TAKBON_SCAN = (() => {
  const PII = globalThis.TAKBON_PII, LABEL = globalThis.TAKBON_LABEL;
  const SEEN = { opacityProperty: true, visibilityProperty: true };
  const seen = el => el.checkVisibility ? el.checkVisibility(SEEN) : el.getClientRects().length > 0;
  const SKIP = /^(SCRIPT|STYLE|TEMPLATE|TEXTAREA|SELECT|OPTION|HEAD|TITLE|META|LINK)$/;   // 스크립트를 끈 페이지에서는 NOSCRIPT의 글이 보인다
  const TYPED = /^(text|tel|number|email|search|url)$/;
  const CLEAR = /^rgba\(.*, 0\)$|\/ 0\)$/;                     // 투명한 글자색: rgba(…, 0) · color(… / 0). rgb(0, 0, 0)은 검은색이다
  /** 같은 사이트 삽입 화면의 안쪽 자리를 바깥 자리로 옮기는 값 [왼, 위, 가로 배율, 세로 배율]. 돌리거나 비튼 것이면 null */
  function frameAt(f) {
    const view = f.ownerDocument.defaultView, c = view.getComputedStyle(f), r = f.getBoundingClientRect(), w = f.contentWindow, px = v => parseFloat(v) || 0;
    for (let n = f; n; n = n.parentElement || n.getRootNode().host || null) {
      const q = view.getComputedStyle(n); if (q.rotate && q.rotate !== 'none') return null;
      if (q.transform !== 'none') { const m = new DOMMatrixReadOnly(q.transform); if (!m.is2D || Math.abs(m.b) > 1e-4 || Math.abs(m.c) > 1e-4 || m.a <= 0 || m.d <= 0) return null; }
    }
    const l = f.clientLeft + px(c.paddingLeft), t = f.clientTop + px(c.paddingTop);
    if (!f.offsetWidth || !f.offsetHeight || !w || !w.innerWidth || !w.innerHeight) return [r.left + l, r.top + t, 1, 1];
    const kx = r.width / f.offsetWidth, ky = r.height / f.offsetHeight, near1 = v => Math.abs(v - 1) < .02 ? 1 : v;
    return [r.left + l * kx, r.top + t * ky, near1((f.clientWidth - px(c.paddingLeft) - px(c.paddingRight)) * kx / w.innerWidth), near1((f.clientHeight - px(c.paddingTop) - px(c.paddingBottom)) * ky / w.innerHeight)];
  }
  globalThis.TAKBON_FRAME = frameAt;
  const grow = (v, [l, t, r, b]) => ({ left: v.left - l, top: v.top - t, right: v.right + r, bottom: v.bottom + b, width: v.width + l + r, height: v.height + t + b });
  /** 글자 상자 밖으로 나온 획 · 그림자까지 덮을 여백 [왼, 위, 오른, 아래]. odd = 다른 자리에 비친 글(반사)이 있다 */
  function glow(el, css, up) {
    let l = 0, t = 0, r = 0, b = 0, odd = false;
    const add = s => { for (const one of s.replace(/(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\([^)]*\)/g, '').split(',')) { const n = (one.match(/-?[\d.]+px/g) || []).map(parseFloat); if (n.length > 1) { const w = (n[2] || 0) * 1.5; l = Math.max(l, w - n[0]); r = Math.max(r, w + n[0]); t = Math.max(t, w - n[1]); b = Math.max(b, w + n[1]); } } };
    const c = css(el); if (c.textShadow !== 'none') add(c.textShadow);
    const pen = parseFloat(c.webkitTextStrokeWidth) || 0, size = parseFloat(c.fontSize) || 16, lean = c.fontStyle !== 'normal' ? .25 : .08;
    for (let n = el; n; n = up(n)) { const q = css(n); if (n.tagName === 'MARQUEE') { const m = 50 * (n.scrollAmount || 6) / Math.max(n.trueSpeed ? 1 : 60, n.scrollDelay || 85) + 4; if (/^(?:up|down)$/i.test(n.direction)) { t = Math.max(t, m); b = Math.max(b, m); } else { l = Math.max(l, m); r = Math.max(r, m); } }   // 흐르는 글은 그려진 자리가 몇 장면 앞서 있을 수 있다
      if (q.textDecorationLine !== 'none') { b = Math.max(b, size * .3); t = Math.max(t, size * .1); } for (const m of (q.filter || '').matchAll(/drop-shadow\(((?:[^()]|\([^)]*\))*)\)/g)) add(m[1]); if (q.webkitBoxReflect && q.webkitBoxReflect !== 'none') odd = true; }
    return { odd, by: h => { const k = Math.max(2, h * .1, size * .08) + pen; return [l + Math.max(k, size * lean), t + k, r + Math.max(k, size * lean), b + k]; } };
  }
  function scanPII(skip, words, box) {
    PII.setWords(words); words = !!(words && words.length);
    const rects = [], open = [], live = [], docs = [], odd = {}, t0 = performance.now(), { x0: X0, y0: Y0, x1: W, y1: H } = box;
    const BY = ['name', 'address', 'birth', 'account', 'license', 'password', 'secret', 'messenger'].filter(k => !(skip || []).includes(k)), wants = t => BY.includes(t), byLabel = !!LABEL && BY.length > 0;   // 이름표로 찾는 종류
    let cut = false, seenNodes = 0;
    const GATE = /\S/;                  // 찾아볼 만한 글자가 있는 글만 본다
    const late = () => cut || (cut = seenNodes > 400000 || rects.length >= 20000 || performance.now() - t0 > 15000);
    const push = (type, r, more) => { if (r.right > X0 && r.bottom > Y0 && r.left < W && r.top < H) rects.push({ t: type, x: r.left, y: r.top, w: r.width, h: r.height, ...(more ? { c: 1 } : {}) }); };   // c = 앞 조각에 이어진 자리(몇 곳인지 셀 때 뺀다)

    /* 한 문서(본문 · 섀도 루트 · 같은 사이트 삽입 화면). ox·oy = 이 문서 왼쪽 위의 창 좌표, sx·sy = 배율(확대하거나 줄인 삽입 화면), frame = 삽입 화면이 보이는 상자 */
    function doc(root, d, ox, oy, frame, depth, sx = 1, sy = 1) {
      const view = d.defaultView || window, styles = new Map(), done = new Set(), tags = [], hits = [];   // tags = 이름표로 보이는 자리, hits = 개인정보를 찾은 요소
      const css = el => { let c = styles.get(el); if (!c) styles.set(el, c = view.getComputedStyle(el)); return c; };
      const inline = el => /^(inline|contents|ruby)/.test(css(el).display);
      const up = el => el.parentElement || (el.getRootNode() instanceof view.ShadowRoot ? el.getRootNode().host : null);
      /* 창 좌표로 옮기고, 넘친 것을 감추는 조상에 잘린 만큼 줄인다. 다 잘렸으면 null */
      const shown = (el, r) => {
        let L = r.left, T = r.top, R = r.right, B = r.bottom, free = false;
        for (let n = el; n && n !== d.body && n !== d.documentElement; n = up(n)) {
          const c = css(n);
          if (free && c.position === 'static' && c.transform === 'none') continue;     // absolute는 자리를 잡아 주는 조상까지는 잘리지 않는다
          free = false;
          if ((c.overflowX !== 'visible' || c.overflowY !== 'visible') && !inline(n)) {
            const q = n.getBoundingClientRect();
            if (c.overflowX !== 'visible') { L = Math.max(L, q.left); R = Math.min(R, q.right); }
            if (c.overflowY !== 'visible') { T = Math.max(T, q.top); B = Math.min(B, q.bottom); }
          }
          if (c.position === 'fixed') break;
          if (c.position === 'absolute') free = true;
        }
        L = L * sx + ox; R = R * sx + ox; T = T * sy + oy; B = B * sy + oy;
        if (frame) { L = Math.max(L, frame.left); T = Math.max(T, frame.top); R = Math.min(R, frame.right); B = Math.min(B, frame.bottom); }
        return R - L >= 2 && B - T >= 2 ? { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T } : null;
      };
      const near = el => { const r = el.getBoundingClientRect(); return !r.width && !r.height ? true : r.right * sx + ox > X0 - 2000 && r.left * sx + ox < W + 2000 && r.bottom * sy + oy > Y0 - 2000 && r.top * sy + oy < H + 2000; };
      /* 회사가 공개한 연락처(페이지 바닥글의 대표 전화 · 이메일)는 알리지 않는다. 휴대전화는 알린다 */
      const company = () => false;

      /* 상자의 글자를 이어 붙인다: <b>010</b>-1234-5678처럼 나뉜 것도 한 글로 본다. deep이면 속에 든 덩어리 상자까지 */
      function textOf(box, deep) {
        const pieces = []; let text = '';
        const gather = el => {
          for (let n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3) { if (n.nodeValue) { pieces.push([text.length, n]); text += n.nodeValue; } }
            else if (n.nodeType === 1) {
              if (SKIP.test(n.tagName)) continue;
              if (n.tagName === 'BR') { text += '\u0000'; continue; }
              if (n.tagName === 'WBR') continue;
              if (inline(n)) gather(n); else { text += '\u0000'; if (deep) { gather(n); text += '\u0000'; } }
            }
          }
        };
        gather(box);
        return { text, pieces, at: pos => { let i = pieces.length - 1; while (i > 0 && pieces[i][0] > pos) i--; return pieces[i]; } };
      }
      const marked = new Map();                            // 같은 글자를 두 번 표시하지 않게
      /* 글의 a~b를 그림의 자리로 바꾼다. 이미 표시한 부분은 빼고 나머지만(주소 뒤에 전화번호가 이어진 글) */
      function markText(type, T, a, b) {
        const taken = []; for (const [at, n] of T.pieces) for (const [x, y] of marked.get(n) || []) if (at + x < b && at + y > a) taken.push([at + x, at + y]);
        if (!taken.length) return markOne(type, T, a, b);
        for (const [x, y] of LABEL.gaps(a, b, taken)) if (/[\p{L}\p{N}]/u.test(T.text.slice(x, y))) markOne(type, T, x, y);
        return true;
      }
      function markOne(type, T, a, b) {
        const p = T.at(a), q = T.at(b - 1); if (!p) return false;
        const el = p[1].parentElement || (p[1].parentNode && p[1].parentNode.host);
        if (el && !seen(el)) { const z = T.at(b - 1), r = d.createRange(); r.setStart(p[1], a - p[0]); r.setEnd(z[1], b - z[0]); live.push({ of: r, d, el, g: glow(el, css, up).by(20) }); }
        if (!el || !seen(el)) return false;
        const from = a - p[0];
        for (const [at, n] of T.pieces) { const x = Math.max(a, at), y = Math.min(b, at + n.nodeValue.length); if (x < y) marked.set(n, [...(marked.get(n) || []), [x - at, y - at]]); }
        const range = d.createRange();
        range.setStart(p[1], from); range.setEnd(q[1], b - q[0]);
        const lines = [];                                  // 태그로 나뉜 조각은 한 줄로 합친다
        for (const r of range.getClientRects()) {
          const v = shown(el, r); if (!v) continue;
          const l = lines.find(q => Math.min(q.bottom, v.bottom) - Math.max(q.top, v.top) > 0.5 * Math.min(q.height, v.height) && v.left <= q.right + 6 && v.right >= q.left - 6);
          if (!l) { lines.push(v); continue; }
          l.left = Math.min(l.left, v.left); l.top = Math.min(l.top, v.top); l.right = Math.max(l.right, v.right); l.bottom = Math.max(l.bottom, v.bottom); l.width = l.right - l.left; l.height = l.bottom - l.top;
        }
        const g = glow(el, css, up); if (g.odd) odd[type] = (odd[type] || 0) + 1; if (lines.length) live.push({ of: range, d, g: g.by(lines[0].height), h: lines[0].height }); lines.forEach((v, i) => push(type, grow(v, g.by(v.height)), i > 0));
        return true;
      }
      function block(box) {
        if (done.has(box)) return; done.add(box);
        const T = textOf(box);
        for (const [type, a, b] of PII.find(T.text, skip)) {
          const p = T.at(a), el = p[1].parentElement || (p[1].parentNode && p[1].parentNode.host);
          if (el && !((type === 'account' || type === 'rrn') && coded(el)) && !company(type, T.text.slice(a, b), el) && markText(type, T, a, b)) hits.push(el);
        }
      }

      /* 이 칸의 이름표가 주문번호 · 운송장번호인가: 표의 옆 칸과 머리글, dt, 나란한 칸 */
      function coded(el) {
        const code = n => !!n && n.textContent.length < 40 && LABEL.of(n.textContent)?.t === 'code';
        const cell = el.closest('td,th'), table = cell && cell.closest('table');
        if (table) {
          if (code(cell.previousElementSibling)) return true;
          const g = columns(table), col = g.get(cell);
          for (const tr of [...table.rows].slice(0, 3)) if (headRow(tr)) for (const c of tr.cells) if (g.get(c) <= col && g.get(c) + c.colSpan > col && code(c)) return true;
        }
        const slot = el.closest('[role="gridcell"],[role="cell"]'), grid = slot && slot.closest('[role="grid"],[role="table"],[role="treegrid"]');
        if (grid) {
          const heads = [...grid.querySelectorAll('[role="columnheader"]')], idx = slot.getAttribute('aria-colindex'), i = [...slot.closest('[role="row"]')?.querySelectorAll('[role="gridcell"],[role="cell"],[role="rowheader"]') || []].indexOf(slot);
          if (code((idx && heads.find(h => h.getAttribute('aria-colindex') === idx)) || heads[i])) return true;
        }
        const dd = el.closest('dd'); if (dd) { let n = dd.previousElementSibling; while (n && n.tagName === 'DD') n = n.previousElementSibling; if (code(n)) return true; }
        for (let n = el, i = 0; n && i < 3 && n !== d.body; n = n.parentElement, i++) if (n.previousElementSibling) return code(n.previousElementSibling);
        return false;
      }

      /* ---------- 이름표로 찾는 칸: 이름표(tags)와 값의 짝을 맞춘다(사전과 값 규칙은 label.js) ---------- */
      const FOOT = ':not(*)';
      const kin = (a, up2) => { let n = a; for (let i = 0; n && n.parentElement && i < up2; i++) n = n.parentElement; return n; };
      /* 사람 정보가 함께 있는 묶음인가: 「이름」 「Name」만으로는 상품일 수 있다 */
      const withPerson = (box, self) => !!box && (tags.some(g => g.el !== self && g.k.pair && box.contains(g.el)) || hits.some(el => box.contains(el)));
      const small = box => box && box.textContent.length < 1500 ? box : null;   // 묶음이 너무 넓으면 멀리 있는 연락처까지 짝으로 보게 된다
      function value(k, box, sure) {                       // 값이 든 상자에서 이름 하나 또는 주소 줄들
        if (!box || !near(box) || box.closest(FOOT)) return;
        const T = textOf(box, true); if (T.text.length > 400) return;
        if (k.t !== 'name' && k.t !== 'address') {         // 값의 모양까지 보는 종류. 옆에 「복사」 단추가 붙은 칸은 글 조각마다 다시 본다
          const put = (s, at) => { const r = LABEL.value(k.t, s, sure); return !!r && markText(k.t, T, at + r[0], at + r[1]); };
          let at = 0, any = false; for (const seg of T.text.split('\u0000')) { any = put(seg, at) || any; at += seg.length + 1; }
          if (!any) for (const [p, n] of T.pieces) any = put(n.nodeValue, p) || any;
          if (any && k.pair) hits.push(box);
          if (!any) for (const el of box.querySelectorAll('input,textarea')) if (el.value) typed(k, el, sure);
          return;
        }
        let at = 0, got = false;
        for (const seg of T.text.split('\u0000')) {
          const lead = seg.length - seg.trimStart().length, v = seg.trim(), a = at + lead; at += seg.length + 1;
          if (!v) continue;
          if (k.t === 'name') { const n = LABEL.name(v, sure); if (n) { markText('name', T, a, a + n); return; } }
          else if (k.to && !got && LABEL.who(v)) { const n = LABEL.who(v); if (wants('name')) markText('name', T, a, a + n); }
          else if (LABEL.address(v) || (got && /^[\d\s,동호층()-]+$/.test(v))) { got = true; markText('address', T, a, a + v.length); hits.push(box); }
          else if (got) return;
        }
        if (T.text.replace(/[\u0000\s]/g, '') === '') for (const el of box.querySelectorAll('input,textarea')) if (el.value) typed(k, el, sure);
      }
      function typed(k, el, sure) {                        // 입력칸은 칸 전체를 가린다
        if (marked.has(el) || !wants(k.t) || !(el.tagName === 'TEXTAREA' || TYPED.test(el.type) || el.type === 'date')) return;
        const v = el.value.trim(); if (!v || !(k.t === 'name' ? LABEL.name(v, sure) : k.t === 'address' ? LABEL.address(v) : LABEL.value(k.t, v, 'input'))) return;
        marked.set(el, []); const r = near(el) && seen(el) && shown(el, el.getBoundingClientRect()); if (r) { live.push({ of: el, d, g: [1, 1, 1, 1] }); push(k.t, grow(r, [1, 1, 1, 1])); }
      }
      /* 표: 칸이 몇 번째 열인지(합친 칸까지 센다) */
      const grids = new Map();
      function columns(table) {
        let g = grids.get(table); if (g) return g;
        g = new Map(); grids.set(table, g); const carry = []; let n = 0;
        for (const tr of table.rows) {
          let c = 0; if (++n > 5000) break;
          for (const cell of tr.cells) {
            while (carry[c] > 0) carry[c++]--;
            g.set(cell, c); for (let i = 0; i < cell.colSpan; i++, c++) if (cell.rowSpan > 1) carry[c] = cell.rowSpan - 1;
          }
          while (c < carry.length) { if (carry[c] > 0) carry[c]--; c++; }
        }
        return g;
      }
      const headRow = tr => tr.parentElement.tagName === 'THEAD' || (tr.cells.length > 1 && [...tr.cells].every(c => c.tagName === 'TH')) || (tr === tr.closest('table').rows[0] && tr.cells.length > 1 && [...tr.cells].filter(c => LABEL.of(c.textContent)).length >= 2 && ![...tr.cells].some(c => PII.find(c.textContent).length) && (() => { const next = tr.closest('table').rows[1]; return next && next.cells.length === tr.cells.length && !LABEL.of(next.cells[0].textContent); })());
      function pairs() {
        for (const { el, k, n: word } of [...tags].sort((a, b) => (a.k.t === 'address' ? 0 : 1) - (b.k.t === 'address' ? 0 : 1))) {   // 주소를 먼저: 찾은 주소가 이름의 짝이 된다
          if (!wants(k.t) || late()) continue;
          const cell = el.closest('td,th'), table = cell && cell.closest('table');
          if (cell && table && LABEL.of(cell.textContent)) {
            const tr = cell.parentElement, sure = k.sure; if (!sure && !withPerson(table, el)) continue;
            if (headRow(tr)) {
              const g = columns(table), col = g.get(cell), span = cell.colSpan;
              let below = false; const list = [];
              for (const row of table.rows) {
                if (row === tr) { below = true; continue; }
                if (!below || headRow(row) || !near(row)) continue;
                for (const c of row.cells) { const x = g.get(c); if (x >= col && x < col + span && c.colSpan <= span) list.push(c); }
              }
              const how = sure || (k.t === 'name' && list.some(c => LABEL.name(c.textContent.trim(), false)) ? 'col' : false), col2 = k.t === 'password' && list.some(c => LABEL.value('password', c.textContent, true)) ? 'col' : how;
              for (const c of list) value(k, c, col2);
            } else value(k, tr.cells[cell.cellIndex + 1], sure);
            continue;
          }
          const head = el.closest('[role="columnheader"]');
          if (head) {
            const grid = head.closest('[role="grid"],[role="table"],[role="treegrid"]'), line = head.closest('[role="row"]') || head.parentElement; if (!grid || (!k.sure && !withPerson(grid, el))) continue;
            const idx = head.getAttribute('aria-colindex'), heads = [...line.querySelectorAll('[role="columnheader"]')], i = heads.indexOf(head);
            for (const row of grid.querySelectorAll('[role="row"]')) {
              if (row === line || !near(row)) continue;
              const cells = [...row.querySelectorAll('[role="gridcell"],[role="cell"],[role="rowheader"]')];
              value(k, (idx && cells.find(c => c.getAttribute('aria-colindex') === idx)) || (idx && cells.some(c => c.hasAttribute('aria-colindex')) ? null : cells[i]), k.sure);
            }
            continue;
          }
          const dt = el.closest('dt');
          if (dt) { if (k.sure || withPerson(dt.closest('dl') || dt.parentElement, el)) for (let n = dt.nextElementSibling; n && n.tagName === 'DD'; n = n.nextElementSibling) value(k, n, k.sure); continue; }
          if (el.closest('label')) continue;               // 입력칸의 이름표는 아래 fields에서
          /* 나란한 칸: <span>받는 분</span><span>홍길동</span>, 한 겹 싸여 있어도 */
          if (!LABEL.of(el.textContent)) { const v = word.nextElementSibling; if (v && !LABEL.of(v.textContent) && (k.sure || withPerson(small(kin(el, 1)), el))) value(k, v, k.sure); continue; }   // <p>받는 분 <b>홍길동</b></p>: 값이 같은 상자에 있으면 다음 상자를 보지 않는다
          let n = el; for (let i = 0; i < 2 && n && !n.nextElementSibling && n.parentElement && LABEL.of(n.parentElement.textContent); i++) n = n.parentElement;
          const next = n && n.nextElementSibling; if (!next || LABEL.of(next.textContent)) continue;
          if (k.sure || withPerson(small(kin(n, 2)), el)) value(k, next, k.sure);
        }
      }
      /* 「이름: 홍길동」처럼 이어 적은 글 */
      const COMP = /(?:연락처|전화(?:번호)?|휴대(?:폰|전화)|이메일|생년월일|e-?mail|phone|mobile|tel|date of birth)\s*[:：]/i;
      function lineOf(box) {
        const T = textOf(box);
        for (const [type, a, b, sure] of LABEL.inline(T.text)) {
          if (!wants(type) || box.closest(FOOT) || (!sure && ![box, box.previousElementSibling, box.nextElementSibling].some(b => withPerson(small(b)) || (b && small(b) && COMP.test(b.textContent))))) continue;
          markText(type, T, a, b);
        }
      }

      /* 입력란: 한 칸에 다 든 것 → 칸 전체 · 번호를 나눠 적은 것(010 | 1234 | 5678) · 아이디 @ 도메인 */
      const kindOf = el => LABEL.auto(el.autocomplete || el.getAttribute('autocomplete')) || [...(el.labels || [])].map(l => LABEL.of(l.textContent)).find(Boolean) || LABEL.of(el.getAttribute('aria-label')) || LABEL.of(el.placeholder);
      function fields(list) {
        const val = el => el.tagName === 'SELECT' ? (el.multiple || el.size > 1 ? [...el.options].map(o => o.text.trim()).join('\u0000') : el.selectedOptions[0] ? el.selectedOptions[0].text.trim() : '') : el.value.trim() || (el.placeholder || '').trim();
        const mark = (type, el, more) => { const v = seen(el) && shown(el, el.getBoundingClientRect()); if (v) { live.push({ of: el, d, g: [1, 1, 1, 1] }); push(type, grow(v, [1, 1, 1, 1]), more); marked.set(el, []); } };
        const items = list.map(el => ({ el, v: val(el) })).filter(x => x.v);
        const used = new Set();
        for (const x of items) if (x.v.length >= 4 || PII.hasWord(x.v)) { const f = PII.find(x.v, skip)[0]; if (f && !((f[0] === 'account' || f[0] === 'rrn') && kindOf(x.el)?.t === 'code')) { used.add(x); mark(f[0], x.el); } }
        const near4 = (a, b) => { for (let n = a, i = 0; n && i < 4; n = up(n), i++) if (n.contains(b)) return n; return null; };   // 가까이 묶인 칸인가
        for (let i = 0; i < items.length; i++) {
          const part = x => !used.has(x) && /^[+()\d]{2,7}$/.test(x.v);
          for (let n = 4; n >= 2; n--) {
            const run = items.slice(i, i + n);
            if (run.length < n || !run.every(part) || !near4(run[0].el, run[n - 1].el)) continue;
            const s = run.map(x => x.v.replace(/\D/g, '')).join('-'), f = PII.find(s, skip).find(r => r[1] === 0 && r[2] === s.length && /^(phone|rrn|card)$/.test(r[0]));
            if (f) { run.forEach((x, j) => { used.add(x); mark(f[0], x.el, j > 0); }); break; }
          }
          const y = items[i + 1], x = items[i];
          if (y && !used.has(x) && /^[A-Za-z0-9._+-]{2,}$/.test(x.v) && /^@?(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(y.v) && !(skip || []).includes('email')) {
            const box = near4(x.el, y.el);
            if (box && (y.v[0] === '@' || box.textContent.includes('@'))) { used.add(x); used.add(y); mark('email', x.el); mark('email', y.el, true); }
          }
        }
      }

      /* 이름표가 있는 입력칸: autocomplete · label · aria-label · placeholder */
      function named(list) {
        const all = list.map(el => [el, kindOf(el)]).filter(x => x[1]);
        for (const [el, k] of all) if (wants(k.t) && !el.closest(FOOT)) {
          const box = el.form || kin(el, 4);
          if (k.sure || all.some(([o, q]) => o !== el && q.t !== 'name' && box.contains(o))) typed(k, el, k.sure);
        }
      }

      /* 줄마다 다른 상자에 든 개인 키(코드 화면): BEGIN과 END 사이의 줄을 모두 가린다 */
      let pem = 0;
      function pemLine(v, el) {
        if (/-----BEGIN [A-Z ]*PRIVATE KEY/.test(v)) { pem = el && !blockOf(el).textContent.includes('-----END') ? 120 : 0; return; }
        if (v.includes('-----END')) { pem = 0; return; }
        if (!pem || !v.trim()) return; pem--;
        if (el && wants('secret') && near(el) && /^\s*[A-Za-z0-9+\/]{4,}={0,2}\s*$/.test(v) && !/^\s*\d{1,5}\s*$/.test(v)) { const T = textOf(blockOf(el)), at = T.pieces.find(p => p[1].nodeValue === v); if (at) markText('secret', T, at[0], at[0] + v.length); }
      }

      /* 탁본이 글자를 읽을 수 없는 자리 */
      const cannot = (kind, el, w, h) => { if (!near(el) || !seen(el)) return; const v = shown(el, el.getBoundingClientRect()); if (v && v.width >= w && v.height >= h && v.right > X0 && v.bottom > Y0 && v.left < W && v.top < H) open.push({ k: kind, x: v.left, y: v.top, w: v.width, h: v.height }); };

      /* 상자 전체를 덮는다(글자마다의 자리를 알 수 없는 것) */
      function whole(el, text, unsure) {
        const f = PII.find(text, skip); if (!f.length || !near(el) || !seen(el)) return;
        const v = shown(el, el.getBoundingClientRect()); if (!v || v.right <= X0 || v.bottom <= Y0 || v.left >= W || v.top >= H) return;
        live.push({ of: el, d, g: [2, 2, 2, 2] }); push(f[0][0], grow(v, [2, 2, 2, 2]), unsure); if (unsure) odd[f[0][0]] = (odd[f[0][0]] || 0) + 1;
      }
      const rows = [], url = s => /url\(/.test(s || '');
      function extra(n, tag) {
        if (n.nodeType !== 1 || !near(n)) return;
        const c = css(n);
        if (url(c.backgroundImage)) cannot('image', n, 60, 14);                       // 배경 그림
        if (tag === 'svg' && n.querySelector('path,image,use,polygon')) cannot('image', n, 60, 14);   // 글자를 선으로 그렸을 수 있다
        const add = ['::before', '::after'].map(p => { const q = view.getComputedStyle(n, p); if (q.content === 'none' || q.content === 'normal') return ''; if ((url(q.content) || url(q.backgroundImage)) && parseFloat(q.width) >= 60 && parseFloat(q.height) >= 14) cannot('image', n, 0, 0); return said(q.content, n); });
        if (add[0] || add[1]) { const own = n.textContent.length < 300 ? n.textContent : ''; const t = add[0] + own + add[1]; if (PII.find(t, skip).some(([, a, b]) => a < add[0].length || b > add[0].length + own.length)) whole(n, t, true); }   // 스타일로 넣은 글은 자리를 정확히 알 수 없다
        const k = n.childElementCount; if (k > 1 && k <= 40 && !/^(?:TBODY|THEAD|TABLE|SELECT)$/.test(tag)) { const s = n.textContent; if (s.length >= 4 && s.length <= 240) rows.push(n); }
      }
      const said = (s, n) => [...s.matchAll(/"((?:[^"\\]|\\.)*)"|attr\(\s*([\w-]+)[^)]*\)/g)].map(m => m[2] ? n.getAttribute(m[2]) || '' : m[1].replace(/\\(.)/g, '$1')).join('');
      /* 칸마다 나뉜 조각(010 | 1234 | 5678): 같은 줄에 바짝 붙은 것끼리 이어서 본다 */
      function joined(box) {
        const pieces = []; let text = '', was = null; const w = d.createTreeWalker(box, NodeFilter.SHOW_TEXT), r = d.createRange();
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!n.nodeValue.trim() || SKIP.test(n.parentElement?.tagName || '')) continue;
          r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (!q.width) continue;
          if (was && !(Math.min(was.bottom, q.bottom) - Math.max(was.top, q.top) > .5 * Math.min(was.height, q.height) && q.left - was.right < 1.2 * q.height && q.left - was.right > -3)) text += '\u0000';
          pieces.push([text.length, n]); text += n.nodeValue; was = q;
        }
        if (pieces.length < 2) return;
        const T = { text, pieces, at: pos => { let i = pieces.length - 1; while (i > 0 && pieces[i][0] > pos) i--; return pieces[i]; } };
        for (const [type, a, b] of PII.find(text, skip)) if (/^(?:phone|rrn|card|email|account|messenger|link|word)$/.test(type) && T.at(a) !== T.at(b - 1) && !(type === 'account' && coded(T.at(a)[1].parentElement))) {
          /* 조각 하나에서 이미 찾은 것은 다시 세지 않는다. 표의 칸은 칸 전체가 번호의 조각일 때만 잇는다 */
          const used = pieces.filter(([at, n]) => at < b && at + n.nodeValue.length > a), fresh = used.every(([, n]) => !(marked.get(n) || []).length) && (box.tagName !== 'TR' || (!text.slice(used[0][0], a).trim() && !text.slice(b, used[used.length - 1][0] + used[used.length - 1][1].nodeValue.length).trim()));
          if (fresh) markText(type, T, a, b);
        }
      }

      const walker = d.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeType === 1 && (SKIP.test(n.tagName) && !/^(TEXTAREA|SELECT)$/.test(n.tagName) || /^__takbon_/.test(n.id)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      docs.push(root === d.body ? d : root);
      const inputs = [], lines = new Set();
      const blockOf = el => { while (el.parentElement && el !== d.body && inline(el)) el = el.parentElement; return el; };
      for (let n = walker.nextNode(); n && !late(); n = walker.nextNode()) {
        seenNodes++;
        if (n.nodeType === 3) {
          const v = n.nodeValue, el = n.parentElement;
          if (byLabel && el && !/^(TEXTAREA|SELECT|OPTION)$/.test(el.tagName)) {
            const k = v.length <= 60 && LABEL.of(v); if (k) tags.push({ el, k, n });
            if (/[:：]/.test(v) && near(el)) lines.add(blockOf(el));
          }
          if (pem || v.includes('PRIVATE KEY')) pemLine(v, el);
          if (!GATE.test(v) && !(words && (PII.hasWord(v) || (el && v.trim() && v.length < 12 && el.childNodes.length + el.parentElement?.childNodes.length > 2)))) continue;
          if (!el) { if (n.parentNode === root) block(root); continue; }
          if (/^(TEXTAREA|SELECT)$/.test(el.tagName) || el.closest('select') || !near(el)) continue;
          block(blockOf(el));
        } else {
          const tag = n.tagName; extra(n, tag);
          if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && (TYPED.test(n.type) || /^(?:date|button|submit|reset)$/.test(n.type)))) { if (near(n) && !CLEAR.test(css(n).webkitTextFillColor)) inputs.push(n); }   // 글자를 투명하게 둔 입력칸(GitHub 코드 화면)은 뒤에 보이는 글자를 따로 본다
          else if ((tag === 'IFRAME' || tag === 'FRAME') && depth < 3) {
            let sub = null; try { sub = n.contentDocument; } catch { }
            if (!sub || !sub.body) { cannot('frame', n, 24, 14); continue; }
            if (!near(n) || !seen(n)) continue;
            const v = shown(n, n.getBoundingClientRect()), f = v && frameAt(n);
            if (v && !f) { cannot('frame', n, 24, 14); continue; }                      // 돌린 삽입 화면은 자리를 맞출 수 없다
            if (v) doc(sub.body, sub, ox + sx * f[0], oy + sy * f[1], v, depth + 1, sx * f[2], sy * f[3]);
          } else if (tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO') { cannot('image', n, 60, 14); if (tag === 'IMG' && !n.naturalWidth && n.alt) whole(n, n.alt); }
          else if (tag === 'EMBED' || tag === 'OBJECT' || tag === 'IFRAME') cannot('frame', n, 24, 14);
          else {
            const sh = n.shadowRoot || TAKBON_CLOSED.get(n);
            if (sh) doc(sh, d, ox, oy, frame, depth, sx, sy);
          }
        }
      }
      for (const b of rows) { if (late()) break; joined(b); }
      if (inputs.length) fields(inputs);
      if (byLabel) { if (tags.length) pairs(); for (const b of lines) { if (late()) break; lineOf(b); } if (inputs.length) named(inputs); }
    }
    if (document.body) doc(document.body, document, 0, 0, null, 0);
    return { rects, cut, open, live, docs, odd };
  }
  return scanPII;
})();

/* 페이지 쪽 진행: 움직임 멈추기 → 찾기 → (찍기) → 다시 찾기 → 칠하기.
 * 페이지의 스크립트와 떨어진 자리(isolated world)에서 돈다. 찾은 자리는 여기에만 두고, 밖으로는 개수만 준다 */
globalThis.TAKBON_SHOT = (() => {
  const S = { skip: [], words: [], first: [], trail: [], last: [] };
  const tick = () => new Promise(done => { let n = 0; const f = () => ++n < 2 ? requestAnimationFrame(f) : done(); requestAnimationFrame(f); setTimeout(done, 250); });
  /* 문서 · 섀도 루트 · 같은 사이트 삽입 화면을 모두 모은다 */
  function roots() {
    const out = [], visit = r => {
      out.push(r);
      for (const el of r.querySelectorAll('*')) {
        const sh = el.shadowRoot || TAKBON_CLOSED.get(el); if (sh) visit(sh);
        if (/^I?FRAME$/.test(el.tagName)) { let d = null; try { d = el.contentDocument; } catch { } if (d && d.body) visit(d); }
      }
    };
    visit(document); return out;
  }
  /* 삽입 화면의 왼쪽 위(바깥 창 기준)와 배율 */
  function offset(d) {
    const up = []; for (let w = d.defaultView; w && w !== window && w.frameElement; w = w.parent) up.push(TAKBON_FRAME(w.frameElement) || [0, 0, 1, 1]);
    return up.reduceRight(([x, y, sx, sy], f) => [x + sx * f[0], y + sy * f[1], sx * f[2], sy * f[3]], [0, 0, 1, 1]);
  }
  const moves = () => roots().flatMap(r => { try { return r.getAnimations ? r.getAnimations().filter(a => a.playState === 'running') : []; } catch { return []; } });
  /* 시간이 멈춘 사이에 시작한 움직임은 시작 신호를 놓치거나, 아주 먼 뒤의 시각을 시작 시각으로 받아 영영 서 있게 된다(Chromium). 시작 시각을 다시 적어 준다 */
  const settle = () => { for (const a of moves()) try {
    const now = a.timeline.currentTime;
    if (a.pending) a.startTime = now - (a.currentTime || 0) / (a.playbackRate || 1); else if (typeof a.startTime === 'number' && a.startTime - now > 1e5) a.startTime = now;
  } catch { } };
  const page = r => ({ ...r, x: r.x + scrollX, y: r.y + scrollY });      // 창 기준 → 페이지 기준. 찍는 동안 스크롤되어도 그림과 맞는다
  function scan(box) {
    const r = TAKBON_SCAN(S.skip, S.words, { x0: box.x - scrollX, y0: box.y - scrollY, x1: box.x + box.width - scrollX, y1: box.y + box.height - scrollY });
    if (r.cut) throw 0;
    return { ...r, rects: r.rects.map(page) };
  }

  /* 찾은 글을 찍는 동안 따라간다: 그려질 때마다 자리를 적고, 이어진 두 자리는 사이까지 덮는다 */
  let watch = null;
  const shows = el => el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
  function follow(live, docs) {
    const prev = new Map(), trail = []; let on = true;
    const look = () => {
      for (const it of live) {
        if (it.el && !shows(it.el)) { prev.delete(it); continue; }
        const [ox, oy, sx, sy] = offset(it.d), now = [...it.of.getClientRects()].filter(r => r.width >= 1 && r.height >= 1).map(r => { const k = it.h ? Math.max(1, r.height * sy / it.h) : 1, g = it.g.map(v => v * k); return { x: r.left * sx + ox + scrollX - g[0], y: r.top * sy + oy + scrollY - g[1], w: r.width * sx + g[0] + g[2], h: r.height * sy + g[1] + g[3] }; })   /* 찍는 동안 글자가 커지면 여백도 함께 키운다 */ , was = prev.get(it);
        if (was) now.forEach((r, i) => { const q = was[Math.min(i, was.length - 1)]; if (q && (Math.abs(q.x - r.x) > .25 || Math.abs(q.y - r.y) > .25 || Math.abs(q.w - r.w) > .25 || Math.abs(q.h - r.h) > .25)) { const x = Math.min(q.x, r.x), y = Math.min(q.y, r.y); trail.push({ x, y, w: Math.max(q.x + q.w, r.x + r.w) - x, h: Math.max(q.y + q.h, r.y + r.h) - y }); } });
        else if (it.el) trail.push(...now);                                       // 숨어 있던 글이 나타났다
        prev.set(it, now);
      }
    };
    /* 찍는 사이에 나타났다가 사라진 글 */
    const born = new Set(), seen = new Set(); let flash = 0;
    const hit = s => !!s && s.length < 20000 && TAKBON_PII.find(s, S.skip).length > 0;
    const read = ms => { for (const m of ms) {
      if (m.type === 'characterData') { if (seen.has(m.target)) { if (hit(m.oldValue)) flash++; } else seen.add(m.target); continue; }
      for (const n of m.removedNodes) if (born.has(n) && hit(n.textContent)) flash++;
      for (const n of m.addedNodes) born.add(n);
    } };
    const mo = new MutationObserver(read); for (const d of docs) try { mo.observe(d, { childList: true, characterData: true, characterDataOldValue: true, subtree: true }); } catch { }
    const ch = new MessageChannel(); ch.port1.onmessage = () => { if (on) look(); };
    const f = () => { if (!on) return; look(); ch.port2.postMessage(0); requestAnimationFrame(f); }; look(); requestAnimationFrame(f);
    return () => { on = false; look(); read(mo.takeRecords()); mo.disconnect(); ch.port1.close(); return { trail, flash }; };
  }
  const near = (a, b) => a.t === b.t && Math.abs(a.x - b.x) < .5 && Math.abs(a.y - b.y) < .5 && Math.abs(a.w - b.w) < .5 && Math.abs(a.h - b.h) < .5;
  const inside = (r, list) => list.some(q => r.x >= q.x - 1 && r.y >= q.y - 1 && r.x + r.w <= q.x + q.w + 1 && r.y + r.h <= q.y + q.h + 1);

  return {
    /* CSS 움직임: ready → (브라우저가 시간의 빠르기를 0으로) → start → … → (빠르기를 되돌림) → end */
    async ready() { await Promise.race([Promise.allSettled(moves().map(a => a.ready)), new Promise(r => setTimeout(r, 400))]); return true; },
    async start(skip, words) {
      S.skip = skip; S.words = words; await tick();
      settle();
      /* 화면에 그려진 자리는 계산된 자리보다 한 장면 앞서 있을 수 있어, 조금 옮겼다가 되돌려 둘을 맞춘다 */
      const list = moves().filter(a => typeof a.currentTime === 'number').map(a => [a, a.currentTime]); if (!list.length) return true;
      const put = (a, t) => { try { a.currentTime = t; } catch { } };
      for (const [a, t] of list) { let end = Infinity; try { end = a.effect.getComputedTiming().endTime; } catch { } put(a, t >= 50 ? t - 50 : t + Math.min(50, Math.max(0, end - t) / 2)); }   // 끝을 넘겨 끝났다는 신호가 나가지 않게
      await tick(); for (const [a, t] of list) put(a, t);
      await tick(); return true;
    },
    end() { settle(); (async () => { for (let i = 0; i < 6; i++) { await tick(); settle(); } })(); return true; },
    /* 찾은 뒤 두 번 그려질 때까지 따라가고 나서 찍는다: 찍힌 화면이 찾기 전의 것이 되지 않게 */
    async before(box) { try { settle(); const r = scan(box); S.first = r.rects; watch = follow(r.live, r.docs); await tick(); return 'ok'; } catch (e) { return e === 0 ? 'big' : 'fail'; } },
    after(box) {
      const w = watch ? watch() : { trail: [], flash: 0 }; watch = null;
      try {
        const r = scan(box); S.trail = w.trail; S.last = r.rects; S.open = r.open; S.odd = r.odd; S.flash = w.flash;
        S.new = r.rects.filter(q => !inside(q, S.first) && !inside(q, S.trail));
        const still = !w.trail.length && !w.flash && S.first.length === S.last.length && S.first.every((q, i) => near(q, S.last[i]));
        return still ? 'still' : S.new.length || w.flash ? 'unsure' : 'moved';
      } catch (e) { return e === 0 ? 'big' : 'fail'; }
    },
    /** 찍은 그림(PNG)에 찾은 자리를 불투명하게 칠해 돌려준다 */
    async paint(b64, box, type, quality, color) {
      const raw = atob(b64), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const pic = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = pic.width, H = pic.height, kx = W / box.width, ky = H / box.height;
      const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { alpha: false, willReadFrequently: true }); g.drawImage(pic, 0, 0); pic.close();
      g.fillStyle = color;
      for (const r of [...S.first, ...S.trail, ...S.last]) {
        const x = Math.max(0, Math.floor((r.x - box.x) * kx)), y = Math.max(0, Math.floor((r.y - box.y) * ky)), x2 = Math.min(W, Math.ceil((r.x + r.w - box.x) * kx)), y2 = Math.min(H, Math.ceil((r.y + r.h - box.y) * ky));
        if (x2 > x && y2 > y) g.fillRect(x, y, x2 - x, y2 - y);
      }
      const blob = await cv.convertToBlob({ type, quality }); if (blob.type !== type) return null;
      const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      /* 세기: 앞 조각에 이어진 자리(c)는 빼고, 처음과 나중 가운데 많은 쪽 */
      const count = list => { const n = {}; for (const r of list) if (!r.c) n[r.t] = (n[r.t] || 0) + 1; return n; }, a = count(S.first), b = count(S.last), masked = {}, missed = { ...S.odd };
      for (const q of S.new) if (!q.c) missed[q.t] = (missed[q.t] || 0) + 1;
      if (S.flash) missed.other = S.flash;
      for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) { const n = Math.max(a[t] || 0, b[t] || 0) - (S.new.filter(q => q.t === t && !q.c).length); if (n > 0) masked[t] = n; }
      return { data: btoa(s), width: W, height: H, masked, missed, unread: { images: S.open.filter(o => o.k === 'image').length, frames: S.open.filter(o => o.k === 'frame').length } };
    }
  };
})();
