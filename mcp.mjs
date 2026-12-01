#!/usr/bin/env node
// Claude 桌面 App 的聊天（Chat）用的本機 MCP 伺服器：讓聊天裡的 Claude 也能「在對話裡學」，
// 並把每一題存進 Vibe Learning 的學習記錄（網頁上看得到）。做法和 chat.md 一樣，存法和 chat.mjs 一樣。
//
//   node mcp.mjs             當 MCP 伺服器跑（桌面 App 自己會叫，不用手動執行）：stdin/stdout 一行一個 JSON-RPC 訊息
//   node mcp.mjs install     登記到桌面 App 的設定（claude_desktop_config.json 的 mcpServers），先備份原檔。重開 App 生效
//   node mcp.mjs uninstall   從設定裡拿掉
//
// 工具：vibe_learning_guide（做法）、vibe_learning_list、vibe_learning_context、vibe_learning_save。
// 沒有用 MCP 的套件，協定照 https://modelcontextprotocol.io 的 stdio 寫法自己處理，只用到 initialize、tools/list、tools/call、ping。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { listText, contextText, saveQA } from './chat.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const NAME = 'vibe-learning';
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const cmd = process.argv[2] ?? '';
if (cmd === 'install') install();
else if (cmd === 'uninstall') uninstall();
else if (cmd === '') serve();
else {
  console.error('用法：node mcp.mjs | install | uninstall');
  process.exit(1);
}

// ---------- 登記到桌面 App ----------
function configFile() {
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  return path.join(os.homedir(), '.config', 'Claude', 'claude_desktop_config.json');
}

function readConfig(file) {
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    console.error(`讀不懂 ${file}（不是正確的 JSON），沒有改它。`);
    process.exit(1);
  }
}

function writeConfig(file, cfg) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    const bak = file + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(file, bak);
    console.log(`原來的設定備份在：${bak}`);
  }
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
}

function install() {
  const file = configFile();
  const cfg = readConfig(file);
  const entry = { command: process.execPath, args: [SELF] };
  const old = cfg.mcpServers?.[NAME];
  if (old && old.command === entry.command && JSON.stringify(old.args) === JSON.stringify(entry.args)) {
    console.log(`已經登記過了：${file}`);
    return;
  }
  cfg.mcpServers = { ...(cfg.mcpServers ?? {}), [NAME]: entry };
  writeConfig(file, cfg);
  console.log(`登記好了：${file}`);
  console.log('把 Claude 桌面 App 完全關掉（系統匣裡的也結束）再開，聊天裡就能用「在對話裡學 X」。');
}

function uninstall() {
  const file = configFile();
  const cfg = readConfig(file);
  if (!cfg.mcpServers?.[NAME]) {
    console.log('沒有登記過，不用拿掉。');
    return;
  }
  delete cfg.mcpServers[NAME];
  writeConfig(file, cfg);
  console.log('拿掉了。重開 Claude 桌面 App 生效。');
}

// ---------- MCP 伺服器 ----------
function guide() {
  const read = (f) => fs.readFileSync(path.join(HERE, f), 'utf8');
  return [
    '你是透過 MCP 工具在用 Vibe Learning。下面 chat.md 裡的命令這樣換：',
    '- `node "$VL/chat.mjs" list` → 工具 vibe_learning_list',
    '- `node "$VL/chat.mjs" context <專案>` → 工具 vibe_learning_context',
    '- `node "$VL/chat.mjs" save <檔案> [專案]` → 工具 vibe_learning_save：q 是他的原話，blocks 直接傳回答塊的陣列（和檔案裡第二行起的那些 JSON 一樣），slug 是要存進的專案（不給就開新的）。不用寫暫存檔。',
    '- 存整理、速查表到 files/：這裡做不到，做成一份 Markdown 的 artifact 給他。',
    '',
    '===== chat.md =====',
    read('chat.md'),
    '',
    '===== answer-spec.md =====',
    read('answer-spec.md'),
  ].join('\n');
}

const TOOLS = [
  {
    name: 'vibe_learning_guide',
    description: 'Vibe Learning 在對話裡學的做法和回答格式（chat.md、answer-spec.md）。學習者想學東西時，每一輪對話第一次回答前先讀它。',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'vibe_learning_list',
    description: '列出學習者學過的 Vibe Learning 專案：slug、標題、題數、最後問了什麼。',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'vibe_learning_context',
    description: '讀一個 Vibe Learning 專案的底稿和最近 5 個問答，好接著之前的畫面講。',
    inputSchema: { type: 'object', properties: { slug: { type: 'string', description: '專案的 slug（vibe_learning_list 列出來的第一欄）' } }, required: ['slug'] },
  },
  {
    name: 'vibe_learning_save',
    description: '把這一題存進 Vibe Learning 的學習記錄（網頁上看得到）。不給 slug 就開一個新專案。回傳 slug 和網址。',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '學習者的原話' },
        blocks: { type: 'array', items: { type: 'object' }, description: '回答塊，照 answer-spec.md：{"t":"text","md":…}、{"t":"view","kind":"steps"|"draw"|…}' },
        slug: { type: 'string', description: '要存進的專案；不給就開新的' },
      },
      required: ['q', 'blocks'],
    },
  },
];

const INSTRUCTIONS = 'Vibe Learning：學習者在這台電腦上用來學東西的小程式。他想學某樣東西時（「在對話裡學 X」「我想學 X」「用 Vibe Learning 學 X」「教我 X」），先呼叫 vibe_learning_guide 讀做法，照它在對話裡回答、把圖畫在對話裡，再用 vibe_learning_save 存進學習記錄。跟他說話用繁體中文、台灣用語。';

async function callTool(name, args = {}) {
  if (name === 'vibe_learning_guide') return guide();
  if (name === 'vibe_learning_list') return listText();
  if (name === 'vibe_learning_context') return contextText(args.slug);
  if (name === 'vibe_learning_save') {
    const r = await saveQA({ q: args.q, blocks: args.blocks, slug: args.slug });
    return [`存好了：專案 ${r.slug}，網頁上在 ${r.url}`, ...r.warnings.map((w) => '提醒：' + w)].join('\n');
  }
  throw new Error('沒有這個工具：' + name);
}

function serve() {
  // stdout 只放協定訊息：別的輸出一律改到 stderr
  console.log = console.error;
  const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');
  const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
  const error = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

  readline.createInterface({ input: process.stdin }).on('line', async (line) => {
    if (!line.trim()) return;
    let m;
    try { m = JSON.parse(line); } catch { return error(null, -32700, 'parse error'); }
    const isRequest = m.id !== undefined && m.id !== null;
    try {
      switch (m.method) {
        case 'initialize':
          return reply(m.id, {
            protocolVersion: VERSIONS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONS[0],
            capabilities: { tools: {} },
            serverInfo: { name: NAME, version: '1.0.0' },
            instructions: INSTRUCTIONS,
          });
        case 'ping':
          return reply(m.id, {});
        case 'tools/list':
          return reply(m.id, { tools: TOOLS });
        case 'tools/call':
          try {
            const text = await callTool(m.params?.name, m.params?.arguments);
            return reply(m.id, { content: [{ type: 'text', text }] });
          } catch (e) {
            return reply(m.id, { content: [{ type: 'text', text: e?.message || String(e) }], isError: true });
          }
        default:
          if (isRequest) return error(m.id, -32601, 'method not found: ' + m.method);
      }
    } catch (e) {
      if (isRequest) error(m.id, -32603, e?.message || String(e));
    }
  });
}
