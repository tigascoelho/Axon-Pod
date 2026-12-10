// device_config.h - Identidade, sessão e formato de gravação.
// Independente da placa: tem de ser igual em todas as versões do pod
// porque a app depende do formato IMURecord e dos estados.

#ifndef DEVICE_CONFIG_H
#define DEVICE_CONFIG_H

#include <Arduino.h>

// ─── Device Identity ─────────────────────────────────────────────
const char* const DEVICE_ID      = "axon-v1-001";
const char* const FIRMWARE_VER   = "1.1.0";

// ─── Amostragem ─────────────────────────────────────────────────
#define IMU_PERIOD_MS            10 // 100Hz

// ─── Bateria (LiPo, independente da placa) ──────────────────────
const int   BATTERY_SAMPLES      = 10;         // readings to average
const float BATTERY_V_MIN        = 3.4f;       // LiPo empty
const float BATTERY_V_MAX        = 4.2f;       // LiPo full

// ─── Storage (LittleFS Binary) ──────────────────────────────────
// Esta struct compacta de 14 bytes grava os dados diretamente na Flash
// sem gastar tempo de processamento a converter para texto (.csv).
// NÃO alterar sem alterar o parser da app.

struct __attribute__((__packed__)) IMURecord {
  int16_t ax, ay, az;   // Aceleração crua (escala configurada para ±16G)
  int16_t gx, gy, gz;   // Giroscópio cru (escala configurada para ±2000 dps)
  uint16_t deltaTime;   // Tempo em milissegundos desde a última leitura
};
static_assert(sizeof(IMURecord) == 14, "IMURecord tem de ter 14 bytes (formato da app)");

// ─── Device States ──────────────────────────────────────────────
enum State { 
  STATE_IDLE,          // Ligado, à espera do comando da App para começar
  STATE_IMU_TRACKING,  // Modo Jogo: Wi-Fi/BLE desligados, a gravar na Flash a 100Hz
  STATE_BLE_SYNC       // Fim do jogo: BLE ligado, a descarregar os bytes para o iPhone
};

#endif
