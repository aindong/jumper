// One race on four computers with a bad connection between them. No browser: the network is a list of messages with a delay.
const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../rules.js"), T = require("../track.js"), Sim = require("../sim.js"), Bots = require("../bots.js"), Sync = require("../sync.js");
const keys = ["nanay", "rider", "puspin", "cong"], P = Sim.STEP, TICK = 1000 * P, copy = o => JSON.parse(JSON.stringify(o));
const people = n => keys.map((key, i) => ({ key, human:i < n, skill:.4 })), make = (seed, n) => Sim.create({ seed, entries:people(n) });

// A neighbour's brain at someone's controls, with its own dice so that it does not touch the race's.
function brain(seed) {
  const rnd = R.random(seed); let bot = null;
  return (race, i) => { const r = Object.create(race.racers[i]); r.bot = bot; r.skill = .6; const want = Bots.think(Object.assign(Object.create(race), { rnd }), r, Sim); bot = r.bot; return want; };
}

// delay, jitter: one way, in ms. spike: how often a message hangs for a third of a second. Frames come 60 times a second.
function play({ seed = 3, guests = 3, delay = 60, jitter = 25, spike = .01, seconds = 100, during = () => {} }) {
  const rnd = R.random(seed + 99), post = [], log = [], send = (now, to, body) => post.push({ at:now + delay + jitter * rnd() + (rnd() < spike ? 330 : 0), to, body:copy(body) });
  const host = { race:make(seed, guests + 1), think:brain(seed + 50) }; host.sync = Sync.lead(host.race);
  const far = Array.from({ length:guests }, (_, k) => { const race = make(seed, guests + 1); return { me:k + 1, race, think:brain(seed + 51 + k), sync:Sync.follow(race, k + 1, Math.round(2 * delay / TICK) + 6), told:0, seen:[], own:[], begin:delay, debt:0 }; });
  const heard = [], done = o => o.race.over;
  let told = 0, debt = 0, finalTold = false;
  for (let now = 0; now < seconds * 1000; now += 1000 / 60) {
    for (const m of post.filter(m => m.at <= now)) {
      post.splice(post.indexOf(m), 1);
      if (m.to === 0) { host.sync.hear(m.body.i, m.body.n, m.body.k); continue; }
      const g = far[m.to - 1], late = g.sync.take(m.body), r = g.race.racers[g.me];
      g.seen.push(...late); g.own.push(Math.hypot(...g.sync.drift[g.me])); log.push({ now, me:g.me, r });
    }
    during({ now, host, far });
    if (!finalTold) {
      debt += 1000 / 60;
      while (debt >= TICK) { debt -= TICK; host.sync.step(host.race.over ? {} : host.think(host.race, 0)); heard.push(...host.race.events.splice(0)); }
      if (host.sync.n - told >= 6 || host.race.over) { told = host.sync.n; const m = host.sync.tell(); far.forEach(g => send(now, g.me, m)); finalTold = host.race.over; }
    }
    for (const g of far) {
      if (now < g.begin || g.sync.over) continue;
      g.debt += 1000 / 60 * g.sync.rate;
      while (g.debt >= TICK) { g.debt -= TICK; g.sync.step(g.think(g.race, g.me)); g.seen.push(...g.race.events.splice(0)); }
      g.sync.show(1 / 60, () => {});
      if (g.sync.n - g.told >= 3) { g.told = g.sync.n; send(now, 0, { i:g.me, n:g.sync.n, k:g.sync.recent() }); }
    }
    if (finalTold && far.every(done)) break;
  }
  return { host, far, heard };
}
const count = (events, type, i) => events.filter(e => e.type === type && e.i === i).length;
const share = (list, p) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * p)];

test("a race carried over as plain numbers goes on exactly as it was", () => {
  const a = make(11, 2), think = [brain(1), brain(2)], b = make(999, 2), wants = race => [0, 1].map(i => think[i](race, i));
  for (let n = 0; n < 3000; n++) Sim.step(a, wants(a));
  Sync.restore(b, copy(Sync.capture(a)));
  for (let n = 0; n < 60; n++) { const w = wants(a); Sim.step(a, w); Sim.step(b, w); }
  for (const [i, r] of a.racers.entries()) for (const k of ["s", "x", "z", "v"]) assert.ok(Math.abs(r[k] - b.racers[i][k]) < .06, `${r.key} ${k}`); // a clock may run out one tick earlier
  assert.deepEqual(a.racers.map(r => [r.item, r.place, r.mode, r.coins]), b.racers.map(r => [r.item, r.place, r.mode, r.coins])); assert.equal(a.rnd.n, b.rnd.n);
});

