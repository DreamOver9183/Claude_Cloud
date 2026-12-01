# Week 11：CH10 藍牙

作業「手機透過語音與開關控制 LED 開與關」。ESP32-S3 用 BLE 的 Nordic UART Service 和手機溝通：手機寫入 `a`／`b` 開關 LED，板子撥動開關時 Notify `1`～`5`，手機顯示並唸出對應學號。

| 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- |
| [`BT/`](BT/) | 課堂的 BLE UART 起始範例 | `BT.ino` | — |
| [`BT_CH10/`](BT_CH10/) | 作業韌體：LED 接 GPIO 13，指撥開關接 GPIO 4/5/6/7/15 | `BT_CH10.ino` | 以 `BT/BT.ino` 為基礎擴充 |
| [`BT_CH10_App/`](BT_CH10_App/) | Android App（Kotlin + Compose）：掃描連線、按鈕、語音、學號播報 | [`README.md`](BT_CH10_App/README.md) | BT_CH10（UUID、`a`/`b` 指令、`1`～`5` 編號和學號表要一致） |
| [`BT_CH10_PPT/`](BT_CH10_PPT/) | 第 3 組報告簡報（13 頁，pptxgenjs 產生，章節依教材範例一順序） | [`README.md`](BT_CH10_PPT/README.md)、`export/3.pptx` | BT_CH10、BT_CH10_App（內容、截圖、學號） |
| [`繳交_第3組/`](繳交_第3組/) | 要上傳的檔案：`3.pptx`（簡報）、`3.zip`（韌體、App 原始碼、APK、說明） | — | BT_CH10_PPT、BT_CH10、BT_CH10_App 的複本 |
| `繳交_第3組.rar` | 上面資料夾的壓縮包 | — | 繳交_第3組 |
| [`CH10_實作計畫.md`](CH10_實作計畫.md) | 把教材的 HC-06 方案改成 BLE 的原始計畫 | — | — |
| `CH10_藍芽.ppsx` | 課程教材（14 MB） | — | — |

## 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 改 LED／開關腳位、學號、BLE 名稱 | [`BT_CH10/BT_CH10.ino`](BT_CH10/BT_CH10.ino) | Arduino IDE 燒錄；學號有改就同步改 App 和簡報 |
| 改 App 畫面 | [`BT_CH10_App/app/src/main/java/edu/arduino/btch10/LedScreen.kt`](BT_CH10_App/app/src/main/java/edu/arduino/btch10/LedScreen.kt) | 見 App README 的「建置」 |
| 改 App 的學號表、語音判斷、UUID | [`BT_CH10_App/app/src/main/java/edu/arduino/btch10/Protocol.kt`](BT_CH10_App/app/src/main/java/edu/arduino/btch10/Protocol.kt) | `.\gradlew.bat testDebugUnitTest assembleRelease` |
| 改 BLE 連線流程 | [`BT_CH10_App/app/src/main/java/edu/arduino/btch10/BleLedClient.kt`](BT_CH10_App/app/src/main/java/edu/arduino/btch10/BleLedClient.kt) | 同上，再上實機測 |
| 改簡報內容、學號、配色 | [`BT_CH10_PPT/src/build_deck.js`](BT_CH10_PPT/src/build_deck.js) | `npm run build`（在 `BT_CH10_PPT/`） |
| 更新繳交檔 | [`繳交_第3組/`](繳交_第3組/) | 重新複製 `BT_CH10_PPT/export/3.pptx`，重新打包 `3.zip` 和 `.rar` |

`BT_CH10_PPT/export/` 和 `繳交_第3組/` 都是產出物，不要手改；改原始碼後重新產生。
