# Firmware — config.h (constantes partilhadas)

> Fonte: `config.h`

---

## Identidade do dispositivo

- `DEVICE_ID = "axon-v1-001"` — ⚠️ **definido mas não usado** em lado nenhum do
  código visto até agora. O nome BLE anunciado é o literal `"axon pod"`
  hardcoded em `ble_server.cpp`, não este `DEVICE_ID`. Se a intenção é
  identificar dispositivos diferentes (ex.: vários pods, um por jogador), isto
  precisa de ser ligado ao advertising/nome BLE.
- `FIRMWARE_VER = "1.1.0"` — também não vi onde é exposto à app (nem na Status
  characteristic, nem em nenhum comando). Se a app precisar de saber a versão
  do firmware (ex.: para compatibilidade de protocolo), não há forma atual de
  a obter via BLE.

## Timing

- `IMU_PERIOD_MS = 10` (100Hz) — confirma o valor assumido em `session-manager.md`.

## Bateria

| Constante | Valor | Nota |
|---|---|---|
| `BATTERY_PIN` | GPIO36 (ADC1_CH0) | |
| `BATTERY_SAMPLES` | 10 | média simples, sem filtro de outliers |
| `BATTERY_V_MIN` | 3.4V | LiPo "vazia" |
| `BATTERY_V_MAX` | 4.2V | LiPo "cheia" |
| `BATTERY_DIVIDER` | 2.0 | assume divisor resistivo 50/50 |

### ⚠️ Limitação conhecida (não é bug, é decisão de design a rever)

O mapeamento voltagem → percentagem é **linear** (`power_manager.cpp`). LiPo
não descarrega linearmente — a curva real é bastante plana entre ~3.7V e
~4.1V e cai a pique perto do fim. Na prática isto normalmente significa que a
percentagem apresentada fica "presa" nos 70-90% durante a maior parte da
descarga e cai rápido no fim. Aceitável para uma v1/MVP, mas vale a pena
substituir por uma curva de descarga (lookup table) antes de confiares na
percentagem para decisões de produto (ex.: avisos de bateria fraca no meio de
um jogo).

## Deteção de movimento / analytics — ⚠️ definidas mas **não usadas** no firmware atual

Este bloco de constantes existe em `config.h` mas **não aparece usado em
nenhum dos ficheiros vistos até agora** (`sensor.cpp`, `session_manager.cpp`,
`power_manager.cpp`, `main.cpp`):

| Constante | Valor | Objetivo aparente |
|---|---|---|
| `STEP_THRESHOLD` | 25.0 m/s² | deteção de passo |
| `MIN_CONSECUTIVE` | 3 | debounce de deteção de passo |
| `MIN_STEPS_TO_START` | 10 | auto-start de sessão por movimento |
| `STEP_COOLDOWN_MS` | 200 | debounce entre passos |
| `STEP_LENGTH` | 0.85 m | para estimar distância percorrida |
| `IMPACT_THRESHOLD` | 78.4 m/s² | deteção de impacto (remate/pisadela) |
| `ZONE_LOW_MAX` / `ZONE_MED_MAX` | 5 / 12 km/h | zonas de intensidade |
| `SPRINT_SPEED_THRESHOLD` | 19 km/h | deteção de sprint |
| `READINGS_PER_PERIOD` | 1000 (=10s a 100Hz) | janela de cálculo de velocidade |
| `SPRINT_MIN_PERIODS` | 1 | duração mínima para contar sprint |
| `INACTIVITY_TIMEOUT` | 180000 ms (o comentário diz "30s" mas o valor é 180000 = **3 minutos**, não 30s — **discrepância no comentário, confirmar qual está certo**) | auto-stop por inatividade |

Isto bate certo com a "Session analytics" da Fase 3 do roadmap do projeto —
mas levanta uma decisão de arquitetura que vale a pena tomar
**explicitamente e cedo**, antes de implementares:

> **Estes cálculos (passos, sprints, zonas, impactos) vão correr no firmware
> (ESP32, em tempo real) ou na app (pós-processamento dos dados crus
> sincronizados)?**

Firmware ganha em bateria/latência, mas complica o firmware e exige recalibrar
constantes no dispositivo. App ganha em flexibilidade (podes mudar algoritmos
sem reflash), mas exige teres todos os dados crus (o que já tens, via
`IMURecord`). Como as constantes já estão em `config.h` mas nada as usa, isto
parece uma decisão ainda por tomar — não uma feature a meio.

## Struct `IMURecord` (definição oficial, confirma o que estava documentado como hipótese)

```cpp
struct __attribute__((__packed__)) IMURecord {
  int16_t ax, ay, az;   // ±16G
  int16_t gx, gy, gz;   // ±2000 dps
  uint16_t deltaTime;   // ms desde a última leitura
};
```

⚠️ **Nota para quem vai escrever o parser no frontend:** a ordem real dos
campos é `ax, ay, az, gx, gy, gz, deltaTime` — **`deltaTime` vem no fim**, não
no início como o `session-recorder.md` assumia antes de ver este ficheiro (a
suposição anterior, por analogia com o uso no código, tinha o deltaTime
primeiro — **isto estava errado, corrigir ao implementar o parser**). O
`__attribute__((packed))` confirma que não há padding do compilador a
considerar — os 14 bytes são exatamente estes campos, por esta ordem.

## Estados (`enum State`)

Confirma os 3 estados já documentados: `STATE_IDLE`, `STATE_IMU_TRACKING`,
`STATE_BLE_SYNC`. Não há quarto estado (ex.: erro, bateria crítica) — qualquer
tratamento desses casos, se existir, é feito fora da máquina de estados
principal.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `config.h` |
