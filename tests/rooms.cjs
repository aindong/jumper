// Four browsers in one room. node tests/rooms.cjs [chromium|webkit] [live]
// By default the meeting point is a stand-in inside the browser with a slow, uneven line. "live" uses the real one and real connections.
// Live is for Chromium: Playwright's WebKit can't look up names for a connection, so two of them never meet. Safari can.
// SITE=https://… plays that page instead of this folder.
const assert = require("node:assert/strict"), http = require("node:http"), fs = require("node:fs"), path = require("node:path"), playwright = require("playwright");
const root = path.resolve(__dirname, ".."), engine = process.argv[2] || "chromium", live = process.argv.includes("live"), only = process.env.ONLY;
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".woff2":"font/woff2", ".mp3":"audio/mpeg" };

// A stand-in for PeerJS: the same few calls, over a channel between tabs. Messages take 40 to 90 ms and may overtake each other.
function standin() {
  const DELAY = () => 40 + Math.random() * 50, wire = new BroadcastChannel("wire"), book = {};
  const events = o => Object.assign(o, { on(type, f) { (o.heard[type] ||= []).push(f); }, emit(type, v) { for (const f of o.heard[type] || []) f(v); }, heard:{} });
  const post = m => { const text = JSON.stringify(m); if (!window.asleep) setTimeout(() => wire.postMessage(text), DELAY()); };
  function connection(peer, id) { const c = events({ peer, id, open:false, send(m) { if (c.open) post({ to:peer, id, kind:"data", m }); }, close() { if (!c.gone) { c.gone = true; if (c.open) post({ to:peer, id, kind:"close" }); c.open = false; c.emit("close"); } } }); return book[id] = c; }
  class Peer {
    constructor(id, options) { if (typeof id !== "string") id = "g" + Math.random(); events(this); this.id = id; this.disconnected = false; setTimeout(() => this.emit("open", id), 60);
      this.listen = e => { const m = JSON.parse(e.data), c = book[m.id]; if (m.to !== id || window.asleep) return;
        if (m.kind === "call" && !this.disconnected) { const mine = connection(m.from, m.id); this.emit("connection", mine); mine.open = true; mine.emit("open"); post({ to:m.from, id:m.id, kind:"open" }); }
        if (m.kind === "open" && c && !c.gone) { c.open = true; c.emit("open"); } if (m.kind === "data" && c) c.emit("data", m.m); if (m.kind === "close" && c && !c.gone) { c.gone = true; c.open = false; c.emit("close"); } };
      wire.addEventListener("message", this.listen); }
    connect(to) { const c = connection(to, "c" + Math.random()); post({ to, from:this.id, id:c.id, kind:"call" }); setTimeout(() => { if (!c.open && !c.gone) this.emit("error", { type:"peer-unavailable" }); }, 700); return c; }
    disconnect() { this.disconnected = true; this.emit("disconnected"); } reconnect() { this.disconnected = false; } destroy() { this.destroyed = this.disconnected = true; wire.removeEventListener("message", this.listen); }
  }
  Object.defineProperty(window, "Peer", { get:() => Peer, set() {} });
}

