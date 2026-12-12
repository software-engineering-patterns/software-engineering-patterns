---
title: 事件携带状态转移
slug: 事件携带状态转移
category: distributed-systems
kind: pattern
summary: 发布携带着一个被改变实体的全部相关状态的事件，使消费者保存它们自己的本地副本，并且永远不需要回调源服务。
aliases:
  - ECST
  - 胖事件
  - 状态转移事件
  - Fat events
  - State transfer events
tags:
  - distributed-systems
  - microservices
  - event-driven
  - data-replication
  - availability
related:
  - 事务发件箱
  - 领域事件
  - 事件溯源
  - 命令查询职责分离
  - 物化视图
  - 变更数据捕获
  - 每服务一个数据库
  - 反规范化
---
# 事件携带状态转移

## 概要

在事件携带状态转移（ECST）中，一个拥有某些数据的服务在那些数据每一次变化时都发布一个事件，而事件携带的是新的状态本身，而不仅仅是一个指向它的指针。消费者把它们所关心的部分存储在一个本地副本中，并直接从它读取。它们不再在请求时调用拥有者，所以当拥有者很慢或宕机时，它们会继续工作，作为交换，它们读到的数据可能略微陈旧。

## 别名

ECST、胖事件（fat events）、状态转移事件（state transfer events）。Martin Fowler 在他 2017 年的文章“What do you mean by 'Event-Driven'?”中为这个模式命名，在那篇文章中他把它与事件通知、事件溯源和 CQRS 进行了对比。

## 意图

通过事件复制另一个服务所拥有的数据，让服务可以在没有同步查询的情况下使用那些数据，而这些事件足够自包含，可以更新一份本地副本。

## 问题

一个订单服务在每一次创建订单、打印装箱单或者计算折扣时，都需要客户的姓名、收货地址和会员等级。客户服务拥有那些数据。直截了当的设计是一次同步的 HTTP 调用：在每一个订单上，向客户服务询问客户 `cus-311`。

这种方式一直可行，直到它不再可行。订单服务的可用性现在被客户服务的可用性封顶了：如果客户服务因为一次部署而宕机，就没有人能够结账。延迟会累加，因为每一个订单都要付出一次额外的网络往返。负载也会耦合：订单中的一次销售高峰会变成客户查找中的一次销售高峰，而客户团队必须为不是由它产生的流量进行扩容。再加上十几个消费者（发货、计费、营销、支持），客户服务就会变成一个其他每一个团队在运行时都依赖的热点。

迈向解耦的第一步，是在数据每一次变化时都发布一个瘦事件 `CustomerAddressChanged { customerId }`。这就是事件通知：事件说明某件事情发生了，而感兴趣的消费者回调来获取细节。它消除了轮询，但回调恰恰重新引入了你试图摆脱的那种运行时依赖，而一阵突发的事件会产生一阵突发的回调。

## 背景与制约因素

- **每一个服务都拥有它自己的数据。** 其他服务不可以直接读取它的数据库（参见[每服务一个数据库](../每服务一个数据库/)）。
- **运行时耦合会损害可用性。** 每一个同步的依赖都会让故障的概率成倍增加，并增加延迟。
- **许多消费者需要同样的参考数据。** 客户、产品和价格被读取的频率远远高于它们变化的频率。
- **陈旧性常常是可以容忍的。** 对于一张装箱单来说，一个两秒钟之前的收货地址没有问题；而对于一次取款来说，一个两秒钟之前的账户余额可能就有问题了。
- **事件模式是契约。** 在一个事件中放入更多的数据会让它更有用，也会让它的变更代价更高。
- **消费者会迟到加入。** 一个新的服务需要所有现有客户的当前状态，而不仅仅是从现在开始的变更。

## 解决方案

让源服务发布携带着消费者所需状态的事件。当一位客户发生变化时，发布一个 `CustomerUpdated` 事件，其中包含客户的 ID、一个单调递增的版本，以及其他服务所使用的字段的完整当前快照：姓名、地址、等级，等等。使用[事务发件箱](../事务发件箱/)或[变更数据捕获](../变更数据捕获/)，使每一次已提交的变更都会产生一个事件。

