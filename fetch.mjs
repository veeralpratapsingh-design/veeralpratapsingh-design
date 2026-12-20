// Reads public data from the GitHub GraphQL API and saves profile/data/github.json.
// Needs a GITHUB_TOKEN environment variable. Without one it prints a note and exits cleanly.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('profile/config.json', root), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found, so nothing was fetched. The cards will use sample data.');
  console.log('See the setup notes: set GITHUB_TOKEN, then run "npm run fetch" again.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) {
    const msg = json.errors?.map((e) => e.message).join('; ') || json.message || res.statusText;
    throw new Error(`GitHub API error (${res.status}): ${msg}`);
  }
  return json.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const login = cfg.username;

try {
  const base = await gql(
    `query($login:String!){ user(login:$login){
      createdAt
      followers{ totalCount }
      contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } } }
    } }`,
    { login }
  );
  const user = base.user;
  if (!user) throw new Error(`User "${login}" was not found.`);

  // Repositories, 100 at a time: stars, count and language sizes.
  let stars = 0;
  let repos = 0;
  const langs = new Map();
  let after = null;
  for (;;) {
    const page = await gql(
      `query($login:String!,$after:String){ user(login:$login){
        repositories(ownerAffiliations:OWNER,isFork:false,first:100,after:$after){
          totalCount pageInfo{ hasNextPage endCursor }
          nodes{ stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name color } } } }
        } } }`,
      { login, after }
    );
    const r = page.user.repositories;
    repos = r.totalCount;
    for (const n of r.nodes) {
      stars += n.stargazerCount;
      for (const e of n.languages.edges) {
        const cur = langs.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
        cur.size += e.size;
        langs.set(e.node.name, cur);
      }
    }
    if (!r.pageInfo.hasNextPage) break;
    after = r.pageInfo.endCursor;
  }

  // Commits, pull requests and issues, one year per request, since the account was created.
  const now = new Date();
  const first = new Date(user.createdAt).getUTCFullYear();
  const parts = [];
  for (let y = first; y <= now.getUTCFullYear(); y++) {
    const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    parts.push(`y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${to}"){ totalCommitContributions totalPullRequestContributions totalIssueContributions restrictedContributionsCount }`);
  }
  const yearly = await gql(`query($login:String!){ user(login:$login){ ${parts.join('\n')} } }`, { login });
  const sum = (k) => Object.values(yearly.user).reduce((a, y) => a + y[k], 0);

  const cal = user.contributionsCollection.contributionCalendar;
  const out = {
    login,
    totals: {
      commits: sum('totalCommitContributions') + sum('restrictedContributionsCount'), // includes private contributions
      prs: sum('totalPullRequestContributions'),
      issues: sum('totalIssueContributions'),
      stars,
      repos,
      followers: user.followers.totalCount,
    },
    calendar: {
      total: cal.totalContributions,
      weeks: cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }))),
    },
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
  };
  await mkdir(new URL('profile/data/', root), { recursive: true });
  await writeFile(new URL('profile/data/github.json', root), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json for ${login}: ${out.totals.commits} commits, ${out.totals.prs} PRs, ${out.totals.repos} repos.`);
} catch (err) {
  console.error(String(err.message || err));
  process.exit(1);
}