const server = http.createServer((q, a) => { const file = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html")); if (!file.startsWith(root) || !fs.existsSync(file)) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type":TYPES[path.extname(file)] || "application/octet-stream" }); fs.createReadStream(file).pipe(a); });
const errors = [];
async function open(browser, url, { size = [560, 420], touch = false } = {}) {
  const context = browser.shared ||= await browser.newContext({ viewport:{ width:size[0], height:size[1] }, hasTouch:touch }), p = await context.newPage(); p.setDefaultTimeout(live ? 30000 : 15000); await p.setViewportSize({ width:size[0], height:size[1] });
  p.on("pageerror", e => errors.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "destination").get, quiet = new WeakMap(); Object.defineProperty(BaseAudioContext.prototype, "destination", { get() { if (!quiet.has(this)) { const g = this.createGain(); g.gain.value = 0; g.connect(real.call(this)); quiet.set(this, g); } return quiet.get(this); } }); });
  if (!live) await p.addInitScript(standin);
  await p.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { value:{ writeText:async text => { window.copied = text; } } }); });
  // As strict as Safari: the first time, only at a tap.
  await p.addInitScript(() => { let known = false; window.lit = 0; Object.defineProperty(navigator, "wakeLock", { value:{ async request() { if (!(known ||= ["click", "submit"].includes(window.event?.type))) throw new DOMException("", "NotAllowedError"); let on = true; lit++; const l = { async release() { if (on) { on = false; lit--; l.onrelease?.(); } } }; return l; } } }); });
  await p.goto(url); await p.waitForFunction(() => window.Jumper);
  p.press = q => p.click(q, { force:true }); p.see = name => p.waitForFunction(n => document.body.dataset.screen === n, name); p.text = q => p.textContent(q);
  p.until = (f, arg) => p.waitForFunction(f, arg);
  p.brain = () => p.evaluate(() => { const rnd = Math.random, me = { bot:null }; setInterval(() => { const { race, controls:[c], room } = Jumper, i = race.racers.findIndex(r => r.key === document.querySelector(".who b").textContent.toLowerCase()), r = race.racers[i]; if (!r || r.finish !== null || race.time < 0) return;
    const mine = Object.create(r); mine.bot = me.bot; mine.skill = .5; const want = JumperBots.think(Object.assign(Object.create(race), { rnd }), mine, { ...JumperSim, STEP:1 / 60 }); me.bot = mine.bot; if (want.hop) c.hop = want.hop; if (want.use) c.use = true; c.hold = !!want.hold; }, 1000 / 60); });
  return p;
}
const state = p => p.evaluate(() => ({ time:Jumper.race.time, over:Jumper.race.over, racers:Jumper.race.racers.map(({ key, human, s, x, place, finish, coins, mode }) => ({ key, human, s, x, place, finish, coins, mode })) }));
const ahead = (host, k) => host.evaluate(k => { for (const [i, r] of Jumper.race.racers.entries()) { const w = JumperTrack.wire(k, i); Object.assign(r, { s:(k + .2) * 24 + i * 3, wire:w, aim:w, lane:w.to, mode:"wire", hop:null }); } }, k);
const result = async p => (await state(p)).racers.map(r => [r.key, r.place, r.finish && +r.finish.toFixed(3), r.coins]);

const hide = (p, on) => p.evaluate(on => { Object.defineProperty(document, "hidden", { configurable:true, get:() => on }); window.real ||= requestAnimationFrame;
  if (on) window.requestAnimationFrame = f => { window.parked = f; return 0; }; else { window.requestAnimationFrame = window.real; window.real(window.parked); } document.dispatchEvent(new Event("visibilitychange")); }, on);

async function room(browser, home, guests) {
  const host = await open(browser, home);
  await host.press("#rooms"); await host.see("online"); await host.press("#make"); await host.see("pick"); assert.equal(await host.evaluate(() => lit), 1, "the host's screen stays on before the next tap");
  const code = await host.text("#tag"); assert.match(code, /^[B-Z]{4}$/); assert.match(await host.text("#seats"), /Ikaw pa lang/);
  await host.press("#share"); await host.until(() => /Nakopya/.test(document.querySelector("#share").textContent)); const link = await host.evaluate(() => copied); assert.equal(link, home + "#" + code);
  const far = await Promise.all(Array.from({ length:guests }, (_, i) => open(browser, i ? link : home)));
  // One types the code in small letters with a space. The others open the link.
  if (far[0]) { await far[0].press("#rooms"); await far[0].fill("#code", code.toLowerCase().replace(/(..)/, "$1 ")); await far[0].keyboard.press("Enter"); }
  await Promise.all(far.map(p => p.see("pick"))); await host.until(n => document.querySelector("#seats").textContent.startsWith(n + " tao"), guests + 1);
  return { host, far, link, all:[host, ...far] };
}

