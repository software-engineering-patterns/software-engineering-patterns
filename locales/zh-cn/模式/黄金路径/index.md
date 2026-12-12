---
title: 黄金路径
slug: 黄金路径
category: organizational
kind: pattern
summary: 为常见的工程任务提供一条有明确主张、得到良好支持并且可以选择的路线，使构建某样东西最容易的方式同时也是被推荐的方式。
aliases:
  - 铺好的路
  - 铺设好的道路
  - Paved road
  - Paved path
tags:
  - platform-engineering
  - developer-experience
  - standardization
  - self-service
related:
  - 平台团队
  - 服务模板
  - 微服务底座
  - 约定优于配置
  - 金锤子
  - 赋能团队
  - 部署流水线
  - 内部开源
---
# 黄金路径

## 概要

黄金路径是完成一项常见工程任务的一种被推荐的、得到支持的、端到端的方式，例如创建一个后端服务、一个网站或一条数据流水线。它把一个起始模板、预先接好的工具、文档以及一个为它提供支持的团队捆绑在一起。团队在有充分理由的时候可以离开这条路径，但留在路径上要容易得多，以至于大多数团队都会选择留下。

## 别名

铺好的路（paved road，Netflix 的术语）；铺设好的道路（paved path）。Spotify 的工程博客在 2020 年让“黄金路径”（Golden Path）这个说法流行起来，把它描述为构建某样东西的“有明确主张并且得到支持的”路径。

## 意图

通过让一条人们走得很熟的路线变得廉价而可靠，同时又不禁止其他选择，来降低开始和运行软件的成本，使标准化来自便利而不是命令。

## 问题

一家在线旅游公司在四年里从 30 位工程师增长到了 400 位。每一个团队都作出了合理的局部选择。如今有五个 Web 框架、三种部署方式、四个日志库、两套指标系统，以及十几份手工编写的 CI 配置。一位新工程师需要三个星期才能发布第一项修改，因为每一个代码仓库的设置方式都不一样，而设置方面的知识存在于人们的头脑中。工程师们把这称为“四处打听直到有人知道”式开发。

安全团队要求每一个团队为一个有漏洞的依赖打补丁；这花了两个月，因为每一种技术栈打补丁的方式都不一样。可观测性团队无法构建共享的仪表盘，因为各个服务以互不兼容的方式发出指标。当一个团队重组时，它的服务就变成了孤儿，其他人都不知道如何运维它们。

领导层的第一直觉是下达命令：一个框架，一个部署工具，没有例外。这会以另一种方式失败。被强制规定的技术栈不适合数据团队或移动团队，负责审批例外的委员会变成了一个瓶颈，而团队们会悄悄地绕开它。公司需要的是一种让常见的选择成为容易的选择、同时又为它不适合的情况留出余地的方式。

## 背景与制约因素

- **自主是有价值的。** 自己选择工具的团队行动迅速，并对自己的结果负责。
- **碎片化是昂贵的。** 每多一种技术栈，安全补丁、升级、入职和运维的成本就会成倍增加。
- **大多数需求是共同的。** 大多数新服务需要同样的东西：构建、部署流水线、日志、指标、健康检查和密钥。
- **命令会滋生变通做法。** 一条背后没有更好路径的规则，会被人们勉强地遵守，并被悄悄地规避。
- **有些需求是特殊的。** 机器学习、实时系统和实验确实需要不同的工具。
- **一条路径必须得到维护。** 除非有人拥有它们，否则模板会腐烂，版本会老化，文档会偏离。

## 解决方案

