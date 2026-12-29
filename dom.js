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

let tapped = -1e3, deaf = 0;
/** Call when a tap takes away something under her finger. The second tap of a double tap then does nothing to what was under it. */
export const settle = () => { const now = performance.now(); if (now - tapped < 100) deaf = now + 300; };
addEventListener("click", (e) => {
  if (!e.isTrusted || !e.detail) return; // a key, or a script
  const now = performance.now();
  if (now < deaf) { e.preventDefault(); e.stopImmediatePropagation(); } else tapped = now;
}, true);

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
    const at = document.activeElement;
    if (at?.matches(".form-row input") && dialog.contains(at)) at.closest(".form-row").scrollIntoView({ block: "nearest" }); // the keyboard does not cover the row she types in
  };
  fit();
  v?.addEventListener("resize", fit);
  v?.addEventListener("scroll", fit);
  document.documentElement.classList.add("covered");
  dialog.showModal();
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    v?.removeEventListener("resize", fit);
    v?.removeEventListener("scroll", fit);
    done?.();
    dialog.close();
    dialog.remove();
    document.documentElement.classList.toggle("covered", !!document.querySelector("dialog[open]")); // there can be a page under this one
    const now = back?.isConnected ? back : document.getElementById(back?.id) ?? document.getElementById("log"); // a changed card is a new card
    now?.focus({ preventScroll: true });
    settle();
  };
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  return close;
}
