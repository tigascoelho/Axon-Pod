# Firmware — PowerManager e `main.cpp`

> Fonte: `power_manager.h`, `power_manager.cpp`, `main.cpp`

---

## Responsabilidade

Gere frequência de CPU e rádios (Wi-Fi/BLE) consoante o estado do sistema, com
o objetivo declarado no código de **anti-brownout** (evitar que o pico de
consumo dos rádios + CPU cause um "brownout"/reset do ESP32 quando alimentado
por LiPo).

---

## Ordem de boot (`main.cpp`, `setup()`)

```
PowerManager.init()      → força Wi-Fi off, CPU a 80MHz (anti-brownout)
  ↓ delay(100)
SensorManager.init()     → acorda I2C, configura MPU6050 ±16G
  ↓ delay(300)
SessionManager.init()    → monta LittleFS
  ↓ delay(100)
BLEServerManager.init()  → arranca advertising BLE
```

Os `delay()` entre cada passo (100/300/100ms) são deliberados — comentados
como estabilização de tensão/I2C/Flash antes do próximo componente arrancar.
Isto é relevante para quem for depurar boots instáveis: se algo falhar
intermitentemente no arranque, começar por aqui antes de suspeitar do código
de mais alto nível.

## Loop principal

```cpp
void loop() {
  gSessionManager.update(nowMs);  // grava IMU a 100Hz se em tracking
  gPowerManager.update(nowMs);    // atualmente vazio (ver abaixo)
  gBleServer.handle();            // status/streaming BLE
}
```

---

## 🔴 Discrepância real: BLE não é desligado durante `STATE_IMU_TRACKING`

O comentário em `main.cpp` diz:
```cpp
// 3. Gestão do BLE: desliga no modo jogo, reativa no modo sync/idle
```

E dentro de `PowerManager::requestState()`, no caso `STATE_IMU_TRACKING`:
```cpp
case STATE_IMU_TRACKING:
    setCpuFrequencyMhz(80);
    //BLEDevice::deinit(true); // DESLIGA BLUETOOTH (Anti-Brownout)   <- COMENTADO
    WiFi.mode(WIFI_OFF);
    ...
```

A linha que desligaria o BLE está **comentada**. Na prática, hoje:

- O Wi-Fi é mesmo desligado durante o modo jogo.
- O **BLE continua ativo** durante `STATE_IMU_TRACKING`, apesar do comentário
  dizer o contrário e apesar do objetivo declarado ser "anti-brownout total".

Isto não é necessariamente errado — pode ter sido uma decisão consciente
(ex.: descobriram que desligar/religar o BLE causava problemas de reconexão,
ou que o consumo do BLE em si não é o problema de brownout). Mas **como está
neste momento, o comentário do código não reflete o comportamento real**, o
que é exatamente o tipo de coisa que confunde um AI (ou um novo dev) a olhar
para o código: vai assumir, pelo comentário, que o BLE desliga, e propor
soluções à volta dessa assunção errada.

**Ação sugerida:** decidir conscientemente um dos dois caminhos e alinhar
código + comentário:
1. Manter BLE ligado sempre (remover o comentário enganador), ou
2. Voltar a ativar o `BLEDevice::deinit(true)` e tratar a reconexão pós-jogo
   (o `BLEServerManager::shutdown()`/`init()` já existem para isto, mas
   **não são chamados a partir daqui** — teriam de ser ligados ao
   `PowerManager` ou ao `SessionManager`).

---

## 🔴 Problema de arquitetura: duas fontes de verdade para o "estado atual"

`SessionManager` e `PowerManager` mantêm **cada um o seu próprio**
`currentState_`, e não estão garantidamente sincronizados:

- `SessionManager::startSession()` define `currentState_ = STATE_IMU_TRACKING`
  **incondicionalmente**, e só depois pede `powerManager_.requestState(...)`.
- `PowerManager::requestState()` tem um **debounce de 500ms**
  (`STATE_TRANSITION_DELAY_MS`): se for chamado menos de 500ms depois da
  última transição, **ignora o pedido silenciosamente** e o
  `PowerManager::currentState_` fica por atualizar.

Cenário concreto onde isto diverge: `STOP_SESSION` seguido de `RESET_SESSION`
(ou `START_SESSION` a seguir a um `STOP_SESSION`) em menos de 500ms —
perfeitamente possível vindo de comandos BLE em sequência rápida da app. O
`SessionManager` vai achar que está num estado; o `PowerManager` vai continuar
a pensar que está no anterior — CPU frequency e rádios ficam configurados
para o estado errado, sem nenhum dos dois lados saber disso.

Nenhum destes dois "estados atuais" é o que é enviado à app (a Status
characteristic usa `sessionManager_.getState()`), portanto do ponto de vista
da app o valor reportado é sempre o do `SessionManager` — mas o comportamento
físico real do hardware (CPU/rádios) segue o `PowerManager`, que pode estar
desatualizado. **Isto pode gerar bugs difíceis de reproduzir** (ex.: "às vezes
depois de reiniciar a sessão muito rápido, a bateria dura menos" ou
"ocasionalmente o sync fica lento") sem nenhum erro óbvio no código.

**Ação sugerida:** ter uma única fonte de verdade do estado (ex.: só o
`PowerManager` guarda `currentState_`, e o `SessionManager` pergunta-lhe em
vez de manter a sua própria cópia), ou pelo menos o `requestState()` devolver
`bool` para o chamador saber se a transição foi aceite ou ignorada pelo
debounce.

---

## Bateria

`readBatteryPercent()` — ver detalhe do mapeamento linear e da sua limitação
em `config.md`. Chamado sob demanda (não há cache/leitura periódica apesar do
comentário em `main.cpp` sugerir isso — `PowerManager::update()` está
atualmente vazio).

---

## Ficheiros do firmware — estado da documentação

Com este ficheiro, o firmware está **completamente mapeado**:

- ✅ `ble_server` / `ble_protocol`
- ✅ `session_manager`
- ✅ `session_recorder`
- ✅ `sensor`
- ✅ `power_manager`
- ✅ `config`
- ✅ `main`

Próximo passo natural: frontend (camada BLE + parsing dos dados).

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `power_manager.h/.cpp` e `main.cpp` |
