# Firmware — SessionManager

> Fonte: `session_manager.h`, `session_manager.cpp`
> Depende de: `PowerManager`, `SensorManager`, `SessionRecorder` (ainda não documentados)

---

## Responsabilidade

Orquestra o ciclo de vida de uma sessão de gravação: liga/desliga o sensor,
pede mudanças de estado ao `PowerManager`, e delega a escrita real dos dados
ao `SessionRecorder`. Não sabe nada de BLE — é chamado pelo `CommandCallbacks`
(ver `ble-protocol.md`).

---

## Máquina de estados (`State`, definida em `config.h` — a confirmar)

Estados observados no código: `STATE_IDLE`, `STATE_IMU_TRACKING`, `STATE_BLE_SYNC`.
Falta confirmar se existem outros (ex.: erro, low battery) — ver `config.h`.

| Transição | Quando |
|---|---|
| `IDLE → IMU_TRACKING` | `startSession()` bem sucedido |
| `IMU_TRACKING → BLE_SYNC` | `stopSession()` bem sucedido |
| `qualquer → IDLE` | `resetSession()` |

Cada transição chama `powerManager_.requestState(...)` — presumivelmente para
ajustar frequência de CPU / rádio / sensor consoante o estado (a confirmar
quando virmos `PowerManager`).

---

## Amostragem IMU

- Sample rate: **100 Hz** (`IMU_PERIOD_MS`, presumivelmente 10ms — confirmar em `config.h`)
- Em cada ciclo de `update()`, se `sessionRunning_` e em `STATE_IMU_TRACKING`:
  - lê `IMURecord` via `sensorManager_.readRawData()`
  - grava via `sessionRecorder_.record()`
  - `record.deltaTime` guarda o tempo real decorrido desde a última escrita
    (não é sempre exatamente 10ms — útil para reconstruir timing real no
    frontend em vez de assumir 100Hz fixo)

`IMURecord` ainda não visto — precisa de vir de `sensor.h` para completar o
formato binário do ficheiro de sessão.

---

## Geração do Session ID

```cpp
String buf = "AXON_%02d%02d%02d_%03u" // hh:mm:ss (desde o boot) + contador
```

### 🔴 Problema real: o "hh:mm:ss" não é hora real, é tempo desde o boot

`sec = millis() / 1000` — isto é tempo desde que o ESP32 ligou, **não a hora
do dia**. Consequências práticas:

- Duas sessões gravadas em dias diferentes, mas com o dispositivo ligado há
  o mesmo tempo desde o boot, geram **o mesmo ID** (`hh:mm:ss` iguais).
- `sessionCounter_` é um `uint16_t` **em memória, não persistido** — volta a 0
  a cada reset/reboot do ESP32. Isto agrava o problema acima: depois de um
  reboot, é fácil gerar um ID idêntico a uma sessão anterior.
- **Atualização:** confirmado com `session_recorder.cpp` que o ficheiro no
  dispositivo tem **nome fixo** (`/jogo.bin`), não o Session ID — por isso não
  há risco de sobrescrever ficheiros no ESP32 por colisão de ID. O risco real
  passa a ser outro: se duas sessões diferentes chegarem à app com o **mesmo
  ID gerado**, a app pode confundir/mostrar mal duas sessões distintas como se
  fossem a mesma (dependendo de como o frontend usa este ID). Menos grave do
  que pensava inicialmente, mas ainda vale a pena corrigir.

Isto é provavelmente prioritário para uma app que se chama "Axon" e cujo valor
todo está em não perderes dados de sessões de treino. Vale a pena resolver
antes de ires para testes reais em campo — por exemplo, usar um RTC, ou pelo
menos persistir o contador em NVS/SPIFFS entre reboots.

---

## ✅ Atualização: `resetSession()` afinal está bem — não é bug

*(nota anterior corrigida depois de ver `session_recorder.cpp`)*

`SessionRecorder::reset()` chama `stopRecording()` internamente antes de
remover o ficheiro:

```cpp
void SessionRecorder::reset() {
    stopRecording();   // fecha e faz flush do ficheiro em aberto, se existir
    if (LittleFS.exists(SESSION_FILE)) LittleFS.remove(SESSION_FILE);
}
```

Ou seja, mesmo chamado a meio de uma gravação, fecha o ficheiro corretamente
antes de o apagar. Não há risco de corrupção aqui. Bom exemplo de porque vale
a pena confirmar suspeitas com o código antes de as tratar como bugs — ver
`session-recorder.md` para o detalhe completo.

---

## Confirmação do problema já sinalizado em `ble-protocol.md`

`startSession()` e `stopSession()` retornam `bool` (sucesso/falha), mas esse
valor de retorno **morre dentro do `CommandCallbacks::onWrite`** — nunca é
enviado de volta à app. Isto confirma, com código real, o que já se suspeitava:
a app não tem forma de saber se um `START_SESSION` foi ignorado (ex.: sessão já
a correr) ou se falhou (ex.: erro ao criar ficheiro).

---

## Ficheiros ainda por trazer

- ~~`session_recorder.h/.cpp`~~ ✅ visto — ver `session-recorder.md`
- ~~`sensor.h/.cpp`~~ ✅ visto — ver `sensor.md`
- `power_manager.h` — para perceber o que `requestState()` faz de facto por
  estado (afeta consumo de bateria, relevante para o roadmap).
- `config.h` — valores exatos de `IMU_PERIOD_MS`, lista completa de `State`, e
  definição exata da struct `IMURecord` (confirmar tamanho e ordem dos campos).

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `session_manager.h/.cpp` |
