# Windows 版：和原版差在哪、怎麼驗收

這一份是 [Tasihi89/vibe-learning](https://github.com/Tasihi89/vibe-learning)（只有 Mac、簡體中文）的分支，基準是原版的 `a3c73c5`。做了兩件事：加上 Windows、介面和回答改成繁體中文。

## 改了什麼

**另外加的檔案（原版沒有，合併原版新版時不會衝突）**

| 檔案 | 對應原版的 | 做什麼 |
|---|---|---|
| `install.ps1` | `install.sh` | 安裝和更新：檢查 Claude Code、下載程式、找或下載 Node、執行 `setup.mjs` |
| `win/make-shortcut.mjs` | `mac/make-app.mjs` | 桌面和開始功能表各放一個「Vibe Learning」捷徑 |
| `win/launch.mjs` | `.app` 裡的 launcher | 捷徑執行的檔案：開服務、開首頁，失敗時跳訊息框 |
| `win/icon.ico` | `mac/icon.icns` | 捷徑的圖示 |
| `docs/windows.md` | | 這一頁 |
| `chat.md`、`chat.mjs` | | 在對話裡學（Mac、Windows 都能用），見 `docs/design.md`「在對話裡學」 |
| `mcp.mjs` | | 桌面 App 聊天用的本機 MCP 伺服器，和登記到設定檔的命令 |
| `claude-ai/` | | claude.ai 用的對話版 skill 和打包程式 |

**改到原版檔案的地方**

- `serve.mjs`：`WIN` 常數；背景服務在 Windows 用 `Start-Process` 開（`startHiddenWin()`），服務自己寫記錄檔（`run --log`）。原因：經過 Windows PowerShell 5.1 叫起來時，node 會多拿到一個可繼承的管道，用 `spawn` 開的服務會一直佔著它，呼叫端（例如在 Claude Code 裡跑更新）就一直等不到結束；開瀏覽器在 Windows 用 `rundll32 url.dll,FileProtocolHandler`；`~` 和檔名的處理認得 `\`；新增 `findClaude()`、`spawnClaude()`、`killTree()`，`startAgent()` 改叫這兩個；系統提示加一句「一律用繁體中文、台灣用語」。
- `setup.mjs`：平台檢查放行 Windows；找 claude、檢查登入、做捷徑、開啟各有 Windows 分支；等服務起來抽成 `waitUp()`。Mac 那一段只是往內縮排，邏輯沒動。
- `install.sh`：下載來源改成這個分支（`REPO`）。
- `docs/images/`：README 的截圖換成繁體版頁面重截的（Windows 上截，字型和 Mac 不同）。
- `e2e.mjs`：找得到 Windows 上的 Chrome。
- `check.mjs`：找得到 Windows 上的 Chrome；固定用淺色模式檢查（系統開了深色模式時，顏色的檢查會對不上）。
- `serve.mjs` 另外認 `VIBE_LEARNING_NO_OPEN`：只開服務、不開瀏覽器（`chat.mjs` 用）。
- `SKILL.md`、`README.md`、`AGENTS.md`、`schema.md`、`docs/design.md`：加上「在對話裡學」。
- `SKILL.md`、`README.md`、`AGENTS.md`、`package.json`：加上 Windows 的說明。
- 全部的中文：簡體轉繁體、改成台灣用語（專案、檔案、資料夾、捷徑、記錄檔、連接埠……）。程式碼本身沒有因為這件事改動，改的只有中文字。

**和 Mac 版不一樣的地方**

- Mac 是一個 `.app`；Windows 是捷徑，點下去工作列會閃一下最小化的視窗（node 啟動的那一瞬間），然後瀏覽器開啟。
- Mac 的圖示每次開啟會從登入 shell 讀代理設定；Windows 的捷徑直接用使用者環境變數，代理要設在那裡。
- Windows 下載的 Node 在 `.vibe-learning\_node\node.exe`（Mac 在 `_node/bin/node`）。

## 還沒在 Windows 上實際跑過的地方

這些是在 Linux 上寫的、沒有 Windows 可以試，驗收時要特別看：

1. **`install.ps1` 的語法**：沒有用 PowerShell 檢查過。
2. **叫 claude**（`serve.mjs` 的 `spawnClaude()`）：`--safe-mode`、`--tools`、`--system-prompt` 這些旗標在 Windows 版 Claude Code 上是不是照樣能用；claude 是 `.cmd` 時經過 `cmd.exe` 的引號對不對、中文有沒有變亂碼。
3. **捷徑**：`.lnk` 做不做得出來、圖示對不對、桌面被 OneDrive 接管時位置對不對。
4. **背景服務**：`detached` 加 `windowsHide` 後，服務會不會留下一個看得到的視窗；關掉啟動它的終端機後服務還在不在。
5. **`Edit(./files/**)` 這條寫入權限**在 Windows 路徑下認不認。

## 驗收

在這個資料夾開 Claude Code，把下面這段貼給它：

```
請照 docs/windows.md 的「驗收步驟」一步一步做，每一步都實際執行並把結果告訴我。
哪一步失敗就先停下來，說明原因和打算怎麼改，改完重跑那一步。
不要動 ~/.vibe-learning 裡真實的學習記錄；git 只在本機提交，推送前先問我。
```

### 驗收步驟

以下命令用 PowerShell。步驟 1 到 4 用暫存位置，不碰真的桌面、開始功能表和 skill 資料夾。

1. **語法**

   ```
   $e = $null; $t = $null
   [void][System.Management.Automation.Language.Parser]::ParseFile("$PWD\install.ps1", [ref]$t, [ref]$e); "install.ps1 錯誤數：$($e.Count)"; $e
   Get-ChildItem *.mjs, win\*.mjs, mac\*.mjs | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE) { "壞了：$($_.Name)" } }
   ```

   要看到錯誤數 0，沒有「壞了」。

2. **安裝到暫存位置**

   ```
   $T = Join-Path $env:TEMP 'vl-test'; Remove-Item $T -Recurse -Force -ErrorAction SilentlyContinue
   $env:VIBE_LEARNING_SOURCE = "$PWD"; $env:VIBE_LEARNING_DIR = "$T\skill"; $env:VIBE_LEARNING_HOME = "$T\data"
   $env:VIBE_LEARNING_APP_DIR = "$T\apps"; $env:VIBE_LEARNING_DESKTOP = "$T\desktop"; $env:VIBE_LEARNING_NO_OPEN = '1'; $env:VIBE_LEARNING_PORT = '4188'
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
   Get-ChildItem "$T\desktop", "$T\apps"
   ```

   要看到「✓ Vibe Learning 裝好了」，兩個資料夾裡各有一個 `Vibe Learning.lnk`，中文沒有亂碼。

3. **服務**（延續上一步的環境變數）

   ```
   Remove-Item Env:VIBE_LEARNING_NO_OPEN
   node "$T\skill\serve.mjs"
   curl.exe -s --noproxy '*' http://127.0.0.1:4188/__vl
   ```

   （第一行：上一步為了不開瀏覽器設了 `VIBE_LEARNING_NO_OPEN`，`serve.mjs` 也認它，留著的話這一步就不會開首頁。）

   瀏覽器要開出首頁（繁體），第二行要回一段有 `"app":"vibe-learning"` 的 JSON。確認沒有多出一個黑色視窗。

4. **真的問一題**（會花一次回答的額度）

   在剛開的首頁寫「電流是什麼」按 Enter。要看到：頁面跳進新專案、回答一邊出字一邊出圖、內容是繁體中文、標題過一會兒換成 AI 起的。
   失敗時看 `"$T\data\server.log"`，裡面 `claude -p：` 開頭的那幾行是 claude 自己的錯誤訊息。
   再試一次：回答到一半按「停止回答」，然後用 `Get-Process claude -ErrorAction SilentlyContinue | Where-Object Path -notmatch 'AnthropicClaude|\\Roaming\\Claude\\'` 確認沒有留下還在跑的 claude（排除掉的是 Claude 桌面 App 自己的行程）。

5. **收掉測試**

   ```
   node "$T\skill\serve.mjs" stop
   Remove-Item Env:VIBE_LEARNING_SOURCE, Env:VIBE_LEARNING_DIR, Env:VIBE_LEARNING_HOME, Env:VIBE_LEARNING_APP_DIR, Env:VIBE_LEARNING_DESKTOP, Env:VIBE_LEARNING_NO_OPEN, Env:VIBE_LEARNING_PORT
   Remove-Item $T -Recurse -Force
   ```

6. **正式安裝**（步驟 1 到 4 都過了才做）

   ```
   $env:VIBE_LEARNING_SOURCE = "$PWD"; powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1; Remove-Item Env:VIBE_LEARNING_SOURCE
   ```

   要看到：桌面和開始功能表各有一個「Vibe Learning」、圖示是藍底白色對話框、點桌面的捷徑會開首頁。
   另開一個 Claude Code，打 `/vibe-learning`，要能開啟首頁；說「我想學 光合作用」，要開出新專案並開始回答。

7. **放上 GitHub**（先問過使用者再推送）

   分支的歷史接在原版 `a3c73c5` 後面（之後才能直接合併原作者的新版）。已經接好、推上去了；換一台電腦從頭來的話，直接 `git clone` 這個分支就好。第一次接的做法是：

   ```
   git init -b main
   git remote add origin https://github.com/yushenl1016/Vibe-Learning-Windows.git
   git remote add upstream https://github.com/Tasihi89/vibe-learning.git
   git fetch upstream
   git reset a3c73c5
   git add -A; git status
   ```

   `git status` 應該只列出上面「改了什麼」裡的檔案。圖檔被別的工具存過、只多了中繼資料（例如 C2PA 內容憑證）的，還原成原版再提交。提交後推送，再測一次線上更新（要在幾秒內跑完返回，不能卡住）：

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude\skills\vibe-learning\install.ps1"
   ```

   倉庫是私人的時候，這一步要靠這台電腦上 git 已經登入的 GitHub 帳號；README 裡 `irm …` 那一行對私人倉庫沒有用。

## 之後原作者出新版

```
git remote add upstream https://github.com/Tasihi89/vibe-learning.git
git fetch upstream
git merge upstream/main
```

會衝突的多半是中文字（原版是簡體）。原版新增或改過的句子照這一份的用語轉成繁體；`serve.mjs` 的 `startAgent()` 如果原版改了，記得保留 `spawnClaude()` 和 `killTree()` 這兩個呼叫。合完跑一次 `node check.mjs <專案目錄>` 和上面的步驟 1 到 4。
