/* 탁본 소개 페이지. 방문 기록 · 통계를 모으지 않고, 붙여 넣은 글도 이 페이지 밖으로 보내지 않는다. */
const $ = s => document.querySelector(s), ko = document.documentElement.lang === 'ko';
/* ---------- 첫 화면: 확장 프로그램의 첫 안내와 같은 장면을 더 천천히 ---------- */
import('./film.js').then(async m => {
  const c = $('#film'), wide = matchMedia('(min-width:1080px)'), side = () => { c.dataset.side = wide.matches ? 'right' : ''; }; side(); wide.addEventListener('change', side);
  const T = ko ? { shop: '연우 문방', nav: ['상품', '주문', '정산'], title: '주문 관리', head: ['번호', '상품', '연락처', '이메일', '금액'], items: ['송연먹', '화선지 두루마리', '문진', '단계연 벼루', '순지 한지 20장', '세필 붓'] }
    : { shop: 'Yeonwoo Paper', nav: ['Items', 'Orders', 'Payouts'], title: 'Orders today', head: ['No.', 'Item', 'Phone', 'Email', 'Total'], items: ['Ink stick', 'Paper roll', 'Paperweight', 'Inkstone', 'Hanji, 20 ct', 'Fine brush'] };
  const R = [['010-2000-1000', 'garam10@example.com', '38,000'], ['010-2737-4571', 'sol.lee17@example.com', '27,000'], ['010-3474-8142', 'haneul24@example.com', '31,000'], ['010-4211-2713', 'byeori31@example.com', '92,000'], ['010-4948-6284', 'noeul38@example.com', '18,000'], ['010-5685-9855', 'daon45@example.com', '24,000']];
  const f = await m.film(c, { ...T, rows: R.map((r, i) => [String(1042 - i), T.items[i], ...r]), foot: 'yeonwoo.example' }, getComputedStyle(document.body).fontFamily);
  $('#again').onclick = () => f.play(); f.play(); globalThis.takbonFilm = f;
});
/* ---------- 붙여 넣어 보기: 확장 프로그램이 쓰는 pii.js와 label.js를 그대로 부른다 ---------- */
const N = ko ? { name: '이름', address: '주소지', birth: '생년월일', license: '운전면허번호', password: '비밀번호', secret: '키 · 토큰', email: '이메일', rrn: '주민등록번호', card: '카드번호', phone: '전화번호', ip: 'IP 주소', account: '계좌번호', passport: '여권번호' }
  : { name: 'Name', address: 'Address', birth: 'Date of birth', license: 'Driver’s license', password: 'Password', secret: 'Key or token', email: 'Email', rrn: 'Resident ID', card: 'Card number', phone: 'Phone', ip: 'IP address', account: 'Account number', passport: 'Passport number' };
const txt = $('#txt'), under = $('#under'), slip = $('.slip'), hide = $('#hide'), copy = $('#copy'), L = { hide: hide.textContent, copy: copy.textContent };
function look() {
  const s = txt.value, hits = globalThis.TAKBON_LABEL.find(s), n = {}; let at = 0; under.textContent = '';
  hits.forEach(([type, a, b], i) => { under.append(s.slice(at, a)); const m = document.createElement('mark'); m.textContent = s.slice(a, b); m.style.animationDelay = Math.min(i * 60, 300) + 'ms'; under.append(m); at = b; n[type] = (n[type] || 0) + 1; });
  under.append(s.slice(at) + '\n');
  const list = Object.entries(n).map(([k, v]) => `${N[k]} ${v}`).join(' · ');
  $('#found').textContent = hits.length ? (ko ? `${hits.length}곳을 찾았습니다: ${list}` : `Found ${hits.length}: ${list}`) : (ko ? '개인정보로 보이는 글자가 없습니다' : 'Nothing looks like personal data');
  hide.disabled = !hits.length;
}
txt.addEventListener('input', () => { set(false); look(); });
const set = on => { slip.classList.toggle('hid', on); hide.textContent = on ? (ko ? '되돌리기' : 'Undo') : L.hide; };
hide.onclick = () => set(!slip.classList.contains('hid'));
copy.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(globalThis.TAKBON_PII.mask(txt.value, globalThis.TAKBON_LABEL.find(txt.value))); } catch { ok = false; } copy.textContent = ok ? (ko ? '복사했습니다' : 'Copied') : (ko ? '복사하지 못했습니다' : 'Could not copy'); setTimeout(() => { copy.textContent = L.copy; }, 1800); };
look();
/* 영상은 그림 아무 곳이나 눌러도 시작한다(크롬은 불러오기 전에는 재생 단추만 듣는다) */
const video = $('video');
video.addEventListener('click', e => { if (video.paused && !video.played.length) { e.preventDefault(); video.play().catch(() => {}); } });
