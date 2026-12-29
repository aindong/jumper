// The moments around a race: the line-up on the title screen, the closed gate, and the party at the counter.
const JumperStage = ((R, T, Sim, Scene) => {
  "use strict";
  const { sin, tan, max, PI } = Math, { damp } = Scene, HOME = T.LENGTH + 11.5, SHUT = T.LENGTH + 14.35;
  const keys = Object.keys(R.racers), S = R.SPAN * 2 + 9, spots = [0, 1, 3, 4];

  // The four racers waiting on the wires, facing us.
  function lobby(scene) {
    const race = Sim.create({ seed:2, entries:keys.map(key => ({ key, human:true })) });
    race.time = -1;
    race.racers.forEach((r, i) => { const w = T.wire(2, spots[i]), t = S / R.SPAN - 2; Object.assign(r, { s:S, wire:w, aim:w, x:T.across(w, t), z:T.height(w, t), show:"show" }); });
    for (const o of T.boxes) race.taken["b" + o.id] = Infinity;
    for (const o of T.coins) race.taken[o.id] = Infinity;
    scene.start(race);
    scene.looks().forEach(k => { k.face = PI; });
    return race;
  }
  let at = null;
  function cut() { at = null; }
  function glide(to, dt, rate = 3.2) {
    if (!at) at = { eye:to.eye.slice(), look:to.look.slice(), fov:to.fov };
    for (const k of ["eye", "look"]) at[k] = at[k].map((v, i) => damp(v, to[k][i], rate, dt));
    at.fov = damp(at.fov, to.fov, rate, dt);
    return { ...to, ...at, eye:at.eye.slice(), look:at.look.slice() };
  }
  // focus: a racer key on the pick screen, or nothing on the title. low lifts the people above a bottom sheet.
  function lineup(race, focus, t, dt, w, h) {
    const tall = h > w, r = race.racers.find(o => o.key === focus), z = race.racers[0].z;
    if (!r) return glide({ s:S, eye:T.world(S - (tall ? 15.4 : 7.4), sin(t * .3) * 1.1, z + 1.7 + .2 * sin(t * .5)), look:T.world(S, 0, z + (tall ? .55 : 1.25)), fov:tall ? .95 : .82 }, dt);
    return glide({ s:S, eye:T.world(S - (tall ? 6.4 : 4.7), r.x * 1.12 + .5 * sin(t * .5), r.z + 1.5), look:T.world(S, r.x, r.z + (tall ? .1 : .45)), fov:.74 }, dt, 6);
  }
  // Last place arrives at a gate that has just come down, past everyone who made it.
  function arrive(race, r, scene, dt, age) {
    if (age === 0) race.racers.filter(o => o !== r).forEach((o, i) => { Object.assign(o, { staged:true, s:SHUT - 1.2, x:[-2.8, -1.65, 2.75][i], z:0, show:"cheer" }); scene.looks()[o.i].face = PI; });
    if (age === 0) { Object.assign(r, { s:T.LENGTH + 1, x:.4, z:0, vz:0, v:11, mode:"done", staged:true, hop:null, wire:null, held:0, zap:0, stun:0, fell:false, bounced:false, sing:0, kape:0 }); for (const c of ["boost", "fiesta", "walis", "kaldero"]) r[c] = 0; }
    if (r.show) return false;
    r.s += 11 * dt; r.z = 0; r.v = 11;
    if (r.s < SHUT) return false;
    r.s = SHUT; r.show = "splat"; scene.shake(1); scene.looks()[r.i].pull = -6;
    scene.fx.dust([...T.world(SHUT - .3, r.x).slice(0, 2), 1], 14); scene.fx.stars([...T.world(SHUT - .5, r.x).slice(0, 2), 1.6], 10);
    return true;
  }
  function gate(r, dark, dt, w, h) {
    const tall = h > w;
    return glide({ s:T.LENGTH - 2, dark, eye:T.world(T.LENGTH + (tall ? 4.4 : 6.6), 2.2, 2.3), look:T.world(T.LENGTH + 14.8, r.x * .6, tall ? 1.3 : 1.75), fov:tall ? 1.02 : .86, lamp:[0, 0, -99] }, dt, 5);
  }
  // How far to look aside so that people stand in the space the results card leaves free.
  const aside = (w, h, far, fov) => (440 + max(w * .05, 20)) * far * tan(fov / 2) / h;
  // By candlelight, after the gate and the power are both shut.
  function mourn(r, scene, dt, w, h, t) {
    const tall = h > w, s = SHUT - 1.6, c = T.world(s, r.x + .85), x = r.x + .35 + (tall ? 0 : aside(w, h, 5, .8));
    if (r.show !== "weep") { Object.assign(r, { s, show:"weep", z:0 }); scene.looks()[r.i].face = PI - .5; }
    return glide({ s:T.LENGTH - 2, dark:1, eye:T.world(s - (tall ? 6.4 : 5), x + .3 + .2 * sin(t * .4), 1.7), look:T.world(s, x, tall ? -1.05 : .85), fov:.8, lamp:[c[0], c[1], .75 + .05 * sin(t * 13) + .03 * sin(t * 31), 26], props:[{ name:"candle", at:[c[0], c[1], .02, 0, 0, 0, 1.4, 1.4, 1.4] }] }, dt);
  }
  // Everyone who made it, dancing at the counter.
  function party(race, r, t, dt, w, h, scene) {
    const tall = h > w;
    if (Math.random() < dt * 5) { const p = T.world(HOME, (Math.random() - .5) * 7); scene.fx.confetti([p[0], p[1], 4.4], 10, 3, 1); }
    const x = r.x + (tall ? 0 : aside(w, h, 5.4, .86));
    return glide({ s:T.LENGTH - 2, eye:T.world(HOME - (tall ? 7.4 : 5.4), x + .9 * sin(t * .4), 2.1), look:T.world(HOME, x, tall ? -1.4 : 1.15), fov:tall ? .95 : .86 }, dt);
  }
  return { lobby, lineup, arrive, gate, mourn, party, cut, HOME, keys };
})(JumperRules, JumperTrack, JumperSim, JumperScene);
