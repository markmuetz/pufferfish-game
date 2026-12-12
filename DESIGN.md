# The Rise of the Puffy King: design notes

(The pufferfish game; its name was given on 2026-12-12.)

Status: early, **in flux**. Requirements and design will change; treat this as the current snapshot, not a spec.
Recorded 2026-12-12.

## Concept

You play a pufferfish in an underwater arena, surrounded by enemy pufferfish. Fight through a series of levels.

## Screen and movement

- Single fixed screen per level: no side-scrolling.
- Edges are solid walls: no fish can move off the screen (not periodic / no wrap-around).
- All characters move in 8 directions: up, down, left, right and the four diagonals.
- Fish cannot overlap each other.

## Player

- Health: 3, shown as hearts in the top-left HUD (lost hearts faded). Changed 2026-12-12; enemies'
  health is still hidden.
- **Sword**: a jab that goes forward in the player's direction of movement.
  At rest it sits mostly behind the fish with about a third of the blade sticking out in front; the sword
  button jabs it forward.
- **Bombs**: only on boss levels; start each boss level with 3. Fired in the direction of movement. Bomb count
  shown in the HUD on boss levels only.

## Enemies

- Health: 3 (not shown, only tracked).
- Start each level in set positions.
- Shoot spikes in their direction of movement every 3 s.
- Two movement styles:
  1. **Wanderer**: moves in a given direction, then turns to a *neighbouring* direction only (e.g. up → up-left or
     up-right; never up → down or up → left).
  2. **Chaser**: moves towards the player.

## Death

- A killed fish gets red crosses for eyes (`art/pufferfish_dead.svg`), turns upside down and floats up, off the
  top of the screen. (No bubbles.)
- Hitting a fish with the sword, alive or dead, pushes it back a bit.

## Bosses

- Bigger than normal pufferfish.
- Health: 12, shown as a health bar at the bottom of the screen.

## Levels

- There will be multiple levels. Content per level still to be decided.

## Art

- We will provide artwork to be recreated for the game: the pufferfish design, plus ideas for background
  elements (e.g. kelp, corals).
- Style: in the flavour of the illustration/animation of *Super Happy Magic Forest* (as a style reference only,
  not copying its characters or art).
- Pufferfish do **not** make bubbles.

### Art files so far (2026-12-12)

- `art/reference/pufferfish_photo.png`: the reference photo supplied.
- `art/pufferfish.svg` (player) and `art/pufferfish_angry.svg` (enemies; adds black angry eyebrows): pen-and-fill
  vector art drawn by `tools/draw_pufferfish.py`, closely following the reference photo, refined with my son
  over attempts 1-17 (saved in `art/attempts/`). Scale freely; faces left, flip to face right. The first, simpler
  sprites are kept as `art/attempts/old_simple_*.svg`.
- `art/background/water.svg`: the background in use: blue water only (gradient, light rays, soft patches, distant
  kelp silhouettes). `art/background/reef.svg` is the earlier version with sand, corals, rocks, kelp and starfish
  (removed from the mock-up on request). Both from `tools/make_background.py`.
- `art/background/kenney_fish_pack/`: CC0 seaweed/rock/sand sprites from Kenney's Fish Pack 2.0, kept as
  an alternative. Thinner outlines and a tile style, so a weaker match to the pufferfish.
- `mockup/index.html` (+ `mockup.png`, `mockup_touch.png`): a still of the game. Add `#touch` to the URL to show
  the iPad touch controls.

Open question: the sprite has a 3/4 face, so it only faces left or right (by flipping). Is that enough for 8-way
movement, or should there be up/down poses?

## Playable demo (2026-12-12)

- `game/index.html` + `game/game.js` (plain JavaScript, canvas, no build step). Serve the project folder and open
  `http://localhost:8123/game/`. Arrow keys move, space jabs the sword, Enter restarts, F toggles full screen.
- Worlds of 3 levels + a boss; the HUD shows e.g. "Level 2-3". Winning a level goes on to the next (after the last
  boss, back to 1-1); losing replays the same level with full hearts. `game/#level=5` starts on a given level.
  - World 1, open water (`art/background/water.svg`): 1-1 = 2 enemies, none following; 1-2 = 3, 1 following;
    1-3 = 4, 2 following; 1-4 = boss.
  - World 2, close to the sea bed: corals and kelp rising from the bottom edge, no sand
    (`art/background/seabed.svg`). More followers: 2-1 = wanderer, follower, puffer-upper; 2-2 = wanderer,
    2 followers, sneaky shooter; 2-3 = 3 followers, puffer-upper, sneaky shooter; 2-4 = the mother pufferfish.
