// Her voice to words, and her voice to the wave.
import { VoiceMeter, clearest, unfinished } from "./core.js";

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const android = /Android/.test(navigator.userAgent);
const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const keyboard = "Tap the box, then the microphone on the keyboard. Or type.";
export const problems = {
  denied: !apple ? `To talk here, allow the microphone for this page. ${keyboard}`
    : navigator.standalone ? `The microphone is blocked. ${keyboard}`
    : `The microphone is blocked. Tap the button beside the web address, then Website Settings, Microphone, Allow. Or: ${keyboard}`,
  none: `Voice is not available right now. ${keyboard}`,
  failed: `Voice did not work this time. ${keyboard}`,
  silent: `I still can’t hear you. ${keyboard}`,
};
const longWait = 8000, shortWait = 2500, thinkWait = 5000; // she gets more time when the note stops in the middle, as in "leg press, um"
const askWait = 45000; // the first time, the phone asks for the microphone, and she needs time to answer
const waveKey = "backlog.wave.2", heardKey = "backlog.heard";
const memory = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let off = !Recognition; // voice does not work in this browser, so the next tap goes straight to the keyboard

export const canListen = () => !off;

/** Listens to one note. Make it inside the tap: iPhone needs that. Ends by itself when she stops talking. */
export class Listener {
  constructor({ words, end, fail, names = [] }) {
    Object.assign(this, { onwords: words, onend: end, onfail: fail, names, text: "", kept: "", over: false, tries: 0, meter: new VoiceMeter(), pulse: 0 });
    this.began = performance.now();
    // An iPhone gives the microphone to one listener only. The words need it, so there the wave moves with the words.
    this.useMic = !apple && memory.get(waveKey) !== "words";
    if (this.useMic) {
      try { this.audio = new (window.AudioContext ?? window.webkitAudioContext)(); this.audio.resume?.().catch(() => {}); } catch { this.useMic = false; }
    }
    this.#listen();
    this.#quietAfter(memory.get(heardKey) ? longWait : askWait);
    this.beats = setInterval(() => this.#measure(), 20);
  }

  #listen() {
    const r = (this.rec = new Recognition());
    r.lang = "en-US";
    r.interimResults = true;
    r.maxAlternatives = 4;
    r.continuous = !android; // Android repeats words when this is on
    const began = performance.now();
    r.onstart = () => {
      if (this.over || this.rec !== r) return;
      if (!this.text) this.#quietAfter(longWait);
      this.#openMic();
    };
    r.onresult = (e) => {
      if (this.over || this.rec !== r) return;
      let heard = "";
      for (const x of e.results) {
        const part = clearest([...x].map((g) => g.transcript.trim().replace(/\s+/g, " ")), this.names);
        // Some phones send the whole note again in each part.
        heard = heard.includes(" ") && part.toLowerCase().startsWith(heard.toLowerCase()) ? part : `${heard} ${part}`.trim();
      }
      const text = `${this.kept} ${heard}`.trim();
      if (!text || text === this.text) return;
      this.text = text;
      if (!this.works) memory.set(heardKey, "yes");
      this.works = true;
      this.pulse = performance.now() + 260;
      this.#quietAfter(unfinished(text) ? thinkWait : shortWait);
      this.onwords(text);
    };
    r.onerror = (e) => {
      if (this.over || this.rec !== r || e.error === "no-speech" || e.error === "aborted") return;
      this.error = e.error;
    };
    r.onend = () => {
      if (this.over || this.rec !== r) return;
      const e = this.error;
      this.error = null;
      if (this.text) {
        // The phone stopped early. Keep her words and listen on, until the quiet time is over.
        const news = this.text !== this.kept;
        if (e || (!news && performance.now() - began < 1000) || (android && !unfinished(this.text))) return this.finish();
        this.kept = this.text;
        return this.#listen();
      }
      if (e === "not-allowed") return this.#fail("denied");
      if (e === "service-not-allowed" || e === "language-not-supported") { off = true; return this.#fail("none"); }
      if (this.stream && !this.works && this.tries === 0) return this.#again();
      if (e) return this.#fail("failed");
      if (performance.now() - this.began < 1000) return this.#fail("failed"); // it never listened
      this.finish();
    };
    try { r.start(); } catch { queueMicrotask(() => (this.text ? this.finish() : this.#fail("failed"))); }
  }

  /** The wave uses the microphone too. Some iPhones let only one of them hear, and then the words win. */
  async #openMic() {
    if (!this.useMic || this.stream || this.asking || !navigator.mediaDevices) return;
    this.asking = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.over || !this.useMic) return stream.getTracks().forEach((t) => t.stop());
      this.#wave(stream);
    } catch { this.useMic = false; }
  }
  #wave(stream) {
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = stream;
    this.analyser = this.audio.createAnalyser();
    this.analyser.fftSize = 1024;
    this.samples = new Float32Array(1024);
    this.source = this.audio.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    this.audio.resume?.().catch(() => {});
  }
  #closeMic() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = this.analyser = this.source = null;
    if (this.audio && this.audio.state !== "closed") this.audio.close().catch(() => {});
    this.audio = null;
  }
  #again() {
    this.tries++;
    this.useMic = false;
    memory.set(waveKey, "words");
    this.#closeMic();
    this.#restart();
  }
  #restart() {
    this.loud = 0;
    this.heardAt = undefined;
    const old = this.rec;
    this.rec = null;
    try { old?.abort(); } catch {}
    clearTimeout(this.timer);
    clearTimeout(this.next);
    this.next = setTimeout(() => { if (!this.over) { this.#listen(); this.#quietAfter(this.text ? thinkWait : longWait); } }, 150);
  }
  /** Throws the words away and listens again. Nothing is saved. */
  clear() {
    if (this.over || !this.text) return;
    this.text = this.kept = "";
    this.error = null;
    this.#restart();
  }

  #measure() {
    const ms = performance.now(), now = ms / 1000;
    let db = ms < this.pulse ? -22 : -60; // without the microphone, the wave moves when words arrive
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.samples);
      let sum = 0;
      for (const s of this.samples) sum += s * s;
      db = 10 * Math.log10(sum / this.samples.length + 1e-9);
    }
    this.meter.add(db, now);
    // The wave hears her but the words do not come: give the microphone to the words.
    if (this.analyser && !this.works && this.tries === 0) {
      if (this.meter.value > 0.35) this.loud = (this.loud ?? 0) + 20;
      if (this.loud > 1200) { this.heardAt ??= ms; if (ms - this.heardAt > 2300) this.#again(); }
    }
  }
  level(seconds) { return this.meter.level(seconds); }

  #quietAfter(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.finish(), ms); }
  #close() {
    if (this.over) return false;
    this.over = true;
    clearTimeout(this.timer);
    clearInterval(this.beats);
    this.#closeMic();
    try { this.rec?.abort(); } catch {}
    return true;
  }
  #fail(why) { if (this.#close()) this.onfail(why); }
  finish() { if (this.#close()) this.onend(this.text); }
  cancel() { this.#close(); }
}
