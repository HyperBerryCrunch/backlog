// Say it, see it, done.
import { artFor, fullDayAndTime, note, savedLine } from "./core.js";
import { ease, h, openPage, still } from "./dom.js";
import { forget, picture } from "./art.js";
import { Listener, canListen, problems } from "./voice.js";
import { startWave } from "./wave.js";
import { current, save } from "./store.js";

const main = (text, press) => h("button", { class: "main", type: "button", onclick: press }, text);
const quiet = (text, press) => h("button", { class: "quiet-button", type: "button", onclick: press }, text);
const title = (text) => h("h1", { class: "page-title", tabindex: "-1" }, text);

/** Words that slide to make room, so a new word never makes the old ones jump. */
function transcript() {
  const box = h("p", { class: "words" }), frame = h("div", { class: "words-frame" },
    h("p", { class: "words hint" }, "Say what you did.", h("br"), "“Leg press, three sets of twelve.”"), box);
  return { frame, show(text) {
    frame.classList.add("has-words");
    const next = text.split(" "), old = [...box.children], was = old.map((s) => s.getBoundingClientRect());
    let same = 0;
    while (same < next.length && same < old.length && old[same].textContent === next[same]) same++;
    old.slice(same).forEach((s) => s.remove());
    const fresh = next.slice(same).map((w) => h("span", null, w));
    for (const s of fresh) box.append(box.childNodes.length ? " " : "", s);
    if (still.matches) return;
    const curve = ease.arrive;
    old.slice(0, same).forEach((s, i) => {
      s.getAnimations().forEach((a) => a.cancel());
      const now = s.getBoundingClientRect(), x = was[i].left - now.left, y = was[i].top - now.top;
      if (x || y) s.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 400, easing: curve });
    });
    // A word that only changed keeps its place on screen; a new one fades in.
    fresh.forEach((s, i) => { if (same + i >= old.length) s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: curve }); });
  } };
}

export function openCapture({ changed, trouble }) {
  const dialog = h("dialog", { class: "page capture" });
  let stop = () => {}, listener = null;
  const away = () => { if (document.hidden && listener) close(); };
  document.addEventListener("visibilitychange", away);
  const close = openPage(dialog, () => { document.removeEventListener("visibilitychange", away); stop(); });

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

  function listen() {
    if (!canListen()) return type("", problems.none);
    const words = transcript(), canvas = h("canvas", { class: "wave", "aria-hidden": "true" });
    const done = main("Done", () => listener?.finish());
    done.disabled = true;
    const mine = (listener = new Listener({
      names: [...new Set(current().workouts.flatMap((w) => w.entries.map((e) => e.name)))],
      words: (t) => { words.show(t); done.disabled = false; },
      end: (t) => { listener = null; submit(t); },
      fail: (why) => { listener = null; type("", problems[why]); },
    }));
    show("listening", null, title("I’m listening"), canvas, words.frame,
      h("div", { class: "buttons" }, done, h("div", { class: "pair" },
        quiet("Type it", () => { const t = mine.text; mine.cancel(); listener = null; type(t); }), quiet("Cancel", close))));
    const end = startWave(canvas, (t) => mine.level(t));
    stop = () => { end(); mine.cancel(); listener = null; };
  }

  function type(text = "", problem = "") {
    const field = h("textarea", { class: "field", rows: "1", placeholder: "Leg press, 3 sets of 12", "aria-label": "What you did", enterkeyhint: "done", autocapitalize: "sentences" });
    const ok = main("Save", () => submit(field.value, true));
    const grow = () => { ok.disabled = !field.value.trim(); field.style.height = "auto"; field.style.height = `${field.scrollHeight}px`; };
    field.value = text;
    field.addEventListener("input", grow);
    field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (field.value.trim()) submit(field.value, true); } });
    show("typing", field, title("Type it"), problem && h("p", { class: "problem", role: "status" }, problem), field,
      h("div", { class: "space" }), h("div", { class: "buttons" }, ok, quiet("Cancel", close)));
    grow();
    field.setSelectionRange(text.length, text.length);
  }

  function submit(text) {
    const said = text.trim(), old = current(), { log, changes } = note(old, said);
    if (!said || !changes.length) return missed(said);
    if (!save(log)) { trouble(); return type(said); }
    changed();
    saved(said, old, log, changes);
  }

  function missed(said) {
    show("missed", null, title("Nothing saved"),
      h("p", { class: "heard" }, said ? `I heard “${said}”. Say the exercise and the numbers.` : "The strong, silent type. Say the exercise and the numbers."),
      h("div", { class: "space" }),
      h("div", { class: "buttons" }, main("Try again", listen), h("div", { class: "pair" }, quiet("Type it", () => type(said)), quiet("Cancel", close))));
  }

  function saved(said, old, log, changes) {
    const step = show("saved", null, title("Saved"), h("p", { class: "date" }, fullDayAndTime(Date.now())),
      h("p", { class: "joke" }, savedLine(old, log)), h("p", { class: "said" }, `“${said}”`),
      h("ul", { class: "changes", tabindex: "-1" }, changes.map(changeCard)),
      h("div", { class: "buttons" }, main("Done", close), quiet("Undo", () => { if (save(old)) { changed(); close(); } else trouble(); })));
    stop = () => forget(step);
  }

  listen();
}

const kinds = { added: "Added", updated: "Changed", removed: "Removed", start: "Starting weight" };
function changeCard(c) {
  const art = c.kind === "removed" ? null : artFor(c.name), lb = (v) => (typeof v === "number" ? `${v} lb` : v);
  const detail = c.kind === "added" ? h("p", { class: "detail" }, c.detail) : c.kind === "removed" ? null
    : h("p", { class: "detail" }, c.before !== null && c.before !== undefined && h("del", null, lb(c.before)),
      h("ins", null, c.after === null || c.after === undefined ? "Removed" : lb(c.after)));
  return h("li", { class: "card change" }, h("p", { class: "kind" }, kinds[c.kind]), h("h2", { class: "name" }, c.name),
    art && h("span", { class: "line" }), (detail || art) && h("div", { class: "detail-row" }, detail ?? h("span"), art && picture(art, 84)));
}
