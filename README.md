# 탁본 takbon

**개인정보 걱정 없는 화면 캡처.** 무심코 누른 스크린샷에 나도 모르게 다른 사람의 연락처나 계좌번호가 함께 담기곤 합니다. 탁본은 캡처한 화면에서 개인정보로 보이는 글자를 찾아 표시하고, 저장하거나 공유하기 전에 한 번에 가려 주는 크롬 확장 프로그램입니다. 웹페이지 전체나 원하는 범위를 한 장으로 캡처해 PNG, JPG, PDF로 저장할 수 있습니다.

- 개인정보를 찾고 가리는 작업은 모두 사용자의 컴퓨터에서 처리합니다.
- 캡처한 이미지는 사용자의 컴퓨터에만 저장하며 외부로 전송하지 않습니다. 회원 가입이 없고 사용 기록도 수집하지 않습니다.
- 캡처를 시작한 탭만 읽습니다.
- Claude 연동과 수신함 폴더 기능은 기본으로 꺼져 있습니다.
- MIT 라이선스로 공개한 개인 오픈소스 프로젝트입니다.

![탁본으로 주문 관리 페이지를 캡처하고, 찾은 개인정보를 한 번에 가린 뒤 저장하는 모습](docs/assets/takbon-ko.gif)

화면 속 가게와 주문, 연락처는 모두 지어낸 것입니다.

