# Hardware — Requisito de armazenamento para sessões longas

> Este ficheiro existe para ser consultado **quando escolheres o hardware
> final** (placa/módulo ESP32 de produção). Não é urgente para os testes
> atuais no ESP32 genérico, mas é uma decisão que fica mais cara de corrigir
> quanto mais tarde for tomada (depois de escolhido o hardware, muda-lo é um
> novo pedido/PCB).

## Os números

- Taxa de amostragem: 100Hz (`IMU_PERIOD_MS = 10`)
- Tamanho por amostra: 14 bytes (`IMURecord`, packed)
- **Débito de dados brutos: 1400 bytes/s = ~84 KB/min = ~5.04 MB/hora**

| Duração da sessão | Dados brutos |
|---|---|
| 30s (teste rápido) | ~42 KB |
| 5 min | ~420 KB |
| 30 min | ~2.5 MB |
| 90 min (jogo real) | ~7.56 MB |
| 120 min (jogo + margem) | ~10.08 MB |

## Capacidade atual (ESP32 genérico, 4MB flash)

Partições típicas Arduino/PlatformIO para ESP32 de 4MB deixam tipicamente
**1.5-3MB** disponíveis para LittleFS (resto vai para bootloader, app
partition(s), NVS). Isso dá capacidade para gravar **~18-36 minutos** a
100Hz — **insuficiente para os 90-120min do caso de uso real**, tanto na
placa de testes atual como em qualquer hardware final que mantenha 4MB de
flash.

## O que isto significa para a escolha do hardware final

Isto **não é um problema do código** — é uma restrição física de
armazenamento que só se resolve com uma (ou combinação) destas opções:

| Opção | Efeito | Nota |
|---|---|---|
| **Flash maior** (módulo ESP32 com 8MB ou 16MB) | 16MB dá margem confortável para 120min+ mesmo sem compressão | Mudança de BOM, sem mudança de arquitetura de software |
| **Compressão** (já listada como "missing" no roadmap) | IMU comprime bem com delta-encoding + entropy coding — tipicamente 2-4x em lossless | Resolve armazenamento **e** tempo de sync ao mesmo tempo (ver `05-decisions/protocol-open-questions.md`) — provavelmente o maior "ganho por esforço" das opções todas |
| **Armazenamento externo** (microSD via SPI) | Desacopla completamente da flash interna do ESP32, capacidade praticamente ilimitada | Mais complexidade de hardware/consumo — a considerar só se as outras opções não chegarem |
| **Baixar taxa de amostragem para sessões longas** | Reduz débito diretamente | Só se 100Hz não for realmente necessário durante o jogo todo (pode ser necessário só para deteção de impacto, não para todo o resto) — decisão de produto, não só técnica |

## Recomendação para decidir (não é a decisão, é o critério)

Como já vais definir hardware novo de raiz, a opção mais barata em termos de
esforço de engenharia é **flash maior + compressão em paralelo** — o hardware
maior dá margem de segurança imediata sem tocar em código, e a compressão
(que já estava no roadmap) reduz também o tempo de sincronização BLE, que é
o problema relacionado tratado a seguir.

## Ligação com o protocolo de sync

Independentemente da capacidade de armazenamento, o tempo de **transferência
por BLE** de 7-10MB é um problema à parte — ver a secção correspondente em
`05-decisions/protocol-open-questions.md` (atualizada a seguir a este
ficheiro) para a proposta de protocolo de streaming robusto e retomável, que
foi desenhada já a pensar nestas durações de sessão.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial — cálculo de armazenamento para sessões de 90-120min |
