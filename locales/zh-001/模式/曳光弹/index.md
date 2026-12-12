---
title: 曳光弹
slug: 曳光弹
category: organizational
kind: pattern
summary: 首先构建一条穿过系统每一层的、薄的、达到生产质量的路径，看看它落在哪里，然后通过让这些真实的代码成长来调整你的瞄准。
aliases:
  - 曳光代码
  - 曳光弹开发
  - Tracer Code
  - Tracer Bullet Development
tags:
  - agile
  - incremental-delivery
  - architecture
  - risk-reduction
related:
  - 行走骨架
  - 探针
  - 最小可行产品
  - 垂直切片架构
  - 持续集成
  - 大型预先设计
  - 你不会需要它
---
# 曳光弹

## 概要

曳光弹是一段薄的、真实的、达到生产质量的代码，它端到端地穿过一个新系统的每一层：用户界面、API、领域逻辑、存储以及外部集成。它做的事情非常少，但它是真刀真枪地去做的，所以你可以立即看到架构是否命中了目标。然后你保留这些代码，并一个功能一个功能地让它变厚，而不是把它扔掉。

## 别名

曳光代码（tracer code）、曳光弹开发（tracer bullet development）。Andrew Hunt 和 David Thomas 在 *The Pragmatic Programmer* 中引入了这个术语。这个想法与 Alistair Cockburn 的[行走骨架](../行走骨架/)高度重叠；两者的区别在下文中有所介绍。

## 意图

在深入构建任何一层之前，先构建一条穿过整个系统的狭窄但真实的路径，从而获得关于一个新系统的各个部分是否契合、以及结果是否是用户想要的东西的快速而具体的反馈。

## 问题

你的团队正在为一家网上商店开始开发一个货运跟踪功能。顾客应当能够打开一个订单页面，并看到他们的包裹在哪里。这项工作涉及一个 React 页面、一个新的 REST 端点、一个订单数据库、一家承运商的跟踪 API、一个用于状态更新的消息队列，以及部署到一个新的集群。

自然的计划是按照层次划分工作。一个人设计完整的数据库模式，另一个人编写一个覆盖承运商所提供的每一个端点的完整承运商客户端，第三个人用模拟的数据构建界面。六个星期之后，你进行集成。就在那时，你发现承运商返回的时间戳没有时区，队列以乱序的方式投递更新，界面期望一个 API 从未提供的字段，而集群的网络策略阻止了对承运商的外发调用。每一层都完成了；系统却无法工作。更糟糕的是，六个星期以来没有人给顾客看过任何东西，所以你甚至也不知道“我的包裹在哪里”是不是一个正确的问题。

核心的困难在于，你是在黑暗中开火。需求是模糊的，技术对团队来说是新的，而组件之间的交互正是真正的风险所在。预先规定好一切并不能消除这种不确定性；它只会推迟你发现它的那一刻。

## 背景与制约因素

- **集成风险是最大的未知数。** 单个的组件通常是被理解的。它们在真实的网络条件下、使用真实的数据格式时如何一起运作，则不然。
- **需求是模糊的。** 用户常常在看到某样东西运行起来之前，说不出他们想要什么。
- **用完即弃的工作是昂贵的。** 原型会教给你一些东西，然后被丢弃。如果这些学到的东西能够存在于你保留的代码中，你就能省去返工。
- **利益相关方希望看到可见的进展。** 一条正在运行的端到端路径远比一个完成了的模式更有说服力。
- **薄的代码仍然可以是好的代码。** 生产质量意味着测试、错误处理和日志，而不是完整性。一开始你需要的是前者的全部，以及后者的几乎全无。
- **第一条路径在某些地方会是错的。** 只有当团队把调整瞄准当作正常的事情、而不是当作失败时，这种方法才会奏效。

## 解决方案

