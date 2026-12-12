---
title: 数据网格
slug: 数据网格
category: data
kind: pattern
summary: 把分析数据交给产生它的业务领域，在一个共享的自助平台上把它作为有所有者的数据产品发布，并通过自动化的、联邦式的治理强制执行共同的规则。
aliases:
  - 面向领域的数据架构
  - Domain-oriented data architecture
tags:
  - data-architecture
  - domain-driven-design
  - governance
  - sociotechnical
related:
  - 数据湖
  - 数据湖仓
  - 限界上下文
  - 平台团队
  - 流对齐团队
  - 康威定律
  - 消费者驱动契约
  - 发布语言
---
# 数据网格

## 概要

数据网格是一种针对分析数据的社会技术方法，其中每一个业务领域都把它自己的数据作为产品来拥有、构建和提供，而不是把原始数据交给一个中心化的数据团队。一个共享的自助平台让发布一个数据产品变得廉价，而一个联邦式的治理小组设定少数几条全局规则，由平台自动地强制执行。它既是一次技术变革，同样也是一次组织变革。

## 别名

面向领域的数据架构（domain-oriented data architecture）。Zhamak Dehghani 在 2019 年任职于 Thoughtworks 时引入了这个术语。

## 意图

通过把数据的责任放在关于那些数据的知识所在的地方，让分析数据随着组织而扩展，同时让跨越各个领域的数据保持可发现、值得信任并且可以互操作。

## 问题

