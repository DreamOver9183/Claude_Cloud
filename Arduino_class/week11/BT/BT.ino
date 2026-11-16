
#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// =====================================
// BLE UART 標準 UUID
// =====================================
#define SERVICE_UUID \
  "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"

#define CHARACTERISTIC_UUID_RX \
  "6E400002-B5A3-F393-E0A9-E50E24DCCA9E"

#define CHARACTERISTIC_UUID_TX \
  "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"

// =====================================
// BLE 物件
// =====================================
BLEServer *pServer = nullptr;
BLECharacteristic *pTxCharacteristic = nullptr;

bool deviceConnected = false;
bool oldDeviceConnected = false;

// =====================================
// BLE 連線事件
// =====================================
class MyServerCallbacks : public BLEServerCallbacks {

  void onConnect(BLEServer *pServer) override {
    deviceConnected = true;
    Serial.println("手機 BLE 已連線！");
  }

  void onDisconnect(BLEServer *pServer) override {
    deviceConnected = false;
    Serial.println("手機 BLE 已斷線！");
  }
};

// =====================================
// 接收手機傳來的資料
// =====================================
class MyCallbacks : public BLECharacteristicCallbacks {

  void onWrite(BLECharacteristic *pCharacteristic) override {

    String rxValue = pCharacteristic->getValue();

    if (rxValue.length() > 0) {

      Serial.print("收到手機資料：");
      Serial.println(rxValue);

      // 將收到的資料回傳手機
      if (deviceConnected) {
        pTxCharacteristic->setValue(
          (uint8_t *)rxValue.c_str(),
          rxValue.length()
        );

        pTxCharacteristic->notify();

        Serial.println("資料已回傳手機！");
      }
    }
  }
};

// =====================================
// 初始化
// =====================================
void setup() {

  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("==============================");
  Serial.println("ESP32-S3 BLE UART Test");
  Serial.println("==============================");

  // 初始化 BLE 裝置名稱
  BLEDevice::init("ESP32-S3-BLE-54");

  // 建立 BLE Server
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MyServerCallbacks());

  // 建立 BLE Service
  BLEService *pService =
    pServer->createService(SERVICE_UUID);

  // TX：ESP32 傳送資料給手機
  pTxCharacteristic =
    pService->createCharacteristic(
      CHARACTERISTIC_UUID_TX,
      BLECharacteristic::PROPERTY_NOTIFY
    );

  // 通知描述元，供手機開啟通知
  pTxCharacteristic->addDescriptor(new BLE2902());

  // RX：手機寫入資料給 ESP32
  BLECharacteristic *pRxCharacteristic =
    pService->createCharacteristic(
      CHARACTERISTIC_UUID_RX,
      BLECharacteristic::PROPERTY_WRITE |
      BLECharacteristic::PROPERTY_WRITE_NR
    );

  pRxCharacteristic->setCallbacks(new MyCallbacks());

  // 啟動 Service
  pService->start();

  // 開始廣播，等待手機連線
  BLEAdvertising *pAdvertising =
    BLEDevice::getAdvertising();

  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(true);

  BLEDevice::startAdvertising();

  Serial.println("BLE 初始化完成！");
  Serial.println("裝置名稱：ESP32-S3-BLE-54");
  Serial.println("等待手機連線...");
}

// =====================================
// 主迴圈
// =====================================
void loop() {

  // 斷線後重新開始廣播
  if (!deviceConnected && oldDeviceConnected) {

    delay(300);

    BLEDevice::startAdvertising();

    Serial.println("重新廣播，等待手機連線...");

    oldDeviceConnected = false;
  }

  if (deviceConnected && !oldDeviceConnected) {
    oldDeviceConnected = true;
  }

  // 讓 BLE 背景工作正常執行
  delay(10);
}