Hunt 和 Thomas 借用了炮术中的意象。曳光弹被装填在普通弹药之中，在飞行时会发光，使射手能够看到射击实际落在了哪里，并实时进行修正，而不是事先计算好一切（参见[曳光弹药](https://en.wikipedia.org/wiki/Tracer_ammunition)）。在软件中，曳光弹是第一段连接了每一个主要组件、使用真实的技术和真实的部署目标的代码。

按照以下这些规则构建这条路径：

- **触及每一层。** 曳光弹从用户的点击一直到数据库和外部服务，然后再返回。跳过一层会违背这样做的目的，因为那一层正是意外在等待着你的地方。
- **保持精简，但不要造假。** 实现一个场景，只走一条顺利路径，使用最少的字段和简单的算法。必须硬编码的地方就硬编码，但要把硬编码放在真实的接口之后。
- **按照生产标准编写它。** 测试、错误处理、结构化日志，以及一条真实的构建流水线。这些代码是你将要让它成长的骨架，而不是一张草图。
- **展示它并度量它。** 向用户演示这条路径，在一个真实的环境中观察它，并收集你所学到的东西。
- **调整并加厚。** 修改那些没有命中的部分。然后通过扩展这条路径来添加下一个功能，而永远不要构建一条平行的路径。

参与者有：

- **曳光路径**：穿过所有组件的最小端到端切片。
- **组件边界**：各层之间的接口，曳光弹会演练它们，并且随着实现的成长，它们会保持在原处。
- **反馈循环**：告诉你这一枪落在哪里的演示、自动化的端到端测试以及生产遥测。
- **团队**：根据上一轮所揭示出来的东西，选择下一轮应当命中什么。

### 它与它的邻居有何不同

一个[探针](../探针/)是为了回答一个问题而编写、然后被扔掉的研究代码。一颗曳光弹则会被保留。一个[行走骨架](../行走骨架/)是从架构和部署的角度看到的第一颗曳光弹：Cockburn 强调的是一个微小的端到端功能，加上围绕它的构建和部署机制。曳光弹开发则是沿着这样的路径让系统成长、并在每一次之后修正瞄准的持续习惯。一个[最小可行产品](../最小可行产品/)是在客户身上检验一个业务假设，可能根本不涉及任何代码；一颗曳光弹检验的则是一个技术和功能方面的假设，并且总是涉及真实的代码。最后，*The Pragmatic Programmer* 本身就警告说不要把曳光代码与原型混为一谈：原型探索的是一个系统的某一个方面，并且是可丢弃的，而曳光代码是最终产品中一个真实的（尽管不完整的）部分。

## 结构

```mermaid
flowchart LR
    UI[Order page] --> API[GET /orders/:id/tracking]
    API --> SVC[TrackingService]
    SVC --> DB[(Orders table)]
    SVC --> CARRIER[Carrier API adapter]
    CARRIER --> EXT[Carrier sandbox]
    TEST[End-to-end test] -. fires through .-> UI
    SVC -. logs and metrics .-> OBS[Observability]
```

端到端测试通过订单页面和端点发射一个请求，后者从真实的数据库中读取一个订单，并向承运商的沙箱询问一个状态。每一个箭头都是一次通过真实传输方式进行的真实调用。每一个方框背后都是能够工作的最薄的实现：一家承运商，一个状态字段，没有缓存。日志和指标显示了它在哪里命中、在哪里偏离，而下一次迭代会加厚被证明最薄弱的那一个方框。

## 示例

这颗 TypeScript 曳光弹使用 Node 内置的 HTTP 服务器和 `fetch`，端到端地为一家承运商交付了货运跟踪。接口是团队预期会保留的那些；实现则是有意地保持单薄。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Domain types: start with the fields the first screen needs, nothing more.
export interface TrackingStatus {
  orderId: string;
  carrier: "acme-parcel";
  state: "label-created" | "in-transit" | "delivered" | "unknown";
  lastUpdatedAt: string; // ISO 8601, always UTC
}

export interface OrderRepository {
  findTrackingNumber(orderId: string): Promise<string | undefined>;
}

export interface CarrierClient {
  fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">>;
}

// Thin but real: talks to the actual database through a pooled client.
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: { query(sql: string, args: unknown[]): Promise<{ rows: any[] }> }) {}

  async findTrackingNumber(orderId: string): Promise<string | undefined> {
    const { rows } = await this.db.query(
      "select tracking_number from orders where id = $1",
      [orderId],
    );
    return rows[0]?.tracking_number ?? undefined;
  }
}