每一个消费者都进行订阅，保存一张为它自己的需求而塑造的本地表（其他人数据的一个[物化视图](../物化视图/)），并根据每一个事件更新那张表。因为事件携带的是一个完整的快照而不是一个增量，所以一个消费者可以用一次简单的更新插入来应用它，并且可以跳过任何比它已经持有的版本更老的事件。读取打到本地表上，永远不会打到源上。

对于迟到加入的消费者，给它们一种获得完整当前状态的方式：一个为每一个键保留最新事件的日志压缩主题（Apache Kafka 支持这一点）、一个批量导出端点，或者对事件存储的一次重放。

参与者有：

- **源服务**：拥有数据，并在每一次变更时发布一个携带状态的事件。
- **状态事件**：实体 ID、版本，以及共享字段的一个快照。
- **事件通道**：一个[发布-订阅](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern)主题，理想情况下按实体 ID 作为键并进行压缩。
- **消费者副本**：一个本地的、由消费者拥有的存储，只包含那个消费者所需要的字段。
- **消费者逻辑**：在正常的请求处理期间读取副本。

## 结构

```mermaid
flowchart LR
    CS[Customer service] -->|commit + outbox| CDB[(Customer DB)]
    CS -->|CustomerUpdated, full snapshot, v7| T[[customers topic, compacted by ID]]
    T --> OS[Order service]
    T --> SS[Shipping service]
    OS -->|upsert if newer| OR[(Order DB: customer replica)]
    SS -->|upsert if newer| SR[(Shipping DB: address replica)]
    U[Checkout request] --> OS
    OS -->|local read| OR
```

客户服务提交一次变更，并发布一个快照事件。每一个消费者都把快照应用到它自己的副本上，忽略任何比它已经拥有的更老的东西。一个结账请求完全由订单服务及其数据库来处理，而不接触客户服务。

## 示例

客户服务发布自包含的快照，而订单服务维护一个只包含它所需字段的副本，由一次版本检查守护着，使被重新投递的或乱序的事件无法让它回滚。

```typescript
// Published contract, versioned independently of the customer service's tables.
interface CustomerUpdatedV1 {
  type: "CustomerUpdated";
  schemaVersion: 1;
  customerId: string;
  version: number; // increments on every change to this customer
  occurredAt: string;
  snapshot: {
    displayName: string;
    email: string;
    loyaltyTier: "standard" | "silver" | "gold";
    defaultShippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      postalCode: string;
      country: string;
    } | null;
  };
}

interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

// Order service: a narrow local replica of customer data.
export class CustomerReplica {
  constructor(private readonly db: SqlClient) {}

  async apply(event: CustomerUpdatedV1): Promise<"applied" | "stale"> {
    const { customerId, version, snapshot } = event;
    const result = await this.db.query(
      `INSERT INTO customer_replica (customer_id, version, display_name, loyalty_tier, shipping_address)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (customer_id) DO UPDATE
         SET version = EXCLUDED.version,
             display_name = EXCLUDED.display_name,
             loyalty_tier = EXCLUDED.loyalty_tier,
             shipping_address = EXCLUDED.shipping_address
       WHERE customer_replica.version < EXCLUDED.version`,
      [customerId, version, snapshot.displayName, snapshot.loyaltyTier, JSON.stringify(snapshot.defaultShippingAddress)],
    );
    return result.rowCount === 0 ? "stale" : "applied";
  }

  async find(customerId: string): Promise<OrderCustomerView | undefined> {
    const { rows } = await this.db.query<{
      display_name: string;
      loyalty_tier: OrderCustomerView["loyaltyTier"];
      shipping_address: OrderCustomerView["shippingAddress"];
    }>(
      `SELECT display_name, loyalty_tier, shipping_address FROM customer_replica WHERE customer_id = $1`,
      [customerId],
    );
    const row = rows[0];
    return row && { customerId, displayName: row.display_name, loyaltyTier: row.loyalty_tier, shippingAddress: row.shipping_address };
  }
}

interface OrderCustomerView {
  customerId: string;
  displayName: string;
  loyaltyTier: CustomerUpdatedV1["snapshot"]["loyaltyTier"];
  shippingAddress: CustomerUpdatedV1["snapshot"]["defaultShippingAddress"];
}
```

