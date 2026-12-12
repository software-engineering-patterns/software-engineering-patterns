---
title: 领域事件
slug: 领域事件
category: domain-driven-design
kind: pattern
summary: 对领域中发生的、领域专家所关心的某件事的一份不可变记录，以过去时命名，由模型引发，使系统的其他部分可以做出反应。
aliases:
  - 业务事件
  - Business Event
tags:
  - domain-driven-design
  - events
  - eventual-consistency
  - decoupling
related:
  - 聚合
  - 应用服务
  - 事务发件箱
  - 事件溯源
  - 事件消息
  - 事件携带状态转移
  - 限界上下文
  - 幂等接收者
---
# 领域事件

## 概要

领域事件把业务所关心的一个事实，例如“发票已支付”或“发货已延迟”，捕获为模型中的一个对象。做出变更的聚合引发这个事件；其他地方的处理器对它做出反应，在同一个限界上下文之内，或者在经过翻译之后，在其他上下文之中。事件把隐藏的副作用变成了通用语言中显式的、有名字的部分。

## 别名

业务事件（business event）。在一个单一的进程之内，这个机制有时被称为“领域事件分发”；一旦一个事件跨越了一个限界上下文，它通常被称为集成事件。

## 意图

让领域中发生的重要事情变得显式并成为一等公民，使模型可以说“这件事发生了”，而无需知道谁需要听到它，并使对一次变更的反应可以被添加、移除或推迟，而无需触及做出这次变更的代码。

## 问题

一个计费团队拥有一个 `Invoice` 聚合。当最后一笔付款到达时，必须随之发生好几件事：付款提醒应当停止，客户的信用冻结应当解除，仓库应当放行一次被暂扣的发货，而会计希望有一条分类账记录。第一个版本把所有这些都放在了 `Invoice.recordPayment` 之中，或者放在调用它的服务之中。这个方法现在依赖于提醒调度器、信用系统、仓库客户端和分类账。每一个新的反应都意味着要编辑付款代码。针对“记录一笔付款”的测试需要四个伪实现。而且因为一切都发生在一个事务之中，一次缓慢的仓库调用会在发票上持有一个数据库锁。

更糟糕的是，业务上的对话丢失了。财务人员把“当一张发票被支付时”当作一个会触发事情的时刻来谈论。代码中没有这样的时刻；它有的是埋藏在一个方法中间的一次数值比较，后面跟着一串调用。

## 背景与制约因素

- **专家用事件来说话。** “当一个订单发货时”、“一旦保单失效”、“在索赔被批准之后”。事件常常是通用语言中最清晰的部分，正如诸如[事件风暴](../事件风暴/)之类的实践所表明的那样。
- **聚合应当保持小而专注。** 一个聚合保护它自己的不变量；它不应当编排其他的聚合或系统。
- **有些反应必须是一致的，而大多数只需要是最终一致的。** 停止提醒可以滞后几秒钟。很少有东西真正需要与付款在同一个事务中提交。聚合之间的[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)通常是可以接受的，并且廉价得多。
- **其他限界上下文需要知道。** 物流和会计存在于别处，有着它们自己的模型和发布时间表。
- **消息可能会丢失或重复。** 一旦事件离开了进程，你就会面对常见的分布式系统问题。
- **间接性是有代价的。** 每一个事件都会让控制流在调试器中更难跟踪。

## 解决方案

把每一个重要的发生之事建模为一个不可变的事件对象，它有一个来自通用语言的过去时名称、一个时间戳、引发它的聚合的标识，以及读者理解发生了什么所需要的数据。聚合把事件作为其状态变更的一部分记录下来。在变更被持久化之后，应用层把事件分发给处理器。

参与者有：

- **领域事件**：一个小的不可变值，以一个事实来命名（`InvoicePaid`，而不是 `PayInvoice`）。它携带一个标识符，使处理器可以检测重复。
- **引发事件的聚合**：其状态变更构成了这个事件的[聚合](../聚合/)。它决定事件何时发生；这个决定是一条业务规则。
- **收集器**：事件在被分发之前等待的地方，通常是聚合上的一个列表，由[应用服务](../应用服务/)取出。
- **分发器**：一个进程内的[发布-订阅](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern)机制，它把每一个事件路由到它的处理器。
- **处理器**：做出反应的代码，通常是针对另一个聚合运行另一个用例，或者为外部世界翻译这个事件。
- **发件箱和翻译器**（用于跨上下文的投递）：一个在与聚合相同的事务中保存外发消息的存储，再加上一个从内部领域事件到稳定的、带版本的集成消息的映射。

