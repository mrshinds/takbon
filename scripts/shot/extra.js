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
