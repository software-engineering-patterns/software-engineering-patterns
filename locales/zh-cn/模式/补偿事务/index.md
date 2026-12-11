---
title: 补偿事务
slug: 补偿事务
category: resilience
kind: pattern
summary: 当一个多步骤的操作无法被原子地回滚时，通过运行在语义上逆转已提交步骤的新操作，来撤销那些步骤的效果。
aliases:
  - 补偿
  - 补偿动作
  - Compensation
  - Compensating Action
tags:
  - distributed-systems
  - transactions
  - consistency
  - microservices
related:
  - saga-模式
  - 两阶段提交
  - 幂等键
  - 重试
  - 事务发件箱
  - 编排
  - 编舞
  - 流程管理器
---
# 补偿事务

## 概要

一个补偿事务会逆转已经被提交的工作的业务效果。当一个多步骤的操作横跨无法共享一个原子事务的服务或数据存储，而之后的一个步骤失败时，你无法回滚之前的步骤。相反，你会运行以业务术语撤销它们的新操作：退还扣款、释放预留、取消发货。系统最终会处于一致的状态，尽管并不像什么都没有发生过那样。

## 别名

补偿（Compensation）、补偿动作（compensating action）、语义撤销（semantic undo）。

## 意图

通过记录每一个已完成的步骤，并为每一个步骤执行一个定义好的逆转动作，在一个部分完成的、最终一致的操作失败之后，把系统恢复到一个一致的状态。

## 问题

一家在线商店分三个步骤下单，每一个步骤都由一个有着它自己数据库的不同服务所拥有：在库存中预留库存、通过支付对卡进行扣款，以及通过发货预订一位快递员。每一个步骤在成功之后都会立即在本地提交。

一天下午，支付成功了，库存也被预留了，但发货服务拒绝了预订，因为送货地址位于每一位快递员的服务区域之外。这个订单无法被履行。然而客户的卡已经被扣款 84.00 美元，并且三件库存被一个永远不会发货的订单占用着。

