# 整合平台（liming-tjc.org）維護說明

給管理設定、改程式的人。一般使用方式見 [README.md](README.md)。
每一節標題後面標讀者：`[維護]` 管設定、不一定會寫程式的人；`[程式]` 改程式碼的人。

---

## 架構總覽 [維護]

| 部分 | 放在哪裡 | 做什麼 |
|---|---|---|
| 網頁 | GitHub Pages（repo `TJCLiMing/News`） | 外殼＋各畫面的 html、圖示、`photos-data.json` |
| 後端 | Google Apps Script（`程式碼.js`） | 讀雲端硬碟的海報、安排表、相簿；讀寫代禱事項、心得、點擊統計三份試算表 |
| 列印用 PDF | Cloudflare Worker `liming-reports-pdf`（原始碼在 `worker/reports-pdf/`） | 報告事項的選頁列印：把 OneDrive 上的簡報轉成 PDF、挑頁排版 |
| 相簿資料 | GitHub Actions「更新相簿資料」 | 每 3 小時把相簿清單存成 `photos-data.json` |
| 資料存放 | 雲端硬碟（海報、安排表、相簿三個資料夾）、Google 試算表（代禱事項、心得、點擊統計）、OneDrive（報告簡報） | 人在這裡放檔案、改資料，網站自動讀 |

**資料流程圖**：[`docs/data-flow.svg`](docs/data-flow.svg)，四欄：來源 → 處理 → 資料 → 畫面。
要找「畫面上這一塊從哪來、不對去哪改」，從右邊的畫面往左看；要知道「改一個東西會影響哪裡」，從左邊順著箭頭往右看。
說明書網站上的整合平台架構圖，正本在說明書 repo（`04.LimingProject/docs/platform-architecture.svg`），架構變了要通知那邊改圖。

### 改了哪裡、要怎麼上線

| 改了什麼 | 怎麼上線 | 多久生效 |
|---|---|---|
| 雲端硬碟裡的海報、安排表 | 不用動程式 | 最多 5 分鐘；首頁頁尾 ↻ 立刻 |
| 雲端硬碟裡的相簿照片 | 不用動程式 | 最近 24 小時有變動的馬上看得到；其他跟著每 3 小時的更新 |
| 代禱事項、心得、點擊統計試算表的內容 | 不用動程式 | 立刻 |
| GAS 的指令碼屬性 | 不用重新部署 | 海報、安排表要等下一次 `keepWarm`（最多 5 分鐘）；其他立刻 |
| 網頁（html、js、圖片） | 推上 GitHub | 30 秒～1 分鐘 |
| GAS 程式（`程式碼.js`） | 推上 GAS 並用 `lmf@tjcedu.org` 部署新版本，見「GAS 部署」 | 部署完立刻 |
| 列印 Worker（`worker/reports-pdf/`） | 另外 `npm run deploy`，**推 GitHub 不會上線**，見「列印 Worker 的程式」 | 部署完立刻 |

### 為什麼這樣接

- **入口集中在一個網站**：官方 LINE 下方只能放六個連結、發文數量也有限；用 LINE 貼文公告，發新貼文要一直更新網址，不發又要往回找。所以做一個網站把入口集中，LINE 選單只要連到這裡。
- **海報、安排表自動抓，不是人手動貼**：幹部以前要在官方 LINE 公告、存到雲端、再更新平台。現在只要把圖檔放進雲端資料夾，網站自己會讀。
- **各功能其實是不同網站，包在同一個外殼裡**：黎明寶庫、禱告記錄板、讚美詩是各自的專案（不同的 GitHub 網址），以前點一次開一個新頁面，手機瀏覽器分頁越開越多。所以做一個外殼（`index.html`），能嵌的網站都在框裡開，見「外殼與連結導向」。
- **後端有快取**：GAS 有冷啟動，每次都讀雲端硬碟會很慢，所以海報、安排表由排程每 5 分鐘先整理好，網頁來拿時直接給。
- **相簿先存成靜態檔**：照片很多，即時讀雲端硬碟要等很久；所以每 3 小時存成 `photos-data.json`，網頁先讀它，再補最近 24 小時的變動。

---

## 帳號與部署 [維護]

| 平台 | 帳號 | 能做什麼 |
|---|---|---|
| GitHub repo `TJCLiMing/News` | 擁有者 `TJCLiMing`；推送用 `TJC-KM`（有寫入權） | 網頁上線。commit 作者是 `TJCLiMing`（repo 的 `user.name`／`user.email`） |
| Google Apps Script（整合平台後端） | 擁有者 `lmf@tjcedu.org` | 推送、建立版本、**部署** |
| 同上 | 編輯者 `c3012312@gmail.com` | 只能推送，**不能部署** |
| Cloudflare | `c3012312@gmail.com`（「C3012312@gmail.com's Account」） | `liming-tjc.org` 的 DNS、列印 Worker、舊網域的流量統計 |
| Wix | 使用者管理 | 舊網域 `li-ming-tjc.org` 的 DNS |

> 🚨 **GAS 一定要用 `lmf@tjcedu.org` 部署。**
> 網頁應用程式設定成「以部署者的身分執行」（`appsscript.json` 的 `executeAs: USER_DEPLOYING`），讀海報、安排表、相簿資料夾，寫代禱事項試算表，用的都是部署者的權限。
> 換別的帳號部署，只要那個帳號沒有這些資料夾、試算表的權限，**整個網站會讀不到資料**。

這台電腦的 Git 憑證存了 `TJCLiMing` 和 `TJC-KM` 兩個帳號，沒指定的話每次推送都會跳出選帳號的視窗，自動推送會卡住。
已在這個 repo 指定推送帳號（`git config credential.https://github.com.username TJC-KM`）；這是本機的 `.git/config`，**不會跟著 git 同步，另一台電腦要再設一次**。推送帳號和 commit 作者是分開的。

### GAS 部署（🔧 需手動操作）

程式推上 GAS 之後（推送方式見「GAS 程式怎麼推」），用網頁編輯器部署，不用切換 clasp 帳號：

1. 打開 GAS 編輯器（網址見「⚠️ 含機敏值」）
2. 🔧 先確認右上角頭像是 `lmf@tjcedu.org`
3. 部署 → 管理部署作業 → 主要部署（ID 開頭 `AKfycbzWzh7m`）→ 鉛筆 → 版本選「新版本」→ 填說明 → 部署
4. 要更新首頁頁尾的「最後部署時間」：同一個編輯器，函式選 `setDeployTime` → 執行（不執行也不影響功能）
5. 驗證：`?mode=api` 回傳 `status: success` 而且有海報資料，代表新版本讀得到雲端硬碟

頁尾「最後部署時間」顯示 GAS 的 `DEPLOY_TIME` 和網頁在 GitHub Pages 發布時間比較晚的那個，所以只改網頁、推上 GitHub 也會更新。

### 網頁上線

推上 GitHub 後大約 30 秒～1 分鐘生效。確認方式：首頁頁尾「最後部署時間」變成剛才推送後的時間。
開過網站的人重新整理就會拿到新版的網頁；圖片要靠 `sw.js` 升版本才會換新（見「Service Worker 與版本號」）。

---

## 網址與入口 [維護]

