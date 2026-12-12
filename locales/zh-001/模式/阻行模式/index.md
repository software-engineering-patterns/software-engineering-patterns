---
title: 阻行模式
slug: 阻行模式
category: concurrency
kind: pattern
summary: 当一个对象被要求做一件在它当前的状态下无法做或者不必做的事情时，它立即返回，而不是等待或者大声地失败。
aliases:
  - 阻行
  - Balking Pattern
tags:
  - concurrency
  - state-dependence
  - idempotence
  - scheduling
related:
  - 保护性暂挂
  - 状态模式
  - 快速失败
  - 请求合并
  - 减载
  - 节流
  - 监视器对象
  - 幂等接收者
---
# 阻行模式

## 概要

对于“当一个对象被要求在错误的状态下行动时，它应当做什么？”这个问题，阻行模式是最简单的回答：什么都不做。对象检查它的状态，如果这个请求此刻没有意义（作业已经在运行，文档已经保存了，服务正在关闭），它就立即返回，通常会带着一个说明这一点的结果。不等待，不排队，也不为一种完全正常的情况抛出异常。

## 别名

阻行模式（Balking pattern）。这个名字来自棒球，在棒球中，一个开始了投球动作然后又停下来的投手被称为投手犯规（balk）。

## 意图

当一个对象当前的状态使一个请求变得不必要或者不可能时，让这个对象廉价而立即地拒绝这个请求，使调用方永远不会在已经在处理中的工作上阻塞、重复它或者破坏它。

## 问题

一家在线商店让它的库存水平与一个仓库管理系统保持同步。一次同步从一个游标处读取仓库的变更流，并把新的库存数量写入商品目录。有三样东西会触发一次同步：一个每五分钟一次的定时器，一个在库存变化时由仓库发送的 webhook，以及管理界面中的一个“立即同步”按钮。

在一个繁忙的下午，仓库在一分钟内发送了四十个 webhook，同时定时器触发了，而一个操作员按了两次按钮。每一次触发都会调用 `sync()`。因为每一次同步都跨越许多 `await` 点（获取游标，获取变更，写入数据库），它们会交错进行。两次同步读取了同一个游标，都应用了同一批变更，而第二个完成的那次同步用一个更旧的游标覆盖了一个更新的游标。下一次运行会重放已经应用过的变更。与此同时，仓库 API 开始返回 `429 Too Many Requests`。

等待并不会有帮助：一个排在一次正在运行的同步后面、只为了再运行一次同样的同步的调用方什么也得不到，因为正在运行的同步无论如何都会拾取这个调用方所关心的一切。额外的调用方所需要的，是一句快速而诚实的“已经在做了”。

## 背景与制约因素

- **有些请求只在某些状态下才有意义。** 保存一个干净的文档、启动一个正在运行的作业，或者关闭一条已关闭的连接，都无事可做。
- **重复的工作是有害的。** 它会耗费金钱、触发速率限制，或者与它自己发生竞争。
- **等待是毫无意义的**，当进行中的工作会满足调用方的需要时，或者当状态可能永远不会变化时（一个已停止的服务）。
- **调用方不应当需要预先知道状态。** 一个定时器或 webhook 应当可以盲目地触发。
- **无声的拒绝可能会隐藏缺陷。** 如果一个*应当*运行的请求一直被阻行，你需要注意到这一点。
- **检查与状态变化必须是原子的。** 两个都看到“空闲”并且都开始了的调用方会让这个模式失效。

## 解决方案

给对象一个显式的状态，并在每一个依赖于状态的方法的顶部加一个守卫：

1. 检查状态。
2. 如果这个请求在那个状态下是不合适的，立即返回，理想情况下带着一个告诉调用方它被阻行了以及原因的结果。
3. 否则，在与检查**同一个原子步骤中**转移到新的状态（例如，从空闲到运行中），然后完成工作。
4. 在完成时，无论成功还是失败，都转移回一个接受请求的状态。

在一个多线程的语言中，第 1 步和第 3 步发生在一个同步块之内，或者作为一次比较并设置操作。在 JavaScript 中，它们必须同步地发生，在第一个 `await` 之前，使没有其他调用方能够在两者之间运行。

参与者有：

- **阻行对象**：拥有状态和受守卫的方法。
- **状态**：常常是一个小的[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)，例如空闲、运行中、已暂停、已停止。
- **守卫**：决定一个请求是继续进行还是被阻行的条件。
- **客户端**：可能在任何时候调用这个方法、并且必须处理一个阻行结果的调用方。

阻行模式是[保护性暂挂](../保护性暂挂/)的兄弟模式。两者都会测试一个前置条件。保护性暂挂会等待，直到条件变为真；阻行模式则立即放弃。当等待毫无用处、或者调用方有更好的事情要做时，选择阻行模式。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running: sync requested (claimed atomically)
    Running --> Running: sync requested, balks with already-running
    Running --> Idle: sync finished or failed
    Idle --> Paused: pause
    Paused --> Paused: sync requested, balks with paused
    Paused --> Idle: resume