// A whole race at real speed, with a neighbour's brain at everyone's controls. Everyone must see the same result.
async function whole(browser, home) {
  const { host, far, all, link } = await room(browser, home, 3);
  const keys = await Promise.all(all.map(p => p.evaluate(() => Jumper.room.key))); assert.equal(new Set(keys).size, 4, "everyone is someone else: " + keys);
  assert.ok(await far[0].isDisabled("#go"), "only the host starts"); const fifth = await open(browser, link); await fifth.until(() => /Puno/.test(document.querySelector("#wait").textContent)); await fifth.close();
  await host.press("#go"); await Promise.all(all.map(p => p.see("race"))); await Promise.all(all.map(p => p.brain()));
  await host.until(() => Jumper.race.time > 8); const [a, ...b] = await Promise.all(all.map(state));
  for (const s of b) for (const [i, r] of s.racers.entries()) assert.ok(Math.abs(r.s - a.racers[i].s) < 9, `${r.key} is ${(r.s - a.racers[i].s).toFixed(1)} m off`);
  assert.deepEqual(b.map(s => s.racers.map(r => r.human)), Array(3).fill([true, true, true, true]));
  // The real connections carry a whole race. The stand-in jumps to the last wires, which every guest's copy has to follow.
  if (!live) await ahead(host, 21);
  await Promise.all(all.map(p => p.waitForFunction(() => Jumper.mode === "results" && Jumper.race.over, null, { timeout:110000, polling:200 })));
  const [mine, ...theirs] = await Promise.all(all.map(result)); for (const r of theirs) assert.deepEqual(r, mine); assert.deepEqual(mine.map(r => r[1]).sort(), [1, 2, 3, 4]);
  await host.until(() => !document.querySelector("#again").disabled); assert.ok(await far[1].isDisabled("#again")); assert.match(await far[1].text("#again"), /host/); assert.match(await far[1].text("#table"), /ikaw/);
  // Again, straight from the results. Then back to choosing, all together.
  await host.press("#again"); await Promise.all(all.map(p => p.see("race"))); await host.until(() => Jumper.race.time > .5);
  await ahead(host, 29);
  await Promise.all(all.map(p => p.until(() => Jumper.mode === "results" && Jumper.race.over))); await host.until(() => !document.querySelector("#change").disabled); await host.press("#change"); await Promise.all(all.map(p => p.see("pick")));
  await Promise.all(all.map(p => p.close()));
}

