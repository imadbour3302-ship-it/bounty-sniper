#!/usr/bin/env node
// Bounty radar — fetches the aggregated feed, scores, ranks for our skills.
// usage: node radar.mjs [--min 100] [--all] [--json]
const FEED = 'https://raw.githubusercontent.com/krishi-shah/dailybugbounties/main/data/bounties.json';

const args = process.argv.slice(2);
const MIN = args.includes('--min') ? +args[args.indexOf('--min') + 1] : 100;
const SHOW_ALL = args.includes('--all');
const AS_JSON = args.includes('--json');

// our strongest languages first — fit multiplier
const FIT = { TypeScript: 1.0, JavaScript: 1.0, Python: 0.95, Solidity: 0.85, Rust: 0.7, Shell: 0.7, 'C++': 0.6, Elixir: 0.4, Java: 0.5, '': 0.5 };
// source trust — crypto-paying is Algeria-friendly, verified payers best
const GOOD_SOURCES = ['algora', 'expensify', 'devpool', 'superteam', 'opire', 'issuehunt', 'taskbounty', 'labeled', 'title'];

const res = await fetch(FEED);
if (!res.ok) { console.error('feed fetch failed', res.status); process.exit(1); }
const data = await res.json();

const rows = [];
for (const b of data.bounties) {
  if (!b.amount_usd || b.amount_usd < MIN) continue;
  if (b.state !== 'OPEN') continue;
  const tries = b.tries ?? b.submissions ?? 0;
  const lang = b.language || '';
  const fit = FIT[lang] ?? 0.5;
  const trusted = (b.sources || []).some(s => GOOD_SOURCES.includes(s));
  // score: reward × fit, discounted by competition (tries) and boosted for zero-try items
  const crowdPenalty = 1 / (1 + tries * 0.8);
  const score = b.amount_usd * fit * crowdPenalty * (trusted ? 1 : 0.6);
  rows.push({
    score: Math.round(score),
    usd: b.amount_usd,
    tries,
    lang: lang || '?',
    src: (b.sources || []).join('+'),
    owner: b.owner, repo: b.repo, number: b.number,
    title: (b.title || '').slice(0, 70),
    url: b.link || `https://github.com/${b.owner}/${b.repo}/issues/${b.number}`,
  });
}
rows.sort((a, z) => z.score - a.score);
const top = SHOW_ALL ? rows : rows.slice(0, 20);

if (AS_JSON) {
  console.log(JSON.stringify({ generated_at: data.generated_at, count: rows.length, top }, null, 1));
} else {
  console.log(`\n💰 BOUNTY RADAR — feed: ${data.generated_at?.slice(0, 16)} · ${rows.length} open ≥$${MIN} · total pool $${Math.round(data.total_usd).toLocaleString()}\n`);
  console.log('score   $     tries  lang        source        repo#issue');
  console.log('─'.repeat(96));
  for (const r of top) {
    console.log(
      String(r.score).padEnd(7),
      ('$' + r.usd).padEnd(6),
      String(r.tries).padEnd(6),
      r.lang.padEnd(11),
      r.src.padEnd(13),
      `${r.owner}/${r.repo}#${r.number}`
    );
    console.log(`        ${r.title}`);
    console.log(`        ${r.url}`);
  }
  if (!SHOW_ALL && rows.length > 20) console.log(`\n… ${rows.length - 20} more — run with --all`);
}
