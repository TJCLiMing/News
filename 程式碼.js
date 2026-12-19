/**
 * 網頁進入點
 * ?mode=api                        → 活動快報 JSON（讀快取，由 keepWarm 每 5 分鐘更新）
 * ?mode=refresh                    → 立即重掃海報與安排表並更新快取（60 秒內最多重掃一次）
 * ?mode=photos                    → 相簿完整結構 JSON（供 GitHub Actions 產生靜態 JSON 用）
 * ?mode=getTodayModified           → 最近 24 小時新建或有更新的資料夾（含檔案）
 * ?mode=getFolderFiles             → 海報資料夾（POSTER_FOLDER_ID）的檔案列表，海報年度總覽用
 * ?mode=getComments&folderId=xxx   → 取得指定相簿心得
 * ?mode=addComment&folderId=xxx&name=xxx&text=xxx → 新增心得
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.mode === 'getTodayModified') {
    const data = getTodayModified();
    return ContentService
      .createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // getFolders、getTodayFolders 兩個 mode 已在 2026-11-17 刪除：
  // 是 2026-05 相簿頁短暫改成即時讀取時用的，同月改回靜態 JSON＋getTodayModified 後就沒人呼叫

  if (e && e.parameter && e.parameter.mode === 'getFolderFiles') {
    // 海報年度總覽（posters.html）用：一律讀 POSTER_FOLDER_ID，跟首頁海報共用同一個設定，網址帶的 folderId 不理會。
    // 2026-11-17 前由網頁傳資料夾 ID（海報資料夾 ID 寫在網頁和這裡兩份），而且任何人都能用它列出部署帳號看得到的資料夾
    const data = getFolderFilesList(posterFolderId_());
    return ContentService
      .createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.mode === 'photos') {
    const data = getPhotosData();
    return ContentService
      .createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.mode === 'getComments') {
    const folderId = e.parameter.folderId || '';
    const comments = getComments(folderId);
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', comments }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.mode === 'addComment') {
    const folderId   = e.parameter.folderId   || '';
    const folderName = e.parameter.folderName || '';
    const name       = e.parameter.name       || '';
    const text       = e.parameter.text       || '';
    if (!text) {
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'error', message: '內容不得為空' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const result = addComment(folderId, folderName, name, text);
    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.mode === 'refresh') {
    return ContentService
      .createTextOutput(refreshCache())
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.mode === 'api') {
    const props = PropertiesService.getScriptProperties();
    const cached = props.getProperty('CACHED_DATA');
    if (cached) {
      Logger.log('[快取] 命中，直接回傳快取資料');
      return ContentService
        .createTextOutput(cached)
        .setMimeType(ContentService.MimeType.JSON);
    }
    Logger.log('[快取] 未命中，重新查詢 Drive');
    return ContentService
      .createTextOutput(rebuildCache())
      .setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('精彩活動快報')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * 海報資料夾 ID：首頁海報（getDashboardData）和海報年度總覽（?mode=getFolderFiles）共用
 * 指令碼屬性 POSTER_FOLDER_ID 沒設定時用這裡的預設值；換資料夾改屬性就好
 */
function posterFolderId_() {
  return PropertiesService.getScriptProperties().getProperty('POSTER_FOLDER_ID') || '1kkkt_UT-ZYT36ti_nlXnChKjKVm6Hu00';
}

/**
 * 核心抓取邏輯
 */
