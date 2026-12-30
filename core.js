// The logic of Back(log): words to numbers, numbers to sets, corrections, starting weights and the saved lines.
// It is a port of Sources/GymCore in the iPhone app, and gives the same answers. No screen code lives here.
import { common, more, commonArt, everyday } from "./exercises.js";
import { muscles } from "./muscles.js";

const has = (list, v) => list.includes(v);
const num = (t) => (t !== undefined && /^\d+(\.\d+)?$/.test(t) ? Number(t) : null);
const last = (list) => list[list.length - 1];
let made = 0;
export const newId = () => Date.now().toString(36) + (made++).toString(36) + Math.random().toString(36).slice(2, 8);

export function trim(d) {
  if (Number.isInteger(d)) return String(d);
  const x = d * 10;
  if (Math.abs(x % 1) !== 0.5) return d.toFixed(1);
  const low = Math.floor(x);
  return ((low % 2 === 0 ? low : low + 1) / 10).toFixed(1);
}

// ---------------------------------------------------------------- Speech to tokens

const units = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const teens = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const noise = new Set(["more", "about", "like", "around", "uh", "um", "uhh", "umm", "uhm", "er", "erm", "hmm", "hm", "mm", "ah", "maybe", "just", "roughly", "blah"]);
const pronounBefore = new Set(["that", "this", "last", "first", "second", "third", "next", "each", "other"]);
const pick = (table, word) => (word !== undefined && Object.hasOwn(table, word) ? table[word] : null);

// Short words people type, as the words the lists know.
const shorts = { db: ["dumbbell"], dbs: ["dumbbell"], bb: ["barbell"], kb: ["kettlebell"], kbs: ["kettlebell"], ohp: ["overhead", "press"], dl: ["deadlift"], dls: ["deadlift"], wt: ["weight"], bw: [] };
const long = (words) => words.flatMap((w) => pick(shorts, w) ?? [w]);
const distance = new Set(["mile", "miles", "mi", "km", "kms", "k", "kilometer", "kilometers", "meter", "meters", "metre", "metres", "yard", "yards", "yd", "yds", "feet", "ft", "calorie", "calories", "cal", "cals", "steps", "floors", "flights"]);
const notWeight = String.raw`(?![\d.])(?!\s*(?:x|set|rep|time|min|sec|hour|hr|mile|mi\b|km|k\b|[,/]\s*\d))`;
const crossThenWeight = new RegExp(String.raw`(\d+\s*x\s*\d+(?:\s*reps?)?|\d+\s*reps?)\s+(\d+(?:\.\d+)?)${notWeight}`, "g");
const repList = new RegExp(String.raw`(?<![\d.,/])(\d{1,2}(?:\s*[,/]\s*\d{1,2}){2,})(?![\d.])(?:\s*reps?\b)?(?:\s*(?:at|@|x|with|-)?\s*(\d+(?:\.\d+)?)${notWeight}(\s*(?:lbs?|pounds?|kgs?|kilos?)\b)?)?`, "g");

const weightList = new RegExp(String.raw`(\d+)\s*(?:x|sets?\s*of)\s*(\d+)(?:\s*reps?)?\s*(?:at|@|with)?\s*(\d+(?:\.\d+)?(?:\s*[,/]\s*\d+(?:\.\d+)?)+)${notWeight}(\s*(?:lbs?|pounds?|kgs?|kilos?)\b)?`, "g");