```

只有一个转换会做真正的工作：从空闲到运行中。在对象运行中或已暂停期间到达的其他每一个请求，都会走一个自环并立即返回。无论工作内部发生了什么，一个 `finally` 块保证了转换回空闲状态，所以一次失败的同步永远不会让对象卡在运行中的状态。

## 示例

同步器返回一个可辨识联合，所以调用方可以把一次完成的同步与一次阻行区分开来，并记录或显示原因。

```typescript
export interface StockChange { sku: string; onHand: number }
export interface WarehouseApi {
  latestCursor(): Promise<string>;
  changesSince(cursor: string | undefined): Promise<{ items: StockChange[]; cursor: string }>;
}
export interface CatalogRepository {
  applyStockLevels(changes: StockChange[]): Promise<void>;
}

export type SyncOutcome =
  | { status: "completed"; updatedSkus: number; cursor: string }
  | { status: "balked"; reason: "already-running" | "paused" | "up-to-date" };

export class InventorySynchronizer {
  private state: "idle" | "running" | "paused" = "idle";
  private cursor: string | undefined;
  balkCount = 0;

  constructor(
    private readonly warehouse: WarehouseApi,
    private readonly catalog: CatalogRepository,
  ) {}

  async syncNow(): Promise<SyncOutcome> {
    // Check and claim synchronously, before any await, so no other caller can interleave.
    if (this.state === "paused") return this.balk("paused");
    if (this.state === "running") return this.balk("already-running");
    this.state = "running";

    try {
      const head = await this.warehouse.latestCursor();
      if (head === this.cursor) return this.balk("up-to-date");

      const { items, cursor } = await this.warehouse.changesSince(this.cursor);
      await this.catalog.applyStockLevels(items);
      this.cursor = cursor;
      return { status: "completed", updatedSkus: items.length, cursor };
    } finally {
      // Back to idle on success, balk, or error; never overwrite a pause requested meanwhile.
      if (this.state === "running") this.state = "idle";
    }
  }

  pause(): void {
    this.state = "paused"; // a sync in flight finishes; new requests balk
  }

  resume(): void {
    if (this.state === "paused") this.state = "idle";
  }

  private balk(reason: "already-running" | "paused" | "up-to-date"): SyncOutcome {
    this.balkCount++;
    return { status: "balked", reason };
  }
}
```

三个非常不同的调用方使用同一个方法，而每一个都以它自己的方式处理一次阻行。

```typescript
const sync = new InventorySynchronizer(warehouseClient, catalogRepository);

// 1. Timer: fire blindly; a balk is routine.
setInterval(() => {
  sync.syncNow().catch((error) => logger.error("scheduled stock sync failed", { error }));
}, 5 * 60 * 1_000);

// 2. Webhook: acknowledge fast whatever happens; the warehouse only needs a 2xx.
export async function handleStockChangedWebhook(): Promise<{ status: number }> {
  void sync.syncNow().catch((error) => logger.error("webhook stock sync failed", { error }));
  return { status: 202 };
}

// 3. Admin button: tell the operator what happened.
export async function handleSyncButton(): Promise<{ status: number; message: string }> {
  const outcome = await sync.syncNow();
  if (outcome.status === "completed") {
    return { status: 200, message: `Updated ${outcome.updatedSkus} SKUs` };
  }
  const messages = {
    "already-running": "A sync is already running. Refresh in a minute.",
    paused: "Stock sync is paused for maintenance.",
    "up-to-date": "Stock is already up to date.",
  } as const;
  return { status: 409, message: messages[outcome.reason] };
}

