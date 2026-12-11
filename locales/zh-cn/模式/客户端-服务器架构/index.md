---
title: 客户端-服务器架构
slug: 客户端-服务器架构
category: architecture
kind: pattern
summary: 把一个系统拆分为拥有资源并提供服务的服务器，以及通过网络请求这些服务的客户端。
aliases:
  - 客户端-服务器模型
  - C/S 架构
  - Client-server model
  - Client/server
tags:
  - architecture-style
  - distributed-systems
  - networking
related:
  - 对等架构
  - 分层架构
  - 代理者模式
  - 远程过程调用
  - 请求-应答
  - api-网关
  - 服务于前端的后端
  - 超时
---
# 客户端-服务器架构

## 概要

在客户端-服务器架构中，服务器拥有一项资源（数据、计算、一个设备），并把它作为一项服务暴露出来，而客户端向服务器发送请求并接收响应。每一次交互都由客户端发起；服务器等待、应答，从不主动调用客户端。它是网络、数据库、电子邮件以及大多数业务系统的默认形态，它的优势在于由一个权威的地方持有共享的状态。

## 别名

客户端-服务器模型、C/S 架构、请求-响应架构。

## 意图

把共享的资源以及保护它们的规则集中在一个地方（服务器），让许多相互独立的消费者（客户端）通过网络使用它们，并让双方在它们之间的协议保持有效的前提下，各自独立地演进、扩展和部署。

## 问题

一家区域连锁企业经营着十二家五金店。每家店都有自己的销售点应用程序，以及自己的本地库存数据库。每天晚上，各家门店会把库存电子表格通过电子邮件发给总部，由那里的某个人手工合并。

白天，一位承包商打电话到 3 号店，要买四十袋水泥。3 号店有十袋。店员给“应该有很多”的 7 号店打了电话，然后让承包商穿过城区赶过去。7 号店一个小时前刚卖掉了最后三十袋。与此同时，读取昨晚合并的电子表格的网店还在继续销售任何门店都没有的水泥。价格变动要花一周时间才能到达每一台收银机，因为必须有人去更新每一个数据库。当一台收银机的磁盘损坏时，那家门店就丢失了一天的销售记录。

这些门店需要一个共享的、实时的库存和价格视图，它受到每一台收银机都遵守的规则的保护，而无需每一台收银机都知道其他所有的收银机。

## 背景与制约因素

- **共享的状态需要一个所有者。** 库存水平、账户余额和预留必须保持一致；许多副本会逐渐偏离。
- **消费者数量众多、形形色色。** 收银机、一个网站、一个移动应用和一个报表工具，都需要以不同形态呈现的同样的数据。
- **客户端不那么值得信任，也不那么可靠。** 它们运行在你无法控制的设备上，会离线，还可能被篡改。只在客户端强制执行的业务规则只是建议。
- **网络不是免费的。** 每一个请求都会增加延迟，并且可能失败、超时或者到达两次。
- **集中的东西会成为瓶颈。** 单台服务器是一个容量上限，也是一个单点故障。
- **独立演进。** 你希望升级服务器，而不必强迫每一个客户端在同一天更新，反之亦然。

## 解决方案

