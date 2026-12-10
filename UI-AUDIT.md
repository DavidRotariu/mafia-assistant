# UI audit (milestone 8)

Screens captured at 375×812 (2× pixels) from fixed game states with `node scripts/screens.mjs before|after`
(production build served by `npm run serve`). A 9-player game (Chef, Otrăvitor, Vecin, Doctor, Bau-bau, Profet,
Amețit as Îngrijitor, Sclav, Martor; Ioana is the Fals Mafiot) and a 15-player Grimoire. Night screens are in the night
theme because the app switches themes by phase; the Grimoire is shown in both.

Before: [`docs/ui-audit/before/`](docs/ui-audit/before/). After: [`docs/ui-audit/after/`](docs/ui-audit/after/)
(see "After" at the end).

## Problems, ranked by how much they slow the Narrator down

Score: **H** = costs seconds on every night or every vote; **M** = costs seconds a few times per game; **L** = polish.

| # | Screen | Problem | Cost | Fixed in |
|---|--------|---------|------|----------|
| 1 | Night step (pick) [16](docs/ui-audit/before/16-night1-otravitor-pick.jpg), [22](docs/ui-audit/before/22-night2-doctor.jpg), [21](docs/ui-audit/before/21-night1-sclav.jpg) | Every pick takes 2 taps (player, then Next), and the 3-column grid doesn't match where people sit: the Narrator translates "the person by the window" into a seat number every time. | H | 8b |
| 2 | Night step (info) [18](docs/ui-audit/before/18-night1-chef.jpg), [19](docs/ui-audit/before/19-night1-vecin.jpg), [17](docs/ui-audit/before/17-night1-ingrijitor-ametit.jpg) | The answer is a sentence ("Show 0 fingers", "Show the Doctor card. Point at Rebeca and Vlad.") repeated twice (instruction + "By the rules"). The Narrator then has to find physical cards or count fingers in the dark. Nothing on the phone can be shown to the player. | H | 8a, 8b |
| 3 | Vote counter [27](docs/ui-audit/before/27-vote-counter.jpg) | A list of 9–20 rows: the Narrator looks down, finds the row, taps, looks up. Voters past the 7th are below the fold, the hand emoji is yellow/grey (reads as decoration), and the "Counting clockwise from…" sentence has to be read. | H | 8c |
| 4 | Night step header [18](docs/ui-audit/before/18-night1-chef.jpg) | Dim slider + Red toggle take ~90px on every step, though they're set once per night. "Wake: Dani" repeats the name shown under the title. | M | 8j |
| 5 | Night ↔ Grimoire ↔ Day footers [08](docs/ui-audit/before/08-grimoire-day-circle.jpg), [26](docs/ui-audit/before/26-day.jpg), [18](docs/ui-audit/before/18-night1-chef.jpg) | The primary action moves: Grimoire has 2 buttons of different widths (3:2), Night has Back + Next (1:2), Day has a full-width button + a second row. The phase change ("Start night 2") sits next to the main action as an equal-looking button. | M | 8f |
| 6 | Toasts (all) | Toasts cover the header, including Undo, for 2.5 s; undo is a separate trip to the header. | M | 8f |
| 7 | Dawn [25](docs/ui-audit/before/25-night2-dawn.jpg) | Only deaths. Who's Otrăvit/Protejat today, a new Bau-bau, and who was voted out are spread over the Grimoire markers and the log. Gone once the day starts. | M | 8e |
| 8 | Grimoire 15 players [11](docs/ui-audit/before/11-grimoire-15-circle.jpg) | Tokens are small; role names are tight (Îngrijitor just fits; longer names truncate at 16+). Role identity is text only, so the team border colour is the only quick cue. | M | 8d |
| 9 | Players [03](docs/ui-audit/before/03-players.jpg) | Names are typed one by one, every game (only the very last list is remembered). | M (setup) | 8g |
| 10 | Grimoire header [08](docs/ui-audit/before/08-grimoire-day-circle.jpg) | Four text buttons (Menu, Hide, List, Undo) at the same weight; "Hide" doesn't say what it hides. Hiding the screen when a player walks past needs a precise tap on it. | M | 8h, 8f |
| 11 | Player sheet [13](docs/ui-audit/before/13-player-sheet.jpg) | The full role card (power + example) fills half the sheet; the actions start at 2/3 of the screen height. The Narrator knows the roles; the sheet is for acting. | M | 8i |
| 12 | Night: Bau-bau [23](docs/ui-audit/before/23-night2-baubau.jpg) | After the pick, the result sentence, "Simona is dead.", 2 override buttons and the grid all compete; the outcome isn't the biggest thing. | M | 8b |
| 13 | Bluffs [15](docs/ui-audit/before/15-night1-bluffs.jpg) | Bluffs are a comma list; the Narrator must find 3 physical cards. | M | 8a |
| 14 | Icons (all) | Emoji used as icons (☾ ☀ ☠ ✋ ⚠) render differently per phone; ✋ is a yellow emoji on a navy circle, ☠ is tiny on tokens. | L | 8d, 8i |
| 15 | Roles setup [04](docs/ui-audit/before/04-roles.jpg) | Each row repeats type text + team badge; with 9 rows the Continue button is fine, but the list reads as a wall of text. | L | 8d |
| 16 | Day [26](docs/ui-audit/before/26-day.jpg) | Stats card: "On the block" name squeezed to the 4th column (truncates long names); "The next nominee needs 6 votes" sentence below repeats it. Empty state is plain text. | L | 8i |
| 17 | Sheets, step changes | No transitions between night steps (content jumps); vaul sheets animate, nothing else does. No `prefers-reduced-motion` handling. | L | 8i |
| 18 | Text size | Fixed base size; no way to make text larger for older Narrators or bad light. | L | 8h |
| 19 | Reveal [06](docs/ui-audit/before/06-reveal.jpg), Extras [05](docs/ui-audit/before/05-extras.jpg), Home [01](docs/ui-audit/before/01-home-empty.jpg), About [30](docs/ui-audit/before/30-about.jpg), Win [28](docs/ui-audit/before/28-win.jpg), Roles reference [29](docs/ui-audit/before/29-roles-reference.jpg) | No blocking problems found. Reveal and Win already use a big single action; Roles reference is searchable. | — | — |

