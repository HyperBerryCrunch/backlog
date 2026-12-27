// The moving pictures. One clock for all of them, and no work while they rest or are out of sight.
import { artFor, initials } from "./core.js";
import { still } from "./dom.js";

const speed = 1.3, hold = 1.19 / speed, pass = 0.03 / speed, move = 0.5 / speed;
// How thick the drawings are: the first screen, and every other screen. 1 is the weight as it was drawn.
const firstStroke = .5, stroke = .75;
const trip = 2 * move + pass, cycle = 2 * (hold + trip);

const cubic = (p, a, b) => ((1 - 3 * b + 3 * a) * p + (3 * b - 6 * a)) * p * p + 3 * a * p;
const slope = (p, a, b) => 3 * (1 - 3 * b + 3 * a) * p * p + 2 * (3 * b - 6 * a) * p + 3 * a;
/** in-out-cubic, cubic-bezier(.65, 0, .35, 1) */
function curve(x) {
  if (x <= 0 || x >= 1) return Math.min(1, Math.max(0, x));
  let p = x;
  for (let i = 0; i < 6; i++) p -= (cubic(p, 0.65, 0.35) - x) / Math.max(slope(p, 0.65, 0.35), 1e-3);
  return cubic(Math.min(1, Math.max(0, p)), 0, 1);
}
function way(s) {
  const one = 2 * curve(s / trip);
  const two = s < move + pass ? curve(s / move) : 1 + curve((s - move - pass) / move);
  return one + (two - one) * Math.min(1, pass * 6);
}
/** Where the pictures are at a time in seconds: 0 to 2, and how long they rest from here (0 while they move). */
export function beat(time) {
  const s = ((time % cycle) + cycle) % cycle;
  if (s < hold) return { at: 0, rest: hold - s };
  if (s < hold + trip) return { at: way(s - hold), rest: 0 };
  if (s < 2 * hold + trip) return { at: 2, rest: 2 * hold + trip - s };
  return { at: 2 - way(s - 2 * hold - trip), rest: 0 };
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hullArea(points) {
  const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1 && cross(out.at(-2), out.at(-1), q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  const hull = [...half(p), ...half([...p].reverse())];
  let area = 0;
  hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length]; area += a[0] * b[1] - b[0] * a[1]; });
  return Math.abs(area) / 2;
}

const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** On the first screen every drawing sits in a frame of this one size, with this space to the next frame. 1 is the size of a picture. */
export const frameSize = { wide: .68, high: .857, space: .115 };
/** One exercise: three poses, and the way each line takes between them. */
class Moves {
  constructor(buffer) {
    const a = new Int16Array(buffer);
    [this.width, this.height, this.side, this.fade] = a;
    let i = 4;
    this.poses = [];
    for (let n = 0; n < 3; n++) {
      const count = a[i++], chains = a[i++], ways = a[i++], size = count * 2;
      const pose = { points: a.subarray(i, i + size), ways: [], chains: [], now: new Float32Array(size) };
      i += size + count;
      for (let w = 0; w < ways; w++) { pose.ways.push([a.subarray(i, i + size), a.subarray(i + size, i + 2 * size)]); i += 2 * size; }
      for (let c = 0; c < chains; c++) { const m = a[i++]; pose.chains.push(a.subarray(i, i + m)); i += m; }
      if (pose.chains.some((c) => !c.length || c.length !== c.byteLength / 2)) throw new Error("A picture is cut off");
      this.poses.push(pose);
    }
    if (i > a.length) throw new Error("A picture is cut off");
    // Every picture gets about the same amount of ink area, so a treadmill does not look bigger than a curl.
    const mean = this.poses.reduce((sum, { points }) => {
      const list = [];
      for (let k = 0; k < points.length; k += 2) list.push([points[k] / 32, points[k + 1] / 32]);
      return sum + hullArea(list);
    }, 0) / 3;
    this.fit = Math.min(1, (0.55 * Math.max(this.width, this.height)) / Math.sqrt(Math.max(mean, 1)));
  }

