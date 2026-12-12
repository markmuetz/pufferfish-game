# Pufferfish

A small browser game: you are a pufferfish with a sword, surrounded by angry pufferfish that shoot spikes.
Three levels and a boss. Runs on a computer (keyboard) or an iPad (touch).

**Play:** https://markmuetz.github.io/pufferfish-game/

## Controls

| | Keyboard | iPad / touch |
|---|---|---|
| Move (8 directions) | Arrow keys | Press and hold where you want to go |
| Jab the sword | Space | Tap |
| Bomb (boss level only) | B | Bomb button, bottom right |
| Next level / try again | Enter | Tap |
| Full screen | F | Share > Add to Home Screen, then open from the icon |

## Running it locally

The page loads its pictures as separate files, so it has to be served, not opened as a file:

```sh
python3 -m http.server 8123
```

then open http://localhost:8123/game/. `tests/game_test.html` (same server) plays the game with scripted input
and checks the rules.

## Layout

- `game/`: the game (`index.html`, `game.js`; plain JavaScript and a canvas, no build step).
- `art/`: the pufferfish (normal, angry, dead) and the water background, as SVG.
- `tools/`: Python scripts that draw the art (`draw_pufferfish.py`, `make_background.py`).
- `mockup/`: the still mock-up made while designing.
- `DESIGN.md`: the design notes, which change as the game does.