Contrast and tap targets were already checked in milestone 7 (`tests/contrast.test.ts`, 44px pass); no regressions
seen in the screenshots.

### Extra item (not in the milestone list)

**8j. Night header diet.** Move Dim and Red into a compact popover in the night header (one tap to open,
settings kept), drop the duplicate "Wake: …" label, and give the freed ~90px to the step content.

## After

Same scenes, same seeded states, production build at 375×812 (`node scripts/screens.mjs after`). New screens
have no "before": [Show Chef](docs/ui-audit/after/32-show-chef.jpg), [Show Îngrijitor](docs/ui-audit/after/33-show-ingrijitor.jpg),
[Show Profet](docs/ui-audit/after/34-show-profet.jpg), [Show bluffs](docs/ui-audit/after/35-show-bluffs.jpg),
[vote list](docs/ui-audit/after/36-vote-list.jpg), [15 players at Large text](docs/ui-audit/after/37-grimoire-15-large-text.jpg),
[day recap](docs/ui-audit/after/38-day-summary.jpg), [saved groups](docs/ui-audit/after/39-players-groups.jpg).

| Screen | Before | After | Change |
|--------|--------|-------|--------|
| Home | [before](docs/ui-audit/before/01-home-empty.jpg) | [after](docs/ui-audit/after/01-home-empty.jpg) | Unchanged. |
| Players | [before](docs/ui-audit/before/03-players.jpg) | [after](docs/ui-audit/after/03-players.jpg) | "Paste list" + "Use last players" quick buttons; drag handle is an icon. |
| Roles | [before](docs/ui-audit/before/04-roles.jpg) | [after](docs/ui-audit/after/04-roles.jpg) | Role icons on every row. |
| Grimoire, circle | [before](docs/ui-audit/before/08-grimoire-day-circle.jpg) | [after](docs/ui-audit/after/08-grimoire-day-circle.jpg) | One header (icons: recap, Day tools, Menu, Undo); one full-width "Start night 2" at the bottom; role icons. |
| Grimoire, list | [before](docs/ui-audit/before/09-grimoire-day-list.jpg) | [after](docs/ui-audit/after/09-grimoire-day-list.jpg) | Same header/bar; list/circle moved to Menu. |
| Grimoire, night | [before](docs/ui-audit/before/10-grimoire-night-circle.jpg) | [after](docs/ui-audit/after/10-grimoire-night-circle.jpg) | Night theme, same layout. |
| Grimoire, 15 players | [before](docs/ui-audit/before/11-grimoire-15-circle.jpg) | [after](docs/ui-audit/after/11-grimoire-15-circle.jpg) | Icon replaces the truncated role name; full name in the sheet. |
| Player sheet | [before](docs/ui-audit/before/13-player-sheet.jpg) | [after](docs/ui-audit/after/13-player-sheet.jpg) | Compact role row, full text behind "Role text"; actions start near the top of the sheet. |
| Night: Impostori | [before](docs/ui-audit/before/14-night1-impostori.jpg) | [after](docs/ui-audit/after/14-night1-impostori.jpg) | Big answer card. |
| Night: bluffs | [before](docs/ui-audit/before/15-night1-bluffs.jpg) | [after](docs/ui-audit/after/15-night1-bluffs.jpg) | 3 bluffs as a big answer with a Show button. |
| Night: pick | [before](docs/ui-audit/before/16-night1-otravitor-pick.jpg) | [after](docs/ui-audit/after/16-night1-otravitor-pick.jpg) | Seat circle that mirrors the room; one tap records and moves on (toast with Undo). |
| Night: Amețit info | [before](docs/ui-audit/before/17-night1-ingrijitor-ametit.jpg) | [after](docs/ui-audit/after/17-night1-ingrijitor-ametit.jpg) | False-info banner on top, big role answer, Change + Show. |
| Night: Chef | [before](docs/ui-audit/before/18-night1-chef.jpg) | [after](docs/ui-audit/after/18-night1-chef.jpg) | Big number with −/+; Dim/Red behind the header button (8j). |
| Night: Profet | [before](docs/ui-audit/before/20-night1-profet.jpg) | [after](docs/ui-audit/after/20-night1-profet.jpg) | DA/NU answer after two taps on the circle. |
| Night: Bau-bau | [before](docs/ui-audit/before/23-night2-baubau.jpg) | [after](docs/ui-audit/after/23-night2-baubau.jpg) | "Dies tonight: Simona" is the biggest thing; overrides below. |
| Dawn | [before](docs/ui-audit/before/25-night2-dawn.jpg) | [after](docs/ui-audit/after/25-night2-dawn.jpg) | "Since last time" card: deaths big, then Otrăvit / Protejat / role changes / voted out yesterday. |
| Day | [before](docs/ui-audit/before/26-day.jpg) | [after](docs/ui-audit/after/26-day.jpg) | Stats: Alive · Votes needed · Next needs · On the block; one "New nomination" bar. |
| Vote counter | [before](docs/ui-audit/before/27-vote-counter.jpg) | [after](docs/ui-audit/after/27-vote-counter.jpg) | One voter at a time: huge name, No / Up fill the bottom half, dots, running total vs needed. |
| Win | [before](docs/ui-audit/before/28-win.jpg) | [after](docs/ui-audit/after/28-win.jpg) | Icons in the roles list. |
| Roles reference | [before](docs/ui-audit/before/29-roles-reference.jpg) | [after](docs/ui-audit/after/29-roles-reference.jpg) | Icons. |

Checks after the pass: `scripts/screens.mjs` now reports any visible tap target under 44px or text under 12px on
each scene; the last run reports none. `tests/contrast.test.ts` covers the new Show-mode colours in both themes.
One full game was played at 375px (paste names, deal, save group, night 1 with an auto-advanced pick, day 1 vote
out by the step-through counter, night 2 kill, dawn card, day 2 vote out of the Bau-bau, Buni win, Home "Game over").
It found one bug, fixed: vote results ("… → on the block") were listed as role changes on the dawn card.

Not done from the audit: #15 (Roles setup rows still show type + team; the icons made them scannable enough, and
the type text matters while dealing by hand).
