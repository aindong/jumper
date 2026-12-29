const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../rules.js"), T = require("../track.js"), Sim = require("../sim.js"), Bots = require("../bots.js");
const keys = ["nanay", "rider", "puspin", "cong"], P = Sim.STEP;

// Four people who only do what the test tells them to.
function lineup(order = keys) {
  const race = Sim.create({ seed:4, entries:order.map(key => ({ key, human:true })) });
  race.time = 0;
  race.racers.forEach((r, i) => { r.s = 2 + i * 5; r.x = 0; });
  return race;
}
function put(race, i, k, slot, t = .1) {
  const r = race.racers[i], w = T.wire(k, slot);
  Object.assign(r, { s:(k + t) * R.SPAN, wire:w, aim:w, lane:w.to, mode:"wire", x:T.across(w, t), z:T.height(w, t), v:R.RUN,
    onNet:w.type === "N", fell:false, bounced:false, launched:false });
  return r;
}
function run(race, seconds, inputs = []) {
  const seen = [];
  for (let n = Math.round(seconds / P); n > 0; n--) {
    Sim.step(race, inputs.map(i => typeof i === "function" ? i(race) : i));
    seen.push(...race.events.splice(0));
  }
  return seen;
}
const find = (types, spark) => {
  for (let k = 2; k < T.COUNT - 1; k++) for (const w of T.wires[k])
    if (w && w.type === types && w.end === 1 && !!w.spark === !!spark) return w;
};
const has = (seen, type, i) => seen.some(e => e.type === type && (i === undefined || e.i === i));
const apart = race => race.racers.forEach((r, i) => put(race, i, 0, i + (i > 1 ? 1 : 0), .05));

test("the same seed runs the same race, and another seed does not", () => {
  const go = seed => {
    const race = Sim.create({ seed, entries:keys.map((key, i) => ({ key, human:false, skill:.2 + i * .2 })) });
    for (let n = 0; n < 6000; n++) { Sim.step(race); race.events.length = 0; }
    return race.racers.map(r => [r.s, r.coins, r.item, r.finish]);
  };
  assert.deepEqual(go(7), go(7));
  assert.notDeepEqual(go(7), go(8));
});

test("nobody moves before Takbo, and after it everyone runs without touching anything", () => {
  const race = Sim.create({ seed:1, entries:keys.map(key => ({ key, human:true })) });
  run(race, 3, [{ hold:true }]);
  assert.ok(race.racers.every(r => r.s === 1.2));
  run(race, 1.5);
  assert.ok(race.racers.every(r => r.s > 6));
});

test("a swipe takes you one wire over, and to no wire at all if there is none", () => {
  const race = lineup();
  apart(race);
  const r = put(race, 0, 1, 2, .1), once = { hop:1 };
  Sim.step(race, [once]);
  run(race, .5);
  assert.equal(r.wire.slot, 3);
  const edge = put(race, 1, 1, 4, .1);
  Sim.step(race, [{}, { hop:1 }]);
  assert.ok(has(race.events, "wobble", 1));
  assert.equal(edge.mode, "wire");
});

test("hold bends the wire, letting go launches, and good timing is worth a boost", () => {
  const go = held => {
    const race = lineup();
    apart(race);
    const r = put(race, 0, 1, 2, .05);
    run(race, held, [{ hold:true }]);
    const before = r.z, seen = run(race, .6);
    return { up:r.z - before, r, seen };
  };
  const small = go(.2), good = go(R.CHARGE + .08), late = go(1.1);
  assert.ok(small.up < good.up);
  assert.ok(has(good.seen, "perfect", 0) && good.r.boost > 0 && good.r.chain === 1);
  assert.ok(!has(small.seen, "perfect") && !has(late.seen, "perfect") && late.r.chain === 0);
});

test("five perfect launches in a row start a fiesta", () => {
  const race = lineup(), r = race.racers[0];
  apart(race);
  for (let n = 0; n < 5; n++) { put(race, 0, 1, 2, .05); run(race, .58, [{ hold:true }]); Sim.step(race, [{}]); }
  assert.ok(r.fiesta > 4 && R.safe(r));
});

test("a live wire zaps you into a skeleton with an afro, unless you hop the spark", () => {
  const w = find("P", true), meet = race => {
    // Wait for a spark a little way ahead of the runner.
    const r = put(race, 0, w.k, w.slot, .1);
    while (!R.sparks(w.phase, race.time).some(t => t > .45 && t < .5)) race.time += P;
    return r;
  };
  let race = lineup(); apart(race);
  let r = meet(race), seen = run(race, .8);
  assert.ok(has(seen, "zap", 0) && r.afro > 3);
  race = lineup(); apart(race);
  r = meet(race);
  seen = run(race, .8, [now => ({ hold:R.sparks(w.phase, now.time).some(t => { const d = (w.k + t) * R.SPAN - now.racers[0].s; return d > 3.2 && d < 4.6; }) })]);
  assert.ok(has(seen, "launch", 0) && !has(seen, "zap", 0));
});

