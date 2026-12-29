# ponytail skill（試裝）

讓 coding agent 實作時優先**沿用 repo 現有元件**、寫**最簡實作**、少繞路省 token，
同時**不犧牲**錯誤處理、輸入驗證與測試。規則本體在 [`SKILL.md`](SKILL.md)。
對應 issue：[#255](https://github.com/527lab/agent-skills/issues/255)。目前是試裝，先觀察效果再決定是否常駐。

## 來源

- 上游專案：Ponytail — <https://github.com/DietrichGebert/ponytail>
- 參考的 commit：`c01848810e995f356b91dfcf5d1d24fa8c5dda67`（上游 `main`，2026-12-14）
- 參考的檔案：上游 `skills/ponytail/SKILL.md` 的做法

## 授權

上游採 **MIT License**（Copyright (c) 2026 DietrichGebert），允許使用、修改與散布，條件是保留版權與授權聲明。
本 skill **沒有複製上游檔案**，而是用本 repo 的語言與風格改寫核心做法（先找現成的、最簡實作、不過度設計、精簡輸出），
並在此註明出處；若日後直接引用上游原文，須一併附上 MIT 授權全文與版權聲明。

## 和上游的差異

| 項目 | 上游 | 本 skill |
|---|---|---|
| 語言與風格 | 英文 | 繁體中文，格式比照 `code-review/SKILL.md` |
| 強度分級 | `lite`／`full`／`ultra` 三級與 `/ponytail` 指令 | 無分級、無指令，只有一份固定規則 |
| 底線 | 「Never cut」一句帶過 | 獨立成「不得省略」段並放最前面：保留錯誤處理、輸入驗證、測試與 `npm test`，衝突時以它為準 |
| 本 repo 約束 | 無 | 明寫 runtime 依賴為零、Node.js ≥ 20、`node --test` |
| 附屬內容 | 外掛 manifest、hooks、scripts、benchmarks、多平台安裝檔、audit／debt／gain 等子 skill | **全部不帶**；本目錄只有 `SKILL.md`、`README.md`，沒有任何可執行程式碼或安裝腳本 |

## 怎麼啟用

依本 repo 其他 skill 的方式載入：把 `ponytail/SKILL.md` 指給 agent（放進 agent 的 skills 目錄，或在派工提示詞裡引用此路徑）。
它是純文字規則，不會自己改檔、合併或推送；`AGENTS.md` 與 `process/WORKFLOW.md` 的流程規則不受影響。

## 怎麼觀察效果

用同類型任務比較「有載入」與「沒載入」，記在 issue #255：

1. **diff 大小**：`git diff --stat` 的新增行數、新增檔案數。
2. **沿用程度**：有沒有重寫 repo 已有的工具函式；有沒有新增不必要的抽象、設定或依賴。
3. **token 消耗**：整輪對話的 token 用量與回報長度。
4. **品質底線**：`npm test` 是否全綠、既有錯誤處理／驗證／測試有沒有被刪或弱化，agy 審查的 Blocker／Major 數。

只要「品質底線」那項變差，就視為這個 skill 不合格，應停用或修改規則，而不是放寬底線。
