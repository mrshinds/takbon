// 확장의 실제 코드(claude.js)로 context.md를 만든다. 사용: node tests/context.mjs <ko|en> → 표준 출력
const want = process.argv[2] || 'ko';
globalThis.chrome = { i18n: { getUILanguage: () => want }, storage: { sync: { get: async () => ({ lang: want }) } } };
const { contextText } = await import('../claude.js'); const { t, loadLang } = await import('../i18n.js'); await loadLang();
const rec = { title: want === 'ko' ? '주문 관리: 연우 문방 / 12월' : 'Orders: Yeonwoo Stationery / December [draft]', url: 'https://yeonwoo.example/orders?month=12', mode: 'full', scale: 1, width: 1280, height: 4000, createdAt: new Date(2026, 11, 20, 9, 30).getTime(), ctx: { vw: 1280, vh: 800, dpr: 1 }, pii: [] };
const tiles = [{ cssY0: 0, cssY1: 2000 }, { cssY0: 2000, cssY1: 4000 }];
process.stdout.write(contextText(rec, tiles, { heading: '# ' + t('탁본 캡처'), mask: true }) + '\n\n' + t('파일: {list} (위에서 아래 순서)', { list: '01.png, 02.png' }) + '\n');
