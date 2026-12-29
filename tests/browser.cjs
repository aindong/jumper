// Plays the real page. node tests/browser.cjs [index.html or Jumper.html] [chromium webkit firefox]
const assert = require("node:assert/strict"), { resolve } = require("node:path"), { pathToFileURL } = require("node:url"), playwright = require("playwright");
const file = resolve(process.argv[2] || resolve(__dirname, "../index.html")), url = pathToFileURL(file).href, packed = file.endsWith("Jumper.html");

async function open(browser, width, height, { touch, broken, store = { races:9 } } = {}) {
  const context = await browser.newContext({ offline:true, viewport:{ width, height }, hasTouch:!!touch }), p = await context.newPage(), errors = [];
  p.setDefaultTimeout(12000);
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !broken) errors.push(m.text().slice(0, 200)); });
  p.on("request", r => { if (/^https?:/.test(r.url()) || packed && r.url().startsWith("file:") && r.url().split("#")[0] !== url) errors.push("Asked for " + r.url()); });
  await p.addInitScript(o => { for (const k in o) if (localStorage.getItem("jumper-" + k) === null) localStorage.setItem("jumper-" + k, o[k]); }, store);
  // Every sound is made but nobody hears it. WebKit has no mute switch and would play the race out loud.
  await p.addInitScript(() => { const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "destination").get, quiet = new WeakMap();
    Object.defineProperty(BaseAudioContext.prototype, "destination", { get() { if (!quiet.has(this)) { const g = this.createGain(); g.gain.value = 0; g.connect(real.call(this)); quiet.set(this, g); } return quiet.get(this); } }); });
  // A web host may block fetch, so the packed page must find every recorded line inside itself.
  if (packed) await p.addInitScript(() => { const real = BaseAudioContext.prototype.decodeAudioData; window.lines = 0; window.fetch = () => Promise.reject(new Error("blocked"));
    BaseAudioContext.prototype.decodeAudioData = function (b) { return real.call(this, b).then(line => { window.lines++; return line; }); }; });
  if (broken) await p.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...more) { return type === "webgl2" ? null : real.call(this, type, ...more); };
    Object.defineProperty(window, "localStorage", { get() { throw new Error("private window"); } });
  });
  await p.goto(url);
  if (!broken) await p.waitForFunction(() => window.Jumper);
  p.done = async () => { await context.close(); assert.deepEqual(errors, []); };
  p.press = q => p.click(q, { force:true }); // the big buttons never stop pulsing
  p.racer = (i = 0) => p.evaluate(i => { const { bot, wire, aim, hop, ...r } = Jumper.race.racers[i]; return r; }, i);
  // Skip the countdown. Nobody trips the players, or a shocked runner would ignore the next key.
  p.now = async () => { await p.evaluate(() => { Jumper.race.time = -.02; for (const r of Jumper.race.racers) if (r.human) r.safe = 99; }); await p.waitForFunction(() => Jumper.race.time > .05); };
  p.rest = q => p.evaluate(q => Promise.all(document.querySelector(q).getAnimations().map(a => a.finished)), q);
  // Put people at a spot on the course: [racer, span, slot, how far along].
  p.put = list => p.evaluate(list => { for (const [i, k, slot, t] of list) { const w = JumperTrack.wire(k, slot);
    Object.assign(Jumper.race.racers[i], { s:(k + t) * 24, wire:w, aim:w, lane:slot, mode:"wire", hop:null, vz:0, x:JumperTrack.across(w, t), z:JumperTrack.height(w, t) }); } }, list);
  return p;
}
const screen = (p, name) => p.waitForFunction(n => document.body.dataset.screen === n, name, { timeout:20000 });