test("on every connection all four see the same finish, and what a guest does counts", () => {
  for (const [name, net, tight] of [["same house", { delay:3, jitter:3, spike:0 }, .3], ["same city", { delay:25, jitter:10, spike:.002 }, .6], ["mobile data", { delay:70, jitter:40, spike:.01 }, 1.2]]) for (const seed of [3, 8]) {
    const { host, far, heard } = play({ seed, ...net }), end = race => race.racers.map(r => [r.key, r.place, r.finish, r.coins]);
    assert.ok(host.race.over, name);
    for (const g of far) {
      assert.deepEqual(end(g.race), end(host.race), `${name}: guest ${g.me} sees another result`);
      // Launches are the heart of it. The host must see every one, and as perfect as the guest did.
      for (const type of ["launch", "perfect", "hop", "use"]) { const mine = count(g.seen, type, g.me), real = count(heard, type, g.me); assert.ok(Math.abs(mine - real) <= Math.max(2, real * .08), `${name}: guest ${g.me} did ${type} ${mine} times, the host saw ${real}`); }
      assert.ok(share(g.own, .5) < .05 && share(g.own, .95) < tight, `${name}: guest ${g.me} is moved ${share(g.own, .5).toFixed(2)} m half the time, ${share(g.own, .95).toFixed(2)} m one time in twenty`);
    }
  }
});

test("everything the host reports is shown once, and nothing about the finish is guessed", () => {
  const { far, heard } = play({ seed:5 });
  for (const g of far) {
    for (const type of ["finish", "shut"]) assert.deepEqual(g.seen.filter(e => e.type === type).map(e => e.i), heard.filter(e => e.type === type).map(e => e.i), type);
    for (const type of ["zap", "talsik", "bonk", "roof", "item"]) for (const i of [0, 1, 2, 3]) { const real = count(heard, type, i), shown = count(g.seen, type, i); assert.ok(shown >= real && shown <= real + 3, `guest ${g.me} saw racer ${i} ${type} ${shown} times of ${real}`); }
  }
});

test("a guest who drops out becomes a neighbour, and a guest who stalls catches up", () => {
  const { host } = play({ seed:4, during:({ now, host, far }) => { if (now > 9000) { host.race.racers[3].human = false; far[2].begin = Infinity; far[2].race.over = true; } } });
  assert.ok(host.race.over && host.race.racers[3].s > T.LENGTH * .5, "the empty seat goes on racing");
  let frozen = 0;
  const { far, heard } = play({ seed:6, during:({ now, far }) => { if (now > 12000 && now < 13500) { far[0].begin = 13500; frozen++; } } });
  assert.ok(frozen > 50 && far[0].race.over && count(heard, "launch", 1) > 10);
});

test("nonsense from the network cannot get in or stop the race", () => {
  const bad = ["<img src=x onerror=alert(1)>", null, -5, 1e9, {}, [], "constructor", true], race = make(2, 4), guest = Sync.follow(race, 1), host = Sync.lead(make(2, 4)), rnd = R.random(1), any = () => bad[Math.floor(rnd() * bad.length)];
  for (let n = 0; n < 200; n++) { host.step({}); guest.step({ hold:n % 80 < 60 }); }
  const good = copy(host.tell());
  const spoil = (o, depth = 0) => rnd() < .08 ? any() : Array.isArray(o) ? o.map(v => spoil(v, depth + 1)) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, spoil(v, depth + 1)])) : o;
  for (let n = 0; n < 600; n++) {
    const events = [any(), [any(), any()], ...["hop", "coin", "snap", "use", "item", "talsik", "finish", "box", "bonk", "perfect", "shut"].map(type => [n, { type, i:any(), coin:any(), wire:any(), item:any(), target:any(), chain:any(), cut:any(), place:any() }])];
    const late = guest.take({ ...spoil(good), n:210 + n * 6, e:events }), text = JSON.stringify([Sync.capture(race), late]);
    assert.ok(!text.includes("<img"), "text from the network got in");
    for (const e of late) { assert.ok(["snap", "shut"].includes(e.type) || race.racers[e.i]); for (const [k, all] of [["coin", T.coins], ["box", T.boxes], ["target", race.racers]]) if (e[k] !== undefined) assert.ok(all[e[k]], k); if (e.type === "snap") assert.ok(T.wires[Math.floor(e.wire / 5)][e.wire % 5]); if (e.type === "use" || e.type === "item") assert.ok(R.items[e.item]); }
    for (let k = 0; k < 6; k++) { guest.step({}); race.events.length = 0; }
    for (const r of race.racers) for (const k of ["s", "x", "z", "place", "coins"]) assert.equal(typeof r[k], "number");
    host.hear(1, any(), any());
  }
  for (let n = 0; n < 100; n++) host.step({});
});
