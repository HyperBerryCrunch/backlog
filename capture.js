// Say it, see it, done.
import { artFor, fullDayAndTime, note, otherName, savedLine } from "./core.js";
import { ease, h, openPage, still } from "./dom.js";
import { forget, picture } from "./art.js";
import { Listener, canListen, problems } from "./voice.js";
import { startWave } from "./wave.js";
import { current, save } from "./store.js";

let silent = 0; // notes in a row without one word

/** A step that is leaving takes no more taps, so a double tap saves once. */
const once = (press) => (e) => { if (!e.currentTarget.closest(".old")) press(e); };
const main = (text, press) => h("button", { class: "main", type: "button", onclick: once(press) }, text);
const quiet = (text, press) => h("button", { class: "quiet-button", type: "button", onclick: once(press) }, text);
const title = (text) => h("h1", { class: "page-title", tabindex: "-1" }, text);

/** Words that slide to make room, so a new word never makes the old ones jump. */
function transcript(again) {
  let box = h("p", { class: "words" });
  const frame = h("div", { class: "words-frame" },
    h("p", { class: "words hint" }, again ? "Say just the exercise." : "Say what you did.", h("br"), again ? "I kept the numbers." : "“Leg press, three sets of twelve.”"), box);
  return { frame, clear() {
    const old = box, gone = () => old.remove();
    frame.classList.remove("has-words");
    old.after((box = h("p", { class: "words" })));
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: ease.leave, fill: "forwards" }).finished.then(gone, gone);
  }, show(text) {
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

  /** `again` is set after "It's something else": the first note, its answers, and the names she said no to. */
  function listen(again) {
    if (!canListen()) return type("", problems.none, again);
    const words = transcript(again), canvas = h("canvas", { class: "wave", "aria-hidden": "true" });
    const done = main("Done", () => listener?.finish());
    const clear = quiet("Clear", () => {
      mine.clear();
      words.clear();
      done.disabled = clear.disabled = true;
      dialog.querySelector(".step:not(.old) h1").focus({ preventScroll: true });
    });
    done.disabled = clear.disabled = true;
    const mine = (listener = new Listener({
      names: [...new Set(current().workouts.flatMap((w) => w.entries.map((e) => e.name)))],
      words: (t) => { silent = 0; words.show(t); done.disabled = clear.disabled = false; },
      end: (t) => {
        listener = null;
        if (!t && ++silent > 1) return type("", problems.silent, again); // trying a third time will not help: the keyboard always hears her
        use(t, again);
      },
      fail: (why) => { listener = null; type("", problems[why], again); },
    }));
    show("listening", null, title("I’m listening"), canvas, words.frame,
      h("div", { class: "buttons" }, done, h("div", { class: "pair three" },
        clear, quiet("Type it", () => { const t = mine.text; mine.cancel(); listener = null; type(t, "", again); }), quiet("Cancel", close))));
    const end = startWave(canvas, (t) => mine.level(t));
    stop = () => { end(); mine.cancel(); listener = null; };
  }

  function type(text = "", problem = "", again) {
    const field = h("textarea", { class: "field", rows: "1", placeholder: again ? "Leg press" : "Leg press, 3 sets of 12", "aria-label": again ? "The exercise" : "What you did", enterkeyhint: "done", autocapitalize: "sentences" });
    const ok = main("Save", () => use(field.value, again));
    const grow = () => { ok.disabled = !field.value.trim(); field.style.height = "auto"; field.style.height = `${field.scrollHeight}px`; };
    field.value = text;
    field.addEventListener("input", grow);
    field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (field.value.trim()) use(field.value, again); } });
    show("typing", field, title("Type it"), problem && h("p", { class: "problem", role: "status" }, problem), field,
      h("div", { class: "space" }), h("div", { class: "buttons" }, ok, quiet("Cancel", close)));
    grow();
    field.setSelectionRange(text.length, text.length);
  }

  function use(text, again) {
    if (!again) return submit(text);
    const other = otherName(current(), text);
    if (!other) return missed(text.trim(), again);
    if (other.whole) return submit(text);
    // She said no to this guess before, so her own words are the name.
    if (other.guess && !again.no.includes(other.guess)) return ask({ ...again, name: other.guess });
    submit(again.said, { ...again.answers, [again.heard]: other.name });
  }

  function submit(text, answers = {}) {
    const said = text.trim(), old = current(), { log, changes, doubts } = note(old, said, Date.now(), answers);
    if (doubts.length) return ask({ said, answers, no: [], ...doubts[0] });
    if (!said || !changes.length) return missed(said);
    if (!save(log)) { trouble(); return type(said); }
    changed();
    saved(said, old, log, changes);
  }

  function ask({ said, answers, no, heard, name }) {
    const art = artFor(name), size = Math.round(Math.min(280, innerWidth * 0.66, innerHeight * 0.36));
    const step = show("unsure", null, title("Did you mean"),
      h("div", { class: "guess" }, art && picture(art, size), h("h2", { class: "name" }, name)),
      h("div", { class: "buttons" }, main("Confirm", () => submit(said, { ...answers, [heard]: name })),
        quiet("It’s something else", () => listen({ said, answers, heard, no: [...no, name] }))));
    stop = () => forget(step);
  }

  function missed(said, again) {
    show("missed", null, title("Nothing saved"),
      h("p", { class: "heard" }, again ? (said ? `I heard “${said}”. Say just the exercise.` : "Say just the exercise. I kept the numbers.") : said ? `I heard “${said}”. Say the exercise and the numbers.` : "The strong, silent type. Say the exercise and the numbers."),
      h("div", { class: "space" }),
      h("div", { class: "buttons" }, main("Try again", () => listen(again)), h("div", { class: "pair" }, quiet("Type it", () => type(said, "", again)), quiet("Cancel", close))));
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
