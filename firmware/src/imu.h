// imu.h - Interface abstrata para a IMU do pod.
//
// Cada sensor (MPU-6050 no ESP32, LSM6DS3TR-C na XIAO Sense) implementa
// esta classe. O SensorManager só conhece esta interface, por isso trocar
// de IMU não mexe na sessão, na gravação nem no BLE.
//
// Contrato: readRaw() devolve contagens cruas (sem offsets) já na escala
// do IMURecord: acelerómetro a ±16 g e giroscópio a ±2000 dps.

#ifndef IMU_H
#define IMU_H

#include <Arduino.h>

class Imu {
public:
    virtual ~Imu() = default;

    // Liga e configura o sensor (escalas, taxa, filtro). true se respondeu.
    virtual bool begin() = 0;

    // Lê uma amostra crua: accel[3] = ax, ay, az; gyro[3] = gx, gy, gz.
    virtual bool readRaw(int16_t accel[3], int16_t gyro[3]) = 0;

    // true = standby de baixo consumo, false = acordado.
    virtual void setLowPower(bool enable) = 0;

    // Contagens por 1 g na escala configurada (usado na calibração).
    virtual int16_t accelLsbPerG() const = 0;

    // Nome curto para logs, ex. "MPU6050".
    virtual const char* name() const = 0;
};

#endif
