# Arquitetura — Benchmarks da indústria

> Objetivo: justificar as decisões de arquitetura do Axon com referências
> reais de produtos estabelecidos, para não estares a decidir "às cegas" nem
> a ter de justificar escolhas só com intuição.

## Frequência de amostragem do IMU

| Produto | Sampling IMU (accel+gyro) | Posição (GPS) | Notas |
|---|---|---|---|
| **Axon (atual)** | **100 Hz** | — (sem GPS, indoor/outdoor como o PlayerMaker) | |
| Catapult IMA (Inertial Movement Analysis) | 100 Hz | 10 Hz | Usado quando não há sinal GPS ou para micro-movimento |
| Catapult OptimEye S5 (estudos de validação) | 100 Hz | 10-15 Hz | |
| PlayerMaker (montado no pé/caneleira — o mais parecido com o Axon) | **1000 Hz** | Sem GPS | Foco em toques de bola, impacto, rotação do pé |
| GPS genéricos de futebol | — | 10-18 Hz | ≥10Hz considerado mínimo para deteção de sprint |

**Conclusão prática:** os 100Hz do Axon estão alinhados com o "gold
standard" da indústria (Catapult IMA) para este tipo de sensor sem GPS. Não é
um número arbitrário de MVP — é o mesmo usado em produtos profissionais
estabelecidos.

O PlayerMaker usa 1000Hz porque o objetivo dele é diferente (deteção de toque
de bola e rotação fina do pé, não só carga física) — e isso só é viável
porque (quase de certeza) processa e extrai eventos **no próprio
dispositivo**, não sincroniza 1000Hz em bruto durante 90-120min (isso seriam
75-100MB, impraticável por BLE). Isto é relevante para o Axon: mostra que
"amostragem alta" e "sincronizar tudo em bruto" são decisões independentes —
podes ter uma sem a outra (ver `05-decisions/adaptive-sampling-proposal.md`).

## Arquitetura de transmissão: store-and-forward vs. tempo real

A validação mais importante encontrada: mesmo o Catapult, que tem um recetor
de rádio dedicado para telemetria ao vivo durante o treino, **não transmite
os dados do IMU em tempo real** — só a posição/resumo processado. Os dados
de inércia de alta resolução são sempre gravados localmente e descarregados
**depois** da sessão (via USB ou BLE, consoante o produto). O PlayerMaker
segue exatamente o mesmo padrão: sensor grava localmente, sincroniza por
Bluetooth **depois** de cada sessão.

**Isto confirma que a arquitetura do Axon (gravar tudo localmente durante o
jogo com os rádios desligados, sincronizar via BLE no fim) não é um
compromisso de MVP — é a mesma escolha de arquitetura dos produtos
profissionais**, pelas mesmas razões: largura de banda em tempo real é
limitada, e a prioridade durante o jogo é fiabilidade da gravação, não
visualização ao vivo.

---

## Decisões de arquitetura já tomadas no Axon, e a referência que as valida

| Decisão do Axon | Referência da indústria |
|---|---|
| 100Hz de amostragem IMU | Catapult IMA usa 100Hz |
| Gravar localmente, sincronizar BLE pós-sessão | Catapult (USB/rádio dedicado) e PlayerMaker (BLE) fazem o mesmo |
| Wi-Fi desligado durante gravação (anti-brownout / bateria) | Consistente com o desenho de "modo jogo offline" destes produtos |
| Sensor único no corpo/perna (sem GPS) | PlayerMaker é o comparável direto — mesma filosofia |

---

## Onde o Axon ainda não tem equivalente decidido

- **Deteção de eventos no dispositivo** (passos, sprints, impactos, zonas de
  intensidade) — Catapult e PlayerMaker fazem isto a bordo; o Axon tem as
  constantes em `config.h` mas ainda não implementado (ver `config.md`,
  ponto #9 de `protocol-open-questions.md`).
- **Amostragem adaptativa** (baixa por defeito, alta só em eventos) — ver
  proposta em `05-decisions/adaptive-sampling-proposal.md`, é o que torna
  possível ter frequências tipo PlayerMaker (500-1000Hz) sem pagar o custo de
  armazenamento/sync de as ter sempre ligadas.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial com benchmarks de indústria |
