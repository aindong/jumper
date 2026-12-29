// The four racers, built from the basic solids. Each part is [shape, colour, x, y, z, w, d, h, rz, rx, ry].
const JumperRacers = ((Mesh, kit) => {
  "use strict";
  // Eighteen bones: eleven for the body, plus a face that moves and things that swing.
  const bones = ["hips", "chest", "head", "leftArm", "leftHand", "rightArm", "rightHand", "leftLeg", "leftFoot",
    "rightLeg", "rightFoot", "eyes", "brows", "mouth", "tail", "tip", "back", "cloth"];
  const at = Object.fromEntries(bones.map((b, i) => [b, i]));
  const quad = [[-.5,0,.5,0,1,0, .5,0,.5,0,1,0, .5,0,-.5,0,1,0, -.5,0,-.5,0,1,0], [0,1,2,0,2,3]];
  const ink = "2b1a1e", white = "fffaf0";
  const both = parts => parts.flatMap(([s, c, x, y, z, w, d, h, rz = 0, rx = 0, ry = 0]) =>
    [[s, c, -x, y, z, w, d, h, rz, rx, ry], [s, c, x, y, z, w, d, h, -rz, rx, -ry]]);

  function rod(color, a, b, r, shape = "pipe") {
    const [x, y, z] = b.map((v, i) => v - a[i]), flat = Math.hypot(x, y), deg = 180 / Math.PI;
    return [shape, color, ...a.map((v, i) => (v + b[i]) / 2), r * 2, r * 2, Math.hypot(flat, z), Math.atan2(y, x) * deg, 0, Math.atan2(flat, z) * deg];
  }
  // A curved sheet cut from a ball. Angles in degrees: turn is measured from straight ahead, rise from the horizon.
  function shell(turns, rises, hole) {
    const v = [], f = [], [t0, t1, nt] = turns, [r0, r1, nr] = rises, rad = Math.PI / 180;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= nt; i++) {
      const a = (t0 + (t1 - t0) * i / nt) * rad, b = (r0 + (r1 - r0) * j / nr) * rad;
      const p = [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)];
      v.push(...p.map(n => n / 2), ...p);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < nt; i++) {
      const a = t0 + (t1 - t0) * (i + .5) / nt, b = r0 + (r1 - r0) * (j + .5) / nr;
      if (hole && Math.abs(a) < hole[0] && b > hole[1] && b < hole[2]) continue;
      const n = j * (nt + 1) + i;
      f.push(n, n + nt + 1, n + 1, n + 1, n + nt + 1, n + nt + 2);
    }
    return [v, f];
  }
  kit.meshes.helmet = shell([-180, 180, 36], [-60, 90, 25], [50, -42, 18]);
  kit.meshes.visor = shell([-58, 58, 12], [20, 50, 4]);

  function face({ skin, blush, iris = "3a2220", eye = 1, wide = 1, brow = ink, lash = false, nose = true, teeth = white }) {
    return {
      head:[["oval", skin, 0, .018, .268, .639 * wide, .576, .614], ["oval", skin, 0, .065, .155, .545 * wide, .485, .36],
        ...both([["oval", skin, .308 * wide, .009, .202, .115, .1, .148], ["oval", blush, .322 * wide, .049, .2, .06, .038, .08],
          ["pebble", blush, .2 * wide, .25, .135, .11, .03, .06, 28]]),
        ...(nose ? [["oval", skin, 0, .312, .172, .085, .07, .066]] : [])],
      // The eyes bone sits between the eyes, so scaling it blinks or pops them.
      eyes:both([["oval", white, .118 * wide, -.012, 0, .152 * eye, .07, .182 * eye, 18], ["oval", iris, .11 * wide, .022, -.006, .082 * eye, .036, .112 * eye, 18],
        ["pebble", white, .096 * wide, .042, .028, .03 * eye, .016, .034 * eye],
        ...(lash ? [["pipe", ink, .2 * wide, -.012, .052, .017, .017, .07, 0, 0, 58], ["pipe", ink, .208 * wide, -.02, .018, .017, .017, .066, 0, 0, 78]] : [])]),
      brows:both([["oval", brow, .122 * wide, 0, 0, .135, .034, .036, 18, 0, 13]]),
      mouth:[["oval", "6b2027", 0, 0, 0, .2, .05, .15], ["soft", teeth, 0, .012, .05, .15, .036, .034], ["oval", "e4707a", 0, .012, -.042, .11, .036, .05]]
    };
  }
  const arm = (sleeve, cuff, skin, w = 1) => [["oval", sleeve, 0, 0, -.07, .162 * w, .187 * w, .253],
    ["drum", cuff, 0, 0, -.143, .168 * w, .168 * w, .052], ["drum", skin, 0, 0, -.204, .112 * w, .112 * w, .122]];
  const hand = (skin, sleeve = skin) => [["pebble", sleeve, 0, 0, 0, .125, .126, .131], ["taper", sleeve, 0, 0, -.1, .114, .114, .19],
    ["oval", skin, 0, .005, -.229, .132, .138, .162], ["pebble", skin, .041, .051, -.197, .054, .072, .086]];
  // Flowers, spots and beads laid over an egg shape so they show from every side.
  function scatter(n, [x, y, z], [w, d, h], paint, low = -.7, high = .8) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, v = low + (high - low) * ((i + .5) / n), r = Math.sqrt(1 - v * v);
      const px = Math.cos(a) * r, py = Math.sin(a) * r, turn = Math.atan2(-px * d, py * w) * 180 / Math.PI;
      out.push(...paint(x + px * w / 2, y + py * d / 2, z + v * h / 2, turn, i));
    }
    return out;
  }
  const flower = (size, petal, heart) => (x, y, z, rz) => {
    const c = Math.cos(rz * Math.PI / 180), s = Math.sin(rz * Math.PI / 180);
    return [...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + .6, u = Math.cos(a) * size * .5;
      return ["pebble", petal, x + u * c, y + u * s, z + Math.sin(a) * size * .5, size, .03, size, rz]; }),
      ["pebble", heart, x - s * .012, y + c * .012, z, size * .62, .034, size * .62, rz]];
  };

  function nanay() {
    const skin = "c98256", dress = "ee4f86", trim = "fff0f4", f = face({ skin, blush:"e0705a", lash:true, eye:1.04 });
    const curl = (x, y, z, tilt = 0, rz = 0) => [["drum", "ff7fb0", x, y, z, .145, .145, .19, rz, tilt, 90], ["drum", "ffd0e2", x, y, z, .152, .152, .05, rz, tilt, 90],
      ["drum", "4a2b33", x, y, z, .122, .122, .204, rz, tilt, 90]];
    const slipper = [["oval", skin, 0, .035, -.31, .16, .3, .11], ["soft", "2f9be0", 0, .045, -.358, .19, .36, .036], ["soft", "bfe6ff", 0, .045, -.342, .174, .34, .012],
      rod("ffe14d", [0, .17, -.33], [-.085, .03, -.272], .018), rod("ffe14d", [0, .17, -.33], [.085, .03, -.272], .018)];
    const leg = [["oval", skin, 0, 0, -.16, .17, .19, .36]], foot = [["taper", skin, 0, 0, -.14, .128, .13, .3], ...slipper];
    return { scale:.95, ...f,
      hips:[["oval", dress, 0, 0, .04, .62, .52, .36]],
      chest:[["oval", dress, 0, 0, .215, .6, .47, .6], ["oval", dress, 0, .1, .29, .5, .34, .27], ["drum", skin, 0, 0, .4885, .2, .2, .16],
        ["oval", trim, 0, .03, .45, .42, .34, .07], ...scatter(15, [0, 0, .215], [.61, .48, .6], flower(.06, "ffe9a8", "ff8a2a")),
        // A good-morning towel over the shoulders.
        ["soft", white, 0, -.13, .44, .5, .17, .075, 0, 24], ["soft", white, -.21, .1, .37, .13, .05, .27, 0, 8], ["soft", white, .21, .1, .37, .13, .05, .27, 0, 8],
        ["soft", "58b7e8", -.21, .13, .29, .134, .052, .028, 0, 8], ["soft", "58b7e8", .21, .13, .29, .134, .052, .028, 0, 8]],
      cloth:[["flare", dress, 0, 0, -.13, .74, .66, .42], ["flare", trim, 0, 0, -.335, .77, .69, .05],
        ...scatter(12, [0, 0, -.13], [.66, .58, .6], flower(.07, "ffe9a8", "ff8a2a"), -.5, .2)],
      head:[...f.head, ["oval", "35242c", 0, -.05, .375, .69, .6, .5], ["oval", "35242c", 0, -.19, .24, .56, .32, .42],
        ...curl(0, .2, .55, 20), ...curl(-.2, .17, .5, 20, 18), ...curl(.2, .17, .5, 20, -18), ...curl(0, .02, .645), ...curl(-.215, .0, .575, 0, 0), ...curl(.215, 0, .575),
        ...curl(0, -.19, .6, -20), ...curl(-.2, -.2, .51, -20, -14), ...curl(.2, -.2, .51, -20, 14), ...curl(-.1, -.325, .42, -40), ...curl(.1, -.325, .42, -40), ...curl(0, -.36, .26, -60),
        // Pain patches on the temples. She means business.
        ["soft", "f3e2c0", -.262, .155, .3, .1, .02, .085, 58], ["soft", "f3e2c0", .262, .155, .3, .1, .02, .085, -58]],
      leftArm:arm(dress, trim, skin, 1.12), rightArm:arm(dress, trim, skin, 1.12), leftHand:hand(skin), rightHand:hand(skin),
      leftLeg:leg, rightLeg:leg, leftFoot:foot, rightFoot:foot };
  }
  function rider() {
    const skin = "a9693f", coat = "6d3fd6", gold = "ffd21f", jeans = "31456e", f = face({ skin, blush:"b9583c" });
    const rim = [[-50, -42], [-25, -42], [0, -42], [25, -42], [50, -42], [50, -12], [50, 18], [25, 18], [0, 18], [-25, 18], [-50, 18], [-50, -12], [-50, -42]].map(([a, b]) => {
      const t = a * Math.PI / 180, r = b * Math.PI / 180;
      return [Math.sin(t) * Math.cos(r) * .402, -.01 + Math.cos(t) * Math.cos(r) * .402, .285 + Math.sin(r) * .382];
    });
    const leg = [["round", jeans, 0, 0, -.139, .195, .25, .364], ["oval", jeans, 0, 0, -.294, .18, .22, .168], ["soft", "2a2f45", 0, .1, -.29, .13, .04, .14]];
    const foot = [["soft", jeans, 0, 0, -.135, .165, .2, .286], ["round", "f4f4f4", 0, .041, -.289, .2, .32, .14], ["soft", coat, 0, .042, -.35, .206, .33, .042], ["soft", coat, 0, .1, -.25, .15, .1, .03]];
    return { scale:1, ...f,
      hips:[["round", jeans, 0, 0, .03, .41, .3, .18], ["soft", ink, 0, 0, .096, .415, .3, .06]],
      chest:[["oval", coat, 0, 0, .234, .52, .38, .57], ["round", coat, 0, 0, .25, .49, .36, .4], ["soft", gold, 0, 0, .2, .505, .372, .05], ["soft", "f4f6ff", 0, 0, .15, .5, .37, .026],
        ["drum", skin, 0, 0, .4885, .2, .2, .16], ["oval", coat, 0, 0, .43, .3, .28, .11], ["soft", ink, -.15, .17, .3, .05, .03, .3, 0, 8], ["soft", ink, .15, .17, .3, .05, .03, .3, 0, 8]],
      back:[["soft", coat, 0, -.27, .03, .68, .5, .6], ["soft", "5630b4", 0, -.27, .35, .71, .53, .09], ["soft", gold, 0, -.27, -.2, .7, .52, .06],
        ["soft", "f4f6ff", 0, -.522, .05, .56, .012, .25], ["soft", "ff5b4a", -.29, -.522, -.2, .06, .02, .05], ["soft", "ff5b4a", .29, -.522, -.2, .06, .02, .05],
        ["LABEL SUGOD!", coat, 0, -.531, .055, .52, 1, .2, 180]],
      head:[...f.head, ["helmet", coat, 0, -.01, .285, .8, .8, .76], ["visor", "9be4ff", 0, .005, .3, .83, .83, .8], ["visor", gold, 0, -.02, .34, .3, .84, .84],
        ...rim.slice(1).map((p, i) => rod(ink, rim[i], p, .02)), ["oval", gold, 0, -.06, .4, .15, .72, .57],
        ...both([["pebble", ink, .4, .06, .36, .05, .11, .11]])],
      leftArm:arm(coat, gold, coat), rightArm:arm(coat, gold, coat), leftHand:hand("2c2c38", coat), rightHand:hand("2c2c38", coat),
      leftLeg:leg, rightLeg:leg, leftFoot:foot, rightFoot:foot };
  }
  function puspin() {
    const fur = "f08a2c", dark = "b8551a", pale = "fff3df", f = face({ skin:fur, blush:"ff9d6b", iris:"26301c", eye:1.16, wide:1.1, nose:false, brow:dark });
    const stripe = (z, w, y = -.17) => ["oval", dark, 0, y, z, w, .1, .062];
    const leg = [["oval", fur, 0, 0, -.15, .19, .23, .36], ["oval", dark, 0, -.05, -.15, .197, .15, .05]];
    const foot = [["taper", fur, 0, 0, -.14, .13, .14, .3], ["oval", pale, 0, .04, -.31, .19, .3, .13]];
    const paw = [["pebble", fur, 0, 0, 0, .125, .126, .131], ["taper", fur, 0, 0, -.1, .118, .118, .19], ["oval", pale, 0, .01, -.225, .15, .155, .15]];
    return { scale:.84, ...f,
      eyes:[...both([["oval", "d9f26a", .13, -.012, 0, .185, .07, .205, 18], ["oval", "1c2416", .122, .022, 0, .08, .036, .16, 18], ["pebble", white, .1, .042, .045, .036, .016, .04]])],
      hips:[["oval", fur, 0, 0, .05, .47, .39, .34]],
      chest:[["oval", fur, 0, 0, .22, .5, .4, .6], ["oval", pale, 0, .085, .2, .36, .27, .46], stripe(.36, .3, -.165), stripe(.25, .34, -.17), stripe(.14, .3, -.165),
        ["drum", "e2364a", 0, .01, .462, .3, .3, .05], ["pebble", "ffd84a", 0, .165, .44, .07, .05, .07]],
      head:[...f.head, ["oval", pale, -.075, .262, .118, .2, .15, .15], ["oval", pale, .075, .262, .118, .2, .15, .15], ["pebble", "ff7f9c", 0, .335, .172, .07, .05, .05],
        ...both([["cone", fur, .23, -.01, .575, .25, .17, .28, 0, 0, 20], ["cone", "ffb3bd", .228, .038, .56, .16, .11, .2, 0, 0, 20],
          ["pipe", white, .3, .235, .135, .013, .013, .26, 0, 0, 82], ["pipe", white, .295, .235, .09, .013, .013, .25, 0, 0, 98]]),
        ["oval", dark, 0, .1, .53, .07, .3, .09, 0, 22], ["oval", dark, -.12, .08, .52, .06, .26, .08, 14, 22], ["oval", dark, .12, .08, .52, .06, .26, .08, -14, 22],
        stripe(.42, .34, -.21), stripe(.31, .4, -.23), stripe(.2, .34, -.21),
        // A street cat has been in fights: one patched ear.
        ["soft", "ffe6b8", .26, .066, .6, .13, .02, .05, 0, 0, 45], ["soft", "ffe6b8", .26, .068, .6, .13, .02, .05, 0, 0, -45]],
      tail:[["taper", fur, 0, 0, .16, .11, .11, .36, 0, 180], ["drum", dark, 0, 0, .13, .118, .118, .05], ["drum", dark, 0, 0, .24, .122, .122, .05]],
      tip:[["round", fur, 0, 0, .1, .12, .12, .26], ["drum", dark, 0, 0, .06, .125, .125, .05], ["oval", pale, 0, 0, .23, .13, .13, .17]],
      leftArm:[["oval", fur, 0, 0, -.1, .15, .17, .3], ["oval", dark, 0, -.03, -.1, .156, .14, .045]], rightArm:[["oval", fur, 0, 0, -.1, .15, .17, .3], ["oval", dark, 0, -.03, -.1, .156, .14, .045]],
      leftHand:paw, rightHand:paw, leftLeg:leg, rightLeg:leg, leftFoot:foot, rightFoot:foot };
  }
  function cong() {
    const skin = "d99a6c", barong = "f6ecd2", lace = "d2b877", slacks = "2c2b38", f = face({ skin, blush:"e27a5c", wide:1.06, eye:.94 });
    const leg = [["round", slacks, 0, 0, -.139, .2, .25, .364], ["oval", slacks, 0, 0, -.294, .185, .22, .168]];
    const foot = [["soft", slacks, 0, 0, -.135, .168, .2, .286], ["round", "14131a", 0, .045, -.3, .19, .33, .13], ["oval", "77758c", .03, .13, -.262, .05, .08, .03], ["soft", "4a3324", 0, .042, -.355, .196, .33, .034]];
    const sleeve = arm(barong, barong, barong, 1.05), cuffed = [...hand(skin, barong), ["drum", lace, 0, 0, -.16, .135, .135, .036]];
    return { scale:1.03, ...f,
      mouth:[["oval", "6b2027", 0, 0, 0, .27, .05, .15], ["soft", white, 0, .014, .035, .23, .036, .07], ["soft", white, 0, .012, -.042, .18, .034, .03], ["pebble", "ffd23c", .06, .024, .035, .04, .03, .06]],
      hips:[["oval", slacks, 0, 0, .03, .48, .4, .28]],
      chest:[["oval", barong, 0, .03, .19, .62, .55, .6], ["oval", barong, 0, 0, .3, .56, .44, .42], ["drum", barong, 0, .01, -.03, .53, .46, .17], ["drum", skin, 0, 0, .4885, .23, .23, .16],
        ["oval", white, 0, .04, .45, .3, .26, .075], ["soft", lace, 0, .262, .22, .15, .06, .42, 0, 3],
        ...[0, 1, 2, 3].flatMap(i => [["pebble", white, 0, .296, .08 + i * .09, .05, .03, .05], ["pebble", white, -.05, .288, .125 + i * .09, .028, .03, .028], ["pebble", white, .05, .288, .125 + i * .09, .028, .03, .028]]),
        ["drum", lace, 0, .01, -.105, .54, .47, .025]],
      // The people's money, in one easy-to-carry sack.
      back:[["oval", "b98d4f", 0, -.2, -.04, .62, .52, .62], ["oval", "a87b40", 0, -.2, -.17, .56, .48, .38], ["cone", "b98d4f", .06, -.12, .3, .26, .24, .22, 0, -14], ["drum", "7c2d2d", .055, -.135, .245, .17, .17, .05, 0, -14],
        ["LABEL P", "2f6b2c", 0, -.485, -.04, .36, 1, .4, 180], ["soft", "2f6b2c", 0, -.482, .055, .36, .012, .022], ["soft", "2f6b2c", 0, -.482, .012, .36, .012, .022]],
      head:[...f.head, ["oval", "1d1a24", 0, -.06, .385, .735, .62, .5], ["oval", "1d1a24", 0, -.2, .25, .6, .32, .42],
        // Side part and half a jar of pomade.
        ["oval", "1d1a24", -.2, .1, .5, .26, .36, .22, 0, 0, -38], ["oval", "1d1a24", .06, .13, .565, .56, .36, .2, 0, 6, 10], ["oval", "1d1a24", .1, -.02, .6, .46, .52, .13, 0, 0, 8],
        ...[0, 1, 2].map(i => ["oval", "474063", .0 + i * .1, .1 - i * .03, .652 - i * .016, .04, .26, .034, -8, 5, 8]),
        ["oval", skin, 0, .12, .02, .42, .34, .17], ["oval", "1d1a24", -.05, .326, .142, .1, .03, .032, 0, 0, 14], ["oval", "1d1a24", .05, .326, .142, .1, .03, .032, 0, 0, -14]],
      leftArm:sleeve, rightArm:sleeve, leftHand:[...cuffed, ["drum", "ffc62e", 0, 0, -.175, .142, .142, .04]], rightHand:cuffed,
      leftLeg:leg, rightLeg:leg, leftFoot:foot, rightFoot:foot };
  }
  // What the shock shows.
  function skeleton() {
    const b = "f4ffff", k = "0d1430", bone = (z, h) => [["pipe", b, 0, 0, z, .06, .06, h], ["pebble", b, 0, 0, z + h / 2, .11, .1, .08], ["pebble", b, 0, 0, z - h / 2, .11, .1, .08]];
    const rib = (z, w) => [["drum", b, 0, .01, z, w, w * .74, .036]];
    const paw = [...bone(-.1, .18), ["pebble", b, 0, 0, -.225, .1, .06, .09], ...[-1, 0, 1].map(i => ["pipe", b, i * .035, .01, -.29, .024, .024, .1])];
    const foot = [...bone(-.15, .27), ["oval", b, 0, .05, -.33, .1, .27, .07]];
    return { scale:1, hips:[["oval", b, 0, 0, .03, .36, .2, .14], ["pebble", k, -.08, .08, .03, .09, .06, .08], ["pebble", k, .08, .08, .03, .09, .06, .08]],
      chest:[["pipe", b, 0, -.03, .2, .07, .07, .52], ...rib(.1, .3), ...rib(.2, .4), ...rib(.3, .44), ...rib(.39, .38), ["pipe", b, 0, 0, .42, .05, .05, .5, 0, 0, 90]],
      head:[["oval", b, 0, .01, .32, .6, .58, .54], ["soft", b, 0, .11, .09, .36, .3, .15], ...both([["oval", k, .13, .24, .29, .19, .14, .21]]), ["cone", k, 0, .3, .185, .07, .06, .08],
        ...[-2, -1, 0, 1, 2].map(i => ["soft", k, i * .062, .262, .1, .012, .02, .1])],
      leftArm:bone(-.12, .24), rightArm:bone(-.12, .24), leftHand:paw, rightHand:paw, leftLeg:bone(-.15, .3), rightLeg:bone(-.15, .3), leftFoot:foot, rightFoot:foot };
  }
  function batch(plan, atlas) {
    const out = new Mesh.Batch(atlas), r = Mesh.rad;
    for (const bone of bones) for (const [shape, color, x, y, z, w, d, h, rz = 0, rx = 0, ry = 0] of plan[bone] || []) {
      const m = Mesh.poses(x, y, z, rz * r, rx * r, ry * r, w, d, h);
      if (shape.startsWith("LABEL")) out.append(quad, m, color, 2, at[bone], atlas.put(shape.slice(6), w / h, "Shrikhand"));
      else out.append(kit.meshes[shape], m, color, color[0] === "!" ? 1 : 0, at[bone]);
    }
    return out;
  }
  const plans = { nanay, rider, puspin, cong, skeleton };
  function build(key, atlas) { const plan = plans[key](); return { batch:batch(plan, atlas), scale:plan.scale }; }
  return { bones, at, build, quad, both };
})(JumperMesh, JumperShapes);
