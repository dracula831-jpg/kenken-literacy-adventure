# 🕵️‍♂️ KenKen 素養大冒險 — 100 題全科神探挑戰

專為台灣國小三年級（108 課綱）量身打造的純前端互動素養網頁遊戲，免後端、免安裝，直接上傳至 GitHub Pages 或 Netlify 即可在電腦、平板與手機上遊玩。

## 📂 專案檔案結構（共 5 檔）

```text
kenken-literacy-adventure/
├── index.html     # 網頁骨架（大廳、闖關、結算、100 題素養圖鑑）
├── style.css      # 陽光書房偵探社配色、單欄防跳行選項與響應式排版
├── app.js         # 遊戲引擎、偵探抓關鍵詞加分、刪去法、音效、雙語朗讀與存檔
├── questions.js   # 100 題全科素養題庫（國語、數學、自然、社會、艾法英語×科普各 20 題）
└── README.md      # 部署教學與題庫擴充說明
```

## ✨ 遊戲特色

- **全 100 題素養長文閱讀強化（v3）**：每題皆內建 130～250 字情境閱讀短文／實驗日誌／雙語科普文本，刻意於轉折詞（但是、不過、然而、後來、Instead of）後方埋設證據，專治跳讀與粗心。
- **40 張數學幾何 × 自然實驗 SVG 視覺圖解**：數學 20 題（角、三角板、時鐘夾角、圖形切割、位值積）與自然 20 題（針筒壓縮、紙團不溼、風向風力、物質溶解分離）皆內建響應式 SVG 圖解，闖關與圖鑑同步顯示。
- **完整 100 題 108 課綱素養題庫**：涵蓋南一國語、康軒數學、翰林自然與社會、以及艾法英語 R3 Unit 1 跨科科普題。
- **🔍 偵探抓關鍵詞加分**：點選題幹或短文中的轉折詞、否定字與條件線索，立刻觸發螢光筆高亮與 `+5 XP` 獎勵（可自由切換「提示底線開／關」）。
- **✏️ 刪去法小幫手**：單欄防跳行選項排版，每項右側附「✕ 排除」按鈕。
- **⚠️ 反向陷阱特訓營**：集中訓練「不是、不能、沒有、錯誤、無法、NOT」等易粗心否定題。
- **🔊 雙語語音朗讀與合成音效**：內建 Web Speech API（國語／英語自動切換）與 Web Audio API 音效。
- **💾 本機自動存檔**：等級、XP、五科熟練度與易錯星號清單皆自動儲存在瀏覽器 `localStorage`。

## 🚀 3 步驟免費部署至 GitHub Pages

1. **建立儲存庫**：登入 GitHub → 點擊右上角 `+` → `New repository`，輸入名稱（例如 `kenken-literacy-adventure`），設為 **Public** 後點擊 `Create repository`。
2. **上傳 5 個檔案**：點擊 `uploading an existing file`，將 `index.html`、`style.css`、`app.js`、`questions.js`、`README.md` **全部 5 個檔案直接拖曳至最外層根目錄**（不要包外層資料夾），點擊 `Commit changes`。
3. **開啟線上網址**：前往儲存庫的 `Settings` → 左側 `Pages` → 在 `Branch` 選擇 `main`（`/ (root)`）並按 `Save`，等待約 1 分鐘即可取得免費線上遊玩網址！

## ➕ 如何在 GitHub 擴充第 101 題

直接在 GitHub 網頁點開 `questions.js` → 點擊右上角鉛筆圖示（Edit），在陣列尾端貼上以下物件格式並 Commit 即可自動生效（用 `[[雙中括號]]` 包住可點擊的偵探關鍵詞）：

```javascript
{
  "id": "SC-21",
  "subject": "science",
  "unit": "第四單元《奇妙的溶解》",
  "isReverse": false,
  "diagram": "",
  "passage": "",
  "question": "把食鹽放進水中攪拌後看不見顆粒了，這代表食鹽[[溶解]]在水中了嗎？",
  "options": ["① 選項一", "② 選項二", "③ 選項三", "④ 選項四"],
  "answer": 0,
  "explanation": "這裡填寫給 KenKen 看的神探解析。",
  "parentTip": "這裡填寫家長陪練引導重點。",
  "lang": "zh-TW"
}
```
<!-- KenKen Literacy Adventure v3.0 (Full Reading Passages + 40 SVG Diagrams) -->
