# BT_CH10_PPT：第 3 組藍牙作業簡報

作業「手機透過語音與開關控制 LED 開與關」的報告簡報，共 7 頁，16:9，每頁都附講者備忘稿。

| 檔案 | 說明 |
| :-- | :-- |
| `export/3.pptx` | 繳交用簡報，檔名是組別數字。由 build 產生，不要手動修改 |
| `src/build_deck.js` | 產生簡報的程式（pptxgenjs），內容、配色、學號都在這裡改 |
| `src/assets/` | YouTube 縮圖、App 截圖、實物照片 `hardware.jpg`、手繪電路圖 `circuit_hand.png` |

相關成品：韌體 [`../BT_CH10/BT_CH10.ino`](../BT_CH10/BT_CH10.ino)、App [`../BT_CH10_App/`](../BT_CH10_App/)。

## 建置

需要 Node.js。在本資料夾執行：

```bash
npm install
npm run build
```

## 頁面

1. 封面：組別和 5 個學號，姓名欄留空，請自行填寫
2. 裝置溝通：兩條 BLE 通道（RX 收 a/b，TX 送 1～5）
3. 指令：a/b 與編號、學號對照表
4. 線路圖：手繪版，GPIO 13 → 1 kΩ → LED；GPIO 4/5/6/7/15 接指撥開關
5. 實作：實物照片，標示開發板、指撥開關、電阻、LED
6. App 畫面
7. Demo：嵌入 YouTube 線上影片，另附連結和 QR code

## 影片注意事項

- 第 7 頁的影片是線上影片（<https://youtu.be/l9gpdsBQrcI>），不包含在 pptx 檔案裡。播放時需要網路，並使用 PowerPoint 2016 以上或 Microsoft 365。
- 用 Google 簡報、LibreOffice 或部分手機 App 開啟時可能無法播放，這時請掃同一頁的 QR code，或點旁邊的連結。
- YouTube 影片必須維持「不公開」並允許嵌入。設成「私人」後就無法播放。
