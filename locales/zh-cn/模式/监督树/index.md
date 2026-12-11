---
title: 监督树
slug: 监督树
category: resilience
kind: pattern
summary: 把进程组织成一个层级结构，其中每一个监督者看守它的子进程，在它们失败时按照一种声明好的策略重启它们，并在重启不再起作用时升级给它自己的父级。
aliases:
  - 监督树
  - 监督层级
  - Supervision Tree
  - Supervision Hierarchy
tags:
  - fault-tolerance
  - erlang
  - actors
  - process-management
related:
  - 任其崩溃
  - 看门狗定时器
  - actor-模型
  - 舱壁
  - 调度器-代理-监督器
  - 健康端点监控
  - 快速失败
---
# 监督树

## 概要

监督树把一个程序中的活动部件组织成一个层级结构。工作者做真正的工作；监督者除了启动工作者、注意到它们何时死亡，并按照一种声明好的策略重启它们之外，什么都不做。当一个监督者在太短的时间内重启一个子进程太多次时，它会放弃，关闭它自己的子树，并让它的父监督者决定接下来要做什么。

## 别名

监督树（Supervision tree）、监督层级（supervision hierarchy）。在 Erlang 和 Elixir 的代码中，你常常会看到“监督树”被用来指一个应用程序的整个进程结构。

## 意图

把失败遏制在系统中能够被重置到一个已知良好状态的最小部分之内，通过重启那个部分自动地进行恢复，并在本地恢复不起作用时以一种受控的方式进行升级。

## 问题

设想一个在一个长期存在的 Node.js 进程之内运行的订单服务。它持有一个到支付网关的持久连接、一个使用那个连接对卡进行扣款的工作者、一个每隔几秒同步一次库存数量的工作者，以及一个打印发货面单的工作者。这些中的每一个都是一个有着它自己状态的循环。

一天夜里，支付网关断开了连接。持有一个对旧连接的引用的扣款工作者开始在每一次迭代中抛出异常。一年前有人在循环体周围加了一个 `try/catch`，所以这个工作者每 500 毫秒记录一条错误，并且永远不会恢复。与此同时，面单打印器中的一个缺陷导致了一个未处理的拒绝，悄无声息地结束了它的循环。进程仍然在运行，健康检查仍然在应答，而四个子系统中有两个已经死了。

通常的解决办法会让情况变得更糟。把每一次调用都包装在防御性的错误处理中，会把恢复逻辑分散到业务代码中，而那种逻辑很少被测试。在任何错误上都重启整个进程，会把健康的库存工作者与坏掉的工作者一起丢弃。你想要的是一种结构，它知道哪些部分相互依赖，重启坏掉的部分（以及只有依赖于它的部分），并在重启显然没有修复任何东西时停止尝试。

## 背景与制约因素

- **大多数生产故障是暂时性的。** Joe Armstrong 关于 [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) 的工作观察到，许多在测试中存活下来的缺陷都依赖于时序；从一个干净的状态重启失败的组件通常就能让它们消失。
- **恢复代码容易出错。** 试图修复被损坏的内存状态的代码很难编写，更难测试。丢弃状态并重新开始要简单得多。
- **组件相互依赖。** 一个使用一个连接的工作者必须在连接重启时重启，否则它会持有一个陈旧的引用。
- **重启可能会永远循环。** 一个因为一个配置文件错误而在启动时崩溃的组件，会在每一次重启时再次崩溃，在不断刷日志的同时耗尽 CPU。
- **有些失败需要一次更大的重置。** 如果重启一个工作者没有帮助，重启它周围的组，或者整个节点，可能会有帮助。
- **关闭顺序很重要。** 依赖者应当在它们所依赖的东西之前停止，并在它们之后启动。

## 解决方案

把每一个程序拆分为两种组件。**工作者**做业务工作，并被允许失败。**监督者**不包含任何业务逻辑；它们启动一个固定的子进程列表，看守它们的退出，并在其中一个退出时应用一项策略。因为一个监督者本身是另一个监督者的一个子进程，所以结果是一棵叶子是工作者、根是应用程序的树。

每一个监督者都声明：

