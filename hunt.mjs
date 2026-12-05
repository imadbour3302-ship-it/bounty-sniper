#!/usr/bin/env node
// Prepare a hunt workspace for one bounty: clone repo shallow,
// dump issue body + context, write BRIEF.md for the implementation session.
// usage: node hunt.mjs owner/repo#number
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const target = process.argv[2];
if (!target) { console.error('usage: node hunt.mjs owner/repo#number'); process.exit(1); }
const [ownerRepo, num] = target.split('#');
const [owner, repo] = ownerRepo.split('/');
const HDRS = { 'User-Agent': 'bounty-hunter', Accept: 'application/vnd.github+json' };
if (process.env.GH_TOKEN) HDRS.Authorization = `Bearer ${process.env.GH_TOKEN}`;

const dir = `hunts/${owner}--${repo}--${num}`;
mkdirSync(dir, { recursive: true });

// 1. full issue + comments
const issue = await (await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${num}`, { headers: HDRS })).json();
const comments = await (await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${num}/comments?per_page=30`, { headers: HDRS })).json();
const q = JSON.parse(readFileSync('queue.json', 'utf8')).queue.find(x => x.id === target) || {};

// 2. shallow clone
let cloned = false;
if (!existsSync(`${dir}/repo`)) {
  try {
    execSync(`git clone --depth 1 https://github.com/${owner}/${repo} repo`, { cwd: dir, stdio: 'pipe', timeout: 300000 });
    cloned = true;
  } catch (e) { console.error('clone failed:', String(e).slice(0, 200)); }
} else cloned = true;

// 3. brief for the implementation session
writeFileSync(`${dir}/BRIEF.md`, `# HUNT: ${target} — $${q.usd || '?'} [${q.lang || '?'}]

## Issue: ${issue.title}
url: ${issue.html_url}
state: ${issue.state} · comments: ${issue.comments} · labels: ${(issue.labels||[]).map(l=>l.name||l).join(', ')}

## Body
${issue.body || '(empty)'}

## Comments (${Array.isArray(comments) ? comments.length : 0})
${Array.isArray(comments) ? comments.slice(0, 15).map(c => `### ${c.user?.login}:\n${(c.body||'').slice(0, 800)}`).join('\n\n') : 'unavailable'}

## Rules of engagement
- Work in repo/ — implement the fix completely with tests if the repo has them
- Payment: ${q.sources?.join('+') || '?'} · tries so far: ${q.tries ?? '?'}
- DO NOT submit anything — human reviews, human submits from their account
- Match the repo's existing code style exactly; read neighboring code first
`);
console.log(`✅ ${dir}\n   cloned: ${cloned} · comments: ${Array.isArray(comments) ? comments.length : '?'} · BRIEF.md ready`);
