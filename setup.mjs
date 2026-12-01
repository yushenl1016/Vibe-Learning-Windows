#!/usr/bin/env node
// 裝好以後做的事：install.sh 最後執行它。圖示壞了、程式挪了地方，也可以單獨執行：node setup.mjs
//   1. 確認 Claude Code 在、登入了
//   2. 在「應用程式」裡做「Vibe Learning」圖示（mac/make-app.mjs）
//   3. 桌面上放一個指向它的捷徑
//   4. 開啟它：服務在背景開起來，瀏覽器開啟首頁
//   5. 印出幾句用法
// 測試用的環境變數：VIBE_LEARNING_APP_DIR（圖示放哪）、VIBE_LEARNING_DESKTOP（捷徑放哪）、VIBE_LEARNING_NO_OPEN（不開啟）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'Vibe Learning';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const WIN = process.platform === 'win32';
const APP_DIR = process.env.VIBE_LEARNING_APP_DIR || (WIN ? '' : writable('/Applications') ? '/Applications' : path.join(os.homedir(), 'Applications'));
const DESKTOP = process.env.VIBE_LEARNING_DESKTOP || path.join(os.homedir(), 'Desktop');
const APP = path.join(APP_DIR, NAME + '.app');
const notes = [];

if (process.platform !== 'darwin' && !WIN) {
  console.error('Vibe Learning 目前只支援 Mac 和 Windows。');
  process.exit(1);
}

