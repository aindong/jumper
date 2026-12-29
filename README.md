# Jumper

**Race your neighbours across Metro Manila's tangled wires. The last one to the payment office gets cut off.**

### [Play it in your browser](https://aindong.github.io/jumper/)

It is free, there is nothing to install, and it works on a phone.

![Nanay sings one terrible high note on a wire above stuck traffic. Two neighbours see stars, and a third is a skeleton from the electric shock.](screenshot.jpg)

The electric bill is due at 5:00 PM and the traffic below has not moved since lunch. So the whole barangay takes the wires. A race lasts about a minute, against three neighbours, a friend on the same keyboard or tablet, or up to three friends online. The words in the game are in Tagalog.

A *jumper* is also an illegal power connection. The bill you see at the start charges you for one.

## Controls

You run by yourself.

| | One player | Two players | Phone or tablet |
| --- | --- | --- | --- |
| Hop to the next wire | ← → or A D | A D and ← → | Swipe left or right, one swipe a wire |
| Bend the wire, let go to launch | Space, W or ↑ | W and ↑ | Hold or pull down, let go |
| Use your item | ↓, S, E, Shift or Enter | S and ↓ | Swipe up or tap the item |
| Pause | Esc or P | Esc or P | Pause button |

Let go in the yellow part of the meter for a perfect launch. Five perfect launches in a row start a fiesta: you go faster and no hit can stop you. Tarps, brownouts and the end of a wire still can. In the air, a hop changes the wire you will land on. The ring shows where that is.

## Race your friends online

Up to four people can race, each on their own phone or computer. There is no account to make and no game server.

1. One player presses **Online, hanggang 4** and then **Gumawa ng room** (make a room). That player is the host.
2. The host sends the link, or reads out the four-letter code. Friends open the link, or type the code on the same Online screen.
3. Everyone picks a racer and the host presses **TAKBO!** Bots fill the empty places.

The host's browser runs the race and the others connect straight to it. If a friend leaves, a bot takes over their racer. If the host leaves, the room closes, and anyone still running finishes against bots. A host can switch to another app to send the link: friends who are already in find the room again when the host comes back. Your screen stays on while you are in a room. An online race never pauses.

Four things to know:

- [PeerJS](https://peerjs.com)' free public server introduces the browsers to each other, and after that the players talk directly. While that server is down nobody can make or join a room. The rest of the game still works.
- Some networks block direct connections, so a few people won't get in. A relay server (TURN) would let them. There is none yet, and `options` in `net.js` is the place to add one.
- A race uses about 1.5 MB of data for a friend, and up to 4.5 MB for the host.
- Because the browsers connect directly, people in a room can find out each other's IP address. Send the link to people you know.

## The street

**Wires.** Some orange power lines carry sparks. Blue internet lines are the fastest but turn red, then cut out. Grey dead cables hold one runner and then snap. A red striped end means the wire stops there.

**Everyone shares them.** A hard landing flings off anyone within ten metres on the same wire, even past the next pole. If you fall, the traffic bounces you back up. Under a cut wire there is always a jeepney.

| Item | What it does |
| --- | --- |
| Tsinelas | Hits the runner ahead, then flies back to you |
| Kape | A short sprint |
| Walis | Ride a broom above the tangle |
| Kaldero | A pot on your head blocks one hit |
| Videoke | One terrible high note stuns everyone |
| Epal tarp | Your campaign poster covers the other player's screen and the neighbours' heads |
| Brownout | The other player's screen goes dark and the neighbours slow down |

The further back you are, the wilder the item.

**The racers.** Nanay can throw her slipper again when it comes back. Rider's coffee and boosts last longer. Puspin hardly slows down after a fall. Cong takes every third coin anyone else picks up, and is a little slower to make up for it.

Coins make you up to 8% faster. In one-player races the neighbours get better as you win and easier after you come last. They also run up to 10% faster or slower to stay near you.

## Run it yourself

Plain HTML, CSS and JavaScript on WebGL 2. There is no build step and nothing to install: download the folder and open `index.html`. To get the whole game as one file that works offline, run `python3 package.py`. It writes `Jumper.html`.

Safari may keep the announcer quiet when `index.html` is opened straight from a folder. The one-file version and the website have no such problem.

## Where things are

- `rules.js` holds the numbers a race is tuned with, `track.js` the course, `sim.js` the race, `bots.js` the neighbours. None of them draw anything. The same seed gives the same race.
- `room.js` seats the players and passes the race around, `sync.js` keeps every screen on the same race over a slow connection, and `net.js` finds the other browsers with `peerjs.min.js`.
- `racers.js` and `moves.js` are the people and how they move. `street.js` and `props.js` are the barangay and its traffic, `wires.js` the wires that bend and snap.
- `shapes.js` is the list of basic solids everything is built from, and `mesh.js` puts them together.
- `gl.js` draws, `scene.js` runs the cameras and reactions, `stage.js` the title, the gate and the party.
- `hud.js` is everything flat, `sound.js` the music and noises, made in code. `game.js` is the input and the clock.

## Tests

```sh
node --test tests/*.test.cjs        # rules, course, items, bots, touch, rooms and bad connections

npm install --no-save playwright && npx playwright install chromium webkit
node tests/browser.cjs              # plays the real page in Chromium, a bit over a minute
python3 package.py && node tests/browser.cjs Jumper.html webkit

node tests/rooms.cjs                # four pages in one room, with a stand-in for the network
node tests/rooms.cjs chromium live  # the same over the internet, with a whole race
```

The browser test races one whole race at real speed. It checks keys, touch, two players, window sizes from a small phone to a desktop, a browser without WebGL 2 and one that loses its graphics. In Chromium it also checks for 60 frames a second at 1280×760, so run it on a computer with a graphics card.

## Adding an announcer line

Put a recording through the same horn speaker, save it in `audio/`, name it in the `voices` list in `index.html`, and call `S.say("name")` in `game.js` where it belongs:

```sh
ffmpeg -i line.mp3 -ac 1 -ar 32000 -b:a 56k -af "highpass=f=420:p=2,highpass=f=300:p=1,lowpass=f=3500:p=2,equalizer=f=1500:t=q:w=1.1:g=5,acompressor=threshold=0.12:ratio=4:attack=4:release=90:makeup=2.6,asoftclip=type=tanh:threshold=0.75,apad=pad_dur=0.42,aecho=0.95:0.85:75|160|290:0.24|0.14|0.08,alimiter=limit=0.89:level=false" audio/name.mp3
```

## Not built yet

- A second street. The rich village, where the wires are buried and the race goes underground, is only an idea. The sheet of street signs is almost full, so a new street needs a bigger one.
- Tests on real phones. It has only run in phone-sized windows and in Safari on a simulated iPhone, and online only within one computer, so [tell me](https://github.com/aindong/jumper/issues) what breaks on yours.

## Licence

The code and the art are under the [MIT licence](LICENSE), with three exceptions:

- The fonts, Shrikhand and Barlow Semi Condensed, are under the SIL Open Font License. Their licences are in [`fonts/`](fonts).
- `peerjs.min.js` is [PeerJS](https://github.com/peers/peerjs) 1.5.5 by Michelle Bu and Eric Zhang, with the small libraries inside it. Their licences are in [`peerjs-LICENSE.txt`](peerjs-LICENSE.txt).
- The announcer's lines in `audio/` were made with ElevenLabs (voice "Lloyd - Sports Announcer", model `eleven_v4`). They are here so the game works. They are not part of the MIT licence, and ElevenLabs' [terms](https://elevenlabs.io/terms-of-use) apply to them.

Everyone and every company in the game is made up. And please stay off real wires.
