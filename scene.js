// Puts a race on screen: the chase camera, the people, the coins and every reaction to what the race reports.
const JumperScene = ((Mesh, R, T, Sim, GL, Racers, Moves, Props, Street, Wires, Fx) => {
  "use strict";
  const { SPAN } = R, { poses, times, position } = Mesh, { min, max, sin, cos, abs, PI, floor } = Math;
  const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  // A shock shows the bones three times. Slower than three flashes a second, and steady for people who ask for less motion.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, bones = r => r.zap > 0 && (calm || floor(r.zap * 7) % 2 < 1);
  const backs = { nanay:[1, .62, .74], rider:[.56, .42, .95], puspin:[.45, .82, .72], cong:[.98, .82, .42] };
  const level = s => { const k = clamp(floor(s / SPAN), 0, T.COUNT - 1), t = clamp(s / SPAN - k); return T.poles[k].z + (T.poles[k + 1].z - T.poles[k].z) * t; };

  async function create(canvas, progress = () => {}) {
    const G = GL.create(canvas), atlas = Mesh.signs(), fx = Fx.create(), wires = Wires.create(G), people = {}, things = {}, chunks = [], faces = {}, icons = {};
    const wait = () => new Promise(done => setTimeout(done));
    atlas.faces = {};
    for (const key of [...Object.keys(R.racers), "skeleton"]) { const b = Racers.build(key, atlas); people[key] = { mesh:G.mesh(b.batch), scale:b.scale }; }
    const solo = (name, make) => { const b = new Mesh.Batch(atlas); make(b); things[name] = G.mesh(b); };
    for (const name in Props.parts) solo(name, b => { Props.add(b, Props.parts[name]); if (name === "coin") for (const side of [1, -1]) Props.word(b, "P", 0, side * .054, -.01, .25, .3, "b87400", side > 0 ? 0 : PI); });
    solo("ring", b => b.plane(0, 0, 0, 2, 2, "fff0a0", 4)); solo("wind", b => Props.add(b, [["box", "*fff6dc", 0, 0, 0, .035, 4.6, .035]]));
    solo("gate", b => { for (let i = 0; i < 13; i++) b.box(0, 0, i * .3, 7, .1, .27, i % 2 ? "b9c4d0" : "a7b3c1", 0, "soft"); b.box(0, 0, 0, 7, .2, .16, "d9372f"); });
    solo("sarado", b => { Props.word(b, "SARADO NA!", 0, -.13, 2.35, 5.6, 1.15, "d9372f", PI); Props.word(b, "COME BACK TOMORROW", 0, -.13, 1.5, 4.6, .5, "33283a", PI, "Barlow"); });
    G.atlas(atlas.image);
    // Everyone sits for a 2x2 ID picture. The same shots fill menus, results and campaign tarps.
    const g = atlas.image.getContext("2d");
    canvas.width = canvas.height = 512;
    const snap = () => { const c = document.createElement("canvas"); c.width = c.height = 256; c.getContext("2d").drawImage(canvas, 0, 0, 256, 256); return c.toDataURL("image/png"); };
    const angles = { tsinelas:[.6, .9, 1.75], kape:[.35, .3, 2.5], walis:[.7, .55, .54, .07], tarp:[PI + .2, 0], mic:[.3, -.5, 2, -.09], megaphone:[2.4, .1, .95], brownout:[PI, 0, 1.45] };
    for (const name of [...Object.keys(R.items), "megaphone"]) {
      const [rz = .35, rx = .25, size = 1.05, up = name === "kaldero" ? -.15 : 0] = angles[name] || [];
      G.render({ x:0, y:0, w:512, h:512, eye:[0, -4, .5], look:[0, 0, .08], fov:.34, dark:0, focus:[0, 0, 0], reach:3, clear:[1, .86, .5] }, [{ mesh:things[name], m:new Float32Array(poses(0, 0, up, rz, rx, 0, size, size, size)) }]);
      icons[name] = snap();
    }
    Object.keys(R.racers).forEach((key, i) => {
      const k = Moves.look(key);
      let p;
      for (let n = 0; n < 24; n++) p = Moves.pose(k, { key, show:"show", v:0, held:0 }, 1 + n / 60, 1 / 60, [0, 0, 0], PI - .16, people[key].scale);
      const [x, y, z] = position(p.head, 0, 0, .22);
      G.render({ x:0, y:0, w:512, h:512, eye:[x - .1, y - 3.4, z + .12], look:[x, y, z + .02], fov:.36, dark:0, focus:[x, y, z], reach:4, clear:backs[key] }, [{ mesh:people[key].mesh, bones:p.bones }]);
      faces[key] = snap();
      // shortcut: 48 sign texts fit above these pictures and 46 are used, a bigger sheet when a second street needs signs
      g.drawImage(canvas, i * 512, 1536); atlas.faces[key] = [i / 4 + .002, .752, (i + 1) / 4 - .002, .998];
    });
    for (let k = -1; k <= T.COUNT; k++) {
      const b = Street.compose(k, atlas);
      chunks.push({ k, main:G.mesh(b.main), marks:G.mesh(b.marks) });
      if (k % 4 === 0) { progress((k + 2) / (T.COUNT + 2)); await wait(); }
    }
    // Letters get a soft edge, so the shader can cut them cleanly at any size.
    const soft = document.createElement("canvas"), q = soft.getContext("2d"); soft.width = 2048; soft.height = 1536;
    q.globalCompositeOperation = "lighter"; q.globalAlpha = 1 / 9;
    for (const x of [-1.6, 0, 1.6]) for (const y of [-1.6, 0, 1.6]) q.drawImage(atlas.image, x, y);
    g.clearRect(0, 0, 2048, 1536); g.drawImage(soft, 0, 0);
    G.atlas(atlas.image);

    let looks = [], cams = [], fliers = [], winds = [], race = null, ours = [], shake = 0, seconds = 0, gate = 0;
    // players: who watches on this screen.
    function start(next, players = []) {
      race = next; ours = players; fx.clear(); wires.clear(); fliers = []; shake = gate = 0;
      looks = race.racers.map(r => ({ ...Moves.look(r.key), bend:.1, afro:0, pot:0 }));
      cams = race.racers.map(() => ({ x:0, z:level(0) + 3, look:level(0), back:7, fov:0, roll:0, kick:0, dark:next.dark ? 1 : 0 }));
      winds = Array.from({ length:26 }, () => ({ s:Math.random() * 60, x:(Math.random() - .5) * 13, z:Math.random() * 6 - 1.6 }));
    }
    // A slipper sails over everyone's head on the way out and on the way back.
    const sail = o => { const [x, y] = T.world(o.s, o.x), [a, b] = [o.owner, o.target].map(i => abs(o.s - race.racers[i].s)); return [x, y, o.z + 1.7 * smooth(min(a, b) / 7)]; };
    const chest = r => { const [x, y] = T.world(r.s, r.x); return [x, y, r.z + .9]; };
    function react(events) {
      for (const e of events) {
        const r = race.racers[e.i], k = looks[e.i], c = r && chest(r), cam = cams[e.i], feet = r && [c[0], c[1], r.z + .1];
        if (e.type === "launch") { k.pull += 3 + 9 * e.charge; wires.ring(r.aim, r.s, .5 + .7 * e.charge); fx.dust(feet, 4 + floor(e.charge * 6)); }
        if (e.type === "perfect") { k.spinTo += PI * 2; fx.ring(feet, [1, .72, .15], .25, 6, .3); fx.stars(c, 9); cam.kick = 1; if (e.chain >= 5) { fx.confetti(c, 90, 9, 6); shake = .3; } }
        if (e.type === "land") { k.pull -= min(13, 2 + e.speed * 1.05); wires.ring(r.wire, r.s, .12 + e.speed * .06); if (e.speed > 3) fx.dust(feet, 5); }
        if (e.type === "land" && e.slam) { fx.ring(feet, [1, .5, .15], .3, 9, .36); fx.stars(feet, 6, [1, .6, .2]); shake = max(shake, ours.includes(e.i) ? .35 : .1); }
        if (e.type === "vault") { k.vaulting = true; k.pull += 5; }
        if (e.type === "hop") { k.pull += 2.5; wires.ring(r.aim, r.s, .25); }
        if (e.type === "flung") { k.pull += 6; k.spinTo -= PI * 2; fx.stars(c, 10, [1, .5, .3], 6); if (ours.includes(e.i)) shake = .5; }
        if (e.type === "roof") { k.pull -= 16; fx.dust([c[0], c[1], 2.5], 10); fx.stars([c[0], c[1], 2.7], 6); if (ours.includes(e.i)) shake = .3; }
        if (e.type === "zap") { fx.zap(c, 26, 1.4); if (ours.includes(e.i)) shake = .45; }
        if (e.type === "stun" || e.type === "clang") { fx.stars(c, 8, e.type === "clang" ? [.85, .9, 1] : undefined); fx.ring(c, [1, 1, 1], .2, 5, .22); if (ours.includes(e.i)) shake = .3; k.pull -= 8; }
        if (e.type === "coin") { const o = T.coins[e.coin], w = T.wire(o.k, o.slot), [x, y] = T.world((o.k + o.t) * SPAN, T.across(w, o.t)), z = T.height(w, min(o.t, w.end)) + o.up;
          fx.stars([x, y, z], 3, [1, .85, .2], 2.4); if (e.cut >= 0) fliers.push({ at:[x, y, z], to:e.cut, age:0 }); }
        if (e.type === "box") fx.confetti([c[0], c[1], c[2] + .7], 14, 4, 3, .6);
        if (e.type === "use") { if (e.item === "tsinelas" || e.item === "tarp" || e.item === "brownout") k.throwing = 0; fx.ring(c, [1, .9, .5], .2, 5, .25); if (e.item === "kape") { fx.dust(c, 8); k.pull += 9; cam.kick = 1; } }
        if (e.type === "snap") { const w = T.wires[floor(e.wire / 5)][e.wire % 5]; for (const t of [.12, .88]) fx.zap(T.world((w.k + t) * SPAN, T.across(w, t), T.height(w, t)), 8, .4); }
        if (e.type === "finish") fx.confetti([c[0], c[1], c[2] + 1], 60, 7, 6);
      }
    }
    // Move every body once a frame, whoever is watching.
    function animate(dt, t, home) {
      seconds = t; fx.update(dt); shake = damp(shake, 0, 6, dt); gate = race.over ? min(1, gate + dt * 3.4) : 0;
      for (const [i, r] of race.racers.entries()) {
        const k = looks[i];
        k.bend = damp(k.bend, r.mode === "wire" ? .1 + 1.05 * min(1, r.held / R.CHARGE) : 0, r.held > 0 ? 16 : 30, dt);
      }
      wires.tick(race.racers.map((r, i) => r.mode === "wire" ? { id:r.wire.id, s:r.s, depth:looks[i].bend } : null).filter(Boolean), dt);
      for (const [i, r] of race.racers.entries()) {
        const k = looks[i], drop = r.mode === "wire" ? wires.bend(r.wire, r.s) : 0, [x, y] = T.world(r.s, r.x);
        r.home = home; r.waiting = race.time < 0;
        k.sack = r.key === "cong" ? .8 + min(.75, r.coins * .02) : 1;
        k.here = Moves.pose(k, r, t, dt, [x, y, r.z - drop], T.heading(r.s) + (k.face || 0), people[r.key].scale);
        k.afro = damp(k.afro, r.afro > 0 && r.zap <= 0 ? 1 : 0, 9, dt); k.pot = damp(k.pot, r.kaldero > 0 ? 1 : 0, 14, dt);
        const c = [x, y, r.z + .9];
        if (bones(r)) fx.add({ x:c[0], y:c[1], z:c[2] + .1, kind:3, cover:.96, rgb:[.05, .03, .17], size:1.35, life:.05, bias:-.005 }); // white bones need a dark sky
        else if (r.zap > 0) fx.zap(c, 2, .8);
        else if (r.afro > 3.6 && Math.random() < dt * 22) { const a = T.heading(r.s), v = r.v * .92; fx.add({ x:c[0], y:c[1], z:c[2] + 1.1, vx:sin(a) * v, vy:cos(a) * v, vz:1.5, kind:3, cover:.42, rgb:[.3, .27, .31], size:.1, grow:.34, life:.8 }); }
        if (r.fiesta > 0 && Math.random() < dt * 60) fx.confetti(c, 2, 4, 2);
        if (r.kape > 0 && Math.random() < dt * 40) fx.dust([c[0], c[1], r.z + .15], 1);
        if (r.mode === "fly" && Math.random() < dt * 50) fx.add({ x:c[0], y:c[1], z:c[2] - .7, kind:4, cover:.9, rgb:[1, .85, .4], size:.16, life:.7, fall:3, spin:6 });
        if (r.sing > 0 && Math.random() < dt * 9) fx.ring([c[0], c[1], c[2] + .5], [.75, .25, .55], .3, 11, .5);
        if (r.stun > 0) for (let n = 0; n < 2; n++) { const a = t * 7 + n * PI; if (Math.random() < dt * 40) fx.add({ x:c[0] + cos(a) * .5, y:c[1] + sin(a) * .5, z:c[2] + .95, kind:4, cover:.9, rgb:[1, .9, .3], size:.13, life:.22 }); }
      }
      for (const o of race.shots) { const [x, y, z] = sail(o); fx.add({ x, y, z, kind:3, cover:.6, rgb:[.55, .8, 1], size:.2, grow:-.4, life:.34 }); }
      for (const o of fliers) o.age += dt * 1.7;
      fliers = fliers.filter(o => o.age < 1);
    }
    function body(i, items) {
      const r = race.racers[i], k = looks[i], p = k.here, flash = bones(r);
      const at = (m, x, y, z, s, rx = 0, rz = 0) => new Float32Array(times(m, poses(x, y, z, rz, rx, 0, s, s, s)));
      items.push(flash ? { mesh:people.skeleton.mesh, bones:p.bones, tint:[.8, .95, 1, .45], glow:.4 } : { mesh:people[r.key].mesh, bones:p.bones, tint:r.zap > 0 ? [.04, .05, .16, .88] : r.fiesta > 0 ? [1, .8, .2, .22 + .15 * sin(seconds * 20)] : undefined });
      const big = r.key === "rider" ? 1.14 : r.key === "puspin" ? 1.08 : 1;
      if (k.afro > .02) items.push({ mesh:things.afro, m:at(p.head, 0, 0, .06, k.afro * big * (1 + .04 * sin(seconds * 9))) });
      if (k.pot > .02) items.push({ mesh:things.kaldero, m:at(p.head, 0, -.02, r.key === "rider" ? .47 : .42, k.pot * big, -.12) });
      if (r.sing > 0) items.push({ mesh:things.mic, m:at(p.hand, 0, .02, 0, 1.25, 2.5) });
      if (r.blind > 0 && !ours.includes(i)) for (const a of [0, PI]) items.push({ mesh:things.tarp, m:at(p.head, 0, .36 * cos(a), .2, 1.35, 0, a) }); // rivals wear the poster you would see
      if (r.mode === "fly") items.push({ mesh:things.walis, m:at(p.hips, 0, .12, -.16, 1.2, .42) });
      if (r.kape > R.time.kape - .5) items.push({ mesh:things.kape, m:at(p.hand, 0, .1, 0, 1.2) });
    }
    function chase(i, dt, w, h) {
      const r = race.racers[i], cam = cams[i], tall = clamp((h / w - .8) * 2), fast = r.boost > 0 || r.kape > 0 || r.fiesta > 0 || r.walis > 0;
      const base = level(r.s), off = r.z - base;
      cam.x = damp(cam.x, r.x, 6.5, dt); cam.z = damp(cam.z, base + 2.75 + off * .36 + tall * .9, r.mode === "air" ? 5 : 7, dt);
      cam.look = damp(cam.look, base + .25 + off * (off > 0 ? .85 : off < -1.5 ? .75 : .4), 7, dt); cam.back = damp(cam.back, 6 + tall * 2.2 + (fast ? 1.1 : 0) + (off < -1.5 ? 1 : 0), 4, dt);
      cam.kick = damp(cam.kick, 0, 5, dt); cam.fov = damp(cam.fov, (fast ? .2 : 0) + (r.held > 0 ? -.07 : 0), 6, dt); cam.roll = damp(cam.roll, clamp((r.x - cam.x) * -.06, -.12, .12), 8, dt);
      const across = 2 * Math.atan(Math.tan(.36) / (w / h)), wide = min(1.42, max(1.02, across)), intro = race.time < 0 ? smooth((race.time + 3) / 2) : 1;
      const shiver = (n, f) => sin(seconds * f + n * 7) * shake * .35;
      let eye, look;
      if (intro < 1) {
        // Swing round from the four faces to the player's back.
        const a = (1 - intro) * PI, away = cam.back - (1 - intro) * 1.4;
        eye = T.world(r.s - cos(a) * away, cam.x * .8 + sin(a) * 5, cam.z - (1 - intro) * 2); look = T.world(r.s + 7 * intro ** 4, cam.x * intro, cam.look + (1 - intro) * .7);
      } else if (r.mode === "done") {
        // Over the last pole and down to the counter, with the finisher in frame.
        const a = clamp((r.s - T.LENGTH) / 11);
        eye = T.world(r.s - 6, r.x * .5 + 1.4 * a, 9.2 - 6.4 * smooth(a * 2 - 1)); look = T.world(r.s + 2.5, r.x * .8, max(1.4, r.z + .3));
      } else { eye = T.world(r.s - cam.back, cam.x * .92, cam.z); look = T.world(r.s + 6.5, cam.x, cam.look); }
      return { eye:[eye[0] + shiver(1, 61), eye[1], eye[2] + shiver(2, 73)], look:[look[0], look[1], look[2] + shiver(3, 67)], fov:wide + cam.fov + cam.kick * .12, roll:cam.roll + shiver(4, 47) * .12 };
    }
    // Everything within sight of one point on the course.
    function world(s, mine, t) {
      const items = [], here = floor(s / SPAN);
      for (const c of chunks) if (c.k >= here - 1 && c.k <= here + 6) items.push({ mesh:c.main }, { mesh:c.marks, flat:true });
      items.push({ mesh:wires.build(race, s - 14, s + 112) });
      if (gate && here > T.COUNT - 6) {
        const [x, y] = T.world(T.LENGTH + 14.8, 0), m = new Float32Array(poses(x, y, 3.9 * (1 - gate * gate), -T.heading(T.LENGTH)));
        items.push({ mesh:things.gate, m }); if (gate === 1) items.push({ mesh:things.sarado, m, flat:true });
      }
      const near = v => v > s - 4 && v < s + 74;
      for (const c of T.coins) {
        const at = (c.k + c.t) * SPAN;
        if (!near(at) || race.taken[c.id] > race.time) continue;
        const w = T.wire(c.k, c.slot), [x, y] = T.world(at, T.across(w, c.t));
        items.push({ mesh:things.coin, m:new Float32Array(poses(x, y, T.height(w, min(c.t, w.end)) + c.up + .05 * sin(t * 4 + c.id), t * 3.4 + c.id * .4, 0, 0, 1.15, 1.15, 1.15)) });
      }
      for (const b of T.boxes) {
        const at = (b.k + b.t) * SPAN, back = race.taken["b" + b.id];
        if (!near(at) || back > race.time) continue;
        const w = T.wire(b.k, b.slot), [x, y] = T.world(at, T.across(w, b.t)), size = back ? smooth((race.time - back) * 4) : 1;
        items.push({ mesh:things.box, m:new Float32Array(poses(x, y, T.height(w, b.t) + 1.05 + .08 * sin(t * 3 + b.id), t * 1.1 + b.id, .1, .12, size, size, size)) });
      }
      for (const o of race.shots) items.push({ mesh:things.tsinelas, m:new Float32Array(poses(...sail(o), t * 5, t * 19, 0, 2, 2, 2)) });
      for (const o of fliers) { const r = race.racers[o.to], [x, y] = T.world(r.s, r.x), n = smooth(o.age), to = [x, y, r.z + 1];
        items.push({ mesh:things.coin, m:new Float32Array(poses(...o.at.map((v, j) => v + (to[j] - v) * n + (j === 2 ? 2.4 * n * (1 - n) : 0)), t * 12, 0, 0, .9, .9, .9)) }); }
      const r = race.racers[mine];
      // Nobody gets to fill the lens, or stand between it and the person it follows.
      const blocks = o => { const behind = r ? r.s - o.s : 0, wide = r ? abs(o.x - r.x) : 0; return behind > .7 && behind < 12 && (wide < 1.3 || wide < 3 && behind > cams[mine].back - 3.4); };
      race.racers.forEach((o, i) => { if (abs(o.s - s) < 130 && !blocks(o)) body(i, items); });
      const land = r && Sim.forecast(race, r);
      if (land) { const [x, y] = T.world(land.s, land.x), n = .95 + .12 * sin(t * 14); items.push({ mesh:things.ring, m:new Float32Array(poses(x, y, land.z + .12, 0, 0, 0, n, n, n)), flat:true }); }
      if (r && (r.boost > 0 || r.kape > 0 || r.fiesta > 0 || r.walis > 0)) for (const o of winds) {
        o.s -= 1.15; if (o.s < -4) o.s += 58;
        const [x, y] = T.world(s + o.s, r.x + o.x + Math.sign(o.x) * 1.4, level(s) + o.z);
        items.push({ mesh:things.wind, m:new Float32Array(poses(x, y, level(s) + o.z, -T.heading(s + o.s))) });
      }
      return items;
    }
    function size() {
      const w = canvas.clientWidth, h = canvas.clientHeight, ratio = min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / max(1, w * h))) * quality;
      const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      return ratio;
    }
    let quality = 1;
    // panes: {i, x, y, w, h} in CSS pixels, y from the top. id: the small face camera for that pane.
    function draw(panes, t, dt, beat, hype, special) {
      const ratio = size(), tall = canvas.height, clock = { seconds:t, beat, hype }, px = p => ({ x:Math.round(p.x * ratio), y:Math.round(tall - (p.y + p.h) * ratio), w:Math.round(p.w * ratio), h:Math.round(p.h * ratio) });
      for (const pane of panes) {
        const r = race.racers[pane.i], cam = cams[pane.i], shot = special || chase(pane.i, dt, pane.w, pane.h);
        cam.dark = special ? special.dark || 0 : damp(cam.dark, r.dark > 0 ? 1 : 0, r.dark > 0 ? 9 : 3, dt);
        const s = special ? special.s : r.s, items = world(s, special ? -1 : pane.i, t);
        for (const o of special?.props || []) items.push({ mesh:things[o.name], m:new Float32Array(poses(...o.at)) });
        G.render({ ...px(pane), roll:0, ...shot, dark:cam.dark, focus:T.world(s + 15, 0, 4), reach:32, lamp:special?.lamp || T.world(s + 1.5, r.x, r.z + 2) }, items, [...wires.lights(race, s, t), ...fx.sprites()], clock);
        if (!pane.id || special) continue;
        const k = looks[pane.i], h = k.here.head, f = GL.unit([h[4], h[5], 0]), c = position(h, 0, 0, .25), own = [];
        body(pane.i, own);
        G.render({ ...px(pane.id), eye:[c[0] + f[0] * 2.5, c[1] + f[1] * 2.5, c[2] + .1], look:c, roll:0, fov:.52, dark:cam.dark * .55, focus:c, reach:4, clear:backs[r.key].map(v => v * (1 - cam.dark * .8)) }, own, [], clock);
      }
    }
    return { start, react, animate, draw, fx, faces, icons, looks:() => looks, cams:() => cams, level, setQuality:q => { quality = q; }, getQuality:() => quality, shake:v => { shake = max(shake, v); } };
  }
  return { create, damp, smooth, clamp };
})(JumperMesh, JumperRules, JumperTrack, JumperSim, JumperGL, JumperRacers, JumperMoves, JumperProps, JumperStreet, JumperWires, JumperFx);