- **一种重启策略**，它决定当一个子进程失败时哪些子进程要重启：
  - *一对一*（one-for-one）：只重启失败的那个子进程。当子进程是独立的时使用它。
  - *一对全部*（one-for-all）：停止并重启每一个子进程。当子进程紧密耦合、只有在一起时才有意义时使用它。
  - *一对其余*（rest-for-one）：重启失败的子进程，以及在它之后启动的每一个子进程。当后面的子进程依赖于前面的子进程时使用它，这就是为什么子进程列表的顺序很重要。
- **每一个子进程的一种重启类型**：*永久的*（permanent）子进程总是会被重启，*暂时的*（transient）子进程只在一次异常退出之后才会被重启，而*临时的*（temporary）子进程永远不会被重启。
- **一个重启强度**：在一段时间 T 之内最多重启 N 次。如果超出了这个限制，监督者会停止它所有的子进程，并以一个错误退出，而它自己的父级会把这看作一次子进程崩溃。
- **一个关闭顺序**：子进程按照列表顺序启动，并按照相反的顺序停止。

参与者有：

- **工作者**：一个有着一个启动操作和一个可观察的退出的进程、Actor、任务或循环。
- **监督者**：持有子进程规格、策略和强度计数器。
- **子进程规格**：如何启动一个子进程、它的身份以及它的重启类型。
- **根监督者**：树的顶端；如果它放弃了，整个应用程序就会退出，而由操作系统、容器编排器或者一个[看门狗定时器](../看门狗定时器/)接管。

这棵树是让[任其崩溃](../任其崩溃/)变得安全的机制。任其崩溃是一种理念（“不要在工作者中编写防御性的恢复代码，而是让它崩溃”）；监督树是保证一次崩溃会被某个人注意到并处理的结构。

## 结构

```mermaid
graph TD
    Root["order-service (one-for-one)"]
    Pay["payments (rest-for-one)"]
    Ful["fulfillment (one-for-one)"]
    Conn["gateway-connection (permanent)"]
    Charge["charge-worker (permanent)"]
    Inv["inventory-sync (permanent)"]
    Label["label-printer (transient)"]
    Root --> Pay
    Root --> Ful
    Pay --> Conn
    Pay --> Charge
    Ful --> Inv
    Ful --> Label
```

如果网关连接死掉了，支付监督者（一对其余）会先重启连接，然后重启依赖于它的扣款工作者；履约部分永远不会注意到。如果面单打印器崩溃了，只有它会重启。如果网关连接在一分钟之内崩溃了四次，支付监督者就会超出它的强度，停止它的子树并失败；然后根会把整个支付子树重启一次，而如果那还是持续失败，根本身也会放弃，进程退出，使平台可以替换它。

## 示例

Node.js 没有内建的监督者，但这个思想可以干净地转换到异步循环上。每一个子进程都暴露一个在它退出时落定的 Promise，以及一种停止它的方式。监督者把它对退出的反应串行化，使两次同时发生的崩溃无法让重启交错进行。

