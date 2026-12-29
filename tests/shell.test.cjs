// The page's own code without a page: fingers and keys, pausing, sharpness, and the sound's housekeeping.
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), { readFileSync } = require("node:fs"), { join } = require("node:path");
const R = require("../rules.js"), T = require("../track.js"), Sim = require("../sim.js");
const read = name => readFileSync(join(__dirname, "..", name), "utf8"), code = read("game.js"), quiet = new Proxy(() => {}, { get:() => quiet, apply:() => quiet });
const cut = (from, to) => { const a = code.indexOf(from), b = code.indexOf(to, a); assert.ok(a > 0 && b > a, "game.js moved: " + from); return code.slice(a, b); };

// Runs only the input part of game.js and hands over what it listens to.
function page({ mode = "race", two = false, sound = quiet, hidden = false, stage = "" } = {}) {
  const screens = [], hud = { screen:name => screens.push(name) }, on = {}, listen = (type, f) => (on[type] ||= []).push(f), controls = [{}, {}];
  const pane = {}, children = [pane], item = { closest:q => q === ".item" ? item : q === ".pane" ? pane : null, blur() {} }, bare = { closest:() => null };
  new Function("controls", "addEventListener", "$", "document", "S", "H", "room", `let mode = "${mode}", paused = false, two = ${two}, ending = null, innerWidth = 400;` + cut("const solo = {", "function again()"))(
    controls, listen, () => ({ addEventListener:listen, focus() {}, children }), { addEventListener:listen, hidden }, sound, hud, { stage });
  const send = (type, e) => on[type].forEach(f => f({ type, preventDefault() {}, ...e }));
  return { controls, screens, on, item, send, key:(code, type = "keydown") => send(type, { code }), finger:(type, pointerId, clientX, clientY, target = bare) => send(type, { pointerId, clientX, clientY, target }) };
}
// A finger moves in small steps, the way a real one does.
function slide(p, id, from, to) { for (let n = 1; n <= 20; n++) p.finger("pointermove", id, from[0] + (to[0] - from[0]) * n / 20, from[1] + (to[1] - from[1]) * n / 20); }
const four = () => Sim.create({ seed:4, entries:["nanay", "rider", "puspin", "cong"].map(key => ({ key, human:true })) });

test("pulling down keeps bending the wire and never spends the item", () => {
  const p = page(), [c] = p.controls;
  p.finger("pointerdown", 1, 200, 500); slide(p, 1, [200, 500], [214, 620]);
  assert.ok(c.hold && !c.use && !c.hop && !c.cancel);
  p.finger("pointerup", 1, 214, 620);
  assert.ok(!c.hold && !c.cancel, "lifting launches");
});
test("one flick is one wire, however long it is, and turning back is another", () => {
  const race = four(), r = race.racers[0], from = r.lane, p = page(), [c] = p.controls, hops = [];
  race.time = 0; Object.assign(r, { mode:"air", wire:null, vz:12 });
  p.finger("pointerdown", 1, 60, 600);
  for (let x = 60; x <= 340; x += 7) { p.finger("pointermove", 1, x, 600); if (c.hop) hops.push(c.hop); Sim.step(race, [c]); c.hop = 0; }
  assert.deepEqual(hops, [1]); assert.equal(r.lane - from, 1);
  slide(p, 1, [340, 600], [250, 600]);
  assert.equal(c.hop, -1);
});
test("a swipe cancels the pull it began with", () => {
  const p = page(), [c] = p.controls;
  p.finger("pointerdown", 1, 200, 600); slide(p, 1, [200, 600], [260, 604]);
  assert.ok(c.hop === 1 && c.cancel && !c.hold && !c.fresh);
});
test("the item button works by tap, by a swipe up and from a keyboard, and lets a sideways swipe through", () => {
  const tap = page(); tap.finger("pointerdown", 1, 340, 740, tap.item); assert.ok(!tap.controls[0].hold); tap.finger("pointerup", 1, 342, 744, tap.item); assert.ok(tap.controls[0].use);
  const up = page(); up.finger("pointerdown", 1, 340, 740, up.item); slide(up, 1, [340, 740], [344, 690]); assert.ok(up.controls[0].use);
  const side = page(); side.finger("pointerdown", 1, 340, 740, side.item); slide(side, 1, [340, 740], [270, 736]); side.finger("pointerup", 1, 270, 736, side.item); side.send("click", { target:side.item, detail:1 });
  assert.ok(side.controls[0].hop === -1 && !side.controls[0].use);
  const key = page(); key.send("click", { target:key.item, detail:0 }); assert.ok(key.controls[0].use);
});
test("two thumbs: the wire lets go when the last one lifts, and each half of a shared screen has its own", () => {
  const p = page(), [c] = p.controls;
  p.finger("pointerdown", 1, 90, 600); p.finger("pointerdown", 2, 180, 600); p.finger("pointerup", 2, 180, 600); assert.ok(c.hold);
  p.finger("pointerup", 1, 90, 600); assert.ok(!c.hold);
  const q = page({ two:true }); q.finger("pointerdown", 1, 90, 600); q.finger("pointerdown", 2, 310, 600); q.finger("pointerup", 1, 90, 600);
  assert.ok(!q.controls[0].hold && q.controls[1].hold);
});
test("a touch the phone takes away, or a pause, drops the pull instead of launching", () => {
  const lost = page(); lost.finger("pointerdown", 1, 90, 600); lost.finger("pointercancel", 1, 90, 600); assert.ok(!lost.controls[0].hold && lost.controls[0].cancel);
  const race = four(), r = race.racers[0], p = page(), [c] = p.controls, run = n => { while (n--) { Sim.step(race, [c]); c.fresh = c.cancel = 0; } };
  race.time = 0; p.key("Space"); run(24); assert.ok(r.held > .1);
  p.key("Escape"); p.key("Escape"); run(2); assert.equal(r.mode, "wire");
});
test("the music stops when the page is hidden, on every screen", () => {
  for (const mode of ["title", "results", "race"]) { const held = [], p = page({ mode, hidden:true, sound:{ hold:v => held.push(v) } }); p.send("visibilitychange", {}); assert.equal(held.at(-1), true, mode); }
});

