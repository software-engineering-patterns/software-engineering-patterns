---
title: 适配器容器
slug: 适配器容器
category: cloud
kind: pattern
summary: 在一个应用程序旁边运行一个辅助容器，把应用程序特有的输出（例如指标、日志或健康信号）翻译成平台的其余部分所期望的标准接口。
aliases:
  - 适配器边车
  - 导出器
  - Adapter Sidecar
  - Exporter
tags:
  - containers
  - kubernetes
  - observability
  - interoperability
related:
  - 边车模式
  - 大使模式
  - 适配器模式
  - 消息转换器
  - 应用指标
  - 日志聚合
  - 健康端点监控
  - 防腐层
---
# 适配器容器

## 概要

适配器容器在一个应用程序旁边运行，并通过一个标准接口向外部世界呈现那个应用程序。应用程序继续暴露它一直在暴露的东西（一个专有的状态页面、一种自定义的日志格式、一个 JMX 端点），而适配器读取那些输出，并以你的监控、日志或健康检查系统所期望的形态重新暴露它。它是面向对象的[适配器模式](../适配器模式/)在进程层面的近亲，也是一种专门化的[边车模式](../边车模式/)。

## 别名

适配器边车（Adapter sidecar）。在 Prometheus 生态系统中，一个把一个系统的原生统计数据转换为 Prometheus 指标的适配器被称为“导出器”（exporter）。

## 意图

通过把翻译逻辑放在一个与应用程序共享主机和生命周期的单独容器中，在不修改应用程序的情况下，让一组异构的应用程序在运维它们的平台看来是统一的。

## 问题

