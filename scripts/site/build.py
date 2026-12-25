"""소개 페이지 만들기: docs/index.html(한국어) · docs/en/index.html(영어) · llms.txt · sitemap.xml · docs/assets/
사용: python3 scripts/site/build.py [영상과 그림이 있는 폴더]   (폴더를 주지 않으면 글과 코드만 다시 만든다)
글은 모두 이 파일에 있다. 페이지 · 구조화 데이터 · llms.txt가 같은 글을 쓰게 해서 서로 어긋나지 않게 한다."""
import sys, os, json, re, html, shutil, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); DOCS = f'{ROOT}/docs'; A = f'{DOCS}/assets'
SITE = 'https://mrshinds.github.io/takbon/'; GH = 'https://github.com/mrshinds/takbon'; STORE = 'https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb'; FAIRY = 'https://fairy.hada.io/@takbon'
VER = json.load(open(f'{ROOT}/manifest.json', encoding='utf-8'))['version']; DATE = '2026-12-24'       # 공개하는 날로 바꾼다
VIDEO_AT = '2026-12-24T12:00:00+09:00'       # 지금 시연 영상을 처음 올린 때. 영상을 바꿀 때만 고친다(구글은 시각과 시간대까지 요구한다)
rd = lambda p: open(p, encoding='utf-8').read()
def wr(p, s): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8', newline='\n').write(s)

