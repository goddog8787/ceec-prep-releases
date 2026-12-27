# 學測++ 下載

學測題庫練習 App（Android），內含 265 份試卷共 11,463 題，含計時挑戰、錯題複習與 AI 解題。

最新版下載：到 Releases 頁面下載 ceec-prep-debug.apk，安裝方式見 release 說明。

## 網頁版

從 `docs` 提供靜態網站。網頁版目前收錄 70 份試卷、3,031 題及 53 條公式。題目進度、錯題排程、筆記及收藏保存在目前瀏覽器。共用裝置上的使用者會看到相同的紀錄。拍題提供本機預覽與關鍵字查題。啟用 Firebase 服務後，可登入並手動送出題目給 Gemini。登入後共用 Android 的討論串、讀書群和公開排行榜。

### 啟用 Google 登入

1. 在原 Firebase 專案的「專案設定」註冊網頁應用程式。在 Authentication 的登入方式啟用 Google，將 `goddog8787.github.io` 加入已授權網域。開發測試時另加本機主機名稱。
2. 將 `docs/account.js` 的 `firebaseConfig` 換成該 Web App 公開設定物件，包含 `apiKey`、`authDomain`、`projectId` 和 `appId`。使用預設的 firebaseapp.com 驗證網域。不要放入服務帳戶、OAuth 用戶端密鑰或私鑰。
3. 更新 `docs/index.html` 引用的 account.js 版本，執行 `python -B tools/offline.py` 和 `python -B tools/offline.py --check`，部署後從「設定」實測登入、取消及登出。

正式網域使用 Firebase App Check 搭配 reCAPTCHA Enterprise 計分型網站金鑰。公開初始化設定只供識別應用程式，資料存取由 Firebase 驗證及 Firestore 規則管理。使用其他網域須同步調整 Firebase 授權網域、網站金鑰限制、初始化條件和 CSP。登入狀態只在目前分頁保留，登出不會清除瀏覽器的本機紀錄。

### 啟用跨裝置同步和 AI

- 在 Firebase 專案中確認 `docs/cloud.js` 的命名資料庫，將 `web-progress.rules` 內的單一 match 區塊合併至該資料庫現有的 documents 規則內。不要用此片段取代完整規則。部署前確認其他規則沒有授權匿名讀寫或跨帳號存取。測試拒絕不同 UID、過期版本及未登入請求。
- 以相同 Google 帳號登入後，自動讀取 `users/{uid}`、mistakes、bookmarks、voiceNotes 與 sessions。新批改依試卷寫入場次（一般練習逐題、考卷交卷時按卷分組，未量測時間記 0），並在同一交易更新統計、錯題和排行榜。暫時失敗的作答只在原分頁暫存，請在關閉前確認同步成功。網頁舊進度不自動匯入。題庫外的錯題和收藏可讀取文字，語音只同步文字與錄音資訊。練習筆記按「同步至 App 收藏」後寫入。
- 討論區使用 communityPosts 和 replies，讀書群使用 studyGroups 和 messages。排行榜使用 leaderboard，僅查詢 publicVisible 為真的項目。請以 App 的完整安全規則啟動本機 Firestore 模擬器（demo-study、8794 埠），安裝 firebase 11 與 @firebase/rules-unit-testing 4 後執行 `node tests/shared.cjs`。
- 網頁逐題備份獨立使用 `webProgress/{uid}`。啟用同步前請使用自己的裝置。每次開啟分頁，登入後按「比對進度」並確認，該分頁才會自動上傳變更。換裝置時重新比對。衝突時先備份再選擇版本。雲端單筆上限為 950,000 bytes，網路異常或衝突會停止上傳，需重新比對。未完成測驗、考後回顧、個人設定及番茄鐘留在本機。
- 在 Firebase AI Logic 啟用 Gemini Developer API 並確認模型可用。發布設定前檢查 Web App 的 API 限制、配額、App Check 與計費設定。不要把 Gemini API 金鑰放在網頁。登入後，在拍題頁主動送出題目和選定圖片，或於一般練習批改後送出題目、選項、附圖與參考答案。請先移除個資。照片支援每張至多 8 MB 的 JPEG、PNG 和 WebP。
- `python -B tests/cloud.py` 及 `python -B tests/cloud.py --webkit` 使用模擬 SDK 驗證流程。完成設定後仍需以真實帳號測試登入、兩個裝置間的版本衝突，以及 AI 回覆。
