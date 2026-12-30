/* 찾기 규칙 시험(pii.js). 사용: node tests/pii_rules.mjs — 값은 모두 지어낸 것이다 */
import '../pii.js';
const { find, mask, inUrl } = globalThis.TAKBON_PII;
const rrn = b => { const w = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5]; return b + (11 - [...b].reduce((n, c, i) => n + c * w[i], 0) % 11) % 10; };
const key = p => p + 'x9Q'.repeat(9);                    // 열쇠 모양(저장소 검사에 걸리지 않게 조립한다)
const YES = {
  phone: ['010-1234-5678', '01012345678', '010 1234 5678', '010 - 1234 - 5678', '+82 10-1234-5678', '+82-2-1234-5678', '02-123-4567', '(02) 1234-5678', '02)1234-5678', '031-123-4567', '070-1234-5678', '0507-1234-5678', '010.1234.5678', '010–1234–5678', '011-234-5678'],
  email: ['test.user@example.com', 'a+b@x.co.kr'], rrn: ['900101-1234567', '900101 - 1234567', rrn('900101123456')],
  card: ['1234-5678-9012-3456', '4111 1111 1111 1111', '4111111111111111', '378282246310005'],
  account: ['110-123-456789', '3333-01-1234567', '1000-1234-5678', '11-22-333333-44', '301-0123-4567-81'],
  ip: ['192.168.0.14', '211.234.100.5'], secret: [key('sk' + '-ant-'), key('gh' + 'p_')]
};
const NO = ['2026-12-19', '2026-12-19 10:11:12', '2026-12-19-001', '12,900원', '1797646549070', '1712301234567', '버전 158.0.12.107', 'v1.2.3.4', '3.0.0.1', 'icon@2x.png', '978-89-6848-123-4', '124-81-00998', 're_engagement_campaign_title', '#1234-5678', '상품번호 2026121912345678', 'M12345678', '127.0.0.1', '010', '제 2013-서울강남-01234호', '1588-1234', '0.5.10-beta', 'https://medium.com/@user.name'];
let n = 0, bad = 0;
const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('실패', ...m); } };
/* 앞뒤에 다른 숫자 · 글자가 붙어도 번호 전체가 빠짐없이 덮여야 한다(일부만 가리면 나머지가 그대로 드러난다) */
const PRE = ['', '전화 ', '1 ', '10 ', '99 ', '123 ', '2026 ', '고객 10 ', 'No.7 ', '1) '], POST = ['', ' ', '입니다', ' 12', ' 2026', '.', ', 3', ' (1)'];
for (const [t, list] of Object.entries(YES)) for (const v of list) for (const a of PRE) for (const b of POST) {
  if (/^[A-Za-z0-9]/.test(b.trim()) && t === 'secret') continue;
  const s = a + v + b, cover = find(s); let left = '';
  for (let i = a.length; i < a.length + v.length; i++) if (/[A-Za-z0-9]/.test(s[i]) && !cover.some(r => i >= r[1] && i < r[2])) left += s[i];
  ok(!left, t, JSON.stringify(s), '남은 글자', left);
}
for (const s of ['Server: 203.0.113.24', 'driver 203.0.113.24', '서버 203.0.113.24', 'DB server:10.20.30.40']) ok(find(s).some(r => r[0] === 'ip'), '서버 주소', s);   // server의 ver를 버전 표시로 읽지 않는다
for (const s of ['ver 158.0.12.107', 'Version: 158.0.12.107', 'v158.0.12.107']) ok(!find(s).length, '버전 번호', s);
for (const s of ['여권번호 M12345678', 'Passport M123A4567']) ok(find(s).some(r => r[0] === 'passport'), s);
for (const s of NO) ok(!find(s).length, '잘못 찾음', s, find(s).map(r => [r[0], s.slice(r[1], r[2])]));
ok(!find('010-1234-5678', ['phone']).length, '뺀 종류'); ok(mask('2026-12-19 10:11') === '2026-12-19 10:11', '날짜는 그대로');
ok(!/kim|1234/.test(mask('https://a.com/u?email=kim%40ex.com&token=abc1234 010-1234-5678')), '글 가리기');
for (const [u, want] of [['mailto:hi@example.com', true], ['https://a.com/?e=k%40x.com', true], ['https://a.com/?access_token=x', true], ['https://github.com/a/commit/' + 'a1'.repeat(20), false], ['https://shop.com/p?code=123', false]]) ok(inUrl(u) === want, '주소', u);
/* ---------- 해외 전화번호 ---------- */
const left = (s, a, len, type) => { const h = find(s).filter(r => !type || r[0] === type); let l = ''; for (let i = a; i < a + len; i++) if (/\d/.test(s[i]) && !h.some(r => i >= r[1] && i < r[2])) l += s[i]; return l; };
/* 나라별 예시 번호(libphonenumber · Apache-2.0)를 다섯 가지 꼴로. 번호가 4–5자리인 섬 지역은 띄지 않으면 다른 수와 구별할 수 없어 찾지 않는다 */
const WORLD = JSON.parse((await import('node:fs')).readFileSync(new URL('./phones.json', import.meta.url), 'utf8')), TINY = ['TA', 'TK'], GLUED = ['AC', 'CK', 'FK', 'SH'];
for (const [c, p] of Object.entries(WORLD)) if (!TINY.includes(c)) for (const [k, v] of Object.entries({ 띄움: p, 붙임: p.replace(/[^\d+]/g, ''), 하이픈: p.replace(/ /g, '-'), 점: p.replace(/[ -]/g, '.'), 괄호: p.replace(/^(\+\d+) (\d+)/, '$1 ($2)') }))
  if (k !== '붙임' || !GLUED.includes(c)) for (const [a, b] of [['', ''], ['Tel: ', ''], ['전화 ', '입니다'], ['call ', ' 2026-12-22'], ['(', ')'], ['', ' 12'], ['No.7 ', ' ext. 12']]) ok(!left(a + v + b, a.length, v.length, 'phone'), '나라별', c, k, a + v + b);