数据库回滚是不可用的。扣款是在一个不同的系统中提交的，在某些情况下是在一个小时之前，并且已经出现在了客户的银行应用中。库存的事务早就关闭了。一次横跨三个服务和一个外部支付提供商的[两阶段提交](https://en.wikipedia.org/wiki/Two-phase_commit_protocol)是不现实的：提供商不支持它，而跨服务持有锁长达几秒或几分钟会严重损害吞吐量。

商店所需要的，是一种针对每一个确实发生了的步骤说明相反的业务动作是什么的方式，以及一种即使进程在清理到一半时崩溃也能可靠地运行那些动作的方式。

## 背景与制约因素

- **没有全局事务。** 服务拥有它们的数据，而外部系统不会加入你的事务。[ACID](https://en.wikipedia.org/wiki/ACID) 保证止步于每一个服务边界。
- **效果会立即可见。** 其他用户和系统可能已经看到了中间状态，或者已经根据它采取了行动：库存计数下降了，扣款通知已经通过电子邮件发送了。
- **撤销并不总是精确的。** 有些动作无法按字面意义被逆转。一封已发送的电子邮件无法被撤回；一次退款是一笔新的交易，而不是删除旧的交易；一次被取消的预订可能会产生一笔费用。
- **补偿也可能失败。** 退款调用可能会超时。运行补偿的进程可能会崩溃。
- **顺序很重要。** 步骤常常依赖于之前的步骤，所以逆转通常以相反的顺序运行。
- **操作需要时间。** 一个长时间运行的业务流程可能会持续几分钟或几天，远远长于任何锁应当被持有的时间。

## 解决方案

对于多步骤操作中的每一个步骤，在前向动作旁边定义一个补偿动作。在每一个步骤完成时持久地记录它。如果之后的一个步骤失败了，就沿着记录往回走，并为已完成的步骤运行补偿，通常是以相反的顺序。

补偿动作是一个语义上的逆操作，而不是一个物理上的逆操作：

| 前向动作 | 补偿动作 |
| --- | --- |
| 预留 3 件 SKU-123 | 释放预留 |
| 扣款 84.00 美元 | 退款 84.00 美元（一笔引用了原扣款的新交易） |
| 预订快递员上门取件 | 取消预订（可能会产生一笔费用） |
| 发送“订单已确认”电子邮件 | 发送“订单已取消”电子邮件 |

参与者有：

- **协调者**：运行前向步骤，记录进度，检测失败，并推动补偿。它可以是一个中央编排器，也可以是对事件作出反应的参与者本身。
- **补偿日志**：一份关于哪些步骤已经完成的持久记录，带有每一个补偿所需要的数据，例如扣款 ID 或预留 ID。
- **步骤处理器**：执行前向动作和补偿动作的服务。
- **补偿**：逆转每一个步骤的业务效果的、幂等的、可重试的操作。

工作在没有跨越步骤的锁的情况下进行，这正是让这种方法能够扩展的原因，也正是让中间状态变得可见的原因。Hector Garcia-Molina 和 Kenneth Salem 在他们 1987 年关于 Saga 的论文中把这个思想形式化了：一个长寿命事务被拆分为一个更短的事务的序列，每一个都与一个补偿事务配对。如今，[Saga 模式](../saga-模式/)是整个序列及其协调的名称；补偿事务是它内部的逆转机制。你可以在没有一个完整的 Saga 框架的情况下使用补偿（例如，在一个其他部分都是本地的操作中撤销一个单一的副作用），而每一个可能在它的第一个步骤之后失败的 Saga 都依赖于补偿。

## 结构

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant L as Compensation log
    participant I as Inventory
    participant P as Payments
    participant S as Shipping
    C->>I: reserve stock
    I-->>C: reservation r-91
    C->>L: record step 1 (r-91)
    C->>P: charge card
    P-->>C: charge ch-55
    C->>L: record step 2 (ch-55)
    C->>S: book courier
    S-->>C: rejected
    C->>L: mark compensating
    C->>P: refund ch-55
    C->>L: step 2 compensated
    C->>I: release r-91
    C->>L: step 1 compensated, order failed
```

协调者在每一个前向步骤之后以及每一个补偿之后写入日志，所以在任何时刻的一次崩溃都会留下足够的信息以便恢复。在失败时，它会以相反的顺序对已完成的步骤进行补偿。如果一个补偿失败了，它会重试；如果它持续失败，这个操作会被暂停下来交给人处理，而不是被放弃。

## 示例

下面的编排器按顺序运行步骤，在每一个步骤之后持久化进度，在失败时以相反的顺序进行补偿，用退避重试补偿，并且可以在一次崩溃之后从日志中恢复。每一个补偿都会收到它的前向步骤的输出，例如扣款 ID。

```typescript
export interface Step<Ctx, Out> {
  name: string;
  execute: (ctx: Ctx) => Promise<Out>;
  compensate: (ctx: Ctx, output: Out) => Promise<void>;
}

type StepRecord = { name: string; output: unknown; compensated: boolean };

export interface OperationLog {
  id: string;
  status: "running" | "compensating" | "completed" | "compensated" | "needs-attention";
  steps: StepRecord[];
  failure?: string;
}

export interface LogStore {
  save(log: OperationLog): Promise<void>;
  load(id: string): Promise<OperationLog | undefined>;
}

export class CompensationFailedError extends Error {
  constructor(public readonly operationId: string, public readonly step: string, cause: unknown) {
    super(`Compensation of "${step}" failed for ${operationId}`, { cause });
    this.name = "CompensationFailedError";
  }
}

export class CompensatingOrchestrator<Ctx> {
  constructor(
    private readonly steps: ReadonlyArray<Step<Ctx, any>>,
    private readonly store: LogStore,
    private readonly maxCompensationAttempts = 5,
  ) {}

  async run(id: string, ctx: Ctx): Promise<OperationLog> {
    const log: OperationLog = (await this.store.load(id)) ?? { id, status: "running", steps: [] };
    if (log.status === "compensating") return this.compensate(log, ctx);
    if (log.status !== "running") return log; // already finished; running twice is safe

    for (const step of this.steps.slice(log.steps.length)) {
      try {
        const output = await step.execute(ctx);
        log.steps.push({ name: step.name, output, compensated: false });
        await this.store.save(log);
      } catch (error) {
        log.status = "compensating";
        log.failure = `${step.name}: ${String(error)}`;
        await this.store.save(log);
        return this.compensate(log, ctx);
      }
    }
    log.status = "completed";
    await this.store.save(log);
    return log;
  }

  private async compensate(log: OperationLog, ctx: Ctx): Promise<OperationLog> {
    for (const record of [...log.steps].reverse()) {
      if (record.compensated) continue;
      const step = this.steps.find((s) => s.name === record.name);
      if (!step) throw new Error(`Unknown step ${record.name}`);

      for (let attempt = 1; ; attempt++) {
        try {
          await step.compensate(ctx, record.output);
          record.compensated = true;
          await this.store.save(log);
          break;
        } catch (error) {
          if (attempt >= this.maxCompensationAttempts) {
            log.status = "needs-attention";
            await this.store.save(log);
            throw new CompensationFailedError(log.id, record.name, error);
          }
          await new Promise((r) => setTimeout(r, 2 ** attempt * 200 + Math.random() * 200));
        }
      }
    }
    log.status = "compensated";
    await this.store.save(log);
    return log;
  }
}
```

这里是订单的步骤。每一次调用都传递一个从订单 ID 和步骤派生出来的幂等键，所以一个被重试的前向步骤或补偿永远不会扣款或退款两次。

```typescript
interface PlaceOrder {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
  currency: string;
  address: { postalCode: string; country: string };
}

const placeOrderSteps = [
  {
    name: "reserve-stock",
    execute: (o: PlaceOrder) => inventory.reserve(o.lines, { idempotencyKey: `${o.orderId}:reserve` }),
    compensate: (o: PlaceOrder, r: { reservationId: string }) =>
      inventory.release(r.reservationId, { idempotencyKey: `${o.orderId}:release` }),
  } satisfies Step<PlaceOrder, { reservationId: string }>,
  {
    name: "charge-card",
    execute: (o: PlaceOrder) =>
      payments.charge(o.customerId, o.totalCents, o.currency, { idempotencyKey: `${o.orderId}:charge` }),
    // A refund is a new transaction that references the original charge.
    compensate: (o: PlaceOrder, c: { chargeId: string }) =>
      payments.refund(c.chargeId, { reason: "order_failed", idempotencyKey: `${o.orderId}:refund` }),
  } satisfies Step<PlaceOrder, { chargeId: string }>,
  {
    name: "book-courier",
    execute: (o: PlaceOrder) => shipping.book(o.orderId, o.address, { idempotencyKey: `${o.orderId}:book` }),
    compensate: (o: PlaceOrder, b: { bookingId: string }) =>
      shipping.cancel(b.bookingId, { idempotencyKey: `${o.orderId}:cancel` }),
  } satisfies Step<PlaceOrder, { bookingId: string }>,
];

const orchestrator = new CompensatingOrchestrator<PlaceOrder>(placeOrderSteps, postgresLogStore);

const order: PlaceOrder = {
  orderId: "ord_2024_0611_7731",
  customerId: "cus_4410",
  lines: [{ sku: "SKU-123", quantity: 3 }],
  totalCents: 8_400,
  currency: "USD",
  address: { postalCode: "99723", country: "US" },
};

const result = await orchestrator.run(order.orderId, order);
if (result.status === "compensated") {
  await notifications.send(order.customerId, "order-could-not-ship", { orderId: order.orderId, reason: result.failure });
}

type Opts = { idempotencyKey: string };
declare const inventory: {
  reserve(lines: PlaceOrder["lines"], opts: Opts): Promise<{ reservationId: string }>;
  release(reservationId: string, opts: Opts): Promise<void>;
};
declare const payments: {
  charge(customerId: string, cents: number, currency: string, opts: Opts): Promise<{ chargeId: string }>;
  refund(chargeId: string, opts: Opts & { reason: string }): Promise<void>;
};
declare const shipping: {
  book(orderId: string, address: PlaceOrder["address"], opts: Opts): Promise<{ bookingId: string }>;
  cancel(bookingId: string, opts: Opts): Promise<void>;
};
declare const notifications: { send(customerId: string, template: string, data: object): Promise<void> };
declare const postgresLogStore: LogStore;
```

问题中的流程现在干净地结束了：发货拒绝了预订，编排器退还了扣款并释放了库存，而客户收到了一条清晰的消息，而不是一次无声的扣款。如果进程在退款之后崩溃了，一个用同样的订单 ID 调用 `run` 的恢复作业会发现日志处于 `compensating` 状态，跳过已经被标记为完成的退款，并释放库存。面向客户的通知属于补偿之外的东西，因为“你的订单无法发货”是一个新的业务事件，而不是对一个之前事件的逆转。

## 何时使用

- 一个业务操作横跨好几个无法加入一个单一原子事务的服务、数据库或外部系统。
- 每一个步骤都有一个有意义的业务逆转：释放、退款、取消、冲抵。
- 在所有步骤之间持有锁会太慢，或者因为一个参与者是一个外部 API 而不可能做到。
- 操作可以容忍暂时的不一致，以及在中间状态中可见。
- 为了支持和审计，你需要一份关于发生了什么以及撤销了什么的可靠记录。

## 何时不使用

- 当所有的数据都位于一个支持事务的数据库中时。使用一个本地事务；它更简单，也更强。
- 当一个步骤无法以任何可以接受的方式被逆转时，例如放行一批实物货物或发布信息。重新排列步骤，使不可逆的步骤排在最后，位于每一个可能失败的步骤之后，并把它们当作不可回头的点。
- 当中间状态永远不能被任何人看到时，例如在一个必须始终保持平衡的分类账中。使用一个事务，或者一种避免中间状态的设计。
- 当步骤之间耦合得如此紧密，以至于每一次失败都需要一种不同的、手工打造的恢复时。用一个[流程管理器](../流程管理器/)显式地对流程建模，而不是假装每一个步骤都有一个通用的逆操作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以跨越没有共享事务管理器的服务和外部系统工作 | 只有最终一致性；其他人可以观察到中间状态并根据它采取行动 |
| 没有长时间持有的分布式锁，所以步骤可以独立地扩展 | 每一个步骤都需要一个经过设计和测试的补偿，大致让工作量翻倍 |
| 有业务意义的逆转符合现实世界的规则（退款、取消费用） | 有些动作没有真正的逆操作，或者有着会残留下来的副作用 |
| 持久的日志提供了一条审计线索和崩溃恢复 | 补偿可能会失败，并需要重试、告警和人工干预的路径 |
| 可以对持续几分钟或几天的长时间运行的流程进行建模 | 对同一数据的并发操作可能会与部分应用的工作发生冲突 |

核心矛盾在于自主性与隔离之间。补偿事务让每一个服务可以独立地提交，并在没有全局锁的情况下继续工作，而代价是其他操作可以看到、并依赖于之后会被撤销的工作。一件商品可能会因为一个即将被释放的预留而在几秒钟内被显示为缺货。通过仔细地排列步骤（可逆的和可能失败的步骤在前，不可逆的步骤在后）、使用其他读取者可以识别的待处理或暂定状态，以及让每一个前向步骤和补偿都是幂等的，来减少损害。

## 实现要点

- **让补偿是[幂等的](https://en.wikipedia.org/wiki/Idempotence)。** 在崩溃和重试之后，一个补偿可能会运行不止一次。像示例中那样，为每一个步骤使用一个[幂等键](../幂等键/)。
- **在根据结果采取行动之前进行持久化。** 在开始下一个步骤之前记录每一个已完成的步骤。当一个步骤的本地写入和它的外发消息必须一起提交时，使用一个[事务发件箱](../事务发件箱/)。
- **处理对未知结果的补偿。** 如果一次前向调用超时了，你就不知道它是否发生了。补偿应当能够容忍“没有什么需要撤销的”，例如对一笔并不存在的扣款进行退款。
- **把关键步骤放在最后。** 识别出那个之后操作就必须完成的步骤（例如收取付款或发出货物），并确保它之后的一切都只能被重试，而永远不会被补偿。
- **为人工处理做好规划。** 有些补偿会永久地失败。把它们路由到一个由运维人员审查的队列中，并在日志中留有足够的上下文以便采取行动。
- **考虑语义锁。** 把记录标记为待处理（一个处于 `PENDING` 状态的订单、一个会过期的预留），使其他操作可以区分暂定的工作与最终的工作。
- **选择一种协调风格。** 一个中央协调者（[编排](../编排/)）让补偿的顺序显式而易于理解；事件驱动的参与者（[编舞](../编舞/)）让服务解耦，但把逻辑分散到各处。

## 已知应用

- 支付平台把退款和作废建模为引用了原始扣款的独立操作，这在设计上就是补偿。
- 诸如 Temporal、Camunda 和 AWS Step Functions 之类的工作流引擎在长时间运行的工作流中支持补偿步骤。
- 业务流程模型和标记法（BPMN）标准包含了补偿事件和补偿处理器。
- Microsoft 的 Azure 架构中心为云工作流记录了补偿事务模式，而 Axon Framework 和 Eventuate Tram 在 Java 中提供了 Saga 支持。
- 从不同的提供商那里预订航班、酒店和汽车的旅行预订系统，会在之后的一次预订失败时取消已完成的预订。

## 相关模式

- [Saga 模式](../saga-模式/)：本地事务和补偿的序列，以及围绕它的协调。
- [两阶段提交](../两阶段提交/)：原子的替代方案，只有当所有参与者都支持它并且阻塞是可以接受的时才可行。
- [幂等键](../幂等键/)：让前向步骤和补偿可以安全地被重试。
- [重试](../重试/)：在决定进行补偿之前，对一次瞬时失败的第一反应。
- [事务发件箱](../事务发件箱/)：可靠地一起记录进度和发布步骤事件。
- [编排](../编排/)：一个推动步骤和补偿的中央协调者。
- [编舞](../编舞/)：参与者对事件作出反应，包括触发补偿的失败事件。
- [流程管理器](../流程管理器/)：当恢复逻辑很复杂时，用显式的状态对一个多步骤流程进行建模。

## 参考文献与延伸阅读

- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，*Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*，ACM，1987 年。<https://doi.org/10.1145/38713.38742>
- Jim Gray 和 Andreas Reuter，*Transaction Processing: Concepts and Techniques*，Morgan Kaufmann，1992 年。
- Microsoft，“Compensating Transaction pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft，“Saga design pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 4 章“Managing transactions with sagas”。<https://www.manning.com/books/microservices-patterns>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。
- Wikipedia，“Compensating transaction”。<https://en.wikipedia.org/wiki/Compensating_transaction>