领域事件首先是一个建模模式，其次才是一个消息模式。建模工作（找到专家所关心的事件，并为它们起好的名字）即使在每一个处理器都在同一个进程中同步运行的情况下也能带来价值。

## 结构

```mermaid
sequenceDiagram
    participant AS as Application service
    participant Inv as Invoice aggregate
    participant DB as Database (aggregate + outbox)
    participant D as Dispatcher
    participant H as Local handler
    participant Relay as Outbox relay
    AS->>Inv: recordPayment(amount)
    Inv-->>Inv: record PaymentRecorded, InvoicePaid
    AS->>Inv: pullEvents()
    AS->>DB: save invoice, append integration events (one transaction)
    AS->>D: dispatch(events)
    D->>H: InvoicePaid
    Relay->>DB: read unpublished messages
    Relay-->>Relay: publish to broker for other contexts
```

应用服务调用聚合，而聚合在改变状态时记录事件。服务收集这些事件，把聚合与任何外发的集成消息一起保存，并把领域事件分发给本地的处理器。一个单独的中继进程把发件箱中的行转发到一个消息代理，其他限界上下文在那里消费它们。

## 示例

一个计费上下文。`Invoice` 为每一笔付款引发 `PaymentRecorded`，并在余额达到零时引发 `InvoicePaid`。决定一张发票已被支付是聚合的工作；对它做出反应则不是。

```typescript
// ---- Domain events: immutable, past tense, self-describing ----
interface EventBase {
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly invoiceId: string;
}
export interface PaymentRecorded extends EventBase {
  readonly type: "PaymentRecorded";
  readonly amountCents: number;
}
export interface InvoicePaid extends EventBase {
  readonly type: "InvoicePaid";
  readonly customerId: string;
  readonly totalCents: number;
}
export type InvoiceEvent = PaymentRecorded | InvoicePaid;

// ---- Aggregate: decides when events happen ----
export class Invoice {
  private pending: InvoiceEvent[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly totalCents: number,
    private paidCents = 0,
  ) {}

  get isPaid(): boolean {
    return this.paidCents >= this.totalCents;
  }

  recordPayment(amountCents: number, now: Date): void {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Payment must be a positive amount");
    if (this.isPaid) throw new Error(`Invoice ${this.id} is already paid`);

    this.paidCents += amountCents;
    this.pending.push({ type: "PaymentRecorded", eventId: crypto.randomUUID(), occurredAt: now, invoiceId: this.id, amountCents });

    if (this.isPaid) {
      this.pending.push({
        type: "InvoicePaid", eventId: crypto.randomUUID(), occurredAt: now,
        invoiceId: this.id, customerId: this.customerId, totalCents: this.totalCents,
      });
    }
  }

  pullEvents(): InvoiceEvent[] {
    const raised = this.pending;
    this.pending = [];
    return raised;
  }
}
```

一个小的带类型的分发器把每一个事件路由到为其类型注册的处理器。`Extract` 辅助类型为每一个处理器提供它所请求的精确事件类型。

```typescript
type EventOfType<K extends InvoiceEvent["type"]> = Extract<InvoiceEvent, { type: K }>;
type AnyHandler = (event: InvoiceEvent) => Promise<void>;

export class DomainEventDispatcher {
  private readonly handlers = new Map<InvoiceEvent["type"], AnyHandler[]>();

  on<K extends InvoiceEvent["type"]>(type: K, handler: (event: EventOfType<K>) => Promise<void>): void {
    const list = this.handlers.get(type) ?? [];
    list.push((event) => handler(event as EventOfType<K>));
    this.handlers.set(type, list);
  }

  async dispatch(events: readonly InvoiceEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
    }
  }
}
```

应用服务保存发票，在同一个事务中把一条翻译后的集成消息写入发件箱，然后把领域事件分发给本地处理器。只有 `InvoicePaid` 被发布到上下文之外；`PaymentRecorded` 保留在内部。

