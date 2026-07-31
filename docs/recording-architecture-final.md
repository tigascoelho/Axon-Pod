# Arquitetura de gravação — Recomendação final (estilo PlayerMaker)

> Substitui/complementa `recording-architecture-comparison.md` depois de
> clarificado o objetivo: réplica do modelo PlayerMaker (eventos técnicos +
> físicos), sem heatmap de campo.

## Decisão sobre o heatmap: não viável, e não é o que o PlayerMaker faz

Confirmado com investigação (ver resumo na conversa): posição no campo via
IMU sozinho (dead-reckoning) diverge da realidade em segundos sem correção
externa (GPS/UWB/magnetómetro), e o MPU6050 usado no Axon não tem
magnetómetro. **Isto não é uma limitação a contornar com mais engenharia — é
uma limitação física do sensor escolhido.** Se algum dia quiseres heatmap a
sério, precisas de uma fonte de posição absoluta (GPS — mas GPS não funciona
bem para o pé/perna nem em campos cobertos; UWB — precisa de âncoras no
recinto; visão computacional — já é o que os "OTS" profissionais usam). Não
é isto que o PlayerMaker faz, por isso não é preciso para replicares o
modelo dele.

## Arquitetura recomendada: duas famílias de eventos, sem stream contínuo bruto

### 1. Eventos de passo (leves, para distância/velocidade/zonas)

Deteção por **Pedestrian Dead Reckoning (PDR)** simplificado — já tens as
constantes certas em `config.h`:

```
STEP_THRESHOLD, MIN_CONSECUTIVE, STEP_COOLDOWN_MS  → deteção do passo
STEP_LENGTH                                         → comprimento assumido/calibrado
```

**O que se grava por passo** (não o IMU todo, só isto):

| Campo | Tamanho aproximado |
|---|---|
| timestamp (ms desde início da sessão) | 4 bytes (u32) |
| duração desde o passo anterior (cadência) | 2 bytes |

~6 bytes por passo. A um ritmo de futebol (varia muito, mas ordem de
grandeza ~1-3 passos/segundo em corrida), 90 min geram uns milhares de
eventos — **dezenas de KB no total**, não MB. Isto já dá, por reconstrução:
distância total, perfil de velocidade ao longo do jogo, zonas de
intensidade, contagem/duração de sprints — sem guardar um único byte de IMU
bruto para isto.

### 2. Eventos técnicos/impacto (o "core" do produto, como o PlayerMaker)

Deteção por threshold (já discutido antes — `IMPACT_THRESHOLD`), mas agora
**sem baseline contínua a acompanhar**. Cada evento grava:

| Campo | Conteúdo |
|---|---|
| timestamp | quando aconteceu |
| tipo (a definir: impacto, possível toque de bola, etc.) | 1 byte |
| snippet de IMU em alta frequência (500-1000Hz) à volta do evento, com pré-roll | o "burst" já desenhado em `adaptive-sampling-proposal.md` |

Isto é exatamente o que tínhamos desenhado no burst mode — a única mudança é
que **deixa de haver baseline contínua gravada por trás** a preencher os
espaços entre eventos.

## Armazenamento estimado (120min, ~50 eventos técnicos de 500ms a 1000Hz)

| Componente | Tamanho |
|---|---|
| Eventos de passo (~5000-10000 passos × 6 bytes) | ~30-60 KB |
| Eventos técnicos (50 × 500ms × 1000Hz × 14 bytes) | ~350 KB |
| **Total** | **~400 KB** |

Comparar com os ~10MB da gravação contínua a 100Hz — **~25x mais pequeno**,
tempo de sync BLE cai de ~14min para **~35 segundos**. Isto é o que torna o
teu produto viável em campo (jogo de 90-120min) sem os problemas de
armazenamento/sync discutidos antes.

## O que isto implica para o firmware (mudanças, não é código ainda)

1. `SensorManager` continua a ler continuamente a uma taxa alta o suficiente
   para não perder nem um passo nem um impacto (100Hz é o que já está e
   deve chegar — ver nota de "ler vs. gravar" em `adaptive-sampling-proposal.md`).
2. `SessionRecorder` passa a escrever **dois tipos de registo** em vez de um
   stream homogéneo de `IMURecord` — precisa de um formato com um byte de
   tipo por registo (ver próximo documento de protocolo de ficheiro, a criar
   quando isto for confirmado).
3. `SessionManager` ganha um novo detetor de passos, correndo em paralelo ao
   já existente detetor de impacto — ambos leem a mesma amostra a cada
   ciclo de 10ms, cada um decide independentemente se gera um evento.

## O que fica por decidir

1. **Calibração do `STEP_LENGTH`** — fixo (0.85m, valor atual) ou calibrado
   por jogador (altura, ou uma calibração inicial pedida ao utilizador)?
   Stride length varia bastante entre pessoas e entre andar/correr/sprintar
   — um valor fixo vai ter erro maior nas transições de ritmo.
2. **Distinguir "passo normal" de "passo de sprint"** — pode precisar de
   lógica adicional além do simples threshold (cadência + magnitude,
   provavelmente).
3. **O que conta como "evento técnico"** — só impacto/pisadela forte (o que
   já está pensado), ou também tentar distinguir toque de bola (isso é mais
   parecido com o que o PlayerMaker faz de verdade — mas exige um algoritmo
   de classificação mais sofisticado do que um simples threshold, possivelmente
   fora do alcance de um MPU6050 sozinho sem mais contexto).

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Recomendação final após clarificar objetivo tipo PlayerMaker, sem heatmap |
