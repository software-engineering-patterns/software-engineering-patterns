---
title: 日志聚合
slug: 日志聚合
category: devops
kind: pattern
summary: 把每一个服务实例的日志收集到一个中央的、可搜索的存储中，使你可以在整个系统的范围内调查行为。
aliases:
  - 集中式日志
  - 日志管理
  - Centralized logging
  - Log management
tags:
  - observability
  - logging
  - microservices
  - operations
related:
  - 结构化日志
  - 分布式追踪
  - 关联标识符
  - 应用指标
  - 异常跟踪
  - 审计跟踪
  - 边车模式
  - 微服务底座
---
# 日志聚合

## 概要

日志聚合把每一个进程、容器和主机的日志输出发送到一个中央服务，由它进行解析、索引和保留，并让你可以同时在所有日志上进行搜索和设置警报。你不再需要登录到十二台机器上去 grep 十二个文件，而是在整个机群上运行一个查询，按服务、时间、请求 ID 或任何其他字段进行过滤。一旦一个系统的实例超过少数几个，它就是让日志变得可用的基础。

## 别名

集中式日志（centralized logging）、日志管理（log management），或者一条“日志流水线”。微服务模式目录把它称为日志聚合（Log aggregation）。

## 意图

让一个分布式的、短暂存在的、横向扩展的系统中的每一个日志事件都能在一个地方获得，并且足够持久、足够快速，以便调查事故和回答运维问题。

## 问题

一个开票平台在 Kubernetes 上运行着 14 个服务。每一个服务有 3 到 40 个 pod，而自动扩缩容器整天都在替换 pod。一位客户说，他们的发票昨天大约 14:05 被通过电子邮件发送了两次。

要找出原因，你需要那一分钟里发票 API、电子邮件工作进程和调度器的日志。处理那个请求的 pod 已经不存在了；当自动扩缩容器移除它们的时候，它们的容器日志也随之一起消失了。仍然存在的那些 pod 在它们的节点上各自只保留着几兆字节的近期输出。即使有访问权限，你也要针对几十个 pod 运行 `kubectl logs`，猜测节点之间的时钟偏差，并把片段粘贴到一个文本编辑器中把它们排列整齐。

与此同时，安全团队询问上周是否有人试图用一个泄漏的 API 密钥进行登录，这需要在七天的时间里搜索网关的每一个实例。那些数据根本就已经不存在了。

只存在于它们被写入之处的日志是短暂的、分散的，并且无法进行关联。

## 背景与制约因素

- **实例是短暂存在的。** 容器、无服务器函数和自动扩缩容的虚拟机会带走它们的本地磁盘。
- **问题跨越多个服务。** 事故很少停留在一个组件之内，所以你需要在一条时间线上并排查看好几个服务的日志。
- **数量很大，并且具有突发性。** 一次事故常常会让日志量成倍增加，而这恰恰是你最需要流水线跟上的时候。
- **日志记录不能伤害应用。** 一个缓慢的或不可用的日志后端，绝不能阻塞请求的处理或者让服务崩溃。
- **保留要花钱，并且带有风险。** 永远保留一切是很昂贵的，而日志中可能包含受监管的个人数据。
- **不同的使用者想要不同的东西。** 开发者想要近期的、详细的日志；安全团队想要长期保留其中的一部分；财务部门则一分钱的成本都不想要。

## 解决方案

把日志当作一个事件流，由每一个进程写入，再由一条单独的流水线带走。应用把每一个事件作为一行写入标准输出（或者写入一个本地套接字或文件），正如 The Twelve-Factor App 所建议的那样。每一个节点上的一个收集代理，或者每一个进程旁边的一个[边车模式](../边车模式/)，读取这些流，添加应用所不知道的元数据（节点、pod、地区、部署版本），并把事件转发到一条中央流水线。流水线解析并规范化事件，对敏感字段进行脱敏，并把它们写入一个为在按时间排序的数据上进行搜索而构建的存储中。一个查询界面让人们可以进行搜索、构建仪表盘以及定义警报。

参与者有：

- **生产者**：发出日志事件的应用进程，理想情况下是以[结构化日志](../结构化日志/)记录的形式。
- **收集器或代理**：跟踪输出，在网络中断时缓冲到磁盘，进行丰富，然后转发。Fluent Bit、Vector 和 OpenTelemetry Collector 是常见的选择。
- **传输和缓冲**：常常是位于收集器和存储之间的一个持久化的队列或日志，例如 Kafka，它吸收突发流量，并把摄取与索引解耦。
- **处理阶段**：解析非结构化的行、规范化字段名称、对密钥和个人数据进行脱敏、丢弃噪声，并按照类型进行路由。
- **存储和索引**：一个全文索引（Elasticsearch、OpenSearch）、一个按标签索引的对象存储（Grafana Loki），或者一个列式数据库，通常带有热、温和归档几个层级。
- **查询、可视化和警报**：人和警报规则读取数据的地方。

