---
title: 代理者模式
slug: 代理者模式
category: architecture
kind: pattern
summary: 通过让每一个请求都经过一个中介，由它找到合适的服务器、转发调用并返回结果，把客户端与远程服务的位置和实现解耦。
aliases:
  - 代理者架构
  - 对象请求代理
  - Broker architecture
  - Object request broker
tags:
  - architecture-style
  - distributed-systems
  - middleware
  - location-transparency
related:
  - 代理模式
  - 远程过程调用
  - 消息代理
  - 客户端-服务器架构
  - 服务注册表
  - 服务端发现
  - 服务网格
  - api-网关
---
# 代理者模式

## 概要

代理者模式在一个分布式系统的客户端和服务器之间放置一个中介。服务器向代理者注册它们的服务；客户端通过本地代理调用服务，就好像它们是本地对象一样；代理者定位一台合适的服务器，转发请求，并传回响应。客户端永远不需要知道一项服务在哪里运行、用什么语言编写，或者存在多少个副本。

## 别名

代理者架构、对象请求代理（ORB），后者是 CORBA（公共对象请求代理架构）所使用的术语。

## 意图

把一个由相互解耦、通过远程服务调用进行交互的组件构成的分布式系统组织起来，把网络位置、传输和平台差异隐藏在一个统一的中介之后，使组件可以被增加、移动、替换和复制，而无需改变它们的调用者。

## 问题

一家物流公司为它的企业客户运营着一个结账流程。为了给一次发货报价，结账代码需要来自计费服务的一个费率、来自仓库调度器的一个时段，以及针对国际包裹的一个关税估算。每一项服务都由不同的团队用不同的语言构建，并运行在它自己的主机上。

如今，结账代码直接调用每一项服务。它持有硬编码的主机名、每项服务一个手写的 HTTP 客户端、为关税服务准备的一种不同的序列化格式，以及三个不同的重试循环。当计费团队搬到一个新的数据中心时，结账不得不带着新的地址重新部署。当调度器被拆分为两个区域实例时，每一个调用者都不得不学会该调用哪个区域。增加第四项服务，意味着又要手写一个客户端。

调用者满是与报价毫无关系的分布式管道代码。它们只想写下 `rates.quote(shipment)` 并得到一个答案，无论计费服务今天恰好在哪里运行。

## 背景与制约因素

- **组件是分布式的、异构的。** 服务运行在不同的主机、语言和平台上。
- **位置会改变。** 服务会移动、向外扩展、故障转移和被拆分，而调用者不应当需要关心这些。
- **远程调用应当看起来很简单。** 应用开发者希望通过一次方法调用来调用一项服务，而不是手工制作请求。
- **远程调用不是本地调用。** 它们会部分失败，需要花费时间，并消耗带宽；过多的透明性会掩盖这一点。
- **服务必须是可以被发现的。** 必须有某样东西知道哪些服务器此刻提供哪些服务。
- **互操作性。** 构建在不同代理者或协议之上的系统有时需要相互交谈。
- **中介位于每一条路径之上。** 无论什么东西位于中间，都会增加延迟，并且必须是高可用的。

## 解决方案

引入一个负责协调通信的**代理者**组件：注册服务器，为客户端定位它们，转发请求，并返回结果和错误。客户端和服务器只与代理者交谈，通过隐藏远程机制的代理进行。

正如 *Pattern-Oriented Software Architecture*（POSA1）中所描述的，参与者有：

- **客户端**：想要一项服务的应用代码。它调用一个客户端代理上的方法。
- **客户端代理**：一个与远程服务具有相同接口的本地替身。它对调用进行编组（把方法名和参数转换为一条消息），把它发送给代理者，等待应答，并对结果或错误进行解组。这是一个远程[代理模式](../代理模式/)。
- **代理者**：维护一份关于哪些服务器提供哪些服务的注册表，接收请求，挑选一台服务器（可能在好几台之间进行负载均衡），转发请求，并把应答路由回去。它还可能提供命名、安全和生命周期服务。
- **服务器端代理**（常被称为骨架）：接收被转发过来的请求，对它们进行解组，调用真正的服务实现，并对响应进行编组。
- **服务器**：实际的服务实现。它在启动时向代理者注册自己。
- **桥接**（可选）：连接两个使用不同协议的代理者，使一个网络上的客户端可以到达另一个网络上的服务器。