KO = dict(lang='ko', locale='ko_KR', url=SITE, r='', other='en/', other_lang='en', other_name='English', name='탁본', store=STORE,
 title='탁본 — 개인정보 걱정 없는 화면 캡처 | 크롬 확장 프로그램', desc='캡처한 화면에서 전화번호, 이메일, 계좌번호 등 개인정보로 보이는 글자를 찾아 표시하고, 저장하거나 공유하기 전에 한 번에 가려 주는 무료 크롬 확장 프로그램입니다.',
 h1='개인정보 걱정 없는 화면 캡처', lead='캡처한 화면에서 개인정보로 보이는 글자를 찾아 표시하고, 저장하거나 공유하기 전에 한 번에 가려 줍니다.', install='Chrome에 추가', free='무료 · 오픈소스 · 회원 가입 없음', again='다시 보기',
 film_alt='비석에 한지를 덮고 먹방망이로 두드리면 주문 관리 웹페이지가 떠오르고, 연락처와 이메일이 먹으로 가려진 뒤 붉은 낙관이 찍히는 장면',
 why_h='스크린샷에는 다른 사람의 개인정보가 함께 담기기 쉽습니다', why='무심코 누른 스크린샷에 나도 모르게 다른 사람의 연락처나 계좌번호가 함께 담기곤 합니다. 탁본은 캡처를 저장하거나 공유하기 전에 개인정보로 보이는 글자가 어디에 있는지 먼저 알려 줍니다.',
 video_alt='탁본으로 주문 관리 페이지를 캡처하고, 찾은 개인정보 61곳을 한 번에 가린 뒤 저장하는 15초 영상', video_note='15초 · 소리 없음. 화면 속 가게와 주문, 연락처는 모두 지어낸 것입니다.',
 try_h='어떤 글자를 찾는지 직접 확인해 보세요', try_p='확장 프로그램과 같은 규칙으로 찾습니다. 아래 글을 고치거나 다른 글을 붙여 넣어 보세요. 입력한 내용은 외부로 전송하지 않습니다.', try_label='개인정보를 찾아볼 글',
 sample='연우 문방 주문 1042 (2026-12-22)\n받는 분: 한가람 010-2000-1000\n이메일: garam10@example.com\n환불 계좌: 110-200-100000\n배송지: 솔빛시 먹골로 12, 3층\n결제 금액: 38,000원', hide='모두 가리기', copy='가린 글 복사',
 yes_h='찾는 것', no_h='찾지 못하는 것', no_p='개인정보를 놓치거나 잘못 찾는 경우가 있습니다. 중요한 캡처는 공유하기 전에 직접 한 번 더 확인해 주세요.',
 yes=[('전화번호 · 이메일', '국내 전화와 미국 · 캐나다 번호, +국가번호로 시작하는 해외 번호'), ('주민등록번호 · 여권번호 · 운전면허번호', '외국인등록번호도 함께 찾습니다'), ('카드번호 · 계좌번호', '날짜와 사업자등록번호, 주문번호나 운송장번호라고 적힌 번호는 제외합니다'), ('비밀번호 · API 키 · IP 주소', '설정 파일, 명령어, 접속 주소에 적힌 것도 찾습니다'), ('이름 · 주소지 · 생년월일', '「받는 분」 「배송지」처럼 항목 이름이 함께 적혀 있을 때'), ('내 단어', '설정에 등록해 둔 이름이나 프로젝트명')],
 no=[('이미지 속 글자', '크기가 큰 이미지는 위치를 표시해 드립니다'), ('다른 사이트에서 불러온 화면', '위치를 표시하고 한 번에 가릴 수 있습니다'), ('문장 중간에 나오는 이름', '「김한결 대리와 통화함」 같은 문장에 있는 이름은 찾지 못합니다')],
 ai_h='AI 채팅에 올리기 전에 개인정보를 가릴 수 있습니다', ai=['AI가 화면을 직접 보는 기능은 편리하지만 화면에 있는 내용을 모두 보게 됩니다. 탁본으로 캡처하면 먼저 확인하고 필요한 부분만 보낼 수 있습니다.', '긴 캡처를 ChatGPT, Claude, Gemini에 그대로 올리면 글자가 흐려져 잘 읽지 못할 때가 있습니다. 탁본은 글자가 잘리지 않는 위치에서 이미지를 여러 장으로 나눠 줍니다. 한 장씩 복사하거나 폴더에 저장해서 올리면 됩니다.', 'PC용 Claude 앱을 사용한다면 설정에서 연동을 켜고 채팅에 「탁본 봐」라고 입력해도 됩니다. 이때 Claude는 편집기에서 내보낸 캡처만 읽습니다.'],
 ai_alt='탁본 편집기에서 연락처와 이메일, 계좌번호를 가린 긴 주문 목록을 이미지 세 장으로 나눈 화면', ai_cap='주문 96건이 담긴 긴 페이지를 가린 뒤 세 장으로 나눈 모습입니다.',
 ways_h='네 가지 방법으로 캡처할 수 있습니다', ways=[('전체 페이지', '스크롤해야 보이는 부분까지 한 장으로 캡처합니다. 화면을 따라다니는 메뉴는 한 번만 나옵니다.', 'Alt+Shift+F'), ('범위', '시작할 곳을 클릭하고 스크롤한 뒤 끝낼 곳을 클릭하면 그 사이만 캡처합니다.', 'Alt+Shift+D'), ('보이는 화면', '지금 보이는 화면만 캡처합니다. 타이머를 쓰면 마우스를 올려야 나타나는 메뉴도 캡처할 수 있습니다.', 'Alt+Shift+V'), ('요소', '표나 카드처럼 페이지의 일부만 골라 캡처합니다.', 'Alt+Shift+E')],
 save='자르기, 펜, 도형, 글자 등으로 편집한 뒤 PNG, JPG, PDF로 저장합니다. PDF에서는 페이지에 있던 링크도 누를 수 있습니다.',
 priv_h='캡처한 이미지는 사용자의 컴퓨터에만 저장합니다', priv=[('외부로 전송하지 않습니다', '개인정보를 찾고 가리는 작업은 모두 사용자의 컴퓨터에서 처리합니다. 회원 가입이 없고 사용 기록도 수집하지 않습니다.'), ('찾은 내용은 저장하지 않습니다', '화면에서 어디에 있는지 위치만 저장합니다.'), ('캡처를 시작한 탭만 읽습니다', '설치할 때 모든 사이트를 읽는 권한을 요청하지 않습니다.'), ('검은색으로 완전히 덮습니다', '글자를 흐리게 하지 않습니다. PDF의 링크나 파일 이름에 들어 있는 개인정보도 함께 지웁니다.')],
 faq_h='자주 묻는 질문', faq=[
  ('캡처할 때 개인정보를 자동으로 가릴 수 있나요?', '네. 탁본은 저장하거나 복사하기 전에 개인정보로 보이는 글자를 찾아 묻고, 「가리고 저장」을 누르면 모두 가립니다. 설정에서 「항상 자동으로 가리기」를 켜면 묻지 않고 가립니다.'),
  ('캡처한 이미지가 외부로 전송되나요?', '아니요. 서버가 없고, 캡처는 사용자 컴퓨터에만 저장합니다. 이미지가 밖으로 나가는 것은 사용자가 직접 복사하거나 저장해서 보낼 때뿐입니다.'),
  ('ChatGPT나 Claude에 화면을 보여 주기 전에 개인정보를 지우려면 어떻게 하나요?', '탁본으로 캡처한 뒤 편집기의 「AI에 보내기」에서 복사하면 됩니다. 개인정보로 보이는 글자가 남아 있으면 보내기 전에 멈추고 묻습니다.'),
  ('ChatGPT에 긴 스크린샷을 붙이면 왜 글자가 흐려지나요?', 'AI 채팅이 긴 이미지를 축소해서 읽기 때문입니다. 탁본은 이미지를 여러 장으로 나눠 글자 크기가 줄어들지 않게 합니다.'),
  ('왜 모자이크 대신 검게 덮나요?', '흐리게 하거나 모자이크한 글자는 되살려지는 경우가 있습니다. 불투명하게 덮은 자리에는 원래 글자의 정보가 남지 않습니다. 모자이크도 도구로는 들어 있습니다.'),
  ('이미 가린 캡처의 원본은 남나요?', '최근 캡처를 모아 두는 「도록」에는 가리지 않은 원본이 남습니다. 이 컴퓨터의 크롬에만 저장되고, 가려서 내보낸 뒤 「원본 지우기」를 누르면 가린 이미지만 남습니다.'),
  ('무료인가요?', '네. MIT 라이선스로 공개한 개인 오픈소스 프로젝트입니다. 코드는 GitHub에서 누구나 확인할 수 있습니다.'),
  ('어떤 브라우저에서 쓸 수 있나요?', '크롬에서 시험했습니다. 크롬 정책상 크롬 설정 페이지와 크롬 웹 스토어, 새 탭은 캡처할 수 없습니다.')],
 end_h='탁본은 비석의 글씨를 종이에 떠내는 일입니다', end_p='웹페이지를 한 장의 이미지로 남긴다는 뜻으로 이름을 지었습니다.',
 links=[('크롬 웹 스토어', STORE), ('GitHub 저장소', GH), ('개인정보 처리방침', GH + '/blob/main/PRIVACY.md'), ('바뀐 점', GH + '/blob/main/CHANGELOG.md'), ('문의 · 오류 신고', GH + '/issues'), ('Fairy에서 후원하기', FAIRY)])

