---
title: 服务虚拟化
slug: 服务虚拟化
category: testing
kind: pattern
summary: 用一个讲同样协议的网络层模拟来替换一个真实的依赖，使你在真实的东西不可用、代价高昂或无法操控时，也能针对它进行测试。
aliases:
  - API 模拟
  - 虚拟服务
  - 线上桩
  - API Simulation
  - Virtual Service
  - Over-the-wire Stub
tags:
  - integration-testing
  - test-environments
  - microservices
  - http
related:
  - 测试替身
  - 测试桩
  - 伪对象
  - 消费者驱动契约
  - 封闭测试
  - 模拟对象
  - 混沌工程
  - 部署流水线
---
# 服务虚拟化

## 概要

服务虚拟化为一个真实的依赖建立一个替身，它在一个真实的网络端口上监听，并用录制的或编写好的响应来回答真实的协议请求（HTTP、gRPC、消息传递）。不仔细查看的话，你的被测系统无法分辨出其中的区别。你用它来针对那些不可用、共享、缓慢、按调用收费，或者无法被推入你的测试所需要的那些棘手状态的依赖进行测试。

## 别名

API 模拟（API simulation）、虚拟服务（virtual service）、线上桩（over-the-wire stub），以及（在工具文档中的）“HTTP 模拟服务器”或“桩服务器”。较早的企业文献也把“服务虚拟化”用于模拟大型机和消息代理的商业产品。

## 意图

把你的测试和你的开发环境与下游服务的可用性和行为解耦，同时仍然演练你真实的网络代码、序列化、超时和错误处理。

## 问题

你的订单服务通过网络调用三样东西：一个对每一笔沙箱交易收费、并对测试账户进行限流的支付服务提供商；一个由另一个团队拥有的仓库库存系统，它在他们共享的预发布环境中只在工作时间内可用；以及一个运费 API，它的沙箱无论你发送什么都返回同样的三个运费。

你的集成测试每天晚上都会失败，因为预发布环境的库存系统宕机了。没有人能测试当支付服务提供商花八秒钟才作出回答时会发生什么，因为沙箱总是在 200 毫秒之内作出回答。没有人能测试来自库存系统的一个 `409 Conflict`，因为你无法让另一个团队的系统按需返回一个这样的响应。在火车上的开发者根本无法运行这个应用。

你可以用一个进程内的[测试替身](../测试替身/)来替换每一个客户端。这解决了速度和确定性的问题，但它跳过了 HTTP 客户端、JSON 解析、重试策略、超时配置和 TLS 设置：恰恰是在生产环境中会出问题的那些代码。你想要的是介于两者之间的东西：真实的客户端代码通过一个真实的套接字与某个由你控制的东西交谈。

## 背景与制约因素

- **保真度与控制。** 真实的依赖是最忠实的测试伙伴，也是最不可控的。一个进程内的桩是最可控的，却完全跳过了网络层。
- **环境争用。** 共享的预发布环境稀缺、不稳定，并且充满了其他团队的数据。
- **成本和配额。** 有些第三方沙箱按调用收费、限制测试密钥的流量，或者禁止负载测试。
- **难以到达的状态。** 超时、`5xx` 错误、格式错误的载荷、缓慢地涓涓流出的响应，以及罕见的业务状态（因欺诈而被拒绝的信用卡、已停产的商品），正是你最需要测试、而真实系统最不愿意产生的东西。
- **漂移。** 一个模拟只和它最后一次更新一样好。当真实的 API 发生变化时，模拟会继续信心十足地撒谎。
- **并行开发。** 团队常常需要针对一个尚不存在的 API 进行构建。

## 解决方案

运行一个在协议层面冒充这个依赖的进程。通过配置（一个基础 URL、一个主机名、一个代理地址）把你的被测系统指向它，而永远不要通过修改代码来做到这一点。虚拟服务把传入的请求与一组规则进行匹配，并返回编写好的响应，还可以选择加入延迟、故障或状态变化。

参与者有：

- **被测系统**：你的服务，没有改变，只是配置了虚拟服务的地址。
- **虚拟服务**：一个讲这个依赖的协议的服务器。它持有请求匹配器、响应模板、可选的状态，以及一份请求日志。
- **模拟定义**：描述行为的数据，最好保存在版本控制中。它们有三个来源：手写的桩、对真实流量的录制，或者根据一份 API 规约（例如 OpenAPI）生成。
- **控制接口**：一个管理 API，测试用它来加载场景、设置状态（“这个 SKU 现在缺货了”）、注入故障，并读取收到的请求日志以进行验证。
- **录制器**（可选）：一种代理模式，它把流量转发给真实的依赖一次，并把这些交换保存为新的模拟定义。

