---
title: 复用发布等价原则
slug: 复用发布等价原则
category: principles
kind: principle
summary: 你为复用而共享的东西必须作为一个单元被打包、标注版本和发布，使依赖于它的人可以选择何时接受变更。
aliases:
  - REP
  - 复用发布等价原则
  - Release Reuse Equivalency Principle
tags:
  - package-design
  - component-design
  - versioning
  - reuse
related:
  - 共同闭包原则
  - 共同复用原则
  - 语义化版本
  - 依赖地狱
  - 复制粘贴编程
  - 无环依赖原则
  - 模块模式
---
# 复用发布等价原则

## 概要

复用/发布等价原则（REP，Reuse-Release Equivalence Principle）说的是，你所复用的单元和你所发布的单元是同一个东西。如果你希望其他团队依赖于你的代码，你就必须给他们一个带有名字、版本号、发布说明和兼容性承诺的东西。以任何其他方式共享的代码（被复制的、未标注版本地内置的，或者从别人主分支的最新提交中拉取的），并不是真正被复用了；它是被借用了，而且它会在没有任何警告的情况下出问题。

## 表述

Robert C. Martin 这样表述它：“复用的粒度就是发布的粒度。”

由此得出两个推论。第一，一个可复用的组件必须通过一个发布流程进行追踪，并被赋予发布编号，使它的用户可以决定使用哪个版本以及何时升级。第二，被组合进一个组件的类和模块，作为一个可发布的整体应当是讲得通的：一位用户应当能够阅读发布说明，并理解一个连贯的东西发生了什么变化，而不是一个由不相关的工具拼凑而成的大杂烩发生了什么变化。

## 起源

Martin 在 1996 年发表于 *C++ Report* 的专栏文章“Granularity”中引入了 REP，作为三条包[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))原则中的第一条。另外两条是[共同闭包原则](../共同闭包原则/)和[共同复用原则](../共同复用原则/)。Martin 早期的著作把它称为 Release Reuse Equivalency Principle；*Clean Architecture* 使用的名字是 Reuse/Release Equivalence Principle。这篇专栏文章后来在 *Agile Software Development: Principles, Patterns, and Practices*（2002 年）中得到了扩展，并在 *Clean Architecture*（2017 年）中针对组件进行了重新表述。

在 Martin 最初写下它的时候，C++ 团队中的复用常常意味着把源文件从一个项目复制到另一个项目。让标注版本的发布变得廉价的包管理器（Maven、npm、NuGet、Cargo 等等）是后来才出现的，它们把 REP 从一条建议变成了默认的工作流程。这条原则仍然重要，因为工具让发布变得容易，却并没有让它变得有纪律。

## 解释

设想一个平台团队编写了一个定价库，并告诉结账团队和开票团队“直接从共享文件夹中导入它”。平台团队的每一次提交都会立即落到两个消费者身上。某个星期二，平台团队重命名了一个字段，并修复了一条舍入规则。结账在生产环境中出了问题，因为那里没有人知道这个改动要来；开票则悄悄地开始产生不同的总额。两个消费者都无法说“还不行”，因为根本不存在“还”：只有这个文件夹的当前状态。

REP 排除的正是这种情况。复用意味着你依赖于别人的代码，而无需阅读或拥有它。这只有在以下条件下才行得通：

- **变更以离散的、可识别的发布形式到达。** 你可以说“我们在用 3.4.1”，并确切地知道那是什么代码。
- **你选择何时升级。** 一次新的发布不会到达你这里，除非你主动要求它，所以你可以安排这项工作并对它进行测试。
- **发布传达了意图。** 一种诸如[语义化版本](../语义化版本/)的版本方案和一份变更日志，会告诉你一次升级是安全的，还是需要做些工作。
- **作者会在一段时间内支持较旧的发布。** 至少，作者会告诉你一个主版本会在多长时间内得到修复。

这条原则的后半部分关乎内聚。如果一个组件把货币格式化、一个重试辅助函数和税务引擎捆绑在一起，那么每一次发布都会混杂多种关注点。一个只想要重试辅助函数的团队，每当税务规则改变时都会得到一个新版本，并且不得不阅读一份满是它毫不关心的东西的变更日志。REP 的内聚检验是：一位用户会把这个组件的发布理解为对一个东西的变更吗？如果不会，就拆分它。

REP 是三条内聚原则中最宽松的一条。它倾向于更大的组件，因为每一次发布都有固定的开销（标注版本、发布、编写文档），而更少、更大的组件意味着需要管理的发布更少。共同闭包原则也倾向于把一起变化的东西组合在一起。共同复用原则则朝着另一个方向拉扯，倾向于小的组件，使用户不必依赖于他们不需要的东西。Martin 在 *Clean Architecture* 中把这三者画成了一个张力三角形：偏重 REP 和 CCP，你会得到对维护者来说很方便、却会给用户带来不必要发布的组件；偏重 CRP 和 REP，你会得到复用起来很愉快、修改起来却很昂贵的组件。