这个模式并不规定一种日志格式，但它的价值在很大程度上取决于格式。聚合自由文本的行给了你一个覆盖整个机群的 grep。聚合具有一致字段名称的结构化事件，则给了你一个关于你的系统所做的一切的、可查询的数据库。

## 结构

```mermaid
flowchart LR
    subgraph NodeA[Node A]
        A1[invoice-api pod] -->|stdout| AG1[Agent]
        A2[email-worker pod] -->|stdout| AG1
    end
    subgraph NodeB[Node B]
        B1[scheduler pod] -->|stdout| AG2[Agent]
    end
    J[Batch job, no agent] -->|HTTPS, batched| IN
    AG1 -->|enrich, buffer| IN[Ingestion buffer]
    AG2 -->|enrich, buffer| IN
    IN --> PR[Processing:<br/>parse, redact, route]
    PR --> HOT[(Hot index:<br/>7 days)]
    PR --> ARC[(Archive:<br/>1 year)]
    HOT --> Q[Search, dashboards, alerts]
```

应用只写入行。每一个节点上的代理拾取它们，添加 Kubernetes 元数据，并在本地缓冲的情况下转发它们。一个持久化的摄取缓冲区让突发流量变得平滑。处理阶段在一个地方强制执行模式和脱敏规则，然后把事件路由到一个可搜索的热层级以及一个廉价的归档中。没有节点代理的工作负载，例如某些批处理作业或无服务器函数，会直接发送到摄取端点。

## 示例

对于在一个具有节点代理的平台上长期运行的服务，日志聚合在应用这一侧几乎什么都不需要：每行向 stdout 写入一个 JSON 对象，剩下的交给代理。有趣的应用代码出现在没有代理的地方，例如一个托管运行器上的夜间批处理作业。在那里，应用必须自己发送它的日志，同时不能让日志路径危及作业。下面的发送器会对记录进行批处理、限制它的内存、带退避地重试、对敏感字段进行脱敏，并报告它自己的丢失，而不是把它们隐藏起来。

```typescript
type Level = "debug" | "info" | "warn" | "error";

interface LogRecord {
  timestamp: string;
  level: Level;
  message: string;
  [field: string]: unknown;
}

interface ShipperOptions {
  endpoint: string;                      // central intake URL
  resource: Readonly<Record<string, string>>; // who is logging: service, environment, host
  maxBatchSize: number;
  maxBufferedRecords: number;
  flushIntervalMs: number;
}

const SENSITIVE_KEY = /^(password|authorization|api_key|card_number|cvv|token|secret)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : value]),
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class LogShipper {
  private buffer: LogRecord[] = [];
  private dropped = 0;
  private inFlight: Promise<void> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly options: ShipperOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
  }

  log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
    if (this.buffer.length >= this.options.maxBufferedRecords) {
      // Never block or grow without bound: sacrifice the least important record.
      const victim = this.buffer.findIndex((r) => r.level === "debug" || r.level === "info");
      if (victim === -1 && level !== "error") {
        this.dropped++;
        return;
      }
      this.buffer.splice(victim === -1 ? 0 : victim, 1);
      this.dropped++;
    }
    this.buffer.push({
      ...this.options.resource,
      ...redact(fields),
      timestamp: new Date().toISOString(),
      level,
      message,
    });
    if (this.buffer.length >= this.options.maxBatchSize) void this.flush();
  }

  flush(): Promise<void> {
    this.inFlight ??= this.drain().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  private async drain(): Promise<void> {
    while (this.buffer.length > 0 || this.dropped > 0) {
      const batch = this.buffer.splice(0, this.options.maxBatchSize);
      if (this.dropped > 0) {
        batch.push({
          ...this.options.resource,
          timestamp: new Date().toISOString(),
          level: "warn",
          message: "log records dropped by shipper",
          dropped_count: this.dropped,
        });
        this.dropped = 0;
      }
      if (!(await this.send(batch))) {
        this.dropped += batch.length; // reported in the next successful batch
        return;
      }
    }
  }

  private async send(batch: readonly LogRecord[]): Promise<boolean> {
    const body = batch.map((record) => JSON.stringify(record)).join("\n"); // NDJSON
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetch(this.options.endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          body,
          signal: AbortSignal.timeout(5_000),
        });
        if (response.ok) return true;
        if (response.status < 500 && response.status !== 429) return false; // not retryable
      } catch {
        // Network error or timeout: retry below.
      }
      await sleep(250 * 2 ** attempt + Math.random() * 100);
    }
    return false;
  }
}
```

