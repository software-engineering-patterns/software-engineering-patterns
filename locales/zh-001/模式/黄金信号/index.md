---
title: 黄金信号
slug: 黄金信号
category: devops
kind: pattern
summary: 通过四个信号（延迟、流量、错误和饱和度）来监控每一个面向用户的服务，使仪表盘和警报从用户的感受出发，而不是从碰巧存在的任何指标出发。
aliases:
  - 四个黄金信号
  - Four Golden Signals
tags:
  - site-reliability-engineering
  - observability
  - monitoring
  - metrics
related:
  - 应用指标
  - 服务等级目标
  - 错误预算
  - 合成监控
  - 分布式追踪
  - 减载
  - 运行手册
  - 健康端点监控
---
# 黄金信号

## 概要

黄金信号是四种度量，把它们放在一起，就可以描述几乎任何一个处理请求的系统的健康状况：**延迟**（请求花费多长时间）、**流量**（有多少需求）、**错误**（有多少请求失败）以及**饱和度**（服务有多满）。Google 的 *Site Reliability Engineering* 一书提出把它们作为一个面向用户的系统需要监控的最小集合。如果你只能度量四样东西，那就度量这些，并首先围绕它们构建仪表盘和警报。

## 别名

四个黄金信号（Four Golden Signals）。

## 意图

给每一个服务一组小而一致、以用户为中心的健康度量，使任何人都能一眼看出一个服务是否健康，并使警报针对用户所感受到的症状而触发，而不是针对内部的原因。

## 问题

一家物流公司运行着四十个服务。每一个团队都选择了自己的指标。路线规划服务导出了两百个时间序列，包括垃圾回收暂停、线程池大小和缓存命中率，却没有任何一个能说明一个路线请求要花多长时间。跟踪服务报告的是平均响应时间，在上周的事故期间它看起来一切正常，因为一些快速的健康检查稀释了缓慢的请求。标签打印服务统计了错误，却没有统计请求的总数，所以没有人能说出每小时五十个错误到底是一场危机还是噪声。

当一次事故跨越好几个服务时，值班工程师会打开由五个团队用五套词汇构建的五个仪表盘，并试图找出哪一个服务是源头、哪些是受害者。警报也同样参差不齐：有些服务针对 CPU 使用率进行呼叫，另一些则什么都不呼叫。这个组织拥有大量的[应用指标](../应用指标/)；它所缺少的是一份关于其中哪几个才重要的共识。

## 背景与制约因素

- **太多的指标会隐藏重要的那些。** 监测很廉价，注意力则不然。一个有五十个面板的仪表盘，是一个在中断期间没有人会去读的仪表盘。
- **用户注意到的是症状，而不是原因。** 缓慢的页面、失败的请求和超时，才是对用户重要的东西。高 CPU 使用率只有在导致其中某一项时才重要。
- **平均值会撒谎。** 平均延迟隐藏了那些让用户离开的缓慢请求；最慢的那 1% 可能才是最重要的，正如 Dean 和 Barroso 在“The Tail at Scale”中所描述的那样。
- **失败模式会相互作用。** 一次错误激增可能会降低延迟（快速失败），而饱和度可能在提高错误之前很久就提高了延迟。你需要好几个信号才能解读其中的任何一个。
- **团队需要一种共享的语言。** 在各个服务之间保持一致的名称和含义，使跨服务的仪表盘和值班轮换成为可能。
- **容量问题是逐渐到来的。** 饱和度常常会比延迟和错误的变化提前几个小时或几天发出麻烦的警告。

## 解决方案

对每一个处理请求的组件进行监测，使它们报告同样的四个信号，带有一致的名称和维度，并根据它们构建每一个服务的主要仪表盘以及它最初的警报。

