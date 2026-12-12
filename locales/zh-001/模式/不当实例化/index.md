---
title: 不当实例化
slug: 不当实例化
category: anti-patterns
kind: anti-pattern
summary: 在每一个请求中都创建一个本应只创建一次并共享的对象的新实例，例如一个数据库连接池或 HTTP 客户端。
aliases:
  - 不当实例化
  - 每请求一个客户端
  - 每次调用都实例化
  - Client-per-Request
  - Per-Call Instantiation
tags:
  - performance
  - cloud
  - connection-management
  - resource-management
related:
  - 连接池
  - 对象池模式
  - 单例模式
  - 依赖注入
  - 享元模式
  - 延迟初始化
  - 繁忙数据库
  - 频繁-i-o
---
# 不当实例化

## 概要

不当实例化是这样一种习惯：在每一个请求都会运行的代码路径中，构造一个昂贵的、可共享的对象，例如一个数据库连接池、一个 HTTP 客户端、一个云 SDK 客户端或一个编译好的模板，然后在片刻之后就把它扔掉。每一次构造都要付出一份设置成本（套接字、TLS 握手、认证、元数据查找），而这个对象的设计初衷正是把这份成本分摊到成千上万次调用之上。在轻负载之下，一切看起来都没有问题；在真实的负载之下，服务会耗尽套接字、连接或内存，而延迟会在没有明显原因的情况下不断攀升。

## 别名

Microsoft 的 Azure 性能反模式目录使用了不当实例化（Improper Instantiation）这个名称。你还会听到“每请求一个客户端”、“在处理程序中 new 一个连接池”，或者在 .NET 世界中，那个让这个模式出名的特定的“每个请求一个 `HttpClient`”问题。

## 症状

