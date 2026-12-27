// A quote on the whole screen at every opening. It comes in, stays, and leaves by itself; a tap skips it.
import { ease, h, still } from "./dom.js";

/** His choices. The names match the iPhone app (splashOn, splashLook and so on). */
export const start = { on: 1, look: 1, text: 36, line: 1.25, name: 16, gap: 20, x: 1, y: 1, sides: 28, move: 4, time: .7, stay: 2, fade: .3 };
const moves = [null, "translateY(48px)", "scale(.8)", "translateX(-48px)", null], byWord = 4;

/** Covers `place`. With `frozen` it shows the finished screen and never goes away: that is for the sizes panel. */
export function showQuote(place, { text, by, link }, settings = start, done = () => {}, { frozen = false } = {}) {
  const s = settings, words = text.split(" ").map((w) => h("span", null, w));
  const back = h("span", { class: "quote-back" }), name = h(link ? "a" : "span", { class: "quote-by", ...(link && { href: link, target: "_blank", rel: "noopener noreferrer" }) }, by);
  const box = h("div", { class: "quote-box" }, h("p", { class: "quote-words", id: "quote-words" }, words.flatMap((w, i) => (i ? [" ", w] : [w]))), name);
  const screen = h("div", { class: "quote", "data-look": s.look, "data-x": s.x, "data-y": s.y }, back,
    h("button", { type: "button", "aria-label": "Go to your log", "aria-describedby": "quote-words", onclick: () => (frozen ? play() : close()) }), h("div", { class: "quote-page" }, box)); // the words let a tap through to the button, the name does not
  for (const k of ["text", "line", "name", "gap", "sides"]) screen.style.setProperty(`--q-${k}`, s[k]);
  if (!frozen) { box.style.opacity = 0; back.style.opacity = 0; }

  let timer = 0, running = [], closing = false;
  const run = (el, frames, seconds, delay, easing, fill = "backwards") => {
    const a = el.animate(frames, { duration: seconds * 1000, delay: delay * 1000, easing, fill });
    running.push(a);
    return a;
  };
  const clear = () => { clearTimeout(timer); running.forEach((a) => a.cancel()); running = []; };

  function play() {
    clear();
    closing = false;
    box.style.opacity = back.style.opacity = "";
    const move = still.matches ? 0 : s.move, arrive = ease.arrive;
    const late = (i) => (move === byWord ? i * s.time * .12 : 0), nameLate = move === byWord ? late(words.length) : s.time * .2;
    run(back, [{ opacity: 0 }, { opacity: 1 }], .6, 0, arrive);
    words.forEach((w, i) => run(w, [{ opacity: 0, ...(move === byWord && { transform: "translateY(.5em)" }) }, { opacity: 1, ...(move === byWord && { transform: "none" }) }], s.time, late(i), arrive));
    run(name, [{ opacity: 0, ...(move === byWord && { transform: "translateY(12px)" }) }, { opacity: 1, ...(move === byWord && { transform: "none" }) }], s.time, nameLate, arrive);
    if (moves[move]) run(box, [{ transform: moves[move] }, { transform: "none" }], s.time, 0, arrive);
    timer = setTimeout(close, (late(words.length) + s.time + s.stay) * 1000);
  }
  function close() {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    const out = run(screen, [{ opacity: 1 }, { opacity: 0 }], s.fade, 0, ease.leave, "forwards");
    timer = setTimeout(() => { // a timer, because a hidden page can hold back the end of an animation
      if (!frozen) { stop(); done(); return; }
      timer = setTimeout(() => { clear(); closing = false; run(screen, [{ opacity: 0 }, { opacity: 1 }], .3, 0, ease.arrive); }, 400);
    }, s.fade * 1000);
    return out;
  }
  /** Very large text on a small phone: the words get smaller until all of them fit. */
  function fit() {
    const pad = getComputedStyle(box.parentElement), room = box.parentElement.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
    let k = 1;
    screen.style.setProperty("--q-fit", k);
    while (room > 0 && box.offsetHeight > room && k > .3) screen.style.setProperty("--q-fit", k -= .05);
  }
  const sizes = new ResizeObserver(fit);
  function stop() { clear(); sizes.disconnect(); screen.remove(); }

  place.append(screen);
  fit();
  sizes.observe(screen);
  sizes.observe(box);
  return { screen, play, close, stop };
}
