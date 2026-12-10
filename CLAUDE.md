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
- UI language: English, except the Romanian game terms listed under Decisions. Code, comments, identifiers: English.

## Decisions (from the owner — follow these)

1. **Role dealing:** random by default ("Deal random" is the main button); manual picking exists as an override.
2. **Rules are suggestions, not locks.** The Narrator always has full control. When something breaks a rule (wrong
   role counts, a second execution in a day, a dead player nominating), show a clear warning with the reason, but
   still allow it. Never disable an action just because it's against the rules. (Disabling is fine only when the
   app literally can't do it, e.g. no count table below 5 or above 20 players.)
3. **Language:** the app UI is in English. Only these stay in Romanian, exactly as on the character sheet: role
   names, role power and example text, team and type names (Cetățeni, Străini, Impostori, Mafia, Buni, Răi, Mafiot)
   and marker names (Otrăvit, Protejat, Stăpân, Fals Mafiot, Amețit). Everything else is English ("New game",
   "Kill", "Night 2", "Votes needed").
4. **Night prompts (milestone 4):** each night step suggests what to tell or show the player according to the rules,
   computed from the true game state (e.g. Vecin: "Show 1 finger"). If the player is Otrăvit or is the Amețit, the
   step points out that they can be given false info, and the Narrator can pick a different answer.
5. Accepted: Tailwind 4 `@theme` tokens; 16–20 players add Cetățeni; the reminder mapping below; blocking setup
   above 20 players; repeating a Cetățean at 19–20; the reveal step not being saved.
6. **Bottom sheets are vaul**, and every confirmation is a vaul sheet (`ConfirmSheet`), never `window.confirm`.
7. **Undo** must feel instant and show a toast saying what was undone ("Undid: Rebeca (Doctor) was killed").
8. **Log entries** are English with Romanian role names; the phase is stored separately ("Night 2" + "Rebeca (Doctor)
   was killed").
9. **Commit after each milestone** (tests green, CLAUDE.md updated). Don't push unless asked.
10. **Wording: "voted out", never "execute".** Everywhere in the English UI, log, warnings and win reasons
    ("Vote out", "Ioana (Vecin) was voted out (5 votes)", "Voted out today"). Code identifiers (`execute()`,
    `executedToday`) and the Romanian role texts ("executat prin vot") stay as they are.

## Stack

- Next.js 16 (App Router) + TypeScript (strict), static export (`output: 'export'` in `next.config.ts`)
- Tailwind CSS v4. **Design tokens live in `@theme` in `app/globals.css`** (v4 has no `tailwind.config`); never
  hard-code colours/fonts in components.
- Zustand with `persist` (localStorage key `mafia-narator`) for game state; one store (`store/game.ts`); undo = history
  stack of previous `GameState` snapshots (capped at 200).
- Game rules live in pure functions under `lib/game/`, separate from UI. Store changes go through
  `apply(fn: GameState => GameState)`, which pushes the previous state onto the undo stack.
- @dnd-kit/sortable (seat reorder), vaul (bottom sheets).
- PWA: a hand-made service worker, not Serwist. `@serwist/turbopack` serves the worker from a route handler (no
  documented static-export support) and `@serwist/next` needs the webpack build; a static export only needs every
  file of `out/` precached, so `scripts/build-sw.mjs` does that after `next build`.
- Tooling: ESLint (`npm run lint`), Prettier (`npm run format`), Vitest (`npm test`).

## Commands

- `npm run dev` — dev server on http://localhost:3000 (no service worker in dev)
- `npm test` — Vitest (`tests/**/*.test.ts`)
- `npm run build` — static export into `out/` + `out/sw.js`. Run it before `tsc --noEmit`: it generates the
  `LayoutProps` types.
- `npm run serve` — serve `out/` on http://localhost:4173 like Vercel (offline/install/Lighthouse testing; the
  `prod` entry in `.claude/launch.json`)
- `npm run icons` — re-render `public/icons/*.png` (committed)
- `npm run lint`
- `node scripts/screens.mjs before|after|check [name]` — screenshots of every screen at 375×812 from seeded states
  into `docs/ui-audit/<set>/` (headless Edge over CDP; `BASE` defaults to the `npm run serve` build, set
  `BASE=http://localhost:3000` for dev). Also prints any visible tap target < 44px or text < 12px. `check/` is
  gitignored; `dump <scene>` prints a scene's store JSON.
- Deploy: see README ("Deploy"): Vercel, Next.js preset, `npm run build`.