// Pieces of the race display that sit on top of each other, with the longest words in them and the runner anywhere on the route.
// Everything is measured where it comes to rest. Words count by their letters, not by their box.
const clashes = p => p.evaluate(() => {
  const panes = [...document.querySelectorAll(".pane")], out = new Set();
  JumperHud.note(-1, panes[1] ? "Nasalo ng jeepney. Salamat, manong!" : "Bumagsak nang malakas para tumalsik ang kalaban"); JumperHud.speak("Huling kable na! Magsasara na ang bayaran!".padEnd(90)); JumperHud.shout(-1, "BROWNOUT!");
  for (const pane of panes) { pane.querySelector(".place").innerHTML = "2<sup>nd</sup><small>KULELAT!</small>"; pane.querySelector(".purse small").textContent = "kay Cong: ₱120"; }
  for (const a of document.getAnimations()) if (a.effect.target.matches(".place, .purse, .purse small, .small, .item, #speaker")) a.cancel();
  panes.forEach((pane, n) => { for (const at of [0, 25, 50, 75, 100]) {
    pane.querySelector(".dot.me").style.left = at + "%";
    const list = [".who", ".place", "time", ".dot.me", ".line", ".purse", ".purse small", ".slot", ".item b", ".pull", ".small", "#speaker"].map(q => { const node = pane.querySelector(q) || document.querySelector(q), range = document.createRange(); range.selectNodeContents(node);
      return [q, (/small|item/.test(q) ? range : node).getBoundingClientRect()]; });
    list.forEach(([a, r], i) => { for (const [b, s] of list.slice(i + 1)) if (a !== ".dot.me" || b !== ".line") if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) out.add(`${a} on ${b} in pane ${n + 1}`); });
    if (list.at(-1)[1].top > innerHeight) out.add("no loudspeaker");
    const small = pane.querySelector(".small"); if (small.offsetTop + small.offsetHeight > pane.querySelector(".shout").offsetTop) out.add("hint on shout");
  } });
  return [...out];
});

// Whole screens, and what is left of them under a browser's own bars.
const layout = browser => Promise.all([fits(browser, [[1440, 900], [1280, 760], [1024, 768], [1366, 625], [1280, 585], [900, 600]]), fits(browser, [[768, 1024], [1024, 690], [844, 390], [844, 340], [800, 280], [667, 331], [640, 280]], true), fits(browser, [[390, 844], [390, 664], [360, 740], [360, 640], [375, 553], [320, 568]], true)]);
async function fits(browser, sizes, touch) {
  const p = await open(browser, ...sizes[0], { touch });
  async function check(name) {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height }); await p.waitForTimeout(140);
      const bad = await p.evaluate(() => [...document.querySelectorAll("button, h1, h2, .sheet, .photo, .place, .purse, time")].filter(n => n.offsetParent && n.checkVisibility() && (document.body.dataset.screen === "race" || !n.closest("#panes"))).filter(n => {
        const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || n.matches("button:not(:disabled)") && !(hit && n.contains(hit));
      }).map(n => (n.id || n.className || n.tagName) + JSON.stringify(n.getBoundingClientRect())).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ["scrolls sideways"] : []));
      if (name === "race") bad.push(...await clashes(p));
      else bad.push(...await p.evaluate(() => { // words that sit on other words, or under the sound button
        const shown = q => [...document.querySelectorAll(q)].filter(n => n.checkVisibility() && n.textContent), words = n => { const range = document.createRange(); range.selectNodeContents(n); return range.getBoundingClientRect(); };
        const pairs = [...shown(".card em").flatMap(n => [...n.parentNode.querySelectorAll("b, span")].filter(o => o.checkVisibility()).map(o => [words(n), words(o), "tag on " + o.textContent])), ...shown(".screen:not([hidden]) :is(h2:not(.online #ask), #tag, #share, #seats)").map(n => [document.querySelector("#mute").getBoundingClientRect(), words(n), "sound button on " + n.textContent])];
        return pairs.filter(([a, b]) => a.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(o => o[2]); }));
      if (name !== "race") bad.push(...await p.evaluate(() => [...document.querySelectorAll("#results .sheet *, #online .sheet *, .card *")].filter(n => n.checkVisibility()).filter(n => { const s = n.closest(".sheet, .card").getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(n);
        return [n, range].some(o => { const r = o.getBoundingClientRect(); return r.width && (r.left < s.left + 5 || r.right > s.right - 5); }); }).map(n => "off the card: " + (n.textContent || n.tagName))));
      assert.deepEqual(bad, [], `${name} at ${width}x${height}`);
    }
  }
  await p.rest("#title .logo"); await check("title"); // the logo drops in first
  // The online screens with the longest words they can hold. That takes no network.
  await p.press("#rooms"); await check("online"); await p.evaluate(() => { document.querySelector("#wait").textContent = "Hindi sumasagot ang room. Baka hinaharang ng Wi-Fi o data. Sinusubukan ulit…"; }); await check("online, waiting"); await p.press("#away");
  await p.press("#solo"); await check("pick");
  await p.evaluate(() => { JumperHud.room("WMWQ", "Ikaw pa lang. Ipadala ang link!"); JumperHud.mark("nanay", { 1:"rider" }, "IKAW"); }); await check("room");
  await p.evaluate(() => { document.querySelector("#go").textContent = "Tumatakbo pa sila. Kasama ka sa susunod"; document.querySelector("#go").disabled = true; }); await check("room, late"); await p.press("#back"); await p.press("#solo");
  await p.press("#go"); await p.now(); await p.evaluate(() => { Object.assign(Jumper.race.racers[0], { item:"tsinelas", coins:52 }); }); await p.waitForSelector(".item.ready"); await p.rest(".item"); await check("race");
  await p.keyboard.press("Escape"); await check("pause"); await p.press("#resume");
  await p.now(); await p.put([[1, 29, 3, .2], [2, 28, 1, .8], [3, 24, 2, .3], [0, 29, 2, .6]]);
  await screen(p, "results"); await p.rest("#results .sheet"); await check("results");
  await p.evaluate(() => { document.body.classList.add("online"); JumperHud.results(Jumper.race, [0], true); Object.assign(document.querySelector("#again"), { textContent:"Hinihintay ang host…", disabled:true }); document.querySelector("#change").textContent = "Umalis"; }); await check("online results");
  await p.done();
}