網址 **https://liming-tjc.org**。`CNAME` 檔在 repo 裡，DNS 在 Cloudflare；`www.liming-tjc.org` 會轉到不帶 www 的網址。

> 🚨 **News repo 不能改名、`CNAME` 不能拿掉、GitHub Pages 不能關。**
> 有人把舊網址 `tjcliming.github.io/News/` 存在書籤或記事本裡，它是 GitHub 照 `CNAME` 自動轉到 `liming-tjc.org` 的，沒有到期日；repo 一改名或拿掉 `CNAME`，這些舊連結全部失效。

網站名稱「黎明教會整合平台」（2026-10-13 前叫「黎明教會活動快報」）；手機主畫面圖示名稱「黎明教會」。

> 🚨 `manifest.json` 的 `id` 維持 `liming-news`，不要改。改了已經加到主畫面的 App 會被當成另一個。

### 外面從哪裡連進來（改檔名、換網址前先看這裡）

| 來源 | 連到 |
|---|---|
| 官方 LINE 圖文選單 A | 禱告記錄板 `https://tjc-km.github.io/prayer-roster/` |
| 圖文選單 B | Google 雲端資料夾 |
| 圖文選單 C | 首頁 `https://liming-tjc.org/?openExternalBrowser=1`（強制用 Safari／Chrome 開） |
| 圖文選單 D | 中區網站 `central.tjc.org.tw` |
| 圖文選單 E | 月份安排表單頁 `https://liming-tjc.org/schedule.html` |
| 圖文選單 F | 活動相簿 `https://liming-tjc.org/photos.html` |
| 禱告記錄板「維護 ↗」 | 代禱事項維護頁 `https://liming-tjc.org/prayer` |
| 舊網址 | `tjcliming.github.io/News/…`（GitHub 自動轉址）、`li-ming-tjc.org/…`（轉址頁，見下方） |

圖文選單是使用者 2026-10-14 提供的設定，E、F 在 2026-10-21 確認已改成新網域；實際網址以 LINE Official Account Manager 後台為準。
所以 `photos.html`、`schedule.html`、`prayer.html`、`app.html`（舊連結轉址）都**不能改檔名或刪除**。

### 首頁連到其他自建系統（對方改檔名、換網址時，這裡要跟著改）

| 按鈕 | 連到 | 屬於哪個專案 | 在外殼裡怎麼開 |
|---|---|---|---|
| 查經團契 | `https://study.liming-tjc.org/` | 聚會紀錄系統（`01.Meeting`） | 每次開新分頁（會進到 Google Meet） |
| 黎明寶庫 | `https://tjc-km.github.io/LimingUploader/?openExternalBrowser=1` | 黎明寶庫（`06.LimingUploader`） | 框內 |
| 教會活動 | `https://tjc-km.github.io/LimingUploader/planner.html#home` | 黎明寶庫的活動規劃頁 | 框內 |
| 禱告記錄板 | `https://tjc-km.github.io/prayer-roster/` | 禱告記錄板（`03.Prayer\prayer-roster`） | 框內 |
| 客製化邀請卡 | `https://invite.liming-tjc.org/admin` | 邀請卡（`05.Invite`） | 共用的外部分頁 |
| 讚美詩 | `https://tjc-km.github.io/hymns/#/` | `hymns` repo | 框內 |
| 友站：聚會紀錄與錄音 | `https://tjc-km.github.io/liming-meeting/` | 聚會紀錄系統（`01.Meeting`） | 框內 |
| 友站：軟硬體說明 | `https://limingdocs.c3012312.workers.dev/#home` | 說明書（`04.LimingProject`） | 共用的外部分頁 |
| 友站：A4 圖片列印 | `https://tjc-km.github.io/LimingUploader/print.html` | 黎明寶庫 | 框內 |

- 功能區的網址寫在三處（首頁的手機圖示、電腦卡片，官網版的服務項目），友站寫在兩處（首頁、官網版），換網址要全部改
- **靜默失效**：對方改檔名、換網址不會有任何警告，點進去只會看到「找不到頁面」，要有人回報才知道
- 2026-11-12 整理，之後新增連到別的專案的按鈕時補一列

### 舊網域 `li-ming-tjc.org`（2026-10-13 起停用）

- DNS 還在 **Wix**，指向 GitHub Pages，由另一個 repo `TJCLiMing/li-ming-redirect` 接手：
  - `index.html`、`404.html` 都是轉址頁：顯示新網址、提醒更新書籤／主畫面／記事本／LINE，倒數 8 秒後跳轉，帶著原本的路徑、參數、`#`（`li-ming-tjc.org/reports.html` → `liming-tjc.org/reports.html`）
  - `sw.js`：清掉舊網域以前裝在手機上的離線快取並移除自己
  - 本機有一份在桌面 `C:\Users\c3012\Desktop\li-ming-redirect`（不是 git repo，使用者手動上傳到 GitHub）
  - 已裝 Cloudflare Web Analytics（2026-10-13），後台看 `li-ming-tjc.org` 就知道還有多少人從舊網址進來；擋廣告外掛會擋掉統計，數字只會偏少
  - 新網域 `liming-tjc.org` 在後台雖然寫「Automatic setup」，但流量直連 GitHub、不經過 Cloudflare，**實際上沒在統計**；要統計得在網頁加程式碼（使用者決定不加）
- 🚨 Wix 已關閉自動續約，**2027-07-09 到期**。到期後舊連結、舊 QR Code 全部失效，之前要把外面的連結都換掉；到期前看流量統計，人多就多續一年
- 外殼的可嵌入網域清單暫時保留舊網域，等外面的連結都換完再拿掉
- 換網域會讓使用者要動手的事（已寫進 README 常見問題）：舊網域加到主畫面的圖示要刪掉重加；首頁的樣子要重選一次；瀏覽器記住舊轉址的，清「快取圖片和檔案」

---

## 設定 [維護]

### GAS 的指令碼屬性

在 GAS 編輯器 → 專案設定 → 指令碼屬性。改完**不用重新部署**。值是 ID 的，一律不寫在說明檔，到指令碼屬性看。

| 屬性名稱 | 用途 | 沒設定／做錯會怎樣 |
|---|---|---|
| `POSTER_FOLDER_ID` | 活動海報的雲端硬碟資料夾。首頁海報和年度海報總覽共用（2026-11-17 起） | 沒設定：用程式裡的預設資料夾。填錯：首頁海報區、年度海報總覽都變空的，**靜默失效**（不會報錯） |
| `SCHEDULE_FOLDER_ID` | 月份安排表的雲端硬碟資料夾 | 沒設定：安排表顯示「目前暫無安排表」，**靜默失效** |
| `PHOTO_FOLDER_ID` | 相簿的上層資料夾，底下一個活動一個資料夾 | 沒設定：用程式裡的預設資料夾。填錯：相簿更新失敗，GitHub 寄信通知，相簿頁維持舊的清單 |
| `FEEDBACK_SHEET_ID` | 相簿心得的試算表 | 沒設定：心得看不到，按「送出心得」會失敗 |
| `PRAYER_SHEET_ID` | （選填）代禱事項試算表 | 沒設定：用程式裡預設的「02.代禱事項」 |
| `TRACK_SHEET_ID` | （選填）點擊統計試算表 | 沒設定：用程式裡預設的「各功能點擊次頻率」 |
| `DEPLOY_TIME` | 頁尾「最後部署時間」的 GAS 部分，執行 `setDeployTime` 更新 | 沒設定：頁尾只看網頁發布時間 |
| `QRCODE_FILE_ID`、`HELPER_QRCODE_FILE_ID` | 官方帳號、小幫手的 QR Code 圖檔 | 目前網頁沒用到：QR Code 圖檔直接放在 repo（`官方LineQR.png`、`小幫手QRCode.png`） |
| `CACHED_DATA`、`CACHED_AT` | 海報、安排表的快取和建立時間，程式自動寫入 | 🚨 不要手動改 |