## 示例

一家商店有一个包含若干工作区包的单体仓库。`@shop/pricing` 被结账服务和开票服务所消费，它们住在其他的仓库中。团队采纳 REP 的方式是：把 `@shop/pricing` 带着语义化版本发布到一个内部注册中心，并在持续集成中增加一道发布关卡，拒绝发布一个公开表面发生了变化、却没有相应地提升版本号的包。

```typescript
// tools/release-gate.ts
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

interface PackageManifest {
  name: string;
  version: string;
  private?: boolean;
}

type Bump = "none" | "patch" | "minor" | "major";

function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported version "${version}"`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function bumpBetween(previous: string, current: string): Bump {
  const [pMaj, pMin, pPat] = parseVersion(previous);
  const [cMaj, cMin, cPat] = parseVersion(current);
  if (cMaj > pMaj) return "major";
  if (cMaj === pMaj && cMin > pMin) return "minor";
  if (cMaj === pMaj && cMin === pMin && cPat > pPat) return "patch";
  return "none";
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export async function checkPackage(dir: string): Promise<string[]> {
  const manifest = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8")) as PackageManifest;
  if (manifest.private) return [];

  const tagPrefix = `${manifest.name}@`;
  const lastTag = git("tag", "--list", `${tagPrefix}*`, "--sort=-v:refname").split("\n")[0];
  if (!lastTag) return []; // first release

  const changedFiles = git("diff", "--name-only", lastTag, "HEAD", "--", dir).split("\n").filter(Boolean);
  if (changedFiles.length === 0) return [];

  const problems: string[] = [];
  const bump = bumpBetween(lastTag.slice(tagPrefix.length), manifest.version);
  if (bump === "none") {
    problems.push(`${manifest.name}: ${changedFiles.length} files changed since ${lastTag} but version is still ${manifest.version}`);
  }

  const publicApiChanged = changedFiles.some((f) => f.endsWith("src/index.ts") || f.endsWith("api-report.md"));
  if (publicApiChanged && bump === "patch") {
    problems.push(`${manifest.name}: public API changed, so a patch release is not enough`);
  }

  const changelog = await readFile(path.join(dir, "CHANGELOG.md"), "utf8").catch(() => "");
  if (!changelog.includes(`## ${manifest.version}`)) {
    problems.push(`${manifest.name}: CHANGELOG.md has no entry for ${manifest.version}`);
  }
  return problems;
}

const packages = process.argv.slice(2);
const problems = (await Promise.all(packages.map(checkPackage))).flat();
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
```

然后，消费者依赖于一个已发布的版本，而不是一个路径：

```typescript
// checkout-service/src/totals.ts
// package.json: "@shop/pricing": "^3.4.0"
import { priceCart, type CartLine, type PricedCart } from "@shop/pricing";

export function totalsForCheckout(lines: CartLine[], region: string): PricedCart {
  const priced = priceCart(lines, { region, roundingMode: "half-even" });
  if (priced.total.amountMinor < 0) throw new Error("Negative total after discounts");
  return priced;
}
```

当平台团队发布了带有重命名字段的 4.0.0 时，结账继续在 3.4.x 上运行，直到它自己的团队安排升级、阅读变更日志并作出调整。开票也按照自己的时间表做同样的事情。平台团队则承诺在六个月内把修复反向移植到 3.x，所以两个消费者都不会被迫仓促升级。

注意这道发布关卡没有检查什么：它不会决定一个改动是否具有破坏性。那仍然需要人的判断，并由提取公开 API 的工具（例如面向 TypeScript 的 API Extractor）加以辅助。REP 要求有一个发布流程；它并不能把关于一次发布意味着什么的良好判断自动化。

## 何时使用

- 代码被另一个团队、另一个仓库或另一个组织所消费，而这些消费者按照他们自己的时间表进行部署。
- 你把一个库、SDK 或客户端包发布到一个注册中心，无论是内部的还是公开的。
- 好几个服务共享一个“公共”包，而升级总是出乎意料地破坏某个人的东西。
- 你在决定一组模块应当属于一个包还是好几个包，并想检查每一个包的发布读起来是否像一个连贯的故事。
- 你在用真正的复用取代项目之间的复制粘贴式共享。

## 何时不使用

- 在一个由一个团队维护的可部署应用程序内部，在那里所有模块都一起变化、一起发布。为内部文件夹单独标注版本只会增加仪式，却没有任何消费者从中受益。
- 在一个有意从一次提交构建并部署所有东西（“live at head”）的单体仓库中，在那里消费者会在同一个改动中被原子性地更新。单体仓库仍然需要纪律，但那种纪律是原子性的重构，而不是按包进行的发布。
- 对于一次性的原型和探索性尝试，在那里没有需要保护的复用。
- 当“复用”的只是一个十行的辅助函数时。复制一个微小而稳定的函数，有时比增加一个依赖更廉价（参见下面的权衡）。

## 应用该原则

1. **决定谁是消费者。** REP 的重要性与它们的独立程度成正比。另一个仓库中的另一个团队需要标注版本的发布；同一个可部署单元中的一个兄弟文件夹则不需要。
2. **选择一种版本方案并坚持下去。** 语义化版本是常见的选择。记录什么算作破坏性变更，包括行为，而不仅仅是类型。
3. **把发布自动化，而不是把判断自动化。** 诸如 Changesets、semantic-release 或 Lerna 之类的工具可以提升版本号、编写变更日志并进行发布。一个改动是否具有破坏性，仍然由人来决定。
4. **让每一个组件的发布保持连贯。** 如果一份变更日志经常列出不相关的改动，就沿着[共同闭包原则](../共同闭包原则/)所建议的线来拆分这个组件。
5. **发布一份支持策略。** 说明旧的主版本会在多长时间内得到修复，并在移除之前先标记弃用。
6. **让公开的 API 显式化。** 只从包的入口导出你打算支持的东西。其他任何东西都是可以在一次补丁中改变的实现细节。

## 误用与局限

最常见的误读是“每一个模块都应当是它自己的一个标注版本的包”。这会产生几十个微小的包，每一个都有它自己的发布开销，以及一张粒度如此之细的依赖图，以至于升级变成了[依赖地狱](../依赖地狱/)：菱形依赖、版本冲突，以及为了一个特性而在许多包之间协调发布。

相反的失败是一个收集了所有共享东西的单一“common”或“utils”包。它在狭义上满足了 REP（它标注了版本），在精神上却违背了它（它的发布并不是关于一个东西的）。它还违反了共同复用原则，因为每一个消费者都依赖于它的全部。

REP 也没有说复用究竟是不是一个好主意。一个依赖是一段长期的关系。对于小而稳定的逻辑片段，重复可能比耦合更廉价，这就是[不要重复自己](../不要重复自己/)原则必须与之共存的矛盾。REP 告诉你一旦你决定了要复用，该如何负责任地复用；它并没有告诉你要去复用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者控制何时接受变更 | 发布开销：版本、变更日志、发布、支持周期 |
| 变更可以通过版本识别和回退 | 消费者可能会长期落后，旧版本不断累积 |
| 发布说明让一次升级的影响变得可见 | 维护者必须同时支持好几个版本 |
| 鼓励连贯的组件边界 | 倾向于更大的组件，这可能与共同复用原则相冲突 |
| 让跨越组织边界的复用成为可能 | 太多细粒度的包会导致依赖地狱 |

核心矛盾在于作者修改的自由与消费者保持不动的自由之间。发布给了消费者稳定性，而作者所做的每一次发布，都是作者为提供这种稳定性而付出的代价。正确的粒度在于：一个组件的发布足够频繁，能够交付价值；又足够连贯，使每一次发布都值得消费者关注。

## 相关模式

- [共同闭包原则](../共同闭包原则/)：把一起变化的代码组合在一起，这让每一次发布都保持聚焦。
- [共同复用原则](../共同复用原则/)：平衡力量，让组件保持足够小，使消费者不必被迫接受他们不需要的发布。
- [语义化版本](../语义化版本/)：让发布传达兼容性的最常见方式。
- [依赖地狱](../依赖地狱/)：当标注版本的组件不加节制地增多时会发生的事情。
- [复制粘贴式编程](../复制粘贴编程/)：REP 所取代的那种“复用”形式。
- [无环依赖原则](../无环依赖原则/)：只有当组件图中没有需要同步发布的环时，发布才行得通。
- [模块模式](../模块模式/)：构建组件所用的代码层面的单元。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 13 章“Component Cohesion”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，“Granularity”，*C++ Report*，1996 年 11-12 月。
- Tom Preston-Werner，“Semantic Versioning 2.0.0”。<https://semver.org/>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 21 章“Dependency Management”。讨论了标注版本的发布与“live at head”。
- npm 文档，“workspaces”。<https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- Wikipedia，“Package principles”。<https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia，“Software versioning”。<https://en.wikipedia.org/wiki/Software_versioning>
