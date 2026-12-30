# agent-skills

我使用的 Claude skills。

## 有哪些 skill

| Plugin | Skill | 負責什麼 | 怎麼叫它 |
|---|---|---|---|
| `ponytail` | `ponytail` | 寫程式時沿用現有元件、用最簡單的做法 | 「保持簡單」「不要過度設計」 |
| `code-review` | `code-review` | 審查 PR 或 diff 的邏輯、正確性與安全 | 「幫我審這個 PR」 |
| `ui-review` | `ui-review` | 審查網頁畫面並打分數，不改程式 | 「幫我審 UI」「這頁好看嗎」 |
| `issue-to-pr` | `issue-to-pr` | 從 issue 一路做到開 PR，不合併 | 「跑 issue-to-pr」「只做 #12」 |
| `unity-assistant` | `unity-review` | 分析 Unity 專案、找問題，不改檔案 | 「看我的 Unity 專案」「為什麼會掉幀」 |
| `unity-assistant` | `unity-edit` | 修改 Unity 專案 | 「修 Unity 的 bug」「照你說的改」 |
| `unity-assistant` | `unity-upload` | 把完成的 Unity 修改上傳到 GitHub | 「推這個 Unity 專案」 |
| `coursework` | `assignment-build` | 依要求製作作業、報告或專題 | 「幫我做這份作業」 |
| `coursework` | `assignment-check` | 繳交前對照要求檢查 | 「幫我檢查作業」 |
| `pstack` | 共 60 個 | 大型或需要嚴謹驗證的工程工作 | 輸入指令，見下方 |

## 怎麼使用

安裝：

```bash
claude plugin marketplace add leo050225/agent-skills
claude plugin install ponytail@leo-skills
```

其他 plugin 把 `ponytail` 換成表中的 Plugin 名稱。已經從 claude.ai 帳號同步的不用再裝。

裝好後直接用平常的話說出需求，Claude 會自動選對應的 skill；也可以輸入 `/plugin:skill` 指定，例如 `/unity-assistant:unity-review`。

### pstack

[pstack](https://github.com/cursor/plugins/tree/main/pstack) 是第三方 plugin，要自己輸入指令才會啟動。第一次先執行 `/pstack:setup-pstack` 選模型和用量。

| 指令 | 用途 |
|---|---|
| `/pstack:poteto-mode` | 主入口，自動選擇修 bug、新功能、重構等流程 |
| `/pstack:how` | 說明程式怎麼運作 |
| `/pstack:why` | 查當初為什麼這樣設計 |
| `/pstack:interrogate` | 用多個模型找出改動的問題 |
| `/pstack:arena` | 同一件事做多個版本，再合併優點 |
| `/pstack:tdd` | 先寫失敗的測試，再修 bug |
| `/pstack:poteto-help` | 不知道用哪個時問它 |

`poteto-mode` 會自主執行，部分流程會合併 PR，使用前先說清楚不能做的事。
