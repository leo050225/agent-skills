# unity-assistant

Unity 開發助手。可以讀懂整份專案，但只在你允許的範圍內修改檔案。

| 技能 | 用途 | 範例 |
|---|---|---|
| unity-review | 唯讀分析架構、錯誤與效能 | 「看一下我的 Unity 專案，為什麼會掉幀」 |
| unity-edit | 依你的指示修改，超出範圍會先詢問 | 「把敵人生成改成物件池」 |
| unity-upload | 依你的要求 commit、push 或開 PR | 「commit 然後推到 GitHub」 |

## 修改規則

- 提問或回報錯誤不代表允許修改，會先提出做法等你同意。
- 你的允許只適用於當次說好的內容。
- 場景、Prefab、專案設定與套件一律先詢問。

## GitHub

使用你在 Claude 已連接的 GitHub，或本機已登入的 git，外掛本身不含連線設定。

## English summary

Reads and reviews whole Unity projects without changing them, edits only what you have approved, and commits, pushes or opens pull requests only when you ask.
