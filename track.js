// The course through Barangay Sala-Salabat: 30 spans of wire from Looban to the payment office.
// P power, N internet, D dead cable, p a power line cut halfway, . nothing.
// The digits say which slot each wire reaches on the next pole. Crossed digits are crossed wires.
const JumperTrack = ((R) => {
  "use strict";
  const { SPAN, SLOTS } = R;
  const course = [
    // Looban
    ["PPPPP","01234"], ["PPPPP","01234",{coin:"13"}], ["PPNPP","01234",{coin:"2", box:"024"}],
    ["PNPPP","10234",{coin:"0"}], ["P.PPN","0-234",{spark:"2", coin:"4"}], ["pPpPp","01234",{arc:"024"}],
    // Palengke
    ["PPDPP","01234",{box:"13", coin:"2"}], ["PDPNP","10234",{spark:"0", coin:"3"}], ["N.P.N","0-3-4",{spark:"2", coin:"04"}],
    ["PPDPP","10243",{box:"2"}], ["PNPDP","01234",{spark:"24", coin:"1"}], ["DPNPP","01234",{coin:"12"}],
    // Under the train line
    ["P.N.P","1-2-3",{box:"024"}], [".P.P.","-1-3-",{coin:"13"}], ["pPpPp","01234",{arc:"024", spark:"1"}],
    ["PPPPP","01234",{coin:"0"}], ["NPDPN","01234",{box:"2", spark:"13", coin:"04"}], ["ppppp","01234",{arc:"13"}],
    // Fiesta sa court
    ["PPNPP","01234",{box:"024"}], ["PNPNP","10243",{coin:"13", spark:"2"}], ["N.P.N","0-2-4",{coin:"2"}],
    ["DPPPD","02134",{spark:"13", coin:"2"}], ["PPNPP","01234",{box:"13", coin:"2"}], ["pNpNp","01234",{arc:"024"}],
    // Papuntang bayaran
    ["PPPPP","20134",{spark:"03", coin:"2"}], ["PNPNP","01234",{box:"024", coin:"13"}], [".PPP.","-123-",{spark:"2"}],
    ["ppNpp","01234",{arc:"0134"}], ["NPNPN","01234",{spark:"13", coin:"024"}], ["PPPPP","01234",{coin:"024"}]
  ];
  const turns = [0,0,0,5,8,8,5,0,0,-6,-9,-9,-6,0,0,0,4,8,9,9,6,0,-5,-8,-8,-5,0,0,0,0,0];
  const CUT = .66, COUNT = course.length, LENGTH = COUNT * SPAN;
  const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  const poles = [];
  let x = 0, y = 0, heading = 0;
  for (let k = 0; k <= COUNT; k++) {
    const turn = turns[k] * Math.PI / 180, middle = heading + turn / 2;
    heading += turn;
    const high = k > 11 && k < 18 ? 1 : 0;
    poles.push({ x, y, out:heading, side:[-Math.cos(middle), Math.sin(middle)], z:6.7 + .5 * Math.sin(k * 1.1) + high });
    x += Math.sin(heading) * SPAN;
    y += Math.cos(heading) * SPAN;
  }
  const lift = (k, slot) => [.3,0,.18,0,.3][slot] + (noise(k, slot) - .5) * .34;
  const at = (k, slot) => poles[k].z + lift(k, slot);

  const wires = course.map(([types, to, extra = {}], k) => [...types].map((letter, slot) => {
    if (letter === ".") return null;
    const has = key => (extra[key] || "").includes(slot);
    return { k, slot, id:k * 5 + slot, type:letter.toUpperCase(), to:+to[slot], end:letter === "p" ? CUT : 1,
      sag:{ P:.38, N:.2, D:.85 }[letter.toUpperCase()], phase:noise(slot + 3, k) * 6.4, spark:has("spark") };
  }));
  const boxes = [], coins = [];
  course.forEach(([, , extra = {}], k) => {
    for (const slot of extra.box || "") boxes.push({ id:boxes.length, k, slot:+slot, t:.62 });
    for (const slot of extra.coin || "") for (let i = 0; i < 5; i++)
      coins.push({ id:coins.length, k, slot:+slot, t:.24 + i * .09, up:.85 });
    for (const slot of extra.arc || "") for (let i = 0; i < 6; i++) {
      const n = i / 5;
      coins.push({ id:coins.length, k, slot:+slot, t:.58 + n * .4, up:.85 + 1.9 * 4 * n * (1 - n) });
    }
  });

  const wire = (k, slot) => k >= 0 && k < COUNT ? wires[k][slot] : null;
  const across = (w, t) => SLOTS[w.slot] + (SLOTS[w.to] - SLOTS[w.slot]) * t;
  const height = (w, t) => {
    const a = at(w.k, w.slot), b = at(w.k + 1, w.to);
    // A cut line droops towards its loose end.
    if (w.end < 1) return a + (b - a) * t - .5 * (t / w.end) ** 2;
    return a + (b - a) * t - w.sag * 4 * t * (1 - t);
  };
  // From race coordinates (along, across, up) to the street. The street bends at the poles.
  function world(s, across, up = 0) {
    const k = Math.max(0, Math.min(COUNT - 1, Math.floor(s / SPAN))), t = s / SPAN - k;
    const a = poles[k], b = poles[k + 1];
    const ax = a.x + a.side[0] * across, ay = a.y + a.side[1] * across;
    const bx = b.x + b.side[0] * across, by = b.y + b.side[1] * across;
    return [ax + (bx - ax) * t, ay + (by - ay) * t, up];
  }
  function heading_(s) {
    const n = Math.max(0, Math.min(COUNT - .001, s / SPAN - .5)), k = Math.floor(n), t = n - k;
    const a = poles[k].out, b = poles[Math.min(COUNT - 1, k + 1)].out;
    return a + (b - a) * t;
  }
  return { COUNT, LENGTH, CUT, course, poles, wires, boxes, coins, wire, across, height, world, heading:heading_, noise, at };
})(typeof module !== "undefined" ? require("./rules.js") : JumperRules);
if (typeof module !== "undefined") module.exports = JumperTrack;
