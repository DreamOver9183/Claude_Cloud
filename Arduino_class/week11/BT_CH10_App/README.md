# BT_CH10 App

用手機控制 ESP32-S3 上 LED 的 Android App，搭配韌體 [`../BT_CH10/BT_CH10.ino`](../BT_CH10/BT_CH10.ino)，透過 BLE 的 Nordic UART Service 連線。功能對應教材 `CH10_藍芽.ppsx` 示範影片：

- 從清單挑選裝置連線
- 點大圓鈕開燈或關燈（綠色是開，紅色是關）
- 語音控制：說「開」或「關」
- 撥動板子上的開關（或按 BOOT 鍵）時，手機顯示學號並唸出來

原生 Kotlin 加 Jetpack Compose，單一畫面，沒有第三方套件。release APK 約 1.8 MB。

| 檔案 | 內容 |
| :-- | :-- |
| `app/src/main/java/edu/arduino/btch10/Protocol.kt` | UUID、學號表、語音和 Notify 解析（純函式，有單元測試） |
| `.../BleLedClient.kt` | 掃描、連線、開啟通知、寫入 `a`/`b`、接收 `1`～`5` |
| `.../LedViewModel.kt` | 畫面狀態、TTS、一次性提示 |
| `.../MainActivity.kt` | 權限、開藍牙、系統語音辨識框 |
| `.../LedScreen.kt` | Compose 畫面 |
| `app/src/test/.../ProtocolTest.kt` | 單元測試 |

## 建置

需要 Android Studio（使用它內建的 JBR），以及位於 `%LOCALAPPDATA%\Android\Sdk` 的 Android SDK。用 Android Studio 開啟這個資料夾就能 build。用命令列（PowerShell）的話：

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat testDebugUnitTest assembleDebug lintDebug assembleRelease
```

- `local.properties` 不進 git。換電腦時，用 Android Studio 開一次專案就會自動產生，或自己寫一行 `sdk.dir=...`。
- release 版用 **debug 金鑰**簽章（這是課堂專案，不上架），所以 release APK 可以直接安裝。

## 安裝

手機要開啟 USB 偵錯並接上電腦：

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r app\build\outputs\apk\release\app-release.apk
```

## 操作

1. 板子燒好 `BT_CH10.ino` 並通電。如果 nRF Connect 正連著板子，**要先按 DISCONNECT**，因為板子同一時間只能連一支手機。
2. 打開 App，按「掃描裝置」。第一次會要求「鄰近裝置」權限，藍牙沒開時也會請你打開。
3. 清單出現 `ESP32-S3-BLE-54` 後點一下就會連線，掃描 10 秒後會自動停止。連線中可以按右上角的「取消」。
4. 連上後：
   - **點大圓鈕**切換開燈和關燈。剛連上時狀態未知，圓鈕是灰色的，點一下會開燈。
   - **語音控制**：會跳出系統語音框，說「開」或「關」。如果聽到「開關」這種兩個字都有的話，不會送出任何指令。
   - **學號播報**：撥動板子的開關 1～5，或按 BOOT 鍵，畫面會顯示學號並唸出來。可以按「再唸一次」。
5. 右上角的「斷開」會中斷連線，之後重新掃描就能再連。

## 已知限制

- 語音辨識使用 Google 語音服務，需要網路，或先下載中文（台灣）離線語音包。
- TTS 需要手機有中文語音資料。缺少時 App 會提示到設定安裝。
- LED 狀態以 App 最後一次寫入成功的值為準，韌體不會回報 LED 狀態。
- 不會自動重連，也沒有背景服務。
- 下面兩條路徑沒有列入自動驗收，只透過 code review 和手動試做確認：
  - 「這台裝置不是 BT_CH10 韌體」：掃描已經用 NUS UUID 過濾，正常操作不會走到。
  - 「連線中」按「取消」：實機大約 1 秒就連上，很難用 adb 攔截。手動試做方式：板子斷電後點清單裡的裝置，畫面會停在「連線中」，按「取消」應回到「未連線」。