## Conventions / gotchas

- Anything reading the persisted store must wait for client mount (`useMounted` in `store/game.ts`; `SetupShell`
  already does this), otherwise static prerender (no game) and client (saved game) mismatch on hydration.
- Every game change goes through `apply(fn)` with a pure function from `lib/game/`, so it's undoable. Game actions
  (`lib/game/actions.ts`) return `{ state, warnings }` and log themselves; call them via the store's `act(fn)`, which
  returns the warnings — show them with `toast(w, "warn")`, never a blocking dialog. UI-only state (open sheets,
  reveal progress, circle/list view) stays in React state; `blur` is UI state in the store (saved, not undoable).
- `undo()` returns the text of the newest log entry it removed (or "last change"), for the undo toast.
- Marker expiry lives only in `REMINDER_EXPIRY` (`lib/game/actions.ts`): Protejat and Executed today at dawn;
  Otrăvit, Stăpân and Killed tonight at dusk. `executedToday` is cleared at dawn (the Gropar uses it that night).
- Marker names: `REMINDER_LABELS` in `lib/data/roles.ts`. Otrăvit, Protejat, Stăpân, Fals Mafiot, Amețit are
  Romanian (character sheet); Killed tonight / Voted out today / Power used are app-only, so English.
- Circle layout (`components/grimoire/layout.ts`) spaces tokens evenly by arc length on an ellipse and picks the
  biggest token (44–112px wide, ≥ 44px tall) that doesn't overlap; `tests/layout.test.ts` checks 5–20 on 375px.
- Toasts: `toast(text, tone, undo?)` / `<Toaster/>` in `components/ui/Toast.tsx` (mounted in the root layout), at the
  bottom above the action bar. Run a game action from the UI with `runAction(fn, quiet?)`: it shows warnings, then a
  toast with the new log line and an inline Undo (5 s) that calls the store's `undoTo(historyLength)`, so it undoes
  exactly that action even after later ones. `quiet` = warnings only (when a sheet stays open).
- Game screens share `GameHeader` / `IconButton` / `ActionBar` / `PrimaryAction` (`components/grimoire/GameChrome.tsx`):
  back, title, secondary actions as 44px icon buttons, Undo; one primary action, full width, bottom, above the
  safe-area inset ("Next step" / "Start day N" at night, "New nomination" / "End day N" by day, "Start night N" /
  "Start day N" on the Grimoire). Secondary things go in the header or Grimoire → Menu (Hide roles, text size,
  circle view, keep screen on, red tint, declare winner). Icons: lucide-react only, no emoji/glyphs as icons.
- Role icons: `ROLE_ICONS` in `lib/data/roles.ts` (lucide), drawn by `RoleIcon` (team colour by default). Grimoire
  tokens at 15+ players show the icon instead of the role name.
- Show mode (`components/night/Show.tsx`): night steps with something to show carry a structured `step.show`
  (`ShowInfo` in `lib/game/night.ts`: number, yesno, role + players, roles, you-are). `AnswerCard` shows it big with
  −/+ / DA-NU / Change role; the Narrator's override is UI-only (`usePicks`, not saved, dropped if the rules' answer
  changes) and is what `ShowOverlay` shows (full screen, `show-*` tokens = cream on black in both themes).
- Night picks: `SeatPicker` (`components/night/SeatPicker.tsx`) is a seat circle up to 12 players, a list above (toggle
  either way). A pick that completes a step with nothing to show and no warnings auto-advances after 400 ms
  (`autoAdvances()` in the night page) with a toast like "Otrăvit: Vlad · Undo"; info steps never auto-advance.
- Vote counter (`components/day/VoteCounter.tsx`): one voter at a time in voting order (No / Up, dots to go back,
  `navigator.vibrate(15)`), "List" for the old all-at-once view. It reopens after the last raised hand.
- "Since last time": `sinceLastTime(state)` (`lib/game/summary.ts`, derived from state + log, no new saved fields) →
  `SinceCard` at dawn and in the Grimoire recap sheet, which opens once per day (`seenSummary` pref) and from the
  header. Vote results also contain "→" in the log, so role changes skip "Vote on …" lines.
- Privacy: `GameEnvironment` veils the screen (non-persisted `useVeil`) on `visibilitychange` → hidden and on a 600 ms
  long press anywhere (the click that ends it is swallowed); only a tap on the veil reveals. `textSize`
  (normal/large/xl → `TEXT_SCALE`) sets the root font size; header icon buttons and circle seat badges use fixed px
  so they still fit.