### 寫在網頁、程式裡的設定

| 在哪裡 | 是什麼 | 改了怎麼上線 |
|---|---|---|
| `reports.html` 的 `EDIT_URL`、`VIEW_URL` | 報告簡報的 OneDrive 分享連結（「打開簡報」用 `VIEW_URL`，目前跟 `EDIT_URL` 一樣） | 推 GitHub，`sw.js` 升版本 |
| `worker/reports-pdf/src/index.js` 的 `EMBED_URL` | 報告簡報的 OneDrive 唯讀內嵌連結（列印用 PDF） | `npm run deploy` |
| `reports-select.html` 的 `PDF_WORKER` | 列印 Worker 的網址 | 推 GitHub |
| 各頁的 `GAS_URL`、`API_URL` | GAS 網頁應用程式的網址（主要部署） | 推 GitHub；部署 ID 不變就不用改 |
| `frame-nav.js`、`index.html` 的 `EMBEDDABLE_HOSTS` | 在外殼框裡開的網域，兩邊各一份 | 推 GitHub，見「外殼與連結導向」 |
| `frame-nav.js` 的 `NEW_TAB_HOSTS` | 每次開新分頁的網域（會進到 Google Meet 的） | 推 GitHub |
| 按鈕的 `data-new-until` | 「NEW」角標顯示到哪一天 | 推 GitHub，見「首頁的維護重點」 |

---

## 排程 [維護]

| 排程 | 在哪裡 | 頻率 | 做什麼 | 停了會怎樣 |
|---|---|---|---|---|
| `keepWarm` | GAS 觸發條件 | 每 5 分鐘 | 重掃海報、安排表資料夾，覆蓋快取 | **靜默失效**：網站一直顯示舊的海報、安排表而且不報錯，頁尾「資料更新於」停在某個舊時間 |
| 更新相簿資料 | GitHub Actions（`.github/workflows/update-photos.yml`） | 每 3 小時 | 呼叫 GAS `?mode=photos`，存成 `photos-data.json` | 相簿清單停在舊的，但最近 24 小時的變動還是補得上 |

- `keepWarm` 跑的是**最新推上去的程式**，不是部署的版本，推上 GAS 後立刻就會用新程式
- 檢查 `keepWarm`：GAS 編輯器左側「觸發條件」，看最近執行時間
- 更新相簿資料：先確認回來的是合格資料（`status` 為 `success`、`folders` 不是空的）才覆蓋；失敗重試 3 次，都失敗就保留舊檔、GitHub 寄信通知；相簿沒變就不 commit，但超過 30 天沒更新會強制更新一次，避免 GitHub 停用排程
- 🔧 手動執行：GitHub → Actions → 更新相簿資料 → Run workflow。相簿頁右上角的 ⚙「管理員更新」輸入密碼後也是打開這一頁（密碼寫在網頁原始碼裡，看得到原始碼的人都看得到；但真的要執行還是要登入 GitHub）

---

## 共用資料 [維護]

這幾份資料不只整合平台在用，改格式前先看誰還在讀。整體關係見說明書的「共用資料總表」頁。

### 試算表「02.代禱事項」

- 整合平台的代禱事項維護頁透過 GAS 讀寫，以 `lmf@tjcedu.org` 的身分寫入，**這個帳號一定要有試算表的編輯權**，不然按儲存會失敗
- 維護頁只動「近期代禱」「長期關懷代禱」「近期事工」三個分頁的 A、B 欄資料列，以及「規範說明」分頁「經文」那一列的 B、C 欄；試算表其他地方人工改的不會被蓋掉
- 近期代禱的 A 欄格式是「姓名稱謂（備註）」，維護頁拆成兩格編輯，存回去時用全形括號組回原本的格式
- 也在讀這份的：二樓電腦的聚會聖經投影程式（WorshipApp）、禱告記錄板、伯寬維護的關懷系統
- 🚨 **三個分頁的名稱不能改**：投影程式和禱告記錄板都照名稱讀，改了就讀不到
- 字數上限（近期代禱 15、長期關懷 5、近期事工 30）是為了投影排版，要改跟投影程式那邊一起討論
- 任何人都能改，不記錄是誰改的。改錯了用試算表「檔案 → 版本記錄」還原

### 心得試算表（指令碼屬性 `FEEDBACK_SHEET_ID`）

- 相簿的「💬 心得」讀寫第一個分頁，一則心得一列
- 聚會紀錄系統（`01.Meeting`）也透過整合平台的 GAS 讀寫同一份；整合平台的 GAS 網址或心得的格式改了，聚會紀錄系統也會受影響

### 試算表「各功能點擊次頻率」（2026-10-24 起）

- 「點擊紀錄」分頁每點一次一列（時間、月份、按鈕、頁面）；「每月統計」分頁用 `QUERY` 自動彙整成「按鈕 × 月份」
- 兩個分頁在第一次有人點擊時自動建立；也可以在 GAS 編輯器執行 `setupTrackSheet()` 先建好
- 🔧 **試算表時區要設成台北**（檔案 → 設定 → 時區 →（GMT+08:00）台北），不然「時間」欄會是美國時間；「月份」欄是程式用台灣時間算好的，不受影響
- 放在共用雲端硬碟，`lmf@tjcedu.org` 有權限；設成「知道連結的人都能檢視」，內容只有按鈕名稱和次數
- 統計的按鈕和名稱前綴：首頁、官網版、報告事項、選頁列印上的按鈕。`快捷：`（手機圖示、官網版）、`卡片：`（電腦版卡片）、`友站：`、`報告：`、`年度總覽`
  - 可愛版和官網版用同一個名稱，每月統計會合在一起；要分開看就篩「頁面」欄（home＝可愛版、official＝官網版、tech＝2026-12-01 拿掉的科技版）
  - 「頁面」欄認得哪些值寫在 `程式碼.js` 的 `TRACK_PAGES`。**靜默失效**：新的頁面沒加進去、或加了但 GAS 沒部署，點擊還是會記，但「頁面」會變成 other
  - 選頁列印有兩個：「報告：選頁列印」（進入）、「報告：選頁列印（送出）」（按列印），相減約略是進來沒印就離開的次數
  - 「報告：PDF 4張一頁」「報告：PDF 2張一頁」是 2026-11-09 拿掉的按鈕，舊資料保留

---

## 各畫面的維護重點 [維護]

### 整合平台首頁