```typescript
type RestartType = "permanent" | "transient" | "temporary";
type Strategy = "one-for-one" | "one-for-all" | "rest-for-one";

export interface RunningChild {
  readonly exited: Promise<void>; // resolves on normal exit, rejects on crash
  stop(): Promise<void>;
}

export interface ChildSpec {
  id: string;
  restart: RestartType;
  start(): Promise<RunningChild>;
}

export interface SupervisorOptions {
  name: string;
  strategy: Strategy;
  maxRestarts: number; // restart intensity...
  periodMs: number;    // ...within this window
  children: ChildSpec[];
  log?: (message: string) => void;
  now?: () => number;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, cause: unknown) {
    super(`Supervisor "${supervisor}" exceeded its restart intensity`, { cause });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly running = new Map<string, RunningChild>();
  private restartTimes: number[] = [];
  private shuttingDown = false;
  private reactions: Promise<void> = Promise.resolve();
  private finish: () => void = () => {};
  private fail: (error: Error) => void = () => {};
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(private readonly options: SupervisorOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  /** Lets this supervisor be supervised by another one. */
  asChild(restart: RestartType = "permanent"): ChildSpec {
    return { id: this.options.name, restart, start: () => this.start() };
  }

  async start(): Promise<RunningChild> {
    this.shuttingDown = false;
    this.restartTimes = [];
    const exited = new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = reject;
    });
    for (const spec of this.options.children) await this.startChild(spec);
    return { exited, stop: () => this.shutdown() };
  }

  private async startChild(spec: ChildSpec): Promise<void> {
    const child = await spec.start();
    this.running.set(spec.id, child);
    child.exited.then(
      () => this.enqueue(() => this.onExit(spec, child, false, undefined)),
      (error: unknown) => this.enqueue(() => this.onExit(spec, child, true, error)),
    );
  }

  private enqueue(reaction: () => Promise<void>): void {
    this.reactions = this.reactions.then(reaction);
  }

  private async onExit(spec: ChildSpec, child: RunningChild, crashed: boolean, error: unknown): Promise<void> {
    // Ignore exits we caused ourselves while stopping or restarting children.
    if (this.shuttingDown || this.running.get(spec.id) !== child) return;
    this.running.delete(spec.id);
    this.log(`[${this.options.name}] ${spec.id} ${crashed ? `crashed: ${String(error)}` : "exited"}`);

    const shouldRestart = spec.restart === "permanent" || (spec.restart === "transient" && crashed);
    if (!shouldRestart) return;

    if (!this.withinIntensity()) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, error));
      return;
    }

    const affected = this.affectedBy(spec);
    try {
      for (const s of [...affected].reverse()) await this.stopChild(s.id);
      for (const s of affected) {
        if (s === spec || s.restart !== "temporary") await this.startChild(s);
      }
    } catch (startError) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, startError));
    }
  }

  private withinIntensity(): boolean {
    const now = this.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < this.options.periodMs);
    this.restartTimes.push(now);
    return this.restartTimes.length <= this.options.maxRestarts;
  }

  private affectedBy(failed: ChildSpec): ChildSpec[] {
    const children = this.options.children;
    switch (this.options.strategy) {
      case "one-for-one":
        return [failed];
      case "one-for-all":
        return children;
      case "rest-for-one":
        return children.slice(children.indexOf(failed));
    }
  }

  private async stopChild(id: string): Promise<void> {
    const child = this.running.get(id);
    if (!child) return;
    this.running.delete(id); // delete first so its exit is not treated as a crash
    await child.stop();
  }

  private async stopAll(): Promise<void> {
    this.shuttingDown = true;
    for (const spec of [...this.options.children].reverse()) await this.stopChild(spec.id);
  }

  private async shutdown(): Promise<void> {
    await this.stopAll();
    this.finish();
  }

  private async giveUp(reason: Error): Promise<void> {
    this.log(`[${this.options.name}] giving up: ${reason.message}`);
    await this.stopAll();
    this.fail(reason); // the parent sees this as a crash of this subtree
  }
}
```

工作者是普通的循环。这个辅助函数把一个周期性的作业变成一个子进程；一个未捕获的错误会结束循环，拒绝 `exited`，并让监督者决定接下来会发生什么。

```typescript
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function periodicWorker(
  id: string,
  restart: RestartType,
  intervalMs: number,
  tick: (signal: AbortSignal) => Promise<void>,
): ChildSpec {
  return {
    id,
    restart,
    async start() {
      const controller = new AbortController();
      const exited = (async () => {
        while (!controller.signal.aborted) {
          await tick(controller.signal); // no try/catch: a failure ends the worker
          await pause(intervalMs, controller.signal);
        }
      })();
      return {
        exited,
        async stop() {
          controller.abort();
          await exited.catch(() => {});
        },
      };
    },
  };
}

interface GatewayConnection {
  readonly closed: Promise<void>;
  charge(orderId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}
declare function openGatewayConnection(): Promise<GatewayConnection>;
declare function nextPendingCharge(): Promise<{ orderId: string; amountCents: number } | undefined>;
declare function syncInventoryCounts(signal: AbortSignal): Promise<void>;
declare function printQueuedLabels(signal: AbortSignal): Promise<void>;

let gateway: GatewayConnection | undefined;

const gatewayConnection: ChildSpec = {
  id: "gateway-connection",
  restart: "permanent",
  async start() {
    const connection = await openGatewayConnection();
    gateway = connection;
    return {
      exited: connection.closed.then(() => { throw new Error("gateway connection closed"); }),
      stop: () => connection.close(),
    };
  },
};

const chargeWorker = periodicWorker("charge-worker", "permanent", 500, async () => {
  if (!gateway) throw new Error("no gateway connection");
  const pending = await nextPendingCharge();
  if (pending) await gateway.charge(pending.orderId, pending.amountCents);
});

const payments = new Supervisor({
  name: "payments",
  strategy: "rest-for-one", // charge-worker depends on gateway-connection
  maxRestarts: 3,
  periodMs: 60_000,
  children: [gatewayConnection, chargeWorker],
  log: console.log,
});

const fulfillment = new Supervisor({
  name: "fulfillment",
  strategy: "one-for-one",
  maxRestarts: 5,
  periodMs: 60_000,
  children: [
    periodicWorker("inventory-sync", "permanent", 5_000, syncInventoryCounts),
    periodicWorker("label-printer", "transient", 1_000, printQueuedLabels),
  ],
  log: console.log,
});

const root = new Supervisor({
  name: "order-service",
  strategy: "one-for-one",
  maxRestarts: 2,
  periodMs: 300_000,
  children: [payments.asChild(), fulfillment.asChild()],
  log: console.log,
});

const app = await root.start();
app.exited.then(
  () => process.exit(0),
  (error: unknown) => {
    console.error("root supervisor gave up; exiting so the platform restarts us", error);
    process.exit(1);
  },
);
process.once("SIGTERM", () => void app.stop());
```