test("internet is the fast lane until it cuts out, and a fall bounces you back off a jeepney", () => {
  const w = find("N"), race = lineup();
  apart(race);
  const r = put(race, 0, w.k, w.slot, .05), other = put(race, 1, w.k, T.wires[w.k].find(o => o && o.type === "P").slot, .05);
  while (R.net(w.phase, race.time) !== "warn") race.time += P;
  r.v = other.v = 0;
  const from = r.s - other.s;
  run(race, .5);
  assert.ok(r.s - other.s > from + .3, "internet should be faster");
  Object.assign(r, put(race, 0, w.k, w.slot, .1));
  const seen = run(race, 3.5);
  assert.ok(has(seen, "drop", 0) && has(seen, "roof", 0) && has(seen, "land", 0));
  assert.ok(r.z > 5);
});

test("a dead cable holds one runner and then it is gone", () => {
  const w = find("D"), race = lineup();
  apart(race);
  const r = put(race, 0, w.k, w.slot, .9);
  race.crossing[w.id] = 0;
  run(race, .5);
  assert.notEqual(race.snapped[w.id], undefined);
  assert.equal(Sim.usable(race, w, .2), false);
  assert.equal(r.fell, false, "the first one across is fine");
  const pair = lineup(); apart(pair);
  put(pair, 0, w.k, w.slot, .4); pair.crossing[w.id] = 0;
  const second = put(pair, 1, w.k, w.slot, .3);
  Object.assign(second, { mode:"air", wire:null, z:second.z + .5, vz:-3 });
  assert.equal(run(pair, .4).filter(e => e.type === "drop").length, 2, "two on a dead cable both go down");
});

test("a hard landing flings everyone else off that wire, and only that wire", () => {
  const race = lineup(["rider", "puspin", "cong", "nanay"]);
  const slam = (vz, extra = {}) => {
    const r = put(race, 0, 3, 2, .3), same = put(race, 1, 3, 2, .5), next = put(race, 2, 3, 3, .3);
    for (const o of [r, same, next]) o.safe = 0;
    Object.assign(same, extra);
    Object.assign(r, { mode:"air", wire:null, z:r.z + .3, vz, launched:true });
    const seen = run(race, .1);
    return { seen, same, next };
  };
  const hard = slam(-10);
  assert.ok(has(hard.seen, "talsik", 0) && hard.same.fell && hard.same.mode === "air" && hard.next.mode === "wire");
  assert.ok(!has(slam(-3).seen, "talsik"), "a soft landing is polite");
  const pot = slam(-10, { kaldero:5 });
  assert.ok(has(pot.seen, "clang", 1) && pot.same.mode === "wire" && pot.same.kaldero === 0, "the pot takes the hit");
  assert.ok(!has(slam(-10, { fiesta:2 }).seen, "talsik"), "nobody stops a fiesta");
});

const holding = (item, order) => {
  const race = lineup(order);
  race.racers.forEach((r, i) => put(race, i, 4 - i, 3, .1));
  race.racers[1].item = item;
  Sim.step(race, [{}, { use:true }]);
  return race;
};
test("tsinelas hits the runner ahead and flies back; Nanay gets to throw it twice", () => {
  let race = holding("tsinelas", ["rider", "nanay", "puspin", "cong"]);
  let seen = [...race.events.splice(0), ...run(race, 3)];
  assert.ok(has(seen, "stun", 0) && has(seen, "bonk", 1) && has(seen, "catch", 1));
  assert.equal(race.shots.length, 0);
  assert.equal(race.racers[1].item, "tsinelas");
  Sim.step(race, [{}, { use:true }]);
  run(race, 4);
  assert.notEqual(race.racers[1].second && race.racers[1].item, "tsinelas");
});
test("kape sprints, walis flies over trouble, kaldero waits for a hit", () => {
  let race = holding("kape"), r = race.racers[1];
  run(race, .5);
  assert.ok(r.v > R.RUN * 1.3);
  race = holding("walis"); r = race.racers[1];
  run(race, 1);
  assert.equal(r.mode, "fly");
  assert.ok(R.safe(r) && r.z > 7.8);
  run(race, 4);
  assert.notEqual(r.mode, "fly");
  race = holding("kaldero"); r = race.racers[1];
  assert.ok(r.kaldero > 11);
  assert.equal(Sim.hit(race, r, "stun", race.racers[0]), false);
  assert.equal(r.kaldero, 0);
});
test("the videoke mic, the tarp and the brownout hit everyone but you", () => {
  let race = holding("mic");
  assert.deepEqual(race.racers.map(r => r.stun > 0), [true, false, true, true]);
  race = holding("tarp");
  assert.deepEqual(race.racers.map(r => r.blind > 0 && r.poster === 1), [true, false, true, true]);
  race = holding("brownout");
  assert.deepEqual(race.racers.map(r => r.dark > 0), [true, false, true, true]);
});

