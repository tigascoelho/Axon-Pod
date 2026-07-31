# Firmware — Índice

> Ponto de entrada para a documentação do firmware. Cada ficheiro cobre um
> componente; este ficheiro só resume e aponta.

## Ficheiros

| Ficheiro | Componente |
|---|---|
| [`ble-protocol.md`](./ble-protocol.md) | Spec do protocolo BLE (UUIDs, comandos, formato de status, streaming) |
| [`current-state.md`](./current-state.md) | `BLEServerManager` / `CommandCallbacks` — o que está implementado e o que falta |
| [`session-manager.md`](./session-manager.md) | `SessionManager` — máquina de estados de sessão, geração de ID |
| [`session-recorder.md`](./session-recorder.md) | `SessionRecorder` — LittleFS, formato binário de `/jogo.bin` |
| [`sensor.md`](./sensor.md) | `SensorManager` — MPU6050, calibração, leitura |
| [`power-manager.md`](./power-manager.md) | `PowerManager` + `main.cpp` — energia, boot, máquina de estados de energia |
| [`config.md`](./config.md) | `config.h` — todas as constantes, structs e enums partilhados |

---

## Resumo: known issues cross-cutting (por prioridade)

Estes são os problemas que atravessam mais do que um ficheiro — os que mais
vale a pena resolver antes de avançar para a frontend, porque afetam o que a
app pode assumir sobre o firmware.

1. **App não recebe feedback de sucesso/erro por comando BLE.**
   `BleResponse` (OK/ERROR/BUSY/INVALID_CMD) está definido em
   `ble_protocol.h` mas nunca é enviado. → `ble-protocol.md` §3, `session-manager.md`.

2. **BLE não desliga durante `STATE_IMU_TRACKING`, apesar do comentário no
   código dizer que sim.** `WiFi` desliga, `BLEDevice::deinit()` está
   comentado. → `power-manager.md`.

3. **Duas fontes de verdade para o estado do sistema** (`SessionManager` e
   `PowerManager` guardam `currentState_` cada um, e podem dessincronizar por
   causa do debounce de 500ms no `PowerManager`). → `power-manager.md`.

4. **Só existe uma sessão de cada vez no dispositivo** (`/jogo.bin`, nome
   fixo). Gravar antes de sincronizar apaga a sessão anterior silenciosamente.
   → `session-recorder.md`.

5. **Session ID não é hora real** — usa tempo desde o boot + contador em
   memória (perdido a cada reset). Risco de dois IDs iguais para sessões
   diferentes. → `session-manager.md`.

6. **Marcador de fim de streaming (`EOF`) é ad-hoc**, fora do enum de
   protocolo, potencial ambiguidade com dados reais. → `ble-protocol.md` §5.

7. **Sem retry/ack por chunk BLE** — perda de pacote não é detetada. →
   `ble-protocol.md` §5.

8. **Bateria: mapeamento linear voltagem→percentagem**, não segue a curva
   real de descarga do LiPo. → `config.md`.

9. **Bloco de constantes de analytics (passos, sprints, zonas, impacto)
   definido em `config.h` mas não usado em lado nenhum do firmware** —
   decisão por tomar: correm no firmware ou na app? → `config.md`.

---

## O que está sólido e não precisa de atenção imediata

- Estrutura BLE (characteristics, UUIDs, advertising) — bem definida e estável.
- Streaming de ficheiro por chunks — funciona, só falta robustez (ver #7).
- Amostragem IMU a 100Hz com configuração de escala/filtro bem justificada e
  documentada nos comentários do próprio código.
- Ordem de boot com delays de estabilização — deliberada e razoável.
- Formato binário `IMURecord` — simples, compacto (14 bytes, packed), fácil
  de fazer parsing no frontend.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial, firmware completamente documentado |