- Setup: `parseNames()` (`lib/game/setup.ts`) splits pasted text on new lines/commas/semicolons and strips emoji and
  numbering; saved groups (`groups` in the store beside `lastNames`) are saved from the reveal screen and listed on
  Players.
- Animations: `animate-fade-in` (150 ms) / `animate-rise` (180 ms) tokens; a global `prefers-reduced-motion` rule
  cuts all animations and transitions.
- The player sheet always offers every action (Kill, Execute, Shot by Vânător, Revive, Dead vote, Change role);
  only the emphasis changes with alive/dead.
- `players` is always kept in seat order (`players[i].seat === i`); use `renumber()` after adding/removing.
- Player ids use `Math.random`, not `crypto.randomUUID` (needs a secure context; the phone may use plain http on LAN).
- `lastNames` lives in the store beside `game` (same localStorage key), so "Delete game" keeps it.
- Setup extras are stored on players: Amețit's fake role = `shownRoleId`; Fals Mafiot = a `fals-mafiot` reminder
  (`fromRoleId: 'profet'`). `setRole()` keeps both consistent after manual overrides.
- Night script (`lib/game/night.ts`): `buildNightSteps(state)` recomputes the whole night from state on every render;
  `phase.step` indexes into it. Steps the Narrator has passed (`setNightStep` marks them) or recorded input on stay in
  the list even if that player later dies or changes role, so the numbering never shifts backwards. Inputs live in
  `state.night.inputs[stepId]` (step id = `roleId:playerId`); `state.night.startAlive` is who was alive at dusk
  (→ "died tonight", Martor, dawn summary). `beginNight()` resets it when a night starts.