for (const v of ['(415) 555-0132', '(415)555-0132', '415-555-0132', '415.555.0132', '1-800-555-0199', '1 (415) 555-0132', '+1 415 555 0132', '+14155550132', '+1-415-555-0132', '+1 (415) 555-0132', '+44 (0)20 7946 0958', '+44 020 7946 0958', '+44.2079460958', '+49 (0) 30 1234567', '＋81 90-1234-5678'])
  for (const [a, b] of [['', ''], ['Phone: ', ', '], ['12 ', ' 34'], ['2026-12-22 ', ' 2026-12-22'], ['(', ')']]) ok(!left(a + v + b, a.length, v.length, 'phone'), '해외', a + v + b);
for (const s of ['Tel 415 555 0132', 'phone number: 415 555 0132', '연락처 415 555 0132']) ok(!left(s, s.indexOf('415'), 12, 'phone'), '앞말이 있는 번호', s);
/* 날짜 · 주문번호 · 금액 · 좌표 · 표의 숫자를 전화번호로 잡지 않는다 */
for (const s of ['+30 2026-12-22', '+82 2026.12.22', 'UTC+9 2026-12-22 10:11', '2026-12-22T10:11:00+09:00', 'GMT+0900', '+123,456,789원', '+441234567890원', '+3521234', '+12.34%', '조회수 +95000000', '+35236450.6', '+63.25138759j', '+40.7127753, -74.0059728', 'ORD-415-555-0132A', 'SKU 415.555', '415 555 0132', '312 245 2026', '234\n567\n8901', '4155550132', '978-415-555-012-3', '911-234-56', '+1 2026-12-22 10:11', '1,415,555,0132', '#4155550132', 'x+4412345678'])
  ok(!find(s).some(r => r[0] === 'phone'), '전화번호로 잘못 찾음', s);
let seed = 11; const R = n => (seed = seed * 48271 % 2147483647) % n, d = n => Array.from({ length: n }, () => R(10)).join(''), z = n => String(n).padStart(2, '0'), day = s => [1990 + R(45), z(1 + R(12)), z(1 + R(28))].join(s), won = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const MAKE = { 날짜: () => [day('-'), day('.'), day('. '), day('/') + ' ' + z(R(24)) + ':' + z(R(60)), 'UTC+9 ' + day('-'), `+${1 + R(99)} ${day('-')}`, `+${1 + R(999)} ${day('.')}`][R(7)], 금액: () => [won(R(1e9)) + '원', '+' + won(R(1e10)), `+${R(1e9)}원`, `$${won(R(1e7))}.${d(2)}`, `+${R(99)}.${d(2)}%`][R(5)],
  주문번호: () => [`ORD-${d(3)}-${d(3)}-${d(4)}`, `#${d(10)}`, `${day('').slice(0, 8)}-${d(6)}`, d(10), d(12), `SKU ${d(3)}.${d(3)}`, `A${d(3)}-${d(4)}-${d(4)}`][R(7)], 표: () => Array.from({ length: 6 }, () => d(2 + R(3))).join([' ', '  ', '\n', '\t'][R(4)]), 좌표: () => `+${R(90)}.${d(7)}, -${R(180)}.${d(7)}`, 증가: () => '+' + d(1 + R(8)) };
