// A quote on the whole screen at every opening. It stays long enough to read, then goes away by itself; a tap skips it.
import { h, settle } from "./dom.js";

/** His choices. The names match the iPhone app (splashOn, splashLook and so on). It stays `stay` seconds, and `word` more for each word. */
export const start = { on: 1, look: 1, text: 36, line: 1.25, name: 16, gap: 20, x: 1, y: 1, sides: 28, stay: 2.7, word: .084 };
/** Covers `place`. The time starts with play(). */
export function showQuote(place, { text, by, link }, settings = start, done = () => {}) {
  const s = settings, words = text.split(" ").map((w) => h("span", null, w));
  const back = h("span", { class: "quote-back" }), name = h(link ? "a" : "span", { class: "quote-by", ...(link && { href: link, target: "_blank", rel: "noopener noreferrer" }) }, by);
  const box = h("div", { class: "quote-box" }, h("p", { class: "quote-words", id: "quote-words" }, words.flatMap((w, i) => (i ? [" ", w] : [w]))), name);
  const screen = h("div", { class: "quote", "data-look": s.look, "data-x": s.x, "data-y": s.y }, back,
    h("button", { type: "button", "aria-label": "Go to your log", "aria-describedby": "quote-words", onclick: () => close() }), h("div", { class: "quote-page" }, box)); // the words let a tap through to the button, the name does not
  for (const k of ["text", "line", "name", "gap", "sides"]) screen.style.setProperty(`--q-${k}`, s[k]);

  let timer = 0, up = true;
  function play() {
    clearTimeout(timer);
    timer = setTimeout(close, (s.stay + words.length * s.word) * 1000);
  }
  function close() {
    if (!up) return;
    up = false;
    clearTimeout(timer);
    sizes.disconnect();
    screen.remove();
    done();
    settle();
  }
  /** Very large text on a small phone: the words get smaller until all of them fit. */
  function fit() {
    const pad = getComputedStyle(box.parentElement), room = box.parentElement.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
    let k = 1;
    screen.style.setProperty("--q-fit", k);
    while (room > 0 && box.offsetHeight > room && k > .3) screen.style.setProperty("--q-fit", k -= .05);
  }
  const sizes = new ResizeObserver(fit);

  place.append(screen);
  fit();
  sizes.observe(screen);
  sizes.observe(box);
  return { play, close };
}
