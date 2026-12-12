---
title: 调度器-代理-监督器
slug: 调度器-代理-监督器
category: cloud
kind: pattern
summary: 用一个驱动各个步骤的调度器、调用每一个远程服务的代理，以及一个检测卡住的或失败的步骤并恢复它们的监督器，来协调一个多步骤的分布式操作。
aliases: []
tags:
  - workflow
  - orchestration
  - resilience
  - distributed-systems
related:
  - saga-模式
  - 补偿事务
  - 流程管理器
  - 编排
  - 领导者选举
  - 重试
  - 监督树
  - 租约
---
# 调度器-代理-监督器

## 概要

调度器-代理-监督器把运行一个长的、多步骤的分布式操作的工作拆分为三个角色。调度器逐一完成各个步骤，并在一个持久的状态存储中记录进度。代理包装对每一个远程服务的调用。监督器独立地运行，扫描状态存储以寻找那些已经失败或停滞的步骤，并决定是重试它们、撤销迄今为止完成的工作，还是升级给一个人处理。

## 意图

让一个跨越好几个远程服务和资源的工作流能够从暂时性的失败、崩溃的工作者和挂起的调用中自动恢复，并通过要么完成、要么干净地撤销它的工作，一致地结束。

## 问题

一家旅游公司销售组合了一个航班、一个酒店房间和一辆租车的套餐。预订一个套餐意味着要调用三个合作伙伴 API，每一个都有它自己的延迟、错误模式和维护窗口，然后再对客户的卡进行扣款。

第一个版本在一个 HTTP 请求处理器之内运行整个预订。大多数时候它是有效的。然后问题来了。酒店 API 有时需要 90 秒，而负载均衡器在 60 秒时切断了请求，留下一个已经被预订的航班，而没有人知道这件事。一次部署在几百个预订的中途重启了预订服务；这些客户最终得到了一个航班和一家酒店，但没有车，也没有任何关于到达了哪一个步骤的记录。一个合作伙伴返回了一个服务器错误，代码抛出了异常，而那个已经被预留的航班一直保持着预留状态，直到几天后一位支持人员手工取消了它。

每一次失败都有着同样的根源：进度只存在于一个进程的内存中，所以当那个进程死掉或者放弃时，没有人知道发生了什么，也没有人负责完成或撤销这项工作。

## 背景与制约因素

