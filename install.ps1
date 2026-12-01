# Vibe Learning：安裝，或者更新到最新（Windows）。對應 Mac 的 install.sh。
#
# 第一次安裝，在 PowerShell 貼這兩行：
#   irm https://raw.githubusercontent.com/yushenl1016/Vibe-Learning-Windows/main/install.ps1 -OutFile "$env:TEMP\vl-install.ps1"
#   powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\vl-install.ps1"
# 已經裝好、要更新：
#   powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude\skills\vibe-learning\install.ps1"
#
# 做的事：
#   1. 確認這台電腦上裝了 Claude Code
#   2. 把程式放到 使用者資料夾\.claude\skills\vibe-learning\（它同時是一個 Claude Code skill，打 /vibe-learning 就能用）
#   3. 找一個 18 版以上的 Node；沒有就下載官方的一份，只放在 使用者資料夾\.vibe-learning\_node\，不動系統
#   4. 執行 setup.mjs：桌面和開始功能表各放一個 Vibe Learning 捷徑、開啟首頁
# 學習記錄在 使用者資料夾\.vibe-learning\，更新時不動。不需要系統管理員權限。
#
# 這個檔案存成「UTF-8 with BOM」：Windows 內建的 PowerShell 5.1 沒有 BOM 會把中文讀成亂碼。
#
# 測試用的環境變數（平常不用）：VIBE_LEARNING_SOURCE（從本機資料夾裝，不下載）、VIBE_LEARNING_DIR（裝到哪）、
# VIBE_LEARNING_HOME（資料目錄）、VIBE_LEARNING_APP_DIR、VIBE_LEARNING_DESKTOP、VIBE_LEARNING_NO_OPEN、VIBE_LEARNING_NODE_DOWNLOAD

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

$Repo = 'yushenl1016/Vibe-Learning-Windows'
$Branch = 'main'
$Dir = if ($env:VIBE_LEARNING_DIR) { $env:VIBE_LEARNING_DIR } else { Join-Path $env:USERPROFILE '.claude\skills\vibe-learning' }
$Data = if ($env:VIBE_LEARNING_HOME) { $env:VIBE_LEARNING_HOME } else { Join-Path $env:USERPROFILE '.vibe-learning' }
$NodeMajor = 22

function Step($m) { Write-Host ''; Write-Host "▶ $m" }
function Fail($m) { Write-Host ''; Write-Host "✗ 沒裝好：$m" -ForegroundColor Red; exit 1 }

# 把一個資料夾的內容照樣搬到另一個（多的刪掉），.git 和 local 不搬
function Mirror($from, $to) {
  New-Item -ItemType Directory -Force -Path $to | Out-Null
  & robocopy.exe $from $to /MIR /XD .git local /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null
  # robocopy：8 以上才是失敗
  if ($LASTEXITCODE -ge 8) { Fail "複製檔案失敗（robocopy 回傳 $LASTEXITCODE）：$from → $to" }
  $global:LASTEXITCODE = 0
}

# ---------- 1. Claude Code ----------
Step '檢查 Claude Code'
$Claude = $null
$cmd = Get-Command claude -ErrorAction SilentlyContinue
if ($cmd) { $Claude = $cmd.Source }
if (-not $Claude) {
  foreach ($c in @((Join-Path $env:USERPROFILE '.local\bin\claude.exe'), (Join-Path $env:USERPROFILE '.claude\local\claude.exe'), (Join-Path $env:APPDATA 'npm\claude.cmd'))) {
    if (-not $Claude -and (Test-Path -LiteralPath $c)) { $Claude = $c }
  }
}
if (-not $Claude) { Fail '這台電腦上找不到 Claude Code。先裝好它並登入（https://claude.com/claude-code），再執行一次。' }
$env:PATH = (Split-Path -Parent $Claude) + ';' + $env:PATH
Write-Host "  找到了：$Claude"

