---
title: 消息历史
slug: 消息历史
category: enterprise-integration
kind: pattern
summary: 给每一条消息附加一份它所经过的每一个组件的列表，使你可以追踪、调试和审计它在一个松耦合系统中的路径。
aliases:
  - 消息轨迹
  - 跳转列表
  - Message trail
  - Hop list
tags:
  - messaging
  - system-management
  - observability
  - debugging
related:
  - 窃听器
  - 消息存储
  - 分布式追踪
  - 关联标识符
  - 路由单
  - 聚合器
  - 信封包装器
  - 日志聚合
---
# 消息历史

## 概要

消息历史在每一条消息的消息头中加入一份小的、不断增长的记录：每一个处理这条消息的组件，从创建它的那个组件开始，都会追加一个说明自己名字的条目。当出现问题时，消息本身就会告诉你它去过哪里。这个模式恢复了松耦合所夺走的一部分可见性，而不需要让发送者和接收者知道彼此的存在。

## 别名

消息轨迹（Message trail）或跳转列表（Hop list）。这个思想早于企业消息传递：电子邮件长期以来都会为它经过的每一个中继携带一个 `Received:` 消息头，而 HTTP 代理会把自己加入到 `Via` 消息头中。

## 意图

让一条消息在一个分布式消息系统中所走过的路径可以从消息本身看到，以支持调试、影响分析、环路检测和审计。

## 问题

一个开票服务开始收到税额相差几美分的 `InvoiceRequested` 消息。它的输入通道上的消息只是一份文档：一个订单 ID、明细行、合计。它没有说明是哪些组件产生了它。在这个系统中，一个订单可能会经过一个区域转换器、根据国家的不同经过三个税务扩充器中的一个、一个合并部分发货的聚合器，有时还会经过运维部门使用的一个人工更正工具。它们中的每一个都会发布到一个通道，然后就把这条消息忘掉了。

这种松耦合正是消息传递的要点。接收者不需要知道谁发送了消息，发送者也不需要知道谁接收它。但现在你恰恰需要那种知识。哪一个税务扩充器处理了这张发票？它经过了更正工具吗？聚合器是否把它与一个陈旧的部分发货合并在了一起？如果没有记录，你就只能在五套日志之间关联时间戳，前提是它们还共享一个 ID。

同样的盲区还会以其他方式造成伤害。在修改 `OrderPlaced` 的格式之前，你想知道哪些组件曾经接触过它。而如果一个路由错误让消息在一个环路中打转，你希望消息能注意到它已经访问了同一个路由器十二次。

## 背景与制约因素

- **松耦合隐藏了路径。** 组件不知道它们的邻居，所以没有人掌握一条消息路线的全貌。
- **日志是分散的。** 每一个组件都在本地记录日志，可能采用不同的格式和保留期限，而且它们可能缺少一个共享的标识符。
- **消息带着它的上下文一起传输。** 无论消息中携带着什么信息，都会自动到达之后的每一个组件以及最终的接收者。
- **消息头有大小限制。** 代理会限制消息头的大小，而一份无限增长的历史最终会破坏投递。
- **历史是控制数据，而不是业务数据。** 把它混入消息体会把业务模式与基础设施的关注点耦合在一起。
- **消息会拆分和合并。** 一个拆分器从一条消息产生许多条消息；一个聚合器从许多条消息产生一条消息。一个扁平的列表无法忠实地记录一次合并。

## 解决方案

给消息附加一份消息历史：一份自消息产生以来它所经过的所有组件的列表。每一个处理这条消息的组件，包括创建者，都追加一个条目。把历史保存在消息头中，因为它是系统层面的控制信息，与消息体中的应用程序数据分开。

每一个条目通常记录：

- **组件**：一个稳定的名称，例如 `tax-enricher-eu`。
- **类型**：它是哪一种步骤（路由器、转换器、扩充器、聚合器、端点）。
- **实例**：哪一个运行中的实例处理了它，例如一个主机名或 Pod 名称。
- **时间戳**：组件处理这条消息的时间。