- **海報檔名**開頭要是日期：`2026-05-03 活動名稱` 或 `20260503…`。首頁只顯示今天到三個月後的海報，照日期排；檔名沒有日期的不會出現
- **安排表檔名**要有年月：`2026-11 安排表名稱`。首頁和月份安排表單頁顯示這個月和下個月的
- 海報、安排表可以透過 LINE 小幫手或黎明寶庫上傳到資料夾
- **海報有三層快取**，所以新增後最多約 5 分鐘才出現：
  - 手機瀏覽器存上次的資料，開頁先顯示，背景抓新的
  - GAS 的 `?mode=api` 一律回快取，不碰雲端硬碟
  - `keepWarm` 每 5 分鐘重掃、覆蓋快取
- 頁尾 ↻ 呼叫 `?mode=refresh` 立刻重掃。這是公開的，**60 秒內最多重掃一次**，避免被連按用完配額；重掃失敗時保留原本的快取，不會變成錯誤畫面
- 頁尾「資料更新於」是快取建立的時間，不是今天就顯示日期，舊資料一眼看得出來
- **功能區有三份要一起改**：首頁的手機圖示、首頁的電腦卡片、官網版的服務項目。連「NEW」角標、統計名稱都要一致。2026-10-24 加查經團契時只加了手機那份，電腦版就缺了卡片
- **「NEW」角標**：按鈕加 `data-new-until="YYYY-MM-DD"`（台灣日期，當天結束前顯示），到期自動消失。**新功能掛兩個月**（使用者決定），可愛版的手機圖示、電腦卡片和官網版三處都要加。目前：
  - 客製化邀請卡（2026-09-28 上線）→ 2026-11-28
  - 報告事項（2026-10-20 上線）→ 2026-12-20
  - 查經團契（2026-10-24 上線）→ 2026-12-24
  - 教會活動（2026-11-12 上線）→ 2027-01-12
- 新按鈕要加 `data-track="前綴：名稱"` 才會被點擊統計算到
- **首頁有兩種樣子**：可愛版 `home.html`（預設）和官網版 `index-official.html`，選哪一個存在手機的 `uiStyle`（`cute`／`official`）。官網版 2026-12-01 取代科技版
  - 為什麼：使用者原話「單純因為長輩希望有官網，以後慢慢可能會有內容」。科技版從 2026-10-23 有統計到 11-30，點擊數是 0（可愛版 1,225 次）
  - 為什麼留切換鈕：使用者選的。首頁右下角是「官」（換成官網版；本來寫「官網」，使用者要一個字就好），官網版右下角是「回」
  - 要從官網版回得來：在外殼的框裡載入 `home.html`，一律當成「要看可愛版」（把 `uiStyle` 改成 `cute`），只有單獨打開 `home.html` 才會轉去官網版。原因見「踩過的坑」
  - 還沒有內容的先不放：週二、三、五、六聚會的時間、交通、教會簡介。有了再加進 `index-official.html`
  - 地址、電話寫在 `index-official.html` 的「聯絡我們」，照 2026-11-15 福音茶會海報（使用者確認可以用）；改了推 GitHub 就好
  - 沒有近期海報時，「最新活動」會改放「看教會活動行事曆」按鈕

### 活動相簿

- 相簿清單只讀每個活動資料夾的**第一層**照片和影片，子資料夾裡的不會出現
- 沒有照片的相簿也會顯示，下面多一行「📭 這個資料夾沒有照片或影片」：新建的活動相簿還沒照片時，正需要把上傳連結傳出去。清單裡的空相簿除了新活動，還有「2023年」「2022年」這類年份資料夾
- **🔗 上傳連結**複製「📷 相簿名稱」＋換行＋黎明寶庫的相簿短網址 `https://share.liming-tjc.org/s/<資料夾ID>`（2026-11-15 起）
  - 網址只放資料夾 ID，名稱由黎明寶庫的 Worker（`LimingUploader` 的 `worker.js`，`sharePage()`）查，並產生 LINE 預覽卡片（相簿名稱＋第一張照片）；打開後轉到寶庫的圖庫頁，可以看、可以上傳
  - 剪貼簿被擋時（LINE 內建瀏覽器常見）改成跳出視窗，只放網址
  - 以前複製的是 `gallery.html?folderId=…&name=…` 長網址，名稱變成一長串 `%E5…`，LINE 預覽只有固定的「黎明寶庫」
  - 2026-11-15 試過按下去先開「複製連結／前往上傳／取消」小窗，使用者看過後決定只要複製，同一天拿掉
- **🔗 分享相簿**複製本頁網址 `photos.html#資料夾ID`（使用者決定保留）。它沒有自己的 LINE 預覽卡片，剪貼簿被擋時也沒有退路
- 同名的相簿會出現兩本（例：資料夾被建了兩次），到雲端硬碟刪掉或改名其中一本

### 年度海報總覽

- 讀的是同一個海報資料夾（`POSTER_FOLDER_ID`），每次打開都即時讀雲端硬碟，不經 GAS 的快取；手機會先顯示上次的資料
- 2026-11-17 以前這頁自己寫了一份海報資料夾 ID，跟 GAS 設定是兩份；現在只認 GAS 的設定

### 報告事項

- 簡報**只有一份**：OneDrive 上的「2026代禱及事項宣佈.pptx」，網站不存副本，打開的永遠是最新版
- 「打開簡報」用的是**可以編輯**的分享連結（知道連結的人都能編輯，不用登入）。各裝置打開的樣子（2026-10-21 實測）：

  | 裝置 | 結果 |
  |---|---|
  | 手機（含 LINE 內建瀏覽器） | 只能看，投影片上下排開。點 ✏️ 會要求改用 PowerPoint App；切「桌面版網站」才能在瀏覽器編輯 |
  | iPad（Safari 預設自稱 Mac） | 完整的 PowerPoint 網頁版，一打開就是編輯模式 |
  | Android 平板、電腦 | 同上 |

  微軟照瀏覽器回報的裝置決定給哪種畫面，手機不能在瀏覽器編輯是微軟的規定。
- 不另外放編輯按鈕：大部分人用手機，手機本來就不能編輯；平板、電腦打開就是編輯模式。所以畫面上寫「📱 手機僅供瀏覽、列印／✏️ 編輯請用平板或電腦」
- 簡報內容由每週的值日負責人修改；畫面上「請於Line通知負責人」的負責人，就是當週的值日負責人

#### 🔧 換簡報檔

原則上不換檔案，明年也用同一個檔。只改檔名的話連結不會斷（改完打開一次確認）。真的換了檔案，兩個地方都要改：

1. OneDrive「共用」→ 複製連結 → 貼到 `reports.html` 的 `EDIT_URL`（另外有「可以檢視」連結的話也換 `VIEW_URL`）
2. OneDrive 網頁版對新檔案選「內嵌」→ 產生 → 複製 iframe 程式碼裡的 `src`，貼到 `worker/reports-pdf/src/index.js` 的 `EMBED_URL`，再 `npm run deploy`
3. `sw.js` 版本加一，推上 GitHub

> 內嵌連結**一定要用 OneDrive 的「內嵌」功能產生**。試過不能用的做法：
> - 分享連結的頁面本身禁止被嵌入
> - 用分享連結自己組 `action=embedview` → 出現「請登入以檢視此檔案」
> - Office Online viewer（`view.officeapps.live.com`）→ 找不到檔案

