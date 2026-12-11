---
title: 大使模式
slug: 大使模式
category: cloud
kind: pattern
summary: 在你的服务旁边运行一个辅助进程，由它代理服务对一个远程依赖的出站调用，处理诸如重试、超时、路由和凭据之类的连接细节，使应用程序不必去处理它们。
aliases:
  - 大使容器
  - 出站代理边车
  - Ambassador Container
  - Outbound Proxy Sidecar
tags:
  - containers
  - distributed-systems
  - networking
  - kubernetes
related:
  - 边车模式
  - 适配器容器
  - 服务网格
  - 代理模式
  - 重试
  - 断路器
  - api-网关
  - 防腐层
---
# 大使模式

## 概要

大使是一个辅助进程，通常是一个部署在你的服务旁边的第二个容器，它位于服务与一个远程依赖之间。服务在 `localhost` 上与大使对话，就好像依赖是本地的一样，而大使会处理这场对话中混乱的部分：找到正确的端点、重试、超时、附加凭据，以及记录发生了什么。它是一个专门化的[边车模式](../边车模式/)，唯一的工作就是出站连接。

## 别名

大使容器（Ambassador container）、出站代理边车（outbound proxy sidecar）。Brendan Burns 和 David Oppenheimer 在他们 2016 年关于容器设计模式的论文中为它命名，与边车和[适配器容器](../适配器容器/)并列。

## 意图

把客户端的连接关注点从应用程序中移出来，放进一个单独的、可以独立部署的进程中，由它在本地代表远程服务，使应用程序保持简单，而连接逻辑可以在不触碰应用程序代码的情况下被共享、升级和配置。

## 问题

设想一个五年前用 TypeScript 编写的订单服务，以及一个较新的用 Go 编写的履约服务。两者都调用同一个库存服务。库存团队刚刚迁移到了一个分片的、多区域的部署：读取应当去往最近的副本，每一个请求都需要一个来自一个由平台每小时轮换的文件的短期持有者令牌，并且调用必须携带一个 W3C 追踪头，使运维团队可以端到端地跟踪一个请求。

现在每一个调用方团队都有了一个待办事项。TypeScript 团队用 Node.js 编写令牌轮换、重试逻辑和故障转移。Go 团队用 Go 编写同样的东西。第三个团队维护着一个同样读取库存的遗留 Java 批处理作业，在好几个月之内都无法发布一次变更。六周之后，库存团队改变了它的重试指导，而三个实现之间的差异变得更大了。当一次事故发生时，没有人能确定哪个客户端重试了什么，因为每一个都以不同的方式记录日志。

连接逻辑是真实的工作，而它属于与库存服务之间的关系，而不属于任何一个调用者的业务领域。在每一种语言中重复它是昂贵的、不一致的，并且改起来很慢。

## 背景与制约因素

