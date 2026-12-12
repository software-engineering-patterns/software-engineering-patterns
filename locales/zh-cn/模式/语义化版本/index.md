---
title: 语义化版本
slug: 语义化版本
category: devops
kind: pattern
summary: 把每一次发布的兼容性承诺编码在一个 MAJOR.MINOR.PATCH 版本号中，使使用方可以安全地、自动地进行升级。
aliases:
  - SemVer
tags:
  - versioning
  - releases
  - dependencies
  - api-design
related:
  - api-版本控制
  - api-弃用
  - 依赖地狱
  - 扩展与收缩
  - 容错读取者
  - 消费者驱动契约
  - 复用发布等价原则
  - 单一代码仓库
---
# 语义化版本

## 概要

语义化版本给一个库或 API 的每一次发布一个由三部分组成的编号，MAJOR.MINOR.PATCH，并为每一部分赋予一个固定的含义：主版本号的递增会破坏兼容性，次版本号的递增会添加向后兼容的功能，而修订号的递增会在不改变接口的情况下修复缺陷。因为这个编号表达了一个承诺，所以使用方可以声明诸如“任何 2.x 中不低于 2.4.0 的版本”之类的范围，并让工具获取修复和功能，而不必担心出现意外的破坏性变化。

## 别名

SemVer。这个方案由 semver.org 上的 Semantic Versioning 2.0.0 规范定义。

## 意图

让一次发布对兼容性的影响变得机器可读，使生产方显式地传达破坏性的变化，而使用方可以让安全的升级自动化，同时拒绝不安全的升级。

## 问题

假设你的团队发布了 `@acme/inventory-client`，一个每一个订单、履约和报表服务都用来预留库存的 TypeScript 包。发布是按照日期编号的，或者按照当天感觉合适的方式编号：4.7，然后是 4.8，然后是因为市场团队要求而出现的 5.0，然后是悄悄地把 `reserve()` 重命名为 `reserveStock()` 的 5.0.1。

