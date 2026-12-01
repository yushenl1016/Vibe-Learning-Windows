# 在對話裡學

學習者想直接在對話裡學，不開網頁：你自己照 `answer-spec.md` 回答，文字當一般訊息寫，圖畫在對話裡（一步步翻的圖能「上一步／下一步」）。在 Claude 桌面 App 裡（Code 分頁用 `chat.mjs`，聊天分頁用本機 MCP 伺服器 `mcp.mjs` 的工具），每一題再存進 Vibe Learning 的學習記錄，網頁上打開那個專案也看得到；在 claude.ai 網頁上沒有這台電腦的學習記錄，不存。

一律用繁體中文、台灣用語：你寫的訊息、圖上的字、外殼裡的按鈕都是，存進記錄的也是。

## 每一題怎麼做

1. **先讀 `answer-spec.md`**（這一輪對話還沒讀過的話），照它「先想清楚」、照它的規矩畫圖。它是給網頁寫的，在對話裡有幾處不一樣，見下面「和網頁不一樣的地方」。
2. **接上之前的畫面**：這一輪對話前面問過的，接著用同一套比喻和畫面。學習者說「繼續學 X」、或者這一題明顯屬於學過的專案，在桌面 App 裡先 `node "$VL/chat.mjs" list` 找到專案，再 `node "$VL/chat.mjs" context <專案>` 讀它的底稿和最近的問答。
3. **回答**，順序和網頁一樣：
   - 開頭那句文字（`{"t":"text"}` 的 md）直接寫成你的訊息，真術語照樣加粗。
   - 圖用能在對話裡顯示 HTML 的工具畫（Claude 桌面 App、claude.ai 裡叫 show_widget，用之前照它的說明先讀一次 read_me）。外面套下面「圖的外殼」，svg 原樣放進去。沒有這種工具時，做成一個 HTML 的 artifact，內容一樣。兩樣都沒有（純終端機），跟學習者說這裡畫不出圖，請他用網頁版（照 SKILL.md「我想學 X」開）。
   - 收尾那句文字（有的話）寫在圖後面。
4. **存起來**（有 `vibe_learning_save` 工具時用它，blocks 直接傳陣列、不用寫檔案；沒有的話，在能執行命令的桌面 App 裡照下面做）：把這一題寫成一個檔案，放在系統的暫存資料夾裡（Windows 是 `%TEMP%`，Mac 是 `/tmp`），UTF-8，第一行 `{"q":"他的原話"}`，下面一行一個回答塊，就是照 `answer-spec.md` 本來要輸出的 JSON 行（text、view 都寫，svg 和對話裡畫的那張一樣）。然後：

   ```
   node "$VL/chat.mjs" save <檔案> [專案]
   ```

   這一輪對話第一次存、又不屬於學過的專案，不給專案，它會開一個新的；之後同一個主題的問題都存進同一個專案（記住它印出來的 `slug`）。存好以後用一句話說「存進學習記錄了，網頁上也看得到」，附上它印出來的 `url`。存不進去就說一句原因，不影響這一題的回答。

## 和網頁不一樣的地方

- **不輸出 JSON 行給學習者看**。JSON 只寫進要存的檔案。
- **compare（對比）** 在對話裡寫成 Markdown 表格；存的時候照樣存成 compare 塊。
- **instance（實物）** 在對話裡寫成程式碼塊；存的時候照樣存成 instance 塊。
- **formula（公式）** 用圖的外殼畫，裡面用 KaTeX 排（從 `https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/` 載入 `katex.min.css`、`katex.min.js`），parts 和 read 寫成一般訊息。
- **他選中一段來問**在對話裡做不到，他會直接打字問。照平常的長度答，存成同一個專案裡的一題。
- **複述**：他說「我講講我的理解」之類，照 `answer-spec.md`「複述」那一節答（兩張圖：他講的、改過來的），存的時候第一行寫成 `{"q":"他講的話"}`。
- 他讓你存下整理、速查表：在桌面 App 裡寫到 `~/.vibe-learning/<專案>/files/`（Windows 是 `使用者資料夾\.vibe-learning\<專案>\files\`），存的那一題加一行 `{"t":"saved","path":"files/速查.md","note":"存了什麼"}`。

## 圖的外殼

answer-spec.md 的 svg 用的是網頁的顏色名稱（`--ink`、`--accent-soft`、`--marker`……），外殼把它們對到對話介面的顏色上，淺色、深色模式都對。svg 一個字都不用改。

**一步步翻（steps）**：把 svg 放在標記的地方，`data-n` 寫頁數（steps 的個數），`sr-only` 那句寫 alt。

```html
<style>
.vl{--ink:var(--text-primary);--ink-2:var(--text-secondary);--ink-3:var(--text-muted);--rule:var(--border-strong);--sheet:var(--surface-2);--paper:var(--surface-1);--code-bg:var(--bg-neutral);--accent:var(--text-accent);--accent-soft:var(--bg-accent);--marker:#EF9F27;--ok:var(--text-success);--r-causes:#D85A30;--r-contrast:var(--text-danger)}
.vl svg{display:block;width:100%;height:auto;fill:var(--ink);font-size:14px}
.vl [data-step],.vl [data-say]{transition:opacity .35s}
.vl .off{opacity:0;visibility:hidden;transition:none}
.vl .said{opacity:.5}
.vl .bar{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:12px}
.vl .dot{display:inline-block;width:7px;height:7px;margin:0 3px;border-radius:50%;background:var(--border-strong)}
.vl .dot.on{background:var(--text-accent)}
</style>
<div class="vl" id="vl" data-n="3">
<h2 class="sr-only">（alt 那句話）</h2>
（svg 放這裡）
<div class="bar"><button id="vl-prev">上一步</button><span id="vl-dots"></span><button id="vl-next">下一步</button></div>
</div>
<script>
(()=>{const r=document.getElementById('vl'),n=+r.dataset.n,dots=document.getElementById('vl-dots'),prev=document.getElementById('vl-prev'),next=document.getElementById('vl-next');let k=0;
for(let i=0;i<n;i++){const d=document.createElement('span');d.className='dot';dots.appendChild(d)}
function set(){r.querySelectorAll('[data-step]').forEach(e=>{const m=/^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(e.getAttribute('data-step'));if(m)e.classList.toggle('off',k+1<+m[1]||(m[2]!=null&&k+1>+m[2]))});
r.querySelectorAll('[data-say]').forEach(e=>{const s=parseInt(e.getAttribute('data-say'),10);if(!s)return;e.classList.toggle('off',k+1<s);e.classList.toggle('said',k+1>s)});
dots.querySelectorAll('.dot').forEach((d,i)=>d.classList.toggle('on',i===k));prev.style.visibility=k?'visible':'hidden';next.style.visibility=k<n-1?'visible':'hidden'}
prev.onclick=()=>{k=Math.max(0,k-1);set()};next.onclick=()=>{k=Math.min(n-1,k+1);set()};set()})();
</script>
```

**一張圖（draw）**：只要 `<style>` 的前兩行和 `<div class="vl">`，裡面放 sr-only 那句和 svg，不要按鈕和 script。兩張圖（比如複述）各畫一次，中間用一句話接上。

工具說明（read_me）裡的 SVG 規矩是給一般示意圖的；這裡的圖照 `answer-spec.md` 畫：viewBox 寬照它寫的（一步步翻 600、一般 720），字號照它寫的，顏色用上面那些名稱，不用 `c-blue` 這類樣式。
