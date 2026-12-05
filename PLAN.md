# Bounty pipeline — updated Dec 2, 2026 (post-recon pivot)

## What changed Dec 2 (see INTEL.md for evidence)
Full landscape recon done. Findings:
- devpool (ubiquity): LOCKED — core-team only, all externals rejected
- BasedHardware/omi: bounty program PAUSED — even 66-merged-PR teams unpaid
- algora/opire: boards dead or empty
- Visible board is strip-mined by AI-hunter swarm within hours of posting

## New strategy: SNIPER MODE
The only edge left is SPEED on fresh bounties + quality.
- `node snipe.mjs --save` — run daily (or 2x/day). Diffs aggregated feed, scans GitHub for fresh bounty issues, filters dead ends + noise
- Noise repos: add regexes to sniper-ignore.txt as they appear
- Engagement gates — ALL must pass before implementing anything:
  1. externals proven PAID in last 90 days on that repo/program (find a merged PR with payout evidence)
  2. payment route works from Algeria (crypto strongly preferred; Venmo/PayPal-only = skip unless payer agrees crypto upfront)
  3. scope implementable in <2 days at high quality
  4. zero or low competition (no open PR close to merge)
  5. if payment is from an individual (not platform escrow): confirm terms in the issue BEFORE writing code

## Live leads (Dec 2)
- Superteam earn: OOBE "Autonomous Capital Agent on Solana" $500, deadline Dec 24, 32 submissions — overlaps funding-arb-bot experience. Crypto payment. Build-challenge not issue-bounty.
- MultiHopper Build&Route: up to $50K rev share, deadline Jan 11 2027, 90 submissions — big build, high competition
- Expensify: verified payer but Upwork onboarding required (long game, infra not code)

## Architecture (unchanged)
- radar.mjs — broad scan of aggregated feed
- snipe.mjs — fresh-item detection (the primary tool now)
- triage.mjs — deep-fetch + clarity scoring for candidates
- hunt.mjs — prepare implementation workspace for one target
- human gate: user reviews each PR, submits from their account. NEVER mass-submit.

## Dead targets archived
- ubiquity-os/plugin-template#13: core-team locked + 6 competing PRs. hunts/ workspace kept for reference only