使用方无法从编号中看出哪些升级是安全的。有些团队锁定确切的版本，从不升级，所以他们错过了一个针对会导致超卖库存的舍入缺陷的关键修复。另一些团队浮动到“最新版本”，并在凌晨 2 点出问题，因为一个被重命名的函数在看起来像是一次次版本发布中交付了。第三个服务通过一个共享的报表库间接地依赖于这个客户端，而那个库锁定了一个不同的确切版本，现在包管理器要么安装两个副本，要么根本无法解析。这种纠缠就是[依赖地狱](https://en.wikipedia.org/wiki/Dependency_hell)，而你每添加一个包，它就会变得更糟。

根本的问题在于，版本号是大多数工具能看到的唯一信号，而在这里，它不携带任何关于兼容性的信息。

## 背景与制约因素

- **使用方希望不费力气就能得到修复。** 安全补丁和缺陷修复应当随着一次例行的更新到来，而不是一个迁移项目。
- **使用方对破坏的恐惧超过了对功能的渴望。** 如果任何一次升级都可能让他们出问题，他们就会完全停止升级。
- **生产方需要演进。** 一个为了避免破坏任何人而被永远冻结的库，会积累它永远无法修复的错误。
- **传递依赖会让约束成倍增加。** 包管理器必须找到一个满足图中每一个范围的版本；确切的锁定会让这几乎不可能。
- **人会误判兼容性。** 什么算作“破坏性”是很微妙的：从一个响应中移除一个可选字段、收紧一个类型或者改变一个默认值，都可能让某个人出问题。
- **工具只读取数字。** 范围解析、自动化更新机器人和锁文件都作用于版本字符串，所以含义必须存在于字符串之中。

## 解决方案

采用由语义化版本规范定义的[软件版本控制](https://en.wikipedia.org/wiki/Software_versioning)约定：

1. **声明一个公共 API。** 写下涵盖了什么：导出的函数和类型、HTTP 端点、配置键、CLI 标志、文件格式。版本号只针对这个界面作出说明。
2. **以 MAJOR.MINOR.PATCH 对发布进行编号。** 对于向后兼容的缺陷修复，递增 PATCH；对于向后兼容的新功能（包括弃用），递增 MINOR；对于任何不兼容的变化，递增 MAJOR。递增一个部分会把它右边的部分重置为零。
3. **永远不要修改一个已经发布的版本。** 一旦 2.4.1 被发布，它的内容就是固定的。用一次新的发布来修复错误。
4. **把 0.y.z 看作初始开发阶段。** 任何东西都可能在任何时候发生变化，而公共 API 不应当被认为是稳定的。版本 1.0.0 是你开始作出承诺的那一刻。
5. **使用预发布和构建后缀。** 一个诸如 `3.0.0-rc.1` 之类的预发布版本排在 `3.0.0` 之前，并表示不稳定。诸如 `+sha.5114f85` 之类的构建元数据是信息性的，在比较优先级时会被忽略。

参与者有：

- **生产方**：拥有这个包或 API、并决定每一次发布如何递增的团队。
- **公共 API 契约**：版本所描述的、有文档记载的界面。
- **版本号**：被编码的承诺。
- **使用方**：依赖于这个包并声明一个可接受范围的代码。
- **解析器**：选择满足每一个声明的范围的具体版本的包管理器或更新机器人。

## 结构

```mermaid
flowchart LR
    C[Change merged] --> K{Effect on public API?}
    K -- incompatible --> MA[Bump MAJOR<br/>reset MINOR and PATCH]
    K -- new, compatible --> MI[Bump MINOR<br/>reset PATCH]
    K -- fix only --> PA[Bump PATCH]
    K -- none --> NO[No release needed]
    MA --> PUB[Publish immutable version]
    MI --> PUB
    PA --> PUB
    PUB --> RES[Resolver matches consumer ranges]
    RES --> U1[Consumer on ^2.4.0 gets 2.x updates]
    RES --> U2[Consumer must opt in to 3.0.0]
```

每一个变化都按照它对声明的公共 API 的影响进行分类。分类决定了递增的方式，递增产生一个新的不可变版本，而解析器使用使用方声明的范围来决定那个版本是否会被自动获取。次版本和修订版本的发布会自行流向使用方；而一次主版本发布会等到每一个使用方选择迁移为止。

## 示例

下面的模块实现了一条发布流水线所需要的语义化版本的那些部分：使用官方语法进行解析、比较优先级（包括预发布规则）、按照 npm 的解释检查一个脱字符范围，以及从以 Conventional Commits 风格编写的提交中推导出下一个版本。

```typescript
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly build: readonly string[];
}

// Grammar from semver.org, without named groups.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parse(text: string): SemVer {
  const match = SEMVER_PATTERN.exec(text.trim());
  if (!match) throw new Error(`Not a semantic version: "${text}"`);
  const [, major, minor, patch, pre, build] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
    build: build ? build.split(".") : [],
  };
}

export function format(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join(".")}` : "";
  const build = v.build.length > 0 ? `+${v.build.join(".")}` : "";
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1; // numeric identifiers sort before alphanumeric ones
  if (typeof b === "number") return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Negative if a < b, zero if equal precedence, positive if a > b. Build metadata is ignored.
export function compare(a: SemVer, b: SemVer): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) return Math.sign(core);

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre || !bPre) return Number(bPre) - Number(aPre); // a release outranks its pre-releases

  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const result = compareIdentifiers(x, y);
    if (result !== 0) return Math.sign(result);
  }
  return 0;
}

// npm-style caret range: ^1.2.3 means >=1.2.3 <2.0.0, ^0.2.3 means >=0.2.3 <0.3.0.
export function satisfiesCaret(version: SemVer, base: SemVer): boolean {
  if (compare(version, base) < 0) return false;
  const sameCore =
    version.major === base.major && version.minor === base.minor && version.patch === base.patch;
  if (version.prerelease.length > 0 && !(base.prerelease.length > 0 && sameCore)) return false;
  if (base.major > 0) return version.major === base.major;
  if (base.minor > 0) return version.major === 0 && version.minor === base.minor;
  return version.major === 0 && version.minor === 0 && version.patch === base.patch;
}

export type ChangeKind = "breaking" | "feature" | "fix" | "internal";

export function classifyCommit(message: string): ChangeKind {
  const [header = "", ...body] = message.split("\n");
  const breakingFooter = body.some((line) => /^BREAKING[ -]CHANGE:/.test(line));
  if (/^\w+(\([^)]*\))?!:/.test(header) || breakingFooter) return "breaking";
  if (/^feat(\([^)]*\))?:/.test(header)) return "feature";
  if (/^fix(\([^)]*\))?:/.test(header)) return "fix";
  return "internal";
}

