// Writes the newest releases of this account into README.md. Changes nothing when there is no new one.
import fs from 'node:fs';

const OWNER = 'alithmdev';
const headers = { accept: 'application/vnd.github+json', 'user-agent': OWNER, ...(process.env.GITHUB_TOKEN ? { authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) };
const get = async (url) => {
  const res = await fetch('https://api.github.com' + url, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(url + ' answered ' + res.status);
  return res.json();
};

const repos = (await get(`/users/${OWNER}/repos?per_page=100&type=owner`)).filter((r) => !r.private && !r.fork && !r.archived);
const releases = (await Promise.all(repos.map(async (r) => (await get(`/repos/${OWNER}/${r.name}/releases?per_page=5`)).filter((x) => !x.draft && !x.prerelease)
  .map((x) => ({ date: x.published_at, url: x.html_url, title: x.name || r.name + ' ' + x.tag_name }))))).flat();
if (!releases.length) throw new Error('no release found, README.md stays as it is');

const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const safe = (s) => s.replace(/[[\]<>|\r\n]/g, ' ').trim();
const lines = releases.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)).slice(0, 6).map((r) => `- [${safe(r.title)}](${r.url}), ${day(r.date)}`);

const file = new URL('../README.md', import.meta.url);
const old = fs.readFileSync(file, 'utf8');
const next = old.replace(/(<!-- latest:start -->)[\s\S]*?(<!-- latest:end -->)/, (_, a, b) => [a, ...lines, b].join('\n'));
if (next !== old) fs.writeFileSync(file, next);
console.log(next === old ? 'nothing new' : lines.join('\n'));