接口通常在一种[接口描述语言](https://en.wikipedia.org/wiki/Interface_description_language)（CORBA IDL、Protocol Buffers、Thrift）中定义一次，代理则从中生成。

### 代理者与消息代理以及类似的模式

本目录中包含好几个容易混淆的中介：

- [消息代理](../消息代理/)（来自 *Enterprise Integration Patterns*）是一个接收异步消息并把它们路由到目的地的枢纽。发送者发布消息后就继续前进。POSA 的代理者关乎同步的远程调用：调用者发起一次看起来像方法调用的调用，并等待一个带类型的结果。被称为“消息代理”的现代产品（RabbitMQ、ActiveMQ）属于前者。
- [远程过程调用](../远程过程调用/)是代理者所支持的交互风格；代理者在其之上增加了位置透明性和一个注册表。普通的 RPC 客户端通常直接连接到一台已知的服务器。
- 带有[服务端发现](../服务端发现/)的[服务注册表](../服务注册表/)是同样这些职责在微服务中的分解：一个注册中心知道实例在哪里，而一个路由器或负载均衡器转发请求。
- 一个 [API 网关](../api-网关/)是一个面向外部客户端的边缘中介，专注于系统边界上的路由、聚合和安全，而不是内部组件之间的一种通用调用结构。
- 一个[服务网格](../服务网格/)把代理者的职责（发现、路由、重试、加密）分散到每一项服务旁边的一个边车中，这消除了那个单一的中心跳点。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant CP as RatingService proxy
    participant B as Broker
    participant SP as Skeleton
    participant S as Rating server
    S->>B: register("RatingService", endpoint)
    C->>CP: quote(shipment)
    CP->>B: request {service, method, args}
    B->>B: look up a live server
    B->>SP: forward request
    SP->>S: quote(shipment)
    S-->>SP: Quote
    SP-->>B: response
    B-->>CP: response
    CP-->>C: Quote
```

在启动时，每一台服务器都向代理者注册它的服务。当客户端调用其代理上的一个方法时，代理把这次调用编组成一个请求，并把它交给代理者。代理者查找一台提供这项服务的服务器，把请求转发给那台服务器的骨架，并传回响应。对客户端来说，`quote` 是一个普通的异步方法。如果计费服务移动了位置，或者增加了第二个实例，只有代理者的注册表会改变。

## 示例

这个 TypeScript 代理者连接那些按名字进行注册的服务。客户端代理在运行时用一个 JavaScript `Proxy` 生成，并以服务接口作为类型，所以客户端代码读起来就像本地调用。网络被抽象在一个 `Endpoint` 函数之后；在生产环境中，它会是一次 HTTP 或 gRPC 调用，而代理者会作为它自己的进程运行。

```typescript
// ---- protocol shared by everyone ----
interface BrokerRequest { requestId: string; service: string; method: string; args: unknown[] }
type BrokerResponse =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; error: { code: string; message: string } };

type Endpoint = (request: string) => Promise<string>; // serialized in, serialized out

export class ServiceUnavailableError extends Error {
  constructor(service: string) {
    super(`No live server for service "${service}"`);
    this.name = "ServiceUnavailableError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

// ---- broker ----
export class Broker {
  private readonly registry = new Map<string, Endpoint[]>();
  private readonly cursor = new Map<string, number>();

  register(service: string, endpoint: Endpoint): () => void {
    this.registry.set(service, [...(this.registry.get(service) ?? []), endpoint]);
    return () => this.registry.set(service, (this.registry.get(service) ?? []).filter((e) => e !== endpoint));
  }

  async forward(raw: string): Promise<string> {
    const request = JSON.parse(raw) as BrokerRequest;
    const endpoints = this.registry.get(request.service) ?? [];
    // Try each registered server once, starting from the next one in round-robin order.
    const start = this.cursor.get(request.service) ?? 0;
    this.cursor.set(request.service, start + 1);
    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[(start + i) % endpoints.length]!;
      try {
        return await endpoint(raw);
      } catch {
        // transport failure: try the next server
      }
    }
    const failure: BrokerResponse = {
      requestId: request.requestId,
      ok: false,
      error: { code: "UNAVAILABLE", message: new ServiceUnavailableError(request.service).message },
    };
    return JSON.stringify(failure);
  }
}

// ---- server-side proxy (skeleton) ----
export function skeleton<T extends object>(implementation: T): Endpoint {
  return async (raw) => {
    const { requestId, method, args } = JSON.parse(raw) as BrokerRequest;
    const fn = (implementation as Record<string, unknown>)[method];
    let response: BrokerResponse;
    if (typeof fn !== "function") {
      response = { requestId, ok: false, error: { code: "NO_SUCH_METHOD", message: method } };
    } else {
      try {
        response = { requestId, ok: true, result: await fn.apply(implementation, args) };
      } catch (e) {
        response = { requestId, ok: false, error: { code: "SERVER_ERROR", message: (e as Error).message } };
      }
    }
    return JSON.stringify(response);
  };
}

// ---- client-side proxy ----
type Remote<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never };