- **吞吐量在 CPU 之前崩溃。** 服务在一个不高的请求率上就达到了饱和，而 CPU 和内存看起来都没有问题。限制是某种可数的东西：套接字、数据库连接、文件句柄。
- **套接字耗尽错误。** 客户端一侧出现诸如 `EADDRNOTAVAIL`、“address already in use”或“cannot assign requested address”之类的错误。几千个套接字处于 `TIME_WAIT` 状态，每一个在被关闭之后都要占用一个[临时端口](https://en.wikipedia.org/wiki/Ephemeral_port)一分钟甚至更久。
- **数据库报告“too many connections”。** 每一个请求都打开了一个新的连接池，所以数据库看到的连接数与并发请求数乘以实例数成正比，而不是一个小的、稳定的数字。
- **首字节的高延迟。** 追踪显示，在你本以为会复用一个[持久连接](https://en.wikipedia.org/wiki/HTTP_persistent_connection)的地方，每一次出站调用都有一次 TCP 连接和一次 TLS 握手。
- **内存增长和垃圾回收压力。** 大型对象（连接池、解析器、SDK 客户端内部的缓存）在每一个请求中被分配然后被丢弃。
- **负载测试通过了，生产环境却失败了。** 一个低并发的短时测试永远不会碰到持续的生产负载所会碰到的限制。

## 成因

- **复制粘贴的快速入门。** 文档常常用几行代码展示“创建一个客户端，发出一次调用”。被粘贴进一个请求处理程序之后，“创建”这一步每次都会运行。
- **错位的清理本能。** 那些被教导要释放自己所创建的一切的开发者，在每一次调用周围都写上 `try { ... } finally { client.close() }`，这对于一个从连接池借来的连接是正确的，而对于连接池本身是错误的。
- **对共享状态的恐惧。** 有些团队避免使用长期存在的对象，因为他们曾经碰到过一个线程安全方面的缺陷。大多数现代的客户端和连接池都是为并发使用而设计的，而且它们的文档也是这么说的。
- **隐藏的构造。** 一个辅助函数，或者一个生命周期为瞬态的依赖注入注册，每次被解析时都会创建一个新的客户端，所以这个问题在调用点上是看不见的。
- **无服务器和按调用的思维方式。** 在函数平台中，处理程序内部的代码在每一次调用时运行，而模块级别的代码在每个容器中只运行一次。把客户端的设置放在处理程序之中是一个常见的错误。

## 后果

- **资源耗尽。** 临时端口、文件描述符和数据库连接槽位都是有限的。耗尽它们会把一个性能问题变成一次故障。
- **浪费的延迟。** 一次到远程区域的 TLS 握手可能要花费几十毫秒，而这是在每一个请求中、而不是在每个连接的生命周期中只支付一次。
- **被转移到依赖上的负载。** 每一个新的连接池都要向数据库进行认证，而数据库把 CPU 花在了建立连接上，而不是查询上。这常常表现为一个[繁忙数据库](../繁忙数据库/)，即使查询本身很便宜。
- **在横向扩展时不可预测的失败。** 增加实例会成倍地增加连接数，所以横向扩展这个“修复”会让数据库的限制更早地到来。
- **失去的优化。** 为复用而构建的对象常常持有一些缓存（DNS 结果、预编译语句、认证令牌、模式元数据），而它们永远没有机会预热起来。

## 示例

一个库存服务暴露了一个返回一个 SKU（库存单位）的库存水平的端点。开发者在处理程序内部创建了一个 PostgreSQL 连接池，并在完成时结束它，相信这样能让资源保持整洁。

```typescript
import { createServer } from "node:http";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

async function getStockLevels(sku: string): Promise<StockLevel[]> {
  // Anti-pattern: a brand-new pool (and TCP + TLS + auth handshake) per request.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  try {
    const result = await pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  } finally {
    await pool.end();
  }
}

async function notifyReorder(sku: string): Promise<void> {
  // Same mistake for HTTP: a new keep-alive agent per call means nothing is ever kept alive.
  const { Agent, request } = await import("node:https");
  const agent = new Agent({ keepAlive: true });
  await new Promise<void>((resolve, reject) => {
    const req = request("https://purchasing.example.com/reorders", { method: "POST", agent }, (res) => {
      res.resume();
      res.on("end", () => resolve());
    });
    req.on("error", reject);
    req.end(JSON.stringify({ sku }));
  });
  agent.destroy();
}

createServer(async (req, res) => {
  const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
  const levels = await getStockLevels(sku);
  if (levels.every((l) => l.onHand === 0)) await notifyReorder(sku);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(levels));
}).listen(8080);
```

在每秒 20 个请求时，这能够工作。在十个实例上每秒 500 个请求时，数据库每秒会看到几千次连接尝试，每一次都要经过认证然后被拆除，而采购服务在每一次补货时都会看到一次全新的 TLS 握手。`max: 10` 这个设置毫无意义，因为每一个连接池恰好只服务一次查询。

## 重构后的方案

在每个进程中只创建一次可共享的对象，把它们传递给需要它们的代码，并且只在进程关闭时才关闭它们。连接池分发连接并把它们收回；代理在两次调用之间保持套接字打开。

```typescript
import { createServer } from "node:http";
import { Agent, request } from "node:https";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

// Long-lived, shared, safe for concurrent use. Created once at startup.
class InventoryRepository {
  constructor(private readonly pool: Pool) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const result = await this.pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  }
}

class PurchasingClient {
  constructor(private readonly agent: Agent, private readonly baseUrl: string) {}

  requestReorder(sku: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = request(
        new URL("/reorders", this.baseUrl),
        { method: "POST", agent: this.agent, headers: { "content-type": "application/json" }, timeout: 2_000 },
        (res) => {
          res.resume();
          res.on("end", () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`HTTP ${res.statusCode}`))));
        },
      );
      req.on("timeout", () => req.destroy(new Error("reorder request timed out")));
      req.on("error", reject);
      req.end(JSON.stringify({ sku }));
    });
  }
}

// Composition root: the only place that constructs infrastructure.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
const agent = new Agent({ keepAlive: true, maxSockets: 50 });
const inventory = new InventoryRepository(pool);
const purchasing = new PurchasingClient(agent, "https://purchasing.example.com");

const server = createServer(async (req, res) => {
  try {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    const levels = await inventory.stockFor(sku);
    if (levels.every((l) => l.onHand === 0)) await purchasing.requestReorder(sku);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(levels));
  } catch {
    res.writeHead(503).end();
  }
}).listen(8080);

// Close shared resources once, on shutdown.
process.on("SIGTERM", () => {
  server.close(async () => {
    agent.destroy();
    await pool.end();
  });
});
```

这些修改很小，却彻底改变了资源的使用情况：

- 连接池在启动时以一个经过深思熟虑的大小被创建一次。现在，数据库在每个实例上最多看到 20 个连接，而你可以算一算：实例数乘以连接池大小必须低于数据库的连接限制。
- 出站的 HTTP 复用套接字，所以 TLS 握手在每个连接上只发生一次，而 `maxSockets` 限制了服务能够向采购服务打开多少个连接。
- 构造位于一个地方，即组合根，这让生命周期变得可见、可测试。使用一个[依赖注入](../依赖注入/)容器时，用单例生命周期而不是瞬态生命周期来注册这些对象。
- 清理仍然会发生，但是在正确的粒度上：在进程关闭时进行一次。

在其他地方应用这个修复的一些说明：

- **阅读客户端关于线程安全和生命周期的文档。** 大多数官方的 SDK 客户端（用于数据库、对象存储、消息代理和 HTTP）都明确地说明，一个实例应当在应用程序的整个生命周期中被复用。Microsoft 针对 .NET 的 `HttpClient` 的指南是一个众所周知的例子。
- **当心长期存在的对象中的陈旧状态。** 一个只解析一次 DNS 并永远保持连接的客户端，不会注意到一次故障切换。配置连接的生命周期或空闲超时，使连接定期地回收，而不是退回到每个请求都创建的做法。
- **在无服务器函数中，在处理程序之外进行初始化。** 模块级别的代码在每个容器中只运行一次，并在热调用之间被复用。
- **不要把一个共享的对象与全局可变状态混为一谈。** 共享连接池和客户端；把特定于请求的数据（用户身份、事务状态）保存在每个请求的对象之中。
- **用指标来证明它。** 跟踪打开的连接数、连接的创建速率，以及处于 `TIME_WAIT` 状态的套接字。修复之后，在稳定状态下创建速率应当降到接近于零。

## 何时使用

为每一个请求创建一个对象，有时是正确的、有意为之的选择：

- **对象很便宜，并且不持有外部资源。** 值对象、小型数据传输对象和请求范围的上下文本来就是要在每一个请求中被创建的。
- **对象不能安全地并发使用，并且无法被池化。** 有些遗留的驱动程序或解析器会保存每次调用的状态。优先使用一个实例池，但如果使用得很少，每次调用都创建也是可以接受的。
- **隔离比性能更重要。** 一个一次性的管理脚本，一个需要一个全新的客户端以避免共享状态的测试，或者一个每租户的凭据绝不能混在一起的安全边界。
- **非常低的、突发性的量。** 一个只发出三次调用的夜间作业，从一个长期存在的客户端中得不到任何好处，而一个短期存在的客户端可以避免整天保持空闲连接处于打开状态。

## 何时不使用

- **在任何热点请求路径上。** 连接池、HTTP 客户端、SDK 客户端以及编译好的正则表达式或模板都属于进程范围。
- **当对象包装了网络连接时。** 套接字和 TLS 会话恰恰是一个客户端之所以存在、要去复用的那种昂贵资源。
- **当你进行横向扩展时。** 每个请求都创建会把连接数乘以实例数，并会触及数据库或端口的限制。
- **在会被热复用的无服务器处理程序中。** 在处理程序内部创建客户端，丢掉了一个热容器的主要好处。
- **当库的文档说明了单例生命周期时。** 与预期的生命周期作对，既会招致性能问题，也会招致微妙的缺陷。

## 相关模式

- [连接池](../连接池/)：不当实例化通过每个请求创建一个新的连接池而使之失效的机制。
- [对象池模式](../对象池模式/)：复用那些无法被并发共享的昂贵对象的一般模式。
- [单例模式](../单例模式/)：保证只有一个实例的一种方式，尽管显式地传递实例通常比一个全局访问器更干净。
- [依赖注入](../依赖注入/)：让生命周期变得明确；把一个客户端注册为瞬态是一个常见的隐藏原因。
- [延迟初始化](../延迟初始化/)：在第一次使用时、而不是在启动时创建共享的对象，但仍然只创建一次。
- [享元模式](../享元模式/)：在许多次使用之间共享不可变的内在状态，这是一种相关的复用形式。
- [繁忙数据库](../繁忙数据库/)：当数据库把时间花在接受连接上时，你可能会看到的一个症状。
- [频繁 I/O](../频繁-i-o/)：一个兄弟性能反模式，关乎的是太多小的调用，而不是太多新的客户端。

## 参考文献与延伸阅读

- Microsoft，“Improper Instantiation antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/improper-instantiation/>
- Microsoft，“Performance antipatterns for cloud applications”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Microsoft，“Guidelines for using HttpClient”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines>
- Node.js 文档，“HTTP”模块，包括 `http.Agent` 和 keep-alive 行为。<https://nodejs.org/api/http.html>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。涵盖了连接池、资源耗尽和容量方面的反模式。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia，“Connection pool”。<https://en.wikipedia.org/wiki/Connection_pool>
- Wikipedia，“HTTP persistent connection”。<https://en.wikipedia.org/wiki/HTTP_persistent_connection>
- Wikipedia，“Ephemeral port”。<https://en.wikipedia.org/wiki/Ephemeral_port>
