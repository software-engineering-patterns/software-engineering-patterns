---
title: 抽象分支
slug: 抽象分支
category: microservices
kind: pattern
summary: 通过在一个大组件前面放置一个抽象，在那个抽象后面构建新的实现，把调用方切换过去，然后删除旧的实现，以小的、始终可发布的步骤替换这个组件。
aliases:
  - BbA
tags:
  - refactoring
  - migration
  - trunk-based-development
  - continuous-delivery
  - microservices
related:
  - 绞杀者无花果应用
  - 功能开关
  - 并行运行
  - 基于主干的开发
  - 长期特性分支
  - 扩展与收缩
  - 依赖注入
  - 接缝
---
# 抽象分支

## 概要

抽象分支让你可以在每个人都继续向主线提交、并且软件保持可发布的同时，替换掉一个系统中的一大块。你在想要替换的组件前面引入一个抽象层，让每一个调用方都指向这个抽象，在它后面编写新的实现，把调用方切换过去（常常使用一个开关），并最终删除旧的实现。“分支”存在于代码中，而不是在版本控制中。

## 别名

BbA。Paul Hammant 在 2007 年的一篇博客文章中引入了这个名字，把创造这个名字的功劳归于 Stacy Curl，并指出这种实践本身更为古老。Jez Humble 和 Martin Fowler 后来撰文介绍了它，而 Sam Newman 把它描述为从一个单体中提取一个服务的主要方式之一。

## 意图

让对一个深度嵌入的组件进行的长时间替换成为可能，而无需一个长期存在的版本控制分支，使这项工作能够持续地集成、持续地交付，并且可以在任何一步暂停或撤销。

## 问题

你的订单管理系统用一个 4,000 行的模块计算销售税，这个模块是在公司只在一个国家销售时编写的。结账、开票、退款工作流以及一个夜间对账作业都会调用它。业务现在在十二个国家销售，而团队已经决定把税费计算移到一个由一个单独的团队拥有的专用税务服务中。

