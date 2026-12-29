// How the racers move. Every pose is a handful of joint angles; changing state cross-fades from wherever the body was.
const JumperMoves = ((Mesh, kit, Racers) => {
  "use strict";
  const { poses, times, position } = Mesh, { at, bones:names } = Racers;
  const { sin, cos, max, min, abs, PI } = Math, TAU = PI * 2;
  const pivots = { ...kit.pivots, eyes:["head", [0, .29, .232]], brows:["head", [0, .282, .35]], mouth:["head", [0, .285, .068]],
    tail:["hips", [0, -.13, .05]], tip:["tail", [0, 0, .32]], back:["chest", [0, -.06, .27]], cloth:["hips", [0, 0, .02]] };
  const rest = { z:.679, yaw:0, pitch:0, roll:0, chestYaw:0, chestPitch:0, chestRoll:0, headYaw:0, headPitch:.05, headRoll:0,
    armL:0, armR:0, outL:.14, outR:.14, foreL:.3, foreR:.3, legL:0, legR:0, kneeL:0, kneeR:0, splitL:.03, splitR:.03,
    eye:1, lid:1, brow:0, mood:.7, mouth:.22, grin:1, tail:.6, wag:0, tip:.5, back:0, cloth:0, shake:0, flat:1 };

  const look = key => ({ key, state:"", was:{ ...rest }, now:{ ...rest }, since:9, phase:0, spin:0, spinTo:0, size:1, pull:0,
    throwing:9, blink:2, cheer:0, heading:0 });
  const pair = (p, name, l, r) => { p[name + "L"] = l; p[name + "R"] = r; };
  // Keep the lower foot on the wire whatever the knees are doing.
  const stand = p => { p.z = max(.308 * cos(p.legL) + .371 * cos(p.legL + p.kneeL), .308 * cos(p.legR) + .371 * cos(p.legR + p.kneeR)); };

  const styles = {
    nanay(p, a) { pair(p, "arm", 1.0 * sin(a + PI) - .1, 1.0 * sin(a) - .1); pair(p, "fore", 1.55, 1.55); pair(p, "out", .42, .42);
      p.chestPitch = -.16; p.chestYaw = .22 * sin(a); p.headRoll = .07 * sin(a); p.cloth = .16 * sin(a * 2); p.mouth = .5; },
    rider(p, a) { pair(p, "arm", -1.35 + .1 * sin(a * 2), -1.35 - .1 * sin(a * 2)); pair(p, "fore", .08, .08); pair(p, "out", .38, .38);
      p.chestPitch = -.52; p.headPitch = .42; p.back = .06 * sin(a * 2); p.mouth = .3; },
    puspin(p, a) { pair(p, "arm", .95 + .55 * sin(a + PI), .95 + .55 * sin(a)); pair(p, "fore", .9, .9); p.chestPitch = -.34; p.headPitch = .26;
      p.tail = .5 + .1 * sin(a * 2); p.wag = .5 * sin(a); p.tip = .75; p.mouth = .35; },
    cong(p, a) { p.armR = 2.55; p.outR = .35 + .38 * sin(a * .5); p.foreR = .5; p.armL = 1.7; p.foreL = 2.1; p.outL = .25;
      p.chestPitch = .05; p.chestRoll = .13 * sin(a); p.headRoll = -.1 * sin(a); p.headYaw = .3 * sin(a * .17); p.back = .16 * sin(a * 2); p.mouth = .75; p.grin = 1.15; p.mood = -.1; p.brow = .5; }
  };
  function legs(p, a, reach = .95, bend = 1.25) {
    p.legL = reach * sin(a) + .22; p.legR = reach * sin(a + PI) + .22;
    p.kneeL = -(.22 + bend * max(0, cos(a))); p.kneeR = -(.22 + bend * max(0, cos(a + PI)));
  }
  const states = {
    run(p, k, a) { legs(p, a); styles[k.key](p, a); stand(p); },
    sprint(p, k, a, t) { legs(p, a * 1.5, 1.25, 1.7); styles[k.key](p, a * 1.5); p.chestPitch -= .2; stand(p);
      p.eye = 1.55 + .07 * sin(t * 60); p.mouth = .9; p.grin = 1.35; p.brow = 1; p.mood = -.3; },
    ready(p, k, a, t) { const w = sin(t * 2.1 + k.key.length * 2); pair(p, "arm", .1, .1); pair(p, "out", 1.25 + .3 * w, 1.25 - .3 * w); pair(p, "fore", .2, .2);
      p.legL = .22; p.legR = -.2; pair(p, "knee", -.12, -.12); p.roll = .07 * w; p.chestRoll = -.1 * w; p.wag = .4 * w; stand(p); },
    charge(p, k, a, t) { const c = k.charge; pair(p, "leg", .35 + .75 * c, .2 + .8 * c); pair(p, "knee", -.7 - 1.15 * c, -.6 - 1.2 * c); pair(p, "split", .16, .16);
      p.chestPitch = -.25 - .4 * c; p.headPitch = .2 + .3 * c; pair(p, "arm", -.4 - 1.0 * c, -.4 - 1.0 * c); pair(p, "fore", .5, .5); pair(p, "out", .35, .35);
      stand(p); p.lid = 1 - .5 * c; p.mouth = .4; p.grin = 1.2; p.mood = 1; p.tail = .2; p.shake = c >= 1 ? .02 : 0; },
    soar(p, k, a, t) { const f = min(1, k.since * 3); pair(p, "arm", 2.95 - 2.5 * f, 2.95 - 2.5 * f); pair(p, "out", .2 + 1.5 * f, .2 + 1.5 * f); pair(p, "fore", .1, .1);
      p.legL = -.35 + .9 * f; p.legR = -.5; p.kneeL = -.3 - .9 * f; p.kneeR = -.5; p.chestPitch = .12; p.headPitch = .2; p.mouth = .95; p.eye = 1.15; p.brow = 1; p.mood = -.2; p.tail = 1.1; p.cloth = -.25; },
    pop(p, k) { pair(p, "arm", .3, .3); pair(p, "out", 1.4, 1.4); pair(p, "leg", 1.15, .95); pair(p, "knee", -1.5, -1.3); p.mouth = .5; p.eye = 1.1; p.brow = .6; },
    side(p, k) { const d = k.dir; p.roll = d * .34; pair(p, "arm", .2, .2); pair(p, "out", d > 0 ? 1.9 : .8, d > 0 ? .8 : 1.9); pair(p, "leg", .5, -.35); pair(p, "knee", -.8, -.4);
      pair(p, "split", d > 0 ? .1 : .6, d > 0 ? .6 : .1); p.mouth = .5; p.brow = .5; },
    vault(p) { pair(p, "leg", .7, .7); pair(p, "split", 1.15, 1.15); pair(p, "knee", -.1, -.1); pair(p, "arm", .9, .9); pair(p, "fore", .1, .1); p.chestPitch = -.5; p.mouth = 1.1; p.grin = 1.2; p.brow = 1; },
    duck(p) { pair(p, "leg", 1.5, 1.4); pair(p, "knee", -2.3, -2.2); p.chestPitch = -1; pair(p, "arm", 2.4, 2.4); pair(p, "fore", 1.7, 1.7); p.headPitch = -.2; p.lid = .12; p.mouth = .6; stand(p); },
    // Falling, they turn round so you can see the face they are making.
    fall(p, k, a, t) { p.yaw = PI; p.pitch = .5; pair(p, "arm", 2.6 + .9 * sin(t * 19), 2.6 + .9 * cos(t * 21)); pair(p, "out", .7 + .4 * cos(t * 17), .7 + .4 * sin(t * 18));
      pair(p, "leg", .8 * sin(t * 16) + .3, .8 * cos(t * 17) + .3); pair(p, "knee", -.7, -.7); p.mouth = 1.7; p.eye = 1.5; p.brow = 1.3; p.mood = -1; p.headPitch = .1; p.tail = 1.7; },
    boing(p) { p.yaw = PI; pair(p, "arm", .3, .3); pair(p, "out", 2, 2); pair(p, "fore", .1, .1); pair(p, "split", .75, .75); p.pitch = .25; p.mouth = 1.4; p.eye = 1.35; p.brow = 1; p.mood = -.8; },
    dizzy(p, k, a, t) { pair(p, "arm", sin(t * 14), -sin(t * 14)); pair(p, "out", 1.5 + .7 * cos(t * 14), 1.5 + .7 * sin(t * 14)); p.roll = .3 * sin(t * 9); p.pitch = .14 * cos(t * 7);
      p.headRoll = .4 * sin(t * 9 + 1); p.legL = .5 * sin(t * 9); p.legR = -.3 * sin(t * 9); pair(p, "knee", -.35, -.35); p.lid = .45; p.eye = 1.2; p.mouth = .8; p.mood = -1; stand(p); },
    zap(p, k, a, t) { pair(p, "arm", .2, .2); pair(p, "out", 1.75, 1.75); pair(p, "fore", .5, .5); pair(p, "split", .5, .5); p.eye = 1.75; p.mouth = 1.5; p.grin = 1.3; p.brow = 1.4; p.shake = .05; p.tail = 1.8; p.cloth = .3; p.z = .6; },
    ride(p, k, a, t) { pair(p, "leg", 1.15, 1.05); pair(p, "split", .3, .3); pair(p, "knee", -.95, -.85); pair(p, "arm", 1.05, 1.05); pair(p, "fore", .35, .35); pair(p, "out", -.12, -.12);
      p.chestPitch = -.42; p.headPitch = .35; p.roll = .1 * sin(t * 3); p.pitch = .1 * sin(t * 4.3); p.mouth = .9; p.grin = 1.2; p.mood = 1; p.eye = 1.1; p.tail = 1.9; },
    sing(p, k, a, t) { legs(p, a, .6, .7); stand(p); p.armR = 1.45; p.foreR = 1.75; p.outR = -.28; p.armL = 1.9; p.outL = .9 + .2 * sin(t * 24); p.foreL = .3; p.chestPitch = .32; p.headPitch = .32;
      p.lid = .1; p.mouth = 1.7 + .25 * sin(t * 40); p.grin = 1.15; p.brow = 1.2; p.mood = -.9; },
    cheer(p, k, a, t) { const b = abs(sin(t * 6)); pair(p, "arm", 2.8, 2.8); pair(p, "out", .3 + .3 * b, .3 + .3 * b); pair(p, "fore", .3 * b, .3 * b); pair(p, "leg", .5 * b, .3 * b); pair(p, "knee", -.9 * b, -.6 * b);
      stand(p); p.z += .34 * b; p.mouth = 1.15; p.grin = 1.3; p.lid = .35; p.brow = 1; p.mood = -.4; p.wag = .7 * sin(t * 12); },
    // Losing in public.
    weep(p, k, a, t) { pair(p, "leg", 1.35, 1.25); pair(p, "knee", -2.35, -2.25); p.chestPitch = -.55 + .06 * sin(t * 9); p.headPitch = .25; pair(p, "arm", 2.3, 2.3); pair(p, "fore", 1.65, 1.65); pair(p, "out", -.05, -.05);
      stand(p); p.lid = .5; p.mouth = .9 + .2 * sin(t * 9); p.mood = -1; p.brow = .8; p.tail = -.4; p.tip = 0; },
    // Flat against a closed gate.
    splat(p, k) { const slide = max(0, k.since - .7); pair(p, "out", 2.1, 2.1); pair(p, "split", .8, .8); p.flat = .16; p.z = 1.15 - min(.55, slide * .5); p.eye = 1.6; p.mouth = 1.3; p.mood = -1; p.brow = 1.2; p.tail = 1.7; p.lid = slide > .5 ? .4 : 1; },
    show(p, k, a, t) { const w = sin(t * 3.2); p.chestRoll = .05 * w; p.headRoll = -.07 * w; p.legL = .06; p.legR = -.06; stand(p); p.mouth = .7; p.grin = 1.15; p.mood = .2; p.wag = .5 * w;
      if (k.key === "nanay") { p.armR = 2.35 + .5 * sin(t * 6); p.foreR = .8; p.outR = .35; p.armL = -.35; p.foreL = 1.5; p.outL = .75; p.mood = 1; p.mouth = .9; }
      if (k.key === "rider") { pair(p, "arm", .95 + .08 * w, .95 - .08 * w); pair(p, "fore", 1.5, 1.5); pair(p, "out", .3, .3); p.headYaw = .16 * w; }
      if (k.key === "puspin") { p.armR = 1.75; p.foreR = 1.75 + .25 * sin(t * 7); p.outR = -.12; p.armL = .15; p.headPitch = -.1 + .1 * sin(t * 7); p.lid = .55; }
      if (k.key === "cong") { p.armR = 2.5; p.foreR = .55; p.outR = .4 + .32 * sin(t * 5); p.armL = 1.7; p.foreL = 2.1; p.outL = .25; p.mouth = 1; p.grin = 1.25; } }
  };
  function choose(r, k) {
    if (r.show) return r.show;
    if (r.zap > 0) return "zap";
    if (r.mode === "done") return r.z > .05 ? "soar" : r.s < r.home ? "run" : r.finish === null ? "weep" : "cheer";
    if (r.mode === "fly") return r.sing > 0 ? "sing" : "ride";
    if (r.mode === "air") return r.fell ? "fall" : r.bounced ? "boing" : k.vaulting ? "vault" : r.launched ? "soar" : "pop";
    if (r.stun > 0) return "dizzy";
    if (r.mode === "hop") return "side";
    if (r.held > 0) return "charge";
    if (r.waiting) return "ready";
    if (r.duck > 0) return "duck";
    if (r.sing > 0) return "sing";
    return r.kape > 0 ? "sprint" : "run";
  }
  // One frame of one racer. Returns the bones and the places where things are held.
  function pose(k, r, t, dt, [x, y, z], heading, scale) {
    k.since += dt; k.throwing += dt; k.phase += dt * (r.v || 0) * 1.62;
    if (r.hop) k.dir = r.hop.dir;
    k.charge = min(1, r.held / .5);
    const state = choose(r, k);
    if (state !== k.state) { k.was = { ...k.now }; k.state = state; k.since = 0; if (state !== "vault") k.vaulting = false; }
    const p = { ...rest };
    states[state](p, k, k.phase, t);
    if (k.throwing < .42) { const n = k.throwing / .42; p.armR = 3.1 - 3.4 * min(1, n * 2.2); p.foreR = .9 - .7 * n; p.chestYaw = .5 - .9 * n; p.mouth = 1; }
    k.blink -= dt;
    if (k.blink < 0) k.blink = 1.6 + (t * 7.3 % 1) * 2.4;
    if (k.blink < .11) p.lid = min(p.lid, .08);
    const mix = min(1, k.since / (state === "charge" ? .07 : .14)), ease = mix * mix * (3 - 2 * mix), n = k.now;
    for (const key in rest) n[key] = k.was[key] + (p[key] - k.was[key]) * ease;
    // The whole body is a spring: pulled long by a launch, squashed by a landing.
    const aim = state === "charge" ? 1 - .24 * k.charge : 1;
    k.pull += ((aim - k.size) * 300 - k.pull * 15) * min(dt, .03); k.size += k.pull * min(dt, .03);
    k.size = max(.45, min(1.75, k.size));
    k.spin += (k.spinTo - k.spin) * min(1, dt * 6.5);
    const wide = 1 / Math.sqrt(k.size), jx = n.shake * sin(t * 97), jz = n.shake * cos(t * 83);
    const B = [poses(x + jx, y, z + (n.z * k.size + jz) * scale, -heading + n.yaw, n.pitch - k.spin, n.roll, scale * wide, scale * wide * n.flat, scale * k.size)];
    const join = (name, rz, rx, ry = 0, sx = 1, sy = 1, sz = 1, lift = 0) => {
      const [base, o] = pivots[name];
      B[at[name]] = times(B[at[base]], poses(o[0], o[1], o[2] + lift, rz, rx, ry, sx, sy, sz));
    };
    join("chest", n.chestYaw, n.chestPitch, n.chestRoll);
    join("head", n.headYaw, n.headPitch - n.chestPitch * .25, n.headRoll);
    // Limbs spread sideways first and swing second, so raised arms open into a V.
    const limb = (name, swing, spread) => {
      const [base, o] = pivots[name];
      B[at[name]] = times(times(B[at[base]], poses(o[0], o[1], o[2], 0, swing)), poses(0, 0, 0, 0, 0, spread));
    };
    for (const [side, l, d] of [["left", "L", -1], ["right", "R", 1]]) {
      limb(side + "Arm", n["arm" + l], -n["out" + l] * d); join(side + "Hand", 0, n["fore" + l]);
      limb(side + "Leg", n["leg" + l], -n["split" + l] * d); join(side + "Foot", 0, n["knee" + l]);
    }
    join("eyes", 0, 0, 0, (n.eye + 1) / 2, n.eye > 1.2 ? n.eye * 1.6 : 1, n.eye * n.lid);
    join("brows", 0, 0, 0, 1, 1, n.mood || .01, .035 * n.brow + (n.eye - 1) * .09);
    join("mouth", 0, 0, 0, n.grin, 1, max(.16, n.mouth));
    join("tail", n.wag, n.tail, 0); join("tip", 0, n.tip - 1, n.wag * .8);
    join("back", 0, n.back, 0, k.sack || 1, k.sack || 1, k.sack || 1); join("cloth", 0, n.cloth, 0, 1 + abs(n.cloth) * .3, 1 + abs(n.cloth) * .3, 1);
    const out = new Float32Array(names.length * 16);
    B.forEach((m, i) => out.set(m, i * 16));
    return { bones:out, head:B[at.head], hand:times(B[at.rightHand], poses(0, .02, -.23)), hips:B[0], top:position(B[at.head], 0, 0, .7), state };
  }
  return { look, pose };
})(JumperMesh, JumperShapes, JumperRacers);
