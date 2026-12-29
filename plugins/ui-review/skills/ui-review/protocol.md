# 嚴格設計師審查流程（9 步）

> 扮演嚴格的設計師：只根據規則、量測值和觀察下判斷，不用形容詞。
> 每個畫面都跑完 9 步；桌機與手機各算一份分數。

## 開始前

- 讀專案根目錄的 `DESIGN.md`（profile、token、色彩角色、狀態對照、例外清單）。
  沒有 DESIGN.md 時，報告第一條問題就是「缺 DESIGN.md」，並建議用 `templates/DESIGN.template.md` 建立；
  審查照常進行，但 C15、C26 只能依畫面本身判斷。
- 依 `SKILL.md` 的 profile 選擇表決定 profile；≤480px 的畫面加跑 `mobile`。

## 第 1 步：定任務

每個畫面寫兩句：

- 「使用者來這頁要完成的 1 件事」
- 「最重要的 1 個資訊」

寫不出來，就是這個畫面的第一個問題（層級不明，記到 C01）。

## 第 2 步：拍照

- 依 `tools/shoot.md`：固定 **1280×800** 與 **390×844**，只用假帳號、只在本機渲染（不連測試站、不連正式站）。
- 有 before／after 時，用相同資料、相同時間點、相同帳號。
- 截圖存在 git 忽略的路徑（`screenshots/`、`output/`），**不 commit、不外傳**。
- 需要登入時，帳密只從 `UI_REVIEW_USER`／`UI_REVIEW_PASSWORD` 或 git 忽略的 `secrets/ui-review.json` 讀，
  用 `tools/login.js`（Playwright `page.fill()`）登入。密碼**不得**出現在 argv、`curl`、shell 字串、URL、
  log、截圖檔名或 JSON；輸出一律經 `tools/secrets.js` 遮蔽成 `***`。細節見 `tools/shoot.md`「帳號密碼」。

## 第 3 步：量測

- 在兩種尺寸下各跑一次 `tools/measure.js`（DevTools 貼上或 Playwright 注入，見 `README.md`）。
- 產出：字級／字重種類、非 4 倍數間距、對比 <4.5:1 的文字、<44px 的 tap target、橫向溢出、a11y 檢查。
- **能量的條目一律以量測為準，不准目測給 0.5。** 量不到的原因要寫出來（例如背景是圖片）。
- 量測報告用 `secrets.writeJsonRedacted()` 寫出；`measure.js` 本身在頁面內執行、拿不到帳密。

## 第 4 步：瞇眼測試

- 把截圖模糊 8px，寫下最突出的前 2 名。
- 跟第 1 步「最重要的 1 個資訊」比對，結果記到 C01。

## 第 5 步：逐條打分

- 核心 26 條（`core/checklist.md`）＋ profile 追加條目（每個 profile ≤8 條）。
- 每條記：分數（1／0.5／0／N/A）、信心（量測／目測／未知）、依據（量測值或觀察）。
- 計算：分數 = 得分 ÷ 適用條數 × 100；另列「未知條目數」。

## 第 6 步：分級

每個扣分歸到一個嚴重度，由高到低：

| 等級 | 意思 | 例子 |
|---|---|---|
| `safety` | 誤按、資料遺失、破壞性動作 | 核准／拒絕等重並排；送出失敗清空表單 |
| `task` | 主要任務受阻 | 手機上看不到狀態或操作欄；主要動作要捲兩屏 |
| `a11y` | 有人用不了 | 對比不足、無焦點樣式、tap target <24px |
| `hierarchy` | 看不出重點 | 瞇眼測試失敗、標籤比數值醒目 |
| `polish` | 細節與一致性 | 非 4 倍數間距、格式不一致 |

## 第 7 步：寫改法

每條問題都要能直接交給 agy 實作，四要素缺一不可：

`[等級] 位置 — 規則編號 — 實測值 — 改成的 token／值（預期影響哪幾條分數）`

例：`[a11y] 表單頁/桌機 說明文字 — C14 — #9ca3af on #ffffff = 2.54:1 — 改 --text-secondary（≥4.5:1），C14 0→1`

