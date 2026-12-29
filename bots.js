// The neighbours who race you. They press the same three buttons you do: hop, hold, use.
const JumperBots = ((R, T) => {
  "use strict";
  const SPAN = R.SPAN, FAR = 34;

  // How far along this wire someone can run before trouble, and what the trouble is.
  function clear(race, r, w) {
    let s = r.s, d = 0;
    const v = Math.max(6, r.v);
    while (w && d < FAR) {
      const stop = (w.k + w.end) * SPAN - s, owner = race.crossing[w.id];
      if (race.snapped[w.id] !== undefined || (w.type === "D" && owner !== undefined && owner !== r.i)) return { d, kind:"edge" };
      if (w.type === "N") for (let n = 0; n <= stop; n += 1.5)
        if (R.net(w.phase, race.time + (d + n) / v) === "off") return { d:d + n, kind:"edge" };
      if (w.spark && d < 1) for (const at of R.sparks(w.phase, race.time)) {
        const gap = (w.k + at) * SPAN - s;
        if (gap > 0) return { d:gap * v / (v + R.SPARK.speed), kind:"spark" };
      }
      d += stop;
      if (w.end < 1) return { d, kind:"edge" };
      s = (w.k + 1) * SPAN;
      if (s >= T.LENGTH) return { d:FAR, kind:"" };
      w = T.wire(w.k + 1, w.to);
    }
    return { d:w ? FAR : d, kind:w ? "" : "edge" };
  }
  function worth(race, r, w, view) {
    let score = Math.min(FAR, view.d) + (w.type === "N" ? 7 : 0) - (w.type === "D" ? 3 : 0);
    const k = Math.floor(r.s / SPAN), t = r.s / SPAN - k;
    if (!r.item && !r.pending && T.boxes.some(b => b.k === w.k && b.slot === w.slot && (w.k > k || b.t > t + .1))) score += 12;
    if (T.coins.some(c => c.k === w.k && c.slot === w.slot && (w.k > k || c.t > t + .1))) score += 4;
    return score;
  }
  function think(race, r, help) {
    const b = r.bot ||= { hold:0, wait:.3 + race.rnd() * .3, use:0 }, out = {};
    if (race.time < 0) {
      // A good starter lets go of the wire right on "Takbo".
      out.hold = r.skill > .45 && race.time > -.56;
      return out;
    }
    if (r.item) {
      if (!b.use) b.use = .5 + race.rnd() * 2.2;
      if ((b.use -= help.STEP) <= 0) { b.use = 0; out.use = true; }
    }
    if (r.mode !== "wire" || r.zap > 0 || r.stun > 0) { b.hold = 0; return out; }
    if (b.hold > 0) { b.hold -= help.STEP; out.hold = b.hold > 0; return out; }
    if ((b.wait -= help.STEP) > 0) return out;
    b.wait = (.1 + .22 * race.rnd() * (1.2 - r.skill)) * (r.blind > 0 || r.dark > 0 ? 2.4 : 1);

    const here = clear(race, r, r.wire), sharp = race.rnd() < r.skill;
    const charge = () => { b.hold = sharp ? R.CHARGE + .03 + race.rnd() * .12 : .3 + race.rnd() * .5; out.hold = true; return out; };
    if (here.kind === "spark" && here.d < r.v * .3) {
      if (race.rnd() < .35 + r.skill * .6) { b.hold = .05; out.hold = true; } else b.wait = .6;
      return out;
    }
    const sides = [-1, 1].map(dir => ({ dir, w:help.beside(race, r, dir) })).filter(o => o.w)
      .map(o => ({ ...o, view:clear(race, r, o.w) }))
      .map(o => ({ ...o, score:worth(race, r, o.w, o.view) })).sort((a, c) => c.score - a.score);
    const best = sides[0];
    if (here.kind === "edge" && here.d < 16) {
      if (best && best.view.d > here.d + 5) { out.hop = best.dir; return out; }
      if (here.d < r.v * .6 + 1.2) return charge();
      return out;
    }
    if (best && best.score > worth(race, r, r.wire, here) + 5 && race.rnd() < .5 + r.skill * .4) { out.hop = best.dir; return out; }
    if (here.d > 13 && race.rnd() < .06 + r.skill * .22) return charge();
    return out;
  }
  return { think, clear };
})(...(typeof module !== "undefined" ? [require("./rules.js"), require("./track.js")] : [JumperRules, JumperTrack]));
if (typeof module !== "undefined") module.exports = JumperBots;
