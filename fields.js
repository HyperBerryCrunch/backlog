// The rows of numbers for one exercise. The page where she adds it and the page where she edits it use the same rows.
import { bodyWeight, dials, newId, newSet, timeKind, trim } from "./core.js";
import { h, settle } from "./dom.js";

const read = (text) => { const t = text.trim().replace(",", "."), n = /^\d*\.?\d*$/.test(t) && /\d/.test(t) ? Number(t) : null; return n === null ? null : Math.min(n, 9999); };

export function number(label, value, change, whole, empty = "None") {
  const field = h("input", { type: "text", inputmode: whole ? "numeric" : "decimal", placeholder: empty, autocomplete: "off", enterkeyhint: "done" });
  field.value = value === null ? "" : trim(value);
  field.addEventListener("input", () => { const n = read(field.value); change(n !== null && whole ? Math.trunc(n) : n); });
  field.addEventListener("focus", () => field.select());
  return h("label", { class: "form-row" }, h("span", null, label), field);
}

/** The rows for one set: minutes, or seconds for a hold, or weight and reps. A number that is there always has its row. */
export function setRows(name, s) {
  const kind = timeKind(name) ?? (s.minutes === null ? null : s.minutes < 1 ? "seconds" : "minutes"), out = [];
  if (kind === "minutes") out.push(number("Minutes", s.minutes, (v) => { s.minutes = v; }));
  for (const [key, label] of [["incline", "Incline"], ["resistance", "Resistance"]]) if (dials(name).includes(key) || key in s) {
    out.push(number(label, s[key] ?? null, (v) => { if (v === null) delete s[key]; else s[key] = v; }));
  }
  if (kind === "seconds") out.push(number("Seconds", s.minutes === null ? null : Math.round(s.minutes * 60), (v) => { s.minutes = v === null ? null : v / 60; }, true));
  if (!kind || s.weight !== null) {
    let typed = s.weight;
    const weight = number("Weight (lb)", s.weight, (v) => { typed = s.weight = v; s.fromStart = false; });
    if (!kind && (s.body || bodyWeight(name))) {
      const box = h("input", { type: "checkbox", role: "switch", class: "switch" });
      box.checked = weight.hidden = Boolean(s.body);
      box.addEventListener("change", () => {
        weight.hidden = box.checked;
        if (box.checked) { s.body = true; s.weight = null; s.fromStart = false; } else { delete s.body; s.weight = typed; }
      });
      out.push(h("label", { class: "form-row" }, h("span", null, "Body weight"), box));
    }
    out.push(weight);
  }
  if (!kind || s.reps !== null) out.push(number("Reps", s.reps, (v) => { s.reps = v; }, true));
  return out;
}

/** One box for each set, and the button for one more. `entry` is { name, sets } and changes with them. */
export function setBoxes(entry) {
  const list = h("div", { class: "sets" });
  const count = () => [...list.querySelectorAll(".group legend")].forEach((l, i) => { l.textContent = `Set ${i + 1}`; });
  function group(s) {
    const box = h("fieldset", { class: "group" }, h("legend"), h("div", { class: "box" }, setRows(entry.name, s),
      h("button", { class: "form-row danger", type: "button", onclick: () => {
        entry.sets = entry.sets.filter((x) => x !== s);
        add.focus({ preventScroll: true });
        box.remove();
        count();
        settle();
      } }, "Remove set")));
    return box;
  }
  const add = h("button", { class: "form-row tint", type: "button", onclick: () => {
    const s = { ...(entry.sets.at(-1) ?? newSet()), id: newId(), logged: Date.now() };
    entry.sets.push(s);
    list.append(group(s));
    count();
  } }, "Add a set");
  list.append(...entry.sets.map(group));
  count();
  return [list, h("div", { class: "group box" }, add)];
}
