@AGENTS.md

# Mafia Narator

A mobile-first web app that a Narrator uses on their phone to run our in-person social deduction game
(a Romanian reskin of Blood on the Clocktower: Trouble Brewing). Only the Narrator uses the app.

## Product summary

- Narrator enters player names in the order they sit in a circle, assigns roles (random or manual), then runs the
  game: a Grimoire view (players around a circle, tap a player to kill / revive / execute / add markers), a
  step-by-step night script in the correct order, day tools (nominations, votes needed = ceil(alive/2), execution),
  win detection, undo for every action.
- Runs fully on the phone: no backend, works offline, state survives refresh.
- UI language: Romanian. Code, comments, identifiers: English.

## Stack

- Next.js 16 (App Router) + TypeScript (strict), static export (`output: 'export'` in `next.config.ts`)
- Tailwind CSS v4. **Design tokens live in `@theme` in `app/globals.css`** (v4 has no `tailwind.config`); never
  hard-code colours/fonts in components.
- Zustand with `persist` (localStorage key `mafia-narator`) for game state; one store (`store/game.ts`); undo = history
  stack of previous `GameState` snapshots (capped at 200).
- Game rules live in pure functions under `lib/game/`, separate from UI. Store changes go through
  `apply(fn: GameState => GameState)`, which pushes the previous state onto the undo stack.
- Later: @dnd-kit/sortable (seat reorder), vaul or Radix Dialog (bottom sheets), Serwist (PWA), more Vitest tests
  for `lib/game`.
- Tooling: ESLint (`npm run lint`), Prettier (`npm run format`), Vitest (`npm test`).

## Commands

- `npm run dev` — dev server on http://localhost:3000 (`/roles` = temporary role-card gallery)
- `npm test` — Vitest (`tests/**/*.test.ts`)
- `npm run build` — static export into `out/`. Run it before `tsc --noEmit`: it generates the `LayoutProps` types.
- `npm run lint`

## Conventions / gotchas

- Anything reading the persisted store must wait for client mount (see `useMounted` in `app/page.tsx`), otherwise
  static prerender (no game) and client (saved game) mismatch on hydration.
- Read `node_modules/next/dist/docs/` before using Next APIs (see AGENTS.md); this Next version differs from older
  training data.

## Folder structure

```
app/            page.tsx = Home; setup/players, setup/roles, setup/extras, setup/reveal;
                game = Grimoire, game/night, game/day; roles = TEMP design check page
components/     grimoire/, night/, day/, ui/ (Button, RoleCard, TeamBadge)
lib/data/       roles.ts, counts.ts
lib/game/       types.ts; later actions.ts, night.ts, win.ts, setup.ts
store/game.ts
tests/
```

## Types (`lib/game/types.ts`)

```ts
type Team = 'good' | 'evil';
type RoleType = 'cetatean' | 'strain' | 'impostor' | 'mafia';
type ReminderId = 'otravit' | 'protejat' | 'stapan' | 'fals-mafiot' | 'mort-azi' | 'executat-azi' | 'putere-folosita' | 'ametit';
interface Role { id: string; name: string; type: RoleType; team: Team; power: string; example: string; firstNight?: number; otherNights?: number; reminders: ReminderId[]; setup?: 'nobil' | 'ametit' | 'profet'; }
interface Player { id: string; name: string; seat: number; roleId: string | null; shownRoleId?: string; alive: boolean; deadVoteUsed: boolean; reminders: { id: ReminderId; fromRoleId: string }[]; }
type Phase = { kind: 'setup' } | { kind: 'night'; number: number; step: number } | { kind: 'day'; number: number };
interface Nomination { by: string; target: string; votes: number }
interface LogEntry { at: string; phase: string; text: string }
interface GameState { version: 1; players: Player[]; phase: Phase; nominations: Nomination[]; executedToday: string | null; log: LogEntry[]; winner?: Team; }
```

## Role data (`lib/data/roles.ts`)

22 roles; `power` and `example` text is exact and must not be reworded. `lib/data/roles.ts` is the source of truth
for the text.

Night order:
- First night (Impostor/Mafia info steps come before these and are generated, not roles): Otrăvitor 1, Spion 2,
  Îngrijitor 3, Bibliotecar 4, Detectiv 5, Chef 6, Vecin 7, Profet 8, Sclav 9.
