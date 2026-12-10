// imu_mpu6050.h - Implementação da interface Imu para o MPU-6050 (ESP32).

#ifndef IMU_MPU6050_H
#define IMU_MPU6050_H

#include "imu.h"

class ImuMpu6050 : public Imu {
public:
    bool begin() override;
    bool readRaw(int16_t accel[3], int16_t gyro[3]) override;
    void setLowPower(bool enable) override;
    // ±16 g -> 2048 LSB/g (datasheet MPU-6000/6050, tabela 6.2)
    int16_t accelLsbPerG() const override { return 2048; }
    const char* name() const override { return "MPU6050"; }

private:
    void configureRegisters();
};

#endif
