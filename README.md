# 탁본 takbon

웹페이지 전체, 스크롤로 고른 범위, 요소 하나를 한 장으로 떠내는 크롬 확장이에요. 표시하고 가린 뒤 PNG · JPG · PDF로 저장해요. 캡처한 그림은 내 컴퓨터 밖으로 나가지 않아요.

[English](#english) · [개인정보 처리방침](PRIVACY.md) · [바뀐 점](CHANGELOG.md) · MIT 라이선스

## 할 수 있는 일

| 캡처 | 단축키 | |
|---|---|---|
| 전체 페이지 | Alt+Shift+F | 맨 위부터 끝까지. 따라다니는 머리글은 한 번만, 늦게 뜨는 이미지는 기다렸다 찍어요. 모달이 열려 있으면 모달 속을 끝까지 펼쳐 모달만 담아요. |
| 범위 | Alt+Shift+D | 시작할 곳을 누르고, 스크롤한 뒤 끝날 곳을 눌러요. 안내선이 이미지 · 표 · 문단 경계에 붙어요. 상품 상세처럼 긴 구간만 필요할 때 좋아요. |
| 보이는 화면 | Alt+Shift+V | 타이머(3 · 5 · 10초)를 걸면 마우스를 올려야 뜨는 메뉴도 찍혀요. |
| 요소 | Alt+Shift+E | 표 · 카드 하나만. ↑ 넓게, ↓ 좁게. |
| 전체 페이지 → 바로 복사 | 직접 지정 | 편집기를 거치지 않고 클립보드로. |

- **개인정보 가리기** — 전화번호, 이메일, 주민등록번호, 카드 · 계좌번호, IP 주소, API 키 · 토큰으로 보이는 곳을 찾아 편집기에서 한 번에 가려요. 글자는 저장하지 않고 위치만 기억해요.
- **편집기** — 자르기, 펜, 형광펜, 사각형, 원, 화살표, 선, 글자, 번호, 모자이크, 검게 가리기. 되돌리기 Ctrl+Z, 저장 Ctrl+S.
- **저장** — PNG · JPG · PDF. PDF는 A4 여러 쪽(글줄 사이에서 나눔)이나 길게 한 쪽으로, 페이지의 링크를 PDF에서도 누를 수 있어요. 낙관(주소 · 캡처 시각)을 그림 아래에 찍을 수 있어요.
- **AI 채팅에 보내기** — ChatGPT · Claude · Gemini 같은 AI 채팅은 긴 그림을 줄여서 봐서 글자가 뭉개져요. 탁본은 글자가 없는 줄에서 한 변 2000px 이하 조각으로 나눠, 한 장씩 복사하거나 폴더로 내보내요.
- **도록** — 최근 캡처를 이 컴퓨터에 남겨 두고 다시 열어요.

## 설치

- 크롬 웹 스토어: 등록 뒤 주소를 적을게요.
- 직접 설치: 이 저장소를 받아 `chrome://extensions` → 개발자 모드 → 「압축해제된 확장 프로그램을 로드합니다」 → 이 폴더.

## 선택 기능 (설정 › 연동)

기본은 꺼져 있어요.

- **Claude 연동** — 캡처를 열린 claude.ai 채팅에 바로 넣거나, PC용 Claude 앱으로 보내요. 켤 때 claude.ai 접근 권한을 물어요. PC 앱으로 보내려면 설정에서 받은 `takbon.mcpb`를 Claude 앱 설정 › 확장 프로그램에 끌어 놓고, 앱 채팅에서 「탁본 봐」라고 하면 돼요. 앱 확장은 캡처 폴더를 읽기만 하고 네트워크를 쓰지 않아요(`app/takbon.mcpb` 속 `server/index.js`).
- **수신함 폴더로 나눠 넣기** — 크롬 다운로드 위치가 「…수신함」으로 끝나는 폴더면 탁본 캡처는 `탁본\`에, 그 밖의 다운로드는 `다운로드\`에 나눠 넣어요. 켜 둔 동안은 크롬의 모든 다운로드 이름을 탁본이 정해요.

## 권한

| 권한 | 쓰는 곳 |
|---|---|
| activeTab · scripting | 캡처를 누른 탭에서만 페이지를 스크롤하고 찍어요. |
| downloads · downloads.ui | 저장 · 폴더로 내보내기. 여러 파일을 내보내는 동안 다운로드 표시를 잠깐 감춰요. |
| storage · unlimitedStorage | 설정과 도록(이 컴퓨터의 IndexedDB). |
| contextMenus | 오른쪽 클릭 메뉴. |
| clipboardWrite | 「바로 복사」 · 「클립보드에 복사」. |
| claude.ai (선택) | Claude 연동을 켰을 때만. 채팅에 그림을 첨부해요. |

## 알려진 한계

- 크롬 정책상 `chrome://` 페이지, 웹 스토어, 새 탭은 캡처할 수 없어요.
- 가로로 넘치는 페이지는 보이는 폭까지만 담겨요.
- 크롬은 1초에 두 번까지 화면을 찍게 해서, 화면 한 장에 0.6초쯤 걸려요.
- 범위는 창이 스크롤되는 페이지 기준이에요. 안쪽 상자만 스크롤되는 앱에서는 보이는 화면 안에서 골라요.

## 만들기 · 시험

빌드 단계가 없어요. 저장소가 곧 확장이에요. 받아들임 기준은 [docs/acceptance.md](docs/acceptance.md)에 있어요.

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

**Install** — From the Chrome Web Store (link after review), or load this folder unpacked from `chrome://extensions` with Developer mode on.

**License** — MIT.