async function keys(browser) {
  const p = await open(browser, 960, 600);
  await p.press("#mute"); await p.waitForSelector("#mute[aria-pressed=true]"); await p.reload(); await p.waitForFunction(() => window.Jumper);
  assert.equal(await p.getAttribute("#mute", "aria-pressed"), "true", "mute is remembered");
  await p.press("#mute"); await p.keyboard.press("Enter"); await screen(p, "pick"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Enter"); await screen(p, "race");
  assert.equal((await p.racer()).key, "rider"); assert.equal(await p.evaluate(() => Jumper.race.racers.length), 4);
  await p.now(); const before = await p.racer();
  await p.keyboard.press("ArrowRight"); await p.waitForFunction(x => Jumper.race.racers[0].mode === "wire" && Jumper.race.racers[0].x > x + 1, before.x);
  await p.put([[0, 1, 2, .05]]); await p.keyboard.down("Space"); await p.waitForFunction(() => Jumper.race.racers[0].held > .5); await p.keyboard.up("Space");
  await p.waitForFunction(() => Jumper.race.racers[0].mode === "air");
  await p.evaluate(() => { Jumper.race.racers[0].item = "kape"; }); await p.keyboard.press("ArrowDown"); await p.waitForFunction(() => Jumper.race.racers[0].kape > 0);
  await p.keyboard.press("Escape"); await screen(p, "paused"); const still = await p.evaluate(() => Jumper.race.time); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => Jumper.race.time), still, "the race waits"); await p.keyboard.press("Escape"); await screen(p, "race");
  // Last one there: the gate, the dark, and lights back on for another go.
  await p.evaluate(() => { for (const r of Jumper.race.racers) r.item = r.pending = null; });
  await p.put([[0, 24, 2, .4], [1, 29, 3, .8], [2, 29, 1, .7], [3, 29, 2, .6]]);
  await screen(p, "results"); assert.equal(await p.textContent("#verdict"), "NAPUTULAN KA!"); assert.ok(await p.evaluate(() => document.body.classList.contains("night")));
  await p.keyboard.press("Enter"); await screen(p, "race"); assert.equal(await p.evaluate(() => document.body.classList.contains("night")), false);
  await p.keyboard.press("Escape"); await p.press("#quit"); await screen(p, "title");
  await p.done();
}