export function clientProxy<T extends object>(service: string, toBroker: Endpoint): Remote<T> {
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      if (typeof method !== "string" || method === "then") return undefined; // not a thenable
      return async (...args: unknown[]) => {
        const request: BrokerRequest = { requestId: crypto.randomUUID(), service, method, args };
        const response = JSON.parse(await toBroker(JSON.stringify(request))) as BrokerResponse;
        if (!response.ok) {
          if (response.error.code === "UNAVAILABLE") throw new ServiceUnavailableError(service);
          throw new RemoteError(response.error.code, response.error.message);
        }
        return response.result;
      };
    },
  });
}
```

两台计费服务器和一个调度器向代理者注册；结账代码只知道服务的名字和接口。

```typescript
interface Shipment { originZip: string; destinationCountry: string; weightKg: number }
interface Quote { carrier: string; priceCents: number; transitDays: number }

interface RatingService { quote(shipment: Shipment): Promise<Quote> }
interface SchedulerService { nextPickupSlot(warehouseId: string): Promise<string> }

const broker = new Broker();

// Servers register at startup (in production: over the network, with health checks).
const ratingImpl = (carrier: string): RatingService => ({
  async quote({ weightKg, destinationCountry }) {
    const base = destinationCountry === "US" ? 899 : 2_499;
    return { carrier, priceCents: base + Math.ceil(weightKg) * 120, transitDays: destinationCountry === "US" ? 3 : 7 };
  },
});
broker.register("RatingService", skeleton(ratingImpl("rating-east-1")));
const deregisterWest = broker.register("RatingService", skeleton(ratingImpl("rating-west-1")));
broker.register("SchedulerService", skeleton<SchedulerService>({
  async nextPickupSlot(warehouseId) { return `${warehouseId}: 2026-12-12T09:00-11:00`; },
}));

// Client side: the transport to the broker would be an HTTP call in production.
const toBroker: Endpoint = (raw) => broker.forward(raw);
const rates = clientProxy<RatingService>("RatingService", toBroker);
const scheduler = clientProxy<SchedulerService>("SchedulerService", toBroker);

async function quoteCheckout(shipment: Shipment, warehouseId: string) {
  const [quote, slot] = await Promise.all([rates.quote(shipment), scheduler.nextPickupSlot(warehouseId)]);
  return { ...quote, pickup: slot };
}