显而易见的计划是创建一个 `tax-service-migration` 分支，拆除旧的模块，接入对新服务的调用，并在一切正常时合并。这个计划需要三个月。在这几个月里，其他开发人员会继续在主线上修改结账和开票。每一周，迁移分支都会离现实更远，合并会变得更困难，而没有人能发布部分完成的工作，因为它是全有或全无的。当这个分支最终被合并时，它会作为一个巨大的变更落地，难以审查，更难以回滚。这就是[长期特性分支](../长期特性分支/)反模式，而这正是[基于主干的开发](https://en.wikipedia.org/wiki/Trunk-based_development)试图避免的。

你需要一种方法，把一个三个月的变更作为一系列一天的变更来完成，其中每一个都可以被独立地合并、测试和部署。

## 背景与制约因素

- **组件被广泛使用。** 调用方分布在整个代码库中，所以你无法在一次小的提交中替换它。
- **替换需要几周或几个月。** 无论你做什么，都必须在半完成的状态下经受住许多次发布。
- **主线必须保持可发布。** 持续集成和持续交付依赖于此。
- **其他团队会继续修改同样的代码。** 把工作隔离在一个[分支](https://en.wikipedia.org/wiki/Branching_(version_control))上，是用今天的便利换取明天的合并痛苦。
- **你需要一条退路。** 如果新的实现在生产环境中表现不佳，切换回去应当只需要几分钟，而不是回退三个月的工作。
- **抽象是有代价的。** 如果一个额外的接口和一层额外的间接比它们的目的存在得更久，它们就是杂物。

## 解决方案

在代码内部而不是在版本控制内部创建分支。这项技术以一系列小的、各自安全的步骤进行：

1. **引入抽象。** 定义一个接口，捕捉调用方需要从组件中得到的东西。包装现有的实现，使它满足这个接口。
2. **把调用方移到抽象上。** 一次一个地修改调用方，使它们依赖于接口而不是具体的模块。每一次修改都是一次保持行为不变的小重构，所以它可以被立即合并和交付。
3. **构建新的实现。** 在同一个接口后面编写替代品。它被部署了，但处于休眠状态，或者只被测试所使用。
4. **切换。** 把调用路由到新的实现，通常通过一个[功能开关](../功能开关/)，使你可以按租户、按区域或按流量百分比进行切换，并能立即切换回去。
5. **移除旧的实现。** 一旦新的实现承载了所有的流量足够长的时间并赢得了信任，就删除遗留代码和开关。
6. **可选地移除抽象。** 如果接口已经不再值得保留，就把它内联。它常常会被保留下来，因为它已经成为了一个对测试有用的[接缝](../接缝/)。

参与者有：

- **调用方**：过去直接依赖于遗留组件的代码。
- **抽象**：两个实现都满足的接口。它描述的是调用方需要什么，而不是遗留模块碰巧是如何做到的。
- **遗留实现**：现有的组件，被包装以满足抽象。
- **新实现**：替代品，当目标是提取一个微服务时，常常是一个新服务的客户端。
- **切换器**：在运行时选择一个实现的机制，通常是一个感知开关的包装器或者[依赖注入](../依赖注入/)配置。

要把它与[绞杀者无花果应用](../绞杀者无花果应用/)区分开来。绞杀者在一个系统的边界处（一个 HTTP 代理、一个消息路由器）拦截调用，并把它们转向新的代码。抽象分支在代码库内部工作，所以当你想要替换的东西是从单体内部而不是外部被调用时，它是合适的。两者常常被一起使用。它也不同于[扩展与收缩](../扩展与收缩/)，后者通过暂时支持两种形状来原地改变一个接口或模式；抽象分支则是在一个稳定的接口后面替换实现。

## 结构

```mermaid
flowchart LR
    C1[Checkout] --> A
    C2[Invoicing] --> A
    C3[Refunds] --> A
    A[TaxCalculator abstraction] --> S{Toggle-aware switch}
    S -->|flag off| L[Legacy in-process tax module]
    S -->|flag on| N[Tax service client]
    N --> TS[(Tax service)]
```

每一个调用方都与 `TaxCalculator` 抽象通信。在它后面，一个切换器决定由哪个实现处理每一次调用。在迁移开始时，切换器总是选择遗留模块；在结束时，它总是选择新的客户端，而遗留的方框被删除。在两者之间，它们同时存在于生产环境中，而这正是全部的要点：主线持有两个“分支”，而开关在它们之间进行选择。

## 示例

订单系统的调用方过去直接导入一个遗留模块。第一次提交引入了抽象以及一个围绕遗留代码的适配器。

```typescript
// tax/tax-calculator.ts
export type TaxCategory = "standard" | "reduced" | "exempt";

export interface TaxableLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  category: TaxCategory;
}

export interface TaxRequest {
  orderId: string;
  tenantId: string;
  destination: { country: string; region: string; postalCode: string };
  lines: TaxableLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: Array<{ sku: string; taxCents: number }>;
  calculatedBy: "legacy" | "tax-service";
}

export interface TaxCalculator {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

```typescript
// tax/legacy-tax-calculator.ts
import * as legacyTax from "../legacy/tax-engine.js";
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class LegacyTaxCalculator implements TaxCalculator {
  async quote(request: TaxRequest): Promise<TaxQuote> {
    // The legacy engine is synchronous and takes its own record shape.
    const result = legacyTax.computeOrderTax({
      id: request.orderId,
      stateCode: request.destination.region,
      zip: request.destination.postalCode,
      items: request.lines.map((l) => ({
        code: l.sku,
        qty: l.quantity,
        price: l.unitPriceCents / 100,
        exempt: l.category === "exempt",
        reduced: l.category === "reduced",
      })),
    });
    return {
      totalTaxCents: Math.round(result.total * 100),
      lines: result.items.map((i) => ({ sku: i.code, taxCents: Math.round(i.tax * 100) })),
      calculatedBy: "legacy",
    };
  }
}
```

然后，调用方被逐个地迁移过去，每一个都在它自己的小提交中。例如，结账现在接收一个 `TaxCalculator`，而不是导入遗留引擎：

```typescript
// checkout/checkout-service.ts
import type { TaxCalculator, TaxRequest } from "../tax/tax-calculator.js";

export class CheckoutService {
  constructor(private readonly tax: TaxCalculator) {}

  async totals(request: TaxRequest): Promise<{ subtotalCents: number; taxCents: number }> {
    const subtotalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const quote = await this.tax.quote(request);
    return { subtotalCents, taxCents: quote.totalTaxCents };
  }
}
```

几周之后，税务服务存在了。新的实现是它的一个客户端，而一个切换器按租户决定使用哪个实现：

```typescript
// tax/tax-service-calculator.ts
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class TaxServiceCalculator implements TaxCalculator {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_500) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const response = await fetch(`${this.baseUrl}/v1/quotes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`tax service returned ${response.status}`);
    const body = (await response.json()) as { total_tax_cents: number; lines: Array<{ sku: string; tax_cents: number }> };
    return {
      totalTaxCents: body.total_tax_cents,
      lines: body.lines.map((l) => ({ sku: l.sku, taxCents: l.tax_cents })),
      calculatedBy: "tax-service",
    };
  }
}

// tax/switching-tax-calculator.ts
export interface FeatureFlags {
  isEnabled(flag: string, context: { tenantId: string }): boolean;
}

export class SwitchingTaxCalculator implements TaxCalculator {
  constructor(
    private readonly legacy: TaxCalculator,
    private readonly replacement: TaxCalculator,
    private readonly flags: FeatureFlags,
  ) {}

  quote(request: TaxRequest): Promise<TaxQuote> {
    const useNew = this.flags.isEnabled("tax-service-cutover", { tenantId: request.tenantId });
    return (useNew ? this.replacement : this.legacy).quote(request);
  }
}
```

组合根是唯一知道两个实现都存在的地方：

```typescript
// main.ts
const flags: FeatureFlags = createFlagClient(process.env.FLAGS_URL ?? "http://flags.internal");
const taxCalculator: TaxCalculator = new SwitchingTaxCalculator(
  new LegacyTaxCalculator(),
  new TaxServiceCalculator(process.env.TAX_SERVICE_URL ?? "http://tax.internal"),
  flags,
);

const checkout = new CheckoutService(taxCalculator);
const invoicing = new InvoicingService(taxCalculator);
const refunds = new RefundService(taxCalculator);

declare function createFlagClient(url: string): FeatureFlags;
```

推出一个租户一个租户地进行。当每一个租户都已经在税务服务上运行了几个计费周期之后，最后的一次提交会删除 `LegacyTaxCalculator`、`SwitchingTaxCalculator`、标志以及 `legacy/tax-engine` 目录，并把 `TaxServiceCalculator` 直接接入组合根。（`process` 引用假定的是一个安装了其类型定义的 Node.js 运行时。）

## 何时使用

- 你正在替换一个被许多调用方使用的组件，而这项工作需要的时间超过一两天。
- 你的团队实践基于主干的开发或持续交付，并希望在迁移期间继续这样做。
- 你正在把功能从一个单体中提取到一个微服务中，而这项功能是从单体内部被调用的，而不是通过一个外部入口点。
- 你正在替换一个在整个代码中都被使用的库或框架（一个对象关系映射器、一个日志库、一个支付 SDK）。
- 你希望在新的实现在生产环境中表现不佳时，有快速切换回去的选项。

## 何时不使用

- 变更小到可以在一个短期分支中完成并合并。抽象只会是一种形式主义。
- 组件只能从系统外部通过 HTTP 或消息访问。一个在边缘重定向流量的[绞杀者无花果应用](../绞杀者无花果应用/)会更简单。
- 不存在合理的公共接口，因为新的设计改变的是调用方必须做什么，而不仅仅是如何去做。先重新设计调用方，或者对接口本身规划一次[扩展与收缩](../扩展与收缩/)变更。
- 旧的和新的实现无法安全地共存，例如因为两者都会以不兼容的格式写入同样的数据，而你没有让它们保持同步的计划。
- 团队缺乏把它完成的纪律。一个完成了一半的抽象分支会在代码中无限期地留下两个实现和一个开关，这比单独使用其中任何一个都更糟糕。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一步都合并到主线并且是可发布的 | 在此期间增加了一个接口、一个切换器和第二个实现 |
| 没有长期存在的分支，所以没有合并的痛苦 | 在迁移期间两个实现都必须被维护和测试 |
| 切换回去只是翻转一个开关，而不是一次回退 | 如果抽象被草率地提取出来，它可能会泄漏遗留的假设 |
| 工作可以被暂停和恢复而没有任何损失 | 如果没有人完成清理，死代码和陈旧的开关就会累积 |
| 提供了一个用[并行运行](../并行运行/)比较实现的天然位置 | 由组件拥有的数据可能需要它自己的迁移策略 |

核心矛盾在于迁移期间的安全性与之后的简单性之间。抽象和切换器是脚手架：它们让每一个中间状态都可以交付并且可以撤销，而在迁移结束的那一刻它们就是杂物。只有当你把最后的删除当作工作的一部分、为它安排时间，并跟踪开关的年龄使“临时的”不会悄无声息地变成永久的时，这个模式才会带来回报。

## 实现要点

- **从调用方的角度设计抽象。** 围绕调用方需要的东西编写接口。如果你机械地从遗留模块的公共函数中提取它，你就会把旧的设计固化到新的设计中，而替代品最终会去模拟各种怪癖。
- **在切换之前让提交保持行为不变。** 步骤 1 到 3 不应当改变任何可观察的行为。这让它们易于审查，并且可以在任何一天安全地部署。
- **优先使用细粒度的切换。** 一个按租户或按请求的开关让你可以先暴露一小部分流量。Hodgson 关于功能开关的文章把这些称为发布开关，并主张让它们保持短期存在。
- **在切换之前进行验证。** 运行两个实现，并用一次[并行运行](../并行运行/)比较结果（Newman 把这种组合称为“验证式抽象分支”）。在影子模式下发现的不匹配不花费任何代价。
- **为数据做好规划。** 如果遗留组件拥有表，决定新服务在过渡期间是读取它们，用[变更数据捕获](../变更数据捕获/)复制它们，还是在切换时接管写入。代码抽象本身并不能解决数据问题。
- **留意抽象意外地变成永久的。** 在一个登记表中跟踪开关，并为它指定一个负责人和一个过期日期。
- **阻止旧的方式继续增长。** Humble 引用了一位同事的规则：永远不要添加对遗留实现的新用法，即使那样更快。一个在遗留调用点的数量上升时就会失败的构建检查，能让迁移朝着一个方向推进。
- **用同一个测试套件测试两个实现。** 一个针对接口的共享契约测试能尽早地捕捉到差异。

## 已知应用

- Paul Hammant 最初的文章用一次跨越数千个类从 Hibernate 到 iBatis 的迁移，来说明一个否则就会需要一个长期分支的变更。
- Jez Humble 2011 年的文章描述了 Go 持续交付服务器背后的团队一次一个存储库类地从 iBatis 迁移到 Hibernate，一次一个页面地从 Velocity 模板迁移到 JRuby on Rails，同时每天多次向主线提交。
- Sam Newman 的 *Monolith to Microservices* 把它作为提取那些从单体深处被调用其功能的服务的一项主要技术。
- trunkbaseddevelopment.com 网站把它列为向单一主线提交的团队的一项核心实践。

## 相关模式

- [绞杀者无花果应用](../绞杀者无花果应用/)：通过在一个系统的边缘拦截调用来替换它；抽象分支为代码库内部的调用完成同样的工作。
- [功能开关](../功能开关/)：在旧的和新的实现之间进行切换的通常机制。
- [并行运行](../并行运行/)：在抽象后面运行两个实现，并在你信任新的实现之前比较它们的结果。
- [基于主干的开发](../基于主干的开发/)：让抽象分支成为必需、而抽象分支又使之成为可能的工作流。
- [长期特性分支](../长期特性分支/)：这项技术所取代的反模式。
- [扩展与收缩](../扩展与收缩/)：以兼容的步骤改变一个接口或模式，而抽象分支在一个稳定的接口后面替换实现。
- [依赖注入](../依赖注入/)：在组合根处选择实现的一种干净的方式。
- [接缝](../接缝/)：你引入的抽象就是一个接缝，并且它常常在迁移之后对测试仍然有用。

## 参考文献与延伸阅读

- Paul Hammant，“Introducing Branch By Abstraction”，paulhammant.com，2007 年。<https://paulhammant.com/blog/branch_by_abstraction.html>
- Martin Fowler，“BranchByAbstraction”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BranchByAbstraction.html>
- Jez Humble，“Make Large Scale Changes Incrementally with Branch By Abstraction”，continuousdelivery.com，2011 年。<https://continuousdelivery.com/2011/05/make-large-scale-changes-incrementally-with-branch-by-abstraction/>
- Sam Newman，*Monolith to Microservices*，O'Reilly Media，2019 年，第 3 章。<https://samnewman.io/books/monolith-to-microservices/>
- Paul Hammant 及贡献者，“Branch by Abstraction”，trunkbaseddevelopment.com。<https://trunkbaseddevelopment.com/branch-by-abstraction/>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/ParallelChange.html>
- Jez Humble 和 David Farley，*Continuous Delivery*，Addison-Wesley，2010 年。
- Wikipedia，“Trunk-based development”。<https://en.wikipedia.org/wiki/Trunk-based_development>