async function touch(browser, engine) {
  const p = await open(browser, 390, 844, { touch:true }), cdp = engine === "chromium" && await p.context().newCDPSession(p);
  // Real fingers where the browser lets a test have them.
  const finger = (type, x, y) => cdp ? cdp.send("Input.dispatchTouchEvent", { type:{ down:"touchStart", move:"touchMove", up:"touchEnd" }[type], touchPoints:type === "up" ? [] : [{ x, y }] })
    : p.evaluate(([type, clientX, clientY]) => document.querySelector("#panes").dispatchEvent(new PointerEvent("pointer" + type, { pointerId:7, clientX, clientY, bubbles:true, cancelable:true })), [type, x, y]);
  await p.tap("#solo", { force:true }); await p.tap("#go", { force:true }); await screen(p, "race"); await p.now();
  if (packed) await p.waitForFunction(() => lines === Object.keys(JSON.parse(document.querySelector("#voices").textContent)).length);
  const x = (await p.racer()).x;
  await finger("down", 200, 520); await finger("move", 150, 522); await finger("move", 110, 524); await finger("up", 110, 524);
  await p.waitForFunction(x => Jumper.race.racers[0].mode === "wire" && Jumper.race.racers[0].x < x - 1, x);
  await p.put([[0, 1, 2, .05]]); await finger("down", 200, 520); await p.waitForFunction(() => Jumper.race.racers[0].held > .5); await finger("up", 200, 520);
  await p.waitForFunction(() => Jumper.race.racers[0].mode === "air");
  // Pull down like a slingshot, starting on the empty item button: the wire bends and nothing else happens.
  await p.put([[0, 3, 2, .05]]); await p.evaluate(() => { Object.assign(Jumper.race.racers[0], { item:null, pending:null }); }); await p.waitForSelector(".item:disabled");
  const { x:left, y:top, width, height } = await p.locator(".item").boundingBox(), px = left + width / 2, py = top + height / 2 - 60;
  await finger("down", px, py); for (const d of [20, 40, 60, 80]) await finger("move", px, py + d);
  await p.waitForFunction(() => Jumper.race.racers[0].held > .5); await finger("up", px, py + 80); await p.waitForFunction(() => Jumper.race.racers[0].mode === "air");
  for (const how of ["button", "swipe"]) {
    await p.evaluate(() => { Object.assign(Jumper.race.racers[0], { item:"kaldero", kaldero:0 }); }); await p.waitForSelector(".item.ready");
    if (how === "button") await p.tap(".item", { force:true }); else { await finger("down", 200, 560); await finger("move", 202, 500); await finger("up", 202, 500); }
    await p.waitForFunction(() => Jumper.race.racers[0].kaldero > 0);
  }
  await p.done();
}

async function pair(browser, sizes, touch) {
  const p = await open(browser, ...sizes[0], { touch });
  await p.press("#duo"); await p.keyboard.press("Enter"); await p.waitForFunction(() => document.querySelector("#ask").textContent.startsWith("Player 2")); await p.keyboard.press("Enter"); await screen(p, "race");
  assert.equal(await p.locator(".pane").count(), 2); assert.deepEqual(await p.evaluate(() => Jumper.race.racers.map(r => r.human)), [true, true, false, false]);
  await p.evaluate(() => { ["tarp", "brownout"].forEach((item, i) => { Jumper.race.racers[i].item = item; }); }); await p.waitForSelector(".pane:last-child .item.ready");
  for (const [width, height] of sizes) { await p.setViewportSize({ width, height }); await p.waitForTimeout(140); assert.deepEqual(await clashes(p), [], `two players at ${width}x${height}`); }
  return p;
}
async function two(browser) {
  const [p, tablet] = await Promise.all([pair(browser, [[1024, 768], [1180, 820], [1440, 900], [1280, 760], [1536, 703], [1366, 625], [1280, 585]]), pair(browser, [[1024, 768], [1180, 820], [820, 1180], [1024, 690], [768, 950]], true)]);
  await tablet.done();
  await p.now(); const [a, b] = [await p.racer(0), await p.racer(1)];
  await p.keyboard.press("KeyD"); await p.waitForFunction(x => Jumper.race.racers[0].x > x + 1, a.x); assert.ok(Math.abs((await p.racer(1)).x - b.x) < .4, "player 2 stays put");
  await p.keyboard.press("ArrowLeft"); await p.waitForFunction(x => Jumper.race.racers[1].x < x - 1, b.x);
  await p.put([[0, 29, 1, .7], [1, 29, 3, .5], [2, 26, 2, .1], [3, 25, 2, .1]]);
  await screen(p, "results"); assert.match(await p.innerText("#table"), /P1[\s\S]*P2/); assert.ok(!await p.evaluate(() => document.body.classList.contains("night")));
  // When one of the two comes last, the lights go out for that one.
  await p.press("#again"); await screen(p, "race"); await p.now(); await p.put([[0, 29, 2, .6], [2, 29, 3, .5], [3, 29, 1, .55], [1, 24, 2, .3]]);
  await screen(p, "results"); assert.ok(await p.evaluate(() => document.body.classList.contains("night"))); assert.match(await p.innerText("#table li:last-child"), /P2[\s\S]*PUTOL/);
  await p.done();
}

