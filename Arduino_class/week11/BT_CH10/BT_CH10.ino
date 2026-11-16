#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#if defined(CONFIG_BLUEDROID_ENABLED)
#include <BLE2902.h>
#endif

// =====================================
// BLE UART 標準 UUID (Nordic UART Service)
// =====================================
#define SERVICE_UUID           "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define CHARACTERISTIC_UUID_RX "6E400002-B5A3-F393-E0A9-E50E24DCCA9E"
#define CHARACTERISTIC_UUID_TX "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"
#define BLE_DEVICE_NAME        "ESP32-S3-BLE-54"

// =====================================
// 硬體腳位定義 (參考 CH10_藍芽.ppsx 第 15~17 頁，改為 ESP32-S3 安全腳位)
// =====================================
// 外接 LED (對應教材 pin 13，並同步控制開發板內建 LED_BUILTIN)
constexpr uint8_t LED_PIN = 13;

// 5 個指撥開關 / 按鈕 (INPUT_PULLUP，接地觸發 LOW)，對應教材 button1~button5
// 避開 ESP32-S3 strapping(0,3,45,46)、USB(19,20)、UART(43,44)、Flash/PSRAM(26~37)
constexpr uint8_t NUM_BUTTONS = 5;
constexpr uint8_t BUTTON_PINS[NUM_BUTTONS] = {4, 5, 6, 7, 15};
const char *STUDENT_IDS[NUM_BUTTONS] = {
  "1311432054", // button1 -> "1"
  "1311432026", // button2 -> "2"
  "1311432021", // button3 -> "3"
  "1311432062", // button4 -> "4"
  "1311432000"  // button5 -> "5"
};

// 開發板內建 BOOT 鍵 (GPIO 0)，沒接麵包板開關時可按此鍵輪流送出 "1"~"5" 測試
constexpr uint8_t BOOT_BTN_PIN = 0;
constexpr unsigned long DEBOUNCE_MS = 50;

// =====================================
// BLE 物件與狀態
// =====================================
BLEServer *pServer = nullptr;
BLECharacteristic *pTxCharacteristic = nullptr;

volatile bool deviceConnected = false;
bool oldDeviceConnected = false;
portMUX_TYPE rxMux = portMUX_INITIALIZER_UNLOCKED;
char pendingLedCmd = 0;
bool hasNewRxLog = false;
char lastRxPreview[64] = {0};

// 按鈕去彈跳狀態
struct ButtonState {
  uint8_t pin;
  int lastStableState;
  int lastRawState;
  unsigned long lastChangeMs;
};

ButtonState extButtons[NUM_BUTTONS];
ButtonState bootButton = {BOOT_BTN_PIN, HIGH, HIGH, 0};
uint8_t bootCycleIndex = 0;

// =====================================
// 輔助函式
// =====================================
void setLedState(bool on) {
  digitalWrite(LED_PIN, on ? HIGH : LOW);
#ifdef LED_BUILTIN
  digitalWrite(LED_BUILTIN, on ? HIGH : LOW);
#endif
  Serial.println(on ? "LED 狀態：開 (ON)" : "LED 狀態：關 (OFF)");
}

void sendCodeToPhone(uint8_t index1Based) {
  if (index1Based < 1 || index1Based > NUM_BUTTONS) {
    return;
  }

  char payload[2] = {static_cast<char>('0' + index1Based), '\0'};
  Serial.printf("觸發編號 %s（對應學號：%s）\n", payload, STUDENT_IDS[index1Based - 1]);

  if (!deviceConnected || pTxCharacteristic == nullptr) {
    Serial.println("尚未連線手機，略過 BLE 傳送。");
    return;
  }

  pTxCharacteristic->setValue(reinterpret_cast<uint8_t *>(payload), 1);
  pTxCharacteristic->notify();
  Serial.printf("已透過 BLE Notify 傳送 \"%s\" 給手機！\n", payload);
}

bool updateButtonPressed(ButtonState &btn, unsigned long now) {
  int raw = digitalRead(btn.pin);
  if (raw != btn.lastRawState) {
    btn.lastRawState = raw;
    btn.lastChangeMs = now;
  }

  if ((now - btn.lastChangeMs) >= DEBOUNCE_MS && raw != btn.lastStableState) {
    btn.lastStableState = raw;
    if (btn.lastStableState == LOW) {
      return true;
    }
  }
  return false;
}

// =====================================
// BLE 連線與寫入回呼
// =====================================
class MyServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *pSrv) override {
    deviceConnected = true;
    Serial.println("手機 BLE 已連線！");
  }

  void onDisconnect(BLEServer *pSrv) override {
    deviceConnected = false;
    Serial.println("手機 BLE 已斷線！");
  }
};

class MyCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *pCharacteristic) override {
    String rxValue = pCharacteristic->getValue();
    if (rxValue.length() == 0) {
      return;
    }

    size_t copyLen = rxValue.length();
    if (copyLen >= sizeof(lastRxPreview)) {
      copyLen = sizeof(lastRxPreview) - 1;
    }

    char detectedCmd = 0;
    for (size_t i = 0; i < rxValue.length(); i++) {
      char c = rxValue[i];
      if (c == 'a' || c == 'A' || c == 'b' || c == 'B') {
        detectedCmd = (c == 'a' || c == 'A') ? 'a' : 'b';
      }
    }