- Night rules encoded there: the Amețit wakes as their fake role (false info allowed, no real power: Doctor/Sclav
  markers aren't added); poison is read live, so the Otrăvitor's pick affects later steps the same night; Protejat
  only works if the Doctor isn't Otrăvit; Soldat/Primar protection is off if they're Otrăvit; a poisoned Bau-bau's
  kill doesn't apply by default. Random suggestions (Îngrijitor/Bibliotecar/Detectiv, bluffs) are seeded from the
  step id + a re-roll counter, so they're stable between renders.
- `changeRole()` to a Mafia role sets `state.newMafiot`, which adds the "New Bau-bau" wake step (order 4 if it happened
  during the day, right after the Bau-bau step if during the night).
- Day (`lib/game/day.ts`): a nomination is created by `nominate()`, hands are raised with `toggleVoter()` (voters kept
  in voting order; a dead voter's dead vote is used, and given back on un-tick only if this nomination used it), and
  `lockVote()` makes it count, saving `needed` = votes needed with the players alive at that moment. `blockInfo()`
  derives everything else (statuses, who's on the block, the number to beat): ≥ needed AND > today's highest; a tie
  with the highest clears the block but keeps that count to beat. The Copil fires inside `nominate()` (first time
  only; uses the nominator's true role; Spion → "Trigger anyway" via `copilTrigger()`; Otrăvit/Amețit Copil →
  nothing, power spent) and sets `dayOver`. Vânător: `shotOutcome()` + `vanatorShoot()` (adds Power used always).
  `endDay(state, executeId | null)` executes then starts the night in one undo step. The Primar banner uses
  `primarWinsWithoutExecution()` (3 alive incl. a non-Otrăvit Primar).
- Win checks (`lib/game/win.ts`): the store's `apply()` runs `reviewAfter(before, after)` on every change, in the same
  undo step. It derives a `WinEvent` (deaths, execution, alive just before, who was Otrăvit just before — dusk clears
  Otrăvit in the same change that ends a day — and whether a day ended), sets `pendingTakeover` (Omul din umbră alive,
  not Otrăvit, ≥ 5 alive just before the Bau-bau died) and `pendingWin` from `checkWin()`. The app never sets
  `winner` itself: `GameAlerts` (on /game, /game/night, /game/day) shows the takeover banner and the full-screen win
  screen; "Confirm win" → `confirmWin()`, "Keep playing" → `keepPlaying()`. Order in `checkWin`: Martir executed
  (real, not Otrăvit) → Răii; Bau-bau dead without takeover (and not a night self-kill with an Impostor alive) →
  Buni; ≤ 2 alive after a death → Răii; day ended without execution with 3 alive incl. the real, non-Otrăvit Primar →
  Buni. "Declare winner" (Grimoire → Menu) sets `pendingWin` for confirmation.
- Log: `LogList` (grouped by phase, filters, "Copy log" with an http fallback since the clipboard API needs https);
  copied text is `Phase: text` per line. Night picks log as "Ioana (Otrăvitor) poisoned Vlad"; `execute(s, id,
  detail)` adds "(5 votes)" / "(Copil)".
- Service worker (`scripts/sw-template.js` → `out/sw.js`): precaches every build file, cache-first, navigations
  map `/x` → `/x.html`, the router's `.txt` payloads match with `ignoreSearch`. No `skipWaiting` on install: a new
  version waits until the Narrator taps "Reload" in `components/ServiceWorker.tsx` (registered in production only).
- Saved games: persist `version` = `SAVE_VERSION` in `lib/game/migrate.ts`. When the saved shape changes, bump it and
  add a step to `migrateSaved()` (+ a fixture test in `tests/migrate.test.ts`). If a save can't be parsed or
  migrated, the raw string goes to `mafia-narator-backup` and `loadError` shows "Couldn't load the saved game" on
  Home (Copy raw data / Start fresh); nothing is ever silently wiped.
- `GameEnvironment` (in the root layout, so it covers every page): `.theme-night` on `<html>` during night phases,
  Dim (black overlay, 0–70%) and red-tint (multiply) overlays at night, and the screen wake lock during a game.
  Night theme = token overrides in `app/globals.css`, so components never special-case night; `tests/contrast.test.ts`
  checks every text/background token pair ≥ 4.5:1 in both themes. Text on filled good/evil uses `text-on-fill`
  (white by day, dark at night), never `text-white`.
- No text under 12px (`text-xs` is the smallest); tap targets ≥ 44px; circle tokens use 12–14px and switch to a
  "+n" marker badge when small.
- Bottom sheets: `Sheet` / `ConfirmSheet` in `components/ui/Sheet.tsx` (vaul). Don't add `"use client"` to
  components only used from client pages (Next's editor plugin then flags function props).
- 19–20 players: there are only 13 Cetățeni, so dealing repeats Cetățeni (shown as a duplicate warning), and the
  Amețit's fake role may have to be one that's in play.
- Rule-breaking setups produce warnings from `validateSetup()`; nothing is blocked except player counts outside 5–20
  (no count table).
- Read `node_modules/next/dist/docs/` before using Next APIs (see AGENTS.md); this Next version differs from older
  training data.

## Folder structure

```
app/            page.tsx = Home; setup/players, setup/roles, setup/extras, setup/reveal;
                game = Grimoire, game/night = night script, game/day = day tools; roles = role reference (search);
                about = rules & install; manifest.ts
components/     ServiceWorker; setup/ (SetupShell); grimoire/ (Circle, layout.ts, PlayerList, PlayerSheet, bits, GameAlerts, GameEnvironment,
                GameChrome, SinceCard, LogList); night/ (SeatPicker, Show);
                ui/ (Button, PlayerPicker, RoleCard [compact|normal|large], RoleIcon, RolePicker, TeamBadge,
                Sheet+ConfirmSheet, Toast, WarningList, PageHeader); day/ (VoteCounter)
lib/data/       roles.ts (+ ROLE_TYPES, TYPE_LABELS, TYPE_SINGULAR, REMINDER_LABELS), counts.ts
lib/game/       types.ts, setup.ts, actions.ts, night.ts, day.ts, win.ts, summary.ts, migrate.ts; lib/clipboard.ts
scripts/        build-sw.mjs + sw-template.js (service worker), make-icons.mjs, serve-out.mjs, screens.mjs
docs/ui-audit/  before/ and after/ screenshots for UI-AUDIT.md (milestone 8)
public/icons/   192, 512, maskable 512, apple-touch-icon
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
interface Nomination { nominator: string; nominee: string; voters: string[]; votes: number; locked: boolean; needed?: number; usedDeadVotes: string[]; copil?: 'executed' | 'spion' | 'no-effect' | 'powerless' }
interface LogEntry { at: string; phase: string; text: string }
interface GameState { version: 1; players: Player[]; phase: Phase; nominations: Nomination[]; executedToday: string | null; log: LogEntry[]; winner?: Team; pendingWin?: { winner: Team; reason: string }; pendingTakeover?: string; dayOver?: boolean; night?: NightRecord; bluffs?: string[]; newMafiot?: {...} }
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
  (`evil-tint`). Ink `#2B2722` (`ink`), muted `#706659` (`muted`; the sheet's `#7A7063` was 4.2:1 on paper, under
  AA), dark `#2B2622` (`dark`). Night overrides live in `.theme-night` in `app/globals.css`.
- Fonts via next/font: Playfair Display (`font-display`: titles, role names, 700/900) and Lato (`font-sans`: body,
  400/700/900)
- Role cards: rounded 8px, 5px left accent bar in the team colour, role name in Playfair, power text, example in a
  tinted box with a small "EX." label
- Team badges: pill, uppercase "BUNI" / "RĂI", white text on team colour
- Mobile first (design at 390px wide), tap targets ≥ 44px, primary actions at the bottom of the screen within thumb
  reach

## Milestones

1. **Skeleton** ✅ — scaffold, types/roles/counts, store with persist + undo, Button/RoleCard/TeamBadge, Home screen
   ("New game", "Continue game" if a saved game exists, "Delete game" with confirm), temporary `/roles` page, Vitest
   data tests.
2. **Setup** ✅ — `lib/game/setup.ts` + tests; `/setup/players` (add, rename
   in place, remove, drag reorder via handle, "Use last players"), `/setup/roles` (counts summary, Deal random /
   Re-deal, per-seat role picker sheet, warnings + "Continue anyway"), `/setup/extras` (Amețit fake role, Fals
   Mafiot; auto-skipped when neither is in play), `/setup/reveal` (pass-the-phone, Amețit sees fake card, Skip
   reveal, Start night 1 → `/game`).
3. **Grimoire** ✅ — `lib/game/actions.ts` + tests (kill, execute, revive,
   dead vote, markers, changeRole, nextPhase with marker expiry, votesNeeded); `/game` with header (phase, Log,
   Hide/Show blur, List/Circle, Undo), circle view (list by default above 12 players), centre stats, player sheet,
   log sheet, next-phase confirm sheet; vaul for all sheets; undo toasts.
4. **Night script** ✅ — `lib/game/night.ts` + tests (step order, first-night info steps at 7+ players, bluffs,
   per-role suggestions with Spion/Mistic alternatives, Bau-bau resolution incl. Protejat/Soldat/Primar/self-kill
   and successor, Martor/Gropar conditions); `/game/night` (one step per screen, progress, wake/sleep hints, picker,
   dawn summary → Start day); Grimoire "Night script" button; setup and "Start night N" open the script.
5. **Day** ✅ — `lib/game/day.ts` + tests (voting order, on-the-block + tie rule, dead votes, Sclav warning, Copil
   incl. Spion/Amețit/Otrăvit, Vânător incl. Mistic/Otrăvit, one execution per day, Primar banner); `/game/day`
   (stats, nomination cards with status, New nomination sheet, vote counter sheet with Lock vote, Vânător sheet,
   End day sheet → night script); Grimoire "Day tools" button.
6. **Win checks + log** ✅ — `lib/game/win.ts` + tests (every condition and edge case incl. takeover at 5 vs 4 alive,
   Otrăvit/dead Omul din umbră, Martir Otrăvit/night/Vânător, Primar real/Amețit/Otrăvit, 2 alive at night, night
   self-kill); takeover banner; win screen with roles + log, Confirm win / Keep playing; Grimoire Menu (Declare winner,
   log); log grouping/filters/Copy log; Home "Game over" + "New game, same players" → Roles.
7. **PWA, offline, wake lock, night dimming, deploy** ✅ — hand-made service worker + update prompt, manifest and
   icons, saved-game migrations with backup, wake lock (Menu toggle), night theme + Dim slider + red tint, `/roles`
   reference with search, `/about` (rules, install, iOS 18.4 wake-lock note), 12px / 44px / safe-area pass,
   `vercel.json`, README "Deploy". Offline tested on the production build (cold start, every route, refresh
   mid-night, update prompt).
8. **UI pass** ✅ — audit + before/after screenshots in `UI-AUDIT.md`; 8a Show mode; 8b seat-circle picker,
   auto-advance with Undo toast, big answer + small reasoning; 8c one-voter-at-a-time vote counter; 8d role icons;
   8e "Since last time" card (dawn + day recap); 8f one header + one bottom action, toasts with Undo; 8g paste list +
   saved groups; 8h veil on background/long press, text size; 8i lucide icons instead of glyphs, compact player
   sheet, day stats, empty state, transitions; 8j Dim/Red behind the night header's light button.

Status notes: "Continue game" goes to `/setup/players` while the phase is still setup, else `/game`. Once `winner` is
set, Home shows "Game over" with "New game, same players" (store `newGame(names)`) and "Review last game".