// One whole race at real speed. A neighbour's brain works the player's controls; nobody is moved by hand.
async function whole(browser) {
  const p = await open(browser, 960, 600, { store:{ races:0 } });
  await p.press("#solo"); await p.press("#go"); await screen(p, "race");
  await p.evaluate(() => setInterval(() => { const { race, ending, controls:[c] } = Jumper, r = race.racers[0]; if (ending || r.finish !== null) return;
    const want = JumperBots.think(race, r, { ...JumperSim, STEP:1 / 60 }); if (want.hop) c.hop = want.hop; if (want.use) c.use = true; c.hold = !!want.hold; }, 1000 / 60));
  await p.waitForFunction(() => Jumper.mode === "results", null, { timeout:110000, polling:250 });
  const { places, time, verdict } = await p.evaluate(() => ({ places:Jumper.race.racers.map(r => r.place).sort(), time:Jumper.race.time, verdict:document.querySelector("#verdict").textContent }));
  assert.deepEqual(places, [1, 2, 3, 4]); assert.ok(time > 40 && time < 95, `a race takes about a minute, not ${time.toFixed(0)} s`); assert.match(verdict, /BAYAD|UMABOT|NAPUTULAN/);
  await p.press("#again"); await screen(p, "race"); assert.ok(await p.evaluate(() => Jumper.race.time < 0));
  await p.done();
}

async function fallback(browser) {
  const p = await open(browser, 820, 650, { broken:true });
  await p.waitForSelector("#broken:not([hidden])"); assert.match(await p.innerText("#broken"), /WebGL 2/);
  assert.ok(await p.evaluate(() => document.querySelector("#broken .logo").getBoundingClientRect().bottom <= document.querySelector("#broken .tag").getBoundingClientRect().top), "the logo covers the message");
  assert.ok(!await p.isVisible("#mute"), "a sound button with nothing to play"); await p.done();
  // A phone can take the graphics back while the page is away. It starts over instead of staying black.
  const q = await open(browser, 820, 650);
  await q.evaluate(() => { window.before = true; document.querySelector("#view").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(); });
  await q.waitForFunction(() => window.Jumper && !window.before); await q.done();
}

// Runs alone, because other pages would share the graphics card.
async function speed(browser) {
  const p = await open(browser, 1280, 760);
  await p.press("#solo"); await p.press("#go"); await p.now(); await p.waitForTimeout(700);
  const ms = await p.evaluate(() => new Promise(done => { const list = []; let last; requestAnimationFrame(function tick(t) { if (last) list.push(t - last); last = t; list.length < 300 ? requestAnimationFrame(tick) : done(list.sort((a, b) => a - b)); }); }));
  console.log(`  frames: median ${ms[150].toFixed(1)} ms, slowest in twenty ${ms[285].toFixed(1)} ms`);
  assert.ok(ms[150] < 17.5 && ms[285] < 20, "60 frames a second at 1280x760"); assert.equal(await p.evaluate(() => Jumper.scene.getQuality()), 1);
  await p.done();
}

(async () => {
  const engines = process.argv.slice(3);
  for (const name of engines.length ? engines : ["chromium"]) {
    const browser = await playwright[name].launch(name === "chromium" ? { args:["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } : {});
    try {
      const all = await Promise.allSettled([layout, keys, touch, two, whole, fallback].map(test => test(browser, name).then(() => console.log(name, test.name, "OK"), e => { console.error(name, test.name, "FAILED", e); throw e; })));
      if (all.some(o => o.status === "rejected")) { process.exitCode = 1; continue; }
      if (name === "chromium") { await speed(browser); console.log(name, "speed OK"); }
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
