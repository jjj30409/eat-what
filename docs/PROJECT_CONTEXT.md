# 覓食籤（`eat-what`）— 專案脈絡與設計開發紀錄

> 本文件用於在新對話（New Session）中快速還原整個專案的產品決策、系統架構、踩坑紀錄與後續擴充方向。

---

## 1. 專案總覽與線上資訊

- **App 名稱**：覓食籤（`eat-what`）
- **GitHub Repo**：https://github.com/jjj30409/eat-what （公開 Repo）
- **線上 PWA 網址**：https://jjj30409.github.io/eat-what/
- **專案定位**：手機優先（Mobile-first）、免註冊登入、\$0 維運成本、純前端本機儲存的「今天吃什麼決定器 ＋ 附近免費美食地圖 ＋ 個人口袋名單」PWA。

---

## 2. 產品需求與設計共識（來源：`/grill-me` 訪談）

| 面向 | 定案方向 |
| :--- | :--- |
| **目標平台** | Web App / PWA，手機單手操作優先（iOS Safari / Android Chrome 加入主畫面），電腦瀏覽器同步適配 |
| **資料隱私與儲存** | 純本機 `localStorage`（私人名單不公開也不上傳至 GitHub），提供 JSON 匯出／匯入（支援合併或還原） |
| **成本與地圖策略** | 完全免費、免 API Key。採瀏覽器 GPS ＋ OpenStreetMap / Overpass API 免費探索附近店家，並提供一鍵跳轉 Google Maps 看最新星級評價與導航 |
| **抽籤體驗** | 雙模式切換（我的口袋名單 / 附近探索）＋ 儀式感拉霸動畫 ＋ 跳過重抽 ＋ 4 種快捷情境（月底省錢、一個人快吃、下班犒賞、深夜宵夜） |
| **當下營業確認** | 100% 免費解析 OpenStreetMap `opening_hours` 與口袋名單自訂時段（支援午休空班、跨夜營業、24/7、公休日與 45 分鐘即將打烊提示）；預設「排除確定休息中」，提供一鍵切換「嚴格：只抽營業中」與「不限時段」 |
| **新增流程** | 3 秒極速新增（必填僅店名、分類、價位；營業時段、區域、必點、評分、公休日、Google Maps 連結、備註皆可選填） |
| **防重複機制** | 「就吃這家！」打卡紀錄，抽籤預設自動避開近 3 天吃過的店家（可調 0 / 1 / 3 / 7 / 14 天） |
| **視覺風格** | 溫暖食尚風（奶油白 `#FAF6F0`、焦糖橘 `#D95B32`、番茄紅 `#C93B32`、草本綠 `#3F7049`、濃縮咖啡深棕 `#2D241E`，`Noto Serif TC` + `Plus Jakarta Sans`） |

---

## 3. 技術架構與檔案導覽

- **核心技術**：React 19 + TypeScript + Vite 8 + Vanilla CSS（自訂 Design Tokens）+ `lucide-react` + `leaflet` + `leaflet.locatecontrol` + `vite-plugin-pwa` + Vitest。
- **GitHub Pages 部署**：`.github/workflows/deploy.yml` 於每次推送 `main` 時自動執行 `npm ci` → `npm test` → `GITHUB_PAGES=true npm run build` → `actions/deploy-pages@v4`。

### 目錄結構

```text
eat-what/
├── .github/workflows/deploy.yml   # 自動測試、建置與 GitHub Pages 部署
├── public/
│   ├── favicon.svg                # 暖橘拉麵籤筒 SVG 圖示
│   ├── apple-touch-icon.png       # iOS 主畫面圖示 (180x180)
│   ├── icon-192.png / icon-512.png# PWA Manifest 圖示
├── docs/
│   └── PROJECT_CONTEXT.md         # 本文件（專案脈絡與開發交接紀錄）
└── src/
    ├── types/index.ts             # Restaurant, NearbyPlace, CheckInRecord, AppSettings, DrawCandidate
    ├── data/constants.ts          # 台灣常見餐飲分類、價位、快捷情境、營業時段範本、5 筆示範餐廳
    ├── utils/
    │   ├── openingHours.ts        # 即時營業狀態判斷引擎（OSM + 口袋名單、午休、跨夜、公休、即將打烊）
    │   ├── lottery.ts             # 雙來源候選池篩選（情境/價位/分類/區域/近期吃過/營業過濾）與隨機抽選
    │   ├── maps.ts                # Overpass 多節點查詢與快取、Nominatim 地名搜尋、IP 備援定位、Google Maps URL
    │   ├── storage.ts             # localStorage 讀寫、舊版設定相容遷移、JSON 匯出匯入與去重合併
    │   └── __tests__/core.test.ts # Vitest 單元測試（目前 15 項全數通過）
    ├── hooks/
    │   ├── useAppState.ts         # 集中管理口袋名單、打卡紀錄、設定與 JSON 備份
    │   └── useNearbyPlaces.ts     # GPS 防卡死定位、IP 備援、上次位置記憶、半徑與 Overpass 查詢
    ├── components/
    │   ├── BottomNav.tsx          # 桌面頂部導覽 + 手機底部 4 分頁導覽
    │   ├── SlotMachine.tsx        # 拉霸動畫、結果卡、營業燈號與提示條、跳過重抽與打卡按鈕
    │   ├── OpenStatusBadge.tsx    # 營業中 / 即將打烊 / 休息中 / 待確認 狀態標籤
    │   ├── AddRestaurantSheet.tsx # 3 秒極速新增／編輯抽屜表單（含營業時段快選範本）
    │   ├── NearbyMap.tsx          # Leaflet + OSM 地圖、leaflet.locatecontrol、可拖曳圖釘與半徑圈
    │   ├── LocationSearchBar.tsx  # 免費 Nominatim 地名／捷運站快速搜尋框
    │   └── Toast.tsx              # 輕量提示吐司
    ├── pages/
    │   ├── DrawPage.tsx           # 🎰 抽籤首頁
    │   ├── MapPage.tsx            # 🗺️ 附近探索地圖頁
    │   ├── PocketPage.tsx         # 📖 口袋名單頁
    │   └── HistoryPage.tsx        # 🕒 打卡紀錄與設定／備份頁
    └── styles/
        ├── tokens.css             # 溫暖食尚風色彩、字體與間距變數
        └── global.css             # 響應式版面、拉霸動畫、抽屜與狀態徽章樣式
```

