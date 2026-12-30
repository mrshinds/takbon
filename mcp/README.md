# takbon (탁본)

웹페이지에서 개인정보를 찾아 가린 그림을 만듭니다. 크롬 확장 프로그램 [탁본](https://mrshinds.github.io/takbon/)의 npm 패키지이고, 쓰임새가 두 가지입니다. ([English](#english))

| 하고 싶은 일 | 쓰는 법 |
|---|---|
| Node.js 프로그램에서 페이지를 찍을 때 개인정보를 가리기 | `import { shoot } from 'takbon'` → [찾아서 가리고 찍기](#찾아서-가리고-찍기) |
| 탁본 확장으로 찍은 캡처를 Claude, Claude Code, Cursor에서 보기 | `npx -y takbon` → [MCP 서버](#mcp-서버) |

두 기능은 서로 섞이지 않습니다. 둘 다 네트워크를 쓰지 않고, 딸린 패키지와 설치 스크립트가 없습니다.

## 찾아서 가리고 찍기

Playwright로 연 페이지에서 전화번호, 메신저 아이디, 링크 같은 글을 찾아 불투명하게 덮은 그림을 돌려줍니다. 크롬 확장은 필요하지 않습니다.

```
npm install takbon playwright
```

```js
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { shoot } from 'takbon';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('https://example.com');

const shot = await shoot(page, {
  target: 'body',
  hide: ['phone', 'messenger', 'link', 'email', 'account'],
  words: ['한지상점']
});

await writeFile('shot.jpg', shot.image);
console.log(shot.masked, shot.missed, shot.unread, shot.clean);
await browser.close();
```

Node.js 18 이상과 Playwright의 Chromium에서 동작합니다. Firefox와 WebKit에서는 동작하지 않습니다. `require('takbon')`으로도 부를 수 있습니다.

### 넣는 값

| 이름 | 뜻 | 기본값 |
|---|---|---|
| `target` | 찍을 범위. 선택자, Locator, `{ x, y, width, height }` 중 하나입니다. 네모의 좌표는 Playwright의 `boundingBox()`와 같습니다. | 지금 보이는 화면 |
| `hide` | 가릴 종류의 배열입니다. | `'all'` |
| `words` | 더 찾아 가릴 낱말입니다. 두 글자 이상이어야 하고, `hide`와 상관없이 가립니다. | `[]` |
| `type` | `'jpeg'` 또는 `'png'` | `'jpeg'` |
| `quality` | JPEG 품질(1~100) | `85` |
| `color` | 덮는 색(`#rrggbb`) | `'#1f1f1f'` |
| `timeout` | 기다리는 시간(밀리초) | `30000` |

### 가릴 종류

| 이름 | 찾는 것 |
|---|---|
| `phone` | 휴대전화, 유선전화, 대표 번호, 해외 전화번호 |
| `messenger` | 카카오톡 · 라인 · 텔레그램 · 위챗 · 왓츠앱 등의 이름 뒤에 온 아이디, `@아이디`, 메신저 주소(`t.me/…`, `open.kakao.com/…`) |
| `link` | 화면에 글로 적힌 웹 주소. `https://` 없이 적은 주소(`example.com/…`)도 찾습니다. |
| `email` | 이메일 |
| `account` · `card` | 계좌번호, 카드번호 |
| `rrn` · `passport` · `license` | 주민등록번호, 여권번호, 운전면허번호 |
| `name` · `address` · `birth` | 이름, 주소, 생년월일. 「받는 분」 「배송지」 같은 이름표가 옆에 있을 때 찾습니다. |
| `ip` | IP 주소 |
| `password` · `secret` | 비밀번호, API 키 |

### 돌려주는 값

| 이름 | 뜻 |
|---|---|
| `image` | 가린 그림(Buffer) |
| `type` · `width` · `height` | 그림의 형식과 크기(픽셀) |
| `masked` | 찾아서 가린 것의 종류별 개수. 예: `{ phone: 2, link: 1 }` |
| `missed` | 찾았지만 가렸는지 확신할 수 없는 것의 종류별 개수. 찍는 순간에 나타난 글이나 CSS로 넣은 글이 여기에 들어갑니다. |
| `unread` | 글을 읽을 수 없는 곳의 개수. `images`는 그림 · 동영상 · 캔버스 · 배경 그림, `frames`는 다른 사이트의 삽입 화면입니다. |
| `clean` | `missed`가 비어 있고 `unread`가 모두 0일 때만 `true`입니다. |

찾은 글자와 자리, 가리기 전 그림은 돌려주지 않습니다. 실패하면 `TakbonError`를 던지고, 이유는 `code`에 있습니다(`NO_TARGET`, `MANY_TARGETS`, `TOO_BIG`, `PAGE_CHANGED`, `TIMEOUT`, `BAD_OPTION`, `BAD_PAGE`, `FAILED`).

### 한계

- **그림 속 글자는 찾지 못합니다.** 배너나 사진에 든 전화번호는 그대로 남습니다. `unread.images`가 0이 아니면 사람이 확인해야 합니다.
- 숫자를 띄우거나 「공일공」처럼 바꿔 적은 휴대전화 번호는 찾지만, 일부러 숨기려고 바꾼 글은 놓칠 수 있습니다.
- 이름표가 없는 이름과 주소는 찾지 못합니다.
- 모양이 비슷한 다른 번호를 가릴 때도 있습니다.
- `https://`도 경로도 없이 `archive.zip`, `main.rs`처럼 적힌 것은 파일 이름으로 보고 가리지 않습니다.
- `clean: true`는 이 패키지가 읽을 수 있는 글에서 찾은 것을 모두 가렸다는 뜻이고, 개인정보가 전혀 없다는 보증은 아닙니다.
- 페이지가 다 뜬 뒤에 부르세요. 늦게 뜨는 내용과 스크롤해야 불러오는 그림은 기다리지 않습니다.
- 찍는 동안 CSS 움직임을 잠시 멈췄다가 다시 이어 줍니다. 한 변이 16,000픽셀을 넘는 범위는 찍지 않습니다.

### 네트워크

패키지는 네트워크 요청을 보내지 않고 파일을 쓰지 않습니다. 찾기와 가리기는 열려 있는 브라우저에서 합니다. 열어 둔 페이지가 스스로 보내는 요청은 막지 않습니다.

## MCP 서버

탁본 확장에서 확인하고 내보낸 캡처를 Claude, Claude Code, Cursor 같은 AI 도구에서 볼 수 있게 해 줍니다. AI가 화면을 직접 보는 것이 아니라, 사용자가 개인정보를 가린 뒤 내보낸 캡처만 봅니다.

- 탁본이 만든 캡처 폴더만 읽습니다. 파일을 만들거나 고치거나 지우지 않습니다.
- 서버는 네트워크를 쓰지 않습니다. 다만 AI 도구에 캡처를 보여 주면 그 이미지는 해당 AI 서비스로 전송됩니다.
- Node.js 16 이상에서 동작합니다.

### 준비

1. [크롬 웹 스토어](https://chromewebstore.google.com/detail/lgbhgofghgmknfmkikhbofkllionlifb)에서 탁본을 설치합니다.
2. 웹페이지를 캡처하고, 편집기에서 개인정보가 남아 있는지 확인합니다.
3. 「AI에 보내기」에서 **폴더로 내보내기**를 누릅니다. 크롬 다운로드 위치의 `takbon` 폴더에 저장됩니다.

### 설치

#### Claude 데스크톱 앱

[Releases](https://github.com/mrshinds/takbon/releases)에서 `takbon.mcpb`를 내려받아 Claude 앱 설정 › 확장 프로그램에 끌어다 놓습니다.

#### Claude Code

macOS · Linux

```
claude mcp add --transport stdio --scope user takbon -- npx -y takbon
```

Windows

```
claude mcp add --transport stdio --scope user takbon -- cmd /c npx -y takbon
```

#### Cursor와 그 밖의 프로그램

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

### 쓰는 법

채팅에 이렇게 입력합니다.

- 「탁본 봐」: 가장 최근 캡처를 봅니다.
- 「지난주에 찍은 주문 화면 찾아줘」: 제목, 주소, 날짜로 예전 캡처를 찾습니다. 이미지 속 글자로는 찾지 못합니다.

| 도구 | 하는 일 |
|---|---|
| `takbon_view` | 캡처의 이미지와 화면 정보(주소, 창 크기, 이미지마다 담긴 범위)를 가져옵니다. |
| `takbon_list` | 캡처 목록을 보여 줍니다. `query`(제목 · 주소의 낱말), `since` · `until`(날짜)로 좁힙니다. |

---

## English

takbon finds personal data on a web page and makes an image with it covered. This is the npm package of the [takbon](https://mrshinds.github.io/takbon/en/) Chrome extension. It does two things.

| What you want | How |
|---|---|
| Hide personal data when your Node.js program takes a screenshot | `import { shoot } from 'takbon'` → [Redacted screenshots](#redacted-screenshots) |
| Let Claude, Claude Code or Cursor see captures you made with the extension | `npx -y takbon` → [MCP server](#mcp-server) |

The two are separate. Neither uses the network, and there are no dependencies or install scripts.

## Redacted screenshots

Give it a page opened with Playwright. It finds text such as phone numbers, messenger IDs and links, paints over it with an opaque color, and returns the image. The Chrome extension is not needed.

```
npm install takbon playwright
```

```js
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { shoot } from 'takbon';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('https://example.com');

const shot = await shoot(page, {
  target: 'body',
  hide: ['phone', 'messenger', 'link', 'email', 'account'],
  words: ['Hanji Shop']
});

await writeFile('shot.jpg', shot.image);
console.log(shot.masked, shot.missed, shot.unread, shot.clean);
await browser.close();
```

Works with Node.js 18 or later and Playwright's Chromium. Firefox and WebKit are not supported. `require('takbon')` works too.

### Options

| Name | Meaning | Default |
|---|---|---|
| `target` | Area to capture: a selector, a Locator, or `{ x, y, width, height }` in the same coordinates as Playwright's `boundingBox()`. | Visible viewport |
| `hide` | Array of types to hide. | `'all'` |
| `words` | More words to hide, whatever `hide` says. At least 2 characters each. | `[]` |
| `type` | `'jpeg'` or `'png'` | `'jpeg'` |
| `quality` | JPEG quality, 1–100 | `85` |
| `color` | Cover color, `#rrggbb` | `'#1f1f1f'` |
| `timeout` | Milliseconds | `30000` |

### Types

| Name | What it finds |
|---|---|
| `phone` | Phone numbers: Korean, US and Canadian, and international numbers that start with `+` |
| `messenger` | IDs after a messenger name (KakaoTalk, LINE, Telegram, WeChat, WhatsApp and others), `@handles`, and messenger URLs such as `t.me/…` |
| `link` | Web addresses written as text on the page, with or without `https://` |
| `email` | Email addresses |
| `account`, `card` | Bank account and card numbers |
| `rrn`, `passport`, `license` | Korean resident registration, passport and driver's license numbers |
| `name`, `address`, `birth` | Names, addresses and birth dates that have a label such as "Name" or "Ship to" next to them |
| `ip` | IP addresses |
| `password`, `secret` | Passwords and API keys |

### Result

| Name | Meaning |
|---|---|
| `image` | The redacted image (Buffer) |
| `type`, `width`, `height` | Format and size in pixels |
| `masked` | How many were found and covered, by type. Example: `{ phone: 2, link: 1 }` |
| `missed` | How many were found but are not certain to be covered, by type. Text that appeared during the capture and text added by CSS are counted here. |
| `unread` | Areas whose text cannot be read. `images`: images, video, canvas and background images. `frames`: frames from other sites. |
| `clean` | `true` only when `missed` is empty and both `unread` counts are 0. |

The text it found, its position and the original image are never returned. On failure it throws a `TakbonError` with a `code`: `NO_TARGET`, `MANY_TARGETS`, `TOO_BIG`, `PAGE_CHANGED`, `TIMEOUT`, `BAD_OPTION`, `BAD_PAGE` or `FAILED`.

### Limits

- **It cannot find text inside images.** A phone number in a banner or photo stays visible. If `unread.images` is not 0, a person should check the image.
- It finds Korean mobile numbers with spaced-out digits or look-alike letters (`O1O`), but can miss text that was changed on purpose to avoid detection.
- It does not find names and addresses without a label.
- It sometimes covers other numbers that look similar.
- Text such as `archive.zip` or `main.rs`, with no `https://` and no path, is treated as a file name and is not covered.
- `clean: true` means everything it found in readable text is covered. It does not guarantee that no personal data is left.
- Call it after the page has loaded. It does not wait for late content or images that load on scroll.
- CSS animations pause during the capture and then continue. Areas over 16,000 pixels on a side are refused.

### Network

The package sends no network requests and writes no files. Finding and covering happen in the browser you opened. It does not block requests the page makes by itself.

## MCP server

Lets Claude, Claude Code, Cursor and other AI tools see the captures you checked and exported with the takbon Chrome extension. The AI does not look at your screen. It sees only the captures you checked in takbon, after you hid any personal data.

- Reads only the capture folders takbon creates. It never creates, changes or deletes files.
- The server itself uses no network. When you show a capture to an AI tool, that image is sent to the AI service you are using.
- Works with Node.js 16 or later.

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

---

MIT License. The names "takbon" and "탁본", the logo and the icons are not covered by the license. Questions and bug reports: [GitHub Issues](https://github.com/mrshinds/takbon/issues).
