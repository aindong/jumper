// The wires people race on. Rebuilt every frame, because they bend, ring, blink, cut out and snap.
const JumperWires = ((Mesh, R, T) => {
  "use strict";
  const { SPAN } = R, SEG = 20, SIDES = 5, PER = (SEG + 1) * 2 * SIDES;
  const { max, min, exp, cos, sin, PI } = Math;
  const inks = Object.fromEntries(Object.entries({ power:["ffb92e", "f29a16"], net:["2fd8ff", "9af4ff"], warn:["ff3b30", "fff6ea"], off:["3f4c5e", "35404f"],
    dead:["b5acb4", "857b88"], danger:["ff3b30", "fff6ea"] }).map(([k, v]) => [k, v.map(Mesh.rgb)]));

  function create(G) {
    const V = new Float32Array(48 * PER * 13), I = new Uint32Array(48 * SEG * SIDES * 6), mesh = G.live(48 * PER, 48 * SEG * SIDES * 2);
    let weights = [], ringing = [];
    const near = d => max(0, 1 - Math.abs(d) / 6.5) ** 1.6;
    const pin = t => { const a = min(1, max(0, t) * 5), b = min(1, max(0, 1 - t) * 5); return a * (2 - a) * b * (2 - b); };
    // How far a wire hangs below its resting place at one spot.
    function bend(w, s) {
      const p = pin(s / SPAN - w.k);
      let down = 0;
      for (const o of weights) if (o.id === w.id) down += o.depth * near(s - o.s);
      for (const o of ringing) if (o.id === w.id) down += o.power * exp(-o.age * 3.6) * cos(o.age * 31) * near((s - o.s) * .7);
      return down * p;
    }
    function tick(list, dt) { weights = list; for (const o of ringing) o.age += dt; ringing = ringing.filter(o => o.age < 1.6); }
    const ring = (w, s, power) => { if (w) ringing.push({ id:w.id, s, power, age:0 }); };

    function build(race, from, to) {
      let v = 0, f = 0;
      function tube(points, radius, ink, mode) {
        for (let i = 0; i < points.length - 1; i++) {
          const a = points[i], b = points[i + 1], base = v / 13, dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, sx = -dy / n, sy = dx / n;
          const c = ink(i);
          for (const p of [a, b]) for (let j = 0; j < SIDES; j++) {
            const q = j / SIDES * 2 * PI + .3, u = cos(q), h = sin(q);
            V[v++] = p[0] + sx * u * radius; V[v++] = p[1] + sy * u * radius; V[v++] = p[2] + h * radius;
            V[v++] = sx * u; V[v++] = sy * u; V[v++] = h; V[v++] = c[0]; V[v++] = c[1]; V[v++] = c[2]; V[v++] = mode; V[v++] = 0; V[v++] = 0; V[v++] = 0;
          }
          for (let j = 0; j < SIDES; j++) {
            const m = (j + 1) % SIDES;
            I[f++] = base + j; I[f++] = base + SIDES + j; I[f++] = base + m; I[f++] = base + m; I[f++] = base + SIDES + j; I[f++] = base + SIDES + m;
          }
        }
      }
      for (let k = max(0, Math.floor(from / SPAN)); k <= min(T.COUNT - 1, Math.floor(to / SPAN)); k++) for (const w of T.wires[k]) {
        if (!w) continue;
        const gone = race.snapped[w.id];
        if (gone !== undefined) {
          // Both halves swing down from their poles.
          const age = race.time - gone, fall = .25 + 1.2 * (1 - exp(-age * 4)) + .3 * sin(age * 6) * exp(-age * 1.1);
          for (const end of [0, 1]) {
            const x = T.across(w, end), z = T.height(w, end), way = end ? -1 : 1, pts = [];
            for (let i = 0; i <= 7; i++) { const u = i * .95; pts.push(T.world((k + end) * SPAN + way * u * cos(fall) * .8, x, z - u * sin(fall) * .62)); }
            tube(pts, .045, i => inks.dead[i % 2], 0);
          }
          continue;
        }
        const net = w.type === "N" ? R.net(w.phase, race.time) : "", off = net === "off";
        const stops = w.end < 1 || (k < T.COUNT - 1 && !T.wire(k + 1, w.to)), pts = [];
        for (let i = 0; i <= SEG; i++) {
          const t = w.end * i / SEG, s = (k + t) * SPAN;
          pts.push(T.world(s, T.across(w, t), T.height(w, t) - bend(w, s)));
        }
        const base = w.type === "P" ? inks.power : w.type === "D" ? inks.dead : off ? inks.off : net === "warn" ? inks.warn : inks.net;
        const blink = net === "warn" ? Math.floor(race.time * 9) : 0, tail = SEG - Math.round(3.4 / (SPAN * w.end) * SEG);
        tube(pts, off ? .03 : w.type === "D" ? .052 : .07, i => (stops && i >= tail ? inks.danger : base)[(i + blink) & 1], w.type === "N" && !off ? 8 : 0);
      }
      mesh.write(V.subarray(0, v), I.subarray(0, f));
      return mesh;
    }
    // The glow of every spark and every loose end ahead.
    function lights(race, s, t) {
      const out = [];
      for (let k = max(0, Math.floor(s / SPAN)); k <= min(T.COUNT - 1, Math.floor(s / SPAN) + 3); k++) for (const w of T.wires[k]) {
        if (!w) continue;
        if (w.spark) for (const at of R.sparks(w.phase, race.time)) {
          const p = T.world((k + at) * SPAN, T.across(w, at), T.height(w, at) + .12), f = .75 + .25 * sin(t * 61 + k);
          out.push([...p, 1.25 * f, .55, .8, 1, 0, 0, 1, 0, .004], [...p, .5, 1, 1, .8, .9, t * 11, 1, 4, .006]);
          for (let n = 0; n < 3; n++) out.push([...p, .07, .8, .95, 1, .4, t * 37 + n * 2.1, 9 * f, 5, .007]);
        }
        if (w.end < 1 && sin(t * 23 + w.id) > .2) { const p = T.world((k + w.end) * SPAN, T.across(w, w.end), T.height(w, w.end)); out.push([...p, .7, 1, .6, .2, 0, 0, 1, 0, .004], [...p, .06, 1, .9, .5, .3, t * 31 + w.id, 6, 5, .005]); }
      }
      return out;
    }
    return { build, lights, bend, tick, ring, clear() { ringing = []; weights = []; } };
  }
  return { create };
})(JumperMesh, JumperRules, JumperTrack);
