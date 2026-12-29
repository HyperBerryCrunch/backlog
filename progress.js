// What the log adds up to: the kind of day, the order of a day, the most weight, and the words for a popup.
import { sameDay, trim, workoutOn } from "./core.js";
import { muscles, parts } from "./muscles.js";

// ---------------------------------------------------------------- The kind of day

export const dayNames = { pull: "Pull day", push: "Push day", leg: "Leg day" };
/** Pull: 3 back and 2 biceps. Push: 3 chest and 2 shoulder. Leg: 3 or more, and nothing else. A warm-up or a stretch does not count against it.
    One exercise fills one place, so a chin-up is not both a back and a biceps exercise. */
export function dayKinds(workout) {
  const all = [...new Set(workout.entries.map((e) => e.name))].map(muscles).filter((m) => m && !["Cardio", "Stretch"].includes(m.main[0])).map((m) => ({ ...m })); // two exercises can share one line of the table
  const hits = (part) => all.filter((m) => m.main.some((x) => parts[part].has(x)));
  const enough = (a, b) => { const x = hits(a), y = hits(b); return x.length >= 3 && y.length >= 2 && new Set([...x, ...y]).size >= 5; };
  const leg = (m) => m.main.filter((x) => parts.legs.has(x)).length * 2 >= m.main.length;
  return [enough("back", "biceps") && "pull", enough("chest", "shoulders") && "push", all.length >= 3 && all.every(leg) && "leg"].filter(Boolean);
}

/** The exercises of a day, the one with the newest set first. One with no time keeps the time of the one before it. */
export function newestFirst(entries) {
  let time = 0;
  return entries.map((entry, i) => ({ entry, i, at: (time = Math.max(...entry.sets.map((s) => s.logged ?? 0), 0) || time) }))
    .sort((a, b) => b.at - a.at || b.i - a.i).map((x) => x.entry);
}

// ---------------------------------------------------------------- The most weight

/** On an assisted machine the weight is help, so less is better. */
export const isHelp = (name) => /\bassisted\b/i.test(name);
const beats = (name, a, b) => (isHelp(name) ? a < b : a > b);
const best = (name, weights) => weights.reduce((m, w) => (m === null || beats(name, w, m) ? w : m), null);
const weighed = (s) => s.weight !== null && s.weight > 0;

/** Every exercise with a weight, the last one she did first: { name, days: [{ date, weight, record }], max, on }. Days go from old to new. */
export function history(log) {
  const all = new Map();
  for (const w of [...log.workouts].sort((a, b) => a.date - b.date)) {
    const day = new Map();
    for (const e of w.entries) for (const s of e.sets) if (weighed(s)) day.set(e.name, [...(day.get(e.name) ?? []), s.weight]);
    for (const [name, weights] of day) {
      const one = all.get(name) ?? { name, days: [], max: null, on: null }, weight = best(name, weights), record = one.max === null || beats(name, weight, one.max);
      one.days.push({ date: w.date, weight, record });
      if (record) { one.max = weight; one.on = w.date; }
      all.set(name, one);
    }
  }
  return [...all.values()].sort((a, b) => b.days.at(-1).date - a.days.at(-1).date || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------- The popups

export const cheers = {
  notTen: [
    "Congrats Vachon, you didn't just do 10 for all these sets!",
    "Not a ten in sight. Who are you, Vachon?",
    "Look at that. There are other numbers!",
  ],
  record: ["NEW MAX, VACHON!", "Your strongest yet!", "That goes on the wall, Vachon."],
};
const flat = (log) => log.workouts.flatMap((w) => w.entries.flatMap((e) => e.sets.map((s) => ({ ...s, name: e.name }))));

/** What to celebrate after a save, or null. A new max comes before the joke about tens. */
export function celebrate(old, now, date = Date.now()) {
  const before = new Map(flat(old).map((s) => [s.id, s])), after = flat(now);
  const fresh = after.filter((s) => { const o = before.get(s.id); return !o || o.weight !== s.weight || o.reps !== s.reps; });
  const ids = new Set(fresh.map((s) => s.id)), turn = after.length;
  // A set that she corrects now does not count as the old max.
  const records = [...new Set(fresh.filter(weighed).map((s) => s.name))].map((name) => {
    const of = (list) => best(name, list.filter((s) => s.name === name && weighed(s)).map((s) => s.weight));
    return { name, was: of(after.filter((s) => !ids.has(s.id))), max: of(fresh) };
  }).filter((r) => r.was !== null && beats(r.name, r.max, r.was));
  if (records.length) {
    const say = (r) => (isHelp(r.name) ? `${r.name}: only ${trim(r.max)} lb of help, ${trim(r.was - r.max)} lb less than before.` : `${r.name}: ${trim(r.max)} lb, ${trim(r.max - r.was)} lb over your old max.`);
    return { kind: "record", title: cheers.record[turn % cheers.record.length], lines: records.map(say), names: records.map((r) => r.name) };
  }
  // The last sets of today, in the order she did them. Sets with no reps, such as minutes, do not count.
  const sets = newestFirst(workoutOn(now, date).entries).reverse().flatMap((e) => e.sets).filter((s) => s.reps !== null)
    .map((s, i) => ({ s, i })).sort((a, b) => (a.s.logged ?? 0) - (b.s.logged ?? 0) || a.i - b.i).map((x) => x.s);
  let run = 0;
  while (run < sets.length && sets[sets.length - 1 - run].reps !== 10) run++;
  const added = sets.slice(sets.length - run).filter((s) => !before.has(s.id)).length;
  // Two or more at once, or the one that makes it two. The third single set in a row stays quiet.
  if (run >= 2 && (added >= 2 || (added === 1 && run === 2))) return { kind: "notTen", title: cheers.notTen[turn % cheers.notTen.length], lines: [], names: [] };
  return null;
}

// ---------------------------------------------------------------- The calendar

/** The weeks of a month, Sunday first. Null is a place with no day. */
export function monthGrid(year, month) {
  const lead = new Date(year, month, 1).getDay(), days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1).getTime())];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
export const workoutsOn = (log, date) => log.workouts.filter((w) => sameDay(w.date, date) && w.entries.length);

// ---------------------------------------------------------------- The graph

/** Round numbers for the side of the graph, below and above every weight. */
export function ticks(low, high) {
  const span = Math.max(high - low, 5), step = [2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => span / s <= 3) ?? 10000;
  const from = Math.max(0, Math.floor(low / step) * step), out = [from];
  while (out.at(-1) < high || out.length < 3) out.push(out.at(-1) + step);
  return out;
}
