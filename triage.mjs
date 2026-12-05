#!/usr/bin/env node
// Triage top bounty candidates — fetches issue bodies from GitHub,
// scores clarity/feasibility, writes queue.json for the hunt.
// usage: node triage.mjs [topN]
const N = +(process.argv[2] || 8);
const FEED = 'https://raw.githubusercontent.com/krishi-shah/dailybugbounties/main/data/bounties.json';
const FIT = { TypeScript: 1, JavaScript: 1, Python: .95, Solidity: .85, Rust: .7, Shell: .7, 'C++': .6, Java: .5, Elixir: .3, '': .5 };
const HDRS = { 'User-Agent': 'bounty-radar', Accept: 'application/vnd.github+json' };
if (process.env.GH_TOKEN) HDRS.Authorization = `Bearer ${process.env.GH_TOKEN}`;

const data = await (await fetch(FEED)).json();
const cands = data.bounties
  .filter(b => b.amount_usd >= 200 && b.state === 'OPEN' && (b.tries ?? 0) <= 2 && b.owner && b.repo && b.number)
  .sort((a, z) => z.amount_usd * (FIT[z.language] ?? .5) - z.amount_usd * (FIT[z.language] ?? .5) === 0 ? 0 : 0)
  .slice(0, 60);

// score with same formula as radar, take top N
const scored = cands.map(b => {
  const tries = b.tries ?? 0;
  const score = b.amount_usd * (FIT[b.language] ?? .5) / (1 + tries * .8);
  return { ...b, tries, score };
}).sort((a, z) => z.score - a.score).slice(0, N);

const queue = [];
for (const b of scored) {
  const api = `https://api.github.com/repos/${b.owner}/${b.repo}/issues/${b.number}`;
  let body = '', comments = 0, labels = [], err = null;
  try {
    const r = await fetch(api, { headers: HDRS });
    if (r.ok) {
      const j = await r.json();
      body = (j.body || '').slice(0, 4000);
      comments = j.comments ?? 0;
      labels = (j.labels || []).map(l => l.name || l);
    } else err = 'http ' + r.status;
  } catch (e) { err = String(e).slice(0, 60); }
  // clarity heuristics: longer body, repro steps / acceptance hints, fewer comments = cleaner
  const signals = [
    /repro|steps to|expected|actual/i.test(body) && 'repro',
    /acceptance|definition of done|requirements/i.test(body) && 'acceptance',
    /```/.test(body) && 'code',
    body.length > 400 && 'detailed',
  ].filter(Boolean);
  const clarity = (body.length > 400 ? 1 : .4) + (signals.length * .15) - (comments > 10 ? .3 : 0);
  queue.push({
    id: `${b.owner}/${b.repo}#${b.number}`,
    url: b.link || `https://github.com/${b.owner}/${b.repo}/issues/${b.number}`,
    usd: b.amount_usd, lang: b.language || '?', tries: b.tries,
    sources: b.sources, title: b.title?.slice(0, 90),
    clarity: +clarity.toFixed(2), signals, comments, labels: labels.slice(0, 6),
    error: err, state: 'triaged',
    body_preview: body.slice(0, 1200),
  });
  process.stderr.write('.');
}
queue.sort((a, z) => (z.usd * z.clarity) - (a.usd * a.clarity));
const { writeFileSync, readFileSync, existsSync } = await import('node:fs');
writeFileSync('queue.json', JSON.stringify({ generated: new Date().toISOString(), queue }, null, 1));
console.log(`\n\n🎯 TRIAGE — top ${queue.length} by value×clarity:\n`);
for (const q of queue) {
  console.log(`$${q.usd}  clarity:${q.clarity}  [${q.lang}]  ${q.id}`);
  console.log(`   ${q.title}${q.error ? '  ⚠ ' + q.error : ''}  signals:${q.signals.join(',') || '—'}`);
}
