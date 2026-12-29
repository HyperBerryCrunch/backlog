// Fix one exercise by hand.
import { putWorkout, timeKind } from "./core.js";
import { h, openPage } from "./dom.js";
import { number, setBoxes } from "./fields.js";
import { cheer } from "./popup.js";
import { current, reload, save } from "./store.js";

export function openEdit(workoutId, entryId, { changed, trouble }, from = `e-${entryId}`) {
  const found = current().workouts.find((w) => w.id === workoutId)?.entries.find((e) => e.id === entryId);
  if (!found) return changed();
  const entry = structuredClone(found), had = current().starts[entry.name] ?? null;
  let start = had, startTouched = false;

  const dialog = h("dialog", { class: "page edit", "aria-labelledby": "edit-title" });
  const close = openPage(dialog, null, document.getElementById(from));
  const ok = h("button", { class: "bar-button strong", type: "submit" }, "Save");

  const name = h("input", { type: "text", class: "form-row name-field", "aria-label": "Exercise name", placeholder: "Name", autocomplete: "off", autocapitalize: "sentences", enterkeyhint: "done" });
  name.value = entry.name;
  name.addEventListener("input", () => { entry.name = name.value; ok.disabled = !name.value.trim(); });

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

  dialog.append(h("form", { class: "step", novalidate: true, onsubmit: (e) => { e.preventDefault(); if (entry.name.trim()) store(false); } },
    h("header", { class: "bar" }, h("button", { class: "bar-button", type: "button", onclick: close }, "Cancel"), h("h1", { id: "edit-title", tabindex: "-1" }, "Edit"), ok),
    h("div", { class: "form" },
      h("fieldset", { class: "group" }, h("legend", null, "Exercise"), h("div", { class: "box" }, name)), setBoxes(entry),
      (start !== null || !timeKind(entry.name)) && h("div", { class: "group box" }, number("Starting weight (lb)", start, (v) => { start = v; startTouched = true; })),
      h("div", { class: "group box" }, h("button", { class: "form-row danger", type: "button", onclick: () => store(true) }, "Remove exercise")))));
  dialog.querySelector("h1").focus({ preventScroll: true });
}
