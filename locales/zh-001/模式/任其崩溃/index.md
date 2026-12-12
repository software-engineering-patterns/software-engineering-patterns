---
title: 任其崩溃
slug: 任其崩溃
category: resilience
kind: pattern
summary: 为顺利路径编写工作者，让它们在任何意外情况上大声地失败，并依赖一个隔离的监督者把它们重启到一个已知良好的状态。
aliases:
  - 失败并重启
  - 崩溃并重启
  - Fail and Restart
  - Crash and Restart
tags:
  - fault-tolerance
  - erlang
  - supervision
  - process-isolation
related:
  - 监督树
  - 快速失败
  - actor-模型
  - 看门狗定时器
  - 舱壁
  - 断路器
  - 死信通道
  - 健康端点监控
---
# 任其崩溃

## 概要

任其崩溃是一种处理意外错误的方式：不是在遇到问题的代码内部尝试恢复，而是让那个工作单元立即并彻底地失败，再由一个单独的监督者从一个干净的状态重启它。它来自 [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) 社区以及 Joe Armstrong 2003 年的博士论文，并且只有当失败的单元彼此隔离、并且总有某个东西在看守着它们时才会有效。

## 别名

失败并重启（Fail and Restart）、崩溃并重启（Crash and Restart）。这个思想与 George Candea 和 Armando Fox 所描述的[仅崩溃软件](https://en.wikipedia.org/wiki/Crash-only_software)（crash-only software）有所重叠，在其中停止一个组件的唯一方式是让它崩溃，而启动它的唯一方式是进行恢复。

## 意图

把做工作的代码与处理失败的代码分离开来，通过不去预料每一种可能的错误让工作者保持简单，并通过重启到一个已知良好的状态而不是修补一个可能已经损坏的状态来从意外的故障中恢复。

## 问题

一个服务为每一个仓库保持一个长期存在的连接，接收库存更新并把它们应用到库存数据库中。代码一开始很简单：读取一条消息，解析它，更新一行，进行确认。

随着时间的推移，防御性的处理逐渐蔓延进来。如果解析失败，就记录日志并跳过。如果 SKU 是未知的，就尝试在另一张表中查找，然后跳过。如果数据库超时，就重试三次，然后把连接标记为“降级”并继续。如果一个正在进行中的批次的内部映射中出现了一个没有开始标记的批次，就重置它的一部分。每一个分支都是在一次事故之后添加的，而每一个分支都试图让这一个连接保持存活。

结果是代码大部分都是错误处理，其中很多从未被测试过，而有些是错误的。更糟糕的是，在几次部分恢复之后，工作者在内存中的状态不再与现实相符。一个批次计数器差了一，一份缓存的仓库配置已经陈旧，而没有人能说清工作者处于什么状态。它没有预料到的那些失败，也就是真正意外的失败，被处理得最糟糕：它们让工作者半死不活，持有着一个连接却什么有用的事都不做。

Armstrong 的观察是，你无法预料每一种错误，而那些试图从一个它们并不理解的错误中就地恢复的代码只是在猜测。相比之下，一个从头开始被重启的进程所处的状态，在系统每一次启动时都被测试过。

## 背景与制约因素

- **意外的错误总会发生。** 无论测试覆盖率如何，缺陷、损坏的输入以及罕见的时序问题都会在任何长时间运行的系统中出现。
- **恢复代码很少被演练。** 错误分支很少运行，所以它们是系统中测试最少的代码。
- **损坏的状态会扩散。** 一个在一次不一致之后继续运行的组件可能会写入坏数据，或者在下游做出错误的决策。
- **重启是一条经过充分测试的路径。** 启动代码在每一次部署时都会运行，所以它不断地被演练。
- **隔离是有代价的。** 安全地重启一个单元，要求它不与其他单元共享可变的状态。
- **有些错误是预期之中的，并且必须被处理。** 校验错误、“未找到”的结果以及用户的错误是正常的结果，而不是崩溃。

## 解决方案

把系统划分为小的、相互隔离的工作单元，并给每一个单元一个看守它的监督者。然后遵循两条规则：

1. **工作者处理预期之中的结果，并在其他一切情况上崩溃。** 一个工作者会校验它从外部收到的输入，并处理作为它工作一部分的业务结果。对于任何它没有预料到的东西，例如一个不可能的状态、一个被破坏的不变式，或者一个行为怪异的依赖，它不会尝试修复自己。它会抛出异常、退出，或者以其他方式[快速失败](https://en.wikipedia.org/wiki/Fail-fast_system)，并让原因变得可见。
2. **监督者只重启，从不修复。** 一个监督者不做任何业务工作。它启动它的子进程，注意到其中一个何时死亡，记录原因，并启动一个新的副本。如果子进程在一个短暂的窗口内崩溃得太频繁，监督者会放弃并让自己崩溃，把问题升级给它自己的监督者。

参与者有：

- **工作者**：一个有着它自己状态的隔离单元，例如一个 Erlang 进程、一个操作系统进程或一个容器。
- **监督者**：启动工作者，监控它们，并应用一种重启策略和一个重启限制。
- **重启策略**：当一个子进程失败时要重启哪些子进程。在 Erlang/OTP 中，`one_for_one` 只重启失败的子进程，`one_for_all` 重启所有的兄弟进程，而 `rest_for_one` 重启失败的子进程以及在它之后启动的那些。
- **重启强度**：在一段时间内允许的最大重启次数，使一个持续失败的子进程无法永远循环下去。
- **错误内核**：那个绝不能失败的、小而经过精心编写的核心，例如监督者本身以及它们所依赖的持久状态。

这个模式依赖于隔离。在 Erlang 中，进程不共享内存，一个进程中的崩溃无法损坏另一个进程。在其他环境中，你可以从操作系统进程、容器，或者在重启时其状态会被完全丢弃的、受到仔细约束的进程内任务中获得同样的保证。持久的状态存在于工作者之外，在一个数据库或日志中，使一次重启只会丢失正在进行中的工作，而那些工作会被重新投递。

任其崩溃并不意味着“忽略错误”。它意味着在正确的层面上处理错误。工作者进行报告，监督者进行恢复，而当恢复不起作用时，运维人员会被告知。

## 结构

```mermaid
flowchart TD
    Root[Root supervisor] --> WS[Warehouse feed supervisor<br/>one_for_one, max 5 restarts / 60 s]
    Root --> API[HTTP API supervisor]
    WS --> W1[Feed worker: warehouse NYC]
    WS --> W2[Feed worker: warehouse DAL]
    WS --> W3[Feed worker: warehouse RNO]
    W2 -. crash: invariant violated .-> WS
    WS -. restart fresh W2 .-> W2
    WS -. too many restarts: escalate .-> Root
```

每一个仓库在一个使用一对一策略的共享监督者之下都有它自己的数据源工作者。当达拉斯的工作者遇到一个被破坏的不变式时，它就会崩溃。监督者记录原因，并启动一个新的达拉斯工作者，它会重新连接，并从最后一条被确认的消息处继续。其他两个仓库不受影响。如果达拉斯在一分钟之内持续崩溃超过五次，监督者就会停止尝试并让自己失败，然后由根监督者决定接下来要做什么，例如重启整个数据源子系统，或者关闭使编排器可以替换这个实例。

## 示例

Node.js 没有 Erlang 风格的进程，所以这个 TypeScript 监督者管理的是进程内的异步任务。每一个子任务在每一次启动时都会得到一个新的状态对象和一个 `AbortSignal`，而当重启超出强度限制时，监督者会进行升级。

```typescript
type RestartPolicy = "permanent" | "transient" | "temporary";

export interface ChildSpec {
  id: string;
  restart: RestartPolicy; // permanent: always; transient: only after a crash; temporary: never
  start(signal: AbortSignal): Promise<void>;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, public readonly lastError: unknown) {
    super(`supervisor "${supervisor}" exceeded its restart intensity`, { cause: lastError });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly controllers = new Map<string, AbortController>();
  private readonly restarts: number[] = [];
  private stopped = false;
  private failure?: (error: RestartIntensityExceeded) => void;

  constructor(
    private readonly name: string,
    private readonly children: readonly ChildSpec[],
    private readonly intensity = { maxRestarts: 5, periodMs: 60_000 },
    private readonly log: (event: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
  ) {}

  /** Resolves when stopped; rejects if restart intensity is exceeded (escalation). */
  run(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.failure = (error) => {
        this.stop();
        reject(error);
      };
      this.onStopped = resolve;
      for (const child of this.children) this.startChild(child);
    });
  }

  private onStopped?: () => void;

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const controller of this.controllers.values()) controller.abort();
    this.onStopped?.();
  }

  private startChild(child: ChildSpec): void {
    const controller = new AbortController();
    this.controllers.set(child.id, controller);
    this.log({ supervisor: this.name, child: child.id, event: "started" });

    child.start(controller.signal).then(
      () => this.onExit(child, controller, undefined),
      (error: unknown) => this.onExit(child, controller, error ?? new Error("unknown crash")),
    );
  }

  private onExit(child: ChildSpec, controller: AbortController, error: unknown): void {
    if (this.stopped || controller.signal.aborted) return;
    const crashed = error !== undefined;
    this.log({
      supervisor: this.name,
      child: child.id,
      event: crashed ? "crashed" : "exited",
      reason: crashed ? String(error) : undefined,
    });

    const shouldRestart = child.restart === "permanent" || (child.restart === "transient" && crashed);
    if (!shouldRestart) return;

    const now = Date.now();
    this.restarts.push(now);
    while (this.restarts.length && this.restarts[0] <= now - this.intensity.periodMs) this.restarts.shift();
    if (this.restarts.length > this.intensity.maxRestarts) {
      this.failure?.(new RestartIntensityExceeded(this.name, error));
      return;
    }
    this.startChild(child);
  }
}
```

工作者是为顺利路径而编写的。它用一次模式检查校验外部的输入，因为来自一个仓库的格式错误的消息是一个预期之中的结果。它不会尝试修复一个被破坏的内部不变式；它会抛出异常，而未被确认的消息会被重新投递给新的工作者。

```typescript
interface StockMessage { messageId: string; sku: string; warehouseId: string; delta: number; batchId: string }

interface FeedSubscription {
  next(signal: AbortSignal): Promise<{ body: unknown; ack(): Promise<void>; reject(): Promise<void> }>;
  close(): Promise<void>;
}

declare function subscribe(warehouseId: string): Promise<FeedSubscription>;
declare function applyStockDelta(message: StockMessage): Promise<void>; // idempotent by messageId

function parseStockMessage(body: unknown): StockMessage | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const m = body as Record<string, unknown>;
  const ok =
    typeof m.messageId === "string" &&
    typeof m.sku === "string" &&
    typeof m.warehouseId === "string" &&
    typeof m.batchId === "string" &&
    Number.isInteger(m.delta);
  return ok ? (m as unknown as StockMessage) : undefined;
}

function warehouseFeed(warehouseId: string): ChildSpec {
  return {
    id: `feed-${warehouseId}`,
    restart: "permanent",
    async start(signal) {
      const openBatches = new Set<string>(); // fresh state on every start
      const feed = await subscribe(warehouseId);
      try {
        while (!signal.aborted) {
          const delivery = await feed.next(signal);
          const message = parseStockMessage(delivery.body);
          if (!message) {
            await delivery.reject(); // expected: bad input goes to the dead-letter queue
            continue;
          }
          if (message.warehouseId !== warehouseId) {
            // Unexpected: routing is broken. Do not guess; crash and let the supervisor restart.
            throw new Error(`feed for ${warehouseId} received message for ${message.warehouseId}`);
          }
          openBatches.add(message.batchId);
          await applyStockDelta(message);
          await delivery.ack();
        }
      } finally {
        await feed.close();
      }
    },
  };
}

const feeds = new Supervisor(
  "warehouse-feeds",
  ["nyc", "dal", "rno"].map(warehouseFeed),
  { maxRestarts: 5, periodMs: 60_000 },
);

feeds.run().catch((error: unknown) => {
  // Escalation: this instance cannot heal itself. Exit so the orchestrator replaces it.
  console.error("fatal:", error);
  process.exit(1);
});

process.once("SIGTERM", () => feeds.stop());
```

注意错误处理位于何处。工作者包含一个预期错误分支（格式错误的输入去往一个[死信通道](../死信通道/)）和一次有意的崩溃。重试、退避和状态重置都通过监督者来完成，而 `applyStockDelta` 是幂等的，所以在一次崩溃之后被重新投递的消息是无害的。最终的升级把问题交给下一个层级，在这里就是进程管理器，而它也是一个监督者。

## 何时使用

- 有着独立工作单元的长时间运行的工作者：连接、会话、每租户的消费者、每设备的处理器。
- 提供廉价隔离的运行时，例如 Erlang/OTP 和 Elixir，或者诸如 Akka 之类的 Actor 框架。
- 持久的状态位于工作者之外的系统，使一次重启只会丢失可以被重做的在途工作。
- 暂时性的或者与糟糕的内存状态有关的故障，一次干净的重启确实能修复它们。
- 任何语言中的进程级设计：每个进程或容器一个作业，由 systemd、一个容器编排器或一个进程管理器进行重启。

## 何时不使用

- 预期之中的、可以恢复的结果。一次“卡被拒绝”或“无效的电子邮件”是业务逻辑，而不是崩溃。
- 当单元共享可变的状态时，例如一个全局的进程内缓存，一次崩溃可能会让它处于不一致的状态。重启一个单元并不能清理它在别处损坏的东西。
- 当一次崩溃会丢失无法恢复的数据时：没有重新投递的未确认消息、没有事务的写入、无法续传的部分发送的文件。
- 当原因是确定性的和外部的时，例如一条毒消息或一个缺失的配置值。重启只会一直循环直到强度限制；转而处理这个输入，或者永久地失败。
- 框架已经隔离了每一个请求的短时间运行的请求处理器；在那里“崩溃”只是一个错误响应。
- 无法快速重启的嵌入式或安全关键代码，在那里一个[看门狗定时器](../看门狗定时器/)和正式的恢复程序更为合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 工作者代码保持很小，并专注于顺利路径 | 需要真正的隔离，而许多运行时无法廉价地提供它 |
| 恢复使用的是经过充分测试的启动路径 | 在途的工作会丢失，必须被重新投递或重做 |
| 损坏的内存状态被丢弃，而不是被修补 | 崩溃循环可能会把确定性的缺陷隐藏在重启后面 |
| 失败是显式的，并在日志和指标中可见 | 重启是有代价的：重新连接、预热缓存、重新加载数据 |
| 故障被限制在失败的那个单元之内 | 需要幂等的处理，使重新投递是安全的 |

核心矛盾在于就地恢复与干净的重启之间。就地恢复让工作在没有中断的情况下持续流动，但它信任的是一个可能已经出错的状态。重启丢弃那个状态，从一个已知的点重新开始，代价是正在进行中的工作以及重启所需的时间。任其崩溃为意外的情况选择重启，而为预期之中的情况保留本地处理。当重启是廉价的、并且隔离是真实的时，它会带来回报；当一次崩溃损坏了共享的状态或丢失了数据时，它会适得其反。

## 实现要点

- **在预期与意外之间划清界线。** 为每一个工作者把它写下来。输入校验和业务结果会被处理；被破坏的不变式和不可能的状态会导致崩溃。
- **让错误内核保持很小。** 监督者、配置加载和持久存储必须简单而牢靠，因为其他一切都依赖于它们。
- **审慎地设定重启强度。** 太低了，暂时的抖动会被不必要地升级；太高了，一个崩溃循环会耗尽资源。如果重新连接很昂贵，就在重启之间加入退避。
- **让处理是幂等的。** 在工作完成之后再进行确认，并让工作可以安全地被重复，常常是借助一个[幂等键](../幂等键/)。
- **处理毒消息。** 一条会让每一个接触它的工作者都崩溃的消息需要一个重新投递的限制和一个死信目的地，否则监督者会因为错误的原因而进行升级。
- **每一次都记录原因。** 一次没有栈追踪和上下文的崩溃只是一次神秘的重启。统计每一个子进程的重启次数，并对重启率发出告警。
- **当运行时缺乏隔离时，从平台获得它。** 在 Node.js、Python 或 Java 中，独立的进程、没有共享状态的工作线程或者容器能提供比进程内任务更强的隔离。把 systemd 的 `Restart=on-failure` 或者一个容器重启策略配置为外层的监督者。
- **把监督者组合成树。** 把监督者归入监督者之下提供了分层的恢复，而这正是[监督树](../监督树/)的主题。
- **把它与相邻的模式区分开来。** [快速失败](../快速失败/)是这个模式中工作者一侧的那一半：立即检测并报告错误。任其崩溃增加了监督者一侧的那一半：在一个干净的状态中重启。一个[断路器](../断路器/)保护调用者免受一个正在失败的依赖的影响；任其崩溃则恢复失败的组件本身。

## 已知应用

- Erlang/OTP 的监督者和行为，它们是这个模式的起源，并被用于基于 BEAM 虚拟机构建的电信交换机、消息系统和数据库中。
- Elixir 的 `Supervisor` 模块，它在同一个运行时上提供了同样的策略（`:one_for_one`、`:one_for_all`、`:rest_for_one`）。
- Akka，它的 Actor 由它们的父 Actor 监督，并且可以在失败时被重启、恢复或停止。
- Kubernetes 根据 Pod 的重启策略重启失败的容器，并在重启之间使用不断增加的退避。
- systemd 用 `Restart=` 设置重启失败的服务，并用 `StartLimitBurst` 和 `StartLimitIntervalSec` 限制重启的突发。

## 相关模式

- [监督树](../监督树/)：分层地组织监督者，使失败逐级向上升级。
- [快速失败](../快速失败/)：工作者在这笔交易中的那一半，立即暴露错误，而不是继续运行。
- [Actor 模型](../actor-模型/)：通过消息进行通信的隔离单元，任其崩溃的天然归宿。
- [看门狗定时器](../看门狗定时器/)：重启一个挂起而不是崩溃的组件。
- [舱壁](../舱壁/)：资源的隔离，任其崩溃需要它来遏制失败。
- [断路器](../断路器/)：在依赖重启期间保护调用者免受一个正在失败的依赖的影响。
- [死信通道](../死信通道/)：毒消息的去处，使它们不再导致崩溃。
- [健康端点监控](../健康端点监控/)：向平台监督者暴露重启次数和存活状态。

## 参考文献与延伸阅读

- Joe Armstrong，*Making reliable distributed systems in the presence of software errors*，博士论文，皇家理工学院（KTH），斯德哥尔摩，2003 年。<https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong，*Programming Erlang: Software for a Concurrent World*，第 2 版，Pragmatic Bookshelf，2013 年。<https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP 文档，“Supervisor Behaviour”，OTP Design Principles。<https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP 文档，`supervisor` 模块参考。<https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir 文档，`Supervisor`。<https://hexdocs.pm/elixir/Supervisor.html>
- George Candea 和 Armando Fox，“Crash-Only Software”，第 9 届操作系统热点话题研讨会（HotOS IX），USENIX，2003 年。<https://www.usenix.org/conference/hotos-ix/crash-only-software>
- Fred Hébert，*Learn You Some Erlang for Great Good!*，No Starch Press，2013 年，“Who Supervises The Supervisors?”一章。<https://learnyousomeerlang.com/supervisors>
- Fred Hébert，“The Zen of Erlang”，2016 年。<https://ferd.ca/the-zen-of-erlang.html>
- Akka 文档，“Fault Tolerance”。<https://doc.akka.io/docs/akka/current/typed/fault-tolerance.html>