- Colours: each enemy type is the angry fish in its own colour (`COLOURS` in `game.js`: a hue shift and a
  saturation boost): wanderers orange, followers red, puffer-uppers blue, sneaky shooters green, boss 1 magenta,
  the mother and her small fish violet. The player keeps the original mustard. Dead fish keep red crosses.
  `tests/fish_colours.html` shows them all side by side.
  - World 3, sea caves (`art/background/seacave.svg`): dark water framed by rock, glowing anemones; stalactites
    hang from the roof and fall. 3-1 = wanderer, follower, darter; 3-2 = follower, 2 darters, sneaky shooter;
    3-3 = 2 followers, 2 darters, puffer-upper; 3-4 = the cave boss.
- Falling stalactites (world 3): 7 hang from the roof (drawn by the game, not the background). Every 2-4 s one
  shakes for 0.9 s, then falls, hurting whatever it hits (you, or any fish including bosses: 1 damage each). It
  shatters on the floor and grows back over 5 s.
- Darter (world 3, pale like a real cave fish): swims about for 2 s, stops and turns to face you for 0.3 s, darts
  at 700 px/s for 0.4 s, then fires a spike straight at you.
- Boss 3, the cave boss (level 3-4, dark slate): 20 health; follows slowly; fires one spike at where you will be if
  you keep swimming the same way, then 1 s later 8 spikes one after another (0.2 s apart), starting at the top
  and going clockwise; rests 1.6 s and repeats.
- Followers turn one 45-degree step at a time, 0.1 s per step, the shorter way round (e.g. left, left-down, down,
  down-right...) until they point at you. Hitting one (sword or bomb) turns it around, so it has to turn back.
- Puffer-upper: wanders; every 4 s stops, puffs up to ~1.45x and fires 8 spikes all round, then shrinks back.
- Sneaky shooter: keeps its distance (backs off inside 450 px, closes in beyond 750 px, otherwise
  circles round) and fires spikes aimed straight at you every 3 s.
- Boss 1 (level 1-4): same angry fish, ~2x size; 20 health (bar at the bottom); follows you slowly;
  fires a fan of 3 spikes every 2 s; pushed back much less than a fish.
- Boss 2, the mother pufferfish (level 2-4): bigger still; 20 health; follows slowly; every 3.5 s puffs up
  and fires 12 spikes all round; every 6 s lets out 2 small fish (at most 4 alive), which follow you, shoot, and
  die in one hit.
- Bombs (3, boss levels only; B key or the bomb button on touch screens) fly in the facing direction and explode
  on touching an enemy, at a wall or after 750 px: 3 damage to everything within the blast.
- Opening screen: "The Rise of the / Puffy King" (gold, thick outline, swaying gently) over the world 1 water, the
  player fish large with the crown, bobbing, coloured enemy fish drifting past, a yellow Play button, the best score
  and a one-line controls hint (joypad or keyboard). A tap anywhere, Enter or Space starts a new game. Skipped when
  the address asks for a level (`#level=N`).
- Losing: "Oh no!" with two buttons, Try again (Enter) and Skip level (S). Only the buttons respond, so a stray tap
  doesn't skip. Skipping a boss gives no extra heart; skipping the last level starts a new game.
