// The little card that drops in after a save. It leaves by itself; a tap sends it away.
import { h, still, wait } from "./dom.js";
import { celebrate } from "./progress.js";
import { settings } from "./store.js";

let showing = null;
/** Call after a save, with the log from before and the new one. */
export function cheer(old, now) {
  const party = settings().popups ? celebrate(old, now) : null;
  if (party) popup(party);
  return party;
}

export function popup({ kind, title, lines }) {
  showing?.remove();
  const host = [...document.querySelectorAll("dialog[open]:not(.leaving)")].at(-1) ?? document.body; // a page over the sheet hides everything under it
  const paper = kind === "record" && !still.matches ? h("span", { class: "paper", "aria-hidden": "true" }, Array.from({ length: 28 }, (_, i) => {
    const bit = h("i"), turn = (i / 28) * Math.PI * 2, far = 90 + ((i * 53) % 90);
    for (const [k, v] of [["--x", `${Math.round(Math.cos(turn) * far * 1.3)}px`], ["--y", `${Math.round(Math.sin(turn) * far)}px`], ["--turn", `${(i * 97) % 720}deg`]]) bit.style.setProperty(k, v);
    return bit;
  })) : null;
  const card = h("button", { class: "popup-card", type: "button", onclick: () => leave() }, h("span", { class: "popup-title" }, title), lines.map((l) => h("span", { class: "popup-line" }, l)));
  const box = showing = h("div", { class: `popup ${kind}`, role: "status" }, paper, card);
  host.append(box);
  let gone = false;
  async function leave() {
    if (gone) return;
    gone = true;
    box.classList.add("leaving");
    await wait(180);
    box.remove();
    if (showing === box) showing = null;
  }
  setTimeout(leave, kind === "record" ? 7000 : 5000);
}
