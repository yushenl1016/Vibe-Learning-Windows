#!/usr/bin/env node
// Windows 的「Vibe Learning」捷徑點下去執行的就是這個檔案：和在終端機裡執行 node serve.mjs 一樣，
// 服務沒開就在背景開起來，再用瀏覽器開首頁。它自己沒有視窗；沒開成功時跳一個訊息框說原因。
// 捷徑由 win/make-shortcut.mjs 產生，裡面記著 node 和這個資料夾的位置。
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [path.join(path.dirname(HERE), 'serve.mjs'), ...process.argv.slice(2)], { encoding: 'utf8', windowsHide: true });
if (r.status !== 0) {
  const msg = ((r.stdout || '') + (r.stderr || '') + (r.error ? String(r.error.message) : '')).trim() || '不知道為什麼，可以看記錄檔：使用者資料夾\\.vibe-learning\\server.log';
  // 訊息放在環境變數裡交給 PowerShell，不用處理引號
  spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command',
    "Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show($env:VL_MSG, 'Vibe Learning 沒能開啟', 'OK', 'Error')"],
  { env: { ...process.env, VL_MSG: msg.slice(0, 1500) }, windowsHide: true });
  process.exit(1);
}
