# Frontend — Known Issues

## 🔴 `POD_STATE_LABELS` não corresponde aos estados reais do firmware

```ts
const POD_STATE_LABELS: Record<number, string> = {
  0: "OFFLINE", 1: "IDLE", 2: "ARMED", 3: "RECORDING",
  4: "OFFLINE_RECORDING", 5: "DONE"
};
```

O firmware (`config.h`) só tem 3 estados: `STATE_IDLE=0`,
`STATE_IMU_TRACKING=1`, `STATE_BLE_SYNC=2`. A tabela acima **inventa 6
estados com significados que não batem certo com os valores reais**.

**Impacto concreto:** se o pod está a gravar (`state=1` no protocolo real =
`STATE_IMU_TRACKING`), a app mostra **"IDLE"** ao utilizador — o oposto da
realidade. Se está parado (`state=0` = `STATE_IDLE`), mostra **"OFFLINE"**
(sugerindo desligado, quando pode estar perfeitamente ligado e à espera).

**Prioridade: alta** — isto é visível diretamente ao utilizador e mostra
informação errada sobre se está ou não a gravar, o que é central ao produto.

**Correção sugerida:** alinhar a tabela com o enum real do firmware:
```ts
const POD_STATE_LABELS: Record<number, string> = {
  0: "IDLE",         // STATE_IDLE
  1: "RECORDING",    // STATE_IMU_TRACKING
  2: "SYNCING",       // STATE_BLE_SYNC
};
```

## Duplicação da lógica de deteção de EOF

`SessionDownloader.ts` e `usePodData.ts` implementam **cada um a sua própria
cópia** da deteção do marcador EOF (`0x45 0x4F 0x46`). Mesma lógica, dois
sítios — se o marcador mudar (ver proposta de protocolo v2), há dois
lugares a atualizar, com risco de esquecer um. Vale a pena extrair para uma
função/constante partilhada.

## Herda os problemas já sinalizados em `05-decisions/protocol-open-questions.md`

- `handleDataNotification` ignora `byteOffset`/`byteLength` do `DataView`
  (ponto #6).
- Sem persistência real de sessões (ponto #7) — `SessionRepository` em
  memória.
- Sem feedback de erro/sucesso por comando (ponto #1) — a UI não tem como
  saber se um comando falhou.

## Camada de indireção `api.pod.*` ainda não vista

Os hooks todos importam de `services/dataSource`, não diretamente de
`podApi`. Não vi ainda esse ficheiro — pode valer a pena trazê-lo para
perceber se há alguma lógica extra (ex.: mocking, fallback) escondida aí.

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Levantamento inicial de known issues da frontend |