关键的举措在于边界位于线路上，而不是在你的对象图中。线路你这一侧的一切，包括连接池、序列化和超时处理，都是真实运行的。

## 结构

```mermaid
flowchart LR
    T[Test or developer] -->|load scenario, set state| A[Control API]
    T -->|drives| S[System under test]
    S -->|real HTTP| V[Virtual service]
    A --> V
    V --> M{Match request}
    M -->|matched| R[Scripted response, delay, or fault]
    M -->|no match| E[Explicit 501 and journal entry]
    V -. record mode .-> D[(Real dependency)]
    D -. saved exchanges .-> V
```

一个测试首先告诉虚拟服务要播放哪一个场景。然后它正常地演练被测系统。每一个发出的请求都到达虚拟服务，后者把它与规则进行匹配并作出答复。未匹配的请求会得到一个响亮的、独特的错误，而不是一个悄无声息的默认值，所以模拟中的缺口会以失败的形式显现，而不是以令人困惑的行为出现。在测试之后，日志让你可以对你的服务实际发送了什么进行断言。在录制模式下，虚拟服务把请求转发给真实的依赖，并捕获这次交换以供以后重放。

## 示例

这是一个建立在 Node 的 `http` 模块之上的小而完整的虚拟库存服务。它支持按方法和路径进行匹配、每个场景独有的状态、延迟、故障注入以及一份日志。诸如 WireMock 或 Mountebank 之类的真实工具能做的要多得多，但形态是一样的。

```typescript
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface RecordedRequest { method: string; path: string; body: unknown; at: number }

interface StubRule {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: RegExp;
  respond: (match: RegExpMatchArray, body: unknown, state: Map<string, number>) => {
    status: number;
    body?: unknown;
    delayMs?: number;
    fault?: "reset"; // drop the connection without a response
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

export class VirtualService {
  readonly journal: RecordedRequest[] = [];
  readonly state = new Map<string, number>();
  private rules: StubRule[] = [];
  private server?: Server;

  use(rules: StubRule[]): this {
    this.rules = rules;
    return this;
  }

  async start(port = 0): Promise<string> {
    this.server = createServer(async (req, res) => {
      const body = await readJson(req);
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      this.journal.push({ method: req.method ?? "GET", path, body, at: Date.now() });

      for (const rule of this.rules) {
        const match = req.method === rule.method ? path.match(rule.path) : null;
        if (!match) continue;
        const reply = rule.respond(match, body, this.state);
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        if (reply.fault === "reset") return req.socket.destroy();
        res.writeHead(reply.status, { "content-type": "application/json" });
        return res.end(reply.body === undefined ? "" : JSON.stringify(reply.body));
      }
      // Unmatched requests fail loudly so gaps in the simulation are visible.
      res.writeHead(501, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no stub matched", method: req.method, path }));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, resolve));
    const { port: bound } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${bound}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((e) => (e ? reject(e) : resolve())));
  }
}
```

一个场景是一组可复用的规则。这个场景用状态来对库存水平建模，所以一次预留真的会减少库存，而对最后一件商品的第二次预留会得到一个 `409`。

```typescript
export function inventoryScenario(): StubRule[] {
  return [
    {
      method: "GET",
      path: /^\/v2\/stock\/([A-Z0-9-]+)$/,
      respond: ([, sku], _body, state) =>
        state.has(sku) ? { status: 200, body: { sku, available: state.get(sku) } } : { status: 404 },
    },
    {
      method: "POST",
      path: /^\/v2\/reservations$/,
      respond: (_m, body, state) => {
        const { sku, quantity } = body as { sku: string; quantity: number };
        const available = state.get(sku) ?? 0;
        if (quantity > available) return { status: 409, body: { code: "INSUFFICIENT_STOCK", available } };
        state.set(sku, available - quantity);
        return { status: 201, body: { reservationId: `res-${sku}-${available}`, sku, quantity } };
      },
    },
  ];
}

export function slowInventoryScenario(delayMs: number): StubRule[] {
  return inventoryScenario().map((rule) => ({
    ...rule,
    respond: (m, b, s) => ({ ...rule.respond(m, b, s), delayMs }),
  }));
}
```

