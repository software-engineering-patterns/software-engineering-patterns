---
title: 单一代码仓库
slug: 单一代码仓库
category: devops
kind: pattern
summary: 把许多项目、库和服务保存在一个受版本控制的仓库中，并使用共享的工具，使跨越它们的变化以原子的方式进入。
aliases:
  - 单体仓库
  - 单一仓库
  - Monolithic repository
  - Single repository
tags:
  - version-control
  - build-systems
  - code-organization
  - developer-productivity
related:
  - 基于主干的开发
  - 持续集成
  - 语义化版本
  - 无环依赖原则
  - 一次构建-多次部署
  - 部署流水线
  - 康威定律
  - 微服务架构
---
# 单一代码仓库

## 概要

单一代码仓库把许多不同的项目（应用、服务和共享库）存储在一个单一的[版本控制](https://en.wikipedia.org/wiki/Version_control)仓库中，具有一份历史、一套工具，而项目之间的依赖以源代码引用而不是已发布的版本来表达。一个同时触及一个库及其所有调用方的变化，可以作为一个原子单元进行审查、测试和提交。为了在规模扩大时保持快速，单一代码仓库需要一个理解项目图、并且只构建和测试一个变化所影响的东西的构建系统。

## 别名

单体仓库（monolithic repository）、单一仓库（single repository），或者“一个仓库”（one repo）。相反的安排，即每一个项目一个仓库，通常被称为多仓库（polyrepo 或 multi-repo）。

## 意图

通过把所有相关的代码放在一个地方，让它们在那里可见、一起进行版本控制、一起进行验证，使跨项目的变化变得廉价而安全，同时让构建和所有权的范围保持在每一个变化实际触及的那些项目之内。

## 问题

一家零售公司运营着一个结账 API、一个店面、一个夜间报表作业以及十几个共享库，每一个都在它自己的仓库中。`money` 库负责格式化和舍入货币金额，它有一个缺陷：它对半分税额的舍入方式与支付库不一致。

修复它花了一周时间。你修改 `money` 并发布 3.2.0。然后你在五个使用它的仓库中开立拉取请求来升级依赖。其中两个仍然停留在 2.x 上，因为去年的一次无关的破坏性变化，所以它们需要先进行一次迁移。报表作业的 CI 从来没有被设置为针对新的库版本运行集成测试，所以直到月度财务报告出错之前，没有人注意到它坏掉了。与此同时，店面通过一个传递依赖锁定了 3.1.4，所以生产环境现在同时运行着两种不同的舍入规则。

仓库之间的每一个边界都把一个简单的变化变成了一个协调问题：要发布的版本、要升级的范围、要触发的 CI 流水线，以及要追着跑的团队。大规模的重构，例如重命名一个被广泛使用的函数，在实践中变得不可能了，所以代码库积累了各种变通方法。

## 背景与制约因素

- **原子性的变化与独立的历史。** 你希望一起修改一个库及其调用方，但每一个团队也都希望按照自己的节奏前进。
- **可见性与隔离。** 看到所有的代码会鼓励复用，并让影响分析变得容易；它也让依赖于你不应当依赖的东西变得容易。
- **构建成本随着规模而增长。** 在每一次提交时都天真地构建和测试一切，在几百个项目的规模上就会变得难以为继。
- **所有权必须保持清晰。** 一个仓库仍然必须说明哪一个团队审查哪一个目录。
- **工具的假设。** 许多版本控制托管平台、IDE 和 CI 系统都假定一个仓库一个项目，并且在非常大的仓库上会变慢。
- **菱形依赖。** 使用单独的仓库时，两个库可能会要求第三个库的互不兼容的版本；使用一个仓库时，每样东西都只有一个版本。

## 解决方案

把项目放在一个仓库中，并用对当前最新代码的源代码依赖取代对已发布版本的依赖。然后添加让这一切行得通的基础设施：

- **单一版本策略。** 每一个内部库都恰好只存在于一个版本：你正在查看的那个提交中的版本。在可能的情况下，第三方依赖也为整个仓库锁定一次。
- **一个显式的项目图。** 每一个项目都声明它所依赖的项目。构建工具读取这个图，而它必须是一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)。
- **只构建受影响的部分。** 对于每一个变化，计算出文件发生了变化的项目，再加上所有传递地依赖于它们的东西，并且只构建和测试这些。按照内容哈希缓存构建输出，使未改变的项目永远不会被重新构建。
- **边界执行。** 诸如“应用不能导入其他应用”或“领域库不能导入数据访问库”之类的规则会在 CI 中被检查，使可见性不会变成一场混战。
- **目录所有权。** 一个代码所有者文件把路径映射到团队，并据此分配审查。
- **基于主干的工作流。** 合并到一条主线的短期分支，因为在一个单一代码仓库中，一个长期分支会同时与所有东西产生偏离。

