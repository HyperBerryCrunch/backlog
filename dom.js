/** Makes an element. Text is always text, never HTML, so a note can not run code. */
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k in e && typeof v === "boolean") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}

export const still = matchMedia("(prefers-reduced-motion: reduce)");
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const ease = { get arrive() { return token("--ease-out-quint"); }, get leave() { return token("--ease-in-quad"); } };

/** Opens a full screen page over the sheet. Returns a function that closes it. */
export function openPage(dialog, done, from) {
  document.body.append(dialog);
  const back = from ?? document.activeElement; // iPhone does not focus a tapped button
  // The page keeps to the part of the screen that the keyboard leaves free.
  const v = window.visualViewport;
  const fit = () => {
    if (!v || v.scale > 1.01) return;
    dialog.style.setProperty("--tall", `${v.height}px`);
    dialog.style.setProperty("--down", `${v.offsetTop}px`);
  };
  fit();
  v?.addEventListener("resize", fit);
  v?.addEventListener("scroll", fit);
  document.documentElement.classList.add("covered");
  dialog.showModal();
  let closing = null;
  const close = () => (closing ??= (async () => {
    dialog.classList.add("leaving");
    v?.removeEventListener("resize", fit);
    v?.removeEventListener("scroll", fit);
    done?.();
    await wait(180);
    document.documentElement.classList.remove("covered");
    dialog.close();
    dialog.remove();
    const now = back?.isConnected ? back : document.getElementById(back?.id) ?? document.getElementById("log"); // a changed card is a new card
    now?.focus({ preventScroll: true });
  })());
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  return close;
}
