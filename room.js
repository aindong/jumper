// A room for up to four players. Whoever makes it is the host: that browser seats people and runs the real race.
const JumperRoom = ((R, Sim, Sync, Net) => {
  "use strict";
  const VERSION = 1;                        // raise this when a race or a message changes, so that an old page asks to be refreshed
  const KEYS = Object.keys(R.racers), SEATS = 4, stages = ["lobby", "race", "end"];

  // on: enter(), change(), go(plan) → race, wait(why), out(why, racing, code)
  function create(on) {
    let net, host, code, me, stage, seats, sync, race, mine, game, told, turn, late;
    function clear() { net = sync = race = null; host = false; code = stage = ""; me = mine = -1; seats = []; game = told = turn = 0; late = []; }
    clear();
    const key = () => seats[me]?.key, others = () => Object.fromEntries(seats.map((s, i) => [i, s?.key]).filter(([i, k]) => k && i !== me));
    const free = () => KEYS.filter(k => !seats.some(s => s?.key === k));
    function leave() { const n = net; clear(); n?.stop(); }
    // The race is ours alone from here: the others' places go to neighbours.
    function lost(bye) { const racing = !!sync && !sync.over, c = code; if (racing) for (const r of race.racers) if (r.i !== mine) r.human = false; leave(); on.out(bye ? "gone" : "lost", racing, c); }

    // The host's side
    const tell = m => seats.forEach((s, i) => { if (s && i) net.say(s.id, m(s, i)); });
    function news() { turn++; tell((_, i) => ({ t:"room", v:turn, you:i, keys:seats.map(s => s ? s.key : null), stage })); on.change(); }
    function hear(id, m) {
      const i = seats.findIndex(s => s && s.id === id);
      if (m.t === "hi" && i < 0) {
        const seat = seats.indexOf(null), no = m.v !== VERSION ? "version" : seat < 0 ? "full" : "";
        if (no) { const n = net; n.say(id, { t:"no", why:no }); return setTimeout(() => n.drop(id), 2000); } // messages may overtake each other: the goodbye waits
        seats[seat] = { id, key:free().includes(m.key) ? m.key : free()[0], racer:0 }; return news();
      }
      if (i < 1) return;
      if (m.t === "pick") { if (free().includes(m.key)) seats[i].key = m.key; news(); } // also when it was just taken: the guest already shows it
      if (m.t === "keys" && m.g === game && sync && seats[i].racer) sync.hear(seats[i].racer, m.n, m.k);
    }
    function gone(id) { const i = seats.findIndex(s => s && s.id === id); if (i < 1) return; if (sync && seats[i].racer) race.racers[seats[i].racer].human = false; seats[i] = null; news(); }
    function open(first) {
      leave(); host = true;
      net = Net.host({ open(c) { code = c; me = 0; stage = "lobby"; seats = Array(SEATS).fill(null); seats[0] = { id:0, key:first, racer:0 }; on.enter(); }, data:hear, leave:gone, fail(why) { leave(); on.out(why, false); } });
    }
    function go(skills) {
      const people = seats.filter(Boolean), rest = free().map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]);
      const entries = [...people.map(s => ({ key:s.key, human:true })), ...rest.map(([, k], i) => ({ key:k, human:false, skill:skills[i] }))], seed = Math.floor(Math.random() * 2 ** 31);
      people.forEach((s, i) => { s.racer = i; });
      game++; turn++; told = 0; mine = 0; stage = "race"; tell(s => ({ t:"go", v:turn, g:game, seed, entries, you:s.racer }));
      race = on.go({ seed, entries, me:0 }); sync = Sync.lead(race);
    }

    // A guest's side. Everything in these messages is checked, because anyone can write a page that calls itself a host.
    function listen(m) {
      if (m.t === "no") { leave(); on.out(["full", "version"].includes(m.why) ? m.why : "gone", false); }
      if (m.t === "room" && m.v > turn && stages.includes(m.stage) && Array.isArray(m.keys)) {
        const first = !stage; turn = m.v; stage = m.stage; me = Math.min(SEATS - 1, Math.max(1, Math.round(m.you) || 1)); seats = Array.from({ length:SEATS }, (_, i) => KEYS.includes(m.keys[i]) ? { key:m.keys[i] } : null);
        first ? on.enter() : on.change();
      }
      if (m.t === "go" && m.g > game && Array.isArray(m.entries) && m.entries.length === SEATS && KEYS.every(k => m.entries.filter(e => e?.key === k).length === 1)) {
        mine = m.entries.findIndex((e, i) => i === m.you); if (mine < 1) return;
        const entries = m.entries.map(e => ({ key:e.key, human:e.human === true, skill:Number(e.skill) || .5 }));
        game = m.g; turn = Math.max(turn, Number(m.v) || 0); told = 0; late = []; stage = "race"; race = on.go({ seed:Number(m.seed) || 1, entries, me:mine }); sync = Sync.follow(race, mine, Math.round(net.lag / Sim.STEP) + 4);
      }
      if (m.t === "now" && m.g === game && sync) late.push(...sync.take(m));
    }
    function enter(c, first) {
      leave(); code = c;
      net = Net.join(c, { open() { net.say({ t:"hi", v:VERSION, key:first }); }, wait:on.wait, data:listen, end:lost });
    }

    function pick(k) { if (!free().includes(k)) return; if (host) { seats[0].key = k; news(); } else net.say({ t:"pick", key:k }); }
    // After every frame: the host tells everyone where they are twenty times a second, a guest says what was pressed.
    function flush() {
      if (!sync) return;
      if (!host) { if (sync.n - told >= 3 && !sync.over) { told = sync.n; net.say({ t:"keys", g:game, n:sync.n, k:sync.recent() }); } return; }
      if (sync.n - told < 6 && !race.over) return;
      told = sync.n; const m = { t:"now", g:game, ...sync.tell() }; seats.forEach((s, i) => { if (s && i && s.racer) net.say(s.id, m); });
      if (race.over) { sync = null; stage = "end"; news(); }
    }
    return { open, enter, leave, pick, go, flush, others, lobby() { stage = "lobby"; news(); }, step:want => sync.step(want), show:(dt, draw) => sync?.show && !sync.over ? sync.show(dt, draw) : draw(), news:() => late.splice(0),
      get host() { return host; }, get code() { return code; }, get me() { return me; }, get key() { return key(); }, get stage() { return stage; }, get racing() { return !!sync && !sync.over; }, get rate() { return sync ? sync.rate : 1; }, get size() { return seats.filter(Boolean).length; } };
  }
  return { create };
})(JumperRules, JumperSim, JumperSync, JumperNet);
