# Catálogo de métricas para o utilizador — Físicas e Técnicas

> Baseado na comparação direta com o PlayerMaker (o produto mais próximo do
> que o Axon quer ser). Cada métrica tem uma nota de viabilidade — nem tudo
> tem o mesmo custo de implementação.

## ⚠️ Aviso importante antes da lista: 1 sensor vs 2 sensores

O PlayerMaker vende **um sensor por bota** (2 sensores, um por pé). Várias
das métricas "assinatura" dele só existem **porque tem os dois pés
cobertos** — sem isso, não dá para saber qual foi o pé que tocou, nem
comparar esquerdo vs. direito. O Axon (`axon pod`, singular) hoje só
contempla um sensor.

**Correção importante à primeira leitura disto:** o problema não é só
"atribuir" a ação a um pé — é que **um sensor num só pé simplesmente não vê
nada do que o outro pé faz**. Se o jogador remata com o pé esquerdo e o
sensor está na bota direita, esse remate é invisível, não só "não
identificado". Isto muda a forma honesta de apresentar os dados: com 1
sensor, qualquer métrica de toque/técnica tem de ser comunicada como
"[ação] com o pé direito", nunca como "total da sessão" — senão estás a
subestimar silenciosamente o jogador (ex.: "34 toques" que na realidade
foram 34 no pé direito + um número desconhecido no esquerdo).

**Quantos parâmetros mudam, em concreto (ver contagem completa e tabela
corrigida abaixo):** das ~8 métricas físicas, praticamente nenhuma muda de
forma decisiva com 2 sensores (ganho é só precisão marginal). Das ~8
métricas técnicas, **7 passam de "parciais/só um pé" para "completas
(ambos os pés)"**, e 1 (uso a duas pernas / dominância) **só existe mesmo**
com 2 sensores — é literalmente impossível de calcular com 1.

---

## Métricas físicas (mais fáceis — física/threshold, não classificação)

Estas já estão bem cobertas pelo que discutimos (PDR + thresholds), viáveis
com 1 sensor:

| Métrica | Como se deriva |
|---|---|
| Distância total | Contagem de passos × comprimento de passada |
| Velocidade máxima (top speed) | Cadência de passo no pico |
| Nº de sprints, distância de sprint, duração de sprint | Threshold de velocidade sustentado (≥0.5s para contar como "esforço", segundo a literatura) |
| Distância em "high-speed running" | Zona de velocidade 16-20 km/h |
| Acelerações/desacelerações por banda de intensidade | Derivada da velocidade estimada (bandas típicas: 1-2, 2-3, 3-4, >4 m/s²) |
| "Player Load" / carga física agregada | Soma vetorial de G-force nos 3 eixos ao longo da sessão |
| Work rate / zonas de intensidade | Tempo passado em cada banda de velocidade |
| Perfil de fadiga (1ª vs 2ª parte) | Comparar métricas por período |

## Métricas técnicas (mais difíceis — precisam de classificação, não só threshold)

<cite index="65-1">O PlayerMaker regista toques na bola, passes, remates, drible, primeiro
toque, uso a duas pernas e velocidade de pontapé.</cite> <cite index="70-1">Os sensores amostram
a 1000Hz, o que permite medir cada micro-movimento — incluindo impacto com
o chão, com a bola, e a rotação de cada pé.</cite>

| Métrica | Com 1 sensor (só um pé) | Com 2 sensores | Nível de dificuldade algorítmica |
|---|---|---|---|
| Toques na bola (contagem) | Parcial — só vê toques do pé instrumentado | Completo — ambos os pés | Alto — precisa de classificação treinada |
| Tempo de posse / "time to release" | Parcial | Completo | Médio-Alto |
| Velocidade/potência de pontapé | Parcial (só se o pontapé for com o pé sensorizado) | Completo | Médio — mais próximo de um threshold |
| Remate (shot) vs. passe vs. clearance | Parcial | Completo (mas ver nota abaixo) | Muito alto — <cite index="65-1">distinguir tipo de ação</cite> pode precisar de contexto que o IMU não tem |
| % de passes completos, rede de passes | **Provavelmente inviável de qualquer forma** | Idem | Precisa de saber a posição de outros jogadores — fora do alcance de um sensor no pé, com 1 ou 2 |
| Drible / agilidade | Parcial | Completo | Alto |
| Primeiro toque (qualidade) | Parcial | Completo | Alto — provavelmente o mais difícil |
| **Uso a duas pernas / pé dominante** | **Impossível** — não há segundo pé para comparar | **Único jeito de existir** | Médio, dado o 2º sensor |
| Rotação do pé / "foot release zones" | Parcial | Completo | Alto — sem magnetómetro, drift desprezável só porque a janela é curta (fração de segundo) |

