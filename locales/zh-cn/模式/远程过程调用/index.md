---
title: 远程过程调用
slug: 远程过程调用
category: enterprise-integration
kind: pattern
summary: 通过让一个应用程序调用另一个应用程序所暴露的一个过程并等待其结果，就好像这次调用是本地的一样，来集成应用程序。
aliases:
  - 远程过程调用
  - RPC
  - Remote Procedure Call
tags:
  - integration-styles
  - synchronous
  - eip
  - distributed-systems
related:
  - 消息传递
  - 共享数据库
  - 文件传输
  - 请求-应答
  - 代理模式
  - 断路器
  - 超时
  - 幂等键
---
# 远程过程调用

## 概要

远程过程调用让一个应用程序请求另一个应用程序做某件事，并等待答案。所属的应用程序暴露的是操作，而不是数据；调用者通过一个看起来像普通函数的客户端桩，跨越网络调用它们。它是最为人熟悉的集成风格，因为它复用了每个人都已经了解的编程模型，而这种熟悉性既是它的长处，也是它的陷阱。

## 别名

远程过程调用（[RPC](https://en.wikipedia.org/wiki/Remote_procedure_call)）。面向对象的变体被称为远程方法调用、分布式对象或远程服务。请求响应风格的 HTTP API、gRPC、SOAP 和 JSON-RPC 都是同一个模式的现代形式。

## 意图

让一个应用程序通过直接地、同步地调用另一个应用程序的操作，来使用它的功能和数据，同时所有者把它的数据和业务规则封装在这些操作之后。

## 问题

一家网上商店的结账流程需要在收款之前预留库存。库存住在库存应用程序中，由另一个团队拥有。把库存水平作为一个夜间文件导出太陈旧了：到了晚上，一半“可售”的商品已经没了。直接读取库存数据库今天也许能行，但库存团队会失去修改他们的模式的能力，而结账流程将不得不重新实现那些已经存在于库存代码中的预留规则（安全库存、按仓库分配、为“网上下单、门店取货”保留的库存）。

结账流程真正想要的，是说出“为订单 8812 预留两件 KETTLE-1”，然后得到“已预留，预留编号 R-551，15 分钟后过期”或者“库存不足”。它想请求数据的所有者执行这项操作，并且它想在继续进行付款之前得到答案。

## 背景与制约因素

- **封装。** 所属的应用程序应当保护它的数据和规则。调用者应当依赖于操作，而不是数据表。
- **即时性。** 许多交互现在就需要一个答案：一个价格、一次授权、一次预留。没有它，调用者就无法继续进行。
- **熟悉性。** 开发者知道如何调用函数。一个看起来像函数调用的模型可以被迅速地采用。
- **网络不是一次函数调用。** 远程调用可能很慢，可能在中途失败，可能在不告诉你它是否发生了的情况下超时，并且会以一次本地调用永远不会出现的方式失败。这些就是[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)。
- **时间上的耦合。** 两个应用程序必须在同一时刻都在运行并且健康，调用才能成功。
- **交互频繁。** 像本地对象那样设计的接口（许多小的 getter），在每一次调用都要跨越网络时，会变得慢得令人痛苦。
- **契约的演进。** 操作的签名是一份共享的契约；修改它们需要双方都小心谨慎。

## 解决方案

所属的应用程序发布一组带有已定义接口的过程，通常使用诸如 Protocol Buffers、OpenAPI 或 WSDL 之类的[接口描述语言](https://en.wikipedia.org/wiki/Interface_description_language)。调用者通过发送一个包含操作名称和参数的请求来调用一个过程；提供者执行它，并送回一个结果或一个错误。工具会生成一个客户端桩（一个远程[代理模式](../代理模式/)），使这次调用在代码中看起来就像一个本地对象上的方法。

参与者有：

- **客户端**：需要完成某件事情的应用程序。
- **客户端桩**：编组参数，发送请求，等待，然后解组响应或错误。超时、重试和认证都应当放在这里。
- **传输**：承载请求和响应的 HTTP/1.1、HTTP/2 或其他协议。
- **服务器骨架或分派器**：接收请求，找到过程，解组参数，然后调用它。
- **服务实现**：所有者的业务逻辑，它对自己的数据保持唯一的控制权。
- **接口契约**：各项操作、它们的参数和结果类型，以及它们的错误码。

与[共享数据库](../共享数据库/)的关键区别在于共享的是什么：是行为而不是数据。与[消息传递](../消息传递/)的关键区别在于时间：调用者会等待，而且双方必须同时在线。消息传递也可以承载一个请求及其回复，即[请求-应答](../请求-应答/)模式，但在那里，如果提供者停机了，请求会安全地待在一个通道中；而对于远程过程调用，它会失败。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant S as Client stub
    participant D as Dispatcher
    participant I as Inventory service
    C->>S: reserve({sku, quantity, orderId})
    S->>D: POST /rpc {"method":"reserve", "params":...}
    D->>I: reserve(params)
    I-->>D: Reservation
    D-->>S: {"result": {...}}
    S-->>C: Promise resolves with Reservation
    Note over S,D: On timeout the client cannot know whether reserve ran
```

客户端与一个实现了与服务相同接口的桩交谈。桩把调用变成一个请求，分派器再把它变回一次调用，而结果沿着同样的路线反向传回。图中的注释正是本地调用的假象所隐藏的那部分：当响应丢失时，客户端不知道操作是否发生了，所以改变状态的操作必须可以安全地重复执行。

## 示例

这个示例使用基于 HTTP 的 [JSON-RPC](https://en.wikipedia.org/wiki/JSON-RPC) 2.0，以便让各个活动部件保持可见；gRPC 或一个有类型的 HTTP API 从调用者一方看起来也是一样的。接口作为一个 TypeScript 类型被共享，客户端桩在运行时用一个 `Proxy` 生成，而桩会强制执行一个超时，并把远程错误转换为有类型的异常。

```typescript
// contract.ts: shared by client and server, the "interface description"
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(request: { orderId: string; sku: string; quantity: number }): Promise<Reservation>;
  release(request: { reservationId: string }): Promise<{ released: boolean }>;
}

export const RpcErrorCodes = { OutOfStock: 1001, MethodNotFound: -32601, InternalError: -32603 } as const;

export interface JsonRpcRequest { jsonrpc: "2.0"; id: number; method: string; params: unknown }
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: number; result: unknown }
  | { jsonrpc: "2.0"; id: number; error: { code: number; message: string; data?: unknown } };

