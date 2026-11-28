# Implementation contracts

Clarifications on top of `docs/spec.md` that every part of the codebase must agree on.
"Owner" below also covers site admins (see "Site admin"). Types live in
`packages/core/src/types.ts`; callable request/response schemas in `packages/core/src/api.ts`.

## Firestore documents

Times are epoch milliseconds (`number`) everywhere **except** TTL fields: every `expireAt` is a
Firestore `Timestamp` (TTL policies require it).

### `games/{gameId}` — written by the owner's client

Create (non-anonymous user only) with exactly these keys:
`ownerId` (= auth uid), `title` (1–100 chars), `createdAt` (serverTimestamp), `playerLanguage`
("he" | "en"), `settings` (GameSettings), `printLayout` (PrintLayout), optional `customPatterns`
(Pattern[] with `cells`, max 20), optional `logo` (image folder `users/{uid}/images/{imageId}`, shown on
the projector; never printed). Never `contentLocked` / `clonedFrom` / `currentSessionId` /
`roundDefaults` (Functions only: `startRound` sets `currentSessionId`, the round the projector
follows; `startRound` and `endRound` save the round's options as `roundDefaults`
`{ medium, mode, verification, patternIds, boardsPerPlayer, autoMark, onWin, autoDrawIntervalSec }`,
which prefill the next round).

Owner updates may change only `title`, `playerLanguage`, `settings`, `printLayout`, `customPatterns`, `logo`.
Once `contentLocked == true`: `settings.rows`, `settings.cols`, `settings.boardsPerSheet`,
`settings.freeSpace.enabled/row/col` are frozen (`settings.freeSpace.content` stays editable — it only
affects display/print). No client delete (use `deleteGame`).

### `games/{g}/items/{itemId}` — owner client, only while the game is unlocked

`{ type: "text", text, createdAt }` or `{ type: "image", storagePath, text? (caption), createdAt }`.
`storagePath` is the image **folder** `users/{uid}/images/{imageId}`; it holds `thumb.webp` (≈256 px,
screens) and `print.webp` (≈1200 px, printing). Text ≤ 200 chars.

### `games/{g}/sheets/{serial}` and `boards/{boardId}` — Functions only

Sheet doc ID = zero-padded serial (`formatSerial`), board ID = `boardId(serial, slot)`.

### `games/{g}/members/{uid}` — Functions only. `{ sessions: { [sessionId]: "player" | "display" }, display?: true, expireAt? }`

`display: true` is a game-wide display (a redeemed display link): it reads every round of the game
like a round display, and ending a round does not stamp its `expireAt` (set at redemption,
`LIMITS.displayMemberDays`).

### `games/{g}/private/display` — Functions only, never client-readable. `{ tokenHash, expiresAt (ms), used }`

### `games/{g}/sessions/{sessionId}` — see `Session` type

Function-written: everything at creation (`status: "lobby"`), `draws`, `assignments`, `winners`,
`summary`, `joinCode`, `createdAt`, `endedAt`, `lastActivityAt`, `totalItems` (bag size),
`waitingCount` (players waiting for sheets), `pendingClaims` (claims awaiting host), `autoDraw.nextDrawAt`.

`screenClaim` `{ claimId, serial } | null` is the claim whose board the projector shows while it is
checked. `submitClaim` sets it for a new pending claim when nothing is on screen, and for a host's
paper check that found no bingo; `decideClaim` moves it to the next pending claim (oldest first) or
clears it when the claim on screen is decided; `draw` clears it once no claim is pending. All of this
only while `autoShowClaims` is not `false`. The owner may also set or clear it directly (show/hide).

Owner client may update only: `status` (lobby→live, live→paused, paused→live; never to/from
"ended" — use `endRound`), `autoDraw.enabled`, `autoDraw.intervalSec` (5–300), `patterns` (1–10),
`verification`, `boardsPerPlayer` (1–10), `autoMark`, `onWin`, `screenClaim` (null or
`{ claimId, serial }`), `autoShowClaims` (bool). Nothing once `status == "ended"`.
(The console normally uses the `setAutoDraw` action, which also sets `nextDrawAt`.)

Serials inside a round (`assignments` keys, `players.sheets`, `players.marks` keys, `claims.serial`,
`winners.serial`) are zero-padded strings.

- `private/drawState` `{ remaining: string[], expireAt? }` — never client-readable.
- `players/{uid}` `{ name, sheets, marks, waitingForSheets (number), joinedAt, expireAt? }`.
  Player client may update only `name` (1–30) and `marks` (keys ⊆ own `sheets`, values arrays of
  cell indices). Owner client may update only `name`.
- `claims/{claimId}` — Functions only; see `Claim` type. Readable by owner, display members, and the
  claimant (`uid == auth.uid`).

### `joinCodes/{code}` — Functions only, no client access. `{ gameId, sessionId, open, expireAt }`

## Who can read

- Owner: everything under their game.
- Member (`members/{uid}` exists): game doc, items, sheets, boards; a session only if
  `members/{uid}.sessions[sessionId]` is set (or `display` is true); players: only their own doc, or
  all if they are a display of that session or the game; claims: own (or all if display).

