// Everything flat: menus, the race display, the loudspeaker's captions and the results.
const JumperHud = ((R) => {
  "use strict";
  const $ = (q, from = document) => from.querySelector(q);
  const make = (tag, cls, html = "") => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };
  const items = { tsinelas:"Tsinelas", kape:"Kape", walis:"Walis", kaldero:"Kaldero", mic:"Videoke", tarp:"Epal tarp", brownout:"Brownout" };
  const ranks = ["", "1<sup>st</sup>", "2<sup>nd</sup>", "3<sup>rd</sup>", "4<sup>th</sup>"];
  let panes = [], art = { faces:{}, items:{} };

  function restart(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
  const coin = '<i class="coin" aria-hidden="true"></i>';

  function build(race, players, hints) {
    const root = $("#panes");
    root.replaceChildren(); panes = [];
    root.classList.toggle("two", players.length > 1);
    for (const [n, i] of players.entries()) {
      const r = race.racers[i], el = make("section", "pane");
      el.innerHTML = `<div class="who"><div class="photo"></div><b>${players.length > 1 ? "P" + (i + 1) + " " : ""}${R.racers[r.key].name}</b></div>
        <div class="place" aria-live="off"></div>
        <div class="purse">${coin}<b>0</b><small></small></div>
        <div class="route"><time>4:50</time><div class="line"></div></div>
        <button class="item" type="button" aria-label="Use item"><span class="slot"></span><b></b><kbd>${hints[n] || ""}</kbd></button>
        <div class="pull"><i></i><em></em><b>BITAW!</b></div>
        <div class="shout" aria-live="polite"></div><div class="small"></div>
        <div class="tarp"><div class="cloth"><img alt=""><b></b><span></span></div></div><div class="flash"></div>`;
      for (const o of race.racers) { const dot = make("i", "dot" + (o.i === i ? " me" : "")); dot.style.backgroundImage = `url(${art.faces[o.key]})`; $(".line", el).append(dot); }
      root.append(el);
      panes.push({ i, el, photo:$(".photo", el), place:$(".place", el), purse:$(".purse b", el), tax:$(".purse small", el), time:$("time", el), dots:[...el.querySelectorAll(".dot")],
        item:$(".item", el), slot:$(".slot", el), label:$(".item b", el), pull:$(".pull", el), shout:$(".shout", el), small:$(".small", el), tarp:$(".tarp", el), flash:$(".flash", el), last:{} });
    }
    return panes;
  }
  // Write to the page only when something changed.
  function set(p, key, value, write) { if (p.last[key] !== value) { p.last[key] = value; write(value); } }
  function update(race, length) {
    for (const p of panes) {
      const r = race.racers[p.i];
      set(p, "place", r.place, v => { p.place.innerHTML = ranks[v] + (v === 4 ? "<small>KULELAT!</small>" : ""); p.place.dataset.place = v; restart(p.place, "bump"); });
      set(p, "coins", r.coins, v => { p.purse.textContent = R.peso(v); restart(p.purse.parentNode, "bump"); });
      set(p, "time", R.clock(race.time, race.over), v => { p.time.textContent = v; p.time.classList.toggle("late", v >= "4:58" || v === "5:00"); });
      race.racers.forEach((o, n) => { p.dots[n].style.left = (Math.min(1, Math.max(0, o.s / length)) * 100).toFixed(1) + "%"; });
      const names = Object.keys(items), show = r.item || (r.pending ? names[Math.floor(race.time * 14 + 99) % names.length] : "");
      set(p, "item", show, v => { p.slot.style.backgroundImage = v ? `url(${art.items[v]})` : ""; });
      set(p, "ready", r.item || "", v => { p.label.textContent = v ? items[v] : ""; p.item.classList.toggle("ready", !!v); p.item.disabled = !v; if (v) restart(p.item, "bump"); });
      set(p, "rolling", !!r.pending, v => p.item.classList.toggle("rolling", v));
      const charge = Math.min(1, r.held / (R.CHARGE + R.WINDOW)), prime = r.held >= R.CHARGE && r.held <= R.CHARGE + R.WINDOW;
      p.pull.style.setProperty("--pull", charge.toFixed(3));
      set(p, "pulling", r.held > .07, v => p.pull.classList.toggle("on", v));
      set(p, "prime", prime, v => p.pull.classList.toggle("prime", v));
      set(p, "late", r.held > R.CHARGE + R.WINDOW, v => p.pull.classList.toggle("late", v));
      set(p, "tarp", r.blind > 0, v => { p.tarp.classList.toggle("down", v); if (v) hang(p, race.racers[r.poster]); });
    }
  }
  const slogans = { cong:["CONG. BOY KUPIT", "Sa inyo ang wire, sa akin ang budget"], nanay:["NANAY FOR KAPITANA", "Uubusin ang utang, pati pasensya"], rider:["RIDER PARA SA BAYAN", "Mabilis ang serbisyo, late ang sahod"], puspin:["VOTE PUSPIN", "Siyam ang buhay, isa lang ang plataporma"] };
  function hang(p, by) {
    $("img", p.tarp).src = art.faces[by.key];
    $("b", p.tarp).textContent = slogans[by.key][0]; $("span", p.tarp).textContent = slogans[by.key][1];
  }
  // tone: "", "gold", "bad", "party"
  function shout(i, text, tone = "") {
    for (const p of panes) if (i < 0 || p.i === i) { p.shout.textContent = text; p.shout.dataset.tone = tone; p.shout.style.setProperty("--n", Math.max(5, text.length)); restart(p.shout, "go"); }
  }
  function note(i, text) { for (const p of panes) if (i < 0 || p.i === i) { p.small.textContent = text; restart(p.small, "go"); } }
  function flash(i, color) { const p = panes.find(o => o.i === i); if (p) { p.flash.style.background = color; restart(p.flash, "go"); } }
  function tax(i, coins) { const p = panes.find(o => o.i === i); if (p) { p.tax.textContent = "kay Cong: " + R.peso(coins); restart(p.tax, "go"); } }
  let hush = 0;
  function speak(text) {
    const n = $("#speaker");
    $("span", n).textContent = text; restart(n, "on"); clearTimeout(hush); hush = setTimeout(() => n.classList.remove("on"), 1400 + text.length * 45);
  }
  function screen(name) { document.body.dataset.screen = name; for (const n of document.querySelectorAll(".screen")) n.hidden = n.id !== name; }

  function cards(pick) {
    const box = $("#cards");
    box.replaceChildren(...Object.entries(R.racers).map(([key, o]) => {
      const b = make("button", "card " + key, `<img src="${art.faces[key]}" alt=""><b>${o.name}</b><span>${o.perk}</span><em></em>`);
      b.type = "button"; b.dataset.key = key; b.onclick = () => pick(key);
      return b;
    }));
  }
  // taken: what the others have picked, by player number from 0. me: the word for the card in focus, if it is already yours.
  function mark(focus, taken, me = "") {
    for (const b of document.querySelectorAll(".card")) {
      const who = Object.entries(taken).find(([, key]) => key === b.dataset.key);
      b.classList.toggle("focus", b.dataset.key === focus); b.disabled = !!who; $("em", b).textContent = who ? "P" + (+who[0] + 1) : b.dataset.key === focus ? me : "";
    }
  }
  // The strip that says which room this is and who is in it. Nothing: not in a room.
  function room(code, text) { document.body.classList.toggle("online", !!code); $("#room").hidden = !code; $("#tag").textContent = code; $("#seats").textContent = text; }
  function results(race, players, online) {
    const order = [...race.racers].sort((a, b) => a.place - b.place), me = race.racers[players[0]], solo = players.length === 1;
    const n = me.place, lost = me.finish === null, title = $("#verdict");
    title.textContent = !solo ? R.racers[order[0].key].name + " ang panalo!" : n === 1 ? "BAYAD NA!" : lost ? "NAPUTULAN KA!" : "UMABOT PA!";
    title.dataset.tone = lost && solo ? "bad" : n === 1 ? "gold" : "";
    const cong = race.racers.find(r => r.key === "cong"), cut = race.racers.reduce((sum, r) => sum + (r === cong ? 0 : Math.floor(r.picked / 3)), 0), mine = Math.floor(me.picked / 3);
    $("#moral").textContent = lost && solo ? "Sarado na ang bayaran. Kandila muna tayo." : me.key === "cong" && solo ? `Kinaltas mo sa kanila: ${R.peso(cut)}. Para daw sa proyekto.`
      : mine && solo ? `Kaltas ni Cong sa barya mo: ${R.peso(mine)}. Para daw sa proyekto.` : `Kaltas ni Cong sa lahat: ${R.peso(cut)}. Para daw sa proyekto.`;
    $("#table").replaceChildren(...order.map(r => make("li", (players.includes(r.i) ? "me " : "") + (r.finish === null && race.over ? "cut" : ""),
      `<i>${r.place}</i><img src="${art.faces[r.key]}" alt=""><b>${R.racers[r.key].name}${online ? r.i === me.i ? " <small>(ikaw)</small>" : r.human ? "" : " <small>(bot)</small>" : !solo && players.includes(r.i) ? " (P" + (r.i + 1) + ")" : ""}</b><span>${r.finish !== null ? r.finish.toFixed(1) + " s" : race.over ? "PUTOL" : "…"}</span><em>${R.peso(r.coins)}</em>`)));
  }
  return { $, build, update, shout, note, flash, tax, speak, screen, cards, mark, room, results, use(a) { art = a; }, items };
})(JumperRules);