你的仓库运行着一个十年前从一家供应商那里购买的运输标签服务。它驱动着装货码头上的一组标签打印机。它能工作，但它早于你的可观测性平台。其他每一个服务都以 [Prometheus](https://en.wikipedia.org/wiki/Prometheus_(software)) 文本格式在 `/metrics` 上暴露指标，写入 JSON 日志，并应答一个标准的健康探针。标签服务则暴露一个使用它自己的字段名的单一 JSON 状态页面，写入多行的纯文本日志，并且根本没有健康端点。

运维团队想要一个关于打印机队列深度的仪表板，以及一个在失败的作业激增时发出的告警，因为 3 号码头上的一台卡住的打印机会耽误排在它后面的每一辆卡车。你无法改变供应商的代码。你可以教监控系统理解这一个状态页面，但那样的话，监控系统就会持有应用程序特定的解析代码，而下一个遗留系统会需要它自己的特例，再下一个也是如此。

你想要的是让标签服务从外部*看起来像*其他每一个服务，而它在内部仍然保持原样。

## 背景与制约因素

- **平台想要一个接口。** 只有当每一个工作负载都说着同样的协议和格式时，监控、日志和健康检查才能扩展。
- **应用程序是异构的。** 遗留软件、供应商产品和开源组件各自以它们自己的方式暴露遥测数据。
- **有些代码无法改变。** 供应商的二进制程序和被冻结的遗留系统无法被教会一种新的格式。
- **翻译逻辑需要一个归宿。** 放在应用程序之内是不可能的；放在监控系统之内则会破坏[关注点分离](https://en.wikipedia.org/wiki/Separation_of_concerns)，并为每一个应用程序增加一个特例。
- **翻译需要本地访问。** 适配器必须能访问应用程序的环回端口、日志文件或套接字，所以它必须在同一台主机上运行。
- **保真度面临风险。** 每一次翻译都可能丢失信息或者错误地表述语义，例如把一个仪表当作一个计数器。

## 解决方案

在应用程序旁边、在同一个 Pod 或主机组中部署一个小的容器，它唯一的工作就是翻译。它通过 `localhost` 或一个共享卷读取应用程序的原生输出，对它进行转换，并以平台的标准形式暴露结果。平台只与适配器的标准接口对话，而永远不会了解应用程序的原生接口。

参与者有：

- **主应用程序**：保持不变。它以它自己的格式暴露遥测数据或接口。
- **适配器容器**：读取原生接口，映射名称、单位和语义，并提供标准化的接口。
- **共享通道**：环回网络、一个带有日志文件的共享卷，或者一个 Unix 域套接字。
- **平台消费者**：期望标准接口的监控抓取器、日志收集器或健康探测器。

来自 Burns 和 Oppenheimer 的三种单节点容器模式在方向上有所不同。一个普通的边车增强应用程序。一个[大使模式](../大使模式/)以一种简化的形式向应用程序呈现外部世界，通常用于出站调用。一个适配器则做相反的事情：用论文中的话来说，适配器“向外部世界呈现一个应用程序的简化的、同质化的视图”。

适配器容器也不同于[消息转换器](../消息转换器/)，后者在一个集成流程之内转换应用程序之间的消息格式；也不同于[防腐层](../防腐层/)，后者保护一个领域模型免受一个外来模型的影响。适配器容器的关注点是运维层面的：让一个工作负载可以被共享的工具所运维。

## 结构

```mermaid
flowchart LR
    subgraph Pod["Pod (shared network and volumes)"]
        App["Label service (vendor)"] -- "GET 127.0.0.1:8080/status (custom JSON)" --> Ad["Metrics adapter"]
        App -- "plain-text logs" --> Logs[("Shared volume /var/log/labels")]
    end
    Prom["Monitoring scraper"] -- "GET :9102/metrics" --> Ad
```

监控抓取器在端口 9102 上看到一个标准的 `/metrics` 端点。当它进行抓取时，适配器通过环回获取供应商的状态 JSON，把每一个字段翻译成一个有名称、有类型、有标签的指标，并返回结果。标签服务并不知道它正在以这种方式被观察。第二个适配器可以遵循同样的思路，读取日志卷，并为日志收集器输出结构化的 JSON 行。

## 示例

供应商的状态页面返回像 `{"uptime_s": 86400, "printers": [{"name": "dock-3", "state": "JAMMED", "printed": 12034, "failed": 41, "queue": 17}]}` 这样的 JSON。适配器在每一次抓取时对它进行翻译。在抓取时而不是按一个定时器进行翻译，意味着指标总是与抓取一样新鲜，而适配器不持有任何状态。

```typescript
// label-metrics-adapter.ts: runs as a second container in the label service's pod.
import { createServer } from "node:http";

interface VendorPrinter {
  name: string;
  state: "READY" | "PRINTING" | "JAMMED" | "OFFLINE";
  printed: number; // lifetime count
  failed: number;  // lifetime count
  queue: number;   // jobs waiting now
}

interface VendorStatus {
  uptime_s: number;
  printers: VendorPrinter[];
}

type MetricType = "counter" | "gauge";
interface Sample { labels: Record<string, string>; value: number }
interface Metric { name: string; help: string; type: MetricType; samples: Sample[] }

const VENDOR_STATUS_URL = process.env.VENDOR_STATUS_URL ?? "http://127.0.0.1:8080/status";
const PRINTER_STATES: VendorPrinter["state"][] = ["READY", "PRINTING", "JAMMED", "OFFLINE"];

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function render(metrics: Metric[]): string {
  const lines: string[] = [];
  for (const metric of metrics) {
    lines.push(`# HELP ${metric.name} ${metric.help}`, `# TYPE ${metric.name} ${metric.type}`);
    for (const { labels, value } of metric.samples) {
      const labelText = Object.entries(labels).map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(",");
      lines.push(`${metric.name}${labelText ? `{${labelText}}` : ""} ${value}`);
    }
  }
  return lines.join("\n") + "\n";
}

