---
name: "ui-review"
description: 'Strict-designer UI/UX review for any web frontend: admin apps, dashboards, public sites and mobile layouts. Use when asked to review, audit, score or critique a screen or screenshot ("這頁好看嗎", "幫我審 UI", "打分數", "跑 ui-review"), when a PR touches frontend files and needs the aesthetic review (Track B), or when comparing before/after screenshots of a redesign. Review only: it produces a scored report and never edits code.'
---

# ui-review：嚴格設計師審查

目標是讓任何專案的畫面都能穩定做到「客觀上不醜、一眼看懂」的 80 分，
而且分數要能比較 before／after。核心原則：**量測優先，不准目測灌水**。

## 何時使用

- 使用者要求審查、打分、評論某個畫面或截圖。
- PR 改到前端檔案（`*.html`、`*.css`、`*.scss`、`*.vue`、`*.jsx`、`*.tsx`、`*.svelte`、
  template、樣式 token），需要 Gate 2 的 **Track B**。
- 改版前後要比較分數，或要判斷改版頁能不能合併。

不適用：純後端、純文件、沒有畫面的 PR；也不負責實作修正（另開 issue／PR）。

## 檔案地圖

| 檔案 | 用途 | 何時讀 |
|---|---|---|
| `protocol.md` | 9 步審查流程、Track B 如何獨立執行 | 每次審查都要 |
| `core/checklist.md` | 26 條量測版清單（C01–C26），怎麼量、怎麼判、何時 N/A | 每次審查都要 |
| `core/principles.md` | 層級、間距、字級、顏色、對齊、留白、一致、密度、狀態、a11y | 需要解釋「為什麼」時 |
| `core/symptoms.md` | 症狀 → 專業用語 → 修法對照 | 描述問題、寫改法時 |
| `profiles/*.md` | 各類畫面的追加條目（每個 ≤8 條） | 依下表選 |
| `output-template.md` | 固定輸出格式與 Track B 合併閘門 | 寫報告時 |
| `tools/measure.js` | DOM 量測腳本（DevTools 或 Playwright 注入） | 第 3 步量測 |
| `tools/shoot.md` | 截圖規範（尺寸、假帳號、帳密規則、檔名） | 第 2 步拍照 |
| `tools/login.js`、`tools/secrets.js` | Playwright 填表登入、帳密讀取與輸出遮蔽 | 需要登入時 |
| `templates/DESIGN.template.md` | 專案 DESIGN.md 範本 | 專案沒有 DESIGN.md 時 |

## Profile 選擇

| 畫面特徵 | Profile | 和核心的主要差異 |
|---|---|---|
| 登入後每天反覆操作：查、改、審、填 | `app` | 克制用色、密度優先、states 齊全、破壞性動作確認、表格規則 |
| 一眼看懂、馬上行動的摘要頁 | `dashboard` | KPI 要有比較基準、只用長條／折線、「需注意」連到篩選後列表 |
| 對外給陌生人看：官網、活動頁、作品集、說明頁 | `site` | 允許品牌識別與大膽字體；反模板感；放寬 C02、C15 |
| 任何畫面在 ≤480px 寬 | 原 profile **＋ `mobile`** | tap target ≥44px、無橫向捲動、表格改卡片、主動作在第一屏 |
| 混合型（官網內含會員後台） | 依「這個畫面」判斷 | DESIGN.md 標註哪些路徑用哪個 profile |

總條目數 = 26 條核心 + profile 條目（mobile 疊加時再加 mobile 條目）。

## 優先順序

衝突時由上而下，上面的贏：

**`DESIGN.md` > profile > core > 審查者個人品味**

- 專案的品牌色、字型、token、例外清單只寫在該專案的 `DESIGN.md`，本 skill 不寫任何品牌值。
- DESIGN.md 明文允許的例外（例如「卡片沿用陰影」）不扣分，也不要建議為了換風格而改。
- 個人品味永遠排最後：沒有規則編號支撐的意見只能列為 Minor 建議。

## 審查流程摘要

完整步驟見 `protocol.md`。九步：定任務 → 拍照 → 量測 → 瞇眼測試 → 逐條打分 →
分級 → 寫改法 → 自我反駁 → 只審不改。

硬性規則：