夜间开票作业像使用任何日志记录器一样使用它，并在退出之前关闭它，使最后一批不会丢失：

```typescript
interface Customer { id: string; billingEmail: string }

declare function loadBillableCustomers(runDate: string): Promise<Customer[]>;
declare function generateInvoice(customer: Customer, runDate: string): Promise<{ invoiceId: string; totalCents: number }>;

const logs = new LogShipper({
  endpoint: "https://logs-intake.internal.example.com/v1/ingest",
  resource: { "service.name": "invoice-batch", "deployment.environment": "production", "host.name": "runner-7" },
  maxBatchSize: 500,
  maxBufferedRecords: 10_000,
  flushIntervalMs: 2_000,
});

export async function runNightlyInvoicing(runDate: string): Promise<void> {
  const runId = crypto.randomUUID();
  const customers = await loadBillableCustomers(runDate);
  logs.log("info", "invoicing run started", { run_id: runId, run_date: runDate, customer_count: customers.length });

  let failures = 0;
  for (const customer of customers) {
    try {
      const invoice = await generateInvoice(customer, runDate);
      logs.log("info", "invoice generated", { run_id: runId, customer_id: customer.id, invoice_id: invoice.invoiceId, total_cents: invoice.totalCents });
    } catch (error) {
      failures++;
      logs.log("error", "invoice generation failed", {
        run_id: runId,
        customer_id: customer.id,
        error_message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logs.log(failures > 0 ? "warn" : "info", "invoicing run finished", { run_id: runId, failures });
  await logs.close();
}
```

一旦这些事件到达中央存储，问题一节中的重复电子邮件问题就变成了一个查询：在所有服务上按 `customer_id` 和一个五分钟的时间窗口进行过滤，按时间戳排序，然后阅读其中的故事。`run_id` 字段把一次运行中的每一个事件分组在一起，而 `dropped_count` 警告会在全貌不完整时如实地告诉你。

## 何时使用

- 你运行着不止几个实例，尤其是在容器、自动扩缩容组或者本地磁盘是短暂存在的无服务器平台上。
- 调查经常需要一起阅读好几个服务的日志。
- 你需要比一个实例的生命周期更长的保留期，用于调试、安全调查或合规。
- 你希望针对整个机群上的日志模式（认证失败的激增、一条特定的错误消息）设置警报。
- 好几个团队需要以自助的方式访问生产诊断信息，而无需对生产主机的 shell 访问权限。

## 何时不使用

- 对于一台长期存在的服务器上的一个小型应用，在那里带有轮转的本地文件和 `grep` 就能很好地为你服务，而一条流水线纯粹是额外的开销。
- 作为你的数字的主要来源。从日志中统计请求数量或计算延迟百分位数既慢又昂贵；改为发出[应用指标](../应用指标/)。
- 作为诸如支付或者对受监管数据的访问之类的业务关键事件的记录系统。流水线会丢弃和采样；使用一个具有它自己的持久性保证的[审计跟踪](../审计跟踪/)。
- 对于你永远不会去查询的大量调试输出。聚合它们要花实实在在的钱；把它们关掉，或者在源头进行采样。
- 当数据驻留规则禁止把某些日志移动到一个中央地区时，除非你设计了地区性的存储和联合查询。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个地方就能搜索所有的服务，包括过去和现在的实例 | 摄取、索引和保留是一项重大的持续成本 |
| 能在实例更替中存活下来，并支持长期保留 | 又多了一个需要运维、扩展和保护的关键系统 |
| 跨服务的时间线让事故调查变得快速 | 中央存储集中了敏感数据，成为一个诱人的目标 |
| 使基于日志的警报和仪表盘成为可能 | 流水线的延迟和丢弃意味着在事故期间日志可能会迟到或者不完整 |
| 无需生产环境 shell 访问权限的自助式访问 | 没有一个共享的模式，跨越各个团队格式的查询仍然很痛苦 |

