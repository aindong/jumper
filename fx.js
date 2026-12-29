// Sparks, dust, confetti and rings: small sprites that live for a moment.
const JumperFx = (() => {
  "use strict";
  const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), TAU = Math.PI * 2;
  const party = [[1, .3, .3], [1, .82, .2], [.25, .8, .7], [.35, .6, 1], [1, .45, .7], [.6, .9, .35]];
  function create() {
    let live = [];
    // Kinds: 0 glow, 1 paper, 2 ring, 3 puff, 4 star, 5 streak. cover 1 hides what is behind, 0 only adds light.
    const add = o => { if (live.length < 1500) live.push({ vx:0, vy:0, vz:0, life:.5, size:.2, grow:0, rgb:[1, 1, 1], cover:0, kind:0, rot:0, spin:0, aspect:1, fall:0, age:0, bias:0, drag:0, ...o }); };
    const burst = (n, [x, y, z], power, make) => {
      for (let i = 0; i < n; i++) {
        const a = rnd(TAU), e = Math.acos(rnd(1, -1)), p = power * rnd(1, .35);
        add({ x, y, z, vx:Math.cos(a) * Math.sin(e) * p, vy:Math.sin(a) * Math.sin(e) * p, vz:Math.cos(e) * p, ...make(i) });
      }
    };
    const fx = {
      add, burst,
      dust(p, n = 6) { burst(n, p, 1.6, () => ({ kind:3, cover:.75, rgb:[.98, .9, .8], size:rnd(.3, .16), grow:.8, life:rnd(.5, .3) })); },
      ring(p, rgb = [1, .85, .3], size = .5, grow = 9, life = .35) { add({ x:p[0], y:p[1], z:p[2], kind:2, rgb, size, grow, life, bias:.002 }); },
      stars(p, n = 7, rgb = [1, .85, .25], power = 4.5) { burst(n, p, power, () => ({ kind:4, cover:.9, rgb, size:rnd(.3, .16), life:rnd(.7, .4), spin:rnd(9, -9), fall:5 })); },
      zap(p, n = 4, size = .5) {
        burst(n, p, 5.5, () => ({ kind:5, rgb:rnd() < .5 ? [.6, .85, 1] : [1, .95, .55], size:rnd(.09, .05), aspect:rnd(7, 3), rot:rnd(TAU), life:rnd(.2, .08) }));
        add({ x:p[0], y:p[1], z:p[2], rgb:[.3, .5, .9], size:size * 2, life:.09, bias:-.005 }); // the glow stays behind the bones
      },
      confetti(p, n = 40, power = 8, up = 5, size = 1) {
        burst(n, p, power, i => ({ kind:1, cover:1, rgb:party[i % 6], size:rnd(.1, .055) * size, aspect:rnd(1.8, .8), rot:rnd(TAU), spin:rnd(14, -14), life:rnd(2.4, 1.3), fall:7, drag:1.6 }));
        for (const o of live.slice(-n)) o.vz += up;
      },
      update(dt) {
        for (const o of live) {
          o.age += dt; o.vz -= o.fall * dt;
          const k = Math.max(0, 1 - o.drag * dt); o.vx *= k; o.vy *= k; o.vz *= k;
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.size += o.grow * dt; o.rot += o.spin * dt;
        }
        live = live.filter(o => o.age < o.life);
      },
      sprites() {
        return live.map(o => {
          const fade = Math.min(1, (1 - o.age / o.life) * (o.kind === 1 || o.kind === 4 ? 5 : 1.6));
          const flip = o.kind === 1 ? o.aspect * Math.abs(Math.cos(o.age * 9 + o.rot)) + .1 : o.aspect;
          return [o.x, o.y, o.z, o.size, o.rgb[0] * fade, o.rgb[1] * fade, o.rgb[2] * fade, o.cover * fade, o.rot, flip, o.kind, o.bias];
        });
      },
      clear() { live = []; }
    };
    return fx;
  }
  return { create };
})();
