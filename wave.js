// The wave that fills the listening page.
import { still } from "./dom.js";

/** Draws until the returned function is called. `level(seconds)` gives her voice from 0 to 1. */
export function startWave(canvas, level) {
  const c = canvas.getContext("2d");
  let w = 0, hi = 0, dots = 1, id = 0, color = getComputedStyle(canvas).color;
  const recolor = () => { color = getComputedStyle(canvas).color; };
  const dark = matchMedia("(prefers-color-scheme: dark)");
  dark.addEventListener("change", recolor);
  const size = new ResizeObserver(([e]) => {
    dots = Math.min(3, devicePixelRatio || 1);
    w = e.contentRect.width; hi = e.contentRect.height;
    canvas.width = Math.round(w * dots); canvas.height = Math.round(hi * dots);
    draw(performance.now());
  });
  size.observe(canvas);

  function draw(ms) {
    if (!w || !hi) return;
    const now = ms / 1000, calm = still.matches, t = calm ? 0 : now, mid = hi / 2, half = w / 2;
    const voice = (d) => level(calm ? now : now - d * 0.5), loud = voice(0);
    const rest = calm ? 0.5 : (1 - Math.cos((now / 3.2) * 2 * Math.PI)) / 2;
    c.setTransform(dots, 0, 0, dots, 0, 0);
    c.clearRect(0, 0, w, hi);
    c.fillStyle = c.strokeStyle = color;
    [0.55, 0.3, 0].forEach((far, n) => {
      c.globalAlpha = 0.035 + 0.02 * n + 0.05 * loud;
      c.beginPath();
      c.arc(half, mid, Math.min(half, mid / 1.34) * (0.42 + (0.24 * far) / 0.3 + 0.05 * rest + 0.42 * voice(far)), 0, 2 * Math.PI);
      c.fill();
    });
    c.lineWidth = 6;
    c.lineCap = "round";
    const side = Math.floor(half / 11);
    for (let k = -side; k <= side; k++) {
      const d = Math.abs(k) / side, fade = 1 - 0.72 * d * d;
      const grain = 0.5 + 0.28 * Math.sin(1.9 * k + 2.3 * t) + 0.22 * Math.sin(0.83 * k - 3.1 * t);
      const ripple = calm ? 0.5 : 0.5 + 0.5 * Math.sin(7 * d - 2.4 * t);
      const tall = Math.max(6, 12 + 26 * ripple * fade * (0.6 + 0.4 * rest) + (hi * 0.92 - 38) * voice(d) * fade * (0.28 + 0.72 * grain));
      const reach = Math.max((tall - 6) / 2, 0.01), x = half + k * 11;
      c.globalAlpha = 0.35 + 0.65 * fade;
      c.beginPath();
      c.moveTo(x, mid - reach);
      c.lineTo(x, mid + reach);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  const loop = (ms) => { draw(ms); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(id); size.disconnect(); dark.removeEventListener("change", recolor); };
}
