# 整合平台（News repo）給 AI 的規矩

人要看的說明不寫在這裡：
- [`README.md`](README.md)：介紹、各畫面怎麼用、常見問題（給一般人）
- [`MAINTENANCE.md`](MAINTENANCE.md)：帳號、部署、設定、架構、排程、共用資料、排錯、踩過的坑

動工前先讀 MAINTENANCE.md 跟這次要改的地方有關的那幾節。

## 說明檔

- 寫法照說明書 repo 的 `04.LimingProject/docs/source-md-guide.md`
- 使用者看得到的變動（網址、入口、按鈕、流程）同一個 commit 寫進 README；帳號、部署、設定寫進 MAINTENANCE.md；會讓使用者要動手的事寫進 README「常見問題」
- 新增、改名、拿掉畫面：README「能做什麼」「使用說明」，以及〈黎明教會各系統功能一覽〉的「畫面」「功能一覽」分頁（使用者改不了就整理成清單給使用者）。README 的畫面標題要跟試算表「畫面」分頁括號前那段一字不差
- 資料流向變了：改 `docs/data-flow.py` 再執行 `python docs/data-flow.py`，不要手改 SVG（畫法見 `~/.claude/rules/diagram-dataflow.md`）
- 這是公開 repo：說明檔不寫電話、LINE ID、email（帳號只寫 @ 前面那段）；資料夾、試算表 ID 不寫進正文，非寫不可的集中在 MAINTENANCE.md「⚠️ 含機敏值」那一節

## 改網頁

- 首頁內容改 `home.html`，不是 `index.html`
- 首頁功能區**三處完全同步**：`home.html` 手機圖示（`.ms-item`）、`home.html` 電腦卡片（`.work-card`）、`index-official.html` 官網版的服務項目。連 `data-new-until`（新功能掛兩個月）、`data-track` 統計名稱都要一致
- 新按鈕加 `data-track="前綴：名稱"`
- 新頁面加 LINE 預覽的 og 標籤（見 MAINTENANCE.md「LINE 預覽卡片」）
- 每次改靜態檔，`sw.js` 的 `VERSION` 加一
- 改 `frame-nav.js`：8 個頁面引用的 `frame-nav.js?v=N` 一起加一；`EMBEDDABLE_HOSTS` 在 `frame-nav.js` 和 `index.html` 各一份，兩邊都改；會進到 Google Meet 的網站加進 `NEW_TAB_HOSTS`
- 自家頁面要開新分頁，`target="_blank"` 沒用，要 `e.preventDefault()` 再 `window.open`
- 不能改檔名或刪除：`photos.html`、`schedule.html`（LINE 圖文選單直接連）、`events.html`（要放進圖文選單）、`prayer.html`（報告事項、禱告記錄板連）、`app.html`（舊連結）。`manifest.json` 的 `id`、`CNAME` 不能動
- 畫面設計以手機、LINE 內建瀏覽器為主，使用者多是長輩
- 改完用本機 http 伺服器預覽（`python -m http.server`），不能直接開檔案

## 改 GAS（`程式碼.js`）

- 🚨 **絕不在 `News` 目錄執行 `clasp push`、`clasp pull`**。照 MAINTENANCE.md「GAS 程式怎麼推」從遠端副本推，推之前比對遠端跟 git 的版本一致、`node --check 程式碼.js`
- `.claspignore` 不要刪
- 觸發器跑的是剛推上去的程式，推上去就生效，不用等部署
- 部署只能用教會帳號 `lmf`：推完請使用者在 GAS 網頁編輯器部署新版本，不要用別的帳號部署
- GAS 和網頁都要改、而且新網頁要靠新 GAS 時：先推 GAS、使用者部署、用網址實測，再推網頁。順序反過來網站會壞

## 改列印 Worker（`worker/reports-pdf/`）

- 推 GitHub 不會上線，要 `npm run deploy`（wrangler 登入 `c3012312`）；部署後用 `/pdf?n=4&debug=1` 確認
- 換報告簡報檔要同時換 `reports.html` 的分享連結和 Worker 的 `EMBED_URL`

## 推送與上線

- 本機 push 用 `TJC-KM` 身分；推完用 GitHub API 對一次 remote HEAD，不要只看 git 的輸出
- 被拒絕多半是機器人每 3 小時更新 `photos-data.json`：`git fetch` 後 `git rebase origin/main` 再推
- 推完用 `curl` 加隨機參數確認正式網站已經是新版（約 30 秒～1 分鐘）
- commit 訊息不加 AI 署名

## 其他

- 工作目錄是 `C:\Users\c3012\GoogleAppsScript\News`（同時管 git 和 GAS）；`LimingNews2026` 已廢棄
- 首頁連到的黎明寶庫、禱告記錄板、聚會紀錄、邀請卡、讚美詩都是別的專案，只給診斷，要改先問
- 試算表「02.代禱事項」的分頁名稱不能改（投影程式、禱告記錄板照名稱讀）
- 報告簡報的連結不要寫進議題（議題會同步到 GitHub）
