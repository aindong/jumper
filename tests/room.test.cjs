// Who sits where, who races as whom, and who is let in. The messages arrive in the wrong order on purpose: real ones sometimes do.
const test = require("node:test"), assert = require("node:assert/strict"), { readFileSync } = require("node:fs"), { join } = require("node:path");
const Sim = require("../sim.js"), code = readFileSync(join(__dirname, "../room.js"), "utf8");

function street() {
  let post = [], rooms = {}, count = 0; const copy = m => JSON.parse(JSON.stringify(m)), at = [];
  const Net = {
    host(on) { const lines = new Map(); rooms.X = { on, lines }; at.push(() => on.open("X")); return { say:(id, m) => post.push(() => lines.get(id)?.data(copy(m))), drop:id => post.push(() => lines.get(id)?.hang()), stop() { for (const l of [...lines.values()]) post.push(() => l.end(true)); } }; },
    join(_, on) { const { on:host, lines } = rooms.X, id = ++count; let open = true; const hang = () => { open = false; if (lines.delete(id)) host.leave(id); };
      lines.set(id, { data:m => open && on.data(m), end:bye => { if (open) { hang(); on.end(bye); } }, hang() { if (open) { hang(); on.end(true); } } }); at.push(on.open);
      return { lag:.05, say:m => post.push(() => open && host.data(id, copy(m))), stop:hang }; } };
  const Room = new Function("JumperRules", "JumperSim", "JumperSync", "JumperNet", code + ";return JumperRoom;")(require("../rules.js"), Sim, require("../sync.js"), Net);
  // Everything sent in one go arrives last first.
  const settle = () => { while (at.length || post.length) { at.splice(0).forEach(f => f()); const batch = post.reverse(); post = []; batch.forEach(f => f()); } };
  const person = () => { const p = { left:"", race:null }; p.room = Room.create({ enter() {}, change() {}, wait() {}, go(plan) { p.plan = plan; return p.race = Sim.create(plan); }, out(why, racing) { p.left = why; p.racing = racing; } }); return p; };
  return { settle, whisper:(id, m) => rooms.X.lines.get(id).data(m), guest(key) { const p = person(); p.room.enter("X", key); settle(); return p; }, host(key) { const p = person(); p.room.open(key); settle(); return p; } };
}

test("four people, four racers, and the fifth is told that the room is full", t => {
  t.mock.timers.enable({ apis:["setTimeout"] });
  const s = street(), h = s.host("nanay"), g = ["nanay", "nanay", "cong"].map(s.guest), all = [h, ...g];
  assert.equal(new Set(all.map(p => p.room.key)).size, 4); assert.equal(g[2].room.key, "cong"); assert.deepEqual(all.map(p => p.room.size), [4, 4, 4, 4]);
  const fifth = s.guest("puspin"); assert.equal(fifth.left, "full"); t.mock.timers.tick(5000); s.settle(); assert.equal(fifth.left, "full"); assert.equal(h.room.size, 4);
  g[0].room.leave(); s.settle(); assert.equal(h.room.size, 3); assert.equal(s.guest("puspin").room.size, 4, "the empty place can be taken");
});
test("a racer belongs to whoever asked first, and everyone sees the same", () => {
  const s = street(), h = s.host("nanay"), [a, b] = [s.guest("rider"), s.guest("cong")];
  a.room.pick("nanay"); b.room.pick("rider"); s.settle(); assert.deepEqual([h, a, b].map(p => p.room.key), ["nanay", "rider", "cong"]);
  a.room.pick("puspin"); s.settle(); h.room.pick("rider"); s.settle(); assert.deepEqual([h, a, b].map(p => p.room.key), ["rider", "puspin", "cong"]); assert.deepEqual(b.room.others(), { 0:"rider", 1:"puspin" });
});
test("the start wins over older news, bots fill the empty places, and only the host can call it", () => {
  const s = street(), h = s.host("nanay"), a = s.guest("rider"), b = s.guest("cong");
  h.room.pick("puspin"); h.room.go([.4, .5, .6]); s.settle(); // both leave at once, so the start arrives first
  for (const p of [h, a, b]) { assert.ok(p.room.racing && p.room.stage === "race"); assert.deepEqual(p.race.racers.map(r => [r.key, r.human]), [["puspin", true], ["rider", true], ["cong", true], ["nanay", false]]); }
  assert.deepEqual([h, a, b].map(p => p.plan.me), [0, 1, 2]); assert.equal(s.guest("nanay").room.stage, "race", "a late one waits");
  b.room.leave(); s.settle(); assert.deepEqual(h.race.racers.map(r => r.human), [true, true, false, false]);
  h.room.leave(); s.settle(); assert.deepEqual([a.left, a.racing], ["gone", true]); assert.deepEqual(a.race.racers.map(r => r.human), [false, true, false, false], "the last one races on against neighbours");
});
test("a page that only calls itself a host can't hang a guest", () => {
  const s = street(), four = ["nanay", "rider", "puspin", "cong"].map(key => ({ key, human:true })), go = { t:"go", v:9, g:9, seed:1, you:1, entries:four }; s.host("nanay"); const a = s.guest("rider");
  for (const m of [{}, 7, "go", { t:"room" }, { t:"room", v:9, stage:"lobby", keys:"nanay" }, { t:"room", v:9, stage:"party", keys:[] }, { t:"go", g:9 }, { ...go, entries:[null, ...four] }, { ...go, entries:[...four, four[0]] }, { ...go, you:7 }, { ...go, you:0 }, { ...go, entries:[four[0], ...four.slice(0, 3)] }, { t:"now", g:0 }, { t:"now", g:9, n:1, s:[], e:[], l:[] }]) s.whisper(1, m);
  assert.equal(a.room.stage, "lobby"); assert.equal(a.race, null); assert.equal(a.room.key, "rider");
  s.whisper(1, go); assert.equal(a.room.stage, "race"); for (const m of [{ t:"now", g:9 }, { t:"now", g:9, n:"x", s:"x", e:{}, l:5 }, { t:"now", g:9, n:1e9, s:[[[]]], e:[[1, null], 5, [2, { type:"use", i:1, item:"bomb" }]], l:null }]) s.whisper(1, m);
  assert.ok(a.room.racing); a.room.step({ hold:true }); a.room.flush(); assert.equal(a.race.racers.length, 4); assert.ok(a.race.racers.every(r => Number.isFinite(r.s)));
});