```typescript
export interface IntegrationMessage {
  id: string;
  type: string;
  schemaVersion: number;
  occurredAt: string;
  payload: Record<string, unknown>;
}

interface InvoiceRepository { get(id: string): Promise<Invoice>; save(invoice: Invoice): Promise<void> }
interface Outbox { append(messages: readonly IntegrationMessage[]): Promise<void> }
interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }

// The published contract is separate from the internal event shape.
function toIntegrationMessage(event: InvoicePaid): IntegrationMessage {
  return {
    id: event.eventId,
    type: "billing.invoice-paid",
    schemaVersion: 1,
    occurredAt: event.occurredAt.toISOString(),
    payload: { invoiceId: event.invoiceId, customerId: event.customerId, amountCents: event.totalCents },
  };
}

export class PaymentsService {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly dispatcher: DomainEventDispatcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async recordPayment(invoiceId: string, amountCents: number): Promise<void> {
    const events = await this.tx.inTransaction(async () => {
      const invoice = await this.invoices.get(invoiceId);
      invoice.recordPayment(amountCents, this.now());
      const raised = invoice.pullEvents();
      await this.invoices.save(invoice);
      const outgoing = raised.filter((e): e is InvoicePaid => e.type === "InvoicePaid").map(toIntegrationMessage);
      await this.outbox.append(outgoing);
      return raised;
    });
    await this.dispatcher.dispatch(events);
  }
}

// ---- Wiring: reactions are added without touching Invoice ----
interface ReminderSchedule { cancelFor(invoiceId: string): Promise<void> }
declare const reminders: ReminderSchedule;
declare const invoices: InvoiceRepository;
declare const outbox: Outbox;
declare const tx: TransactionRunner;

const dispatcher = new DomainEventDispatcher();
dispatcher.on("InvoicePaid", async (event) => {
  await reminders.cancelFor(event.invoiceId); // idempotent: canceling twice is fine
});
dispatcher.on("PaymentRecorded", async (event) => {
  console.info(`payment of ${event.amountCents} cents on ${event.invoiceId}`);
});

const payments = new PaymentsService(invoices, outbox, tx, dispatcher);
await payments.recordPayment("inv-2026-0042", 12_500);
```

有两个设计选择是可见的。第一，本地处理器在提交之后运行，所以付款永远不会因为一个提醒服务出了点小毛病而被回滚；如果进程在提交和分发之间崩溃，提醒会被延迟取消，或者由一次定期清扫来取消，而这个业务接受这一点。第二，任何另一个上下文所依赖的东西都要经过发件箱，所以即使进程死掉了，它也不会丢失。

## 何时使用

- 领域专家用发生的事情来描述业务，而那些时刻会触发进一步的工作。
- 对一个聚合的修改应当导致其他聚合的修改，并且它们之间的最终一致性是可以接受的。
- 其他限界上下文或服务需要在来源不直接调用它们的情况下得知变更。
- 你想要一份用业务术语表述的、关于发生了什么以及何时发生的、便于审计的记录。
- 对现有事件的新反应经常被添加，而你希望在不编辑引发事件的代码的情况下添加它们。

## 何时不使用

- 对于简单的应用程序，在那里一次直接的方法调用很清晰，而没有其他人关心这次变更。一个恰好只有一个必须同步运行的处理器的事件，就是一次间接的函数调用。
- 当反应必须与变更是原子的，并且存在于同一个聚合之中时。改为把它放在聚合方法之中。
- 作为一个伪装起来的命令。被表述为“WelcomeEmailRequested”的“SendWelcomeEmail”仍然是一个命令；把它建模为一个命令。
- 当你的团队还无法运维跨进程可靠投递的基础设施（发件箱中继、代理、幂等的消费者）时。从进程内事件开始。
- 对于没有业务含义的高频技术变更（缓存已刷新、行已更新）。那些是基础设施通知，而不是领域事件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让业务时刻在代码和对话中都变得显式 | 控制流变得更难跟踪和调试 |
| 把一次变更的来源与对它的反应解耦 | 一旦事件离开了进程，就必须处理顺序、重复和丢失 |
| 让聚合保持小巧，让事务保持短小 | 最终一致性会让期望立即生效的用户和开发者感到困惑 |
| 无需直接调用就能实现限界上下文之间的集成 | 事件模式会变成难以修改的契约 |
| 支持审计跟踪、分析以及之后的[事件溯源](../事件溯源/) | 很容易产生过多没有人使用的事件 |

核心矛盾在于解耦与可追踪性之间。你添加的每一个事件都会放松原因与结果之间的联系，这正是让系统易于扩展的原因，也正是让人在凌晨三点难以回答“为什么会发生这件事？”的原因。保持这种平衡的方式是：把事件限制在专家认得出的事实上，把处理器的注册保留在一个可见的地方，并把一个关联标识符从触发请求开始传播到每一个事件和处理器，使追踪保持连贯。