/** The short ways to type numbers, in the words the rest understands: "3x10 15", "12/12/10 at 90", "1 hr 30 min". */
function typed(s) {
  return oneSide(s).replace(/(\d)\s*\*\s*(?=\d)/g, "$1 x ").replace(/(\d)\s*#/g, "$1 lb").replace(/(\d)\s*(?:hrs?|h)\b/g, "$1 hour").replace(/(\d)\s*m\b/g, "$1 min")
    .replace(/(\d+)\s*hours?\s*(?:and\s*)?(\d+)\s*min(?:ute)?s?\b/g, (_, a, b) => `${Number(a) * 60 + Number(b)} min`)
    .replace(weightList, (all, count, reps, list, unit) => { // "3x10 at 30, 35, 40"
      const w = list.split(/[,/]/).map((x) => x.trim());
      return w.length === Number(count) ? w.map((x) => `${reps} reps at ${x}${unit ?? ""}`).join(", ") : all;
    })
    .replace(repList, (all, list, weight, unit) => {
      const reps = list.split(/[,/]/).map((x) => x.trim());
      if (reps.some((x) => Number(x) > 30 || Number(x) < 1)) return all; // "90, 10, 10" starts with a weight
      return " " + reps.map((x) => `${x} reps${weight ? ` at ${weight}${unit ?? ""}` : ""}`).join(", ");
    })
    .replace(crossThenWeight, "$1 at $2");
}

export function tokens(text) {
  const s = typed(text.toLowerCase().replaceAll("’", "'").replaceAll("×", " x ").replace(/(\d),(\d{3})\b/g, "$1$2"));
  const words = (s.match(/\d+(?:\.\d+)?|[a-z']+|[,.;!?\n]/g) ?? [])
    .map((w) => ("!?;\n".includes(w) ? "." : w)).filter((w) => !noise.has(w));
  const out = level(numbers(homophones(long(words))));
  // The log has no place for a distance, and "2 miles" is not 2 reps. "3 x 40 yards" is 3 sets.
  const far = (i) => num(out[i] ?? "") !== null && distance.has(out[i + 1]);
  return out.map((w, i) => (w === "x" && far(i + 1) ? "sets" : w)).filter((w, i) => !far(i) && !far(i - 1));
}

// "Resistance 8" is the level of a machine. "Resistance band curl" stays a name.
const between = new Set(["of", "at", "to", "was", "is", "on"]);
function level(w) {
  const number = (i) => num(w[i] ?? "") !== null, end = (x) => x === undefined || !/^[a-z]/.test(x) || x === "and" || x === "incline";
  return w.map((x, i) => (x === "resistance" && (number(between.has(w[i + 1]) ? i + 2 : i + 1) || (number(i - 1) && end(w[i + 1]))) ? "level" : x));
}

// Speech to text writes "to sets" and "for sets" when she says "two sets" and "four sets".
function homophones(w) {
  return w.map((t, i) => {
    const next = w[i + 1] ?? "";
    if (next === "sets" && (t === "to" || t === "too")) return "2";
    if (next === "sets" && t === "for") return "4";
    if (next === "reps" && t === "ate") return "8";
    return t;
  });
}

function numbers(w) {
  const out = [];
  let i = 0;
  // 10 to 99: the value and the number of words it took.
  const small = (i) => {
    const teen = pick(teens, w[i]);
    if (teen !== null) return [teen, 1];
    const ten = pick(tens, w[i]);
    if (ten === null) return null;
    const unit = pick(units, w[i + 1]);
    return unit > 0 ? [ten + unit, 2] : [ten, 1];
  };
  while (i < w.length) {
    let value = null, used = 0;
    if (w[i] === "one" && pronounBefore.has(last(out))) { out.push("one"); i += 1; continue; }
    const unit = pick(units, w[i]);
    const lead = unit ?? (w[i] === "a" ? 1 : null);
    if (lead !== null && w[i + 1] === "hundred") {
      value = lead * 100; used = 2;
      const j = i + used + (w[i + used] === "and" ? 1 : 0), two = small(j), one = pick(units, w[j]);
      if (two) { value += two[0]; used = j + two[1] - i; }
      else if (one !== null) { value += one; used = j + 1 - i; }
    } else if (unit !== null) {
      const two = small(i + 1), end = pick(units, w[i + 2]);
      if (unit > 0 && two) { value = unit * 100 + two[0]; used = 1 + two[1]; }
      else if (unit > 0 && w[i + 1] === "oh" && end !== null) { value = unit * 100 + end; used = 3; }
      else { value = unit; used = 1; }
    } else {
      const two = small(i);
      if (two) { value = two[0]; used = two[1]; }
      else if (num(w[i]) !== null) { value = num(w[i]); used = 1; }
    }
    if (value === null) { out.push(w[i]); i += 1; continue; }
    i += used;
    if (w[i] === "point") {
      const d = pick(units, w[i + 1]) ?? (/^\d+$/.test(w[i + 1] ?? "") ? Number(w[i + 1]) : null);
      if (d !== null) { value += d / 10; i += 2; }
    }
    if (w[i] === "and" && w[i + 1] === "a" && w[i + 2] === "half") { value += 0.5; i += 3; }
    out.push(trim(value));
  }
  return out;
}

// ---------------------------------------------------------------- Exercises

export function stem(w) {
  if (w === "flies" || w === "flye" || w === "flyes") return "fly";
  if (w === "crunches" || w === "benches" || w === "presses") return w.slice(0, -2);
  return w.length > 2 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
}
const oneSide = (s) => s.replace(/\b(?:one|1)[ -](?=(?:arm|leg)\b)/g, "single "); // "one arm row" is not one of something
const wordsOf = (s) => long(oneSide(s.toLowerCase()).split(/[^\p{L}']+/u).filter(Boolean)).map((w) => (w === "one" ? "1" : w === "two" ? "2" : stem(w))); // notes write "one arm" as "1 arm"

// Each way to say an exercise, as one key. The longest match wins, so a lookup tries long keys first.
const index = new Map();
let longest = 0;
for (const [name, said] of [...common, ...more.map(([name, , said]) => [name, said]), ...everyday]) {
  for (const s of said) {
    const w = wordsOf(s), key = w.join(" ");
    if (!index.has(key)) index.set(key, name);
    longest = Math.max(longest, w.length);
  }
}
// "legpress" is "leg press".
for (const [key, name] of [...index]) { const one = key.replaceAll(" ", ""); if (one !== key && one.length > 5 && !index.has(one)) index.set(one, name); }
// The same words in another order: "leg curl seated" is "seated leg curl".
const bagOf = (words) => [...words].sort().join(" ");
const bags = new Map();
for (const [key, name] of index) { const b = bagOf(key.split(" ")); if (!bags.has(b)) bags.set(b, name); }
const art = new Map([...more.filter(([, picture]) => picture).map(([name, picture]) => [name, picture]), ...Object.entries(commonArt)]);
/** Every exercise the app knows, the common ones first. */
export const known = [...common, ...more].map(([name]) => name);
export const allArt = [...art.values()];

// Words that change how the exercise looks. A drawing without them would show something else.
const looks = new Set(["machine", "cable", "smith", "barbell", "dumbbell", "kettlebell", "band", "banded", "trx", "ring", "landmine", "plate", "medicine", "ball", "seated", "standing", "kneeling", "lying", "incline", "decline", "assisted", "bodyweight", "bench", "floor", "wall", "box", "overhead", "side", "reverse", "supported"].map(stem));
/** The known exercise inside a name of her own, or null. The longest one wins: "Purple leg press machine" is a leg press. */
export function nearest(name) {
  const mine = new Set(wordsOf(name));
  let hit = null, most = 0;
  for (const [key, value] of index) { const w = key.split(" "); if (w.length > most && w.every((x) => mine.has(x))) { hit = value; most = w.length; } }
  return hit;
}
const artFound = new Map();
/** The picture for an exercise. A name of her own gets the picture of the closest known name inside it, or none:
    "Seated wide grip row" shows the seated row, and never a row with a dumbbell. */
export function artFor(name) {
  if (art.has(name)) return art.get(name);
  if (!artFound.has(name)) {
    const mine = new Set(wordsOf(name));
    let hit = null, most = 0;
    for (const [key, value] of index) {
      const w = key.split(" ");
      if (w.length <= most || value === name || !art.has(value) || !w.every((x) => mine.has(x))) continue;
      if ([...mine].some((x) => looks.has(x) && !w.includes(x))) continue;
      hit = value; most = w.length;
    }
    artFound.set(name, hit ? art.get(hit) : null);
  }
  return artFound.get(name);
}

// ---------------------------------------------------------------- Sets, days and changes

export const newSet = (o = {}) => ({ id: newId(), reps: null, weight: null, minutes: null, fromStart: false, logged: null, ...o });
export const newWorkout = (date = Date.now()) => ({ id: newId(), date, entries: [] });
const newEntry = (name, sets, needsReview) => ({ id: newId(), name, sets, needsReview });

export function setLabel(s) {
  const parts = [];
  const body = s.body && s.weight === null && s.reps !== null;
  if (s.weight !== null) parts.push(`${trim(s.weight)} lb`);
  if (body) parts.push("Body weight");
  if (s.reps !== null) parts.push(s.weight === null && !body ? `${s.reps} reps` : `× ${s.reps}`);
  if (s.minutes !== null) parts.push(s.minutes < 1 ? `${Math.round(s.minutes * 60)} sec` : `${trim(s.minutes)} min`);
  const all = [parts.join(" "), ...dialKeys.filter((k) => isNumber(s[k])).map((k) => `${k} ${trim(s[k])}`)].filter(Boolean).join(" · ");
  return all ? all[0].toUpperCase() + all.slice(1) : "No numbers yet";
}
export function summary(entry) {
  if (!entry.sets.length) return "No numbers yet";
  const labels = entry.sets.map(setLabel);
  if (new Set(labels).size === 1) return labels.length === 1 ? labels[0] : `${labels.length} sets · ${labels[0]}`;
  return labels.join(", ");
}

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
export const fullDay = (date) => dayFormat.format(date);
export const fullDayAndTime = (date) => `${dayFormat.format(date)}, ${timeFormat.format(date)}`;
export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

/** Compares two versions, so the saved page can show what a note did. */
export function diff(old, now, starts = {}, newStarts = {}) {
  const out = [...new Set([...Object.keys(starts), ...Object.keys(newStarts)])].sort()
    .filter((k) => starts[k] !== newStarts[k])
    .map((name) => ({ kind: "start", name, before: starts[name] ?? null, after: newStarts[name] ?? null }));
  for (const e of now.entries) {
    const o = old.entries.find((x) => x.id === e.id);
    if (!o) { out.push({ kind: "added", name: e.name, detail: summary(e) }); continue; }
    if (o.name !== e.name) out.push({ kind: "updated", name: e.name, before: o.name, after: e.name });
    if (summary(o) !== summary(e)) out.push({ kind: "updated", name: e.name, before: summary(o), after: summary(e) });
  }
  for (const o of old.entries) if (!now.entries.some((e) => e.id === o.id)) out.push({ kind: "removed", name: o.name });
  return out;
}

// ---------------------------------------------------------------- Weight, reps, sets and time out of tokens

const notReps = ["set", "sets", "pound", "pounds", "lb", "lbs", "minute", "minutes", "min", "mins", "second", "seconds"];
const kilos = (n) => Math.round(n * 2.20462 * 2) / 2;
const noFacts = (f) => f.count === null && f.reps === null && f.weight === null && f.minutes === null;

// "Curls 10 for 12" is 10 lb, 12 reps. "Curls 10 for 3 sets" is 10 reps.
function lightWeight(t, i) {
  const m = num(t[i + 2]);
  if (t[i + 1] !== "for" || (i > 0 && t[i - 1] === "for") || m === null || m > 50) return false;
  return !has(notReps, t[i + 3] ?? "");
}

function read(t) {
  const out = [], empty = () => ({ count: null, reps: null, weight: null, minutes: null, loose: null });
  let f = empty(), seen = 0, loose = null;
  const flush = () => { if (!noFacts(f)) out.push(f); f = empty(); };
  const put = (key, n) => { if (f[key] !== null) flush(); f[key] = n; };
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "then" && f.reps !== null) flush(); // "for 10, then 210 for 8" is two sets
    const n = num(t[i]);
    if (n === null) continue;
    const prev = t[i - 1] ?? "", next = t[i + 1] ?? "", whole = Math.trunc(n);
    if (has(["level", "seat", "speed", "incline", "number"], prev)) continue;
    if (t.slice(Math.max(0, i - 3), i).some((w) => w === "rest" || w === "rested" || w === "resting")) continue;
    seen += 1;
    switch (next) {
      case "set": case "sets": put("count", whole); break;
      case "rep": case "reps": put("reps", whole); break;
      case "time": case "times": put(f.reps === null ? "reps" : "count", whole); break;
      case "pound": case "pounds": case "lb": case "lbs": put("weight", n); break;
      case "kilo": case "kilos": case "kg": put("weight", kilos(n)); break;
      case "minute": case "minutes": case "min": case "mins": put("minutes", n); break;
      case "hour": case "hours": f.minutes = n * 60; break;
      case "second": case "seconds": case "sec": case "secs": put("minutes", n / 60); break;
      case "x": case "by": {
        const m = num(t[i + 2]);
        if (m === null) { put("reps", whole); break; }
        if (n <= 10) put("count", whole); else put("weight", n);
        const unit = t[i + 3] ?? "", sec = has(["second", "seconds", "sec", "secs"], unit); // "plank 3x30 sec"
        if (sec || has(["minute", "minutes", "min", "mins"], unit)) { if (n > 10) f.weight = null; f.count = whole; put("minutes", sec ? m / 60 : m); i += 3; break; }
        put("reps", Math.trunc(m)); i += 2; break;
      }
      default:
        if (prev === "of") put("reps", whole);
        else if (prev === "at" || prev === "with") put("weight", n);
        else if (!Number.isInteger(n) || lightWeight(t, i)) put("weight", n);
        else if (prev === "for" && !(n > 50 && f.weight === null)) put("reps", whole);
        else {
          loose = n;
          if (n >= 20 && (f.weight === null || f.reps !== null)) put("weight", n); else put("reps", whole);
        }
    }
  }
  flush();
  if (seen === 1 && loose !== null && out.length === 1) out[0].loose = loose;
  return out;
}

// "Push ups 20" is 20 reps: these have no weight, unless she says so.
const bodyOnly = /\b(push|pull|chin|sit|v)[- ]up|\bcrunch|burpee|\bdip\b|jumping jack|mountain climber|leg raise|knee raise|toe touch|flutter kick|bird dog|dead bug|high knee|bodyweight/i, loaded = /weighted|machine|cable|barbell|dumbbell/i;
function countReps(name, t) {
  if (!bodyOnly.test(name) || loaded.test(name)) return t;
  const f = read(t), at = t.findIndex((x) => num(x) !== null);
  if (f.length !== 1 || f[0].loose === null || f[0].weight === null || f[0].count !== null || f[0].reps !== null) return t;
  return [...t.slice(0, at + 1), "reps", ...t.slice(at + 1)];
}

/** Cardio is logged in minutes. */
export const isCardio = (name) => muscles(name)?.main[0] === "Cardio";
const classes = /\b(yoga|pilates|tai chi|barre|stretching|foam rolling)\b/i, holds = /plank(?!.*\b(dip|tap|jack))|wall sit|\bhold\b|\bhang\b|balance|stomach vacuum|handstand(?! push)/i;
/** What she fills in for an exercise that takes time: "minutes" for cardio and classes, "seconds" for holds and stretches. Null for weight and reps. */
export const timeKind = (name) => (isCardio(name) || classes.test(name) ? "minutes" : holds.test(name) || muscles(name)?.main[0] === "Stretch" ? "seconds" : null);

const withLoad = /machine|cable|barbell|dumbbell|kettlebell|smith|weighted|goblet|hack|belt|landmine|medicine|plate|pendulum|zercher|assisted|banded|(front|back|overhead) squat|leg press|seated calf/i;
const noLoad = /\b(push|pull|chin|sit|v|muscle)[- ]?ups?\b|crunch|burpee|\bdips?\b|(leg|knee) raise|mountain climber|toe touch|toes to bar|flutter kick|bird dog|dead bug|bodyweight|inverted row|doorway row|towel row|superman|nordic|walkout|glute-ham|rollout|hollow rock|bear crawl|inchworm|knee tuck|dragon flag|jackknife|windshield|heel (tap|slide)|donkey kick|fire hydrant|clamshell|frog pump|pistol|shrimp|sissy|cossack|skater squat|jump squat|(box|broad) jump|squat thrust|sprawl|crab walk|sit to stand|step-down|bridge march|snow angel|prone|rope climb|wall (walk|slide)|arm circles|leg swings|plank/i;
const either = /squat|lunge|step up|bridge|hip thrust|calf raise|tibialis|glute kickback|back extension|hyperextension|single-leg romanian|russian twist|torso twist|side-lying|hip airplane|seated march|standing hip|trx|stability ball/i;
/** Can she do it with only her body? "usual" if that is how it is done, "maybe" if a weight is as common, or null. */
export const bodyWeight = (name) => (withLoad.test(name) ? null : noLoad.test(name) ? "usual" : either.test(name) ? "maybe" : null);
/** An empty set for this exercise. Body weight is on if she did it like that the last time, or if that is how it is done. */
export function blankSet(log, name) {
  const done = log.workouts.filter((w) => w.entries.some((e) => e.name === name && e.sets.length)).sort((a, b) => b.date - a.date)[0];
  const s = done && last(done.entries.find((e) => e.name === name && e.sets.length).sets);
  return newSet(!timeKind(name) && (s ? s.body || (s.weight === null && bodyWeight(name) === "usual") : bodyWeight(name) === "usual") ? { body: true } : {});
}
// These are cardio that people count: "jumping jacks 20" is 20 reps.
const counted = /high knee|\bjacks?\b|skater hop|lateral shuffle|fast feet|sprint/i;
const timeWords = new Set(["minute", "minutes", "min", "mins", "hour", "hours", "second", "seconds", "sec", "secs"]);
const otherUnits = new Set(["set", "sets", "x", "by", "rep", "reps", "time", "times", "pound", "pounds", "lb", "lbs", "kilo", "kilos", "kg"]);
const noPlace = new Set(["lap", "laps", "round", "rounds", "game", "games", "hole", "holes", "mph", "percent", "level", "incline", "speed"]); // the log has no place for these
/** "Treadmill 20" is 20 minutes, and "treadmill 30 at 3.5" is 30 minutes: the 3.5 is a speed. */
function inMinutes(name, t) {
  if (!isCardio(name) || counted.test(name)) return t;
  const told = t.some((x) => timeWords.has(x)), many = t.filter((x) => num(x) !== null).length > 1, out = [];
  for (let i = 0; i < t.length; i++) {
    const n = num(t[i]), next = t[i + 1] ?? "";
    if (n === null || otherUnits.has(next) || timeWords.has(next)) { out.push(t[i]); continue; }
    if ((noPlace.has(next) && num(t[i + 2]) === null) || (many && (!Number.isInteger(n) || (t[i - 1] === "at" && out.some((x) => num(x) !== null))))) continue;
    out.push(t[i]);
    if (!told && !has(["level", "seat", "speed", "incline", "number"], t[i - 1])) out.push("min");
  }
  return out;
}

const dialKeys = ["incline", "resistance"];
/** What she can set on a cardio machine, next to the minutes. */
export const dials = (name) => (!isCardio(name) ? [] : dialKeys.filter((k) => (k === "incline" ? /treadmill|elliptical/i : /elliptical|(?<!assault )\bbike\b|rowing machine|skierg/i).test(name)));
/** Takes "incline 5", "5 incline" and "resistance 8" out of the words: the other words, and the numbers. */
function readDials(name, t) {
  const can = dials(name), set = {}, gone = new Set();
  const at = t.flatMap((x, i) => { const key = x === "level" ? "resistance" : x; return can.includes(key) ? [[i, key]] : []; });
  const after = (i) => { const k = between.has(t[i + 1]) ? i + 2 : i + 1; return num(t[k]) === null || timeWords.has(t[k + 1]) ? -1 : k; };
  const before = (i) => { const k = t[i - 1] === "percent" ? i - 2 : i - 1; return num(t[k]) === null ? -1 : k; };
  const find = at.length && after(at.at(-1)[0]) >= 0 ? after : before; // the last one tells which side the numbers are on
  for (const [i, key] of at) {
    const k = find(i);
    if (k < 0) continue;
    set[key] = Number(t[k]);
    for (let x = Math.min(i, k); x <= Math.max(i, k); x++) gone.add(x);
    if (t[k + 1] === "percent") gone.add(k + 1);
  }
  return { rest: t.filter((_, i) => !gone.has(i)), set, any: Object.keys(set).length > 0 };
}
/** The sets in the words, with the incline and the resistance on each. */
function machineSets(name, t, inherit, start) {
  const { rest, set, any } = readDials(name, t), sets = readSets(countReps(name, inMinutes(name, rest)), inherit, start);
  return any ? (sets.length ? sets : [newSet()]).map((s) => ({ ...s, ...set })) : sets;
}

function readSets(t, inherit = null, start = null) {
  const facts = read(t), first = facts[0];
  // "3 sets at 150: 10, 10 and 8" is three sets, not five.
  if (first && first.count > 1 && facts.length === first.count && facts.slice(1).every((f) => f.count === null)) first.count = 1;
  const out = [];
  let before = inherit;
  for (const f of facts) {
    const cardio = f.minutes !== null;
    const s = newSet({
      reps: f.reps ?? (cardio ? null : before?.reps ?? null),
      weight: f.weight ?? (cardio ? null : before?.weight ?? null),
      minutes: f.minutes,
    });
    if (!cardio && s.weight === null && before?.body) s.body = true;
    if (!cardio && f.weight === null) {
      if (s.weight === null && start !== null) { s.weight = start; s.fromStart = true; } else s.fromStart = before?.fromStart ?? false;
    }
    for (let k = Math.min(Math.max(f.count ?? 1, 1), 20); k > 0; k--) out.push({ ...s, id: newId() });
    before = s;
  }
  return out;
}

// ---------------------------------------------------------------- One note against one day

const cues = new Set(["actually", "wait", "scratch", "change", "delete", "remove", "correction", "fix", "sorry", "oops", "make"]);
const deletes = new Set(["delete", "remove", "scratch"]);
const breaks = new Set([",", ".", "and", "then", "next"]);
const vocabulary = new Set(`
  let me let's see no gonna going think guess know you oh hey please log add put write
  i i'm i've did do done doing had have was were is it it's the a an my on at for of with to by x then and so okay ok
  set sets rep reps time times pound pounds lb lbs kilo kilos kg minute minutes min mins hour hours second seconds sec secs
  first third fourth fifth last one each all same weight that this them another also after before today finished
  we got up down went now again total rest rested resting between level seat speed incline number yeah well
  some using used start started starter starting beginning usual usually normal regular weights are these those both
  in from not instead but only felt feel really good hard easy heavy light warm warmed cool cooled lifted
  crushed completed complete finish hit tried managed killed nailed smashed ended final extra quick slow big new old her our your
  tonight today's yesterday morning afternoon evening update edit bump bumped increase increased plus`.split(/\s+/).filter(Boolean));
// Words that belong to the name when they come after it.
const after = new Set("wide narrow close neutral underhand overhand reverse grip stance paused pause tempo seated standing kneeling lying incline decline cable smith banded dumbbell barbell kettlebell behind neck single arm leg".split(" "));
const deleting = (t) => t.some((w) => deletes.has(w));
const lastIndex = (list, test, from = list.length - 1) => { for (let i = from; i >= 0; i--) if (test(list[i], i)) return i; return -1; };

function split(t) {
  const out = [{ tokens: [], correction: false }];
  t.forEach((word, i) => {
    const now = last(out);
    if (word === "|") { out.push({ tokens: [], correction: false }); return; }
    // "actually, change that" is one correction, not two.
    if (cues.has(word) && !(now.correction && now.tokens.length <= 3 && !deleting(now.tokens))) out.push({ tokens: [], correction: true });
    else if (now.correction && (word === "also" || (word === "i" && i > 0 && breaks.has(t[i - 1]) && now.tokens.length > 3))) {
      out.push({ tokens: [], correction: false });
    }
    last(out).tokens.push(word);
  });
  return out.filter((c) => c.tokens.length);
}

// The replaced number in "160 not 150", "160 instead of 150" or "from 150 to 160".
function oldValue(t) {
  for (let i = 0; i < t.length - 1; i++) {
    const n = num(t[i + 1]);
    if (n === null) continue;
    if (t[i] === "not") return { value: n, from: i, to: i + 2 };
    if (t[i] === "of" && t[i - 1] === "instead") return { value: n, from: i - 1, to: i + 2 };
    if (t[i] === "from" && t.indexOf("to", i + 2) >= 0) return { value: n, from: i, to: i + 2 };
  }
  return null;
}

const startWords = ["starting", "start", "starter", "beginning", "usual", "normal", "regular"];

// Where "starting weight" is, or "start ... at 200".
function startPhrase(t) {
  for (let i = 0; i < t.length - 1; i++) if (has(startWords, t[i]) && (t[i + 1] === "weight" || t[i + 1] === "weights")) return { from: i, to: i + 2 };
  // "I start leg press at 200" sets a weight. "Starting at 200 for 10" describes a set.
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== "start" && t[i] !== "starting") continue;
    const rest = t.slice(i), at = rest.findIndex((w) => w === "at" || w === "with");
    if (at < 0 || num(rest[at + 1]) === null) continue;
    if (read(rest).every((f) => f.reps === null && f.count === null && f.minutes === null)) return { from: i, to: i + 1 };
  }
  return null;
}

// True for "leg press at my starting weight for 10", which logs a set and saves nothing.
function usesStart(t, p) {
  if (p.to - p.from !== 2 || deleting(t)) return false;
  let i = p.from - 1;
  while (i >= 0 && has(["my", "the", "her", "same"], t[i])) i--;
  if (i >= 0 && has(["at", "with", "used", "use", "using", "did", "from"], t[i])) return true;
  if (!t.some((w) => num(w) !== null)) return true;
  if (num(t[p.to]) === null) return false;
  const f = read(t.slice(p.to))[0];
  return !!f && f.weight === null && (f.count !== null || f.reps !== null) && f.loose === null;
}

// Cuts one note into parts that save starting weights and parts that log sets.
function splitStarts(t) {
  const p = startPhrase(t);
  if (!p || usesStart(t, p)) return [{ tokens: t, saves: false }];
  // Begin at the last break before the phrase, unless that part only names exercises ("leg press 200 is my starting weight").
  let from = 0;
  const b = lastIndex(t, (w) => breaks.has(w) || w === "also", p.from - 1);
  if (b >= 0 && read(t.slice(0, b + 1)).some((f) => f.reps !== null || f.count !== null || f.minutes !== null)) from = b + 1;
  // End where she goes back to what she did today.
  let to = t.length;
  for (let i = p.to + 1; i < t.length; i++) {
    if (t[i] === "today" || t[i] === "also" || (t[i] === "i" && has(["did", "just", "do"], t[i + 1] ?? ""))) { to = i; break; }
  }
  const out = [];
  if (from > 0) out.push({ tokens: t.slice(0, from), saves: false });
  out.push({ tokens: t.slice(from, to), saves: true });
  if (to < t.length) out.push(...splitStarts(t.slice(to)));
  return out;
}

// ---------------------------------------------------------------- Messy speech

const phrase = (s) => s.split(" ");
const phrases = (s) => s.split(",").map(phrase).sort((a, b) => b.length - a.length);
const fillers = phrases("you know what,you know,i think,i guess,i believe,let me see,let me think,let's see,what was it,how many was it,excuse me,or so,or something");
const slips = phrases("no no no,no no,no wait,oh wait,wait no,sorry no,oh no,oh sorry,wait wait,i mean,i meant,or rather,hold on,hang on,my bad,my mistake,whoops,oop");
const restarts = phrases("start over,starting over,me start again,let's start again,i'll start again,start from the top,from the top,forget all that,forget all of that,scratch all that,scratch all of that,forget everything,scratch everything");
const takeBacks = phrases("scratch that,strike that,cancel that,undo that,never mind,nevermind,forget that,forget it");
const joins = new Set(["at", "of", "for", "with", "by", "x"]);
const slipWords = new Set(["wait", "actually", "sorry", "oops", "correction"]);
const soft = new Set([",", ".", "it", "it's", "was", "were", "oh", "i", "did", "the", "that", "that's", "make", "a", "my"]);
const aches = new Set(["sore", "hurt", "hurting", "ache", "aching", "tight", "tired", "killing", "burning", "stiff"]);
// "My lower back was sore" is a remark, not an exercise.
function remark(t, i) { while (has(["was", "is", "are", "were", "feel", "feels", "felt", "got", "get", "a", "bit", "little", "so", "really", "very", "still", "kind", "of"], t[i])) i++; return aches.has(stem(t[i] ?? "")); }
const starting = (t, i, list) => list.find((p) => p.every((x, k) => t[i + k] === x))?.length ?? 0;
const unitOf = (x) => (has(["rep", "reps", "time", "times"], x) ? "reps" : has(["set", "sets"], x) ? "count" : has(["pound", "pounds", "lb", "lbs", "kilo", "kilos", "kg"], x) ? "weight" : has(["minute", "minutes", "min", "mins"], x) ? "minutes" : null);

// Turns the many ways to say "no, wrong" into one word, and drops words that say nothing.
function plain(t) {
  const out = [];
  for (let i = 0; i < t.length;) {
    let n = starting(t, i, fillers);
    if (n) { i += n; continue; }
    n = starting(t, i, slips);
    if (n) { out.push("wait"); i += n; continue; }
    out.push(t[i]); i += 1;
  }
  return out;
}

// "Leg press leg press" and "3 sets of 3 sets of 12" are one thing said twice. "10, 10, 10" is three sets, so it stays.
function once(t) {
  const out = [...t];
  for (let i = 0; i < out.length; i++) for (let n = Math.min(14, Math.floor((out.length - i) / 2)); n > 0; n--) {
    const a = out.slice(i, i + n), gap = has([",", "."], out[i + n]) ? 1 : 0, b = out.slice(i + n + gap, i + 2 * n + gap);
    if (b.length < n || a.some((x, k) => x !== b[k]) || (n === 1 && has([",", "."], a[0]))) continue;
    const numbers = a.some((x) => num(x) !== null);
    if (numbers && !a.includes("sets") && !joins.has(last(a)) && !(n === 1 && out[i + 2 + gap] === "sets")) continue;
    out.splice(i, n + gap); n = Math.min(14, Math.floor((out.length - i) / 2)) + 1;
  }
  // "3 sets of 4 sets of 12": the second count is the one she means.
  for (let i = 0; i + 4 < out.length; i++) if (num(out[i]) !== null && out[i + 1] === "sets" && out[i + 2] === "of" && num(out[i + 3]) !== null && out[i + 4] === "sets") { out.splice(i, 3); i--; }
  return out;
}

// Works out what she meant when she stops, repeats or takes something back in the middle of a note.
function repair(input, mentions) {
  let t = once(plain(input));
  const facts = (x) => read(x).length > 0;
  // "The inner thigh one" and "the one where I push": here "one" is not a number.
  const ends = new Set(mentions(t, false).map((m) => m.to));
  t = t.filter((x, i) => x !== "1" || !(ends.has(i) || has(["the", "that", "this"], t[i - 1])) || (num(t[i + 1]) !== null && !["set", "sets"].includes(t[i + 2])) || unitOf(t[i + 1]) !== null || joins.has(t[i + 1]) || has(["minute", "hour"], t[i + 1]));
  // "Let me start over": all before it goes.
  for (let i = t.length - 1; i >= 0; i--) { const n = starting(t, i, restarts); if (n) { t = t.slice(i + n); break; } }

  // "No, 25 minutes" and "no, the chest press was 45". "No weight" and "no rest" stay as they are.
  t = t.map((x, i) => {
    if (x !== "no" || has(["with", "was", "had", "have", "there", "did", "do"], t[i - 1])) return x;
    let j = i + 1;
    while (soft.has(t[j]) || slipWords.has(t[j])) j++;
    return num(t[j]) !== null || mentions(t.slice(j), false)[0]?.from === 0 ? "wait" : x;
  });

  // "Scratch that" takes back the last thing in this note.
  for (let i = 0; i < t.length; i++) {
    const n = starting(t, i, takeBacks);
    if (!n || has(["set", "one", "last", "first", "second", "third"], t[i + n])) continue;
    const before = t.slice(0, i), rest = t.slice(i + n), end = rest.findIndex((x, k) => starting(rest, k, takeBacks) > 0 || cues.has(x));
    const next = end < 0 ? rest : rest.slice(0, end), names = mentions(next, true), had = mentions(before, true);
    if (!facts(before) && !had.length) {
      if (has(["never", "nevermind", "forget", "undo", "cancel"], t[i])) {
        // "Never mind the leg press" removes it.
        if (names.length && !facts(next)) { t.splice(i, n, "delete"); continue; }
        t.splice(i, n); i--; continue;
      }
      t.splice(i, n, "scratch", "that", ...(names.length && facts(next) ? ["|"] : [])); i += 2; continue;
    }
    if (names.length && !facts(next) && end < 0 && had.some((m) => m.name === names[0].name)) { t.splice(i, n, "delete"); continue; }
    let from = 0;
    if (had.length) {
      const m = last(had), prior = had[had.length - 2]?.to ?? 0;
      const lead = lastIndex(t, (x) => !has(["the", "a", "my"], x), m.from - 1);
      from = m.from;
      if (!facts(before.slice(m.to)) && has(["on", "of", "doing"], t[lead] ?? "")) {
        const own = lastIndex(before, (x) => x === "and" || x === "then" || x === "." || x === ",", m.from - 1);
        from = Math.max(prior, own >= prior ? own + 1 : prior);
      }
      if (!names.length && facts(next)) from = m.to; // "leg press 200 for 10, scratch that, 210 for 10"
    }
    t.splice(from, i + n - from); i = from - 1;
  }

  // One slip inside a sentence: "for 12, no, 10" and "bicep curl, no, tricep pushdown".
  for (let i = 1; i < t.length; i++) {
    if (!slipWords.has(t[i])) continue;
    let a = i - 1, b = i;
    while (has([",", ".", "oh", "and"], t[a])) a--;
    while (b < t.length && (soft.has(t[b]) || slipWords.has(t[b]))) b++;
    const unit = unitOf(t[a]), at = unit ? a - 1 : a, x = num(t[at]), y = num(t[b]);
    const had = mentions(t.slice(0, i), true);
    if (x !== null && y !== null && !t.slice(b).some((w, k) => k < 4 && (w === "not" || w === "instead"))) {
      const prev = t[at - 1] ?? "", role = unit ?? (has(["of", "for"], prev) ? "reps" : has(["at", "with"], prev) ? "weight" : null);
      const after = t[b + 1] ?? "", other = unitOf(after);
      const weighed = read(t.slice(last(had)?.to ?? 0, i)).some((f) => f.weight !== null);
      const full = joins.has(after) && !(has(["at", "with"], after) && role !== "weight" && !weighed) && !(after === "of" && role === "count");
      const near = Math.abs(Math.log(y / x)) < Math.log(had.length ? 1.6 : 4);
      if (near && !full && (other === null || other === role)) { t.splice(at, b - at, ...[]); if (unit && !other) t.splice(at + 1, 0, unit === "count" ? "sets" : t[a] && unit === "weight" ? "pounds" : unit); i = at; }
      continue;
    }
    const names = mentions(t.slice(b), false), was = last(had);
    if (!was || names[0]?.from !== 0) continue;
    const stop = t.slice(b + names[0].to).findIndex((w) => cues.has(w));
    const said = t.slice(was.to, a + 1), then = t.slice(b + names[0].to, Math.min(b + (names[1]?.from ?? t.length), stop < 0 ? t.length : b + names[0].to + stop));
    const same = JSON.stringify(read(said)) === JSON.stringify(read(then));
    if (t.slice(b).includes("not") || was.name === names[0].name) continue;
    if (!facts(said) && facts(then)) { t.splice(was.from, b - was.from); i = was.from; } // she named the wrong one first
    else if (facts(said) && (!facts(then) || same)) { t.splice(b + names[0].to, same ? then.length : 0); const name = t.splice(b, names[0].to); t.splice(i, b - i); t.splice(was.from, was.to - was.from, ...name); i = was.from; }
  }
  return t;
}

// How far apart two names sound. Letters that sound alike cost half.
/** The letters in the circle of an exercise that has no drawing: "Zercher carry" is ZC. */
export function initials(name) {
  const all = name.match(/[\p{L}\p{N}]+/gu) ?? [], main = all.filter((w) => !/^(the|a|an|and|of|on|to|with|for|my)$/i.test(w)), w = main.length ? main : all;
  return w.slice(0, 2).map((x) => [...x][0].toUpperCase()).join("") || "?";
}

const alike = ["aeiouy", "bp", "dt", "gkcq", "fv", "szc", "mn", "lr"];
function sound(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i), above = null;
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1], y = b[j - 1], swap = x === y ? 0 : alike.some((g) => g.includes(x) && g.includes(y)) ? 0.5 : 1;
      let cost = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + swap);
      if (above && x !== y && x === b[j - 2] && a[i - 2] === y) cost = Math.min(cost, above[j - 2] + 1); // "crul"
      next.push(cost);
    }
    above = row;
    row = next;
  }
  return last(row) / Math.max(a.length, b.length);
}
/** The known exercise that sounds most like these words: "lay press" is leg press. The app asks before it uses one.
    `clear` is true if it is close and nothing else is as close. `sure` is one wrong letter: then it does not ask. */