注意工作者中缺少了什么：没有重试循环，没有重新连接的逻辑，没有“连接是否仍然有效？”的检查。扣款工作者假定有一个健康的连接，如果没有就会崩溃；一对其余策略保证了它会在一个新的连接存在之后被重启。根的退出是一个有意的最后步骤：当本地恢复失败时，进程结束，而由下一层（systemd、Kubernetes 或一个云自动扩缩容组）重启它。

## 何时使用

- 一个长时间运行的进程承载着好几个独立的或松散依赖的活动：消费者、轮询器、连接持有者、调度器。
- 失败大多是暂时性的，所以对一个组件的一次干净的重启通常就能修复问题。
- 你运行在一个有着廉价的、隔离的进程或 Actor 的平台上（Erlang、Elixir、Akka），在那里监督是原生的惯用法。
- 有些组件依赖于其他组件，并且必须按顺序一起被重启。
- 你希望恢复策略被声明在一个地方，而不是分散在各个 `catch` 块中。

## 何时不使用

- 程序是一个短暂存在的请求处理器或一个批处理作业；让调用者或调度器重试整件事情。
- 工作者共享可变的内存状态，所以重启一个会让其他工作者持有一个被损坏的视图。先修复耦合，或者把这一组当作一对全部来处理。
- 失败是确定性的（糟糕的配置、模式不匹配）。重启只会循环；转而在启动时快速失败并发出告警。
- 运行时实际上无法隔离一次崩溃。在一个单一的 JavaScript 进程中，一个泄漏内存或阻塞事件循环的工作者会拖垮所有人；进程内的监督帮不上忙，你需要进程级的隔离或者一个[看门狗定时器](../看门狗定时器/)。
- 一个单一的外部进程管理器（systemd、Kubernetes）已经在重启你的进程所做的那一件事情。第二层几乎不会增加什么。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 恢复逻辑位于一个声明式的地方，不在业务代码之中 | 如果没有人查看崩溃日志和重启指标，重启会掩盖缺陷 |
| 失败被遏制在最小的可重启子树之内 | 需要一个崩溃是隔离的和可观察的运行时或纪律 |
| 感知依赖关系的重启（一对其余、一对全部）避免了陈旧的引用 | 选择策略和强度需要对依赖关系进行真正的思考 |
| 重启强度会阻止无限的崩溃循环并进行升级 | 除非被持久化到别处，否则保存在一个工作者中的状态会在重启时丢失 |
| 关闭顺序是显式的和可预测的 | 深的树会让升级路径更难推理 |

核心矛盾在于自愈与可见性之间。一棵悄无声息地重启东西的树会让系统保持运行，这正是它的意义所在，但它也可能在一个工作者每十分钟崩溃一次的情况下，把一个严重的缺陷隐藏好几个月。把每一次重启都当作一个信号：为每一个子进程和每一个监督者输出一个指标，对不断上升的重启率发出告警，并让重启强度保持在足够低的水平，使一个真正坏掉的组件会升级为一次可见的失败，而不是永远地来回摆动。

