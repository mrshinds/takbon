/* 서버용 찾기 규칙 시험: 메신저 아이디 · 웹 주소 · 대표 번호 · 낱말(scripts/shot/extra.js). 사용: node tests/shot_rules.mjs
 * 값은 모두 지어낸 것이다 */
import '../pii.js'; import '../label.js';
const B = globalThis.TAKBON_PII; await import('../scripts/shot/tlds.js'); await import('../scripts/shot/extra.js');
const P = globalThis.TAKBON_PII, L = globalThis.TAKBON_LABEL; let n = 0, bad = 0;
const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('실패', ...m); } };
const got = (s, only) => P.find(s, only ? P.TYPES.filter(t => !only.includes(t)) : []).sort((a, b) => a[1] - b[1]).map(([t, a, b]) => t + ':' + s.slice(a, b)).join(' | ');
const is = (s, want, only) => { const g = got(s, only); ok(g === want, JSON.stringify(s), '→', g || '없음', '· 기대', want || '없음'); };

/* N7 메신저 아이디 */
for (const [s, id] of [['카톡 goldlove88 문의', 'goldlove88'], ['카톡 goldlove 문의', 'goldlove'], ['카카오톡 ID : gold_love', 'gold_love'], ['카톡아이디 abc1234', 'abc1234'], ['카톡ID:abc1234', 'abc1234'], ['문의카톡 abc1234', 'abc1234'], ['카톡 문의 → rich77', 'rich77'], ['카톡 상담 : happyday', 'happyday'], ['카톡 추가 happyday', 'happyday'], ['[카톡] happyday77', 'happyday77'], ['카톡☞happyday77', 'happyday77'], ['텔레그램 @rich_king', '@rich_king'], ['텔레그램: richking', 'richking'], ['텔레그램richking7', 'richking7'], ['텔레 @richking', '@richking'], ['라인 ID abc_123', 'abc_123'], ['라인 : happyline', 'happyline'], ['라인아이디 happyline', 'happyline'], ['LINE ID: happyline', 'happyline'], ['위챗 wxid_abc12', 'wxid_abc12'], ['WeChat: goldlove', 'goldlove'], ['WhatsApp ID gold.love', 'gold.love'], ['Telegram - @goldlove', '@goldlove'], ['Telegram: goldlove', 'goldlove'], ['TG: goldlove', 'goldlove'], ['tg @goldlove', '@goldlove'], ['인스타 gold.love_', 'gold.love'], ['문의는 @goldlove 로', '@goldlove'], ['텔레@goldlove', '@goldlove'], ['KakaoTalk ID goldlove', 'goldlove'], ['Kakao goldlove77', 'goldlove77'], ['디스코드 아이디 goldlove', 'goldlove'], ['Discord: goldlove#1234', 'goldlove'],
  ['t.me/goldlove', 't.me/goldlove'], ['https://t.me/+AbCdEf123', 'https://t.me/+AbCdEf123'], ['오픈채팅 https://open.kakao.com/o/gAbCd12', 'https://open.kakao.com/o/gAbCd12'], ['open.kakao.com/o/gAbCd12 로 오세요', 'open.kakao.com/o/gAbCd12'], ['http://pf.kakao.com/_abcde/chat', 'http://pf.kakao.com/_abcde/chat'], ['line.me/ti/p/~goldlove', 'line.me/ti/p/~goldlove'], ['https://lin.ee/AbCd123', 'https://lin.ee/AbCd123'], ['discord.gg/abcdef', 'discord.gg/abcdef'], ['tg://resolve?domain=goldlove', 'tg://resolve?domain=goldlove'], ['ｔ．ｍｅ／goldlove', 'ｔ．ｍｅ／goldlove'], ['t.me\u200b/goldlove', 't.me\u200b/goldlove']
]) is(s, 'messenger:' + id);
is('카톡 01012345678', 'messenger:01012345678', ['messenger']); is('카톡 010-1234-5678', 'phone:010-1234-5678'); is('https://wa.me/821012345678', 'messenger:https://wa.me/821012345678', ['messenger']);
for (const s of ['카카오톡 PC버전 내려받기', '카카오톡 Android 앱', '텔레그램 Desktop', '카톡 24시간 상담', '카톡 문의 24시간', '카카오톡 v10.2.1 업데이트', '카카오톡 11.0.5', '카카오뱅크 abcd1234', '온라인 abc1234', '가이드라인 v2beta', '라인 height 200px', '라인 A100 모델', '지하철 2호선 라인', 'line 200px', 'line-height: 1.5em', 'line 42: error E1234', 'at line 1234', 'offline mode2', 'inline block1', 'Telegram Desktop', 'Telegram: Contact', 'Telegram for Android', 'WhatsApp Web', 'Signal strength 80dBm', 'signal handler sig9', 'Discord server', 'Messenger app', 'Line chart of 2026', 'deadline 2026b', 'tele2 network', '@media (max-width: 600px)', '@import url', '@param name', '@2x', '@org/package', 'npm i @types/node', '@everyone', 'icon@2x.png', '카톡으로 문의하세요', '카카오톡 채널 추가', '인스타그램 팔로우', 'dm 주세요', '10:30 @ 회의실']) is(s, '', ['messenger']);

