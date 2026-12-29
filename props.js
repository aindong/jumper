// Things people carry, throw, stand on and get stuck in. Parts read [shape, colour, x, y, z, w, d, h, rz, rx, ry].
const JumperProps = ((Mesh, kit, Racers) => {
  "use strict";
  const { quad, both } = Racers, { abs, max } = Math, dark = "2b1a1e", cream = "fff1d6", glass = "31445c";
  const parts = {
    tsinelas:[["oval", "2f9be0", 0, 0, 0, .3, .66, .07], ["soft", "bfe6ff", 0, 0, .035, .27, .6, .02], ["pipe", "ffe14d", -.07, .1, .09, .04, .04, .24, 26, -52], ["pipe", "ffe14d", .07, .1, .09, .04, .04, .24, -26, -52]],
    kape:[["drum", "fffaf0", 0, 0, 0, .3, .3, .3], ["drum", "d9372f", 0, 0, -.02, .306, .306, .1], ["drum", "4a2412", 0, 0, .145, .25, .25, .03], ["pipe", "fffaf0", .18, 0, .06, .045, .045, .16], ["pipe", "fffaf0", .18, 0, -.07, .045, .045, .12, 0, 0, 60], ["pipe", "fffaf0", .16, 0, .13, .045, .045, .1, 0, 0, 100]],
    // A walis tambo: long handle, wide soft fan.
    walis:[["pipe", "c98a45", 0, .42, 0, .07, .07, 1.35, 0, 90], ["drum", "d9372f", 0, -.3, 0, .16, .16, .2, 0, 90], ["drum", "2f9be0", 0, -.42, 0, .2, .17, .08, 0, 90],
      ...[-3, -2, -1, 0, 1, 2, 3].map(i => ["oval", i % 2 ? "e8c878" : "d3a650", i * .105, -.86 + abs(i) * .03, 0, .17, .15, .95, i * 10, 90])],
    kaldero:[["pot", "c4ccd6", 0, 0, .2, .84, .84, .5, 0, 180], ["drum", "aeb7c4", 0, 0, -.03, .9, .9, .05], ["drum", "8e97a6", 0, 0, .44, .5, .5, .04], ...both([["pipe", "8e97a6", .5, 0, .08, .05, .05, .22, 0, 90], ["pipe", "8e97a6", .46, .1, .08, .05, .05, .12, 0, 0, 90], ["pipe", "8e97a6", .46, -.1, .08, .05, .05, .12, 0, 0, 90]])],
    mic:[["taper", "2c2c38", 0, 0, -.06, .09, .09, .34, 0, 180], ["drum", "ffd21f", 0, 0, .09, .13, .13, .04], ["pebble", "b9c2d0", 0, 0, .19, .2, .2, .2], ["drum", "8d96a6", 0, 0, .19, .205, .205, .02]],
    tarp:[["pipe", "f4f4f4", 0, 0, .3, .05, .05, 1.04, 0, 0, 90], ["pipe", "f4f4f4", 0, 0, -.3, .05, .05, 1.04, 0, 0, 90], ["soft", "2f6fe0", 0, 0, 0, .96, .03, .58], ["soft", "ffd21f", 0, .018, -.2, .96, .012, .14], ["oval", "d99a6c", -.24, .02, .04, .26, .05, .32], ["oval", "1d1a24", -.24, .02, .16, .28, .054, .14], ["oval", "fffaf0", -.24, .046, -.03, .13, .02, .05], ["soft", "fffaf0", .16, .018, .1, .42, .012, .07], ["soft", "fffaf0", .16, .018, -.02, .34, .012, .05]],
    brownout:[["pebble", "3a4a63", 0, 0, .1, .44, .44, .46], ["drum", "7b879b", 0, 0, -.17, .22, .22, .16], ["drum", "4d586b", 0, 0, -.27, .15, .15, .06], ["soft", "ff4b4b", 0, .2, .06, .78, .08, .1, 0, 0, 42]],
    box:[["soft", "d8a061", 0, 0, 0, .92, .92, .84], ["soft", "f2ead6", 0, 0, 0, .94, .2, .86], ["soft", "f2ead6", 0, 0, 0, .2, .94, .86], ["soft", "e0473a", 0, 0, -.27, .945, .945, .07], ["soft", "2f6fe0", 0, 0, .27, .945, .945, .07]],
    coin:[["drum", "ffc21a", 0, 0, 0, .46, .46, .085, 0, 90], ["drum", "ffe27a", 0, 0, 0, .37, .37, .1, 0, 90], ["soft", "b87400", 0, 0, .07, .28, .114, .02], ["soft", "b87400", 0, 0, .025, .28, .114, .02]],
    afro:[["oval", "241a20", 0, -.04, .47, 1.06, .98, .86], ...Array.from({ length:15 }, (_, i) => { const a = i * 2.4, v = -.25 + i / 15 * 1.1, r = Math.sqrt(max(0, 1 - v * v));
      return ["pebble", i % 3 ? "2e2128" : "3b2b33", Math.cos(a) * r * .46, -.05 + Math.sin(a) * r * .42, .47 + v * .36, .42, .4, .38]; })],
    megaphone:[["cone", "f4f6fb", 0, .3, 0, .82, .82, .7, 0, 90], ["drum", "d9372f", 0, .62, 0, .86, .86, .1, 0, 90], ["drum", "2b2630", 0, .66, 0, .6, .6, .06, 0, 90], ["drum", "d9372f", 0, -.12, 0, .3, .3, .34, 0, 90], ["soft", "2b2630", 0, -.12, -.3, .12, .2, .4, 0, 14]],
    candle:[["drum", "fff6e0", 0, 0, .13, .09, .09, .26], ["drum", "b9c2d0", 0, 0, .01, .26, .26, .03], ["oval", "*ffb63d", 0, 0, .33, .07, .07, .15], ["pebble", "*fff3c4", 0, 0, .31, .04, .04, .07]]
  };

  // Traffic, built once for each colour. Fronts face +Y. Nothing here has moved since noon.
  function jeepney(paint, band, chrome = "dfe6ee") {
    return [["soft", chrome, 0, 2.55, .82, 1.72, 1.05, .68], ["soft", paint, 0, 2.5, 1.15, 1.74, 1.1, .12], ["soft", paint, 0, -.35, 1.05, 1.92, 4.75, .72], ["soft", band, 0, -.35, .82, 1.95, 4.78, .16], ["soft", chrome, 0, -.35, .66, 1.94, 4.8, .1],
      ["box", glass, 0, 1.98, 1.72, 1.62, .06, .5, 0, -8], ["soft", paint, 0, -.42, 2.2, 1.98, 5.1, .2], ["soft", band, 0, 2.12, 2.18, 1.99, .16, .26], ["soft", chrome, 0, -.42, 2.33, 1.5, 4.2, .05],
      ...both([["soft", paint, .92, 1.8, 1.72, .08, .1, .9], ["soft", paint, .92, -.5, 1.72, .06, .08, .9], ["soft", paint, .92, -2.7, 1.72, .08, .1, .9], ["drum", "1e1a20", .8, 2.35, .42, .84, .84, .26, 0, 0, 90], ["drum", chrome, .87, 2.35, .42, .42, .42, .18, 0, 0, 90],
        ["drum", "1e1a20", .8, -1.75, .42, .84, .84, .26, 0, 0, 90], ["drum", chrome, .87, -1.75, .42, .42, .42, .18, 0, 0, 90], ["drum", "*fff0b8", .6, 3.08, .9, .3, .3, .08, 0, 90], ["soft", "*ff3b30", .78, -2.76, 1.1, .2, .06, .14],
        ["pipe", chrome, .62, -.42, 2.44, .05, .05, 4.1, 0, 90], ["pebble", "ffd21f", .5, 2.9, 1.28, .12, .2, .14]]),
      ["box", "1e1a20", 0, 3.09, .78, 1.05, .04, .34], ["soft", chrome, 0, 3.2, .5, 1.8, .12, .16], ["box", glass, 0, -2.78, 1.72, 1.2, .05, .6]];
  }
  function car(paint, taxi) {
    return [["soft", paint, 0, 0, .62, 1.72, 4, .56], ["soft", paint, 0, -.2, 1.12, 1.5, 2.1, .62], ["box", glass, 0, .86, 1.12, 1.32, .06, .5, 0, 24], ["box", glass, 0, -1.25, 1.12, 1.32, .06, .48, 0, -18], ["soft", paint, 0, -.2, 1.44, 1.42, 1.7, .08],
      ...both([["box", glass, .75, -.2, 1.16, .04, 1.7, .4], ["drum", "1e1a20", .76, 1.25, .34, .68, .68, .24, 0, 0, 90], ["drum", "1e1a20", .76, -1.25, .34, .68, .68, .24, 0, 0, 90], ["pebble", "*fff3c8", .6, 1.98, .72, .3, .08, .16], ["pebble", "*ff3b30", .62, -2, .74, .3, .06, .16]]),
      ...(taxi ? [["soft", "*ffe27a", 0, -.1, 1.58, .5, .22, .18]] : [])];
  }
  function bus(paint, band) {
    return [["soft", paint, 0, 0, 1.65, 2.3, 8.4, 2.4], ["soft", band, 0, 0, 1.0, 2.34, 8.44, .3], ["soft", "f4f4f4", 0, 0, 2.9, 2.2, 8.2, .16], ["soft", "cfd6de", 0, 1.6, 3.06, 1.3, 1.9, .28], ["soft", "cfd6de", 0, -2, 3.06, 1.3, 1.9, .28],
      ["box", glass, 0, 4.21, 2.05, 1.9, .05, .95], ["box", glass, 0, -4.21, 2.15, 1.6, .05, .7], ...both([["box", glass, 1.16, 0, 2.05, .04, 7.6, .78], ["drum", "1e1a20", 1, 2.7, .48, .96, .96, .3, 0, 0, 90], ["drum", "1e1a20", 1, -2.7, .48, .96, .96, .3, 0, 0, 90], ["soft", "*ff3b30", .95, -4.22, 1.2, .24, .05, .3], ["soft", "*fff3c8", .9, 4.22, 1, .3, .05, .2]])];
  }
  function trike(paint) {
    return [["soft", paint, .42, -.1, .95, 1.05, 1.6, .9], ["soft", paint, .1, -.15, 1.86, 2, 2.1, .12], ["soft", "ffd21f", .1, .9, 1.8, 2, .08, .2], ["box", glass, .42, .72, 1.45, .9, .04, .4], ["soft", dark, -.52, -.1, .74, .28, 1.5, .24], ["pebble", paint, -.52, .3, .95, .32, .6, .3],
      ["drum", "1e1a20", -.52, .85, .32, .62, .62, .14, 0, 0, 90], ["drum", "1e1a20", -.52, -.85, .32, .62, .62, .14, 0, 0, 90], ["drum", "1e1a20", .92, -.2, .32, .62, .62, .14, 0, 0, 90], ["pebble", "*fff3c8", -.52, 1.05, .98, .2, .1, .2], ["pipe", "9aa3b0", -.5, -.95, 1.35, .05, .05, 1]];
  }
  const vehicles = [jeepney("e0473a", "ffd21f"), jeepney("2f9be0", "ff7f3a"), jeepney("38b26f", "ffd21f"), jeepney("ffb52b", "d9372f"), jeepney("b04bd1", "4be0d0"),
    car("f4f6f8", true), car("d9443a"), car("3c4658"), car("f2c12e"), bus("3a78d8", "ffd21f"), bus("e95f3b", "fff1d6"), trike("35b56a"), trike("ef4f86"), trike("2f9be0")];
  const roofs = vehicles.map((_, i) => i < 5 ? 2.36 : i < 9 ? 1.48 : i < 11 ? 3.0 : 1.92), lengths = vehicles.map((_, i) => i < 5 ? 6.2 : i < 9 ? 4.3 : i < 11 ? 8.8 : 2.4);

  // One neighbour in the crowd. Light enough to have hundreds.
  function neighbour(skin, shirt, pants, hair, arms, thing) {
    const out = [["oval", shirt, 0, 0, .86, .46, .36, .62], ["oval", skin, 0, .01, 1.4, .5, .46, .5], ["pebble", hair, 0, -.04, 1.52, .55, .5, .4], ["soft", pants, 0, 0, .4, .36, .26, .62], ["pebble", "4a1d22", 0, .225, 1.3, .14, .05, .11],
      ...both([["pebble", dark, .1, .225, 1.43, .06, .04, .08], arms ? ["pipe", skin, .3, .03, 1.45, .11, .11, .66, 0, 0, 16] : ["pipe", skin, .27, .06, .85, .1, .1, .5, 0, 14, -10], ["pebble", skin, arms ? .39 : .31, arms ? .03 : .12, arms ? 1.78 : .62, .15, .15, .15]])];
    if (thing === 1) out.push(["taper", "ffe14d", .42, .06, 1.95, .16, .16, .4, 0, 180]);
    if (thing === 2) out.push(["soft", "fffaf0", 0, .05, 2.02, .95, .03, .4]);
    if (thing === 4) out.push(["soft", "2b2630", .42, .1, 1.95, .17, .04, .3], ["soft", "*f4fbff", .42, .075, 1.95, .14, .01, .26]);
    if (thing === 3) out.push(["drum", "c4ccd6", -.42, .06, 1.9, .42, .42, .16, 0, 80], ["pipe", "c98a45", .44, .1, 1.95, .05, .05, .4, 0, 0, 40]);
    return out;
  }
  // Adds a parts list to a batch, placed, turned and scaled. "!" colours glow, "*" ones glow in a brownout too. The motion number makes a crowd jump or a cloth sway.
  function add(batch, list, x = 0, y = 0, z = 0, yaw = 0, scale = 1, motion = 0) {
    const r = Mesh.rad, anchor = Mesh.poses(x, y, z, yaw, 0, 0, scale, scale, scale);
    for (const [shape, color, a, b, c, w, d, h, rz = 0, rx = 0, ry = 0] of list)
      batch.append(kit.meshes[shape], Mesh.times(anchor, Mesh.poses(a, b, c, rz * r, rx * r, ry * r, w, d, h)),
        color.replace("*", ""), color[0] === "!" ? 1 : color[0] === "*" ? 8 : 0, motion);
  }
  function word(batch, text, x, y, z, w, h, color, yaw = 0, face = "Shrikhand", motion = 0, tilt = 0) {
    batch.append(quad, Mesh.poses(x, y, z, yaw, tilt, 0, w, 1, h), color, 2, motion, batch.atlas.put(text, w / h, face));
  }
  return { parts, vehicles, roofs, lengths, neighbour, add, word, quad };
})(JumperMesh, JumperShapes, JumperRacers);