    portENTER_CRITICAL(&rxMux);
    memcpy(lastRxPreview, rxValue.c_str(), copyLen);
    lastRxPreview[copyLen] = '\0';
    hasNewRxLog = true;
    if (detectedCmd != 0) {
      pendingLedCmd = detectedCmd;
    }
    portEXIT_CRITICAL(&rxMux);
  }
};

// =====================================
// 初始化
// =====================================
void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(LED_PIN, OUTPUT);
#ifdef LED_BUILTIN
  pinMode(LED_BUILTIN, OUTPUT);
#endif
  setLedState(false);

  unsigned long now = millis();
  for (uint8_t i = 0; i < NUM_BUTTONS; i++) {
    pinMode(BUTTON_PINS[i], INPUT_PULLUP);
    int state = digitalRead(BUTTON_PINS[i]);
    extButtons[i] = {BUTTON_PINS[i], state, state, now};
  }
  pinMode(BOOT_BTN_PIN, INPUT_PULLUP);
  int bootState = digitalRead(BOOT_BTN_PIN);
  bootButton = {BOOT_BTN_PIN, bootState, bootState, now};

  Serial.println();
  Serial.println("==============================");
  Serial.println("ESP32-S3 CH10 BLE 實作");
  Serial.println("==============================");

  if (!BLEDevice::init(BLE_DEVICE_NAME)) {
    Serial.println("錯誤：BLE 初始化失敗！");
    return;
  }

  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MyServerCallbacks());

  BLEService *pService = pServer->createService(SERVICE_UUID);

  pTxCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID_TX,
    BLECharacteristic::PROPERTY_NOTIFY
  );
#if defined(CONFIG_BLUEDROID_ENABLED)
  pTxCharacteristic->addDescriptor(new BLE2902());
#endif

  BLECharacteristic *pRxCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID_RX,
    BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR
  );
  pRxCharacteristic->setCallbacks(new MyCallbacks());

  if (!pService->start()) {
    Serial.println("錯誤：BLE Service 啟動失敗！");
    return;
  }

  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(true);
  pAdvertising->setMinPreferred(0x06);
  pAdvertising->setMaxPreferred(0x12);

  if (!pAdvertising->start()) {
    Serial.println("錯誤：BLE 廣播啟動失敗！");
    return;
  }

  Serial.println("BLE 初始化完成！");
  Serial.printf("裝置名稱：%s\n", BLE_DEVICE_NAME);
  Serial.printf("BLE MAC ：%s\n", BLEDevice::getAddress().toString().c_str());
  Serial.println("操作說明：");
  Serial.println("  1. 手機傳 'a' 開燈、傳 'b' 關燈 (GPIO 13 + 內建 LED)");
  Serial.println("  2. 外接按鈕 GPIO 4,5,6,7,15 觸發會回傳 \"1\"~\"5\"");
  Serial.println("  3. 按板載 BOOT 鍵 (GPIO 0) 或序列埠輸入 1~5 可模擬回傳");
  Serial.println("等待手機連線...");
}

// =====================================
// 主迴圈
// =====================================
void loop() {
  // 1. 斷線後重新廣播
  if (!deviceConnected && oldDeviceConnected) {
    delay(300);
    BLEDevice::startAdvertising();
    Serial.println("重新廣播，等待手機連線...");
    oldDeviceConnected = false;
  }
  if (deviceConnected && !oldDeviceConnected) {
    oldDeviceConnected = true;
  }

  // 2. 在主迴圈安全執行從 BLE 收到的 LED 指令
  bool printRx = false;
  char rxCopy[64] = {0};
  char cmd = 0;

  portENTER_CRITICAL(&rxMux);
  if (hasNewRxLog) {
    hasNewRxLog = false;
    printRx = true;
    memcpy(rxCopy, lastRxPreview, sizeof(rxCopy));
  }
  if (pendingLedCmd != 0) {
    cmd = pendingLedCmd;
    pendingLedCmd = 0;
  }
  portEXIT_CRITICAL(&rxMux);

  if (printRx) {
    Serial.printf("收到手機資料：%s\n", rxCopy);
  }
  if (cmd != 0) {
    setLedState(cmd == 'a');
  }

  // 3. 偵測 5 個外接開關 / 按鈕 (按下或撥至 ON 接地時送出 "1"~"5")
  unsigned long now = millis();
  for (uint8_t i = 0; i < NUM_BUTTONS; i++) {
    if (updateButtonPressed(extButtons[i], now)) {
      sendCodeToPhone(i + 1);
    }
  }

  // 4. 偵測板載 BOOT 鍵 (沒接麵包板時方便直接測試回傳 "1"~"5")
  if (updateButtonPressed(bootButton, now)) {
    bootCycleIndex = (bootCycleIndex % NUM_BUTTONS) + 1;
    sendCodeToPhone(bootCycleIndex);
  }

  // 5. 也可從序列埠監控視窗輸入 a/b 或 1~5 測試
  while (Serial.available() > 0) {
    char c = static_cast<char>(Serial.read());
    if (c == 'a' || c == 'A') {
      setLedState(true);
    } else if (c == 'b' || c == 'B') {
      setLedState(false);
    } else if (c >= '1' && c <= '5') {
      sendCodeToPhone(static_cast<uint8_t>(c - '0'));
    }
  }

  delay(10);
}
