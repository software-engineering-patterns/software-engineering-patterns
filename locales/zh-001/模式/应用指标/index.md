---
title: 应用指标
slug: 应用指标
category: devops
kind: pattern
summary: 对服务进行监测，记录诸如请求数量、延迟分布和业务结果之类的数值度量，并把它们聚合为时间序列，用于仪表盘和警报。
aliases:
  - 服务指标
  - 监测
  - Service metrics
  - Instrumentation
tags:
  - observability
  - monitoring
  - prometheus
  - alerting
related:
  - 黄金信号
  - 服务等级目标
  - 错误预算
  - 分布式追踪
  - 日志聚合
  - 结构化日志
  - 健康端点监控
  - 合成监控
---
# 应用指标

## 概要

应用指标是一个服务记录的关于它自身行为的数值度量，例如它处理了多少请求、这些请求花了多长时间、有多少失败了，以及它下了多少订单，这些度量在内存中进行聚合，并以[时间序列](https://en.wikipedia.org/wiki/Time_series_database)的形式导出。因为一个指标把数千个事件汇总为每个时间间隔的几个数字，所以它存储起来很廉价，查询起来很快速，非常适合仪表盘和警报。指标告诉你某个东西发生了变化以及变化了多少；然后由日志和追踪告诉你原因。

## 别名

服务指标（service metrics）、监测（instrumentation）或遥测指标（telemetry metrics）。微服务模式目录把它列为应用指标（Application metrics）。

## 意图

给运维人员和开发者一个关于每一个服务的健康状况和业务行为的、持续的、低成本的定量视图，适用于趋势分析、容量规划和警报。

## 问题

一个支付服务在 12 个实例上每秒处理 1,500 个请求。团队是从客户那里得知问题的：上个星期二，一次提供商的变更导致银行卡拒付率从 4% 上升到了 19%，持续了三个小时才有人注意到。服务记录了每一次拒付，但没有人会盯着一个不断滚动的日志流，而从日志中计算一个拒付比率意味着要扫描数百万行。

当有人确实去调查时，他们无法快速地回答一些基本的问题。延迟比上周更糟了吗？哪一条路由很慢？是所有的实例都受到了影响，还是只有一个？线程池饱和了吗？每一个问题都意味着一次缓慢而昂贵的日志查询，而有些问题（比如线程池饱和）根本就没有被记录下来。

团队所缺少的是一组被持续维护的数字，它们足够廉价，可以在每一个时刻为每一个实例保留下来，并且可以由一条警报规则来监视。

## 背景与制约因素

- **数量。** 详细地记录每一个事件是很昂贵的；在进程内对它们进行汇总则很廉价。
- **问题大多是关于速率和分布的。** “每秒请求数”、“错误比率”和“99 百分位延迟”驱动着大部分运维决策。
- **警报需要快速、可靠的查询。** 一条每 30 秒求值一次的警报规则无法扫描原始日志。
- **平均值会撒谎。** 平均延迟隐藏了用户真正感受到的缓慢尾部；你需要分布。
- **维度会有帮助，直到它们爆炸。** 按照路由、状态和地区对指标进行细分是有价值的；按照用户 ID 进行细分则会创建数百万个序列，并可能让监控系统崩溃。
- **实例来来去去。** 指标必须能在实例之间进行聚合，并能优雅地经受住重启。

## 解决方案

对应用进行监测，让它在内存中维护一小组指标对象，并定期地把它们的当前值暴露或推送给一个指标后端，后者把它们存储为时间序列，并支持查询、仪表盘和警报规则。

使用标准的指标类型：

- **计数器**：一个只会增加的值，例如处理过的请求或被拒付的支付。后端从它推导出速率。计数器在重启时会重置，而速率函数会考虑到这一点。
- **仪表**：一个会上下变化的值，例如正在处理中的请求、队列深度或正在使用的连接池连接。
- **直方图**：在可配置的桶中对观测值进行的计数，再加上它们的总和与计数，例如请求的持续时间。直方图可以跨实例进行聚合，并被用来估计[百分位数](https://en.wikipedia.org/wiki/Percentile)。
- **摘要**：由客户端计算的分位数。查询起来更廉价，但来自不同实例的分位数无法被有意义地合并，所以对于横向扩展的服务，优先使用直方图。

每一个指标都有一个名称和一组**标签**（也称为属性或维度），其取值集合是有界的，例如 `route`、`method`、`status_code` 或 `outcome`。标签值的每一个唯一组合都是一个单独的时间序列，所以可能的组合的数量，即基数，是主要的成本驱动因素。

在三个层次上进行监测：

1. **请求层次**：每一个端点和每一个外发依赖的速率、错误和持续时间（RED 方法）。
2. **资源层次**：连接池、队列和运行时的利用率、饱和度和错误（USE 方法），再加上诸如垃圾回收暂停和事件循环延迟之类的运行时指标。
3. **业务层次**：捕获的支付、按原因划分的拒付、下达的订单、注册。这些常常能检测到技术指标漏掉的问题。

参与者有**被监测的代码**、**指标库**（它拥有内存中的注册表和指标类型）、**暴露或导出机制**（一个由后端抓取的拉取端点，或者一次向收集器的推送）、**时间序列后端**，以及使用它的**仪表盘和警报规则**。

## 结构

```mermaid
flowchart LR
    subgraph Instance1[payment-service instance]
        C1[Handlers and clients] -->|inc, observe, set| REG1[Metrics registry]
        REG1 --> EP1["/metrics endpoint"]
    end
    subgraph Instance2[payment-service instance]
        C2[Handlers and clients] -->|inc, observe, set| REG2[Metrics registry]
        REG2 --> EP2["/metrics endpoint"]
    end
    TSDB[(Time-series backend)] -->|scrape every 15 s| EP1
    TSDB -->|scrape every 15 s| EP2
    TSDB --> DASH[Dashboards]
    TSDB --> ALERT[Alert rules]
    ALERT --> PAGE[On-call notification]
```

应用代码更新一个本地注册表中的指标对象，每次更新只需要几纳秒，并且从不会因为网络而阻塞。在这里展示的拉取模型中，后端发现实例，并按照一个固定的时间间隔抓取每一个实例的端点，在每一次抓取时为每一个序列存储一个样本。查询在实例之间进行聚合，而警报规则持续地对这些查询进行求值。在推送模型中，改为由应用或一个本地收集器把同样的数据发送给后端；OpenTelemetry 两者都支持。

## 示例

这个 Node.js 支付服务使用 `prom-client`，这是 Node.js 中被广泛使用的 Prometheus 客户端。它为 HTTP 请求记录 RED 指标，为饱和度记录一个正在处理中的仪表，为支付结果记录业务指标，并通过使用路由模板和一组固定的拒付原因来保护后端免受基数爆炸的影响。

```typescript
import { createServer, type IncomingMessage } from "node:http";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

const registry = new Registry();
registry.setDefaultLabels({ service: "payment-service" });
collectDefaultMetrics({ register: registry }); // process CPU, memory, event-loop lag, GC

const httpDuration = new Histogram({
  name: "http_server_request_duration_seconds",
  help: "Duration of HTTP requests handled by this service.",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const inFlight = new Gauge({
  name: "http_server_requests_in_flight",
  help: "HTTP requests currently being handled.",
  registers: [registry],
});

const paymentsTotal = new Counter({
  name: "payments_total",
  help: "Payment attempts by outcome and provider.",
  labelNames: ["outcome", "provider"] as const,
  registers: [registry],
});

const declinesTotal = new Counter({
  name: "payment_declines_total",
  help: "Declined payments by normalized reason.",
  labelNames: ["reason", "provider"] as const,
  registers: [registry],
});

const capturedAmount = new Counter({
  name: "payment_captured_amount_cents_total",
  help: "Sum of captured payment amounts in minor currency units.",
  labelNames: ["currency"] as const,
  registers: [registry],
});

interface PaymentInput { orderId: string; amountCents: number; currency: string; cardToken: string }
type PaymentResult =
  | { kind: "captured"; paymentId: string; provider: string }
  | { kind: "declined"; declineCode: string; provider: string };

declare function capturePayment(input: PaymentInput): Promise<PaymentResult>;
declare function readJson(request: IncomingMessage): Promise<PaymentInput>;

// Bounded label values: unknown provider codes collapse into "other".
const KNOWN_DECLINE_REASONS = new Set(["insufficient_funds", "expired_card", "do_not_honor", "fraud_suspected"]);

async function handlePayment(input: PaymentInput): Promise<{ status: number; body: unknown }> {
  const result = await capturePayment(input);
  if (result.kind === "captured") {
    paymentsTotal.inc({ outcome: "captured", provider: result.provider });
    capturedAmount.inc({ currency: input.currency }, input.amountCents);
    return { status: 201, body: { paymentId: result.paymentId } };
  }
  const reason = KNOWN_DECLINE_REASONS.has(result.declineCode) ? result.declineCode : "other";
  paymentsTotal.inc({ outcome: "declined", provider: result.provider });
  declinesTotal.inc({ reason, provider: result.provider });
  return { status: 402, body: { declined: true, reason } };
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/metrics") {
    response.writeHead(200, { "content-type": registry.contentType });
    response.end(await registry.metrics());
    return;
  }

  // Label with the route template and a bounded method, never the raw URL.
  const method = request.method === "GET" || request.method === "POST" ? request.method : "OTHER";
  const route = method === "POST" && request.url === "/payments" ? "/payments" : "unmatched";
  const stopTimer = httpDuration.startTimer({ method, route });
  inFlight.inc();
  let status = 500;

  try {
    if (route === "unmatched") {
      status = 404;
      response.writeHead(status).end();
      return;
    }
    const result = await handlePayment(await readJson(request));
    status = result.status;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(result.body));
  } catch {
    paymentsTotal.inc({ outcome: "error", provider: "unknown" });
    status = 500;
    response.writeHead(status).end();
  } finally {
    inFlight.dec();
    stopTimer({ status_code: String(status) });
  }
});

server.listen(8080);
```

当这些指标被抓取到 Prometheus 中之后，问题一节中的那些问题就变成了一些简短的 PromQL 查询，它们可以驱动仪表盘和警报：

```text
# 99th-percentile latency per route over 5 minutes, across all instances
histogram_quantile(0.99, sum by (le, route) (rate(http_server_request_duration_seconds_bucket[5m])))

# Decline ratio, the number that went from 4% to 19% unnoticed
sum(rate(payments_total{outcome="declined"}[5m])) / sum(rate(payments_total[5m]))

# Saturation: in-flight requests per instance
max by (instance) (http_server_requests_in_flight)
```

一条针对拒付比率在十分钟里超过（比如说）其通常每周水平两倍的警报，本可以在上个星期二提供商变更之后的几分钟之内就呼叫某个人。然后，按原因对 `declinesTotal` 进行的细分会立即显示出，这次上升是来自一个提供商的 `do_not_honor`，还是来自所有提供商的 `insufficient_funds`。

## 何时使用

- 你在生产环境中运行着任何一个服务，并且需要在不等待用户告诉你的情况下知道它是否健康。
- 你希望针对速率、比率和延迟百分位数设置警报，包括与一个[服务等级目标](../服务等级目标/)相关联的警报。
- 你需要以低廉的成本获得几个星期和几个月的容量规划和趋势数据。
- 你希望在观察技术健康状况的同时观察业务结果（捕获的支付、注册、拒付）。
- 你运行着许多个实例，并且需要一个能正确地聚合它们的、覆盖整个机群的视图。

## 何时不使用

- 用于调查单个的请求或用户。指标在设计上就是聚合；对于按请求的细节，使用[分布式追踪](../分布式追踪/)和[结构化日志](../结构化日志/)。
- 对于具有无界取值的维度，例如用户 ID、订单 ID、电子邮件地址或原始 URL。改为把它们放在跨度和日志事件上。
- 用于精确的记账。计数器会在重启时重置，抓取可能会被错过，而速率是估计值；计费和财务对账需要一份事务性的记录。
- 作为从外部检查服务的替代品。在 DNS 或负载均衡器坏掉的时候，内部指标可能看起来完美无缺；用[合成监控](../合成监控/)和[健康端点监控](../健康端点监控/)来补充它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个事件的成本非常低；成本是按序列而不是按请求计算的 | 聚合会丢弃单个事件的细节 |
| 快速的查询使可靠的、低延迟的警报成为可能 | 必须管理基数，否则后端会受到影响 |
| 用于趋势和容量规划的长期保留 | 来自直方图的百分位数是受到桶的选择所限制的估计值 |
| 能在许多个实例之间正确地聚合（计数器、直方图） | 拉取模型需要服务发现；推送模型需要收集器 |
| 业务和技术健康状况在一个仪表盘上 | 监测必须预先设计，才能回答未来的问题 |

核心矛盾在于维度与成本之间。你添加的每一个标签都会让指标在切片和诊断方面更有用，同时也会让后端存储和查询的序列数量成倍增加。一个在 50 个实例上带有 20 条路由、5 种方法和 40 种状态码的标签的指标，就已经可能意味着数万个序列。让标签的取值保持有界并且有意义，把高基数的上下文放到追踪和日志中，并使用范例（exemplar，附加到直方图样本上的追踪 ID）从一次聚合的尖峰连接到一个示例请求。

## 实现要点

- **当实例横向扩展时，优先使用直方图而不是摘要**，因为直方图的桶可以在计算分位数之前在实例之间求和。
- **围绕你的目标选择桶。** 如果你的延迟目标是 300 毫秒，确保有一个桶的边界靠近它，否则百分位数的估计会在恰恰最重要的地方变得很粗糙。
- **一致地命名指标。** Prometheus 的约定使用基本单位（`_seconds`、`_bytes`），并为计数器使用一个 `_total` 后缀。OpenTelemetry 的语义约定定义了诸如 `http.server.request.duration` 之类的标准名称。
- **初始化你据以发出警报的标签组合。** 一个从未被递增过的计数器不会产生任何序列，所以一条基于速率的警报无法触发。有些库让你可以预先创建值为零的序列。
- **也对依赖进行监测。** 记录每一次外发调用的持续时间和错误；一个缓慢的依赖会先在那里出现，然后才会出现在你自己的端点延迟中。
- **把 RED 和 USE 方法当作检查清单来使用**，并把[黄金信号](../黄金信号/)（延迟、流量、错误、饱和度）当作每一个服务都应当暴露的核心集合。
- **针对症状而不是原因发出警报。** 针对一个[错误预算](../错误预算/)，根据面向用户的错误比率和延迟进行呼叫；把资源指标用于诊断，而不是用于呼叫。
- **让指标端点保持廉价，并且只在内部网络上不进行认证。** 它会泄露运维方面的细节，所以要像保护任何内部接口那样保护它。

## 已知应用

- Prometheus，最初在 SoundCloud 开发，是继 Kubernetes 之后第二个加入云原生计算基金会的项目，它让基于拉取的、面向标签的应用指标流行开来。
- 由 Etsy 发布的 StatsD 以及 Graphite 把许多团队引入了基于推送的计数器和计时器。
- 用于 Java 的 Dropwizard Metrics 和 Micrometer（被 Spring Boot 所使用）提供了带有可插拔后端的指标注册表。
- OpenTelemetry Metrics 提供了与厂商无关的仪器（计数器、增减计数器、直方图、仪表）以及 OTLP 导出协议。
- 托管的后端包括 Amazon CloudWatch、Azure Monitor Metrics、Google Cloud Monitoring、Datadog 和 Grafana Cloud。

## 相关模式

- [黄金信号](../黄金信号/)：决定哪些指标最重要；这个模式则是你产生它们的方式。
- [服务等级目标](../服务等级目标/)：把指标变成显式的可靠性目标。
- [错误预算](../错误预算/)：使用 SLO 指标在交付功能与投入可靠性之间作出决定。
- [分布式追踪](../分布式追踪/)：解释指标所揭示出来的个别异常值；范例把两者联系起来。
- [日志聚合](../日志聚合/)：存储指标所汇总的详细事件。
- [结构化日志](../结构化日志/)：那些绝不能成为指标标签的高基数字段的正确归宿。
- [健康端点监控](../健康端点监控/)：一种二元的存活性或就绪检查，是对持续度量的补充。
- [合成监控](../合成监控/)：从外部度量服务，捕获内部指标看不到的失败。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Application metrics”，microservices.io。<https://microservices.io/patterns/observability/application-metrics.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 11 章，“Developing production-ready services”。<https://www.manning.com/books/microservices-patterns>
- Prometheus 文档，“Metric types”。<https://prometheus.io/docs/concepts/metric_types/>
- Prometheus 文档，“Instrumentation”最佳实践。<https://prometheus.io/docs/practices/instrumentation/>
- Prometheus 文档，“Histograms and summaries”。<https://prometheus.io/docs/practices/histograms/>
- Prometheus 文档，“Metric and label naming”。<https://prometheus.io/docs/practices/naming/>
- OpenTelemetry，“Metrics”。<https://opentelemetry.io/docs/concepts/signals/metrics/>
- Rob Ewaschuk，“Monitoring Distributed Systems”，载于 Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 6 章。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Tom Wilkie，“The RED Method: How to Instrument Your Services”，Grafana Labs 博客，2018 年。<https://grafana.com/blog/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg，“The USE Method”。<https://www.brendangregg.com/usemethod.html>
- Brian Brazil，*Prometheus: Up & Running*，O'Reilly，2018 年。
- `prom-client`，Node.js 的 Prometheus 客户端。<https://github.com/siimon/prom-client>