EN = dict(lang='en', locale='en_US', url=SITE + 'en/', r='../', other='../', other_lang='ko', other_name='한국어', name='takbon', store=STORE,
 title='takbon — Privacy-Safe Screenshot | Chrome extension', desc='A free Chrome extension that finds text that looks like personal data in your screenshots and lets you hide it all in one click before you save or share them.',
 h1='Privacy-safe screenshots', lead='takbon finds text that looks like personal data in your capture and lets you hide it all in one click before you save or share the image.', install='Add to Chrome', free='Free · Open source · No account', again='Replay',
 film_alt='Paper is laid over a stone and dabbed with ink until an orders page appears. Phone numbers and emails are inked over, then a red seal is stamped.',
 why_h='Screenshots often include someone else’s details', why='It’s easy to take a screenshot without noticing that someone else’s contact details or account number is in it. Before you save or share a capture, takbon shows you where the text that looks like personal data is.',
 video_alt='A 15-second video: takbon captures an orders page, hides the 61 spots it found in one click, and saves the image', video_note='15 seconds, no sound. The shop, orders and contacts on screen are made up.',
 try_h='Paste some text to see what it finds', try_p='This page runs the same rules as the extension. Edit the text below or paste your own. What you type stays on this page.', try_label='Text to check for personal data',
 sample='Yeonwoo Paper, order 1042 (2026-12-22)\nShip to: Garam Han, (415) 555-0132\nEmail: garam10@example.com\nRefund account: 110-200-100000\nAddress: 12 Meokgol-ro, 3F, Solbit\nServer: 203.0.113.24', hide='Hide all', copy='Copy redacted text',
 yes_h='What it finds', no_h='What it misses', no_p='It can miss personal data or mark the wrong text. Please check important captures yourself before you share them.',
 yes=[('Passwords, API keys, tokens and IP addresses', 'In config files, commands and connection URLs too'), ('Emails', 'In any language'), ('Card numbers and account numbers', 'Dates and labeled order or tracking numbers are left alone'), ('Phone numbers', 'US, Canadian and Korean formats, and any number written with + and a country code'), ('Korean resident ID, passport and driver’s license numbers', 'Other countries’ ID formats are not covered yet'), ('Names, postal addresses and dates of birth', 'When a label says so, like “Customer”, “Ship to” or “DOB”'), ('Your own words', 'Names or project names you add in Settings')],
 no=[('Text inside images', 'Large images are outlined and pointed out'), ('Embeds from other sites', 'It tells you how many there are and can cover them all'), ('Names in running text', 'In “Spoke with Garam on Monday” nothing labels the name, so it is missed')],
 ai_h='Hide personal data before you upload to an AI chat', ai=['Tools that let AI look at your screen are handy, but they see everything on it. With takbon a person checks first and hands over only what should be seen.', 'AI chats such as ChatGPT, Claude and Gemini shrink tall images, so the text blurs. takbon finds rows without text and splits the capture into pieces of at most 2000 px per side. Copy them one by one or export them to a folder.', 'If you use the Claude desktop app, turn on the integration and type “look at my takbon capture” in a chat. The connector reads only the captures you exported from the editor.'],
 ai_alt='The takbon editor splitting a long orders list into three images, with phones, emails and account numbers hidden', ai_cap='A page with 96 orders, hidden and split into three images.',
 ways_h='Four ways to capture', ways=[('Full page', 'Top to bottom as one image. Sticky headers appear once, and lazy images are loaded first.', 'Alt+Shift+F'), ('Range', 'Click where it starts, scroll, then click where it ends. The guide snaps to image, table and paragraph edges.', 'Alt+Shift+D'), ('Visible area', 'Set a delay to capture menus that appear on hover.', 'Alt+Shift+V'), ('Element', 'Pick a single table or card.', 'Alt+Shift+E')],
 save='Crop, mark up and add text in the editor, then save as PNG, JPG or PDF. Links on the page stay clickable in the PDF.',
 priv_h='Captures stay on your computer', priv=[('Nothing is sent anywhere', 'Finding and hiding personal data both happen on your computer. No account, no usage statistics.'), ('The text it finds is never stored', 'takbon remembers only where it is.'), ('It reads only the tab you capture', 'It does not ask for access to every site when you install it.'), ('It covers instead of blurring', 'Hidden spots are solid black, and links under them in PDFs and personal data in file names are removed too.')],
 faq_h='Questions', faq=[
  ('Can it hide personal data in screenshots automatically?', 'Yes. takbon asks before you save or copy, and “Hide and save” covers everything it found. Turn on “Always hide automatically” in Settings to skip the question.'),
  ('Are my screenshots uploaded anywhere?', 'No. There is no server. Captures are stored only on your computer, and an image leaves it only when you copy or send it yourself.'),
  ('How do I redact a screenshot before pasting it into ChatGPT or Claude?', 'Capture the page with takbon and copy it from “Send to AI” in the editor. If something still looks like personal data, takbon stops and asks before you copy.'),
  ('Why does text get blurry when I paste a long screenshot into ChatGPT?', 'AI chats shrink tall images before reading them. takbon splits the image between lines of text so the letters keep their size.'),
  ('Why solid black instead of blur?', 'Blurred or pixelated text can sometimes be recovered. A solid cover leaves nothing of the original letters. Pixelate is still there as a tool.'),
  ('Does it work outside Korea?', 'Capturing, editing and splitting work on any page. Emails, card numbers, IP addresses, passwords and API keys are found everywhere. Phone numbers are found in US, Canadian and Korean formats, and anywhere when written with + and a country code. ID formats are Korean for now.'),
  ('Is it free?', 'Yes. It is a personal open-source project under the MIT license, and anyone can read the code on GitHub.'),
  ('Which browsers does it support?', 'It is tested on Chrome. Chrome does not allow extensions to capture its settings pages, the Chrome Web Store or the new tab page.')],
 end_h='Takbon is the Korean word for a stone rubbing', end_p='The name is about keeping a web page as one image.',
 links=[('Chrome Web Store', STORE), ('GitHub repository', GH), ('Privacy policy', GH + '/blob/main/PRIVACY.md'), ('Changelog (Korean)', GH + '/blob/main/CHANGELOG.md'), ('Questions and bug reports', GH + '/issues'), ('Sponsor on Fairy', FAIRY)])

