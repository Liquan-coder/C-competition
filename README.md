# 盒子對決

C++ 搶答對戰網站。訪客取個名字就能玩，開房間得到 4 位數房號，1 對 1 或 2 對 2。

## 常用指令
| 指令 | 用途 |
|---|---|
| `npm run dev` | 在本機開 http://localhost:8787（開兩個分頁就能自己打自己） |
| `npm run bank` | 從 `~/Documents/quest-cpp-box` 重新抓題目 |
| `npm test` | 檢查題目和計分 |
| `npm run test:play` | 自動打好幾場（要先開 `npm run dev`） |
| `node test/ui.mjs <截圖資料夾>` | 用 Chrome 按按鈕打一場並截圖 |
| `npm run deploy` | 抓題目、測試、發布到 Cloudflare（第一次要先 `npx wrangler login`） |

## 檔案
- `src/index.js`：開房間和房間伺服器（每間房一個 Durable Object）。時間、答案、分數都在這裡，瀏覽器拿不到答案。
- `src/quiz.js`：抽題、批改、計分。每題秒數在 `SECONDS`。
- `src/extra.js`：對戰專用的題目（`LINES` 是「點出哪一行」，`MORE` 是其他題型，照 oscar 班講義出的），直接往後加，`npm test` 會檢查每一題。
- `src/bank.gen.js`：自動產生，不要手改。
- `public/`：網頁畫面。

## 規則
- 答對 100 分，越快加越多（最多 +50）；最後一題兩倍。
- 填表格和分類題，對超過一半有部分分數。
- 隊伍分數是隊員平均，所以 2 對 1 也能玩。
- 比賽中斷線會保留位子，重新整理就能回來。房間沒人 20 分鐘後自動關閉。