## Storage

- `users/{uid}/images/{imageId}/{thumb|print}.webp`: owner (non-anonymous) may create/overwrite;
  image/png|jpeg|webp|gif, < 10 MB. Any signed-in user may `get`; only the owner may `list`. No deletes.
- `exports/{gameId}/{file}.pdf`: written by Functions; readable by the game owner only.

## Info box — `printLayout.infoText`, `infoMode`, `infoImage`, `infoImageFit`

`infoText` (≤ 3000 chars) is the markup defined in `packages/core/src/markdown.ts`: blocks are
paragraphs, `# `/`## ` headings, `- `/`1. ` list items and image lines `![s|m|l](users/{uid}/images/{id})`,
optionally prefixed with `{center} ` or `{end} `; inline `**bold**`, `_italic_`, `++underline++`,
`[text]{red large}` (colours `INFO_COLORS`, sizes `INFO_SIZES`); `\` escapes markers. Clients write
it with `serializeInfoText` (the editor) and `sanitizeInfoText`; everyone reads it with
`parseInfoText` (AST, never HTML). Image lines with any other path are plain text.

`infoMode: "image"` with `infoImage` (an image folder) shows that image in the info box instead of the
text; `infoImageFit` is `"contain"` (default) or `"cover"`. `printLayoutImages(pl)` lists every image a
layout references (cleanup keeps them all); `printLayoutRenderImages(pl)` only those a sheet shows (PDF
export loads them).

## Site admin

- An admin is a non-anonymous user whose ID token has the custom claim `admin: true`. Set it with
  `pnpm admin:set <email> [--revoke] [--emulator]`; the user's token picks it up on the next refresh
  (the `/admin` page forces one).
- Rules: `isAdmin()` in both rule files. `isOwner(g)` is true for admins, so admins read and write
  everything an owner can, on every game; they may also `get`/`list` every game doc. Exports are
  readable by admins. No other extra rights.
- Callables: `Ctx.isAdmin` comes from the verified token (`req.auth.token.admin === true`, never for
  anonymous users). `requireOwner` accepts admins (`canManage`); an admin's `submitClaim` is decided
  immediately like the owner's. `cloneGame` by an admin makes the admin the copy's owner.
- `admin` callable (`adminRequestSchema`, `AdminResponses` in `packages/core/src/api.ts`), admins
  only (`permission-denied` / reason `not-admin`): `overview`, `storage`, `runJob` (`cleanupImages` |
  `endStaleRounds`). Moderation uses `liveRound` `endRound`, `deleteRound` and `deleteGame`.
- Web: `useIsAdmin(user, refresh?)` in `lib/hooks.ts`; `adminCall` in `lib/callables.ts`.

## Shared sheet components — `@bingo/sheet`

```ts
type CellView =
  | { kind: "text"; text: string }
  | { kind: "image"; url?: string; caption?: string }
  | { kind: "free"; text?: string; url?: string }; // url absent → star
type Resolve = (cellId: string) => CellView;     // cellId is an item ID or FREE

makeResolver(items: Record<string, { type: "text"|"image"; text?: string; storagePath?: string }>,
             freeContent: CellContent | undefined,
             urlFor: (storagePath: string) => string | undefined): Resolve

<SheetStyles />                       // injects sheetCss once; required wherever the components render
<ItemCell view variant="screen"|"print" />
<BoardGrid cells rows cols resolve variant? marked?: ReadonlySet<number> highlighted?: ReadonlySet<number>
           onCellClick?: (index) => void label?: string className? />
<SheetLayout serial boards={string[][] /* index = slot */} settings printLayout lang resolve qrSvg
             backgroundUrl? imageUrl?: (storagePath) => string | undefined /* info images */ />
<InfoText md imageUrl? boxHeightMm? />
qrSvg(text: string): Promise<string>  // SVG markup
renderSheetsHtml({ pages: SheetLayoutProps[], fontCss: string, lang }): string // full HTML doc for Puppeteer
```

Board cell order is identical in every language: grids are always laid out LTR (`direction: ltr` on
the grid), only text inside cells uses `dir="auto"`.

## Live round flow notes

- "Copy display link" (console and Rounds tab) calls `createDisplayLink({ gameId })` (tokens are
  single-use, `<gameId>.<secret>`) and copies `${origin}/display/${token}`. The display then opens
  `/present/:gameId`, which follows `game.currentSessionId` across rounds.
- Projector sounds: `/sounds/{spin,win,wrong}.mp3`, toggled on the projector (localStorage
  `bingo:projectorSound`). A presentation clicker's PageDown draws, in the console and on an
  owner's projector.
- The player app remembers its last joined round per game in localStorage key
  `bingo:lastRound:{gameId}` = `{ sessionId }` (used by `/s/:gameId/:serial`).
- Auto-draw: the console calls `draw` with `auto: true` when `Date.now() >= autoDraw.nextDrawAt`;
  the server refuses auto draws while `pendingClaims > 0` or the bag is empty.
- `submitClaim` from the host (owner) for a paper sheet is decided immediately (host is verifying).
- `liveRound` is a single 2nd-gen callable; `ping` warms it.