export class RemoteError extends Error {
  constructor(public readonly code: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "RemoteError";
  }
}
```

客户端桩：

```typescript
type Remote<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<R> : never;
};

export function createRpcClient<T extends object>(
  endpoint: string,
  options: { timeoutMs: number; token: string },
): Remote<T> {
  let nextId = 1;
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      // Without this guard, awaiting the client would treat it as a thenable.
      if (typeof method !== "string" || method === "then") return undefined;
      return async (params: unknown) => {
        const request: JsonRpcRequest = { jsonrpc: "2.0", id: nextId++, method, params };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${options.token}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) throw new RemoteError(response.status, `HTTP ${response.status} calling ${method}`);
        const body = (await response.json()) as JsonRpcResponse;
        if ("error" in body) throw new RemoteError(body.error.code, body.error.message, body.error.data);
        return body.result;
      };
    },
  });
}
```

服务器一方把请求分派给一个普通的实现对象，所以库存团队编写的是平常的业务代码：

```typescript
import { createServer } from "node:http";

export function createDispatcher<T extends object>(service: T) {
  return async (request: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const handler = (service as Record<string, unknown>)[request.method];
    const isPublished = request.method !== "constructor" && Object.hasOwn(Object.getPrototypeOf(service), request.method);
    if (typeof handler !== "function" || !isPublished) {
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.MethodNotFound, message: "method not found" } };
    }
    try {
      const result: unknown = await handler.call(service, request.params);
      return { jsonrpc: "2.0", id: request.id, result };
    } catch (error) {
      if (error instanceof RemoteError) {
        return { jsonrpc: "2.0", id: request.id, error: { code: error.code, message: error.message, data: error.data } };
      }
      console.error(error);
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.InternalError, message: "internal error" } };
    }
  };
}

class InventoryServiceImpl implements InventoryService {
  // Reservations are keyed by orderId and sku, so a retried call returns the original reservation.
  private readonly reservations = new Map<string, Reservation>();
  private readonly available = new Map<string, number>([["KETTLE-1", 40]]);