挑选出你的组织所构建的最常见的几类软件，并为每一类定义一条得到支持的路径，从“我需要一个新的”一直到“它正在生产环境中运行，并且有人在值班”。让这条路径快速、有文档记录并且有人负责，并让它成为默认选项，但不要让它成为强制性的。在较大的组织中，黄金路径通常是一个[内部开发者平台](https://en.wikipedia.org/wiki/Internal_developer_platform)中最显眼的部分。

一条黄金路径通常包括：

- **一个模板或脚手架工具**，它创建一个带有可以工作的骨架的新代码仓库：构建文件、测试、Dockerfile、CI 流水线、日志和指标库、健康端点以及所有权元数据。这就是[服务模板](../服务模板/)模式，常常建立在一个[微服务底座](../微服务底座/)库之上。
- **一份分步骤的教程**，引导一位工程师走完这条路径，并解释其中的选择。
- **预先接好的基础设施**：从第一天起就可以工作的[部署流水线](../部署流水线/)、环境、仪表盘和警报。
- **一项支持承诺**：一个指定的团队，负责维护这条路径、回答问题并发布升级。
- **可见的约定**：[约定优于配置](../约定优于配置/)，使路径上的服务看起来彼此相似，而工具可以依赖这一点。

参与者有：

- **平台团队或赋能团队**：拥有这条路径、它的模板及其升级。通常是一个[平台团队](../平台团队/)，有时会有一个[赋能团队](../赋能团队/)协助推广采用。
- **流对齐团队**：这条路径的用户。他们选择采用它，并就它提供反馈。
- **模板和工具**：脚手架工具、库以及流水线定义。
- **开发者门户或目录**：路径被发现的地方，也是服务记录其拥有者和元数据的地方，例如 Backstage。
- **偏离路径的团队**：有意偏离的团队。他们要承担自己选择所带来的额外成本，而他们的需求会为这条路径的下一个版本提供参考。

让一条路径成为黄金路径、而不是一个被强制规定的标准的，是它所提供的那笔交易：如果你留在路径上，平台团队会承担升级、安全补丁和支持。如果你离开它，你可以这样做，但你要自己承担这些。同样的交易也让这条路径保持诚实。如果许多团队离开了它，那就是一个信号，表明这条路径没有为他们服务好。

黄金路径不是[金锤子](../金锤子/)。金锤子反模式把一个熟悉的工具应用于每一个问题，无论它是否合适。一条黄金路径覆盖的是一个被定义好的、常见的情况，清楚地说明它不适用于什么，并让出口保持敞开。

## 结构

```mermaid
flowchart LR
    Need[Team needs a new backend service] --> Portal[Developer portal: choose a golden path]
    Portal --> Scaffold[Scaffolder creates repo from template]
    Scaffold --> Repo[Repo with build, tests, CI, observability, ownership]
    Repo --> Pipeline[Pre-wired deployment pipeline]
    Pipeline --> Prod[Running in production with dashboards and alerts]
    Platform[Platform team] -->|maintains and upgrades| Scaffold
    Platform -->|publishes| Portal
    Prod -->|conformance and feedback| Platform
    Need -.->|deliberate exception| OffPath[Off-path stack, team owns the cost]
    OffPath -.->|requirements| Platform
```

一个需要新服务的团队在开发者门户中找到相关的路径，并运行脚手架工具。它得到一个已经可以构建、测试、部署并发出标准遥测数据的代码仓库。平台团队维护模板并推送升级；一项一致性检查会报告哪些服务已经偏离了路径。离开路径的团队是有意这样做的，而他们的理由会反馈到这条路径的下一个版本中。

## 示例

一条黄金路径的核心产物是模板，再加上一种随着时间推移让服务保持接近它的方式。这个 TypeScript 示例定义了一个小的模板目录、一个根据模板渲染出新服务的脚手架工具，以及一项把现有服务与当前路径进行比较的一致性检查。

```typescript
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export interface GoldenPath {
  id: string;
  version: string;
  description: string;
  notFor: string[];             // be explicit about what the path does not cover
  owners: string;               // team that supports the path
  files: Record<string, string>; // path -> template with {{placeholders}}
  conformance: ConformanceRule[];
}

export interface ConformanceRule {
  id: string;
  description: string;
  check: (repoDir: string) => Promise<boolean>;
}

export interface ServiceParams {
  name: string;
  owner: string;
  tier: "critical" | "standard";
}

const fileExists = (p: string) => access(p).then(() => true, () => false);

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Template placeholder {{${key}}} has no value`);
    return value;
  });
}

export async function scaffold(path: GoldenPath, params: ServiceParams, targetDir: string): Promise<string[]> {
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(params.name)) {
    throw new Error(`Service name "${params.name}" must be lowercase kebab-case`);
  }
  const values = { ...params, pathId: path.id, pathVersion: path.version };
  const written: string[] = [];
  for (const [relative, template] of Object.entries(path.files)) {
    const out = join(targetDir, relative);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, render(template, values));
    written.push(relative);
  }
  return written;
}