分辨兩個連結是不是同一個檔：看 `1drv.ms/p/c/<帳號代碼>/` 後面那一串，`IQC` 開頭是分享連結、`IQS` 開頭是內嵌連結，緊接著的那一段相同就是同一個檔。網址最後的 `?e=` 每次複製都會變，不影響。

### 選頁列印

- 報告事項唯一的列印入口（手機內建的列印不能挑頁，也不能多張排一頁）。2026-11-09 手機實測可用後，拿掉原本整份直接印的「4 張一頁」「2 張一頁」兩顆按鈕
- 按下去才請列印 Worker 產生 PDF，一定是 OneDrive 上的最新版，約 15～30 秒；產生的 PDF 暫存 15 分鐘，勾好頁數按列印時用同一份暫存排版（約 1 秒），印出來就是剛才看到的內容
- 暫存過期或找不到時，會重新產生最新版再挑頁，要再等 15～30 秒；這期間簡報若被增刪投影片，頁碼可能跟剛才的縮圖對不上
- **額度**：Cloudflare 免費方案，雲端瀏覽器每天 10 分鐘（每次約 12 秒，大約 45 次），而且**每 20 秒才能開一個新的瀏覽器**；同時太多人按，Worker 會自動等一下再試
- **微軟改了播放器的畫面就會壞**：使用者會看到「PDF 暫時產生不出來」的中文說明頁，上面有微軟播放器的連結，可以改用播放器右下 ▤ 的「列印為 PDF」（一樣是最新版，一張一頁）

### 代禱事項維護頁

- 網址 `https://liming-tjc.org/prayer.html`；`prayer.html?demo=1` 是假資料試玩版，不會寫進試算表
- **不用登入，任何人都能改，也不記錄是誰改的**（使用者決定）
- 兩人同時改：儲存時比對讀取當下的版本，被別人改過就拒絕儲存，請使用者重新載入，不會互相覆蓋
- 備註的快選有：住院、開刀、身體欠安、心靈欠安
- **列印版 `?print=1`**：只顯示列印版面和「列印／關閉」，讀完資料自動跳出列印，印的是已經儲存的內容。報告事項頁的「🖨️ 列印」就是開新分頁到這裡。要開獨立分頁，是因為在平台外殼的框裡列印，iPhone 可能把整個平台畫面印出來
- 編輯畫面下方的「列印代禱事項（含備註說明）」印的是畫面上目前的內容（含還沒儲存的）。在外殼的框裡按時，iPhone 會不會把整個平台印出來，**還沒實機確認**
- **可以嵌進其他網頁**（例：關懷系統之後可能改用）：

  ```html
  <iframe src="https://liming-tjc.org/prayer.html" style="width:100%;height:720px;border:0"></iframe>
  ```

  - 被其他網站嵌入時自動隱藏綠色標題列；被自家外殼包住時照樣顯示。`?header=1` 強制顯示、`?header=0` 強制隱藏
  - **請給固定高度**（建議 600～800px），讓頁面在框裡自己捲動。底部的「儲存」列和編輯彈窗貼齊框的可視範圍，iframe 撐成跟內容一樣高的話，這兩個會跑到畫面外看不到

---

## 已知限制 [維護]

- **沒有管理後台**：要增修首頁的項目，只能改程式（申請 GitHub 的修改權限，自己改或用 AI 改）
- **報告簡報的連結可以編輯**：在電腦或 iPad 上有人誤改，會直接存進正式簡報。要避免的話，在 OneDrive「共用」另外產生「可以檢視」的連結，填進 `VIEW_URL`
- **列印用 PDF 是模仿人去按微軟的播放器**：微軟改畫面就會壞，壞的時候有中文說明頁和替代做法
- **列印用 PDF 有免費額度**：每天大約 45 次，每 20 秒才能開一個新的瀏覽器
- **代禱事項任何人都能改**，維護頁查不到是誰、什麼時候改的，只能用試算表的版本記錄還原
- **新建的相簿第一次打開要等幾秒鐘**：還沒進每 3 小時的快照，要即時讀雲端硬碟
- **「🔗 分享相簿」沒有 LINE 預覽卡片**，剪貼簿被擋時也沒有退路
- **舊網域 2027-07-09 到期**，到期後舊連結、舊 QR Code 全部失效
- 相簿的「管理員更新」密碼寫在網頁原始碼裡（只是打開 GitHub Actions 頁面，真的要執行還是要登入 GitHub，風險不大）

---

## 維護用的排錯 [維護]

| 症狀 | 原因 | 怎麼處理 |
|---|---|---|
| 首頁海報、安排表一直是舊的，頁尾「資料更新於」停在很久以前 | `keepWarm` 觸發器停了或被刪了 | GAS 編輯器「觸發條件」看 `keepWarm` 最近執行時間；不見了就執行 `installKeepWarmTrigger` 重建 |
| 報告事項「打開簡報」出現「Sorry, you cannot access this document」，選頁列印也失敗 | 簡報被換成另一個檔案（刪掉重傳、另存新檔、用「上傳／取代」都會被 OneDrive 當成新檔） | 照「🔧 換簡報檔」兩個連結都換 |
| 選頁列印出現「PDF 暫時產生不出來」 | 微軟改了播放器畫面，或額度用完 | 用 `/pdf?n=4&debug=1` 看卡在哪一步；先請使用者改用播放器的「列印為 PDF」 |
| 活動相簿「❌ 資料尚未產生」 | `photos-data.json` 壞了 | 先看 `photos-data.json` 是不是變成 HTML（GAS 偶爾回 Google 的錯誤頁），再手動執行「更新相簿資料」 |
| GAS 部署後整個網站空掉 | 用了沒有資料夾權限的帳號部署 | 用 `lmf@tjcedu.org` 重新部署 |
| 代禱事項按儲存失敗 | `lmf@tjcedu.org` 沒有試算表的編輯權，或分頁名稱被改了 | 檢查試算表的共用設定和三個分頁名稱 |
| 首頁某個按鈕點進去「找不到頁面」 | 對方專案改了檔名或網址 | 照「首頁連到其他自建系統」那張表改三處 |

---

## 踩過的坑 [維護]

