import { t, loadLang, applyDom } from './i18n.js';
await loadLang(); applyDom();
document.title = t('탁본');
const cmds = await chrome.commands.getAll();
for (const el of document.querySelectorAll('kbd[data-cmd]')) {
  const c = cmds.find(x => x.name === el.dataset.cmd);
  el.textContent = c && c.shortcut ? c.shortcut : t('지정 안 함');
}
document.querySelector('#keys').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

/* 첫 장면: 웹페이지를 탁본으로 떠내고, 개인정보를 먹으로 가리고, 낙관을 찍는다. 한 번만 저절로 보여 준다(상점 · 주문 · 연락처는 지어낸 것) */
import('./rubbing.js').then(async m => {
  const rows = [['1042', '송연먹', '010-2000-1000', 'garam10@example.com', '38,000'], ['1041', '화선지 두루마리', '010-2737-4571', 'sol.lee17@example.com', '27,000'], ['1040', '문진', '010-3474-8142', 'haneul24@example.com', '31,000'],
    ['1039', '단계연 벼루', '010-4211-2713', 'byeori31@example.com', '92,000'], ['1038', '순지 한지 20장', '010-4948-6284', 'noeul38@example.com', '18,000'], ['1037', '세필 붓', '010-5685-9855', 'daon45@example.com', '24,000']];
  const f = await m.film(document.querySelector('#film'), {
    shop: t('연우 문방'), nav: ['상품', '주문', '정산'].map(s => t(s)), title: t('주문 관리'), head: ['번호', '상품', '연락처', '이메일', '금액'].map(s => t(s)),
    rows: rows.map(r => r.map((s, i) => i === 1 ? t(s) : s)), foot: 'yeonwoo.example'
  }, '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif');
  document.querySelector('#replay').onclick = () => f.play();
  if (document.hidden) { f.show(0); document.addEventListener('visibilitychange', () => f.play(), { once: true }); } else f.play();
  globalThis.takbonFilm = f;
});