function getDashboardData() {
  try {
    const t0 = Date.now();
    const props = PropertiesService.getScriptProperties();
    const posterFolderId = posterFolderId_();
    const scheduleFolderId = props.getProperty('SCHEDULE_FOLDER_ID');
    const qrCodeId = props.getProperty('QRCODE_FILE_ID');
    const helperQrCodeId = props.getProperty('HELPER_QRCODE_FILE_ID');

    if (!posterFolderId) throw new Error("尚未設定海報資料夾 ID");

    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const formatMonth = (d) => `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
    const targetMonths = [formatMonth(now), formatMonth(nextMonth)];

    const t1 = Date.now();
    const posters = fetchFiles(posterFolderId, 'poster');
    const t2 = Date.now();
    const schedules = fetchFiles(scheduleFolderId, 'schedule', targetMonths);
    const t3 = Date.now();

    Logger.log(`[效能] 讀取屬性: ${t1 - t0}ms`);
    Logger.log(`[效能] 抓海報: ${t2 - t1}ms（${posters.length} 筆）`);
    Logger.log(`[效能] 抓安排表: ${t3 - t2}ms（${schedules.length} 筆）`);
    Logger.log(`[效能] 總計: ${t3 - t0}ms`);

    return {
      posters,
      schedules,
      qrCodeId,
      helperQrCodeId,
      updateTime: props.getProperty('DEPLOY_TIME') || Utilities.formatDate(new Date(), "GMT+8", "yyyy-MM-dd HH:mm:ss"),
      status: "success"
    };
  } catch (e) {
    return { status: "error", message: e.toString() };
  }
}

// 每 5 分鐘預先抓資料並存進快取，讓使用者來時可以瞬間回傳
function keepWarm() {
  rebuildCache();
  Logger.log('[keepWarm] 快取已更新');
}

/**
 * 重掃海報與安排表資料夾，寫入快取，回傳 JSON 字串
 * - cachedAt：快取建立時間（台灣時間），前端頁尾顯示「資料更新於」
 * - 只有成功才寫入：雲端硬碟偶爾出錯時，保留上一份好的快取，不讓網站整個變成錯誤訊息
 */
function rebuildCache() {
  const data = getDashboardData();
  if (data.status !== 'success') return JSON.stringify(data);

  data.cachedAt = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm');
  const json = JSON.stringify(data);
  PropertiesService.getScriptProperties().setProperties({
    CACHED_DATA: json,
    CACHED_AT: String(Date.now())
  });
  return json;
}

// 網站上的「重新整理」按鈕是公開的，冷卻時間內再按只回傳現有快取，
// 避免有人連按把 GAS 的每日執行配額用完
const REFRESH_COOLDOWN_MS = 60 * 1000;

/**
 * 立即重掃並更新快取（給頁尾的重新整理按鈕用）
 * 用 LockService 避免多人同時按時重複掃描
 */
function refreshCache() {
  const props = PropertiesService.getScriptProperties();
  const cached = () => props.getProperty('CACHED_DATA');
  const isFresh = () => Date.now() - Number(props.getProperty('CACHED_AT') || 0) < REFRESH_COOLDOWN_MS;
  // 重掃失敗（雲端硬碟暫時出錯）就回傳現有快取——按了按鈕不該讓畫面變差
  const rebuildOrKeep = () => {
    const json = rebuildCache();
    return JSON.parse(json).status === 'success' ? json : (cached() || json);
  };

  if (isFresh() && cached()) return cached();

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return cached() || rebuildCache();
  try {
    // 拿到鎖之後再確認一次：等鎖的時候可能已經有人更新過了
    if (isFresh() && cached()) return cached();
    return rebuildOrKeep();
  } finally {
    lock.releaseLock();
  }
}

// 執行一次即可安裝定時觸發器
function installKeepWarmTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'keepWarm')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('keepWarm').timeBased().everyMinutes(5).create();
  Logger.log('keepWarm 觸發器已安裝');
}

// 執行這個函數來觸發授權（只需跑一次）
function authorizeAll() {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('FEEDBACK_SHEET_ID');
  if (sheetId) {
    const sheet = SpreadsheetApp.openById(sheetId);
    Logger.log('授權成功，Sheet 名稱：' + sheet.getName());
  } else {
    Logger.log('FEEDBACK_SHEET_ID 尚未設定');
  }
  DriveApp.getRootFolder(); // 同時確保 Drive 權限
}

function setDeployTime() {
  const props = PropertiesService.getScriptProperties();
  const t = Utilities.formatDate(new Date(), "GMT+8", "yyyy-MM-dd HH:mm");
  props.setProperty('DEPLOY_TIME', t);
  Logger.log('部署時間已設定：' + t);
}

function fetchFiles(folderId, type, targetMonths = []) {
  if (!folderId) return [];
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const nowTime = new Date().setHours(0,0,0,0);
  const limitTime = new Date();
  limitTime.setMonth(limitTime.getMonth() + 3);
  
  let results = [];
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    
    if (type === 'poster') {
      const match = name.match(/^\d{4}-?\d{2}-?\d{2}/) || name.match(/^\d{8}/);
      if (match) {
        const dStr = match[0].replace(/-/g, '');
        const fDate = new Date(dStr.substring(0,4), parseInt(dStr.substring(4,6))-1, dStr.substring(6,8));
        if (fDate >= nowTime && fDate <= limitTime) {
          results.push({ name, id: file.getId(), date: fDate.getTime() });
        }
      }
    } else {
      if (targetMonths.some(m => name.includes(m))) {
        results.push({ name, id: file.getId(), date: 0 });
      }
    }
  }
  return type === 'poster' ? results.sort((a, b) => a.date - b.date) : results.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * 取得指定相簿的心得留言（有快取）
 */
function getComments(folderId) {
  try {
    const props   = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty('FEEDBACK_SHEET_ID');
    if (!sheetId) return [];

    const sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
    const data  = sheet.getDataRange().getValues();
    const comments = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (String(row[6]) === String(folderId) && row[4]) {
        comments.push({
          name: row[3] || '匿名',
          date: Utilities.formatDate(new Date(row[0]), 'GMT+8', 'yyyy-MM-dd HH:mm'),
          text: String(row[4])
        });
      }
    }
    comments.reverse();
    Logger.log('[getComments] 查詢完成，共 ' + comments.length + ' 則');
    return comments;
  } catch(e) {
    Logger.log('[getComments] 錯誤：' + e);
    return [];
  }
}

/**
 * 新增一則心得留言
 */
function addComment(folderId, folderName, name, text) {
  try {
    const props   = PropertiesService.getScriptProperties();
    const sheetId = props.getProperty('FEEDBACK_SHEET_ID');
    if (!sheetId) throw new Error('未設定 FEEDBACK_SHEET_ID');

    const sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
    sheet.appendRow([
      new Date(),              // A 時間戳記
      folderName || '活動相簿', // B 類別（相簿名稱）
      '',                      // C 日期
      name || '匿名',           // D 姓名
      text,                    // E 內容
      '',                      // F 有檔案也可以傳
      folderId                 // G 相簿ID
    ]);

    Logger.log('[addComment] 成功 folderId=' + folderId);
    return { status: 'success' };
  } catch(e) {
    Logger.log('[addComment] 錯誤：' + e);
    return { status: 'error', message: e.toString() };
  }
}

/**
 * 相簿完整結構（資料夾 + 檔案），供 GitHub Actions 產生靜態 JSON
 */
function getPhotosData() {
  try {
    const props = PropertiesService.getScriptProperties();
    const rootId = props.getProperty('PHOTO_FOLDER_ID') || '12xTW7EdkKu4mPQead-0C7NTJT54gzZD3';
    const root = DriveApp.getFolderById(rootId);

    const folders = [];
    const folderIter = root.getFolders();
    while (folderIter.hasNext()) {
      const folder = folderIter.next();
      const files = [];
      const fileIter = folder.getFiles();
      while (fileIter.hasNext()) {
        const file = fileIter.next();
        const mime = file.getMimeType();
        if (mime.startsWith('image/') || mime.startsWith('video/')) {
          files.push({ id: file.getId(), name: file.getName(), mimeType: mime });
        }
      }
      files.sort((a, b) => b.name.localeCompare(a.name));
      folders.push({ id: folder.getId(), name: folder.getName(), files });
    }
    folders.sort((a, b) => b.name.localeCompare(a.name));

    return {
      folders,
      updatedAt: Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm'),
      status: 'success'
    };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

/**
 * 取得指定資料夾的圖片／影片檔案列表
 */
function getFolderFilesList(folderId) {
  try {
    if (!folderId) throw new Error('未提供 folderId');
    const folder   = DriveApp.getFolderById(folderId);
    const files    = [];
    const fileIter = folder.getFiles();
    while (fileIter.hasNext()) {
      const file = fileIter.next();
      const mime = file.getMimeType();
      if (mime.startsWith('image/') || mime.startsWith('video/')) {
        files.push({ id: file.getId(), name: file.getName(), mimeType: mime });
      }
    }
    files.sort((a, b) => b.name.localeCompare(a.name));
    return { files, status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

/**
 * 取得最近新建或有更新的資料夾（含最新檔案），用於覆蓋靜態 JSON
 * 回傳條件：資料夾名稱含今日日期 OR lastUpdated 在最近 24 小時內
 *
 * 用「最近 24 小時」而不是「今天 00:00 之後」：
 * 靜態 JSON 由 GitHub Actions 每 3 小時更新一次，但排程常延遲。
 * 若只看今天，前一晚上傳的相簿一過午夜就不算今天、靜態檔又還沒收進去，
 * 會暫時從相簿頁消失（2026-09 靈恩會的相簿就發生過）。
 *
 * isToday 仍只標記真正屬於「今天」的資料夾——前端會據此顯示「今日」徽章。
 */
function getTodayModified() {
  try {
    const props  = PropertiesService.getScriptProperties();
    const rootId = props.getProperty('PHOTO_FOLDER_ID') || '12xTW7EdkKu4mPQead-0C7NTJT54gzZD3';
    const root   = DriveApp.getFolderById(rootId);

    const now = new Date();
    // 回傳範圍：最近 24 小時
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // 「今日」徽章的判斷：台灣時間（UTC+8）今天 00:00 之後
    const todayStr = Utilities.formatDate(now, 'GMT+8', 'yyyy-MM-dd');
    const parts    = todayStr.split('-').map(Number);
    // 台灣 00:00 = UTC 前一天 16:00，用 Date.UTC 負小時數自動進位
    const todayStart = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], -8, 0, 0));

    const todayPatterns = [
      todayStr.replace(/-/g, '.'),  // yyyy.MM.dd
      todayStr,                     // yyyy-MM-dd
      todayStr.replace(/-/g, '')    // yyyyMMdd
    ];

    const folders = [];
    const folderIter = root.getFolders();
    while (folderIter.hasNext()) {
      const folder      = folderIter.next();
      const name        = folder.getName();
      const lastUpdated = folder.getLastUpdated();
      const nameIsToday = todayPatterns.some(p => name.includes(p));

      if (!nameIsToday && lastUpdated < since) continue;

      const files    = [];
      const fileIter = folder.getFiles();
      while (fileIter.hasNext()) {
        const file = fileIter.next();
        const mime = file.getMimeType();
        if (mime.startsWith('image/') || mime.startsWith('video/')) {
          files.push({ id: file.getId(), name: file.getName(), mimeType: mime });
        }
      }
      files.sort((a, b) => b.name.localeCompare(a.name));
      const isToday = nameIsToday || lastUpdated >= todayStart;
      folders.push({ id: folder.getId(), name, files, isToday });
    }
    folders.sort((a, b) => b.name.localeCompare(a.name));

    return { folders, status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

/* ════════════════════════════════════════════════════════════
 * 代禱事項維護（prayer.html 使用）
 *
 * POST，body 為 JSON：
 *   { action: 'prayerGet' }                → 讀取四個分類
 *   { action: 'prayerSave', changes: {...} } → 寫回有變更的分類
 *
 * 不需要登入，任何人都可以改（使用者的決定）。
 * 試算表分頁名稱不能改，投影程式靠分頁名稱讀資料。
 * 只動各分頁 A、B 欄的資料列（第 2 列起），標題列與其他欄不動。
 * ════════════════════════════════════════════════════════════ */

const PRAYER_SHEET_ID_DEFAULT = '1hl8-L9KOFU1fLyJGGMfAB5cFjZ2fJZWrrVeR34NcQww';
const PRAYER_TABS = {
  recent:   { sheet: '近期代禱',     limit: 15 },
  longterm: { sheet: '長期關懷代禱', limit: 5  },
  ministry: { sheet: '近期事工',     limit: 30 }
};
// 經文放在這個分頁「類型 = 經文」那一列：B 欄經文、C 欄出處
const PRAYER_RULE_SHEET = '規範說明';
const PRAYER_MAX_ROWS = 100;

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return prayerJson_({ status: 'error', message: '格式錯誤' });
  }
  if (req.action === 'prayerGet')  return prayerJson_(prayerGet_());
  if (req.action === 'prayerSave') return prayerJson_(prayerSave_(req.changes || {}));
  // mediaRename 是舊版 WorshipApp 用的（只改檔名），一樣交給 mediaUpdate_
  if (req.action === 'mediaUpdate' || req.action === 'mediaRename') return prayerJson_(mediaUpdate_(req));
  if (req.action === 'track')      return prayerJson_(trackClick_(req));
  return prayerJson_({ status: 'error', message: '未知的 action' });
}

/* ════════════════════════════════════════════════════════════
 * 按鈕點擊統計（前端 track.js 使用，網站上不顯示）
 *
 * POST（navigator.sendBeacon，text/plain），body 為 JSON：
 *   { action: 'track', key: '快捷：查經團契', page: 'home' }
 * 每次點擊在「點擊紀錄」分頁加一列（時間、月份、按鈕、頁面）；
 * 「每月統計」分頁用 QUERY 彙整成「按鈕 × 月份」次數表。
 * 只記按鈕名稱、頁面、時間，不記任何個人資料。
 * 兩個分頁第一次用到時自動建立；也可以在編輯器執行 setupTrackSheet() 先建好。
 * ════════════════════════════════════════════════════════════ */

const TRACK_SHEET_ID_DEFAULT = '1Ls5YtF1jdBqR1ltbUOyZAL7G81reQs2kgKbYafFp10Q';  // 各功能點擊次頻率
const TRACK_LOG_SHEET = '點擊紀錄';
const TRACK_SUM_SHEET = '每月統計';
const TRACK_PAGES = ['home', 'official', 'reports'];

function trackClick_(req) {
  // 名稱限長，開頭的 = + - @ 去掉，避免被試算表當成公式
  const key = String(req.key || '').trim().slice(0, 40).replace(/^[=+\-@]+/, '');
  if (!key) return { status: 'error', message: '缺少按鈕名稱' };
  const page = TRACK_PAGES.indexOf(req.page) >= 0 ? req.page : 'other';
  const now = new Date();
  try {
    // 月份前面加 ' 讓試算表當成文字，不要自動轉成日期
    trackSetup_().appendRow([now, "'" + Utilities.formatDate(now, 'GMT+8', 'yyyy-MM'), key, page]);
  } catch (err) {
    return { status: 'error', message: err.message };
  }
  return { status: 'success' };
}

function trackSetup_() {
  const id = PropertiesService.getScriptProperties().getProperty('TRACK_SHEET_ID') || TRACK_SHEET_ID_DEFAULT;
  const book = SpreadsheetApp.openById(id);
  let log = book.getSheetByName(TRACK_LOG_SHEET);
  if (log && book.getSheetByName(TRACK_SUM_SHEET)) return log;

  // 第一次：建立分頁。上鎖避免兩個點擊同時建立
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    log = book.getSheetByName(TRACK_LOG_SHEET);
    if (!log) {
      log = book.insertSheet(TRACK_LOG_SHEET, 0);
      log.getRange(1, 1, 1, 4).setValues([['時間', '月份', '按鈕', '頁面']]).setFontWeight('bold');
      log.setFrozenRows(1);
    }
    if (!book.getSheetByName(TRACK_SUM_SHEET)) {
      const sum = book.insertSheet(TRACK_SUM_SHEET, 0);
      sum.getRange('A1').setFormula(
        "=QUERY('" + TRACK_LOG_SHEET + "'!A:D,\"select C, count(C) where C is not null group by C pivot B order by C\",1)");
      sum.setFrozenRows(1);
      sum.setFrozenColumns(1);
    }
  } finally {
    lock.releaseLock();
  }
  return log;
}

// 在 GAS 編輯器手動執行一次：先建好兩個分頁，也順便確認部署帳號對試算表有編輯權
function setupTrackSheet() {
  trackSetup_();
  Logger.log('點擊統計分頁已建立／已存在');
}

function prayerBook_() {
  const id = PropertiesService.getScriptProperties().getProperty('PRAYER_SHEET_ID') || PRAYER_SHEET_ID_DEFAULT;
  return SpreadsheetApp.openById(id);
}

function prayerHash_(obj) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(obj), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}

// 讀一個分頁的 A、B 欄（第 2 列起），略過整列空白
function prayerReadRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getDisplayValues()
    .map(r => [String(r[0]).trim(), String(r[1]).trim()])
    .filter(r => r[0] || r[1]);
}

function prayerFindVerseRow_(sh) {
  if (!sh) return null;
  const values = sh.getDataRange().getDisplayValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === '經文') {
      return { row: i + 1, text: String(values[i][1] || '').trim(), ref: String(values[i][2] || '').trim() };
    }
  }
  return null;
}

function prayerReadAll_(book) {
  const data = {};
  Object.keys(PRAYER_TABS).forEach(k => {
    const sh = book.getSheetByName(PRAYER_TABS[k].sheet);
    if (!sh) throw new Error('找不到分頁：' + PRAYER_TABS[k].sheet);
    const rows = prayerReadRows_(sh);
    data[k] = { rows, hash: prayerHash_(rows) };
  });
  const v = prayerFindVerseRow_(book.getSheetByName(PRAYER_RULE_SHEET));
  data.verse = v
    ? { text: v.text, ref: v.ref, hash: prayerHash_([v.text, v.ref]), available: true }
    : { text: '', ref: '', hash: prayerHash_(['', '']), available: false };
  return data;
}

function prayerGet_() {
  try {
    return { status: 'success', data: prayerReadAll_(prayerBook_()) };
  } catch (err) {
    return { status: 'error', message: String(err) };
  }
}

function prayerSave_(changes) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { status: 'error', message: '其他人正在儲存，請稍後再試' };
  try {
    const book = prayerBook_();
    const now = prayerReadAll_(book);
    const keys = Object.keys(changes);

    // 1. 內容驗證（不相信前端）
    for (const k of keys) {
      if (k === 'verse') {
        if (!now.verse.available) return { status: 'error', message: '規範說明分頁找不到「經文」那一列' };
        if (!String(changes.verse.text || '').trim()) return { status: 'error', message: '經文不能空白' };
        continue;
      }
      if (!PRAYER_TABS[k]) return { status: 'error', message: '未知的分類：' + k };
      const rows = changes[k].rows;
      if (!Array.isArray(rows) || rows.length > PRAYER_MAX_ROWS) return { status: 'error', message: '資料格式錯誤' };
      for (const r of rows) {
        const main = String((r && r[0]) || '').trim();
        if (!main || Array.from(main).length > PRAYER_TABS[k].limit) {
          return { status: 'error', message: PRAYER_TABS[k].sheet + '有項目空白或超過字數' };
        }
      }
    }

    // 2. 有任何一個分類在讀取後被別人改過，整批都不寫，避免蓋掉對方的內容
    const conflicts = keys.filter(k => now[k].hash !== changes[k].baseHash);
    if (conflicts.length) {
      return {
        status: 'error',
        code: 'CONFLICT',
        sheets: conflicts.map(k => (k === 'verse' ? '經文' : PRAYER_TABS[k].sheet))
      };
    }

    // 3. 寫入：清掉舊資料列的 A、B 欄再寫新的（標題列不動）
    keys.forEach(k => {
      if (k === 'verse') {
        const sh = book.getSheetByName(PRAYER_RULE_SHEET);
        const v = prayerFindVerseRow_(sh);
        sh.getRange(v.row, 2, 1, 2).setValues([[
          String(changes.verse.text).trim(),
          String(changes.verse.ref || '').trim()
        ]]);
        return;
      }
      const sh = book.getSheetByName(PRAYER_TABS[k].sheet);
      const rows = changes[k].rows.map(r => [String(r[0]).trim(), String(r[1] || '').trim()]);
      const last = sh.getLastRow();
      if (last >= 2) sh.getRange(2, 1, last - 1, 2).clearContent();
      // 先設成純文字，避免「10/24」之類被試算表自動轉成日期
      if (rows.length) sh.getRange(2, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
    });
    SpreadsheetApp.flush();

    Logger.log('[prayerSave] 更新：' + keys.join(', '));
    return { status: 'success' };
  } catch (err) {
    return { status: 'error', message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function prayerJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ════════════════════════════════════════════════════════════
 * 媒體清單維護：改檔名、改使用日期（聖經播放軟體 WorshipApp 的「媒體清單維護」使用）
 *
 * POST，body 為 JSON：
 *   { action: 'mediaUpdate', sheetId,
 *     changes: [{ driveId, link, time, oldName, newName, oldDate, newDate }] }
 * 舊版 WorshipApp 送 action: 'mediaRename'，沒有 oldDate、newDate，只改檔名。
 *
 * sheetId 是 LINE 小幫手的「連結紀錄」試算表（WorshipApp 設定裡的媒體清單 ID）。
 * 只改「連結紀錄」分頁的 G 欄（儲存檔名）和 H 欄（使用日期），其他欄不動。
 * newName 跟 oldName 一樣就不改檔名；newDate 是 yyyy-MM-dd，空的就不改日期。
 * 上傳的檔案用 I 欄雲端檔案 ID 找列；Canva／YouTube 沒有 ID，用 D 欄連結，同一個連結有好幾列再比 A 欄時間。
 * 找不到那一列、G 欄已經不是 oldName、或要改日期但 H 欄已經不是 oldDate（打開畫面之後有人改過），
 * 整批都不寫，回 CONFLICT。
 * changes 是空的：只確認打得開試算表（WorshipApp 開維護畫面時順便叫醒 GAS）。
 * 部署 GAS 的帳號要有這張試算表的編輯權限。
 * ════════════════════════════════════════════════════════════ */

const MEDIA_SHEET_NAME = '連結紀錄';
// 要跟 WorshipApp 的 MediaEditRow.MaxLength 一樣
const MEDIA_NAME_MAX = 150;

function mediaUpdate_(req) {
  const sheetId = String(req.sheetId || '').trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(sheetId)) return { status: 'error', message: '媒體清單試算表 ID 不對' };

  let book, sheet;
  try {
    book = SpreadsheetApp.openById(sheetId);
    sheet = book.getSheetByName(MEDIA_SHEET_NAME);
  } catch (err) {
    return { status: 'error', message: '打不開媒體清單試算表：' + String(err) };
  }
  if (!sheet) return { status: 'error', message: '試算表裡沒有「' + MEDIA_SHEET_NAME + '」分頁' };
  const header = sheet.getRange(1, 1, 1, 9).getDisplayValues()[0];
  if (String(header[3]).trim() !== '連結' || String(header[6]).trim() !== '儲存檔名' || String(header[7]).trim() !== '使用日期') {
    return { status: 'error', message: '「' + MEDIA_SHEET_NAME + '」的欄位跟預期的不一樣（D 欄要是「連結」、G 欄要是「儲存檔名」、H 欄要是「使用日期」）' };
  }

  const changes = Array.isArray(req.changes) ? req.changes : [];
  if (changes.length === 0) return { status: 'success', updated: 0 };

  // 內容驗證（不相信前端）
  for (const c of changes) {
    const oldName = String((c && c.oldName) || '').trim();
    const name = String((c && c.newName) || '').trim();
    if (name !== oldName && (!name || Array.from(name).length > MEDIA_NAME_MAX || /[\r\n]/.test(name))) {
      return { status: 'error', message: '檔名空白、超過 ' + MEDIA_NAME_MAX + ' 個字或有換行' };
    }
    const newDate = String((c && c.newDate) || '').trim();
    if (newDate && !mediaIsDate_(newDate)) {
      return { status: 'error', message: '使用日期不對：' + newDate };
    }
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { status: 'error', message: '其他人正在儲存，請稍後再試' };
  try {
    const last = sheet.getLastRow();
    const rows = last < 2 ? [] : sheet.getRange(2, 1, last - 1, 9).getDisplayValues();
    // H 欄要讀原始值：存的是日期，顯示的格式可能跟 WorshipApp 送來的不一樣
    const dates = last < 2 ? [] : sheet.getRange(2, 8, last - 1, 1).getValues();
    const timeZone = book.getSpreadsheetTimeZone();
    const cell = (r, col) => String(r[col]).trim();

    const targets = [];
    const conflicts = [];
    changes.forEach(c => {
      const driveId = String(c.driveId || '').trim();
      const link = String(c.link || '').trim();
      const time = String(c.time || '').trim();
      const oldName = String(c.oldName || '').trim();
      const newName = String(c.newName || '').trim();
      const oldDate = String(c.oldDate || '').trim();
      const newDate = String(c.newDate || '').trim();

      let found = [];
      rows.forEach((r, i) => {
        const hit = driveId ? cell(r, 8) === driveId : (link !== '' && cell(r, 3) === link);
        if (hit) found.push(i);
      });
      if (found.length > 1) {
        const byTime = found.filter(i => cell(rows[i], 0) === time);
        if (byTime.length) found = byTime;
      }
      if (found.length > 1) {
        const byName = found.filter(i => cell(rows[i], 6) === oldName);
        if (byName.length) found = byName;
      }

      const nameMoved = !found.length || cell(rows[found[0]], 6) !== oldName;
      const dateMoved = newDate !== '' && found.length > 0 && mediaDateKey_(dates[found[0]][0], timeZone) !== oldDate;
      if (nameMoved || dateMoved) {
        conflicts.push(oldName || link || driveId);
        return;
      }
      targets.push({ row: found[0] + 2, name: newName !== oldName ? newName : '', date: newDate });
    });

    if (conflicts.length) return { status: 'error', code: 'CONFLICT', names: conflicts };

    let renamed = 0;
    let redated = 0;
    targets.forEach(t => {
      if (t.name) {
        // 先設成純文字，避免「1-2」之類被試算表自動轉成日期
        sheet.getRange(t.row, 7).setNumberFormat('@').setValue(t.name);
        renamed++;
      }
      if (t.date) {
        // 寫成真的日期（試算表時區的那天 0 點），格式跟 LINE 小幫手寫的一樣
        sheet.getRange(t.row, 8)
          .setValue(Utilities.parseDate(t.date, timeZone, 'yyyy-MM-dd'))
          .setNumberFormat('yyyy/M/d');
        redated++;
      }
    });
    SpreadsheetApp.flush();

    Logger.log('[mediaUpdate] 改檔名 ' + renamed + ' 筆、改日期 ' + redated + ' 筆');
    return { status: 'success', updated: targets.length };
  } catch (err) {
    const text = String(err);
    if (/permission|權限/i.test(text)) {
      return { status: 'error', message: '整合平台的 GAS 沒有權限修改媒體清單試算表，請把「連結紀錄」試算表共用給部署 GAS 的帳號（編輯者）' };
    }
    return { status: 'error', message: text };
  } finally {
    lock.releaseLock();
  }
}

// 是不是 yyyy-MM-dd 而且是真的有的日期（2 月 30 日不算）
function mediaIsDate_(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

// H 欄的值轉成 yyyy-MM-dd，跟 WorshipApp 清單上的使用日期比對；認不出來就原樣回傳
function mediaDateKey_(value, timeZone) {
  if (value instanceof Date) return Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  const text = String(value).trim();
  const m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(text);
  if (!m) return text;
  return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
}
