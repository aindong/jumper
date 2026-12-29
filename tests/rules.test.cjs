const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../rules.js"), T = require("../track.js");

test("holding longer launches higher, and a well-timed release beats them all", () => {
  const tap = R.launch(.03), half = R.launch(.25), perfect = R.launch(R.CHARGE + R.WINDOW / 2), late = R.launch(1.5);
  assert.ok(tap.up < half.up && half.up < late.up && late.up < perfect.up);
  assert.deepEqual([tap.perfect, half.perfect, perfect.perfect, late.perfect], [false, false, true, false]);
  assert.ok(tap.up < R.SLAM && late.up > R.SLAM, "only a real launch can fling people off");
});

test("internet lines warn before they cut out, and come back", () => {
  const seen = [];
  for (let t = 0; t < 13; t += .05) { const now = R.net(0, t); if (seen.at(-1) !== now) seen.push(now); }
  assert.deepEqual(seen, ["on", "warn", "off", "on", "warn", "off", "on"]);
});

test("sparks run back towards the runners", () => {
  const near = R.sparks(0, 1)[0], later = R.sparks(0, 1.5)[0];
  assert.ok(later < near);
  assert.ok(Math.abs((near - later) * R.SPAN - R.SPARK.speed * .5) < 1e-9);
});

test("the back of the race gets the wild boxes and the front never does", () => {
  const rnd = R.random(9), count = place => {
    const seen = {};
    for (let i = 0; i < 4000; i++) { const item = R.roll(place, 4, rnd); seen[item] = (seen[item] || 0) + 1; }
    return seen;
  };
  const first = count(1), last = count(4);
  assert.ok(!first.brownout && !first.walis && !first.tarp);
  assert.ok(last.brownout > 500 && last.walis > 800 && !last.kaldero);
  const all = new Set([1, 2, 3, 4].flatMap(p => Object.keys(count(p))));
  assert.deepEqual([...all].sort(), Object.keys(R.items).sort());
});

test("every third coin is taxed", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(R.cut), [false, false, true, false, false, true]);
});

test("the clock never reaches five until the office shuts", () => {
  assert.equal(R.clock(-2, false), "4:50");
  assert.equal(R.clock(500, false), "4:59");
  assert.equal(R.clock(60, true), "5:00");
});

test("the course is well formed: every wire ends on a real slot and nothing hangs on thin air", () => {
  assert.equal(T.COUNT, 30);
  T.course.forEach(([types, to, extra = {}], k) => {
    assert.equal(types.length, 5, `span ${k}`);
    assert.equal(to.length, 5, `span ${k}`);
    [...types].forEach((letter, slot) => {
      assert.equal(letter === ".", to[slot] === "-", `span ${k} slot ${slot}`);
      if (letter !== ".") assert.ok(+to[slot] >= 0 && +to[slot] <= 4);
    });
    const ends = [...to].filter(c => c !== "-");
    assert.equal(new Set(ends).size, ends.length, `span ${k}: two wires end on one slot`);
    for (const list of Object.values(extra)) for (const slot of list)
      assert.notEqual(types[slot], ".", `span ${k}: something hangs on a missing wire at ${slot}`);
    for (const slot of extra.arc || "") assert.equal(types[slot], "p", `span ${k}: coin arcs belong over a gap`);
    for (const slot of extra.spark || "") assert.equal(types[slot], "P", `span ${k}: only power lines spark`);
  });
});

test("there is always a way on, even with the internet out and every dead cable gone", () => {
  // Walk backwards from the last pole, keeping only the power lines someone can still get home on.
  const reach = (a, b) => Math.abs(a - b) <= 3.1;
  let good = new Set(T.wires[T.COUNT - 1].filter(w => w && w.type === "P").map(w => w.slot));
  for (let k = T.COUNT - 2; k >= 0; k--) {
    const power = T.wires[k].filter(w => w && w.type === "P");
    const lands = w => w.end < 1 ? [...good].some(s => Math.abs(R.SLOTS[s] - R.SLOTS[w.to]) <= 1.75) : good.has(w.to);
    const direct = new Set(power.filter(lands).map(w => w.slot));
    for (let turn = 0; turn < 3; turn++) for (const w of power)
      if (!direct.has(w.slot) && power.some(o => direct.has(o.slot) && reach(T.across(o, .4), T.across(w, .4)))) direct.add(w.slot);
    assert.deepEqual([...direct].sort(), power.map(w => w.slot).sort(), `span ${k}: a power line leads nowhere`);
    good = direct;
  }
});

test("wires are close enough together, and the street bends without a kink", () => {
  for (let k = 0; k <= T.COUNT; k++) for (let s = 0; s < 5; s++) {
    const h = T.at(k, s);
    assert.ok(h > 5.8 && h < 8.8, `pole ${k} slot ${s} hangs at ${h.toFixed(2)}`);
  }
  for (let s = 1; s < T.LENGTH; s += 3) {
    const a = T.world(s - .5, 0), b = T.world(s + .5, 0);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    assert.ok(d > .97 && d < 1.03, `the street stretches at ${s}`);
    let turn = T.heading(s + .5) - T.heading(s - .5);
    assert.ok(Math.abs(turn) < .02, `a kink at ${s}`);
  }
});