  async reserve(req: { orderId: string; sku: string; quantity: number }): Promise<Reservation> {
    const key = `${req.orderId}:${req.sku}`;
    const existing = this.reservations.get(key);
    if (existing) return existing;
    const onHand = this.available.get(req.sku) ?? 0;
    if (onHand < req.quantity) {
      throw new RemoteError(RpcErrorCodes.OutOfStock, "out of stock", { sku: req.sku, available: onHand });
    }
    this.available.set(req.sku, onHand - req.quantity);
    const reservation: Reservation = {
      reservationId: crypto.randomUUID(),
      sku: req.sku,
      quantity: req.quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    this.reservations.set(key, reservation);
    return reservation;
  }

  async release(req: { reservationId: string }): Promise<{ released: boolean }> {
    for (const [key, r] of this.reservations) {
      if (r.reservationId === req.reservationId) {
        this.reservations.delete(key);
        this.available.set(r.sku, (this.available.get(r.sku) ?? 0) + r.quantity);
        return { released: true };
      }
    }
    return { released: false };
  }
}

const dispatch = createDispatcher(new InventoryServiceImpl());
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const reply = await dispatch(JSON.parse(Buffer.concat(chunks).toString("utf8")) as JsonRpcRequest);
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}).listen(8080);
```

而结账流程使用这个桩，就好像库存是一个本地对象一样，同时仍然处理那些使它成为远程调用的失败：

```typescript
const inventory = createRpcClient<InventoryService>("http://inventory.internal:8080/rpc", {
  timeoutMs: 800,
  token: process.env.INVENTORY_TOKEN ?? "",
});

