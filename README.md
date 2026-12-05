# bounty-sniper

Fresh GitHub bounty scanner. The only real edge in open-source bounties is speed — new issues get strip-mined by automated hunters within hours.

```bash
node snipe.mjs --save        # diff today's feed vs last snapshot + scan GitHub search
node snipe.mjs --hours 48        # look back 48h instead of 72
node triage.mjs                  # score what the sniper found (queue.json)
```

## What it does

1. Diffs the aggregated public bounty feed against the last local snapshot → only brand-new items
2. Queries GitHub code/issue search for bounty-labelled issues created in the last 72h
3. Filters verified dead ends (`sniper-ignore.txt`) and scores the rest by language fit + prize signal

## Engagement gates

Before implementing anything found, verify:

1. Externals were provably **paid** on that repo/program in the last 90 days (merged PR + payout evidence)
2. Payment route works for you (crypto strongly preferred)
3. Scope implementable in <2 days at high quality

See `INTEL.md` for the verified dead ends and `PLAN.md` for the reasoning. Runtime state (`queue.json`, `snapshots/`, `hunts/`) is gitignored on purpose.
