---
title: 上下文映射
slug: 上下文映射
category: domain-driven-design
kind: pattern
summary: 记录每一个限界上下文以及它们之间实际存在的关系，包括谁依赖于谁，以及模型是如何被翻译的。
aliases:
  - 上下文映射绘制
  - Context Mapping
tags:
  - domain-modeling
  - strategic-design
  - integration
  - team-organization
related:
  - 限界上下文
  - 通用语言
  - 防腐层
  - 共享内核
  - 客户-供应商
  - 遵奉者
  - 开放主机服务
  - 发布语言
---
# 上下文映射

## 概要

上下文映射是对一个系统所涉及的所有[限界上下文](../限界上下文/)以及它们之间关系的描述：哪个上下文在上游，哪个在下游，模型在哪里被共享，在哪里被翻译，以及各个团队如何合作。它按照疆域的实际样子而不是任何人希望的样子来记录它。它通常是一张图，加上为每一个关系写的几句话，而且越来越多地是一个可以被测试检查的、机器可读的文件。

## 别名

上下文映射绘制（context mapping），这个名字指的是绘制和维护这张地图的活动。

## 意图

让模型之间的边界，以及跨越那些边界的政治和技术关系变得显式，使团队可以看到翻译发生在哪里、谁可以修改什么，以及哪些风险来自于依赖其他团队。

## 问题

一家物流公司有十几个团队。每一个团队都在自己的领域内做了很好的建模工作。然后一个提供当日达配送的项目涉及到了订单、路线规划、车队、计费以及一个第三方地图提供商，而没有人能回答一些简单的问题。路线规划是直接使用订单团队的 `Address` 类，还是使用它自己的？如果订单团队重命名了一个字段，谁会出问题？车队的 API 是路线规划可以要求修改的东西，还是它必须接受现有的样子？地图提供商的数据模型是否正在渗透到路线规划的代码之中？

答案是存在的，但分散在人们的脑子里。其中一些是错误的。路线规划团队相信它与车队团队有一个在下个季度得到一个新字段的约定；车队团队从未听说过这件事。计费团队悄悄地导入了一个来自订单团队的库，所以它的耦合程度远远超过任何人的想象。每一个团队的模型在内部都是一致的，但系统作为一个整体却是一片未经测绘的地貌，而集成项目总是被同样的隐藏依赖绊倒。

问题不在于边界本身。而在于它们的性质是不可见的，所以规划、估算和风险评估都建立在猜测之上。

## 背景与制约因素

- **上下文并不是独立的。** 真实的系统需要来自彼此的数据和行为，所以每一条边界都有一个跨越它的关系。
- **关系部分是技术性的，部分是组织性的。** 你是否能够要求另一个团队做出修改，取决于优先级、预算和权力，而不仅仅是 API。
- **上游的决策会波及下游。** 一个被其他上下文依赖的上下文会塑造它们，无论双方是否承认这一点。
- **诚实的地图让人不舒服。** 承认“我们遵奉于 ERP 系统”或者“这一部分是一个大泥球”可能会让人觉得是在承认失败。
- **地图会变得陈旧。** 边界和关系会随着重组、新的供应商和重构而变化。
- **人们需要一套描述关系的共享词汇。** 没有为各种关系起的名字，每一次讨论都要从零开始。

## 解决方案

Evans 的处方，用另一种说法来表述就是：识别每一个起作用的模型，并给每一个限界上下文一个名字，作为[通用语言](../通用语言/)的一部分。然后描述它们之间的接触点，为任何通信勾勒出显式的翻译，并突出显示任何共享。绘制现有的地形；之后再着手进行改造。

每一个关系都有一个方向。**上游**上下文影响下游上下文：它的变更可能会破坏下游或者迫使下游做出变更。**下游**上下文依赖于它。Evans 的关系模式目录，在他 2015 年的 *Domain-Driven Design Reference* 中得到了扩展，为常见的形态提供了名字：

