// board_config.h - Tudo o que depende da placa (pinos, endereços, ADC).
//
// A placa é escolhida no platformio.ini com um build flag:
//   -D AXON_BOARD_ESP32       -> ESP32 DevKit + MPU-6050 externo (atual)
//   -D AXON_BOARD_XIAO_SENSE  -> Seeed XIAO nRF52840 Sense (port futuro)
//
// O resto do firmware não deve usar números de pinos diretamente:
// usa sempre as constantes deste ficheiro.

#ifndef BOARD_CONFIG_H
#define BOARD_CONFIG_H

#include <Arduino.h>

#if defined(AXON_BOARD_ESP32)

// ─── IMU (MPU-6050 externo em I2C) ──────────────────────────────
const int      IMU_I2C_SDA_PIN    = 21;
const int      IMU_I2C_SCL_PIN    = 22;
const uint32_t IMU_I2C_CLOCK_HZ   = 100000;
const uint8_t  IMU_I2C_ADDR       = 0x68;

// ─── Bateria ────────────────────────────────────────────────────
const int   BATTERY_PIN           = 36;       // GPIO36 (ADC1_CH0, VP)
const int   BATTERY_ADC_BITS      = 12;
const float BATTERY_ADC_MAX       = 4095.0f;  // (1 << BATTERY_ADC_BITS) - 1
const float BATTERY_ADC_VREF      = 3.3f;
// Divisor de tensão: 2.0 para um divisor 50/50, 1.0 se ler a célula diretamente.
const float BATTERY_DIVIDER       = 2.0f;

#elif defined(AXON_BOARD_XIAO_SENSE)

// TODO(port XIAO): preencher quando a placa chegar e confirmar com o
// esquema da Seeed. Notas para o port:
//  - A IMU (LSM6DS3TR-C) é integrada na Sense, no barramento I2C interno
//    (Wire1 no core Seeed nRF52), endereço 0x6A. Tem um pino próprio de
//    alimentação (PIN_LSM6DS3TR_C_POWER) que tem de ir a HIGH antes do begin().
//  - A bateria lê-se pelo divisor interno (PIN_VBAT, ativado com VBAT_ENABLE
//    a LOW). Nunca pôr VBAT_ENABLE a HIGH com a LiPo ligada.
#error "AXON_BOARD_XIAO_SENSE ainda não implementado (ver TODO em board_config.h)"

#else
#error "Nenhuma placa definida: adiciona -D AXON_BOARD_ESP32 (ou outra) aos build_flags"
#endif

#endif
