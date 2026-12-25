# takbon MCP 서버

크롬 확장 프로그램 [탁본(takbon)](https://mrshinds.github.io/takbon/)에서 확인하고 내보낸 캡처를 Claude, Claude Code, Cursor 같은 AI 도구에서 볼 수 있게 해 주는 MCP 서버입니다. ([English](#english))

AI가 화면을 직접 보는 것이 아니라, 사용자가 탁본에서 확인하고 개인정보를 가린 뒤 내보낸 캡처만 봅니다.

- 탁본이 만든 캡처 폴더만 읽습니다. 파일을 만들거나 고치거나 지우지 않습니다.
- 서버는 네트워크를 쓰지 않습니다. 다만 AI 도구에 캡처를 보여 주면 그 이미지는 해당 AI 서비스로 전송됩니다.
- 다른 패키지에 의존하지 않습니다. Node.js 16 이상에서 동작합니다.

## 준비

1. [크롬 웹 스토어](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb)에서 탁본을 설치합니다.
2. 웹페이지를 캡처하고, 편집기에서 개인정보가 남아 있는지 확인합니다.
3. 「AI에 보내기」에서 **폴더로 내보내기**를 누릅니다. 크롬 다운로드 위치의 `takbon` 폴더에 저장됩니다.

## 설치

### Claude 데스크톱 앱

[Releases](https://github.com/mrshinds/takbon/releases)에서 `takbon.mcpb`를 내려받아 Claude 앱 설정 › 확장 프로그램에 끌어다 놓습니다.

### Claude Code

macOS · Linux

```
claude mcp add --transport stdio --scope user takbon -- npx -y takbon
```

Windows

```
claude mcp add --transport stdio --scope user takbon -- cmd /c npx -y takbon
```

### Cursor와 그 밖의 프로그램

Cursor는 `~/.cursor/mcp.json`에 아래 내용을 넣습니다. `mcpServers` 형식을 쓰는 다른 프로그램도 같습니다.

```json
{
  "mcpServers": {
    "takbon": {
      "command": "npx",
      "args": ["-y", "takbon"]
    }
  }
}
```

캡처 폴더는 크롬 · 엣지 · 웨일 · 브레이브의 다운로드 위치에서 찾습니다. 찾지 못하면 환경 변수 `TAKBON_DIR`에 캡처 폴더를 적습니다. 어느 폴더를 찾았는지는 터미널에서 `npx -y takbon`을 실행하면 알 수 있습니다.

## 쓰는 법

채팅에 이렇게 입력합니다.

- 「탁본 봐」: 가장 최근 캡처를 봅니다.
- 「지난주에 찍은 주문 화면 찾아줘」: 제목, 주소, 날짜로 예전 캡처를 찾습니다. 이미지 속 글자로는 찾지 못합니다.

| 도구 | 하는 일 |
|---|---|
| `takbon_view` | 캡처의 이미지와 화면 정보(주소, 창 크기, 이미지마다 담긴 범위)를 가져옵니다. |
| `takbon_list` | 캡처 목록을 보여 줍니다. `query`(제목 · 주소의 낱말), `since` · `until`(날짜)로 좁힙니다. |

---

## English

An MCP server that lets Claude, Claude Code, Cursor and other AI tools see the captures you checked and exported with the [takbon](https://mrshinds.github.io/takbon/en/) Chrome extension.

The AI does not look at your screen. It sees only the captures you checked in takbon, after you hid any personal data.

- Reads only the capture folders takbon creates. It never creates, changes or deletes files.
- The server itself uses no network. When you show a capture to an AI tool, that image is sent to the AI service you are using.
- No dependencies. Works with Node.js 16 or later.

### Before you start

1. Install takbon from the [Chrome Web Store](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb).
2. Capture a web page and check it for personal data in the editor.
3. Under "Send to AI", press **Export to folder**. The capture is saved to the `takbon` folder inside Chrome's download folder.

### Install

**Claude desktop app** — Download `takbon.mcpb` from [Releases](https://github.com/mrshinds/takbon/releases) and drop it on Settings › Extensions in the Claude app.

**Claude Code** (macOS, Linux)

```
claude mcp add --transport stdio --scope user takbon -- npx -y takbon
```

**Claude Code** (Windows)

```
claude mcp add --transport stdio --scope user takbon -- cmd /c npx -y takbon
```

**Cursor and others** — Add this to `~/.cursor/mcp.json`, or to the `mcpServers` section of your client's config.

```json
{
  "mcpServers": {
    "takbon": {
      "command": "npx",
      "args": ["-y", "takbon"]
    }
  }
}
```

The capture folder is looked up in the download locations of Chrome, Edge, Whale and Brave. If it is not found, set the environment variable `TAKBON_DIR` to your capture folder. Run `npx -y takbon` in a terminal to see which folder was found.

### Use

- "Look at my takbon capture" gets the latest capture.
- "Find the orders page I captured last week" looks for an earlier capture by title, URL and date. It does not search the text inside images.

MIT License. Questions and bug reports: [GitHub Issues](https://github.com/mrshinds/takbon/issues).
