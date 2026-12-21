# 탁본 takbon

웹페이지 전체나 스크롤로 고른 범위를 한 장의 이미지로 캡처하는 크롬 확장입니다. 캡처한 이미지에 표시를 하거나 개인정보를 가린 뒤 PNG · JPG · PDF로 저장할 수 있습니다.

- 캡처한 이미지와 설정은 사용자 컴퓨터에만 저장합니다. 서버 · 계정 · 사용 통계가 없습니다.
- 페이지는 캡처를 시작한 탭에서만 읽습니다.
- Claude 연동과 수신함 폴더 기능은 기본으로 꺼져 있습니다.
- MIT 라이선스로 공개한 개인 오픈소스 프로젝트입니다.

[English](#english) · [개인정보 처리방침](PRIVACY.md) · [변경 이력](CHANGELOG.md)

## 기능

| 캡처 | 단축키 | 설명 |
|---|---|---|
| 전체 페이지 | Alt+Shift+F | 페이지 맨 위부터 끝까지 담습니다. 따라다니는 머리글은 한 번만 남기고, 늦게 뜨는 이미지는 불러올 때까지 기다립니다. 모달이 열려 있으면 모달 안쪽을 끝까지 펼쳐 담습니다. |
| 범위 | Alt+Shift+D | 시작할 곳을 누르고 스크롤한 뒤 끝날 곳을 누릅니다. 안내선이 이미지 · 표 · 문단 경계에 맞춰집니다. 상품 상세처럼 긴 구간 일부만 필요할 때 씁니다. |
| 보이는 화면 | Alt+Shift+V | 3 · 5 · 10초 타이머를 걸면 마우스를 올려야 나타나는 메뉴도 캡처할 수 있습니다. |
| 요소 | Alt+Shift+E | 표나 카드 하나만 담습니다. ↑ 키로 넓히고 ↓ 키로 좁힙니다. |
| 전체 페이지 → 바로 복사 | 직접 지정 | 편집기를 거치지 않고 클립보드에 복사합니다. |

- **개인정보 가리기**: 전화번호, 이메일, 주민등록번호, 카드 · 계좌번호, IP 주소, API 키 · 토큰으로 보이는 부분을 찾아 편집기에서 한 번에 가립니다. 찾은 글자는 저장하지 않고 위치만 기억합니다.
- **편집기**: 자르기, 펜, 형광펜, 사각형, 원, 화살표, 선, 글자, 번호, 모자이크, 검게 가리기를 지원합니다. 되돌리기는 Ctrl+Z, 저장은 Ctrl+S입니다.
- **저장**: PNG · JPG · PDF로 저장합니다. PDF는 A4 여러 쪽(글줄 사이에서 나눔) 또는 긴 한 쪽으로 만들 수 있고, 페이지에 있던 링크를 PDF에서도 누를 수 있습니다. 주소와 캡처 시각을 이미지 아래에 남기는 낙관 기능이 있습니다.
- **AI 채팅에 보내기**: ChatGPT · Claude · Gemini 같은 AI 채팅은 긴 이미지를 줄여서 읽기 때문에 글자가 뭉개집니다. 탁본은 글자가 없는 줄을 기준으로 한 변 2000px 이하 조각으로 나눠, 한 장씩 복사하거나 폴더로 내보냅니다.
- **도록**: 최근 캡처를 이 컴퓨터에 보관하고 다시 열 수 있습니다.

## 설치

- 크롬 웹 스토어(권장): [탁본 설치 페이지](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb)에서 「Chrome에 추가」를 누릅니다.
- 직접 설치: 이 저장소를 내려받은 뒤 `chrome://extensions`에서 개발자 모드를 켜고 「압축해제된 확장 프로그램을 로드합니다」로 이 폴더를 선택합니다.

## 선택 기능 (설정 › 연동)

두 기능 모두 기본으로 꺼져 있습니다.

- **Claude 연동**: 캡처를 열려 있는 claude.ai 채팅에 바로 첨부하거나 PC용 Claude 앱으로 보냅니다. 켤 때 claude.ai 접근 권한을 요청합니다. PC 앱으로 보내려면 설정에서 받은 `takbon.mcpb`를 Claude 앱 설정 › 확장 프로그램에 끌어다 놓고, 앱 채팅에서 「탁본 봐」라고 입력합니다. 앱 확장은 캡처 폴더를 읽기만 하고 네트워크를 쓰지 않습니다(`app/takbon.mcpb`의 `server/index.js`).
- **수신함 폴더로 나눠 넣기**: 크롬 다운로드 위치가 「…수신함」으로 끝나는 폴더이면 탁본 캡처는 `탁본\`에, 그 밖의 다운로드는 `다운로드\`에 나눠 저장합니다. 이 기능을 켜 둔 동안에는 크롬의 모든 다운로드 파일 이름을 탁본이 정합니다.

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

- 크롬 정책상 `chrome://` 페이지, 크롬 웹 스토어, 새 탭은 캡처할 수 없습니다.
- 가로로 넘치는 페이지는 보이는 폭까지만 담깁니다.
- 크롬은 화면 캡처를 1초에 두 번까지만 허용해, 화면 한 장에 0.6초 정도 걸립니다.
- 범위 캡처는 창 전체가 스크롤되는 페이지를 기준으로 합니다. 안쪽 상자만 스크롤되는 웹 앱에서는 보이는 화면 안에서 고릅니다.

## 개발 · 시험

빌드 단계가 없습니다. 저장소가 그대로 확장 프로그램입니다. 받아들임 기준은 [docs/acceptance.md](docs/acceptance.md)에 있습니다.

## 후원

탁본이 쓸모 있었다면 [Fairy](https://fairy.hada.io/@takbon)에서 후원할 수 있습니다. 받은 후원과 사용처는 후원 페이지에 정리해 두겠습니다.

---

## English

takbon (탁본, “rubbing”) captures a whole web page, a scrolling range, or a single element as one image — like lifting an inscription from stone onto a sheet of paper. Mark it up, hide personal data, and save it as PNG, JPG or PDF. Nothing leaves your computer.

**Capture** — Full page (Alt+Shift+F) with sticky headers shown once, lazy images loaded, and open dialogs expanded to their full length. Range (Alt+Shift+D): click to start, scroll, click to end; the guide snaps to image, table and paragraph edges. Visible area (Alt+Shift+V) with an optional 3/5/10 s delay. Element (Alt+Shift+E). Full page → copy (assign your own key).

**Hide personal data** — Phone numbers, emails, Korean resident IDs, card and account numbers, IP addresses, API keys and tokens are found and can be hidden in one click. Only their positions are kept, never the text.

**Editor** — Crop, pen, highlighter, shapes, arrows, text, numbered steps, pixelate, black out. Undo, Ctrl+S to save.

**Save** — PNG, JPG, or PDF (A4 pages split between lines, or one long page) with clickable links. Optional source stamp with URL and time.

**Send to AI chats** — AI chats shrink tall screenshots until the text is unreadable. takbon splits captures into pieces of at most 2000 px per side, between lines of text, so you can paste them one by one or export them as a folder.

**Optional integrations** (Settings › Integrations, off by default) — Claude: add captures to an open claude.ai chat or send them to the Claude desktop app (asks for claude.ai access when turned on). Inbox sorting: route downloads into subfolders when Chrome's download folder ends in “수신함”.

**Privacy** — See [PRIVACY.md](PRIVACY.md). No analytics, no servers, no accounts.

**Install** — From the [Chrome Web Store](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb), or load this folder unpacked from `chrome://extensions` with Developer mode on.

**License** — MIT.

**Support** — If takbon is useful to you, you can sponsor it on [Fairy](https://fairy.hada.io/@takbon).
