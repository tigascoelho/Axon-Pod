# Protocolo BLE v2 — Proposta (DRAFT, por confirmar antes de implementar)

> Este documento propõe uma solução concreta para os pontos #1, #3, #4, #5 e
> #9 de `protocol-open-questions.md`, já a pensar em sessões de 90-120min
> (7.5-10MB de dados). **Nada disto está implementado — é para leres,
> ajustares o que quiseres, e só depois passamos a código.**

Design geral: um **frame header autodescritivo** em vez de comandos/dados
soltos como hoje. Isto é o padrão usado em protocolos BLE robustos (ex.:
Nordic MCUmgr/SMP) — cada pacote diz o que é, e o streaming de dados é
**baseado em offset**, não em contagem sequencial ou marcador de fim.

---

## 1. Porque "baseado em offset" e não sequência incremental

Em vez de numerar os chunks (`0, 1, 2, 3...`), cada chunk de dados diz
**a que posição do ficheiro corresponde** (`offset: 1234`). Isto dá,
de graça:

- **Deteção de gaps trivial** — a frontend sabe exatamente que bytes já tem
  (ex.: `[0-4700), [4940-...)`) e que intervalo falta, sem precisar de mapear
  número de sequência → posição no ficheiro.
- **Resume sem estado extra** — para retomar, a frontend só pede
  "reenvia-me a partir do byte X", não precisa de reconstruir onde ia.
- **Elimina o problema do marcador EOF colidir com dados** (ponto #3 da lista
  anterior) — já não há marcador ASCII nenhum; a frontend sabe que terminou
  quando tem todos os bytes de `0` até `total_bytes` (que vem no início, ver
  §3).

---

## 2. Frames na Data characteristic (Pod → App)

Todos os pacotes na Data characteristic passam a ter um **frame_type** no
primeiro byte:

| `frame_type` | Nome | Payload |
|---|---|---|
| `0x01` | `SYNC_INIT` | ver §3 |
| `0x02` | `SYNC_DATA` | `offset (u32 LE, 4 bytes)` + até 235 bytes de dados crus |
| `0x03` | `SYNC_END` | `crc32 (u32 LE, 4 bytes)` do ficheiro completo |
| `0x04` | `SYNC_ERROR` | `error_code (1 byte)` |

### `SYNC_DATA` — tamanho do chunk

Payload de dados = **235 bytes** (não 240 como hoje) para deixar espaço aos 5
bytes de header (`frame_type` + `offset`) dentro do MTU de 247
(247 − 3 ATT header − 5 frame header = 239, uso 235 para margem de segurança).
Já não precisa de ser múltiplo de 14 — o offset resolve o alinhamento.

---

## 3. `SYNC_INIT` — handshake antes de começar a enviar dados

Enviado uma vez, assim que a app pede `SYNC_SESSION`, **antes** do primeiro
`SYNC_DATA`:

| Campo | Tamanho | Conteúdo |
|---|---|---|
| `protocol_version` | 1 byte | `0x02` (esta proposta) |
| `record_size` | 1 byte | `14` (tamanho do `IMURecord`, para a app validar) |
| `total_bytes` | 4 bytes (u32 LE) | tamanho total do ficheiro a sincronizar |

Com isto a app já sabe, antes de receber um byte de dados, **exatamente
quanto vai receber** — resolve o ponto #4 (deteção de perda) diretamente:
basta comparar bytes recebidos com `total_bytes`.

Para sessões até ~4GB isto chega (`u32`); para os 10MB do pior caso (120min)
sobra muita margem.

---

## 4. Retomar um sync interrompido (`SYNC_RANGE`)

Novo comando na Command characteristic (que passa a aceitar payload
variável — hoje só lê o 1º byte, isto é aditivo e não quebra os comandos
existentes):

| Comando | Valor | Payload adicional |
|---|---|---|
| `SYNC_RANGE` | `0x06` | `offset (u32 LE, 4 bytes)` + `length (u32 LE, 4 bytes)` |

O pod faz `seek(offset)` no ficheiro (LittleFS `File` suporta `seek()`) e
volta a enviar `SYNC_DATA` só para esse intervalo, com os offsets corretos.

**Fluxo de resume do lado da app:**
1. Liga de novo (`gattserverdisconnected` já é tratado hoje).
2. Em vez de recomeçar `SYNC_SESSION` do zero, calcula os "buracos" no que já
   tinha e envia `SYNC_RANGE` só para esses intervalos.
