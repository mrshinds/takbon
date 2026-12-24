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
