// Finds the other players and carries messages between them. PeerJS' free meeting point introduces the browsers to each
// other. From then on they talk directly.
const JumperNet = (() => {
  "use strict";
  const LETTERS = "BCDFGHJKLMNPQRSTVWXZ", SIZE = 4, SILENCE = 9000, PATIENCE = 12000, name = code => "r7q2x9-" + code; // keeps our codes apart from other games' at the same meeting point
  // shortcut: no relay, so two networks that both block direct connections can't meet. Add a TURN server here for them.
  const options = { config:{ iceServers:[{ urls:["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] } };
  const clean = text => [...String(text).toUpperCase()].filter(c => LETTERS.includes(c)).join("").slice(0, SIZE);

  // One line to one player. Both ends speak every second, so a silent line is a lost player.
  function line(conn, { open = () => {}, data, end }) {
    let heard = Date.now(), lag = 0, over = false;
    const say = m => { if (conn.open) conn.send(m); }, ping = () => say({ t:"ping", at:Date.now() });
    const stop = () => { if (over) return false; over = true; clearInterval(pulse); say({ t:"bye" }); setTimeout(() => conn.close(), 250); return true; }; // time for the goodbye to leave
    const lost = bye => { if (stop()) end(bye === true); }; // true: they said goodbye. Otherwise they went quiet, and may be back.
    const pulse = setInterval(() => { if (Date.now() - heard > (conn.open ? SILENCE : 2 * PATIENCE)) lost(); else ping(); }, 1000);
    conn.on("open", () => { if (over) return; heard = Date.now(); ping(); open(); });
    conn.on("data", m => {
      if (over || !m) return; heard = Date.now();
      if (m.t === "ping") say({ t:"pong", at:m.at });
      else if (m.t === "pong") { const now = Math.min(2000, Math.max(0, Date.now() - m.at)) || 0; lag = lag ? lag * .7 + now * .3 : now; }
      else if (m.t === "bye") lost(true); else data(m);
    });
    conn.on("close", lost); conn.on("error", lost);
    return { say, stop, get lag() { return lag / 1000; } };
  }

  // on: open(code), data(id, message), leave(id), fail(why)
  function host(on) {
    const lines = new Map(); let peer, count = 0, wait = 500, known = false, over = false, timer = 0;
    function begin() {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(SIZE)), n => LETTERS[n % LETTERS.length]).join(""), p = peer = new Peer(name(code), options);
      p.on("open", () => { wait = 500; if (!known) { known = true; on.open(code); } });
      p.on("connection", conn => {
        if (over || lines.size > 11) return conn.close();
        const id = ++count; lines.set(id, line(conn, { data:m => on.data(id, m), end() { lines.delete(id); on.leave(id); } }));
      });
      p.on("disconnected", () => { if (!over && known) { clearTimeout(timer); timer = setTimeout(back, wait = Math.min(wait * 2, 16000)); } });
      p.on("error", e => { if (over || known || p !== peer) return; if (e.type === "unavailable-id") { p.destroy(); begin(); } else { stop(); on.fail(e.type === "browser-incompatible" ? "old" : "offline"); } });
    }
    // A phone drops the meeting point while its owner sends the link in another app. Friends must still find the room after that.
    const back = () => { if (!over && peer.disconnected && !peer.destroyed) peer.reconnect(); }, seen = () => { if (!document.hidden) back(); };
    function stop() { over = true; clearTimeout(timer); document.removeEventListener("visibilitychange", seen); for (const l of lines.values()) l.stop(); lines.clear(); setTimeout(() => peer.destroy(), 400); }
    document.addEventListener("visibilitychange", seen); begin();
    return { say:(id, m) => lines.get(id)?.say(m), drop:id => { lines.get(id)?.stop(); lines.delete(id); }, stop };
  }

  // Keeps trying until it is in or told to stop, because the host may just be in another app. on: open(), wait(why), data(message), end(bye)
  function join(code, on) {
    let peer, l = null, timer = 0, inside = false, over = false;
    const hang = () => { clearTimeout(timer); l?.stop(); l = null; };
    function call() {
      hang(); if (over) return;
      timer = setTimeout(() => { on.wait("silent"); call(); }, PATIENCE);
      const mine = l = line(peer.connect(name(code), { serialization:"json", reliable:false }), { data:on.data,
        open() { if (mine !== l) return; inside = true; clearTimeout(timer); peer.disconnect(); on.open(); }, end(bye) { if (inside && !over) { stop(); on.end(bye); } } });
    }
    function begin() {
      if (over) return; peer?.destroy(); const p = peer = new Peer(options);
      p.on("open", call);
      p.on("error", e => {
        if (over || inside || p !== peer) return; hang();
        const absent = e.type === "peer-unavailable"; on.wait(absent ? "absent" : e.type === "browser-incompatible" ? "old" : "offline"); timer = setTimeout(absent ? call : begin, absent ? 2000 : 4000);
      });
    }
    function stop() { over = true; hang(); setTimeout(() => peer.destroy(), 400); }
    begin();
    return { say:m => l?.say(m), stop, get lag() { return l?.lag ?? 0; } };
  }
  return { host, join, clean, SIZE };
})();