  /** One still pose, as large as the frame lets it be: how much to enlarge it (1 is the size of the picture), and the middle of its lines. */
  seat(pose) {
    const p = this.poses[pose].points, xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2);
    const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => v / 32);
    return { k: Math.min(frameSize.wide / (r - l), frameSize.high / (b - t)), x: (l + r) / 2, y: (t + b) / 2 };
  }

  #stroke(c, pose, wayIndex, t) {
    const { points: p, now, chains } = pose, [mid, end] = pose.ways[wayIndex] ?? [p, p];
    const u = 1 - t, a = (u * (u - t)) / 32, m = (4 * t * u) / 32, e = (t * (t - u)) / 32;
    for (let k = 0; k < p.length; k++) now[k] = p[k] * a + mid[k] * m + end[k] * e;
    c.beginPath();
    for (const chain of chains) {
      let k = chain[0] * 2;
      c.moveTo(now[k], now[k + 1]);
      if (chain.length === 1) c.lineTo(now[k], now[k + 1]);
      for (let j = 1; j < chain.length; j++) { k = chain[j] * 2; c.lineTo(now[k], now[k + 1]); }
    }
    c.stroke();
  }

  draw(c, at, size, dots, ink, weight, framed = false) {
    const { width: w, height: hi } = this, room = size * 0.2, seat = framed ? this.seat(at) : { k: this.fit / Math.max(w, hi), x: w / 2, y: hi / 2 }, k = seat.k * size;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(k * dots, 0, 0, k * dots, (room + size / 2 - seat.x * k) * dots, (room + size / 2 - seat.y * k) * dots);
    c.lineWidth = (weight * 5 * size) / 336 / k; // the same width on screen for every picture and every pose
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = ink;
    const n = Math.min(1, Math.floor(at)), t = at - n, first = 1 - soft(0.46, 0.58, t), second = soft(0.42, 0.54, t);
    if (first > 0) { c.globalAlpha = first; this.#stroke(c, this.poses[n], n ? 1 : 0, t); }
    if (second > 0) { c.globalAlpha = second; this.#stroke(c, this.poses[n + 1], 0, 1 - t); }
    c.globalAlpha = 1;
    if (this.side > 0) {
      const f = this.fade, g = this.side === 1 ? c.createLinearGradient(0, 0, f, 0)
        : this.side === 2 ? c.createLinearGradient(0, 0, 0, f) : c.createLinearGradient(w, 0, w - f, 0);
      for (let s = 0; s <= 4; s++) g.addColorStop(s / 4, `rgb(0 0 0 / ${soft(0, 1, s / 4)})`);
      c.globalCompositeOperation = "destination-in";
      c.fillStyle = g;
      c.fillRect(-w, -hi, w * 3, hi * 3);
      c.globalCompositeOperation = "source-over";
    }
  }
}

const ready = new Map(), loading = new Map();
function load(name) {
  if (!loading.has(name)) {
    loading.set(name, fetch(`art/${name}.tween`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`No picture: ${name}`))))
      .then((b) => { const m = new Moves(b); ready.set(name, m); return m; })
      .catch((e) => { loading.delete(name); throw e; }));
  }
  return loading.get(name);
}

// ---------------------------------------------------------------- The stage

const all = new Map(), seen = new Set(); // every picture on the page, and those on screen
let frame = 0, timer = 0, ink = "#000";
const dark = matchMedia("(prefers-color-scheme: dark)");
const readInk = () => { ink = getComputedStyle(document.documentElement).color; };

function paint(item, at) {
  if (!item.moves) return;
  const dots = Math.min(3, devicePixelRatio || 1), wide = Math.round(item.size * 1.4 * dots);
  if (item.canvas.width !== wide) item.canvas.width = item.canvas.height = wide;
  item.moves.draw(item.context, at, item.size, wide / (item.size * 1.4), ink, item.stroke ?? (item.pose === null ? stroke : firstStroke), item.pose !== null);
}
const nowAt = () => (still.matches ? { at: 1, rest: Infinity } : beat(performance.now() / 1000));

function tick() {
  frame = 0;
  if (document.hidden || !seen.size) return;
  const { at, rest } = nowAt();
  let moving = false;
  for (const item of seen) {
    const to = item.pose ?? at;
    moving ||= item.pose === null;
    if (item.at !== to) { paint(item, to); if (item.moves) item.at = to; }
  }
  if (rest === Infinity || !moving) return;
  if (rest > 0.03) timer = setTimeout(wake, rest * 1000 - 8);
  else frame = requestAnimationFrame(tick);
}
/** Starts the loop, or lets it look again. */
function wake() {
  clearTimeout(timer);
  if (!frame) frame = requestAnimationFrame(tick);
}
const repaint = () => { readInk(); for (const i of all.values()) i.at = null; wake(); };
dark.addEventListener("change", repaint);
still.addEventListener("change", repaint);
document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
addEventListener("resize", repaint);
addEventListener("online", () => { for (const i of seen) fetchFor(i); });

function fetchFor(item) {
  if (item.moves) return;
  load(item.name).then((m) => {
    item.moves = m;
    paint(item, item.pose ?? nowAt().at);
    item.canvas.classList.add("in");
    wake();
  }, () => {}); // no picture is fine: the words are there
}

const watch = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const item = all.get(e.target);
    if (!item) continue;
    if (e.isIntersecting) { seen.add(item); fetchFor(item); } else { seen.delete(item); item.canvas.width = item.canvas.height = 0; item.at = null; }
  }
  wake();
}, { rootMargin: "160px 0px" });