/* N8 웹 주소 */
for (const [s, u] of [['https://example.com', 0], ['http://example.com:8080/a?b=1#c', 0], ['www.example.com', 0], ['example.com', 0], ['홈페이지 example.co.kr 입니다', 'example.co.kr'], ['example.com/event/123', 0], ['(https://example.com/a)', 'https://example.com/a'], ['가나다.com 접속', '가나다.com'], ['가나다.한국', 0], ['주소는 gana-da77.xyz.', 'gana-da77.xyz'], ['EXAMPLE.COM', 0], ['hxxps://example[.]com/a', 0], ['example[.]com', 0], ['sub.shop.example.top/login', 0], ['bit.ly/3AbCd', 0], ['접속: goldbet77.cc', 'goldbet77.cc'], ['xn--9i1b.com', 0], ['ｅｘａｍｐｌｅ．ｃｏｍ', 0], ['http://localhost:3000/a', 0], ['ftp://example.com/x', 0], ['https://example.com/이벤트/신청', 0]]) is(s, 'link:' + (u || s));
is('https://example.com/?tel=010-1234-5678&a=1', 'link:https://example.com/?tel=010-1234-5678&a=1', ['link']);
ok(!/example|tel=|&a=1/.test('https://example.com/?tel=010-1234-5678&a=1'.split('').filter((c, i) => !P.find('https://example.com/?tel=010-1234-5678&a=1').some(([, a, b]) => i >= a && i < b)).join('')), '주소 속 전화번호: 주소 전체가 덮이지 않음');
for (const s of ['node.js', 'index.html', 'README.md', 'main.py 실행', 'app.min.js', 'v1.2.3', '3.14', '1.5.0', '2026.12.26', 'e.g. this', 'i.e. that', 'a.m. 10시', 'photo.jpg', 'report.pdf', 'Mr.Kim', 'U.S.A', '10.5kg', '끝.그리고', 'abc@naver.com', 'data.frame', 'config.yaml', 'end.Next', '원.달러']) is(s, '', ['link']);

/* 1.4.1 끝자리 전체: 경로가 있으면 모두, 이름만 있으면 파일 이름 · 코드와 헷갈리는 것만 뺀다 */
{ const T = globalThis.TAKBON_TLDS.split(/\s+/), skip = P.TYPES.filter(t => t !== 'link'), whole = s => { const r = P.find(s, skip); return r.length === 1 && r[0][1] === 0 && r[0][2] === s.length; }; ok(T.length > 1200 && T.includes('gle'), '끝자리 목록', T.length);
  const a = T.filter(t => !whole(`hanji-shop.${t}/abc`)), b = T.filter(t => !whole(`hanji-shop.${t}`)); ok(!a.length, '경로가 있는 주소를 놓친 끝자리', a.join(' ')); ok(b.sort().join() === 'cab,do,java,map,md,mov,ms,pl,ps,py,rs,sc,sh,so,tf,zip,삼성', '이름만 있는 주소를 놓친 끝자리', b.join(' ')); }
for (const [s, u] of [['goo.gle/abcd', 0], ['forms.gle/AbC123', 0], ['자세히: goo.gle/abcd 외 링크 5개', 'goo.gle/abcd'], ['goo.gle/abcd에서', 'goo.gle/abcd에서'], ['about.google', 0], ['blog.google/products', 0], ['GOO.GLE/ABCD', 0], ['hanji.photography', 0], ['пример.рф', 0], ['例え.みんな/a', 0], ['münchen.de', 0], ['가나다.한국에서 만나요', '가나다.한국'], ['goo[.]gle/abcd', 0], ['shop.hanji.map/a', 0], ['hanji.zip/get', 0], ['hanji.gle:8080', 0]]) is(s, 'link:' + (u || s), ['link']);
for (const s of ['window.open("a")', 'array.map(x)', 'document.open', 'items.map(f)', 'archive.zip', 'main.rs', 'run.sh', 'libfoo.so', 'intro.mov', 'Main.java', 'notes.md 파일', '문장.삼성전자는', '끝났다.한국어로', '3.kg', '1.0.build', '10.km/h', 'Hello.World', '완료.Play', 'self.date', '그렇다.이제', 'a.b.c', 'foo.bar(1)']) is(s, s === 'Hello.World' ? 'link:Hello.World' : '', ['link']);