- **远程步骤会独立地失败。** 任何一个合作伙伴在任何时候都可能变慢、宕机或者返回一个错误。
- **进程会死掉。** 部署、崩溃和扩缩容事件会在一个任务的中途杀死工作者。
- **有些失败是暂时的，有些则不是。** 一次超时值得一次重试；“房间已不再可用”则不然。
- **部分完成的代价很高。** 一个没有酒店的已预订航班会让业务赔钱，并让客户感到困惑。
- **没有分布式事务。** 合作伙伴 API 无法参与一次[两阶段提交](https://en.wikipedia.org/wiki/Two-phase_commit_protocol)；每一个步骤都各自提交。
- **恢复逻辑绝不能重复工作。** 如果一个步骤的结果丢失了，重试它绝不能预订第二个航班。

## 解决方案

把“做工作”与“注意到工作出了问题”分离开来，并把所有的进度都保存在一个两者都能看到的持久状态存储中。

- **调度器。** 接收一个请求，为它创建一条状态记录，并按顺序运行它的步骤。在每一个步骤之前，它写入步骤的状态（例如“processing”）以及一个截止时间，常被称为完成期限（complete-by time）。在每一个步骤之后，它记录结果。如果调度器崩溃了，它的状态记录会保存下来。
- **代理。** 封装对一个远程服务或资源的调用：协议、认证、一个[超时](../超时/)，以及一个幂等键，使一次重复的调用不会产生额外的效果。通常每一个外部依赖有一个代理。代理直接地或者通过消息把成功或失败报告回调度器。
- **监督器。** 按照一个定时器运行，与调度器分离。它寻找那些当前步骤已经失败或者截止时间已经过去的状态记录。对于每一条记录，它决定要做什么：重新运行这个步骤（通过把它交还给调度器），或者放弃并开始通过一个[补偿事务](../补偿事务/)撤销已完成的步骤，或者在重试次数用尽时把任务标记为需要人工关注。
- **状态存储。** 每个任务一条持久的记录：当前的步骤、每一个步骤的状态、截止时间、尝试次数，以及撤销它所需要的任何数据。

截止时间把一次悄无声息的挂起变成了监督器可以看到的东西，而尝试次数阻止了监督器永远地重试下去。因为调度器和监督器都可能会触碰同一条记录，所以更新会使用[乐观并发控制](https://en.wikipedia.org/wiki/Optimistic_concurrency_control)或者记录上的一个[租约](../租约/)，使一次只有一个参与者在处理一个任务。如果你为了可用性而运行好几个监督器实例，就使用[领导者选举](../领导者选举/)或者对记录进行分区，使两个监督器永远不会恢复同一个任务。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Scheduler
    participant DB as State store
    participant A as Agent (hotel)
    participant H as Hotel API
    participant SV as Supervisor
    C->>S: Book package
    S->>DB: step=hotel, status=processing, completeBy=now+2m
    S->>A: Reserve room (idempotency key)
    A->>H: POST /reservations
    Note over S,A: Scheduler process crashes
    loop every 30 s
        SV->>DB: find processing steps past completeBy
    end
    SV->>DB: attempts+1, status=pending
    SV->>S: resume booking
    S->>A: Reserve room (same key)
    A->>H: POST /reservations (deduplicated)
    S->>DB: step=hotel, status=succeeded
```

调度器在调用代理之前把一个步骤标记为 processing，并带有一个截止时间。如果调度器死掉了，记录会在超过截止时间之后仍然停留在“processing”。监督器的下一次扫描会找到它，增加尝试次数，并把任务交还给一个调度器实例。因为代理发送的是同一个幂等键，所以合作伙伴会认出这次重复的预留，并返回原来的结果，而不是预订第二个房间。如果达到了尝试次数的限制，监督器会转而把任务切换到补偿模式，而调度器会以相反的顺序撤销已完成的步骤。

## 示例

这个 TypeScript 草图让各个角色保持分离。状态存储和代理都是接口；在一个真实的系统中，存储会是一张数据库表，而代理会包装 HTTP 客户端。

```typescript
type StepName = "flight" | "hotel" | "car" | "payment";
type StepStatus = "pending" | "processing" | "succeeded" | "failed" | "compensation-failed" | "compensated";
type TaskMode = "forward" | "compensating" | "completed" | "aborted" | "needs-attention";

interface StepState { status: StepStatus; attempts: number; completeBy?: number; result?: string; error?: string }

interface BookingTask {
  id: string;
  mode: TaskMode;
  steps: Record<StepName, StepState>;
  version: number;
}

interface TaskStore {
  get(id: string): Promise<BookingTask>;
  save(task: BookingTask): Promise<boolean>; // false if version changed underneath us
  findStalled(now: number): Promise<BookingTask[]>; // processing past completeBy, failed, or compensation-failed
}

interface Agent {
  execute(taskId: string, idempotencyKey: string): Promise<string>; // returns a confirmation reference
  compensate(taskId: string, reference: string): Promise<void>;
}

class PermanentFailure extends Error {}

const ORDER: StepName[] = ["flight", "hotel", "car", "payment"];

export class Scheduler {
  constructor(
    private readonly store: TaskStore,
    private readonly agents: Record<StepName, Agent>,
    private readonly stepTimeoutMs = 120_000,
    private readonly now: () => number = Date.now,
  ) {}

  async run(taskId: string): Promise<void> {
    let task = await this.store.get(taskId);
    if (task.mode === "compensating") return this.compensate(task);

    for (const step of ORDER) {
      if (task.steps[step].status === "succeeded") continue;

      task.steps[step] = { ...task.steps[step], status: "processing", completeBy: this.now() + this.stepTimeoutMs };
      if (!(await this.commit(task))) return; // someone else owns the task now
      task = await this.store.get(taskId);

      try {
        const ref = await this.agents[step].execute(task.id, `${task.id}:${step}`);
        task.steps[step] = { ...task.steps[step], status: "succeeded", result: ref };
      } catch (error) {
        task.steps[step] = { ...task.steps[step], status: "failed", error: String(error) };
        if (error instanceof PermanentFailure) task.mode = "compensating";
        await this.commit(task);
        if (task.mode === "compensating") return this.compensate(await this.store.get(taskId));
        return; // transient: leave it for the supervisor
      }
      if (!(await this.commit(task))) return;
      task = await this.store.get(taskId);
    }
    task.mode = "completed";
    await this.commit(task);
  }

  private async compensate(task: BookingTask): Promise<void> {
    for (const step of [...ORDER].reverse()) {
      const state = task.steps[step];
      if (!["succeeded", "compensation-failed"].includes(state.status) || !state.result) continue;
      try {
        await this.agents[step].compensate(task.id, state.result); // must be idempotent too
      } catch (error) {
        task.steps[step] = { ...state, status: "compensation-failed", error: String(error) };
        await this.commit(task);
        return; // still compensating: the supervisor will resume it
      }
      task.steps[step] = { ...state, status: "compensated" };
      await this.commit(task);
      task = await this.store.get(task.id);
    }
    task.mode = "aborted";
    await this.commit(task);
  }

  private async commit(task: BookingTask): Promise<boolean> {
    const saved = await this.store.save({ ...task, version: task.version + 1 });
    return saved;
  }
}
```

监督器从不调用合作伙伴。它只读取状态、做出决定，然后把工作交还：

```typescript
export class Supervisor {
  constructor(
    private readonly store: TaskStore,
    private readonly resume: (taskId: string) => Promise<void>, // for example, enqueue a "resume" message
    private readonly maxAttempts = 3,
    private readonly now: () => number = Date.now,
  ) {}

  async sweep(): Promise<void> {
    for (const task of await this.store.findStalled(this.now())) {
      if (task.mode !== "forward" && task.mode !== "compensating") continue; // finished or escalated
      const step = ORDER.find((s) => ["processing", "failed", "compensation-failed"].includes(task.steps[s].status));
      if (!step) continue;
      const state = task.steps[step];
      const attempts = state.attempts + 1;

      if (task.mode === "compensating") {
        // Compensation itself stalled: retry it, then ask a human.
        if (attempts > this.maxAttempts) task.mode = "needs-attention";
      } else if (attempts > this.maxAttempts) {
        task.mode = "compensating";
      }
      // A step awaiting compensation keeps its status so the scheduler knows to undo it.
      task.steps[step] = { ...state, status: state.status === "compensation-failed" ? state.status : "pending", attempts };

      const saved = await this.store.save({ ...task, version: task.version + 1 });
      if (saved && task.mode !== "needs-attention") await this.resume(task.id);
      if (saved && task.mode === "needs-attention") console.error(`booking ${task.id} needs manual recovery at step ${step}`);
    }
  }
}

declare const store: TaskStore;
declare const agents: Record<StepName, Agent>;
declare function enqueueResume(taskId: string): Promise<void>;
declare function isLeader(): Promise<boolean>; // see Leader Election

const scheduler = new Scheduler(store, agents);
const supervisor = new Supervisor(store, enqueueResume);

// Scheduler instances consume "start" and "resume" messages.
export const onBookingMessage = (taskId: string) => scheduler.run(taskId);

// Only the elected leader sweeps, every 30 seconds.
setInterval(async () => {
  if (await isLeader()) await supervisor.sweep();
}, 30_000);
```

重要的属性在于，每一条恢复路径都经过状态存储。没有任何东西依赖于原来的进程是活着的，而每一次代理调用都携带一个稳定的幂等键，所以监督器可以根据需要任意多次地恢复任何任务，而不会重复预订。

## 何时使用

- 一个业务操作跨越好几个无法共享一个事务的远程服务或资源。
- 步骤可能会暂时性地失败，而你希望在没有人看守的情况下自动重试。
- 工作者可能会在中途崩溃或被重新部署，而操作必须在那种情况下存活下来。
- 部分完成是不可接受的，所以失败的操作必须通过补偿被撤销。
- 你需要了解每一个长时间运行的操作处于何处，以及它为什么卡住了。

## 何时不使用

- 工作是一次单一的调用，或者是一个数据库事务之内的一个短序列。在它外面包一个[重试](../重试/)就足够了。
- 你可以使用一个持久的工作流引擎。那个领域中的产品会为你实现调度器、状态存储、定时器和恢复；编写你自己的很少是值得的。
- 步骤天然就是对事件的相互独立的反应，没有中央协调者。[编舞](../编舞/)可能更合适。
- 步骤无法被做成幂等的，也无法被补偿。监督器的重试会造成重复，而没有任何东西可以修复它们。
- 延迟预算很紧，并且是同步的。监督器的扫描会给恢复增加几秒或几分钟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 能在工作者崩溃中存活下来，因为进度存在于一个持久的存储中 | 三个角色、一个状态存储以及需要构建、部署和监控的定时器 |
| 把挂起变成了带有显式恢复的可检测的超时 | 恢复会因监督器的扫描间隔而延迟 |
| 把重试和补偿策略与业务步骤分离开来 | 每一次代理调用和补偿都必须是幂等的 |
| 为每一个任务的进度提供了一份清晰的、可以查询的记录 | 监督器本身必须做到高可用，同时又不会重复恢复 |
| 限制重试，并在自动化放弃时升级给人处理 | 测试起来很复杂：每一个步骤、每一种模式下的失败，以及竞争 |

核心矛盾在于自主性与控制之间。让每一个调度器自由地运行能让顺利路径保持简单和快速；添加一个可以在任何时候介入的监督器能给你可靠的恢复，但引入了第二个触碰同一份状态的参与者，以及随之而来的竞争和协调。让监督器的工作保持狭窄：它应当只进行检测、决定和交还，而永远不自己执行业务步骤。在每一次状态变更上使用带版本的写入或租约，并让扫描间隔和步骤截止时间反映每一个合作伙伴正常所需的时间。

## 实现要点

- **在调用之前写入。** 在调用一个代理之前记录带有一个截止时间的“processing”。在调用之后才写入会留下一个窗口，在其中一次崩溃会让这次尝试的所有痕迹都丢失。
- **为每一个步骤挑选截止时间。** 一次支付授权和一次酒店预留有着截然不同的正常时长。一个全局的超时要么会拖延恢复，要么会过早地触发它。
- **使用稳定的幂等键。** 像示例那样从任务 ID 和步骤名称推导出它们，使重试和恢复是安全的。参见[幂等键](../幂等键/)。
- **对失败进行分类。** 暂时性的错误交回给监督器进行重试；永久性的错误（无效的卡、没有空位）直接进入补偿。
- **补偿也可能失败。** 把它们当作带有自己的重试以及最终升级给人处理的步骤来对待。
- **以冗余但单一的方式运行监督器。** 使用领导者选举或一个租约，或者按 ID 在各个监督器之间对任务进行分区。
- **优先使用消息而不是直接调用。** 让监督器发布一条“恢复”消息，而不是调用一个调度器实例，可以让任何一个健康的实例拾取这个任务。
- **用故障注入进行测试。** 在测试中，在每两个步骤之间杀死调度器，并让代理失败和挂起，然后断言每一个任务都以已完成或已中止告终。

## 已知应用

- Microsoft 的 *Cloud Design Patterns* 指南（2014 年）引入了这个模式，并由 Azure 架构中心维护它。
- 诸如 Azure Durable Functions、AWS Step Functions 和 Temporal 之类的持久工作流引擎打包了同样的角色：一份持久的进度记录、用于步骤截止时间的定时器、自动的重试，以及用于补偿的钩子。
- Erlang/OTP 监督器把监督器的思想应用于进程：一个监督器看守着工作者，并按照策略重启它们，正如 Joe Armstrong 关于可靠系统的著作中所描述的那样。

## 相关模式

- [Saga 模式](../saga-模式/)：这个模式常常实现的事务模型；调度器-代理-监督器是运行一个 Saga 并恢复它的一种具体的、编排式的方式。
- [补偿事务](../补偿事务/)：当一个任务必须被撤销时调度器所运行的东西。
- [流程管理器](../流程管理器/)：一个带有中央状态、用于在多个步骤之间路由的消息传递模式；它缺少单独的监督器角色。
- [编排](../编排/)：一个中央协调者的一般风格；这个模式添加了显式的失败检测和恢复。
- [领导者选举](../领导者选举/)：确保只有一个监督器实例恢复一个给定的任务。
- [重试](../重试/)：处理快速的、调用之内的重试；监督器则处理在一个进程已经放弃或死掉之后的缓慢的、带外的重试。
- [监督树](../监督树/)：在一个层级结构中重启崩溃的进程；这个模式监督的是业务任务而不是进程。
- [租约](../租约/)：对一条任务记录的有时间限制的所有权，使一个崩溃的所有者的工作可以被安全地接管。

## 参考文献与延伸阅读

- Microsoft，“Scheduler Agent Supervisor pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。<https://learn.microsoft.com/en-us/previous-versions/msp-n-p/dn568099(v=pandp.10)>
- Microsoft，“Compensating Transaction pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft，“Leader Election pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，载于 *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*，ACM，1987 年。<https://doi.org/10.1145/38713.38742>
- Gregor Hohpe 和 Bobby Woolf，“Process Manager”，载于 *Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Joe Armstrong，*Making Reliable Distributed Systems in the Presence of Software Errors*，博士论文，皇家理工学院（KTH），斯德哥尔摩，2003 年。
- Erlang/OTP 文档，“Supervisor Behaviour”。<https://www.erlang.org/doc/system/sup_princ.html>
