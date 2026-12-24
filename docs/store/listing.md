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

무심코 누른 스크린샷에 나도 모르게 다른 사람의 연락처나 계좌번호가 함께 담기곤 합니다. 탁본은 캡처한 화면에서 개인정보로 보이는 글자를 찾아 표시하고, 저장하거나 공유하기 전에 한 번에 가려 주는 확장 프로그램입니다.

[개인정보 찾기]
- 전화번호, 이메일, 주민등록번호, 카드번호, 계좌번호, 여권번호, 운전면허번호를 찾습니다.
- 개발 화면에 자주 나오는 IP 주소, 비밀번호, API 키도 찾습니다.
- 이름, 주소, 생년월일은 '받는 분', '배송지'처럼 항목 이름이 함께 적혀 있을 때 찾습니다.
- 꼭 가려야 하는 이름이나 프로젝트명은 설정에 등록해 둘 수 있습니다.

[가리기]
- 찾은 개인정보는 버튼 하나로 모두 가릴 수 있습니다. 매번 누르기 번거로우면 자동으로 가리도록 설정하면 됩니다.
- 글자를 흐리게 하지 않고 검은색으로 완전히 덮습니다.
- PDF의 링크나 파일 이름에 들어 있는 개인정보도 함께 지웁니다.

[캡처]
- 전체 페이지(Alt+Shift+F): 스크롤해야 보이는 부분까지 한 장으로 캡처합니다.
- 범위 지정(Alt+Shift+D): 시작할 곳을 클릭하고 스크롤한 뒤 끝낼 곳을 클릭하면 그 사이만 캡처합니다.
- 보이는 화면(Alt+Shift+V): 지금 보이는 화면만 캡처합니다.
- 요소 선택(Alt+Shift+E): 표나 카드처럼 페이지의 일부만 골라 캡처합니다.

[편집과 저장]
- 자르기, 펜, 형광펜, 도형, 화살표, 글자, 번호, 모자이크를 쓸 수 있습니다.
- PNG, JPG, PDF로 저장하거나 클립보드에 복사합니다. PDF에서는 페이지에 있던 링크도 누를 수 있습니다.
- 긴 캡처를 ChatGPT, Claude, Gemini에 그대로 올리면 글자가 흐려져 잘 읽지 못할 때가 있습니다. 이럴 때는 이미지를 여러 장으로 나눠서 올릴 수 있습니다.

[사용 전에 확인해 주세요]
- 개인정보를 놓치거나 잘못 찾는 경우가 있습니다. 중요한 캡처는 공유하기 전에 직접 한 번 더 확인해 주세요.
- 이미지 속 글자와 다른 사이트에서 불러온 화면의 글자는 읽지 못합니다. 크기가 큰 것은 편집기에서 위치를 표시해 드립니다.
- 문장 중간에 나오는 이름은 찾지 못합니다.

캡처한 이미지는 사용자의 컴퓨터에만 저장하며 외부로 전송하지 않습니다. 찾은 개인정보의 내용과 사용 기록도 수집하지 않습니다. 회원 가입 없이 무료로 사용할 수 있고, 소스 코드는 GitHub에 공개되어 있습니다.

## 자세한 설명 — English

It's easy to take a screenshot without noticing that someone else's contact details or account number is in it. takbon finds text that looks like personal data in your capture, marks it, and lets you hide it all in one click before you save or share the image.

[Finding personal data]
- Finds emails, card numbers, account numbers and phone numbers. Phone numbers are found in US, Canadian and Korean formats, and in any format that starts with + and a country code.
- Finds IP addresses, passwords and API keys, which often show up on developer screens.
- Finds names, addresses and dates of birth when a label such as "Customer" or "Ship to" is next to them.
- Finds Korean resident ID, passport and driver's license numbers. ID formats from other countries are not supported yet.
- You can add names or project names that should always be hidden in Settings.

[Hiding it]
- One button hides everything that was found. If you don't want to click it every time, you can turn on automatic hiding.
- Hidden text is covered with solid black, not blurred.
- Personal data in PDF links and file names is removed too.

[Capturing]
- Full page (Alt+Shift+F): captures the whole page as one image, including the parts you have to scroll to see.
- Range (Alt+Shift+D): click where to start, scroll, and click where to end. Only the part in between is captured.
- Visible area (Alt+Shift+V): captures only what is on the screen now.
- Element (Alt+Shift+E): captures one part of the page, such as a table or a card.

[Editing and saving]
- Crop, pen, highlighter, shapes, arrows, text, numbers and pixelate.
- Save as PNG, JPG or PDF, or copy to the clipboard. Links on the page still work in the PDF.
- When you upload a long capture to ChatGPT, Claude or Gemini, the text can become too blurry to read. You can split the image into several smaller ones instead.

[Before you use it]
- It can miss personal data or mark the wrong text. Please check important captures yourself before you share them.
- It can't read text inside images or in content embedded from other sites. The editor shows you where the larger ones are.
- It doesn't find names in the middle of a sentence.

Captures are stored only on your computer and are not sent anywhere. The personal data it finds and your usage are not collected. It is free, needs no account, and the source code is on GitHub.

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
