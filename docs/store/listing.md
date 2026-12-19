# 크롬 웹 스토어 등록 자료

제출할 때 이 글을 그대로 옮겨 붙인다. 그림은 `docs/store/` 안에 있다.

스토어에 올리는 zip에서는 `manifest.json`의 `key`를 지운다. 스토어는 `key`가 든 매니페스트를 받지 않는다. 저장소의 `key`는 압축 풀어 설치할 때 확장 ID를 고정하려고 남겨 둔다.

## 기본 정보

| 칸 | 값 |
|---|---|
| 이름 | `_locales`에서 읽음 — 한국어 「탁본 — 전체 페이지 · 범위 캡처」 / 영어 「takbon — Full Page & Range Screenshot」 |
| 분류 | 작업 도구(Tools) |
| 언어 | 한국어, English |
| 가격 | 무료 |
| 개인정보 처리방침 주소 | GitHub 저장소의 `PRIVACY.md` 주소(공개 뒤 채움) |
| 지원 주소 | GitHub 저장소 Issues |

## 자세한 설명 — 한국어

웹페이지 전체나 스크롤로 고른 범위를 한 장의 이미지로 캡처하는 확장 프로그램입니다. 캡처한 이미지에 표시를 하거나 개인정보를 가린 뒤 PNG · JPG · PDF로 저장할 수 있습니다. 캡처한 이미지는 사용자 컴퓨터 밖으로 보내지 않습니다.

■ 캡처
· 전체 페이지(Alt+Shift+F): 따라다니는 머리글은 한 번만 남기고, 늦게 뜨는 이미지는 불러올 때까지 기다립니다. 모달이 열려 있으면 모달 안쪽을 끝까지 펼쳐 담습니다.
· 범위(Alt+Shift+D): 시작할 곳을 누르고 스크롤한 뒤 끝날 곳을 누릅니다. 안내선이 이미지 · 표 · 문단 경계에 맞춰집니다. 상품 상세처럼 긴 구간 일부만 필요할 때 씁니다.
· 보이는 화면(Alt+Shift+V) · 요소(Alt+Shift+E): 타이머를 걸면 마우스를 올려야 나타나는 메뉴도 캡처할 수 있습니다.

■ 개인정보 가리기
전화번호, 이메일, 주민등록번호, 카드 · 계좌번호, IP 주소, API 키 · 토큰으로 보이는 부분을 찾아 알려 주고 한 번에 가립니다. 찾은 글자는 저장하지 않고 위치만 기억합니다.

■ 편집 · 저장
자르기, 펜, 형광펜, 도형, 화살표, 글자, 번호, 모자이크를 지원합니다. PDF는 글줄 사이에서 쪽을 나누고, 페이지에 있던 링크를 PDF에서도 누를 수 있습니다. 주소와 캡처 시각을 낙관으로 남길 수 있습니다.

■ AI 채팅에 보내기
ChatGPT · Claude · Gemini 같은 AI 채팅은 긴 이미지를 줄여서 읽기 때문에 글자가 뭉개집니다. 탁본은 글자가 없는 줄을 기준으로 조각을 나눠, 한 장씩 복사하거나 폴더로 내보냅니다.

■ 개인정보
서버 · 계정 · 사용 통계가 없습니다. 페이지는 캡처를 시작한 탭에서만 읽습니다. 소스 코드는 GitHub에 MIT 라이선스로 공개되어 있습니다.

## 자세한 설명 — English

Capture a whole web page, a scrolling range, or a single element as one image. Mark it up, hide personal data, and save as PNG, JPG or PDF. Your captures never leave your computer.

■ Capture
· Full page (Alt+Shift+F) — sticky headers appear once, lazy images are loaded first, and open dialogs are expanded to their full length.
· Range (Alt+Shift+D) — click where it starts, scroll, click where it ends. The guide snaps to image, table and paragraph edges.
· Visible area (Alt+Shift+V) and element (Alt+Shift+E), with an optional delay for hover menus.

■ Hide personal data
Phone numbers, emails, Korean resident IDs, card and account numbers, IP addresses, API keys and tokens are found and hidden in one click. Only their positions are kept.

■ Edit and save
Crop, pen, highlighter, shapes, arrows, text, numbered steps, pixelate. PDFs break pages between lines and keep links clickable. Optional source stamp with URL and time.

■ Send to AI chats
AI chats shrink tall screenshots until the text blurs. takbon splits captures between lines of text so you can paste them one by one or export them as a folder.

■ Local only
No servers, accounts or analytics. Pages are read only in the tab you capture. Open source on GitHub (MIT).

## 한 줄 목적(Single purpose)

웹페이지를 그림으로 캡처하고, 표시 · 가리기 · 저장하는 도구. / Capture web pages as images, then mark up, redact and save them.

## 권한 사유(Permission justification)

| 권한 | 사유 |
|---|---|
| activeTab | 사용자가 캡처를 시작한 탭만 스크롤하고 찍는다. / Scrolls and captures only the tab where the user starts a capture. |
| scripting | 그 탭에 캡처용 스크립트(스크롤 · 고정 요소 정리 · 범위 고르기)를 넣는다. / Injects the capture script (scrolling, sticky elements, range picker) into that tab. |
| downloads | 캡처를 PNG · JPG · PDF 파일로 저장하고 폴더로 내보낸다. / Saves captures as files and exports image sets. |
| downloads.ui | 여러 파일을 내보내는 동안 다운로드 표시를 잠깐 감춘다. / Briefly hides the download bubble while exporting several files. |
| storage · unlimitedStorage | 설정과 최근 캡처(도록)를 이 컴퓨터에 둔다. 긴 페이지 캡처는 수십 MB가 될 수 있다. / Keeps settings and recent captures locally; long captures can be tens of MB. |
| contextMenus | 오른쪽 클릭 메뉴에서 캡처한다. / Right-click menu entries for capturing. |
| clipboardWrite | 「바로 복사」와 「클립보드에 복사」. / Copy to clipboard. |
| https://claude.ai/* (선택 · optional) | 사용자가 Claude 연동을 켤 때만 요청한다. 열린 claude.ai 채팅 입력창에 그림을 첨부한다. / Requested only when the user turns on the Claude integration, to attach images to an open claude.ai chat. |

원격 코드: 없음 / Remote code: none.

## 데이터 사용 공개(Data usage)

수집하는 항목: 없음. 모든 항목 「수집하지 않음」에 표시. 세 가지 확인란(판매하지 않음 · 목적 외 사용 없음 · 신용 평가 등에 쓰지 않음)에 모두 표시.

## 그림

| 파일 | 크기 | 내용 |
|---|---|---|
| shot1.png | 1280×800 | 편집기 — 개인정보 알림과 전체 페이지 캡처 |
| shot2.png | 1280×800 | 팝업 — 캡처 방식과 단축키 |
| shot3.png | 1280×800 | AI에 보내기 — 조각으로 나누기 |
| shot4.png | 1280×800 | 범위 캡처한 결과 |
| shot5.png | 1280×800 | 영어 화면 · 어두운 모드 |
| tile-small.png | 440×280 | 작은 홍보 타일 |
| icon-128.png | 128×128 | 스토어 아이콘(= icons/128.png) |