// Thin but real: one carrier, one endpoint, explicit time zone handling.
export class AcmeParcelClient implements CarrierClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">> {
    const response = await fetch(`${this.baseUrl}/v2/shipments/${encodeURIComponent(trackingNumber)}`, {
      headers: { authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`carrier responded ${response.status}`);
    const body = (await response.json()) as { status: string; updated: string; tz_offset: string };
    return {
      carrier: "acme-parcel",
      state: mapAcmeState(body.status),
      // The tracer revealed that the carrier sends local time plus a separate offset.
      lastUpdatedAt: new Date(`${body.updated}${body.tz_offset}`).toISOString(),
    };
  }
}

function mapAcmeState(raw: string): TrackingStatus["state"] {
  switch (raw) {
    case "LBL": return "label-created";
    case "TRN": return "in-transit";
    case "DLV": return "delivered";
    default: return "unknown";
  }
}

export class TrackingService {
  constructor(private readonly orders: OrderRepository, private readonly carrier: CarrierClient) {}

  async statusFor(orderId: string): Promise<TrackingStatus | undefined> {
    const trackingNumber = await this.orders.findTrackingNumber(orderId);
    if (!trackingNumber) return undefined;
    const status = await this.carrier.fetchStatus(trackingNumber);
    return { orderId, ...status };
  }
}