核心矛盾在于完整性与成本之间。你保留的每一个字段、你保留它的每一天，都会增加一张随流量增长的账单，而你丢弃的每一行，都可能是你在下一次事故中需要的。要显式地管理它：让日志是结构化的，使它们能够很好地压缩和查询；合理地设置日志级别；在源头对重复的大量事件进行采样；按照存在时间对存储进行分层；并根据每一类日志的用途、而不是默认值来为它选择一个保留期。

## 实现要点

- **在长期运行的服务中，写入 stdout，而不是写入网络。** 让平台的代理负责缓冲、重试和背压。只在不存在代理的地方直接发送，就像示例中那样。
- **永远不要让请求路径因为日志记录而阻塞。** 缓冲区必须是有界的，而它们被填满时的策略（先丢弃调试信息、统计丢弃的数量）必须是经过深思熟虑的。
- **在每一个地方都包含关联字段。** 一个请求 ID，或者更好的是来自[分布式追踪](../分布式追踪/)的追踪 ID，让你可以从一个追踪转到它的日志。另请参见[关联标识符](../关联标识符/)。
- **在中央和源头都进行脱敏。** 在你了解语义的应用中进行脱敏，并在处理阶段再进行一次，作为一张安全网。OWASP Logging Cheat Sheet 列出了绝不能被记录的东西。
- **就字段名称达成一致。** 采用一个共享的模式，例如 OpenTelemetry 的语义约定或 Elastic Common Schema，使 `service.name` 在每一个地方都表示同样的东西。
- **使用由生产者生成的、亚秒级精度的 UTC 时间戳**，并让主机上的时钟同步保持健康。
- **监控流水线本身。** 把摄取延迟、丢弃的事件和解析失败作为指标进行跟踪；一次悄无声息的日志中断会在最糟糕的时刻被发现。
- **控制访问。** 日志常常包含标识符，偶尔还包含个人数据。限制谁可以查询哪些索引，并审计访问。

## 已知应用

- Elastic Stack（Elasticsearch、Logstash、Kibana 和 Beats）以及它的分支 OpenSearch 被广泛用于全文日志聚合。
- Grafana Loki 只对标签进行索引，并把压缩的日志块存储在对象存储中，以查询的灵活性换取更低的成本。
- Fluentd 和 Fluent Bit（CNCF 项目）、Vector 以及 OpenTelemetry Collector 是常见的收集和处理代理。
- Kubernetes 把节点级的日志代理和边车容器记录为标准的集群日志架构。
- 托管服务包括 Amazon CloudWatch Logs、Azure Monitor Logs、Google Cloud Logging、Splunk 和 Datadog Log Management。
- 在 RFC 5424 中标准化的 syslog 协议，是把日志转发到一个中央服务器的一种较早的、至今仍然常见的形式。

## 相关模式

- [结构化日志](../结构化日志/)：把聚合起来的日志从文本变成可查询的事件的格式；两者几乎总是一起使用。
- [分布式追踪](../分布式追踪/)：提供把来自许多服务的日志行联系到一个请求上的追踪 ID。
- [关联标识符](../关联标识符/)：让跨服务的日志搜索成为可能的、最基本的共享 ID。
- [应用指标](../应用指标/)：用于计数和警报的更廉价的信号；日志解释的是指标所检测到的东西。
- [异常跟踪](../异常跟踪/)：对错误进行分组和去重，而原始的聚合日志在这方面做得很差。
- [审计跟踪](../审计跟踪/)：一份持久的、防篡改的业务事件记录，与运维日志截然不同。
- [边车模式](../边车模式/)：收集代理的一种部署选项。
- [微服务底座](../微服务底座/)：把日志配置和字段内置到每一个服务中。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Log aggregation”，microservices.io。<https://microservices.io/patterns/observability/application-logging.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 11 章，“Developing production-ready services”。<https://www.manning.com/books/microservices-patterns>
- Adam Wiggins，“The Twelve-Factor App: XI. Logs”。<https://12factor.net/logs>
- Kubernetes 文档，“Logging Architecture”。<https://kubernetes.io/docs/concepts/cluster-administration/logging/>
- Microsoft，“Best practices for monitoring and diagnostics”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/monitoring>
- OWASP，“Logging Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- R. Gerhards，“The Syslog Protocol”，RFC 5424，IETF，2009 年。<https://www.rfc-editor.org/rfc/rfc5424>
- Jay Kreps，*I Heart Logs: Event Data, Stream Processing, and Data Integration*，O'Reilly，2014 年。
- Grafana Loki 文档。<https://grafana.com/docs/loki/latest/>
- Wikipedia，“Log management”。<https://en.wikipedia.org/wiki/Log_management>