- **延迟**：处理一个请求所花费的时间，以分布的形式记录下来，使你可以读取诸如第 50、第 95 和第 99 百分位数之类的百分位数。分别跟踪成功的请求和失败的请求。SRE 一书指出，一个快速的错误（一个立即返回的 `500`）可能会让延迟看起来更好，而用户却在受苦，而一个缓慢的错误比一个快速的错误更糟糕。
- **流量**：以一个对系统有意义的单位来表示的系统需求，例如每秒 HTTP 请求数、每秒消费的消息数、每秒事务数或者并发会话数。
- **错误**：失败的请求的速率，无论是显式的（一个 `5xx` 状态）、隐式的（一个内容错误的 `200`），还是按照策略的（任何慢于一个承诺阈值的响应都算作一个错误）。
- **饱和度**：最受约束的那个资源有多满，例如内存、连接池、线程池、队列深度、磁盘 I/O 或事件循环延迟。挑选限制*这个*服务的那个资源。饱和度常常最好被表示为一个领先指标：接近一个已知上限的利用率，或者一个正在增长的队列。

这四个信号对应于一个[排队](https://en.wikipedia.org/wiki/Queueing_theory)系统的结构：到达（流量）、服务时间（延迟）、失败（错误）以及队列和容量（饱和度）。这就是它们具有如此好的通用性的原因。

两种相关的方法覆盖了相邻的领域。Tom Wilkie 的 RED 方法（速率、错误、持续时间）就是去掉了饱和度的黄金信号，面向的是由请求驱动的微服务。Brendan Gregg 的 USE 方法（利用率、饱和度、错误）适用于每一个*资源*（CPU、磁盘、网络接口），而不是每一个服务。许多团队对服务使用 RED 或黄金信号，对它们之下的基础设施使用 USE。

## 结构

```mermaid
flowchart LR
    Clients[Clients] -->|requests| Svc[Order service]
    Svc --> Dep[(Database and dependencies)]
    Svc -.->|"traffic: requests/s"| M[(Metrics backend)]
    Svc -.->|"errors: failed requests/s"| M
    Svc -.->|"latency: histogram by outcome"| M
    Svc -.->|"saturation: pool use, event loop delay"| M
    M --> Dash[Golden signals dashboard]
    M --> Alerts["Symptom alerts (errors, latency)"]
    M --> Cap["Capacity warnings (saturation)"]
```

每一个服务都发出同样的四个信号，带有同样的名称和标签（服务、路由、结果）。指标后端把它们转化为每个服务一个标准的仪表盘、针对错误和延迟的基于症状的警报（最好以一个[服务等级目标](../服务等级目标/)的形式来表达），以及针对饱和度的、开立工单而不是进行呼叫的容量警告。

## 示例

下面的 TypeScript 使用 OpenTelemetry 指标 API 对一个订单服务进行监测。一个包装器为每一个请求记录流量、错误和延迟；饱和度来自数据库连接池和 Node.js 的事件循环延迟，这是这个服务最先耗尽的两种资源。

```typescript
import { metrics, type Attributes } from "@opentelemetry/api";
import { monitorEventLoopDelay } from "node:perf_hooks";

const meter = metrics.getMeter("order-service", "1.4.0");

// Latency histogram doubles as the traffic and error source: its count gives
// requests per second and the outcome attribute separates failures.
const requestDuration = meter.createHistogram("http.server.request.duration", {
  description: "Duration of inbound HTTP requests",
  unit: "s",
});
const inFlight = meter.createUpDownCounter("http.server.active_requests", {
  description: "Requests currently being served",
});

type Outcome = "success" | "client_error" | "server_error";

function outcomeFor(status: number): Outcome {
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  return "success";
}

interface HttpResult { status: number; body: unknown }

export async function instrumented(
  route: string,
  method: string,
  handler: () => Promise<HttpResult>,
): Promise<HttpResult> {
  const base: Attributes = { "http.route": route, "http.request.method": method };
  const started = performance.now();
  inFlight.add(1, base);
  let status = 500;
  try {
    const result = await handler();
    status = result.status;
    return result;
  } finally {
    inFlight.add(-1, base);
    requestDuration.record((performance.now() - started) / 1000, {
      ...base,
      "http.response.status_code": status,
      outcome: outcomeFor(status),
    });
  }
}
```

饱和度是特定于服务的。在这里，连接池的利用率和事件循环的第 99 百分位延迟被报告为可观察的仪表，SDK 会在每一个收集周期读取它们。

```typescript
interface ConnectionPool { readonly size: number; readonly inUse: number; readonly waiting: number }
declare const ordersDbPool: ConnectionPool;

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

meter
  .createObservableGauge("db.client.connection.utilization", {
    description: "Fraction of database connections in use",
  })
  .addCallback((result) => {
    result.observe(ordersDbPool.inUse / ordersDbPool.size, { pool: "orders-db" });
  });

meter
  .createObservableGauge("db.client.connection.waiting", { description: "Requests waiting for a connection" })
  .addCallback((result) => result.observe(ordersDbPool.waiting, { pool: "orders-db" }));

meter
  .createObservableGauge("nodejs.eventloop.delay.p99", { description: "Event loop delay, 99th percentile", unit: "s" })
  .addCallback((result) => {
    result.observe(loopDelay.percentile(99) / 1e9); // nanoseconds to seconds
    loopDelay.reset();
  });

// Usage in a route handler.
declare function createOrder(input: unknown): Promise<{ id: string }>;

async function postOrders(body: unknown): Promise<HttpResult> {
  return instrumented("/orders", "POST", async () => {
    const order = await createOrder(body);
    return { status: 201, body: order };
  });
}
```

在仪表盘上，这四个面板读起来很自然。流量是直方图计数的速率。错误是 `outcome="server_error"` 的速率除以流量。延迟是 `outcome="success"` 的第 99 百分位数，并与失败请求的同一个百分位数绘制在一起。饱和度是连接池利用率、等待中的请求以及事件循环延迟。警报通过一个 SLO 针对错误和延迟进行呼叫；饱和度在一个小时里超过 80% 则会为容量工作开立一个工单。

## 何时使用

- 你正在为一个新的服务设计监控，并且在了解它的失败模式之前需要一个合理的默认方案。
- 一个组织希望在许多服务和团队之间拥有一致的仪表盘和值班实践。
- 现有的警报大多是基于原因的（CPU、内存、磁盘），而你希望转向基于症状的警报。
- 你需要[服务等级目标](../服务等级目标/)的候选指标：错误和延迟可以直接对应到可用性 SLI 和延迟 SLI 上。
- 事故跨越了多个服务，而响应人员需要快速地分辨出哪一个服务是源头。

## 何时不使用

- 作为批处理作业和数据流水线的完整图景。在那里，新鲜度、吞吐量、完整性和正确性比每个请求的延迟更重要；对这些信号进行调整，而不是强行套用它们。
- 作为停止收集更深入的诊断信息的理由。黄金信号告诉你*有*什么东西出了问题，以及大致在*哪里*；[分布式追踪](../分布式追踪/)、日志和性能剖析则告诉你*为什么*。
- 仅仅针对饱和度进行呼叫。没有用户影响的高利用率是一个容量工单，而不是一次凌晨 3 点的叫醒。
- 对于纯粹的基础设施资源（一块磁盘、一个网络接口），在那里 USE 方法更合适。
- 作为从外部检查旅程的替代品。内部信号会漏掉 DNS、CDN 和证书方面的失败；添加[合成监控](../合成监控/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 小巧、好记，并且适用于几乎任何处理请求的系统 | 本身过于粗略，无法诊断根本原因 |
| 让监控以用户可见的症状为中心 | 饱和度是特定于服务的，需要认真思考才能选择 |
| 在服务和团队之间使用一致的词汇 | 除非你仔细地定义错误，否则它们可能隐藏在看起来成功的响应中 |
| SLI 和基于 SLO 的警报的天然来源 | 百分位延迟需要直方图，它比平均值花费更多的存储 |
| 饱和度对容量问题提供了早期预警 | 除非你添加维度，否则聚合的信号可能会隐藏一个正在失败的租户、地区或端点 |

核心矛盾在于简单性与覆盖面之间。四个信号很容易标准化，在压力之下也很容易阅读，这正是其全部意义所在，但没有任何一个固定的列表能捕获每一种失败模式。把黄金信号当作地板，而不是天花板：每一个服务都首先获得它们，并带有一致的名称；然后每一个团队再添加少数几个它自己的事故已经表明很重要的、特定于服务的指标。

## 实现要点

- **对于延迟，使用直方图，而不是平均值。** 在一个直方图中记录持续时间，使后端可以跨实例计算百分位数。你无法正确地对每一个实例各自计算出来的百分位数求平均。
- **按照结果拆分延迟。** 快速的失败会把总体延迟往下拉，并隐藏问题。单独绘制成功请求的延迟。
- **从用户的角度定义错误。** 统计 `5xx` 响应和超时，以及内容错误的响应。显式地决定 `4xx` 响应是调用方的错（通常如此）还是你的错（例如，在[减载](../减载/)下的 `429 Too Many Requests`）。
- **按服务选择饱和度。** 对于一个 Node.js 服务，事件循环延迟和连接池使用情况是典型的选择。对于一个 JVM 服务，是线程池和堆。对于一个队列消费者，是队列深度和最旧消息的存在时间。
- **注意基数。** 诸如路由和状态码之类的标签是没有问题的；用户标识符和原始 URL 则会让你的指标后端爆炸。
- **遵循语义约定。** OpenTelemetry 关于 HTTP 指标的语义约定给出了无需自定义配置、工具就能理解的名称和属性。
- **在不止一个地方进行度量。** 负载均衡器的视图包括你的服务从未看到过的请求。对两者进行比较。
- **把警报链接到一份[运行手册](../运行手册/)。** 每一条黄金信号警报都应当说明这个信号对于这个服务意味着什么，以及下一步应该去哪里查看。

## 已知应用

- Google 的 SRE 团队把四个黄金信号用作监控面向用户的系统的基线，正如 SRE 一书中所描述的那样。
- Grafana Labs 为微服务推广 RED 方法，许多基于 Prometheus 的仪表盘都遵循它的速率、错误和持续时间布局。
- 诸如 Istio 和 Linkerd 之类的服务网格会为每一个服务自动发出请求量、成功率和延迟，这在无需修改代码的情况下覆盖了四个信号中的三个。
- 托管的可观测性产品，包括 Google Cloud Monitoring、Azure Monitor Application Insights 和 Datadog APM，都把请求速率、错误率和延迟作为默认的服务视图来呈现。

## 相关模式

- [应用指标](../应用指标/)：收集度量的机制；黄金信号说明首先应当收集哪些度量。
- [服务等级目标](../服务等级目标/)：错误和延迟成为 SLI，而 SLO 把它们变成警报。
- [错误预算](../错误预算/)：消耗速率警报通常是根据错误和延迟信号计算出来的。
- [合成监控](../合成监控/)：对这些内部度量进行补充的外部视图。
- [分布式追踪](../分布式追踪/)：通过显示时间花在了哪里，来解释一次延迟或错误的激增。
- [减载](../减载/)：对饱和度的一种响应；被丢弃的请求会以错误的形式出现，所以要有意地对它们进行分类。
- [健康端点监控](../健康端点监控/)：一种二元的、实例级别的检查，比黄金信号更粗略。
- [运行手册](../运行手册/)：当一条黄金信号警报触发时，响应人员所阅读的东西。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering: How Google Runs Production Systems*，O'Reilly，2016 年，第 6 章，“Monitoring Distributed Systems”。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，“Monitoring”一章。<https://sre.google/workbook/monitoring/>
- Tom Wilkie，“The RED Method: How to Instrument Your Services”，Grafana Labs 博客，2018 年。<https://grafana.com/blog/2018/08/02/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg，“The USE Method”。<https://www.brendangregg.com/usemethod.html>
- Jeffrey Dean 和 Luiz André Barroso，“The Tail at Scale”，*Communications of the ACM*，56(2)，2013 年。<https://doi.org/10.1145/2408776.2408794>
- Brendan Gregg，*Systems Performance: Enterprise and the Cloud*，第 2 版，Addison-Wesley，2020 年。
- OpenTelemetry，“Signals”文档。<https://opentelemetry.io/docs/concepts/signals/>
- Cindy Sridharan，*Distributed Systems Observability*，O'Reilly，2018 年。