e = lambda s: html.escape(s, quote=True)
def ld(t):
    app = {'@type': 'SoftwareApplication', '@id': SITE + '#app', 'name': 'takbon (탁본)', 'alternateName': ['탁본', 'takbon — Privacy-Safe Screenshot', '탁본 — 개인정보 걱정 없는 화면 캡처'], 'description': t['desc'], 'applicationCategory': 'BrowserApplication', 'applicationSubCategory': 'Screenshot', 'operatingSystem': 'Google Chrome', 'softwareVersion': VER, 'inLanguage': ['ko', 'en'], 'isAccessibleForFree': True,
        'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'KRW'}, 'license': 'https://opensource.org/license/mit', 'url': t['url'], 'downloadUrl': STORE, 'installUrl': STORE, 'sameAs': [GH, STORE], 'image': f"{SITE}assets/og-{t['lang']}.jpg", 'author': {'@type': 'Person', 'name': 'mrshinds', 'url': 'https://github.com/mrshinds'}, 'featureList': [a for a, *_ in t['ways']] + [a for a, _ in t['yes']]}
    faq = {'@type': 'FAQPage', 'inLanguage': t['lang'], 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in t['faq']]}
    vid = {'@type': 'VideoObject', 'name': t['h1'], 'description': t['video_alt'], 'thumbnailUrl': f"{SITE}assets/takbon-{t['lang']}.jpg", 'contentUrl': f"{SITE}assets/takbon-{t['lang']}.mp4", 'uploadDate': VIDEO_AT, 'duration': 'PT15S'}
    return json.dumps({'@context': 'https://schema.org', '@graph': [app, faq, vid]}, ensure_ascii=False, indent=1).replace('<', '\\u003c')
