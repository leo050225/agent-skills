# 截圖規範（shoot）

> protocol 第 2 步。目的是讓 before／after 可以公平比較，而且不洩漏任何真實資料。

## 隱私與範圍（硬性規定）

- **只在本機渲染**，不連測試站、不對正式站截圖或量測。
- **只用假帳號與假資料**（例如「示範員工甲」「測試客戶 A」）。畫面上出現真實姓名、員工編號、
  email、電話、身分證號、薪資等真實個資時，**立即停止**並換成假資料，不要遮了再用。
- 截圖只存在 git 忽略的路徑：`screenshots/`、`output/`（本 repo 的 `.gitignore` 已排除，
  也排除 `*.png`）。**不 commit、不貼到公開 issue／PR、不上傳到外部服務。**
- PR 需要附圖時，貼在內部審查管道，並在 PR 說明寫「截圖已在內部管道提供」。

## 帳號密碼（硬性規定）

測試密碼就算是假帳號，也不得出現在指令列、log、截圖檔名、JSON 報告或 agent 窗格輸出。

- **只從環境變數或本機檔讀取**：`UI_REVIEW_USER`／`UI_REVIEW_PASSWORD`，或 git 忽略的
  `secrets/ui-review.json`（`{ "user": "…", "password": "…" }`，可用 `UI_REVIEW_CREDENTIALS_FILE` 改路徑）。
  不寫進 skill、腳本、DESIGN.md、issue 或 PR。
- **登入只用 `tools/login.js`**：它用 Playwright 的 `page.fill()` 填表。密碼**不得**放進
  argv、`curl`、shell 字串或 URL（不要用密碼參數、不要 `curl -u`、不要在 shell 展開這個環境變數）。
  要開子程序時用 `secrets.childEnv()` 透過環境變數傳，argv 用 `secrets.buildArgv()` 組（含密碼會直接拒絕）。
- **輸出一律過遮蔽**（`tools/secrets.js`）：
  - stdout／stderr：腳本開頭 `installStdioRedaction(creds.secrets)`。
  - JSON：用 `writeJsonRedacted()` 寫，不要直接 `JSON.stringify` 寫檔。
  - 截圖與報告檔名：用 `safeFilename()` 組。
  - 錯誤：`catch` 後用 `redactError()` 再印或再丟。
  - 遮蔽是**比對密碼值本身**（含 URL 編碼、JSON 跳脫），不是猜欄位名稱的 regex，
    所以表格（`|` 分隔）、URL 參數、錯誤訊息裡的密碼都會變成 `***`（檔名裡變成 `redacted`）。
- 登入期間**不開** Playwright trace、`DEBUG=pw:api`、錄影：它們會記下 `fill` 的值。
  要 trace 就在登入完成、存好 `storageState` 之後才開始。
- 量測前可先跑 `node ui-review/tools/login.js --dry-run`，確認輸出只看得到 `***`。

## 尺寸（固定，不可改）

| 代號 | Viewport | deviceScaleFactor | 用途 |
|---|---|---|---|
| `d` | **1280×800** | 1 | 桌機；核心 26 條＋profile |
| `m` | **390×844** | 3（量測用 1 亦可，數值以 CSS px 為準） | 手機；再加 `mobile` profile |

- 截「首屏」（viewport）一張，必要時另加「整頁」（fullPage）一張。分數以首屏＋整頁合併判斷，
  但 MOB-04「第一屏」只看首屏。
- 瀏覽器縮放 100%、系統字級預設、淺色主題（DESIGN.md 有深色主題時另外各拍一組）。

## before／after 一致性

- 相同帳號、相同資料、相同時間點（必要時凍結時鐘，例如 Playwright `page.clock`）。
- 相同語系（zh-TW）、相同時區（Asia/Taipei）。
- 等待網路靜止與字型載入完成再拍（`await page.waitForLoadState('networkidle')`、`document.fonts.ready`）。
- 動效關閉：`reducedMotion: 'reduce'`。

## 狀態截圖

能觸發時，每個資料區塊另外拍：`loading`、`empty`、`error`（例如 `?state=loading`、或用網路攔截回傳空陣列／500）。

## 檔名規則

```
<project>_<screen>_<d|m>_<before|after>[_<state>]_<YYYYMMDD>.png
```

- 全小寫、`-` 連接單字、`_` 分隔欄位，例如：`demo-hr_leave-request_m_after_empty_20261122.png`
- `screen` 用路由或畫面名稱，不放人名或任何個資。

## Playwright 範例

```js
// 本機渲染 + 假帳號；帳密只從環境變數／secrets/ui-review.json 讀；輸出到 git 忽略的 screenshots/、output/
const { chromium } = require('playwright');
const secrets = require('./ui-review/tools/secrets.js');
const { login } = require('./ui-review/tools/login.js');

const VIEWPORTS = { d: { width: 1280, height: 800 }, m: { width: 390, height: 844 } };

(async () => {
  const creds = secrets.loadCredentials();              // 不印、不放 argv
  const restore = secrets.installStdioRedaction(creds.secrets);
  const browser = await chromium.launch();
  try {
    for (const [code, viewport] of Object.entries(VIEWPORTS)) {
      const ctx = await browser.newContext({ viewport, locale: 'zh-TW', timezoneId: 'Asia/Taipei', reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await login(page, { url: process.env.UI_REVIEW_LOGIN_URL, credentials: creds }); // page.fill，不經 shell
      await page.goto(process.env.UI_REVIEW_URL);       // 本機渲染的網址，從環境變數取得
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      const name = `demo_home_${code}_after_20261122`;
      await page.screenshot({ path: secrets.safeFilename(`screenshots/${name}.png`, creds.secrets) });
      await page.addScriptTag({ path: 'ui-review/tools/measure.js' });
      const report = await page.evaluate(() => uiReviewMeasure.run());
      secrets.writeJsonRedacted(`output/${name}.json`, report, creds.secrets);
      await ctx.close();
    }
  } catch (err) {
    console.error(secrets.redactError(err, creds.secrets).message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    restore();
  }
})();
```

只要登入一次時，也可以先 `node ui-review/tools/login.js --state output/ui-review-state.json`
（網址用 `--url` 或 `UI_REVIEW_LOGIN_URL`），之後用 `browser.newContext({ storageState })` 重用登入狀態；
`storageState` 只存 cookie／localStorage，不存密碼，而且在 git 忽略的 `output/`。