// People come, change their mind, go away, and the host pulls the plug.
async function comings(browser, home) {
  const { host, far:[a, b], link } = await room(browser, home, 2);
  // Nobody's phone locks itself while they wait for the others. Whoever came by the link hasn't tapped anything yet.
  assert.deepEqual(await Promise.all([host, a, b].map(p => p.evaluate(() => lit))), [1, 1, 0]); await b.press(".card.focus"); await b.until(() => lit === 1);
  const free = await a.evaluate(() => [...document.querySelectorAll(".card")].filter(c => !c.disabled && !c.classList.contains("focus")).map(c => c.dataset.key)); assert.equal(free.length, 1);
  await a.press(`.card.${free[0]}`); await host.until(k => document.querySelector(`.card.${k}`).disabled, free[0]); await b.until(k => document.querySelector(`.card.${k}`).disabled, free[0]); assert.equal(await a.text(`.card.${free[0]} em`), "IKAW"); assert.match(await host.text(`.card.${free[0]} em`), /^P[23]$/);
  // The host sends the link in another app and the phone puts the page to sleep. Everyone finds the room again, as they were.
  if (!live) { await host.evaluate(() => { window.asleep = true; }); await Promise.all([a, b].map(p => p.see("online"))); assert.match(await a.text("#wait"), /Hinahanap|Walang tao/);
    await host.evaluate(() => { window.asleep = false; }); await Promise.all([a, b].map(p => p.see("pick"))); await host.until(() => document.querySelector("#seats").textContent.startsWith("3 tao")); assert.equal(await a.evaluate(() => Jumper.room.key), free[0]); }
  await host.press("#go"); await Promise.all([host, a, b].map(p => p.see("race"))); await host.until(() => Jumper.race.time > .3);
  assert.deepEqual((await state(a)).racers.map(r => r.human), [true, true, true, false]);
  // Everyone sees their own face in the frame at the top, not only the host.
  for (const p of [host, a, b]) assert.ok(await p.evaluate(() => new Promise(done => { const { scene } = Jumper, { draw } = scene; scene.draw = (...all) => { scene.draw = draw; draw(...all); done(all[0].length === 1 && all[0][0].id?.w > 20); }; })), "a face in the frame");
  // Buttons answer at once on a guest's own screen, and reach the host.
  const me = await a.evaluate(() => Jumper.race.racers.findIndex(r => r.key === Jumper.room.key)), x = (await state(a)).racers[me].x; await a.evaluate(i => { window.began = 0; const { controls:[c], race } = Jumper; c.hop = race.racers[i].lane > 2 ? -1 : 1; const t = performance.now(), look = () => { if (race.racers[i].mode === "hop") window.began = performance.now() - t; else requestAnimationFrame(look); }; look(); }, me);
  await a.until(() => window.began); assert.ok(await a.evaluate(() => window.began) < 60, "a hop starts at once"); await host.until(([i, x]) => Math.abs(Jumper.race.racers[i].x - x) > 1, [me, x]);
  // Escape opens the card but stops nobody. Someone late waits for the next race.
  const t = (await state(host)).time; await host.keyboard.press("Escape"); await host.see("paused"); assert.ok(!await host.isVisible("#restart")); await host.until(t => Jumper.race.time > t + .4, t); await host.press("#resume"); await host.see("race");
  // The host looks at another tab. No frames are drawn there, but the race goes on for everyone.
  await hide(host, true); const [h, g] = (await Promise.all([host, a].map(state))).map(s => s.time); await Promise.all([[host, h], [a, g]].map(([p, t]) => p.until(t => Jumper.race.time > t + 1, t))); assert.equal(await host.evaluate(() => lit), 0); await hide(host, false); await host.until(() => lit === 1);
  const late = await open(browser, link); await late.see("pick"); assert.match(await late.text("#go"), /susunod/);
  // A guest closes the tab: a neighbour takes the place. The host leaves: the guest who is left races on alone.
  await b.close(); await host.until(() => Jumper.race.racers.filter(r => r.human).length === 2); await a.until(() => Jumper.race.racers.filter(r => r.human).length === 2);
  await host.press("#pause"); await host.press("#quit"); await host.see("title"); await a.until(() => Jumper.race.racers.filter(r => r.human).length === 1 && !Jumper.room.stage); const s = (await state(a)).time; await a.until(t => Jumper.race.time > t + .5, s); await late.see("online"); assert.match(await late.text("#wait"), /Sarado/);
  assert.equal(await host.evaluate(() => location.hash), ""); await host.until(() => lit === 0);
  // A wrong code says so and keeps looking until the player gives up.
  await late.fill("#code", "BBBB"); await late.keyboard.press("Enter"); await late.until(() => /Walang tao/.test(document.querySelector("#wait").textContent)); await late.press("#away"); await late.see("title");
  await Promise.all([host, a, late].map(p => p.close()));
}

(async () => {
  await new Promise(done => server.listen(0, "127.0.0.1", done)); const home = process.env.SITE || `http://127.0.0.1:${server.address().port}/`;
  const args = engine === "chromium" ? { args:["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } : {}, jobs = [whole, comings].filter(f => !only || f.name === only);
  try {
    const all = await Promise.allSettled(jobs.map(async f => { const browser = await playwright[engine].launch(args); try { await f(browser, home); assert.deepEqual(errors, []); console.log(engine, live ? "live" : "", f.name, "OK"); } catch (e) { console.error(engine, f.name, "FAILED", e, errors); throw e; } finally { await browser.close(); } }));
    if (all.some(o => o.status === "rejected")) process.exitCode = 1;
  } finally { server.close(); server.closeAllConnections(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
