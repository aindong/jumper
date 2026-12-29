// WebGL 2: one lit shader for everything solid, a sky, a shadow map and a sheet of glowing sprites.
// The view is mirrored, so signs and faces built for +Y read the right way round.
const JumperGL = (() => {
  "use strict";
  const place = `
  layout(location=0) in vec3 point;
  layout(location=1) in vec4 normal;
  layout(location=2) in vec4 paint;
  layout(location=3) in uvec4 info;
  layout(location=4) in vec2 at;
  uniform mat4 camera, root, bones[18];
  uniform bool skinned;
  uniform float seconds, beat, hype;
  mat4 object() { return skinned ? bones[info.y] : root; }
  vec4 stand() {
    vec4 p = object() * vec4(point, 1.);
    if (!skinned && info.y > 0u) {
      float n = float(info.y);
      if (info.y < 100u) p.z += abs(sin(beat * 3.1416 + n * 2.4)) * (.05 + .22 * hype);
      else if (info.y < 200u) p.xy += vec2(.8, .5) * sin(seconds * 2.6 + n * 1.3 + p.z * 1.1) * .055 * float(info.z) / 100.;
      else p.z += sin(seconds * 53. + n) * .008;
    }
    return p;
  }`;
  const solidV = `#version 300 es
  ${place}
  uniform mat4 sun; uniform vec3 rays;
  out vec3 colour, norm, world, shade;
  out vec2 uv;
  flat out uint mode;
  void main() {
    vec4 p = stand();
    norm = mat3(object()) * normal.xyz;
    colour = paint.rgb; world = p.xyz; mode = info.x; uv = at;
    vec3 n = normalize(norm);
    shade = (sun * vec4(p.xyz + n * (.03 + .13 * (1. - abs(dot(n, rays)))), 1.)).xyz * .5 + .5;
    gl_Position = camera * p;
  }`;
  const solidF = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  uniform sampler2D signs; uniform sampler2DShadow depth;
  uniform vec3 eye, rays; uniform vec4 tint, lamp; uniform float dark, glow, seconds; uniform bool skinned;
  in vec3 colour, norm, world, shade; in vec2 uv; flat in uint mode;
  out vec4 result;
  float sunlight(vec3 q) {
    if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
    vec2 o = vec2(.00045, .0009); float s = 0.;
    s += texture(depth, q + vec3(-o.x, -o.y, 0.)); s += texture(depth, q + vec3(o.y, -o.x, 0.));
    s += texture(depth, q + vec3(o.x, o.y, 0.)); s += texture(depth, q + vec3(-o.y, o.x, 0.));
    vec2 edge = smoothstep(vec2(.5), vec2(.44), abs(q.xy - .5));
    return mix(1., s * .25, edge.x * edge.y);
  }
  void main() {
    vec3 paint = colour;
    if (mode == 3u) {
      vec2 v = uv * 2. - 1.;
      result = vec4(paint, .5 * pow(max(0., 1. - dot(v, v)), 1.6)); return;
    }
    if (mode == 4u) {
      float r = distance(uv, vec2(.5)), a = 1. - smoothstep(.46, .49, r);
      result = vec4(paint, a * (.16 + .84 * smoothstep(.36, .39, r))); return;
    }
    float ink = 1.;
    if (mode == 2u) {
      float a = texture(signs, uv).a, w = fwidth(a) * .7 + .001;
      ink = smoothstep(.5 - w, .5 + w, a);
      if (ink < .02) discard;
    }
    if (mode == 7u) paint = texture(signs, uv).rgb;
    vec3 n = normalize(norm), toEye = normalize(eye - world);
    float day = 1. - dark, up = n.z * .5 + .5;
    float lit = max(0., dot(n, rays)) * sunlight(shade);
    vec3 light = mix(vec3(.62, .43, .47), vec3(.60, .72, .98), up) * .84 + vec3(1.16, .86, .55) * lit;
    light *= mix(vec3(1.), vec3(.055, .08, .17), dark);
    vec3 d = lamp.xyz - world; float near = max(0., 1. - dot(d, d) / lamp.w);
    light += vec3(1.25, .86, .46) * near * near * (.45 + .55 * max(0., dot(n, normalize(d)))) * dark;
    vec3 c = paint * light;
    if (mode == 1u) c = paint * mix(1.12, .1, dark);
    if (mode == 8u) c = paint * 1.25;
    if (mode == 9u) c = paint * (.55 + .75 * step(.5, fract(seconds * 1.7 + world.x * .37))) * mix(1., .1, dark);
    if (mode == 2u || mode == 7u) c = mix(c, paint * mix(1., .12, dark), .4);
    if (skinned) c += (vec3(1., .8, .55) * day + vec3(.25, .4, .8) * dark) * pow(1. - max(0., dot(n, toEye)), 3.) * .5;
    c = mix(c, tint.rgb, tint.a) + tint.rgb * glow;
    float far = distance(world, eye), haze = 1. - exp(-pow(max(0., far - 30.) / 95., 1.35));
    vec3 fog = mix(vec3(1., .80, .61), vec3(.05, .07, .15), dark);
    c = mix(c, fog, haze * .92 * (mode == 8u ? .35 : 1.));
    float grey = dot(c, vec3(.3, .55, .15));
    result = vec4(mix(vec3(grey), c, 1.14), ink);
  }`;
  const shadowV = `#version 300 es
  ${place}
  void main() { gl_Position = camera * stand(); }`;
  const shadowF = `#version 300 es
  precision mediump float; void main() {}`;
  const skyV = `#version 300 es
  uniform mat3 turn; uniform vec2 lens; out vec3 ray;
  void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
    ray = turn * vec3(p * lens, 1.); gl_Position = vec4(p, 1., 1.);
  }`;
  const skyF = `#version 300 es
  precision highp float; in vec3 ray; uniform float dark, seconds; uniform vec3 glare; out vec4 result;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec3 r = normalize(ray); float h = max(0., r.z);
    vec3 c = mix(vec3(1., .80, .61), vec3(.98, .66, .55), smoothstep(0., .13, h));
    c = mix(c, vec3(.55, .60, .86), smoothstep(.1, .42, h));
    c = mix(c, vec3(.23, .42, .80), smoothstep(.35, 1., h));
    float s = max(0., dot(r, glare));
    c += vec3(1., .62, .25) * pow(s, 14.) * .42 + vec3(1., .92, .7) * smoothstep(.9984, .9991, s);
    vec2 q = r.xy / (h + .12) * 1.5 + seconds * .012;
    float cloud = noise(q) * .5 + noise(q * 2.1) * .3 + noise(q * 4.3) * .2;
    cloud = smoothstep(.5, .74, cloud) * smoothstep(.02, .2, h);
    c = mix(c, mix(vec3(1., .74, .62), vec3(1., .95, .86), smoothstep(.1, .5, h)), cloud * .72);
    vec3 night = mix(vec3(.05, .07, .15), vec3(.015, .02, .06), h) + step(.9975, hash(floor(r.xy / (h + .3) * 190.))) * .6 * h;
    result = vec4(mix(c, night, dark), 1.);
  }`;
  const dotV = `#version 300 es
  layout(location=0) in vec4 spot; layout(location=1) in vec4 ink; layout(location=2) in vec4 form;
  uniform mat4 camera; uniform vec3 right, up; uniform float dark; out vec2 uv; out vec4 colour; flat out float kind;
  void main() {
    vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; uv = q;
    q *= vec2(spot.w * form.y, spot.w);
    float c = cos(form.x), s = sin(form.x); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    colour = ink; kind = form.z;
    if (kind == 3.) colour.rgb *= 1. - .8 * dark; // dust has no light of its own
    gl_Position = camera * vec4(spot.xyz + right * q.x + up * q.y, 1.); gl_Position.z -= form.w * gl_Position.w;
    colour *= smoothstep(1.6, 4.6, gl_Position.w); // nothing small may cover the lens
  }`;
  // Kinds: 0 glow, 1 paper, 2 ring, 3 puff, 4 star, 5 streak. Colour alpha: 1 covers, 0 only adds light.
  const dotF = `#version 300 es
  precision highp float; in vec2 uv; in vec4 colour; flat in float kind; out vec4 result;
  void main() {
    float d = length(uv), a = 0.;
    if (kind < .5) a = pow(max(0., 1. - d), 2.);
    else if (kind < 1.5) a = 1.;
    else if (kind < 2.5) a = smoothstep(.76, .9, d) * smoothstep(1., .94, d);
    else if (kind < 3.5) a = smoothstep(1., .55, d);
    else if (kind < 4.5) { float r = mix(.4, 1., pow(abs(fract(atan(uv.x, uv.y) * .7958 + .5) - .5) * -2. + 1., 1.6)); a = smoothstep(r + .02, r - .06, d); }
    else a = pow(max(0., 1. - abs(uv.y)), 2.) * pow(max(0., 1. - abs(uv.x)), .6);
    if (a <= .004) discard;
    result = vec4(colour.rgb * a, colour.a * a);
  }`;

  function program(gl, v, f) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  // Batches carry 13 numbers a vertex. Packed, a vertex takes 28 bytes.
  function pack(v, bytes, count = v.length / 13) {
    const f = new Float32Array(bytes), n = new Int8Array(bytes), c = new Uint8Array(bytes), h = new Uint16Array(bytes);
    for (let i = 0; i < count; i++) {
      const s = i * 13, b = i * 28, w = i * 7, len = 127 / (Math.hypot(v[s + 3], v[s + 4], v[s + 5]) || 1);
      f[w] = v[s]; f[w + 1] = v[s + 1]; f[w + 2] = v[s + 2];
      for (let j = 0; j < 3; j++) { n[b + 12 + j] = v[s + 3 + j] * len; c[b + 16 + j] = Math.min(255, v[s + 6 + j] * 255 + .5); }
      const bone = v[s + 10], whole = Math.floor(bone + .0001);
      c[b + 20] = v[s + 9]; c[b + 21] = whole; c[b + 22] = Math.round((bone - whole) * 255);
      h[b / 2 + 12] = v[s + 11] * 65535; h[b / 2 + 13] = v[s + 12] * 65535;
    }
  }
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function basis(eye, look, roll = 0) {
    const f = unit(look.map((v, i) => v - eye[i])), side = unit(cross([0, 0, 1], f)), top = cross(f, side);
    const c = Math.cos(roll), s = Math.sin(roll);
    return { f, right:side.map((v, i) => v * c + top[i] * s), up:top.map((v, i) => v * c - side[i] * s) };
  }

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { antialias:true, alpha:false, powerPreference:"high-performance" });
    if (!gl) throw Error("WebGL 2 unavailable");
    const solid = program(gl, solidV, solidF), caster = program(gl, shadowV, shadowF),
      sky = program(gl, skyV, skyF), dots = program(gl, dotV, dotF);
    const SIZE = 2048, depth = gl.createTexture(), target = gl.createFramebuffer(), signs = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
    for (const [key, value] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.frontFace(gl.CW);

    function buffers(bytes, indices, usage) {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, bytes, usage);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, usage);
      for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(1, 4, gl.BYTE, true, 28, 12);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 16);
      gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 28, 20);
      gl.vertexAttribPointer(4, 2, gl.UNSIGNED_SHORT, true, 28, 24);
      gl.bindVertexArray(null);
      return { vao, vbo, ibo, count:indices.length };
    }
    function mesh(batch) {
      const bytes = new ArrayBuffer(batch.v.length / 13 * 28);
      pack(batch.v, bytes);
      return buffers(bytes, new Uint32Array(batch.i), gl.STATIC_DRAW);
    }
    // A mesh rebuilt every frame, such as the wires.
    function live(vertices, triangles) {
      const bytes = new ArrayBuffer(vertices * 28), m = buffers(bytes, new Uint32Array(triangles * 3), gl.DYNAMIC_DRAW);
      m.write = (v, i) => {
        pack(v, bytes);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(bytes, 0, v.length / 13 * 28));
        gl.bindVertexArray(m.vao); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, i); gl.bindVertexArray(null);
        m.count = i.length;
      };
      return m;
    }
    const MAX = 1800, sheet = new Float32Array(MAX * 12), sheetBuffer = gl.createBuffer(), sheetVao = gl.createVertexArray(), empty = gl.createVertexArray();
    gl.bindVertexArray(sheetVao); gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuffer); gl.bufferData(gl.ARRAY_BUFFER, sheet.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    function atlas(image) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, signs);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
      const best = gl.getExtension("EXT_texture_filter_anisotropic");
      if (best) gl.texParameterf(gl.TEXTURE_2D, best.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    const rays = unit([.62, -.46, .8]), still = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // Everything the sun sees around one point, snapped to whole texels so shadows don't crawl.
    function sunView(focus, reach) {
      const r = unit(cross([0, 0, 1], rays)), u = cross(rays, r), step = 2 * reach / SIZE;
      const a = Math.round(dot(focus, r) / step) * step, b = Math.round(dot(focus, u) / step) * step, c = dot(focus, rays), k = 1 / reach, d = 1 / 70;
      return new Float32Array([r[0] * k, u[0] * k, -rays[0] * d, 0, r[1] * k, u[1] * k, -rays[1] * d, 0,
        r[2] * k, u[2] * k, -rays[2] * d, 0, -a * k, -b * k, c * d, 1]);
    }
    function lens(view) {
      const { f, right, up } = basis(view.eye, view.look, view.roll), e = view.eye, near = .12, far = 420;
      const y = 1 / Math.tan(view.fov / 2), x = y / (view.w / view.h);
      const look = [right[0], up[0], -f[0], 0, right[1], up[1], -f[1], 0, right[2], up[2], -f[2], 0, -dot(right, e), -dot(up, e), dot(f, e), 1];
      const box = [x, 0, 0, 0, 0, y, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
      return { f, right, up, x, y, matrix:mul(box, look) };
    }
    function paint(prog, items, casting) {
      const u = prog.u;
      for (const it of items) {
        if (casting && it.flat) continue;
        gl.uniform1i(u.skinned, it.bones ? 1 : 0);
        if (it.bones) gl.uniformMatrix4fv(u.bones, false, it.bones); else gl.uniformMatrix4fv(u.root, false, it.m || still);
        if (!casting) { gl.uniform4fv(u.tint, it.tint || [0, 0, 0, 0]); gl.uniform1f(u.glow, it.glow || 0); }
        gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_INT, 0);
      }
    }
    // view: {x, y, w, h, eye, look, roll, fov, dark, lamp, focus, reach, clear}; items: {mesh, m | bones, tint, glow, flat}
    function render(view, items, sprites = [], time = {}) {
      const { seconds = 0, beat = 0, hype = 0 } = time, cam = lens(view), sun = sunView(view.focus, view.reach || 30);
      const marks = items.filter(i => i.flat), things = items.filter(i => !i.flat);
      for (const prog of [caster, solid]) {
        const u = prog.u; gl.useProgram(prog.p);
        gl.uniform1f(u.seconds, seconds); gl.uniform1f(u.beat, beat); gl.uniform1f(u.hype, hype);
      }
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true);
      if (view.dark < .97) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(caster.p); gl.uniformMatrix4fv(caster.u.camera, false, sun);
        gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 4);
        paint(caster, things, true);
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(view.x, view.y, view.w, view.h); gl.scissor(view.x, view.y, view.w, view.h); gl.enable(gl.SCISSOR_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.depthMask(false); gl.disable(gl.CULL_FACE);
      if (view.clear) { gl.clearColor(...view.clear, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      else {
        gl.useProgram(sky.p); gl.bindVertexArray(empty);
        gl.uniformMatrix3fv(sky.u.turn, false, [...cam.right, ...cam.up, ...cam.f]);
        gl.uniform2f(sky.u.lens, 1 / cam.x, 1 / cam.y); gl.uniform1f(sky.u.dark, view.dark); gl.uniform1f(sky.u.seconds, seconds);
        gl.uniform3fv(sky.u.glare, unit([.1, 1, .14]));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.depthMask(true); gl.enable(gl.CULL_FACE);
      const u = solid.u; gl.useProgram(solid.p);
      gl.uniformMatrix4fv(u.camera, false, cam.matrix); gl.uniformMatrix4fv(u.sun, false, sun);
      gl.uniform1i(u.signs, 0); gl.uniform1i(u.depth, 1); gl.uniform3fv(u.eye, view.eye); gl.uniform3fv(u.rays, rays);
      const [lx, ly, lz, far = 95] = view.lamp || view.focus; gl.uniform4f(u.lamp, lx, ly, lz, far); gl.uniform1f(u.dark, view.dark);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); paint(solid, things, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      paint(solid, marks, false);
      const n = Math.min(MAX, sprites.length);
      if (n) {
        for (let i = 0; i < n; i++) sheet.set(sprites[i], i * 12);
        gl.useProgram(dots.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(dots.u.camera, false, cam.matrix); gl.uniform1f(dots.u.dark, view.dark); gl.uniform3fv(dots.u.right, cam.right); gl.uniform3fv(dots.u.up, cam.up);
        gl.bindVertexArray(sheetVao); gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sheet, 0, n * 12);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
      gl.depthMask(true); gl.bindVertexArray(null);
      return cam;
    }
    return { gl, mesh, live, atlas, render, canvas };
  }
  return { create, mul, unit, cross, dot };
})();
