---
title: 内部开源
slug: 内部开源
category: organizational
kind: pattern
summary: 在公司内部应用开源协作的实践，使任何一位工程师都可以查找、阅读并贡献另一个团队的代码，而那个团队仍然对它负责。
aliases:
  - InnerSource
  - 内部开源
  - 企业开源
  - Internal open source
tags:
  - collaboration
  - open-source
  - code-ownership
  - developer-experience
related:
  - 集体代码所有权
  - 代码评审
  - 平台团队
  - 实践社区
  - 康威定律
  - 非我发明
  - 重新发明轮子
  - 文档即代码
---
# 内部开源

## 概要

内部开源把[开源](https://en.wikipedia.org/wiki/Open-source_software_development)项目的工作习惯带进了一个组织的围墙之内。代码仓库对每一位工程师都是可见的，一个需要在另一个团队的组件中进行修改的团队，可以把它作为一个拉取请求提出来，而不是提交一个请求然后等待，而拥有这个组件的团队会根据已发布的规则评审并合并这些贡献。所有权依然清晰；被开放的只是贡献的能力。

## 别名

InnerSource（InnerSource Commons 社区所使用的拼写）；内部开源（internal open source）；企业开源（corporate open source）。

## 意图

在不放弃问责的前提下，消除“只有拥有它的团队才能修改这段代码”这一瓶颈，使共享组件以其用户需求的速度得到改进，并让重复的实现不再在公司各处繁衍。

## 问题

一家零售商有一个由财务平台团队拥有的共享计税库。结账团队需要它支持一条针对平台卖家的新税务规则。他们提交了一个请求。财务平台团队同意这是合理的，并把它放进了他们的待办事项列表，排在其他六个团队的请求之后；估计需要两个季度。

结账团队有一个发布日期。他们把这个库复制到自己的代码仓库中，添加了这条规则，然后发布了。一年之后，公司各处有了四个计税库的分叉，每一个都有不同的缺陷修复，其中两个对一种舍入的边界情况计算得不一样。一次审计发现，同一个订单可能会因为下单渠道的不同而被征收不同的税。没有人选择了这个结果。这是一个许多团队都依赖、却只允许一个团队修改的组件所带来的可预见的结果。

相反的政策同样会失败。一个允许任何人向任何代码仓库推送代码的公司，得到了快速的修改，却没有任何问责：一个团队的快速修复打破了另一个团队的不变量，没有人带着真正的背景知识去评审它，而原来的拥有者也不再对他们已经无法控制的代码感到负有责任。

## 背景与制约因素

- **共享组件的用户比拥有者多。** 对修改的需求总是超过拥有它的团队的产能。
- **等待会滋生分叉。** 当官方途径很慢时，团队就会复制并修改，而这些副本会不断分化。这是迫不得已的[重新发明轮子](../重新发明轮子/)，并且常常被[非我发明](../非我发明/)所强化。
- **所有权必须保持清晰。** 必须有人对组件的质量、值班和路线图负责。
- **贡献者缺乏背景知识。** 一位来自另一个团队的访客并不了解这个组件的历史、不变量或约定。
- **贡献会让宿主付出成本。** 评审、指导和维护别人的代码需要花费时间，而宿主团队自己的计划中并没有包括这些时间。
- **组织结构塑造代码。** 根据[康威定律](../康威定律/)，只能由一个团队修改的组件，往往会被塑造成围绕那个团队的优先事项的样子。

## 解决方案

采用那些让开源项目能够接受来自陌生人的贡献、同时又保持一个连贯设计的实践：

- **默认开放。** 源代码、问题、设计文档和路线图对所有工程师都是可见的。发现是成功的一半：人们无法为他们找不到的东西作出贡献。
- **有文档记录的贡献途径。** 每一个内部开源代码仓库都有一个 README，解释这个组件是做什么的，以及一个 CONTRIBUTING 文件，解释如何构建、测试、提出修改并得到评审。这些“基础文档”文件本身就是 InnerSource Commons 的一个模式。
- **受信任的提交者。** 宿主团队中被指定的成员（或者来自其他地方、已经得到证明的贡献者）评审并合并访客的贡献，指导贡献者，并守护组件的设计。InnerSource Commons 把这个角色称为受信任的提交者（trusted committer）。
- **异步的、书面的沟通。** 讨论发生在问题和拉取请求中，使将来的贡献者可以阅读它们，而不是发生在走廊的谈话中。
- **服务水平的预期。** 宿主承诺在一个规定的时间内回应贡献，而贡献者承诺在合并之后的一段时间内为他们所贡献的东西提供支持（“30 天保修”模式）。
- **认可。** 对其他团队代码的贡献要在绩效评估中被计算在内并受到表彰，否则就没有人会在上面花时间。

参与者有：

- **宿主团队**：拥有这个组件、它的路线图及其运行。决定接受什么。
- **访客贡献者**：一位来自另一个团队、需要一项修改并主动提出去完成它的工程师。
- **受信任的提交者**：进行评审、指导和合并；充当宿主与访客之间的桥梁。
- **组件的产品负责人**：为宿主团队自己的工作确定优先级，并决定被提议的功能是否符合组件的方向。
- **共享的工具**：一个全公司范围的代码托管平台，带有搜索、拉取请求、持续集成以及代码所有权规则。

内部开源不同于[集体代码所有权](../集体代码所有权/)。在集体所有权中，一个团队中的每一个人都可以在任何时候修改那个团队代码的任何部分。在内部开源中，所有权仍然属于一个团队；其他团队通过一条经过评审的、有文档记录的途径作出贡献。它也不同于简单地把一切都放进一个单一代码仓库：一个[单一代码仓库](../单一代码仓库/)让代码在物理上可以被触及，而内部开源关乎的是让贡献受到欢迎并且安全的社会和程序规则。

## 结构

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

访客通过共享搜索找到这个组件，阅读它的贡献指南，并在编写大量代码之前先开一个问题，使方法在投入精力之前就得到商定。受信任的提交者指出正确的扩展点，在自动化检查通过之后评审拉取请求，并合并它。之后，宿主团队拥有这项修改，而访客在一个保修期内对缺陷负责。

## 示例

内部开源主要是文化，但一点点自动化可以让它的承诺保持可见。这个 TypeScript 作业每晚针对一个 GitHub 组织运行。对于每一个带有 `inner-source` 主题标签的代码仓库，它检查基础文档是否存在，并度量访客的拉取请求（来自宿主团队之外的人）要等多久才能得到第一次回应。它通过 `fetch` 使用 GitHub REST API。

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

内部开源项目办公室，或者宿主团队自己，会把结果发布在每个人都能看到的地方：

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

这些数字不是一张用来惩罚团队的计分卡。它们让宿主的承诺（“我们会在两天之内回应”）变得可以检查，并且它们显示了哪里的团队需要帮助：地址验证团队在没有贡献指南的情况下收到了贡献，并且回应得很慢，这表明它需要更多受信任的提交者的时间，或者更少相互竞争的优先事项。

## 何时使用

- 好几个团队依赖于一个共享组件，而拥有它的团队跟不上他们的请求。
- 你看到同一项能力在各个团队之间出现了分叉、副本或者并行的重新实现。
- 工程师们因为在等待其他团队完成一些小的、易于理解的修改而被阻塞。
- 组织已经在使用一个共享的代码托管平台以及基于拉取请求的评审。
- 你希望跨越团队的边界传播知识，并让工程师在团队之间流动变得更容易。

## 何时不使用

- 代码受到严格的保密或监管隔离要求的约束（某些安全、交易或个人数据系统）。在公司内部的开放本身就可能是一个合规问题。
- 宿主团队完全没有产能去评审和指导。在没有受信任的提交者时间的情况下开放贡献，会产生一个被忽视的拉取请求队列，这比一个明确的“不”更糟糕。
- 组件变化得太快，或者它的设计太不稳定，以至于外部的贡献大多会与正在进行的工作相冲突。
- 组织只奖励每个团队自己路线图上的产出。没有对跨团队贡献的认可，人们就不会去作出贡献。
- 这个“共享组件”实际上是一个团队的内部细节，并没有其他用户。保持简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于易于理解的修改，消除了拥有方团队的瓶颈 | 评审和指导访客会花费宿主团队实实在在的时间 |
| 减少了分叉和重复的实现 | 访客的代码可能与宿主的设计不匹配，必须返工 |
| 传播知识并建立跨团队的关系 | 需要文化上的改变、认可以及管理层的支持 |
| 所有权和问责仍然清晰 | 可发现性和文档需要持续的投入 |
| 书面的、公开的讨论为以后的读者记录了决定 | 宿主回应缓慢会很快地让贡献者失去积极性 |

核心矛盾在于开放与管护之间。其他人越是能够自由地作出贡献，一个组件就越是能为其用户更快地演进，而它的拥有者就越难让它保持连贯并且可以支持。内部开源解决这个问题的方式与健康的开源项目相同：贡献是开放的，合并则不是。投资于受信任的提交者、贡献指南和自动化检查，使说“是”的成本很低，并让宿主团队的回应承诺变得显式，使访客知道该期待什么。

## 实现要点

- **从一两个需求很高的组件开始。** 带有真实痛点的试点项目会让收益变得可见。
- **首先编写基础文档。** README、CONTRIBUTING、一份行为准则以及代码所有权规则，会降低之后每一次贡献的成本。把它们当作[文档即代码](../文档即代码/)来对待。
- **保护受信任的提交者的时间。** 给予受信任的提交者一份得到认可的时间份额，用于评审和指导，并轮换这个角色。
- **先就问题达成一致。** 要求访客在提交一个大的拉取请求之前先开一个问题，使设计上的冲突在编写代码之前就浮现出来。
- **使用自动化检查。** 由持续集成强制执行的代码风格检查、测试以及[代码评审](../代码评审/)规则，让评审者可以专注于设计。
- **让它变得可见并得到奖励。** 在绩效评估中计入跨团队的贡献，并公开地表彰它们。
- **把人们联系起来。** 一个针对内部开源的[实践社区](../实践社区/)有助于宿主团队分享行之有效的做法。
- **把它与一个平台搭配起来。** 一个拥有被广泛使用的组件的[平台团队](../平台团队/)是一个天然的宿主，而内部开源能防止它变成一个工单队列。

## 已知应用

- Tim O'Reilly 在 2000 年创造了这个术语，用来描述在公司内部使用开源实践。
- PayPal 的采用情况，在 Andy Oram 的 *Getting Started with InnerSource* 中有所描述，是有记录最完善的企业案例之一。
- Danese Cooper 和 Klaas-Jan Stol 的 *Adopting InnerSource* 收集了来自好几家大公司的案例研究。
- InnerSource Commons 基金会维护着一个公开的、由社区编写的模式库，其中包括受信任的提交者、30 天保修以及基础文档。

## 相关模式

- [集体代码所有权](../集体代码所有权/)：一个团队中的每个人都可以修改它的任何代码；内部开源为其他团队开放了一条经过评审的途径，而所有权保持不变。
- [代码评审](../代码评审/)：接受访客贡献所通过的机制。
- [平台团队](../平台团队/)：拥有共享组件，并常常充当宿主团队。
- [实践社区](../实践社区/)：在各个团队之间传播内部开源的习惯。
- [康威定律](../康威定律/)：解释了为什么局限于团队的所有权会塑造共享的代码，以及为什么开放贡献会改变这种形状。
- [非我发明](../非我发明/)：内部开源通过让其他团队的代码易于复用和改进而对抗的那种态度。
- [重新发明轮子](../重新发明轮子/)：内部开源旨在防止的那种重复。
- [文档即代码](../文档即代码/)：让贡献指南与代码一起进行版本管理和评审。

## 参考文献与延伸阅读

- Danese Cooper 和 Klaas-Jan Stol，*Adopting InnerSource: Principles and Case Studies*，O'Reilly Media，2018 年。<https://innersourcecommons.org/learn/books/adopting-innersource-principles-and-case-studies/>
- Andy Oram，*Getting Started with InnerSource*，O'Reilly Media，2015 年。<https://innersourcecommons.org/learn/books/getting-started-with-innersource/>
- InnerSource Commons，“InnerSource Patterns”。<https://patterns.innersourcecommons.org/>
- InnerSource Commons，“Trusted Committer”模式。<https://patterns.innersourcecommons.org/p/trusted-committer>
- InnerSource Commons，“30 Day Warranty”模式。<https://patterns.innersourcecommons.org/p/30-day-warranty>
- Karl Fogel，*Producing Open Source Software*，O'Reilly Media，2005 年。内部开源所借鉴的开源实践。
- GitHub 文档，“Setting guidelines for repository contributors”。<https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors>
- Wikipedia，“Inner source”。<https://en.wikipedia.org/wiki/Inner_source>
