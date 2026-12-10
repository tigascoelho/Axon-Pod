#include "sensor.h"

void SensorManager::init() {
    Serial.printf("[SENSOR] Inicializando %s...\n", imu_.name());

    imuInitialized_ = imu_.begin();
    if (!imuInitialized_) return;

    Serial.printf("[SENSOR] %s inicializado.\n", imu_.name());
    
    calibrate();
}

void SensorManager::calibrate() {
  const int samples = 200;
  int32_t sumAx = 0, sumAy = 0, sumAz = 0;
  int32_t sumGx = 0, sumGy = 0, sumGz = 0;

  if (!imuInitialized_) return;
  
  Serial.printf("[SENSOR] Calibrando %s...\n", imu_.name());
  // Calibração crua (estática) enquanto o jogador está parado a colocar a caneleira
  for (int i = 0; i < samples; i++) {
    int16_t a[3], g[3];
    imu_.readRaw(a, g);
    
    sumAx += a[0]; sumAy += a[1]; sumAz += a[2];
    sumGx += g[0]; sumGy += g[1]; sumGz += g[2];
    delay(2); // Pequeno delay estável entre amostras de calibração
  }

  axOffset_ = sumAx / samples;
  ayOffset_ = sumAy / samples;
  // O eixo Z estático sente a gravidade da Terra (~1G).
  // Descontamos 1 g (na escala da IMU) no offset.
  azOffset_ = (sumAz / samples) - imu_.accelLsbPerG();

  gxOffset_ = sumGx / samples;
  gyOffset_ = sumGy / samples;
  gzOffset_ = sumGz / samples;
}

bool SensorManager::readRawData(IMURecord &record) {
  if (!imuInitialized_) return false;

  int16_t a[3], g[3];
  if (!imu_.readRaw(a, g)) return false;

  // Aplica os offsets de calibração diretamente nos inteiros e popula a struct binária
  record.ax = a[0] - axOffset_;
  record.ay = a[1] - ayOffset_;
  record.az = a[2] - azOffset_;
  
  record.gx = g[0] - gxOffset_;
  record.gy = g[1] - gyOffset_;
  record.gz = g[2] - gzOffset_;

  return true;
}

void SensorManager::setLowPowerMode(bool enable) {
  if (!imuInitialized_) return;
  imu_.setLowPower(enable);
}
