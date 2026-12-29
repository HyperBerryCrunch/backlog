// The other pages: the calendar, her progress and the settings.
import { fullDay, parseLog, sameDay, trim } from "./core.js";
import { h, openPage } from "./dom.js";
import { badge, forget } from "./art.js";
import { muscles } from "./muscles.js";
import { dayKinds, dayNames, history, isHelp, monthGrid, ticks, workoutsOn } from "./progress.js";
import { current, reload, save, setSetting, settings } from "./store.js";

const format = (o) => { const f = new Intl.DateTimeFormat("en-US", o); return (d) => f.format(d); };
const justMonth = format({ month: "long" }), monthName = format({ month: "long", year: "numeric" }), shortDay = format({ month: "short", day: "numeric" }), dayAndYear = format({ month: "short", day: "numeric", year: "numeric" });

export const kindPills = (workout) => dayKinds(workout).map((k) => h("span", { class: `pill ${k}` }, dayNames[k]));
/** "Mainly quads, glutes. Also hamstrings." Null for a name that the app does not know. */
export function muscleLine(name) {
  const m = muscles(name);
  if (!m) return null;
  const words = (list) => list.join(", ").toLowerCase();
  const main = ["Cardio", "Stretch", "Full body"].includes(m.main[0]) ? m.main[0] : `Mainly ${words(m.main)}`;
  return h("span", { class: "muscles" }, h("span", { class: "mainly" }, main), m.also.length > 0 && h("span", null, `Also ${words(m.also)}`));
}

// ---------------------------------------------------------------- Calendar

/** `cards` makes the cards of one day, so a day looks the same here and on the sheet. */
export function calendar(place, cards) {
  let month = null, chosen = null, shown = null;
  const move = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); chosen = null; draw(); };
  const title = h("h2", { class: "month", "aria-live": "polite" });
  const before = h("button", { class: "bar-button", type: "button", onclick: () => move(-1) }), after = h("button", { class: "bar-button strong", type: "button", onclick: () => move(1) });
  const grid = h("div", { class: "grid" }), day = h("section", { class: "chosen" });
  place.append(h("h1", { class: "page-title" }, "Calendar"), h("div", { class: "month-bar" }, before, title, after),
    h("div", { class: "week-names", "aria-hidden": "true" }, ["S", "M", "T", "W", "T", "F", "S"].map((d) => h("span", null, d))), grid, day);

  function draw() {
    const log = current(), now = Date.now();
    if (!month) { month = new Date(now); month.setDate(1); chosen = now; }
    const isNow = month.getFullYear() === new Date(now).getFullYear() && month.getMonth() === new Date(now).getMonth();
    title.textContent = monthName(month);
    before.textContent = justMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
    after.textContent = justMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
    after.disabled = month > now || isNow;
    grid.replaceChildren(...monthGrid(month.getFullYear(), month.getMonth()).flat().map((date) => {
      if (date === null) return h("span");
      const done = workoutsOn(log, date), kinds = [...new Set(done.flatMap(dayKinds))], here = chosen !== null && sameDay(chosen, date);
      const words = done.length ? (kinds.map((k) => dayNames[k]).join(", ") || "Workout") : "Nothing logged";
      return h("button", { class: `date-cell${done.length ? " done" : ""}${sameDay(date, now) ? " now" : ""}`, type: "button", "aria-pressed": String(here), "aria-label": `${fullDay(date)}. ${words}`, disabled: date > now,
        onclick: () => { chosen = date; draw(); grid.querySelector("[aria-pressed=true]").focus({ preventScroll: true }); } },
        h("span", { class: "number" }, String(new Date(date).getDate())),
        kinds.length ? kinds.map((k) => h("span", { class: `tag ${k}` }, dayNames[k].split(" ")[0])) : done.length > 0 && h("span", { class: "dot" }));
    }));
    if (shown) forget(shown);
    const list = chosen === null ? [] : workoutsOn(log, chosen);
    shown = h("div", null, chosen === null ? h("p", { class: "empty" }, "Tap a day to see it.") : [
      h("div", { class: "day-head" }, h("h2", null, fullDay(chosen)), list.flatMap(kindPills)),
      ...(list.length ? list.map(cards) : [h("p", { class: "empty" }, "Nothing logged on this day.")])]);
    day.replaceChildren(shown);
  }
  return { draw };
}

// ---------------------------------------------------------------- Progress

