// Type it, see it, done.
import { addName, addSets, blankSet, clause, fullDayAndTime, newId, note, otherName, savedLine, suggest, timeKind, workoutOn } from "./core.js";
import { h, openPage, settle } from "./dom.js";
import { badge, forget } from "./art.js";
import { number, setBoxes, setRows } from "./fields.js";
import { cheer } from "./popup.js";
import { current, save } from "./store.js";
import { muscleLine } from "./views.js";

/** A step that is gone takes no more taps, so a double tap saves once. */
const once = (press) => (e) => { if (e.currentTarget.isConnected) press(e); };
const main = (text, press) => h("button", { class: "main", type: "button", onclick: once(press) }, text);
const quiet = (text, press) => h("button", { class: "quiet-button", type: "button", onclick: once(press) }, text);
const stay = (e) => { if (e.pointerType === "mouse") e.preventDefault(); }; // the button does not take the focus from the field
const title = (text) => h("h1", { class: "page-title", tabindex: "-1" }, text);
const capital = (s) => s[0].toUpperCase() + s.slice(1);
/** Words before the name that stay when she picks a name: "delete the leg p". */
const lead = /^(?:(?:delete|remove|change|update|edit|another|did|i|the)\s+)*/i;

export function openCapture({ changed, trouble }) {
  const dialog = h("dialog", { class: "page capture" });
  let stop = () => {};
  const close = openPage(dialog, () => stop());

  function show(name, focus, ...kids) {
    stop();
    stop = () => {};
    const old = dialog.querySelector(".step"), step = h("section", { class: `step ${name}` }, kids);
    dialog.append(step);
    (focus ?? step.querySelector("h1")).focus({ preventScroll: true });
    if (old) { forget(old); old.remove(); }
    return step;
  }

  function type(text = "", name = null) {
    const field = h("textarea", { class: "field", rows: "1", placeholder: "Leg press, 3 sets of 12", "aria-label": "What you did", enterkeyhint: "done", autocapitalize: "sentences", autocomplete: "off", autocorrect: "off", spellcheck: "false" });
    const ok = h("button", { class: "bar-button strong", type: "button", onclick: once(() => submit(field.value)) }, "Save");
    const tell = h("p", { class: "tell", role: "status" }), list = h("ul", { class: "picks" });
    const details = h("div", { class: "details", tabindex: "-1", hidden: true });
    let rows = new Map(), picked = null, form = null, mine = []; // names of her own that she picked in this note

    /** One line of the list: the drawing or the letters, the name, and a few words. With `press` it is a button. */
    function row(name, words, press) {
      const inside = [badge(name, 48, true), h("span", { class: "pick-words" }, h("span", { class: "pick-name" }, name), words && h("span", { class: "pick-detail" }, words))];
      // The keyboard stays open: the button never takes the focus from the field.
      return h("li", null, press ? h("button", { class: "pick", type: "button", onpointerdown: stay, onclick: once(press) }, inside) : h("div", { class: "pick" }, inside));
    }
    /** Shows these lines. A line that was there stays, so nothing flashes. Each is [name, words, press]. */
    function put(message, items) {
      if (tell.textContent !== message) tell.textContent = message;
      const next = new Map();
      items.forEach(([name, words, press], i) => { const key = `${press ? name : i + name} ${words} ${Boolean(press)}`; next.set(key, rows.get(key) ?? row(name, words, press)); });
      for (const [key, li] of rows) if (!next.has(key)) forget(li);
      rows = next;
      list.replaceChildren(...next.values());
    }
    function fill(text) {
      field.value = text;
      field.focus({ preventScroll: true });
      field.setSelectionRange(text.length, text.length);
      look();
    }
    /** The details of one exercise, right under its name: { text, name, sets() }. */
    function open(name, text) {
      const one = blankSet(current(), name), kind = timeKind(name), entry = { name, sets: [] };
      let count = null, apart = false;
      const box = h("div", { class: "group box" }, kind !== "minutes" && number("Sets", null, (v) => { count = v; }, true, "1"), setRows(name, one));
      const times = [5, 10, 15, 20, 25, 30, 45, 60], minutes = box.querySelector("input");
      const press = () => { for (const b of details.querySelectorAll(".time")) b.setAttribute("aria-pressed", String(Number(b.dataset.minutes) === one.minutes)); };
      const same = () => Array.from({ length: Math.min(Math.max(count ?? 1, 1), 20) }, () => ({ ...one, id: newId() }));
      if (kind === "minutes") {
        details.replaceChildren(h("div", { class: "times", role: "group", "aria-label": "Minutes" }, times.map((n) => h("button", { class: "time", type: "button", "data-minutes": n, "aria-pressed": "false", onclick: () => { one.minutes = n; minutes.value = n; press(); } }, `${n} min`))), box);
        minutes.addEventListener("input", press);
      } else {
        details.replaceChildren(box, h("div", { class: "group box" }, h("button", { class: "form-row tint", type: "button", onclick: () => {
          apart = true;
          entry.sets = same();
          details.replaceChildren(...setBoxes(entry));
          details.focus({ preventScroll: true });
          settle();
        } }, "Each set is different")));
      }
      form = { text, name, sets: () => (apart ? entry.sets : same()).filter((s) => s.reps !== null || s.weight !== null || s.minutes !== null || "incline" in s || "resistance" in s) };
      fill(text);
      (kind === "minutes" ? details : box.querySelector("input")).focus({ preventScroll: true }); // minutes have buttons, so they need no keyboard
    }
    const filling = () => form !== null && field.value.trim() === form.text.trim();
    function pick(name) {
      const from = clause(field.value), before = field.value.slice(0, from), words = field.value.slice(from).match(lead)[0];
      picked = `${before}${words}${name} `;
      if (before.trim() || words) fill(picked); else open(name, picked); // "delete Leg press" and a second exercise are typed
    }
    function look() {
      const value = field.value, now = value.slice(clause(value)).replace(lead, "").trim();
      ok.disabled = !value.trim();
      details.hidden = !filling();
      details.parentElement?.classList.toggle("filling", filling());
      const top = filling() ? form.name : "";
      if (slot.dataset.name !== top) { // the drawing and the muscles of the exercise she fills in
        forget(slot);
        slot.querySelectorAll(".muscles, .picture, .letters").forEach((x) => x.remove());
        slot.dataset.name = top;
        if (top) { slot.firstChild.append(muscleLine(top) ?? ""); slot.append(badge(top, 74)); }
      }
      field.style.height = "auto";
      field.style.height = `${field.scrollHeight}px`;
      if (filling()) return put("", []);
      if (value === picked) return put("Now the sets. 3x12 90 is 3 sets of 12 at 90 lb.", [[now, ""]]);
      const names = suggest(current(), now);
      if (names) {
        const own = now.length > 2 && !names.some((n) => n.toLowerCase() === now.toLowerCase()) ? capital(now) : null;
        return put(now ? "" : "Pick an exercise, or type your own.", [...names.map((n) => [n, "", () => pick(n)]), ...(own ? [[own, "New exercise", () => { mine.push(own); pick(own); }]] : [])]);
      }
      const { changes } = note(current(), value, Date.now(), {}, mine);
      put(changes.length ? "" : "Type the exercise and the numbers.", changes.map((c) => [c.name, short(c)]));
    }
    const bare = (name) => put("There are no numbers yet.", [[name, "Add it with no numbers", () => { const old = current(); keep(null, old, addName(old, name)); }]]);
    function submit(said) {
      if (filling()) {
        const old = current(), sets = form.sets();
        if (sets.length) keep(null, old, addSets(old, form.name, sets)); else bare(form.name);
        return;
      }
      if (!said.trim() || use(said.trim(), {}, mine)) return;
      const name = otherName(current(), said)?.name;
      picked = null;
      if (name) return open(name, `${name} `);
      put("Nothing saved. Type the exercise and the numbers.", []);
      field.focus({ preventScroll: true });
    }

    const slot = h("div", { class: "slot", "data-name": "" }, h("div", null, field));
    field.value = text;
    field.addEventListener("input", look);
    field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); submit(field.value); } });
    details.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input") && !e.isComposing) { e.preventDefault(); submit(field.value); } });
    const step = show("typing", field, h("header", { class: "bar" }, h("button", { class: "bar-button", type: "button", onclick: close }, "Cancel"), h("h1", { tabindex: "-1" }, "Log a set"), ok), slot, tell, list, details);
    stop = () => forget(step);
    look();
    field.setSelectionRange(text.length, text.length);
    if (name) open(name, `${name} `);
  }

  /** Saves a note, or asks about a name first. False if there is nothing to save. */
  function use(said, answers = {}, names = []) {
    const old = current(), next = note(old, said, Date.now(), answers, names);
    if (next.doubts.length) { ask(said, answers, names, next.doubts[0]); return true; }
    if (!next.changes.length) return false;
    const [one] = next.changes, had = one.kind === "added" && workoutOn(next.log, Date.now()).entries.find((e) => e.name === one.name);
    if (next.changes.length === 1 && had && !had.sets.length) { type("", one.name); return true; } // only a name: the details come next
    keep(said, old, next);
    return true;
  }
  function keep(said, old, { log, changes }) {
    if (!save(log)) { trouble(); if (said !== null) type(said); return; }
    changed();
    saved(said, old, log, changes);
  }

  function ask(said, answers, names, { heard, name }) {
    const size = Math.round(Math.min(280, innerWidth * 0.66, innerHeight * 0.36)), answer = (n) => { if (!use(said, { ...answers, [heard]: n }, names)) type(said); };
    const step = show("unsure", null, title("Did you mean"),
      h("div", { class: "guess" }, badge(name, size), h("h2", { class: "name" }, name)),
      h("div", { class: "buttons" }, main("Confirm", () => answer(name)), quiet(`Keep “${capital(heard)}”`, () => answer(capital(heard)))));
    stop = () => forget(step);
  }

  function saved(said, old, log, changes) {
    const step = show("saved", null, title("Saved"), h("p", { class: "date" }, fullDayAndTime(Date.now())),
      h("p", { class: "joke" }, savedLine(old, log)), said !== null && h("p", { class: "said" }, `“${said}”`),
      h("ul", { class: "changes", tabindex: "-1" }, changes.map(changeCard)),
      h("div", { class: "buttons" }, main("Done", close), quiet("Undo", () => { if (save(old)) { changed(); close(); } else trouble(); })));
    stop = () => forget(step);
    const party = cheer(old, log);
    if (party) for (const li of step.querySelectorAll(".change")) if (party.names.includes(li.dataset.name)) li.querySelector(".kind").append(h("span", { class: "pill record" }, "New max"));
  }

  type();
}

const kinds = { added: "Added", updated: "Changed", removed: "Removed", start: "Starting weight" };
const lb = (v) => (typeof v === "number" ? `${v} lb` : v), none = (v) => v === null || v === undefined;
/** A change in a few words, for the preview. */
const short = (c) => (c.kind === "added" ? c.detail : c.kind === "removed" || none(c.after) ? "Removed" : c.kind === "start" ? `Starting weight ${lb(c.after)}` : lb(c.after));
function changeCard(c) {
  const detail = c.kind === "added" ? h("p", { class: "detail" }, c.detail) : c.kind === "removed" ? null
    : h("p", { class: "detail" }, !none(c.before) && h("del", null, lb(c.before)), h("ins", null, none(c.after) ? "Removed" : lb(c.after)));
  return h("li", { class: "card change", "data-name": c.name },
    h("div", { class: "head" }, h("div", null, h("p", { class: "kind" }, kinds[c.kind]), h("h2", { class: "name" }, c.name), c.kind !== "removed" && muscleLine(c.name)), badge(c.name, 74)), // the drawing is where it is on the log
    detail && h("span", { class: "line" }), detail);
}
