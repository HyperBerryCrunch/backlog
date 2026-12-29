// Type it, see it, done.
import { addName, clause, fullDayAndTime, note, otherName, savedLine, suggest } from "./core.js";
import { h, openPage } from "./dom.js";
import { badge, forget } from "./art.js";
import { cheer } from "./popup.js";
import { current, save } from "./store.js";
import { muscleLine } from "./views.js";

/** A step that is leaving takes no more taps, so a double tap saves once. */
const once = (press) => (e) => { if (!e.currentTarget.closest(".old")) press(e); };
const main = (text, press) => h("button", { class: "main", type: "button", onclick: once(press) }, text);
const quiet = (text, press) => h("button", { class: "quiet-button", type: "button", onclick: once(press) }, text);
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
    const old = dialog.querySelector(".step:not(.old)"), step = h("section", { class: `step ${name}` }, kids);
    if (old) {
      old.classList.add("old");
      old.inert = true;
      setTimeout(() => { forget(old); old.remove(); }, 200);
    }
    dialog.append(step);
    (focus ?? step.querySelector("h1")).focus({ preventScroll: true });
    return step;
  }

  function type(text = "") {
    const field = h("textarea", { class: "field", rows: "1", placeholder: "Leg press, 3 sets of 12", "aria-label": "What you did", enterkeyhint: "done", autocapitalize: "sentences", autocomplete: "off", autocorrect: "off", spellcheck: "false" });
    const ok = h("button", { class: "bar-button strong", type: "button", onclick: once(() => submit(field.value)) }, "Save");
    const tell = h("p", { class: "tell", role: "status" }), list = h("ul", { class: "picks" });
    let rows = new Map(), picked = null, mine = []; // names of her own that she picked in this note

    /** One line of the list: the drawing or the letters, the name, and a few words. With `press` it is a button. */
    function row(name, words, press) {
      const inside = [badge(name, 48, true), h("span", { class: "pick-words" }, h("span", { class: "pick-name" }, name), words && h("span", { class: "pick-detail" }, words))];
      // The keyboard stays open: the button never takes the focus from the field.
      return h("li", null, press ? h("button", { class: "pick", type: "button", onpointerdown: (e) => { if (e.pointerType === "mouse") e.preventDefault(); }, onclick: once(press) }, inside) : h("div", { class: "pick" }, inside));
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
    function pick(name) {
      const from = clause(field.value), before = field.value.slice(0, from), words = field.value.slice(from).match(lead)[0];
      field.value = picked = `${before}${words}${name} `;
      field.focus({ preventScroll: true });
      field.setSelectionRange(field.value.length, field.value.length);
      look();
    }
    function look() {
      const value = field.value, now = value.slice(clause(value)).replace(lead, "").trim();
      ok.disabled = !value.trim();
      field.style.height = "auto";
      field.style.height = `${field.scrollHeight}px`;
      if (value === picked) return put("Now the sets. 3x12 90 is 3 sets of 12 at 90 lb.", [[now, ""]]);
      const names = suggest(current(), now);
      if (names) {
        const own = now.length > 2 && !names.some((n) => n.toLowerCase() === now.toLowerCase()) ? capital(now) : null;
        return put(now ? "" : "Pick an exercise, or type your own.", [...names.map((n) => [n, "", () => pick(n)]), ...(own ? [[own, "New exercise", () => { mine.push(own); pick(own); }]] : [])]);
      }
      const { changes } = note(current(), value, Date.now(), {}, mine);
      put(changes.length ? "" : "Type the exercise and the numbers.", changes.map((c) => [c.name, short(c)]));
    }
    function submit(said) {
      if (!said.trim() || use(said.trim(), {}, mine)) return;
      const name = otherName(current(), said)?.name;
      picked = null;
      if (name) put("There are no numbers yet.", [[name, "Add it with no numbers", () => { const old = current(); keep(said.trim(), old, addName(old, name)); }]]);
      else put("Nothing saved. Type the exercise and the numbers.", []);
      field.focus({ preventScroll: true });
    }

    field.value = text;
    field.addEventListener("input", look);
    field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); submit(field.value); } });
    const step = show("typing", field, h("header", { class: "bar" }, h("button", { class: "bar-button", type: "button", onclick: close }, "Cancel"), h("h1", { tabindex: "-1" }, "Log a set"), ok), field, tell, list);
    stop = () => forget(step);
    look();
    field.setSelectionRange(text.length, text.length);
  }

  /** Saves a note, or asks about a name first. False if there is nothing to save. */
  function use(said, answers = {}, names = []) {
    const old = current(), next = note(old, said, Date.now(), answers, names);
    if (next.doubts.length) { ask(said, answers, names, next.doubts[0]); return true; }
    if (!next.changes.length) return false;
    keep(said, old, next);
    return true;
  }
  function keep(said, old, { log, changes }) {
    if (!save(log)) { trouble(); return type(said); }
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
      h("p", { class: "joke" }, savedLine(old, log)), h("p", { class: "said" }, `“${said}”`),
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
  return h("li", { class: "card change", "data-name": c.name }, h("p", { class: "kind" }, kinds[c.kind]), h("h2", { class: "name" }, c.name), c.kind !== "removed" && muscleLine(c.name),
    detail && h("span", { class: "line" }), detail && h("div", { class: "detail-row" }, detail, badge(c.name, 84)));
}