参与者有**仓库**（一份历史）、**项目**（位于它们各自目录中的应用和库）、**项目图**、**构建系统**（它计算受影响的项目并缓存输出）、**所有权规则**，以及在每一次变化时运行受影响集合的 **CI**。

单一代码仓库是一个关于源代码存放在哪里的决定。它不是一个关于软件如何部署的决定。你可以把一百个独立部署的微服务保存在一个单一代码仓库中，也可以从许多个仓库构建出一个单一的可部署单体。

## 结构

```mermaid
flowchart TB
    subgraph repo[One repository, one history]
        subgraph apps[apps/]
            A1[checkout-api]
            A2[storefront]
            A3[reporting-job]
        end
        subgraph libs[libs/]
            L1[orders-domain]
            L2[payments-client]
            L3[money]
        end
    end
    A1 --> L1
    A1 --> L2
    A2 --> L1
    A3 --> L3
    L1 --> L3
    L2 --> L3
    CH[Changed files] --> BS[Build system:<br/>map files to projects,<br/>walk reverse edges]
    BS --> AF[Affected set: build, test, cache]
```

应用通过项目图而不是通过一个包注册表依赖于库。当一个提交修改了 `libs/payments-client` 下的文件时，构建系统会把这些文件映射到拥有它们的项目，在图中反向遍历以找到每一个依赖方（这里是 `checkout-api`），并且只运行那些构建和测试，对其他的一切重用缓存的结果。一个对 `money` 的变化会影响每一个项目，而这恰恰就是你在合并它之前想要的信号。

## 示例

CI 需要在每一个拉取请求上回答三个问题：这个变化影响了哪些项目，它们应当以什么顺序构建，以及这个变化是否破坏了任何边界规则？“已知应用”中提到的工具会为你做到这一点；下面的 TypeScript 展示了核心逻辑，使其行为一目了然。

```typescript
interface WorkspaceProject {
  readonly name: string;
  readonly root: string; // directory relative to the repository root
  readonly dependsOn: readonly string[];
  readonly tags: readonly string[]; // for example "type:app", "scope:payments"
}

interface BoundaryRule {
  readonly sourceTag: string;
  readonly allowedTargetTags: readonly string[];
}

interface AffectedResult {
  readonly projects: readonly string[];
  readonly runEverything: boolean;
}

export class ProjectGraph {
  private readonly byName = new Map<string, WorkspaceProject>();
  private readonly dependents = new Map<string, Set<string>>();

  constructor(projects: readonly WorkspaceProject[]) {
    for (const project of projects) this.byName.set(project.name, project);
    for (const project of projects) {
      for (const dep of project.dependsOn) {
        if (!this.byName.has(dep)) throw new Error(`${project.name} depends on unknown project ${dep}`);
        const set = this.dependents.get(dep) ?? new Set<string>();
        set.add(project.name);
        this.dependents.set(dep, set);
      }
    }
  }

  ownerOf(filePath: string): WorkspaceProject | undefined {
    let best: WorkspaceProject | undefined;
    for (const project of this.byName.values()) {
      const inside = filePath.startsWith(`${project.root}/`);
      if (inside && (!best || project.root.length > best.root.length)) best = project;
    }
    return best;
  }

  affectedBy(changedFiles: readonly string[]): AffectedResult {
    const queue: string[] = [];
    for (const file of changedFiles) {
      const owner = this.ownerOf(file);
      // A file outside every project (root config, lockfile) can affect anything.
      if (!owner) return { projects: this.topologicalOrder(), runEverything: true };
      queue.push(owner.name);
    }

    const affected = new Set<string>();
    while (queue.length > 0) {
      const name = queue.pop();
      if (name === undefined || affected.has(name)) continue;
      affected.add(name);
      for (const dependent of this.dependents.get(name) ?? []) queue.push(dependent);
    }
    return { projects: this.topologicalOrder().filter((n) => affected.has(n)), runEverything: false };
  }

  topologicalOrder(): string[] {
    const order: string[] = [];
    const state = new Map<string, "visiting" | "done">();
    const visit = (name: string, path: readonly string[]): void => {
      const current = state.get(name);
      if (current === "done") return;
      if (current === "visiting") throw new Error(`Dependency cycle: ${[...path, name].join(" -> ")}`);
      state.set(name, "visiting");
      for (const dep of this.byName.get(name)?.dependsOn ?? []) visit(dep, [...path, name]);
      state.set(name, "done");
      order.push(name); // dependencies first
    };
    for (const name of this.byName.keys()) visit(name, []);
    return order;
  }

  boundaryViolations(rules: readonly BoundaryRule[]): string[] {
    const violations: string[] = [];
    for (const project of this.byName.values()) {
      for (const rule of rules.filter((r) => project.tags.includes(r.sourceTag))) {
        for (const depName of project.dependsOn) {
          const dep = this.byName.get(depName);
          const allowed = dep?.tags.some((tag) => rule.allowedTargetTags.includes(tag)) ?? false;
          if (!allowed) violations.push(`${project.name} (${rule.sourceTag}) may not depend on ${depName}`);
        }
      }
    }
    return violations;
  }
}
```