当一个[聚合器](../聚合器/)合并好几条各自带有自己历史的消息时，正如 Hohpe 和 Woolf 所指出的，你有两种选择。把历史存储为一棵树，使聚合结果的条目包含它所有输入的历史。或者保留一个简单的列表，只延续一份历史，通常是属于完成了聚合的那条消息的历史，而其余的则依赖关联 ID。

参与者有：

- **创建者**：创建消息和第一个历史条目。
- **中间组件**：路由器、转换器、扩充器和聚合器，它们在发布之前各自追加一个条目。
- **历史消息头**：随消息一起携带的、序列化的列表（或树）。
- **历史的消费者**：最终的接收者、错误处理器、一个[消息存储](../消息存储/)，或者一个调试工具。

## 结构

```mermaid
flowchart LR
    O[Order service] -->|history: order-service| T[Regional translator]
    T -->|"history: order-service, translator-us"| E[Tax enricher US]
    E -->|"history: ..., tax-enricher-us"| A[Shipment aggregator]
    A -->|"history: ..., aggregator (with child histories)"| I[Invoicing service]
    I -. on error .-> DLQ[(dead letters, history attached)]
```

每一个箭头都是一个通道，而每一个标签都展示了历史消息头在离开那个组件时的样子。当开票请求到达开票服务时，它的消息头列出了它所走过的每一步，包括具体的那个税务扩充器。如果开票服务拒绝了这条消息，历史会随它一起去往死信通道，所以负责调查的人可以一下子看到整条路径。

## 示例

一个用于读取和追加历史的小型 TypeScript 库。它强制执行一个大小上限，支持用于聚合的嵌套历史，并能检测环路。

```typescript
export interface HistoryEntry {
  component: string;
  type: "endpoint" | "router" | "translator" | "enricher" | "aggregator" | "splitter";
  instance: string;
  at: string;                    // ISO 8601 timestamp
  children?: HistoryEntry[][];   // histories of messages merged by an aggregator
}

export interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

const HISTORY_HEADER = "x-message-history";
const MAX_HEADER_BYTES = 8_192;
const MAX_VISITS_PER_COMPONENT = 5;

export class RoutingLoopError extends Error {
  constructor(public readonly component: string, public readonly history: HistoryEntry[]) {
    super(`Message visited ${component} more than ${MAX_VISITS_PER_COMPONENT} times`);
    this.name = "RoutingLoopError";
  }
}

export function readHistory(message: Message<unknown>): HistoryEntry[] {
  const raw = message.headers[HISTORY_HEADER];
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return []; // a corrupt history must never block delivery
  }
}

export function withHistory<T>(
  message: Message<T>,
  entry: Omit<HistoryEntry, "at">,
  previous: HistoryEntry[] = readHistory(message),
): Message<T> {
  const visits = previous.filter((e) => e.component === entry.component).length;
  if (visits >= MAX_VISITS_PER_COMPONENT) throw new RoutingLoopError(entry.component, previous);

  let history = [...previous, { ...entry, at: new Date().toISOString() }];
  let serialized = JSON.stringify(history);
  // Trim the oldest intermediate entries, keeping the originator, until it fits.
  while (new TextEncoder().encode(serialized).length > MAX_HEADER_BYTES && history.length > 2) {
    history = [history[0], { component: "...truncated", type: "endpoint", instance: "-", at: history[1].at }, ...history.slice(3)];
    serialized = JSON.stringify(history);
  }
  return { ...message, headers: { ...message.headers, [HISTORY_HEADER]: serialized } };
}

export function mergeHistories(inputs: Message<unknown>[]): HistoryEntry[][] {
  return inputs.map((m) => readHistory(m));
}
```

每一个组件都在发布之前追加自己。这里是税务扩充器，以及那个把部分发货合并成一个开票请求、同时把每一个输入的路径保留为一份子历史的聚合器。