test("a race with friends goes on behind the pause card, and looking away only lets go of the wire", () => {
  const held = [], p = page({ stage:"race", sound:{ hold:v => held.push(v), wake() {} } }), [c] = p.controls;
  p.key("Space"); p.key("Escape"); assert.ok(!c.hold && c.cancel); p.key("Escape"); assert.deepEqual(p.screens, ["paused", "race"]); assert.deepEqual(held, [], "the music plays on");
  c.cancel = false; p.key("Space"); p.send("blur", {}); assert.ok(!c.hold && c.cancel); assert.equal(p.screens.length, 2, "no card");
  const alone = page(); alone.send("blur", {}); assert.deepEqual(alone.screens, ["paused"]);
});

const pacer = cost => { // cost: how long a frame takes at a given sharpness
  let q = 1; const low = [], pace = new Function("scene", cut("let spent = 0", "  // For the browser test") + "return pace;")({ getQuality:() => q, setQuality:v => { q = v; low.push(v); } });
  for (let t = 0; t < 60;) { const dt = cost(q); pace(dt); t += dt; }
  return { q, low };
};
test("a screen capped at 30 frames stays sharp, a slow one settles where it runs well", () => {
  assert.equal(pacer(() => 1 / 30).q, 1);
  const slow = pacer(q => q > .8 ? 1 / 30 : 1 / 60);
  assert.ok(slow.q > .6 && slow.q <= .8 && slow.low.length < 8, `${slow.q} after ${slow.low.length} changes`);
  assert.equal(pacer(() => 1 / 60).low.length, 0);
});

test("finished notes let go of the pitch control", () => {
  const notes = [], wired = new Set(), param = () => new Proxy({ value:0 }, { get:(o, k) => k in o ? o[k] : () => {} });
  const node = own => ({ connect:to => to, disconnect() {}, start() {}, stop() {}, ...Object.fromEntries(["gain", "frequency", "detune", "Q", "offset", "threshold", "ratio"].map(k => [k, param()])), ...own });
  let ctx, beat;
  class AudioContext { constructor() { ctx = this; Object.assign(this, { currentTime:0, state:"running", sampleRate:100, destination:node() }); }
    createOscillator() { const n = node(); notes.push(n); return n; }
    createConstantSource() { return node({ connect(to) { wired.add(to); return to; }, disconnect(to) { wired.delete(to); } }); }
    createBuffer() { return { getChannelData:() => new Float32Array(100) }; } }
  for (const k of ["Gain", "DynamicsCompressor", "BiquadFilter", "BufferSource"]) AudioContext.prototype["create" + k] = () => node();
  vm.runInNewContext(read("sound.js") + ";JumperSound", { window:{ AudioContext }, setInterval:f => { beat = f; }, performance }).wake();
  for (; ctx.currentTime < 60; ctx.currentTime += .04) beat();
  assert.ok(notes.length > 500); for (const n of notes) n.onended?.();
  assert.ok(wired.size < 50, wired.size + " notes still attached");
});
