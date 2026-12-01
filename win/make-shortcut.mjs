#!/usr/bin/env node
// 在 Windows 上做「Vibe Learning」捷徑：桌面一個、開始功能表一個。點它等於執行 node serve.mjs（經過 win/launch.mjs），
// 服務沒開就在背景開起來，再用瀏覽器開首頁。對應 Mac 的 mac/make-app.mjs。
// 用法：node win/make-shortcut.mjs
// 捷徑裡記著 node 和這個資料夾的位置。資料夾搬了家、Node 換了位置，重新執行一次。
// 已經有同名、但不是指向 Vibe Learning 的捷徑：不動它。
// 圖示是 icon.ico，用 mac/icon.svg 產生的（16 到 256 共 6 個尺寸）。
// 測試用的環境變數：VIBE_LEARNING_DESKTOP（桌面捷徑放哪）、VIBE_LEARNING_APP_DIR（開始功能表捷徑放哪）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'Vibe Learning';

if (process.platform !== 'win32') {
  console.error('只能在 Windows 上用。Mac 用 mac/make-app.mjs。');
  process.exit(1);
}

// 桌面可能被 OneDrive 搬走、也可能叫「桌面」，所以問系統在哪，不自己拼路徑。要用的值都放在環境變數裡，不用處理引號。
const ps = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$sh = New-Object -ComObject WScript.Shell
$dirs = @(
  $(if ($env:VIBE_LEARNING_DESKTOP) { $env:VIBE_LEARNING_DESKTOP } else { [Environment]::GetFolderPath('Desktop') }),
  $(if ($env:VIBE_LEARNING_APP_DIR) { $env:VIBE_LEARNING_APP_DIR } else { [Environment]::GetFolderPath('Programs') })
)
foreach ($d in $dirs) {
  if (-not $d) { continue }
  try {
    if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
    $lnk = Join-Path $d ($env:VL_NAME + '.lnk')
    if (Test-Path -LiteralPath $lnk) {
      $old = $sh.CreateShortcut($lnk)
      if ($old.Arguments -notlike '*launch.mjs*') { Write-Output ("SKIP\`t" + $lnk); continue }
    }
    $s = $sh.CreateShortcut($lnk)
    $s.TargetPath = $env:VL_NODE
    $s.Arguments = '"' + $env:VL_LAUNCH + '"'
    $s.WorkingDirectory = $env:VL_REPO
    $s.IconLocation = $env:VL_ICON + ',0'
    $s.WindowStyle = 7
    $s.Description = 'Vibe Learning'
    $s.Save()
    Write-Output ("OK\`t" + $lnk)
  } catch {
    Write-Output ("FAIL\`t" + $d + "\`t" + $_.Exception.Message)
  }
}
`;
let out = '';
try {
  out = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], {
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, VL_NAME: NAME, VL_NODE: process.execPath, VL_LAUNCH: path.join(HERE, 'launch.mjs'), VL_REPO: path.dirname(HERE), VL_ICON: path.join(HERE, 'icon.ico') },
  });
} catch (e) {
  console.error('捷徑沒做成：' + String(e.stderr || e.message).trim());
  process.exit(1);
}
let made = 0;
for (const line of out.split(/\r?\n/).filter(Boolean)) {
  const [st, where, why] = line.split('\t');
  if (st === 'OK') { made++; console.log(`做好了：${where}`); }
  else if (st === 'SKIP') console.log(`已經有一個別的「${NAME}」捷徑，沒有動它：${where}`);
  else if (st === 'FAIL') console.log(`這裡的捷徑沒放上：${where}（${why}）`);
}
if (!made) process.exit(1);