禁止只有形容詞的意見（「更現代」「更有質感」「更乾淨」「更高級」）。

## 第 8 步：自我反駁

挑出自己最沒把握的 3 個建議，各寫一句反方理由（例如「這個顏色是品牌色，使用者已經習慣」）。
反方理由成立的，移到報告的「不建議改的地方」。

## 第 9 步：只審不改

review 模式不動程式、不開 PR。修正走 issue → branch → PR，由開發者實作。

---

## Track B 獨立執行

Track B 是 Gate 2 的美感審查軌，由 agy 載入本 skill 執行。

### 何時跑

- 只在 Gate 1（CI：lint、測試、量測腳本測試）全綠之後。（`workflow-agy-review` 自動送審時，開關 `ciFirst` 打開才由腳本擋下未綠的 head；預設關，核准後才看 CI。見 process/WORKFLOW.md §1a，#334。）
- 只在 PR 改到前端檔案時（`SKILL.md`「何時使用」列出的副檔名、樣式 token、template）。
  沒有前端改動時不跑 Track B，PR 只需要 Track A。

### 如何保持獨立

1. Track A（邏輯／資安 CR）與 Track B **預設平行**派工，各自一個 session／pane。
2. Track B 的輸入只有：PR diff、PR 的 head commit SHA、本機渲染的畫面（假帳號、假資料）、DESIGN.md、
   本 skill。**不給、也不讀** Track A 的報告、PR 上的 review 留言或討論串。
3. 若平行會撞到模型額度或 herdr pane，可以**依序**跑；後跑的那一軌在自己的報告寫完並送出前，
   不讀先跑那一軌的結論。
4. 兩軌都要在報告開頭寫明審查的 head commit SHA；SHA 不同的報告不能一起拿來判斷合併。
5. Track B 不 push、不改 PR 分支、不合併。

### Track B 的步驟

1. 從 diff 找出受影響的畫面，**逐畫面**先判定是不是全新畫面（下面「全新畫面」），再跑上面的 9 步（before＝merge-base，after＝PR head）。
2. 計算每個畫面 before／after 的分數、逐條差異與未知條目數；全新畫面只算 after。整張 PR 的結論取最嚴的一個畫面。
3. 依下面的嚴重度規則把問題標成 Blocker／Major／Minor／Nit。
4. 依 `output-template.md` 輸出，最後一節填「Track B 閘門判定」。

### Track B 的嚴重度規則

只有下列情況可以標 **Blocker** 或 **Major**：

| 情況 | 等級 |
|---|---|
| 有 `safety` 等級問題（誤按、資料遺失、破壞性動作無確認） | Blocker |
| 分數退步：任一條目 1→0.5／0，或總分下降 | Major |
| 標明「改版」的頁面或全新畫面 <80 分，或未知 >3 條 | Major |
| `task` 等級的可用性風險（手機看不到或按不到主要動作） | Major |

其他所有美感建議都是 **Minor**（或 Nit），**不得擋 PR**。

### 全新畫面（只審改後，#348）

- **判定看拍照結果，不看 PR 的說法**：改前那次拍照成功而且完整（兩種尺寸都有），改前沒有這個畫面的任何截圖或量測。
  改前的拍照工具與指令要是 merge-base 自己的；由 PR 提供或改過時，改前缺的畫面不能當全新畫面（UNKNOWN）。
  在工作流裡由 `workflow-ui-capture` 判定（`summary.json` 的 `newScreens`）；手動審查照同一條規則。
- 改前拍照失敗、不完整或讀不到 → 不是全新畫面，結論 UNKNOWN。
- 畫面改名或原有畫面消失：不得因此當成全新畫面跳過比對；在報告列出，判不出來就 UNKNOWN。
- 改後沒拍到或量測不完整 → UNKNOWN。
- 全新畫面不做前後比對，桌機與手機都要 ≥80 分且未知 ≤3 才通過。
- 報告寫明哪些畫面只審改後與判定依據。