[소개 페이지](https://mrshinds.github.io/takbon/) · [English](#english) · [개인정보 처리방침](PRIVACY.md) · [변경 이력](CHANGELOG.md)

## 기능

| 캡처 | 단축키 | 설명 |
|---|---|---|
| 전체 페이지 | Alt+Shift+F | 스크롤해야 보이는 부분까지 한 장으로 캡처합니다. 화면을 따라다니는 메뉴는 한 번만 나옵니다. 모달이 열려 있으면 모달의 내용을 끝까지 캡처합니다. |
| 범위 | Alt+Shift+D | 시작할 곳을 클릭하고 스크롤한 뒤 끝낼 곳을 클릭하면 그 사이만 캡처합니다. 안내선이 이미지, 표, 문단의 경계에 맞춰집니다. |
| 보이는 화면 | Alt+Shift+V | 지금 보이는 화면만 캡처합니다. 3 · 5 · 10초 타이머를 쓰면 마우스를 올려야 나타나는 메뉴도 캡처할 수 있습니다. |
| 요소 | Alt+Shift+E | 표나 카드처럼 페이지의 일부만 캡처합니다. ↑ 키로 넓히고 ↓ 키로 좁힙니다. |
| 전체 페이지 → 바로 복사 | 직접 지정 | 편집기를 거치지 않고 클립보드에 복사합니다. |

- **내보내기 전 확인**: 저장 · 복사 · AI 채팅에 보내기 전에 개인정보로 보이는 글자가 있으면 먼저 알려 줍니다. 「가리고 저장」을 누르면 모두 가린 뒤 저장합니다. 설정에서 「항상 자동으로 가리기」를 켜면 묻지 않고 가립니다.
  - 찾는 항목은 이름, 주소지, 전화번호, 이메일, 주민등록번호, 생년월일, 카드번호, 계좌번호, 여권번호, 운전면허번호, IP 주소, 비밀번호, API 키 · 토큰이며 설정에서 고를 수 있습니다. 찾은 글자는 저장하지 않고 위치만 기억합니다.
  - 이름과 주소지, 생년월일은 「받는 분」 「배송지」처럼 항목 이름이 함께 적혀 있을 때 찾습니다. 비밀번호와 정해진 형식이 없는 키는 `DB_PASSWORD=…`나 「비밀번호」 칸처럼 이름이 붙어 있을 때 찾습니다. 주문번호와 운송장번호라고 적힌 번호, 커밋 해시는 알리지 않습니다. 꼭 가려야 하는 이름이나 프로젝트명은 설정의 「내 단어」에 등록해 둘 수 있습니다.
  - 이미지 속 글자와 다른 사이트에서 불러온 화면의 글자는 읽지 못합니다. 크기가 큰 것은 편집기에서 위치를 표시하고, 「이곳도 가리기」로 한 번에 가릴 수 있습니다.
  - 글자를 흐리게 하지 않고 검은색으로 완전히 덮습니다. PDF의 링크, 낙관, 파일 이름에 들어 있는 개인정보도 함께 지우거나 가립니다.
- **편집기**: 자르기, 펜, 형광펜, 사각형, 원, 화살표, 선, 글자, 번호, 모자이크, 검게 가리기를 지원합니다. 되돌리기는 Ctrl+Z, 저장은 Ctrl+S입니다.
- **저장**: PNG · JPG · PDF로 저장합니다. PDF는 A4 여러 쪽(글줄 사이에서 나눔) 또는 긴 한 쪽으로 만들 수 있고, 페이지에 있던 링크를 PDF에서도 누를 수 있습니다. 주소와 캡처 시각을 이미지 아래에 남기는 낙관 기능이 있습니다.
- **AI 채팅에 보내기**: 긴 캡처를 ChatGPT, Claude, Gemini에 그대로 올리면 글자가 흐려져 잘 읽지 못할 때가 있습니다. 탁본은 글자가 잘리지 않는 위치에서 이미지를 한 변 2000px 이하로 나눠 줍니다. 한 장씩 복사하거나 폴더에 저장해서 올리면 됩니다.
- **도록**: 최근 캡처를 이 컴퓨터에 보관하고 다시 열 수 있습니다. 가려서 내보낸 뒤 원본을 지워 가린 이미지만 남기거나, 보관 기간을 정할 수 있습니다.

## 설치

- 크롬 웹 스토어(권장): [탁본 설치 페이지](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb)에서 「Chrome에 추가」를 누릅니다.
- 직접 설치: 이 저장소를 내려받은 뒤 `chrome://extensions`에서 개발자 모드를 켜고 「압축해제된 확장 프로그램을 로드합니다」로 이 폴더를 선택합니다.

## 선택 기능 (설정 › 연동)

두 기능 모두 기본으로 꺼져 있습니다.

- **Claude 연동**: 캡처를 열려 있는 claude.ai 채팅에 바로 첨부하거나 PC용 Claude 앱으로 보냅니다. 켤 때 claude.ai 접근 권한을 요청합니다. PC 앱으로 보내려면 설정에서 받은 `takbon.mcpb`를 Claude 앱 설정 › 확장 프로그램에 끌어다 놓고, 앱 채팅에서 「탁본 봐」라고 입력합니다. 앱 확장은 캡처 폴더를 읽기만 하고 네트워크를 쓰지 않습니다([코드](mcp/server/index.js)).
- **수신함 폴더로 나눠 넣기**: 크롬 다운로드 위치가 「…수신함」으로 끝나는 폴더이면 탁본 캡처는 `탁본\`에, 그 밖의 다운로드는 `다운로드\`에 나눠 저장합니다. 이 기능을 켜 둔 동안에는 크롬의 모든 다운로드 파일 이름을 탁본이 정합니다.

Claude 앱뿐 아니라 Claude Code와 Cursor 등에서도 캡처를 볼 수 있습니다. 「Claude 연동」을 켜지 않아도 「폴더로 내보내기」로 저장한 캡처를 읽습니다. 설치 방법은 [mcp/README.md](mcp/README.md#mcp-서버)에 있습니다.

## 프로그램에서 쓰기 (npm)

Node.js 프로그램에서 Playwright로 연 페이지를 찍을 때도 같은 규칙으로 개인정보를 찾아 가릴 수 있습니다. 크롬 확장은 필요하지 않습니다. 쓰는 법과 한계는 [mcp/README.md](mcp/README.md#찾아서-가리고-찍기)에 있습니다.

```js
import { shoot } from 'takbon';
const shot = await shoot(page, { target: '#contact', hide: ['phone', 'messenger', 'link'] });
```

## 권한

| 권한 | 쓰는 곳 |
|---|---|
| activeTab · scripting | 캡처를 시작한 탭에서만 페이지를 스크롤하고 캡처합니다. |
| downloads · downloads.ui | 파일 저장과 폴더 내보내기에 씁니다. 여러 파일을 내보내는 동안 다운로드 표시를 잠시 숨깁니다. |
| storage · unlimitedStorage | 설정과 도록(이 컴퓨터의 IndexedDB)을 저장합니다. |
| contextMenus | 오른쪽 클릭 메뉴를 추가합니다. |
| clipboardWrite | 「바로 복사」와 「클립보드에 복사」에 씁니다. |
| claude.ai (선택) | Claude 연동을 켰을 때만 요청합니다. 채팅에 이미지를 첨부합니다. |

## 알려진 한계

- 개인정보를 놓치거나 잘못 찾는 경우가 있습니다. 이미지 속 글자와 다른 사이트에서 불러온 화면의 글자는 읽지 못하고, 문장 중간에 나오는 이름도 찾지 못합니다. 중요한 캡처는 공유하기 전에 직접 한 번 더 확인해 주세요.
- 페이지 바닥글(`footer`)에 있는 회사 연락처와 주소는 공개된 정보로 보고 알리지 않습니다.
- 도록에는 가리지 않은 원본이 남습니다. 이 컴퓨터의 크롬에만 저장되며, 편집기의 「원본 지우기」나 설정의 「가려서 내보내면 원본 지우기」로 가린 이미지만 남길 수 있습니다.
- 크롬 정책상 `chrome://` 페이지, 크롬 웹 스토어, 새 탭은 캡처할 수 없습니다.
- 가로로 넘치는 페이지는 보이는 폭까지만 담깁니다.
- 크롬은 화면 캡처를 1초에 두 번까지만 허용해, 화면 한 장에 0.6초 정도 걸립니다.
- 범위 캡처는 창 전체가 스크롤되는 페이지를 기준으로 합니다. 안쪽 상자만 스크롤되는 웹 앱에서는 보이는 화면 안에서 고릅니다.

## 개발 · 시험

빌드 단계가 없습니다. 저장소가 그대로 확장 프로그램입니다. 받아들임 기준은 [docs/acceptance.md](docs/acceptance.md)에 있습니다.

```
node tests/pii_rules.mjs                          # 개인정보 찾기 규칙
python3 tests/privacy.py . <결과 폴더>             # 내보내는 길마다 확인 · 가리기(크롬 필요)
python3 tests/motion.py . <결과 폴더>              # 움직임(크롬 필요)
python3 tests/mcp.py                              # MCP 서버(Claude 앱 · Claude Code · Cursor)
node scripts/shot/build.mjs                       # npm 「찾아서 가리고 찍기」의 page.js(확장의 규칙에서 만듭니다)
node tests/shot_rules.mjs && node tests/shot.mjs  # 「찾아서 가리고 찍기」(Playwright 필요)
node tests/shot_pack.mjs                          # npm 묶음 · README 예제
sh scripts/pack.sh                                # 스토어에 올릴 zip
python3 scripts/pack_mcp.py                       # MCP 서버 묶음(dist/takbon.mcpb)과 server.json
python3 scripts/site/build.py                     # 소개 페이지(docs/)
```

## 라이선스

코드는 MIT 라이선스입니다. 자유롭게 쓰고 고치고 배포할 수 있습니다.

「탁본」 · 「takbon」 이름과 로고, 아이콘은 여기에 포함되지 않습니다. 다른 제품에 쓰거나, 고친 버전을 공식 탁본처럼 보이게 하는 것은 허용하지 않습니다. 「탁본을 바탕으로 만들었습니다」라고 밝히는 것은 괜찮습니다.

## 후원

탁본이 쓸모 있었다면 [Fairy](https://fairy.hada.io/@takbon)에서 후원할 수 있습니다. 받은 후원과 사용처는 후원 페이지에 정리해 두겠습니다.

---

## English

takbon (탁본, “rubbing”) captures a whole web page, a scrolling range, or a single element as one image — like lifting an inscription from stone onto a sheet of paper. Mark it up, hide personal data, and save it as PNG, JPG or PDF. Nothing leaves your computer. See the [introduction page](https://mrshinds.github.io/takbon/en/) for a 15-second video and a box to try the detection rules.

![Capturing an orders page with takbon, hiding the personal data it found in one click, and saving](docs/assets/takbon-en.gif)

**Capture** — Full page (Alt+Shift+F) with sticky headers shown once, lazy images loaded, and open dialogs expanded to their full length. Range (Alt+Shift+D): click to start, scroll, click to end; the guide snaps to image, table and paragraph edges. Visible area (Alt+Shift+V) with an optional 3/5/10 s delay. Element (Alt+Shift+E). Full page → copy (assign your own key).

**Checks before sharing** — If a capture seems to contain personal data, takbon pauses before you save, copy or send it to an AI chat, and hides everything in one click. It looks for emails, card and account numbers, IP addresses, passwords, API keys and tokens, phone numbers (Korea, the US and Canada, and any number written with + and a country code), and Korean resident ID, passport and driver's license numbers. Names, postal addresses and dates of birth are found when a label says so, such as “Customer” or “Ship to”, passwords and keys without a fixed prefix when their name is next to them, such as `DB_PASSWORD=`, and you can add your own words to look for. Hidden areas are covered with solid black, links under them are removed from PDFs, and file names and source stamps are cleaned too. Turn on “Always hide automatically” to skip the question. Everything runs on your computer, and only positions are kept, never the text. It works by pattern, so it can miss things. It can't read large images or embeds from other sites, so it outlines them and tells you how many there are. Names in the middle of a sentence are not detected.

**History** — Recent captures stay on your computer. After you hide something you can delete the original so only the hidden version remains, or set how long captures are kept.

**Editor** — Crop, pen, highlighter, shapes, arrows, text, numbered steps, pixelate, black out. Undo, Ctrl+S to save.

**Save** — PNG, JPG, or PDF (A4 pages split between lines, or one long page) with clickable links. Optional source stamp with URL and time.

**Send to AI chats** — AI chats shrink tall screenshots until the text is unreadable. takbon splits captures into pieces of at most 2000 px per side, between lines of text, so you can paste them one by one or export them as a folder.

**Optional integrations** (Settings › Integrations, off by default) — Claude: add captures to an open claude.ai chat or send them to the Claude desktop app (asks for claude.ai access when turned on). Inbox sorting: route downloads into subfolders when Chrome's download folder ends in “수신함”.

**Claude Code, Cursor and other AI tools** — An [MCP server](mcp/README.md#mcp-server) lets them see the captures you checked and exported to a folder. It reads only takbon's capture folder and uses no network.

**From your own code (npm)** — `shoot()` in the [`takbon` package](mcp/README.md#redacted-screenshots) takes a Playwright page, finds personal data with the same rules, and returns an image with it covered. The extension is not needed.

**Privacy** — See [PRIVACY.md](PRIVACY.md). No analytics, no servers, no accounts.

**Install** — From the [Chrome Web Store](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb), or load this folder unpacked from `chrome://extensions` with Developer mode on.

**License** — The code is MIT licensed, so you can use, change and share it freely. The takbon (탁본) name, logo and icons are not covered. Please don't use them for another product, or in a way that makes a modified version look like the official one. Saying that your work is "based on takbon" is fine.

**Support** — If takbon is useful to you, you can sponsor it on [Fairy](https://fairy.hada.io/@takbon).
