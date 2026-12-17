import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found. Skipping fetch (render.mjs will use sample data).');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards-generator'
  },
  body: JSON.stringify({ query, variables: { login: config.username } })
});

const json = await res.json();
if (json.errors || !json.data?.user) {
  console.error('GitHub GraphQL error:', json.errors || json);
  process.exit(1);
}

const u = json.data.user;
const repos = u.repositories.nodes;
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);

const langMap = new Map();
for (const r of repos) {
  for (const edge of r.languages.edges) {
    const prev = langMap.get(edge.node.name) || { size: 0, color: edge.node.color || '#E1141A' };
    langMap.set(edge.node.name, { size: prev.size + edge.size, color: prev.color });
  }
}
const totalSize = [...langMap.values()].reduce((s, v) => s + v.size, 0) || 1;
const languages = [...langMap.entries()]
  .map(([name, v]) => ({ name, pct: Math.round((v.size / totalSize) * 100), color: v.color }))
  .filter(l => l.pct > 0)
  .sort((a, b) => b.pct - a.pct)
  .slice(0, 6);

const days = u.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
let longest = 0, cur = 0;
for (const d of days) {
  if (d.contributionCount > 0) {
    cur++;
    if (cur > longest) longest = cur;
  } else {
    cur = 0;
  }
}
let currentStreak = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].contributionCount > 0) currentStreak++;
  else if (i < days.length - 1) break;
}

const out = {
  fetchedAt: new Date().toISOString(),
  stats: {
    commits: u.contributionsCollection.totalCommitContributions + u.contributionsCollection.restrictedContributionsCount,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    stars,
    repos: u.repositories.totalCount,
    followers: u.followers.totalCount
  },
  languages,
  streak: {
    total: u.contributionsCollection.contributionCalendar.totalContributions,
    current: currentStreak,
    longest,
    days
  }
};

await fs.mkdir(path.join(__dirname, 'data'), { recursive: true });
await fs.writeFile(path.join(__dirname, 'data', 'github.json'), JSON.stringify(out, null, 2));
console.log('Saved profile/data/github.json');