function translate(status: VendorStatus): Metric[] {
  const perPrinter = (pick: (p: VendorPrinter) => number): Sample[] =>
    status.printers.map((p) => ({ labels: { printer: p.name }, value: pick(p) }));

  return [
    { name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 1 }] },
    { name: "label_service_uptime_seconds", help: "Seconds since the label service started.", type: "gauge", samples: [{ labels: {}, value: status.uptime_s }] },
    { name: "label_jobs_printed_total", help: "Label jobs printed successfully.", type: "counter", samples: perPrinter((p) => p.printed) },
    { name: "label_jobs_failed_total", help: "Label jobs that failed.", type: "counter", samples: perPrinter((p) => p.failed) },
    { name: "label_queue_depth", help: "Label jobs waiting per printer.", type: "gauge", samples: perPrinter((p) => p.queue) },
    {
      name: "label_printer_state",
      help: "1 for the printer's current state, 0 otherwise.",
      type: "gauge",
      samples: status.printers.flatMap((p) =>
        PRINTER_STATES.map((state) => ({ labels: { printer: p.name, state: state.toLowerCase() }, value: p.state === state ? 1 : 0 })),
      ),
    },
  ];
}

async function scrapeVendor(): Promise<Metric[]> {
  try {
    const response = await fetch(VENDOR_STATUS_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`Vendor status answered ${response.status}`);
    return translate((await response.json()) as VendorStatus);
  } catch (error) {
    console.error("label adapter: vendor status unavailable", error);
    // Report "down" instead of failing the scrape, so alerts can fire on it.
    return [{ name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 0 }] }];
  }
}

createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/metrics") {
    res.writeHead(404).end();
    return;
  }
  const body = render(await scrapeVendor());
  res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.METRICS_PORT ?? 9102));
```

使用它不需要标签服务做任何事情。运维团队把 Pod 添加到抓取配置中（或者为它添加注解，取决于你的集群中的发现机制是如何工作的），并用平台通常的语言编写他们想要的告警。这里是在一个单元测试中被检查的同样的输出，而大多数适配器缺陷正是在这里被捕获的：

```typescript
import assert from "node:assert/strict";

const sample: VendorStatus = {
  uptime_s: 86_400,
  printers: [{ name: "dock-3", state: "JAMMED", printed: 12_034, failed: 41, queue: 17 }],
};