下面是它在这个零售仓库的一个 CI 脚本中的样子：

```typescript
const graph = new ProjectGraph([
  { name: "money", root: "libs/money", dependsOn: [], tags: ["type:util"] },
  { name: "orders-domain", root: "libs/orders-domain", dependsOn: ["money"], tags: ["type:domain"] },
  { name: "payments-client", root: "libs/payments-client", dependsOn: ["money"], tags: ["type:data-access"] },
  { name: "checkout-api", root: "apps/checkout-api", dependsOn: ["orders-domain", "payments-client"], tags: ["type:app"] },
  { name: "storefront", root: "apps/storefront", dependsOn: ["orders-domain"], tags: ["type:app"] },
  { name: "reporting-job", root: "apps/reporting-job", dependsOn: ["money"], tags: ["type:app"] },
]);

const violations = graph.boundaryViolations([
  { sourceTag: "type:app", allowedTargetTags: ["type:domain", "type:data-access", "type:util"] },
  { sourceTag: "type:domain", allowedTargetTags: ["type:domain", "type:util"] },
  { sourceTag: "type:util", allowedTargetTags: ["type:util"] },
]);
if (violations.length > 0) throw new Error(`Boundary violations:\n${violations.join("\n")}`);

const changed = ["libs/payments-client/src/refunds.ts", "libs/payments-client/src/refunds.test.ts"];
const { projects } = graph.affectedBy(changed);
console.log(projects); // ["payments-client", "checkout-api"]

for (const project of projects) {
  await runTask(project, "build");
  await runTask(project, "test");
}

declare function runTask(project: string, task: "build" | "test"): Promise<void>;
```

一个退款变化会重新构建六个项目中的两个。一个对 `money` 的变化会重新构建全部六个，而一个对根锁文件的变化会设置 `runEverything`，因为一次共享依赖的升级可能会影响任何东西。真实的工具还在此之上增加了远程缓存，所以即使是受影响的项目，如果它的输入的哈希对应于某个人已经计算过的结果，也会跳过这项工作。

## 何时使用

- 好几个团队拥有经常一起变化的代码：共享的领域库、客户端 SDK 和它们所调用的服务、设计系统和使用它们的应用。
- 你希望大规模的重构和依赖升级在一个经过审查的变化中发生，而不是变成一场跨越许多个仓库的运动。
- 你深受内部库之间的版本偏差或者它们之间的菱形依赖冲突之苦。
- 你愿意在构建工具（受影响检测、缓存、边界检查）上进行投入，并随着仓库的增长持续投入。
- 你的组织更倾向于在 lint 检查、测试和 CI 方面采用共享的标准，而不是让每一个团队各行其是。

## 何时不使用

- 当项目之间没有任何共享、并且由互不相关的团队拥有时。一个仓库会增加工具成本，却得不到任何原子性的变化。
- 当访问控制要求某些团队或承包商不能读取某些代码时。大多数托管平台按仓库授予读取权限，而路径级别的限制是有限的。
- 当你发布具有它们自己的社区和发布节奏的开源组件时；外部贡献者期望的是一个聚焦的仓库。
- 当你无法为构建基础设施提供资金时。一个在每一次提交时都重新构建一切的单一代码仓库，比单独的仓库更慢。
- 当团队确实需要无法在一个构建系统之下共存的不同工具链或语言版本时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 跨越库及其调用方的原子性提交 | 需要一个感知图的构建系统才能保持快速 |
| 每一个内部库只有一个版本；没有版本偏差 | 每一个团队都会受到仓库范围的工具和依赖升级的影响 |
| 易于发现、代码搜索和影响分析 | 除非边界得到执行，否则可见性会招致不必要的耦合 |
| 大规模的重构是可行的，并且可以审查 | 细粒度的读取访问控制很难实现 |
| 开箱即用的共享 CI、lint 检查和约定 | 在非常大的规模上，Git 操作、克隆和 IDE 索引会变慢 |
| 消除了内部发布和范围升级 | 独立的发布节奏需要额外的工具（每个项目的标签和变更日志） |