declare const warehouseClient: WarehouseApi;
declare const catalogRepository: CatalogRepository;
declare const logger: { error(message: string, fields: object): void };
```

一分钟内的四十个 webhook 现在只产生少数几次同步，从不同时有两次，而游标只会向前移动。

## 何时使用

- 一个方法可能会被你无法控制的触发器（定时器、webhook、用户点击）反复调用，而并发地或冗余地运行它是浪费的或不安全的。
- 进行中的工作会满足再次请求的任何人，所以没有什么需要等待的。
- 一个操作在当前状态下无事可做：保存一个没有变化的文档，刷新一个空的缓冲区，启动一个已经启动的组件。
- 一个组件正在关闭或者已暂停，并且应当在不阻塞调用方的情况下拒绝新的工作。
- 调用方可以合理地忽略或报告一个“现在不行”的回答。

## 何时不使用

- 调用方需要工作的结果。使用[保护性暂挂](../保护性暂挂/)来等待状态，或者用[请求合并](../请求合并/)来共享进行中的结果。
- 每一个请求都携带着必须被处理的不同数据。阻行会丢弃它；改为把它放入队列（参见[生产者-消费者](../生产者-消费者/)）。
- 真正的问题是请求的速率，而不是状态。限制每个时间窗口的调用次数是[限流](../限流/)或[节流](../节流/)；阻行模式关注的是对象的状态，而不是时钟。
- 拒绝表明了一个编程错误，例如在一个已关闭的流上调用 `write`。按照[快速失败](../快速失败/)，那应当抛出一个异常。
- 一个在运行期间到达的请求携带着这次运行可能会错过的新消息。普通的阻行会丢失它；使用下面描述的“重跑一次”变体。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用方永远不会在一个已经在进行中的操作上阻塞 | 请求会被丢弃，如果它们携带着独特的数据，这就是错误的 |
| 无需一个队列就能防止重复和重叠的工作 | 无声的阻行可能会隐藏一个卡住的状态；需要度量 |
| 非常廉价：一次状态检查 | 一个在运行中途到达的触发可能会被错过，除非你添加一个重跑标志 |
| 让依赖于状态的行为变得明确而可测试 | 调用方必须处理成功和失败之外的第三种结果 |
| 在方法层面上给触发器提供[幂等](https://en.wikipedia.org/wiki/Idempotence)的行为 | 检查并占用必须是原子的，这在多线程代码中是一个微妙的要求 |

核心矛盾在于响应性与完整性之间。阻行模式让每一个调用方都保持快速、让系统保持平静，代价是忽略请求。当被忽略的请求是冗余的时，这恰恰是正确的；而当它不是冗余的时，这恰恰是错误的。检验方法很简单：如果已经在进行中的工作完全覆盖了迟到的调用方想要的东西，就阻行。如果迟到的调用方知道某些正在运行的工作所不知道的东西，就要么等待，要么排队，要么记得再运行一次。

## 实现要点

- **原子的检查并占用。** 在 Java 或 C# 中，使用一个 `synchronized` 块或者一次 `AtomicBoolean.compareAndSet(false, true)`。在 JavaScript 中，确保在检查与状态变化之间没有 `await`。
- **总是释放。** 在 `finally` 中重置状态，否则一个单独的异常会让对象永远处于阻行状态。
- **重跑一次的变体。** 如果一个触发可能会带着正在运行的同步可能会错过的新消息到达（一个恰好在游标被读取之后提交的变更），那么在以“already-running”阻行时设置一个 `pendingRerun` 标志，并让正在运行的同步在这个标志被设置时再循环一次。这把一次运行期间任意数量的触发合并为恰好一次后续运行。
- **返回一个原因。** 一个表示“它运行了吗”的布尔值聊胜于无；一个原因代码对于日志和用户界面来说更好。
- **对阻行进行计数。** 按原因导出阻行计数。一个稳步上升的“already-running”计数而没有任何完成，意味着一次同步挂起了。
- **跨进程时，在一个共享的标志上进行阻行。** 有好几个实例时，一个内存中的标志只能防止一个进程之内的重叠。使用一个租约或[分布式锁](../分布式锁/)，并在你无法获取它时进行阻行。
- **测试竞争。** 调用这个方法两次而不等待第一次，并断言第二次被阻行了，而工作只运行了一次。

## 已知应用

- Java 的 `Thread.start()` 拒绝启动一个已经被启动过的线程；它会抛出异常而不是悄悄地返回，这展示了阻行与快速失败之间的界线。
- 文本编辑器和 IDE 在缓冲区没有被修改时会跳过一次自动保存。
- Cron 风格的作业调度器通常提供一个“如果仍在运行就跳过”的重叠策略，例如 Kubernetes CronJob 的 `concurrencyPolicy: Forbid`，它在前一次运行仍然活跃时跳过一次新的运行。
- 缓存库中的后台刷新循环在同一个键已经有一次刷新在进行中时，会跳过一次刷新。

## 相关模式

- [保护性暂挂](../保护性暂挂/)：等待的替代方案；同样的守卫，相反的反应。
- [状态模式](../状态模式/)：一种组织决定何时进行阻行的那些状态的清晰方式。
- [请求合并](../请求合并/)：不是拒绝重复的调用方，而是把进行中的结果交给它们。
- [快速失败](../快速失败/)：当拒绝标志着一个缺陷时，抛出异常而不是悄悄地阻行。
- [减载](../减载/)：因为整体负载而不是对象的状态而拒绝工作。
- [节流](../节流/)：限制工作随时间发生的频率；阻行模式按状态来限制它。
- [监视器对象](../监视器对象/)：提供多线程阻行守卫通常所在的同步方法。
- [幂等接收者](../幂等接收者/)：让重复的消息在接收方一侧变得无害，这是针对重复触发的一种互补的防御。

## 参考文献与延伸阅读

- Mark Grand，*Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*，Wiley，1998 年。在它的并发模式中收录了阻行模式。
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年，第 3 章“State Dependence”。与受守卫的方法一起讨论了阻行。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 14 章“Building Custom Synchronizers”。<https://jcip.net/>
- Kubernetes 文档，“CronJob”。<https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/>
- Wikipedia，“Balking pattern”。<https://en.wikipedia.org/wiki/Balking_pattern>
- Wikipedia，“Guarded suspension”。<https://en.wikipedia.org/wiki/Guarded_suspension>
