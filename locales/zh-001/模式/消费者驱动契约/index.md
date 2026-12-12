---
title: 消费者驱动契约
slug: 消费者驱动契约
category: microservices
kind: pattern
summary: 让每一个消费者以可执行测试的形式，准确地说明它需要从一个提供者那里得到什么，并让提供者在发布之前在它自己的构建中验证所有这些期望。
aliases:
  - 消费者驱动的契约测试
  - CDC
  - Consumer-Driven Contract Testing
tags:
  - testing
  - api-evolution
  - microservices
  - continuous-delivery
  - integration
related:
  - 容错读取者
  - api-版本控制
  - 客户-供应商
  - 测试桩
  - 测试替身
  - 持续交付
  - 开放主机服务
  - 扩展与收缩
---
# 消费者驱动契约

## 概要

使用消费者驱动契约时，一个服务的每一个消费者都会把它发出的请求以及它所依赖的响应部分写下来，作为一份由它自己的测试产生的机器可读契约。提供者在它的构建流水线中，针对它真实的实现运行每一个消费者的契约。这样，提供者在部署之前就知道一次变更是否会破坏任何人，并且可以自由地改变任何没有被消费者使用的东西。

## 别名

消费者驱动的契约测试（consumer-driven contract testing），即 CDC。在工具中，单个的契约文件常常被称为一个“pact”，这个名字来自使用最广泛的那个工具。

## 意图

给一个提供者一幅关于它的消费者实际如何使用它的准确的、可执行的图景，使它可以快速而安全地演进它的接口，而无需端到端测试环境或步调一致的发布。

## 问题

你的库存服务暴露了 `GET /v2/stock/{sku}`。有五个服务调用它：结账、店面、仓库仪表板、一个补货作业以及市场商品源。库存团队希望重构响应，因为现在库存被分散在多个仓库中，扁平的 `available` 字段已经不再有意义。

他们可以改变哪些字段？没有人知道。OpenAPI 文档列出了提供者产生的每一个字段，而这并没有说明消费者读取的是哪些字段。团队在聊天中四处询问。三个团队回答了；两个团队很忙。他们在一个星期二发布了，而市场商品源（结果发现它读取了 `available` 以及没有文档记录的 `lastCountedAt`）开始向一个合作伙伴发布零库存。

通常的修复方法是建立一个共享的端到端环境，在那里所有六个服务被一起部署，并针对它们运行一套集成测试。那个环境缓慢、不稳定，并且不断地被别人完成了一半的变更所破坏。那里的测试会在几天之后告诉你某个东西出了问题，却不会告诉你是谁或者为什么。更糟糕的是，它们会把团队推回到一起发布的老路上，而那正是你转向微服务时想要摆脱的东西。

## 背景与制约因素

- **提供者看不到它的消费者的代码。** 它的文档描述的是它提供了什么，而不是什么被使用了。
- **消费者使用不同的子集。** 每一个消费者依赖于少数几个字段和少数几个行为；合在一起，它们依赖于接口的大部分，但没有任何一个单独的消费者是这样的。
- **独立部署是目标。** 任何需要把一切都一起部署的安全网都会破坏这个目标。
- **端到端测试代价高昂。** 它们运行缓慢，难以保持稳定，并且不善于定位故障。
- **模拟会漂移。** 一个针对它自己手写的提供者桩进行测试的消费者，可以永远通过测试，而真实的提供者早已改变了。
- **团队需要的是一次对话，而不仅仅是一道关卡。** 一次契约失败应当在两个具名的团队之间开启一次讨论，而不是莫名其妙地阻塞一次发布。

## 解决方案

把每一个消费者的期望变成一个双方都针对它进行测试的工件。

1. **消费者编写交互测试**，针对提供者的一个桩。每一个测试描述一个请求、它所假定的提供者状态（“SKU TOOL-0042 有 12 件”），以及消费者所需要的最小响应。运行这些测试会执行消费者真实的客户端代码，并把交互记录为一个契约文件。
2. **契约被共享**，通过一个代理或仓库，并带有消费者的版本和分支标签。
3. **提供者验证每一份契约**，在它自己的构建中：一个验证器在把提供者置于指定的状态之后，针对真实的提供者重放每一个被记录的请求，并检查响应是否满足消费者的期望。
4. **部署受到把关**，依据验证结果。在任何一方部署之前，它都会询问它即将发布的版本是否与目标环境中已经在运行的版本兼容。