## 实现要点

- **审慎地排列子进程的顺序。** 先启动依赖项。一对其余只有在列表的顺序反映了真实的依赖关系时才有效。
- **让监督者保持愚笨。** 一个做业务工作的监督者可能会因为业务原因而崩溃，那样就没有任何东西在监督它的子进程了。
- **按层级调优强度。** 较低的层级可以容忍更多的重启；根应当只容忍极少的重启。OTP 的默认值（五秒内一次重启）是有意设得很严格的。
- **为外部依赖添加退避。** 对一个宕机的数据库立即重启一个连接持有者只会猛烈地冲击它。Akka 的退避监督者以及 Elixir 的库会添加延迟；在你自己的代码中，在重启与网络通信的子进程之前，用[带抖动的指数退避](../带抖动的指数退避/)进行等待。
- **持久化必须存活下来的东西。** 一个工作者绝不能丢失的任何东西都属于一个数据库、一个持久队列或者监督者的子进程规格参数，而不属于工作者的内存。
- **让停止是有界的。** OTP 让每一个子进程在被杀死之前声明一个关闭超时。也给你的 `stop()` 实现一个[超时](../超时/)，否则一个卡住的子进程会阻塞整个重启。
- **通过杀死进行测试。** 编写让每一个子进程崩溃并断言哪些兄弟进程被重启了的测试。像示例那样注入时钟，以便在不休眠的情况下测试强度。

## 已知应用

- Erlang/OTP 的 `supervisor` 行为，即原始版本，带有 one_for_one、one_for_all、rest_for_one 和 simple_one_for_one 策略，以及强度和周期设置。
- 构建在 OTP 之上的 Elixir 的 `Supervisor` 和 `DynamicSupervisor` 模块。
- Akka（以及 Apache Pekko）的 Actor 监督，在其中一个父 Actor 决定一个失败的子 Actor 是恢复、重启还是停止。
- 带有 `Restart=`、`StartLimitBurst=` 和 `StartLimitIntervalSec=` 的 systemd 单元依赖，表达了同一种策略的一个扁平的、操作系统层面的版本。
- Kubernetes 以指数退避（`CrashLoopBackOff`）重启失败的容器，充当一棵进程树最外层的监督者。

## 相关模式

- [任其崩溃](../任其崩溃/)：监督树让它变得安全的理念；工作者崩溃，监督者恢复。
- [看门狗定时器](../看门狗定时器/)：捕获那些挂起而不崩溃的组件，一个只看守退出的监督者永远不会注意到它们。
- [Actor 模型](../actor-模型/)：监督层级最自然的并发模型。
- [舱壁](../舱壁/)：隔离资源，使一次失败无法让其他部分陷入饥饿；子树是舱壁的一种结构化形式。
- [调度器-代理-监督器](../调度器-代理-监督器/)：一种监督一个分布式工作流的各个步骤而不是长期存在的进程的云模式。
- [健康端点监控](../健康端点监控/)：关于树的根是否存活且有用的外部视图。
- [快速失败](../快速失败/)：工作者应当快速而大声地失败，使监督者可以采取行动。

## 参考文献与延伸阅读

- Joe Armstrong，*Making reliable distributed systems in the presence of software errors*，博士论文，皇家理工学院（KTH），斯德哥尔摩，2003 年。对监督树的奠基性描述。<https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong，*Programming Erlang: Software for a Concurrent World*，第 2 版，Pragmatic Bookshelf，2013 年。<https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP 文档，“Supervisor Behaviour”，OTP Design Principles。<https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP 文档，`supervisor` 模块参考。<https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir 文档，“Supervisor”。<https://hexdocs.pm/elixir/Supervisor.html>
- Akka 文档，“Fault Tolerance”。<https://doc.akka.io/libraries/akka-core/current/typed/fault-tolerance.html>
- Fred Hebert，*Learn You Some Erlang for Great Good!*，No Starch Press，2013 年，“Who Supervises The Supervisors?”一章。<https://learnyousomeerlang.com/supervisors>
- Fred Hebert，“The Zen of Erlang”，2016 年。<https://ferd.ca/the-zen-of-erlang.html>