测试针对虚拟服务，驱动真实的 `InventoryClient`，以及它真实的 `fetch` 调用和真实的超时。

```typescript
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

class InventoryUnavailableError extends Error {}

class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_000) {}

  async reserve(sku: string, quantity: number): Promise<{ reservationId: string } | { outOfStock: true }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/v2/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not answer", { cause });
    }
    if (response.status === 409) return { outOfStock: true };
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
    return (await response.json()) as { reservationId: string };
  }
}

const inventory = new VirtualService();
let baseUrl = "";

before(async () => { baseUrl = await inventory.start(); });
after(async () => { await inventory.stop(); });
beforeEach(() => {
  inventory.journal.length = 0;
  inventory.state.clear();
  inventory.state.set("LAMP-042", 1);
  inventory.use(inventoryScenario());
});

test("second reservation for the last unit reports out of stock", async () => {
  const client = new InventoryClient(baseUrl);
  assert.ok("reservationId" in (await client.reserve("LAMP-042", 1)));
  assert.deepEqual(await client.reserve("LAMP-042", 1), { outOfStock: true });
  assert.equal(inventory.journal.length, 2);
});

test("a slow inventory system surfaces as InventoryUnavailableError", async () => {
  inventory.use(slowInventoryScenario(1_500));
  const client = new InventoryClient(baseUrl, 300);
  await assert.rejects(client.reserve("LAMP-042", 1), InventoryUnavailableError);
});
```

第二个测试是你无法针对一个真实的预发布系统编写的测试：它证明了客户端的超时确实会在一个真实的套接字上触发。一个进程内的 `InventoryClient` 桩永远不会演练到那段代码。

## 何时使用

- 一个依赖由另一个团队或第三方拥有，并且在测试环境中经常不可用、被共享，或者重置起来很慢。
- 对真实依赖的调用要花钱、会触及配额，或者有你无法撤销的副作用（发送电子邮件、对信用卡扣款、提交发货）。
- 你需要按需测试超时、连接重置、`5xx` 响应、格式错误的载荷或罕见的业务状态。
- 你希望开发者能够在本地或离线运行完整的服务，而不需要十几个其他服务。
- 你正在针对一个已经有了规约、但尚未实现的 API 进行构建。
- 你在运行性能测试，需要一个以可预测的延迟作出响应、或者不会在你的负载下崩溃的依赖。

## 何时不使用

- 对于你自己的逻辑的单元测试。一个进程内的[测试桩](../测试桩/)或[伪对象](../伪对象/)更快、更简单，并且没有需要管理的端口。
- 作为你和提供方达成一致的唯一检查。一个模拟编码的是你的假设；使用[消费者驱动契约](../消费者驱动契约/)，或者定期针对真实的东西运行，来捕获漂移。
- 当真实的依赖廉价、快速，并且很容易在一个容器中运行时（一个数据库、一个缓存、一个代理）。运行真实的东西；模拟 PostgreSQL 是一场注定失败的游戏。
- 当依赖的行为复杂且有状态，以至于模拟会变成它的第二个实现、而你必须维护它时。
- 当没有人会负责随着真实 API 的演进而更新模拟时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 演练你真实的网络、序列化和超时代码 | 模拟会偏离真实的 API，并可能给出虚假的信心 |
| 让失败和罕见的状态能够按需重现 | 又多了一个需要运行和维护的进程、端口和一组定义 |
| 消除了对共享的、不稳定的环境的依赖 | 有状态的行为很容易出现微妙的错误 |
| 避免了按调用收费、配额和不可逆的副作用 | 录制的流量可能会捕获机密或个人数据 |
| 让团队能够针对尚不存在的 API 进行构建 | 比进程内的替身更慢，所以不太适合大型的单元测试套件 |

核心矛盾在于保真度与维护之间。一个只有少量预设响应的薄模拟很廉价，并且大致保持正确；一个丰富的、有状态的模拟让你能够测试更多的东西，却会变成你必须与别人的系统保持同步的软件。让模拟保持在测试所需要的最薄程度，在可能的地方根据提供方的规约或录制来生成它们，并把它们与契约测试搭配使用，使漂移变成一次失败的构建，而不是一次生产事故。

## 实现要点

