# Firmware — SessionRecorder e formato binário da sessão

> Fonte: `session_recorder.h`, `session_recorder.cpp`

---

## Responsabilidade

Escreve/lê o ficheiro binário da sessão em **LittleFS** (não SPIFFS — reparar
que o README do projeto ainda refere "SPIFFS session storage", ver nota no
fim). Não sabe nada de BLE nem de `SessionManager` — só gere o ficheiro.

---

## Armazenamento

- Sistema de ficheiros: **LittleFS**
- **Nome de ficheiro fixo:** `/jogo.bin` (constante `SESSION_FILE`)
- **Só existe uma sessão de cada vez no dispositivo.** Não há histórico de
  sessões anteriores guardado no ESP32 — cada `startRecording()` abre o
  ficheiro em modo `"w"`, que **trunca/sobrescreve** o que lá estivesse.

### ⚠️ Implicação importante para o fluxo de uso

Se o utilizador gravar uma sessão nova **antes de sincronizar a anterior com a
app**, os dados antigos são perdidos silenciosamente — `startRecording()` não
verifica se há uma sessão por sincronizar, simplesmente sobrescreve. Isto não
é tratado nem ao nível do `SessionManager`, nem aqui.

Se o produto for para uso em campo (treinos reais, sem portátil por perto para
sincronizar logo a seguir), isto é um risco real de perda de dados que vale a
pena decidir conscientemente: ou a firmware passa a proteger contra isto
(bloquear novo `START_SESSION` se houver sessão por sincronizar), ou a app
garante sempre sync antes de permitir nova sessão, ou aceita-se o risco por
agora e regista-se como limitação conhecida.

---

## Ciclo de vida do ficheiro

| Método | Efeito |
|---|---|
| `init()` | `LittleFS.begin(true)` — o `true` formata automaticamente se o FS estiver corrompido/não inicializado |
| `startRecording()` | Fecha qualquer gravação anterior, abre `/jogo.bin` em modo `"w"` (trunca) |
| `record(sample)` | Escreve um `IMURecord` (bytes crus, `sizeof(IMURecord)`) no ficheiro |
| `stopRecording()` | `flush()` + `close()` do ficheiro |
| `openForReading()` | Se ainda a gravar, faz `flush()` primeiro; depois abre uma **segunda** File handle em modo `"r"` para leitura (usada pelo BLE sync) |
| `reset()` | `stopRecording()` (fecha bem, mesmo a meio de gravação) + remove `/jogo.bin` |
| `size()` | Se a gravar, devolve tamanho do handle em memória; senão abre o ficheiro só para ler o tamanho e fecha logo |

---

## Formato binário de `/jogo.bin`

O ficheiro é uma **sequência contígua de structs `IMURecord`**, sem header,
sem separadores, sem session ID embutido:

```
[IMURecord][IMURecord][IMURecord]...[IMURecord]
```

Isto confirma o que se via em `ble-protocol.md`: o marcador `EOF` enviado
depois do último chunk BLE é a **única** forma de saber onde acaba o stream —
o próprio ficheiro não tem tamanho declarado no início nem terminador.

Número de registos no ficheiro = `size() / sizeof(IMURecord)`.

### Struct `IMURecord` (definida em `config.h` — a confirmar campo a campo)

Com base no comentário em `sensor.h` ("struct de 14 bytes") e nos campos
usados em `session_manager.cpp` / `sensor.cpp`:

| Ordem | Campo | Tipo | Origem |
|---|---|---|---|
| 1-3 | `ax`, `ay`, `az` | `int16_t` cada | aceleração crua, já com offset de calibração subtraído |
| 4-6 | `gx`, `gy`, `gz` | `int16_t` cada | giroscópio cru, já com offset de calibração subtraído |
| 7 | `deltaTime` | `uint16_t` | tempo real (ms) desde a última amostra, calculado em `SessionManager::update()` |

Total: (2×6) + 2 = **14 bytes**. Confirmado com `config.h`: struct é
`__attribute__((__packed__))`, sem padding do compilador — os 14 bytes são
exatamente estes campos, por esta ordem exata. **`deltaTime` vem no fim, não
no início** — importante para quem escrever o parser no frontend.

---

## Sobre as unidades dos valores de aceleração/giroscópio

Os valores em `IMURecord` são **raw LSB do MPU6050**, não já convertidos para
g's ou °/s. Para o frontend converter para unidades físicas (ver `sensor.md`):

- Acelerómetro: escala ±16G → `valor_g = raw / 2048.0`
- Giroscópio: escala ±2000 dps → `valor_dps = raw / 16.4`

(Valores de conversão standard do datasheet MPU6050 para estas escalas —
**por confirmar/testar**, não vi nenhuma constante destas no código fornecido.)

---

## Nota: README diz "SPIFFS", código usa LittleFS

O README do projeto lista *"SPIFFS session storage"* no hardware, mas o
código usa `LittleFS`. Não é um bug, mas é uma inconsistência de documentação
que vale a pena corrigir no README quando reescreveres — LittleFS é geralmente
preferível ao SPIFFS (mais robusto a cortes de energia), por isso é provável
que tenha havido uma migração que não foi refletida na doc.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir de `session_recorder.h/.cpp` |
