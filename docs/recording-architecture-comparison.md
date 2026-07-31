# Arquitetura de gravação — Comparação detalhada

> Três opções, para decidires com números à frente em vez de intuição.
> Nenhuma está implementada — isto é para escolheres antes de mexer em código.

## As três opções

**A. Contínuo + burst** (a que descrevi antes)
Grava o jogo inteiro a 100Hz, com picos a 500/1000Hz nos eventos.

**B. Só eventos**
Nunca persiste a baseline — só grava quando um evento dispara.

**C. Híbrido: baseline decimado + burst** (opção nova, provavelmente a melhor)
Grava o jogo inteiro a uma taxa **baixa** (ex.: 25Hz) continuamente, com
picos a 500/1000Hz nos eventos — mas com uma subtileza importante explicada
em §4.

---

## 1. Armazenamento (sessão de 120min, ~50 eventos de 500ms cada)

| Opção | Baseline | Burst extra | Total |
|---|---|---|---|
| A — Contínuo 100Hz + burst | 10.08 MB | +342 KB | **~10.4 MB** |
| B — Só eventos | 0 MB | +342 KB | **~342 KB** |
| C — Híbrido 25Hz + burst | 2.52 MB | +342 KB | **~2.86 MB** |

B é ~30x mais pequeno que A. C é ~3.6x mais pequeno que A.

## 2. Tempo de sync BLE (ao ritmo atual, ~12KB/s)

| Opção | Tempo de sync |
|---|---|
| A | ~14 min |
| B | ~28 segundos |
| C | ~4 min |

## 3. Que métricas cada opção permite calcular

| Métrica | A (contínuo) | B (só eventos) | C (híbrido) |
|---|---|---|---|
| Distância total percorrida | ✅ | ❌ (sem dados entre eventos) | ✅ |
| Zonas de intensidade (baixa/média/sprint) ao longo do jogo | ✅ | ❌ | ✅ |
| Aceleração média da sessão | ✅ | ❌ (só média dos eventos, não da sessão) | ✅ (com precisão ligeiramente menor) |
| Nº de sprints, duração de cada fase de jogo | ✅ | ❌ | ✅ |
| Deteção/análise fina de cada impacto (o que já queríamos) | ✅ | ✅ | ✅ |
| "Fui buscar um evento que não sabia que interessava" (análise retroativa) | ✅ — tens tudo | ❌ — se não disparou o threshold, perdeu-se para sempre | Parcial — tens o contexto geral, não o detalhe fino fora de eventos |

**Isto é o ponto decisivo:** a Opção B é essencialmente um "detetor de
impactos" — ótima se o produto for só sobre isso (ex.: risco de concussão).
Mas o teu README fala em "Progress", "Sessions", "Training" como páginas —
isto cheira a produto que quer mostrar **carga de trabalho ao longo do
jogo/treino**, não só picos isolados. Se for esse o caso, B fica fora de
questão à partida.

## 4. A subtileza importante: sensor lido vs. sensor gravado

Isto aplica-se a A e C: **ler o sensor** e **escrever no ficheiro** são duas
coisas independentes. Podes (e devias) **ler sempre a uma taxa alta o
suficiente para não perder o instante exato de um impacto** (ex.: 100Hz,
independente da taxa de gravação), e só decidir, a cada leitura, se essa
amostra é escrita na flash ou descartada:

```
- Em baseline: lê a 100Hz, mas só escreve 1 em cada 4 amostras (= 25Hz gravado)
- Em burst: lê e escreve todas as amostras (100Hz, ou sobe para 500/1000Hz)
```

Sem isto, se só lesses o sensor a 25Hz (40ms entre leituras), um impacto que
dura 10-15ms podia passar **entre duas leituras** e nunca ser detetado — o
threshold nunca dispararia. Ler sempre "rápido" para deteção, e decidir
"devagar" para gravação, resolve isto sem custo de armazenamento extra.
Isto é o que torna a Opção C viável sem comprometer a fiabilidade da deteção
de eventos.

## 5. Complexidade de implementação

| Opção | Esforço |
|---|---|
| A | Baixo — é quase o que já existe, só falta o burst |
| B | Médio — precisa de gerir múltiplos "clipes" no ficheiro em vez de um stream contínuo (metadata por evento: timestamp, duração) |
| C | Médio — precisa da lógica de decimação (§4) + o burst já descrito |

## 6. Risco de falso negativo (evento perdido por threshold mal calibrado)

- **A**: sem risco — está tudo gravado, mesmo que o burst não dispare, os
  dados a 100Hz continuam lá para análise posterior.
- **B**: risco real — se o threshold estiver mal calibrado (baixo demais →
  bateria/armazenamento gasto em ruído; alto demais → perdes eventos reais
  **irrecuperavelmente**, porque nunca foram gravados).
- **C**: risco baixo — mesmo que o burst não dispare, ficas com o contexto
  geral a 25Hz (não o detalhe fino do impacto, mas sabes que aconteceu algo
  ali, para calibrar o threshold em sessões seguintes).

---

## Recomendação (não é decisão, é a leitura dos números)

**C (híbrido)** parece o ponto de equilíbrio mais alinhado com o que o README
sugere para o produto (métricas de sessão inteira + análise fina de
impactos), e é também o que mais se aproxima do que os produtos reais fazem
(GPS trackers usam 10-18Hz para métricas contínuas — 25Hz do Axon fica
confortavelmente acima disso — e reservam alta frequência só para os
momentos que interessam).

**B** só faz sentido se o foco do produto mudar para ser especificamente um
detetor de impactos/eventos, não um tracker de performance geral.

---

## Próximo passo, se escolheres C

Definir a taxa exata do baseline decimado (25Hz? 50Hz?) — compensação entre
armazenamento e resolução das métricas contínuas. Baseado na literatura que
já vimos (10Hz chega para deteção de sprint em GPS trackers), 25Hz dá boa
margem de segurança sem gastar muito mais armazenamento.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Comparação inicial das 3 arquiteturas de gravação |
