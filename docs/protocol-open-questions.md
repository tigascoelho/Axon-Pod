# Protocolo BLE — Decisões por tomar (antes de mexer em código)

> Objetivo deste documento: **listar, não resolver.** Cada ponto tem o
> comportamento atual dos dois lados e as opções — a decisão é tua. Só depois
> disto ser fechado é que atualizamos `ble-protocol.md` para v2 e passamos a
> implementação (firmware + frontend).

Confirmado primeiro o que está **bem alinhado** entre os dois lados, para não
gastares tempo a validar o que já está certo:

✅ UUIDs (Service/Command/Status/Data) idênticos nos dois lados
✅ Comandos `START_SESSION (0x01)`, `STOP_SESSION (0x02)`, `SYNC_SESSION (0x03)` idênticos
✅ Formato da Status characteristic (byte0=state, byte1=battery, byte2=recording) idêntico
✅ Formato binário `IMURecord` (14 bytes, ordem `ax,ay,az,gx,gy,gz,deltaTime`) — parser da frontend já usa a ordem certa

---

## 1. Sem feedback de sucesso/erro por comando

**Firmware:** define `BleResponse` (OK/ERROR/BUSY/INVALID_CMD) mas nunca envia.
**Frontend:** `sendCommand()` resolve assim que o `writeValue()` do GATT
termina — ou seja, **não espera nenhuma resposta aplicacional**, só a
confirmação de baixo nível do Bluetooth (que só diz "o pod recebeu o byte",
não "o pod aceitou o comando").

Consistente hoje (nenhum lado espera o outro), mas significa que **nenhum erro
chega à UI**: sessão já a correr, ficheiro em falta para sync, ou comando
desconhecido — tudo isto fica só no `Serial` do firmware, silencioso para o
utilizador.

