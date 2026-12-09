---
id: Arduino_class
summary: 嵌入式系統（Arduino／ESP32）課堂作業，依週次分資料夾
tech: [Arduino C++, Kotlin, Node]
entry: [week11/README.md]
status: active
depends: []
---

# Arduino_class

嵌入式系統課的作業和教材，每週一個資料夾。資料夾名稱沿用課堂習慣（`Arduino_class`、`weekNN`），沒有改成 kebab-case。

| 週次 | 路徑 | 內容 |
| --- | --- | --- |
| Week 11 | [`week11/`](week11/) | CH10 藍牙：手機用語音與按鈕控制 ESP32-S3 的 LED（BLE 韌體、Android App、報告簡報、第 3 組繳交檔） |
| Week 12 | [`week12/`](week12/) | ESP32 Wi-Fi 配網：開 AP 提供設定網頁，Wi-Fi 帳密存在 Preferences，不寫死在程式裡（`f01.ino`、簡報、示範影片、`作業說明.txt`） |

## 注意事項

- 板子是 ESP32-S3，只支援 BLE，所以教材裡的 HC-06（傳統藍牙）範例都改寫成 BLE 的 Nordic UART Service。
- 教材原檔（`.ppsx`）放在各週資料夾，repo 是私人的，不要改成公開。
