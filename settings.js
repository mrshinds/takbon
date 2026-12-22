export const DEFAULTS = {
  lang: 'auto',             // auto(크롬 언어) | ko | en
  // 캡처
  preScroll: true,          // 캡처 전에 끝까지 훑어 늦게 뜨는 이미지를 불러옴
  hideFixed: true,          // 따라다니는 머리글·배너가 한 번만 찍히게
  disableTransitions: true,
  scrollDelay: 150,
  maxScreens: 80,
  // 캡처한 다음
  afterCapture: 'editor',   // editor | copy | download | ai
  historyLimit: 30,
  keepDays: 0,              // 이 날수가 지난 캡처는 도록에서 지운다. 0 = 정하지 않음
  dropOriginal: false,      // 가려서 내보내면 도록에서 원본을 지우고 가린 그림만 남긴다
  // AI에 보내기
  claudeEdge: '2000',       // 조각 한 변: 2000(권장) | 2576 | 1568 — claude.js PROFILES
  tileLabels: true,         // 여러 장이면 조각 위에 번호 띠
  sendContext: true,        // 화면 정보를 글로 함께
  panelTab: 'file',         // 편집기 오른쪽 탭 기억: file | ai
  // 개인정보
  detectPII: true,          // 저장 · 복사 · 보내기 전에 찾아서 알리기
  piiSkip: [],              // 찾지 않을 종류(pii.js TYPES)
  autoRedact: false,        // 묻지 않고 늘 가리기
  // 저장
  format: 'png',            // png | jpeg | pdf
  jpegQuality: 92,
  filename: '{title}_{date}_{time}',
  subfolder: '',
  saveAs: false,
  stamp: false,             // 낙관(주소·캡처 시각)
  pdfMode: 'a4',            // a4 | long
  pdfLinks: true,           // PDF에서 링크 누르기
  smartBreak: true,
  // 연동(선택 기능 — 기본은 꺼 둔다)
  integClaude: false,       // Claude 연동: claude.ai 탭에 넣기 · Claude 앱(PC)으로 보내기
  claudeWhere: 'web',       // app(PC용 Claude 앱 · 「탁본 봐」) | web(열린 claude.ai 탭)
  appSetupDone: false,
  inboxSplit: false         // 다운로드 위치가 「…수신함」이면 탁본 캡처와 그 밖의 다운로드를 나눠 넣기
};
export async function getSettings() {
  const s = await chrome.storage.sync.get(null);
  // 옛 설정 옮기기
  if (s.afterCapture === 'claude') s.afterCapture = 'ai';
  if (s.panelTab === 'claude') s.panelTab = 'ai';
  if (s.claudeTier && !s.claudeEdge) s.claudeEdge = s.claudeTier === 'std' ? '1568' : '2000';
  const { piiWords = [] } = await chrome.storage.local.get('piiWords').catch(() => ({}));   // 내 단어는 크롬 동기화로 나가지 않게 이 컴퓨터에만 둔다
  const out = { ...DEFAULTS, ...s, piiWords };
  out.keepDays = +out.keepDays || 0;
  return out;
}
/** 몇 곳인지: 한 번호가 여러 줄 · 여러 칸에 걸쳤으면 한 곳으로 센다(c = 이어진 자리) */
export const countPII = list => list.length ? Math.max(1, list.filter(q => !q.c).length) : 0;
/* 별점 부탁은 한 번만: 잘 끝난 저장 · 복사가 열 번을 넘고 사흘이 지난 뒤. 센 숫자는 이 컴퓨터에만 두고, 한 번 보이면 지운다 */
const THANKS = 10, DAYS3 = 3 * 864e5;
export async function tally() {
  const { thanks = { n: 0, since: Date.now() } } = await chrome.storage.local.get('thanks').catch(() => ({}));
  if (thanks.done) return false;
  thanks.n++; await chrome.storage.local.set({ thanks }).catch(() => {});
  return thanks.n >= THANKS && Date.now() - thanks.since >= DAYS3;
}
export const asked = () => chrome.storage.local.set({ thanks: { done: 1 } });
export function setSettings(patch) { return chrome.storage.sync.set(patch); }
