// Barangay Sala-Salabat, one span at a time. Everything here is still, so each span becomes one mesh.
const JumperStreet = ((Mesh, T, R, Props) => {
  "use strict";
  const { SPAN } = R, { add, word } = Props, HALF = 5.6;
  const walls = ["f08a3c", "35b8ad", "e8544f", "ffc93d", "4f8fe6", "f06fa0", "7ccf5a", "b978e0", "ff9f6b", "5cc9d6"];
  const roofs = ["b8473a", "3f7f8f", "8c5a3c", "4a6fa5", "a8543a"], cream = "fff1d6", wood = "8d5a3a", dark = "33283a";
  const shirts = ["ffcf3d", "e8544f", "4f8fe6", "f4f6fb", "7ccf5a", "f06fa0", "ff9f3c", "35b8ad"], skins = ["c98256", "a9693f", "d99a6c", "8f5a38"], hairs = ["241a20", "35242c", "4a3024", "7c7480"];
  const signs = ["SARI-SARI STORE", "BAWAL UTANG", "PISO WIFI", "LUGAW 24 HRS", "TULI NA!", "VULCANIZING", "ROOM FOR RENT", "BAWAL UMIHI DITO", "MEKANIKO", "UKAY-UKAY", "TAPSILOG", "LOAD NA DITO", "PA-PRINT 2 PESOS", "PARLOR NI AMOR", "ICE 5 PESOS", "TAKBO, BES!"];
  const promises = ["WIRES UNDERGROUND BY 2007", "WIRES UNDERGROUND BY 2013", "WIRES UNDERGROUND BY 2019", "WIRES UNDERGROUND BY 2025", "WIRES UNDERGROUND BY 2031"];

  // The traffic hasn't moved since noon: two full lanes, bumper to bumper. A cut wire always drops you on a jeepney.
  const falls = T.wires.flatMap((list, k) => list.some(w => w && w.end < 1) ? (k + .85) * SPAN : []);
  const queue = [-R.TRAFFIC, R.TRAFFIC].flatMap((x, side) => {
    const rnd = R.random(side * 31 + 7), out = [];
    for (let s = -SPAN - rnd() * 3; ;) {
      const fall = falls.find(f => f - 1.5 > s) ?? Infinity, landing = s > fall - 4.7;
      let n; do n = Math.floor(rnd() * (landing ? 5 : Props.vehicles.length)); while (!landing && s + Props.lengths[n] + .8 > fall - 1.5);
      const len = Props.lengths[n];
      if (s + len > T.LENGTH) return out;
      out.push({ s:s + len / 2, x, n, landing }); s += len + .4 + rnd() * .3;
    }
  });

  function compose(k, atlas) {
    const main = new Mesh.Batch(atlas), marks = new Mesh.Batch(atlas), rnd = R.random(k * 977 + 41), h = T.heading((k + .5) * SPAN);
    const pick = list => list[Math.floor(rnd() * list.length)], yaw = -h, a = T.poles[k];
    // Local helpers: s metres into this span, x across it.
    const spot = (s, x, z = 0) => T.world(k * SPAN + s, x, z), deg = yaw * 180 / Math.PI;
    const box = (s, x, z, w, d, high, color, turn = 0, shape = "box", rx = 0, ry = 0) => { const p = spot(s, x, z); main.box(p[0], p[1], z, w, d, high, color, deg + turn, shape, rx, ry); };
    const put = (list, s, x, z, turn = 0, scale = 1, motion = 0) => { const p = spot(s, x, z); add(main, list, ...p, yaw + turn, scale, motion); };
    const text = (str, s, x, z, w, high, color, turn = 0, face, motion) => word(marks, str, ...spot(s, x, z), w, high, color, yaw + turn, face, motion);
    // A smooth four-sided cable, cheap enough for a proper tangle.
    function cable(p, q, sag, r, color, n = 8) {
      const from = main.v.length / 13, tint = Mesh.rgb(color);
      const side = [-(q[1] - p[1]), q[0] - p[0]], len = Math.hypot(...side) || 1; side[0] /= len; side[1] /= len;
      for (let i = 0; i <= n; i++) {
        const t = i / n, z = p[2] + (q[2] - p[2]) * t - sag * 4 * t * (1 - t), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
        for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) main.v.push(x + side[0] * u * r, y + side[1] * u * r, z + v * r, side[0] * u, side[1] * u, v, ...tint, 0, 0, 0, 0);
        if (i) for (let j = 0; j < 4; j++) { const o = from + (i - 1) * 4, m = (j + 1) % 4; main.i.push(o + j, o + j + 4, o + m, o + m, o + j + 4, o + m + 4); }
      }
    }
    // The ground is made in slices so the road bends instead of breaking.
    function strip(x0, x1, z, color, s0 = 0, s1 = SPAN, slices = 4) {
      for (let i = 0; i < slices; i++) {
        const u = s0 + (s1 - s0) * i / slices, v = s0 + (s1 - s0) * (i + 1) / slices, o = main.v.length / 13, c = Mesh.rgb(color);
        for (const p of [spot(u, x0, z), spot(u, x1, z), spot(v, x1, z), spot(v, x0, z)]) main.v.push(...p, 0, 0, 1, ...c, 0, 0, 0, 0);
        main.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
      }
    }
    strip(-3.7, 3.7, 0, "6b6474"); strip(-140, -3.7, .14, "c9a98b"); strip(3.7, 140, .14, "c9a98b");
    // The condos that already have their wires underground.
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const w = 9 + rnd() * 10, high = 14 + rnd() * 34, s = rnd() * SPAN, x = side * (34 + i * 22 + rnd() * 12), c = pick(["a9b7d6", "c9b9cf", "9fb4c9", "d7c3bd", "b4a9cf"]);
      box(s, x, 0, w, w, high, c); for (let j = 1; j < high / 4; j++) box(s, x, j * 4, w + .3, w + .3, .7, "7f8db3");
    }
    for (const x of [-3.72, 3.72]) strip(x - .12, x + .12, .2, "f1d9b4");
    for (let s = 1.5; s < SPAN; s += 4) strip(-.07, .07, .012, "ffd84a", s, s + 2, 1);

    const cars = queue.filter(c => Math.floor(c.s / SPAN) === k).map(c => ({ ...c, s:c.s - k * SPAN }));
    for (const c of cars) {
      put(Props.vehicles[c.n], c.s, c.x + (rnd() - .5) * .25, 0, (rnd() - .5) * .07, 1, 200 + c.n);
      marks.shade(...spot(c.s, c.x).slice(0, 2), 2.7, Props.lengths[c.n] + 1, .02);
    }
    // Stuck so long that things have grown on the roofs.
    for (const c of cars) {
      const z = Props.roofs[c.n], luck = c.landing ? 1 : rnd();
      if (c.n < 5) text(pick(["DIVISORIA", "CUBAO", "QUIAPO", "BACLARAN"]), c.s - 2.86, c.x, 2.17, 1.7, .26, cream, Math.PI);
      if (luck < .16) for (let i = 0; i < 3; i++) put([["cone", i % 2 ? "4fae4a" : "6cc75a", 0, 0, .3, .5, .5, .7], ["pebble", "7ccf5a", .1, .1, .5, .4, .4, .4]], c.s - .8 + i * .7, c.x + (i % 2 - .5) * .5, z, i, .9);
      else if (luck < .3) crowd(c.s, c.x, z, 1);
      else if (luck < .4) put([["soft", "4f8fe6", 0, 0, .12, .8, 1.5, .24], ["soft", cream, 0, .5, .28, .6, .34, .14]], c.s, c.x, z, .3);
      else if (luck < .5 && c.n < 11) for (let i = 0; i < 4; i++) put([["soft", pick(["b98d4f", "e8544f", "4f8fe6"]), 0, 0, .2, .7, .55, .42]], c.s - 1 + i * .62, c.x + (i % 2 - .5) * .5, z, i * .4);
    }
    function crowd(s, x, z, n = 1, turn) {
      for (let i = 0; i < n; i++) {
        const facing = turn ?? (x > 0 ? 1 : -1) * Math.PI / 2 + (rnd() - .5) * .8;
        put(Props.neighbour(pick(skins), pick(shirts), pick(["31456e", "5a4a63", "8d5a3a"]), pick(hairs), rnd() < .72, Math.floor(rnd() * 5)), s + i * .72 + (rnd() - .5) * .2, x + (rnd() - .5) * .3, z, facing, .88 + rnd() * .22, 1 + Math.floor(rnd() * 98));
      }
    }

    // Houses on both sides, pushed close, painted loud.
    for (const side of [-1, 1]) for (let s = .3; s < (k === T.COUNT ? 12 : SPAN - 2);) {
      const w = Math.min(SPAN - s, 5 + rnd() * 2.6), floors = k === T.COUNT || rnd() < .3 ? 1 : rnd() < .6 ? 2 : 3, high = 1 + floors * 3.05, depth = 6, x = side * (HALF + depth / 2 + rnd() * .35);
      const paint = pick(walls), mid = s + w / 2, front = x - side * depth / 2, face = side > 0 ? Math.PI / 2 : -Math.PI / 2, kind = rnd();
      box(mid, x, .1, depth, w - .12, high, paint); box(mid, x, .1, depth + .1, w - .06, .5, "a89a94");
      for (let f = 0; f < floors; f++) {
        const z = .7 + f * 3.05;
        box(mid, front, z + 2.62, .24, w - .08, .16, cream);
        for (let i = 0, n = Math.max(1, Math.round(w / 2.4)); i < n; i++) {
          const u = s + (i + .5) * w / n, lit = rnd() < .4;
          box(u, front - side * .02, z + .72, .16, 1.34, 1.5, cream); box(u, front - side * .05, z + .82, .16, 1.1, 1.28, lit ? "!ffc765" : "46618a");
          box(u, front - side * .1, z + .82, .12, .07, 1.28, cream); box(u, front - side * .1, z + 1.42, .12, 1.1, .06, cream);
          if (rnd() < .34) { box(u, front - side * .36, z + .5, .62, .9, .52, "e6ebf0", 0, "soft"); box(u, front - side * .68, z + .58, .03, .7, .36, "9aa7b5"); }
          else if (rnd() < .5) box(u, front - side * .5, z + 2.36, 1.1, 1.8, .06, pick(["e8544f", "35b8ad", "ffc93d", "4f8fe6"]), 0, "box", 0, side * 18);
        }
        // A balcony with people on it.
        if (f > 0 && rnd() < .62) {
          box(mid, front - side * .62, z - .1, 1.3, w - .8, .16, wood); box(mid, front - side * 1.22, z + .78, .09, w - .8, .09, cream);
          for (let j = 0; j <= 7; j++) box(s + .45 + j * (w - .9) / 7, front - side * 1.22, z + .06, .06, .06, .74, cream);
          crowd(s + 1, front - side * .7, z + .06, Math.floor(w / 1.1));
        }
      }
      const top = high + .1;
      if (kind < .45) {
        box(mid, x, top, depth + .4, w, .14, "c7b6ac"); box(mid, front - side * .06, top, .16, w, .55, paint);
        if (rnd() < .75) crowd(s + .9, front + side * .7, top + .14, Math.floor(w / 1.2));
        const u = s + w * .7;
        if (rnd() < .6) { put([["drum", "2f7fc9", 0, 0, 1.5, 1.3, 1.3, 1.4], ["drum", "2468aa", 0, 0, 1.1, 1.34, 1.34, .07], ["drum", "2468aa", 0, 0, 1.9, 1.34, 1.34, .07], ["cone", "2468aa", 0, 0, 2.3, 1.3, 1.3, .3], ["box", wood, 0, 0, .4, 1.2, 1.2, .8]], u, x + side * .9, top, 0); }
        else { put([["pipe", "c4ccd6", 0, 0, .6, .07, .07, 1.2], ["oval", "e9eef4", 0, .1, 1.3, 1, .2, 1, 0, -30], ["pebble", "e8544f", 0, .4, 1.42, .1, .1, .1]], u, x, top, -side * .7); }
      } else {
        const tint = pick(roofs), ry = side * 11;
        box(mid, x - side * .1, top - .1, depth + 1.2, w + .1, .14, tint, 0, "box", 0, -ry);
        for (let j = 0; j < w * 1.6; j++) box(s + .3 + j / 1.6, x - side * .1, top + .02, depth + 1.22, .07, .1, "c98f7a", 0, "box", 0, -ry);
      }
      // Shop signs hang over the pavement, facing the runners as well as the street.
      if (rnd() < .8) {
        const str = pick(signs), color = pick(["d9372f", "2f6fe0", "1f8f6a", "7a3fc0"]), z = 3.1 + rnd() * .4;
        box(s + .5, front - side * .95, z, 1.9, .1, .56, color, 0, "soft"); for (const [d, turn] of [[-.07, Math.PI], [.07, 0]]) text(str, s + .5 + d, front - side * .95, z + .28, 1.75, .42, cream, turn, "Barlow");
      }
      if (rnd() < .55) box(mid, front - side * .7, 2.7, 1.5, w - .5, .07, pick(["e8544f", "2f9be0", "38b26f"]), 0, "box", 0, side * 14);
      crowd(s + .8, front - side * 1.15, .16, Math.floor(rnd() * 4));
      if (rnd() < .4) put(JumperShapes.banana, s + w - .4, front - side * .5, .14, rnd() * 6, .95);
      s += w;
    }
    const buntings = ["e8544f", "ffc93d", "35b8ad", "4f8fe6", "f06fa0"];
    if (k % 2 === 0 || k > 17 && k < 24) for (const s of [6, 17]) {
      const p = spot(s, -HALF - .4, 5.2), q = spot(s + 2, HALF + .4, 5.4);
      cable(p, q, .5, .014, "f4f4f4", 8);
      for (let i = 1; i < 22; i++) { const t = i / 22, c = buntings[i % 5]; add(main, [["cone", c, 0, 0, -.2, .34, .03, .36, 0, 180]], p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t - 2 * t * (1 - t), yaw, 1, 100.6 + i % 9); }
    }

    if (!a) return { main, marks };
    // The pole frame every wire hangs from, and the mess that comes with it.
    const z = a.z, post = 4.75;
    for (const side of [-1, 1]) {
      box(0, side * post, 0, .34, .34, z + 1.6, "a9835f", 0, "soft"); box(0, side * post, 0, .5, .5, .9, "ffd21f", 0, "soft"); box(0, side * post, .3, .52, .52, .22, dark, 0, "soft");
      box(0, side * post, z + .75, 1.9, .16, .16, wood); box(0, side * (post + .55), z - 1.5, .6, .6, .95, "8f9aa8", 0, "drum"); box(0, side * (post + .55), z - .6, .16, .16, .24, "d8654a", 0, "drum");
      for (let i = 0; i < 4; i++) box(.3, side * (post - .02), 1.5 + i * .55, .3, .22, .42, "dfe4ea", 0, "soft");
      // Loops of cable nobody owns.
      for (let i = 0; i < 9; i++) {
        const p = spot(-.1 + rnd() * .3, side * (post - .3 + rnd() * .7), z - .4 - rnd() * 1.4), q = spot(.2 + rnd() * .5, side * (post - .6 + rnd() * 1.3), z - .4 - rnd() * 1.6);
        cable(p, q, .5 + rnd() * .9, .025, pick(["1d1a22", "2b2630", "3a3340"]), 7);
      }
    }
    box(0, 0, z - .2, post * 2 + 1, .24, .22, wood, 0, "soft"); box(0, 0, z - 1.05, post * 2, .14, .14, wood);
    for (let i = 0; i < 5; i++) box(0, R.SLOTS[i], z, .13, .13, T.at(k, i) - z - .03, i % 2 ? "d8654a" : "7a3f34", 0, "drum");
    // Wires nobody races on: they sag past on both sides and cross the street below you.
    if (k < T.COUNT) for (let i = 0; i < 20; i++) {
      const side = i % 2 ? 1 : -1, p = spot(0, side * (post - .5 + rnd() * 1.3), z - 1.7 + rnd() * 2.5), q = T.world((k + 1) * SPAN, side * (post - .5 + rnd() * 1.3), T.poles[k + 1].z - 1.7 + rnd() * 2.5);
      cable(p, q, .3 + rnd() * 1.3, .018 + rnd() * .022, pick(["1d1a22", "2b2630", "3a3340", "1d1a22", "5b4a4f"]), 7);
    }
    for (let i = 0; i < 4; i++) { const s = 3 + rnd() * 18; cable(spot(s, -HALF - .3, 3.6 + rnd()), spot(s + rnd() * 5 - 2, HALF + .3, 3.8 + rnd()), .5 + rnd() * .5, .02, "2b2630", 7); }
    // Tarps. The promise is always one election away.
    const board = (str, s, x, high, w, tall, back, ink, face, motion) => { box(s, x, high, w, .07, tall, back); text(str, s - .045, x, high + tall / 2, w * .93, tall * .72, ink, Math.PI, face, motion); };
    if (k % 3 === 1) {
      const side = k % 2 ? 1 : -1;
      board(promises[Math.floor(k / 3) % promises.length], .2, side * 3.1, z - 2.15, 3.4, .72, k % 2 ? "2f6fe0" : "1f8f6a", "ffe14d", "Barlow");
      box(.2, side * 3.1, z - 3.5, 3.4, .07, 1.35, cream);
      const uv = atlas.faces.cong, m = Mesh.poses(...spot(.14, side * 3.1 - side * 1, z - 2.83), yaw + Math.PI, 0, 0, 1.25, 1, 1.25);
      marks.append(Props.quad, m, "ffffff", 7, 0, uv);
      text("CONG. BOY KUPIT", .15, side * 3.1 + side * .62, z - 2.62, 1.85, .42, "2f6fe0", Math.PI); text("PARA SA MASA", .15, side * 3.1 + side * .62, z - 3.08, 1.7, .3, "d9372f", Math.PI, "Barlow");
    }
    // Red crosses where a wire arrives and nothing carries on.
    if (k > 0 && k < T.COUNT) for (const w of T.wires[k - 1]) if (w && w.end === 1 && !T.wire(k, w.to))
      put([["soft", "*ff3b30", 0, 0, .5, 1, .12, .2, 0, 0, 45], ["soft", "*ff3b30", 0, 0, .5, 1, .12, .2, 0, 0, -45]], .1, R.SLOTS[w.to], T.at(k, w.to), 0, .8);
    // High enough that nobody flies in front of it.
    const banner = (color, ...words) => { for (const side of [-1, 1]) box(0, side * post, z + 1.5, .2, .2, 5.6, "a9835f", 0, "soft"); box(.1, 0, z + 5.7, 9.6, .1, 1.3, color, 0, "soft"); for (const [str, x, w] of words) text(str, .02, x, z + 6.36, w, 1.05, "ffe14d", Math.PI); };
    if (k === 1) banner("d9372f", ["TAKBO,", -2.9, 2.9], ["MAY PUTULAN!", 1.55, 5.7]);
    if (k !== T.COUNT) return { main, marks };

    // The payment office at the end of the road. One window open, as is tradition.
    const door = 15, wall = "7cc6f0";
    for (const side of [-1, 1]) { box(door + 2, side * 7.6, 0, 8.2, 4, 7.4, wall); box(door - .05, side * 7.6, 0, 8.3, .2, .8, "2f7fc9"); }
    box(door + 2, 0, 3.9, 7.1, 4, 3.5, wall); box(door + 6, 0, 0, 7.4, .2, 4, "f4ead2"); box(door + 3, 0, 0, 7, 6, .16, "e7d2b0");
    box(door + .9, 0, 7.3, 24, 3, .5, "ffd21f", 0, "soft"); box(door - .1, 0, 4.35, 13, .3, 2.5, "ffd21f", 0, "soft"); box(door - .2, 0, 4.5, 12.6, .3, 2.2, "2160b8", 0, "soft");
    text("KISLAP", door - .38, -2.7, 6.05, 4.6, 1.1, "ffe14d", Math.PI); text("ELECTRIC", door - .38, 2.1, 6.05, 5.8, 1.1, "ffe14d", Math.PI); text("BAYARAN NG", door - .38, -1.55, 5.05, 3.9, .62, cream, Math.PI, "Barlow"); text("KURYENTE", door - .38, 1.27, 5.05, 3.5, .62, cream, Math.PI, "Barlow");
    for (const side of [-1, 1]) { box(door - .1, side * 3.6, 0, .4, .5, 4.1, "ffd21f", 0, "soft"); box(door - .1, side * 7.6, 1.2, 5.6, .16, 2.1, cream, 0, "soft"); }
    text("CUT-OFF 5:00 PM", door - .2, 7.6, 2.6, 4.9, .8, "d9372f", Math.PI); text("NO BILL, NO MERCY", door - .2, 7.6, 1.75, 4.6, .5, "174a86", Math.PI, "Barlow");
    text("LAST PLACE:", door - .2, -7.6, 2.75, 4.2, .6, "174a86", Math.PI, "Barlow"); text("PUTOL!", door - .2, -7.6, 1.95, 4.4, 1, "d9372f", Math.PI);
    for (const [x, str, color] of [[-2.3, "LUNCH BREAK", "d9372f"], [0, "OPEN", "1f8f6a"], [2.3, "SYSTEM DOWN", "d9372f"]]) {
      box(door + 5, x, 0, 2.1, .7, 1.15, "8d5a3a", 0, "soft"); box(door + 5.6, x, 1.3, 1.7, .1, 1.3, x ? "46618a" : "!ffe9a8"); box(door + 5.3, x, 2.75, 2.1, .1, .5, color, 0, "soft"); text(str, door + 5.2, x, 3, 1.9, .36, cream, Math.PI, "Barlow");
    }
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) { crowd(3 + i * 2.3, side * 4.5, .14, 2, -side * Math.PI / 2); box(4 + i * 2.3, side * 3.7, .1, .1, 2, .9, "f4f6fb", 0, "soft"); }
    banner("1f8f6a", ["BAYARAN NA!", 0, 7]);
    return { main, marks };
  }
  return { compose, HALF, walls, shirts, skins, hairs };
})(JumperMesh, JumperTrack, JumperRules, JumperProps);
