# Firmware — SensorManager (MPU6050)

> Fonte: `sensor.h`, `sensor.cpp`

---

## Responsabilidade

Interface com o IMU físico (MPU6050 via I2C). Inicializa, calibra, e devolve
amostras cruas (já com offset de calibração aplicado) para o `SessionManager`
gravar.

---

## Inicialização (`init()`)

1. `Wire.begin(21, 22)` — pinos SDA/SCL do ESP32 (a confirmar se são fixos ou
   configuráveis via `config.h`).
2. Verifica presença do dispositivo em `0x68` (endereço I2C standard do MPU6050).
3. Lê registo `WHO_AM_I` (`0x75`) e aceita `0x68`, `0x70` ou `0x72` — ou seja,
   o firmware já foi escrito a pensar em suportar **clones do MPU6050**, não só
   o chip original. Útil de saber se aparecerem problemas de deteção com
   hardware de fornecedores diferentes.
4. Configura registos (`configureRegisters()`).
5. Corre `calibrate()` automaticamente no fim do `init()` — nota: `calibrate()`
   é chamado **duas vezes** no total por sessão: uma vez aqui e outra vez em
   `SessionManager::startSession()`. Não é bug (calibrar mais vezes não faz
   mal), mas vale a pena saber que há uma calibração "extra" logo no boot,
   antes de qualquer sessão começar.

## Configuração de registos (`configureRegisters()`)

| Parâmetro | Valor | Porquê (comentado no código) |
|---|---|---|
| Escala acelerómetro | ±16G | Para captar impactos de remates/pisadelas sem saturar |
| Escala giroscópio | ±2000 dps | Para rotações rápidas do pé |
| Sample rate | 100 Hz | `SMPLRT_DIV = 9` sobre gyro output rate de 1kHz (com DLPF ativo) |
| DLPF | 42Hz bandwidth | Reduz ruído de alta frequência (relva/trepidação) sem atrasar o sinal do impacto |

Isto está consistente com o `IMU_PERIOD_MS` a 100Hz usado no `SessionManager`.

## Calibração (`calibrate()`)

- 200 amostras, `delay(2)` entre cada (~400ms de calibração no total).
- Calcula médias e guarda como offset por eixo (`axOffset_`... `gzOffset_`).
- **Assume que o dispositivo está parado durante a calibração** (comentário:
  "enquanto o jogador está parado a colocar a caneleira"). Não há deteção de
  movimento durante a calibração — se o utilizador mexer o pé nesta janela, os
  offsets ficam errados e todas as leituras da sessão saem enviesadas. Não há
  validação nem re-calibração automática se isto acontecer.
- Eixo Z tem tratamento especial: subtrai 2048 LSB (equivalente a 1G na escala
  ±16G) porque em repouso o eixo vertical sente a gravidade da Terra.

### ⚠️ Ponto a validar em campo

Não há forma de saber, a partir dos dados gravados, se a calibração correu bem
(ex.: dispositivo não estava mesmo parado). Se aparecerem sessões com dados
"estranhos" no futuro, esta é uma das primeiras coisas a suspeitar.

## Leitura de dados (`readRawData()`)

- Lê os 6 valores crus via `mpu.getMotion6()`.
- Subtrai os offsets de calibração.
- Popula a struct `IMURecord` (sem `deltaTime` — esse campo é preenchido pelo
  `SessionManager`, não aqui).
- Retorna `false` se o IMU não foi inicializado com sucesso — o
  `SessionManager` já trata este caso (`if (sensorManager_.readRawData(record))`).

## Low power mode

`setLowPowerMode(bool)` liga/desliga o modo sleep do MPU6050
(`mpu.setSleepEnabled()`). Chamado pelo `SessionManager`:
- `false` (acorda) no `startSession()`
- `true` (dorme) no `stopSession()` e `resetSession()`

---

## Ficheiros ainda por trazer

- `config.h` — para confirmar a struct `IMURecord` campo a campo, os pinos
  I2C se forem configuráveis, e outras constantes partilhadas.
- `power_manager.h/.cpp` — última peça do firmware por documentar.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `sensor.h/.cpp` |