def page(t):
    v = {k: e(x) if isinstance(x, str) else x for k, x in t.items()}; li = lambda xs: ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in xs); dl = lambda xs, w=False: ''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a, b in xs)
    v |= dict(yes=li(t['yes']), no=li(t['no']), ai=''.join(f'<p>{e(x)}</p>' for x in t['ai']), ways=''.join(f'<tr><th scope="row">{e(a)}</th><td>{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in t['ways']), priv=dl(t['priv']), faq=dl(t['faq']), links=''.join(f'<li><a href="{e(u)}">{e(a)}</a></li>' for a, u in t['links']), ld=ld(t))
    s = re.sub(r'\{(\w+)\}', lambda m: v[m.group(1)], rd(f'{HERE}/page.html')); return s
def film():
    """확장의 rubbing.js에서 첫 화면용 9.4초 장면을 만든다: 그림은 같고 박자와 두드리는 횟수만 다르다"""
    s = rd(f'{ROOT}/rubbing.js')
    for a, b in [("export const END = 6;", "export const END = 9.4;"), ("{ lay: [.05, .85], damp: [.75, 1.1], pad: .8, dab: 1.12, mark: 3.5, hide: 4.3, stamp: 5.0, hit: 5.32, lift: 5.52, off: 5.95 }", "{ lay: [.12, 1.3], damp: [1.05, 1.75], pad: 1.5, dab: 1.9, mark: 5.7, hide: 6.8, stamp: 7.8, hit: 8.42, lift: 8.66, off: 9.3 }"),
        ("cols = 5, rows = 3", "cols = 6, rows = 4"), ("(j % 2 ? .16 : -.16)", "(j % 2 ? .24 : -.24)"), ("r: 232 }", "r: 200 }"), ("for (let i = 0; i < 3; i++) dabs.push({ x: K.x + K.w * (.14 + .36 * i)", "for (let i = 0; i < 6; i++) dabs.push({ x: K.x + K.w * (.05 + .18 * i)"), ("i < 1 ? .24 : i < 3 ? .16 : .1 + R() * .025", "i < 1 ? .34 : i < 3 ? .22 : .097 + R() * .03"),
        ("AT.mark + i * .04, AT.mark + .26 + i * .04", "AT.mark + i * .06, AT.mark + .32 + i * .06"), ("AT.hide + i * .036, AT.hide + .2 + i * .036", "AT.hide + i * .055, AT.hide + .26 + i * .055"),
        ("STONE = 2600", "STONE = 3400"), ("X.drawImage(stone, -(STONE - W) / 2, 0); X.translate((W - BW) / 2, 0);", "const ox = canvas.dataset.side === 'right' && W > 1600 ? W - 1330 : (W - BW) / 2;                    // 넓은 화면에서는 왼쪽에 글이 들어갈 돌을 남긴다\n    X.drawImage(stone, ox - (STONE - BW) / 2, 0); X.translate(ox, 0);")]:
        assert s.count(a) == 1, a; s = s.replace(a, b)
    return '// scripts/site/build.py가 rubbing.js에서 만든 파일입니다. 고칠 때는 원본을 고치세요.\n' + s
def llms():
    k, n = KO, EN; b = lambda xs: '\n'.join(f'- {a}: {x}' for a, x, *_ in xs)
    return f"""# takbon (탁본)

> {n['desc']} Version {VER}, MIT license, by mrshinds. 한국어: {k['desc']}

takbon does not use a server, an account or analytics. Detection is pattern based and runs on the user's computer. It can miss things, and it does not read text inside images or embeds from other sites; it outlines them and reports how many there are. Names, postal addresses and dates of birth are found only when a table heading, form label or an inline label such as “Ship to:” identifies them. Phone numbers are found in Korean, US and Canadian formats and, for other countries, when written with + and a country code. Resident ID, passport and driver's license formats are Korean only.

## Finds

{b(n['yes'])}

## Captures

{b(n['ways'])}
- Output: PNG, JPG, PDF with clickable links; pieces of at most 2000 px per side for AI chats

## Questions and answers

{chr(10).join(f'- {q} {a}' for q, a in n['faq'])}

## 질문과 답 (한국어)

{chr(10).join(f'- {q} {a}' for q, a in k['faq'])}

## Links

- [Introduction (English)]({n['url']}): what it does, a 15-second video, and a box to try the detection rules
- [소개 페이지 (한국어)]({k['url']}): 하는 일, 15초 영상, 규칙을 시험해 보는 칸
- [Chrome Web Store]({STORE}): install
- [Source code and README]({GH}): MIT license
- [Privacy policy]({GH}/blob/main/PRIVACY.md)

## Optional

- [Detection rules]({GH}/blob/main/pii.js): patterns. Labels for names, addresses and similar are in [label.js]({GH}/blob/main/label.js)
- [Changelog]({GH}/blob/main/CHANGELOG.md): in Korean
"""
def main():
    os.makedirs(A, exist_ok=True)
    wr(f'{DOCS}/index.html', page(KO)); wr(f'{DOCS}/en/index.html', page(EN)); wr(f'{DOCS}/llms.txt', llms()); wr(f'{DOCS}/.nojekyll', '')
    alt = ''.join(f'<xhtml:link rel="alternate" hreflang="{t["lang"]}" href="{t["url"]}"/>' for t in (KO, EN))
    wr(f'{DOCS}/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + ''.join(f'<url><loc>{t["url"]}</loc><lastmod>{DATE}</lastmod>{alt}</url>' for t in (KO, EN)) + '</urlset>\n')
    for f in ('site.css', 'site.js'): shutil.copy(f'{HERE}/{f}', f'{A}/{f}')
    wr(f'{A}/film.js', film()); shutil.copy(f'{ROOT}/seal.js', f'{A}/seal.js'); [shutil.copy(f'{ROOT}/{f}', f'{A}/{f}') for f in ('pii.js', 'label.js')]; shutil.copy(f'{ROOT}/icons/128.png', f'{A}/icon.png')
    if not os.path.exists(f'{A}/pretendard.woff2'):                     # KS X 1001 한글 2,350자 + 기호만 남긴 글꼴(SIL OFL)
        ks = ''.join(chr(c) for c in range(0xAC00, 0xD7A4) if len(chr(c).encode('euc-kr', 'ignore')) == 2); open('/tmp/chars.txt', 'w').write(ks + ''.join(map(chr, range(32, 127))) + '·—–…「」『』“”‘’→←↑↓•×©ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ')
        subprocess.run(['pyftsubset', f'{ROOT}/fonts/PretendardVariable.woff2', '--text-file=/tmp/chars.txt', '--flavor=woff2', f'--output-file={A}/pretendard.woff2', '--layout-features=kern,tnum,calt'], check=True); shutil.copy(f'{ROOT}/fonts/LICENSE.txt', f'{A}/pretendard-LICENSE.txt')
    if len(sys.argv) > 1:
        from PIL import Image
        for l in ('ko', 'en'):
            for x in ('mp4', 'jpg', 'gif'): shutil.copy(f'{sys.argv[1]}/vo/takbon-{l}.{x}', f'{A}/takbon-{l}.{x}')
            Image.open(f'{sys.argv[1]}/v_{l}/ai.png').convert('RGB').resize((1770, 1140), Image.LANCZOS).save(f'{A}/ai-{l}.webp', quality=84, method=6)
    print('만들었습니다', VER)
main()
