import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const OUTPUT_PATH = resolve(__dirname, 'data', 'github.json');
const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

async function graphql(query, variables, token) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'kartikk-git-profile-renderer',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
  }
  return json.data;
}

const OVERVIEW_QUERY = `
  query UserOverview($login: String!, $cursor: String) {
    user(login: $login) {
      login
      name
      createdAt
      followers {
        totalCount
      }
      pullRequests(states: [OPEN, CLOSED, MERGED]) {
        totalCount
      }
      issues(states: [OPEN, CLOSED]) {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

const YEARLY_CONTRIB_QUERY = `
  query YearlyContribs($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
      }
    }
  }
`;

function computeStreaks(weeks) {
  const days = weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = { count: 0, start: null, end: null, dates: [] };

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run.count === 0) {
        run.start = day.date;
      }
      run.end = day.date;
      run.count += 1;
      run.dates.push(day.date);
      if (run.count > longest.count) {
        longest = {
          count: run.count,
          start: run.start,
          end: run.end,
          dates: [...run.dates],
        };
      }
    } else {
      run = { count: 0, start: null, end: null, dates: [] };
    }
  }

  // Current streak: check backwards from the latest day (allow today to have 0 commits if yesterday > 0)
  let current = { count: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    if (days[idx].contributionCount > 0) {
      current.end = days[idx].date;
      while (idx >= 0 && days[idx].contributionCount > 0) {
        current.start = days[idx].date;
        current.count += 1;
        idx -= 1;
      }
    }
  }

  return { current, longest };
}

async function fetchAllData(login, token) {
  let cursor = null;
  let overviewUser = null;
  const repoNodes = [];

  do {
    const data = await graphql(OVERVIEW_QUERY, { login, cursor }, token);
    if (!data?.user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }
    if (!overviewUser) {
      overviewUser = data.user;
    }
    const repos = data.user.repositories;
    repoNodes.push(...repos.nodes);
    cursor = repos.pageInfo.hasNextPage ? repos.pageInfo.endCursor : null;
  } while (cursor);

  // Sum commit contributions across every year since account creation
  const createdYear = new Date(overviewUser.createdAt).getUTCFullYear();
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  let totalCommitsAllTime = 0;

  for (let year = createdYear; year <= currentYear; year++) {
    const from = new Date(Date.UTC(year, 0, 1, 0, 0, 0)).toISOString();
    const toDate =
      year === currentYear ? now : new Date(Date.UTC(year, 11, 31, 23, 59, 59));
    const to = toDate.toISOString();
    const yData = await graphql(YEARLY_CONTRIB_QUERY, { login, from, to }, token);
    totalCommitsAllTime +=
      yData?.user?.contributionsCollection?.totalCommitContributions ?? 0;
  }

  const stars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);
  const reposCount = overviewUser.repositories.totalCount;

  // Aggregate language byte sizes across public owned non-fork repos
  const langMap = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node.name;
      const prev = langMap.get(name) ?? { name, size: 0, color: edge.node.color };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
  }

  const totalLangBytes = [...langMap.values()].reduce((s, l) => s + l.size, 0);
  const languages = [...langMap.values()]
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      size: l.size,
      color: l.color,
      percentage: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0,
    }));

  const calendar = overviewUser.contributionsCollection.contributionCalendar;
  const streaks = computeStreaks(calendar.weeks);

  return {
    fetchedAt: now.toISOString(),
    isSample: false,
    user: {
      login: overviewUser.login,
      name: overviewUser.name,
      followers: overviewUser.followers.totalCount,
    },
    stats: {
      commits: Math.max(
        totalCommitsAllTime,
        overviewUser.contributionsCollection.totalCommitContributions
      ),
      pullRequests: overviewUser.pullRequests.totalCount,
      issues: overviewUser.issues.totalCount,
      stars,
      repos: reposCount,
      followers: overviewUser.followers.totalCount,
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
    },
    streaks,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log(
      'No GITHUB_TOKEN found in environment; skipping GitHub API fetch (exit 0).'
    );
    process.exit(0);
  }

  const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  const login = config.github?.username;
  if (!login) {
    throw new Error('Missing github.username in profile/config.json');
  }

  console.log(`Fetching public GitHub data for ${login}...`);
  const payload = await fetchAllData(login, token);

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data to ${OUTPUT_PATH.replace(ROOT, '.')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
