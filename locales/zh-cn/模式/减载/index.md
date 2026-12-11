---
title: 减载
slug: 减载
category: resilience
kind: pattern
summary: 当一个服务超出了它的容量时，尽早并廉价地拒绝一些请求，使它确实接受的那些请求仍然能够按时成功。
aliases:
  - 卸载负载
  - 准入控制
  - Shed Load
  - Admission Control
tags:
  - overload
  - fault-tolerance
  - distributed-systems
  - capacity
related:
  - 背压
  - 限流
  - 节流
  - 断路器
  - 优雅降级
  - 截止时间传播
  - 基于队列的负载均衡
  - 重试风暴
---
# 减载

## 概要

减载是一个服务器在保护自己免受超出它能够完成的工作量的影响。当服务检测到它已经达到容量时，它会立即以一个廉价的、显式的“太忙了”的答复拒绝多余的请求，而不是接受一切然后什么都无法按时完成。目标是在总需求不断攀升的同时，让有效吞吐量（有用的、按时的响应）保持在高水平。

## 别名

卸载负载（Shed Load，Michael Nygard 在 *Release It!* 中使用的名称）、准入控制（admission control）、过载保护（overload protection）。

## 意图

通过拒绝那些无法按时完成的工作、优先丢弃最不重要的工作，并清楚地告诉调用者以便它们可以退避或转往别处，让一个服务在过载之下保持高效。

## 问题

设想一个每个实例可以轻松处理每秒 800 个请求的订单服务。一封营销邮件发了出去，流量跳到了每秒 1,500 个请求。服务不拒绝任何东西，所以每一个请求都被接受、解析，并被放到事件循环上或者一个线程池队列中。CPU 达到了 100%。延迟从 40 毫秒攀升到 8 秒。