**Opções:**
- (a) Implementar a Status characteristic para refletir o resultado do último
  comando (reaproveitar bytes livres, ou adicionar um byte de "last command
  result").
- (b) Adicionar uma característica nova de resposta.
- (c) Aceitar por agora (MVP) e resolver mais tarde — mas documentar como
  limitação conhecida na UI (ex.: "sem confirmação de que o pod recebeu").

---

## 2. `RESET_SESSION` e `PING` não estão expostos na frontend

O `PodApi` só tem `startSession`, `stopSession`, `syncSession`. Não há método
para enviar `RESET_SESSION (0x04)` nem `PING (0x05)`, apesar de existirem no
firmware.

**Pergunta:** isto é intencional (a UI nunca precisa de resetar sessão
manualmente) ou uma lacuna? Se for preciso, por exemplo, um botão "descartar
sessão" na UI, falta este método no `PodApi`.

---

## 3. 🔴 Marcador de EOF pode colidir com dados reais — risco real, não só teórico

**Firmware:** `BLE_CHUNK_SIZE = 240` bytes. `IMURecord` tem 14 bytes.
**240 não é múltiplo de 14** (240 / 14 = 17.14) — os chunks **não estão
alinhados com os registos**. O último chunk de um ficheiro real pode ter
qualquer tamanho entre 1 e 240 bytes (resto da divisão do tamanho total por 240).

**Frontend:** deteta fim de stream assim: `chunk.length === 3 && bytes ===
[0x45, 0x4F, 0x46]` ("EOF" em ASCII).

**O problema:** se, por coincidência, o **último chunk real de dados** tiver
exatamente 3 bytes e esses 3 bytes forem por acaso `0x45 0x4F 0x46`, a
frontend vai interpretar dados reais como fim de stream — perdendo esses
bytes e potencialmente desalinhando a leitura seguinte. A probabilidade é
baixa mas **não é zero, e não há forma de detetar que aconteceu** (o
`BinarySessionParser` só rejeita se o total não for múltiplo de 14 — e mesmo
essa proteção pode falhar a apanhar o caso, dependendo de quantos bytes
exatos se perderam).

**Opções:**
- (a) Alinhar `BLE_CHUNK_SIZE` a um múltiplo de 14 (ex.: 238 = 17×14) — reduz
  mas não elimina o problema (o último chunk do ficheiro todo pode ainda ser
  parcial se o número total de registos não for múltiplo de 17).
- (b) Enviar o **tamanho total do ficheiro antes de começar o streaming**
  (ex.: primeiro pacote da Data characteristic = 4 bytes de tamanho), e a
  frontend para de contar bytes recebidos por contagem, não por marcador —
  isto elimina a ambiguidade por completo.
- (c) Mudar o marcador para algo fora do espaço de bytes válido de dados (mais
  difícil, já que `int16_t`/`uint16_t` cobrem todo o espaço de bytes possível
  — não há combinação "impossível" de aparecer nos dados).
- (d) Aceitar o risco por agora (é raro) e documentar como limitação conhecida.

**Recomendação implícita nos dados que já vi:** a opção (b) resolve também o
ponto 4 abaixo, por isso pode valer a pena resolver os dois ao mesmo tempo.

---

## 4. Sem verificação de integridade do streaming (perda de chunk não detetada)

Já sinalizado do lado do firmware (`ble-protocol.md` §5). Do lado da
frontend, confirma-se: `handleDataNotification` empurra qualquer chunk
recebido para a lista, sem número de sequência, sem hash, sem tamanho total
esperado. Se o BLE notify perder um pacote (acontece, sobretudo com o central
a processar mais devagar do que o periférico envia), **os dados ficam
corrompidos sem erro nenhum** — a menos que, por coincidência, o tamanho final
deixe de ser múltiplo de 14.

**Opções:**
- (a) Handshake inicial com tamanho total esperado (ver ponto 3, opção b) —
  a frontend pode então confirmar `bytes recebidos === tamanho esperado`.
- (b) Número de sequência por chunk (mais robusto, mais trabalho).
- (c) Checksum/CRC no fim do stream.
- (d) Aceitar por agora — sessões curtas, testes em condições controladas,
  risco baixo — e resolver antes de ires para uso em campo real.

---

## 5. Timeout de sync fixo (30s) sem relação com o tamanho da sessão

`SessionDownloader` usa um timeout fixo de 30000ms, independente de quanto
tempo o jogo durou. A um ritmo de 1 chunk de 240 bytes a cada 20ms
(rate-limit do firmware), o throughput teórico é de ~12KB/s — 30s cobrem até
~360KB, o que corresponde a sessões de **~4-5 minutos gravados a 100Hz**
(360000 / 14 bytes / 100Hz ≈ 257 segundos). Sessões de treino mais longas
provavelmente vão exceder este timeout.

**Pergunta:** quanto tempo esperas que durem as sessões reais de treino? Se
forem mais longas que ~4 minutos, este timeout precisa de subir ou tornar-se
dinâmico (baseado no tamanho anunciado do ficheiro — de novo, liga-se ao
ponto 3/4).

---

## 6. Possível bug: `handleDataNotification` ignora `byteOffset`/`byteLength` do DataView

```ts
const chunk = new Uint8Array(characteristic.value.buffer);
```

Isto usa o `ArrayBuffer` subjacente inteiro, não a "janela" exata
(`byteOffset`/`byteLength`) que o `DataView` do valor representa. Na prática,
com a Web Bluetooth API, isto costuma coincidir (o buffer é normalmente do
tamanho exato do valor), mas não é garantido pela spec — se algum dia isso
não for verdade num browser/dispositivo específico, o chunk incluiria bytes a
mais ou a menos silenciosamente. Correção segura e barata, independente das
decisões acima:

```ts
const { buffer, byteOffset, byteLength } = characteristic.value;
const chunk = new Uint8Array(buffer, byteOffset, byteLength);
```

Não preciso de decisão tua aqui — é só correto fazer isto sempre. Posso
aplicar quando avançarmos para as alterações.

---

## 7. Sem persistência de sessões na frontend

`SessionRepository` guarda tudo **em memória** (array JS) — recarregar a
página ou fechar a app perde todas as sessões sincronizadas. Não há
IndexedDB, backend, nem localStorage.

**Pergunta:** isto é aceitável para o estado atual do MVP (testar o fluxo
todo end-to-end), ou precisa de persistência real antes dos próximos passos
(ex.: para "Session analysis" e "Progress", que dependem de teres histórico
entre sessões de uso da app)?

---

## 8. Conversão de unidades cruas → físicas não está implementada em lado nenhum

`IMUSample` (frontend) guarda os valores **crus** (LSB), tal como
`IMURecord` no firmware. `SessionMetrics` espera valores já em **g** e
**°/s**. Não vi, em nenhum ficheiro trazido até agora, o código que faz esta
conversão (`raw / 2048.0` para g, `raw / 16.4` para dps — valores standard do
datasheet MPU6050 para as escalas configuradas, ainda por confirmar/testar).

**Pergunta:** onde queres que isto viva — um método no `BinarySessionParser`,
uma função separada de "análise", ou calculado só no momento de gerar
métricas? Não é urgente resolver agora, mas convém decidir a arquitetura antes
de implementares o cálculo de métricas.

---

## 9. Analytics do firmware (`config.h`) vs. cálculo na frontend

Já sinalizado do lado do firmware (`config.md`) — constantes de deteção de
passo/sprint/zonas definidas mas não usadas em lado nenhum. Do lado da
frontend, `SessionMetrics` também só tem 5 campos básicos (duração, nº
amostras, aceleração média/pico, pico de velocidade angular) — nada de
passos, sprints ou zonas ainda. Isto **confirma** que a decisão de "onde
correm os analytics" ainda está por tomar, dos dois lados.

---

## Resumo — o que precisas de decidir, por ordem de impacto

| # | Decisão | Urgência |
|---|---|---|
| 3 | Como evitar ambiguidade EOF vs dados reais | Alta — risco de corrupção silenciosa |
| 4 | Como detetar perda de chunk | Alta — mesma família de risco |
| 1 | Como comunicar erro/sucesso de comando à app | Média — afeta UX, não integridade de dados |
| 5 | Timeout de sync vs duração real das sessões | Média — depende do teu caso de uso |
| 7 | Persistência de sessões | Média — depende de que fase queres atingir a seguir |
| 8 | Onde converter unidades cruas → físicas | Baixa — só precisa de decisão antes de implementar métricas |
| 9 | Firmware vs. app para analytics (passos/sprints/zonas) | Baixa — Fase 3, ainda não é bloqueador |
| 2 | Expor `RESET_SESSION`/`PING` na frontend | Baixa — só se a UI precisar |
| 6 | Bug pequeno no `handleDataNotification` | Nenhuma decisão — aplico diretamente |

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial após ver firmware completo + camada BLE da frontend |
