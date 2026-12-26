// The log on this phone. Nothing leaves it.
import { newLog, parseLog } from "./core.js";

const key = "backlog.log";
let log = newLog(), locked = false;
export const current = () => log;

/** Reads the saved log. One that can not be read is put aside, never written over. */
export function reload() {
  let text = null;
  try { text = localStorage.getItem(key); locked = false; } catch { locked = true; }
  if (text === null) return void (log = newLog());
  try { log = parseLog(text); } catch {
    log = newLog();
    try { localStorage.setItem(`${key}.unreadable.${Date.now()}`, text); localStorage.removeItem(key); } catch { locked = true; }
  }
}
/** Saves, or leaves everything as it was and returns false. */
export function save(next) {
  if (locked) return false;
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { return false; }
  log = next;
  navigator.storage?.persist?.().catch(() => {});
  return true;
}
export const isLogKey = (k) => k === key || k === null;