在 2006 年描述了这个模式的 Ian Robinson 区分了三种契约。提供者契约是提供者所提供的东西，完整而权威。消费者契约是一个消费者所依赖的那一部分，它在设计上就是不完整的。消费者驱动的契约是所有消费者契约的并集，它准确地告诉提供者它必须遵守哪些义务。在那个并集之外的任何东西都可以自由地改变。

参与者有：

- **消费者**：拥有它的期望以及产生这些期望的测试。
- **提供者**：拥有实现，并针对每一份契约运行验证。
- **契约**：被记录的交互：请求、提供者状态以及响应匹配器。
- **代理**：按版本存储契约和验证结果，并回答“部署是安全的吗？”
- **提供者状态**：具名的设置钩子，把提供者的数据置于每一次交互所假定的情形中。

这个模式与[容错读取者](../容错读取者/)自然地搭配。一个容错读取者忽略它不使用的东西；一份消费者驱动的契约则公布它确实使用的东西。两者一起，让一个提供者可以满怀信心地改变消费者契约并集之外的任何东西。消费者驱动的契约也不同于由提供者驱动的、基于模式的检查（根据一个 OpenAPI 文档校验响应），后者确认提供者与它自己的描述相符，却完全没有说明消费者需要什么。并且它们是对[API 版本控制](../api-版本控制/)的补充：契约告诉你一次变更何时会对某个人造成破坏，而版本控制是一种无论如何都要交付它的方式。

## 结构

```mermaid
sequenceDiagram
    participant CT as Consumer test suite
    participant Stub as Provider stub
    participant B as Contract broker
    participant PV as Provider verifier
    participant P as Real provider
    CT->>Stub: exercise client code
    Stub-->>CT: canned responses
    CT->>B: publish contract (consumer version)
    PV->>B: fetch contracts for relevant consumer versions
    PV->>P: set provider state, replay each request
    P-->>PV: real responses
    PV->>B: publish verification result
    Note over B: can-i-deploy checks the compatibility matrix
```

消费者的测试针对一个根据它们所声明的期望生成的桩运行，所以消费者一侧保持快速和隔离。同样的期望变成了契约。在提供者一侧，验证器拉取每一份相关的契约，并针对真实的服务重放它。代理记录哪些消费者版本与哪些提供者版本兼容，而部署流水线会查询那个矩阵。

## 示例

这个示例使用 Pact JS（TypeScript 最常见的实现），配合 Node 内置的测试运行器。首先是消费者的客户端，它被编写成一个只读取两个字段的容错读取者：

```typescript
// checkout/src/inventory-client.ts
export interface StockLevel {
  sku: string;
  available: number;
}

export class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async stockFor(sku: string): Promise<StockLevel | null> {
    const response = await fetch(`${this.baseUrl}/v2/stock/${encodeURIComponent(sku)}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { sku?: unknown; available?: unknown };
    if (typeof body.sku !== "string" || typeof body.available !== "number") {
      throw new Error("unreadable stock response");
    }
    return { sku: body.sku, available: body.available };
  }
}
```

消费者测试声明交互，并针对 Pact 的模拟服务器运行真实的客户端。当测试通过时，Pact 会写出契约文件。

```typescript
// checkout/test/inventory-client.pact.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PactV3, MatchersV3 } from "@pact-foundation/pact";
import { InventoryClient } from "../src/inventory-client.js";

const { integer, string } = MatchersV3;

const pact = new PactV3({
  consumer: "checkout",
  provider: "inventory",
  dir: path.resolve("pacts"),
});

