# ui-review

通用前端 UI/UX 審查 skill：讓 Claude Code 或 agy 扮演嚴格設計師，用 26 條量測版清單＋
profile（app／dashboard／site／mobile）為畫面打分，並作為 PR 的 Gate 2 Track B。

入口是 [`SKILL.md`](./SKILL.md)。本 skill 只審不改，不包含任何專案的品牌色或字型；
專案差異寫在各專案的 `DESIGN.md`（範本：[`templates/DESIGN.template.md`](./templates/DESIGN.template.md)）。

## 結構

```
ui-review/
├── SKILL.md                 觸發條件、profile 選擇、優先順序、兩道關卡、Track B 閘門
├── protocol.md              9 步審查流程＋Track B 獨立執行
├── output-template.md       固定輸出格式＋合併閘門
├── core/
│   ├── principles.md        原則 P1–P10
│   ├── checklist.md         核心 26 條（C01–C26）
│   └── symptoms.md          症狀 → 用語 → 修法（S01–S24）
├── profiles/                每個 ≤8 條追加條目
│   ├── app.md               APP-01…
│   ├── dashboard.md         DASH-01…
│   ├── site.md              SITE-01…
│   └── mobile.md            MOB-01…（疊加層）
├── tools/
│   ├── measure.js           DOM 量測腳本（零依賴）
│   ├── login.js             Playwright 填表登入（帳密只從環境變數／本機檔）
│   ├── secrets.js           帳密讀取與 stdout／stderr／JSON／檔名／錯誤遮蔽
│   └── shoot.md             截圖規範
└── templates/
    └── DESIGN.template.md
```

條目編號（C01–C26、APP-xx、DASH-xx、SITE-xx、MOB-xx、S01–S24、P1–P10）固定，不重排、不改號。

## 安裝

把 `ui-review/` 連結（不要複製，才會跟著 repo 更新）到各工具的 skills 目錄。以下假設本 repo 在 `C:\project\agent-skills`。

### Claude Code

全域（所有專案可用）：

```powershell
# Windows（目錄 junction，不需要系統管理員）
New-Item -ItemType Junction -Path "$env:USERPROFILE\.claude\skills\ui-review" -Target "C:\project\agent-skills\ui-review"
```

```bash
# macOS / Linux
ln -s ~/project/agent-skills/ui-review ~/.claude/skills/ui-review
```

只給單一專案：連結到該專案的 `.claude/skills/ui-review`。

### agy（Antigravity CLI）

agy 從 customization root 的 `skills/<name>/SKILL.md` 載入 skill：

- 單一專案：連結到專案的 `.agents/skills/ui-review`

  ```powershell
  New-Item -ItemType Junction -Path "<專案>\.agents\skills\ui-review" -Target "C:\project\agent-skills\ui-review"
  ```

- 全域：連結到 `~/.gemini/config/skills/ui-review`（agy 的機器層級設定根目錄）。
- 團隊共用：在專案的 `.agents/skills.json` 指向放 skill 的資料夾：

  ```json
  { "entries": [ { "path": "<相對於 repo 根目錄、放 ui-review 的資料夾>" } ] }
  ```

安裝後確認：在工具裡問「列出可用的 skills」，應看到 `ui-review`。

## 何時跑什麼

| 時機 | 跑什麼 | 誰 | 擋不擋 PR |
|---|---|---|---|
| 開發中、push 前 | **Gate 1**：`npm test`（含 lint、`measure.js` 單元測試、結構檢查） | Claude Code（本機） | 不綠不 push |
| PR 開啟／更新 | **Gate 1**：同上，在 CI（GitHub Actions） | CI | 不綠不派 agy |
| CI 綠燈後，每個 PR | **Gate 2 Track A**：邏輯、正確性、資安 CR | agy | 0 Blocker / 0 Major 才合併 |
| CI 綠燈後，PR 改到前端檔案 | **Gate 2 Track B**：本 skill，嚴格設計師審查 | agy（另一個 session） | 只有退步、改版頁或全新畫面 <80 或未知 >3、safety／task 問題可擋 |
| 想知道某頁幾分、改版前規劃 | 本 skill 的 review 模式（不屬於 PR 流程） | Claude Code 或 agy | 不適用 |

- Track A 與 Track B **預設平行**、**互不讀對方結論**；撞到額度或 herdr pane 時可依序跑，但仍各自獨立。
- 合併：CI 綠燈＋兩軌（無前端改動時只有 Track A）0 Blocker／0 Major＋`--match-head-commit <sha>`。

## measure.js 用法

DevTools：把 `tools/measure.js` 整份貼進 Console，然後：

```js
uiReviewMeasure.run({ log: true })   // 印出摘要並回傳完整報告
```

Playwright：

```js
await page.addScriptTag({ path: 'ui-review/tools/measure.js' });
const report = await page.evaluate(() => uiReviewMeasure.run());
// CSP 擋 addScriptTag 時：
// const src = fs.readFileSync('ui-review/tools/measure.js', 'utf8');
// const report = await page.evaluate(src + ';uiReviewMeasure.run()');
```

Node（單元測試或計算閘門）：

```js
const m = require('./ui-review/tools/measure.js');
m.contrastRatio('#6b7280', '#ffffff');         // 4.83…
m.evaluateGate({ before, after, redesigned: true, safetyIssues: 0 });
```

`report.suggested` 是依 checklist 規則推算的建議分數（C02、C06、C08、C14、C17、C18、C19、MOB-01、MOB-02），
審查者仍要確認；量測欄位對照見 `core/checklist.md` 各條的「量法」。

## 開發

```bash
npm test     # 結構限制（SKILL.md ≤150 行、26 條、profile ≤8 條）＋ measure.js 單元測試
```
