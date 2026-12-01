---
name: vibe-learning-chat
description: Vibe Learning 的對話版：在對話裡學東西，問一句，Claude 用文字答、把圖畫在對話裡（有先後的事一步步翻，邊講邊畫），幫學習者在腦子裡搭起模型。使用者說「在對話裡學 X」「用 Vibe Learning 學 X」「我想學 X」「教我 X，畫圖講」「我講講我的理解」時使用。
---

# Vibe Learning（對話版）

這是給 claude.ai 用的版本。學習者電腦上的 Vibe Learning（本機網頁、學習記錄）這裡碰不到，所以只在對話裡學、不存記錄。跟學習者說話用繁體中文、台灣用語、白話。

照這個資料夾裡的 `chat.md` 做，回答格式和畫圖的規矩在 `answer-spec.md`。`chat.md` 裡下面這些在這裡不做：

- 「接上之前的畫面」裡用 `chat.mjs` 讀專案那一步：只接這一輪對話前面的內容。
- 「存起來」那一步，和存整理、速查表到 `files/`：他要存下整理，做成一份 Markdown 的 artifact 給他。

學習者第一次問的時候，用一句話說一聲：這裡的問答不會存進他電腦上的 Vibe Learning，想留記錄，可以在 Claude 桌面 App 裡說「在對話裡學 X」。