- **報告簡報被換成新檔兩次**：2026-11-15 同名的「2026代禱及事項宣佈.pptx」檔案編號變了，歷史紀錄也不見；那幾天微軟剛好大當機，但當機本身不會換檔案編號，原因查不出來。2026-11-20 又發生一次，兩次隔 5 天，很可能是有人在電腦上改完用「上傳／取代」的方式更新。兩次都要同時換分享連結和內嵌連結、重新部署 Worker 才恢復。**改簡報請在原檔上改，不要刪掉重傳**
- **開會中的 Google Meet 被換掉**（2026-11-11）：外部網站原本全部共用一個分頁。在電腦上點查經團契 → 頁面裡的「加入 Google Meet」在同一個分頁開 → 回平台再點一次查經團契，分頁裡的 Meet 被換成查經頁，等於離開會議。所以會進到 Meet 的按鈕（Google Meet、禱告團契、查經團契）改成每次開新分頁；代價是同一個按鈕點兩次會多一個分頁
- **報告簡報兩份不一致**（2026-10）：一開始嵌的是 Google 雲端那份，它靠一台同時跑 OneDrive 和 Google 雲端硬碟的電腦同步，那台電腦不會一直開著，常跟 OneDrive 那份不一致。決定「永遠是最新版比較重要」，只用 OneDrive 那份
- **報告事項內嵌播放器太慢**（2026-10）：每次要等 10～20 秒（時間花在微軟那邊），一次只能看一張，所以改成入口頁
- **相簿資料存進錯誤頁**：GAS 偶爾回 Google 的錯誤頁（HTML），舊版的排程沒檢查就存進去，相簿頁顯示「資料尚未產生」。現在先確認是合格資料才覆蓋
- **空相簿看不到按鈕**（2026-11-14 以前）：沒有照片的相簿把整排名稱和按鈕都藏起來，最需要「上傳連結」的時候反而看不到
- **功能區只改了一份**（2026-10-24）：加查經團契時只加了手機的圖示，電腦版缺卡片、NEW 角標也只有手機看得到
- **外殼新、連結導向的程式舊**：使用者手機快取了舊的 `frame-nav.js`，外部網站一重新整理就跳回首頁。之後改 `frame-nav.js` 都要一起改引用的版本號
- **切到官網版以後切不回來**（2026-12-01，上線當天使用者回報）：手機上開著沒關的舊外殼不認得 `index-official.html`，會顯示 🏠；按了載入 `home.html`，它又照 `uiStyle` 轉回官網版，繞圈出不來，手機的返回鍵也一樣。新外殼沒有 🏠，當時唯一的出口「換回可愛版」在頁面最下面。改成 `home.html` 在框裡不轉址、官網版加右下角的「回」。**加新的首頁樣子時，要連「舊外殼＋新頁面」一起測**
- 程式相關的坑見下面 `[程式]` 各節

---

## 檔案結構 [程式]

```
liming-tjc.org/        → index.html（外殼，全螢幕 iframe）
      └── iframe        → home.html（首頁內容）
```

| 檔案 | 角色 | 什麼時候要動 |
|---|---|---|
| `home.html` | 首頁內容 | 改功能區、好友連結、海報區**改這個，不是 `index.html`**。功能區手機（寬度 ≤ 768px，`.mobile-shortcuts` 的 `.ms-item`）、電腦（> 768px，`.action-grid` 的 `.work-card`）各一份，用 `@media (max-width: 768px)` 切換 |
| `index.html` | 外殼 | 只在調整回首頁鈕、hash 路由時動 |
| `index-official.html` | 官網版首頁 | 跟 `home.html` 同步。可以直接分享這個網址，有自己的 LINE 預覽（og 標籤寫在檔案裡） |
| `index-tech.html` | 以前的科技版，現在只剩轉址 | 不要刪，有人可能存了這個網址 |
| `schedule.html` | 月份安排表單頁 | 圖文選單 E 直接連，不能改檔名 |
| `photos.html` | 活動相簿 | 圖文選單 F 直接連，不能改檔名 |
| `posters.html` | 年度海報總覽 | |
| `reports.html` | 報告事項 | |
| `reports-select.html` | 選頁列印 | |
| `prayer.html` | 代禱事項維護頁 | 報告事項、禱告記錄板連到它，不能改檔名 |
| `app.html` | 舊網址 `/app.html` 轉址 | 不要刪 |
| `frame-nav.js` | 外殼框裡的連結導向 | 見「外殼與連結導向」 |
| `track.js` | 按鈕點擊統計 | 見「點擊統計的程式」 |
| `sw.js` | 離線快取 | 見「Service Worker 與版本號」 |
| `manifest.json` | 加到主畫面的設定 | `id` 不能改 |
| `程式碼.js` | GAS 後端 | 見「GAS 程式怎麼推」 |
| `photos-data.json` | 相簿快照，由 GitHub Actions 產生 | 不要手改 |
| `worker/reports-pdf/` | 列印 Worker 原始碼（不是網頁） | 見「列印 Worker 的程式」；`node_modules` 不進 git |
| `docs/data-flow.py`、`docs/data-flow.svg` | 資料流程圖 | 見「資料流程圖」 |

---

## 外殼與連結導向 [程式]

外殼 `index.html` 用一個全螢幕 iframe 包住首頁。框裡的頁面載入 `frame-nav.js`，點連結時決定在哪裡開：

- 網域在 `EMBEDDABLE_HOSTS`（`liming-tjc.org`、`tjc-km.github.io`，以及暫時保留的舊網域）→ 框內開。**完全比對網域**，`study.`、`invite.` 這些子網域都不算
- 網域在 `NEW_TAB_HOSTS`（`meet.google.com`、`study.liming-tjc.org`）→ 每次開新分頁（2026-11-12 使用者決定，原因見「踩過的坑」）
- 其他（Google Meet 以外的 Google 服務、LINE、Canva、OneDrive、列印 Worker 的 `*.workers.dev`…）→ 共用同一個 `liming-ext` 分頁。這些網站多半禁止被嵌入，共用一個分頁讓分頁數最多 2 個（外加開會用的 Meet 分頁），以前會開到 8 個以上
- 查經團契 `study.liming-tjc.org` 雖然是自家子網域，但**刻意不加進白名單**：頁面裡有加入 Google Meet 的連結，Meet 禁止被嵌入，放在框裡會開不起來
- `frame-nav.js` 和 `index.html` **各有一份 `EMBEDDABLE_HOSTS`**，新增可嵌入網域時兩邊都要改。`share.liming-tjc.org`（相簿短網址）沒加：平台裡沒有地方會打開它
- 外殼有**防疊套**：被自己的 iframe 載入時會 `location.replace('home.html')`，任何頁面連到 `index.html` 都不會變成外殼裡再包一層外殼

**重新整理與位置記憶**：網址列一直停在 `liming-tjc.org/`，所以外殼自己記住框裡目前在哪一頁。

- 記在 `sessionStorage` 的 `shellFrameUrl`：同一個分頁重新整理會回到原本那頁；關掉分頁或 App 重開就從首頁開始
- 自家頁面精確回到原本位置（包括相簿的 `#相簿ID`）；跨網域的網站瀏覽器不讓外殼讀位置，只能回到當初點進去的入口網址，由 `frame-nav.js` 點擊時用 `postMessage` 通知外殼
- 右下角 ↻（離開首頁才出現，疊在 🏠 上方）只重新整理框裡：同網域原地重載，跨網域重新載入入口網址
- 深層連結：`liming-tjc.org/#schedule` → `home.html#schedule`（月份安排表）、`liming-tjc.org/#photos` → `photos.html`。套用後會清掉外殼網址的 hash，之後重新整理才不會一直被拉回去

> ⚠️ **寫自家頁面的兩個坑**（都踩過）
> - **自家連結在外殼裡一律在框內開**：`frame-nav.js` 點擊時會把 `target` 改成 `_self`，寫 `target="_blank"` 沒用。真的要開新分頁（例如列印頁），要自己 `e.preventDefault()` 再 `window.open(href, '_blank')`，見 `reports.html` 代禱事項的「列印」
> - **`tel:` 電話連結會被當成外部網站**：`frame-nav.js` 會把 `target` 改成 `liming-ext`，變成開一個空白分頁。頁面要自己改回 `_self`，見 `index-official.html`
> - **在外殼裡 `window.self !== window.top` 也會成立**：用它判斷「被別人嵌入」時要排除同網域的外殼（`try { window.top.location.origin === location.origin } catch {}`，跨網域會丟錯），見 `prayer.html` 的標題列