export function bump(current: SemVer, changes: readonly ChangeKind[]): SemVer {
  const fresh = { prerelease: [], build: [] };
  const { major, minor, patch } = current;
  if (changes.includes("breaking")) {
    // Before 1.0.0 nothing is promised; by convention breaking changes bump MINOR.
    return major === 0
      ? { ...fresh, major: 0, minor: minor + 1, patch: 0 }
      : { ...fresh, major: major + 1, minor: 0, patch: 0 };
  }
  if (changes.includes("feature")) return { ...fresh, major, minor: minor + 1, patch: 0 };
  if (changes.includes("fix")) return { ...fresh, major, minor, patch: patch + 1 };
  return current;
}
```

下面是库存客户端的发布作业如何使用它，以及一个使用方的范围如何作出反应：

```typescript
const current = parse("2.4.1");
const commits = [
  "fix(stock): round reserved quantities down instead of up",
  "feat(stock): add reserveBatch() for multi-line orders",
  "docs: explain warehouse codes",
];

const next = bump(current, commits.map(classifyCommit));
console.log(format(next)); // "2.5.0"

// The order service declared "@acme/inventory-client": "^2.4.0".
const declared = parse("2.4.0");
console.log(satisfiesCaret(next, declared));               // true: picked up automatically
console.log(satisfiesCaret(parse("3.0.0"), declared));     // false: needs a deliberate upgrade
console.log(satisfiesCaret(parse("2.6.0-rc.1"), declared)); // false: pre-releases are opt-in
console.log(compare(parse("3.0.0-rc.2"), parse("3.0.0-rc.10")) < 0); // true: numeric comparison
```

注意，`rc.2` 排在 `rc.10` 之前，因为数字标识符是按照数字进行比较的。普通的字符串排序会把这一点弄错，这也是在发布脚本中使用一个真正的实现、而不是字符串比较的原因之一。

## 何时使用

- 你发布了一个其他团队或公众通过一个包管理器依赖的库、SDK、插件 API 或 CLI。
- 使用方声明版本范围，并依赖于一个解析器来选择具体的版本。
- 你希望自动化的更新工具可以有把握地合并修订版本和次版本的升级。
- 你需要一条清晰的、可执行的规则，来规定何时需要一份迁移指南和一个弃用窗口。
- 一个依赖图中的好几个包必须在一个共享依赖的兼容版本上达成一致。

## 何时不使用

- 对于一个没有程序化使用方的终端用户应用或网站。没有人会针对你的营销网站解析一个范围；一个构建编号或者[日历版本](https://calver.org/)能传达更多的信息。
- 对于在一个[单一代码仓库](../单一代码仓库/)之内同步变化、从不被外部使用的包；在那里，提交哈希就是版本。
- 对于一个由你控制部署、而客户端无法选择版本的 Web API。使用带有显式的、长期存在的版本（例如 `/v2`）的[API 版本控制](../api-版本控制/)，而不是一个每周都在变化的三部分编号。
- 当你不愿意遵守承诺时。一个撒谎的 SemVer 编号比一个日期更糟糕，因为工具会信任它。
- 对于具有独立的读取方和写入方的数据格式或协议，在那里前向和后向兼容规则（[容错读取者](../容错读取者/)、模式演进规则）比一个单一的编号更重要。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 兼容性对人和工具都是可读的 | 决定什么是“破坏性的”需要判断和纪律 |
| 使用方通过范围自动地获得修复 | 每一个改变了行为的缺陷修复对某个人来说都是破坏性的（海勒姆定律） |
| 解析器可以对共享的依赖进行去重 | 主版本的递增可能会把一个生态系统分裂成互不兼容的孤岛 |
| 为迁移指南和弃用提供了一个清晰的触发条件 | 会助长大规模的、罕见的、采用起来很痛苦的主版本发布 |
| 被广泛理解；每一个主要的包管理器都支持它 | 对一次发布的质量、性能或安全性什么也没说 |

核心矛盾在于诚实与便利之间。海勒姆定律指出，只要有足够多的用户，你的系统的每一个可观察的行为都会被某个人所依赖，所以严格地解读的话，几乎每一个变化都会是主版本的变化。过于频繁地递增主版本号的生产方，会训练使用方忽略主版本的递增，或者永远锁定版本；递增得太少的生产方，则会在次版本发布中让人们出问题，并摧毁信任。切实可行的解决方式是狭窄而显式地定义公共 API，用自动化的 API 差异比较和[消费者驱动契约](../消费者驱动契约/)来测试它，并用[扩展与收缩](../扩展与收缩/)来演进它，使大部分变化都是增量的、属于次版本，而移除则被批量地放进经过充分宣布的主版本中。

## 实现要点

- **让递增自动化。** 从提交消息（Conventional Commits）或者每一个变化的说明（就像 Changesets 工具那样）中推导出下一个版本，而不是在发布时由一个人敲入一个数字。
- **在 CI 中对公共 API 进行差异比较。** 提取一个 TypeScript 包的导出类型界面的工具，可以在一次移除或签名变化没有伴随一次主版本递增时让构建失败。
- **在次版本中弃用，在主版本中移除。** 把旧的函数标记为已弃用，交付它的替代品，并且只在下一个主版本中移除它。参见[API 弃用](../api-弃用/)。
- **为主版本交付预发布版本。** 在一个单独的分发标签之下发布 `3.0.0-rc.1`，使早期采用者可以进行测试，而其他每个人都不会收到它。
- **保留一份变更日志。** 把条目分组到 Added、Changed、Deprecated、Removed、Fixed 和 Security 之下，使使用方可以看到一次递增包含了什么。
- **注意类型层面的变化。** 在 TypeScript 中，收窄一个参数类型、放宽一个返回类型，或者让一个可选属性变为必需，都是破坏性的，即使运行时的行为没有改变。
- **尽快离开 0.x。** 在生产系统依赖于你的同时，在 0.y.z 中停留好几年，不会给使用方任何保护。一旦真实的用户依赖于这个 API，就发布 1.0.0。
- **永远不要重新发布。** 如果 2.4.1 坏了，就发布 2.4.2。大多数注册表都禁止覆盖一个版本，而你应当把这看作一个特性。

## 已知应用

- npm、Yarn 和 pnpm 使用 `node-semver` 库，按照语义化版本来解释脱字符（`^`）和波浪号（`~`）范围。
- Cargo，Rust 的包管理器，按照 SemVer 规则把一个裸版本要求当作一个脱字符要求来对待。
- Go 模块要求使用语义化版本标签，而一个主版本为 2 或更高的模块必须在它的导入路径中包含主版本号（“语义化导入版本控制”）。
- PHP 的 Composer 和 Ruby 的 Bundler 使用 SemVer 风格的范围来解析依赖约束。
- Helm chart 为 chart 本身携带一个 SemVer 版本。

## 相关模式

- [API 版本控制](../api-版本控制/)：对一个网络 API 的契约进行版本控制；SemVer 对一个分发的产物进行版本控制。
- [API 弃用](../api-弃用/)：在执行移除的那次主版本发布之前宣布移除的过程。
- [依赖地狱](../依赖地狱/)：SemVer 范围帮助解析器摆脱的那种反模式。
- [扩展与收缩](../扩展与收缩/)：让大部分变化保持为增量的，使它们以次版本发布的形式交付。
- [容错读取者](../容错读取者/)：让使用方对增量的变化具有韧性，使次版本发布真正是安全的。
- [消费者驱动契约](../消费者驱动契约/)：验证一次发布不会破坏已知的使用方，用测试来为编号提供支撑。
- [复用发布等价原则](../复用发布等价原则/)：复用的单元就是发布的单元，也就是得到一个版本号的东西。
- [单一代码仓库](../单一代码仓库/)：一种替代方案，其中内部的使用方总是针对最新的代码进行构建，减少了对版本范围的需要。

## 参考文献与延伸阅读

- Tom Preston-Werner，“Semantic Versioning 2.0.0”。规范，包括官方的正则表达式。<https://semver.org/spec/v2.0.0.html>
- npm Docs，“About semantic versioning”。<https://docs.npmjs.com/about-semantic-versioning>
- npm，`node-semver`，npm 所使用的范围的参考实现。<https://github.com/npm/node-semver>
- Conventional Commits 1.0.0，一种映射到 SemVer 递增的提交消息约定。<https://www.conventionalcommits.org/en/v1.0.0/>
- Olivier Lacan，“Keep a Changelog”1.1.0。<https://keepachangelog.com/en/1.1.0/>
- Russ Cox，“Semantic Import Versioning”，research!rsc，2018 年。<https://research.swtch.com/vgo-import>
- Hyrum Wright，“Hyrum's Law”。<https://www.hyrumslaw.com/>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 21 章，“Dependency Management”。<https://abseil.io/resources/swe-book>
- Calendar Versioning，一种针对应用和基于时间的发布的替代方案。<https://calver.org/>
- Wikipedia，“Software versioning”。<https://en.wikipedia.org/wiki/Software_versioning>
