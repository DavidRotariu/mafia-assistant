// UI audit screenshots: every screen at 375×812 from hand-made game states, through headless Edge/Chrome (DevTools
// protocol, no extra dependency). Needs the production build served: `npm run build && npm run serve`, then
// `node scripts/screens.mjs before|after` → docs/ui-audit/<set>/*.jpg.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SET = process.argv[2] ?? "after";
const ONLY = process.argv[3]; // optional: only scenes whose name contains this
const BASE = process.env.BASE ?? "http://localhost:4173";
const OUT = new URL(`../docs/ui-audit/${SET}/`, import.meta.url);
const BROWSERS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- game states ----------

const NAMES9 = ["Ana", "Vlad", "Ioana", "Rebeca", "Dani", "Sara", "Edi", "Mihai", "Simona"];
const ROLES9 = ["chef", "otravitor", "vecin", "doctor", "bau-bau", "profet", "ametit", "sclav", "martor"];
const NAMES15 = [...NAMES9, "Fineas", "Bogdan", "Alexandra", "Cristi", "Teodora", "Gheorghe"];
const ROLES15 = [
  "chef", "otravitor", "vecin", "doctor", "bau-bau", "profet", "ametit", "sclav", "martor",
  "spion", "soldat", "mistic", "copil", "nobil", "ingrijitor",
];

const player = (name, i, roleId) => ({
  id: `p${i}`, name, seat: i, roleId, alive: true, deadVoteUsed: false, reminders: [],
  ...(roleId === "ametit" ? { shownRoleId: "ingrijitor" } : {}),
});
const at = "2026-12-10T20:00:00.000Z";
const log = (phase, text) => ({ at, phase, text });

function game9({ roles = true } = {}) {
  const players = NAMES9.map((n, i) => player(n, i, roles ? ROLES9[i] : null));
  if (roles) players[2].reminders.push({ id: "fals-mafiot", fromRoleId: "profet" });
  return { version: 1, players, phase: { kind: "setup" }, nominations: [], executedToday: null, log: [] };
}
const allIds = (g) => g.players.map((p) => p.id);
function night1(step) {
  const g = game9();
  return { ...g, phase: { kind: "night", number: 1, step }, night: { number: 1, startAlive: allIds(g), inputs: {} },
    log: [log("Setup", "Night 1 started")] };
}
/** Night 1 with every pick made (for Profet yes/no). */
function night1Picked(step) {
  const g = night1(step);
  g.night.inputs = { "otravitor:p1": { targets: ["p3"] }, "profet:p5": { targets: ["p4", "p0"] }, "sclav:p7": { targets: ["p0"] } };
  g.players[3].reminders.push({ id: "otravit", fromRoleId: "otravitor" });
  g.players[0].reminders.push({ id: "stapan", fromRoleId: "sclav" });
  g.bluffs = ["soldat", "primar", "gropar"];
  return g;
}
function day1() {
  const g = night1Picked(8);
  g.phase = { kind: "day", number: 1 };
  g.log.push(log("Night 1", "Vlad (Otrăvitor) poisoned Rebeca"), log("Night 1", "Night 1 ended"));
  return g;
}
function day1Votes() {
  const g = day1();
  g.nominations = [
    { nominator: "p0", nominee: "p1", voters: ["p2", "p3", "p5", "p6", "p8"], votes: 5, locked: true, needed: 5, usedDeadVotes: [] },
    { nominator: "p2", nominee: "p7", voters: ["p8", "p0"], votes: 2, locked: false, usedDeadVotes: [] },
  ];
  return g;
}
/** Night 2: Vlad poisoned Mihai, Rebeca protected Ana, Dani killed Simona (the Martor), who points at Vlad. */
function night2(step) {
  const g = day1();
  g.phase = { kind: "night", number: 2, step };
  g.players.forEach((p) => (p.reminders = p.reminders.filter((r) => r.id === "fals-mafiot")));
  g.players[7].reminders.push({ id: "otravit", fromRoleId: "otravitor" });
  g.players[0].reminders.push({ id: "protejat", fromRoleId: "doctor" });
  g.players[8].alive = false;
  g.players[8].reminders.push({ id: "mort-azi", fromRoleId: "bau-bau" });
  g.night = { number: 2, startAlive: allIds(g), inputs: {
    "otravitor:p1": { targets: ["p7"] }, "doctor:p3": { targets: ["p0"] },
    "bau-bau:p4": { targets: ["p8"], killed: "p8" }, "martor:p8": { targets: ["p1"] },
  } };
  return g;
}
function day2() {
  const g = night2(7);
  g.phase = { kind: "day", number: 2 };
  g.players[0].reminders = g.players[0].reminders.filter((r) => r.id !== "protejat");
  return g;
}
function win() {
  const g = day2();
  g.pendingWin = { winner: "good", reason: "The Bau-bau (Dani) was voted out and no one took over." };
  g.players[4].alive = false;
  return g;
}
function game15() {
  const players = NAMES15.map((n, i) => player(n, i, ROLES15[i]));
  players[2].reminders.push({ id: "fals-mafiot", fromRoleId: "profet" });
  players[3].reminders.push({ id: "otravit", fromRoleId: "otravitor" });
  players[11].alive = false;
  players[11].deadVoteUsed = false;
  return { version: 1, players, phase: { kind: "day", number: 1 }, nominations: [], executedToday: null, log: [] };
}

