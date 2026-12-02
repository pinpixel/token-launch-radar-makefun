# token-launch-radar-makefun

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/pinpixel/token-launch-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/pinpixel/token-launch-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar ranks the pre-token protocols in the sealed DefiLlama snapshot by implied airdrop value: TVL priced with a per-category FDV multiple, adjusted for 7-day growth, maturity and an explicit launch-likelihood score (scale, no-token track record, momentum, multi-chain reach, category prior). Wrapped, staked and bridged products of tokens that already trade are set aside — they have no launch of their own. Every ranked protocol carries a concrete seven-step farm plan with per-chain gas economics and capital tiers, and the offline dashboard (board, per-protocol detail that recomputes and proves its own figures, filters, a live-tokens view and the full methodology) is generated from the same model.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Reads the snapshot (the grader mounts it at /input/snapshot.json), writes board.json, the dashboard and its data, the screenshots and dossier.json to the output directory. Node 22+, standard library only, no network, deterministic.

---

Entered on [make.fun](https://make.fun/?ref=70ch7zys&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards
