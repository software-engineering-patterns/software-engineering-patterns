---
title: 消息过滤器
slug: 消息过滤器
category: enterprise-integration
kind: pattern
summary: 根据应用于每一条消息的条件，只把接收者关心的消息传递下去，并丢弃其余的消息。
aliases:
  - 过滤器
  - Filter
tags:
  - messaging
  - integration
  - routing
  - filtering
related:
  - 基于内容的路由器
  - 选择性消费者
  - 内容过滤器
  - 消息路由器
  - 幂等接收者
  - 发布-订阅通道
  - 管道与过滤器
  - 动态路由器
---
# 消息过滤器

## 概要

消息过滤器位于一个只有一个输入和一个输出的通道上。对于每一条消息，它评估一个条件，然后要么原封不动地转发这条消息，要么丢弃它。这样接收者就只会看到对它们重要的消息，而不必知道、解析或拒绝通道上的其他所有东西。

## 别名

过滤器（Filter）。在流处理 API 中，同样的操作以 `filter` 的形式出现，即应用于一个流的[filter 高阶函数](https://en.wikipedia.org/wiki/Filter_(higher-order_function))。

## 意图

在不感兴趣的消息到达一个接收者之前把它们从通道中移除，使接收者只处理它为之而构建的那些消息。

## 问题

一个支付平台把每一笔卡授权都发布到一个[发布-订阅通道](../发布-订阅通道/)上：每分钟数以万计，涵盖所有的商户和金额。新的人工反欺诈审查服务只需要来自高风险类别商户、金额超过 5,000 美元的授权，大约是流量的 0.1%。

如果审查服务订阅完整的流，它就必须对每一条消息进行反序列化，检查金额和商户类别，然后每 1,000 条丢弃 999 条。审查服务的代码现在充斥着拒绝逻辑，它的扩展由它并不关心的流量来驱动，而每当它落后时，它的队列就会被无关的消息塞满。请求授权服务发布一个单独的“高价值高风险授权”流可以为这个消费者解决问题，但那样一来，授权团队就要为每一个下游需求拥有一个定制的通道。

你想要的是一个小小的、独立的步骤，只放行反欺诈审查人员应当看到的那些消息。

## 背景与制约因素

- **发布者不应当为每一个消费者定制输出。** 广播一个完整的流可以让发布者保持简单和解耦。
- **消费者不应当处理它们不需要的东西。** 无关的消息会耗费带宽、CPU、队列空间以及在日志中的注意力。
- **丢弃是一个决定。** 有意地丢弃一条消息，必须能够与意外地丢失一条消息区分开来。
- **条件会变化。** 反欺诈的阈值会移动；过滤器应当很容易调整，而无需碰触发布者或消费者。
- **在哪里过滤很重要。** 在代理处过滤可以节省网络流量；在消费者中过滤可以让逻辑靠近它的所有者；一个独立的过滤器组件则位于两者之间。
- **有些过滤器需要记忆。** 移除重复或者按客户进行限流需要记住更早的消息，这会改变过滤器在运维上的特性。

## 解决方案

在去往接收者的路径上放置一个过滤器。过滤器针对每一条消息评估一个谓词。如果谓词为真，消息就原封不动地继续前往输出通道。如果不为真，过滤器就丢弃它，并且可以选择把它发送到一个丢弃通道或者对它进行计数。

参与者有：

- **输入通道**：承载完整的流。
- **过滤器**：持有谓词，并把它应用于每一条消息。它从不修改消息。
- **输出通道**：只把被接受的消息承载给接收者。
- **丢弃处理**（可选）：一个指标、一条调试级别的日志，或者一个用于审计的丢弃通道。

过滤器是路由家族中最简单的成员，而它们之间的区别值得厘清：

- 一个[基于内容的路由器](../基于内容的路由器/)在几个输出中选择一个。一个过滤器是一个只有一个输出外加“无处可去”的路由器。
- 一个[选择性消费者](../选择性消费者/)在接收端点内部完成同样的工作，通常是通过一个代理端的选择器或订阅过滤器。一个消息过滤器则是管道中的一个独立组件。
- 一个[内容过滤器](../内容过滤器/)名字相似，而工作却毫不相关：它从一条消息内部移除字段，而一个消息过滤器移除的是整条消息。
- 一个[幂等接收者](../幂等接收者/)可以被看作一个有状态的过滤器，它的谓词是“我以前见过这个消息 ID 吗？”。

因为一个过滤器只有一个输入和一个输出，它可以自然地组合进一个[管道与过滤器](../管道与过滤器/)管道之中。

## 结构

```mermaid
flowchart LR
    A[Authorization service] --> PS[(authorizations, publish-subscribe)]
    PS --> L[Ledger]
    PS --> AN[Analytics]
    PS --> F{Message Filter: amount over 5000 and high-risk MCC}
    F -->|accept| OUT[(fraud.review-candidates)]
    F -->|reject| DISC[Count and discard]
    OUT --> FR[Fraud review service]
```

每一个订阅者都会得到每一笔授权。账本和分析服务想要全部授权。反欺诈审查路径前面有一个过滤器，所以它自己的通道和服务只会承载符合条件的那一小部分。被拒绝的消息会被计数，使被接受的消息突然降到零这种情况能够被注意到。

## 示例

一个过滤器是带有可插拔谓词的通用基础设施。这个版本支持无状态的谓词，并记录接受和拒绝的计数。

```typescript
interface Message<T> {
  headers: { messageId: string; type: string } & Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

export type Predicate<T> = (message: Message<T>) => boolean;

export class MessageFilter<T> {
  private accepted = 0;
  private rejected = 0;

  constructor(
    private readonly name: string,
    private readonly predicate: Predicate<T>,
    private readonly output: Channel<T>,
    private readonly discard?: Channel<T>, // optional audit trail
  ) {}

  async handle(message: Message<T>): Promise<void> {
    if (this.predicate(message)) {
      this.accepted++;
      await this.output.send(message);
      return;
    }
    this.rejected++;
    if (this.discard) await this.discard.send(message);
  }

  stats(): { name: string; accepted: number; rejected: number } {
    return { name: this.name, accepted: this.accepted, rejected: this.rejected };
  }
}
```

反欺诈审查过滤器组合了多个小谓词，使每一个条件都可以被独立地测试和修改。阈值和类别来自配置，所以反欺诈团队无需修改代码就可以调整它们。

```typescript
interface Authorization {
  authorizationId: string;
  merchantId: string;
  merchantCategoryCode: string; // ISO 18245 MCC, for example "7995" for gambling
  amountMinor: number;
  currency: string;
  approved: boolean;
}

const all =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (message) =>
    predicates.every((p) => p(message));

interface FraudFilterConfig {
  minAmountMinorUsd: number;
  highRiskCategories: ReadonlySet<string>;
}

function fraudReviewCandidates(config: FraudFilterConfig): Predicate<Authorization> {
  const isApproved: Predicate<Authorization> = (m) => m.body.approved;
  const isUsd: Predicate<Authorization> = (m) => m.body.currency === "USD";
  const isHighValue: Predicate<Authorization> = (m) => m.body.amountMinor >= config.minAmountMinorUsd;
  const isHighRisk: Predicate<Authorization> = (m) => config.highRiskCategories.has(m.body.merchantCategoryCode);
  return all(isApproved, isUsd, isHighValue, isHighRisk);
}

const fraudFilter = new MessageFilter<Authorization>(
  "fraud-review-candidates",
  fraudReviewCandidates({
    minAmountMinorUsd: 500_000, // 5,000.00 USD
    highRiskCategories: new Set(["4829", "6051", "7995"]),
  }),
  channel<Authorization>("fraud.review-candidates"),
);

subscribe<Authorization>("payments.authorizations", (message) => fraudFilter.handle(message));
setInterval(() => metrics.gauge("filter.stats", fraudFilter.stats()), 30_000);

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { gauge(name: string, value: Record<string, string | number>): void };
```

注意 `isUsd` 谓词。这个过滤器的初稿在比较金额时没有检查币种，它会悄无声息地把 5,000 日元（大约 35 美元）当作高价值。过滤器会安静地失败，所以它们的谓词值得用真实的、棘手的数据来测试：其他币种、缺失的字段、边界金额。

如果你的代理支持订阅过滤器（例如主题订阅上类似 SQL 的过滤器，或者一个通知主题上的过滤策略），你就可以把同样的谓词推给代理，而不必运行一个过滤器组件。逻辑是相同的；只是它的位置变了。

## 何时使用

- 一个接收者需要一个更大的流中的一个小的、定义明确的子集，而其他接收者则完整地消费这个流。
- 你无法或者不想修改发布者来产生一个定制的流。
- 你希望把拒绝逻辑移出接收者的业务代码，使接收者可以假定它看到的每一条消息都是相关的。
- 你在构建一个处理管道，并需要一个移除测试消息、心跳或其他租户事件的步骤。
- 你需要在已知有害的或不想要的消息（例如，来自一个已经下线的地区的事件）到达下游系统之前阻止它们。

## 何时不使用

- 每一条消息都必须到达某个处理者。丢弃是过滤器的工作；如果被拒绝的消息应当去往某个地方，就使用一个带有显式目的地的[基于内容的路由器](../基于内容的路由器/)。
- 代理可以替你过滤。代理端的订阅过滤器或者一个[选择性消费者](../选择性消费者/)可以节省网络流量以及一个额外的组件。
- 你想要移除的是敏感的或庞大的字段，而不是整条消息。那是一个[内容过滤器](../内容过滤器/)。
- 谓词需要对每一条消息进行代价高昂的查找。先扩充流，或者重新考虑过滤器是否是做出这个决策的正确地方。
- 你保留的比例很大，而在接收者中处理额外消息的代价微不足道。一个过滤器会增加一跳以及一个需要运维的组件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接收者只看到相关的消息 | 被丢弃的消息一去不返；一个错误的谓词会安静地丢失数据 |
| 发布者保持通用和解耦 | 又一个需要部署和监控的组件或跳转 |
| 过滤条件可以独立于发布者和接收者进行修改 | 条件把业务逻辑分散到过滤器和接收者之间 |
| 可以在管道中干净地组合 | 有状态的过滤器（去重、限流）需要存储和清理 |
| 减少了接收者的负载、队列深度和噪音 | 在传输之后才过滤，仍然要为被丢弃的消息付出网络成本 |

核心矛盾在于简单与沉默之间。一个过滤器几乎是最简单的集成组件，而这种简单掩盖了它的主要风险：一个丢弃一切的过滤器看起来与一个平静的日子毫无二致。把接受和拒绝的计数当作一等指标，在比例异常时发出告警，并且在拿不准的时候保留一个保留期较短的丢弃通道，使你可以查明你丢掉了什么。

## 实现要点

- **永远不要修改。** 一个修改消息的过滤器是一个伪装起来的转换器。让它保持只读。
- **偏爱无状态的谓词。** 如果你需要状态，例如为了去重，就如实为它命名（一个[幂等接收者](../幂等接收者/)），并审慎地设计它的存储、过期和恢复。
- **在代价低廉的前提下尽早过滤。** 代理端的过滤节省得最多；一个靠近源头的过滤器组件可以节省接收者的网络和队列；在接收者内部过滤除了代码清晰度之外什么也节省不了。
- **在可能的情况下基于消息头进行路由。** 一个只读取消息头的过滤器可以避免对它即将丢弃的消息体进行反序列化。
- **对缺失的数据要明确。** 决定一条没有 `merchantCategoryCode` 的消息是通过还是不通过，并对此进行测试。在 JavaScript 中，与 undefined 的比较会悄无声息地得出 false。
- **为谓词标注版本。** 在启动时记录过滤器的配置，使你可以分辨出一条消息被丢弃时生效的是哪一条规则。

## 已知应用

- Apache Camel 提供了一个 Filter EIP（`filter(predicate)`），它会拦下不匹配的消息。
- Spring Integration 的过滤器端点会放行或丢弃消息，并可以把被拒绝的消息发送到一个丢弃通道。
- Amazon SNS 的订阅过滤策略让每一个订阅者只接收那些属性或消息体与策略相匹配的消息。
- Azure Service Bus 的主题订阅支持 SQL 过滤器和关联过滤器，使每一个订阅接收主题消息的一个子集。
- Kafka Streams 在流上提供了 `filter` 和 `filterNot` 操作。

## 相关模式

- [基于内容的路由器](../基于内容的路由器/)：在好几个目的地之中进行选择；一个过滤器只有一个目的地或者没有。
- [选择性消费者](../选择性消费者/)：在接收端点内部或者在代理中应用同样的思想。
- [内容过滤器](../内容过滤器/)：从一条消息内部移除数据，而不是移除消息。
- [消息路由器](../消息路由器/)：决定消息去往何处的更广泛的组件家族。
- [幂等接收者](../幂等接收者/)：一个丢弃重复消息的有状态过滤器。
- [发布-订阅通道](../发布-订阅通道/)：过滤器最常位于其后的广播通道。
- [管道与过滤器](../管道与过滤器/)：把过滤器组合成管道的那种架构风格。
- [动态路由器](../动态路由器/)：当接收者宣告它们自己的条件时，与过滤器结合使用。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 把消息过滤器定义为一个路由模式，并把它与选择性消费者进行了比较。
- Gregor Hohpe，“Message Filter”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Filter.html>
- Gregor Hohpe，“Selective Consumer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Apache Camel 文档，“Filter”。<https://camel.apache.org/components/latest/eips/filter-eip.html>
- Spring Integration 参考文档，“Filter”。<https://docs.spring.io/spring-integration/reference/filter.html>
- Amazon Web Services，“Amazon SNS message filtering”，Amazon SNS 开发人员指南。<https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft，“Topic filters and actions”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Apache Kafka 文档，“Kafka Streams”。<https://kafka.apache.org/documentation/streams/>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
