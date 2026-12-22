#!/usr/bin/env node
'use strict';
/* 탁본(takbon) MCP 서버 — Claude 앱에서 「탁본 봐」라고 하면 최근 캡처를 가져간다.
 * 크롬 확장 「탁본」은 캡처를 <크롬 다운로드 위치>\takbon\<날짜_시각_제목>\ 에 01.png, 02.png … 와 context.md로 저장한다.
 * 다운로드 위치가 「…수신함」 폴더면(탁본 2.4.0 탁본 칸) <위치>\탁본\<날짜_시각_제목>\ 이다.
 * 이 서버는 그 모양의 폴더만 읽고(다른 사진 폴더는 보지 않는다), 네트워크를 쓰지 않는다. 의존성 없음(Node 16 이상). */
const fs = require('fs');
const path = require('path');
const os = require('os');

const VERSION = '1.2.0';
const PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];   // 오래된 것부터
const LIMIT = 1000 * 1000;          // Claude 앱은 1MB 넘는 도구 결과를 받지 않는다
const BUDGET = 900 * 1000;          // 글·봉투까지 넣고도 넘지 않게 여유를 둔다
const MAX_TEXT = 20000;             // 설명 글이 아주 길어도 한도를 넘지 않게
const TILE_RE = /^(\d{1,3})\.(png|jpe?g|webp|gif)$/i;
const CAPTURE_RE = /^\d{4}-\d{2}-\d{2}_\d{6}/;   // 탁본이 만드는 폴더 이름: 날짜_시각_제목
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const nfc = s => String(s).normalize('NFC');

