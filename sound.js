// A street party in WebAudio: the beat, the crowd, and every twang, slap and zap. The announcer is recorded.
const JumperSound = (() => {
  "use strict";
  let ac, out, music, muffle, effects, bend, noise, timer = 0, next = 0, step = 0, muted = false, power = 1, tempo = 138, energy = 0;
  const voices = {}, hz = n => 440 * 2 ** ((n - 69) / 12);

  function wake() {
    if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; } // phones also say "interrupted"
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const press = ac.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5;
    const room = ac.createGain(); room.gain.value = .76; // keeps the loudest moments from crackling
    out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(press).connect(room).connect(ac.destination);
    muffle = ac.createBiquadFilter(); muffle.type = "lowpass"; muffle.frequency.value = 620;
    music = ac.createGain(); music.gain.value = .5; music.connect(muffle).connect(out);
    effects = ac.createGain(); effects.gain.value = .85; effects.connect(out);
    // Every instrument follows this one pitch control, so a brownout can drag the whole song down.
    bend = ac.createConstantSource(); bend.offset.value = 0; bend.start();
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + .1; timer = setInterval(tick, 40);
    Object.values(voices).forEach(decode);
  }
  function tone(o) {
    if (!ac) return;
    const { f, to = f, at = ac.currentTime, len = .2, type = "sine", gain = .3, attack = .004, dest = effects, slide = len, cut, cutTo, q = 1, wob = 0, rate = 6 } = o;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, at); osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + slide);
    if (dest === music) { bend.connect(osc.detune); osc.onended = () => bend.disconnect(osc.detune); }
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    let last = osc;
    if (cut) { const b = ac.createBiquadFilter(); b.type = "lowpass"; b.Q.value = q; b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(cutTo || cut, at + len); last = last.connect(b); }
    if (wob) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = rate; a.gain.value = wob; l.connect(a).connect(osc.frequency); l.start(at); l.stop(at + len + .05); }
    last.connect(g).connect(dest); osc.start(at); osc.stop(at + len + .05);
  }
  function hiss({ at = ac?.currentTime, len = .2, gain = .3, type = "bandpass", f = 1500, to = f, q = 1, dest = effects, attack = .003 }) {
    if (!ac) return;
    const src = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise; src.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    src.connect(b).connect(g).connect(dest); src.start(at, Math.random()); src.stop(at + len + .05);
  }
  // Four bars of our own street techno. Numbers are notes, dots are rests; the lead chirps and slides.
  const root = [45, 45, 41, 43], bass = "x..x..x.x..x..xx", lead = ["7..a..7.5..7....", "7..a..c.a..7.5..", "7..a..7.5..3....", "2..5..7.a..c.e.."];
  const scale = c => c === "." ? null : parseInt(c, 16);
  function beat(n, at) {
    const s = n % 16, bar = Math.floor(n / 16) % 4, d = 60 / tempo / 4, dest = music, r = root[bar];
    if (s % 4 === 0) { tone({ f:165, to:44, slide:.09, len:.24, gain:.95, at, dest }); hiss({ f:3200, len:.02, gain:.25, at, dest }); }
    if (s % 8 === 4) { hiss({ f:1700, q:.8, len:.14, gain:.5, at, dest }); hiss({ f:1500, q:.8, len:.05, gain:.35, at:at + .018, dest }); }
    if (s % 4 === 2) hiss({ type:"highpass", f:7500, len:.07, gain:.24, at, dest });
    if (energy > .4 && s % 2) hiss({ type:"highpass", f:9000, len:.03, gain:.11, at, dest });
    if (bass[s] === "x") tone({ f:hz(r) * 1.6, to:hz(r), slide:.035, len:d * 1.5, type:"square", gain:.24, cut:1100, cutTo:260, q:5, at, dest });
    if (s % 4 === 2) for (const add of [12, 15, 19]) tone({ f:hz(r + add), len:.11, type:"sawtooth", gain:.055, cut:2600, at, dest });
    const note = scale(lead[bar][s]);
    if (note !== null && (energy > 0 || Math.floor(n / 64) % 2)) {
      const f = hz(69 + note + (energy > .8 ? 12 : 0));
      tone({ f:f * .72, to:f, slide:.05, len:d * 1.9, type:"triangle", gain:.22, wob:f * .022, rate:11, at, dest });
      tone({ f:f * 1.44, to:f * 2, slide:.05, len:d * 1.2, gain:.07, at, dest });
    }
    if (energy > .8 && s === 14 && bar % 2) tone({ f:600, to:1900, slide:.22, len:.26, type:"sawtooth", gain:.06, cut:3000, at, dest });
  }
  function tick() {
    if (!ac || ac.state !== "running") return;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .14) { if (power > .05) beat(step, next); next += 60 / tempo / 4; step++; }
  }
  const ramp = (param, value, time) => { if (!ac) return; const t = ac.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(value, t + time); };

  // A few dozen neighbours at once: many voices through mouth-shaped filters.
  function crowd(shape) {
    if (!ac) return;
    const t = ac.currentTime, cheer = shape === "cheer", len = cheer ? 1.9 : 1.7, g = ac.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(cheer ? .5 : .62, t + .16); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(effects);
    for (const [f, q, a] of cheer ? [[850, 5, 1], [1250, 6, .8], [2700, 7, .5]] : [[620, 6, 1], [1000, 7, .7], [2400, 8, .25]]) {
      const b = ac.createBiquadFilter(), v = ac.createGain(); b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(cheer ? f * 1.12 : f * .62, t + len); v.gain.value = a; b.connect(v).connect(g);
      for (let i = 0; i < 9; i++) { const o = ac.createOscillator(), p = (cheer ? 230 : 190) * (.7 + Math.random() * .9); o.type = "sawtooth"; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(cheer ? p * 1.25 : p * .6, t + len); const s = ac.createGain(); s.gain.value = .09; o.connect(s).connect(b); o.start(t + Math.random() * .12); o.stop(t + len); }
    }
    hiss({ f:cheer ? 1800 : 700, q:.6, len, gain:cheer ? .22 : .08, attack:.2 });
    if (cheer) for (let i = 0; i < 3; i++) tone({ f:1700 + i * 260, to:2700 + i * 200, slide:.16, len:.34, gain:.05, at:t + .2 + i * .31 });
  }
  const at = n => (ac ? ac.currentTime : 0) + n;
  const play = {
    hop() { tone({ f:300, to:620, len:.13, type:"triangle", gain:.22 }); },
    launch(c) { tone({ f:120 + 60 * c, to:430 + 420 * c, slide:.12, len:.34, type:"sawtooth", gain:.16, cut:1800, q:4, wob:38, rate:27 }); hiss({ f:500, to:2600, len:.32, gain:.16 * c + .04 }); },
    perfect(n) { for (let i = 0; i < 3; i++) tone({ f:hz(76 + [0, 4, 7][i] + n * 2), len:.2, type:"square", gain:.085, at:at(i * .05), cut:5200 }); },
    land() { tone({ f:210, to:80, len:.14, gain:.34 }); tone({ f:330, to:240, len:.22, type:"triangle", gain:.08, wob:30, rate:24 }); },
    slam() { tone({ f:130, to:34, len:.5, gain:.85 }); hiss({ f:900, to:200, len:.3, gain:.55 }); tone({ f:700, to:180, len:.3, type:"sawtooth", gain:.12, cut:2400 }); },
    zap() { for (let i = 0; i < 9; i++) { tone({ f:92 + Math.random() * 40, len:.05, type:"square", gain:.24, at:at(i * .075), cut:4200 }); hiss({ type:"highpass", f:3600, len:.045, gain:.34, at:at(i * .075 + .02) }); } },
    coin() { tone({ f:hz(83), len:.07, type:"square", gain:.075 }); tone({ f:hz(88), len:.2, type:"square", gain:.075, at:at(.055) }); },
    tax() { tone({ f:hz(76), to:hz(64), len:.22, type:"square", gain:.07 }); },
    box() { hiss({ f:2400, to:700, len:.16, gain:.45 }); for (let i = 0; i < 6; i++) tone({ f:hz(72 + i * 3), len:.05, type:"square", gain:.045, at:at(.1 + i * .1) }); },
    item() { tone({ f:hz(79), len:.09, type:"triangle", gain:.24 }); tone({ f:hz(86), len:.26, type:"triangle", gain:.24, at:at(.08) }); },
    tsinelas() { for (let i = 0; i < 4; i++) hiss({ f:700, to:1500, len:.09, gain:.24, at:at(i * .1) }); },
    slap() { hiss({ f:1900, q:.6, len:.09, gain:.95 }); tone({ f:420, to:130, len:.12, gain:.5 }); tone({ f:900, to:500, len:.3, type:"triangle", gain:.1, wob:60, rate:9, at:at(.06) }); },
    kape() { for (let i = 0; i < 3; i++) hiss({ f:900, to:1700, len:.07, gain:.3, at:at(i * .09) }); tone({ f:300, to:1500, slide:.4, len:.5, type:"sawtooth", gain:.11, cut:2600, at:at(.28) }); },
    walis() { hiss({ f:400, to:2600, len:.6, gain:.34 }); for (let i = 0; i < 5; i++) tone({ f:hz(84 + i * 4), len:.16, gain:.1, at:at(i * .06) }); },
    kaldero() { for (const f of [523, 811, 1263, 1747]) tone({ f, len:.5, type:"triangle", gain:.09 }); },
    clang() { for (const f of [418, 1046, 1433, 2210, 3170]) tone({ f:f * (1 + Math.random() * .02), len:.85, type:"triangle", gain:.13 }); hiss({ f:3000, len:.05, gain:.5 }); },
    mic() { for (const f of [1046, 1111, 1390]) tone({ f:f * .8, to:f, slide:.12, len:1, type:"sawtooth", gain:.085, wob:75, rate:8.5, cut:5200, q:6 }); tone({ f:2900, to:3300, len:.95, gain:.05 }); },
    tarp() { hiss({ f:300, to:1200, len:.3, gain:.5 }); tone({ f:hz(60), len:.12, type:"square", gain:.1, at:at(.2) }); tone({ f:hz(67), len:.3, type:"square", gain:.1, at:at(.32) }); },
    brownout() { tone({ f:480, to:36, slide:1, len:1.1, type:"sawtooth", gain:.2, cut:1600, cutTo:120 }); crowd("groan"); },
    fall() { tone({ f:1500, to:260, slide:.62, len:.66, gain:.17, wob:22, rate:13 }); },
    roof() { hiss({ f:380, q:2, len:.18, gain:.9 }); tone({ f:150, to:420, slide:.2, len:.34, type:"triangle", gain:.32, wob:36, rate:17 }); },
    snap() { tone({ f:1300, to:90, len:.24, type:"sawtooth", gain:.15, cut:3400 }); hiss({ type:"highpass", f:2600, len:.12, gain:.34 }); },
    gate() { for (let i = 0; i < 7; i++) hiss({ f:2200 - i * 120, q:3, len:.04, gain:.34, at:at(i * .035) }); tone({ f:95, to:38, len:.55, gain:.95, at:at(.27) }); hiss({ f:700, len:.4, gain:.6, at:at(.27) }); },
    splat() { hiss({ f:600, q:.7, len:.14, gain:1 }); tone({ f:240, to:50, len:.3, gain:.7 }); },
    count(n) { tone({ f:n ? hz(69) : hz(81), len:n ? .16 : .6, type:"square", gain:.13, cut:4000 }); },
    horn() { const f = [311, 392, 440][Math.floor(Math.random() * 3)]; for (const d of [0, .16]) for (const m of [1, 1.26]) tone({ f:f * m, len:.12, type:"square", gain:.028, cut:1500, at:at(d) }); },
    click() { tone({ f:720, to:980, len:.06, type:"triangle", gain:.18 }); },
    cheer() { crowd("cheer"); }, groan() { crowd("groan"); }
  };
  // The barangay loudspeaker, one line at a time. Phones only let the mixer speak without a tap; a page opened
  // straight from disk may only use the plain audio tag. So every line is ready for both.
  let hush = () => {}, until = 0;
  const decode = a => { if (ac && a.bytes) ac.decodeAudioData(a.bytes).then(b => { a.buffer = b; }, () => {}); a.bytes = null; };
  function load(files) {
    for (const [name, src] of Object.entries(files)) {
      const a = voices[name] = { tag:new Audio(src), bytes:null, buffer:null };
      a.tag.preload = "auto"; a.tag.volume = .95;
      const ready = b => { a.bytes = b; if (ac) decode(a); };
      if (src.startsWith("data:")) ready(Uint8Array.from(atob(src.split(",")[1]), c => c.charCodeAt(0)).buffer); // packed page: its host may block fetch
      else if (location.protocol !== "file:") fetch(src).then(r => r.arrayBuffer()).then(ready, () => {});
    }
  }
  function say(name, urgent) {
    const a = voices[name];
    if (!a || muted || (!urgent && performance.now() < until)) return false;
    hush();
    const length = (a.buffer || a.tag).duration || 1.5;
    until = performance.now() + length * 1000 + 150;
    if (a.buffer) {
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = a.buffer; g.gain.value = 1.5; src.connect(g).connect(out); src.start();
      hush = () => src.stop();
    } else { a.tag.currentTime = 0; a.tag.play().catch(() => {}); hush = () => a.tag.pause(); }
    if (ac && power) { // the band plays under the announcer
      const g = music.gain, t = ac.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.22, t + .06); g.setValueAtTime(.22, t + length - .3); g.linearRampToValueAtTime(.5, t + length + .1);
    }
    return true;
  }
  return { wake, play, say, load,
    // level 0 is the party down the street, 1 the last stretch.
    mood(level, bpm) { energy = level; tempo = bpm; if (ac) ramp(muffle.frequency, level > 0 ? 16000 : 620, .35); },
    lights(on) { power = on ? 1 : 0; if (ac) { ramp(bend.offset, on ? 0 : -2600, on ? .05 : .9); ramp(music.gain, on ? .5 : 0, on ? .1 : 1); } if (on) step = 0; },
    hold(paused) { if (ac) paused ? ac.suspend() : ac.resume(); if (paused) hush(); },
    mute(v) { muted = v; if (ac) ramp(out.gain, v ? 0 : .8, .05); if (v) hush(); }, isMuted:() => muted };
})();
