---
title: 稳定抽象原则
slug: 稳定抽象原则
category: principles
kind: principle
summary: 一个组件的抽象程度应当与它的稳定程度相当，使所有人都依赖的那些部分仍然可以在不被编辑的情况下被扩展。
aliases:
  - SAP
tags:
  - package-design
  - component-design
  - dependencies
  - metrics
related:
  - 稳定依赖原则
  - 无环依赖原则
  - 依赖倒置原则
  - 开闭原则
  - 共同闭包原则
  - 插件模式
  - 低耦合
---
# 稳定抽象原则

## 概要

稳定抽象原则（SAP，Stable Abstractions Principle）说的是，一个组件的抽象程度应当与它的稳定程度相匹配。被许多其他组件所依赖的组件很难修改，所以它们应当主要由可以在不被修改的情况下进行扩展的接口和抽象类型构成。没有任何组件依赖的组件很容易修改，所以那里才是具体的、易变的代码应当所在的地方。

## 表述

Robert C. Martin 的措辞很简短：“一个组件的抽象程度应当与它的稳定程度相当。”在他较早的著作中，单元是“包”；在 *Clean Architecture* 中，它是“组件”，意思是你可以单独发布和部署的最小单元（一个 JAR、一个 DLL、一个 gem、一个 npm 包，或者一个[单体仓库](https://en.wikipedia.org/wiki/Monorepo)中的一个工作区包）。

这条原则有两半：

- 一个**稳定的**组件应当是**抽象的**，使它的稳定性不会妨碍它被扩展。
- 一个**不稳定的**组件应当是**具体的**，因为它的不稳定性让其中的具体代码可以容易地改变。

## 起源

Martin 在 1990 年代中期为 *C++ Report* 撰写的一系列专栏中引入了包原则，其中包括“Granularity”（1996 年）和“Stability”（1997 年），并把它们收录在 *Agile Software Development: Principles, Patterns, and Practices*（2002 年）中。它们在那里以六条原则的形式出现：三条关于包的[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))（[复用发布等价原则](../复用发布等价原则/)、[共同闭包原则](../共同闭包原则/)和[共同复用原则](../共同复用原则/)），三条关于包的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))（[无环依赖原则](../无环依赖原则/)、[稳定依赖原则](../稳定依赖原则/)以及本原则）。*Clean Architecture*（2017 年）以组件的术语重新表述了全部六条原则。

SAP 是耦合原则中的最后一条，它只有放在稳定依赖原则（SDP）旁边才说得通。SDP 说依赖应当指向稳定的方向。SAP 补充说，稳定性应当与抽象性重合。把两者放在一起，你就得到了组件层面的[依赖倒置原则](../依赖倒置原则/)：依赖指向抽象。

## 解释