- Other nights: Otrăvitor 1, Doctor 2, Spion 3, Omul din umbră 4 (only the night they become Mafiot), Bau-bau 5,
  Martor 6 (only if killed tonight), Gropar 7 (only if someone was executed today), Vecin 8, Profet 9, Sclav 10.

Groups: Cetățeni (good): Îngrijitor, Bibliotecar, Detectiv, Chef, Vecin, Profet, Gropar, Doctor, Martor, Copil,
Vânător, Soldat, Primar. Străini (good): Sclav, Amețit, Mistic, Martir. Impostori (evil): Otrăvitor, Spion,
Omul din umbră, Nobil. Mafia (evil): Bau-bau.

Setup roles: Nobil (`nobil`: +2 Străini, −2 Cetățeni), Amețit (`ametit`: shown a Cetățean card, no power),
Profet (`profet`: Narrator secretly picks a good player → `fals-mafiot` reminder).

Reminder mapping (my choice, adjust if wrong): Otrăvitor → otravit, Doctor → protejat, Sclav → stapan,
Profet → fals-mafiot, Bau-bau → mort-azi, Gropar → executat-azi, Copil/Vânător → putere-folosita, Amețit → ametit.

## Role counts (`lib/data/counts.ts`)

| Players   | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15+ |
|-----------|---|---|---|---|---|----|----|----|----|----|-----|
| Cetățeni  | 3 | 3 | 5 | 5 | 5 | 7  | 7  | 7  | 9  | 9  | 9   |
| Străini   | 0 | 1 | 0 | 1 | 2 | 0  | 1  | 2  | 0  | 1  | 2   |
| Impostori | 1 | 1 | 1 | 1 | 1 | 2  | 2  | 2  | 3  | 3  | 3   |
| Mafia     | 1 | 1 | 1 | 1 | 1 | 1  | 1  | 1  | 1  | 1  | 1   |

`getCounts(playerCount)` returns `{ base, nobil }` (nobil = +2 Străini, −2 Cetățeni). 15+ means 15–20; for 16–20 the
extra players are added as Cetățeni (decision: open to change). Throws outside 5–20.

## Design system (matches the printed Figma sheet)

- Background "paper" `#F4EFE4` (`bg-paper`), cards `#FFFCF6` (`bg-card`), card border `#D9CCB8` (`border-line`)
- Good: navy `#1E3F73` (`good`), tint `#E9EEF6` (`good-tint`). Evil: dark red `#8B1E24` (`evil`), tint `#F6E8E6`
  (`evil-tint`). Ink `#2B2722` (`ink`), muted `#7A7063` (`muted`), dark `#2B2622` (`dark`)
- Fonts via next/font: Playfair Display (`font-display`: titles, role names, 700/900) and Lato (`font-sans`: body,
  400/700/900)
- Role cards: rounded 8px, 5px left accent bar in the team colour, role name in Playfair, power text, example in a
  tinted box with a small "EX." label
- Team badges: pill, uppercase "BUNI" / "RĂI", white text on team colour
- Mobile first (design at 390px wide), tap targets ≥ 44px, primary actions at the bottom of the screen within thumb
  reach

## Milestones

1. **Skeleton** ✅ — scaffold, types/roles/counts, store with persist + undo, Button/RoleCard/TeamBadge, Home screen
   ("Joc nou", "Continuă jocul" if a saved game exists, "Șterge jocul" with confirm), temporary `/roles` page, Vitest
   data tests.
2. Setup (players + reorder, deal roles random/manual, Nobil/Amețit/Profet extras, show-roles screen with tap-to-hide)
3. Grimoire (circle + list view, player bottom sheet: kill, revive, execute, markers, dead vote; undo; privacy blur)
4. Night script generated from roles in play
5. Day (nominations, votes needed, execution, Copil/Martir triggers)
6. Win checks (Mafiot dead incl. Omul din umbră swap at ≥5 alive, 2 alive left, Martir executed, Primar) + game log
7. PWA, offline, wake lock, night dimming, deploy to Vercel

Status notes: Home's "Joc nou" routes to `/setup/players` and "Continuă jocul" to `/game`; both 404 until M2/M3.
