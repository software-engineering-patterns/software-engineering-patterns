---
title: 编排
slug: 编排
category: cloud
kind: pattern
summary: 让一个协调者负责一个多步骤的流程，由它告诉每一个服务要做什么，跟踪进度，并决定接下来发生什么，包括补偿。
aliases:
  - 服务编排
  - 工作流编排
  - 基于编排的 Saga
  - Service Orchestration
  - Workflow Orchestration
  - Orchestration-based Saga
tags:
  - microservices
  - workflow
  - distributed-systems
  - messaging
related:
  - 编舞
  - saga-模式
  - 流程管理器
  - 调度器-代理-监督器
  - 补偿事务
  - 路由单
  - 关联标识符
  - 幂等接收者
---
# 编排

## 概要

在编排中，一个专门的协调者拥有一个多步骤业务流程的定义。它一次一个步骤地向参与的服务发送命令，记录每一个结果，并决定接下来要做什么，包括当一个之后的步骤失败时如何撤销之前的步骤。参与者完成它们的工作并回报；它们不需要知道存在着一个更大的流程。

## 别名

服务编排（Service orchestration）、工作流编排（workflow orchestration）。应用于分布式事务时，它是一个基于编排的 Saga（orchestration-based saga）。协调者有各种不同的称呼：编排器（orchestrator）、工作流（workflow）或[流程管理器](../流程管理器/)。

## 意图

让一个长时间运行的、跨服务的流程在一个地方变得显式、可读和可控，使它的顺序、分支、超时、重试和补偿可以在不编辑每一个参与者的情况下被理解、监控和改变。

## 问题

一家保险公司通过许多步骤来处理一个理赔。一个理赔到达；系统检查保单，运行一次欺诈评分，然后根据金额，要么自动支付，要么等待一位理赔员的批准，而那可能需要三天。如果理赔员拒绝了这个理赔，就会寄出一封信。如果支付因为银行账户已被关闭而失败，就会要求客户提供新的信息，并重试支付。监管机构要求公司能够为任何一个理赔说明运行了哪些步骤、在什么时候运行、结果如何。

团队最初是通过让每一个服务对前一个服务的事件作出反应来构建它的。它对顺利路径是有效的。然后分支出现了。欺诈服务必须了解审批阈值，才能决定要发出哪个事件；支付服务必须同时监听“自动批准”和“理赔员批准”；没有人能说出那个三天的超时存在于何处。当一位审计员要求查看理赔 88213 的历史时，一位工程师花了一个下午来把来自六个服务的日志连接起来。

这个流程是真实而重要的，但它在代码中却不以一个单一的东西的形式存在于任何地方。

## 背景与制约因素

- **流程的复杂性。** 分支、循环、超时、等待人工以及补偿，很难被表达为分散的事件处理器。
- **可见性和审计。** 业务希望每一个流程实例都有一个状态，以及每一个步骤的历史。
- **变化的频率。** 步骤的顺序和规则比执行这些步骤的服务变化得更频繁。
- **参与者的简单性。** 执行一个步骤的服务不应当必须理解整个流程。
- **与协调者的耦合。** 一个了解所有人的中央组件是一个耦合点，也是一个潜在的瓶颈。
- **持久性。** 运行好几个小时或好几天的流程必须能在协调者本身的重启和部署中存活下来。

## 解决方案

引入一个编排器，由它拥有流程定义以及每一个正在运行的实例的状态。对于每一个实例，编排器向一个参与者发送一个命令（“对这个理赔进行欺诈评分”），等待应答，存储结果，评估下一个步骤，然后发送下一个命令。当一个步骤以一种无法重试的方式失败时，编排器会以相反的顺序，为那些已经成功的步骤运行补偿动作。

参与者有：

- **编排器**：持有流程定义并驱动每一个实例。它在每一个步骤之后持久化实例状态，使它可以在一次崩溃之后继续。
- **参与者**：暴露命令（通过 API 或命令通道）并报告结果的服务。它们不知道接下来是哪个步骤。
- **流程实例状态**：当前的步骤、收集到的数据、历史和截止时间，以一个[关联标识符](../关联标识符/)为键。
- **补偿**：对于每一个改变了某些东西的步骤，一个在语义上撤销它的动作（参见[补偿事务](../补偿事务/)）。
- **定时器**：持久的截止时间，当一个应答或一个人工决定没有及时到达时唤醒编排器。