const save = (game, extra = {}) =>
  JSON.stringify({
    state: { game, history: [], lastNames: NAMES9, blur: false, wakeLock: false, dim: 0, redTint: false, loadError: false, ...extra },
    version: 2,
  });

// Click the first button/link whose text starts with `t` (or contains it, as a fallback).
const click = (t) => `(() => {
  const els = [...document.querySelectorAll('button,a,[role=button]')].filter((e) => e.offsetParent !== null || e.getClientRects().length);
  const txt = (e) => (e.innerText || e.getAttribute('aria-label') || '').trim();
  const el = els.find((e) => txt(e).startsWith(${JSON.stringify(t)})) ?? els.find((e) => txt(e).includes(${JSON.stringify(t)}));
  if (!el) throw new Error('No button: ' + ${JSON.stringify(t)});
  el.click();
})()`;

const escape = `document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`;

// `m8`: the actions after milestone 8, where they changed.
const scenes = [
  { name: "01-home-empty", state: null, url: "/" },
  { name: "02-home-game", state: day1(), url: "/" },
  { name: "03-players", state: game9({ roles: false }), url: "/setup/players" },
  { name: "04-roles", state: game9(), url: "/setup/roles" },
  { name: "05-extras", state: game9(), url: "/setup/extras" },
  { name: "06-reveal", state: game9(), url: "/setup/reveal" },
  { name: "07-reveal-card", state: game9(), url: "/setup/reveal", actions: [click("Show my role")] },
  { name: "08-grimoire-day-circle", state: day1(), url: "/game" },
  { name: "09-grimoire-day-list", state: day1(), url: "/game", actions: [click("List")], m8: [click("Menu"), click("Circle view"), escape] },
  { name: "10-grimoire-night-circle", state: night2(7), url: "/game" },
  { name: "11-grimoire-15-circle", state: game15(), url: "/game", actions: [click("Circle")], m8: [click("Menu"), click("Circle view"), escape] },
  { name: "12-grimoire-15-list", state: game15(), url: "/game" },
  { name: "13-player-sheet", state: day1(), url: "/game", actions: [click("Rebeca")] },
  { name: "14-night1-impostori", state: night1(0), url: "/game/night" },
  { name: "15-night1-bluffs", state: night1(1), url: "/game/night" },
  { name: "16-night1-otravitor-pick", state: night1(2), url: "/game/night" },
  { name: "17-night1-ingrijitor-ametit", state: night1(3), url: "/game/night" },
  { name: "18-night1-chef", state: night1(4), url: "/game/night" },
  { name: "19-night1-vecin", state: night1(5), url: "/game/night" },
  { name: "20-night1-profet", state: night1Picked(6), url: "/game/night" },
  { name: "21-night1-sclav", state: night1(7), url: "/game/night" },
  { name: "22-night2-doctor", state: night2(1), url: "/game/night" },
  { name: "23-night2-baubau", state: night2(2), url: "/game/night" },
  { name: "24-night2-martor", state: night2(3), url: "/game/night" },
  { name: "25-night2-dawn", state: night2(7), url: "/game/night" },
  { name: "26-day", state: day1Votes(), url: "/game/day" },
  { name: "27-vote-counter", state: day1Votes(), url: "/game/day", actions: [click("Ioana nominated")] },
  { name: "28-win", state: win(), url: "/game" },
  { name: "29-roles-reference", state: null, url: "/roles" },
  { name: "30-about", state: null, url: "/about" },
  { name: "31-day2-grimoire", state: day2(), url: "/game" },
  // Added for milestone 8 (no "before" version).
  { name: "32-show-chef", state: night1(4), url: "/game/night", actions: [click("Show")], after: true },
  { name: "33-show-ingrijitor", state: night1(3), url: "/game/night", actions: [click("Show")], after: true },
  { name: "34-show-profet", state: night1Picked(6), url: "/game/night", actions: [click("Show")], after: true },
  { name: "35-show-bluffs", state: night1Picked(1), url: "/game/night", actions: [click("Show")], after: true },
  { name: "36-vote-list", state: day1Votes(), url: "/game/day", actions: [click("Ioana nominated"), click("List")], after: true },
  { name: "37-grimoire-15-large-text", state: game15(), url: "/game", extra: { textSize: "large" }, after: true,
    actions: [click("Menu"), click("Circle view"), escape] },
  { name: "38-day-summary", state: day2(), url: "/game", after: true, keepSummary: true },
  { name: "39-players-groups", state: game9({ roles: false }), url: "/setup/players", after: true,
    extra: { groups: [{ name: "Friday group", names: NAMES9 }, { name: "Family", names: NAMES9.slice(0, 6) }] } },
];