核心矛盾在于耦合与协调之间。单独的仓库让耦合变得显式而昂贵，这保护了边界，却让协调变得缓慢。单一代码仓库让协调变得廉价，这也让意外的耦合变得廉价。当组织把共享的仓库与强有力的护栏搭配在一起时，单一代码仓库才能行得通：尊重[无环依赖原则](../无环依赖原则/)的、被强制执行的依赖规则，清晰的代码所有权，以及一个让反馈保持快速的构建系统。没有这些，你得到的是一个表现得像一个纠缠不清的程序的大仓库。

## 实现要点

- **从工作区开始。** npm、Yarn 和 pnpm 的工作区会把本地的包链接在一起。TypeScript 的项目引用让编译器可以按照依赖顺序增量地构建包。
- **当构建变慢时，添加一个感知图的工具。** Nx 和 Turborepo 为 JavaScript 工作区增加了受影响检测和缓存；Bazel、Buck2 和 Pants 为非常大的仓库提供了封闭的、与语言无关的构建。
- **谨慎对待根文件。** 锁文件、共享的编译器配置和 CI 定义会影响每一个项目。预期对它们的修改会触发完整的构建，并相应地审查它们。
- **让图保持无环。** 在出现环时让 CI 失败，就像示例中那样。一个环会让受影响检测变得毫无意义，并让构建顺序变得没有定义。
- **在需要时独立地发布。** 单独部署的项目仍然可以只构建一次，并在各个环境中推进；参见[一次构建-多次部署](../一次构建-多次部署/)。对外发布的包仍然可以通过诸如 Changesets 之类的工具使用[语义化版本](../语义化版本/)。
- **让所有权变得显式。** 一个 CODEOWNERS 文件会分配审查，并让应该去问谁变得显而易见。
- **注意仓库的大小。** 稀疏检出、部分克隆和文件系统监视器能让 Git 随着历史的增长保持可用。
- **与基于主干的开发一起使用。** 当一切都共享一份历史时，长期功能分支的代价尤其高昂；[基于主干的开发](../基于主干的开发/)和[持续集成](../持续集成/)是天然的搭档。

## 已知应用

- Google 把它绝大部分的源代码保存在一个单一的仓库 Piper 中，由 Potvin 和 Levenberg 在 2016 年进行了描述，并使用 Blaze 构建系统（以 Bazel 的名称开源）。
- Meta 使用 Buck2 和它的 Sapling 源代码控制系统构建了一个大型的单一代码仓库。
- Microsoft 把 Windows 代码库迁移到了一个单一的 Git 仓库中，并构建了 Virtual File System for Git（后来的 Scalar），以让这变得可行。
- 诸如 Babel、Jest 和 Angular 框架之类的开源项目把许多已发布的包保存在一个仓库中。
- Nx、Turborepo、Lerna、Rush、Bazel 和 Pants 都是专门为管理单一代码仓库而构建的工具。

## 相关模式

- [基于主干的开发](../基于主干的开发/)：让一份共享的历史保持健康的分支模型。
- [持续集成](../持续集成/)：针对每一个变化所影响的一切对它进行验证，而单一代码仓库让这变得可以计算。
- [语义化版本](../语义化版本/)：多仓库的替代方案，用于在单独发布的库之间传达兼容性。
- [无环依赖原则](../无环依赖原则/)：项目图必须遵守的规则。
- [一次构建-多次部署](../一次构建-多次部署/)：一个仓库中可以独立部署的项目如何仍然得到它们自己的产物。
- [部署流水线](../部署流水线/)：按项目运行，由受影响的集合触发。
- [康威定律](../康威定律/)：仓库的结构往往会映射沟通的结构，并且是双向的。
- [微服务架构](../微服务架构/)：与单一代码仓库的决定相互正交；服务可以存在于一个仓库中，也可以存在于许多个仓库中。

## 参考文献与延伸阅读

- Rachel Potvin 和 Josh Levenberg，“Why Google Stores Billions of Lines of Code in a Single Repository”，*Communications of the ACM* 59(7)，2016 年。<https://doi.org/10.1145/2854146>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，尤其是第 16 章，“Version Control and Branch Management”，以及第 18 章，“Build Systems and Build Philosophy”。<https://abseil.io/resources/swe-book>
- Ciera Jaspan 等，“Advantages and Disadvantages of a Monolithic Repository: A Case Study at Google”，ICSE Software Engineering in Practice，2018 年。
- Dan Luu，“Advantages of monorepos”，2015 年。<https://danluu.com/monorepo/>
- Paul Hammant，“Monorepos”，Trunk Based Development。<https://trunkbaseddevelopment.com/monorepos/>
- Bazel 文档。<https://bazel.build/>
- Nx 文档。<https://nx.dev/>
- npm Docs，“workspaces”。<https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- TypeScript Handbook，“Project References”。<https://www.typescriptlang.org/docs/handbook/project-references.html>
- Wikipedia，“Monorepo”。<https://en.wikipedia.org/wiki/Monorepo>