export function trackingHandler(service: TrackingService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = /^\/orders\/([\w-]+)\/tracking$/.exec(req.url ?? "");
    if (req.method !== "GET" || !match) {
      res.writeHead(404).end();
      return;
    }
    try {
      const status = await service.statusFor(match[1]);
      if (!status) {
        res.writeHead(404, { "content-type": "application/json" }).end('{"error":"no shipment"}');
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(status));
    } catch (error) {
      console.error(JSON.stringify({ event: "tracking.failed", orderId: match[1], error: String(error) }));
      res.writeHead(502, { "content-type": "application/json" }).end('{"error":"carrier unavailable"}');
    }
  };
}
```

接线和端到端测试也是曳光弹的一部分。测试在流水线中针对一个预置了数据的数据库和承运商的沙箱运行，所以每一次提交都会再次发射这颗子弹。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

test("an order with a shipment shows its tracking status end to end", async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    "insert into orders (id, tracking_number) values ($1, $2) on conflict (id) do nothing",
    ["ord-1001", process.env.SANDBOX_TRACKING_NUMBER],
  );

  const service = new TrackingService(
    new PgOrderRepository(pool),
    new AcmeParcelClient(process.env.CARRIER_SANDBOX_URL!, process.env.CARRIER_API_KEY!),
  );
  const server = createServer(trackingHandler(service)).listen(0);
  const { port } = server.address() as { port: number };

  try {
    const response = await fetch(`http://localhost:${port}/orders/ord-1001/tracking`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as TrackingStatus;
    assert.equal(body.orderId, "ord-1001");
    assert.match(body.lastUpdatedAt, /Z$/);
  } finally {
    server.close();
    await pool.end();
  }
});
```

请注意曳光弹省去了什么：第二家承运商、缓存、通过队列进行的推送更新、重试以及分页。其中的每一项都会成为以后的一轮，添加到这条路径上。还要注意它已经捕获到了什么：承运商载荷中的时区怪癖，而一个模拟的客户端会把它一直隐藏到集成的那一周。

## 何时使用

- 你正在构建一样新的东西，其需求是模糊的，而用户需要看到它运行起来才能作出反应。
- 系统跨越好几种技术或好几个团队，而风险最大的部分是各个部分如何连接。
- 你正在采用一个不熟悉的框架、平台或第三方 API，并希望在真实的代码中发现它的锋利边缘。
- 利益相关方需要早期的、诚实的进展证据，而不是每一层的完成百分比报告。
- 你希望构建、测试和部署流水线从第一周而不是最后一周就存在。

## 何时不使用

- 你需要回答一个狭窄的技术问题，例如一个库能否解析某种格式。编写一个[探针](../探针/)，然后把它扔掉。
- 架构是一条人们走过很多次的老路，而团队已经构建过很多次同类的系统了。一颗曳光弹并不能增加多少团队还不知道的东西。
- 你正在与用户一起探索外观和感觉或者一个业务想法，并且不打算保留这些代码。一个纸面原型或者一次[最小可行产品](../最小可行产品/)实验更便宜。
- 一项外部约束，例如一个监管机构，迫使在编写任何代码之前就有一个完全规定好的设计。你仍然可以在那个设计之内构建曳光弹，但它们不会塑造它。
- 团队忍不住要把曳光弹当作“已经完成了”。如果一条薄的路径会被当作最终产品发布，而没有时间去加厚它，那么你是在构建技术债务，而不是一颗曳光弹。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在几天而不是几个月之内暴露集成问题 | 早期的代码是由可能需要痛苦修订的猜测所塑造的 |
| 用户可以及早地看到某样真实的东西并作出反应 | 一个可见的演示可能会被误认为一个几乎完成了的产品 |
| 学到的东西存在于你保留的代码中，所以被丢弃的工作更少 | 从第一天起就需要生产标准，一开始会感觉更慢 |
| 流水线、部署和可观测性从一开始就存在 | 很难在更喜欢拥有某一层的专家之间进行分工 |
| 每一个功能都扩展一条可以工作的路径，所以系统始终是集成在一起的 | 如果团队不再质疑，第一条路径的接口可能会过早地固化 |

核心矛盾在于保留代码与保持灵活之间。因为你会保留曳光弹，所以它早期的决定是有分量的，然而这些决定是在你将会拥有的最少信息之下作出的。这种实践解决这个问题的方式是：让曳光弹保持足够单薄，使修改它的代价很低，并把每一轮都当作一个修正瞄准的机会。团队会在两个极端上陷入麻烦：他们要么把第一条路径打磨成一个僵硬的框架，让以后的功能不得不扭曲自己去适应它，要么把它当作一个用完即弃的原型，永远不把它提升到生产标准。

## 实现要点

- **首先选择风险最大的路径。** 第一颗曳光弹应当穿过你最没有把握的那个集成，而不是演示效果最好的那一个。
- **使用真实的基础设施。** 把曳光弹部署到一个与生产环境相似的环境中。许多集成方面的意外都是网络策略、密钥和证书。
- **在接口之后进行硬编码。** 如果你需要一个固定的汇率或一家单一的承运商，就把它放在真实接口的一个实现之中，使以后替换它时只会涉及一个类。
- **保留一个端到端测试。** 证明曳光弹可以工作的那个测试，会成为整条路径的回归测试，并在[持续集成](../持续集成/)中运行。
- **垂直地成长。** 把以后的工作组织为更多的端到端切片；[垂直切片架构](../垂直切片架构/)是适合这样做的一种自然的代码结构。
- **抵制投机性的层次。** 不要“因为我们将来会需要它”就给曳光弹添加一个缓存层或插件系统。那与这个想法恰恰相反；参见[你不会需要它](../你不会需要它/)。

## 相关模式

- [行走骨架](../行走骨架/)：第一颗曳光弹，特别关注构建和部署；这两个术语常常被互换使用。
- [探针](../探针/)：可丢弃的研究代码；用它来回答一个曳光弹无法廉价地回答的问题。
- [最小可行产品](../最小可行产品/)：在客户身上检验一个业务假设；一颗曳光弹检验的是系统能否连成一体。
- [垂直切片架构](../垂直切片架构/)：一种适合一次一条端到端路径地让系统成长的代码组织方式。
- [持续集成](../持续集成/)：让曳光路径在每一次提交时都保持绿色。
- [大型预先设计](../大型预先设计/)：曳光弹所要对抗的方法，在那里每一层都在任何东西运行之前就被规定好了。
- [你不会需要它](../你不会需要它/)：让曳光弹保持精简。

## 参考文献与延伸阅读

- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年。最初的“Tracer Bullets”一节。
- David Thomas 和 Andrew Hunt，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。修订了关于曳光弹和原型的讨论。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Alistair Cockburn，*Crystal Clear: A Human-Powered Methodology for Small Teams*，Addison-Wesley，2004 年。描述了行走骨架策略。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。用一个由验收测试驱动的端到端行走骨架开始每一个项目。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。
- Wikipedia，“Iterative and incremental development”。<https://en.wikipedia.org/wiki/Iterative_and_incremental_development>
- Wikipedia，“Software prototyping”，关于用完即弃的原型与演进式原型之间的对比。<https://en.wikipedia.org/wiki/Software_prototyping>
