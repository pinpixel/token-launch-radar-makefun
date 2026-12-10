# token-launch-radar-makefun

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/pinpixel/token-launch-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/pinpixel/token-launch-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar (model launch-radar-3) ranks **every** protocol in the sealed DefiLlama snapshot that records no token — all 342 of them, the 40-protocol watchlist included — by implied value. The value is one stated function of the snapshot's own figures: TVL priced with a per-category FDV multiple, adjusted for 7-day growth, for maturity (how long the protocol has run with no token), and for an explicit launch score (scale, no-token track record, momentum, multi-chain reach, category prior). No protocol name is special-cased anywhere.

Protocols whose token already trades are never ranked; the dashboard sets them aside at the market's own market caps. Wrapped, staked and bridged products of those tokens, and the exchanges' own entries, stay on the board — flagged as products and priced at a 0.05 product factor (a service value), because any launch value in them would be the parent token's.

Every ranked protocol carries a concrete eight-step farm plan generated from its own record — category playbook, per-chain wallet and gas economics, capital sized from its TVL, a hold window from its launch score, a second-chain step where it runs on more than one chain — each step with its cost and its time. The offline dashboard (sortable, filterable board; a per-protocol detail view that recomputes and proves its own figures, with the full model breakdown, launch-score anatomy, farm terms and plan; a live-tokens view; the full methodology) is generated from the same model, so page and board.json cannot drift apart.

Layout: `main.ts` (the program), `lib/model.ts` (the value model), `lib/farm.ts` (the farm plans), `lib/pipeline.ts` (snapshot parsing, board building, gate self-check), `lib/types.ts`, `lib/format.ts`, `dashboard/`, `screenshots/`, `vendor/makefun-board.ts` (the house dossier library, unmodified).

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Reads the snapshot (the grader mounts it at /input/snapshot.json), writes board.json, the dashboard and its data, the screenshots and dossier.json to the output directory. Node 22+, standard library only, no network, deterministic: two runs write the same bytes.

---

Entered on [make.fun](https://make.fun/?ref=70ch7zys&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards
