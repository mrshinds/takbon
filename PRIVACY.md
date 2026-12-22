# 개인정보 처리방침 · Privacy Policy

시행일 2026-12-22 · 탁본(takbon) 3.1

## 한국어

탁본은 개인정보를 수집하지 않습니다. 처리하는 정보와 방식은 아래가 전부입니다.

1. **외부로 보내지 않습니다.** 탁본에는 서버가 없고, 사용 통계 · 광고 · 오류 보고를 보내지 않습니다. 캡처한 이미지, 설정, 도록은 모두 사용자 컴퓨터의 크롬 저장소(IndexedDB · chrome.storage)에만 저장합니다. 크롬 동기화를 켜 두었다면 설정 값(이미지는 제외)은 크롬이 사용자의 구글 계정으로 동기화합니다.
2. **캡처를 시작한 탭에서만 페이지를 읽습니다.** 캡처를 시작한 탭(activeTab)에서만 페이지를 스크롤하고 캡처합니다. 다른 탭이나 방문 기록은 읽지 않습니다.
3. **개인정보 찾기는 사용자 컴퓨터에서만 실행합니다.** 캡처할 때 화면에 보이는 글자에서 전화번호 · 이메일 같은 모양을 찾아 위치와 종류만 기록하고, 글자 자체는 저장하지 않습니다. 가리기를 선택해도 도록에는 가리지 않은 원본 이미지가 남으며, 원본은 사용자 컴퓨터에만 있습니다.
4. **파일은 사용자가 저장한 곳에만 만듭니다.** 저장과 내보내기는 크롬 다운로드 폴더로 갑니다.
5. **선택 기능(기본으로 꺼져 있음)**
   - Claude 연동을 켜면, 사용자가 「Claude 탭에 넣기」를 누를 때만 그 탭의 claude.ai 채팅 입력창에 이미지를 첨부합니다. 전송 단추는 누르지 않습니다. 이 기능은 claude.ai 접근 권한을 허용한 경우에만 동작하며, 기능을 끄면 권한도 반환합니다. 채팅에 첨부한 뒤의 처리는 Anthropic의 개인정보 처리방침을 따릅니다.
   - Claude 앱 확장(takbon.mcpb)은 사용자 컴퓨터의 캡처 폴더를 읽기만 하고 네트워크를 쓰지 않습니다.
   - 수신함 나눠 넣기를 켜면 크롬 다운로드 파일 이름의 폴더 부분만 정하며, 파일 내용은 읽지 않습니다.
6. **삭제** — 도록의 「모두 지우기」를 누르거나 확장 프로그램을 삭제하면 사용자 컴퓨터에 남은 캡처가 모두 지워집니다.

문의: GitHub 저장소의 Issues

## English

takbon does not collect personal data.

1. **Nothing is sent anywhere.** There is no server, analytics, advertising or crash reporting. Captures, settings and history are stored only in Chrome's local storage (IndexedDB and chrome.storage) on your computer. If Chrome Sync is on, Chrome syncs the settings (not images) to your Google account.
2. **Pages are read only in the tab you capture.** takbon scrolls and captures only the tab where you start a capture (activeTab). It does not read other tabs or your history.
3. **Personal-data detection runs locally.** When you capture, it looks for patterns such as phone numbers and emails in the visible text and records only their position and type, never the text itself. If you hide them, the original image still stays in History, on your computer only.
4. **Files go only where you save them** — Chrome's download folder.
5. **Optional features (off by default)**
   - With the Claude integration on, takbon attaches images to the claude.ai message box only when you click “Add to Claude tab”. It never presses Send. It works only after you grant access to claude.ai, and turning it off removes that access. What happens after you send is governed by Anthropic's policies.
   - The Claude app extension (takbon.mcpb) only reads your local capture folder and uses no network.
   - Inbox sorting only sets the folder part of download file names; it does not read file contents.
6. **Deleting** — “Delete all” in History, or removing the extension, deletes every capture stored on your computer.

Contact: Issues on the GitHub repository.