与[编舞](../编舞/)相比，决定性的属性在于流程被写在一个地方。参与者对命令作出反应，而不是对彼此的事件作出反应。这让编排器成为了阅读、测试和改变流程的地方，同时也成为了一个所有人都依赖的组件。

编排也是容器平台的一个术语（Kubernetes “编排”容器）。那是基础设施调度，是一个不同的话题。本条目是关于协调业务流程的。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Claim orchestrator
    participant P as Policy service
    participant F as Fraud service
    participant A as Adjuster inbox
    participant Pay as Payment service
    C->>O: Submit claim
    O->>P: VerifyCoverage
    P-->>O: Covered
    O->>F: ScoreClaim
    F-->>O: Score 0.12
    alt amount above threshold
        O->>A: RequestApproval (timeout 3 days)
        A-->>O: Approved
    end
    O->>Pay: PayOut
    Pay-->>O: Paid
    O-->>C: Claim settled
```

每一个箭头都从编排器开始或者在编排器结束。参与者之间从不对话。分支（审批步骤）和截止时间存在于编排器中，它在选择下一个命令之前记录每一个应答。如果支付永久地失败了，编排器会为之前那些改变了状态的步骤运行补偿，例如释放一笔针对保单持有的准备金。

## 示例

下面的编排器运行一个订单履约 Saga。它在每一个步骤之后持久化状态，重试暂时性的失败，并在永久性的失败时以相反的顺序进行补偿。参与者是普通的异步客户端；在生产环境中，它们可能是 HTTP 调用或者请求-应答消息。

```typescript
class PermanentStepError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentStepError";
  }
}

interface OrderContext {
  orderId: string;
  customerId: string;
  sku: string;
  quantity: number;
  amountCents: number;
  reservationId?: string;
  paymentId?: string;
  shipmentId?: string;
}

interface Step {
  name: string;
  run(ctx: OrderContext): Promise<Partial<OrderContext>>;
  compensate?(ctx: OrderContext): Promise<void>;
}

type InstanceStatus = "running" | "completed" | "compensating" | "failed";

interface InstanceState {
  ctx: OrderContext;
  status: InstanceStatus;
  completedSteps: string[];
  history: { at: string; step: string; outcome: string }[];
}

interface StateStore {
  load(orderId: string): Promise<InstanceState | undefined>;
  save(state: InstanceState): Promise<void>;
}

class OrderFulfillmentOrchestrator {
  constructor(
    private readonly steps: Step[],
    private readonly store: StateStore,
    private readonly maxAttempts = 3,
  ) {}

  // Start or resume. Safe to call again after a crash: completed steps are skipped.
  async run(initial: OrderContext): Promise<InstanceState> {
    const state: InstanceState = (await this.store.load(initial.orderId)) ?? {
      ctx: initial,
      status: "running",
      completedSteps: [],
      history: [],
    };
    if (state.status === "completed" || state.status === "failed") return state;

    for (const step of this.steps) {
      if (state.completedSteps.includes(step.name)) continue;
      try {
        const output = await this.withRetries(() => step.run(state.ctx));
        state.ctx = { ...state.ctx, ...output };
        state.completedSteps.push(step.name);
        this.record(state, step.name, "succeeded");
        await this.store.save(state);
      } catch (error) {
        this.record(state, step.name, `failed: ${(error as Error).message}`);
        await this.compensate(state);
        return state;
      }
    }
    state.status = "completed";
    await this.store.save(state);
    return state;
  }

  private async compensate(state: InstanceState): Promise<void> {
    state.status = "compensating";
    await this.store.save(state);
    for (const name of [...state.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      await this.withRetries(() => step.compensate!(state.ctx)); // compensations must eventually succeed
      state.completedSteps = state.completedSteps.filter((s) => s !== name);
      this.record(state, name, "compensated");
      await this.store.save(state);
    }
    state.status = "failed";
    await this.store.save(state);
  }

  private async withRetries<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        if (error instanceof PermanentStepError || attempt >= this.maxAttempts) throw error;
        await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
    }
  }

  private record(state: InstanceState, step: string, outcome: string): void {
    state.history.push({ at: new Date().toISOString(), step, outcome });
  }
}
```

流程定义现在是一个你可以从上到下阅读的列表。每一个参与者客户端都对其他参与者一无所知。

```typescript
interface InventoryClient {
  reserve(orderId: string, sku: string, qty: number): Promise<string>;
  release(reservationId: string): Promise<void>;
}
interface PaymentClient {
  capture(orderId: string, customerId: string, cents: number): Promise<string>;
  refund(paymentId: string): Promise<void>;
}
interface ShippingClient {
  book(orderId: string, sku: string, qty: number): Promise<string>;
}

