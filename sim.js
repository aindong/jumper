// The race: who is where on which wire. No drawing and no browser code. The same seed gives the same race.
const JumperSim = ((R, T, B) => {
  "use strict";
  const STEP = 1 / 120, SPAN = R.SPAN, idle = {};
  const clocks = ["kape", "walis", "kaldero", "boost", "fiesta", "stun", "zap", "afro", "blind", "dark",
    "safe", "sing", "duck", "coyote"];
  const emit = (race, type, r, more) => race.events.push({ type, i:r ? r.i : -1, ...more });

  function create({ seed = 1, entries }) {
    const race = { time:-3.2, rnd:R.random(seed), racers:[], shots:[], taken:{}, crossing:{}, snapped:{},
      events:[], over:false };
    const start = entries.filter(e => e.human).length > 1 ? [1, 3, 0, 4] : [2, 1, 3, 4];
    entries.forEach((e, i) => {
      const wire = T.wire(0, start[i]), t = 1.2 / SPAN;
      const r = { i, key:e.key, human:!!e.human, skill:e.skill ?? .5, s:1.2, x:T.across(wire, t), z:T.height(wire, t),
        v:0, vz:0, mode:"wire", wire, aim:wire, lane:start[i], hop:null, next:0, held:0, coins:0, picked:0, item:null,
        pending:null, roulette:0, second:false, chain:0, finish:null, place:i + 1, band:1, fell:false, bounced:false,
        launched:false, onNet:false, poster:-1, bot:null };
      for (const c of clocks) r[c] = 0;
      race.racers.push(r);
    });
    return race;
  }

  const usable = (race, w, t) => !!w && t <= w.end && race.snapped[w.id] === undefined &&
    !(w.type === "N" && R.net(w.phase, race.time) === "off");
  const spot = s => { const k = Math.min(T.COUNT - 1, Math.floor(s / SPAN)); return [k, s / SPAN - k]; };

  // The next wire over, judged where the hop would come down.
  function beside(race, r, dir) {
    const [k, t] = spot(Math.min(T.LENGTH - .1, r.s + r.v * R.HOP_TIME));
    const path = r.wire.k === k ? r.wire : T.wire(k, r.wire.to);
    const from = path ? T.across(path, t) : R.SLOTS[r.wire.to];
    let best = null, gap = 3.1;
    for (const w of T.wires[k]) {
      if (!usable(race, w, t)) continue;
      const d = (T.across(w, t) - from) * dir;
      if (d > .35 && d < gap) { best = w; gap = d; }
    }
    return best;
  }

  function snap(race, w) {
    if (race.snapped[w.id] !== undefined) return;
    race.snapped[w.id] = race.time;
    emit(race, "snap", null, { wire:w.id });
    for (const r of race.racers) if (r.wire === w) drop(race, r);
  }
  function leave(race, r) {
    const w = r.wire;
    r.wire = null; r.onNet = false;
    if (w && w.type === "D") snap(race, w);
  }
  function enter(race, r, w) {
    r.wire = r.aim = w; r.lane = w.to; r.onNet = w.type === "N";
    if (w.type !== "D") return;
    if (race.crossing[w.id] === undefined) race.crossing[w.id] = r.i;
    else if (race.crossing[w.id] !== r.i) snap(race, w);
  }
  function drop(race, r, up = 0) {
    r.aim = r.wire || r.aim;
    leave(race, r);
    Object.assign(r, { mode:"air", vz:up, fell:true, bounced:false, launched:false, chain:0, coyote:up ? 0 : .16 });
    if (up) r.held = 0;
    emit(race, up ? "flung" : "drop", r);
  }
  function hit(race, r, kind, by) {
    if (r.finish !== null || R.safe(r)) return false;
    if (r.kaldero > 0) { r.kaldero = 0; r.safe = .8; emit(race, "clang", r); return false; }
    Object.assign(r, { held:0, chain:0, kape:0, boost:0 });
    if (kind === "fling") drop(race, r, 6.5);
    else if (kind === "zap") { r.zap = R.time.zap; r.afro = R.time.afro + r.zap; r.safe = r.zap + .9; emit(race, "zap", r); }
    else { r.stun = R.time.stun; r.safe = r.stun + .8; emit(race, "stun", r, { by:by.i }); }
    return true;
  }
  // Wires tied end to end at a pole shake together.
  const tied = (a, b) => a.end === 1 && b.k === a.k + 1 && b.slot === a.to;
  function land(race, r, w, speed) {
    const slam = r.launched && speed >= R.SLAM;
    Object.assign(r, { mode:"wire", vz:0, fell:false, bounced:false, launched:false, z:T.height(w, r.s / SPAN - w.k) });
    emit(race, "land", r, { speed, slam });
    if (slam) for (const o of race.racers)
      if (o !== r && o.mode === "wire" && Math.abs(o.s - r.s) < R.REACH && (o.wire === w || tied(w, o.wire) || tied(o.wire, w))) {
        if (hit(race, o, "fling", r)) emit(race, "talsik", r, { target:o.i });
      }
    enter(race, r, w);
  }
  function jump(race, r, held) {
    const go = R.launch(held);
    leave(race, r);
    Object.assign(r, { mode:"air", vz:go.up, fell:false, coyote:0, launched:go.charge > .3 });
    emit(race, "launch", r, { charge:go.charge, perfect:go.perfect });
    if (!go.perfect) { if (go.charge > .4) r.chain = 0; return; }
    r.boost = R.time.boost * (r.key === "rider" ? 1.35 : 1);
    r.chain++;
    emit(race, "perfect", r, { chain:r.chain });
    if (r.chain >= 5) { r.chain = 0; r.fiesta = R.time.fiesta; }
  }
  function steer(race, r, dir) {
    if (r.mode === "hop") { r.next = dir; return; } // a quick second press waits for the landing
    if (r.mode === "wire") {
      const w = beside(race, r, dir);
      if (!w) return emit(race, "wobble", r, { dir });
      const [k, t] = spot(r.s);
      leave(race, r);
      Object.assign(r, { mode:"hop", held:0, next:0, hop:{ n:0, x:r.x, z:T.height(T.wire(k, w.slot) || w, t), wire:w, dir } });
      r.hop.z = r.z;
      return emit(race, "hop", r, { dir });
    }
    // In the air a swipe changes which wire you come down on.
    const [k, t] = spot(r.s), from = r.aim ? T.across(r.aim, t) : R.SLOTS[r.lane];
    let best = null, gap = 3.1;
    for (const w of T.wires[k]) {
      const d = w ? (T.across(w, t) - from) * dir : 0;
      if (d > .35 && d < gap) { best = w; gap = d; }
    }
    if (best) { r.aim = best; r.lane = best.to; emit(race, "steer", r, { dir }); }
  }
  function use(race, r) {
    const item = r.item, others = race.racers.filter(o => o !== r && o.finish === null);
    r.item = null;
    emit(race, "use", r, { item });
    if (item === "tsinelas") {
      const ahead = others.filter(o => o.s >= r.s).sort((a, b) => a.s - b.s)[0];
      const target = ahead || others.sort((a, b) => b.s - a.s)[0];
      if (target) race.shots.push({ owner:r.i, target:target.i, s:r.s, x:r.x, z:r.z + 1, back:false, age:0 });
    }
    if (item === "kape") r.kape = R.time.kape * (r.key === "rider" ? 1.35 : 1);
    if (item === "kaldero") r.kaldero = R.time.kaldero;
    if (item === "walis") {
      if (r.hop) { r.aim = r.hop.wire; r.hop = null; }
      leave(race, r);
      Object.assign(r, { mode:"fly", walis:R.time.walis, held:0, fell:false, bounced:false, launched:false });
    }
    if (item === "mic") { r.sing = R.time.sing; for (const o of others) hit(race, o, "stun", r); }
    if (item === "tarp") for (const o of others) { o.blind = R.time.tarp; o.poster = r.i; }
    if (item === "brownout") for (const o of others) o.dark = R.time.brownout;
  }

  function act(race, r, want) {
    const busy = r.zap > 0 || r.stun > 0, waiting = race.time < 0;
    if (want.hop && !busy && !waiting) steer(race, r, Math.sign(want.hop));
    const set = r.mode === "wire" || r.coyote > 0;
    if (busy || !set || want.cancel) r.held = 0;
    else if (want.hold) r.held += STEP;
    else if (r.held > 0) { const held = r.held; r.held = 0; if (!waiting) jump(race, r, held); }
    if (want.use && r.item && !busy && !waiting) use(race, r);
  }
  // Coming down, take the wire you aimed at. If it is gone, take one within arm's reach.
  function caught(race, r, k, t, was) {
    let best = null, gap = r.bounced ? 3.2 : 1.75;
    for (const w of usable(race, r.aim, t) ? [r.aim] : T.wires[k]) {
      if (!usable(race, w, t)) continue;
      const h = T.height(w, t), d = Math.abs(T.across(w, t) - r.x);
      if (d < gap && r.z <= h && was >= h - .4) { best = w; gap = d; }
    }
    return best;
  }
  function move(race, r) {
    const slow = r.fell || r.bounced ? (r.key === "puspin" ? .88 : .55) : 1;
    r.v += (R.pace(r) * slow - r.v) * Math.min(1, STEP * 9);
    const before = Math.floor(r.s / SPAN);
    r.s += r.v * STEP;
    if (r.s >= T.LENGTH) {
      leave(race, r);
      Object.assign(r, { mode:"done", vz:3, held:0, hop:null });
      if (race.over) return;
      r.finish = race.time;
      return emit(race, "finish", r, { place:race.racers.filter(o => o.finish !== null).length });
    }
    const [k, t] = spot(r.s), crossed = k !== before;
    if (r.mode === "wire") {
      if (crossed) {
        const slot = r.wire.to, w = T.wire(k, slot);
        leave(race, r);
        if (usable(race, w, t)) enter(race, r, w);
        else { r.aim = w; r.lane = slot; drop(race, r); }
      } else if (!usable(race, r.wire, t)) drop(race, r);
      if (r.mode !== "wire") return;
      r.x = T.across(r.wire, t); r.z = T.height(r.wire, t);
      if (r.wire.spark && R.sparks(r.wire.phase, race.time).some(at => Math.abs(at - t) * SPAN < .55)) hit(race, r, "zap");
      return;
    }
    if (crossed && r.mode !== "hop") { r.lane = r.aim ? r.aim.to : r.lane; r.aim = T.wire(k, r.lane); }
    if (r.mode === "hop") {
      const h = r.hop, n = h.n = Math.min(1, h.n + STEP / R.HOP_TIME), ease = n * n * (3 - 2 * n);
      let w = h.wire;
      if (w.k < k) w = T.wire(k, w.to) || w;
      const at = Math.max(0, r.s / SPAN - w.k);
      r.x = h.x + (T.across(w, at) - h.x) * ease;
      r.z = h.z + (T.height(w, at) - h.z) * ease + .8 * 4 * n * (1 - n);
      if (n < 1 || w.k > k) return; // a wire in the next span is held from its pole on
      r.hop = null;
      if (!usable(race, w, at)) { r.aim = w; return drop(race, r); }
      land(race, r, w, 0);
      if (r.next && r.stun <= 0) steer(race, r, r.next);
      return;
    }
    // The traffic stands in two lanes, so that is where a fall ends.
    const x = r.fell ? (Math.sign(r.x) || 1) * R.TRAFFIC : r.aim ? T.across(r.aim, t) : R.SLOTS[r.lane];
    r.x += (x - r.x) * Math.min(1, STEP * 13);
    const top = T.poles[k].z + (T.poles[k + 1].z - T.poles[k].z) * t;
    if (r.mode === "fly") {
      r.z += (top + 1.9 - r.z) * Math.min(1, STEP * 6);
      if (r.walis <= 0) Object.assign(r, { mode:"air", vz:0, bounced:true });
      return;
    }
    const was = r.z;
    r.vz -= R.GRAVITY * STEP; r.z += r.vz * STEP;
    if (r.vz < 0 && !r.fell) { const w = caught(race, r, k, t, was); if (w) return land(race, r, w, -r.vz); }
    if (r.vz < 0 && r.z <= R.ROOF) {
      Object.assign(r, { z:R.ROOF, vz:Math.sqrt(2 * R.GRAVITY * (top + 1.3 - R.ROOF)), fell:false, bounced:true, launched:false });
      emit(race, "roof", r);
    }
  }
  function grab(race, r) {
    for (const b of T.boxes) {
      if (Math.abs((b.k + b.t) * SPAN - r.s) > .7 || race.taken["b" + b.id] > race.time) continue;
      const w = T.wire(b.k, b.slot);
      if (Math.abs(T.across(w, b.t) - r.x) > .75 || Math.abs(T.height(w, b.t) + 1 - r.z - .65) > 1.5) continue;
      race.taken["b" + b.id] = race.time + 1.4;
      emit(race, "box", r, { box:b.id });
      if (r.item || r.pending) continue;
      r.pending = R.roll(r.place, race.racers.length, race.rnd); r.roulette = R.time.roulette;
    }
    if (r.pending && (r.roulette -= STEP) <= 0) { r.item = r.pending; r.pending = null; r.second = false; emit(race, "item", r, { item:r.item }); }
    for (const c of T.coins) {
      if (Math.abs((c.k + c.t) * SPAN - r.s) > .7 || race.taken[c.id] > race.time) continue;
      const w = T.wire(c.k, c.slot), h = T.height(w, Math.min(c.t, w.end));
      if (Math.abs(T.across(w, c.t) - r.x) > .7 || Math.abs(h + c.up - r.z - .65) > 1.05) continue;
      race.taken[c.id] = race.time + 4;
      const cong = race.racers.find(o => o.key === "cong" && o !== r);
      const cut = !!cong && r.key !== "cong" && R.cut(++r.picked);
      (cut ? cong : r).coins++;
      emit(race, "coin", r, { coin:c.id, cut:cut ? cong.i : -1 });
    }
  }
  // Two people on one wire: the faster one vaults the other, luksong baka style.
  function vault(race) {
    for (const r of race.racers) for (const o of race.racers) {
      const gap = o.s - r.s;
      if (o === r || r.mode !== "wire" || o.mode !== "wire" || r.wire !== o.wire || gap <= 0 || gap > 1.15) continue;
      if (r.v > o.v * 1.02 && r.zap <= 0) {
        leave(race, r);
        Object.assign(r, { mode:"air", vz:5.6, fell:false, launched:false, held:0, boost:Math.max(r.boost, .5) }); o.duck = .45; // enough to land in front
        emit(race, "vault", r, { target:o.i });
      } else r.v = Math.min(r.v, o.v * .96);
    }
  }
  function fly(race, shot) {
    const owner = race.racers[shot.owner], target = race.racers[shot.target];
    if (!shot.back && target.finish !== null) shot.back = true;
    const to = shot.back ? owner : target, d = to.s - shot.s, reach = (24 + (d > 0 ? to.v : -to.v)) * STEP;
    shot.age += STEP;
    shot.s += Math.sign(d) * Math.min(Math.abs(d), Math.max(reach, STEP * 6));
    shot.x += (to.x - shot.x) * STEP * 10; shot.z += (to.z + .8 - shot.z) * STEP * 10;
    if (Math.abs(to.s - shot.s) > .5) return true;
    if (!shot.back) { shot.back = true; if (hit(race, target, "stun", owner)) emit(race, "bonk", owner, { target:target.i }); return true; }
    emit(race, "catch", owner);
    if (owner.key === "nanay" && !owner.second && !owner.item && !owner.pending) { owner.item = "tsinelas"; owner.second = true; }
    return false;
  }
  function coast(r) {
    r.v += (9 - r.v) * STEP * 4;
    r.s = Math.min(T.LENGTH + 13, r.s + r.v * STEP);
    r.vz -= R.GRAVITY * STEP; r.z = Math.max(0, r.z + r.vz * STEP);
    r.x += ((r.place - 2) * 1.3 - r.x) * STEP * 2;
  }
  function step(race, inputs = []) {
    race.time += STEP;
    for (const r of race.racers) for (const c of clocks) if (r[c] > 0) r[c] = Math.max(0, r[c] - STEP);
    const people = race.racers.filter(r => r.human && r.finish === null);
    const pack = people.length ? Math.max(...people.map(r => r.s)) : null;
    for (const r of race.racers) {
      if (r.mode === "done") { if (!r.staged) coast(r); continue; }
      r.band = pack === null ? 1 : Math.max(.9, Math.min(1.1, 1 + (pack - r.s) * .004));
      act(race, r, r.human ? inputs[r.i] || idle : B.think(race, r, { usable, beside, STEP }));
      if (race.time < 0) continue;
      move(race, r);
      if (r.mode !== "done") grab(race, r);
    }
    vault(race);
    race.shots = race.shots.filter(shot => fly(race, shot));
    [...race.racers].sort(R.order).forEach((r, i) => { r.place = i + 1; });
    const left = race.racers.filter(r => r.finish === null);
    if (!race.over && left.length <= 1) { race.over = true; emit(race, "shut", left[0]); }
  }
  // Where someone in the air will come down, for the ring on the wire.
  function forecast(race, r) {
    if (r.mode !== "air" || r.fell) return null;
    const g = { ...r };
    for (let n = 0; n < 2.5 / STEP; n++) {
      const before = Math.floor(g.s / SPAN), was = g.z;
      g.s += g.v * STEP; g.vz -= R.GRAVITY * STEP; g.z += g.vz * STEP;
      if (g.s >= T.LENGTH || g.z < R.ROOF) return null;
      const [k, t] = spot(g.s);
      if (k !== before) { g.lane = g.aim ? g.aim.to : g.lane; g.aim = T.wire(k, g.lane); }
      g.x += ((g.aim ? T.across(g.aim, t) : R.SLOTS[g.lane]) - g.x) * STEP * 13;
      const w = g.vz < 0 ? caught(race, g, k, t, was) : null;
      if (w) return { s:g.s, x:T.across(w, t), z:T.height(w, t), wire:w };
    }
    return null;
  }
  return { STEP, clocks, create, step, usable, beside, forecast, hit, spot, use };
})(...(typeof module !== "undefined"
  ? [require("./rules.js"), require("./track.js"), require("./bots.js")]
  : [JumperRules, JumperTrack, JumperBots]));
if (typeof module !== "undefined") module.exports = JumperSim;