// `node scripts/screens.mjs dump <scene>`: print that scene's saved store (paste into localStorage to play from it).
if (SET === "dump") {
  const s = scenes.find((x) => x.name.includes(ONLY));
  console.log(save(s.state, s.extra));
  process.exit(0);
}

// ---------- browser ----------

mkdirSync(OUT, { recursive: true });
const exe = BROWSERS.find(existsSync);
if (!exe) throw new Error("No Edge/Chrome found");
const port = 9333;
const proc = spawn(exe, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "screens-"))}`,
  "--no-first-run", "--hide-scrollbars", "about:blank",
], { stdio: "ignore" });

let targets;
for (let i = 0; i < 50 && !targets; i++) {
  await sleep(200);
  targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).catch(() => null);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) rej(new Error(m.error.message));
    else res(m.result);
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};

await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

for (const s of scenes) {
  if (s.after && SET === "before") continue;
  if (ONLY && !s.name.includes(ONLY)) continue;
  await send("Page.navigate", { url: `${BASE}/roles` });
  await sleep(600);
  // The day's recap pops up once; mark it seen unless the scene is about it.
  const ph = s.state?.phase;
  const seenSummary = ph?.kind === "day" && !s.keepSummary ? `Day ${ph.number}` : "";
  const store = s.state === null ? save(null) : save(s.state, { seenSummary, ...s.extra });
  await evaluate(`localStorage.clear(); localStorage.setItem("mafia-narator", ${JSON.stringify(store)});`);
  await send("Page.navigate", { url: BASE + s.url });
  await sleep(1500);
  try {
    for (const a of (SET !== "before" && s.m8) || s.actions || []) {
      await evaluate(a);
      await sleep(700);
    }
  } catch (e) {
    console.error(`${s.name}: ${e.message}`);
  }
  const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 72 });
  writeFileSync(new URL(`${s.name}.jpg`, OUT), Buffer.from(data, "base64"));
  // Tap targets under 44px and text under 12px on this screen (visible, interactive / text elements).
  const small = await evaluate(`(() => {
    const out = [];
    for (const e of document.querySelectorAll("button,a,input,select,summary,[role=button]")) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      if (e.type === "range" ? r.height < 44 : r.width < 44 || r.height < 44)
        out.push("tap " + Math.round(r.width) + "x" + Math.round(r.height) + " " + (e.innerText || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 24));
    }
    for (const e of document.querySelectorAll("body *")) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const f = parseFloat(getComputedStyle(e).fontSize);
      if (f < 12 && e.getClientRects().length) out.push("text " + f + "px " + e.textContent.trim().slice(0, 24));
    }
    return out;
  })()`);
  console.log("✓", s.name, small.length ? "\n   " + small.join("\n   ") : "");
}

ws.close();
proc.kill();
process.exit(0);