export async function conformance(path: GoldenPath, repoDir: string) {
  const results = await Promise.all(
    path.conformance.map(async (rule) => ({ rule: rule.id, description: rule.description, passed: await rule.check(repoDir) })),
  );
  const manifest = await readFile(join(repoDir, "catalog-info.yaml"), "utf8").catch(() => "");
  const onVersion = manifest.match(/golden-path-version: "?([\d.]+)"?/)?.[1];
  return { results, onVersion: onVersion ?? "off-path", latest: path.version };
}
```

平台团队一次性地定义好后端服务路径。这里对模板文件进行了缩写；一条真实的路径会带有完整的构建、测试设置和流水线定义。

```typescript
const backendService: GoldenPath = {
  id: "backend-service-ts",
  version: "3.2.0",
  description: "HTTP service on Node.js with standard logging, metrics, health checks, and CI/CD",
  notFor: ["batch jobs (use data-pipeline)", "latency-critical streaming (talk to the platform team)"],
  owners: "team-developer-platform",
  files: {
    "catalog-info.yaml": [
      "apiVersion: backstage.io/v1alpha1",
      "kind: Component",
      "metadata:",
      "  name: {{name}}",
      "  annotations:",
      "    golden-path-id: {{pathId}}",
      '    golden-path-version: "{{pathVersion}}"',
      "spec:",
      "  type: service",
      "  lifecycle: production",
      "  owner: {{owner}}",
      "",
    ].join("\n"),
    "src/server.ts": [
      'import { createService } from "@travelco/service-chassis";',
      'const service = createService({ name: "{{name}}", tier: "{{tier}}" });',
      'service.get("/health/ready", () => ({ status: "ok" }));',
      "await service.listen();",
      "",
    ].join("\n"),
    ".ci/pipeline.yaml": "uses: travelco/pipelines/node-service@v3\nwith:\n  service: {{name}}\n  tier: {{tier}}\n",
  },
  conformance: [
    { id: "ownership", description: "Has catalog-info.yaml with an owner",
      check: async (dir) => (await readFile(join(dir, "catalog-info.yaml"), "utf8").catch(() => "")).includes("owner:") },
    { id: "shared-pipeline", description: "Uses the shared pipeline v3",
      check: async (dir) => (await readFile(join(dir, ".ci/pipeline.yaml"), "utf8").catch(() => "")).includes("node-service@v3") },
    { id: "chassis", description: "Depends on the service chassis",
      check: async (dir) => (await readFile(join(dir, "package.json"), "utf8").catch(() => "")).includes("@travelco/service-chassis") },
    { id: "health", description: "Exposes a readiness endpoint",
      check: async (dir) => (await fileExists(join(dir, "src/server.ts"))) &&
        (await readFile(join(dir, "src/server.ts"), "utf8")).includes("/health/ready") },
  ],
};
```

一个产品团队用一条命令就能创建一个新服务，而平台团队每晚会针对所有代码仓库运行一致性检查：

```typescript
const created = await scaffold(backendService, { name: "fare-alerts", owner: "team-pricing", tier: "standard" }, "./fare-alerts");
console.log(`Created ${created.length} files. Next: open the Golden Path tutorial, step 2.`);

