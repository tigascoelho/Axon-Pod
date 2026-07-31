# Hardware v2 — Até onde dá para ir (componentes adicionais em módulo)

> Base: Seeed XIAO nRF52840 Sense — Cortex-M4F @ 64MHz, BLE 5.0, IMU 6-axis
> (LSM6DS3TR-C) e microfone onboard, **1MB flash interna (programa) + 256KB
> RAM + 2MB flash QSPI onboard (dados)**, 11 GPIO / I2C / SPI / 6 ADC
> disponíveis, 5µA em deep sleep. Tudo abaixo assume módulos/breakouts que
> ligam por I2C ou SPI a estes pinos — nada disto precisa de PCB custom para
> prototipar.

## Nota sobre armazenamento (importante, mais apertado que no ESP32)

A XIAO nRF52840 tem **2MB de flash QSPI para dados** — menos que os 4MB do
ESP32 genérico que estavas a usar. Com a arquitetura de eventos que
desenhámos (~400KB por sessão de 120min), isto dá para **~5 sessões**
guardadas antes de precisares de sincronizar. Razoável para uso normal
(sincronizas depois de cada jogo), mas apertado se quiseres guardar vários
dias sem sync. Se isso for importante, há módulos de flash SPI externos
baratos e pequenos (ex.: séries Winbond W25Q, 16-128MB) que se ligam
diretamente ao mesmo barramento SPI — resolve isto sem mudar de MCU.

---

## Componentes por capacidade desbloqueada

### 1. IMU de 9 eixos (adicionar magnetómetro) — melhora técnica, não resolve heatmap

Módulos comuns: **ICM-20948** (TDK, 9-DoF num só chip, breakouts populares) ou
**LSM9DS1** (ST, também 9-DoF, breakouts Adafruit/SparkFun).

**O que desbloqueia:**
- Reduz o drift de orientação **dentro de uma janela curta** (um único
  toque/remate dura frações de segundo) — melhora a precisão de "rotação do
  pé" / "foot release zone" que já tínhamos como "alto risco de drift".
- **Não resolve o heatmap.** Mesmo com magnetómetro, o drift acumulado ao
  longo de 90-120min de jogo com muitas mudanças de direção continua a
  tornar a posição no campo pouco fiável — o magnetómetro ajuda a estabilizar
  o rumo a curto prazo, não elimina a deriva de posição a longo prazo.

**Vale a pena?** Sim, é um upgrade relativamente barato para técnica, mas
não é o componente que te dá o heatmap.

### 2. GNSS/GPS — a forma real de teres heatmap, com uma ressalva importante

Módulos pequenos existem (ex.: u-blox MAX-M10S, ou variantes ainda mais
compactas) e ligam por UART/I2C.

**A ressalva:** GPS **não funciona bem ao nível do tornozelo/pé**. O corpo do
jogador, a relva, e a proximidade ao chão bloqueiam parcialmente o sinal dos
satélites — é por isso que os GPS trackers profissionais (Catapult,
STATSports) são **montados nas costas, entre as omoplatas**, não no pé. Se
quiseres mesmo heatmap, a arquitetura realista é:

- Um **3º dispositivo** (colete/faixa nas costas, como os produtos
  profissionais) só com GPS, separado dos pods do pé — não dá para meter GPS
  no mesmo pod do tornozelo e esperar boa receção.
- Isto muda o produto de "1-2 pods no pé" para "sistema com 2-3
  dispositivos" — mais custo, mais complexidade de sincronização (3 fontes
  de dados a juntar por sessão), mas é o caminho comprovado se o heatmap
  for mesmo importante para ti.

**Vale a pena?** Só se decidires que heatmap é uma prioridade real do
produto — nesse caso não é um "componente extra" no pod do pé, é um produto
adicional em paralelo.

### 3. Barómetro/altímetro — deteção de salto (cabeceamentos)

Módulos: **BMP390** (Bosch) ou equivalentes, muito pequenos, I2C.

**O que desbloqueia:** altura/tempo de voo em saltos — relevante para jogos
aéreos (cabeceamentos), que o PlayerMaker (montado no pé) não cobre bem por
não ser esse o propósito dele. Combinado com o accel/gyro já existente,
consegues estimar tempo no ar com boa confiança.

**Vale a pena?** Sim, barato e um diferenciador real se quiseres cobrir
"duelos aéreos" — nicho que os produtos de pé normalmente não fazem bem.

### 4. Sensor de força na sola (FSR) — contacto com o solo medido, não inferido

Sensores tipo **FSR (force-sensitive resistor)**, ligam diretamente a um pino
ADC (tens 6 disponíveis), sem chip adicional necessário.

**O que desbloqueia:** tempo de contacto com o solo e força de impacto
**medidos diretamente**, em vez de inferidos por assinatura de aceleração.
Mais fiável para as métricas de "gait" que já discutimos, e dá dados de
carga/impacto mais próximos da realidade biomecânica.

**Contrapartida importante:** isto deixa de ser "um pod que se aperta na
bota" — precisas de meter o sensor **dentro da sola ou palmilha**, o que é
uma mudança de design mecânico bem maior (cablagem até ao pod, resistência à
água/suor, durabilidade sob peso). É o tipo de coisa que separa um
protótipo de laboratório de um produto vendável — vale a pena só se a
precisão do contacto com o solo for mesmo crítica para o teu caso de uso.

### 5. Fuel gauge de bateria — resolve a limitação que já tínhamos sinalizado

Módulo: **MAX17048** (ou similar), I2C, muito pequeno.

**O que desbloqueia:** faz *coulomb counting* em vez do mapeamento linear
voltagem→percentagem que já sinalizámos como impreciso (a curva real do LiPo
não é linear). Isto é uma correção barata e direta a um problema que já
identificámos, não uma feature nova.

**Vale a pena?** Sim, é dos upgrades mais baratos e com melhor relação
esforço/benefício da lista toda.

### 6. Motor de vibração (feedback háptico)

Motor de vibração pequeno, ligado a um GPIO.

**O que desbloqueia:** feedback em tempo real ao jogador (ex.: vibrar quando
deteta um evento importante, ou como aviso de bateria fraca) sem precisar do
telemóvel por perto. Mais uma feature de UX do que de medição.

---

## Resumo — prioridade recomendada

| # | Componente | Esforço | Ganho |
|---|---|---|---|
| 1 | Fuel gauge (MAX17048) | Muito baixo | Corrige limitação já identificada |
| 2 | Barómetro (BMP390) | Baixo | Novo: deteção de salto/cabeceamento |
| 3 | IMU 9-eixos (magnetómetro) | Baixo-Médio | Melhora técnica (rotação do pé), não dá heatmap |
| 4 | Flash SPI externa extra | Baixo | Só se precisares de guardar >5 sessões sem sync |
| 5 | Motor de vibração | Baixo | UX, não é medição |
| 6 | FSR na sola | Alto (mudança mecânica) | Contacto com solo medido, não inferido |
| 7 | GNSS/GPS | Alto (é outro dispositivo, não um componente do pod) | Único caminho real para heatmap — mas muda a arquitetura do produto |

**Recomendação prática:** 1, 2, 3 são upgrades incrementais razoáveis para
uma v2 sem mudar a filosofia do produto (pod discreto no pé/tornozelo). 6 e
7 são decisões de produto maiores, não "adicionar um sensor" — valem a pena
discutir separadamente se e quando fizerem sentido para onde queres levar
o Axon.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Levantamento inicial de componentes para hardware v2 (XIAO nRF52840) |