function fulfillmentSteps(inventory: InventoryClient, payments: PaymentClient, shipping: ShippingClient): Step[] {
  return [
    {
      name: "reserve-stock",
      run: async (ctx) => ({ reservationId: await inventory.reserve(ctx.orderId, ctx.sku, ctx.quantity) }),
      compensate: async (ctx) => inventory.release(ctx.reservationId!),
    },
    {
      name: "capture-payment",
      run: async (ctx) => ({ paymentId: await payments.capture(ctx.orderId, ctx.customerId, ctx.amountCents) }),
      compensate: async (ctx) => payments.refund(ctx.paymentId!),
    },
    {
      name: "book-shipment",
      run: async (ctx) => ({ shipmentId: await shipping.book(ctx.orderId, ctx.sku, ctx.quantity) }),
    },
  ];
}

class InMemoryStateStore implements StateStore {
  private readonly data = new Map<string, string>();
  async load(orderId: string) {
    const raw = this.data.get(orderId);
    return raw ? (JSON.parse(raw) as InstanceState) : undefined;
  }
  async save(state: InstanceState) {
    this.data.set(state.ctx.orderId, JSON.stringify(state));
  }
}

const orchestrator = new OrderFulfillmentOrchestrator(
  fulfillmentSteps(
    { reserve: async (id) => `res-${id}`, release: async (r) => console.log("released", r) },
    { capture: async (id) => `pay-${id}`, refund: async (p) => console.log("refunded", p) },
    { book: async () => { throw new PermanentStepError("no courier serves this postcode"); } },
  ),
  new InMemoryStateStore(),
);