describe("InventoryClient contract", () => {
  it("reads the available quantity for a stocked SKU", async () => {
    pact
      .given("SKU TOOL-0042 has 12 units available")
      .uponReceiving("a stock request for a stocked SKU")
      .withRequest({ method: "GET", path: "/v2/stock/TOOL-0042", headers: { Accept: "application/json" } })
      .willRespondWith({
        status: 200,
        headers: { "Content-Type": "application/json" },
        body: { sku: string("TOOL-0042"), available: integer(12) }, // only what checkout reads
      });

    await pact.executeTest(async (mockServer) => {
      const stock = await new InventoryClient(mockServer.url).stockFor("TOOL-0042");
      assert.deepEqual(stock, { sku: "TOOL-0042", available: 12 });
    });
  });

  it("treats an unknown SKU as absent", async () => {
    pact
      .given("SKU NOPE-0000 does not exist")
      .uponReceiving("a stock request for an unknown SKU")
      .withRequest({ method: "GET", path: "/v2/stock/NOPE-0000", headers: { Accept: "application/json" } })
      .willRespondWith({ status: 404 });

    await pact.executeTest(async (mockServer) => {
      assert.equal(await new InventoryClient(mockServer.url).stockFor("NOPE-0000"), null);
    });
  });
});
```

匹配器很重要。`integer(12)` 的意思是“任何整数，例如 12”，所以提供者可以返回 7 而不会让验证失败。负载只列出了 `sku` 和 `available`；提供者可以添加、重命名或移除任何其他字段，而不会破坏结账的契约。

在提供者一侧，库存团队的流水线针对一个在本地运行的实例验证每一份相关的契约：

```typescript
// inventory/test/verify-contracts.test.ts
import { it } from "node:test";
import { Verifier } from "@pact-foundation/pact";
import { startServer } from "../src/server.js";
import { testDatabase } from "./support/test-database.js";