const amount = (name, w) => `${trim(w)} lb${isHelp(name) ? " of help" : ""}`;
export function progress(place) {
  let shown = null;
  place.append(h("h1", { class: "page-title" }, "Progress"));
  function draw() {
    const all = history(current());
    if (shown) { forget(shown); shown.remove(); }
    shown = all.length ? h("div", null, h("p", { class: "lead" }, "The most weight on each exercise. Tap one to see it grow."),
      h("ul", { class: "picks maxes" }, all.map((x) => h("li", null, h("button", { class: "pick", type: "button", id: `p-${x.name}`, onclick: () => openHistory(x.name) },
        badge(x.name, 48, true), h("span", { class: "pick-words" }, h("span", { class: "pick-name" }, x.name), h("span", { class: "pick-detail" }, dayAndYear(x.on))),
        h("span", { class: "max" }, amount(x.name, x.max)))))))
      : h("p", { class: "empty lead" }, "Log an exercise with a weight. Your max shows here.");
    place.append(shown);
  }
  return { draw };
}

function openHistory(name) {
  const x = history(current()).find((e) => e.name === name);
  if (!x) return;
  const first = x.days[0], gain = Math.abs(x.max - first.weight), help = isHelp(name);
  const dialog = h("dialog", { class: "page history", "aria-labelledby": "history-title" });
  let watch = null;
  const close = openPage(dialog, () => { watch?.disconnect(); forget(dialog); }, document.getElementById(`p-${name}`));
  const plot = x.days.length > 1 && h("div", { class: "plot" });
  dialog.append(h("section", { class: "step" },
    h("header", { class: "bar" }, h("button", { class: "bar-button", type: "button", onclick: close }, "Back"), h("span"), h("span")),
    h("div", { class: "history-head" }, h("div", null, h("h1", { class: "name", id: "history-title", tabindex: "-1" }, name), muscleLine(name)), badge(name, 74)),
    h("p", { class: "hero" }, h("span", { class: "hero-label" }, help ? "Least help" : "Your max"), h("span", { class: "hero-number" }, `${trim(x.max)} lb`),
      h("span", { class: "hero-label" }, gain > 0 ? `${help ? "Down" : "Up"} ${trim(gain)} lb since ${dayAndYear(first.date)}` : `Set on ${dayAndYear(x.on)}`)),
    plot || h("p", { class: "empty" }, "Log it on one more day, and a graph starts here."),
    h("h2", { class: "table-title" }, "Every day"),
    h("ul", { class: "days" }, [...x.days].reverse().map((d) => h("li", null, h("span", null, dayAndYear(d.date)),
      h("span", { class: "day-weight" }, d.record && d !== first && h("span", { class: "pill record" }, "New max"), h("span", null, `${trim(d.weight)} lb`)))))));
  dialog.querySelector("h1").focus({ preventScroll: true });
  if (plot) { graph(plot, x); watch = new ResizeObserver(() => graph(plot, x)); watch.observe(plot); }
}

const svg = (tag, props, ...kids) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
/** The best weight of each day, as one line. A finger on the graph reads any day. */
function graph(place, { name, days }) {
  const wide = Math.round(place.clientWidth), tall = 220;
  if (!wide || place.dataset.wide === String(wide)) return;
  place.dataset.wide = wide;
  const weights = days.map((d) => d.weight), marks = ticks(Math.min(...weights), Math.max(...weights)), last = days.at(-1);
  const left = 8 + 8 * Math.max(...marks.map((m) => trim(m).length)), right = 12, top = 12, bottom = 28;
  const from = days[0].date, to = last.date, low = marks[0], high = marks.at(-1);
  const px = (d) => left + 6 + ((d - from) / (to - from || 1)) * (wide - left - right - 6), py = (w) => tall - bottom - ((w - low) / (high - low)) * (tall - top - bottom);
  const spots = days.map((d) => ({ ...d, x: px(d.date), y: py(d.weight) }));
  const read = h("p", { class: "read", "aria-hidden": "true" }), say = (d) => { read.replaceChildren(h("b", null, `${trim(d.weight)} lb`), ` ${dayAndYear(d.date)}${d.record && d.date !== from ? ", new max" : ""}`); };
  const cross = svg("line", { class: "cross", y1: top, y2: tall - bottom, visibility: "hidden" }), here = svg("circle", { class: "spot", r: 5 });
  const roomy = spots.every((s, i) => !i || s.x - spots[i - 1].x >= 14);
  const at = (s, active) => { here.setAttribute("cx", s.x); here.setAttribute("cy", s.y); cross.setAttribute("x1", s.x); cross.setAttribute("x2", s.x); cross.setAttribute("visibility", active ? "visible" : "hidden"); say(s); };
  const chart = svg("svg", { width: wide, height: tall, viewBox: `0 0 ${wide} ${tall}`, role: "img", "aria-label": `${name}, best weight of each day, from ${trim(days[0].weight)} lb on ${dayAndYear(from)} to ${trim(last.weight)} lb on ${dayAndYear(to)}. The list below has every day.` },
    ...marks.flatMap((m) => [svg("line", { class: "rule", x1: left, x2: wide - right, y1: py(m), y2: py(m) }), svg("text", { x: left - 8, y: py(m) + 4, "text-anchor": "end" }, trim(m))]),
    svg("text", { x: left + 2, y: tall - 6 }, shortDay(from)), svg("text", { x: wide - right, y: tall - 6, "text-anchor": "end" }, shortDay(to)), cross,
    svg("polyline", { class: "trend", points: spots.map((s) => `${s.x},${s.y}`).join(" ") }),
    ...(roomy ? spots.map((s) => svg("circle", { class: "spot", cx: s.x, cy: s.y, r: 4 })) : []), here);
  const near = (e) => { const x = e.clientX - chart.getBoundingClientRect().left; at(spots.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)), true); };
  chart.addEventListener("pointerdown", near);
  chart.addEventListener("pointermove", near);
  chart.addEventListener("pointerleave", () => at(spots.at(-1), false));
  at(spots.at(-1), false);
  place.replaceChildren(read, chart);
}

