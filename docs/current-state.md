# Frontend — Estado Atual

> Fonte: `podApi.ts`, `bleUuids.ts`, `SessionDownloader.ts`, `BinarySessionParser.ts`,
> `SessionRepository.ts`, `usePodConnection.ts`, `usePodData.ts`, `usePodStatus.ts`.
> Ainda por trazer: páginas (Home, Training, Sessions, Progress, Profile), auth.

## Camada BLE (`podApi.ts`)

Singleton (`export const podApi`) que encapsula a Web Bluetooth API:
- `connect()` / `disconnect()` — gestão de ligação, incluindo listener de
  `gattserverdisconnected` para limpar estado.
- `startSession()` / `stopSession()` / `syncSession()` — enviam
  `0x01`/`0x02`/`0x03` (batem certo com o firmware).
- `onStatus` / `onData` / `onConnection` — pub/sub simples (`Set` de
  listeners) para os hooks React consumirem.

## Parsing e download (`SessionDownloader.ts`, `BinarySessionParser.ts`)

- `SessionDownloader` — orquestra o streaming: acumula chunks, deteta EOF,
  timeout de 30s, trata desconexão a meio.
- `BinarySessionParser` — lê `IMURecord` (14 bytes, little-endian,
  `ax,ay,az,gx,gy,gz,deltaTime` — ordem confirmada correta).

## Persistência (`SessionRepository.ts`)

Em memória (array JS) — sem IndexedDB/backend. Perde-se ao recarregar a
página (já sinalizado em `05-decisions/protocol-open-questions.md` #7).

## Hooks React

| Hook | Responsabilidade |
|---|---|
| `usePodConnection` | Estado de ligação (`connected`/`connecting`/etc.) + `connect`/`disconnect` |
| `usePodStatus` | Estado do pod (bateria, gravação, `state`) + mapeamento para label legível |
| `usePodData` | Acumula chunks recebidos (máx. 50) e mantém um log de "eventos ao vivo" (`LivePodEvent`) com deteção de EOF própria |
| `useLiveEvents` | Wrapper fino sobre `usePodData` |

Todos consomem `api.pod.*` (uma camada de indireção sobre `podApi`, ainda não
vista — presumivelmente `services/dataSource.ts`).

---

## Histórico de alterações a este documento

| Data | Alteração |
|---|---|
| _(preencher)_ | Criação inicial a partir do código BLE + hooks da frontend |
