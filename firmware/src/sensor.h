// sensor.h - Gestor do sensor de movimento (independente da IMU concreta).
//
// Recebe uma Imu (ex. ImuMpu6050) e trata da calibração e da conversão
// para o IMURecord. Trocar de IMU = passar outra implementação no main.cpp.

#ifndef SENSOR_H
#define SENSOR_H

#include <Arduino.h>
#include "config.h"
#include "imu.h"

class SensorManager {
public:
    explicit SensorManager(Imu& imu) : imu_(imu) {}

    // ─── Métodos Públicos do Ciclo de Vida ───
    void init();
    bool isReady() const { return imuInitialized_; }
    void calibrate();
    
    // ─── Leitura Otimizada para Modo Jogo (Binário) ───
    // Lê os dados crús diretamente para a struct de 14 bytes (device_config.h)
    bool readRawData(IMURecord &record);
    
    // Põe a IMU em standby de baixo consumo (ou acorda-a)
    void setLowPowerMode(bool enable);

private:
    Imu& imu_;
    bool imuInitialized_ = false;

    // Valores de calibração guardados internamente
    int16_t axOffset_ = 0, ayOffset_ = 0, azOffset_ = 0;
    int16_t gxOffset_ = 0, gyOffset_ = 0, gzOffset_ = 0;
};

#endif
