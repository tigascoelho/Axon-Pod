# Protocolo BLE — Axon Pod

> Fonte: `ble_protocol.h`, `ble_server.h`, `ble_server.cpp`
> Última verificação: ver histórico git destes ficheiros
> Versão do protocolo: v1.0 (definida em `ble_protocol.h`)

Este documento é a **fonte de verdade** do protocolo BLE entre o pod (ESP32) e a app.
Qualquer alteração aos UUIDs, comandos ou formato de dados deve ser refletida aqui
no mesmo commit que altera o código.

---

## 1. Identificação do dispositivo

- Nome do dispositivo BLE: `axon pod`
- MTU: 247 bytes
- Service UUID: `4fafc201-1fb5-459e-8fcc-c5c9c331914b`

---

## 2. Characteristics

| Characteristic | UUID | Propriedades | Direção |
|---|---|---|---|
| **Command** | `beb5483e-36e1-4688-b7f5-ea07361b26a8` | `WRITE` | App → Pod |
| **Status** | `d06d4e5c-0001-4475-a859-00977d206fd9` | `READ`, `NOTIFY` | Pod → App |
| **Data** | `d06d4e5c-0002-4475-a859-00977d206fd9` | `NOTIFY` | Pod → App |

Todas têm descriptor `BLE2902` (necessário para notify funcionar em iOS/Android).

---

## 3. Comandos (Command Characteristic)

A app escreve **1 byte** na Command characteristic:

| Comando | Valor | Efeito atual no firmware |
|---|---|---|
| `START_SESSION` | `0x01` | Chama `sessionManager.startSession()` |
| `STOP_SESSION` | `0x02` | Chama `sessionManager.stopSession()` |
| `SYNC_SESSION` | `0x03` | Chama `bleManager.startFileSync()` (inicia streaming do ficheiro) |
| `RESET_SESSION` | `0x04` | Chama `sessionManager.resetSession()` |
| `PING` | `0x05` | Apenas log local (`Serial.println`), **não envia resposta à app** |

Comando desconhecido → apenas log local, **sem resposta à app**.

### ⚠️ Ponto em aberto: `BleResponse` não é usado

`ble_protocol.h` define:
```cpp
enum class BleResponse : uint8_t
{
    OK = 0x80, ERROR = 0x81, BUSY = 0x82, INVALID_CMD = 0x83
};
```
Mas **nenhum destes valores é escrito em lado nenhum do `ble_server.cpp`**. Isto significa
que, hoje, a app **não tem forma de saber se um comando foi aceite, falhou, ou foi
ignorado por estar ocupado**. Ela teria de inferir isso indiretamente através da
Status characteristic (ver secção 4).

Se a app já assume que recebe uma resposta de confirmação por comando, isso é uma
incompatibilidade entre firmware e frontend que vale a pena confirmar antes de
continuar a desenvolver em cima disto.

---

## 4. Status Characteristic

Enviada via `notify()` a cada **2000 ms** enquanto o dispositivo está ligado
(`lastStatusUpdateMs_`), com um payload fixo de **3 bytes**:

| Byte | Conteúdo | Fonte |
|---|---|---|
| 0 | Estado da sessão | `sessionManager.getState()` (enum, ver `session_manager.h`) |
| 1 | Percentagem de bateria | `sessionManager.readBatteryPercent()` (0–100) |
| 2 | Sessão a gravar? | `sessionManager.isSessionRunning()` (0 ou 1) |

Não há timestamp nem sequência incluída no pacote de status.

---

## 5. Data Characteristic — fluxo de sincronização de ficheiro

A sincronização é **pull-based via streaming automático**, não pedido de chunks
individuais pela app:

1. App escreve `SYNC_SESSION (0x03)` na Command characteristic.
2. Firmware valida (`startFileSync()`):
   - Se `isSessionRunning()` → recusa, apenas log `"Não é possível sincronizar durante a gravação"`. **A app não é notificada deste erro.**
   - Se não há `hasSessionFile()` → recusa, apenas log. **Idem, sem resposta à app.**
   - Se o ficheiro não abrir → recusa, apenas log. **Idem.**
3. Se tudo ok, `isSyncing_ = true` e o loop principal (`handle()`) começa a chamar
   `sendFileChunk()` em cada iteração.
4. `sendFileChunk()`:
   - Limitado a **1 chunk por 20 ms** (rate limit manual via `lastChunkMs_`).
   - Tamanho de cada chunk: **240 bytes** (`BLE_CHUNK_SIZE`).
   - Lê do `syncFile_` e envia via `notify()` na Data characteristic.
5. Fim de ficheiro:
   - Quando `syncFile_.available()` é falso, envia um pacote especial de **3 bytes: `'E' 'O' 'F'`** (ASCII, não faz parte do enum `BleResponse`).
   - Fecha o ficheiro e marca `isSyncing_ = false`.

### ⚠️ Pontos em aberto sobre o sync

- **O marcador de fim (`EOF`) é uma string ASCII ad-hoc**, não está definido em
  `ble_protocol.h` junto dos outros comandos/respostas. Se o formato de dados da
  sessão alguma vez incluir os bytes `0x45 0x4F 0x46` (`EOF` em ASCII) como dados
  reais, há ambiguidade entre "isto é o fim do ficheiro" e "isto são dados". Vale a
  pena confirmar que o formato binário da sessão nunca produz essa sequência, ou
  mudar para um marcador fora do espaço de bytes de dados.
- **Não há reenvio/ack por chunk.** Se um chunk se perder (fora de alcance BLE,
  interferência, etc.), não há mecanismo de deteção nem retry — a app só sabe que
  algo correu mal se o total de bytes recebidos não bater certo com o tamanho
  esperado (que também não é comunicado explicitamente antes do streaming começar).
- **Sem `RESET_SESSION` documentado quanto ao que apaga** — precisa de confirmação
  no `session_manager.h`/`.cpp` (ainda não visto).

---

## 6. Formato binário do ficheiro de sessão

**Ainda não documentado** — não vi o código de gravação (`SessionManager`,
binary recording). Isto é o próximo ficheiro a trazer, porque sem isto o frontend
não pode decodificar corretamente os dados recebidos via Data characteristic.

---

## 7. Ciclo de vida da ligação

- `onConnect`: marca `deviceConnected_ = true`, reset do timer de status.
- `onDisconnect`: marca `deviceConnected_ = false`, para qualquer sync em curso e
  fecha o ficheiro aberto.
- `handle()` (chamado no loop principal do firmware) trata:
  - reconexão automática (reinicia advertising quando desliga),
  - envio de chunks se `isSyncing_`,
  - envio periódico de status (a cada 2s).

---

## 8. Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `ble_server.h/.cpp` e `ble_protocol.h` |