想象一家零售商，有一个由十二名工程师组成的中心化数据团队。他们拥有[数据湖](https://en.wikipedia.org/wiki/Data_lake)和数据仓库，而其他每一个团队都依赖于他们。结账团队改变了折扣的记录方式；三周之后，市场仪表板显示了一次并不真实的收入飙升，因为中心化的管道仍然在按照旧的格式进行解释。数据团队是从一位愤怒的高管那里得知这件事的。他们并不太了解结账领域，所以他们去问结账团队，而后者说这个变更写在发布说明里了。

与此同时，新数据集的请求队列长达两个月。履约团队希望为客服团队发布配送时间数据，但它必须经过中心化团队，而中心化团队必须了解“已送达”在履约的世界中意味着什么（交给承运人了？在门口扫描了？）。每一个新的数据源都会增加更多只有中心化团队才理解的管道，而这个团队招人的速度跟不上。

瓶颈是结构性的。理解数据的人（领域团队）并不在分析层面拥有它，而拥有它的人（中心化团队）并不理解它。给中心化团队增加工程师，或者购买一个更大的数据湖，都无法改变这一点。

## 背景与制约因素

- **领域知识是分散的。** “订单”、“发货”或“活跃客户”的含义存在于构建那些系统的团队之中。
- **中心化会产生一个瓶颈。** 位于每一个生产者和每一个消费者之间的一个团队会变成一个队列。
- **消费者需要一致性。** 跨越各个领域连接数据的分析人员需要共享的标识符、格式和质量保证。
- **自治会滋生分歧。** 没有共享的标准，去中心化的数据就会变成一片由不兼容的表组成的沼泽。
- **领域团队的数据技能和时间有限。** 要求每一个团队从零开始运行它自己的数据基础设施是不现实的。
- **合规是全局性的。** 隐私、保留和访问规则适用于各处，无论数据归谁所有。

## 解决方案

数据网格建立在 Dehghani 所描述的四条原则之上。

1. **领域所有权。** 分析数据由产生它或者最理解它的领域拥有，与[限界上下文](../限界上下文/)的边界对齐。结账团队拥有结账的分析数据，就像它拥有结账服务一样。
2. **数据即产品。** 每一个被发布的数据集都是一个*数据产品*，带有一个所有者、消费者、文档、一个模式、质量和新鲜度目标，以及一个版本策略。它应当是可发现的、可寻址的、值得信任的、自描述的、可互操作的并且是安全的。
3. **自助数据平台。** 一个[平台团队](../平台团队/)把存储、管道、目录、访问控制和监控作为铺好的道路来提供，使发布一个数据产品只需要几天，而不需要一名专门的数据工程师。
4. **联邦式的计算治理。** 来自各个领域和平台的代表就少数几条全局标准（标识符、个人数据的分类、互操作格式）达成一致，而平台用代码而不是通过评审会议来强制执行它们。

参与者有：

- **数据产品**：架构的单元。它把代码（管道）、数据、元数据和基础设施捆绑在一起，并暴露诸如表、文件或流之类的*输出端口*。
- **领域团队**：一个与它的运营服务一起拥有一个或多个数据产品的[流对齐团队](../流对齐团队/)。
- **平台**：开通数据产品、在一个目录中注册它们并运行策略检查的自助层。
- **治理小组**：一个定义全局策略的联邦式机构；它不拥有数据。
- **消费者**：读取输出端口的分析人员、数据科学家以及其他数据产品。

一个数据网格不是一项你可以安装的技术。你可以在一个数据仓库、一个[数据湖仓](../数据湖仓/)或者两者的混合之上实现它；决定性的变化在于谁拥有什么，以及标准如何被应用。

## 结构

```mermaid
flowchart TB
    subgraph Checkout domain
        CS[Checkout service] --> CDP[Data product: orders]
    end
    subgraph Fulfillment domain
        FS[Fulfillment service] --> FDP[Data product: shipments]
    end
    subgraph Customer domain
        CDP --> CX[Data product: customer lifetime value]
        FDP --> CX
    end
    PL[Self-serve platform: storage, catalog, policy engine] -.provisions and checks.-> CDP
    PL -.-> FDP
    PL -.-> CX
    GOV[Federated governance] -->|policies as code| PL
    CX --> AN[Analysts and dashboards]
```

每一个领域都根据它自己的系统发布数据产品。下游的领域把源对齐的产品组合成消费者对齐的产品，比如客户终身价值。平台开通每一个产品，并根据治理小组编写的策略检查每一次部署。没有人需要经过一个中心化的管道团队。

## 示例

计算治理意味着策略作为代码针对每一个数据产品的描述符运行。下面的 TypeScript 对一个数据产品契约、一组全局策略以及在一条策略失败时阻止发布的平台检查进行了建模。

```typescript
type Classification = "public" | "internal" | "personal" | "sensitive-personal";

interface Column {
  name: string;
  type: "string" | "int64" | "decimal" | "timestamp" | "boolean";
  classification: Classification;
  description: string;
}

interface OutputPort {
  name: string;
  kind: "table" | "stream" | "file";
  schemaVersion: string; // semantic version
  columns: Column[];
}

interface DataProduct {
  id: string;               // globally addressable, for example "checkout.orders"
  domain: string;
  owner: { team: string; email: string };
  description: string;
  outputPorts: OutputPort[];
  freshnessSloMinutes: number;
  retentionDays: number;
  inputs: string[];         // ids of upstream data products
}

interface PolicyResult { policy: string; passed: boolean; message?: string }
type Policy = (product: DataProduct) => PolicyResult;

// Global policies agreed by the federated governance group.
const policies: Policy[] = [
  (p) => ({
    policy: "has-owner",
    passed: p.owner.team.length > 0 && p.owner.email.includes("@"),
  }),
  (p) => ({
    policy: "id-is-domain-scoped",
    passed: p.id.startsWith(`${p.domain}.`),
    message: `id must start with "${p.domain}."`,
  }),
  (p) => {
    const personal = p.outputPorts.flatMap((port) => port.columns)
      .filter((c) => c.classification.endsWith("personal"));
    return {
      policy: "personal-data-retention",
      passed: personal.length === 0 || p.retentionDays <= 730,
      message: `products with personal data may retain at most 730 days (columns: ${personal.map((c) => c.name).join(", ")})`,
    };
  },
  (p) => ({
    policy: "customer-id-convention",
    passed: p.outputPorts.every((port) =>
      port.columns.every((c) => !/customer/i.test(c.name) || c.name === "customer_id"),
    ),
    message: "use the shared customer_id column name so products join across domains",
  }),
  (p) => ({
    policy: "documented-columns",
    passed: p.outputPorts.every((port) => port.columns.every((c) => c.description.trim().length >= 10)),
  }),
];

export function evaluate(product: DataProduct): PolicyResult[] {
  return policies.map((check) => check(product));
}

export async function publish(product: DataProduct, catalog: { register(p: DataProduct): Promise<void> }): Promise<void> {
  const failures = evaluate(product).filter((r) => !r.passed);
  if (failures.length > 0) {
    const detail = failures.map((f) => `- ${f.policy}${f.message ? `: ${f.message}` : ""}`).join("\n");
    throw new Error(`Data product ${product.id} violates governance policies:\n${detail}`);
  }
  await catalog.register(product);
}

// Usage: the checkout team publishes its orders product from its own repository's CI pipeline.
const orders: DataProduct = {
  id: "checkout.orders",
  domain: "checkout",
  owner: { team: "checkout", email: "checkout-team@example.com" },
  description: "One row per paid order, including discounts as applied at checkout.",
  freshnessSloMinutes: 15,
  retentionDays: 730,
  inputs: [],
  outputPorts: [{
    name: "orders_v2",
    kind: "table",
    schemaVersion: "2.1.0",
    columns: [
      { name: "order_id", type: "string", classification: "internal", description: "Checkout order identifier" },
      { name: "customer_id", type: "string", classification: "personal", description: "Shared customer key across domains" },
      { name: "discount_cents", type: "int64", classification: "internal", description: "Total discount applied at checkout" },
      { name: "paid_at", type: "timestamp", classification: "internal", description: "When payment was captured, UTC" },
    ],
  }],
};

await publish(orders, { register: async (p) => console.log(`registered ${p.id}`) });
```

策略很小，而这正是重点所在。治理拥有*什么*必须为真（个人数据有着有界的保留期，客户键共享一个名字）；平台在每一次变更时运行这些检查；领域团队决定其他的一切。`customer-id-convention` 规则是用于跨领域连接的一个[发布语言](../发布语言/)的例子。破坏性的模式变更会成为一个新的输出端口版本，消费者可以固定使用某个版本，很像针对 API 的[消费者驱动契约](../消费者驱动契约/)。

## 何时使用

- 你的组织有许多领域和团队，而一个中心化的数据团队已经成为了新数据集的瓶颈。
- 领域团队已经拥有了它们的运营服务，并且已经有了，或者能够培养出一些数据工程技能。
- 数据质量问题可以追溯到生产者改变了某些东西，而一个下游的中心化团队对它们进行了解释。
- 你可以资助一个真正的平台团队，为存储、管道、编目和访问控制构建铺好的道路。
- 领导层愿意改变所有权和激励机制，而不只是工具。

## 何时不使用

- 你的公司很小，只有一两个产品团队；一个运行良好、所有权清晰的单一数据仓库更廉价、更快。
- 领域团队没有能力或授权来拥有数据产品，所以“所有权”只会是名义上的。
- 没有自助平台，也没有为它准备的预算；要求每一个团队构建它自己的管道会产生一片支离破碎的沼泽。
- 你的主要问题是一个技术问题（缓慢的查询、存储代价）。数据网格解决的是组织层面的扩展，而不是引擎的性能。
- 强有力的中心化监管要求由一个单一的团队控制每一个数据集，而治理模型无法联邦化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了作为瓶颈的中心化团队 | 需要重大的组织变革以及高管的支持 |
| 数据由理解它的人拥有 | 领域团队要承担新的技能和值班职责 |
| 质量会提高，因为生产者要对消费者负责 | 如果平台很薄弱，就会在各个领域之间重复劳动 |
| 全局规则通过自动化被一致地应用 | 跨领域的一致性取决于治理是否真正就标准达成了一致 |
| 随着领域的数量而扩展 | 很难衡量成功；很容易给现有的孤岛改个名字，就称它为一个网格 |

核心矛盾在于自治与互操作性之间。把所有权推向领域，你就会得到速度和问责，但每一个领域都会以它自己的方式为数据建模，除非少数几条共享的标准能够站得住。把标准推得太远，你就以一个治理委员会的形式重新创造了中心化团队。让全局策略保持很少，让它们可以被执行，并在平台上进行投入，直到做正确的事情也是最容易的事情。

## 实现要点

- **从两三个领域开始。** 挑选有积极团队和真正消费者的生产者。在扩展平台之前先证明它。
- **区分源对齐的产品与消费者对齐的产品。** 源对齐的产品镜像一个领域的事实；消费者对齐的产品（聚合、特征）由需要它们的领域拥有。
- **像对待 API 一样对待输出端口。** 为模式设置版本，公布弃用，并让旧的版本在一个明确的时间窗口内保持可用。
- **发布服务水平目标。** 新鲜度、完整性和可用性目标让消费者可以决定是否依赖于一个产品。
- **不要把一个目录与一个网格混为一谈。** 一个目录让产品可以被找到；所有权和治理让它们值得信任。
- **注意[康威定律](../康威定律/)。** 数据产品会镜像团队的边界，所以划分得很糟糕的团队边界会产生划分得很糟糕的数据产品。
- **避免一个共享的中心化管道仓库。** 如果每一个领域的转换代码仍然存放在一个由一个团队拥有的仓库之中，所有权就并没有转移。

## 已知应用

- Zhamak Dehghani 与 Thoughtworks 的客户一起发展了这种方法，并在她 2019 年和 2020 年发表在 martinfowler.com 上的文章以及她 2022 年的书中记录了它。
- Microsoft 的云采用框架把数据网格指南作为它的云规模分析场景的一部分。
- 诸如 Databricks 和 Snowflake 之类的商业湖仓和数据仓库平台，发布了在它们的服务上实现数据产品和领域级别共享的参考资料。

## 相关模式

- [数据湖](../数据湖/)：数据网格所反对的那种中心化存储库；一个网格仍然可以使用按领域所有权进行分区的数据湖存储。
- [数据湖仓](../数据湖仓/)：自助平台的一个常见的存储和查询层。
- [限界上下文](../限界上下文/)：通常定义一个数据产品所属领域的领域驱动设计边界。
- [平台团队](../平台团队/)：构建自助数据平台的团队类型。
- [流对齐团队](../流对齐团队/)：拥有领域数据产品的团队类型。
- [康威定律](../康威定律/)：解释了为什么数据架构会遵循团队结构，而数据网格正是利用了这一观察。
- [发布语言](../发布语言/)：让产品可以互操作的共享标识符和格式。
- [消费者驱动契约](../消费者驱动契约/)：一种安全地演进输出端口模式的技术。

## 参考文献与延伸阅读

- Zhamak Dehghani，*Data Mesh: Delivering Data-Driven Value at Scale*，O'Reilly Media，2022 年。<https://www.oreilly.com/library/view/data-mesh/9781492092384/>
- Zhamak Dehghani，“How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh”，martinfowler.com，2019 年。<https://martinfowler.com/articles/data-monolith-to-mesh.html>
- Zhamak Dehghani，“Data Mesh Principles and Logical Architecture”，martinfowler.com，2020 年。<https://martinfowler.com/articles/data-mesh-principles.html>
- Microsoft，“What is a data mesh?”，云采用框架。<https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/scenarios/cloud-scale-analytics/architectures/what-is-data-mesh>
- Matthew Skelton 和 Manuel Pais，*Team Topologies*，IT Revolution，2019 年，关于一个网格所依赖的团队类型。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，关于限界上下文和发布语言。
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly Media，2022 年，其中把数据网格放在其他数据架构之中进行了讨论。<https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Wikipedia，“Data mesh”。<https://en.wikipedia.org/wiki/Data_mesh>