const result = await orchestrator.run({ orderId: "ord-4711", customerId: "cust-9", sku: "KB-101", quantity: 1, amountCents: 12_900 });
console.log(result.status); // "failed", after "refunded pay-ord-4711" and "released res-ord-4711"
console.table(result.history);
```

有两个细节很重要。每一次参与者调用都使用订单 ID 作为它的天然键，所以一个在崩溃之后被重试的步骤不会进行两次预留或两次扣款；参与者必须是[幂等接收者](../幂等接收者/)。而历史数组正是问题陈述中的理赔团队所缺少的那条审计轨迹。一个生产级的工作流引擎会在同样的思想之上添加持久的定时器、带版本的流程定义以及一个用户界面。

## 何时使用

- 流程有许多步骤、条件分支、循环，或者必须再次汇合的并行拆分。
- 步骤要等待人或外部方好几个小时或好几天，所以你需要持久的定时器和升级机制。
- 业务、审计员或支持人员需要每一个流程实例的当前状态和完整历史。
- 步骤的顺序或业务规则比参与的服务变化得更频繁。
- 一个团队拥有端到端的流程，并希望在一个地方改变它。
- 补偿逻辑错综复杂，并且必须以一个精确的顺序运行。

## 何时不使用

- 流程只有两三个很少变化的步骤。一个事件的[编舞](../编舞/)，甚至一次直接调用，都更简单。
- 许多独立的团队想要以他们自己的方式对同样的业务事实作出反应。一个必须了解所有团队的编排器会变成一个共享的变更瓶颈。
- 你很想把属于某个参与者的业务规则放进编排器中。那会产生一组贫血的服务和一个“上帝”编排器；参见[上帝对象](../上帝对象/)。
- 你无法运维一个高可用的、持久的协调者。一个不稳定的编排器会让它所运行的每一个流程都停下来。
- 你只需要调度容器或批处理作业。那是基础设施编排，而不是这个模式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 流程在一个地方是显式的、可读的和可测试的 | 编排器是一个必须高可用的中央依赖 |
| 每一个实例都有清晰的状态和审计历史 | 参与者的 API 与编排器的命令耦合在一起 |
| 分支、超时、重试和补偿都可以直截了当地表达 | 有编排器吸收了属于其他地方的领域逻辑的风险 |
| 参与者保持简单，并且不知道更大的流程 | 添加一个反应意味着要改变编排器，而不仅仅是订阅 |
| 改变步骤的顺序只是一处变更 | 在定义变更之间为长时间运行的实例进行版本控制是困难的 |
| 更容易对失败处理进行推理 | 又一个需要运行、扩展和保护的组件（或工作流引擎） |

核心矛盾在于可读性与耦合之间。编排让流程成为一个一等的、可见的工件，而这恰恰是复杂的、受监管的工作流所需要的。代价是一个了解每一个参与者、并成为变更枢纽的组件。让编排器保持轻量：它决定*什么*在*何时*发生，而参与者决定*如何*发生。当组织的不同部分想要对同一个结果作出反应时，让编排器在最后发布一个事件，并让那些消费者从那里开始进行编舞。

## 实现要点

- **在行动之前和之后都进行持久化。** 在每一个步骤之后保存实例状态。在重启时，从最后保存的步骤继续。这正是工作流引擎在流程中途的部署中存活下来的方式。
- **要求参与者是幂等的。** 编排器有时会重新发送一个命令，因为它在发送之后、保存之前崩溃了。随每一个命令传递一个稳定的键（订单 ID 加上步骤名称）。
- **把可重试的失败与永久性的失败区分开来。** 超时和 `503` 响应交给带有退避的[重试](../重试/)；业务上的拒绝（“卡被拒绝”）则直接进入补偿。
- **补偿最终必须成功。** 无限期地重试它们并发出告警，或者把它们路由到一个人工队列。一次失败的退款比一次失败的扣款更糟糕。
- **对流程定义进行版本控制。** 在版本 3 下启动的实例通常应当在版本 3 下完成。诸如 Temporal 和 Camunda 之类的引擎为此提供了显式的版本控制机制。
- **不要为长流程自己动手实现。** 这个示例对于几分钟长的流程来说是足够的。对于带有定时器和人工任务的多日流程，使用一个工作流引擎。
- **在可能的地方使用异步命令。** 通过队列发送命令并以消息的形式接收应答，可以让编排器保持响应，并让参与者可以短暂地宕机。

## 已知应用

- Temporal（以及它的前身，Uber 的 Cadence）运行以普通代码编写、带有持久状态和定时器的工作流。
- AWS Step Functions 使用以 Amazon States Language 定义的状态机来编排服务和 Lambda 函数。
- Azure Durable Functions 实现了从一个事件历史重放以重建状态的编排器函数。
- Camunda 执行以 [BPMN](https://en.wikipedia.org/wiki/Business_Process_Model_and_Notation)（业务流程模型和标记法）建模的流程。
- Netflix Conductor，现在作为 Conductor OSS 维护，是为了在 Netflix 编排微服务工作流而构建的。

## 相关模式

- [编舞](../编舞/)：去中心化的替代方案，在其中服务对彼此的事件作出反应，没有协调者。
- [Saga 模式](../saga-模式/)：一个由本地事务和补偿组成的分布式事务；编排是驱动它的一种方式。
- [流程管理器](../流程管理器/)：企业集成模式对一个有状态的中央协调者的表述。
- [调度器-代理-监督器](../调度器-代理-监督器/)：添加一个检测卡住的或失败的步骤并恢复它们的监督器。
- [补偿事务](../补偿事务/)：编排器如何撤销已完成的步骤。
- [路由单](../路由单/)：一个更轻量的选项，在其中行程随着消息一起传递，而不是存在于一个协调者之中。
- [关联标识符](../关联标识符/)：把应答与正确的流程实例联系在一起。
- [中介者模式](../中介者模式/)：对象层面的祖先，把同事之间的交互集中起来。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 4 章“Managing transactions with sagas”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Microsoft，“Saga distributed transactions pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft，“Choreography pattern”，Azure 架构中心，其中把编舞与一个中央编排器进行了对比。<https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft，“Scheduler Agent Supervisor pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly，2021 年，第 6 章“Workflow”。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Process Manager”一节。<https://www.enterpriseintegrationpatterns.com/>
- Bernd Ruecker，*Practical Process Automation*，O'Reilly，2021 年。
- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，载于 1987 年 ACM SIGMOD 国际数据管理会议论文集，1987 年。<https://doi.org/10.1145/38713.38742>
- Temporal 文档。<https://docs.temporal.io/>
- AWS，“What is Step Functions?”，AWS Step Functions 开发人员指南。<https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html>