test("the congressman gets every third coin the others pick up", () => {
  const race = lineup(), cong = race.racers[3], r = race.racers[0];
  apart(race);
  const c = T.coins.find(o => T.wire(o.k, o.slot).end === 1 && o.up < 1);
  put(race, 0, c.k, c.slot, c.t - .02);
  run(race, 1.1);
  assert.ok(r.picked >= 4);
  assert.equal(cong.coins, Math.floor(r.picked / 3));
  assert.equal(r.coins, r.picked - cong.coins);
});

test("a fast runner vaults a slow one on the same wire", () => {
  const race = lineup();
  apart(race);
  put(race, 0, 1, 2, .2); const slow = put(race, 1, 1, 2, .26);
  race.racers[0].kape = 2; slow.stun = 1;
  const seen = run(race, .8);
  assert.ok(has(seen, "vault", 0) && race.racers[0].s > slow.s);
});

test("a vault carries the faster runner past instead of over and over", () => {
  const race = lineup(), w = T.wire(0, 2);
  [3, 4.1].forEach((s, i) => Object.assign(race.racers[i], { s, wire:w, aim:w, lane:2, x:0, z:T.height(w, s / R.SPAN), v:R.RUN }));
  for (const r of race.racers.slice(2)) r.s = 200;
  race.racers[0].coins = 10;
  assert.equal(run(race, 2).filter(e => e.type === "vault").length, 1);
  assert.ok(race.racers[0].s > race.racers[1].s);
});

test("two quick presses cross two wires", () => {
  const race = lineup(); apart(race);
  const r = put(race, 0, 1, 1, .1), press = { hop:1 };
  Sim.step(race, [press]); run(race, .15); Sim.step(race, [press]); run(race, .8);
  assert.equal(r.lane, 3);
});

test("a hop that comes down just before a pole still lands", () => {
  const race = lineup(), w = T.wire(4, 3); apart(race);
  const r = Object.assign(put(race, 0, 4, 3, .8), { v:R.RUN * 1.34 });
  Sim.step(race, [{ hop:1 }]);
  assert.ok(w && !has(run(race, .6), "drop", 0) && r.wire);
});

test("a hard landing carries on past the pole", () => {
  const race = lineup(), w = T.wire(0, 2), next = T.wire(1, w.to), [a, b] = race.racers;
  for (const o of race.racers.slice(2)) o.s = 200;
  Object.assign(put(race, 1, 1, w.to, .08), { v:0 });
  Object.assign(put(race, 0, 0, 2, .88), { mode:"air", launched:true, wire:null, vz:-11 }).z += .3;
  assert.ok(next && run(race, .1).some(e => e.type === "talsik" && e.i === a.i && e.target === b.i));
});

test("a fall ends over one of the two lanes of traffic, never between them", () => {
  for (const [k, slot] of [[5, 0], [5, 2], [5, 4]]) {
    const race = lineup(); apart(race);
    const r = put(race, 0, k, slot, .5);
    for (let n = 0; n < 3 / P && !race.events.some(e => e.type === "roof"); n++) { race.events.length = 0; Sim.step(race); }
    assert.ok(Math.abs(Math.abs(r.x) - R.TRAFFIC) < .1, `slot ${slot} came down at ${r.x}`);
  }
});

test("three get to pay and the last one is disconnected", () => {
  const race = Sim.create({ seed:3, entries:keys.map((key, i) => ({ key, human:false, skill:.3 + i * .1 })) });
  let shut = null;
  for (let n = 0; n < 120 / P && !race.over; n++) { Sim.step(race); shut = race.events.find(e => e.type === "shut") || shut; race.events.length = 0; }
  assert.ok(race.over && race.time > 45 && race.time < 80, `a race takes about a minute, not ${race.time.toFixed(0)} s`);
  const last = race.racers.filter(r => r.finish === null);
  assert.equal(last.length, 1);
  assert.equal(last[0].place, 4);
  assert.equal(shut.i, last[0].i);
});

test("a newcomer wins a fair share of first races and rarely comes last", () => {
  const places = [0, 0, 0, 0], help = { usable:Sim.usable, beside:Sim.beside, STEP:P };
  for (let i = 0; i < 40; i++) {
    const order = [...keys.slice(i % 4), ...keys.slice(0, i % 4)];
    const race = Sim.create({ seed:i * 7919 + 3, entries:order.map((key, n) => ({ key, human:n === 0, skill:n ? R.rivals(0)[n - 1] : .35 })) });
    for (let n = 0; n < 120 / P && !race.over; n++) {
      const me = race.racers[0];
      Sim.step(race, [me.finish === null ? Bots.think(race, me, help) : {}]);
      race.events.length = 0;
    }
    places[race.racers[0].place - 1]++;
  }
  assert.ok(places[0] >= 10 && places[0] <= 26, `wins ${places.join("/")}`);
  assert.ok(places[3] <= 12, `last ${places.join("/")}`);
});