把系统拆分为由一个网络协议连接起来的两种角色，正如[客户端-服务器模型](https://en.wikipedia.org/wiki/Client%E2%80%93server_model)中所描述的那样：

- **服务器**：一个长期运行的进程，它拥有一项资源，在一个已知的地址上监听，强制执行使用这项资源的规则，并应答请求。它同时为许多客户端服务。
- **客户端**：一个知道服务器地址的进程，在它需要某样东西时发送请求，并展示或使用响应。客户端之间不相互交谈。
- **协议**：它们之间的契约：消息格式、操作、错误码和版本控制规则。HTTP、SQL 线路协议、SMTP（简单邮件传输协议）和 gRPC 都是客户端-服务器协议。

这种不对称正是要点所在。服务器是权威；客户端是消费者。客户端来来去去，而服务器在它们发起调用之前无需知道它们的存在。

有两个选择塑造了每一个客户端-服务器设计：

- **瘦客户端还是胖客户端。** 一个[瘦客户端](https://en.wikipedia.org/wiki/Thin_client)除了显示服务器发送的东西之外几乎什么也不做；一个[胖客户端](https://en.wikipedia.org/wiki/Fat_client)在本地运行大量的逻辑。胖客户端感觉更快，并且可以离线工作，但会重复逻辑，也更难更新。
- **无状态还是有状态的服务器交互。** 一个[无状态协议](https://en.wikipedia.org/wiki/Stateless_protocol)把处理一个请求所需的一切都放进请求本身，使任何一个服务器副本都可以应答它。Roy Fielding 的 REST（表述性状态转移）风格正是建立在客户端-服务器加上无状态之上，使服务器可以在一个负载均衡器之后水平扩展。

客户端-服务器是一个关于分布的决定，它可以与结构上的决定结合起来。服务器的内部通常是一个[分层架构](../分层架构/)，而经典的三层级系统把展示放在客户端，把业务逻辑放在一台应用服务器上，把数据放在一台数据库服务器上。

## 结构

```mermaid
flowchart LR
    R1[Register, Store 3] -->|HTTPS request| LB
    R2[Register, Store 7] -->|HTTPS request| LB
    W[Online shop] -->|HTTPS request| LB
    LB[Load balancer] --> S1[Inventory server A]
    LB --> S2[Inventory server B]
    S1 --> DB[(Inventory database)]
    S2 --> DB
```

每一个箭头都从一个客户端出发。收银机和网店向一个众所周知的地址发送请求。一个负载均衡器把它们分散到若干相同的、无状态的服务器副本上，这些副本共享一个作为事实来源的数据库。响应沿着同一条连接返回。没有任何一台收银机会与另一台收银机交谈；当 3 号店想知道 7 号店有什么时，它就去问服务器。

## 示例

库存服务器暴露两个操作：查询库存和预留库存。预留是必须住在服务器上的规则，因为两台收银机可能会在同一时刻试图卖出最后一袋水泥。服务器使用 Node 内置的 `http` 模块。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface StockLevel { sku: string; storeId: string; onHand: number }
interface ReserveRequest { sku: string; storeId: string; quantity: number; requestId: string }

// Stand-in for the database; a real server would use a transaction or a conditional UPDATE.
const stock = new Map<string, number>([["CEMENT-40LB@store-3", 10], ["CEMENT-40LB@store-7", 0]]);
const completedRequests = new Map<string, StockLevel>(); // makes reserve idempotent

function key(sku: string, storeId: string): string {
  return `${sku}@${storeId}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/stock") {
      const sku = url.searchParams.get("sku") ?? "";
      const levels: StockLevel[] = [...stock.entries()]
        .filter(([k]) => k.startsWith(`${sku}@`))
        .map(([k, onHand]) => ({ sku, storeId: k.split("@")[1]!, onHand }));
      return send(res, 200, levels);
    }

    if (req.method === "POST" && url.pathname === "/reservations") {
      const body = (await readJson(req)) as ReserveRequest;
      const previous = completedRequests.get(body.requestId);
      if (previous) return send(res, 200, previous); // retry of a request we already handled

      const k = key(body.sku, body.storeId);
      const onHand = stock.get(k) ?? 0;
      if (!Number.isInteger(body.quantity) || body.quantity <= 0) {
        return send(res, 400, { error: "quantity must be a positive integer" });
      }
      if (onHand < body.quantity) {
        return send(res, 409, { error: "insufficient stock", onHand });
      }
      stock.set(k, onHand - body.quantity);
      const result: StockLevel = { sku: body.sku, storeId: body.storeId, onHand: onHand - body.quantity };
      completedRequests.set(body.requestId, result);
      return send(res, 201, result);
    }

    send(res, 404, { error: "not found" });
  } catch {
    send(res, 500, { error: "internal error" });
  }
});

server.listen(8080);
```

客户端是一个小型的带类型的包装器，每一台收银机和网店都共享它。它隐藏了协议，应用了一个超时，并把 HTTP 状态码转换为有意义的结果。

```typescript
import type { ReserveRequest, StockLevel } from "./inventory-protocol"; // types shared with the server

export class InsufficientStockError extends Error {
  constructor(public readonly onHand: number) {
    super(`Only ${onHand} in stock`);
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 3_000) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const response = await fetch(`${this.baseUrl}/stock?sku=${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Stock query failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel[];
  }

  // Pass the same requestId when retrying, so the server can deduplicate.
  async reserve(sku: string, storeId: string, quantity: number, requestId: string = crypto.randomUUID()): Promise<StockLevel> {
    const response = await fetch(`${this.baseUrl}/reservations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, storeId, quantity, requestId } satisfies ReserveRequest),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { onHand: number };
      throw new InsufficientStockError(body.onHand);
    }
    if (!response.ok) throw new Error(`Reservation failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel;
  }
}

// At the Store 3 register
const inventory = new InventoryClient("https://inventory.example.internal");

const levels = await inventory.stockFor("CEMENT-40LB");
const elsewhere = levels.filter((l) => l.storeId !== "store-3" && l.onHand >= 30);
console.log(elsewhere.length ? `Try ${elsewhere[0]!.storeId}` : "No other store has 30 bags");

try {
  await inventory.reserve("CEMENT-40LB", "store-3", 10);
} catch (error) {
  if (error instanceof InsufficientStockError) console.log(`Sold out here: ${error.onHand} left`);
  else throw error;
}
```

“永远不要卖出你没有的库存”这条规则只住在服务器上；一台被修改过的或者有缺陷的收银机无法破坏它。`requestId` 让一个客户端在超时之后可以安全地重试一次预留，而不会预留两次，这项技术在[幂等键](../幂等键/)中有所讲解。`StockLevel` 和 `ReserveRequest` 类型在双方之间共享，这就是用代码表达的协议契约。

## 何时使用

- 好几个用户或设备必须共享一组一致的、实时的数据。
- 业务规则、安全检查或许可证必须在一个用户无法篡改的地方强制执行。
- 你希望集中地更新逻辑，而无需重新部署每一个客户端。
- 客户端的资源有限（浏览器、手机、自助终端、嵌入式设备），繁重的工作应当放在受管理的硬件上。
- 你需要对一项资源进行集中的审计、备份和访问控制。

## 何时不使用

- 参与者的角色和资源大致相当，而一台中心服务器会成为唯一的瓶颈；考虑[对等架构](../对等架构/)。
- 应用程序必须能够长时间完全离线工作，并且没有可用的中心权威；使用带有复制的本地优先设计，例如一个[无冲突复制数据类型](../无冲突复制数据类型/)。
- 服务器必须在事件发生时把它们推送给许多消费者，而客户端主要是在监听；一个带有[发布-订阅通道](../发布-订阅通道/)的[事件驱动架构](../事件驱动架构/)比反复轮询更合适。
- 客户端和服务器需要位置透明、动态发现以及许多异构的服务；在它们之间增加一个[代理者模式](../代理者模式/)。
- 一切都在一台机器上的一个进程中运行。一条网络边界只会增加故障模式，而没有任何好处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 共享数据只有一份权威的副本 | 服务器是一个瓶颈，并且在没有复制的情况下是一个单点故障 |
| 规则和安全在客户端无法绕过的地方得到强制执行 | 每一次交互都要付出网络延迟，并且可能中途失败 |
| 服务器和客户端独立地部署和演进 | 协议的变更需要版本控制和向后兼容 |
| 简单的心智模型：谁调用谁总是很清楚 | 服务器容量必须随着客户端的数量而增长 |
| 客户端可以又瘦又便宜 | 当服务器或网络宕机时，客户端就毫无用处 |
| 集中的备份、审计和访问控制 | 服务器的运营者要承担所有人请求的成本 |

核心矛盾在于集中化。把资源及其规则放在一个地方，正是让数据保持一致、让规则值得信任的原因，也正是让服务器成为一个瓶颈、一个成本中心和一个攻击目标的原因。现代基础设施中的大部分东西（负载均衡器、只读副本、缓存、CDN、故障转移）的存在，都是为了在物理上分散负载的同时，保持“一台服务器”在逻辑上的简单性。当连这样都不够时，或者当没有任何一方应当被信任为中心权威时，你就进入了对等网络的领地。

## 实现要点

- **永远不要信任客户端。** 在服务器上校验每一项输入，即使客户端已经校验过了。
- **优先采用无状态的请求处理。** 把会话状态放在请求中（一个令牌）或者放在一个共享的存储中，使任何一个副本都可以服务任何一个请求，并且你可以向外扩展。
- **为部分失败而设计。** 客户端需要在每一次调用上设置[超时](../超时/)、谨慎的[重试](../重试/)行为，以及服务器上的幂等操作。
- **为协议标注版本。** 增加字段，而不是修改它们；在一段规定的时间内支持旧的客户端。门店中的收银机可能会在服务器更新几周之后才更新。
- **有意识地选择交互风格。** 基于 HTTP 的[请求-应答](../请求-应答/)是默认选择；诸如 gRPC 之类的[远程过程调用](../远程过程调用/)框架让调用看起来像是本地的，这很方便，但也可能掩盖网络的代价。
- **当客户端类型出现分化时，为每一种客户端塑造 API。** 一个 [API 网关](../api-网关/)或[服务于前端的后端](../服务于前端的后端/)位于服务器一侧，为网页、移动和合作伙伴客户端量身定制响应。
- **测试契约。** 在客户端和服务器之间共享类型或模式（OpenAPI、Protocol Buffers），并在双方的构建中运行契约测试。

## 已知应用

- 万维网：浏览器是客户端，而网页服务器应答 HTTP 请求，如 RFC 9110 所规定的那样。
- 诸如 PostgreSQL 和 MySQL 之类的关系型数据库：应用程序作为客户端通过一个线路协议进行连接。
- 电子邮件：邮件客户端使用 SMTP 向邮件服务器发送邮件，使用 IMAP 从邮件服务器读取邮件。
- 域名系统：解析器查询名称服务器，而名称服务器本身又是其他名称服务器的客户端。
- X 窗口系统：一个命名颠倒的例子，在那里“服务器”是用户机器上的显示器，而应用程序是它的客户端。

## 相关模式

- [对等架构](../对等架构/)：对称的替代方案，在那里每一个节点既是客户端又是服务器。
- [分层架构](../分层架构/)：服务器通常的内部结构，也是 N 层级部署的基础。
- [代理者模式](../代理者模式/)：增加一个定位服务器并转发请求的中介，让客户端与服务器的位置解耦。
- [远程过程调用](../远程过程调用/)：客户端调用服务器的一种方式，让远程调用看起来像本地调用。
- [请求-应答](../请求-应答/)：客户端-服务器所依赖的基本消息交换。
- [API 网关](../api-网关/)：位于许多服务器前面的单一的服务器端入口。
- [服务于前端的后端](../服务于前端的后端/)：每一种客户端类型一个服务器，使每一个客户端都得到一个为它塑造的 API。
- [超时](../超时/)：每一个客户端针对一台缓慢的服务器所需要的第一道防线。

## 参考文献与延伸阅读

- Len Bass、Paul Clements 和 Rick Kazman，*Software Architecture in Practice*，第 4 版，Addison-Wesley，2021 年。把客户端-服务器作为一种组件与连接器模式来讨论。
- Roy Thomas Fielding，“Architectural Styles and the Design of Network-based Software Architectures”，博士论文，加州大学欧文分校，2000 年。第 3 章综述了客户端-服务器及其变体；第 5 章从中推导出了 REST。<https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- David Garlan 和 Mary Shaw，“An Introduction to Software Architecture”，卡内基梅隆大学技术报告 CMU-CS-94-166，1994 年。<https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9110>
- Andrew S. Tanenbaum 和 Maarten van Steen，*Distributed Systems: Principles and Paradigms*，第 2 版，Pearson Prentice Hall，2007 年。第 2 章关于系统架构。
- Microsoft，“N-tier architecture style”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Wikipedia，“Client-server model”。<https://en.wikipedia.org/wiki/Client%E2%80%93server_model>