// ---------------------------------------------------------------- Settings

function ask(title, text, yes, press) {
  const box = h("dialog", { class: "alert", role: "alertdialog", "aria-labelledby": "alert-title", "aria-describedby": "alert-text" }, h("h2", { id: "alert-title" }, title), h("p", { id: "alert-text" }, text));
  const close = openPage(box);
  box.append(h("div", { class: "buttons" }, h("button", { class: "main", type: "button", onclick: () => { close(); press?.(); } }, yes), press && h("button", { class: "quiet-button", type: "button", onclick: close }, "Cancel")));
  box.querySelector("button").focus();
}

export function settingsPage(place, { changed, trouble }) {
  const toggle = (key, label, about) => {
    const box = h("input", { type: "checkbox", role: "switch", class: "switch", "aria-labelledby": `${key}-label`, "aria-describedby": `${key}-about` });
    box.checked = settings()[key];
    box.addEventListener("change", () => { if (!setSetting(key, box.checked)) { box.checked = !box.checked; trouble(); } });
    return h("label", { class: "form-row" }, h("span", { class: "switch-words" }, h("span", { id: `${key}-label` }, label), h("span", { class: "switch-about", id: `${key}-about` }, about)), box);
  };
  async function keep() {
    reload();
    const day = new Date(), name = `backlog-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}.json`;
    const file = new File([JSON.stringify(current())], name, { type: "application/json" });
    if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) { // on a phone: Save to Files, Mail, Messages
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const link = h("a", { href: URL.createObjectURL(file), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  const chooser = h("input", { type: "file", accept: ".json,application/json", hidden: true, "aria-label": "A copy of your log" });
  chooser.addEventListener("change", async () => {
    const file = chooser.files[0];
    chooser.value = "";
    if (!file) return;
    let log = null;
    try { log = parseLog(await file.text()); } catch { return ask("That is not a log", "Pick a file that Back(log) made.", "OK"); }
    const n = log.workouts.length;
    ask("Use this copy?", `It has ${n} ${n === 1 ? "day" : "days"}. It replaces the log on this phone.`, "Use it", () => { if (save(log)) changed(); else trouble(); });
  });
  const button = (label, press) => h("button", { class: "form-row tint", type: "button", onclick: press }, label);
  place.append(h("h1", { class: "page-title" }, "Settings"),
    h("fieldset", { class: "group" }, h("legend", null, "Fun"), h("div", { class: "box" }, toggle("popups", "Popups when you log", "A little cheer for a new max, or when your sets aren’t all 10."), toggle("quote", "Quote when you open the app", "Fills the screen for a few seconds. Tap to skip it."))),
    h("fieldset", { class: "group" }, h("legend", null, "Your log"), h("div", { class: "box" }, button("Save a copy", keep), button("Bring back a copy", () => chooser.click())),
      h("p", { class: "note" }, "Your log is only on this phone. A copy keeps it safe.")), chooser);
  return { draw() {} };
}