```typescript
interface ShipmentLine { sku: string; quantity: number; netCents: number; taxCents?: number }
interface PartialShipment { orderId: string; shipmentId: string; lines: ShipmentLine[] }
interface InvoiceRequested { orderId: string; lines: ShipmentLine[]; totalTaxCents: number }

declare const instanceName: string;
declare function lookupTaxRate(sku: string, country: string): Promise<number>;
declare function publish<T>(channel: string, message: Message<T>): Promise<void>;

export async function enrichWithUsTax(message: Message<PartialShipment>): Promise<void> {
  const lines = await Promise.all(
    message.body.lines.map(async (line) => ({
      ...line,
      taxCents: Math.round(line.netCents * (await lookupTaxRate(line.sku, "US"))),
    })),
  );
  const enriched = withHistory(
    { ...message, body: { ...message.body, lines } },
    { component: "tax-enricher-us", type: "enricher", instance: instanceName },
  );
  await publish("shipments.taxed", enriched);
}

export async function aggregateShipments(orderId: string, parts: Message<PartialShipment>[]): Promise<void> {
  const lines = parts.flatMap((p) => p.body.lines);
  const invoice: Message<InvoiceRequested> = {
    id: crypto.randomUUID(),
    headers: { "correlation-id": orderId },
    body: { orderId, lines, totalTaxCents: lines.reduce((sum, l) => sum + (l.taxCents ?? 0), 0) },
  };
  const tracked = withHistory(
    invoice,
    { component: "shipment-aggregator", type: "aggregator", instance: instanceName, children: mergeHistories(parts) },
    [], // the aggregate starts a new top-level history; inputs live in children
  );
  await publish("invoices.requested", tracked);
}
```

当开票服务发现一个错误的税额时，它会把 `readHistory(message)` 与错误一起记录下来。日志行显示，一个部分发货经过了某一个特定实例上的 `tax-enricher-us`，而另一个经过了人工更正工具，舍入差异正是从那里来的。不需要跨服务关联日志。

环路守卫把一个无声的无限循环变成了一个清晰的错误：在同一个路由器出现五次之后，`withHistory` 会抛出异常，而消息可以带着它完整的历史被发送到一个[死信通道](../死信通道/)。

## 何时使用

- 消息会经过好几个独立的组件，而你经常需要回答“这条消息去过哪里？”
- 你必须评估一次消息格式变更的影响，并想知道哪些组件实际上处理一种消息类型。
- 路由是动态的，通过一个[基于内容的路由器](../基于内容的路由器/)、[动态路由器](../动态路由器/)或[路由单](../路由单/)进行，所以路径因消息而异，无法从一张图中读出来。
- 你想在路由环路无限期地消耗资源之前检测到它们。
- 进入死信或被拒绝的消息需要足够的上下文，使人无需搜索每一份日志就能诊断它们。

## 何时不使用

- 你已经运行着[分布式追踪](../分布式追踪/)，并通过消息头传播追踪上下文。一个追踪给了你路径加上时间信息，并被发送到一个中央收集器，而一个单独的历史消息头是在重复它。
- 流程很短并且是静态的，例如一个生产者和一个消费者。路径是已知的；日志中的一个[关联标识符](../关联标识符/)就足够了。
- 消息量很大而消息很小，所以历史消息头会主导它们的大小和成本。
- 出于合规的需要，你需要每一条消息的完整历史，而不管消息是否存活下来。把它保存在一个由[窃听器](../窃听器/)提供数据的[消息存储](../消息存储/)中，因为消息头会在消息被消费时消失。
- 组件名称本身是敏感的，而消息会离开你的信任边界，例如去往一个合作伙伴的系统。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 路径随消息一起传输，所以任何接收者或错误处理器都可以看到它 | 给每一条消息增加了字节，并随着每一次跳转而增长 |
| 无需一个中央收集器或共享的日志记录就能工作 | 每一个组件都必须配合；一个不追加条目的组件会留下一个缺口 |
| 使环路检测和影响分析成为可能 | 消息头的大小限制迫使对长路径进行截断 |
| 与失败的消息一起留存到死信队列中 | 合并和拆分需要一棵树或者一种有损的简化 |
| 技术含量低，并且与代理无关 | 与分布式追踪存在重叠，而如今大多数团队无论如何都在运行它 |

