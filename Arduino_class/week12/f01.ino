#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>

struct WiFiCredentials {
    const char* ssid;
    const char* password;
};

WebServer server(80);
String pending_ssid;
String pending_password;
bool connection_pending = false;
bool connecting = false;
unsigned long saved_at = 0;
unsigned long connection_started_at = 0;

const char INDEX_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>

<html Lang="zh-Hant-TW">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>ESP32 WiFi 設定網頁</title>
    </head>
    <body>
        <h1>這個是 ESP32 WiFi 設定網頁</h1>
        <p>目前 Wi-Fi SSID：<span id="current-ssid">讀取中…</span></p>
        <input type="text" id="ssid" placeholder="請輸入 WiFi SSID" maxlength="32"><br>
        <input type="password" id="password" placeholder="請輸入 WiFi 密碼" maxlength="64"><br>
        <button id="save" onclick="saveCredentials()">儲存設定</button>
    </body>

    <script>
        async function updateWifiSsid() {
            const status = document.getElementById('current-ssid');
            try {
                const response = await fetch('/wifi-ssid', { cache: 'no-store' });
                if (!response.ok) {
                    throw new Error('無法取得 Wi-Fi 狀態');
                }
                status.textContent = await response.text();
            } catch (error) {
                status.textContent = '無法取得 Wi-Fi 狀態';
            } finally {
                setTimeout(updateWifiSsid, 2000);
            }
        }

        updateWifiSsid();

        async function saveCredentials() {
            const ssid = document.getElementById('ssid').value;
            const password = document.getElementById('password').value;
            const button = document.getElementById('save');
            button.disabled = true;
            try {
                const response = await fetch('/save', {
                    method: 'POST',
                    body: new URLSearchParams({ ssid, password })
                });
                const message = await response.text();
                if (!response.ok) {
                    throw new Error(message);
                }
                alert(message);
            } catch (error) {
                alert('儲存失敗：' + error.message);
            } finally {
                button.disabled = false;
            }
        }
    </script>
</html>
)rawliteral";

void open_AP(){
    WiFi.mode(WIFI_AP_STA);
    WiFiCredentials credentials = {"ESP32AP", "12345678"};
    if (!WiFi.softAP(credentials.ssid, credentials.password)) {
        Serial.println("無法建立 AP");
        return;
    }
    Serial.print("設定網頁：http://");
    Serial.println(WiFi.softAPIP());
}

void connect_to_wifi(const char* ssid, const char* password){
    WiFi.disconnect();
    WiFi.begin(ssid, password);
    connecting = true;
    connection_started_at = millis();
    Serial.println("正在連線至 Wi-Fi");
}

void handle_save(){
    if (!server.hasArg("ssid") || !server.hasArg("password")) {
        server.send(400, "text/plain; charset=utf-8", "缺少 SSID 或密碼欄位");
        return;
    }

    String ssid = server.arg("ssid");
    String password = server.arg("password");
    bool valid_password = password.isEmpty() ||
                          (password.length() >= 8 && password.length() <= 63);
    if (password.length() == 64) {
        valid_password = true;
        for (size_t i = 0; i < password.length(); i++) {
            const char c = password[i];
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') ||
                  (c >= 'A' && c <= 'F'))) {
                valid_password = false;
                break;
            }
        }
    }
    if (ssid.isEmpty() || ssid.length() > 32 || !valid_password) {
        server.send(400, "text/plain; charset=utf-8",
                    "SSID 需為 1～32 位元組；密碼需為 8～63 位元組、64 位十六進位金鑰，或留空");
        return;
    }

    Preferences preferences;
    if (!preferences.begin("wifi-config", false)) {
        server.send(500, "text/plain; charset=utf-8", "無法開啟設定儲存空間");
        return;
    }
    preferences.putString("ssid", ssid);
    preferences.putString("password", password);
    bool saved = preferences.getString("ssid", "") == ssid &&
                 preferences.isKey("password") &&
                 preferences.getString("password", "") == password;
    preferences.end();
    if (!saved) {
        server.send(500, "text/plain; charset=utf-8", "無法儲存 Wi-Fi 設定");
        return;
    }

    pending_ssid = ssid;
    pending_password = password;
    connection_pending = true;
    saved_at = millis();
    server.send(200, "text/plain; charset=utf-8","Wi-Fi 設定已儲存，即將嘗試連線。");
}

void setup()
{
    Serial.begin(115200);
    open_AP();
    server.on("/", HTTP_GET, []() {
        server.send_P(200, "text/html; charset=utf-8", INDEX_HTML);
    });
    server.on("/save", HTTP_POST, handle_save);
    server.on("/wifi-ssid", HTTP_GET, []() {
        server.sendHeader("Cache-Control", "no-store");
        String ssid = WiFi.status() == WL_CONNECTED
                          ? WiFi.SSID()
                          : String(connecting || connection_pending ? "連線中…" : "未連線");
        server.send(200, "text/plain; charset=utf-8", ssid);
    });
    server.onNotFound([]() {
        server.send(404, "text/plain; charset=utf-8", "找不到此頁面");
    });
    server.begin();

    Preferences preferences;
    if (preferences.begin("wifi-config", true)) {
        pending_ssid = preferences.getString("ssid", "");
        pending_password = preferences.getString("password", "");
        preferences.end();
        connection_pending = !pending_ssid.isEmpty();
        saved_at = millis();
    }
}

void loop()
{
    server.handleClient();

    if (connection_pending && millis() - saved_at >= 500) {
        connection_pending = false;
        connect_to_wifi(pending_ssid.c_str(), pending_password.c_str());
    }
    if (connecting) {
        if (WiFi.status() == WL_CONNECTED) {
            connecting = false;
            Serial.print("Wi-Fi 已連線，IP：");
            Serial.println(WiFi.localIP());
        } else if (millis() - connection_started_at >= 20000) {
            connecting = false;
            WiFi.disconnect();
            Serial.println("Wi-Fi 連線逾時，請透過 AP 重新設定");
        }
    }
}
