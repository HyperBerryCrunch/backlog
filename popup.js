// The little card that shows after a save. It goes away by itself, or with a tap.
import { h, settle } from "./dom.js";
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
  const host = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body; // a page over the sheet hides everything under it
  const card = h("button", { class: "popup-card", type: "button", onclick: () => { leave(); settle(); } }, h("span", { class: "popup-title" }, title), lines.map((l) => h("span", { class: "popup-line" }, l)));
  const box = showing = h("div", { class: `popup ${kind}`, role: "status" }, card);
  host.append(box);
  const leave = () => {
    box.remove();
    if (showing === box) showing = null;
  };
  setTimeout(leave, kind === "record" ? 7000 : 5000);
}