1. **量得到的條目一律以 `measure.js` 量測值為準**，不准給「看不出」的 0.5。
2. 每條問題都要有四要素：**位置＋規則編號＋實測值＋改成哪個 token／值**。
   「更現代」「更有質感」「更乾淨」這類形容詞不合格。
3. 另列「未知條目數」；未知 >3 時分數不算過關。
4. 只用假帳號、只在本機渲染（不連測試站、不連正式站）；截圖不 commit、不外傳。
5. 帳密只從 `UI_REVIEW_USER`／`UI_REVIEW_PASSWORD` 或 git 忽略的 `secrets/ui-review.json` 讀，
   用 `tools/login.js` 登入；密碼不進 argv／shell／log／檔名／JSON（見 `tools/shoot.md`）。

## 兩道關卡（Two-gate review）

### Gate 1：腳本先行

- lint、測試、ui-review 量測腳本（`tools/measure.js` 的單元測試）都在 CI 跑。
- Claude（開發者）push 前也要在本機跑一次，全部綠燈才 push。
- **Gate 1 沒全綠之前，不准派 agy。** 腳本抓得到的問題不要浪費 agy 額度。（`workflow-agy-review` 自動送審時，開關 `ciFirst` 打開才由腳本擋下未綠的 head；預設關，核准後才看 CI。見 process/WORKFLOW.md §1a，#334。）

### Gate 2：兩條獨立的 agy 審查軌

CI 綠燈後才開始：

| Track | 誰 | 審什麼 | 何時跑 |
|---|---|---|---|
| **Track A** | agy | 邏輯、正確性、資安（既有 CR） | 每個 PR |
| **Track B** | agy + 本 skill | 美感與可用性，扮演嚴格設計師 | 只在 PR 改到前端檔案時 |

- 兩軌**預設平行**執行，且**不得讀對方的結論**（不看對方留言、報告或 review thread）。
- 若同時跑會撞到模型額度或 herdr pane，可以**依序**執行，但仍然各自獨立：
  後跑的那一軌在完成自己的報告前，不讀先跑那一軌的結論。
- Track B 的執行方式見 `protocol.md`「Track B 獨立執行」。

## Track B 的嚴重度規則

Track B **只有**下列情況可以標 Blocker 或 Major：

1. **分數退步**：任一條目從 1 掉到 0.5 或 0，或總分下降。
2. **改版頁／全新畫面不及格**：標明「改版」的頁面，或只審改後的全新畫面（見下），分數 <80 或未知條目 >3。
3. **安全／可用性風險**：誤按風險（例如核准與拒絕等重並排）、資料遺失、
   破壞性動作沒有確認、主要任務在手機上看不到或按不到。

其他所有美感建議一律是 **Minor**（或 Nit），**不得擋 PR**。

**逐畫面判定（#348）：** 改前拍照成功而且完整、改前沒有的畫面＝全新畫面，只審改後、用上面的及格標準；其他畫面照舊比前後，
整張 PR 取最嚴的結論。改前拍照失敗、不完整、讀不到，改名／消失判不出來，改後沒拍到或量測不全 → UNKNOWN。不採用 PR 自己的說法。

## 合併閘門

PR 可合併的條件（全部成立）：

- CI 綠燈（Gate 1）。
- Track A：0 Blocker / 0 Major。
- Track B（僅前端 PR）：0 Blocker / 0 Major，即
  不退步 ＋ 改版頁與全新畫面 ≥80 且未知 ≤3 ＋ 0 個 safety 問題。
- 合併時用 `--match-head-commit <sha>`，sha 必須是兩軌審查時的同一個 head commit。
- 沒有前端改動的 PR 只需要 Track A。

## 輸出

一律用 `output-template.md` 的固定格式：分數（桌機／手機）、未知條目數、與上次比、
任務一句話、瞇眼測試結果、依嚴重度排序的問題、26 條明細、不建議改的地方、
建議拆成的 issue、Track B 閘門判定。

## 不要做的事

- 不要改程式；review 和 fix 是不同的任務、不同的 PR。
- 不要發明產品沒有的功能、動作或資料（例如後端沒提供的數字）。
- 不要把三個現成設計 skill 並排套用；規則衝突時只看本 skill 的優先順序。
- 不要為了分數而改；每份報告列出「最優先的 3 個修正」。