console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "DE", weightKg: 4.2 }, "wh-chicago"));
deregisterWest(); // the west server is retired; checkout code does not change
console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "US", weightKg: 1.0 }, "wh-chicago"));
```

结账调用 `rates.quote(shipment)` 并收到一个 `Quote`；它从来看不到主机名、序列化，也不知道是两台计费服务器中的哪一台作出了应答。让一台服务器退役、增加第三台，或者把一台移到另一个数据中心，都只会改变注册信息。错误仍然以带类型的异常的形式浮现出来，因为完全隐藏失败会让远程调用变得不诚实。

## 何时使用

- 好几个分布式服务（可能使用不同的语言或平台）以请求和响应的语义相互调用。
- 服务的位置、数量或版本经常变化，而调用者应当不受这些变化的影响。
- 你希望应用开发者通过带类型的接口、而不是手工构建的请求来调用远程功能。
- 你需要一些集中的地方来对远程调用应用横切性的策略：身份认证、配额、审计、路由。
- 你必须连接构建在不同中间件之上的系统，在代理者之间使用桥接。

## 何时不使用

- 只有两三项地址稳定的服务。一个带有一条配置项的直接客户端更简单；参见[客户端-服务器架构](../客户端-服务器架构/)。
- 通信天然就是异步的、发出即忘的。使用带有[消息代理](../消息代理/)的[消息传递](../消息传递/)，而不是阻塞式的远程调用。
- 延迟预算很紧张，每一次调用多一个网络跳点是不可接受的。优先选择客户端发现或者一个[服务网格](../服务网格/)，它们在服务之间直接路由。
- 你无法运营一个高可用的中心组件。代理者的一次宕机会让每一次交互都停下来。
- 调用频繁而细粒度。让远程调用看起来像本地调用，会鼓励那些进行数百次往返的设计；首先设计粗粒度的接口，就像在[远程外观](../远程外观/)中那样。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 位置透明：服务器可以移动和扩展，而无需修改客户端 | 每一次调用都要付出经过代理者的额外一跳 |
| 为远程服务提供带类型的、看起来像本地的接口 | 看起来像本地的调用掩盖了延迟和部分失败 |
| 中心注册表让负载均衡和故障转移成为可能 | 代理者是一个单点故障，也是潜在的瓶颈 |
| 跨语言和跨平台的互操作性 | 生成的存根和 IDL 增加了工具和版本控制的开销 |
| 为安全、审计和配额提供了一个地方 | 调试要跨越客户端、代理者和服务器进程 |
| 桥接连接了不同的中间件世界 | 重量级的代理者平台在历史上运营起来很复杂 |

核心矛盾在于透明与对分布的诚实之间。代理者的承诺是让远程服务看起来像本地的，这让它们容易使用，也容易被误用：一个为每一条订单明细调用一次远程方法的循环感觉无伤大雅，却要为每一次迭代付出一次网络往返。成功的基于代理者的系统保留了位置透明（调用者不知道服务器在哪里），而抛弃了本地性的幻觉（调用者知道一次调用是远程的、异步的、可能失败的）。这就是为什么现代的 RPC 框架会返回 promise，要求设置截止时间，并暴露带类型的错误码。

## 实现要点

- **从一份契约生成代理。** 使用一种 IDL 或模式（Protocol Buffers、OpenAPI、Thrift），并生成客户端和服务器的存根，使契约在一个地方标注版本。
- **让每一次调用都带有一个截止时间。** 客户端上的[超时](../超时/)以及经由代理者的截止时间传播，可以防止一台缓慢的服务器拖住所有的调用者。
- **让代理者保持高可用。** 在一个负载均衡器之后运行好几个代理者实例，注册状态要么被复制，要么从服务器的心跳中重建。
- **使用健康检查，而不仅仅是注册。** 服务器应当定期续约它们的注册，而代理者应当驱逐那些停止续约的服务器。
- **区分传输错误与应用错误。** 当操作是幂等的时候，在另一台服务器上重试前一类错误；永远不要盲目地重试后一类错误。
- **考虑去掉那个中心跳点。** 许多现代系统保留了代理者的注册表，但让客户端代理在一次查找之后直接调用服务器（[客户端发现](../客户端发现/)），或者把路由推进边车之中（[服务网格](../服务网格/)）。
- **传播上下文。** 在每一个请求信封中携带一个关联 ID、调用者的身份以及截止时间，使追踪可以跨越客户端、代理者和服务器。

## 已知应用

- 由对象管理组织（OMG）标准化的 CORBA，定义了带有由 IDL 生成的存根和骨架的对象请求代理，以及通过 IIOP（互联网 ORB 间协议）进行的 ORB 间桥接。
- Java RMI（远程方法调用）使用客户端存根和用于命名的 RMI 注册表；早期版本还会生成服务器端的骨架。
- Microsoft DCOM（分布式组件对象模型）为位于不同机器上的 COM 组件之间的调用充当代理。
- 许多 gRPC 部署使用一个诸如 Envoy 的代理或负载均衡器，作为生成的客户端存根与服务器之间的代理者。
- 企业服务总线和 API 管理平台常常在内部的消费者和提供者之间扮演代理者的角色。

## 相关模式

- [代理模式](../代理模式/)：客户端代理和服务器端代理都是远程代理。
- [远程过程调用](../远程过程调用/)：代理者所居间协调的交互风格。
- [消息代理](../消息代理/)：一个异步消息路由枢纽；同样的词，不同的模式。
- [客户端-服务器架构](../客户端-服务器架构/)：代理者所建立于其上的、更简单的直接安排。
- [服务注册表](../服务注册表/)和[服务端发现](../服务端发现/)：代理者的注册和转发职责，作为单独的微服务模式。
- [服务网格](../服务网格/)：一个去中心化的继任者，它把代理者的职责移进每一项服务的边车中。
- [API 网关](../api-网关/)：位于系统边缘、面向外部客户端的中介。
- [消息桥](../消息桥/)：连接两个消息系统，就像一个代理者桥接连接两个代理者那样。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。“Broker”模式。<https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。
- Frank Buschmann、Kevlin Henney 和 Douglas C. Schmidt，*Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*，Wiley，2007 年。在一套更大的分布式模式语言中重新审视了代理者。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。“Message Broker”，用于对比。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Michi Henning 和 Steve Vinoski，*Advanced CORBA Programming with C++*，Addison-Wesley，1999 年。
- gRPC 文档，“Introduction to gRPC”。<https://grpc.io/docs/what-is-grpc/introduction/>
- Wikipedia，“Broker pattern”。<https://en.wikipedia.org/wiki/Broker_pattern>
- Wikipedia，“Common Object Request Broker Architecture”。<https://en.wikipedia.org/wiki/Common_Object_Request_Broker_Architecture>