- **连接逻辑是通用的，但很微妙。** 重试、[超时](../超时/)、[断路器](../断路器/)、端点发现以及凭据刷新很容易出错，重写起来也很乏味。
- **服务是多语言的。** 一个共享的库只对用它所针对的语言编写的调用者有帮助。
- **有些代码无法改变。** 遗留的或第三方的应用程序可能根本无法修改，但它们仍然需要新的行为。
- **所有权是分散的。** 拥有一个依赖的团队常常最清楚如何调用它，但它并不拥有调用者的代码。
- **每一跳都有代价。** 一个额外的进程会增加延迟、内存，以及又一个需要部署和监控的东西。
- **局部性很重要。** 一个与调用者在同一台主机上运行的辅助进程，在[环回](https://en.wikipedia.org/wiki/Loopback)接口上只增加几微秒；一个共享的、远程的代理则会增加一次网络往返，以及一个共享的故障点。

## 解决方案

在客户端应用程序的每一个实例旁边，在同一个故障和调度单元之中，部署一个小的代理进程。在 [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) 中，这是同一个 Pod 中的第二个容器；在虚拟机上，它是同一台主机上的第二个进程或守护进程。容器共享一个网络命名空间，所以应用程序在 `127.0.0.1` 上就能访问到大使，而永远不会看到真实的拓扑。

参与者有：

- **客户端应用程序**：你的服务。它向一个本地地址发起普通的、未经认证的调用，并处理业务层面的结果。
- **大使**：一个本地的[代理服务器](https://en.wikipedia.org/wiki/Proxy_server)，它掌管如何访问远程服务。它应用路由、重试、超时、认证和遥测。
- **远程服务**：依赖，它可能是一个分片的数据库、一个第三方 API，或者另一个团队的服务。
- **配置来源**：环境变量、被挂载的文件，或者一个告诉大使上游在哪里以及如何对待它们的控制平面。

关键的一步在于大使*向*客户端代表远程服务。它是客户端一侧的、每个实例一个的，这使它与[API 网关](../api-网关/)区分开来，后者是一个向外部客户端代表一组服务的共享入口。它也不同于对象层面的[代理模式](../代理模式/)：一个大使存在于它自己的进程中，所以它可以用一种不同的语言编写，按照它自己的时间表部署，并被任何应用程序重用，无论那个应用程序使用的是什么技术栈。

## 结构

```mermaid
flowchart LR
    subgraph Pod["Pod or host (shared network namespace)"]
        App["Order service"] -- "HTTP to 127.0.0.1:9000" --> Amb["Inventory ambassador"]
    end
    Cfg[("Config and rotated token")] -.-> Amb
    Amb -- "TLS, auth, retries, trace headers" --> R1["Inventory replica, region A"]
    Amb -. "failover" .-> R2["Inventory replica, region B"]
```

订单服务向大使的本地端口发送一个普通的 HTTP 请求。大使读取它的配置和当前的凭据，挑选一个上游，带着认证和追踪头转发请求，并且如果第一个副本以一种可以重试的方式失败了，就在一个不同的副本上进行重试。订单服务得到的要么是上游的响应，要么是在每一次尝试都失败时的一个明确的 `503`。因为大使与 Pod 共享生命周期，所以它会随着应用程序自动地扩容和缩容。

## 示例

下面的大使是一个用于库存服务的小型 Node.js 代理。它在每一个请求上从磁盘读取一个被轮换的令牌，只重试幂等的方法，使用一个每次尝试的超时，用带抖动的退避把重试分散到各个副本上，并且如果调用者没有发送 `traceparent` 头，就添加一个。

```typescript
// inventory-ambassador.ts: runs as a second container in the order service's pod.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const config = {
  listenPort: Number(process.env.LISTEN_PORT ?? 9000),
  upstreams: (process.env.UPSTREAMS ?? "https://inventory-a.internal.example.com").split(","),
  attemptTimeoutMs: Number(process.env.ATTEMPT_TIMEOUT_MS ?? 800),
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
  tokenPath: process.env.TOKEN_PATH ?? "/var/run/secrets/inventory/token",
};

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const STRIP_REQUEST = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer", "host", "content-length"]);
const STRIP_RESPONSE = new Set([...STRIP_REQUEST, "content-encoding"]); // fetch already decoded the body

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

function upstreamHeaders(req: IncomingMessage, token: string): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_REQUEST.has(name)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  headers.set("authorization", `Bearer ${token}`);
  if (!headers.has("traceparent")) {
    headers.set("traceparent", `00-${randomBytes(16).toString("hex")}-${randomBytes(8).toString("hex")}-01`);
  }
  return headers;
}

async function forward(req: IncomingMessage, body: Uint8Array<ArrayBuffer> | undefined): Promise<Response> {
  const method = req.method ?? "GET";
  const attempts = IDEMPOTENT_METHODS.has(method) ? config.maxAttempts : 1;
  const token = (await readFile(config.tokenPath, "utf-8")).trim(); // picks up rotation
  let lastError: unknown = new Error("no attempt made");

  for (let attempt = 0; attempt < attempts; attempt++) {
    const upstream = config.upstreams[attempt % config.upstreams.length]!;
    try {
      const response = await fetch(new URL(req.url ?? "/", upstream), {
        method,
        headers: upstreamHeaders(req, token),
        body,
        signal: AbortSignal.timeout(config.attemptTimeoutMs),
      });
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) return response;
      await response.body?.cancel();
      lastError = new Error(`${upstream} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await sleep(Math.random() * 100 * 2 ** attempt); // full jitter
  }
  throw lastError;
}