const text = render(translate(sample));
assert.match(text, /^label_jobs_failed_total\{printer="dock-3"\} 41$/m);
assert.match(text, /^label_printer_state\{printer="dock-3",state="jammed"\} 1$/m);
assert.match(text, /^# TYPE label_queue_depth gauge$/m);
```

注意适配器所做出的语义选择。终生计数变成了带有 `_total` 后缀的计数器，所以速率查询可以工作。当前的队列长度变成了一个仪表。打印机的枚举状态变成了每一个可能的状态一个仪表，这是表示一个枚举的惯用方式，使“3 号码头已经卡住多久了”成为一个简单的查询。这些决定才是适配器真正的价值，也是一个通用的代理无法为你做到的。

## 何时使用

- 你运维着无法修改的应用程序（供应商产品、遗留系统、开源组件），它们以非标准的格式暴露遥测数据。
- 你的平台在指标、日志或健康方面标准化为一个接口，而你希望每一个工作负载都满足它。
- 同一类应用程序的好几个实例需要同样的翻译，所以一个适配器镜像可以在它们之间被重用。
- 翻译需要对应用程序的端口、文件或套接字的本地访问。
- 你希望把应用程序特定的解析保持在共享的平台组件之外。

## 何时不使用

- 你拥有这个应用程序，并且可以直接添加标准接口，例如使用一个指标库。原生的插桩更便宜，也更忠实。
- 平台已经很好地支持应用程序的原生格式（许多收集器可以直接读取常见的格式）。
- 翻译的损失如此之大，以至于结果带来的误导多于信息；转而修复源头。
- 一个中央翻译器无需本地访问就能完成这项工作，而一个适配器的每 Pod 开销是不合理的。
- 被适配的东西是在服务之间流动的业务数据。那是一个[消息转换器](../消息转换器/)或一个[防腐层](../防腐层/)的工作，而不是一个运维适配器的工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 异构的应用程序在共享的工具看来是统一的 | 每个实例多一个需要运行、保护和升级的容器 |
| 无需改变应用程序，适合供应商代码和遗留代码 | 翻译可能会丢失细节或者弄错语义 |
| 翻译逻辑是隔离的、可测试的和可重用的 | 适配器必须跟踪应用程序原生格式的变化 |
| 平台组件不受每个应用程序的特例影响 | 观察一个应用程序要经过两跳，有两个可能失败的东西 |
| 不同的团队可以分别拥有应用程序和适配器 | 在可能的情况下，原生的插桩更简单也更精确 |

核心矛盾在于统一性与保真度之间。适配器让一切看起来都一样，而这正是让一个仪表板、一套告警规则和一本值班运维手册能够覆盖整个集群的东西。但它只能暴露应用程序所揭示的东西，而每一次映射都是一种解读。通过显式地报告它自己的失败（上面的 `label_service_up` 仪表）、针对捕获下来的真实输出测试映射，并在你拥有代码的时候优先选择原生的插桩，来让适配器保持诚实。

## 实现要点

- **在可以的地方保持无状态。** 按需进行翻译可以避免会变得陈旧的缓存，并让适配器可以轻而易举地重启。
- **分别报告适配器和应用程序的健康状况。** 对应用程序的一次失败的抓取应当产生一个“宕机”信号，而不是一个看起来像是适配器本身坏掉了的缺失端点。
- **固定原生格式。** 把应用程序输出的真实样本捕获下来作为测试夹具，并在每一次适配器变更和每一次应用程序升级时运行它们。
- **注意基数。** 取自无界值（订单 ID、用户 ID）的标签会让指标的数量爆炸。只映射有界的维度。
- **先使用现有的导出器。** 许多系统已经有了被维护着的适配器；只为内部的或冷门的软件编写你自己的。
- **日志适配器遵循同样的形态。** 跟踪一个共享卷，解析多行记录，把结构化的 JSON 输出到标准输出，并让节点级的收集器拾取它。

## 已知应用

- Prometheus 项目和社区维护着许多导出器，例如用于 MySQL 的 mysqld_exporter，它们在一个系统旁边或附近运行，并把它的原生统计数据翻译成 Prometheus 指标。
- Burns 和 Oppenheimer 把规范化监控接口作为典型的例子，并指出应用程序通过许多机制（JMX、statsd 以及其他）导出指标。
- OpenTelemetry Collector 可以作为一个带有用于许多原生格式的接收器的边车运行，以一种标准的协议导出遥测数据。
- Fluent Bit 和 Fluentd 常被用来把应用程序特定的日志格式解析为结构化的记录。

## 相关模式

- [边车模式](../边车模式/)：通用的模式；适配器容器是一种目的在于面向外部世界进行翻译的边车。
- [大使模式](../大使模式/)：镜像，为应用程序简化外部世界，而不是为外部世界简化应用程序。
- [适配器模式](../适配器模式/)：在一个进程之内把一个接口转换为另一个接口的对象层面的模式。
- [消息转换器](../消息转换器/)：在一个消息系统中转换应用程序之间的数据格式。
- [应用指标](../应用指标/)：一个指标适配器所产生的标准化遥测数据。
- [日志聚合](../日志聚合/)：日志适配器所馈送的中央存储。
- [健康端点监控](../健康端点监控/)：一个适配器可以为一个没有健康端点的应用程序合成一个标准的健康端点。
- [防腐层](../防腐层/)：在领域模型层面而不是运维层面进行的翻译。

## 参考文献与延伸阅读

- Brendan Burns 和 David Oppenheimer，“Design patterns for container-based distributed systems”，第 8 届 USENIX 云计算热点研讨会（HotCloud 16），2016 年。<https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns，*Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*，O'Reilly Media，2018 年，第 4 章“Adapters”。
- Brendan Burns，“The Distributed System ToolKit: Patterns for Composite Containers”，Kubernetes 博客，2015 年。<https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Prometheus 文档，“Exporters and integrations”。<https://prometheus.io/docs/instrumenting/exporters/>
- Prometheus 文档，“Exposition formats”。<https://prometheus.io/docs/instrumenting/exposition_formats/>
- OpenTelemetry 文档，“Collector”。<https://opentelemetry.io/docs/collector/>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年，“Adapter”一节。
- Wikipedia，“Adapter pattern”。<https://en.wikipedia.org/wiki/Adapter_pattern>