export async function reserveForCheckout(orderId: string, sku: string, quantity: number) {
  try {
    return { ok: true as const, reservation: await inventory.reserve({ orderId, sku, quantity }) };
  } catch (error) {
    if (error instanceof RemoteError && error.code === RpcErrorCodes.OutOfStock) {
      return { ok: false as const, reason: "out-of-stock" };
    }
    // Timeout or network failure: the reservation may or may not exist. Retrying is safe
    // because reserve is idempotent per orderId and sku.
    throw error;
  }
}
```

值得关注的是那些一次本地调用永远不需要的代码行：一个超时，一个针对业务结果的显式错误码，以及一个幂等的 `reserve`，使在一次含糊不清的失败之后进行的重试不会把库存预留两次。

## 何时使用

- 调用者在能够继续之前需要一个答案：一次报价、一次信用检查、一次库存预留、一次授权。
- 所属的应用程序必须保持对它的数据和规则的控制，而调用者应当看到的是操作而不是数据表。
- 交互是一次负载较小、结果清晰的查询或命令。
- 双方运行在同一个组织中，有可靠的网络和相当的可用性目标。
- 你在向期望一种请求响应协议的客户端暴露一个公共 API，例如 Web 和移动前端。

## 何时不使用

- 调用者并不立即需要结果，例如发送一封确认电子邮件或更新一个搜索索引。使用[消息传递](../消息传递/)，使工作在接收者停机时也能保留下来。
- 一条长长的同步调用链会让你的可用性变成每一个服务的可用性的乘积。五个各自为 99.9% 的服务，最多只能给你大约 99.5%。
- 操作需要数分钟。使用[异步请求-应答](../异步请求-应答/)或消息传递，而不是让一个连接一直保持打开。
- 一个事件需要到达许多感兴趣的应用程序。依次调用它们中的每一个会把发送者与每一个接收者耦合在一起；改为发布一个事件。
- 你需要移动大批量的数据，例如数百万行的夜间抽取。[文件传输](../文件传输/)更廉价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把数据和规则封装在操作之后 | 调用者和提供者必须同时可用 |
| 即时的、同步的答案 | 延迟会沿着调用链累加 |
| 熟悉的编程模型，并有强大的工具支持 | 把网络的失败模式隐藏在一个看似本地的调用之后 |
| 契约可以是有类型的，并可以生成代码 | 含糊不清的失败要求操作是幂等的 |
| 单次交互很容易推理 | 交互频繁的接口在网络上表现很差 |
| 与负载均衡器、网关和缓存配合良好 | 当一个依赖变慢时会发生级联失败 |

核心矛盾在于便利性与对网络的诚实之间。远程过程调用之所以成功，是因为一次远程调用看起来就像一次本地调用，而它之所以失败，也是出于同样的原因。Jim Waldo 及其同事在“A Note on Distributed Computing”中提出了这一论点：延迟、部分失败和并发让远程调用与本地调用有着根本的不同，而一个隐藏这种差异的接口会招致缺陷。使用这个模式，但要为网络来设计接口：粗粒度的操作、显式的超时、有类型的错误码，以及幂等的写入。

## 实现要点

- **总是设置一个超时。** 每一次远程调用都需要一个[超时](../超时/)，以及一个在下游调用中传播的截止时间，使一个请求不会在它的调用者已经放弃之后还继续工作。
- **让写入保持幂等。** 使用自然键或一个[幂等键](../幂等键/)，使在一次含糊不清的失败之后进行重试是安全的。
- **有选择地重试。** 对暂时性的错误进行带退避的[重试](../重试/)，而永远不要重试诸如“库存不足”之类的业务错误。
- **防范缓慢的依赖。** 把调用包裹在一个[断路器](../断路器/)中，并在合理的时候提供一个后备方案。
- **设计粗粒度的操作。** 一次预留整个购物车的调用，胜过十次各自预留一个明细行的调用。
- **为契约标注版本。** 增加字段而不是修改它们，在迁移期间保留旧的操作，并使用工具（Protocol Buffers 的字段编号、OpenAPI 的差异比较）来捕获破坏性的变化。
- **不要泄露内部。** 把内部异常映射为稳定的错误码；永远不要把堆栈跟踪发送给调用者。
- **测试。** 同时针对桩和真实分派器运行的契约测试，能捕获到任何一方的单元测试都会遗漏的偏离。

## 已知应用

- gRPC，它从 Protocol Buffers 定义生成客户端桩和服务器骨架，并运行在 HTTP/2 之上。
- 在 RFC 5531 中规定的 ONC RPC，它是网络文件系统（NFS）的基础。
- Java RMI、CORBA 和 SOAP Web 服务，同一思想的早期几代。
- JSON-RPC 2.0，例如被语言服务器协议和许多区块链节点 API 所使用。
- 微服务之间的大多数内部 HTTP API，无论它们被称作什么。

## 相关模式

- [消息传递](../消息传递/)：异步的替代方案，在接收者停机时，请求会在一个通道中等待，而不是失败。
- [请求-应答](../请求-应答/)：通过消息通道承载的请求和响应，提供类似 RPC 的交互，而没有时间上的耦合。
- [共享数据库](../共享数据库/)：共享数据而不是行为。
- [文件传输](../文件传输/)：按照日程批量地共享数据。
- [代理模式](../代理模式/)：客户端桩是服务的一个远程代理。
- [断路器](../断路器/)：防止一个出故障的提供者把它的调用者拖垮。
- [超时](../超时/)：限定一个调用者等待的时长。
- [幂等键](../幂等键/)：让重试的远程写入变得安全。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Remote Procedure Invocation”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/EncapsulatedSynchronousIntegration.html>
- Andrew D. Birrell 和 Bruce Jay Nelson，“Implementing Remote Procedure Calls”，*ACM Transactions on Computer Systems*，2(1)，1984 年。<https://doi.org/10.1145/2080.357392>
- Jim Waldo、Geoff Wyant、Ann Wollrath 和 Sam Kendall，“A Note on Distributed Computing”，Sun Microsystems Laboratories 技术报告，1994 年。
- Chris Richardson，“Pattern: Remote Procedure Invocation (RPI)”，microservices.io。<https://microservices.io/patterns/communication-style/rpi.html>
- JSON-RPC 工作组，“JSON-RPC 2.0 Specification”。<https://www.jsonrpc.org/specification>
- gRPC 文档，“Core concepts, architecture and lifecycle”。<https://grpc.io/docs/what-is-grpc/core-concepts/>
- R. Thurlow，“RPC: Remote Procedure Call Protocol Specification Version 2”，RFC 5531，2009 年。<https://www.rfc-editor.org/rfc/rfc5531>
- Microsoft，“Interservice communication in microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication>
