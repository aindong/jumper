// Runs the show: input, the clock, and what happens between races.
(async () => {
  "use strict";
  const H = JumperHud, R = JumperRules, T = JumperTrack, Sim = JumperSim, Stage = JumperStage, S = JumperSound, { $ } = H;
  const canvas = $("#view"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
  const keep = { get(k) { try { return localStorage.getItem("jumper-" + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("jumper-" + k, v); } catch { /* private window */ } } };
  let scene;
  try {
    await Promise.all(["400 40px Shrikhand", "600 20px Barlow", "800 20px Barlow"].map(f => document.fonts.load(f, "JUMPER ₱").catch(() => {})));
    scene = await JumperScene.create(canvas, n => { $(".bar i").style.width = n * 100 + "%"; });
  } catch (error) { console.error(error); H.screen("broken"); return; }
  canvas.addEventListener("webglcontextlost", () => location.reload()); // a phone took the graphics back: start fresh, not black
  H.use({ faces:scene.faces, items:scene.icons });
  $("#speaker i").style.backgroundImage = `url(${scene.icons.megaphone})`;
  S.load(JSON.parse($("#voices").textContent));

  let race = null, mode = "title", players = [0], picks = [], two = false, focus = "nanay", photos = [], ending = null, paused = false;
  let last = performance.now(), clock = 0, debt = 0, slow = 0, beat = 0, tempo = 120, party = .5, level = +keep.get("level") || 0, races = +keep.get("races") || 0, seen = {};
  const controls = [{}, {}], full = () => ({ w:innerWidth, h:innerHeight });

  // Menus
  function home() { mode = "title"; room.leave(); tag(""); H.room("", ""); race = Stage.lobby(scene); Stage.cut(); ending = null; document.body.classList.remove("night", "finale"); H.screen("title"); S.lights(true); S.mood(0, tempo = 124); party = .55; }
  // Back to the four waiting on the wires, from wherever we were.
  function street() { ending = null; paused = false; document.body.classList.remove("night", "finale"); if (mode === "race" || mode === "results") { race = Stage.lobby(scene); Stage.cut(); S.lights(true); S.mood(0, tempo = 124); } }
  function choose(n) { S.wake(); S.play.click(); street(); two = n > 1; picks = []; mode = "pick"; focus = keep.get("racer") in R.racers ? keep.get("racer") : "nanay"; H.screen("pick"); ask(); }
  const taken = () => room.stage ? room.others() : picks, open = () => Stage.keys.filter(k => !Object.values(taken()).includes(k));
  function ask() {
    const guest = room.stage && !room.host, n = room.size;
    $("#ask").textContent = two ? `Player ${picks.length + 1}, sino ka?` : "Sino ka?"; H.mark(focus, taken(), room.stage ? "IKAW" : "");
    $("#go").textContent = guest ? room.stage === "race" ? "Tumatakbo pa sila. Kasama ka sa susunod" : "Hinihintay ang host…" : two && !picks.length ? "ITO AKO!" : "TAKBO!";
    $("#go").disabled = !!guest; $("#back").textContent = room.stage ? "Umalis" : "Balik";
    H.room(room.stage && room.code, n < 2 ? "Ikaw pa lang. Ipadala ang link!" : n + " tao" + (n < 4 ? `, ${4 - n} bot` : ""));
  }
  function aim(key) {
    if (!open().includes(key)) return;
    if (focus === key) { if (!touch && !room.stage) take(); return ask(); }
    focus = key; S.wake(); S.play.click(); if (room.stage) room.pick(key); ask();
  }
  function take() {
    if (room.stage) { if (room.host) { S.wake(); room.go(R.rivals(2)); } return; }
    if (picks.includes(focus)) return;
    picks.push(focus);
    if (two && picks.length < 2) { S.play.item(); focus = Stage.keys.find(k => !picks.includes(k)); return ask(); }
    if (!two) keep.set("racer", focus);
    begin();
  }
  const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(o => o[1]);
  // plan: who races, when a room has decided that already.
  function begin(dark = false, plan = null) {
    S.wake();
    const skills = shuffle(R.rivals(two ? 2 : level)), rest = shuffle(Stage.keys.filter(k => !picks.includes(k)));
    plan ||= { seed:Math.floor(Math.random() * 2 ** 31), entries:[...picks.map(key => ({ key, human:true })), ...rest.map((key, i) => ({ key, human:false, skill:skills[i] }))] };
    race = Sim.create(plan); paused = false;
    $("#pause").hidden = false; race.dark = dark; players = plan.me ? [plan.me] : picks.map((_, i) => i); mode = "race"; ending = null; debt = slow = 0; seen = {};
    controls[0] = {}; controls[1] = {}; fingers.clear();
    scene.start(race, players); Stage.cut();
    H.build(race, players, two ? ["S", "↓"] : ["↓"]); document.body.classList.remove("night", "finale"); H.screen("race"); measure();
    S.lights(true); S.mood(.3, tempo = 138); S.play.cheer(); party = .8;
    $("#bill").classList.add("on"); setTimeout(() => $("#bill").classList.remove("on"), 2900);
    keep.set("races", ++races);
  }
  function measure() { photos = [...document.querySelectorAll(".photo")].map(n => { const b = n.getBoundingClientRect(), e = parseFloat(getComputedStyle(n).borderLeftWidth); return { x:b.left + e, y:b.top + e, w:b.width - 2 * e, h:b.height - 2 * e }; }); }
  addEventListener("resize", measure);

  // Online. The room says who plays, and its host's browser runs the race.
  const reasons = { absent:"Walang tao sa room na ito. Tama ba ang code? Sinusubukan ulit…", silent:"Hindi sumasagot ang room. Baka hinaharang ng Wi-Fi o data. Sinusubukan ulit…", offline:"Hindi maabot ang tagpuan ng mga room. May internet ba?",
    old:"Hindi kaya ng browser na ito ang online.", full:"Puno na ang room.", version:"Magkaiba ang bersyon ng laro. I-refresh ang page.", gone:"Sarado na ang room. Umalis ang host o naputol ang koneksyon." };
  const tag = code => { try { history.replaceState(null, "", location.href.split("#")[0] + (code && "#" + code)); } catch { /* opened from a folder */ } };
  function online(text = "") { street(); mode = "online"; room.leave(); tag(""); H.room("", ""); H.screen("online"); $("#wait").textContent = text; }
  function knock(code, key = keep.get("racer"), why = "") { online(`${why}Hinahanap ang room ${code}…`); tag(code); room.enter(code, key); light(); }
  function lobby() { street(); two = false; mode = "pick"; H.screen("pick"); gather(); }
  let crowd = 1;
  function gather() {
    light(); if (room.size > crowd) S.play.item(); crowd = room.size;
    if (room.stage === "lobby" && mode !== "pick") return lobby();
    if (mode === "pick") { focus = room.key; ask(); } else if (mode === "results") buttons();
  }
  const room = JumperRoom.create({ enter:lobby, change:gather, wait:why => { $("#wait").textContent = reasons[why]; },
    go(plan) { two = false; picks = [plan.entries[plan.me].key]; keep.set("racer", picks[0]); begin(ending?.kind === "gate", plan); return race; },
    // A host who went quiet is often just sending the link in another app, so we knock until the room answers again.
    out(why, racing, code) {
      tag(""); H.room("", ""); if (racing) H.note(players[0], "Nawala ang host. Bots na ang kalaban!");
      if (mode === "race") return; if (why === "lost") knock(code, focus, "Naputol ang koneksyon. "); else if (mode === "results") buttons(); else online(reasons[why]);
    } });
  // A phone that nobody touches locks itself, and is gone for the others. Not while in a room. Safari only allows this at a tap, so a host asks before the room is open.
  let lit = null;
  async function light() {
    if ((room.host || room.code) && !document.hidden) lit ||= navigator.wakeLock?.request("screen").then(l => { l.onrelease = () => { lit = null; }; return l; }, () => { lit = null; });
    else (await lit)?.release();
  }
  for (const type of ["click", "visibilitychange"]) document.addEventListener(type, light);
  // After an online race the host says what is next, once everyone is in.
  function buttons() {
    const guest = room.stage && !room.host, busy = !!room.stage && !race.over;
    $("#again").textContent = guest ? "Hinihintay ang host…" : busy ? "May tumatakbo pa…" : "ISA PA!"; $("#again").disabled = !!guest || busy;
    $("#change").textContent = guest ? "Umalis" : "Palit racer"; $("#change").disabled = !guest && busy;
  }
  async function share() {
    const url = (location.protocol.startsWith("http") ? location.origin + location.pathname : "https://aindong.github.io/jumper/") + "#" + room.code, b = $("#share"), text = b.textContent;
    try {
      if (touch && navigator.share) return await navigator.share({ title:"Jumper", text:`Karera sa kable! Room ${room.code}`, url });
      await navigator.clipboard.writeText(url); b.textContent = "Nakopya! I-paste sa chat"; setTimeout(() => { b.textContent = text; }, 2200);
    } catch (e) { if (e.name !== "AbortError") $("#seats").textContent = url; }
  }

  // Input. A press lasts at least one step, so quick taps are never lost.
  const solo = { ArrowLeft:[0, "left"], KeyA:[0, "left"], ArrowRight:[0, "right"], KeyD:[0, "right"], Space:[0, "hold"], KeyW:[0, "hold"], ArrowUp:[0, "hold"], ArrowDown:[0, "use"], KeyS:[0, "use"], KeyE:[0, "use"], ShiftLeft:[0, "use"], ShiftRight:[0, "use"], Enter:[0, "use"] };
  const pair = { KeyA:[0, "left"], KeyD:[0, "right"], KeyW:[0, "hold"], KeyS:[0, "use"], ArrowLeft:[1, "left"], ArrowRight:[1, "right"], ArrowUp:[1, "hold"], ArrowDown:[1, "use"] };
  function press(i, what) { const c = controls[i]; if (what === "hold") c.hold = c.fresh = true; else if (what === "use") c.use = true; else c.hop = what === "left" ? -1 : 1; }
  addEventListener("keydown", e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (mode === "race") {
      if (e.code === "Escape" || e.code === "KeyP") return pause(!paused);
      const key = !paused && (two ? pair : solo)[e.code];
      if (key) { e.preventDefault(); S.wake(); press(...key); }
    } else if (mode === "pick") {
      const step = { ArrowLeft:-1, KeyA:-1, ArrowRight:1, KeyD:1 }[e.code], free = open();
      if (step) aim(free[(free.indexOf(focus) + step + free.length) % free.length]);
      else if (e.code === "Escape") home();
      else if ((e.code === "Enter" || e.code === "Space") && !document.activeElement?.matches("button")) { e.preventDefault(); take(); }
    } else if (mode === "title" && (e.code === "Enter" || e.code === "Space") && !document.activeElement?.matches("button")) { e.preventDefault(); choose(1); }
    else if (mode === "online" && e.code === "Escape") home();
    else if (mode === "results" && e.code === "Enter" && !document.activeElement?.matches("button")) again();
  });
  addEventListener("keyup", e => { const key = (two ? pair : solo)[e.code]; if (key && key[1] === "hold") controls[key[0]].hold = false; });
  // A finger bends the wire until its player's last one lifts. Pulling down is still pulling, like a slingshot.
  // One flick is one wire, however long: every 30 px says which way the finger is going, and only a new way counts.
  const fingers = new Map(), panes = $("#panes"), pulling = i => [...fingers.values()].some(f => f.i === i && !f.item && !f.went);
  panes.addEventListener("pointerdown", e => {
    if (mode !== "race" || paused) return;
    e.preventDefault(); S.wake();
    const i = two && e.clientX > innerWidth / 2 ? 1 : 0, item = !!e.target.closest(".item");
    fingers.set(e.pointerId, { i, x:e.clientX, y:e.clientY, item, went:"" }); if (!item) press(i, "hold");
  });
  addEventListener("pointermove", e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, c = controls[f.i];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    const way = Math.abs(dx) > Math.abs(dy) ? dx < 0 ? "left" : "right" : dy < 0 ? "use" : "";
    Object.assign(f, { x:e.clientX, y:e.clientY });
    if (!way || way === f.went) return;
    f.went = way; press(f.i, way); c.hold = pulling(f.i);
    if (!c.hold) { c.fresh = false; c.cancel = true; } // a swipe cancels the pull it began with
  });
  const lift = e => {
    const f = fingers.get(e.pointerId), up = e.type === "pointerup"; if (!f) return;
    fingers.delete(e.pointerId);
    if (f.item) { if (up && !f.went) press(f.i, "use"); }
    else if (!pulling(f.i)) { controls[f.i].hold = false; if (!up) controls[f.i].cancel = true; }
  };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  // detail 0: pressed from the keyboard or by a screen reader. Fingers are handled above.
  panes.addEventListener("click", e => { const b = e.target.closest(".item"); if (b) { b.blur(); if (!e.detail) press([...panes.children].indexOf(b.closest(".pane")), "use"); } });
  addEventListener("contextmenu", e => { if (!e.target.closest("input")) e.preventDefault(); }); // a code can be pasted
  const release = () => { fingers.clear(); controls.forEach(c => { c.hold = false; c.cancel = true; }); };
  // A race with friends waits for nobody. The same card opens, and everyone keeps running behind it.
  function pause(on) {
    if (mode !== "race" || ending) return;
    paused = on; if (!room.stage) S.hold(on); $("#paused h2").textContent = room.stage ? "Tumatakbo pa sila!" : "Sandali lang";
    H.screen(on ? "paused" : "race"); if (on) { release(); $("#resume").focus({ preventScroll:true }); }
  }
  const away = () => room.stage ? release() : pause(true);
  addEventListener("blur", away); document.addEventListener("visibilitychange", () => { if (document.hidden) away(); S.hold(document.hidden || paused && !room.stage); });
  function again() { S.wake(); if (!room.stage) begin(ending?.kind === "gate"); else if (room.host && race.over) room.go(R.rivals(2)); }
  const click = (id, f) => { $(id).onclick = () => { if (!paused) S.wake(); f(); document.activeElement?.blur(); }; };
  click("#solo", () => choose(1)); click("#duo", () => choose(2)); click("#go", take); click("#back", home); click("#again", again); click("#change", () => !room.stage ? choose(players.length) : room.host ? room.lobby() : home());
  click("#pause", () => pause(true)); click("#resume", () => pause(false)); click("#restart", () => { paused = false; S.hold(false); begin(); }); click("#quit", () => { paused = false; S.hold(false); home(); });
  click("#rooms", () => online()); click("#make", () => { online("Binubuksan ang room…"); room.open(Stage.keys.includes(keep.get("racer")) ? keep.get("racer") : "nanay"); }); click("#away", home); click("#share", share);
  $("#enter").onsubmit = e => { e.preventDefault(); S.wake(); const code = JumperNet.clean($("#code").value.split("#").pop()); if (code.length === JumperNet.SIZE) knock(code); else $("#wait").textContent = "Apat na letra ang code."; };
  if (touch) $("#share").textContent = "Ipadala";
  click("#mute", () => { S.mute(!S.isMuted()); $("#mute").setAttribute("aria-pressed", S.isMuted()); keep.set("mute", S.isMuted() ? 1 : ""); });
  if (keep.get("mute")) { S.mute(true); $("#mute").setAttribute("aria-pressed", "true"); }
  if (touch) $("#duo").textContent = "2 players, hati ang screen";
  H.cards(aim);

  // What the race reports, in words and noise.
  const mine = i => players.includes(i), once = key => seen[key] ? false : (seen[key] = true);
  function announce(events) {
    for (const e of events) {
      const r = race.racers[e.i], me = mine(e.i), name = r && R.racers[r.key].name, close = me || r && players.some(i => Math.abs(race.racers[i].s - r.s) < 16);
      if (e.type === "hop" && me) S.play.hop();
      if (e.type === "launch" && me) S.play.launch(e.charge);
      if (e.type === "perfect" && me) { const word = R.chain[e.chain]; S.play.perfect(e.chain); H.shout(e.i, word, e.chain > 4 ? "party" : "gold"); S.say(["", "ayos", "lupet", "grabe", "halimaw", "fiesta"][e.chain], e.chain > 3); if (e.chain > 4) S.play.cheer(); }
      if (e.type === "land" && close) e.slam ? S.play.slam() : me && S.play.land();
      if (e.type === "talsik") { if (me) { H.shout(e.i, "TALSIK!", "gold"); S.say("talsik", true); } if (mine(e.target)) { H.shout(e.target, "NATALSIK!", "bad"); if (!me) S.say("talsik", true); } if (me || mine(e.target)) slow = .22; }
      if (e.type === "zap" && close) { S.play.zap(); if (me) { H.shout(e.i, "NAKURYENTE!", "bad"); H.flash(e.i, "#d9f0ff"); S.say("kuryente", true); } }
      if ((e.type === "drop" || e.type === "flung") && me) S.play.fall();
      if (e.type === "roof" && close) { S.play.roof(); if (me && once("roof")) { H.note(e.i, "Nasalo ng jeepney. Salamat, manong!"); S.say("nasalo"); } }
      if (e.type === "coin" && me) { S.play.coin(); if (e.cut >= 0) { S.play.tax(); H.tax(e.i, 1); } }
      if (e.type === "box" && me) S.play.box();
      if (e.type === "item" && me) { S.play.item(); if (races < 4 && once("item")) H.note(e.i, touch ? "Swipe up o i-tap para gamitin" : `Pindutin ang ${two ? ["S", "↓"][e.i] : "↓ o S"} para gamitin`); }
      if (e.type === "use") {
        S.play[e.item]();
        for (const i of players) if (i !== e.i) {
          if (e.item === "brownout") H.shout(i, "BROWNOUT!", "bad"); if (e.item === "tarp") H.note(i, `Epal si ${name}!`); if (e.item === "mic") H.shout(i, "SINTUNADO!", "bad");
        }
        if (e.item === "brownout") S.say("brownout", true);
        if (me && { walis:1, kape:1, mic:1, tarp:1, brownout:1 }[e.item]) H.shout(e.i, { walis:"LIPAD!", kape:"GISING!", mic:"BIRIT!", tarp:"EPAL!", brownout:"BROWNOUT!" }[e.item], "gold");
      }
      if (e.type === "bonk") { if (close || mine(e.target)) S.play.slap(); if (me) H.shout(e.i, "SAPUL!", "gold"); if (mine(e.target)) H.shout(e.target, "ARAY!", "bad"); }
      if (e.type === "clang" && close) { S.play.clang(); if (me) H.shout(e.i, "KLANG!", "gold"); }
      if (e.type === "snap" && players.some(i => Math.abs(Math.floor(e.wire / 5) * R.SPAN + 12 - race.racers[i].s) < 26)) S.play.snap();
      if (e.type === "vault" && me) { S.play.hop(); H.note(e.i, "Luksong baka!"); }
      if (e.type === "wobble" && me) S.play.click();
      if (e.type === "finish" && me) { S.play.cheer(); H.shout(e.i, r.finish !== null && e.place === 1 ? "BAYAD NA!" : "UMABOT!", "gold"); S.say(e.place === 1 ? "bayad" : "umabot", true); slow = .8; }
      if (e.type === "shut") { S.play.gate(); if (me) { H.shout(e.i, "SARADO NA!", "bad"); S.say("sarado", true); } }
    }
  }
  function hints() {
    const t = race.time;
    for (const n of [3, 2, 1]) if (t > -n && t < 0 && once("n" + n)) { S.play.count(n); H.shout(-1, String(n), "count"); }
    if (t > 0 && once("go")) { S.play.count(0); H.shout(-1, "TAKBO!", "gold"); S.say("takbo", true); }
    const lead = Math.max(...players.map(i => race.racers[i].s)) / T.LENGTH, stretch = lead > .94 ? 170 : lead > .8 ? 156 : lead > .5 ? 143 : 138;
    if (stretch !== tempo && !ending) { tempo = stretch; S.mood(lead > .8 ? 1 : lead > .5 ? .6 : .3, tempo); }
    if (lead > .8 && once("last")) { H.speak("Huling kable na! Magsasara na ang bayaran!"); S.say("huli", true); S.play.cheer(); }
    party = Math.min(1, .35 + lead * .7);
    if (races < 4 && !two) {
      if (t > 1.4 && once("h1")) H.note(0, touch ? "Swipe pakaliwa o pakanan para lumipat ng kable" : "← → para lumipat ng kable");
      if (t > 5.4 && once("h2")) H.note(0, touch ? "I-hold, tapos bitawan. Tirador!" : "I-hold ang Space, tapos bitawan. Tirador!");
      if (t > 10.5 && once("h3")) H.note(0, "Bitawan sa dilaw para sa perfect na lipad");
      if (t > 15.5 && once("h4")) H.note(0, "Bumagsak nang malakas para tumalsik ang kalaban");
    } else if (two && t > 1 && once("h1")) { H.note(0, touch ? "Swipe at hold sa side mo" : "A D lipat, W tirador, S gamit"); H.note(1, touch ? "Swipe at hold sa side mo" : "← → lipat, ↑ tirador, ↓ gamit"); }
    if (Math.random() < .004) S.play.horn();
  }
  function steps(dt, hidden) {
    if (!calm && slow > 0 && !two && !room.stage) { slow -= dt; dt *= .32; }
    debt = Math.min(debt + dt * room.rate, room.racing ? 2 : .12);
    let first = true;
    while (debt >= Sim.STEP) {
      debt -= Sim.STEP;
      const wants = {}; players.forEach((i, n) => { const c = controls[n]; wants[i] = first ? { hold:c.hold || c.fresh, hop:c.hop, use:c.use, cancel:c.cancel } : { hold:c.hold }; });
      if (room.racing) room.step(wants[players[0]]); else Sim.step(race, wants);
      if (first) for (const c of controls) c.fresh = c.hop = c.use = c.cancel = 0;
      first = false;
      if (race.events.length) { if (!hidden) { scene.react(race.events); announce(race.events); } race.events.length = 0; }
    }
    room.flush();
    return Math.min(.1, dt);
  }
  function finale(dt) {
    const e = ending, me = race.racers[e.i], { w, h } = full(), before = e.age;
    e.age += dt;
    const passed = t => before < t && e.age >= t;
    if (e.kind === "party") {
      for (const [i, k] of scene.looks().entries()) if (race.racers[i].s > Stage.HOME - 1) k.face = JumperScene.damp(k.face || 0, Math.PI, 5, dt);
      if (passed(2.2)) document.body.classList.add("finale");
      if (passed(3.1)) results();
      return e.age > 2.2 ? Stage.party(race, me, clock, dt, w, h, scene) : null;
    }
    if (e.age < 1) return null;
    if (passed(1)) { document.body.classList.add("finale"); Stage.cut(); Stage.arrive(race, me, scene, 0, 0); }
    if (!e.hit && Stage.arrive(race, me, scene, dt, 1)) { e.hit = e.age; S.play.splat(); S.play.slap(); }
    const since = e.hit ? e.age - e.hit : 0, was = e.hit ? since - dt : 0, at = t => was < t && since >= t;
    if (at(1.5)) { S.play.brownout(); S.lights(false); H.shout(e.i, two ? `PUTOL SI P${e.i + 1}!` : "NAPUTULAN KA!", "bad"); S.say("putol", true); party = 0; }
    if (at(3.1)) { Stage.cut(); document.body.classList.add("night"); results(); }
    return since < 3.1 ? Stage.gate(me, JumperScene.clamp((since - 1.5) * 5), dt, w, h) : Stage.mourn(me, scene, dt, w, h, clock);
  }
  function results() {
    mode = "results"; paused = false; H.results(race, players, !!room.stage); buttons(); H.screen("results"); $("#again").focus({ preventScroll:true });
    if (two || room.stage) return;
    const n = race.racers[0].place;
    level = Math.max(-1, Math.min(6, level + (n === 1 ? 1 : n === 4 ? -1 : 0))); keep.set("level", level);
  }

  // A hidden page gets no frames. Friends still need this one, so a worker keeps its race going.
  let ticker = null;
  document.addEventListener("visibilitychange", () => {
    ticker?.terminate(); ticker = null;
    if (document.hidden && room.racing) { ticker = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 40)"]))); ticker.onmessage = () => { const now = performance.now(); if (room.racing) { room.news(); steps(Math.min(2, (now - last) / 1000), true); last = now; } }; }
  });
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(room.racing ? 2 : .1, Math.max(0, (now - last) / 1000)); last = now;
    if (paused && !room.stage || !race) return;
    // Screens tick at 60 or 120. Rounding away the jitter keeps the run smooth.
    for (const tick of [1 / 120, 1 / 60, 1 / 30]) if (Math.abs(dt - tick) < tick * .14) dt = tick;
    pace(Math.min(.1, dt));
    clock += dt; beat += dt * tempo / 60;
    const { w, h } = full();
    if (mode === "title" || mode === "pick" || mode === "online") {
      const t = Stage.lineup(race, mode === "pick" ? focus : null, clock, dt, w, h);
      scene.animate(dt, clock, Stage.HOME); scene.draw([{ i:0, x:0, y:0, w, h }], clock, dt, beat, party, t);
      return;
    }
    const late = room.news(); if (late.length) { scene.react(late); announce(late); }
    const step = steps(dt); dt = Math.min(.1, dt);
    if (mode === "race" && !ending) hints();
    room.show(dt, () => paint(step, dt, w, h));
  }
  function paint(step, dt, w, h) {
    scene.animate(step, clock, Stage.HOME);
    if (!ending) {
      const here = players.map(i => race.racers[i]), left = here.find(r => r.finish === null);
      if (left && race.over) ending = { kind:"gate", i:left.i, age:0 };
      else if (!left) ending = { kind:"party", i:here.reduce((a, b) => a.place < b.place ? a : b).i, age:0 };
      if (ending) $("#pause").hidden = true;
    }
    if (mode === "race") H.update(race, T.LENGTH);
    else if (race.over && !ending.told) { ending.told = true; H.results(race, players, !!room.stage); if (mode === "results") buttons(); }
    const special = ending && finale(dt);
    if (special) scene.draw([{ i:ending.i, x:0, y:0, w, h }], clock, dt, beat, party, special);
    else scene.draw(players.map((i, n) => ({ i, x:two ? n * w / 2 : 0, y:0, w:two ? w / 2 : w, h, id:photos[n] })), clock, dt, beat, party);
  }
  // Slow machine: draw fewer pixels before dropping frames, and stay under a level that was too much.
  // If even the fewest don't reach 60 (a battery saver holds the screen at 30), keep the sharpest that ran as well.
  let spent = 0, count = 0, roof = 2, best = 1, sharp = 1, settled = false;
  function pace(dt) {
    spent += dt; if (++count < 80) return;
    const mean = spent / count, q = scene.getQuality(); spent = count = 0;
    if (settled) return;
    if (mean < .0175) { if (q < 1 && q + .07 < roof) scene.setQuality(Math.min(1, q + .07)); return; }
    if (mean < .0235) return;
    roof = q; if (mean < best * .9) { best = mean; sharp = q; }
    if (q > .5) scene.setQuality(Math.max(.5, q - .14)); else { settled = true; scene.setQuality(sharp); }
  }
  // For the browser test and for anyone curious in the console.
  window.Jumper = { get race() { return race; }, get mode() { return mode; }, get ending() { return ending; }, controls, scene, home, room };
  const link = location.hash; home();
  // Someone sent us here: a link with a room in it goes straight in.
  const invited = hash => { const code = JumperNet.clean(hash); if (code.length === JumperNet.SIZE) knock(code); };
  addEventListener("hashchange", () => invited(location.hash)); addEventListener("pagehide", () => room.leave()); invited(link);
  requestAnimationFrame(t => { last = t; frame(t); });
})();
