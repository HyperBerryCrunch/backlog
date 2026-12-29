// The sheet: today first, then every earlier day.
import { emptyLine, fullDay, quote, sameDay, setLabel, trim, workoutOn } from "./core.js";
import { h, openPage, still } from "./dom.js";
import { badge, forget, slideshow } from "./art.js";
import { openCapture } from "./capture.js";
import { openEdit } from "./edit.js";
import { newestFirst } from "./progress.js";
import { showQuote, start } from "./quote.js";
import { current, isLogKey, reload, settings } from "./store.js";
import { calendar, kindPills, muscleLine, progress, settingsPage } from "./views.js";

const today = document.querySelector("#today"), date = document.querySelector("#date"), earlier = document.querySelector("#earlier");
const more = document.querySelector("#more"), todayKind = document.querySelector("#today-kind"), step = 14;
let days = step, cards = new Map(), stopShow = null, tab = "sheet";

function dayCard(workout, entry, start, place = "e") {
  const one = entry.sets.length === 1 && entry.sets[0].minutes !== null;
  const row = (label, value, kind) => h("span", { class: `row ${kind}` }, h("span", null, label), value && h("span", { class: "value" }, value));
  const rows = [
    entry.needsReview && h("span", { class: "row check" }, "Check this one"),
    start !== undefined && row("Starting weight", `${trim(start)} lb`, "start"),
    ...entry.sets.map((s, i) => row(one ? "Time" : `Set ${i + 1}`, setLabel(s), "set")),
  ].filter(Boolean);
  return h("button", { id: `${place}-${entry.id}`, class: "card day", type: "button", onclick: () => openEdit(workout.id, entry.id, tell, `${place}-${entry.id}`) },
    h("span", { class: "head" }, h("span", { class: "title" }, h("span", { class: "name" }, entry.name), h("span", { class: "edit-pill" }, "Edit"), muscleLine(entry.name)), badge(entry.name, 74)),
    rows.length > 0 && h("span", { class: "line" }), rows.length > 0 && h("span", { class: "rows" }, rows));
}

/** Puts everything on the page again: the sheet, and the page that is open. */
function draw() { drawSheet(); pages[tab]?.draw(); }

/** Puts the log on the sheet. A card that did not change stays as it is, so nothing flashes. */
function drawSheet() {
  const log = current(), now = Date.now(), first = workoutOn(log, now), used = new Map();
  const list = (workout, starts) => h("div", { class: "cards" }, newestFirst(workout.entries).map((e) => {
    const start = starts ? log.starts[e.name] : undefined, key = `${workout.id} ${e.id} ${start} ${JSON.stringify(e)}`;
    const card = cards.get(key) ?? dayCard(workout, e, start);
    used.set(key, card);
    return card;
  }));
  const past = log.workouts.filter((w) => !sameDay(w.date, now));
  const newDate = fullDay(now);
  if (date.textContent !== newDate) date.textContent = newDate;
  const todayList = first.entries.length ? list(first, true) : h("p", { class: "empty" }, "Tap the button and type what you did. " + emptyLine(now));
  const pastList = past.slice(0, days).map((w) => h("section", { class: "earlier" }, h("div", { class: "day-head" }, h("h2", null, fullDay(w.date)), kindPills(w)), list(w, false)));
  for (const [key, card] of cards) if (used.get(key) !== card) forget(card);
  cards = used;
  todayKind.replaceChildren(...kindPills(first));
  const blank = tab === "sheet" && !log.workouts.some((w) => w.entries.length); // nothing logged yet: one block in the middle
  document.documentElement.classList.toggle("blank", blank);
  if (blank) stopShow ??= slideshow(document.querySelector("#show"));
  else if (stopShow) stopShow = stopShow();
  const held = document.activeElement; // the keyboard stays on the same card
  today.replaceChildren(todayList);
  earlier.replaceChildren(...pastList);
  more.hidden = past.length <= days;
  if (held !== document.activeElement && held.isConnected) held.focus({ preventScroll: true });
}

function trouble() {
  const box = h("dialog", { class: "alert", role: "alertdialog", "aria-labelledby": "alert-title", "aria-describedby": "alert-text" },
    h("h2", { id: "alert-title" }, "That did not save"), h("p", { id: "alert-text" }, "Please try again."));
  const under = document.documentElement.classList.contains("covered");
  const close = openPage(box, () => { if (under) setTimeout(() => document.documentElement.classList.add("covered"), 190); });
  box.append(h("button", { class: "main", type: "button", autofocus: true, onclick: close }, "OK"));
  box.querySelector("button").focus();
}
const tell = { changed: draw, trouble };

// The four pages. Each one keeps its place when she comes back to it.
const place = (name) => document.querySelector(`#page-${name}`), scrolls = {};
const pages = {
  calendar: calendar(place("calendar"), (w) => h("div", { class: "cards" }, newestFirst(w.entries).map((e) => dayCard(w, e, sameDay(w.date, Date.now()) ? current().starts[e.name] : undefined, "c")))),
  progress: progress(place("progress")),
  settings: settingsPage(place("settings"), tell),
};
const tabs = [...document.querySelectorAll(".tabs button")];
function open(name) {
  if (name === tab) return scrollTo({ top: 0, behavior: still.matches ? "auto" : "smooth" });
  scrolls[tab] = scrollY;
  tab = name;
  for (const b of tabs) if (b.dataset.page === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  for (const s of document.querySelectorAll("main > .view")) s.hidden = s.id !== `page-${name}`;
  document.querySelector(".bottom").hidden = name !== "sheet";
  reload();
  draw();
  scrollTo(0, scrolls[name] ?? 0);
}
tabs.forEach((b) => b.addEventListener("click", () => open(b.dataset.page)));

// The quote: at every opening, and again when she comes back to the app. It goes up while the app is out of sight, so the sheet does not flash first.
let opening = null;
function nextTurn() {
  try { const n = Number(localStorage.getItem("backlog-quote")) || 0; localStorage.setItem("backlog-quote", (n + 1) % 1000); return n; } catch { return new Date().getMinutes(); }
}
function cover() {
  if (!start.on || !settings().quote || opening || document.querySelector("dialog")) return;
  const under = [...document.body.children].filter((e) => !e.inert);
  under.forEach((e) => { e.inert = true; });
  document.documentElement.classList.add("covered");
  opening = showQuote(document.body, quote(nextTurn()), start, () => {
    under.forEach((e) => { e.inert = false; });
    document.documentElement.classList.remove("covered");
    opening = null;
  });
}
addEventListener("keydown", (e) => { if (opening && ["Escape", "Enter", " "].includes(e.key) && !(e.key === "Enter" && document.activeElement?.closest(".quote a"))) { e.preventDefault(); opening.close(); } });

reload();
draw();
cover();
document.documentElement.classList.add("ready");
if (!document.hidden) opening?.play();
document.querySelector("#log").addEventListener("click", () => { reload(); if (!document.querySelector("dialog")) openCapture(tell); });
new IntersectionObserver(([e]) => { if (e.isIntersecting && !more.hidden) { days += step; draw(); } }, { rootMargin: "1200px 0px" }).observe(more);
addEventListener("storage", (e) => { if (isLogKey(e.key)) { reload(); draw(); } });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cover(); return; }
  if (!document.querySelector("dialog")) { reload(); draw(); }
  opening?.play();
});
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