核心矛盾在于自包含的上下文与集中化的观察之间。消息中的一份历史在你查看消息时总是在那里，并且不需要额外的基础设施。但它只描述那一条消息，随着每一次跳转而增长，并且只和最不配合的那个组件一样完整。分布式追踪把记录从消息中移到一个中央存储中，只在消息头中保留一个小的追踪 ID，这扩展性更好，还增加了时间信息。许多系统最终采用了一种混合方式：在所有地方传播追踪上下文，并在消息头中保留一份紧凑的组件名称列表，用于环路检测，以及在无需访问追踪后端的情况下诊断死信。

## 实现要点

- **在共享的代码中追加。** 把历史处理放在一个消息库或框架拦截器中，而不是放在每一个组件的业务逻辑中，使没有人会忘记。
- **限制大小。** 决定一个低于你的代理的消息头限制的字节上限，并以可预测的方式进行截断，保留创建者和最近的条目。
- **绝不因为错误的历史而使投递失败。** 一个损坏或缺失的消息头应当被记录下来并被替换，而不是导致一次拒绝。环路守卫是唯一一个有意为之的例外。
- **使用稳定的名称。** 组件名称应当是逻辑上的服务名称，而不是每次部署都会改变的容器 ID；把实例放在一个单独的字段中。
- **通过转换器复制历史。** 一个构建新消息的[消息转换器](../消息转换器/)或[信封包装器](../信封包装器/)必须把历史消息头带过去，否则轨迹就会断掉。
- **桥接到追踪。** 如果你同时还运行着追踪，就在每一个历史条目中或者在它旁边包含追踪 ID，使你可以从一个死信的历史跳转到完整的追踪。

## 已知应用

- 当启用消息历史时，Spring Integration 会维护一个 `history` 消息头，为消息所经过的每一个被追踪的组件追加一个条目。
- Apache Camel 记录一次交换在一个 Camel 上下文中访问的节点的消息历史，并在一个错误处理器记录一个已耗尽重试的异常时，把它打印为一个“路由栈追踪”。
- 电子邮件中继为每一次跳转加上一个 `Received:` 追踪消息头，如 RFC 5321 所规定，而 HTTP 中介会把自己加入到 RFC 9110 所定义的 `Via` 消息头中。
- W3C Trace Context 规范标准化了用于传播追踪标识符的消息头，这是分布式追踪这一替代方案的基础。

## 相关模式

- [分布式追踪](../分布式追踪/)：集中地记录路径和时间信息，只随消息携带一个追踪 ID；现代的、更重量级的亲戚。
- [关联标识符](../关联标识符/)：把相关的消息联系起来；历史记录的是单条消息经过了哪些组件。
- [路由单](../路由单/)：携带一条消息将要走的步骤；消息历史携带的是它已经走过的步骤。
- [窃听器](../窃听器/)：展示流程中一个点上的所有流量，而历史展示的是一条消息在所有点上的情况。
- [消息存储](../消息存储/)：集中地保存消息的副本，其中可以包括它们的历史，以供以后分析。
- [聚合器](../聚合器/)：让历史分叉成树的那个组件。
- [信封包装器](../信封包装器/)：在包裹和解包时必须保留历史消息头。
- [日志聚合](../日志聚合/)：从各组件的日志中重建路径的集中化替代方案。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 11 章“System Management”介绍了 Message History。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message History”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageHistory.html>
- Spring Integration 参考文档，“Message History”。<https://docs.spring.io/spring-integration/reference/message-history.html>
- Apache Camel 文档，“Message History”。<https://camel.apache.org/components/latest/eips/message-history.html>
- J. Klensin，“Simple Mail Transfer Protocol”，RFC 5321，IETF，2008 年，第 4.4 节“Trace Information”。<https://www.rfc-editor.org/rfc/rfc5321>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年，第 7.6.3 节“Via”。<https://www.rfc-editor.org/rfc/rfc9110>
- W3C，“Trace Context”，W3C 推荐标准。<https://www.w3.org/TR/trace-context/>
- OpenTelemetry 文档，“Context propagation”。<https://opentelemetry.io/docs/concepts/context-propagation/>
