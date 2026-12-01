# 頁面用的開源庫

放在這裡，頁面從本機服務（`/_vendor/…`）取，不從網上的 CDN 取：網路慢、連不上 CDN 時頁面照樣能用。都是原樣的官方檔案，沒改過。

| 檔案 | 庫 | 版本 | 協議 |
|---|---|---|---|
| `marked.min.js` | [marked](https://github.com/markedjs/marked)：把 Markdown 變成網頁 | 15.0.6 | MIT（`marked.LICENSE.md`） |
| `purify.min.js` | [DOMPurify](https://github.com/cure53/DOMPurify)：清理 AI 寫的 HTML 和 SVG | 3.2.3 | Apache-2.0 或 MPL-2.0（`dompurify.LICENSE`） |
| `katex/` | [KaTeX](https://github.com/KaTeX/KaTeX)：顯示公式（只帶了 woff2 字型） | 0.16.11 | MIT（`katex/LICENSE`） |
