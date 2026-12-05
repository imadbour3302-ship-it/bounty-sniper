#!/usr/bin/env node
// Fresh-bounty sniper — the only real edge is speed on NEW bounties.
// 1. diffs today's aggregated feed against the last snapshot -> brand new items
// 2. queries GitHub search for bounty-labeled issues created in the last 72h
// 3. filters dead ends (see INTEL.md) and scores what remains
// usage: node snipe.mjs [--save] [--hours 72]
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';

const FEED = 'https://raw.githubusercontent.com/krishi-shah/dailybugbounties/main/data/bounties.json';
const args = process.argv.slice(2);
const SAVE = args.includes('--save');
const HOURS = args.includes('--hours') ? +args[args.indexOf('--hours') + 1] : 72;
const FIT = { TypeScript: 1.0, JavaScript: 1.0, Python: 0.95, Solidity: 0.85, Rust: 0.7, Shell: 0.7, 'C++': 0.6, Java: 0.5, Elixir: 0.4, '': 0.5 };

// dead ends — verified in INTEL.md. anything matching is poison.
const DEAD = [
  /^(ubiquity|ubiquity-os|ubiquity-os-marketplace|ubiquibot)\//i,  // devpool core-team lock
  /^BasedHardware\/omi$/i,                                          // program paused
  /^getdozer\//i, /^shanalikhan\//i, /^egoist\//i,                  // graveyards
  /^1kc\/razer-macos$/i,                                            // hardware-specific, tiny
  /^microg\//i, /^QubesOS\//i,                                      // infeasible scope/process
];
// user-maintained noise filter — one regex per line, matched against owner/repo
const ignoreLines = existsSync('sniper-ignore.txt')
  ? readFileSync('sniper-ignore.txt', 'utf8').split('\n').map(l => l.replace(/#.*$/, '').trim()).filter(Boolean)
  : [];
const IGNORE = ignoreLines.map(l => new RegExp(l, 'i'));
const isDead = (owner, repo) => DEAD.some(re => re.test(`${owner}/${repo}`)) || IGNORE.some(re => re.test(`${owner}/${repo}`));
const keyOf = b => `${b.owner}/${b.repo}#${b.number}`;

// --- 1. feed diff
const data = await (await fetch(FEED)).json();
mkdirSync('snapshots', { recursive: true });
const snaps = readdirSync('snapshots').filter(f => f.endsWith('.json')).sort();
const prev = snaps.length ? JSON.parse(readFileSync(`snapshots/${snaps.at(-1)}`, 'utf8')) : { keys: [] };
const prevKeys = new Set(prev.keys);
const curKeys = data.bounties.map(keyOf);

const fresh = data.bounties.filter(b => b.state === 'OPEN' && !prevKeys.has(keyOf(b)) && !isDead(b.owner, b.repo));
const alive = data.bounties.filter(b => b.state === 'OPEN' && !isDead(b.owner, b.repo));

if (SAVE) {
  writeFileSync(`snapshots/${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ keys: curKeys }, null, 1));
}

console.log(`\n🎯 SNIPER — feed ${data.generated_at?.slice(0, 16)} · ${alive.length} alive (non-dead) · ${fresh.length} NEW since ${snaps.length ? snaps.at(-1).slice(0, 10) : 'ever'}\n`);

for (const b of fresh.sort((a, z) => z.amount_usd * (FIT[z.language] ?? .5) - a.amount_usd * (FIT[a.language] ?? .5))) {
  console.log(`  NEW $${b.amount_usd} [${b.language || '?'}] ${keyOf(b)} — ${(b.title || '').slice(0, 70)}`);
  console.log(`      ${b.link}`);
}

// --- 2. GitHub search for fresh bounty-labeled issues (best-effort; rate limited)
const HDRS = { 'User-Agent': 'bounty-sniper', Accept: 'application/vnd.github+json' };
if (process.env.GH_TOKEN) HDRS.Authorization = `Bearer ${process.env.GH_TOKEN}`;
const since = new Date(Date.now() - HOURS * 3600e3).toISOString().slice(0, 10);
const queries = [
  `label:bounty created:>${since}`,
  `bounty in:title created:>${since} $`,
];
console.log(`\n📡 GitHub fresh scan (created since ${since}):\n`);
for (const q of queries) {
  const r = await fetch(`https://api.github.com/search/issues?q=${encodeURIComponent(q)}&sort=created&order=desc&per_page=20`, { headers: HDRS });
  if (!r.ok) { console.log(`  search "${q.slice(0, 30)}" -> ${r.status} (rate limited? set GH_TOKEN)`); continue; }
  const j = await r.json();
  for (const i of (j.items || []).slice(0, 12)) {
    const m = i.repository_url.match(/repos\/(.+)$/);
    const repo = m ? m[1] : '?';
    if (isDead(...repo.split('/'))) continue;
    console.log(`  ${i.created_at.slice(0, 16)} ${repo}#${i.number} — ${i.title.slice(0, 75)}`);
    console.log(`      ${i.html_url}`);
  }
}
console.log(`\nrules: verify externals-can-win BEFORE implementing. speed > everything. quality gate: human reviews, human submits.\n`);
