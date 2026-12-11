---
title: Inner Source
slug: inner-source
category: organizational
kind: pattern
summary: Apply open source collaboration practices inside a company, so any engineer can find, read, and contribute to another team's code while that team stays accountable for it.
aliases:
  - InnerSource
  - Internal open source
tags:
  - collaboration
  - open-source
  - code-ownership
  - developer-experience
related:
  - collective-code-ownership
  - code-review
  - platform-team
  - community-of-practice
  - conways-law
  - not-invented-here
  - reinventing-the-wheel
  - docs-as-code
---

# Inner Source

## Summary

Inner source brings the working habits of [open source](https://en.wikipedia.org/wiki/Open-source_software_development) projects inside an organization's walls. Repositories are visible to every engineer, a team that needs a change in another team's component can propose it as a pull request instead of filing a request and waiting, and the owning team reviews and merges contributions according to published rules. Ownership stays clear; only the ability to contribute is opened up.

## Also known as

InnerSource (the spelling the InnerSource Commons community uses); internal open source; corporate open source.

## Intent

Remove the bottleneck of "only the owning team can change this code" without giving up accountability, so that shared components improve at the speed of their users' needs and duplicate implementations stop multiplying across the company.

## Problem

A retailer has a shared tax-calculation library owned by the finance platform team. The checkout team needs it to support a new tax rule for marketplace sellers. They file a request. The finance platform team agrees it makes sense and puts it in their backlog behind six other teams' requests; the estimate is two quarters.

The checkout team has a launch date. They copy the library into their own repository, add the rule, and ship. A year later there are four forks of the tax library across the company, each with different bug fixes, two of them computing a rounding edge case differently. An audit finds that the same order can be taxed differently depending on which channel placed it. Nobody chose this outcome. It is the predictable result of a component that many teams depend on and only one team is allowed to change.

The opposite policy fails too. A company that lets anyone push to any repository gets fast changes and no accountability: a quick fix from one team breaks another team's invariants, nobody reviews it with real context, and the original owners stop feeling responsible for code they no longer control.

## Context and forces

- **Shared components have more users than owners.** Demand for changes always exceeds the owning team's capacity.
- **Waiting breeds forks.** When the official path is slow, teams copy and modify, and the copies diverge. This is [Reinventing the Wheel](../reinventing-the-wheel/) by necessity, often reinforced by [Not Invented Here](../not-invented-here/).
- **Ownership must stay clear.** Someone must answer for the component's quality, on-call, and roadmap.
- **Contributors lack context.** A guest from another team does not know the component's history, invariants, or conventions.
- **Contributions cost the host.** Reviewing, mentoring, and maintaining someone else's code takes time that the host team's own plan did not include.
- **Org structure shapes code.** By [Conway's Law](../conways-law/), components that can be changed only by one team tend to become shaped around that team's priorities.

## Solution

Adopt the practices that let open source projects accept contributions from strangers while keeping a coherent design:

- **Open by default.** Source code, issues, design documents, and roadmaps are visible to all engineers. Discovery is half the battle: people cannot contribute to what they cannot find.
- **Documented contribution path.** Each inner source repository has a README that explains what the component does and a CONTRIBUTING file that explains how to build, test, propose changes, and get a review. These "base documentation" files are an InnerSource Commons pattern in their own right.
- **Trusted committers.** Named members of the host team (or proven contributors from elsewhere) review and merge guest contributions, mentor contributors, and protect the component's design. The InnerSource Commons calls this role the trusted committer.
- **Asynchronous, written communication.** Discussions happen in issues and pull requests where future contributors can read them, not in hallway conversations.
- **Service-level expectations.** The host commits to responding to contributions within a stated time, and contributors commit to supporting what they contribute for a period after merge (the "30-day warranty" pattern).
- **Recognition.** Contributions to other teams' code count in performance reviews and are celebrated, or nobody will spend time on them.

The participants are:

- **Host team**: owns the component, its roadmap, and its operation. Decides what to accept.
- **Guest contributor**: an engineer from another team who needs a change and offers to make it.
- **Trusted committer**: reviews, mentors, and merges; acts as the bridge between host and guests.
- **Product owner of the component**: prioritizes the host team's own work and decides whether proposed features fit the component's direction.
- **Shared tooling**: a company-wide code hosting platform with search, pull requests, continuous integration, and code ownership rules.

Inner source differs from [Collective Code Ownership](../collective-code-ownership/). In collective ownership, everyone on one team may change any part of that team's code at any time. In inner source, ownership stays with one team; other teams contribute through a reviewed, documented path. It also differs from simply putting everything in a monorepo: a [Monorepo](../monorepo/) makes code physically reachable, while inner source is about the social and procedural rules that make contributions welcome and safe.

## Structure

```mermaid
sequenceDiagram
    participant G as Guest contributor (checkout team)
    participant R as Repository (README, CONTRIBUTING)
    participant TC as Trusted committer (finance platform)
    participant CI as Continuous integration
    G->>R: Find component, read contribution guide
    G->>TC: Open issue describing the need
    TC-->>G: Agree on approach, point to the right seams
    G->>R: Open pull request with change and tests
    R->>CI: Build and test
    CI-->>TC: Checks pass
    TC->>G: Review comments
    G->>R: Revise
    TC->>R: Merge and release
    Note over G,TC: Guest supports the change for 30 days after merge
```

The guest finds the component through shared search, reads its contribution guide, and opens an issue before writing much code, so the approach is agreed before effort is spent. The trusted committer points to the right extension points, reviews the pull request once automated checks pass, and merges it. The host team then owns the change, with the guest on the hook for bugs during a warranty period.

## Example

Inner source is mostly culture, but a little automation keeps its promises visible. This TypeScript job runs nightly against a GitHub organization. For each repository tagged with the `inner-source` topic, it checks that the base documentation exists and measures how long guest pull requests (from people outside the host team) wait for a first response. It uses the GitHub REST API with `fetch`.

```typescript
const API = "https://api.github.com";

interface Repo { name: string; topics: string[]; archived: boolean }
interface PullRequest {
  number: number;
  created_at: string;
  user: { login: string };
  html_url: string;
}
interface Review { submitted_at: string; user: { login: string } }
interface IssueComment { created_at: string; user: { login: string } }

interface HealthReport {
  repo: string;
  missingDocs: string[];
  guestPrs: number;
  medianFirstResponseHours: number | null;
  overdue: string[]; // PR URLs waiting longer than the response promise
}

class GitHub {
  constructor(private readonly token: string, private readonly org: string) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      headers: {
        authorization: `Bearer ${this.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    return (await res.json()) as T;
  }

  private async exists(path: string): Promise<boolean> {
    const res = await fetch(`${API}${path}`, {
      method: "HEAD",
      headers: { authorization: `Bearer ${this.token}` },
    });
    return res.ok;
  }

  repos = () => this.get<Repo[]>(`/orgs/${this.org}/repos?per_page=100`);
  teamMembers = (team: string) =>
    this.get<{ login: string }[]>(`/orgs/${this.org}/teams/${team}/members?per_page=100`);
  pulls = (repo: string) =>
    this.get<PullRequest[]>(`/repos/${this.org}/${repo}/pulls?state=all&per_page=50`);
  reviews = (repo: string, n: number) => this.get<Review[]>(`/repos/${this.org}/${repo}/pulls/${n}/reviews`);
  comments = (repo: string, n: number) =>
    this.get<IssueComment[]>(`/repos/${this.org}/${repo}/issues/${n}/comments`);
  hasFile = (repo: string, path: string) => this.exists(`/repos/${this.org}/${repo}/contents/${path}`);
}

const REQUIRED_DOCS = ["README.md", "CONTRIBUTING.md", ".github/CODEOWNERS"];
const HOUR_MS = 3_600_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function innerSourceHealth(
  gh: GitHub,
  hostTeams: Record<string, string>, // repo name -> host team slug
  responsePromiseHours: number,
  now = new Date(),
): Promise<HealthReport[]> {
  const repos = (await gh.repos()).filter((r) => !r.archived && r.topics.includes("inner-source"));

  return Promise.all(
    repos.map(async (repo): Promise<HealthReport> => {
      const docChecks = await Promise.all(REQUIRED_DOCS.map((p) => gh.hasFile(repo.name, p)));
      const missingDocs = REQUIRED_DOCS.filter((_, i) => !docChecks[i]);

      const team = hostTeams[repo.name];
      const hosts = new Set(team ? (await gh.teamMembers(team)).map((m) => m.login) : []);
      const guestPrs = (await gh.pulls(repo.name)).filter((pr) => !hosts.has(pr.user.login));

      const waits: number[] = [];
      const overdue: string[] = [];
      for (const pr of guestPrs) {
        const [reviews, comments] = await Promise.all([gh.reviews(repo.name, pr.number), gh.comments(repo.name, pr.number)]);
        const hostResponses = [
          ...reviews.map((r) => ({ at: r.submitted_at, who: r.user.login })),
          ...comments.map((c) => ({ at: c.created_at, who: c.user.login })),
        ]
          .filter((r) => hosts.has(r.who))
          .map((r) => new Date(r.at).getTime());
        const opened = new Date(pr.created_at).getTime();
        const first = hostResponses.length > 0 ? Math.min(...hostResponses) : null;
        const waitedHours = ((first ?? now.getTime()) - opened) / HOUR_MS;
        if (first !== null) waits.push(waitedHours);
        else if (waitedHours > responsePromiseHours) overdue.push(pr.html_url);
      }

      const med = median(waits);
      return {
        repo: repo.name,
        missingDocs,
        guestPrs: guestPrs.length,
        medianFirstResponseHours: med === null ? null : Math.round(med * 10) / 10,
        overdue,
      };
    }),
  );
}
```

The inner source program office, or the host teams themselves, publish the results where everyone can see them:

```typescript
const gh = new GitHub(process.env.GITHUB_TOKEN ?? "", "acme-retail");

const reports = await innerSourceHealth(
  gh,
  { "tax-engine": "finance-platform", "address-validation": "customer-data" },
  48, // host teams promise a first response within two days
);

for (const r of reports) {
  const docs = r.missingDocs.length ? `missing ${r.missingDocs.join(", ")}` : "docs ok";
  console.log(
    `${r.repo}: ${docs}; ${r.guestPrs} guest PRs; median first response ${r.medianFirstResponseHours ?? "n/a"} h; ${r.overdue.length} overdue`,
  );
  r.overdue.forEach((url) => console.log(`  waiting: ${url}`));
}
// tax-engine: docs ok; 7 guest PRs; median first response 9.5 h; 1 overdue
//   waiting: https://github.com/acme-retail/tax-engine/pull/212
// address-validation: missing CONTRIBUTING.md; 2 guest PRs; median first response 61 h; 0 overdue
```

The numbers are not a scorecard for punishing teams. They make the host's promise ("we respond within two days") checkable, and they show where a team needs help: the address-validation team is getting contributions without a contribution guide and is answering slowly, which suggests it needs more trusted committer time or fewer competing priorities.

## When to use

- Several teams depend on a shared component, and the owning team cannot keep up with their requests.
- You see forks, copies, or parallel reimplementations of the same capability across teams.
- Engineers are blocked waiting on other teams for small, well-understood changes.
- The organization already uses a shared code hosting platform and pull-request-based review.
- You want to spread knowledge across team boundaries and make it easier for engineers to move between teams.

## When to not use

- The code is subject to strict confidentiality or regulatory segregation (some security, trading, or personal-data systems). Openness inside the company may itself be a compliance problem.
- The host team has no capacity at all to review and mentor. Opening contributions without trusted committer time produces a queue of ignored pull requests, which is worse than a clear "no".
- The component is changing so fast, or its design is so unsettled, that outside contributions would mostly conflict with work in progress.
- The organization rewards only output on each team's own roadmap. Without recognition for cross-team contributions, people will not make them.
- The "shared component" is really one team's internal detail with no other users. Keep it simple.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes owning-team bottlenecks for well-understood changes | Reviewing and mentoring guests costs the host team real time |
| Reduces forks and duplicate implementations | Guest code may not match the host's design and must be reworked |
| Spreads knowledge and builds cross-team relationships | Requires cultural change, recognition, and management support |
| Ownership and accountability stay clear | Discoverability and documentation need sustained investment |
| Written, public discussions document decisions for later readers | Slow host responses quickly discourage contributors |

The central tension is between openness and stewardship. The more freely others can contribute, the faster a component evolves for its users, and the harder it is for its owners to keep it coherent and supportable. Inner source resolves this the way healthy open source projects do: contribution is open, merging is not. Invest in trusted committers, contribution guides, and automated checks so that saying yes is cheap, and make the host team's response promise explicit so that guests know what to expect.

## Implementation notes

- **Start with one or two components that are in high demand.** Pilot projects with real pain make the benefit visible.
- **Write the base documentation first.** README, CONTRIBUTING, a code of conduct, and code ownership rules lower the cost of every later contribution. Treat them as [Docs as Code](../docs-as-code/).
- **Protect trusted committer time.** Give trusted committers a recognized share of their time for review and mentoring, and rotate the role.
- **Agree on issues first.** Ask guests to open an issue before a large pull request, so design conflicts surface before code is written.
- **Use automated checks.** Linting, tests, and [Code Review](../code-review/) rules enforced by continuous integration let reviewers focus on design.
- **Make it visible and rewarded.** Count cross-team contributions in performance reviews and celebrate them publicly.
- **Connect people.** A [Community of Practice](../community-of-practice/) for inner source helps host teams share what works.
- **Pair it with a platform.** A [Platform Team](../platform-team/) that owns widely used components is a natural host, and inner source keeps it from becoming a ticket queue.

## Known uses

- Tim O'Reilly coined the term in 2000 to describe the use of open source practices inside companies.
- PayPal's adoption, described by Andy Oram in *Getting Started with InnerSource*, is one of the best-documented corporate examples.
- *Adopting InnerSource* by Danese Cooper and Klaas-Jan Stol collects case studies from several large companies.
- The InnerSource Commons foundation maintains a public, community-written pattern library, including Trusted Committer, 30-Day Warranty, and Base Documentation.

## Related patterns

- [Collective Code Ownership](../collective-code-ownership/): everyone on one team may change any of its code; inner source opens a reviewed path for other teams while ownership stays put.
- [Code Review](../code-review/): the mechanism through which guest contributions are accepted.
- [Platform Team](../platform-team/): owns shared components and often acts as the host team.
- [Community of Practice](../community-of-practice/): spreads inner source habits across teams.
- [Conway's Law](../conways-law/): explains why team-bound ownership shapes shared code, and why opening contributions changes that shape.
- [Not Invented Here](../not-invented-here/): the attitude inner source counters by making other teams' code easy to reuse and improve.
- [Reinventing the Wheel](../reinventing-the-wheel/): the duplication that inner source aims to prevent.
- [Docs as Code](../docs-as-code/): keeps contribution guides versioned and reviewed alongside the code.

## References and further reading

- Danese Cooper and Klaas-Jan Stol, *Adopting InnerSource: Principles and Case Studies*, O'Reilly Media, 2018. <https://innersourcecommons.org/learn/books/adopting-innersource-principles-and-case-studies/>
- Andy Oram, *Getting Started with InnerSource*, O'Reilly Media, 2015. <https://innersourcecommons.org/learn/books/getting-started-with-innersource/>
- InnerSource Commons, "InnerSource Patterns". <https://patterns.innersourcecommons.org/>
- InnerSource Commons, "Trusted Committer" pattern. <https://patterns.innersourcecommons.org/p/trusted-committer>
- InnerSource Commons, "30 Day Warranty" pattern. <https://patterns.innersourcecommons.org/p/30-day-warranty>
- Karl Fogel, *Producing Open Source Software*, O'Reilly Media, 2005. The open source practices inner source borrows.
- GitHub Docs, "Setting guidelines for repository contributors". <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors>
- Wikipedia, "Inner source". <https://en.wikipedia.org/wiki/Inner_source>