- Extra hearts: beating a boss gives +1 heart for the rest of the game (3 in world 1, 4 in world 2, 5 in world 3;
  a new game starts with 3). A big heart springs up in the middle with white lines radiating from it (like the
  sword's motion lines), then swoops up into the heart bar, landing with a bounce and a burst; all hearts fill up,
  then the "World complete" message appears. Starting with `#level=N` gives the hearts you'd have by then.
- The last boss gives a crown instead of a heart: it springs up the same way, then flies onto the fish's head and
  stays there; "You won!" is shown higher up so the crowned fish can be seen.
- Every boss has 20 health (the boss bar's segments narrow to fit).
- Points: wanderer 5, the mother's small fish 5, follower 10, puffer-upper 15, sneaky shooter 20, darter 25, any boss
  50. The score is shown top right (a star and the number); "+10" etc. floats up from a killed fish. Trying again
  or skipping goes back to the score at the start of the level, so dying can't farm points; a new game starts at 0.
  The best score is kept on the device (localStorage) and shown on the "You won!" screen.
- `tests/game_test.html#reward=<s>` leaves the heart animation on screen at that time (`#reward=<s>,crown` for the
  crown), for checking how it looks.
- Hearts: a killed fish (not a boss) drops a heart 1 time in 4. It bobs in place for 8 s (blinking for the last 2)
  and gives a heart back if you swim over it while missing one.
- Touch (iPad), decided 2026-12-12: a joypad bottom left (8 directions; the knob follows your thumb), a sword button
  bottom right (jabs the way the fish faces), and a bomb button to its left on boss levels. Several fingers at once,
  so you can swim and jab together. The controls show from the start on touch screens (touch points, touch events, a coarse pointer,
  or an Android/phone browser; `#touch` in the address forces them),
  and on any device once its screen is touched. `tests/touch_device.html` pretends to be an iPad to check this.
- `game/index.html` loads `game.js?v=<time>`, so an update is picked up straight away (Pages lets browsers cache
  files for 10 minutes).
- The old touch scheme is kept behind a flag (`?controls=tap` or `#controls=tap` in the address): press and hold to swim towards your finger (8 directions); a quick tap jabs the sword towards the tapped spot (any angle, not just the 8 directions; the fish turns to face it); tap to
  continue after a win or loss. Can be added to the Home Screen (manifest + icons in `game/`) to run full screen. Enemy contact does no damage (only spikes hurt). Spikes pass through other
  enemies. Tuning values are at the top of `game.js`.
- `tests/game_test.html` drives the game with scripted input and checks the rules (open it through the server).

## Publishing

- Public repo: https://github.com/markmuetz/pufferfish-game, played at https://markmuetz.github.io/pufferfish-game/
  (GitHub Pages from `main`, repo root; `index.html` forwards to `game/`).
- Kept out of the public repo (`.gitignore`): the reference photo (`art/reference/`), the attempt comparisons that
  show it (`art/attempts/`), and the unused Kenney asset pack.

## Platforms

- Should run on this Mac and on an iPad.
- iPad implies touch controls (e.g. virtual joystick for 8-way movement plus sword and bomb buttons); Mac uses
  keyboard (and maybe a gamepad).

## Open questions

- Does the player always face its last movement direction when standing still (for sword/bomb aim)?
- Damage values: sword, bomb, spike, contact with an enemy? Bomb blast radius?
- Can enemy spikes hit other enemies?
- Wanderer: how long before it turns? What happens at a wall?
- Do bosses have their own attacks or movement patterns?
- Win/lose conditions per level. (Pickups: hearts only, decided 2026-12-12.)
- Sound and music?

## Engine

**Decided 2026-12-12: browser.** Options that were considered are below.

| Option | Mac | iPad | Notes |
|---|---|---|---|
| **Browser (HTML5 canvas, e.g. Phaser or plain TypeScript)** | Yes | Yes, in Safari; can be added to the Home Screen to run full-screen | No App Store, Xcode or Apple developer account. Fast to iterate. Good fit for a 2D sprite game. Needs hosting (any static host, or local network while developing). |
| Godot (not installed; free) | Yes | Native via Xcode export, or its web export | Proper 2D engine with a scene editor. iPad native needs signing. |
| Native iPad app (Swift + SpriteKit) | Yes (Apple-silicon Macs run iPad apps) | Yes | Xcode required. Free signing expires after 7 days; a paid account ($99/yr) avoids that. |
| Pygame | Yes | No (pygbag can put it in a browser, but it's a workaround) | Simple, Python. |
| Unity | Yes | Via Xcode export | Heavy for this. Licensing and build overhead. |
| Unreal Engine (installed) | Yes | Via Xcode, painful | 3D-first; overkill for a 2D single-screen game. |


### Serving

- Pages must be served over http, not opened as files: Safari blocks the sprite images under `file://`.
- Development: run a static web server on the Mac from the project folder (`python3 -m http.server 8123`; port 8000 is taken on this Mac; or a
  Vite dev server later). The Mac uses `http://localhost:8123/`; the iPad, on the same Wi-Fi, uses
  `http://<mac's IP>:8123/` (the server must then listen on all interfaces, not only 127.0.0.1). Home Wi-Fi is fine; university/eduroam networks usually block one device from
  reaching another.
- To play anywhere and install on the iPad's Home Screen properly: host the built files on a free static host
  over https (e.g. GitHub Pages).

### Full screen

- Mac: a "Play"/full-screen button calls the Fullscreen API (needs a click or key press; Esc exits).
- iPad: install with Safari's "Add to Home Screen" plus a web app manifest (`display: fullscreen`). It then opens
  from its own icon with no Safari toolbar; only the thin system status bar remains. The full-screen button may
  also work in Safari on iPad, but the Home Screen route is more reliable.
- Draw at a fixed design resolution and scale to fit, with letterboxing, so the arena is the same on both screens
  (Mac ~16:10, iPad ~4:3). Choose the arena's aspect ratio with that in mind.
