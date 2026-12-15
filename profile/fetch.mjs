// Reads public GitHub data with the GraphQL API and saves it to profile/data/github.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";

const here = (p) => new URL(p, import.meta.url);
const cfg = JSON.parse(await readFile(here("config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log("No GITHUB_TOKEN: skipping fetch, cards will use sample data."); process.exit(0); }

const gql = async (query, variables) => {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
};

const q = `query($login:String!,$cursor:String){ user(login:$login){
  followers{totalCount}
  pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ totalCommitContributions restrictedContributionsCount
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
  repositories(first:100, after:$cursor, ownerAffiliations:OWNER, isFork:false){ totalCount
    pageInfo{hasNextPage endCursor}
    nodes{ name nameWithOwner description pushedAt isArchived url stargazerCount primaryLanguage{name color}
      repositoryTopics(first:5){ nodes{ topic{ name } } }
      languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{name color} } } } } } }`;

let cursor = null, user, repos = [];
do {
  const d = await gql(q, { login: cfg.username, cursor });
  user = d.user; repos.push(...user.repositories.nodes);
  cursor = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while (cursor);

const cc = user.contributionsCollection;
const calendar = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));
const langs = {};
const ignore = new Set(cfg.ignoreLanguages || []);
for (const r of repos) for (const e of r.languages.edges) {
  if (ignore.has(e.node.name)) continue;
  langs[e.node.name] ??= { name: e.node.name, size: 0, color: e.node.color };
  langs[e.node.name].size += e.size;
}
const sorted = Object.values(langs).sort((a, b) => b.size - a.size);
const top = sorted.slice(0, 5);
const rest = sorted.slice(5).reduce((a, l) => a + l.size, 0);
if (rest) top.push({ name: "Other", size: rest });

const data = {
  sample: false,
  fetchedAt: new Date().toISOString(),
  calendar,
  totals: {
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: user.pullRequests.totalCount, issues: user.issues.totalCount,
    stars: repos.reduce((a, r) => a + r.stargazerCount, 0), repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  languages: top,
  repos: Object.fromEntries(repos.map((r) => [r.nameWithOwner, {
    name: r.name, desc: r.description, pushedAt: r.pushedAt, archived: r.isArchived,
    topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
    lang: r.primaryLanguage?.name, color: r.primaryLanguage?.color, stars: r.stargazerCount,
  }])),
};
await mkdir(here("data/"), { recursive: true });
await writeFile(here("data/github.json"), JSON.stringify(data, null, 2));
console.log(`fetched ${calendar.length} days, ${repos.length} repos`);
console.log("public repos:\n" + repos.map((r) => `  ${r.nameWithOwner}  ${r.pushedAt}  ${r.description ? "described" : "NO DESCRIPTION"}`).join("\n"));