// 1. Claude Code
let claude = '';
try {
  claude = WIN
    ? findClaudeWin()
    : execFileSync('/bin/sh', ['-c', 'command -v claude'], { encoding: 'utf8' }).trim();
} catch { /* 沒有 */ }
if (!claude) {
  console.error('找不到 Claude Code（claude 命令）。先裝好它並登入，再執行一次。');
  process.exit(1);
}
try {
  // Windows 上 claude 是 .cmd 時要經過 cmd.exe 才能執行
  const viaCmd = WIN && !/\.exe$/i.test(claude);
  const st = JSON.parse(execFileSync(viaCmd ? (process.env.ComSpec || 'cmd.exe') : claude, viaCmd ? ['/d', '/s', '/c', `""${claude}" auth status"`] : ['auth', 'status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000, windowsHide: true, windowsVerbatimArguments: viaCmd }));
  if (st && st.loggedIn === false) notes.push('Claude Code 還沒登入：在終端機執行 claude，照提示登入一次，再回來用。');
} catch { /* 老版本沒有這條命令，不管它 */ }

// 2–4（Windows）：桌面和開始功能表各放一個捷徑，再開啟
let up = false;
if (WIN) {
  fs.mkdirSync(DATA, { recursive: true });
  try {
    execFileSync(process.execPath, [path.join(HERE, 'win', 'make-shortcut.mjs')], { stdio: 'inherit' });
  } catch {
    notes.push(`捷徑沒做成。可以直接執行 node "${path.join(HERE, 'serve.mjs')}" 開啟首頁。`);
  }
  if (!process.env.VIBE_LEARNING_NO_OPEN) {
    try {
      execFileSync(process.execPath, [path.join(HERE, 'win', 'launch.mjs')], { stdio: 'ignore', windowsHide: true });
      up = await waitUp();
    } catch { /* 下面說 */ }
    if (!up) notes.push(`首頁沒能自動開啟。點一下桌面上的「${NAME}」試試；還不行，看記錄檔 ${path.join(DATA, 'server.log')}。`);
  }
} else {
  // 2. 圖示
  fs.mkdirSync(DATA, { recursive: true });
  fs.mkdirSync(APP_DIR, { recursive: true });
  execFileSync(process.execPath, [path.join(HERE, 'mac', 'make-app.mjs'), APP_DIR], { stdio: 'inherit' });

  // 3. 桌面捷徑：一個指向圖示的連結；那裡已經有別的同名東西就不動
  const link = path.join(DESKTOP, NAME);
  try {
    let st = null;
    try { st = fs.lstatSync(link); } catch { /* 沒有 */ }
    if (st && st.isSymbolicLink()) fs.unlinkSync(link);
    if (!st || st.isSymbolicLink()) {
      fs.symlinkSync(APP, link);
      console.log(`桌面上放了捷徑：${link}`);
    } else console.log(`桌面上已經有一個「${NAME}」，沒有動它。`);
  } catch {
    notes.push(`桌面上的捷徑沒放上（沒有權限）。可以在「應用程式」裡找到 ${NAME}，把它拖到桌面或 Dock。`);
  }

  // 4. 開啟：圖示會把服務開起來（程式碼更新過就重啟），再開啟瀏覽器
  if (!process.env.VIBE_LEARNING_NO_OPEN) {
    try {
      execFileSync('/usr/bin/open', [APP]);
      up = await waitUp();
    } catch { /* 下面說 */ }
    if (!up) notes.push(`首頁沒能自動開啟。點一下「${NAME}」圖示試試；還不行，看記錄檔 ${path.join(DATA, 'server.log')}。`);
  }
}

// 5. 用法
console.log(`
✓ Vibe Learning 裝好了。${up ? '瀏覽器裡已經開啟了首頁。' : ''}

以後怎麼開啟
  · ${WIN ? `點桌面上的「${NAME}」（開始功能表裡也有，可以釘選到工作列）` : `點桌面上的「${NAME}」（「應用程式」裡也有，可以拖到 Dock）`}
  · 或者在 Claude Code 裡打 /vibe-learning

怎麼用
  1. 在首頁寫一句想學的東西，按 Enter。AI 一邊講一邊畫圖；有先後的事，圖會分幾頁，點「下一步」往下翻。
  2. 哪一段沒看懂，用滑鼠選中它，點「問 Claude」，問答會掛在旁邊。
  3. 想看看自己懂沒懂：滑鼠移到回答上，點右上角的複述圖示，用自己的話講一遍，AI 會把你講的畫出來，幫你改對。

要知道的
  · 用的是你自己 Claude Code 的額度。每個回答都用 Opus 認真想，比平時聊天花得多。
  · 學習記錄只存在這台電腦上（${DATA.replace(os.homedir(), '~')}）。
  · AI 只讀得到每個學習專案自己的資料夾。想讓它講你電腦上的程式碼、軟體，在 Claude Code 裡說「讓 Vibe Learning 能讀我電腦上的檔案」。
  · 更新：在 Claude Code 裡說「更新 Vibe Learning」。
${notes.length ? '\n還要注意\n' + notes.map((n) => '  · ' + n).join('\n') + '\n' : ''}`);

// 等服務起來（最多 15 秒）
async function waitUp() {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { if ((await (await fetch(`http://127.0.0.1:${PORT}/__vl`, { signal: AbortSignal.timeout(500) })).json()).app === 'vibe-learning') return true; } catch { /* 還沒起來 */ }
  }
  return false;
}

// Windows：claude 可能是 claude.exe（官方安裝程式）或 claude.cmd（npm 裝的）。和 serve.mjs 的 findClaude() 找法一樣
function findClaudeWin() {
  let found = [];
  try { found = execFileSync('where.exe', ['claude'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).map((l) => l.trim()).filter(Boolean); } catch { /* PATH 裡沒有 */ }
  const home = os.homedir();
  found.push(path.join(home, '.local', 'bin', 'claude.exe'), path.join(home, '.claude', 'local', 'claude.exe'), path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm', 'claude.cmd'));
  const ok = found.filter((f) => /\.(exe|cmd|bat)$/i.test(f) && fs.existsSync(f));
  return ok.find((f) => /\.exe$/i.test(f)) || ok[0] || '';
}

function writable(dir) {
  try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch { return false; }
}
