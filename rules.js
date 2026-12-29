// The numbers and rules a race is tuned with. No drawing and no browser code.
const JumperRules = (() => {
  "use strict";
  const SPAN = 24;                          // metres from pole to pole
  const SLOTS = [-2.8, -1.4, 0, 1.4, 2.8];  // where wires hang on a pole, across the street
  const RUN = 11.5, GRAVITY = 22, ROOF = 2.45, TRAFFIC = 1.75;
  const HOP_TIME = .34, TAP = 5.2, FULL = 10.6, PERFECT = 12.1;
  const CHARGE = .5, WINDOW = .2;           // seconds to bend a wire fully, then to let go perfectly
  const SLAM = 7.8;                         // landing speed that flings everyone else off the wire
  const REACH = 10;                         // metres of wire a slam travels along
  const NET = { on:3.6, warn:1.1, off:1.7 };
  const SPARK = { speed:8, every:2.5 };

  const racers = {
    nanay:  { name:"Nanay",  perk:"Dalawang bato ang tsinelas",  pace:1 },
    rider:  { name:"Rider",  perk:"Mas mahaba ang kape at boost", pace:1 },
    puspin: { name:"Puspin", perk:"Pag nahulog, halos di bumabagal", pace:1 },
    cong:   { name:"Cong",   perk:"May kaltas sa barya ng lahat", pace:.985 }
  };
  // Odds by place. The further back you are, the wilder the box.
  const items = {
    tsinelas:[3,4,3,1], kaldero:[4,2,1,0], mic:[2,2,2,1], kape:[1,2,3,3],
    tarp:[0,2,3,2], walis:[0,0,2,4], brownout:[0,0,1,3]
  };
  const time = { kape:2.6, walis:3.4, kaldero:12, sing:1, tarp:3.2, brownout:4.5, zap:.85, afro:5,
    stun:.9, boost:1.1, fiesta:4.5, roulette:.8 };
  const chain = ["", "AYOS!", "LUPET!", "GRABE!", "HALIMAW!", "FIESTA!"];

  function random(seed) {
    const next = () => { next.n = (Math.imul(next.n, 1664525) + 1013904223) >>> 0; return next.n / 4294967296; };
    next.n = seed >>> 0;
    return next;
  }
  function roll(place, total, rnd) {
    // A race of two still uses the whole table, from first to last.
    const column = Math.round((place - 1) / Math.max(1, total - 1) * 3);
    const names = Object.keys(items);
    let n = rnd() * names.reduce((sum, k) => sum + items[k][column], 0);
    for (const name of names) if ((n -= items[name][column]) < 0) return name;
    return "tsinelas";
  }
  // Holding fills the charge; a short window right after it is full counts as perfect.
  function launch(held) {
    const charge = Math.min(1, held / CHARGE);
    const perfect = held >= CHARGE && held <= CHARGE + WINDOW;
    if (perfect) return { up:PERFECT, charge, perfect };
    const full = held > CHARGE + WINDOW ? .86 : charge;
    return { up:TAP + (FULL - TAP) * full, charge:full, perfect };
  }
  function net(phase, t) {
    const n = (((t + phase) % 6.4) + 6.4) % 6.4;
    return n < NET.on ? "on" : n < NET.on + NET.warn ? "warn" : "off";
  }
  // Where the sparks are along one span, counted back from its far pole.
  function sparks(phase, t) {
    const first = (((t + phase) % SPARK.every) + SPARK.every) % SPARK.every;
    const out = [];
    for (let age = first; age * SPARK.speed < SPAN; age += SPARK.every) out.push(1 - age * SPARK.speed / SPAN);
    return out;
  }
  // Every third coin anyone else picks up goes to the congressman.
  const cut = picked => picked % 3 === 0;
  function pace(r) {
    let v = RUN * racers[r.key].pace * (1 + Math.min(20, r.coins) * .004);
    if (r.kape > 0) v *= 1.45;
    if (r.walis > 0) v *= 1.32;
    if (r.boost > 0) v *= 1.34;
    if (r.fiesta > 0) v *= 1.28;
    if (r.onNet) v *= 1.24;
    if (r.held > 0) v *= .94;
    if (r.zap > 0) return v * .12;
    if (r.stun > 0) v *= .55;
    if (!r.human && r.blind > 0) v *= .8;
    if (!r.human && r.dark > 0) v *= .78;
    return r.human ? v : v * r.band;
  }
  const safe = r => r.walis > 0 || r.fiesta > 0 || r.safe > 0;
  function order(a, b) {
    if (a.finish !== null || b.finish !== null) return (a.finish ?? Infinity) - (b.finish ?? Infinity);
    return b.s - a.s;
  }
  // How good the three neighbours are. They get better as you win.
  const rivals = level => [.1, .22, .36].map(n => Math.max(.05, Math.min(.95, n + level * .09)));
  const peso = coins => "₱" + (coins * 20).toLocaleString("en-US");
  // The office shuts at five. Race seconds are shown as a clock that always just makes it.
  function clock(t, shut) {
    if (shut) return "5:00";
    return "4:" + String(Math.min(59, 50 + Math.floor(Math.max(0, t) / 7.2))).padStart(2, "0");
  }
  return { SPAN, SLOTS, RUN, GRAVITY, ROOF, TRAFFIC, HOP_TIME, CHARGE, WINDOW, SLAM, REACH, NET, SPARK,
    racers, items, time, chain, random, roll, launch, net, sparks, cut, pace, safe, order, rivals, peso, clock };
})();
if (typeof module !== "undefined") module.exports = JumperRules;
