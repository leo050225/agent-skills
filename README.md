# agent-skills

使用的 skills 存儲。每個工作只由一個 skill 負責。

## 分工

| 工作 | 負責的 skill | 不負責 |
|---|---|---|
| 怎麼寫程式：沿用現有、最簡實作 | `ponytail` | 決定能改哪些檔案 |
| 審查畫面（Track B） | `ui-review` | 改程式、審邏輯 |
| 審查 PR 或 diff（Track A） | `code-review:code-review` | 美感、整個 Unity 專案的評估 |
| 從 issue 做到開 PR | `issue-to-pr` | 合併 |
| 分析 Unity 專案（唯讀） | `unity-review` | 修改檔案、審 PR |
| 修改 Unity 專案 | `unity-edit` | commit、push |
| 上傳已完成的 Unity 修改 | `unity-upload` | 實作 issue |
| 產出作業 | `assignment-build` | 只做檢查 |
| 繳交前檢查作業 | `assignment-check` | 未經要求就修改 |

### 與 pstack 重疊的部分

`pstack` 是第三方 plugin，內容不修改。它的 skill 除了 `setup-pstack` 都只能手動輸入指令啟動，所以平常由上表的 skill 負責，只有你輸入 `/pstack:<名稱>` 時才換它。

| 工作 | 預設負責 | pstack 的對應 | 什麼時候改用 pstack |
|---|---|---|---|
| 審查 PR 或 diff | `code-review:code-review` | `interrogate` | 想用多個 agent 實際跑出問題 |
| 從 issue 做到開 PR | `issue-to-pr` | `poteto-mode` 的 feature、bug fix、opening a PR、babysit | 不是從 issue 開始的大型工作 |
| 最簡實作 | `ponytail` | `principle-laziness-protocol`、`principle-subtract-before-you-add` | 不需要，由 `poteto-mode` 自己引用 |
| 看懂 Unity 專案 | `unity-review` | `how`、`why`、`teach` | 非 Unity 專案，或想查設計原因 |
| 修改 Unity 專案 | `unity-edit` | `poteto-mode` | 不建議，它不會逐項徵求同意 |

其餘像 `arena`、`swarm`、`tdd`、`blast-radius`、`recall`、`unslop`、`create-verification-skill` 沒有重疊，直接用 pstack 的。

注意：`poteto-mode` 對可復原的操作和對外動作（例如發團隊訊息、更新 ticket）預設不會先問，它的 shipping 與 autopilot-full 流程會合併 PR。

## 流程

```text
issue → issue-to-pr
          ├─ 實作：ponytail（Unity 專案另加 unity-edit 的程式風格）
          ├─ 審查：code-review:code-review
          ├─ 有前端改動：ui-review
          └─ 開 PR（不合併）

Unity：unity-review → 你同意要改的項目 → unity-edit → 你要求上傳 → unity-upload
作業：assignment-build → assignment-check
```

## 衝突時以誰為準

1. 你當下的指示。
2. 權限與範圍：`issue-to-pr`（該次選定的 issue）或 `unity-edit`。
3. 寫法：`ponytail`。其中 `npm test` 與 Node.js 的規則只用在 Node 專案，其他專案用自己的測試。
4. 審查：程式看 `code-review:code-review`，畫面看 `ui-review`，互不代替。
5. 手動啟動 pstack 時，該次流程照 pstack，但第 1、2 點仍然優先。

## 安裝

```bash
claude plugin marketplace add leo050225/agent-skills
claude plugin install ponytail@leo-skills
```

其他 plugin 把 `ponytail` 換成對應名稱即可，包含 `pstack`。已從 claude.ai 帳號同步的 plugin 不要再裝一次，否則會重複。

`settings/settings.example.json` 會讓 Claude 不再自動使用內建的 `code-review` 和 `simplify`，你仍可自己輸入指令。把內容併入 `~/.claude/settings.json` 即可。

## 來源

- `ponytail`、`ui-review`、`code-review` 的內容來自 `527lab/agent-skills`。`ponytail` 與 `ui-review` 保持原樣；`code-review` 只改了觸發說明與一個連結，審查規則未改。
- `code-review` 與 `ui-review` 文中的 `AGENTS.md`、`process/WORKFLOW.md`、`workflow-*` 腳本屬於 `527lab/agent-skills`，不在這裡。
- `pstack` 來自 [`cursor/plugins`](https://github.com/cursor/plugins/tree/main/pstack)（Lauren Tan，MIT）。這裡只放安裝來源，不複製檔案，安裝時直接抓上游。
- 其他第三方 plugin 不收錄，請從原處安裝：[Unity](https://github.com/unity-technologies/unity-agent-plugin)、[Superpowers](https://github.com/obra/superpowers)。Superpowers 的計畫、審查、測試與收尾流程和上面的分工重疊。