for (const [k, f] of Object.entries(MAKE)) for (let i = 0; i < 3000; i++) { const s = f(); ok(!find(s).some(r => r[0] === 'phone' && !/^\(?0/.test(s.slice(r[1]))), '지어낸', k, s); }
const t0 = performance.now(); find('a'.repeat(4e5) + ' ' + '1-'.repeat(2e5) + '1 '.repeat(2e5) + '+44 '.repeat(5e4) + '+'.repeat(1e5) + '415-'.repeat(5e4)); ok(performance.now() - t0 < 500, '큰 글 시간', performance.now() - t0);
/* ---------- 내 단어 ---------- */
const W = globalThis.TAKBON_PII; W.setWords(['Kim', '한결 상사', '홍길동', 'Project Hanji', 'a.b*c', '가', ' ', '한결']);
for (const [s, want] of [['Kim called', 'Kim'], ['KIM', 'KIM'], ['Kimchi', ''], ['akim', ''], ['kim님', 'kim'], ['홍길동에게', '홍길동'], ['한결상사 귀중', '한결상사'], ['한결  상사', '한결  상사'], ['한결같이', '한결'], ['project  hanji v2', 'project  hanji'], ['projecthanji', 'projecthanji'], ['a.b*c', 'a.b*c'], ['axbbc', ''], ['가나다', '']]) {
  const h = find(s).filter(r => r[0] === 'word').map(r => s.slice(r[1], r[2])).join('|'); ok(h === want, '내 단어', s, h); }
ok(find('kim@example.com').map(r => r[0]).join() === 'email', '이메일 속 단어는 이메일로'); ok(find('Kim 010-1234-5678').length === 2, '단어와 번호 함께');
ok(mask('홍길동 상담 Kim') === '••• 상담 •••', '글에서 가리기', mask('홍길동 상담 Kim')); ok(!find('Kim', ['word']).length, '단어 빼기');
/* 3.5.1: 기호가 든 낱말 · 다른 종류와 겹친 낱말 */
for (const w of ['가-나', 'Project-X', 'A/B', 'a.b*c+d?(e)[f]{g}^$|\\h', '-끝-', 'C++', '100%-할인']) { let r = null; try { globalThis.TAKBON_PII.setWords([w]); r = globalThis.TAKBON_PII.find('앞 ' + w + ' 뒤'); } catch (e) { r = e; } ok(Array.isArray(r) && r.length === 1 && r[0][0] === 'word' && r[0][1] === 2 && r[0][2] === 2 + w.length, '기호가 든 낱말', w, r); }
{ const s = '오늘 홍길동 010-1234-5678 끝', at = r => r.map(([t, a, b]) => t + ':' + s.slice(a, b)).sort().join('|'); globalThis.TAKBON_PII.setWords(['홍길동 010-1234-5678']); ok(at(globalThis.TAKBON_PII.find(s, ['phone'])) === 'word:홍길동 010-1234-5678', '끈 종류와 겹친 낱말', at(globalThis.TAKBON_PII.find(s, ['phone']))); ok(at(globalThis.TAKBON_PII.find(s)) === 'phone:010-1234-5678|word:홍길동 ', '켠 종류와 겹친 낱말', at(globalThis.TAKBON_PII.find(s))); ok(globalThis.TAKBON_PII.mask(s) === '오늘 ••• •••-••••-•••• 끝', '겹친 낱말 글에서 가리기', globalThis.TAKBON_PII.mask(s)); globalThis.TAKBON_PII.setWords([]); }

W.setWords([]); ok(!find('Kim 홍길동').length, '단어를 지우면 찾지 않음');
console.log(`${n - bad}/${n} 통과`); process.exit(bad ? 1 : 0);