/** A picture for a card. It is decoration: the name of the exercise is next to it. With a pose it stays still. */
export function picture(name, size, pose = null, weight = null) {
  const canvas = document.createElement("canvas"), box = document.createElement("span");
  canvas.width = canvas.height = 0;
  box.className = "picture";
  box.style.setProperty("--size", `${size}px`);
  box.setAttribute("aria-hidden", "true");
  box.append(canvas);
  const item = { name, size, canvas, context: canvas.getContext("2d"), moves: ready.get(name) ?? null, at: null, pose, stroke: weight };
  all.set(box, item);
  if (all.size === 1) readInk();
  if (item.moves) { canvas.classList.add("in", "now"); paint(item, pose ?? nowAt().at); }
  if (pose === null) watch.observe(box); else { seen.add(item); fetchFor(item); }
  return box;
}
/** The drawing of an exercise, or a circle with its first letters if no drawing fits. Both take the same room. */
export function badge(name, size, pose = null) {
  const art = artFor(name);
  if (art) return picture(art, size, pose, pose === null ? null : stroke);
  const box = document.createElement("span"), circle = document.createElement("span");
  box.className = "letters";
  box.style.setProperty("--size", `${size}px`);
  box.setAttribute("aria-hidden", "true");
  circle.textContent = initials(name);
  box.append(circle);
  return box;
}
/** Call for a part of the page that goes away. */
export function forget(root, only) {
  for (const box of only ? [only] : root.querySelectorAll(".picture")) {
    const item = all.get(box);
    if (!item) continue;
    watch.unobserve(box);
    seen.delete(item);
    all.delete(box);
    item.canvas.width = item.canvas.height = 0;
  }
}

// Each exercise in the pose that reads best as one still drawing.
const turn = [["squat", 2], ["lat-pulldown", 2], ["treadmill-incline-walk", 0], ["bicep-curl", 0], ["leg-press", 0], ["kettlebell-swing", 0], ["seated-row", 0], ["deadlift", 1], ["forward-lunge", 0], ["machine-shoulder-press", 0]];
/** How the first screen moves. look: 0 carousel, 1 fade, 2 zoom, 3 rise, 4 still. move and rest are seconds. */
export const slides = { look: 0, move: .75, rest: 2 };
/** The first screen: still drawings that take turns. Gives back a way to stop. The sizes panel sends its own size and weight. */
export function slideshow(place, { look, move: moving, rest, size = null, stroke: weight = null } = slides) {
  const stay = (moving + rest) * 1000;
  place.dataset.look = look;
  place.style.setProperty("--move", `${moving}s`);
  place.style.setProperty("--step", frameSize.wide + frameSize.space);
  const wide = () => size ?? Math.round(Math.min(280, innerWidth * 0.66, innerHeight * 0.34));
  const nth = (i) => turn[(i + turn.length) % turn.length];
  let n = 0, wait = 0;
  // Places in the row: -2 waits out of sight, -1 is at the left, 0 is in the middle, 1 is at the right, 2 has left.
  const add = (i, slot) => { const box = picture(nth(i)[0], wide(), nth(i)[1], weight); box.dataset.slot = slot; place.append(box); return box; };
  place.replaceChildren();
  for (const slot of [0, -1, 1]) add(n - slot, slot);
  const later = () => {
    clearTimeout(wait);
    if (look === 4 || still.matches || document.hidden) return;
    wait = setTimeout(step, stay);
    load(nth(n + 2)[0]).catch(() => {});
  };
  function step() {
    // No signal: wait for the drawing, so the middle is never empty.
    if (ready.has(nth(n + 1)[0]) && ready.has(nth(n + 2)[0]) && !document.querySelector("dialog")) {
      for (const old of place.querySelectorAll('[data-slot="2"]')) { forget(place, old); old.remove(); }
      add(n + 2, -2);
      place.offsetWidth; // the new one is in its place before the row moves
      for (const box of place.children) box.dataset.slot = +box.dataset.slot + 1;
      n = (n + 1) % turn.length;
    }
    later();
  }
  const fit = () => {
    place.style.setProperty("--size", `${wide()}px`);
    for (const b of place.children) { b.style.setProperty("--size", `${wide()}px`); const i = all.get(b); if (i) i.size = wide(); }
  };
  fit();
  later();
  addEventListener("resize", fit);
  document.addEventListener("visibilitychange", later);
  still.addEventListener("change", later);
  const stop = () => {
    clearTimeout(wait);
    removeEventListener("resize", fit);
    document.removeEventListener("visibilitychange", later);
    still.removeEventListener("change", later);
    forget(place);
    place.replaceChildren();
  };
  stop.next = step; // the Play button of the sizes panel
  return stop;
}
/** For the checks. */
export const stage = { all, seen, load, Moves };