订单服务订阅主题，并在结账时使用副本。注意没有任何代码路径会调用客户服务。

```typescript
declare const orderDb: SqlClient;
declare function subscribe<T>(topic: string, handler: (event: T) => Promise<void>): void;

const customers = new CustomerReplica(orderDb);

subscribe<CustomerUpdatedV1>("customers", async (event) => {
  if (event.schemaVersion !== 1) return; // unknown future versions are handled by a newer deployment
  const outcome = await customers.apply(event);
  if (outcome === "stale") console.debug(`Ignored stale v${event.version} for ${event.customerId}`);
});

const discountByTier = { standard: 0, silver: 0.05, gold: 0.1 } as const;

export async function priceCheckout(customerId: string, subtotalCents: number) {
  const customer = await customers.find(customerId);
  if (!customer) {
    // The replica has not seen this customer yet (brand-new sign-up). Fail softly.
    return { subtotalCents, discountCents: 0, shipTo: null, note: "customer details pending" };
  }
  const discountCents = Math.round(subtotalCents * discountByTier[customer.loyaltyTier]);
  return { subtotalCents, discountCents, shipTo: customer.shippingAddress, note: null };
}
```

版本守卫同时完成两项工作。它让更新是幂等的，所以一个被重新投递的事件是无害的；它还让乱序投递是安全的，因为一个更老的快照永远无法覆盖一个更新的快照。这之所以有效，只是因为每一个事件都携带着完整的快照；如果使用诸如“等级变为黄金”之类的增量，一个丢失的或被重新排序的事件就会损坏副本。

## 何时使用

- 好几个服务读取同样的参考数据（客户、产品、价格、配置），其频率远远高于它变化的频率。
- 你希望消费者在拥有者服务很慢、正在部署或宕机时保持可用和快速。
- 消费者可以容忍读取几秒或几分钟之前的数据。
- 消费者需要以一种不同的形态使用数据，或者把它与它们自己的数据连接起来，而一个本地副本让这一点变得容易。
- 你已经在可靠地发布事件，例如通过一个[事务发件箱](../事务发件箱/)，并且想从它们身上获得更多价值。

## 何时不使用

- 消费者必须在做决定的时候读取最新的值，例如在一次取款之前检查一个账户余额，或者在超卖一件稀缺商品之前检查库存。去问拥有者，或者让拥有者来做决定。
- 数据很大、不断变化，或者很少被消费者读取。把它复制到各处比偶尔的一次调用代价更高。
- 数据是敏感的（支付细节、健康记录）。把它复制到许多数据库中会扩大你的合规和泄露面；只发送引用，并在有授权的情况下按需获取。
- 只有一个消费者偶尔读取这些数据。一次带有一个[旁路缓存](../旁路缓存/)缓存的同步调用更简单。
- 你无法在模式治理上进行投入。胖事件会变成一个被广泛共享的契约，而不受控制的变更会同时破坏许多消费者。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了对拥有者的运行时调用，改善了可用性和延迟 | 消费者读取的是最终一致的、可能陈旧的数据 |
| 让拥有者免受其他服务产生的读取负载的影响 | 数据在许多地方被重复，消耗存储并让删除变得复杂 |
| 消费者根据它们的需求塑造数据，并在本地进行连接 | 事件变成了一个比 API 更难演进的广泛契约 |
| 带有版本的快照事件是简单的、幂等的更新插入 | 迟到加入的消费者需要一条引导路径（压缩、导出或重放） |
| 天然地与可以被重放的日志一起工作 | 敏感字段会泄露到那些并不需要它们的系统中 |

