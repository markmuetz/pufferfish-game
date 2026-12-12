# The Rise of the Puffy King

A small browser game: you are a pufferfish with a sword, surrounded by angry pufferfish that shoot spikes.
Three worlds (open water, the sea bed, sea caves), each with three levels and a boss. Runs on a computer (keyboard) or an iPad (touch).

**Play:** https://markmuetz.github.io/pufferfish-game/

## Controls

| | Keyboard | iPad / touch |
|---|---|---|
| Move (8 directions) | Arrow keys | Joypad, bottom left |
| Jab the sword | Space | Sword button, bottom right |
| Bomb (boss level only) | B | Bomb button, left of the sword button |
| Next level | Enter | Tap |
| After losing: try again / skip the level | Enter / S | Try again / Skip level buttons |
| Full screen | F | Share > Add to Home Screen, then open from the icon |

The old touch controls (hold where you want to go, tap to jab towards a spot) are still there: add `?controls=tap`
to the address.

## Running it locally

The page loads its pictures as separate files, so it has to be served, not opened as a file:

```sh
python3 -m http.server 8123
```

then open http://localhost:8123/game/ (add `#level=5` to the address to start on a given level, e.g. world 2). `tests/game_test.html` (same server) plays the game with scripted input
and checks the rules; `tests/fish_colours.html` shows every fish type side by side.

## Layout

- `game/`: the game (`index.html`, `game.js`; plain JavaScript and a canvas, no build step).
- `art/`: the pufferfish (normal, angry, dead) and the water background, as SVG.
- `tools/`: Python scripts that draw the art (`draw_pufferfish.py`, `make_background.py`).
- `mockup/`: the still mock-up made while designing.
- `DESIGN.md`: the design notes, which change as the game does.