# ---------- 2. 程式 ----------
Step '下載 Vibe Learning'
if ((Test-Path -LiteralPath $Dir) -and -not (Test-Path -LiteralPath (Join-Path $Dir 'serve.mjs'))) {
  if (@(Get-ChildItem -LiteralPath $Dir -Force).Count -gt 0) { Fail "$Dir 已經有別的東西了（不是 Vibe Learning）。挪走它再執行一次。" }
}
$Git = Get-Command git -ErrorAction SilentlyContinue
if ($env:VIBE_LEARNING_SOURCE) {
  if (-not (Test-Path -LiteralPath (Join-Path $env:VIBE_LEARNING_SOURCE 'serve.mjs'))) { Fail "$($env:VIBE_LEARNING_SOURCE) 裡沒有 serve.mjs，不是 Vibe Learning 的資料夾。" }
  Mirror $env:VIBE_LEARNING_SOURCE $Dir
  Write-Host "  從 $($env:VIBE_LEARNING_SOURCE) 複製好了"
} elseif ((Test-Path -LiteralPath (Join-Path $Dir '.git')) -and $Git) {
  & git -C $Dir pull --ff-only --quiet
  if ($LASTEXITCODE -ne 0) { Fail "$Dir 裡的檔案改過，沒辦法自動更新。用 git 自己合併一下，或者刪掉這個資料夾再裝。" }
  Write-Host '  更新好了'
} else {
  # 先下載到暫存資料夾，確認內容對了再換上去：下載到一半失敗，原來裝好的不會壞
  $Tmp = Join-Path ([IO.Path]::GetTempPath()) ('vl-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
  try {
    $Src = $null
    if ($Git) {
      # 有 git 就用 git：repo 設成私人的時候，git 會用這台電腦已經登入的 GitHub 帳號
      & git clone --quiet --depth 1 -b $Branch "https://github.com/$Repo.git" (Join-Path $Tmp 'src')
      if ($LASTEXITCODE -eq 0) { $Src = Join-Path $Tmp 'src' }
    }
    if (-not $Src) {
      $zip = Join-Path $Tmp 'src.zip'
      try { Invoke-WebRequest -UseBasicParsing -Uri "https://codeload.github.com/$Repo/zip/refs/heads/$Branch" -OutFile $zip }
      catch { Fail '下載失敗，看看網路（上 GitHub 要開代理的話，先開啟代理）。repo 如果是私人的，要先裝 git 並登入 GitHub。' }
      Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $Tmp 'unzip') -Force
      $Src = (Get-ChildItem -LiteralPath (Join-Path $Tmp 'unzip') -Directory | Select-Object -First 1).FullName
    }
    if (-not $Src -or -not (Test-Path -LiteralPath (Join-Path $Src 'serve.mjs'))) { Fail '下載下來的東西不對。' }
    Mirror $Src $Dir
    Write-Host '  下載好了'
  } finally {
    Remove-Item -LiteralPath $Tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# ---------- 3. Node ----------
Step '檢查 Node'
function NodeOk($p) {
  if (-not $p -or -not (Test-Path -LiteralPath $p)) { return $false }
  # 表達式裡不能有雙引號：PowerShell 5.1 傳給外部程式時會把它吃掉
  try { $v = & $p -p 'parseInt(process.versions.node)' 2>$null; return ([int]$v -ge 18) } catch { return $false }
}
$Node = $null
# VIBE_LEARNING_NODE_DOWNLOAD=1：測試用，不管有沒有 Node 都下載一份
if (-not $env:VIBE_LEARNING_NODE_DOWNLOAD) {
  $sys = Get-Command node -ErrorAction SilentlyContinue
  foreach ($n in @((Join-Path $Data '_node\node.exe'), $(if ($sys) { $sys.Source }), (Join-Path $env:ProgramFiles 'nodejs\node.exe'))) {
    if (-not $Node -and (NodeOk $n)) { $Node = $n }
  }
}
if (-not $Node) {
  $Arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  $TmpN = Join-Path ([IO.Path]::GetTempPath()) ('vl-node-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $TmpN | Out-Null
  $got = $null
  # 官方來源連不上時，換鏡像（內容一樣，下面會比對校驗碼）
  foreach ($base in @("https://nodejs.org/dist/latest-v$NodeMajor.x", "https://npmmirror.com/mirrors/node/latest-v$NodeMajor.x")) {
    Write-Host "  沒有合適的 Node，從 $(([Uri]$base).Host) 下載一份（只給 Vibe Learning 用）"
    try {
      $sums = (Invoke-WebRequest -UseBasicParsing -Uri "$base/SHASUMS256.txt" -TimeoutSec 60).Content
      if ($sums -is [byte[]]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
      $line = ($sums -split "`n") | Where-Object { $_ -match "win-$Arch\.zip\s*$" } | Select-Object -First 1
      if (-not $line) { continue }
      $want, $file = ($line.Trim() -split '\s+')[0, 1]
      $dest = Join-Path $TmpN $file
      Invoke-WebRequest -UseBasicParsing -Uri "$base/$file" -OutFile $dest -TimeoutSec 900
      if ((Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash.ToLower() -ne $want.ToLower()) { Write-Host '  校驗碼對不上，換一個來源'; continue }
      $got = $dest
      break
    } catch { continue }
  }
  if (-not $got) { Fail 'Node 下載失敗，看看網路。也可以自己從 https://nodejs.org 裝好 Node，再執行一次。' }
  $NodeDir = Join-Path $Data '_node'
  if (Test-Path -LiteralPath $NodeDir) { Remove-Item -LiteralPath $NodeDir -Recurse -Force }
  Expand-Archive -LiteralPath $got -DestinationPath (Join-Path $TmpN 'x') -Force
  $inner = (Get-ChildItem -LiteralPath (Join-Path $TmpN 'x') -Directory | Select-Object -First 1).FullName
  New-Item -ItemType Directory -Force -Path $Data | Out-Null
  Move-Item -LiteralPath $inner -Destination $NodeDir
  Remove-Item -LiteralPath $TmpN -Recurse -Force -ErrorAction SilentlyContinue
  $Node = Join-Path $NodeDir 'node.exe'
  if (-not (NodeOk $Node)) { Fail "Node 裝上了卻執行不了：$Node" }
}
Write-Host "  用這個：$Node（$(& $Node -v)）"

# ---------- 4. 捷徑、開啟 ----------
Step '做捷徑，開啟首頁'
& $Node (Join-Path $Dir 'setup.mjs')
exit $LASTEXITCODE
