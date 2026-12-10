#include "imu_mpu6050.h"
#include "board_config.h"
#include <MPU6050.h>
#include <Wire.h>

// Instância estática privada dentro do ficheiro de implementação
static MPU6050 mpu(IMU_I2C_ADDR);

// Funções utilitárias mantidas como estáticas privadas (escopo local)
static bool i2cDevicePresent(uint8_t i2cAddr) {
  Wire.beginTransmission(i2cAddr);
  return Wire.endTransmission() == 0;
}

static bool readWhoAmIByte(uint8_t i2cAddr, uint8_t *out) {
  Wire.beginTransmission(i2cAddr);
  Wire.write(0x75);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(i2cAddr, (uint8_t)1) != 1) return false;
  *out = Wire.read();
  return true;
}

bool ImuMpu6050::begin() {
    Wire.begin(IMU_I2C_SDA_PIN, IMU_I2C_SCL_PIN);
    Wire.setClock(IMU_I2C_CLOCK_HZ);
    delay(20);

    if (!i2cDevicePresent(IMU_I2C_ADDR)) {
        Serial.printf("[SENSOR] Dispositivo I2C não encontrado em 0x%02X.\n", IMU_I2C_ADDR);
        return false;
    }

    mpu.initialize();

    uint8_t who = 0;
    if (!readWhoAmIByte(IMU_I2C_ADDR, &who)) {
        Serial.println("[SENSOR] Erro ao ler WHO_AM_I.");
        return false;
    }

    Serial.printf("[SENSOR] WHO_AM_I = 0x%02X\n", who);

    // Aceita tanto o original como os clones
    if (who != 0x68 && who != 0x70 && who != 0x72) {
        Serial.println("[SENSOR] Sensor desconhecido.");
        return false;
    }

    configureRegisters();
    return true;
}

void ImuMpu6050::configureRegisters() {
  // 1. Escala de Aceleração: ±16G (Crucial para impactos de remates e pisadelas)
  mpu.setFullScaleAccelRange(MPU6050_ACCEL_FS_16);
  
  // 2. Escala de Giroscópio: ±2000 dps (Graus por segundo - para rotações rápidas do pé)
  mpu.setFullScaleGyroRange(MPU6050_GYRO_FS_2000);
  
  // 3. Taxa de Amostragem (Sample Rate) para 100Hz:
  // Formula: Sample Rate = Gyro Output Rate / (1 + SMPLRT_DIV)
  // Com o DLPF ativo, o Gyro Output Rate é 1kHz (1000Hz).
  // Para obter 100Hz: 1000 / (1 + 9) = 100. Logo, o divisor é 9.
  mpu.setRate(9);
  
  // 4. Digital Low Pass Filter (DLPF): BW de 42Hz reduz o ruído de alta frequência 
  // da relva/trepidação sem atrasar o sinal mecânico do impacto.
  mpu.setDLPFMode(MPU6050_DLPF_BW_42);
}

bool ImuMpu6050::readRaw(int16_t accel[3], int16_t gyro[3]) {
  mpu.getMotion6(&accel[0], &accel[1], &accel[2], &gyro[0], &gyro[1], &gyro[2]);
  return true;
}

void ImuMpu6050::setLowPower(bool enable) {
  // Coloca o MPU6050 em modo de hibernação profunda (Sleep) ou acorda-o
  mpu.setSleepEnabled(enable);
}