---

## Service Worker 與版本號 [程式]

**改完靜態檔案要把 `sw.js` 的 `VERSION` 加一**（`v2` → `v3`），舊快取才會清掉。

| 資源 | 策略 |
|---|---|
| HTML／JSON／JS | 網路優先（不會卡舊版） |
| 圖片 | 快取優先，**所以改了要升版本** |
| 跨網域（GAS、Google Fonts、tjc-km、OneDrive、Worker） | 完全不攔截 |

改 `frame-nav.js` 時，同時把頁面引用的 `frame-nav.js?v=N` 加一（`home.html`、`index-official.html`、`photos.html`、`posters.html`、`reports.html`、`reports-select.html`、`schedule.html` 共 7 處）。還在用舊版 Service Worker 的手機會先拿快取裡的舊 JS，換網址才能讓他們第一次打開就拿到新版。

## 加到主畫面的圖示 [程式]

| 檔案 | 尺寸 | 用途 |
|---|---|---|
| `icon-192.png`、`icon-512.png` | 192、512 | 一般圖示 |
| `icon-maskable-192.png`、`icon-maskable-512.png` | 192、512 | Android 自適應（有留安全邊距） |
| `apple-touch-icon.png` | 180 | iOS 主畫面 |

圖示實際尺寸必須跟 `manifest.json` 宣告的一致，不然 Android 不會跳出安裝提示。

---

## GAS 程式怎麼推 [程式]

> 🚨 **不要在 `News` 目錄直接 `clasp push`**
> GAS 專案裡有 5 個檔：`程式碼.js`、`appsscript.json`，以及改版前的 `index.html`、`photos.html`、`schedule.html`。
> 這三個舊 HTML **還在用**：`doGet()` 沒帶 `mode` 時回傳 GAS 的 `index.html`，舊的 GAS 網址和書籤靠它。
> `News` 裡同名的 HTML 是 GitHub Pages 版本，內容完全不同，所以 `.claspignore` 把它們排除；但 `clasp push` 會把遠端換成本機的檔案集合，從 `News` 推就會**刪掉那三個舊 HTML**。
> 另外 `News` 的 `appsscript.json` 是 CRLF、遠端是 LF，clasp 會誤判 manifest 有改動，非互動環境下直接 `Skipping push`。

**正確做法：從遠端副本推**（編輯者 `c3012312@gmail.com` 就能推，不用切帳號）

```bash
# 1. 把遠端完整拉到暫存資料夾（不要在 News 裡做）；專案 ID 見「⚠️ 含機敏值」
mkdir C:\temp\gas-push && cd C:\temp\gas-push
clasp clone <GAS 專案 ID>

# 2. 只換掉程式碼（轉成 LF，跟遠端一致）
tr -d '\r' < C:/Users/c3012/GoogleAppsScript/News/程式碼.js > 程式碼.js

# 3. 確認 5 個檔都在，再推
clasp status
clasp push
```

推完照「GAS 部署」用網頁編輯器部署。用 clasp 部署也可以（`clasp version` → `clasp deploy --versionNumber X --deploymentId <主要部署 ID>`），但要先把 clasp 切到 `lmf@tjcedu.org`；`clasp login` 在瀏覽器只登入一個帳號時不會跳選擇畫面，很容易以為切換了其實沒有，部署前一定要用 `clasp show-authorized-user` 確認。

- ⚠️ **`.claspignore` 不要刪**：少了它，`frame-nav.js`、`sw.js` 也會被推上 GAS。這兩個檔最外層直接用了 `window`／`self`／`document`，GAS 載入時會出錯，**整個後端會掛掉**。它是最後一道防線
- ⚠️ **不要用 `clasp pull`**：會用 GAS 上的版本蓋掉本機的 `程式碼.js`
- ⚠️ 觸發器跑的是最新推上去的程式（不是部署的版本），推之前先 `node --check 程式碼.js` 確認語法

### 後端的 mode（`?mode=` 讀、`POST action` 寫）

| 呼叫 | 誰在用 | 讀寫什麼 |
|---|---|---|
| `?mode=api` | 首頁、官網版、月份安排表單頁 | 讀快取（海報＋安排表） |
| `?mode=refresh` | 首頁頁尾的 ↻ | 重掃海報、安排表，覆蓋快取（60 秒內一次） |
| `?mode=getFolderFiles` | 年度海報總覽 | 即時讀海報資料夾（一律用 `POSTER_FOLDER_ID`，網址帶的 folderId 不理會） |
| `?mode=photos` | GitHub Actions | 掃相簿資料夾，回整份相簿清單（約 60 秒） |
| `?mode=getTodayModified` | 活動相簿 | 名稱含今天日期、或最近 24 小時有變動的相簿（含檔案） |
| `?mode=getComments`、`?mode=addComment` | 活動相簿、聚會紀錄系統 | 讀、寫心得試算表 |
| `POST prayerGet`、`POST prayerSave` | 代禱事項維護頁 | 讀、寫「02.代禱事項」 |
| `POST track` | `track.js` | 寫點擊統計 |
| 不帶 `mode` | 舊的 GAS 網址、書籤 | 回傳 GAS 上改版前的舊首頁 |

`getFolders`、`getTodayFolders` 在 2026-11-17 刪除：是 2026-05 相簿頁短暫改成即時讀取時用的，同月改回靜態檔＋`getTodayModified` 後就沒人呼叫。

---

## 列印 Worker 的程式 [程式]

原始碼在 `worker/reports-pdf/`（`src/index.js`、`wrangler.jsonc`），推 GitHub 不會上線，要另外部署：

```bash
cd worker/reports-pdf
npm install        # 第一次或換電腦時
npm run check      # 只打包檢查，不部署
npm run deploy     # 部署到 Cloudflare（wrangler 要登入 c3012312@gmail.com）
npx wrangler whoami  # 確認登入的帳號
```

部署後用 `/pdf?n=4&debug=1` 看各步驟耗時確認正常。GitHub Pages 也會公開這個資料夾的檔案（裡面沒有密碼或金鑰）。

- 流程：Cloudflare 的雲端無頭瀏覽器（Browser Run）打開唯讀內嵌播放器 → 用**鍵盤**操作「功能表 → 列印為 PDF」 → 微軟產生向量 PDF → 讀出「開啟 PDF」那個 form（欄位 `Pid`）和 Cookie，**由 Worker 自己 POST** `pdfhandler.ashx` 拿 PDF → 用 pdf-lib 排版：4＝A4 橫式 2×2、2＝A4 直式上下兩張
- 試過不行的：無頭瀏覽器裡**滑鼠點擊、觸控都送不進播放器**（鍵盤可以，但要先讓播放器取得焦點）；在瀏覽器裡 fetch `pdfhandler.ashx` 雲端會失敗（本機可以）；Graph API `?format=pdf` 檔案上限 2 MB 而且要擁有者登入
- 雲端瀏覽器預設英文介面，程式同時比對中英文（「第 1 張投影片」／"Slide 1 of 38"、「列印為 PDF」／"Print to PDF"）
- 被額度拒絕時 Worker 會自動等一下重試；LINE、Facebook 的連結預覽機器人不啟動瀏覽器
- 剛產生的 PDF 2 分鐘內會重用，但只在同一個執行個體內有效（不保證）
- 暫存用 Cloudflare 的 Cache API（`caches.default`），workers.dev 網址上實測可用；只在同一個 Cloudflare 資料中心內有效（同一支手機通常連同一個）