function soundsLike(words, custom, most = 0.22) {
  const keys = [...new Set([words.map(stem).join(" "), words.join(" ")])], tail = " machine";
  if (keys[0].length < 6 || words.length > 4) return null;
  let best = 1, name = null, next = 1;
  for (const table of [custom, index]) for (const [k, n] of table) {
    if (k.length < 6) continue;
    let d = 1;
    for (const key of keys) {
      if (Math.abs(k.length - key.length) > 2) continue;
      // "Blue machine" and "bum machine" share only a word that says nothing.
      const cut = k.endsWith(tail) && key.endsWith(tail) ? tail.length : 0;
      d = Math.min(d, sound(key.slice(0, key.length - cut), k.slice(0, k.length - cut)));
    }
    if (d < best) { if (n !== name) next = best; best = d; name = n; } else if (n !== name && d < next) next = d;
  }
  return best <= most ? { name, clear: best <= 0.2 && next - best >= 0.05, sure: best <= 0.13 && next - best >= 0.05 } : null;
}

const capital = (s) => s[0].toUpperCase() + s.slice(1), unnamed = "Unnamed exercise";

/** Applies one spoken or typed note to a day: adds sets, fixes numbers, renames or removes. Runs offline.
    `doubts` lists names it had to guess, as { heard, name }. `answers` maps heard words to the name she chose. */
