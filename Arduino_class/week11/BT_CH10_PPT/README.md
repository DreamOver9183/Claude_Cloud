# BT_CH10_PPT：第 3 組藍牙作業簡報

作業「手機透過語音與開關控制 LED 開與關」的報告簡報，精簡成 5 頁，16:9。章節順序對照教材 `CH10_藍芽.ppsx` 範例一（第 14～23 頁）：接線 → Arduino 程式碼 → App 程式碼 → 實作。每頁標題直接寫結論，每頁都附講者備忘稿。

| 檔案 | 說明 |
| :-- | :-- |
| `export/3.pptx` | 繳交用簡報，檔名是組別數字。由 build 產生，不要手動修改 |
| `src/build_deck.js` | 產生簡報的程式（pptxgenjs），內容、配色（`THEME`）、學號、程式碼節錄都在這裡改 |
| `src/apply_theme.js` | build 後把 `THEME` 色票寫進 pptx 的主題，並移除 ZIP 資料夾項目 |
| `src/assets/` | YouTube 縮圖、App 截圖 |

相關成品：韌體 [`../BT_CH10/BT_CH10.ino`](../BT_CH10/BT_CH10.ino)、App [`../BT_CH10_App/`](../BT_CH10_App/)。

## 建置

需要 Node.js。在本資料夾執行：

```bash
npm install
npm run build
```

## 頁面

| # | 章節 | 內容 |
| --: | :-- | :-- |
| 1 | 開場 | 封面：組別、5 個學號（姓名欄留空，請自行填寫），以及為什麼不照課本用 HC-06 |
| 2 | 硬體與程式 | 左：接線圖（LED 接 GPIO 13，開關接 GPIO 4/5/6/7/15，共地）；右：兩條 BLE 通道（RX 收 a/b、TX Notify 1～5）與學號表 |
| 3 | 硬體與程式 | Arduino 程式碼：建立 TX／RX 特徵、`onWrite()` 收 a/b、`loop()` 切 LED 與開關去彈跳 |
| 4 | 硬體與程式 | App 程式碼：App 截圖、連線四步、語音轉 a/b（`parseVoice`）、Notify 查表後 TTS 逐字唸 |
| 5 | 成果 | 實作影片（YouTube 嵌入＋QR code）、15/15 實機驗收、解決的三個問題、Q&A |

程式碼頁是節錄並簡化過的版本（頁面下方有註明），完整程式在 `BT_CH10/` 和 `BT_CH10_App/`。改了韌體或 App 的關鍵程式後，記得同步改 `build_deck.js` 裡的節錄。

## 影片注意事項

- 第 7 頁的影片是線上影片（<https://youtu.be/l9gpdsBQrcI>），不包含在 pptx 檔案裡。播放時需要網路，並使用 PowerPoint 2016 以上或 Microsoft 365。
- 用 Google 簡報、LibreOffice 或部分手機 App 開啟時可能無法播放，這時請掃同一頁的 QR code，或點旁邊的連結。
- YouTube 影片必須維持「不公開」並允許嵌入。設成「私人」後就無法播放。