網址一覽（都在 `https://liming-reports-pdf.c3012312.workers.dev`）：

| 網址 | 用途 |
|---|---|
| `/print?n=4\|2` | 等待頁，接著換成 `/pdf`，整份印（報告事項頁已不再連這個，網址還能用） |
| `/pdf?n=4\|2\|1` | 直接回 PDF；`&debug=1` 回各步驟耗時 |
| `/snapshot` | 產生最新原始 PDF（一張投影片一頁），暫存 15 分鐘，回應標頭 `X-Snapshot-Id`（暫存編號）、`X-Slides`（張數）。選頁列印用 |
| `/print`、`/pdf` 加 `&id=暫存編號&pages=1,3,5-7` | 用暫存那份挑頁排版（約 1 秒）；只有 `pages` 沒有 `id` 時會重新產生 |

## 選頁列印的程式 [程式]

為什麼這樣做：使用者想只印其中幾頁，選了「看縮圖勾選」的做法，但擔心等太久，所以等待時要有進度提示。縮圖在手機上用 pdf.js 畫，不另外讓 Worker 產生圖片，這樣 Worker 只要開一次雲端瀏覽器（額度有限）。

1. 進頁面就向 `/snapshot` 要最新的原始 PDF。等待時顯示進度條和五個步驟：打開簡報 → 讀取投影片 → 微軟產生 PDF → 下載到手機 → 畫出縮圖。**前三步是照經過時間推進的**（Worker 做完才一次回應，中間讀不到真正進度），後兩步是真的完成才打勾
2. pdf.js（cdnjs 的 4.4.168，約 0.4 MB）在手機上畫縮圖，第一張畫好就換成勾選畫面，其他邊畫邊出現。34 張實測：一般瀏覽器 1 秒內畫完，模擬中慢手機 4～7 秒
3. 預設全不選（沒勾時列印按鈕是灰的），勾選框在「第 N 張」旁邊，不蓋住投影片
4. 預設 2 張一頁 →「🖨️ 列印」→ `/print?n=&id=暫存編號&pages=1,3-5`

- 失敗時顯示原因和「再試一次」（重試會清掉格子和勾選，從頭來）
- 縮圖畫在 `requestAnimationFrame` 的時機，切到別的 App 會暫停，切回來繼續畫
- 坑：縮圖寬度照格子實際寬度 × 螢幕倍率算，所以**勾選區要先排版（`visibility: hidden`）再畫第一張**；若還是 `display: none` 就量不到寬度，第一張會用預設 320 寬畫，在手機上比其他張模糊（2026-11-09 修過）
- 改預設值：全不選在 `start()` 建格子的地方（不要 `picked.add`）；版面在 `layout = 2` 和 `#seg` 按鈕的 `class="on"`，兩處要一致
- 測試注意：無頭瀏覽器有時把分頁當背景、降低畫面更新，縮圖會畫得很慢或停住，那是測試環境的問題

---

## 代禱事項維護頁的程式 [程式]

- 後端 `程式碼.js` 的 `doPost`（`action: prayerGet / prayerSave`）
- 字數上限前後端都檢查；改規範時 `程式碼.js` 的 `PRAYER_TABS` 和 `prayer.html` 的 `CATS` 要一起改。備註快選在 `prayer.html` 的 `statusOptions`
- **版面照寬度切換**（2026-10-25）：手機（< 768px）上方頁籤，一次看一類；平板、電腦（≥ 768px，`html.wide`）四類排成兩欄（近期｜長期／事工｜經文），各區塊有標題、筆數、未儲存黃點，儲存列一次存所有改過的分類。768px 跟首頁切換手機／電腦版的寬度一致；被其他網站嵌入時照嵌入框的寬度決定
- **兩種排法用同一套程式畫**（`render()` → `sectionHtml()` → `listHtml()`／`verseHtml()`），手機只畫目前那一類、寬螢幕畫四類。按鈕靠外層 `[data-cat]` 判斷是哪一類，不看目前頁籤。**新增功能改這幾個函式，手機和平板電腦自動同步，不要另寫一份**

## 點擊統計的程式 [程式]

- `track.js`：點到有 `data-track` 的元素，用 `navigator.sendBeacon` 在背景送 `{ action: 'track', key, page }` 給 GAS `doPost`（`trackClick_`）。不等回應、不影響開啟速度；只送按鈕名稱和頁面，不送個人資料
- **只在正式網域 `liming-tjc.org` 送出**，本機測試只印在主控台
- 首頁、官網版、報告事項、選頁列印都已載入 `track.js?v=1`
- 後端只做最基本的檢查（名稱限 40 字、去掉開頭的 `= + - @` 避免變成公式）

## 本機預覽 [程式]

```bash
python -m http.server 8765
# 然後開 http://localhost:8765/
```

一定要用 http 伺服器，不能直接開檔案（`file://` 下 Service Worker 和 iframe 的跨來源判斷都不正常）。

確認已經上線：`curl -sI https://liming-tjc.org/home.html | grep -i last-modified`（這是 UTC，台灣時間加 8 小時）。

## 資料流程圖 [程式]

`docs/data-flow.svg` 由 `docs/data-flow.py` 產生，改圖要改腳本再執行 `python docs/data-flow.py`，不要手改 SVG。
改資料來源（雲端硬碟資料夾、試算表、OneDrive 簡報）、GAS 的 mode／action、排程、列印 Worker、各畫面的區塊時要一起更新。
`docs/` 會跟著 GitHub Pages 公開，所以圖上只放設定名稱，不放 ID。

---

## ⚠️ 含機敏值，勿外流 [程式]

這個 repo 是公開的。下面這些值網頁原始碼裡本來就看得到（網頁要呼叫 GAS），集中在這裡給推送、部署時用；其他 ID 一律到指令碼屬性看。

| 項目 | 值 |
|---|---|
| GAS 專案 ID（`clasp clone` 用） | `17krkepdEYq5nr0idnFi2zbqn8bYowJZDbWF5RZUhaFoI2ERUvp4NlXq5` |
| GAS 編輯器 | <https://script.google.com/d/17krkepdEYq5nr0idnFi2zbqn8bYowJZDbWF5RZUhaFoI2ERUvp4NlXq5/edit> |
| 主要部署 ID | `AKfycbzWzh7mEl9wt7ehw7SWLQpwpJlbRB6AoDhSiFSex7YC2sp92ceICPct4AO64LiyN8lbPg` |
| 點擊統計試算表 | <https://docs.google.com/spreadsheets/d/1Ls5YtF1jdBqR1ltbUOyZAL7G81reQs2kgKbYafFp10Q> |
