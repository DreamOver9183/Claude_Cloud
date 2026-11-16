# BT_CH10_PPT：第 3 組藍牙作業簡報

作業「手機透過語音與開關控制 LED 開與關」的報告簡報，共 9 頁，16:9。內容依 `presentation-skills` 的方法整理：每頁標題直接寫結論，每頁都附講者備忘稿。

| 檔案 | 說明 |
| :-- | :-- |
| `export/3.pptx` | 繳交用簡報，檔名是組別數字。由 build 產生，不要手動修改 |
| `src/build_deck.js` | 產生簡報的程式（pptxgenjs），內容、配色、學號都在這裡改 |
| `src/assets/` | YouTube 縮圖、App 截圖 |

相關成品：韌體 [`../BT_CH10/BT_CH10.ino`](../BT_CH10/BT_CH10.ino)、App [`../BT_CH10_App/`](../BT_CH10_App/)。

## 建置

需要 Node.js。在本資料夾執行：

```bash
npm install
npm run build
```

## 頁面

1. 封面：組別和 5 個學號，姓名欄留空，請自行填寫
2. 為什麼自己寫 App：課堂範例用 HC-06，ESP32-S3 只支援 BLE
3. 系統架構：兩條 BLE 通道（RX 收 a/b，TX 送 1～5）
4. 通訊協定：a/b 與編號、學號對照表
5. 硬體接線：LED 接 GPIO 13，指撥開關接 GPIO 4/5/6/7/15，BOOT 鍵可替代開關
6. App 畫面
7. 實作影片：嵌入 YouTube 線上影片，另附連結和 QR code
8. 遇到的三個問題與解法
9. 驗收結果與心得

## 影片注意事項

- 第 7 頁的影片是線上影片（<https://youtu.be/l9gpdsBQrcI>），不包含在 pptx 檔案裡。播放時需要網路，並使用 PowerPoint 2016 以上或 Microsoft 365。
- 用 Google 簡報、LibreOffice 或部分手機 App 開啟時可能無法播放，這時請掃同一頁的 QR code，或點旁邊的連結。
- YouTube 影片必須維持「不公開」並允許嵌入。設成「私人」後就無法播放。
