# Amostragem adaptativa (baseline + burst em evento) — Proposta

> Objetivo: manter uma frequência baixa/moderada como base (poupa bateria e
> espaço) e disparar automaticamente uma frequência alta (500-1000Hz, nível
> PlayerMaker) só durante uma janela curta à volta de um evento (impacto,
> remate, pisadela forte) — sem pagar o custo de ter sempre 1000Hz ligado.

## Porque isto funciona sem mudar o formato de dados

O formato `IMURecord` já grava `deltaTime` **por amostra**, não assume uma
frequência fixa. Isto significa que **o ficheiro binário já suporta
amostragem a taxas variáveis sem qualquer alteração** — uma amostra gravada
em burst a 1000Hz simplesmente tem `deltaTime = 1`, uma amostra em baseline a
100Hz tem `deltaTime = 10`. O parser da frontend (`BinarySessionParser`) já
lê o `deltaTime` de cada registo individualmente, não precisa de saber a
frequência de antemão. **Zero alterações ao protocolo BLE ou ao formato do
ficheiro são necessárias para isto.**

---

## Capacidade de hardware disponível (MPU6050)

Confirmar em datasheet, mas o que já sabemos do `sensor.cpp` atual:

- Com DLPF ativo (`MPU6050_DLPF_BW_42`, já configurado), o acelerómetro
  interno amostra sempre a **1kHz**; o `SMPLRT_DIV` (hoje `9`, para 100Hz)
  só divide essa taxa. Ou seja, **1000Hz está disponível só mudando o
  divisor para `0`** — não precisa de reconfigurar escala nem DLPF.
- Para 500Hz, `SMPLRT_DIV = 1`.
- Mudar o divisor é uma escrita I2C simples (`mpu.setRate(n)`), custa
  microssegundos — pode ser feito em tempo real, sem parar a gravação.

---

## Desenho proposto

### 1. Dois modos de amostragem

| Modo | Taxa | Quando |
|---|---|---|
| **Baseline** | 100Hz (atual, sem mudanças) | Durante todo o jogo, por defeito |
| **Burst** | 500Hz ou 1000Hz (a decidir) | Só durante a janela de um evento detetado |

### 2. Deteção de evento

Reaproveita a constante já existente e não usada `IMPACT_THRESHOLD` (78.4
m/s² em `config.h`):

```
magnitude = sqrt(ax² + ay² + az²)   // em unidades físicas (g), após conversão
if (magnitude > IMPACT_THRESHOLD) → dispara burst mode
```

Duas formas de implementar a deteção:

**(a) Por software, no loop existente (mais simples de implementar já)**
A cada amostra em baseline, calcula a magnitude e compara ao threshold. Custo
extra desprezável (uma raiz quadrada a 100Hz não pesa nada num ESP32).

**(b) Por hardware, usando o interrupt de deteção de movimento do MPU6050
(mais eficiente, mais trabalho)**
O MPU6050 tem um pino `INT` que pode gerar interrupt por hardware quando a
aceleração excede um threshold configurado nos seus próprios registos
(`MOT_THR`, `MOT_DUR`), sem o ESP32 ter de estar constantemente a calcular
nada. Isto pouparia CPU, mas exige ligar o pino INT do MPU6050 a um GPIO do
ESP32 e um `attachInterrupt()`. **Recomendo começar pela opção (a)** — já
estás a ler a 100Hz de qualquer forma, o cálculo extra não custa nada, e só
vale a pena otimizar para hardware interrupt se a bateria mostrar necessidade
disso mais tarde.

### 3. Janela de burst (com pré-evento)

Um evento de impacto normalmente já começou a construir-se antes do
threshold ser ultrapassado (ex.: o momento do contacto é o pico, mas o
movimento de preparação já é relevante). Solução standard nestes sistemas
(o mesmo princípio de "pre-roll" usado em dashcams com deteção de colisão):

```
- Mantém um pequeno buffer circular em RAM com as últimas ~200ms de amostras
  em baseline (a 100Hz = 20 amostras × 14 bytes = 280 bytes — desprezável em RAM).
- Quando um evento dispara:
    1. Escreve o conteúdo do buffer de pré-evento para o ficheiro (contexto "antes").
    2. Muda SMPLRT_DIV para o modo burst (500/1000Hz).
    3. Continua a gravar em burst durante uma janela fixa (ex.: 300-500ms
       após o último instante em que a magnitude esteve acima do threshold —
       reinicia a janela se houver outro pico durante o burst, para não
       cortar eventos compostos como um choque seguido de ressalto).
    4. Quando a janela termina sem novos picos, volta a `SMPLRT_DIV` da
       baseline (100Hz) e volta a alimentar o buffer circular normalmente.
```

### 4. Impacto no armazenamento — o cálculo que justifica a abordagem

Assumindo, por exemplo, 50 eventos de impacto por jogo, cada um com 500ms de
burst a 1000Hz:

```
Baseline (120min a 100Hz):        ~10.08 MB  (já calculado em storage-requirements.md)
Burst extra: 50 eventos × 0.5s × 1000Hz × 14 bytes = 350 000 bytes ≈ 342 KB
```

**+342 KB é ruído comparado aos 10MB da baseline** — ou seja, tens a
fidelidade de 1000Hz exatamente onde interessa (o próprio impacto), sem
pagar o custo de ter 1000Hz ligado o jogo todo (que seriam ~100MB,
impraticável para armazenamento e sync BLE nas durações que precisas).

---

## O que fica por decidir

1. **500Hz ou 1000Hz para o modo burst?** 1000Hz iguala o PlayerMaker;
   500Hz já é 5x a baseline e reduz o já pequeno custo extra a metade.
2. **Duração da janela de burst** — proposta inicial 300-500ms, mas depende
   de quão longo é fisicamente um remate/pisadela/impacto (medível
   empiricamente com dados reais depois de implementado).
3. **Threshold exato** — `IMPACT_THRESHOLD = 78.4 m/s²` já existe em
   `config.h`; vale a pena confirmar/calibrar com dados reais de campo antes
   de confiar cegamente neste valor.
4. **Software (a) ou hardware interrupt (b) para a deteção** — recomendo (a)
   para já, ver acima.
5. Isto é ortogonal à decisão de "onde correm os analytics" (firmware vs.
   app, ponto #9 de `protocol-open-questions.md`) — a deteção de evento para
   disparar o burst mode tem de ser no firmware (é ele que decide a taxa de
   amostragem em tempo real), mas o cálculo de métricas finais a partir dos
   dados gravados pode continuar a viver na app.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Proposta inicial de amostragem adaptativa baseline+burst |