客户端有一个 2 秒的超时，所以它们几乎放弃了每一个请求。服务对此一无所知，继续处理那些调用者已经离开了的请求。它现在把几乎全部的容量都花在了产出没有人阅读的答案上。仪表板上的吞吐量看起来很高，但有效吞吐量接近于零。更糟糕的是，客户端会重试它们超时的调用，所以需求上升到每秒 3,000 个请求，而服务永远无法靠自己恢复。这就是一次[级联故障](https://en.wikipedia.org/wiki/Cascading_failure)以及一场[重试风暴](../重试风暴/)的经典形态。

痛苦的教训是：一个接受一切的过载服务器几乎服务不了任何人，而一个迅速拒绝一半流量的服务器可以很好地服务另一半。

## 背景与制约因素

- **容量是有限的，并且会变化。** 一次部署、一个缓慢的依赖或者一个吵闹的邻居可能会毫无征兆地削减容量，所以一个上个季度配置的固定数字很少是正确的。
- **排队的工作会变得陈旧。** 那些在队列中等待超过调用者超时时间的请求，当它们最终运行时纯粹是浪费。
- **拒绝必须是廉价的。** 如果说“不”的代价几乎与说“是”一样高，减载就没有帮助。
- **并非所有的工作都是平等的。** 一次结账比一个推荐小部件更重要；一个面向用户的请求比一次批量重建索引更重要。
- **调用者会对拒绝作出反应。** 一次清晰的拒绝让客户端可以退避、故障转移或降级。一个含糊的超时则会招致盲目的重试。
- **自动扩缩容对于尖峰来说太慢了。** 新的容量需要几分钟；过载在几秒钟之内就会到来。

## 解决方案

在服务的前门、在任何昂贵的工作之前放置一个准入检查。对于每一个传入的请求，这个检查会参考一个当前负载的信号，并决定准入还是拒绝。

有用的负载信号包括：

- **并发数**：正在进行中的请求数量。根据[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)，并发数等于吞吐量乘以延迟，所以一个并发上限同时限制了两者。
- **队列等待时间**：一个请求在被一个工作者取走之前等待了多久。这是衡量服务是否跟得上的最直接的指标。
- **资源利用率**：CPU、内存或连接池的占用。
- **剩余的截止时间**：如果调用者的截止时间已经过去或者即将过去，这项工作就毫无价值。

参与者有：

- **准入控制器**：持有限制和当前的计数器，并做出准入或拒绝的决定。
- **优先级分类器**：根据路由、调用者身份或一个头，为每一个请求分配一个关键性。
- **有界队列**：一个可选的短暂等待区，供在繁忙时刻到达的请求使用，带有一个最大长度和一个最大等待时间。
- **拒绝响应**：一个快速的、显式的答复，例如带有一个 `Retry-After` 头的 HTTP `503 Service Unavailable`，或者 gRPC 的 `RESOURCE_EXHAUSTED`。

减载是一个基于服务器自身健康状况的服务器端决策。这把它与它的相邻模式区分开来。[限流](../限流/)不管服务器有多健康都会强制执行一个每客户端的配额。[节流](../节流/)针对一个约定的预算限制或放慢资源的使用，常常是按租户进行的。[背压](../背压/)要求生产者放慢速度，而不是丢弃工作。一个[断路器](../断路器/)是客户端一侧的镜像：调用者停止向一个它认为不健康的依赖发送请求。

## 结构

```mermaid
flowchart LR
    C[Client] --> A{Admission controller}
    A -->|capacity free| W[Worker]
    A -->|busy, important| Q[Bounded queue]
    Q -->|slot frees in time| W
    Q -->|waited too long| R[503 + Retry-After]
    A -->|busy, sheddable or queue full| R
    W --> S[Response]
```

一个请求首先到达准入控制器。如果有一个空闲的槽位，它就会运行。如果服务很忙，重要的请求可以在一个有界队列中短暂地等待，而低优先级的请求会立即被拒绝。任何等待超过它的允许时间的东西都会被拒绝，而不是延迟运行。每一次拒绝都是廉价的：不解析主体，不调用数据库，不向下游扇出。

## 示例

下面的减载器限制了并发数，保持一个带有最大等待时间的小型有界队列，为关键流量保留一部分容量，并在服务繁忙的那一刻拒绝可卸载的流量。

```typescript
export type Priority = "critical" | "default" | "sheddable";

export class OverloadedError extends Error {
  constructor(
    public readonly reason: "queue-full" | "queue-timeout" | "low-priority",
    public readonly retryAfterSeconds: number,
  ) {
    super(`Request shed: ${reason}`);
    this.name = "OverloadedError";
  }
}

export interface LoadShedderOptions {
  maxConcurrent: number;       // requests allowed to run at once
  reservedForCritical: number; // 0..1, share of slots only critical work may use
  maxQueueLength: number;
  maxQueueWaitMs: number;
  onShed?: (priority: Priority, reason: OverloadedError["reason"]) => void;
}

interface Waiter {
  priority: Priority;
  admit: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export class LoadShedder {
  private inFlight = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: LoadShedderOptions) {}

  get concurrency(): number {
    return this.inFlight;
  }

  async run<T>(priority: Priority, work: () => Promise<T>): Promise<T> {
    await this.admit(priority);
    try {
      return await work();
    } finally {
      this.release();
    }
  }

  private limitFor(priority: Priority): number {
    if (priority === "critical") return this.options.maxConcurrent;
    return Math.floor(this.options.maxConcurrent * (1 - this.options.reservedForCritical));
  }

  private admit(priority: Priority): Promise<void> {
    const queuedAhead =
      priority === "critical" ? this.queue.some((w) => w.priority === "critical") : this.queue.length > 0;

    if (!queuedAhead && this.inFlight < this.limitFor(priority)) {
      this.inFlight++;
      return Promise.resolve();
    }
    if (priority === "sheddable") return this.shed(priority, "low-priority");
    if (this.queue.length >= this.options.maxQueueLength) return this.shed(priority, "queue-full");

    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        priority,
        admit: resolve,
        timer: setTimeout(() => {
          this.queue.splice(this.queue.indexOf(waiter), 1);
          this.options.onShed?.(priority, "queue-timeout");
          reject(new OverloadedError("queue-timeout", 1));
        }, this.options.maxQueueWaitMs),
      };
      // Critical work goes ahead of everything that is not critical.
      const firstNonCritical = this.queue.findIndex((w) => w.priority !== "critical");
      if (priority === "critical" && firstNonCritical !== -1) this.queue.splice(firstNonCritical, 0, waiter);
      else this.queue.push(waiter);
    });
  }

  private release(): void {
    this.inFlight--;
    const next = this.queue[0];
    if (next && this.inFlight < this.limitFor(next.priority)) {
      this.queue.shift();
      clearTimeout(next.timer);
      this.inFlight++;
      next.admit();
    }
  }

  private shed(priority: Priority, reason: OverloadedError["reason"]): Promise<never> {
    this.options.onShed?.(priority, reason);
    return Promise.reject(new OverloadedError(reason, 1));
  }
}
```

在这里，它守护着一个基于 `node:http` 构建的订单服务。优先级来自路由，检查发生在读取主体之前，而一次拒绝就是一个带有 `Retry-After` 的快速 `503`。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const shedder = new LoadShedder({
  maxConcurrent: 200,
  reservedForCritical: 0.2,
  maxQueueLength: 100,
  maxQueueWaitMs: 250,
  onShed: (priority, reason) => metrics.increment("requests_shed_total", { priority, reason }),
});

function classify(req: IncomingMessage): Priority {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path.startsWith("/orders") && req.method === "POST") return "critical"; // checkout
  if (path.startsWith("/recommendations")) return "sheddable";
  return "default";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Work whose caller has already given up is shed before it costs anything.
  const deadline = Number(req.headers["x-request-deadline"]);
  if (Number.isFinite(deadline) && deadline <= Date.now()) {
    res.writeHead(503, { "retry-after": "1" }).end();
    return;
  }

  try {
    await shedder.run(classify(req), () => handle(req, res));
  } catch (error) {
    if (error instanceof OverloadedError) {
      res.writeHead(503, { "retry-after": String(error.retryAfterSeconds), "content-type": "application/json" });
      res.end(JSON.stringify({ error: "overloaded", reason: error.reason }));
      return;
    }
    res.writeHead(500).end();
  }
});