3. Repete até não faltar nada — comparando sempre com o `total_bytes` que já
   tinha guardado do `SYNC_INIT` anterior (não precisa de pedir de novo).

Isto é o que torna sessões de 90-120min (10-13 min de sync) toleráveis: uma
desconexão a meio já não custa recomeçar tudo.

---

## 5. Feedback de comandos (resolve o ponto #1)

Em vez de adicionar uma characteristic nova, proposta mais simples: estender
a Status characteristic de 3 para **5 bytes**:

| Byte | Conteúdo |
|---|---|
| 0 | estado da sessão (como hoje) |
| 1 | bateria % (como hoje) |
| 2 | a gravar? (como hoje) |
| 3 | **último comando recebido** (o byte do comando, echo) |
| 4 | **resultado**: `0x00 OK`, `0x01 ERROR`, `0x02 BUSY`, `0x03 INVALID_CMD` |

A app sabe sempre, no próximo broadcast de status (até 2s de espera, hoje),
se o último comando que enviou foi aceite. Simples, reaproveita a
characteristic existente, sem quebrar quem já lê os primeiros 3 bytes.

**Alternativa mais rápida (sem esperar até 2s):** o pod podia fazer
`notify()` da Status characteristic **imediatamente** a seguir a processar
qualquer comando, em vez de só no ciclo periódico de 2s. Barato de fazer,
resolve a latência.

---

## 6. Verificação de integridade (`SYNC_END` com CRC32)

Depois do último `SYNC_DATA`, o pod envia `SYNC_END` com o CRC32 calculado
**incrementalmente durante a gravação** (não precisa de reler os 10MB no
fim — vai acumulando o CRC a cada `record()` no `SessionRecorder`, custo
desprezável). A app calcula o CRC32 do que recebeu e compara. Se não bater
certo, sabe que há corrupção mesmo que os tamanhos batam certo (caso raro,
mas cobre o que a contagem de bytes sozinha não apanha).

*(Nota: BLE já tem CRC24 ao nível do rádio — pacotes corrompidos por rádio já
são descartados antes de chegarem à app. O risco real não é corrupção de
bytes, é **perda de notificações inteiras** por o recetor não conseguir
processar a tempo — por isso o mecanismo de offset + total_bytes já cobre a
maior parte do risco; o CRC32 é uma rede de segurança adicional, barata de
implementar, para o caso raro de reordenação ou duplicação.)*

---

## 7. Versionamento de protocolo

`protocol_version` no `SYNC_INIT` permite à app decidir: se receber uma
versão que não reconhece, aborta o sync com um erro claro em vez de tentar
interpretar bytes que não entende. Isto resolve o ponto #9 da lista anterior
(hoje `PROTOCOL v1.0` está só num comentário, nunca é comunicado).

---

## Resumo do que muda por characteristic

| Characteristic | Hoje | Proposta v2 |
|---|---|---|
| **Command** | 1 byte fixo | 1 byte + payload opcional (novo `SYNC_RANGE`) |
| **Status** | 3 bytes | 5 bytes (+ último comando + resultado) |
| **Data** | chunks crus de 240 bytes + marcador EOF ASCII | frames com `frame_type` + `offset`, `SYNC_INIT`/`SYNC_DATA`/`SYNC_END`/`SYNC_ERROR` |

---

## O que NÃO está incluído nesta proposta (por decidir depois, ligado a outros pontos da lista)

- **Compressão** — pode ser adicionada mais tarde como um `frame_type` novo
  (ex.: `SYNC_DATA_COMPRESSED`) sem quebrar isto. Não bloqueia esta proposta.
- **Conversão de unidades cruas → físicas** (ponto #8) — independente deste
  framing, continua a acontecer (ou não) na frontend.
- **Analytics no firmware vs. app** (ponto #9 da lista original, distinto do
  versionamento) — independente.
- **Segurança/pairing BLE** — fora do âmbito deste documento, mas relevante
  antes de produção real (ver avaliação anterior, item 10).

---

## Pontos que preciso que confirmes antes de implementar

1. Tamanho de chunk de 235 bytes — ok, ou preferes recalcular com outro MTU?
2. Extensão da Status characteristic para 5 bytes — aceitável, ou preferes
   uma characteristic nova só para "resultado do último comando"?
3. `SYNC_END` com CRC32 — queres mesmo esta rede de segurança extra, ou
   contentas-te só com offset + total_bytes (mais simples de implementar)?
4. Notify imediato de Status após processar comando (em vez de esperar até
   2s) — sim/não?

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Proposta inicial, considerando sessões de 90-120min |
