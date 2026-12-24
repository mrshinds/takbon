# 크롬 웹 스토어 등록 자료

제출할 때 이 글을 그대로 옮겨 붙인다. 그림은 `docs/store/` 안에 있다.

스토어에 올리는 zip은 `sh scripts/pack.sh`로, 그림(shot1~5)은 `python3 scripts/site/store.py <확장 폴더>`로 만든다. 이 스크립트가 `manifest.json`의 `key`를 지운다. 스토어는 `key`가 든 매니페스트를 받지 않는다. 저장소의 `key`는 압축 풀어 설치할 때 확장 ID를 고정하려고 남겨 둔다.

## 기본 정보

| 칸 | 값 |
|---|---|
| 이름 | `_locales`에서 읽음 — 한국어 「탁본 — 개인정보 걱정 없는 화면 캡처」 / 영어 「takbon — Privacy-Safe Screenshot」 |
| 분류 | 작업 도구(Tools) |
| 언어 | 한국어, English |
| 가격 | 무료 |
| 개인정보 처리방침 주소 | https://github.com/mrshinds/takbon/blob/main/PRIVACY.md |
| 지원 주소 | GitHub 저장소 Issues |

## 자세한 설명 — 한국어

업무 중에 찍은 캡처에는 나도 모르게 다른 사람의 연락처나 계좌번호가 함께 담기곤 합니다. 탁본은 캡처를 저장하거나 복사하거나 AI 채팅에 보내기 전에 개인정보로 보이는 글자를 찾아 알려 주고, 한 번에 가립니다. 모든 처리는 사용자 컴퓨터에서만 이루어집니다.

■ 내보내기 전에 확인합니다
· 전화번호, 이메일, 주민등록번호, 카드번호, 계좌번호, 여권번호, 운전면허번호, IP 주소, 비밀번호, API 키 · 토큰으로 보이는 글자가 있으면 멈추고 묻습니다.
· 「받는 분」 「배송지」 「생년월일」처럼 무엇인지 적힌 이름과 주소, 생년월일도 찾습니다. 자주 나오는 이름이나 프로젝트명은 직접 넣어 둘 수 있습니다.
· 글자를 읽을 수 없는 큰 이미지와 다른 사이트의 삽입 화면은 점선으로 표시하고 알립니다.
· 「가리고 저장」 한 번이면 모두 가린 뒤 저장합니다. 「항상 자동으로 가리기」를 켜면 묻지 않고 가립니다.
· 흐리게 하지 않고 불투명하게 덮습니다. 가린 자리의 PDF 링크와 파일 이름에 든 개인정보도 남기지 않습니다.
· 찾은 글자는 저장하지 않고 위치만 기억합니다. 가린 뒤에는 원본을 지워 가린 이미지만 남길 수 있습니다.

■ AI에 보여 주기 전에 한 번 거릅니다
ChatGPT · Claude · Gemini 같은 AI 채팅에 화면을 보여 줄 때, 보여 줄 것만 골라서 보냅니다. 긴 캡처는 글자가 없는 줄을 기준으로 조각을 나눠 글자가 뭉개지지 않습니다.

■ 캡처
· 전체 페이지(Alt+Shift+F): 따라다니는 머리글은 한 번만 남기고, 늦게 뜨는 이미지는 불러올 때까지 기다립니다.
· 범위(Alt+Shift+D): 시작할 곳을 누르고 스크롤한 뒤 끝날 곳을 누릅니다. 안내선이 이미지 · 표 · 문단 경계에 맞춰집니다.
· 보이는 화면(Alt+Shift+V) · 요소(Alt+Shift+E): 타이머를 걸면 마우스를 올려야 나타나는 메뉴도 캡처할 수 있습니다.

■ 편집 · 저장
자르기, 펜, 형광펜, 도형, 화살표, 글자, 번호, 모자이크를 지원합니다. PNG · JPG · PDF로 저장하며, PDF에서 페이지의 링크를 누를 수 있습니다.

■ 알아 두실 점
글자의 모양을 보고 찾으므로 놓치거나 잘못 찾을 수 있습니다. 이미지 속 글자와 문장 속에 섞인 이름은 찾지 못합니다. 중요한 캡처는 내보내기 전에 한 번 더 확인해 주세요.

서버 · 계정 · 사용 통계가 없습니다. 소스 코드는 GitHub에 MIT 라이선스로 공개되어 있습니다.

## 자세한 설명 — English

Screenshots often carry someone else's email, card number or account number without you noticing. Before you save, copy or send a capture to an AI chat, takbon looks for text that seems to be personal data, tells you, and hides it in one click. Everything runs on your computer.

■ Checks before you share
· Pauses when it finds emails, card or account numbers, IP addresses, passwords, API keys or tokens, phone numbers (Korea, US and Canada, or any number with + and a country code), and Korean resident ID, passport or driver's license numbers.
· Finds names and addresses when a table heading or form label says so, such as “Customer” or “Ship to”. Add your own words to look for, too.
· Outlines large images and embeds from other sites, which it can't read, and tells you about them.
· “Hide and save” covers them all, then saves. Turn on “Always hide automatically” to skip the question.
· Covers with solid black, not blur. Links under hidden areas are removed from PDFs, and file names are cleaned too.
· Only positions are kept, never the text. After hiding, you can delete the original and keep only the hidden version.

■ Redact before you show it to AI
Share a screenshot with ChatGPT, Claude or Gemini and show only what you mean to. Tall captures are split between lines of text so the words stay readable.

■ Capture
· Full page (Alt+Shift+F) — sticky headers appear once, and lazy images are loaded first.
· Range (Alt+Shift+D) — click where it starts, scroll, click where it ends. The guide snaps to image, table and paragraph edges.
· Visible area (Alt+Shift+V) and element (Alt+Shift+E), with an optional delay for hover menus.

■ Edit and save
Crop, pen, highlighter, shapes, arrows, text, numbered steps, pixelate. Save as PNG, JPG, or PDF with clickable links.

■ Good to know
Detection works by pattern, so it can miss things or flag the wrong text. It does not detect text inside images or names in the middle of a sentence. Look over important captures before you share them.

No servers, accounts or analytics. Open source on GitHub (MIT).

## 한 줄 목적(Single purpose)

웹페이지를 이미지로 캡처하고, 개인정보를 확인해 가린 뒤 저장하는 도구. / Capture web pages as images, check them for personal data, then mark up, redact and save them.

## 권한 사유(Permission justification)

| 권한 | 사유 |
|---|---|
| activeTab | 사용자가 캡처를 시작한 탭만 스크롤하고 찍는다. / Scrolls and captures only the tab where the user starts a capture. |
| scripting | 그 탭에 캡처용 스크립트(스크롤 · 고정 요소 정리 · 범위 고르기 · 개인정보 위치 찾기 · 복사 전 확인 카드)를 넣는다. / Injects the capture script (scrolling, sticky elements, range picker, on-device personal-data check and the confirm-before-copy card) into that tab. |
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
| shot1.png | 1280×800 | 바로 복사하기 전에 묻는 카드 |
| shot2.png | 1280×800 | 편집기 — 저장하기 전에 멈추고 찾은 자리와 확인하지 못한 곳을 표시 |
| shot3.png | 1280×800 | 가린 뒤 AI에 보내기 |
| shot4.png | 1280×800 | 범위 캡처한 결과 |
| shot5.png | 1280×800 | 영어 화면 · 어두운 모드의 묻는 카드 |
| tile-small.png | 440×280 | 작은 홍보 타일 |
| icon-128.png | 128×128 | 스토어 아이콘(= icons/128.png) |