async function relay(res: ServerResponse, upstream: Response): Promise<void> {
  const headers: Record<string, string> = {};
  upstream.headers.forEach((value, name) => {
    if (!STRIP_RESPONSE.has(name)) headers[name] = value;
  });
  res.writeHead(upstream.status, headers);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

createServer(async (req, res) => {
  const started = performance.now();
  try {
    const response = await forward(req, await readBody(req));
    await relay(res, response);
    console.log(JSON.stringify({ method: req.method, path: req.url, status: response.status, ms: Math.round(performance.now() - started) }));
  } catch (error) {
    console.error(JSON.stringify({ method: req.method, path: req.url, error: String(error) }));
    res.writeHead(503, { "content-type": "application/problem+json", "retry-after": "2" });
    res.end(JSON.stringify({ title: "Inventory service unavailable", status: 503 }));
  }
}).listen(config.listenPort, "127.0.0.1"); // never reachable from outside the pod
```

应用程序代码现在令人愉快地平淡无奇。它只知道一个本地的 URL 以及响应的业务含义。预留是以订单 ID 为键、使用 `PUT` 进行的，所以大使的重试是安全的（参见[幂等键](../幂等键/)）。

```typescript
// inventory-client.ts, inside the order service
const INVENTORY_URL = process.env.INVENTORY_URL ?? "http://127.0.0.1:9000";

export type ReservationResult = "reserved" | "insufficient-stock";

export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<ReservationResult> {
  const response = await fetch(`${INVENTORY_URL}/v1/reservations/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sku, quantity }),
  });
  if (response.status === 409) return "insufficient-stock";
  if (!response.ok) throw new Error(`Inventory reservation failed with ${response.status}`);
  return "reserved";
}

const result = await reserveStock("ord_7Q2K", "SKU-1042", 3);
console.log(`Order ord_7Q2K: ${result}`);
```

在基础设施一侧，Pod 规约列出了两个容器：订单服务镜像和大使镜像。大使从环境变量中得到上游列表，并从一个由平台刷新的被挂载的机密卷中得到令牌。订单服务得到的是 `INVENTORY_URL=http://127.0.0.1:9000`，除此之外对库存一无所知。

## 何时使用

- 好几个服务（可能使用不同的语言）需要对一个依赖采取同样的、并非微不足道的客户端行为。
- 你必须给一个你无法修改的遗留的或第三方的应用程序添加重试、超时、TLS 或认证。
- 拥有一个依赖的团队希望独立于它的调用者来发布和更新针对它的客户端逻辑。
- 连接细节（分片映射、区域端点、故障转移顺序）比应用程序变化得更频繁。
- 你希望无论是哪个服务产生的，对于某一类出站流量都有统一的遥测。

## 何时不使用

- 延迟要求如此严格，以至于即使是一次环回跳转和负载的一次额外复制都很重要，例如在某些交易或实时控制路径中。
- 只有一种语言的一个服务调用这个依赖；一个经过良好测试的客户端库在构建、测试和调试上都更简单。
- 客户端需要与依赖之间丰富的、有类型的交互（流式游标、事务、驱动程序特定的功能），而一个通用的代理会把它们抹平。
- 你已经在运行一个[服务网格](../服务网格/)，它的数据平面代理为所有的流量提供了同样的重试、双向 TLS 和遥测。一个手写的大使会与它重复。
- 应用程序必须基于失败的细节做出精细的决策，而一个代理会把这些细节隐藏在一个通用的 `503` 后面。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 连接逻辑只编写一次，并跨语言重用 | 额外的延迟，以及每一个请求和响应的一次额外复制 |
| 遗留应用程序无需修改代码就能获得韧性和安全性 | 每个实例又多一个进程，消耗内存和 CPU |
| 依赖的所有者可以独立地发布客户端行为 | 两个需要一起进行版本控制、部署、监控和调试的组件 |
| 应用程序代码保持专注于业务结果 | 大使中的重试可能会与应用程序或上游中的重试叠加 |
| 出站调用有统一的日志、指标和追踪 | 错误细节很容易在代理的边界上丢失 |

核心矛盾在于分离与透明之间。把连接拉到一个单独的进程中，使它可以被重用和独立部署，同时也隐藏了它：应用程序不再能看到是哪个副本作出了应答、进行了多少次尝试，或者一次调用为什么失败。通过让大使输出精确的遥测、返回有意义的状态码和头，并记录它的重试策略，使应用程序开发者不会在其上再添加他们自己的重试，来控制住这个矛盾。

## 实现要点

- **只绑定到环回地址。** 一个监听在 `0.0.0.0` 上的大使会让其他工作负载使用它的凭据。绑定到 `127.0.0.1` 或者一个 Unix 域套接字。
- **只重试安全的东西。** 重试幂等的方法以及携带了一个幂等键的请求。跨越各层统计总的尝试次数，使应用程序、大使和网关的重试不会相乘成为一场[重试风暴](../重试风暴/)。
- **尊重截止时间。** 如果调用者发送了一个截止时间或超时头，大使在所有的尝试中最多应当花费那么多的预算（参见[截止时间传播](../截止时间传播/)）。
- **协调启动和关闭。** 应用程序可能会在大使开始监听之前就开始发送请求。在平台提供原生边车排序的地方使用它，或者让应用程序对它的第一次连接进行短暂的重试。在关闭时，大使应当在应用程序停止之后再排空。
- **优先选择现成的代理。** Envoy、HAProxy 和 NGINX 可以被配置为大使，并且比你将要编写的任何东西都更快。只在逻辑是特定的时候（例如自定义的分片路由）才编写你自己的。
- **把它当作一个单元来测试。** 让大使针对一个按需失败的桩上游运行，并对尝试、超时和头进行断言，独立于应用程序。

## 已知应用

- Burns 和 Oppenheimer 描述了一个 twemproxy 大使：应用程序与它以为是 `localhost` 上的一个单一 memcache 的东西对话，而 twemproxy 把请求分片到许多 memcache 实例上。Burns 的书还添加了用于服务代理以及在一个服务的生产版本与实验版本之间拆分请求的大使。
- Envoy 经常被部署为一个每 Pod 的出站代理；诸如 Istio 之类的服务网格为每一个 Pod 自动化了那种部署，把大使泛化为整个网格范围的基础设施。
- Dapr 运行一个边车，应用程序在 `localhost` 上调用它，通过一个统一的 API 访问状态存储、发布/订阅代理以及其他服务。
- Cloud SQL Auth Proxy 在一个应用程序旁边运行，并处理对 Google Cloud 上托管数据库的认证和加密连接。

## 相关模式

- [边车模式](../边车模式/)：一个与应用程序共享生命周期的辅助进程的通用模式；大使是一个专门用于出站调用的边车。
- [适配器容器](../适配器容器/)：镜像。大使向应用程序呈现外部世界；适配器以一种标准的形态向外部世界呈现应用程序。
- [服务网格](../服务网格/)：为每一个服务配备大使，并由一个中央控制平面进行配置。
- [代理模式](../代理模式/)：对象层面的祖先，一个在一个进程之内控制对另一个对象的访问的替身。
- [API 网关](../api-网关/)：一个用于入站流量的共享的、服务器端的入口，而大使是一个用于出站流量的每客户端辅助进程。
- [重试](../重试/)和[断路器](../断路器/)：大使代表应用程序所应用的典型策略。
- [防腐层](../防腐层/)：在语义层面翻译一个外来的模型；大使处理传输和连接，并且可以在需要时承载一个轻量的翻译。

## 参考文献与延伸阅读

- Brendan Burns 和 David Oppenheimer，“Design patterns for container-based distributed systems”，第 8 届 USENIX 云计算热点研讨会（HotCloud 16），2016 年。<https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns，*Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*，O'Reilly Media，2018 年，第 3 章“Ambassadors”。
- Microsoft，“Ambassador pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Brendan Burns，“The Distributed System ToolKit: Patterns for Composite Containers”，Kubernetes 博客，2015 年。<https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes 文档，“Sidecar Containers”。<https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Envoy 文档，“What is Envoy”。<https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson，“Pattern: Sidecar”，microservices.io。<https://microservices.io/patterns/deployment/sidecar.html>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