### 本機儲存（`localStorage`）鍵值
- `eat-what:v1:restaurants`：口袋名單陣列
- `eat-what:v1:checkIns`：吃過打卡紀錄陣列
- `eat-what:v1:settings`：`{ avoidRecentDays, openFilterMode, defaultRadiusMeters }`
- `eat-what:v1:lastLocation`：上次定位或手動選擇的座標與名稱

---

## 4. 開發歷程與已解決的關鍵問題（Troubleshooting Log）

1. **GitHub Pages 路徑與 PWA 資源**
   - `vite.config.ts` 透過 `GITHUB_PAGES === 'true'` 自動切換 `base: '/eat-what/'`，確保 Service Worker、Manifest 與圖示在子路徑正確載入。
   - iOS Safari 主畫面圖示由專屬產生的 `apple-touch-icon.png` 支援。
2. **窄螢幕與平板排版微調**
   - 瀏覽器實機驗證發現桌面導覽列按鈕與橫向捲動分類標籤偶爾會換行，已於 `global.css` 加上 `white-space: nowrap; flex-shrink: 0;` 解決。
3. **「當下是否營業」判斷功能（Commit `674d001`）**
   - 實作 `openingHours.ts` 解析標準 OSM `opening_hours` 與常見中文／簡寫格式，並支援午休空班、跨夜延續至隔日凌晨、24/7、公休日與 45 分鐘內即將打烊警示。
   - 抽籤頁加入「排除休息中 / 嚴格：只抽營業中 / 不限時段」三段過濾與每分鐘自動重算。
4. **定位重複觸發與 Chrome 定位卡死（Commit `5fb2272`, `2f8cd79`）**
   - **現象**：Safari 可定位，但 Chrome 長時間卡在「定位中…」。
   - **原因**：Chrome 呼叫 `enableHighAccuracy: true` 或系統定位未開時，Geolocation 回呼常靜默掛起不回傳成功也不觸發錯誤。
   - **解法**：改為使用者手勢觸發、`enableHighAccuracy: false` + `watchPosition` + **5.5 秒 JS 強制逾時保險**；失敗時自動走免費 HTTPS IP 備援定位（`get.geojs.io` / `ipwho.is`），並整合 `domoritz/leaflet-locatecontrol` 與免費 Nominatim 地名搜尋框。
5. **點擊定位出現 Overpass `HTTP 400`（Commit `02e7313`）**
   - **原因**：`onClick={onRequestLocation}` 將 React `MouseEvent` 傳入原本選填的第一參數 `overrideRadius`，導致 Overpass 查詢送出 `(around:[object Object],...)`。
   - **解法**：移除 `requestLocation` 參數、新增 `buildOverpassQuery()` 與 `normalizeCoordinates()` 嚴格數值校驗，並替換失聯節點 `lz4.overpass-api.de` 為 `overpass.private.coffee`。

---

## 5. 後續可擴充方向與推薦開源套件

已調研且適合整合進本專案的免費 GitHub Repo：
- **[opening-hours/opening_hours.js](https://github.com/opening-hours/opening_hours.js)**：若未來需要完整處理 OSM 複雜國定假日／每月第 N 週公休語法，可動態載入替換或補強 `openingHours.ts`。
- **[Leaflet/Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster)**：鬧區搜 1–2km 時自動聚合重疊餐廳標記。
- **[pieroxy/lz-string](https://github.com/pieroxy/lz-string)**：將口袋名單壓縮成 `#share=...` 連結，免後端一鍵分享整份名單給朋友。
- **[krisk/Fuse](https://github.com/krisk/Fuse)**：口袋名單超過數十家後的模糊搜尋（支援錯字與菜名）。
- **[catdad/canvas-confetti](https://github.com/catdad/canvas-confetti)**：抽中或按下「就吃這家！」時的輕量慶祝特效。
- **[dexie/Dexie.js](https://github.com/dexie/Dexie.js)**：未來若要為餐廳附上自拍餐點照片，可由 `localStorage` 升級至 IndexedDB。

---

## 6. 常用開發指令

```bash
npm install                   # 安裝依賴
npm run dev                   # 本機開發伺服器
npm test                      # 執行 Vitest 單元測試
GITHUB_PAGES=true npm run build  # 產出 GitHub Pages PWA 靜態檔
```