server.listen(8080);

declare function handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

有三个细节很重要。队列等待时间很短（250 毫秒），远低于调用者的超时，所以任何等待过的东西在运行时都还没有变得陈旧。可卸载的流量根本不会排队。而卸载计数器按优先级和原因打上了标签，所以一个仪表板可以显示服务开始保护自己的那一刻。

## 何时使用

- 服务接收着它无法控制的流量：公共 API、面向用户的端点、共享的内部平台。
- 负载的尖峰可能比自动扩缩容增加容量的速度更快。
- 调用者有超时，所以延迟运行的工作是被浪费掉的。
- 请求的重要性各不相同，而你可以在门口廉价地区分它们。
- 你曾经看到延迟在负载之下无限制地攀升，或者一个服务在一次尖峰之后直到被重启都无法恢复。

## 何时不使用

- 对于从一个持久队列中按照自己的节奏拉取工作的离线或批处理消费者。在那里队列已经吸收了过载；转而使用[基于队列的负载均衡](../基于队列的负载均衡/)和[背压](../背压/)。
- 当工作无法被安全地丢弃、并且调用者无法重试时，例如来自一台不会重新发送的设备的一条未确认的消息。转而让生产者放慢速度。
- 作为容量规划的替代品。在一次五分钟的尖峰期间进行减载是健康的；每天下午都卸载 30% 的流量则意味着你的资源配置不足。
- 当你需要在客户之间强制实现公平时。一个全局的减载器会拒绝任何在一个糟糕的时刻到达的人；每租户的[限流](../限流/)或[节流](../节流/)解决的是公平性问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在需求超出容量时保持有效吞吐量和延迟的稳定 | 一些本可以由一个更大的集群处理的请求失败了 |
| 防止缓慢的崩溃，并帮助服务靠自己恢复 | 限制很难调优，并且会随着代码和硬件的变化而漂移 |
| 给调用者一个清晰的、快速的信号，让它们退避或故障转移 | 在 `503` 上立即重试的客户端可能会抵消这些好处 |
| 让你可以通过先卸载低价值的工作来保护关键的工作 | 优先级方案需要纪律，否则一切都会被标记为关键 |
| 在进程内实现起来很廉价；不需要额外的基础设施 | 当负载在实例之间不均匀时，每实例的决策可能会不一致 |

