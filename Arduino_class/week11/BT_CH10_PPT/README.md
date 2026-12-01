# BT_CH10_PPT：第 3 組藍牙作業簡報

作業「手機透過語音與開關控制 LED 開與關」的報告簡報，共 13 頁，16:9。章節順序對照教材 `CH10_藍芽.ppsx` 範例一（第 14～23 頁）：元件與接線 → Arduino 程式碼 → App 程式碼 → 操作 → 實作。每頁標題直接寫結論，每頁都附講者備忘稿。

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
| 1 | 開場 | 封面：組別和 5 個學號，姓名欄留空，請自行填寫 |
| 2 | 開場 | 四項作業要求＋課本範例（Uno＋HC-06）與本組（ESP32-S3 BLE）對照表 |
| 3 | 硬體 | 接線圖（向量繪製）：LED 接 GPIO 13，指撥開關接 GPIO 4/5/6/7/15，共地；實物照片與元件清單 |
| 4 | 硬體 | 系統架構：RX 收 a/b、TX Notify 1～5 |
| 5 | Arduino 程式碼 | `setup()`：建立 NUS 服務、TX／RX 特徵、廣播 |
| 6 | Arduino 程式碼 | `onWrite()`＋`loop()`：執行 a/b、開關去彈跳後 Notify |
| 7 | App 程式碼 | 連線四步：掃描 → connectGatt → discoverServices → 寫 CCCD |
| 8 | App 程式碼 | 按鈕與語音都轉成 a/b；`parseVoice` 與判斷例子 |
| 9 | App 程式碼 | 收 Notify → 查學號表 → TTS 逐字唸 |
| 10 | 成果 | App 畫面與四步操作說明 |
| 11 | 成果 | 實作影片：嵌入 YouTube 線上影片，另附連結和 QR code |
| 12 | 結語 | 遇到的三個問題與解法 |
| 13 | 結語 | 15 項實機驗收結果、心得、Q&A |

程式碼頁是節錄並簡化過的版本（頁面下方有註明），完整程式在 `BT_CH10/` 和 `BT_CH10_App/`。改了韌體或 App 的關鍵程式後，記得同步改 `build_deck.js` 裡的節錄。

## 影片注意事項

- 第 7 頁的影片是線上影片（<https://youtu.be/l9gpdsBQrcI>），不包含在 pptx 檔案裡。播放時需要網路，並使用 PowerPoint 2016 以上或 Microsoft 365。
- 用 Google 簡報、LibreOffice 或部分手機 App 開啟時可能無法播放，這時請掃同一頁的 QR code，或點旁邊的連結。
- YouTube 影片必須維持「不公開」並允許嵌入。設成「私人」後就無法播放。