- **在未匹配的请求上响亮地失败。** 返回一个独特的状态码，例如带有请求详情的 `501`，并让测试失败。一个宽容的默认值（带有空响应体的 `200`）会隐藏缺陷。
- **把定义保存在版本控制中**，放在使用它们的测试旁边，并像审查代码一样审查对它们的修改。
- **清洗录制内容。** 录制的流量常常包含令牌、卡号和个人数据。在提交之前进行脱敏，并且永远不要用真实的客户账户针对生产环境进行录制。
- **按计划重新录制或重新验证。** 一个针对真实沙箱重放请求并比对响应的夜间任务能够及早捕获漂移。
- **按测试进行隔离。** 在测试之间重置状态和日志，或者在一个随机端口（`listen(0)`）上为每个测试文件启动一个虚拟服务，使测试可以并行运行。这就是你让测试套件保持[封闭测试](../封闭测试/)的方式。
- **适度地进行验证。** 日志让你可以对发出的调用进行断言，这对于“我们从未重复扣款”之类的检查很有用。对每一个请求头进行断言会把测试与偶然的细节耦合在一起，这与过度使用一个[模拟对象](../模拟对象/)是同一个陷阱。
- **有意地模拟故障。** 延迟、重置和不完整的响应添加起来很廉价，并且能测试那些否则只会在事故期间运行的弹性代码（超时、[断路器](../断路器/)、[重试](../重试/)）。针对生产环境运行类似的故障是[混沌工程](../混沌工程/)，那是一项不同的、风险更高的活动，有着不同的目标。
- **注意它与测试替身的区别。** Gerard Meszaros 的[测试替身](../测试替身/)词汇（桩、伪造、模拟、间谍）描述的是角色；一个虚拟服务是在网络上而不是在进程内扮演这些角色。一个只返回预设数据的虚拟服务是一个进程外的桩；一个带有状态行为的虚拟服务是一个进程外的伪造实现。

## 已知应用

- WireMock 最初是一个 Java 库，它作为一个独立的 HTTP 模拟服务器运行，带有请求匹配、模板、有状态的场景、故障注入以及录制与回放功能。
- Mountebank 为 HTTP、HTTPS、TCP 和 SMTP 提供了“冒名者”（imposter），通过一个 REST API 进行配置。
- Hoverfly 是一个用 Go 编写的基于代理的模拟工具，带有捕获和模拟两种模式。
- Mock Service Worker 在浏览器和 Node.js 中拦截请求；它是在请求拦截的层面上而不是在一个单独的端口上进行虚拟化。
- 来自诸如 Broadcom（前身为 CA Technologies）、Parasoft 和 Tricentis 等供应商的商业产品把“服务虚拟化”这个术语带入了企业测试，尤其是针对大型机和消息传递依赖。

## 相关模式

- [测试替身](../测试替身/)：总的思想；服务虚拟化是一个位于网络连接另一侧的测试替身。
- [测试桩](../测试桩/)：返回预设响应的虚拟服务在进程内的等价物。
- [伪对象](../伪对象/)：一个有状态的虚拟服务在进程内的等价物。
- [模拟对象](../模拟对象/)：验证交互；一个虚拟服务的日志提供了类似的事后验证。
- [消费者驱动契约](../消费者驱动契约/)：通过对照消费者的期望检查提供方，让模拟保持诚实。
- [封闭测试](../封闭测试/)：虚拟服务是在不放弃真实网络代码的情况下让测试变得封闭的一种常见方式。
- [混沌工程](../混沌工程/)：向真实的生产系统注入故障，而服务虚拟化把它们注入到一个受控的测试中。
- [部署流水线](../部署流水线/)：虚拟服务让流水线的早期阶段能够在没有共享环境的情况下运行集成测试。

## 参考文献与延伸阅读

- Wikipedia，“Service virtualization”。<https://en.wikipedia.org/wiki/Service_virtualization>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。测试替身词汇的出处。<http://xunitpatterns.com/>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler，“SelfInitializingFake”，martinfowler.com，2009 年。描述了先录制再重放的方法。<https://martinfowler.com/bliki/SelfInitializingFake.html>
- Toby Clemson，“Testing Strategies in a Microservice Architecture”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservice-testing/>
- Ian Robinson，“Consumer-Driven Contracts: A Service Evolution Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/articles/consumerDrivenContracts.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。讨论了在验收测试中为外部系统使用测试替身。
- WireMock 文档。<https://wiremock.org/docs/>
- Mock Service Worker 文档。<https://mswjs.io/>
