# 覓食籤（`eat-what`）

今天吃什麼？**覓食籤** 是一款手機優先、免註冊登入、完全免費的個人美食口袋名單與抽籤決定器 PWA。

- **線上使用（PWA）**：https://jjj30409.github.io/eat-what/
- **完整設計與開發脈絡（新 Session 交接文件）**：[docs/PROJECT_CONTEXT.md](./docs/PROJECT_CONTEXT.md)

## 核心功能

- **雙模式拉霸抽籤**：一鍵切換抽「我的口袋名單」或「附近探索（GPS + OpenStreetMap）」，不滿意可跳過重抽。
- **當下營業狀態確認**：即時解析 OpenStreetMap `opening_hours` 與口袋名單營業時段（支援午休、跨夜、24/7、公休與 45 分鐘內即將打烊提示）；預設排除確定休息中，並可一鍵切換「嚴格：只抽營業中」。
- **快捷情境一鍵抽**：內建「月底省錢」、「一個人快吃」、「下班犒賞」、「深夜宵夜」四種情境。
- **免費互動地圖探索**：整合 Leaflet + OpenStreetMap / Overpass API + `leaflet.locatecontrol` + Nominatim 地名搜尋，免 API Key 探索附近餐廳，可拖曳圖釘切換地點並一鍵收藏，或跳轉 Google Maps 看最新評價與導航。
- **3 秒極速新增**：只需店名、分類與價位即可收藏，營業時段（附快選範本）、區域、必點菜色、評分、公休日與 Google Maps 連結可隨時補填。
- **吃過打卡與防重複**：按下「就吃這家！」記錄吃過足跡，抽籤時自動避開近期吃過店家。
- **純本機儲存與 JSON 備份**：所有私人名單僅保存在裝置瀏覽器 `localStorage`，支援下載／貼上 JSON 匯出與合併還原。

## 在 iPhone / Android 加入主畫面（PWA）

- **iPhone（Safari）**：以 Safari 開啟 https://jjj30409.github.io/eat-what/ → 點底部「分享」→「加入主畫面」。
- **Android（Chrome）**：以 Chrome 開啟網址 → 點右上選單「安裝應用程式」或「加到主畫面」。

## 本機開發與測試

```bash
npm install
npm run dev
npm test
GITHUB_PAGES=true npm run build
```