const report = await conformance(backendService, "./legacy-bookings");
console.log(report);
// {
//   results: [
//     { rule: "ownership", description: "Has catalog-info.yaml with an owner", passed: true },
//     { rule: "shared-pipeline", description: "Uses the shared pipeline v3", passed: false },
//     { rule: "chassis", description: "Depends on the service chassis", passed: true },
//     { rule: "health", description: "Exposes a readiness endpoint", passed: true },
//   ],
//   onVersion: "2.4.0",
//   latest: "3.2.0",
// }
```

输出是信息，而不是强制执行。遗留的预订服务处在这条路径的一个较旧的版本上，还没有迁移到 v3 流水线；平台团队可以开一个拉取请求来升级它，或者问一问它为什么还没有迁移。还要注意 `notFor` 列表：一条清楚地说明自己止步于何处的黄金路径，要比一条声称适合一切的路径值得信赖得多。

## 何时使用

- 许多团队反复构建同一类东西（HTTP 服务、Web 前端、数据流水线）。
- 碎片化正在明显地让你付出代价：入职缓慢、安全补丁缓慢、运维不一致。
- 你有（或者能够出资组建）一个团队来拥有这条路径并让它保持最新。
- 你希望在没有一个负责技术选择的中央审批委员会的情况下实现一致性。
- 新工程师需要好几个星期才能发布他们的第一项修改，因为每一个代码仓库的设置方式都不一样。

## 何时不使用

- 组织足够小，一个共享的维基页面和几次对话就能让每个人保持一致。在碎片化造成痛苦之前，一个完整的黄金路径项目只是额外的开销。
- 没有人会维护它。一个无人维护的模板比没有模板更糟糕，因为它会把过时的版本和模式传播到每一个新服务中。
- 工作确实是多样化的，在各个团队之间没有共同的形态（一个研究实验室，一组互不相关的被收购企业）。
- 你打算让这条路径成为强制性的。那么你是在设计一个标准，你应当对此坦诚，包括设置一个例外流程。
- 这条“路径”编码的是一个团队的偏好，而不是其用户的需求。先与用户交谈。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速起步：在几分钟而不是几个星期之内就有一个可以投入生产的服务 | 需要一个有资金支持的团队来构建和维护这条路径 |
| 一致性让安全补丁、升级和运维变得更便宜 | 模板只被复制一次；除非推送升级，否则服务会发生偏离 |
| 保留了自主；团队可以离开这条路径 | 偏离路径的服务仍然存在，并且仍然需要照料 |
| 入职以及在团队之间流动变得更容易 | 一条落后于团队需求的路径会把他们赶走 |
| 默认就编码了良好的实践（可观测性、安全、所有权） | 存在这条路径变成一个变相的命令或一把金锤子的风险 |

核心矛盾在于标准化与自主之间。标准化太少，组织就会在各处付出碎片化的成本。标准化太多并通过规则来强制执行，它就会在变通做法、怨恨和不适配上付出代价。黄金路径通过激励来解决这个矛盾：它让标准的选择明显地更便宜，然后把采用情况当作这条路径是否好用的一个信号来度量。如果团队正在离开这条路径，正确的反应是改进这条路径，而不是禁止离开。

## 实现要点

- **把这条路径当作一个产品。** 访谈用户，度量首次部署所需的时间，并发布一份路线图。拥有它的[平台团队](../平台团队/)应当像一个产品团队那样行事。
- **从一条路径开始。** 挑选最常见的那一类软件，在添加更多路径之前先把它的路径做得出色。
- **解决偏离问题。** 脚手架是一次性的复制。以自动化的拉取请求的方式推送升级，把共享的逻辑保存在带版本的库中，例如一个[微服务底座](../微服务底座/)，并运行一致性检查。
- **明确边界。** 列出每一条路径不涵盖的内容，以及在那些情况下应当去找谁。
- **让离开成为有意为之的，而不是受到惩罚的。** 在目录中写一条简短的说明，解释一个服务为什么偏离了路径，就足够了。收集这些理由。
- **接受贡献。** 把模板作为一个[内部开源](../内部开源/)项目来运作，使需要一项小修改的团队可以提出它，而不是创建分叉。
- **度量结果。** 从“新的代码仓库”到“第一次生产部署”所需的时间、处在最新版本上的服务所占的比例以及调查结果，会告诉你这条路径是否奏效。

## 已知应用

- Spotify 在 2020 年描述了它的黄金路径，其中有针对后端、Web、数据和机器学习工作的教程，并开源了它的开发者门户 Backstage，其软件模板（Software Templates）功能实现了脚手架。
- Netflix 的工程师长期以来一直使用“铺好的路”这个术语，来指称他们的中央团队所提供的、得到良好支持的工具和实践，而团队可以自由地离开铺好的路。
- Backstage 现在是云原生计算基金会（CNCF）的一个项目，被许多组织用作其黄金路径的门户和目录。
- CNCF 的平台白皮书把黄金路径和模板描述为一个内部平台的典型能力。

## 相关模式

- [平台团队](../平台团队/)：通常构建和维护黄金路径的团队类型。
- [服务模板](../服务模板/)：一条黄金路径所生成的起始代码仓库；这条路径在它周围添加了教程、支持和升级。
- [微服务底座](../微服务底座/)：一个共享的库，让横切关注点在脚手架生成之后仍然可以升级。
- [约定优于配置](../约定优于配置/)：让路径上的服务看起来彼此相似的原则。
- [金锤子](../金锤子/)：一条黄金路径必须通过保持可选并限定范围来避免的反模式。
- [赋能团队](../赋能团队/)：帮助流对齐团队采用这条路径并学习它的实践。
- [部署流水线](../部署流水线/)：大多数黄金路径都会预先接好的一个核心组件。
- [内部开源](../内部开源/)：让用户可以为这条路径的模板贡献改进。

## 参考文献与延伸阅读

- Gary Niemen，“How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem”，Spotify Engineering，2020 年。<https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage 文档，“Software Templates”。<https://backstage.io/docs/features/software-templates/>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- CNCF TAG App Delivery，“CNCF Platforms White Paper”。<https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Evan Bottcher，“What I Talk About When I Talk About Platforms”，martinfowler.com，2018 年。<https://martinfowler.com/articles/talk-about-platforms.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。涵盖了服务模板和微服务底座模式。
- Wikipedia，“Platform engineering”。<https://en.wikipedia.org/wiki/Platform_engineering>