it("honors every consumer contract", async () => {
  const server = await startServer({ port: 0, database: testDatabase });
  try {
    await new Verifier({
      provider: "inventory",
      providerBaseUrl: server.url,
      pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
      pactBrokerToken: process.env.PACT_BROKER_TOKEN,
      providerVersion: process.env.GIT_COMMIT,
      providerVersionBranch: process.env.GIT_BRANCH,
      consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
      publishVerificationResult: process.env.CI === "true",
      stateHandlers: {
        "SKU TOOL-0042 has 12 units available": async () => {
          await testDatabase.reset();
          await testDatabase.stock.insert({ sku: "TOOL-0042", warehouse: "EU-1", onHand: 12, reserved: 0 });
        },
        "SKU NOPE-0000 does not exist": async () => {
          await testDatabase.reset();
        },
      },
    }).verifyProvider();
  } finally {
    await server.close();
  }
});
```

现在，库存团队可以满怀信心地重构响应了。如果他们保留 `sku` 和 `available`（也许是根据新的按仓库细分来计算 `available`），结账的契约就会通过。如果市场商品源也发布了一份契约，验证就会在星期二的发布之前标记出它对 `lastCountedAt` 的依赖，并指明要与哪个团队沟通。在每一次部署之前，两条流水线都会针对目标环境运行代理的 `can-i-deploy` 检查。

## 何时使用

- 好几个团队拥有通过 HTTP 或消息传递相互调用、并且独立部署的服务。
- 一个提供者希望演进它的接口，但不知道消费者依赖于哪些部分。
- 共享的端到端环境缓慢、不稳定，或者是发布的瓶颈。
- 消费者和提供者都在一个组织之内，所以可以要求消费者编写并发布契约。
- 你希望消费者的桩不会与真实的提供者产生漂移，因为提供者会验证它们。

## 何时不使用

- 提供者是一个有着未知的或外部的消费者的公共 API，而这些消费者不会发布契约。改为使用提供者一侧的兼容性规则、[API 版本控制](../api-版本控制/)和模式检查。
- 一个团队拥有两侧并把它们一起部署；普通的集成测试更简单。
- 交互主要是复杂的、有状态的行为（长工作流、时序），而请求-响应契约很难描述它们。
- 消费者会编写编码了提供者整个响应的契约，把契约变成提供者模式的一份脆弱的副本。先纠正这个习惯，否则契约会阻塞每一次变更。
- 组织没有对失败采取行动的意愿。一份没有负责人、也没有对话的失败契约只是噪声。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 提供者确切地了解消费者依赖于哪些字段和行为 | 需要每一个消费者团队编写并维护契约测试 |
| 破坏性的变更会在部署之前，在提供者的构建中被捕捉到 | 提供者状态需要仔细的设置代码和测试数据 |
| 去掉了对共享端到端环境的大部分需求 | 契约测试的是接口，而不是端到端的业务行为 |
| 消费者的桩会针对真实的提供者进行验证，所以它们不会漂移 | 过度规定的契约会把消费者耦合到偶然的细节上 |
| 以一个清晰的兼容性矩阵使独立部署成为可能 | 需要工具和基础设施（一个代理、流水线关卡） |

核心矛盾在于精确性与耦合之间。契约之所以有价值，是因为它们精确地记录了消费者需要什么；当消费者记录的东西超过了它们所需要的时，契约就会变得有害，此时提供者会被绑定到今天的响应的每一个细节上。解决这个矛盾的方法是在消费者一侧保持纪律：只对你的代码读取的字段进行断言，使用基于类型的匹配器而不是精确的值，并让每一次交互都专注于一个行为。

## 实现要点

- **根据消费者真实的客户端代码编写契约。** 通过运行实际的客户端生成的契约，无法声称存在代码所没有的依赖。
- **使用匹配器，而不是字面值**，除非确切的值正是要点所在（一个状态枚举、一个错误码）。
- **用业务术语为提供者状态命名**，并让它们的设置保持很小。它们是最难维护的部分。
- **针对正确的消费者版本进行验证。** 检查来自消费者主分支以及当前已部署版本的契约，使你既不会被已废弃的分支阻塞，也不会破坏正在运行的东西。
- **把关部署，而不是合并。** 大多数团队让一份失败的契约阻塞到生产环境的部署，同时仍然允许在功能分支上继续工作。
- **把失败当作对话。** 一份失败的契约会指明一个消费者。与那个团队沟通：常常是消费者可以不再依赖那个字段，或者提供者可以通过一次[扩展与收缩](../扩展与收缩/)变更保留它。
- **契约不是功能测试。** 它们检查的是交互的形状和含义，而不是库存的算术是否正确。为此保留提供者自己的测试。
- **消息传递也适用。** 对于事件，消费者声明它能够处理的消息形状，而提供者验证它的生产者代码发出一条兼容的消息。

## 已知应用

- Pact 由 realestate.com.au 创建，现在由 Pact Foundation 维护，它为许多种语言实现了消费者驱动的契约，并由 Pact Broker 管理契约和 `can-i-deploy` 检查。
- Spring Cloud Contract 为 JVM 服务支持消费者驱动的契约，根据契约定义生成提供者测试和消费者桩。
- Ian Robinson 的文章源自 ThoughtWorks 的面向服务架构工作，而这个思想出现在 Sam Newman 的 *Building Microservices* 中，作为端到端测试的推荐替代方案。

## 相关模式

- [容错读取者](../容错读取者/)：让契约保持很小的消费者一侧的习惯；契约让一个容错读取者的依赖变得可见。
- [API 版本控制](../api-版本控制/)：如何交付一次被契约揭示为破坏性的变更。
- [客户-供应商](../客户-供应商/)：消费者驱动的契约使之具体化的团队关系，下游客户的需要被写成了测试。
- [开放主机服务](../开放主机服务/)：一个为许多消费者设计的提供者；契约告诉它它的协议中哪些部分正在被使用。
- [测试桩](../测试桩/)：消费者一侧针对一个根据它自己的期望生成的桩运行。
- [测试替身](../测试替身/)：更广泛的家族；契约测试是让一个替身保持诚实的东西。
- [持续交付](../持续交付/)：契约验证是部署流水线中的关卡之一。
- [扩展与收缩](../扩展与收缩/)：在契约显示出谁依赖于什么之后，演进一个接口的通常方式。

## 参考文献与延伸阅读

- Ian Robinson，“Consumer-Driven Contracts: A Service Evolution Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/articles/consumerDrivenContracts.html>
- Martin Fowler，“ContractTest”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/ContractTest.html>
- Pact Foundation，“How Pact works”，Pact 文档。<https://docs.pact.io/getting_started/how_pact_works>
- Pact Foundation，“Pact Broker”，Pact 文档。<https://docs.pact.io/pact_broker>
- Pact Foundation，Pact JS 源代码仓库。<https://github.com/pact-foundation/pact-js>
- Chris Richardson，“Pattern: Consumer-driven contract test”，microservices.io。<https://microservices.io/patterns/testing/service-integration-contract-test.html>
- Toby Clemson，“Testing Strategies in a Microservice Architecture”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservice-testing/>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly Media，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Robert Daigneau，*Service Design Patterns*，Addison-Wesley，2011 年，它把 Consumer-Driven Contract 列入了它的服务演进模式目录。<https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