- **[合作关系](../合作关系/)**：两个团队一荣俱荣、一损俱损，所以他们紧密地协调规划和集成。
- **[共享内核](../共享内核/)**：两个上下文共享模型的一个小的、经过明确约定的部分，只有在两个团队都同意的情况下才能修改。
- **[客户-供应商](../客户-供应商/)**：下游团队的需求在上游团队的规划中得到考虑，带有协商的优先级和验收测试。
- **[遵奉者](../遵奉者/)**：下游团队原样采用上游的模型，因为它没有影响它的筹码，而翻译又不值得付出代价。
- **[防腐层](../防腐层/)**：下游团队构建一个翻译层，把上游的模型挡在它自己的模型之外。
- **[开放主机服务](../开放主机服务/)**：上游上下文向所有的消费者提供一个定义明确的协议，而不是定制的集成。
- **[发布语言](../发布语言/)**：一种有文档记录的共享交换格式（常常与开放主机服务一起使用），例如一个行业模式。
- **[各行其道](../各行其道/)**：上下文根本不进行集成，因为收益不足以证明代价是合理的。
- **[大泥球](../大泥球/)**：系统中一个带有混杂的、不一致的模型的部分；围绕它划定一条边界，并且不要让它蔓延。

参与者有上下文、负责的团队、关系（每一个都有方向和模式），以及集成机制（API、事件、共享库、翻译器）。地图本身就是产物，被保存在团队能够看到它的地方。

## 结构

```mermaid
flowchart LR
    Orders["Orders (core)"]
    Routing["Routing (core)"]
    Fleet["Fleet"]
    Billing["Billing"]
    Maps["Mapping provider (external)"]
    ERP["Legacy ERP"]

    Orders -- "U / D: Open Host Service + Published Language" --> Routing
    Fleet -- "U / D: Customer-Supplier" --> Routing
    Maps -- "U / D: Anti-Corruption Layer in Routing" --> Routing
    Orders -- "U / D: Shared Kernel (Money, Address)" --- Billing
    ERP -- "U / D: Conformist" --> Billing
```

箭头从上游指向下游。每一个标签都写明了关系模式，并在有用的地方写明了翻译位于何处。这张地图让人一眼就能看出，路线规划有三个上游依赖，并用一个防腐层保护自己免受外部提供商的影响，而计费遵奉于 ERP，这是一个值得讨论的已知风险。它是一幅活的草图，而不是一份正式的规范；Brandolini 的建议是画出今天真实的样子，包括所有的缺陷。

## 示例

一张放在 wiki 上的图会腐烂。如今许多团队把地图作为数据保存在仓库之中，根据它渲染图表，并增加一个架构测试，当代码增长出一个地图没有声明的依赖时让它失败。这个示例用 TypeScript 展示了这种方法。

```typescript
// architecture/context-map.ts
export type ContextName = "orders" | "routing" | "fleet" | "billing" | "mapsProvider" | "erp";

export type Relationship =
  | { kind: "partnership"; between: [ContextName, ContextName] }
  | { kind: "sharedKernel"; between: [ContextName, ContextName]; sharedModule: string }
  | { kind: "customerSupplier"; upstream: ContextName; downstream: ContextName }
  | { kind: "conformist"; upstream: ContextName; downstream: ContextName }
  | { kind: "anticorruptionLayer"; upstream: ContextName; downstream: ContextName; translatorModule: string }
  | { kind: "openHostService"; upstream: ContextName; downstream: ContextName; publishedLanguage?: string }
  | { kind: "separateWays"; between: [ContextName, ContextName] };

export interface BoundedContextInfo {
  owner: string;
  subdomain: "core" | "supporting" | "generic";
  external?: boolean;
}

export const contexts: Record<ContextName, BoundedContextInfo> = {
  orders: { owner: "team-checkout", subdomain: "core" },
  routing: { owner: "team-dispatch", subdomain: "core" },
  fleet: { owner: "team-fleet", subdomain: "supporting" },
  billing: { owner: "team-finance", subdomain: "supporting" },
  mapsProvider: { owner: "vendor", subdomain: "generic", external: true },
  erp: { owner: "it-operations", subdomain: "generic", external: true },
};

export const relationships: Relationship[] = [
  { kind: "openHostService", upstream: "orders", downstream: "routing", publishedLanguage: "orders-events-v2" },
  { kind: "customerSupplier", upstream: "fleet", downstream: "routing" },
  { kind: "anticorruptionLayer", upstream: "mapsProvider", downstream: "routing", translatorModule: "routing/acl/maps" },
  { kind: "sharedKernel", between: ["orders", "billing"], sharedModule: "shared-kernel/money-address" },
  { kind: "conformist", upstream: "erp", downstream: "billing" },
];
```

