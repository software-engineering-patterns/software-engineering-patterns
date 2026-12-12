---
title: 客户-供应商
slug: 客户-供应商
category: domain-driven-design
kind: pattern
summary: 一个上游团队（供应商）和一个下游团队（客户）约定，把下游的需求规划到上游的工作之中，并带有由客户编写、由供应商运行的自动化验收测试。
aliases:
  - 客户/供应商开发团队
  - 客户/供应商
  - Customer/Supplier Development Teams
  - Customer/Supplier
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - 上下文映射
  - 限界上下文
  - 遵奉者
  - 合作关系
  - 开放主机服务
  - 防腐层
  - 消费者驱动契约
  - 发布语言
---
# 客户-供应商

## 概要

客户-供应商描述了两个限界上下文之间的一种关系，其中一个依赖于另一个，而上游团队承诺服务于下游团队的需求。下游团队扮演一位客户的角色：它陈述需求，参与规划，并编写由上游团队作为其自身构建的一部分来运行的自动化验收测试。结果是一个[上游](https://en.wikipedia.org/wiki/Upstream_(software_development))团队可以自由地进行修改，只要它让客户的测试保持通过。

## 别名

客户/供应商开发团队（Customer/Supplier Development Teams），这是 Eric Evans 在 *Domain-Driven Design* 中使用的名字。上下文映射通常用“U”和“D”来标记两端，分别代表上游和下游。

## 意图

让两个团队之间的一个单向依赖变得显式而健康：给下游团队在上游团队的优先级上一个真正的发言权，并给上游团队一张安全网，在一次变更会破坏它的客户时告诉它。

## 问题

一家网上零售商把它的平台拆分为一个订购上下文和一个物流上下文，各自有它自己的团队。物流从一个由订购团队拥有的 API 读取订单数据。订购团队规划它自己的工作，每周发布，并把这个 API 视为它的上下文的一个实现细节。在一个迭代中，他们把 `deliveryAddress` 重命名为 `shippingAddress`，并让电话号码变成可选的，这两个变更对于订购来说都是合理的。物流团队在周一早上才发现这件事，当时标签打印机停止为需要电话号码的快递配送打印标签了。

物流团队请求一个他们为一家新承运商所需要的“地址已验证”标志。它进入了订购团队的待办列表，排在订购产品负责人更关心的二十个条目之后，并在那里待了一个季度。物流团队开始改为从一份每晚的数据库导出中抓取这个标志。

两个团队都没有恶意。问题在于依赖是真实而单向的，但规划、流程或工具中没有任何东西反映了这一点。下游团队没有发言权，而上游团队得不到警告。

## 背景与制约因素

- **依赖是单向的。** 物流需要订购；订购不需要物流。下游的成功取决于上游做出的决策。
- **上游团队有它自己的目标。** 它对它自己的产品负责人和用户负责，而下游只是许多利益相关方之一。
- **两个团队向一条共同的管理链汇报**，或者至少可以上报到同一个人。这让协商成为可能，而这很重要：没有它，这种关系就会退化为[遵奉者](../遵奉者/)。
- **上游的变更是不可避免的。** 上游的模型必须演进，而冻结它的接口会让它停滞不前。
- **人工协调无法扩展。** 会议和 wiki 页面无法在周五下午 4 点捕获一个被重命名的字段。
- **下游团队最了解它们的需求。** 只有客户才能准确地说出它依赖于什么。

## 解决方案

正式地建立这种关系，包括一个社会性的部分和一个技术性的部分。

在社会性的一面：

- **为角色命名。** 在[上下文映射](../上下文映射/)上记录哪个上下文是上游（供应商），哪个是下游（客户）。
- **一起规划。** 下游团队像一位客户那样参与上游团队的规划。它的请求与其他工作一起被排定优先级，而上游团队承诺它能够遵守的日期。
- **通过一个共同的权威进行上报。** 当优先级发生冲突时，由一位对两个团队都负有责任的经理或产品负责人来做决定，而不是让下游去乞求。

在技术性的一面：

- **由客户拥有的验收测试。** 下游团队编写自动化测试，准确地描述它在上游接口中依赖于什么：字段、含义、状态码、事件形态。Evans 要求这些测试被共同开发，并作为上游团队构建的一部分运行。如今这通常是用[消费者驱动契约](../消费者驱动契约/)来完成的。
- **供应商在每一次变更时都运行它们。** 一个失败的客户测试会像上游团队自己的测试一样阻止上游的合并。
- **下游的翻译保留在下游。** 客户把供应商的模型翻译为它自己的模型，常常是在一个薄的[防腐层](../防腐层/)或翻译器中，使它的模型不会屈从于每一个上游的细节。

参与者有**上游（供应商）团队和上下文**、**下游（客户）团队和上下文**、它们之间的**接口**（一个 API、事件或一个库）、由客户拥有的**验收测试套件**，以及**共同的规划和上报路径**。

它与相邻模式的不同之处：在一个[合作关系](../合作关系/)中，两个团队相互依赖，一荣俱荣、一损俱损；在客户-供应商中，依赖是单向的，而供应商可以在没有客户的情况下取得成功。在[遵奉者](../遵奉者/)中，下游依赖于一个不会迁就它的上游，所以它原样采用上游的模型。一个[开放主机服务](../开放主机服务/)是一个供应商在有许多客户、无法为每一个客户量身定制其接口时所构建的东西。

## 结构

```mermaid
flowchart LR
    subgraph Upstream["Ordering context (supplier, U)"]
        API[Orders API]
        CI[Supplier build pipeline]
    end
    subgraph Downstream["Shipping context (customer, D)"]
        Tests[Customer acceptance tests]
        Translator[Order translator]
        Model[Shipping model]
    end
    API -->|order data| Translator --> Model
    Tests -->|published to| CI
    CI -->|verifies| API
    Downstream -.->|requirements in planning| Upstream
```

数据通过订单 API 和一个下游翻译器从上游流向下游。测试以另一个方向流动：客户发布它的验收测试，而供应商的流水线在每一次变更时都针对真实的 API 运行它们。需求通过共同的规划流向上游。

## 示例

物流团队把它的期望编写为数据加上小的检查，放在一个它拥有并发布的包中。每一个用例都指明一个订购团队知道如何设置的提供者状态。

```typescript
// shipping-contracts/src/orders-api.contract.ts
// Owned by the Shipping team. Run by the Ordering team in CI.

export type ProviderState = "order ORD-1001 is paid and has a courier address" | "order ORD-404 does not exist";

export interface ContractCase {
  name: string;
  given: ProviderState;
  path: string;
  expectStatus: number;
  check?: (body: unknown) => string[]; // returns a list of problems, empty if fine
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function requireStrings(obj: unknown, path: string, fields: string[]): string[] {
  if (!isRecord(obj)) return [`${path} must be an object`];
  return fields.filter((f) => typeof obj[f] !== "string" || obj[f] === "").map((f) => `${path}.${f} must be a non-empty string`);
}

export const ordersApiContract: ContractCase[] = [
  {
    name: "paid order exposes what we need to print a courier label",
    given: "order ORD-1001 is paid and has a courier address",
    path: "/orders/ORD-1001",
    expectStatus: 200,
    check: (body) => {
      if (!isRecord(body)) return ["body must be an object"];
      const problems = [
        ...requireStrings(body, "order", ["id", "status"]),
        ...requireStrings(body.shippingAddress, "order.shippingAddress", ["line1", "city", "postalCode", "country", "phone"]),
      ];
      if (body.status !== "paid") problems.push("order.status must be 'paid'");
      if (!Array.isArray(body.lines) || body.lines.length === 0) problems.push("order.lines must be a non-empty array");
      return problems;
    },
  },
  { name: "unknown order returns 404", given: "order ORD-404 does not exist", path: "/orders/ORD-404", expectStatus: 404 },
];
```

注意这个契约没有检查什么。它忽略了每一个物流不使用的字段，所以订购团队可以添加、重命名或移除任何其他东西，而无需询问。这正是关键所在：测试编码的是客户真实的依赖，而不是供应商的整个模型。

订购团队在它自己的流水线中针对它的真实 API 运行客户的用例。这里的一次失败会阻止合并。

```typescript
// ordering-service/test/customer-contracts.test.ts
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ordersApiContract, type ProviderState } from "@shop/shipping-contracts";
import { startOrdersApi, type RunningApi } from "../src/server.js";
import { seed } from "./fixtures.js";

const states: Record<ProviderState, () => Promise<void>> = {
  "order ORD-1001 is paid and has a courier address": () => seed.paidOrder("ORD-1001", { phone: "+1 503 555 0100" }),
  "order ORD-404 does not exist": async () => {},
};

let api: RunningApi;
before(async () => { api = await startOrdersApi({ port: 0, database: "memory" }); });
after(async () => { await api.stop(); });

for (const contractCase of ordersApiContract) {
  test(`customer Shipping: ${contractCase.name}`, async () => {
    await api.reset();
    await states[contractCase.given]();
    const response = await fetch(new URL(contractCase.path, api.baseUrl));
    assert.equal(response.status, contractCase.expectStatus);
    if (contractCase.check) assert.deepEqual(contractCase.check(await response.json()), []);
  });
}
```

在下游一侧，一个小的翻译器把供应商的表示转换为物流自己的模型，使物流模型不依赖于订购的命名。

```typescript
// shipping-service/src/ordering-translator.ts
export interface ShipmentRequest {
  reference: string;
  recipient: { street: string; city: string; postcode: string; countryCode: string; phone: string };
  itemCount: number;
}

interface OrdersApiOrder {
  id: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string; phone: string };
  lines: { quantity: number }[];
}

export async function fetchShipmentRequest(baseUrl: string, orderId: string): Promise<ShipmentRequest> {
  const response = await fetch(new URL(`/orders/${encodeURIComponent(orderId)}`, baseUrl));
  if (!response.ok) throw new Error(`Ordering returned ${response.status} for ${orderId}`);
  const order = (await response.json()) as OrdersApiOrder;
  const a = order.shippingAddress;
  return {
    reference: order.id,
    recipient: { street: a.line1, city: a.city, postcode: a.postalCode, countryCode: a.country, phone: a.phone },
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
  };
}
```

有了这些，问题陈述中被重命名的地址字段会让订购团队的构建失败，并给出一条指明物流团队和该字段的消息。然后订购团队可以保留旧的名字，在它旁边添加新的名字，或者在合并之前与物流团队沟通。

## 何时使用

- 一个上下文明显依赖于另一个上下文，而上游并不依赖于下游。
- 两个团队都位于一个可以裁决优先级的共同管理结构之下，所以上游有真正的动力去服务下游。
- 上游接口的变化足够频繁，以至于未经通知的破坏是一个真实的风险。
- 下游有特定的需求（新的字段、新的事件），必须按照一个可预测的时间表纳入上游的计划。
- 上游只有少数几个下游团队，所以按客户编写的测试和参与规划是负担得起的。

## 何时不使用

- 当上游是一个外部供应商，或者一个没有动力帮助你的团队时。为[遵奉者](../遵奉者/)做好计划，或者用一个[防腐层](../防腐层/)保护自己。
- 当两个团队相互依赖时。那是一个[合作关系](../合作关系/)，带有双向的共同规划和集成。
- 当上游服务于许多消费者时。为每一个消费者量身定制变得不可能；发布一个带有[发布语言](../发布语言/)的[开放主机服务](../开放主机服务/)，并只用消费者契约来了解哪些东西正在被使用。
- 当两个上下文共享一个由两个团队共同拥有的、小的、相同的模型时。那是一个[共享内核](../共享内核/)。
- 当下游的需求微不足道并且很稳定时，一个带有良好发布说明的带版本接口可能就是你所需要的全部。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 下游在上游的优先级上得到了真正的发言权 | 上游团队承担了额外的规划和测试维护工作 |
| 破坏性的变更在发布之前就在供应商的构建中被捕获 | 客户测试可能会过度规定，并拖慢供应商 |
| 供应商可以在经过测试的契约之内自由地重构 | 依赖于组织的善意以及一条共同的上报路径 |
| 让依赖及其方向在上下文映射上变得显式 | 无法扩展到一个供应商对应许多客户的情况 |
| 共享的测试记录了集成实际上依赖于什么 | 提供者状态和测试夹具必须跨团队进行维护 |

核心矛盾在于供应商演进的自由与客户对稳定性的需求之间。没有这个模式，供应商拥有完全的自由，而客户承受每一次破坏。有了写得很糟糕、对一切都进行断言的客户测试，客户得到了稳定性，而供应商被冻结了。解决方案在于精确：客户测试应当只对客户实际使用的东西进行断言，而规划应当涵盖新的需求，而不是旧的需求。这样做的话，双方都能得到他们想要的大部分东西，而剩下的冲突会交给他们之上的共同权威，那才是它们应该去的地方。

## 实现要点

- **测试就是契约。** Evans 最初的表述以客户帮助编写、供应商运行的自动化验收测试为中心。[消费者驱动契约](../消费者驱动契约/)是在服务接口层面上的同一个思想；诸如 Pact 之类的工具自动化了在流水线之间交换契约和验证结果。
- **提供者状态。** 给每一个用例一个命名的前提条件，供应商知道如何设置它。这让客户的测试保持可读，并让供应商可以自由地修改它的测试夹具。
- **对使用进行断言，而不是对形态进行断言。** 只检查下游读取的字段。在下游一侧使用一个[容错读取者](../容错读取者/)与窄的契约很搭配。
- **设定版本并进行弃用。** 当供应商必须破坏一个契约时，使用[API 版本控制](../api-版本控制/)或者一次扩展与收缩迁移，并与客户约定一个截止日期。
- **当心滑入遵奉者。** 如果客户的请求不再被兑现，关系就已经改变了。更新上下文映射，并考虑在上游的模型渗入你的模型之前增加一个防腐层。
- **团队拓扑。** 这个模式很好地对应于一个消费一个平台或另一个流对齐团队的流对齐团队。用 *Team Topologies* 的术语来说，这种关系常常从协作开始，然后稳定为“X 即服务”。

## 相关模式

- [上下文映射](../上下文映射/)：上游和下游角色被记录的地方。
- [限界上下文](../限界上下文/)：这个模式所描述的关系中的单位。
- [遵奉者](../遵奉者/)：当上游不愿意迁就下游时，下游退而求其次的做法。
- [合作关系](../合作关系/)：两个团队之间的相互依赖，与单向依赖相对。
- [开放主机服务](../开放主机服务/)：当供应商有许多客户时的选择。
- [防腐层](../防腐层/)：把供应商的模型挡在客户的模型之外的下游翻译。
- [消费者驱动契约](../消费者驱动契约/)：由客户拥有的验收测试的现代机制。
- [发布语言](../发布语言/)：一个供应商可以向它所有的客户提供的、有良好文档记录的交换格式。
- [共享内核](../共享内核/)：对一个小的共享模型的共同所有权，当依赖是相互的、概念是相同的时候的一种替代方案。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”，“Customer/Supplier Development Teams”一节。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Dog Ear Publishing，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。与遵奉者、防腐层和开放主机服务一起讨论了客户-供应商。
- Ian Robinson，“Consumer-Driven Contracts: A Service Evolution Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/articles/consumerDrivenContracts.html>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- DDD Crew，“Context Mapping”，GitHub。<https://github.com/ddd-crew/context-mapping>
- Pact 文档。<https://docs.pact.io/>