---

## Decidido: 2 sensores — novas categorias que isso desbloqueia

Com 2 sensores confirmados, além de tornar completas todas as métricas
técnicas acima, abrem-se mais duas categorias.

### Métricas de "gait" (padrão de passada) — novas

<cite index="83-1">Tempo de contacto com o solo, tempo de voo, e comprimento de
passada</cite> são comuns em produtos avançados, medidos diretamente por
passada (não assumidos como constante, ao contrário do `STEP_LENGTH` fixo
que tens hoje em `config.h`):

| Métrica | O que mede | Nota |
|---|---|---|
| Tempo de contacto com o solo | Quanto tempo o pé fica no chão por passada — indicador de eficiência e fadiga | Assinatura clara no accel/gyro (impacto + travagem) |
| Tempo de voo | Tempo entre apoios | Complementar ao anterior |
| Comprimento de passada **medido** (não assumido) | Substitui o `STEP_LENGTH` fixo por uma estimativa dinâmica por passada | Melhora a precisão da distância total — resolve a limitação de stride length variar com velocidade/fadiga que já tínhamos sinalizado |
| Assimetria de passada (esquerda vs. direita) | Diferença de tempo de contacto/comprimento entre pernas | **Só com 2 sensores** — possível indicador de fadiga assimétrica ou risco de lesão |

### Mudanças de direção e posse de bola — novas

<cite index="83-1">Mudanças de direção com e sem bola</cite>, e <cite index="46-1">estatísticas
de posse/não-posse de bola e número de recuperações</cite>:

| Métrica | Viável? | Nota |
|---|---|---|
| Mudanças de direção **sem bola** (agilidade pura) | ✅ Boa viabilidade | Pico de yaw-rate (gyro) + desaceleração lateral — mais próximo de threshold que de classificação |
| Mudanças de direção **com bola** | ✅ Viável, mais difícil | Precisa de já estar em "modo posse" para distinguir de um corte normal |
| Tempo em posse / tempo sem bola | ✅ Viável | Só precisa de saber "estou a controlar a bola agora" (frequência de toques) — diferente de "% de passes completos", que continua a precisar de contexto externo (posição de outros jogadores) |
| Nº de recuperações de bola (regains) | ⚠️ Parcial | Aproximável por "início de posse depois de período sem toques", mas não distingue recuperar de adversário vs. receber passe de companheiro — margem de erro real |
| Score de equilíbrio técnico entre pernas | ✅ Só com 2 sensores | Combina uso a duas pernas + assimetria de passada |

---

## A distinção que importa para o roadmap

**Físicas** = física + estatística simples. Implementáveis com o que já
desenhámos (PDR, thresholds, burst mode). Baixo risco, podes começar já.

**Técnicas** = precisam de um pipeline de Machine Learning:
1. Recolher sessões com ações **rotuladas manualmente** (ex.: gravar um
   jogador a fazer 50 remates conhecidos, 50 passes conhecidos, etc.)
2. Treinar um classificador (fora do dispositivo, na app/backend) com os
   snippets de burst dessas ações rotuladas
3. Validar a precisão antes de mostrar isto ao utilizador como facto
4. Só depois, opcionalmente, portar uma versão leve para correr no
   nRF52840 (TinyML), como já discutimos

**Recomendação de sequência para o roadmap:** lançar primeiro com as
métricas físicas + deteção de "evento genérico" (impacto/toque, sem
classificar o tipo) — já dá valor real e é o que a Fase 3 do teu roadmap
atual já previa. Adicionar classificação técnica fina como fase seguinte,
explicitamente depois de teres dados rotulados suficientes para treinar e
validar um modelo — não é razoável prometer "deteta remates" sem esse
trabalho de recolha e validação primeiro.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Catálogo inicial, comparado com PlayerMaker |