一个小函数根据地图回答“上下文 A 可以依赖于上下文 B 吗？”，而一个架构测试针对真实的导入图运行它。导入图来自于一个诸如依赖分析器之类的工具；这里它被直接传入。

```typescript
// architecture/check-dependencies.ts
import { relationships, type ContextName, type Relationship } from "./context-map";

export interface ImportEdge {
  fromContext: ContextName;
  toContext: ContextName;
  fromFile: string;
}

function permits(rel: Relationship, edge: ImportEdge): boolean {
  switch (rel.kind) {
    case "partnership":
    case "sharedKernel":
      return rel.between.includes(edge.fromContext) && rel.between.includes(edge.toContext);
    case "anticorruptionLayer":
      // Only the translator module may touch the upstream model.
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext
        && edge.fromFile.startsWith(rel.translatorModule);
    case "customerSupplier":
    case "conformist":
    case "openHostService":
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext;
    case "separateWays":
      return false;
  }
}

export function undeclaredDependencies(edges: ImportEdge[]): ImportEdge[] {
  return edges.filter(
    (edge) => edge.fromContext !== edge.toContext && !relationships.some((rel) => permits(rel, edge)),
  );
}

export function toMermaid(): string {
  const lines = ["flowchart LR"];
  for (const rel of relationships) {
    if ("upstream" in rel) lines.push(`  ${rel.upstream} -- "${rel.kind}" --> ${rel.downstream}`);
    else lines.push(`  ${rel.between[0]} -- "${rel.kind}" --- ${rel.between[1]}`);
  }
  return lines.join("\n");
}
```

这个测试把地图变成了一道护栏。当路线规划中的某个人在防腐层之外导入了地图提供商的 SDK 类型，或者计费开始调用车队时，构建会失败，并给出一条说明缺少了哪个关系的消息。

```typescript
// architecture/context-map.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { undeclaredDependencies, type ImportEdge } from "./check-dependencies";

test("code dependencies match the context map", () => {
  const edges: ImportEdge[] = [
    { fromContext: "routing", toContext: "orders", fromFile: "routing/inbound/order-events.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/acl/maps/geocoder.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/domain/route-planner.ts" },
    { fromContext: "billing", toContext: "fleet", fromFile: "billing/fuel-surcharge.ts" },
  ];

  const violations = undeclaredDependencies(edges).map((e) => `${e.fromFile} -> ${e.toContext}`);

  assert.deepEqual(violations, [
    "routing/domain/route-planner.ts -> mapsProvider", // provider model leaking past the ACL
    "billing/fuel-surcharge.ts -> fleet",              // relationship nobody declared
  ]);
});
```

这个测试有意地带着失败来展示，使你可以看到它捕获了什么。每一次违规都是一次对话的开端，而不是一个缺陷：要么代码是错误的，要么地图已经过时，而团队需要就一个新的关系达成一致。这才是一张上下文映射真正的价值。它把隐式的依赖变成了显式的决策。

## 何时使用

- 存在不止一个限界上下文，尤其是当它们由不同的团队拥有时。
- 你正在规划一个集成项目、一次迁移或一次分解，并需要知道风险和翻译代价在哪里。
- 新的团队成员、架构师或经理不断地问“谁依赖于谁？”
- 你与外部系统或遗留系统进行集成，并需要决定是遵奉、翻译还是保持分离。
- 团队之间对于谁为谁修改什么有着隐藏的或有争议的约定。

## 何时不使用

