# REACHBOUND — a survey of the Veiled Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/auliazqva/reachbound-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/auliazqva/reachbound-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game, built for the make.fun bounty
[“Make the best space exploration game”](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
See the bounty and live standings on [make.fun](https://make.fun/).

## The game

You fly the survey ship **SV Lantern Moth** through a procedurally generated
galaxy (seeded and deterministic: 26 star systems, 45 planets). Scan worlds to
reveal what they hide — lifeforms, artifacts, ruins, data cores, fuel caches,
song crystals — and recover the **5 Dawn Relics** hidden on far worlds, then
return to the Dawn Beacon. Fuel, a 10-minute mission clock, and your hull all
run down in different ways: skim a gas giant for fuel or detour to a cache,
spend data cores to buy back time, and stay out of the ion storms.

- **Explore** — thrust-and-drift flight: `W`/`↑` thrust, `A`/`D` steer, `S` brake, or hold the mouse to fly to the pointer.
- **Scan** — hold `E` near a world; the 1.4 s scan reveals its discovery and writes it to your log.
- **Win** — recover all 5 relics and return to the Dawn Beacon. **Lose** — hull gone, clock gone, or stranded. `R` restarts on a fresh seed.

The game plays fully offline in a desktop browser from the static files in
`game/` — no network requests, no assets to load (even the sound is
synthesized live with WebAudio).

## Run it

```sh
node serve.ts        # serves game/ locally
# or open game/index.html in a desktop browser
```

`main.ts` (Node 22) is the hand-in program: it validates the entry and writes
the dossier (`dossier.json`, the playable `game/`, and the screenshots) via
`buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `main.ts` — hand-in program (dossier builder)
- `game/` — the playable game as static files (`index.html` + `src/` modules: world, ship, discoveries, render, input, audio, rng, shots)
- `screenshots/` — four real renders of the game, in play order
- `shots.json` — the screenshot script the renders follow
- `vendor/makefun-game.ts` — the kit's game library, vendored unchanged

## License

MIT — see `LICENSE`.
