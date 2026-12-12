---
title: 依赖地狱
slug: 依赖地狱
category: anti-patterns
kind: anti-pattern
summary: 一个项目的第三方依赖彼此要求的版本无法同时得到满足，于是升级、安装和构建变得缓慢、脆弱并且令人生畏。
aliases:
  - 依赖地狱
  - DLL 地狱
  - JAR 地狱
  - 菱形依赖问题
  - 版本冲突
  - DLL Hell
  - JAR Hell
  - Diamond dependency problem
  - Version conflict
tags:
  - dependency-management
  - versioning
  - build
  - supply-chain
  - maintainability
related:
  - 语义化版本
  - 循环依赖
  - 无环依赖原则
  - 稳定依赖原则
  - 防腐层
  - 供应商锁定
  - 非我发明
  - 抽象泄漏
---
# 依赖地狱

## 概要

依赖地狱是一个项目所达到的这样一种状态：它的第三方软件包，以及那些软件包所需要的软件包，彼此提出了无法全部满足的要求。库 A 需要一个共享组件的第 1 版，库 B 需要第 2 版，而只有一个能被加载；或者两者都被加载了，却悄无声息地互相矛盾。可见的结果是：一个害怕升级任何东西的团队，在一台笔记本电脑上能工作、在 CI（持续集成）中却失败的构建，以及好几个月都没有被应用的安全补丁，因为应用它们会破坏某个不相关的东西。

## 别名