核心矛盾在于自主性与新鲜度之间。每一个副本都让一个消费者可以在不询问任何人的情况下采取行动，而每一个副本都是一份落后于事实的副本。逐个字段地做出决定：为一个决定提供信息的数据（“发货到这个地址”、“显示这个名字”）很适合复制；本身就是决定的数据（“钱够不够”、“这个座位是否空闲”）属于它的拥有者。让事件只包含消费者真正需要的字段，使契约保持足够小，以便演进。

## 实现要点

- **优先使用完整的快照而不是增量。** 快照让更新是幂等的并且能够容忍乱序，并让一个消费者可以用下一个事件从一个丢失的事件中恢复。
- **为每一个实体携带一个版本。** 一个每实体的计数器或者源的提交序列让消费者可以丢弃陈旧的事件。来自不同机器的时间戳在这方面是不可靠的。
- **按实体 ID 进行分区。** 带键的分区让一个实体的事件保持有序，这把陈旧的更新减少到罕见的情况。
- **为引导和重建做好规划。** 一个以实体 ID 为键的日志压缩主题会保留每一个实体的最新状态，所以一个新的消费者可以从头开始读取它。否则就提供一个批量导出。
- **发布删除。** 当一个实体被删除时发送一个墓碑事件，使副本忘记它。这对于要求擦除的隐私法规很重要。
- **为模式标注版本。** 以兼容的方式添加字段，永远不要改变字段的用途，并在生产者和消费者之间使用一个模式注册表或契约测试。
- **暴露陈旧性。** 记录每一个副本行最后一次被更新的时间，并在一个消费者落后于主题时发出告警。
- **与相邻的模式区分开来。** 事件通知只携带一个 ID 并期望回调；ECST 携带状态并且不期望任何回调。[事件溯源](../事件溯源/)把事件存储为拥有者的事实来源，而 ECST 事件是来自一个常规数据库的复制源。[命令查询职责分离](../命令查询职责分离/)分离读模型和写模型，常常是在一个服务之内；ECST 则把读模型分布到各个服务中。一个[领域事件](../领域事件/)描述的是一次业务事件，可能是瘦的；一个 ECST 事件是为状态复制而设计的，并且有意地是胖的。

## 已知应用

- Apache Kafka 的日志压缩正是为这种风格而设计的：它为每一个键保留最新的记录，使消费者可以从一个主题中恢复完整的状态。
- Debezium 以及类似的变更数据捕获工具会发布包含行的完整后像的行级变更事件，下游服务把它们用作状态转移事件。
- 许多组织通过 Kafka 或云上的发布/订阅服务上的携带状态的事件，把产品目录、客户档案和定价复制到下游服务，Fowler 的文章以及 Kleppmann 关于流处理的著作都讨论了这种做法。

## 相关模式

- [事务发件箱](../事务发件箱/)：与引起状态事件的变更一起原子地发布它们。
- [变更数据捕获](../变更数据捕获/)：从拥有者的数据库发出状态的另一种方式。
- [领域事件](../领域事件/)：可能是瘦的业务事件；ECST 事件在设计上就是胖的。
- [事件溯源](../事件溯源/)：事件作为记录系统，而不是作为一个复制源。
- [命令查询职责分离](../命令查询职责分离/)：分离的读模型；ECST 在其他服务中构建它们。
- [物化视图](../物化视图/)：每一个消费者的副本实际上就是它。
- [每服务一个数据库](../每服务一个数据库/)：让复制变得必要的数据归属规则。
- [反规范化](../反规范化/)：在一个数据库之内，用重复换取读取速度的同样的权衡。

## 参考文献与延伸阅读

- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。为这个模式命名的文章。<https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler，“Event Sourcing”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Fowler，“CQRS”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/CQRS.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- Apache Kafka 文档，“Log Compaction”。<https://kafka.apache.org/documentation/#compaction>
- Debezium 文档，“Outbox Event Router”。<https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 8 章“Domain Events”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Wikipedia，“Event-driven architecture”。<https://en.wikipedia.org/wiki/Event-driven_architecture>
