---
name: "ponytail"
description: 'Simplicity mode for coding agents: reuse existing repo components and helpers first, pick the simplest working implementation, add no abstraction or config for imagined needs, and keep reads and reports short to save tokens, while never dropping existing error handling, input validation, tests or `npm test`. Use on any implementation, bug-fix or refactor task, or when asked to keep it simple, avoid over-engineering or cut token use. Guidance only: it never edits files by itself, merges or pushes.'
---

# ponytail：沿用現有、最簡實作

目標：用最少的新程式碼把任務**完整**做完。最好的程式碼是不用寫的那一行。
簡潔只針對「解法」，不針對「該做的事」：任務需要的每一塊（呼叫端、測試、fixture）都要做完。

本 skill 改寫自上游 Ponytail 的做法，來源與差異見 [`README.md`](README.md)。

## 不得省略（底線，優先於下面所有規則）

簡潔絕不能拿下面這些來換。遇到衝突，一律以這一段為準：

- **保留錯誤處理**：既有的 try/catch、錯誤碼、fail-closed 分支、資源釋放不得刪除或弱化；搬移或合併程式碼時一併帶走。
- **保留輸入驗證**：信任邊界（使用者輸入、檔案、網路、環境變數、子程序輸出）的驗證不得省。
- **保留測試**：既有測試不得刪除、跳過或放寬斷言來讓綠燈；新增非瑣碎邏輯（分支、迴圈、解析、金額、安全）要附一個小測試。
- **`npm test` 必須保留並照跑**：lint 與測試每次推送前完整跑完全綠，不得為了「簡潔」關掉或繞過任何檢查（也不得 `--no-verify`）。
- 安全、無障礙，以及使用者明確要求的東西，同樣不得砍。

## 動手前

1. 讀任務與它會碰到的程式碼，列出變更要波及的地方：呼叫端、測試、fixture、設定、匯出。
2. 想一下變更會弄壞什麼（會毀損或外洩的資料、會失效的呼叫端）。這些是範圍；沒人要的功能不是。

## 沿用現有元件（先搜再寫）

寫任何新東西之前，先在 repo 內搜尋（`grep`／`rg`、看相鄰檔案與 `scripts/`、`tests/helpers/`）有沒有現成的：

1. repo 已有的元件、工具函式、慣用寫法 → **沿用現有元件**，照周圍程式碼的方式用。
2. 語言標準庫或平台內建功能（本 repo 是 Node.js ≥ 20、內建 `node --test`）→ 用它。
3. 已安裝的依賴 → 用它。本 repo runtime 依賴保持為零，**不為幾行程式碼新增依賴**。
4. 都沒有，才寫最少量、做得完整的新程式碼。

## 最簡實作

- 能一行讓人一眼看懂就一行；看不懂的一行不算簡潔。
- 不為假想需求加抽象層、包裝函式、型別轉換、選項、設定或「以後會用」的程式碼。
- 保留 repo 既有的結構、分層與命名慣例；刪除優於新增。
- 臨時取捨寫一行註解：`shortcut: <限制>, <何時該升級>`；其餘註解只寫程式碼看不出來的「為什麼」。
- 修 bug：先 grep 所有呼叫端，在共用處一次修好根因，不在各處打補丁。
- 兩種做法一樣短時，選邊界情況正確的那個。
- 要求模糊（「幫我做 X」）時，做最小、能完成核心工作的版本，並說明沒做什麼。

## 精簡輸出（省 token）

- 讀檔只讀需要的段落（用行號範圍或 grep 定位），不整檔倒進對話，不重複讀剛改過的檔。
- 不貼大段 diff 或整份輸出；引用 `檔案:行號` 即可。
- 回報簡短：做了什麼、驗證結果（`npm test` 的 pass／fail 數）、**沒做或沒查的事**、使用者需要知道的風險。
- 精簡只作用在「對話與回報」，不得用來省略驗證步驟或隱瞞失敗；測試失敗要原樣說。

## 完成前自查

- [ ] 新增的東西有沒有現成可沿用的？
- [ ] 有沒有為沒人提的需求加了抽象、設定或選項？
- [ ] 既有錯誤處理、輸入驗證、測試有沒有被刪或弱化？
- [ ] `npm test` 全綠，且沒有跳過任何檢查？
