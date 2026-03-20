/*
 * ================================================================
 *  ESP32 — Monitor de Aire Acondicionado
 *  Compatible con: backend/server.js + database/schema.sql
 * ================================================================
 * Sensores:
 *   - Temperatura : DS18B20 (1-Wire)
 *   - Voltaje AC  : Sensor con transformador + divisor resistivo
 *   - Corriente AC: SCT-013 o ACS712 con bias ~1.65 V
 *
 * Librerías requeridas (instalar desde Gestor de librerías):
 *   - ArduinoJson  (Benoit Blanchon)
 *   - OneWire      (Jim Studt)
 *   - DallasTemperature (Miles Burton)
 * ================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <math.h>

// ── CONFIGURACIÓN ─────────────────────────────────────────────────
// WiFi
const char* WIFI_SSID = "TU_WIFI_SSID";
const char* WIFI_PASS = "TU_WIFI_PASSWORD";

// Backend: URL exacta del endpoint en server.js
const char* API_URL = "https://TU_BACKEND_URL/api/v1/readings";

// Token único de este dispositivo (debe coincidir con devices.device_token en Supabase)
const char* DEVICE_TOKEN = "TOKEN_UNICO_DE_ESTE_ESP32";

// ── PINES ─────────────────────────────────────────────────────────
const int PIN_TEMP        = 4;   // DS18B20 data
const int PIN_VOLTAGE_ADC = 34;  // ADC1 — sensor voltaje AC
const int PIN_CURRENT_ADC = 35;  // ADC1 — sensor corriente AC (SCT-013)

// ── CALIBRACIÓN ADC ──────────────────────────────────────────────-
const float ADC_REF   = 3.3f;
const int   ADC_MAX   = 4095;
const float ADC_MID   = 2048.0f;  // punto medio ~1.65 V con bias resistivo

// Factores de conversión (ajustar con multímetro/pinza en campo)
float VOLTAGE_FACTOR  = 140.0f;   // Vadc_rms -> Vac_rms
float CURRENT_FACTOR  =  30.0f;   // Vadc_rms -> A_rms

// Umbrales de ruido
const float V_MIN_THRESHOLD = 5.0f;
const float I_MIN_THRESHOLD = 0.03f;

// ── TIEMPOS ───────────────────────────────────────────────────────
const unsigned long SEND_INTERVAL_MS  = 10000UL;  // cada 10 s
const unsigned long WIFI_TIMEOUT_MS   = 15000UL;

// ── ESTADO INTERNO ────────────────────────────────────────────────
OneWire       oneWire(PIN_TEMP);
DallasTemperature tempSensor(&oneWire);

float energyWh     = 0.0f;
unsigned long lastSendMs   = 0;
unsigned long lastEnergyMs = 0;

// ─────────────────────────────────────────────────────────────────
// Mide el valor RMS de la señal AC en un pin ADC.
// Necesita que el sensor tenga bias ~1.65 V (punto medio del ADC).
// ─────────────────────────────────────────────────────────────────
float measureRmsOnPin(int pin, int samples = 800, int delayUs = 250) {
  double sumSq = 0.0;

  for (int i = 0; i < samples; i++) {
    float centered = (float)analogRead(pin) - ADC_MID;
    sumSq += centered * centered;
    delayMicroseconds(delayUs);
  }

  float adcRms    = sqrtf((float)(sumSq / samples));
  float voltsAtAdc = (adcRms / (float)ADC_MAX) * ADC_REF;
  return voltsAtAdc;
}

// ─────────────────────────────────────────────────────────────────
// Lee temperatura del DS18B20. Devuelve NaN si falla.
// ─────────────────────────────────────────────────────────────────
float readTemperatureC() {
  tempSensor.requestTemperatures();
  float t = tempSensor.getTempCByIndex(0);
  return (t == DEVICE_DISCONNECTED_C) ? NAN : t;
}

// ─────────────────────────────────────────────────────────────────
// Conecta al WiFi con timeout.
// ─────────────────────────────────────────────────────────────────
bool connectWiFi(unsigned long timeoutMs = WIFI_TIMEOUT_MS) {
  if (WiFi.status() == WL_CONNECTED) return true;

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - start) < timeoutMs) {
    delay(300);
  }

  bool ok = WiFi.status() == WL_CONNECTED;
  Serial.println(ok ? "[WiFi] Conectado: " + WiFi.localIP().toString() : "[WiFi] Sin conexión");
  return ok;
}

// ─────────────────────────────────────────────────────────────────
// Envía una lectura al backend (server.js POST /api/v1/readings).
// El JSON emitido debe coincidir con lo que espera server.js.
// ─────────────────────────────────────────────────────────────────
bool sendReading(float tempC, float voltageV, float currentA,
                 float powerW, float energyWhTotal) {

  if (WiFi.status() != WL_CONNECTED) return false;

  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  http.setTimeout(8000);

  // Construir JSON compatible con server.js
  StaticJsonDocument<256> doc;
  if (!isnan(tempC))       doc["temperature_c"]   = roundf(tempC * 100) / 100.0f;
  doc["voltage_v"]         = roundf(voltageV * 100) / 100.0f;
  doc["current_a"]         = roundf(currentA * 1000) / 1000.0f;
  doc["power_w"]           = roundf(powerW * 100) / 100.0f;
  doc["energy_wh_accum"]   = roundf(energyWhTotal * 1000) / 1000.0f;

  String payload;
  serializeJson(doc, payload);

  int code = http.POST(payload);
  http.end();

  Serial.printf("[HTTP] code=%d\n", code);
  return (code == 201);
}

// ─────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(500);

  // Configurar ADC
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_VOLTAGE_ADC, ADC_11db);
  analogSetPinAttenuation(PIN_CURRENT_ADC, ADC_11db);

  // Iniciar sensor temperatura
  tempSensor.begin();

  // Conectar WiFi
  connectWiFi();

  lastSendMs   = millis();
  lastEnergyMs = millis();
}

// ─────────────────────────────────────────────────────────────────
void loop() {
  // Reconexión automática
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi(5000);
  }

  unsigned long now = millis();

  if (now - lastSendMs >= SEND_INTERVAL_MS) {
    lastSendMs = now;

    // 1. Temperatura
    float tempC = readTemperatureC();

    // 2. RMS de voltaje y corriente
    float vRms = measureRmsOnPin(PIN_VOLTAGE_ADC);
    float iRms = measureRmsOnPin(PIN_CURRENT_ADC);

    // 3. Convertir con factores de calibración
    float voltageV = vRms * VOLTAGE_FACTOR;
    float currentA = iRms * CURRENT_FACTOR;

    // 4. Filtro de ruido
    if (voltageV < V_MIN_THRESHOLD) voltageV = 0.0f;
    if (currentA < I_MIN_THRESHOLD) currentA = 0.0f;

    // 5. Potencia (W) — sin factor de potencia (agregar FP según sensor)
    float powerW = voltageV * currentA;

    // 6. Energía acumulada (Wh)
    float dtHours   = (now - lastEnergyMs) / 3600000.0f;
    lastEnergyMs    = now;
    energyWh       += powerW * dtHours;

    Serial.printf("T=%.2f°C  V=%.2fV  I=%.3fA  P=%.2fW  E=%.3fWh\n",
                  tempC, voltageV, currentA, powerW, energyWh);

    // 7. Enviar al backend
    if (!sendReading(tempC, voltageV, currentA, powerW, energyWh)) {
      Serial.println("[WARN] No se pudo enviar la lectura");
    }
  }

  delay(50);
}