/* ---------- 캡처 폴더 ---------- */
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
const usable = v => { const s = String(v || '').trim(); return s && !s.includes('${') ? s : ''; };
function winDownloads() {                           // 윈도의 실제 다운로드 폴더(다른 드라이브로 옮겼어도)
  if (process.platform !== 'win32') return '';
  try {
    const out = require('child_process').execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', '{374DE290-123F-4565-9164-39C4925E467B}'],
      { encoding: 'utf8', timeout: 3000, windowsHide: true });
    const m = out.match(/REG_(?:EXPAND_)?SZ\s+(.+)/);
    return m ? m[1].trim().replace(/%([^%]+)%/g, (_, k) => process.env[k] || process.env[k.toUpperCase()] || `%${k}%`) : '';
  } catch (e) { return ''; }
}
function browserDownloadDirs() {                   // 크롬·엣지·웨일에서 다운로드 위치를 바꿔 쓰는 경우: 브라우저 설정 파일의 다운로드 폴더(그 값 하나만 읽는다)
  const home = os.homedir(), out = [];
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const roots = process.platform === 'win32'
    ? [['Google', 'Chrome', 'User Data'], ['Google', 'Chrome Beta', 'User Data'], ['Microsoft', 'Edge', 'User Data'], ['Naver', 'Naver Whale', 'User Data'], ['BraveSoftware', 'Brave-Browser', 'User Data']].map(p => path.join(local, ...p))
    : process.platform === 'darwin'
      ? [['Google', 'Chrome'], ['Microsoft Edge'], ['Naver', 'Whale'], ['BraveSoftware', 'Brave-Browser']].map(p => path.join(home, 'Library', 'Application Support', ...p))
      : [['google-chrome'], ['chromium'], ['microsoft-edge'], ['BraveSoftware', 'Brave-Browser']].map(p => path.join(home, '.config', ...p));
  for (const root of roots) {
    let profiles = [];
    try { profiles = fs.readdirSync(root).filter(n => n === 'Default' || /^Profile \d+$/.test(n)); } catch (e) { continue; }
    for (const p of profiles) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(root, p, 'Preferences'), 'utf8'));
        const d = j && j.download && j.download.default_directory;
        if (typeof d === 'string' && d.trim()) out.push(d.trim());
      } catch (e) { }
    }
  }
  return out;
}
const CAP_DIRS = ['탁본', 'takbon'];                 // 탁본 칸(…수신함\탁본) · 예전 자리(다운로드 위치\takbon)
const isCapDir = p => CAP_DIRS.includes(nfc(path.basename(p)).toLowerCase());
let dirsCache = null, dirsAt = 0;
function candidates() {
  if (dirsCache && Date.now() - dirsAt < 60000) return dirsCache;   // 다운로드 위치를 바꿔도 1분이면 따라간다
  const out = [];
  const under = base => {                            // 다운로드 위치 하나에서 볼 곳: 그 아래 탁본 · takbon
    for (const n of CAP_DIRS) out.push(path.join(base, n));
    if (nfc(path.basename(base)) === '다운로드') out.push(path.join(path.dirname(base), '탁본'));   // …수신함\다운로드면 옆 칸 …수신함\탁본
  };
  const set = usable(process.env.TAKBON_DIR);
  if (set) {
    if (isCapDir(set)) { out.push(set); under(path.dirname(set)); }   // 캡처 폴더를 골랐으면 그 옆 칸도
    else { under(set); out.push(set); }                // 다운로드 위치 자체를 골랐으면 그 아래 칸들
  }
  for (const d of browserDownloadDirs()) under(d);
  const dl = usable(process.env.TAKBON_DOWNLOADS) || winDownloads();
  if (dl) under(dl);
  under(path.join(os.homedir(), 'Downloads'));
  const seen = new Set();
  dirsCache = out.filter(d => { const k = path.resolve(d).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  dirsAt = Date.now();
  return dirsCache;
}
function baseDir() {                               // 찾은 폴더들(캡처를 모두 모아 최근 순으로 쓴다)
  const tries = candidates(), dirs = tries.filter(isDir);
  return dirs.length ? { dirs, ok: true, where: dirs.join(', ') } : { dirs: [], ok: false, where: tries.join(', ') };
}
function allCaptures(dirs) {
  const seen = new Set(), out = [];
  for (const d of dirs) for (const c of captures(d)) { const k = path.resolve(c.path).toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(c); } }
  return out.sort((a, b) => b.mtime - a.mtime || (a.name < b.name ? 1 : -1));
}
function captures(dir) {
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && CAPTURE_RE.test(d.name)).map(d => d.name); } catch (e) { return []; }
  const out = [];
  for (const name of names) {
    const p = path.join(dir, name);
    let files;
    try { files = fs.readdirSync(p); } catch (e) { continue; }
    if (!files.includes('context.md')) continue;      // 탁본이 만든 폴더만(아무 사진 폴더나 보내지 않게)
    const tiles = files.filter(f => TILE_RE.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    if (!tiles.length) continue;
    let mtime = 0;
    try { mtime = fs.statSync(path.join(p, tiles[0])).mtimeMs; } catch (e) { }
    out.push({ name, path: p, tiles, nums: tiles.map(f => parseInt(f, 10)), mtime });
  }
  return out.sort((a, b) => b.mtime - a.mtime || (a.name < b.name ? 1 : -1));
}
function info(c) {
  let text = '';
  try { text = fs.readFileSync(path.join(c.path, 'context.md'), 'utf8'); } catch (e) { }
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex(l => l.startsWith('[탁본] '));
  const title = i >= 0 ? lines[i].slice(5).trim() : c.name.replace(/^\d{4}-\d{2}-\d{2}_\d{6}_?/, '') || c.name;
  const url = i >= 0 && /^https?:\/\//.test(lines[i + 1] || '') ? lines[i + 1].trim() : '';
  text = text.replace(/^# 탁본 캡처\s*\n/, '').trim();
  if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT) + '\n…(설명 글이 길어 뒷부분을 줄였어요)';
  return { text, title, url };
}
const pad = n => String(n).padStart(2, '0');
function when(ms) { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.round(m / 60)}시간 전`;
  return `${Math.round(m / 1440)}일 전`;
}
function pick(list, want) {
  if (want === undefined || want === null || String(want).trim() === '') return { c: list[0] };
  const s = nfc(String(want).trim());
  if (/^\d{1,3}$/.test(s)) {
    const c = list[+s - 1];
    return c ? { c } : { error: `${s}번째로 최근 캡처는 없어요. 지금 캡처는 ${list.length}개예요.` };
  }
  const c = list.find(x => nfc(x.name) === s);      // 목록에 있는 폴더 이름만 받는다(폴더 밖 경로는 볼 수 없음)
  return c ? { c } : { error: `「${s}」 캡처를 찾지 못했어요. takbon_list로 폴더 이름을 확인해 주세요.` };
}
function isImage(buf, ext) {                        // 이름만 그림이고 속은 다른 파일이면 보내지 않는다
  const b = buf;
  if (ext === 'png') return b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (ext === 'jpg' || ext === 'jpeg') return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === 'gif') return b.length > 6 && b.toString('ascii', 0, 4) === 'GIF8';
  if (ext === 'webp') return b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

/* ---------- 도구 ---------- */
const TOOLS = [
  {
    name: 'takbon_view',
    title: '탁본 보기 · View capture',
    description: 'Get the web page capture the user exported with the takbon (탁본) Chrome extension: one or more images (top to bottom) plus page info (URL, window size, the range each image covers). '
      + 'The user checks each capture in the takbon editor, can hide personal data there, and exports it; only exported captures are visible here, and black boxes are parts the user chose to hide, so do not guess what is under them. '
      + 'Call it when the user says "look at my takbon capture", "see the page I just captured", "탁본 봐", "캡처 봐" or "방금 찍은 화면 봐". Returns the latest capture unless `capture` is set. '
      + 'Large captures come a few images at a time: if the result ends with "from: N", call again with the same `capture` and that `from` until every image is read, then answer. '
      + '사용자가 탁본 편집기에서 확인하고 내보낸 웹페이지 캡처를 가져온다. 검은 칸은 사용자가 가린 곳이다.',
    inputSchema: {
      type: 'object',
      properties: {
        capture: { type: 'string', description: 'Which capture to get. Leave empty for the latest; a number such as "2" means the second latest; otherwise use the exact name shown by takbon_list. 볼 캡처(비우면 가장 최근).' },
        from: { type: 'integer', minimum: 1, description: 'Image number to continue from. Leave empty on the first call. 이어 받을 이미지 번호.' }
      },
      additionalProperties: false
    },
    annotations: { title: '탁본 보기 · View capture', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'takbon_list',
    title: '탁본 목록 · List captures',
    description: 'List recent takbon (탁본) captures with time, page title, number of images, URL and the name to pass to takbon_view. Call it when the user looks for an earlier capture or wants to choose one. 예전 캡처를 찾거나 고를 때 부른다.',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'integer', minimum: 1, maximum: 30, description: 'How many to list (default 10). 몇 개까지 보여 줄지.' } },
      additionalProperties: false
    },
    annotations: { title: '탁본 목록 · List captures', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
];

const textResult = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });
function noFolder(dir) {
  return textResult(`탁본 캡처 폴더가 아직 없어요. 찾아본 곳: ${dir}\n`
    + '크롬 탁본 편집기에서 「Claude 앱으로 보내기」를 누르면 크롬 다운로드 위치의 탁본 폴더(위치가 「…수신함」 폴더일 때) 또는 takbon 폴더에 캡처가 저장돼요. '
    + '그래도 못 찾으면 크롬 탁본 설정 페이지의 「저장 위치」에 나온 「탁본 캡처」 폴더를 Claude 앱 설정 › 확장 프로그램 › 탁본의 캡처 폴더로 지정해 주세요.', true);
}

function view(args) {
  const { dirs, ok, where } = baseDir();
  if (!ok) return noFolder(where);
  const list = allCaptures(dirs);
  if (!list.length) return textResult(`탁본 폴더(${where})에 캡처가 없어요. 크롬 탁본 편집기에서 「Claude 앱으로 보내기」를 눌러 주세요.`, true);
  const got = pick(list, args.capture);
  if (got.error) return textResult(got.error, true);
  const c = got.c, total = c.tiles.length, lastNum = c.nums[total - 1];
  const from = Math.max(1, Math.floor(Number(args.from) || 1));
  const start = c.nums.findIndex(n => n >= from);    // 번호는 파일 이름 그대로(빠진 번호가 있어도 context.md의 범위와 맞게)
  if (start < 0) return textResult(`이 캡처의 마지막 이미지는 ${lastNum}번째라 ${from}번째부터 보낼 것이 없어요.`, true);
  const inf = info(c);
  const gaps = [];
  for (let n = 1; n <= lastNum; n++) if (!c.nums.includes(n)) gaps.push(n);

  // 앞에서부터 한도까지 담는다. steps = 처리한 장 순서대로 { n, image | null(뺌), why }
  const steps = [];
  const head = start === 0 ? 4000 + Buffer.byteLength(inf.text || '', 'utf8') * 2 : 4000;   // 이번 결과에 들어갈 글·봉투 몫(넉넉히)
  let used = head;
  for (let i = start; i < total; i++) {
    const f = c.tiles[i], n = c.nums[i], ext = f.split('.').pop().toLowerCase();
    let buf = null;
    try { buf = fs.readFileSync(path.join(c.path, f)); } catch (e) { }
    if (!buf || !isImage(buf, ext)) { steps.push({ n, image: null, why: '그림 파일이 아니거나 읽을 수 없음' }); continue; }
    const data = buf.toString('base64'), cost = data.length + 200;
    if (cost > BUDGET - head) { steps.push({ n, image: null, why: `${Math.round(buf.length / 1024)}KB라 Claude 앱 한도(약 650KB)를 넘음` }); continue; }
    if (steps.some(s => s.image) && used + cost > BUDGET) break;
    steps.push({ n, image: { type: 'image', data, mimeType: MIME[ext] || 'image/png' } });
    used += cost;
  }
  const build = (text) => {
    const images = steps.filter(s => s.image).map(s => s.image), skipped = steps.filter(s => !s.image);
    const a = steps.length ? steps[0].n : from, end = steps.length ? steps[steps.length - 1].n : from;
    const idx = c.nums.indexOf(end), next = idx >= 0 && idx < total - 1 ? c.nums[idx + 1] : null;
    const L = [];
    if (a === c.nums[0]) {
      L.push(text != null ? text : (inf.text || `[탁본] ${inf.title}`));
      L.push('', `캡처 폴더: ${c.name} · ${when(c.mtime)} (${ago(c.mtime)})`);
    } else {
      L.push(`[탁본] ${inf.title} — 이어서`);
    }
    L.push(total === 1 ? '이미지 1장이에요.' : a === end ? `이미지 ${total}장 가운데 ${a}번째 장을 보내요.` : `이미지 ${total}장 가운데 ${a}–${end}번째 장을 보내요(위에서 아래 순서).`);
    if (gaps.length) L.push(`${gaps.join('·')}번째 장은 폴더에 없어요.`);
    for (const s of skipped) L.push(`${s.n}번째 장은 뺐어요(${s.why}).`);
    if (next != null) L.push(`나머지는 takbon_view를 capture: "${c.name}", from: ${next}로 다시 불러 이어서 받으세요.`);
    return { content: [{ type: 'text', text: L.join('\n') }, ...images], isError: false };
  };
  let result = build();
  const size = r => Buffer.byteLength(JSON.stringify(r), 'utf8') + 200;
  while (steps.filter(s => s.image).length > 1 && size(result) > LIMIT - 20000) {   // 마지막 안전장치
    while (steps.length && !steps[steps.length - 1].image) steps.pop();
    steps.pop(); result = build();
  }
  if (size(result) > LIMIT - 20000) result = build(`[탁본] ${inf.title}\n${inf.url}\n(설명 글이 길어 뺐어요. 폴더의 context.md에 있어요.)`);
  return result;
}

function listTool(args) {
  const { dirs, ok, where } = baseDir();
  if (!ok) return noFolder(where);
  const list = allCaptures(dirs);
  if (!list.length) return textResult(`탁본 폴더(${where})에 캡처가 없어요.`);
  const n = Math.min(30, Math.max(1, Math.floor(Number(args.limit) || 10)));
  const lines = list.slice(0, n).map((c, i) => {
    const inf = info(c);
    return `${i + 1}) ${when(c.mtime)} (${ago(c.mtime)}) · ${inf.title} · 이미지 ${c.tiles.length}장${inf.url ? ' · ' + inf.url : ''} — capture: "${c.name}"`;
  });
  return textResult(`탁본 캡처 ${list.length}개 가운데 최근 ${lines.length}개 (폴더: ${where})\n` + lines.join('\n'));
}

const PROMPTS = [{ name: 'takbon', title: '최근 탁본 보기', description: '가장 최근 탁본 캡처를 가져와서 봅니다' }];

/* ---------- JSON-RPC (줄 단위, 표준 입출력) ---------- */
const send = msg => process.stdout.write(JSON.stringify(msg) + '\n');
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

function handle(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params = {} } = msg;
  const isRequest = id !== undefined && id !== null;
  if (!method) return;                                  // 응답이나 알 수 없는 것은 넘긴다
  try {
    switch (method) {
      case 'initialize': {
        const v = params.protocolVersion;              // 아는 판이면 그대로, 모르면 아는 것 가운데 가장 새것
        return reply(id, {
          protocolVersion: PROTOCOLS.includes(v) ? v : PROTOCOLS[PROTOCOLS.length - 1],
          capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
          serverInfo: { name: 'takbon', title: '탁본', version: VERSION },
          instructions: 'Gives you web page captures that the user checked and exported with the takbon (탁본) Chrome extension. It is read-only and uses no network. When the user says "탁본 봐", "캡처 봐" or "look at my takbon capture", call takbon_view. '
            + 'If a result ends with "from: N", call it again with the same capture and that from until you have every image, then answer in the user\'s language.'
        });
      }
      case 'ping': return isRequest && reply(id, {});
      case 'tools/list': return reply(id, { tools: TOOLS });
      case 'tools/call': {
        const name = params.name, args = params.arguments || {};
        if (name === 'takbon_view') return reply(id, view(args));
        if (name === 'takbon_list') return reply(id, listTool(args));
        return fail(id, -32602, `모르는 도구: ${name}`);
      }
      case 'prompts/list': return reply(id, { prompts: PROMPTS });
      case 'prompts/get': {
        if (params.name !== 'takbon') return fail(id, -32602, `모르는 프롬프트: ${params.name}`);
        return reply(id, { description: PROMPTS[0].description, messages: [{ role: 'user', content: { type: 'text', text: '가장 최근 탁본 캡처를 takbon_view로 가져와서 봐 줘.' } }] });
      }
      case 'resources/list': return reply(id, { resources: [] });
      case 'resources/templates/list': return reply(id, { resourceTemplates: [] });
      default:
        if (method.startsWith('notifications/')) return;  // initialized·cancelled 등 알림은 답하지 않는다
        if (isRequest) return fail(id, -32601, `지원하지 않는 요청: ${method}`);
    }
  } catch (e) {
    if (isRequest) fail(id, -32603, String((e && e.message) || e));
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).replace(/\r$/, '').trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch (e) { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON을 읽지 못했어요' } }); continue; }
    if (Array.isArray(msg)) msg.forEach(handle); else handle(msg);
  }
});
process.stdin.on('end', () => process.stdout.write('', () => process.exit(0)));   // 보내던 큰 응답을 다 내보낸 뒤 끝낸다
process.on('uncaughtException', e => { console.error('[takbon]', e); });
console.error(`[takbon] MCP 서버 ${VERSION} 시작 · 폴더 ${baseDir().where}`);