## 实现要点

- **领域事件与集成事件。** 领域事件位于一个[限界上下文](../限界上下文/)的内部，并可以随着模型而变化。集成事件，作为一个[事件消息](../事件消息/)在一个代理上发送，是一个公共的契约。在它们之间进行显式的翻译，就像示例所做的那样，而不是发布你的内部类。
- **领域事件与事件溯源。** 使用[事件溯源](../事件溯源/)时，事件是记录系统，而聚合的状态是从它们派生出来的。你可以在没有事件溯源的情况下使用领域事件；大多数系统都是这样做的。
- **瘦事件还是胖事件。** 一个瘦事件携带标识符，并让消费者回调以获取细节。一个胖事件携带消费者所需要的状态，这就是[事件携带状态转移](../事件携带状态转移/)。胖事件减少了运行时的耦合，增加了对模式的耦合。
- **何时进行分发。** 在提交之前分发让处理器可以加入同一个事务，这很简单，但会耦合聚合并延长锁的时间。在提交之后分发对来源来说更安全，但在崩溃时可能会丢失反应。[事务发件箱](../事务发件箱/)为任何重要的东西弥补了这个缺口。
- **幂等的处理器。** 跨进程的投递是至少一次的。使用事件标识符让消费者成为一个[幂等接收者](../幂等接收者/)。
- **用来自领域的过去时为事件命名。** `InvoicePaid` 是一个事实。`InvoiceUpdated` 什么也没说；`InvoiceStatusChangedToPaid` 泄漏了实现。
- **静态分发是一个陷阱。** Udi Dahan 早期的“Domain Events”文章从实体内部使用一个静态的 `DomainEvents.Raise` 调用。后来的共识，也反映在 Microsoft 的指南中，是在聚合上收集事件，并从应用层分发它们，这更易于测试和推理。
- **从第一天起就进行版本控制。** 在每一条集成消息上放置一个模式版本，并遵循添加性的、向后兼容的变更。

## 已知应用

- Spring Data 通过 `@DomainEvents` 注解和 `AbstractAggregateRoot` 基类支持领域事件，在一个聚合通过仓储被保存时发布事件。
- Microsoft 的 eShopOnContainers 参考应用程序在聚合上引发领域事件，并在保存之前通过 MediatR 分发它们，如 .NET 微服务架构指南中所记录的那样。
- 用于 Java 的 Axon Framework 围绕着由聚合应用、由事件处理器处理的事件构建它的编程模型。

## 相关模式

- [聚合](../聚合/)：当它的状态以一种有意义的方式变化时引发领域事件。
- [应用服务](../应用服务/)：在用例之后收集事件，并分发或存储它们。
- [事务发件箱](../事务发件箱/)：让向其他服务发布事件变得可靠。
- [事件溯源](../事件溯源/)：把事件流存储为事实来源，而不是作为一种副作用。
- [事件消息](../事件消息/)：用于在上下文之间携带集成事件的消息模式。
- [事件携带状态转移](../事件携带状态转移/)：一种携带足够的数据、使消费者可以避免回调的事件风格。
- [限界上下文](../限界上下文/)：把内部的领域事件与发布的集成事件分隔开来的边界。
- [幂等接收者](../幂等接收者/)：消费者如何应对重复的投递。
- [观察者模式](../观察者模式/)：分发器所类似的那种进程内的面向对象模式。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Dog Ear Publishing，2015 年。把领域事件添加到了原书的模式之中。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 8 章“Domain Events”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler，“Domain Event”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/DomainEvent.html>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft，“Domain events: Design and implementation”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation>
- Chris Richardson，“Pattern: Domain event”，microservices.io。<https://microservices.io/patterns/data/domain-event.html>
- Udi Dahan，“Domain Events - Salvation”，udidahan.com，2009 年。<https://udidahan.com/2009/06/14/domain-events-salvation/>
- Mathias Verraes，“Domain Events”，verraes.net，2014 年。<https://verraes.net/2014/11/domain-events/>
- Harry Percival 和 Bob Gregory，*Architecture Patterns with Python*，O'Reilly，2020 年，第 8 章“Events and the Message Bus”。<https://www.cosmicpython.com/book/chapter_08_events_and_message_bus.html>
- Spring Data Commons 参考文档，“Publishing Events from Aggregate Roots”。<https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html>