这个名称来自整个行业，并以[依赖地狱](https://en.wikipedia.org/wiki/Dependency_hell)为题记录在 Wikipedia 上。特定平台上的形式有它们自己的名称：Windows 上的 [DLL 地狱](https://en.wikipedia.org/wiki/DLL_Hell)，在那里应用程序会覆盖系统目录中共享的动态链接库；Java 虚拟机上的 JAR 地狱，在那里一个类的两个版本最终出现在同一个类路径上；以及“菱形依赖”问题，在那里你的两个依赖以不兼容的版本共享第三个依赖。在 JavaScript 世界中，你还会听到“npm 地狱”或“node_modules 地狱”。

## 症状

- **升级是一件大事。** 提升一个库的版本需要一张工单、一个存活好几周的分支，以及一份必须同时变动的其他库的列表。
- **解析器找不到一个解。** 包管理器报告相互冲突的对等依赖要求，或者团队养成了一个长期的习惯，传递诸如 `--force` 或 `--legacy-peer-deps` 之类的标志来绕过错误。
- **依赖树中的重复副本。** 诸如 `npm ls` 之类的工具显示出同一个日期或十进制库的三个版本。打包产物不断增大，而由一个副本创建的对象在另一个副本的 `instanceof` 检查中失败。
- **“在我的机器上能工作。”** 构建依赖于安装时碰巧被解析出来的任何版本，所以两位拥有同一个提交的开发者会得到不同的依赖树。
- **带有“不要升级”之类注释的固定版本。** 没有人记得为什么，也没有人敢去弄清楚。
- **一直未修复的已知漏洞。** 修复在上游已经存在，但它只在一个与另一个依赖相冲突的主版本中发布。
- **为了小功能而产生的又长又深的依赖树。** 一个单独的便利软件包会拉进几十个你从未选择过、也从未审查过的传递依赖包。

## 成因

- **你无法控制的传递依赖。** 你选择你的直接依赖；它们选择它们自己的依赖。冲突通常出现在往下两三层的地方，在那里你团队中没有任何人在看。
- **没有诚实版本控制的破坏性变更。** [语义化版本](../语义化版本/)只有在维护者遵循它时才有效。一个改变了行为的补丁版本，或者一个永远停留在 0.x 的库，会让版本范围变得毫无意义。
- **共享的全局安装。** DLL 地狱来自许多应用程序共享一个系统目录。全局的 Python site-packages 或一个单一的共享类路径重新制造了同样的问题。
- **每个进程只能有一个版本。** 许多运行时只能加载一个模块或类名的一个副本。当两个使用方需要不同的主版本时，不存在正确的答案。
- **通过你的 API 泄漏一个依赖的类型。** 当库 B 在它的公共接口中暴露了来自库 C 的类型时，B 的每一个使用方现在都与 C 的版本耦合在了一起，这是软件包层面上的[抽象泄漏](../抽象泄漏/)。
- **被推迟的升级。** 一年不进行升级，会把许多小的、容易的步骤变成一次同时跨越好几个主版本的、庞大而有风险的跳跃。
- **添加的成本低，移除的成本高。** 添加一个软件包只需要一条命令。之后移除它则意味着要找到每一个调用点，所以依赖会不断累积。

## 后果

- **安全暴露。** 未打补丁的传递依赖包是漏洞的一条常见途径，而依赖地狱是团队在补丁上落后的主要原因。
- **生产率的损失。** 工程师们花好几天时间阅读变更日志和解析器的输出，而不是构建功能。Russ Cox 的文章“Our Software Dependency Problem”论证了一个依赖的成本大部分是在之后、恰恰以这种方式支付的。
- **脆弱的构建。** 没有锁文件，一个你从未听说过的软件包的一次新发布，就可能在一夜之间破坏生产部署。2016 年，小小的 left-pad 软件包从 npm 注册表中被移除，在一个下午之内破坏了整个 JavaScript 生态系统中的构建。
- **微妙的运行时缺陷。** 一个库的两个副本意味着两个注册表、两个单例、两套类标识。通过了类型检查的代码仍然可能在运行时失败。
- **停滞不前。** 团队不再升级语言运行时和框架，因为依赖树跟不上，而差距不断扩大，直到重写看起来比追赶更便宜。

## 示例

一个结账服务使用一个支付 SDK。这个 SDK 依赖于一个十进制算术库的第 1 版，并检查传递给它的金额是否是那个库的 `Decimal` 类的实例。与此同时，结账团队为了更好的舍入 API，已经把他们自己的代码升级到了同一个十进制库的第 2 版。

```json
{
  "name": "checkout-service",
  "dependencies": {
    "acme-payments-sdk": "^3.4.0",
    "precise-decimal": "^2.1.0"
  }
}
```

包管理器在顶层安装了 `precise-decimal@2`，并把 `precise-decimal@1` 嵌套在 SDK 之内。两者都叫 `Decimal`，而在 TypeScript 中它们的结构足够接近，所以这次调用能够通过编译。

```typescript
import { Decimal } from "precise-decimal"; // resolves to version 2
import { PaymentsClient } from "acme-payments-sdk"; // internally uses version 1

interface CartLine { sku: string; quantity: number; unitPrice: string }

const payments = new PaymentsClient({ apiKey: process.env.PAYMENTS_API_KEY ?? "" });

export async function chargeCart(cartId: string, lines: CartLine[], cardToken: string) {
  const total = lines.reduce(
    (sum, line) => sum.plus(new Decimal(line.unitPrice).times(line.quantity)),
    new Decimal(0),
  );

  // Compiles, then fails at runtime inside the SDK:
  // "amount must be an instance of Decimal" because the SDK checks against its own copy.
  return payments.charge({ amount: total, currency: "USD", source: cardToken, reference: cartId });
}
```

团队现在有三个糟糕的选择。把他们自己的代码降级到第 1 版，并失去舍入方面的修复。用一个覆盖设置强制使用单一的版本，并希望 SDK 在第 2 版下仍然能够工作。或者等待 SDK 供应商进行升级。与此同时，一份针对十进制库第 1 版的安全公告发布了，而修复了它的 SDK 下一个主版本也改变了收费 API。每一条路径都会同时触及系统中好几个不相关的部分。这就是一个缩影中的依赖地狱。

## 重构后的方案

没有单一的修复办法，因为这个问题一部分是技术上的，一部分是习惯上的。目标是一张小的、明确的、可重现的、并与你的领域代码隔离开来的依赖图。

**把第三方类型隔离在你自己的边界之后。** 运行时失败的根源在于，一个第三方类型越过了一个不属于它的边界。在你的代码和 SDK 之间放置一个[防腐层](../防腐层/)，并且只让你自己的类型或普通的值（在这里是以最小货币单位表示的整数）越过它。只有适配器会导入 SDK，所以一次 SDK 升级只会触及一个文件。

```typescript
// money.ts: your own type, no third-party dependency.
export type Currency = "USD" | "EUR" | "GBP";
export interface Money { readonly minorUnits: bigint; readonly currency: Currency }

export function sumLines(lines: readonly { quantity: number; unitPriceMinor: bigint }[], currency: Currency): Money {
  const minorUnits = lines.reduce((sum, l) => sum + l.unitPriceMinor * BigInt(l.quantity), 0n);
  return { minorUnits, currency };
}

// payment-gateway.ts: the port your domain depends on.
export interface PaymentGateway {
  charge(amount: Money, cardToken: string, reference: string): Promise<{ chargeId: string }>;
}

// acme-payment-gateway.ts: the only file that imports the SDK.
import { PaymentsClient, Decimal as SdkDecimal } from "acme-payments-sdk";

export class AcmePaymentGateway implements PaymentGateway {
  constructor(private readonly client: PaymentsClient) {}

  async charge(amount: Money, cardToken: string, reference: string) {
    // Build the SDK's own Decimal from a string, so its version never leaks out.
    const major = new SdkDecimal(amount.minorUnits.toString()).dividedBy(100);
    const result = await this.client.charge({ amount: major, currency: amount.currency, source: cardToken, reference });
    return { chargeId: result.id };
  }
}

// Usage in checkout: no decimal library and no SDK types in sight.
export async function chargeCart(gateway: PaymentGateway, cartId: string, lines: { quantity: number; unitPriceMinor: bigint }[], cardToken: string) {
  const total = sumLines(lines, "USD");
  return gateway.charge(total, cardToken, cartId);
}
```

这假设 SDK 重新导出了它的 `Decimal`；如果没有，就请供应商接受字符串或数字，而这无论如何都是更好的 API。

**让依赖图可以重现。** 提交锁文件（`package-lock.json`、`pnpm-lock.yaml`、`poetry.lock`、`go.sum`），并使用严格遵循它的命令进行安装（`npm ci`）。同一个提交应当在每一台机器上产生同样的依赖树。

**对于共享的类型，优先使用对等依赖。** 如果你发布了一个其 API 暴露了另一个库的类型的库，就把那个库声明为一个对等依赖，使应用程序为每个人选择一个版本，而不是每一个库都附带它自己的嵌套副本。

**让依赖树保持很小。** 在添加一个软件包之前，问一问拥有它的成本是什么：它的大小、它的传递依赖数量、它的维护活跃度，以及十行你自己的代码是否就足够了。这是一个需要判断的问题，而且它是双向的（参见[非我发明](../非我发明/)）。

**持续地进行升级。** 每周打开小型拉取请求的自动更新机器人，会把每年一次令人恐惧的升级变成五十次乏味的升级。乏味正是目标。

**把覆盖设置当作手术刀，而不是习惯。** 包管理器允许你强制指定一个传递依赖的版本（npm 中的 `overrides`、Yarn 中的 `resolutions`、`pnpm.overrides`）。每一个覆盖设置都是一个你测试过这种组合的承诺，所以要记录它为什么存在，以及什么时候移除它。

**在 CI 中检测重复。** 当依赖树中包含你知道必须是单例的软件包（框架、十进制或日期库、依赖注入容器）的多于一个的主版本时，让构建失败。

Go 的模块系统通过最小版本选择采取了一个不同的角度，它挑选能够满足每一项要求的最旧的版本，并在没有一个单独的求解器的情况下让构建可以重现。Google 的单一代码仓库对第三方代码强制执行一条“单一版本”规则。两者都表明，依赖地狱在很大程度上是一个策略上的选择。

## 何时使用

没有人会选择依赖地狱，但它的一些成分是可以有意地接受的：

- **用完即弃的原型和探针。** 为了快速检验一个想法而拉进庞大的、相互重叠的软件包是可以的，前提是代码将被删除。
- **在一次迁移期间暂时容忍重复的版本。** 在你一次一个地迁移调用点的同时，让一个库的两个主版本并排运行，是一个合理的、有边界的成本。
- **有意地固定一个旧版本。** 当一次升级有一个已知的退化问题时，固定版本并记录原因，好过盲目地升级。
- **为一个困难的问题接受一个庞大的依赖。** 密码学、时区和解析器值得一棵很深的依赖树；自己编写的风险更大。

## 何时不使用

- **当依赖的类型泄漏到你的领域模型之中时。** 那样的话，每一次升级都会波及业务逻辑。
- **当安全补丁无法在几天之内被应用时。** 这是依赖图已经变得无法管理的最明显的迹象。
- **当构建无法重现时。** 没有一个已提交的锁文件，你永远只差一次上游发布就会遭遇一次失败的部署。
- **当一个库长期存在并在许多服务之间共享时。** 版本冲突会随着每一个使用方而成倍增加，所以要投资于一个狭窄的、稳定的接口。
- **当你为了几行逻辑而添加一个软件包时。** 拥有这个依赖的持续成本通常超过编写它的成本。

## 相关模式

- [语义化版本](../语义化版本/)：让版本范围变得值得信赖的约定；依赖地狱就是当它被忽视或者无法做到时所发生的事情。
- [循环依赖](../循环依赖/)：你自己的代码之内的一个结构上的近亲，其中模块相互依赖；依赖地狱关乎的是跨软件包的版本冲突。
- [无环依赖原则](../无环依赖原则/)和[稳定依赖原则](../稳定依赖原则/)：Robert C. Martin 关于保持一张软件包依赖图健康的规则。
- [防腐层](../防腐层/)：阻止第三方类型扩散的边界。
- [供应商锁定](../供应商锁定/)：一个相关的陷阱，其中一个依赖变得离开它的代价太高，而不是升级它的代价太高。
- [非我发明](../非我发明/)：相反的失败，为了完全避免依赖而重写一切。
- [抽象泄漏](../抽象泄漏/)：暴露了它们自己的依赖的类型的库，会导致许多菱形冲突。

## 参考文献与延伸阅读

- Wikipedia，“Dependency hell”。<https://en.wikipedia.org/wiki/Dependency_hell>
- Wikipedia，“DLL Hell”。<https://en.wikipedia.org/wiki/DLL_Hell>
- Tom Preston-Werner，“Semantic Versioning 2.0.0”。<https://semver.org/>
- Russ Cox，“Our Software Dependency Problem”，research!rsc，2019 年。<https://research.swtch.com/deps>
- Russ Cox，“Minimal Version Selection (Go & Versioning, Part 4)”，research!rsc，2018 年。<https://research.swtch.com/vgo-mvs>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年。关于依赖管理的那一章讨论了单一版本规则，以及为什么依赖管理比版本控制更难。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。介绍了无环依赖原则和稳定依赖原则。
- npm 文档，“package-lock.json”。<https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json>
- Go 文档，“Go Modules Reference”。<https://go.dev/ref/mod>