/* N9 대표 번호 */
for (const s of ['1588-1234', '1800-9999', '1661.2345', '080-123-4567', '080 123 4567']) is(s, 'phone:' + s);
is('고객센터 15881234', 'phone:15881234'); is('대표전화 1588 1234', 'phone:1588 1234');
for (const s of ['15881234', '1588 1234', '1588-1592년', '1600-1800원', '1900-2000', '1577-15', '21588-1234', '1588-12345', '주문 1588-1234-5678-1234']) ok(!/phone/.test(got(s)), JSON.stringify(s), '→', got(s));

for (const s of ['0 1 0 1 2 3 4 5 6 7 8', '0 1 0 - 1 2 3 4 - 5 6 7 8', 'O1O-1234-5678', '공일공-1234-5678', '공일공 일이삼사 오육칠팔', 'OlO 9876 5432', '010~1234~5678', '010 · 1234 · 5678', '010*1234*5678', '01012 345678']) is(s, 'phone:' + s);
for (const s of ['0 1 0 1', 'olo is a word here', '영일만 해수욕장 이일이', '2010 1234 5678', '0.1.0.1.2.3', '01 02 03 04 05 06 07', '00 10 20 30 40 50 60 70', '010 매장 1234']) is(s, '');

/* N5 낱말 */
P.setWords(['가람상사', '홍길동 010', 'Proj X', '010-1234-5678 내선', '가.나+다']);
is('(주)가람 상사 안내', 'word:가람 상사'); is('proj x 회의', 'word:proj x'); is('가.나+다 와 가나다', 'word:가.나+다'); is('가람상사'.normalize('NFD') + ' 안내', 'word:' + '가람상사'.normalize('NFD'));
{ const s = '홍길동 010-1234-5678 내선 3', left = [...s].filter((c, i) => !P.find(s, P.TYPES.filter(t => t !== 'email')).some(([, a, b]) => i >= a && i < b)).join(''); ok(left.trim() === '-1234-5678 내선 3' || left.trim() === '3', '끈 종류와 겹친 낱말', left); }
ok(!P.hasWord('가나다'), '없는 낱말'); P.setWords([]); is('가람상사', '');

/* 이름표 */
for (const s of ['카톡 ID', '카카오톡 아이디', '텔레그램', 'Telegram', 'LINE ID:', '메신저', 'WeChat ID']) ok(L.of(s)?.t === 'messenger', '이름표', s);
for (const s of ['라인 높이', 'line height', '카톡 문의하기 버튼', '이메일']) ok(L.of(s)?.t !== 'messenger', '이름표 아님', s);
ok(L.of('이름')?.t === 'name' && L.of('주문번호')?.t === 'code', '확장의 이름표 그대로');

/* N6 확장이 찾는 것은 모두 찾는다 */
for (const s of ['홍길동 010-1234-5678 garam@example.com', '계좌 110-123-456789', '900101-1234567', 'DB_PASSWORD=Tr0ub4dor&3', 'postgres://a:s3cretPw@db.example.com/x', '4111 1111 1111 1111', '여권 M12345678', '+44 20 7946 0958', '192.0.2.10', '11-22-333333-44']) for (const [t, a, b] of B.find(s)) ok(P.find(s).some(r => r[0] === t && r[1] === a && r[2] === b), '확장이 찾은 것', s, t);

/* 속도: 되풀이되는 글에서 멈추지 않는다 */
for (const [k, s] of Object.entries({ a: 'a'.repeat(20000), 점: 'a.'.repeat(10000), 가: '가'.repeat(20000), 카: '카톡 '.repeat(5000), 카2: '카톡 문의 : '.repeat(3000), at: '@a'.repeat(10000), 수: '1588-'.repeat(4000), 줄: 'a-'.repeat(10000), 라: 'line id id id id '.repeat(1500), 별: '카톡' + ' *'.repeat(10000) })) { const t = performance.now(); P.find(s); const ms = performance.now() - t; ok(ms < 400, '느림', k, Math.round(ms) + 'ms'); }
console.log(bad ? `실패 ${bad} / ${n}` : `모두 통과 ${n}`); process.exit(bad ? 1 : 0);
