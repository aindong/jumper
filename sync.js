// Keeps one race the same on several computers. The host's race is the real one. A guest runs a copy a moment ahead of
// it, so buttons answer at once, and puts the copy right whenever the host says where everyone really was.
const JumperSync = ((R, T, Sim) => {
  "use strict";
  const MEMORY = 1024, REPEAT = 60;         // ticks of buttons a guest remembers, and how many each message repeats
  const floats = ["s", "x", "z", "v", "vz", "held", "roulette", "band", ...Sim.clocks];
  const counts = { next:[-1, 1], lane:[0, 4], coins:[0, 999], picked:[0, 999], chain:[0, 5], place:[1, 4], poster:[-1, 3] };
  const flags = ["human", "second", "fell", "bounced", "launched", "onNet"], modes = ["air", "wire", "hop", "fly", "done"], items = Object.keys(R.items);

  // A race as plain numbers. Always rounded down: someone just short of a pole must not arrive past it.
  const trim = v => Math.floor(v * 1e4) / 1e4, id = w => w ? w.id : -1;
  function capture(race) {
    return [race.time, race.rnd.n, +race.over, race.racers.map(r => [floats.map(k => trim(r[k])), Object.keys(counts).map(k => r[k]),
      flags.reduce((sum, k, i) => sum + (r[k] ? 1 << i : 0), 0), modes.indexOf(r.mode), items.indexOf(r.item), items.indexOf(r.pending), id(r.wire), id(r.aim), r.finish,
      r.hop && [trim(r.hop.n), trim(r.hop.x), trim(r.hop.z), id(r.hop.wire), r.hop.dir], r.bot && [trim(r.bot.hold), trim(r.bot.wait), trim(r.bot.use)]]),
    race.shots.map(o => [o.owner, o.target, +o.back, trim(o.s), trim(o.x), trim(o.z), trim(o.age)]),
    Object.entries(race.taken).filter(o => o[1] > race.time - .3).map(([k, at]) => [k, trim(at)]), race.crossing, race.snapped];
  }

  // What comes over the network was written by someone else's browser. Only plain numbers within range get through.
  const list = v => Array.isArray(v) ? v : [], num = (v, low = -1e5, high = 1e5) => Math.min(high, Math.max(low, typeof v === "number" ? v : 0));
  const int = (v, low, high) => Math.round(num(v, low, high)), wire = v => typeof v === "number" && T.wires[Math.floor(v / 5)]?.[v % 5] || null;
  const table = v => Object.fromEntries(Object.entries(Object(v)).slice(0, 400).map(([k, n]) => [k, num(n)]));
  function restore(race, state) {
    const [time, dice, over, racers, shots, taken, crossing, snapped] = list(state);
    race.time = num(time, -9, 999); race.rnd.n = num(dice, 0, 2 ** 32 - 1) >>> 0; race.over = over === 1;
    list(racers).slice(0, race.racers.length).forEach((o, i) => {
      const r = race.racers[i], [f, c, bits, mode, item, pending, on, aim, finish, hop, bot] = list(o), w = wire(list(hop)[3]);
      floats.forEach((k, n) => { r[k] = num(list(f)[n]); });
      Object.entries(counts).forEach(([k, [low, high]], n) => { r[k] = int(list(c)[n], low, high); });
      flags.forEach((k, n) => { r[k] = !!(num(bits) >> n & 1); });
      Object.assign(r, { s:num(r.s, 0, T.LENGTH + 20), wire:wire(on), aim:wire(aim), item:items[int(item, -1, 99)] || null, pending:items[int(pending, -1, 99)] || null, finish:typeof finish === "number" ? finish : null,
        hop:w && { n:num(hop[0], 0, 1), x:num(hop[1]), z:num(hop[2]), wire:w, dir:int(hop[4], -1, 1) }, bot:Array.isArray(bot) ? { hold:num(bot[0]), wait:num(bot[1]), use:num(bot[2]) } : null });
      r.mode = modes[int(mode, 0, 4)];
      if (r.mode === "wire" && !r.wire || r.mode === "hop" && !r.hop) r.mode = "air";
    });
    const last = race.racers.length - 1;
    race.shots = list(shots).slice(0, 12).map(list).map(o => ({ owner:int(o[0], 0, last), target:int(o[1], 0, last), back:o[2] === 1, s:num(o[3], 0, T.LENGTH + 20), x:num(o[4]), z:num(o[5]), age:num(o[6]) }));
    race.taken = table(Object.fromEntries(list(taken).map(o => list(o).slice(0, 2)).filter(o => o.length === 2)));
    race.crossing = table(crossing); race.snapped = table(snapped);
  }
  const marks = { by:[0, 3], target:[0, 3], cut:[-1, 3], coin:[0, T.coins.length - 1], box:[0, T.boxes.length - 1], wire:[0, T.COUNT * 5 - 1], chain:[1, 5], place:[1, 4], dir:[-1, 1] };
  function fair(e, race) {
    const o = { type:String(e?.type), i:int(e?.i, -1, race.racers.length - 1), speed:num(e?.speed, 0, 40), charge:num(e?.charge, 0, 1), slam:e?.slam === true, perfect:e?.perfect === true, item:items.includes(e?.item) ? e.item : null };
    for (const k in marks) o[k] = int(e?.[k], ...marks[k]);
    const whole = o.type === "snap" ? wire(o.wire) : o.type === "shut" || o.i >= 0 && (o.item || o.type !== "use" && o.type !== "item");
    return whole ? o : null;
  }

  // One tick of buttons as a small number.
  const pack = w => (w.hold ? 1 : 0) | (w.hop < 0 ? 2 : w.hop > 0 ? 4 : 0) | (w.use ? 8 : 0) | (w.cancel ? 16 : 0);
  const press = m => ({ hold:!!(m & 1), hop:m & 2 ? -1 : m & 4 ? 1 : 0, use:!!(m & 8), cancel:!!(m & 16) });

  // The host, who is racer 0. hear: a guest's buttons. tell: the news, the same for every guest.
  function lead(race) {
    const lines = race.racers.map(() => ({ keys:[], last:0, hold:0, quiet:0, owe:0, spare:99 }));
    let n = 0, news = [];
    function hear(i, last, text) {
      const l = lines[i], all = String(text).slice(-REPEAT); last = int(last, 0, n + MEMORY);
      [...all].forEach((c, j) => { const at = last - all.length + 1 + j; if (at > l.last) l.keys.push([l.last = at, parseInt(c, 32) & 31]); });
    }
    // A press that comes late still counts. The line catches up over the ticks where nothing changed, and a wire is let
    // go after as long as the guest really held it, or a perfect launch would depend on the connection.
    function next(i) {
      const l = lines[i], r = race.racers[i];
      let m = null, held = 0;
      while (l.keys.length && l.keys[0][0] <= n) { m = l.keys.shift()[1]; held += m & 1; if (m !== l.hold) break; }
      l.spare = Math.min(l.spare, l.last - n); l.quiet = m === null ? l.quiet + 1 : 0;
      if (m === null) m = l.quiet < 60 ? l.hold : 16;
      if (!r.held) l.owe = 0; else if (m & 1) l.owe += 1 - held; else r.held = Math.max(Sim.STEP, r.held - l.owe * Sim.STEP);
      l.hold = m & 1;
      return press(m);
    }
    function step(want) {
      n++;
      Sim.step(race, race.racers.map(r => r.i === 0 ? want : r.human ? next(r.i) : undefined));
      for (const e of race.events) news.push([n, e]);
    }
    function tell() {
      const spare = lines.map(l => l.spare);
      for (const l of lines) l.spare = 99;
      return { n, s:capture(race), e:news.splice(0), l:spare };
    }
    return { hear, step, tell, rate:1, get n() { return n; } };
  }

  // A guest, who is racer `me`. ahead: how many ticks the host's news and our answer take on the road.
  function follow(race, me, ahead = 0) {
    const keys = new Uint8Array(MEMORY), drift = race.racers.map(() => [0, 0, 0]), played = [];
    let n = 0, heard = 0, tight = 3, rate = 1, rest = 0, over = false, home = race.racers.map(() => null);
    // The others' buttons are not known yet. Whoever bends a wire is taken to go on bending it, and only the host says who made it.
    function run(m) {
      Sim.step(race, race.racers.map(r => r.i === me ? press(m) : { hold:r.held > 0 }));
      race.over = over; race.racers.forEach((r, i) => { r.finish = home[i]; });
    }
    function step(want) {
      run(keys[++n % MEMORY] = pack(want));
      race.events = race.events.filter(e => e.type !== "finish" && e.type !== "shut");
      for (const e of race.events) played.push([n, e]);
    }
    const same = (a, b) => a.type === b.type && a.i === b.i && ["coin", "wire", "target"].every(k => a[k] === undefined || a[k] === b[k]);
    // Takes the host's word and gives back what happened that we have not shown yet.
    function take(m) {
      const at = int(m.n, 0, 1e6), late = [];
      for (const o of list(m.e).map(list)) {
        const e = fair(o[1], race), k = e ? played.findIndex(p => Math.abs(p[0] - o[0]) < 60 && same(p[1], e)) : 0;
        if (k < 0) late.push(e); else if (e) played.splice(k, 1);
      }
      while (played.length && played[0][0] < at - 120) played.shift();
      if (at <= heard || over) return late;
      heard = at;
      const before = race.racers.map(r => [r.s, r.x, r.z]);
      restore(race, m.s); over = race.over; home = race.racers.map(r => r.finish);
      if (n < at || n - at > MEMORY / 2) n = at;
      for (let k = at + 1; k <= n; k++) run(keys[k % MEMORY]);
      race.events.length = 0;
      race.racers.forEach((r, i) => { const d = drift[i]; [r.s, r.x, r.z].forEach((v, j) => { d[j] += before[i][j] - v; }); if (Math.hypot(...d) > 6) d.fill(0); });
      // Run a little faster or slower, so that our buttons reach the host just before it needs them.
      tight = Math.min(int(list(m.l)[me], -999, 99), tight + .25); rate = Math.min(1.1, Math.max(.9, 1 + (3 - tight) * .004));
      if (tight < -36 && at > rest && !over) { for (rest = n + 120; tight < 3; tight++) { step(press(keys[n % MEMORY] & 1)); late.push(...race.events.splice(0)); } }
      return late;
    }
    // A correction is shown as a quick slide, not as a jump.
    function show(dt, draw) {
      const real = race.racers.map(r => [r.s, r.x, r.z]), k = Math.exp(-11 * dt);
      race.racers.forEach((r, i) => { const d = drift[i]; d.forEach((v, j) => { d[j] = v * k; }); r.s += d[0]; r.x += d[1]; r.z += d[2]; });
      draw();
      race.racers.forEach((r, i) => { [r.s, r.x, r.z] = real[i]; });
    }
    for (let k = 0; k < ahead; k++) step({});
    return { step, take, show, drift, recent:() => Array.from({ length:REPEAT }, (_, j) => keys[(n - REPEAT + 1 + j + MEMORY) % MEMORY].toString(32)).join(""), get n() { return n; }, get rate() { return rate; }, get over() { return over; } };
  }
  return { capture, restore, fair, lead, follow };
})(...(typeof module !== "undefined" ? [require("./rules.js"), require("./track.js"), require("./sim.js")] : [JumperRules, JumperTrack, JumperSim]));
if (typeof module !== "undefined") module.exports = JumperSync;
