---
title: 内容过滤器
slug: 内容过滤器
category: enterprise-integration
kind: pattern
summary: 从每一条消息中移除接收者不需要的数据项，并简化它的结构，使接收者只得到它应当看到的东西。
aliases:
  - 字段过滤器
  - 消息投影
  - Field filter
  - Message projection
tags:
  - messaging
  - transformation
  - integration
  - privacy
related:
  - 内容扩充器
  - 消息过滤器
  - 存单
  - 消息转换器
  - 选择性消费者
  - 规范数据模型
  - 防腐层
  - 规范化器
---
# 内容过滤器

## 概要

内容过滤器接收一条消息，并传递出一条更小的消息：它丢弃一个接收者不需要的字段，并且常常把深层的或重复的结构扁平化为一种简单的形状。每一条消息仍然都会通过；只是每一条都携带得更少。它是内容扩充器的逆操作，不应当与消息过滤器相混淆，后者丢弃的是整条消息。

## 别名

字段过滤器（Field filter）、消息投影（Message projection）。用数据库的术语来说，这个操作是一次[投影](https://en.wikipedia.org/wiki/Projection_(relational_algebra))：保留一些列，丢弃其余的列。

## 意图

当一个接收者只对少数几个数据项感兴趣时，简化对一条大的或复杂的消息的处理，并让接收者绝不能看到的数据永远不会到达它那里。

## 问题

一家订阅盒子公司从它的订单系统发布一个 `OrderCompleted` 事件。这个事件是为内部消费者构建的，这一点显而易见：客户姓名、电子邮件、电话、完整的收货地址和账单地址、卡号的后四位和到期月份、礼品留言、一棵包含捆绑包套捆绑包的嵌套订单行树、内部的利润数字，以及欺诈评分。

出现了两个新的消费者。一个营销分析供应商想要衡量哪些捆绑包在哪些地区畅销。一个碳核算合作伙伴想要商品重量和目的地区域来估算运输排放。它们都不需要，也都不应当收到姓名、电子邮件、卡数据、礼品留言或利润。而且两者都难以处理嵌套的捆绑包树。

把完整的事件发送给它们，会把[个人数据](https://en.wikipedia.org/wiki/Personal_data)和商业机密泄漏给第三方，扩大每一次隐私审计的范围，并迫使两个外部团队去解析一个会随着内部团队增加字段而不断变化的结构。要求订单系统为每一个消费者发布一个定制的事件，又会把它与每一个合作伙伴的需求耦合在一起。必须有某样位于两者之间的东西，把每一条消息裁剪成每一个接收者应当得到的样子。

## 背景与制约因素

- **生产者发布丰富的消息。** 内部事件和套装应用程序的导出携带着一切，因为许多消费者需要不同的子集。
- **接收者需要的很少。** 大多数消费者只使用少数几个字段，而每一个多余的字段都是一个它们可能会开始依赖的字段。
- **有些数据绝不能跨越边界。** 隐私法律、合同和安全策略限制了每一个接收者可以持有什么。[数据最小化](https://en.wikipedia.org/wiki/Data_minimization)在一些司法管辖区是一项法律原则，而不仅仅是一种良好的品味。
- **结构与大小同样重要。** 套装应用程序常常导出模仿其内部表的深层的、重复的层次结构，而接收者想要的是一条扁平的记录。
- **生产者的模式会演进。** 如果一个接收者能看到每一个字段，每一次内部的变化都会变成一次外部的变化。
- **每一个过滤器都是又一个需要维护的映射。** 当没有人负责时，映射就会腐烂。

## 解决方案

在去往每一个需要精简视图的接收者的路径上放一个内容过滤器。过滤器读取每一条消息，并构建一条只包含所选字段的新消息，这些字段可能会被重命名、粗化或扁平化。它不查找任何新的东西，也不决定这条消息是否应当被投递；它只是进行精简。

参与者有：

- **源消息**：生产者所发布的那条完整的、丰富的消息。
- **内容过滤器**：一个选择、扁平化以及在某些情况下遮蔽字段的转换器。
- **过滤后的消息**：精简后的消息，带有它自己的模式，由边界而不是由生产者拥有。
- **接收者**：只看到过滤后的消息。

有三个邻居很容易与这个模式相混淆：

- 一个[消息过滤器](../消息过滤器/)根据一个条件从一个通道中移除整条消息。一个内容过滤器移除的是每一条消息的一部分。一个回答的是“这条消息应当通过吗？”，另一个回答的是“这条消息应当包含什么？”。
- 一个[选择性消费者](../选择性消费者/)让一个接收者选择从一个通道中取走哪些消息。和消息过滤器一样，它作用于整条消息。
- 一个[内容扩充器](../内容扩充器/)添加数据；一个内容过滤器移除数据。它们常常成对地工作，而[存单](../存单/)恰恰就是那一对：把一个大的条目过滤掉并存储起来，然后在需要它的地方把它扩充回来。

一个内容过滤器是一种特定的[消息转换器](../消息转换器/)。当精简后的消息还把概念重命名为接收者的词汇时，它就开始充当一个[防腐层](../防腐层/)的一侧。

## 结构

```mermaid
flowchart LR
    Orders[Order system] -->|"OrderCompleted: customer, payment, addresses, nested lines, margins"| Topic[(orders.completed)]
    Topic --> F1[Analytics filter]
    Topic --> F2[Emissions filter]
    F1 -->|"orderRef, region, bundles, totals"| Vendor[Analytics vendor]
    F2 -->|"orderRef, destination region, weights"| Partner[Carbon partner]
```

订单系统发布一个丰富的事件。每一条外部路径都有它自己的过滤器，为一个接收者产生一条小的、扁平的消息。接收者永远看不到原始的事件，而每一个过滤器都是审查跨越那条边界的内容的唯一地方。

## 示例

完整的事件结构很深，并且充满了敏感数据。为分析供应商过滤后的消息是扁平的、小巧的，并且可以安全地共享。

```typescript
import { createHmac } from "node:crypto";

interface Address { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string }

interface OrderLine {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;      // internal margin data
  weightGrams: number;
  children?: OrderLine[];     // bundles contain lines, which may contain bundles
}

interface OrderCompleted {
  orderId: string;
  completedAt: string;
  customer: { id: string; fullName: string; email: string; phone?: string };
  shippingAddress: Address;
  billingAddress: Address;
  payment: { method: "card" | "wallet"; last4?: string; expiryMonth?: string };
  giftMessage?: string;
  fraudScore: number;
  lines: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number };
}

// What the analytics vendor receives: flat and free of direct identifiers.
interface AnalyticsOrder {
  schema: "analytics.order.v1";
  orderRef: string;            // keyed hash, stable per order, not reversible by the vendor
  customerRef: string;         // keyed hash, lets the vendor count repeat customers
  completedOn: string;         // date only
  country: string;
  region: string;
  postalPrefix: string;        // coarsened location
  items: { sku: string; quantity: number; bundleSku?: string }[];
  revenueCents: number;
}
```

过滤器是一份显式的允许列表。任何没有在这里被指名的东西都永远不会离开，包括订单团队明年增加的字段：

```typescript
export class AnalyticsContentFilter {
  constructor(private readonly pseudonymKey: Buffer) {}

  filter(order: OrderCompleted): AnalyticsOrder {
    const { country, region, postalCode } = order.shippingAddress;
    return {
      schema: "analytics.order.v1",
      orderRef: this.pseudonym("order", order.orderId),
      customerRef: this.pseudonym("customer", order.customer.id),
      completedOn: order.completedAt.slice(0, 10),
      country,
      region,
      postalPrefix: postalCode.replace(/\s+/g, "").slice(0, 3),
      items: flattenLines(order.lines),
      revenueCents: order.totals.subtotalCents - order.totals.discountCents,
    };
  }

  private pseudonym(kind: string, id: string): string {
    return createHmac("sha256", this.pseudonymKey).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
  }
}

// Flatten the bundle tree into one list; keep only which top-level bundle an item came from.
function flattenLines(lines: OrderLine[], bundleSku?: string): AnalyticsOrder["items"] {
  return lines.flatMap((line) =>
    line.children?.length
      ? flattenLines(line.children, bundleSku ?? line.sku)
      : [{ sku: line.sku, quantity: line.quantity, ...(bundleSku ? { bundleSku } : {}) }],
  );
}
```

把它接入出站路径，外加一个守护边界的测试。这个测试把过滤后的输出序列化，并检查输入中没有任何敏感的值残留下来：

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const pseudonymKey: Buffer;
declare const sampleOrder: OrderCompleted;

const analyticsFilter = new AnalyticsContentFilter(pseudonymKey);

bus.consume<OrderCompleted>("orders.completed", async (order) => {
  await bus.publish("partners.analytics.orders", analyticsFilter.filter(order));
});

// Boundary test: nothing sensitive leaks, whatever the order contains.
const out = JSON.stringify(analyticsFilter.filter(sampleOrder));
const forbidden = [
  sampleOrder.orderId,
  sampleOrder.customer.id,
  sampleOrder.customer.fullName,
  sampleOrder.customer.email,
  sampleOrder.shippingAddress.line1,
  sampleOrder.payment.last4,
  sampleOrder.giftMessage,
].filter((v): v is string => Boolean(v));
for (const value of forbidden) {
  if (out.includes(value)) throw new Error(`content filter leaked a sensitive value: ${value}`);
}
```

注意这个设计选择：过滤器逐个字段地构建一个新对象，而不是从一份副本中删除已知的敏感字段。一份拒绝列表在失败时是敞开的；某一天有人增加了 `customer.dateOfBirth`，它就会泄漏。一份允许列表在失败时是关闭的。

## 何时使用

- 一个接收者需要一条大消息的一个小子集，而你想阻止它依赖于其余的部分。
- 消息跨越一条信任、隐私或组织的边界，而有些字段绝不能越过去。
- 一个套装应用程序导出深层的、重复的结构，而接收者想要一条扁平的记录。
- 接收者处的带宽、存储或按消息计费让大小变得重要。
- 你希望生产者的内部模式可以演进，而不会破坏外部的消费者。

## 何时不使用

- 你想完全阻止某些消息，而不是裁剪它们。那是一个[消息过滤器](../消息过滤器/)或一个[选择性消费者](../选择性消费者/)。
- 接收者需要消息所缺少的数据。过滤无济于事；你需要一个[内容扩充器](../内容扩充器/)。
- 大的那一部分是一个后面某个步骤需要的单一附件或二进制对象。使用一个[存单](../存单/)，使数据可以被再次取回。
- 消费者是一个由同一个团队拥有、并且使用了大部分字段的内部服务。一个过滤器只会增加一个需要维护的映射，而收益甚微。
- 敏感数据本来就绝不应该出现在事件之中。修复生产者的契约；一个下游的过滤器并不会把数据从它被发布到的那个主题中移除。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接收者得到小巧的、简单的、更容易处理的消息 | 每一个接收者都多了一个需要维护的转换和模式 |
| 敏感数据被挡在那些不应当持有它的系统之外 | 过滤是有损的；在这里被丢弃的数据在下游无法恢复 |
| 生产者可以修改内部字段，而不会破坏接收者 | 当源模式发生变化时，如果没有人负责，过滤器就会偏离 |
| 扁平化隐藏了套装应用程序的结构 | 假名化和粗化需要精心设计才能真正地保护隐私 |
| 减少了接收者处的带宽、存储和成本 | 完整的消息仍然存在于上游，必须在那里加以保护 |

核心矛盾在于极简主义与未来的需求之间。一个严格的过滤器让接收者保持解耦，并让敏感数据得到控制，但你丢弃的每一个字段都是一个接收者以后可能会想要的字段，而索要它意味着要在边界处进行一次修改。这种摩擦通常是一个特性：它让每一次拓宽跨越边界的内容都成为一个经过审查的、有意为之的决定。从满足接收者需求的最小消息开始，并按需增加字段。

## 实现要点

- **使用允许列表，而不是拒绝列表。** 根据指名的字段构建输出。这样一来，源中的新字段默认就会留在内部。
- **给过滤后的消息它自己的模式和版本。** 它是一份与接收者之间的契约，独立于生产者的模式。
- **用一个带密钥的哈希进行假名化。** 对一个电子邮件或 ID 进行普通的哈希，可以通过猜测被逆推出来。使用一个秘密密钥（HMAC），并根据你的保留策略轮换它。记住，假名化的数据在法律上常常仍然是个人数据。
- **在有用的时候，粗化而不是丢弃。** 用日期代替时间戳，用邮政编码前缀代替完整的编码，用年龄段代替出生日期。
- **尽可能靠近源头进行过滤。** 从未到达一个共享主题的数据就不可能从那里泄漏。当生产者归你所有时，发布一个单独的、最小化的事件可能比之后再过滤更好。
- **测试边界。** 一个像上面那样的、用真实的测试数据运行的泄漏测试，是一份廉价的保险。
- **对于简单的情况使用声明式工具。** 许多平台可以通过配置丢弃或重命名字段；把代码留给扁平化和遮蔽。

## 已知应用

- Apache Camel 的 Content Filter EIP，通常用 XPath、JSONPath 或者一个构建精简消息的处理器来实现。
- 诸如 ReplaceField 之类的 Kafka Connect 单消息转换，在记录于 Kafka 与外部系统之间流动时包含、排除或重命名字段。
- Amazon EventBridge 输入转换器，它用 JSON 路径从一个事件中选择字段，并为一个目标构建一个更小的输入。
- GraphQL，其中每一个客户端查询都从一个更丰富的模式中恰好选择它想要的字段。
- 在把记录发送给第三方日志服务之前，对敏感字段进行编辑或丢弃的日志管道。

## 相关模式

- [内容扩充器](../内容扩充器/)：逆操作，添加接收者所需要的数据。
- [消息过滤器](../消息过滤器/)：按条件丢弃整条消息；一个内容过滤器裁剪每一条消息。
- [存单](../存单/)：把一个大的条目过滤掉，存储起来，并在之后把它扩充回来。
- [消息转换器](../消息转换器/)：一般性的转换模式；一个内容过滤器是一个进行精简的转换器。
- [选择性消费者](../选择性消费者/)：让一个消费者选择它接收哪些消息，而不是哪些字段。
- [规范数据模型](../规范数据模型/)：一个过滤器常常从中进行投影的共享模型。
- [防腐层](../防腐层/)：一条把另一个模型转换并精简为你的模型的边界。
- [规范化器](../规范化器/)：把许多格式变成一种；过滤器常常跟在它后面。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。内容过滤器的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Content Filter”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentFilter.html>
- Apache Camel 文档，“Content Filter”。<https://camel.apache.org/components/latest/eips/content-filter-eip.html>
- Amazon Web Services，“Amazon EventBridge input transformation”，Amazon EventBridge 用户指南。<https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html>
- GraphQL 基金会，“Queries”，GraphQL 文档。<https://graphql.org/learn/queries/>
- Microsoft，“Claim-Check pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia，“Data minimization”。<https://en.wikipedia.org/wiki/Data_minimization>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