Martin 所说的稳定性，与代码变化得有多频繁无关。它关乎的是修改它有多难，用谁依赖于它来衡量。他定义了几个度量指标，Wikipedia 在[软件包度量](https://en.wikipedia.org/wiki/Software_package_metrics)的条目下对它们进行了概述：

- **扇入（Ca，传入耦合）**：组件外部依赖于组件内部类的类的数量。
- **扇出（Ce，传出耦合）**：组件内部依赖于组件外部类的类的数量。
- **不稳定性（I）**：`I = Ce / (Ca + Ce)`。零表示最稳定（许多依赖者，没有依赖）。一表示最不稳定（没有依赖者，所以没有任何东西阻止你修改它）。
- **抽象度（A）**：抽象类和接口的数量除以类的总数。零表示完全具体，一表示完全抽象。

把每一个组件画在一张以 I 为横轴、以 A 为纵轴的图上。有两个角是健康的。左上角（I = 0，A = 1）是一个稳定的、完全抽象的组件，例如一个由系统其余部分实现的接口包。右下角（I = 1，A = 0）是一个不稳定的、完全具体的组件，例如一个应用程序的组合根，或者一个针对特定供应商的适配器。

另外两个角则是麻烦：

- **痛苦区**（接近 I = 0，A = 0）中容纳的是那些具体并且被大量依赖的组件。每一次修改都会波及所有的依赖者，所以没有人想修改它们，然而它们又是具体的，所以扩展它们的唯一办法就是编辑它们。一个共享的数据库模式模块就是典型的居民。
- **无用区**（接近 I = 1，A = 1）中容纳的是那些没有人实现或使用的抽象。它们通常是遗留物：“为了灵活性”而创建的、却从未有过第二个实现的接口。

从 (0, 1) 到 (1, 0) 的那条线就是 Martin 所说的**主序列**。它的方程是 `A + I = 1`。一个组件与它的**距离** `D = |A + I - 1|`，是一个介于 0 和 1 之间的数字，它告诉你这个组件失衡得有多严重。你并不需要组件恰好落在这条线上；你希望它们靠近它，并且你想知道哪些组件偏离了它。

为什么抽象能够拯救一个稳定的组件？因为[开闭原则](../开闭原则/)。依赖于一个接口的代码，可以通过位于另一个不稳定组件中的一个新实现获得新的行为，而稳定的组件根本无需改变。于是，稳定性不再是一个牢笼。

有些具体的组件合理地位于痛苦区中，因为它们是不易变的。标准库的字符串类型是具体的，并且被所有东西依赖，这没有问题，因为它几乎从不改变。这条原则在那些既被广泛使用、又仍在演进的组件上最为切中要害：业务规则、模式、共享的领域类型。

## 示例

设想一家被拆分为多个工作区包的网店。团队在持续集成中运行一个小脚本，它读取包的依赖图，并报告每一个包的度量指标。下面的脚本以模块为粒度工作（计算依赖它的包，而不是依赖它的类），这比 Martin 的定义更粗略，但足以发现异常值。

```typescript
interface ComponentInfo {
  name: string;
  dependsOn: readonly string[];
  abstractTypes: number; // exported interfaces and abstract classes
  totalTypes: number;    // all exported classes, interfaces, and type aliases with behavior
}

type Zone = "main-sequence" | "zone-of-pain" | "zone-of-uselessness";

interface ComponentMetrics {
  name: string;
  fanIn: number;
  fanOut: number;
  instability: number;
  abstractness: number;
  distance: number;
  zone: Zone;
}

export function analyzeComponents(
  components: readonly ComponentInfo[],
  tolerance = 0.5,
): ComponentMetrics[] {
  const fanIn = new Map<string, number>(components.map((c) => [c.name, 0]));
  for (const component of components) {
    for (const dep of component.dependsOn) {
      if (fanIn.has(dep)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
    }
  }

  return components.map((component) => {
    const ca = fanIn.get(component.name) ?? 0;
    const ce = component.dependsOn.filter((d) => fanIn.has(d)).length;
    const instability = ca + ce === 0 ? 1 : ce / (ca + ce);
    const abstractness = component.totalTypes === 0 ? 0 : component.abstractTypes / component.totalTypes;
    const distance = Math.abs(abstractness + instability - 1);

    let zone: Zone = "main-sequence";
    if (distance > tolerance) zone = abstractness + instability < 1 ? "zone-of-pain" : "zone-of-uselessness";

    return { name: component.name, fanIn: ca, fanOut: ce, instability, abstractness, distance, zone };
  });
}

const shop: ComponentInfo[] = [
  { name: "@shop/payments-api", dependsOn: [], abstractTypes: 6, totalTypes: 7 },
  { name: "@shop/orders-domain", dependsOn: ["@shop/payments-api", "@shop/db-schema"], abstractTypes: 4, totalTypes: 12 },
  { name: "@shop/db-schema", dependsOn: [], abstractTypes: 0, totalTypes: 18 },
  { name: "@shop/payments-stripe", dependsOn: ["@shop/payments-api"], abstractTypes: 0, totalTypes: 5 },
  { name: "@shop/reporting", dependsOn: ["@shop/db-schema", "@shop/orders-domain"], abstractTypes: 0, totalTypes: 9 },
  { name: "@shop/checkout-app", dependsOn: ["@shop/orders-domain", "@shop/payments-stripe", "@shop/db-schema"], abstractTypes: 0, totalTypes: 14 },
];

for (const m of analyzeComponents(shop)) {
  if (m.zone !== "main-sequence") {
    console.warn(`${m.name}: I=${m.instability.toFixed(2)} A=${m.abstractness.toFixed(2)} D=${m.distance.toFixed(2)} (${m.zone})`);
  }
}
// @shop/db-schema: I=0.00 A=0.00 D=1.00 (zone-of-pain)
```

报告标记出了 `@shop/db-schema`：有三个包依赖于它，它不依赖于任何东西，并且它只包含具体的行类型和查询辅助函数。每一次模式的改变都迫使订单、报表和结账进行修改。与此同时，`@shop/payments-api` 同样稳定，却不会造成任何痛苦，因为它几乎完全是接口。

下面是 `@shop/payments-api` 的样子，以及易变的供应商代码如何住在一个依赖于它的不稳定包中。

```typescript
// @shop/payments-api: stable and abstract
export interface Money { amountMinor: number; currency: string }

export interface ChargeRequest { orderId: string; amount: Money; customerToken: string }

export type ChargeOutcome =
  | { kind: "succeeded"; providerReference: string }
  | { kind: "declined"; reason: string };

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeOutcome>;
  refund(providerReference: string, amount: Money): Promise<void>;
}

// @shop/payments-stripe: unstable and concrete
import type { ChargeOutcome, ChargeRequest, Money, PaymentGateway } from "@shop/payments-api";

export class StripeGateway implements PaymentGateway {
  constructor(private readonly apiKey: string, private readonly baseUrl = "https://api.stripe.com") {}

  async charge(request: ChargeRequest): Promise<ChargeOutcome> {
    const response = await fetch(`${this.baseUrl}/v1/payment_intents`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "idempotency-key": request.orderId },
      body: new URLSearchParams({
        amount: String(request.amount.amountMinor),
        currency: request.amount.currency.toLowerCase(),
        payment_method: request.customerToken,
        confirm: "true",
      }),
    });
    const body = (await response.json()) as { id?: string; error?: { message: string } };
    return body.id ? { kind: "succeeded", providerReference: body.id } : { kind: "declined", reason: body.error?.message ?? "unknown" };
  }

  async refund(providerReference: string, amount: Money): Promise<void> {
    await fetch(`${this.baseUrl}/v1/refunds`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: new URLSearchParams({ payment_intent: providerReference, amount: String(amount.amountMinor) }),
    });
  }
}
```

增加第二个支付服务商意味着增加一个新的不稳定包。`@shop/payments-api` 以及所有依赖于它的东西都保持不变。对 `@shop/db-schema` 的修复遵循同样的形态：把领域所需要的查询移到由 `@shop/orders-domain` 拥有的仓储接口之后，并让一个具体的 `@shop/orders-postgres` 包实现它们，于是具体的模式就变成了一个只有适配器才会依赖的叶子节点。

## 何时使用

- 你在把一个代码库拆分为分别构建或发布的组件（工作区包、库、共享一个客户端包的服务），并需要决定什么东西放在哪里。
- 一个共享的包已经变成了没有人敢碰的东西，而你想弄明白原因，以及应当提取出什么。
- 你在审查一张依赖图，并想要一个廉价的、客观的信号，来指示设计上的注意力应当首先放在哪里。
- 你在设计一个第三方将会基于它进行构建的插件或扩展点，它必须保持稳定很多年。
- 你在架构层面上应用依赖倒置原则，并想检查倒置是否真的发生了。

## 何时不使用

- 在单个小模块或一个短命的脚本内部，在那里没有需要平衡的组件边界。
- 对于不易变的具体基础设施，例如一个语言运行时、一个日期库，或者一个多年未变的货币类型。当代码不变化时，既具体又稳定是无害的。
- 作为一个要去优化的目标。通过增加没有人需要的接口把每一个包都推向 D = 0，等于是有意地制造无用区。
- 当团队仍在探索领域、而组件边界每周都在移动时。等形态稳定下来之后再进行测量。

## 应用该原则

1. **画出组件图。** 大多数生态系统都能生成一张：工作区清单，诸如面向 TypeScript 的 dependency-cruiser 或 Madge 之类的导入扫描器，面向 .NET 的 NDepend，面向 Java 的 JDepend。你需要扇入、扇出，以及抽象类型与具体类型的数量。
2. **计算 I、A 和 D。** 按 D 排序，看一看排在最前面的几个。忽略任何你知道是不易变的东西。
3. **对于一个位于痛苦区中的组件**，问一问其中有什么在变化。把稳定的策略提取为该组件（或一个新的抽象组件）中的接口，并把易变的具体代码推进一个新的、被依赖得更少的、实现这些接口的组件中。依赖者转而使用这些接口。
4. **对于一个位于无用区中的组件**，要么删除未被使用的抽象，要么把它们合并到使用它们的组件中。
5. **用稳定依赖原则检查方向。** 在改动之后，每一个依赖都应当从一个更不稳定的组件指向一个更稳定的组件。如果一个抽象的组件依赖于一个具体的组件，那么这个抽象就在泄漏。
6. **随时间追踪 D。** 持续集成中的一条趋势线，可以在任何人感受到痛苦之前很久就抓住偏移。

## 误用与局限

这些度量指标很粗略。计算类的数量，会把一个十行的接口和一个两千行的抽象类同等对待，而 TypeScript 中的类型别名、函数和模块也无法整齐地对应到“抽象类”上。用这些数字来开启一次对话，而不是结束一次对话。

Martin 意义上的稳定性忽略了代码实际变化得有多频繁。一个扇入很高却从不变化的包不是问题；一个扇入不高、却每个冲刺都在变化的包可能才是问题。把依赖图的度量指标与来自版本控制的变化频率（每个包被修改的频繁程度）结合起来，可以得到一幅好得多的图景。

这条原则也可能把团队推向投机性的抽象：“因为这个包是稳定的”，就为每一个类都建立一个接口。这项代价是真实的，体现在间接层上，体现在更困难的代码导航上，体现在模拟一切的测试上。参见[你不会需要它](../你不会需要它/)。抽象应当来自改变行为的实际需要，而这通常是在第二个实现到来时才被发现的。

最后，SAP 关乎的是编译期和发布期的依赖。它没有直接谈及服务之间的运行时耦合，在那里，一个“稳定的”API 是通过版本控制和契约、而不是通过接口来保持稳定的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 被广泛使用的组件可以在不被编辑的情况下被扩展 | 更多的接口和间接层，所以代码更难跟踪 |
| 给出了一个客观的、可以自动化的信号（与主序列的距离） | 度量指标很粗略，容易被操纵或误读 |
| 把易变性集中在修改起来很廉价的叶子组件中 | 需要一个组合根来把具体的实现连接到抽象上 |
| 让架构的意图在包依赖图中变得可见 | 如果被当作一条规则而不是一种诊断手段来应用，会鼓励过早的抽象 |

核心矛盾在于灵活性与直接性之间。抽象为你换来了在不触及被广泛使用的代码的情况下改变行为的自由，而每当有人阅读代码时，它们都要让你付出一层间接的代价。SAP 告诉你这项代价在哪里值得付出：在那些所有东西都依赖于它们、并且仍在变化的组件中。在其他任何地方，朴素的具体代码通常是更好的选择。

## 相关模式

- [稳定依赖原则](../稳定依赖原则/)：定义了稳定性，并要求依赖指向它；SAP 补充说，稳定的组件应当是抽象的。
- [无环依赖原则](../无环依赖原则/)：第一条耦合原则；稳定性度量指标只有在一张没有环的图上才有意义。
- [依赖倒置原则](../依赖倒置原则/)：SDP 加上 SAP，就是应用于组件的 DIP。
- [开闭原则](../开闭原则/)：抽象的组件之所以可以在不被修改的情况下被扩展的原因。
- [共同闭包原则](../共同闭包原则/)：决定哪些类一起变化，从而共享一个组件。
- [插件模式](../插件模式/)：一个稳定的抽象宿主加上不稳定的具体插件，是最纯粹形式的 SAP。
- [低耦合](../低耦合/)：这些度量指标帮助衡量的更宽泛的目标。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 14 章“Component Coupling”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。介绍了包原则和度量指标。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，“Stability”，*C++ Report*，1997 年。
- Robert C. Martin，“Granularity”，*C++ Report*，1996 年。
- Robert C. Martin，“OO Design Quality Metrics: An Analysis of Dependencies”，1994 年。提出了不稳定性、抽象度和主序列的早期论文。
- Wikipedia，“Software package metrics”。<https://en.wikipedia.org/wiki/Software_package_metrics>
- Wikipedia，“Package principles”。<https://en.wikipedia.org/wiki/Package_principles>
- Adam Tornhill，*Your Code as a Crime Scene*，Pragmatic Bookshelf，2015 年。把来自版本控制的变化频率与结构分析结合起来，是对稳定性度量指标的一个有用补充。