- 一个只有一个限界上下文的单团队系统；没有什么需要绘制的。
- 作为一张忽视当前状态的目标架构图。从一张今天的诚实地图开始，然后如果你需要的话，再画一张单独的未来地图。
- 作为一个由一个单独的架构小组维护的重量级企业产物。一张负责的团队不去编辑的地图很快就会过时。
- 作为交谈的替代品。地图记录约定；它并不创造约定。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让耦合和翻译点变得可见 | 需要付出努力才能诚实地构建并保持其更新 |
| 为团队提供了关系类型的共享名称 | 组织的现实可能很难写下来 |
| 揭示诸如对易变的上游的遵奉依赖之类的风险 | 图表过度简化了那些因功能而异的关系 |
| 指导关于防腐层、共享内核和团队结构的决策 | 一张陈旧的地图比没有地图更具误导性 |
| 当作为代码保存时可以被自动检查 | 机器检查的地图需要能理解你的模块布局的工具 |

核心矛盾在于准确性与代价之间。一张上下文映射只有在它说出真相时才有用，包括关于权力和遗留系统的令人不舒服的真相，而真相在不断变化。让地图保持小巧、靠近代码、由地图上的团队拥有，并在每一次关系发生变化时进行审查。一张粗略但最新的地图胜过一张精确但过时的地图。

## 实现要点

- **绘制现状，而不是应该的样子。** Evans 对此说得很明确：首先描述现有的地形，之后再规划改造。
- **为每一个关系记录方向。** “U”和“D”标签（上游和下游）是最有用的单个注解。
- **标注翻译点。** 显示一个[防腐层](../防腐层/)位于何处，以及一种[发布语言](../发布语言/)在何处被使用。
- **也要注解团队关系。** 客户-供应商和遵奉者描述的既是代码，也是团队动态。如果一个关键的上游没有响应，地图应当说明这一点。
- **与子域分类结合起来。** 把上下文标记为核心、支撑或通用（参见[核心域](../核心域/)）可以显示出遵奉关系在哪里是可以接受的，在哪里是危险的。
- **使用工作坊。** 有来自每一个团队的代表参加的上下文映射会议，常常在[事件风暴](../事件风暴/)之后进行，可以快速地揭示关系。
- **工具是存在的。** Context Mapper 为上下文映射提供了一种领域特定语言，并能生成图表；DDD Crew 发布了一份免费的上下文映射速查表。

## 已知应用

- Evans 的 *Domain-Driven Design* 与关系模式一起引入了上下文映射；2015 年的 *Domain-Driven Design Reference* 把合作关系和大泥球加入了目录。
- Alberto Brandolini 在 InfoQ 上的文章把上下文映射推广为一项实用的、适合工作坊的活动。
- Context Mapper，一个开源的建模框架，为上下文映射提供了一种 DSL（领域特定语言），并根据它生成图表。
- DDD Crew 在 GitHub 上的 context-mapping 仓库提供了一张被广泛使用的关系模式参考卡片。

## 相关模式

- [限界上下文](../限界上下文/)：地图的节点。
- [通用语言](../通用语言/)：上下文名称和关系名称成为共享词汇的一部分。
- [防腐层](../防腐层/)：一种翻译外来模型的下游关系。
- [共享内核](../共享内核/)：一种两个上下文共同拥有模型的一小部分的关系。
- [客户-供应商](../客户-供应商/)：一个为下游的需求进行规划的上游团队。
- [遵奉者](../遵奉者/)：一个原封不动地采用上游模型的下游团队。
- [开放主机服务](../开放主机服务/)和[发布语言](../发布语言/)：一个向所有消费者提供一种协议和格式的上游。
- [各行其道](../各行其道/)和[合作关系](../合作关系/)：不进行集成与完全协调这两个极端。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Alberto Brandolini，“Strategic Domain Driven Design with Context Mapping”，InfoQ，2009 年。<https://www.infoq.com/articles/ddd-contextmapping/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
- DDD Crew，“Context Mapping”，GitHub。<https://github.com/ddd-crew/context-mapping>
- Context Mapper 文档，“Context Map”。<https://contextmapper.org/docs/context-map/>
- Microsoft，“Use domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