核心矛盾在于服务尽可能多的请求与把被接受的请求服务好之间。一个宽松的限制会准入更多的工作，但会让延迟和失败率一直上升到悬崖边缘；一个严格的限制会让延迟保持平稳，但会拒绝那些服务本可以处理的请求。优先使用那些度量你所关心的东西的信号，例如队列等待时间或相对于观察到的延迟的并发数，而不是原始的 CPU，并用远远超出限制的负载测试来检验这个限制。

## 实现要点

- **尽可能早、尽可能廉价地进行卸载。** 如果可以的话，在认证之前就进行拒绝，并且肯定要在读取大的主体或调用依赖之前。位于服务前面的一个负载均衡器或代理可以更早地进行卸载。
- **优先使用自适应的限制。** 静态的并发限制会过时。借鉴自 [TCP 拥塞控制](https://en.wikipedia.org/wiki/TCP_congestion_control)的自适应算法，例如 Netflix 的 concurrency-limits 库中的梯度限制器和 AIMD（加性增、乘性减）限制器，会根据观察到的延迟提高和降低限制。
- **在过载之下考虑 LIFO 或 CoDel。** 当一个队列很长时，最老的请求是最有可能已经陈旧的那一个。[CoDel](https://en.wikipedia.org/wiki/CoDel)（受控延迟）风格的队列管理会丢弃那些等待了太久的请求，这让常驻队列保持很短。
- **让重试进行合作。** 发送 `Retry-After`，并确保客户端使用[带抖动的指数退避](../带抖动的指数退避/)和重试预算。Google 的 SRE 书建议客户端在看到一个高的拒绝率时也对自己进行节流。
- **传播截止时间。** 有了[截止时间传播](../截止时间传播/)，每一跳都能判断一个请求是否仍然值得去做。
- **不要盲目地卸载健康检查。** 如果存活探针在负载之下被拒绝，一个编排器可能会重启那些只是很忙的实例，让过载变得更糟。把探针当作关键的，并让它们保持廉价。
- **测试它。** 以两到三倍于容量的负载运行负载测试，并确认有效吞吐量保持平稳，而被准入的请求的延迟保持在你的[服务等级目标](../服务等级目标/)之内。

## 已知应用

- Google 的生产服务在请求上使用关键性标签，并进行每任务的减载，这在 SRE 书的“Handling Overload”一章中有所描述。
- 正如 David Yanacek 在 Amazon Builders' Library 中所描述的，Amazon 的服务基于正在进行中的并发数和排队时间进行减载。
- Netflix 的 Zuul 网关实现了有优先级的减载，而它的 concurrency-limits 库为 Java 服务提供了自适应限制器。
- Envoy 代理提供了一个准入控制过滤器，它根据最近的成功率概率性地拒绝请求。
- Linux 内核和许多路由器使用诸如 CoDel 之类的主动队列管理，在缓冲区填满之前丢弃数据包。

## 相关模式

- [背压](../背压/)：让生产者放慢速度，而不是丢弃它们的工作；当生产者可以等待时，这是更好的选择。
- [限流](../限流/)：不管服务器健康状况如何都强制执行的每客户端配额。
- [节流](../节流/)：针对一个预算限制资源的使用，常常是按租户进行的。
- [断路器](../断路器/)：客户端一侧的对应物，它会停止调用一个过载的依赖。
- [优雅降级](../优雅降级/)：降低每一个请求的代价，使需要被卸载的请求更少。
- [截止时间传播](../截止时间传播/)：告诉每一跳一个请求何时已经变得毫无价值。
- [基于队列的负载均衡](../基于队列的负载均衡/)：当工作可以被推迟时，在一个持久队列中吸收突发。
- [重试风暴](../重试风暴/)：把一次过载变成一次中断的反模式。

## 参考文献与延伸阅读

- David Yanacek，“Using load shedding to avoid overload”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，第 11 章“Managing Load”。<https://sre.google/workbook/managing-load/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。把 Shed Load 和 Create Back Pressure 作为稳定性模式进行了介绍。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Ben Maurer，“Fail at Scale”，*ACM Queue*，第 13 卷第 8 期，2015 年。描述了 Facebook 的自适应 LIFO 和受控延迟排队。
- Netflix，concurrency-limits 库。<https://github.com/Netflix/concurrency-limits>
- Envoy 文档，“Admission Control”。<https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/admission_control_filter>
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，2022 年，第 15.6.4 节“503 Service Unavailable”。<https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable>
