// Fix one exercise by hand.
import { newId, newSet, putWorkout, trim } from "./core.js";
import { h, openPage } from "./dom.js";
import { cheer } from "./popup.js";
import { current, reload, save } from "./store.js";

const read = (text) => { const t = text.trim().replace(",", "."), n = /^\d*\.?\d*$/.test(t) && /\d/.test(t) ? Number(t) : null; return n === null ? null : Math.min(n, 9999); };

export function openEdit(workoutId, entryId, { changed, trouble }, from = `e-${entryId}`) {
  const found = current().workouts.find((w) => w.id === workoutId)?.entries.find((e) => e.id === entryId);
  if (!found) return changed();
  const entry = structuredClone(found), had = current().starts[entry.name] ?? null;
  let start = had, startTouched = false;

  const dialog = h("dialog", { class: "page edit", "aria-labelledby": "edit-title" });
  const close = openPage(dialog, null, document.getElementById(from));
  const ok = h("button", { class: "bar-button strong", type: "submit" }, "Save");

  function number(label, value, change, whole) {
    const field = h("input", { type: "text", inputmode: whole ? "numeric" : "decimal", placeholder: "None", autocomplete: "off", enterkeyhint: "done" });
    field.value = value === null ? "" : trim(value);
    field.addEventListener("input", () => { const n = read(field.value); change(n !== null && whole ? Math.trunc(n) : n); });
    field.addEventListener("focus", () => field.select());
    return h("label", { class: "form-row" }, h("span", null, label), field);
  }
  const name = h("input", { type: "text", class: "form-row name-field", "aria-label": "Exercise name", placeholder: "Name", autocomplete: "off", autocapitalize: "sentences", enterkeyhint: "done" });
  name.value = entry.name;
  name.addEventListener("input", () => { entry.name = name.value; ok.disabled = !name.value.trim(); });

  const list = h("div", { class: "sets" });
  const count = () => [...list.querySelectorAll(".group:not(.gone) legend")].forEach((l, i) => { l.textContent = `Set ${i + 1}`; });
  function group(s, isNew) {
    const box = h("fieldset", { class: `group${isNew ? " new" : ""}` }, h("legend"), h("div", { class: "box" },
      s.minutes !== null ? number("Minutes", s.minutes, (v) => { s.minutes = v; }) : [
        number("Weight (lb)", s.weight, (v) => { s.weight = v; s.fromStart = false; }), number("Reps", s.reps, (v) => { s.reps = v; }, true)],
      h("button", { class: "form-row danger", type: "button", onclick: () => {
        entry.sets = entry.sets.filter((x) => x !== s);
        box.classList.add("gone");
        box.inert = true;
        count();
        add.focus({ preventScroll: true });
        setTimeout(() => box.remove(), 180);
      } }, "Remove set")));
    return box;
  }
  const add = h("button", { class: "form-row tint", type: "button", onclick: () => {
    const s = { ...(entry.sets.at(-1) ?? newSet()), id: newId(), logged: Date.now() };
    entry.sets.push(s);
    list.append(group(s, true));
    count();
  } }, "Add a set");

  function store(removing) {
    reload(); // another window may have saved
    const old = current();
    let log = old;
    const w = log.workouts.find((x) => x.id === workoutId);
    if (w) {
      const done = { ...entry, name: entry.name.trim(), needsReview: false };
      log = putWorkout(log, { ...w, entries: removing ? w.entries.filter((e) => e.id !== entryId) : w.entries.map((e) => (e.id === entryId ? done : e)) });
      if (!removing && startTouched) {
        const starts = { ...log.starts };
        if (start > 0) starts[done.name] = start; else delete starts[done.name];
        log = { ...log, starts };
      }
      if (!save(log)) return trouble();
    }
    changed();
    close();
    cheer(old, log);
  }

  list.append(...entry.sets.map((s) => group(s)));
  count();
  dialog.append(h("form", { class: "step", novalidate: true, onsubmit: (e) => { e.preventDefault(); if (entry.name.trim()) store(false); } },
    h("header", { class: "bar" }, h("button", { class: "bar-button", type: "button", onclick: close }, "Cancel"), h("h1", { id: "edit-title", tabindex: "-1" }, "Edit"), ok),
    h("div", { class: "form" },
      h("fieldset", { class: "group" }, h("legend", null, "Exercise"), h("div", { class: "box" }, name)), list,
      h("div", { class: "group box" }, add),
      h("div", { class: "group box" }, number("Starting weight (lb)", start, (v) => { start = v; startTouched = true; })),
      h("div", { class: "group box" }, h("button", { class: "form-row danger", type: "button", onclick: () => store(true) }, "Remove exercise")))));
  dialog.querySelector("h1").focus({ preventScroll: true });
}