export function interpret(text, old, starts = {}, customNames = [], answers = {}) {
  const w = structuredClone(old), now = { ...starts };
  const custom = new Map();
  let customLongest = 0, focus = last(old.entries)?.id ?? null;
  const know = (names) => {
    for (const name of names) {
      const words = long(oneSide(name.toLowerCase()).split(/[^\p{L}\p{N}']+/u).filter(Boolean)).map(stem), key = words.join(" ");
      if (key && !custom.has(key)) custom.set(key, name);
      customLongest = Math.max(customLongest, words.length);
    }
  };
  know(customNames); know(Object.keys(starts));
  const doubts = [];
  const doubt = (m) => { if (m.guess && !doubts.some((d) => d.heard === m.heard)) doubts.push({ heard: m.heard, name: m.guess }); };

  // Her own way to write a name: "TRX row" and not "Trx row".
  const shout = !/\p{Ll}/u.test(text);
  const own = (heard) => {
    const at = shout ? null : text.replaceAll("’", "'").match(new RegExp(`(?<![a-z'])${heard.split(" ").join("[^a-z0-9.,;!?\\n]+")}(?![a-z'])`, "i"));
    return capital(at ? at[0].replace(/\s+/g, " ") : heard);
  };

  function mentions(t, allowUnknown) {
    const s = t.map(stem), out = [];
    for (let i = 0; i < s.length;) {
      let hit = null, n = Math.min(Math.max(longest, customLongest), s.length - i);
      for (; n > 0; n--) {
        const key = s.slice(i, i + n).join(" ");
        hit = custom.get(key) ?? index.get(key) ?? null;
        if (hit) break;
      }
      if (hit) { if (!remark(t, i + n)) out.push({ from: i, to: i + n, name: hit, known: true }); i += n; } else i += 1;
    }
    if (!allowUnknown) return out;
    // "Zercher squat": a word we do not know, right before a name we know, is a part of the name.
    const free = (x) => (x === "incline" || !vocabulary.has(x)) && !breaks.has(x) && !cues.has(x) && /^[a-z]/.test(x);
    out.forEach((m, k) => {
      const floor = out[k - 1]?.to ?? 0, roof = out[k + 1]?.from ?? t.length;
      let a = m.from, b = m.to;
      const setting = (x) => x === "incline" && dials(m.name).includes(x); // "treadmill incline 5"
      while (a > floor && m.from - a < 4 && free(t[a - 1])) a--;
      if (a === floor && k > 0) a = m.from; // this word belongs to the name before it
      while (b < roof && b - m.to < 4 && after.has(t[b]) && !setting(t[b])) b++; // "seated row wide grip"
      let more = b; // "Zumba gold 30": words we do not know, up to the number or the end
      while (more < roof && more - m.to < 4 && !setting(t[more]) && (free(t[more]) || after.has(t[more]))) more++;
      if (more === t.length || setting(t[more]) || breaks.has(t[more]) || num(t[more]) !== null) b = more;
      if (a === m.from && b === m.to) return;
      const words = t.slice(a, b), heard = words.join(" ");
      const near = (a < m.from && t[a].length > 4) || (b > m.to && t[b - 1].length > 3) ? soundsLike(words, custom, 0.12) : null;
      Object.assign(m, { from: a, to: b, name: custom.get(words.map(stem).join(" ")) ?? bags.get(bagOf(words.map(stem))) ?? (near?.clear ? near.name : own(heard)) });
    });
    // A clause with unfamiliar words before a number is an exercise we do not know yet.
    let start = 0;
    for (let end = 0; end <= t.length; end++) {
      if (end < t.length && !breaks.has(t[end])) continue;
      const from = start, to = end;
      start = end + 1;
      if (from === to || out.some((m) => m.from < to && from < m.to)) continue;
      let number = from;
      while (number < to && num(t[number]) === null) number++;
      if (number === to) continue;
      let a = -1, b = -1;
      for (let i = from; i < number; i++) if (!vocabulary.has(t[i])) { if (a < 0) a = i; b = i; }
      if (a < 0) continue;
      const heard = t.slice(a, b + 1).join(" "), at = { from: a, to: b + 1 };
      if (Object.hasOwn(answers, heard)) { out.push({ ...at, name: answers[heard], known: true }); continue; }
      const bag = bags.get(bagOf(t.slice(a, b + 1).map(stem)));
      if (bag) { out.push({ ...at, name: bag, known: true }); continue; }
      const near = soundsLike(t.slice(a, b + 1), custom);
      out.push({ ...at, name: near?.clear ? near.name : own(heard), known: !!near?.clear, heard, guess: near?.sure ? undefined : near?.name });
    }
    return out.sort((x, y) => x.from - y.from);
  }

  // Decides which numbers belong to which exercise, for "leg press 200 for 10" and for "3 sets of 10 on leg press".
  function bodies(t, ms) {
    const out = ms.map(() => []);
    out[0] = t.slice(0, ms[0].from);
    ms.forEach((m, k) => {
      let gap = t.slice(m.to, ms[k + 1]?.from ?? t.length);
      if (k + 1 < ms.length) {
        // "Leg press 3 sets of 12, same on the leg curl": "same" starts the next exercise.
        const same = gap.lastIndexOf("same");
        if (same > 0 && !gap.slice(same).some((x) => num(x) !== null) && readSets([...out[k], ...gap.slice(0, same)]).length) { out[k + 1] = gap.slice(same); gap = gap.slice(0, same); }
        const cut = lastIndex(gap, (x) => breaks.has(x)) + 1, tail = gap.slice(cut), head = gap.slice(0, cut);
        const lead = tail[lastIndex(tail, (x) => !has(["the", "a", "my", "machine"], x))] ?? "";
        if (tail.some((x) => num(x) !== null)) {
          const nextBare = () => !readSets(t.slice(ms[k + 1].to, ms[k + 2]?.from ?? t.length)).some((s) => s.reps !== null || s.minutes !== null);
          if (has(["on", "of", "doing"], lead) || (cut > 0 && readSets([...out[k], ...head]).length > 0 && nextBare())) { out[k + 1] = tail; gap = head; }
        }
      }
      out[k] = [...out[k], ",", ...gap];
    });
    return ms.map((m, k) => [m, out[k]]);
  }

  const before = new Set(old.entries.flatMap((e) => e.sets).map((s) => s.id));
  let group = []; // the sets from the last thing she said

  function append(t, i) {
    const e = w.entries[i], d = readDials(e.name, t);
    // "Treadmill 30 minutes. Incline 5." is one set.
    if (d.any && e.sets.length && !readSets(inMinutes(e.name, d.rest)).length) { for (const s of group.some((x) => e.sets.includes(x)) ? group : [last(e.sets)]) Object.assign(s, d.set); return; }
    const sets = machineSets(e.name, t, last(e.sets) ?? null);
    if (sets.length) group = sets;
    e.sets.push(...sets);
    if (sets.length && e.name !== "Unnamed exercise") e.needsReview = false;
  }

  function correct(input, i) {
    const t = [...input], e = w.entries[i], removing = deleting(t), old = oldValue(t);
    if (old) {
      const more = has(["pounds", "pound", "lbs", "lb", "reps", "rep"], t[old.to]) ? 1 : 0;
      t.splice(old.from, old.to + more - old.from, ",");
    }
    // Which set: "the second set", "the last one", "set 2".
    let target = null;
    const ordinals = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, last: e.sets.length - 1 };
    for (let k = 0; k < t.length - 1; k++) {
      const o = pick(ordinals, t[k]);
      if (o !== null && (t[k + 1] === "set" || t[k + 1] === "one")) target = o;
      else if (t[k] === "set" && /^\d+$/.test(t[k + 1])) target = Number(t[k + 1]) - 1;
      else continue;
      t.splice(k, 2, ","); break;
    }
    if (target !== null && !e.sets[target]) { e.needsReview = true; return; }

    const d = readDials(e.name, t);
    t.splice(0, t.length, ...inMinutes(e.name, d.rest));
    if (d.any && !removing && e.sets.length) for (const key of Object.keys(d.set)) {
      const same = new Set(e.sets.map((s) => s[key])).size === 1;
      for (const s of target !== null ? [e.sets[target]] : same ? e.sets : [last(e.sets)]) s[key] = d.set[key];
    }
    const facts = read(t);
    if (removing && !facts.length) { if (target !== null) e.sets.splice(target, 1); else w.entries.splice(i, 1); return; }
    const f = facts[0];
    if (!f) return;
    // A slip in this note fixes this note. Sets from an earlier note stay.
    const fresh = target === null ? e.sets.filter((s) => !before.has(s.id)) : [], kept = fresh.length ? e.sets.filter((s) => before.has(s.id)) : [];
    if (facts.length > 1 || !e.sets.length) { e.sets = [...kept, ...readSets(t, last(e.sets) ?? null)]; e.needsReview = false; return; }
    const sets = fresh.length ? fresh : e.sets;
    // A number with no unit: match the replaced value, else the closer of weight and reps.
    if (f.loose !== null) {
      const n = f.loose, ref = sets[target ?? sets.length - 1];
      f.reps = null; f.weight = null;
      const gap = (v) => (v > 0 ? Math.abs(Math.log(n / v)) : Infinity);
      const asReps = old ? sets.some((s) => s.reps === old.value) && !sets.some((s) => s.weight === old.value) : gap(ref.reps) < gap(ref.weight);
      if (asReps) f.reps = Math.trunc(n); else f.weight = n;
    }
    if (f.count !== null && target === null) {
      while (sets.length > Math.max(f.count, 1)) sets.pop();
      while (sets.length < f.count) sets.push({ ...last(sets), id: newId() });
      if (fresh.length) e.sets = [...kept, ...sets];
    }
    const hits = (key) => {
      if (target !== null) return [sets[target]];
      const m = old ? sets.filter((s) => s[key] === old.value) : [];
      if (m.length) return m;
      // Same value everywhere: fix every set. Mixed values: fix only the last one.
      return new Set(sets.map((s) => s[key])).size === 1 ? sets : group.length && group.every((s) => sets.includes(s)) ? group : [last(sets)];
    };
    if (f.weight !== null) for (const s of hits("weight")) { s.weight = f.weight; s.fromStart = false; delete s.body; }
    if (f.reps !== null) for (const s of hits("reps")) s.reps = f.reps;
    if (f.minutes !== null) for (const s of hits("minutes")) { if (s.minutes === null && isCardio(e.name)) s.reps = s.weight = null; s.minutes = f.minutes; }
  }

  function run(chunk) {
    const t = [...chunk.tokens], p = startPhrase(t);
    // "At my starting weight" adds no number of its own; the saved weight fills the gap.
    if (p && p.to - p.from === 2) t.splice(p.from, 2, "same", "weight");
    let ms = mentions(t, !chunk.correction), changed = false;
    // "20 push ups": a bare number right before the name is a rep count.
    if (!chunk.correction) for (let k = ms.length - 1; k >= 0; k--) {
      const at = ms[k].from - 1;
      if (at < 0 || num(t[at]) === null || !(at === 0 || breaks.has(t[at - 1]) || has(["did", "do", "of"], t[at - 1]))) continue;
      if (read(t.slice(ms[k].to, ms[k + 1]?.from ?? t.length)).every((f) => f.reps === null)) { t.splice(at + 1, 0, isCardio(ms[k].name) && !counted.test(ms[k].name) ? "min" : "reps", "of"); changed = true; }
    }
    if (changed) ms = mentions(t, true);

    // "It was leg curl, not leg extension" renames.
    if (ms.length === 2) {
      const n = lastIndex(t, (x, i) => x === "not" || (x === "of" && t[i - 1] === "instead"));
      const i = lastIndex(w.entries, (e) => e.name === ms[1].name);
      if (n >= 0 && n < ms[1].from && n >= ms[0].to && ms[1].from - n <= 2 && i >= 0) {
        ms.forEach(doubt);
        w.entries[i].name = ms[0].name; w.entries[i].needsReview = false; focus = w.entries[i].id; return;
      }
    }
    if (!ms.length) {
      const i = w.entries.findIndex((e) => e.id === focus);
      if (i >= 0) { if (chunk.correction || oldValue(t)) correct(t, i); else append(t, i); return; }
      const sets = readSets(t);
      if (sets.length) { w.entries.push(newEntry(unnamed, sets, true)); focus = last(w.entries).id; }
      return;
    }
    for (const [m, body] of bodies(t, ms)) {
      const i = lastIndex(w.entries, (e) => e.name === m.name);
      if (i >= 0 || !deleting(t) || w.entries.some((e) => e.name === m.guess)) doubt(m);
      if (i >= 0) {
        focus = w.entries[i].id;
        if (chunk.correction || oldValue(body)) correct(deletes.has(t[0]) || has(t, "delete") || has(t, "remove") ? ["delete", ...body] : body, i);
        else append(body, i);
      } else if (!deleting(t)) {
        const o = oldValue(body), said = o ? [...body.slice(0, o.from), ",", ...body.slice(o.to)] : body; // "100, not 90"
        // "Same weight, chest press 3 sets of 10": the weight she just used.
        const shared = !p && body.some((x, i) => x === "same" && body[i + 1] === "weight") ? last(w.entries.find((e) => e.id === focus)?.sets ?? [])?.weight ?? null : null;
        let sets = machineSets(m.name, said, null, shared ?? now[m.name] ?? null);
        if (shared !== null) for (const s of sets) if (s.fromStart) s.fromStart = false;
        // "And the outer thigh the same": the sets of the exercise before it.
        if (!sets.length && !p && has(body, "same")) sets = (w.entries.find((e) => e.id === focus)?.sets ?? []).map((s) => ({ ...s, id: newId() }));
        group = sets;
        w.entries.push(newEntry(m.name, sets, !sets.length));
        focus = last(w.entries).id;
      }
    }
  }

  function saveStarts(input) {
    const t = [...input], removing = deleting(t), old = oldValue(t);
    if (old) t.splice(old.from, old.to - old.from, ",");
    const ms = mentions(t, true);
    ms.forEach(doubt);
    // First number that is a weight. Reps and set counts do not count.
    const weight = (from, to) => {
      for (let i = from; i < to; i++) {
        const n = num(t[i]), next = t[i + 1] ?? "";
        if (n === null || has(["rep", "reps", "set", "sets", "minute", "minutes"], next)) continue;
        return has(["kilo", "kilos", "kg"], next) ? kilos(n) : n;
      }
      return null;
    };
    let found = [];
    if (!ms.length) {
      // "My starting weight for this is 200": the exercise she just did.
      // "for these": every exercise today that still has no weight.
      let names = w.entries.filter((e) => e.id === focus).map((e) => e.name);
      if (has(t, "these") || has(t, "those")) {
        const open = w.entries.filter((e) => e.sets.some((s) => s.weight === null && s.minutes === null)).map((e) => e.name);
        if (open.length) names = open;
      }
      if (removing) { for (const n of names) delete now[n]; return; }
      const v = weight(0, t.length);
      if (v !== null) found = names.map((n) => [n, v]);
    } else {
      if (removing) { for (const m of ms) delete now[m.name]; return; }
      // "200 for leg press, 90 for leg curl" puts numbers first. "Leg press 200, leg curl 90" puts them after.
      // A number on both ends means one name was missed, or she mixed the two. Then only "200 for" reads forward.
      const first = ms[0].from, lead = weight(0, first), tail = weight(last(ms).to, t.length);
      const join = (x) => x === "for" || x === "on";
      const word = lastIndex(t, (x) => !has(["the", "my", "a"], x), first - 1), at = lastIndex(t, join, first - 1);
      const forward = word >= 0 && join(t[word]) && at >= 0 && weight(Math.max(0, at - 2), at) !== null;
      const values = ms.map((m, k) => {
        const before = weight(k === 0 ? 0 : ms[k - 1].to, m.from), after = weight(m.to, ms[k + 1]?.from ?? t.length);
        if (lead !== null && tail === null) return before;
        return k === 0 && lead !== null && forward ? before : after;
      });
      // "Leg curl and leg extension are both 90" shares the number.
      for (let k = values.length - 2; k >= 0; k--) values[k] ??= values[k + 1];
      found = ms.map((m, k) => [m.name, values[k]]).filter(([, v]) => v !== null);
    }
    for (const [name, v] of found) {
      if (!(v > 0)) continue;
      now[name] = v;
      for (const e of w.entries) if (e.name === name) for (const s of e.sets) {
        if (s.minutes === null && (s.weight === null || s.fromStart)) { s.weight = v; s.fromStart = true; }
      }
    }
  }

  for (const part of splitStarts(repair(tokens(text), mentions))) {
    if (part.saves) { saveStarts(part.tokens); know(Object.keys(now)); } else for (const chunk of split(part.tokens)) run(chunk);
  }
  return { workout: w, starts: now, changes: diff(old, w, starts, now), doubts };
}

// ---------------------------------------------------------------- The log

export const newLog = () => ({ version: 1, workouts: [], starts: {} });
export const workoutOn = (log, date) => log.workouts.find((w) => sameDay(w.date, date)) ?? newWorkout(date);
export function putWorkout(log, w) {
  const workouts = log.workouts.filter((x) => x.id !== w.id);
  if (w.entries.length) workouts.push(w);
  return { ...log, workouts: workouts.sort((a, b) => b.date - a.date) };
}

/** Runs one note against today. No changes means nothing was understood. The old log is left as it was. */
/** `names` are names of her own that are not in the log yet. */
export function note(log, text, date = Date.now(), answers = {}, names = []) {
  const before = workoutOn(log, date), had = new Set(before.entries.flatMap((e) => e.sets).map((s) => s.id));
  const r = interpret(text, before, log.starts, [...knownNames(log), ...names], answers);
  for (const e of r.workout.entries) for (const s of e.sets) if (!had.has(s.id)) s.logged = date;
  return { log: { ...putWorkout(log, r.workout), starts: r.starts }, changes: r.changes, doubts: r.doubts };
}
const knownNames = (log) => [...new Set(log.workouts.flatMap((w) => w.entries).filter((e) => !e.needsReview).map((e) => e.name))].sort();

/** What she says after "It's something else". A name with numbers is a whole new note: { whole: true }.
    A name alone is { name }, with `guess` if it only sounds like a known one. Null if there is no name. */
export function otherName(log, text) {
  const names = knownNames(log), read = (t) => interpret(t, newWorkout(0), {}, names);
  const full = read(text), first = full.workout.entries[0];
  if (Object.keys(full.starts).length || (first?.sets.length && first.name !== unnamed)) return { whole: true };
  if (first?.sets.length) return null;
  const r = read(`${text.replace(/[\s.,!?]+$/, "")} 10 reps`), name = r.workout.entries[0]?.name;
  if (!name || name === unnamed) return null;
  return r.doubts.length ? { name: capital(r.doubts[0].heard), guess: r.doubts[0].name } : { name };
}

/** Adds an exercise with no sets yet. */
export function addName(log, name, date = Date.now()) {
  const before = workoutOn(log, date), after = { ...before, entries: [...before.entries, newEntry(name, [], false)] };
  return { log: putWorkout(log, after), changes: diff(before, after) };
}

/** Adds sets that she filled in by hand, to the exercise of that day if it is there. */
export function addSets(log, name, sets, date = Date.now()) {
  const before = workoutOn(log, date), fresh = sets.map((s) => ({ ...s, id: newId(), logged: date })), at = lastIndex(before.entries, (e) => e.name === name);
  const entries = at < 0 ? [...before.entries, newEntry(name, fresh, false)] : before.entries.map((e, i) => (i === at ? { ...e, sets: [...e.sets, ...fresh], needsReview: false } : e));
  const after = { ...before, entries };
  return { log: putWorkout(log, after), changes: diff(before, after) };
}

/** The part of the text she types now: from the last comma, full stop, line, "and" or "then". A comma between numbers does not count. */
export function clause(text) {
  let at = 0;
  for (const m of text.matchAll(/[\n;]|[.,](?!\s*\d)|\b(?:and|then)\b/gi)) at = m.index + m[0].length;
  while (text[at] === " ") at++;
  return at;
}
// The lists, split into words once: suggestions look at all of them for each letter she types.
const knownWords = new Map(known.map((name) => [name, wordsOf(name)])), saidAs = [...index].map(([key, name]) => [key.split(" "), name]);
/** Names that fit what she types, best first. Nothing typed gives the ones she did last. Null after a number: then the name is done. */
export function suggest(log, text, most = 6) {
  const now = text.slice(clause(text));
  if (/\d/.test(now)) return null;
  const mine = [...new Set(log.workouts.flatMap((w) => w.entries.map((e) => e.name)))], all = [...new Set([...mine, ...known])];
  const q = wordsOf(now).filter((w) => !vocabulary.has(w));
  if (!q.length) return (mine.length ? mine : ["Leg press", "Chest press", "Lat pulldown", "Seated row", "Leg curl", "Treadmill"]).slice(0, most);
  const best = new Map(), put = (name, score) => { if (score < (best.get(name) ?? 1e9)) best.set(name, score); };
  const fit = (w, name, extra) => {
    if (!q.every((x) => w.some((y) => y.startsWith(x)))) return;
    put(name, extra + (w[0].startsWith(q[0]) ? 0 : 20) + Math.min(w.length - q.length, 9));
  };
  for (const name of all) fit(knownWords.get(name) ?? wordsOf(name), name, mine.includes(name) ? 0 : 1);
  for (const [w, name] of saidAs) fit(w, name, mine.includes(name) ? 10 : 11);
  if (!best.size) { const near = soundsLike(now.toLowerCase().match(/[a-z']+/g) ?? [], new Map()); if (near) put(near.name, 0); }
  const order = new Map(all.map((n, i) => [n, i]));
  return [...best].sort((a, b) => a[1] - b[1] || order.get(a[0]) - order.get(b[0])).slice(0, most).map(([n]) => n);
}

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
const maybe = (v) => (v === null || v === undefined ? null : isNumber(v) ? v : undefined);
/** Reads a saved log. Throws when the text is not a log, so the caller can keep it safe. */
export function parseLog(text) {
  const raw = JSON.parse(text), bad = () => { throw new Error("This is not a Back(log) file"); };
  if (!raw || !Array.isArray(raw.workouts) || typeof raw.starts !== "object" || !raw.starts) bad();
  for (const w of raw.workouts) {
    if (!isNumber(w?.date) || !w.id || !Array.isArray(w.entries)) bad();
    for (const e of w.entries) {
      if (!e?.id || typeof e.name !== "string" || !Array.isArray(e.sets)) bad();
      e.needsReview = !!e.needsReview;
      for (const s of e.sets) {
        if (!s?.id) bad();
        for (const k of ["reps", "weight", "minutes", "logged"]) if ((s[k] = maybe(s[k])) === undefined) bad();
        s.fromStart = !!s.fromStart;
        if (s.body !== true) delete s.body;
        for (const k of dialKeys) if (!isNumber(s[k])) delete s[k];
      }
    }
  }
  for (const v of Object.values(raw.starts)) if (!isNumber(v)) bad();
  return { version: 1, workouts: raw.workouts, starts: raw.starts };
}

// ---------------------------------------------------------------- The lines with a joke in them

const legs = new Set(["Leg extension", "Leg curl", "Leg press", "Calf raise", "Hip abduction", "Hip adduction", "Squat", "Lunge",
  "Romanian deadlift", "Hip thrust", "Glute bridge", "Glute kickback", "Step up"]);
const back = new Set(["Lat pulldown", "Seated row", "Row", "Pull up", "Back extension", "Deadlift"]);

export const lines = {
  gone: [
    "Gone. We never speak of it.",
    "Deleted. Never happened.",
  ],
  noted: [
    "Noted. One less thing to remember.",
    "Saved. You can forget it now.",
  ],
  fixed: [
    "Fixed. Nobody saw.",
    "Fixed. I saw nothing.",
  ],
  up: [
    "Show-off.",
    "KEEP IT UP VACHON",
    "Vachon does it again.",
  ],
  over: [
    "More than ten. Who is this?",
    "Past ten! KEEP IT UP VACHON",
  ],
  tens: [
    "You know you don't have to do 10 of everything.",
    "Ten again. Eleven is free, you know.",
    "Another ten. Nine and eleven feel left out.",
    "Did ten tell you to stop, or was that you?",
  ],
  notBack: [
    "Not a back workout. It only looks like one.",
    "This does not count as back day. I checked.",
    "That was near your back. Not the same thing.",
    "Back? What back? I saw nothing.",
  ],
  leg: [
    "Legs! They thought you forgot them.",
    "Leg day. Stairs will be funny tomorrow.",
    "Your legs called. They want a word.",
  ],
  cheers: [
    "KEEP IT UP VACHON",
    "That's it, Vachon. Keep going.",
    "Look at you go, Vachon.",
    "VACHON. UNSTOPPABLE.",
    "Stay hard, motherfucker.",
    "I'll remember it for you.",
  ],
  quotes: [
    "“Stay hard.” David Goggins",
    "“Who’s gonna carry the boats?” David Goggins",
    "“Don’t stop when you’re tired, stop when you’re done.” David Goggins",
    "“Mental toughness is a lifestyle.” David Goggins",
    "“Get out there and get after it.” David Goggins",
    "“Denial is the ultimate comfort zone.” David Goggins",
    "“You can never do too many back exercises.” AM Goggins",
  ],
  tails: [
    "Even if it was back.",
    "Ten reps of something, I assume.",
    "Your legs called.",
    "The boats will not carry themselves.",
    "Anything but back, right?",
  ],
};

const looksBack = /\b(rows?|pull ?downs?|pull ups?|chin ups?|deadlifts?|lats?|back|reverse fly)\b/i;
const seemsBack = (name) => back.has(name) || (!legs.has(name) && looksBack.test(name));
const ten = (s) => s.reps === 10;

/** A page that has each quote, in the same order as `lines.quotes`. Each one was read on 2026-12-26. A quote with no page has null. */
export const quoteLinks = [
  "https://www.hubermanlab.com/episode/david-goggins-how-to-build-immense-inner-strength",
  "https://www.hubermanlab.com/episode/david-goggins-how-to-build-immense-inner-strength",
  "https://www.yahoo.com/lifestyle/55-inspirational-david-goggins-quotes-133000852.html",
  "https://www.yahoo.com/lifestyle/55-inspirational-david-goggins-quotes-133000852.html#:~:text=Mental%20toughness%20is%20a%20lifestyle",
  "https://www.yahoo.com/lifestyle/55-inspirational-david-goggins-quotes-133000852.html#:~:text=Greatness%20pulls%20mediocrity",
  "https://davidgoggins.com/wp-content/uploads/2022/05/CantHurtMe-Intro.pdf",
  null,
];
/** The quote for one opening of the app. They take turns. */
export function quote(turn) {
  const n = lines.quotes.length, i = ((turn % n) + n) % n, line = lines.quotes[i], end = line.lastIndexOf("”") + 1;
  return { text: line.slice(0, end), by: line.slice(end).trim(), link: quoteLinks[i] };
}

/** The end of the line on the empty screen. One per calendar day, so it does not change each time the screen redraws. */
export function emptyLine(date = Date.now()) {
  const days = Math.floor((date - new Date(date).getTimezoneOffset() * 60000) / 864e5);
  return lines.tails[Math.abs(days) % lines.tails.length];
}

/** The line under "Saved". The count of sets in the log picks from the lines that fit, so two notes in a row rarely match. */
export function savedLine(old, now, date = Date.now()) {
  const fit = savedLines(old, now, date);
  const turn = now.workouts.reduce((n, w) => n + w.entries.reduce((m, e) => m + e.sets.length, 0), 0);
  return fit[Math.floor((((turn * 618) % 1000) * fit.length) / 1000)];
}

/** Every line that fits this note. */
export function savedLines(old, now, date = Date.now()) {
  const a = workoutOn(old, date), b = workoutOn(now, date), changes = diff(a, b, old.starts, now.starts);
  // Sets she did not have before: a new entry, or more sets at the end of one she already logged.
  const fresh = [];
  for (const e of b.entries) {
    const o = a.entries.find((x) => x.id === e.id);
    if (!o) fresh.push(e);
    else if (e.sets.length > o.sets.length && o.sets.every((s, i) => setLabel(s) === setLabel(e.sets[i]))) fresh.push({ name: e.name, sets: e.sets.slice(o.sets.length) });
  }
  if (!fresh.length) {
    const removals = changes.filter((c) => c.kind === "removed" || (c.kind === "start" && c.after === null)).length;
    if (changes.length && removals === changes.length) return lines.gone;
    // A starting weight also fills in sets that had no weight. That is still only a starting weight.
    if (!removals) return changes.some((c) => c.kind === "start") ? lines.noted : lines.fixed;
  }
  const top = (sets) => sets.reduce((m, s) => (s.weight !== null && (m === null || s.weight > m) ? s.weight : m), null);
  for (const f of fresh) {
    const best = top(f.sets);
    let before = null;
    for (const w of old.workouts) {
      const e = w.entries[lastIndex(w.entries, (x) => x.name === f.name)];
      if (e && (before = top(e.sets)) !== null) break;
    }
    if (best !== null && before !== null && best > before) return lines.up.map((l) => `Up ${trim(best - before)} lb. ${l}`);
  }
  const sets = fresh.flatMap((f) => f.sets);
  if (sets.some((s) => s.reps > 10)) return lines.over;
  // The first time today always gets its own joke. After that the joke is one of many lines.
  const tens = (w) => w.entries.flatMap((e) => e.sets).filter(ten).length;
  const jokes = [
    [lines.tens, sets.some(ten) && tens(b) > 1, tens(a) < 2],
    [lines.notBack, fresh.some((f) => seemsBack(f.name)), !a.entries.some((e) => seemsBack(e.name))],
    [lines.leg, fresh.some((f) => legs.has(f.name)), !a.entries.some((e) => legs.has(e.name))],
  ].filter(([, fits]) => fits);
  const first = jokes.filter(([, , isFirst]) => isFirst).flatMap(([l]) => l);
  return first.length ? first : [...jokes.flatMap(([l]) => l), ...lines.cheers, ...lines.quotes];
}

// ---------------------------------------------------------------- Sound to a level
