---
title: 看门狗定时器
slug: 看门狗定时器
category: resilience
kind: pattern
summary: 运行一个健康的组件必须定期重置的倒计时；如果倒计时到达了零，就假定这个组件已经挂起，并采取诸如重启它之类的纠正动作。
aliases:
  - 看门狗
  - 计算机正常运行定时器
  - 死人开关
  - Watchdog
  - Computer Operating Properly Timer
  - Dead Man's Switch
tags:
  - fault-tolerance
  - embedded-systems
  - liveness
  - self-healing
related:
  - 监督树
  - 心跳
  - 超时
  - 健康端点监控
  - 任其崩溃
  - 快速失败
  - 稳态
---
# 看门狗定时器

## 概要

看门狗定时器是一个倒计时，它所保护的组件必须不断地重置它（“踢狗”或“喂狗”），作为它仍在取得进展的证明。如果组件挂起了、死锁了，或者在一个循环中空转，踢狗就会停止，定时器到期，而看门狗会采取一个固定的纠正动作，通常是一次重启。它捕获的是那些从不产生错误的失败：一切都只是停了下来的那种失败。

## 别名

看门狗（Watchdog）；在某些微控制器上的 COP（computer operating properly，计算机正常运行）定时器；死人开关（dead man's switch），类比于当司机松手时会让火车停下来的铁路控制装置。

## 意图

在不依赖组件自己注意到它的失败的情况下，检测出一个组件已经停止取得进展，并自动地迫使它回到一个已知的状态。

## 问题

一个仓库集成运行着一个 Node.js 工作者，它从一个数据库中拉取已支付的订单，并分批把它们导出到一个第三方仓库系统。它工作了好几个星期。然后，一个星期六，仓库 API 接受了一个 TCP 连接，却从不应答，而正在使用的 HTTP 客户端没有读取超时。工作者的 `await` 永远不会解决。没有异常，没有崩溃，没有日志行。进程在运行，它的内存是平稳的，它的 CPU 是空闲的，而一个会重启崩溃进程的进程管理器看不出任何问题。订单停止发货，直到一位客户在星期一投诉。

同样的形态到处都会出现。一个[嵌入式系统](https://en.wikipedia.org/wiki/Embedded_system)的固件循环在两个中断之间遇到了一次[死锁](https://en.wikipedia.org/wiki/Deadlock)。一个消费者阻塞在一个被一个已经死掉的线程所持有的锁上。一个针对一条格式错误的记录的紧密循环永远不会终止。在每一种情况下，组件都无法报告它自己的失败，因为报告需要的恰恰是它已经失去的那种进展。必须有某个位于卡住的代码路径之外的东西注意到这种沉默。

## 背景与制约因素

- **挂起是无声的。** 崩溃会产生退出码和栈追踪；挂起什么都不产生。基于退出的监督看不到它们。
- **一个卡住的组件无法诊断自己。** 任何与卡住的代码运行在同一个线程、循环或锁上的检查也都卡住了。
- **恢复必须是无条件的。** 如果系统处于一个未知的状态，最安全的动作通常是重置到一个已知的状态，而不是一次巧妙的修复。
- **超时并不是无处不在的。** 你应当在每一次远程调用上放置一个[超时](../超时/)，但你会遗漏一个，而某个库会隐藏另一个。看门狗是安全网之下的安全网。
- **错误的到期是代价高昂的。** 重启一个只是很慢的健康组件会丢弃工作，并且可能会造成它自己的中断。
- **看门狗必须比它所看守的东西更可靠。** 一个有着复杂逻辑的看门狗是又一个可能会失败的东西。

## 解决方案

在被保护的代码路径之外放置一个定时器，给它一个比组件正常周期宽裕得多的超时，并要求组件在每一次完成一个真正的工作单元时重置它。当定时器到期时，执行一个预先确定的、简单的动作。

参与者有：

- **被看守的组件**：被保护的循环、线程、进程或设备。
- **踢狗（或心跳）**：组件为了重置定时器而发送的信号。关键的设计规则是，踢狗必须是*进展*的证据。在一个批次完成之后踢狗，而不是从一个独立的后台定时器踢狗，因为后者会在主循环死锁时仍然欢快地继续踢狗。
- **看门狗**：倒计时及其超时。它运行在一个组件的失败无法触及的地方：一个单独的硬件电路、一个父进程、初始化系统或一个编排器。
- **到期动作**：在超时时发生的事情。在硬件中，它是一次处理器重置。在软件中，它通常是杀死并重启进程，有时会先捕获诸如核心转储或线程转储之类的诊断信息。

这个模式是有意地设计得很愚笨的。它不问组件*为什么*停止了。它只知道组件停止了，而一次重启是回到一个已知状态最廉价的路径，这与[任其崩溃](../任其崩溃/)背后的道理是一样的。

把它与它的相邻模式进行比较。一个[超时](../超时/)从内部为一个操作设定边界。一个[心跳](../心跳/)让一个分布式系统中的对等节点可以检测出一个节点已经消失了，以便它们可以绕过它进行路由。一个看门狗检测的是它所拥有的一个组件中缺乏进展，并重置那个组件。一个[监督树](../监督树/)重启那些退出的组件；一个看门狗把一次挂起变成一次退出，使监督者可以采取行动。

## 结构

```mermaid
sequenceDiagram
    participant W as Watched component
    participant D as Watchdog
    participant A as Expiry action
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    Note over W: hangs on a call with no timeout
    Note over D: 30 s pass with no kick
    D->>A: expire
    A->>W: kill and restart
    W->>D: kick (first batch after restart)
```

组件在每一个真正的工作单元之后踢狗。在它健康的时候，倒计时永远不会到达零。当它挂起时，踢狗停止了，而在超时之后，看门狗会调用到期动作，从头开始重启这个组件。看门狗根本不需要理解组件的逻辑。

## 示例

看门狗必须位于它所保护的事件循环之外：一个被阻塞的 Node.js 事件循环上的定时器永远不会触发，而一个只是在等待一个挂起的 Promise 的事件循环上的定时器，需要挂起的代码的合作才能做任何有用的事情。在这里，父进程就是看门狗，而导出器作为一个被派生出来的子进程运行，它在每一个完成的批次之后通过 IPC 通道发送一次踢狗。

```typescript
import { fork } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export interface WatchdogOptions {
  name: string;
  timeoutMs: number;
  onExpire: (silentForMs: number) => void;
  now?: () => number;
}

export class WatchdogTimer {
  private timer: NodeJS.Timeout | undefined;
  private lastKickAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: WatchdogOptions) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.kick();
  }

  kick(): void {
    this.lastKickAt = this.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.expire(), this.options.timeoutMs);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private expire(): void {
    this.timer = undefined;
    this.options.onExpire(this.now() - this.lastKickAt);
  }
}

interface KickMessage {
  type: "kick";
  exported: number;
}

function isKick(message: unknown): message is KickMessage {
  return typeof message === "object" && message !== null && (message as { type?: unknown }).type === "kick";
}
```

父进程派生出工作者，在子进程运行之后启动看门狗，并在看门狗到期时用 `SIGKILL` 杀死子进程。一个挂起的进程可能会忽略 `SIGTERM`，所以到期动作不会礼貌地询问。退出处理器以一个不断增长的延迟重启工作者，并在反复的到期之后放弃，使一个永久坏掉的依赖会产生一条告警，而不是一个无休止的重启循环。

```typescript
const WORKER = new URL("./order-export-worker.js", import.meta.url);
const MAX_EXPIRIES_PER_HOUR = 5;
const expiries: number[] = [];

function runExporter(restartDelayMs = 1_000): void {
  const child = fork(WORKER);
  let expired = false;

  const watchdog = new WatchdogTimer({
    name: "order-exporter",
    timeoutMs: 30_000, // normal batch takes 1 to 5 s
    onExpire: (silentForMs) => {
      expired = true;
      console.error(`order-exporter silent for ${silentForMs} ms; killing pid ${child.pid}`);
      child.kill("SIGKILL");
    },
  });

  child.once("spawn", () => watchdog.start());
  child.on("message", (message: unknown) => {
    if (isKick(message)) watchdog.kick();
  });

  child.once("exit", async (code, signal) => {
    watchdog.stop();
    const now = Date.now();
    if (expired) expiries.push(now);
    while (expiries.length > 0 && now - expiries[0]! > 3_600_000) expiries.shift();

    if (expiries.length >= MAX_EXPIRIES_PER_HOUR) {
      console.error("order-exporter keeps hanging; giving up and exiting for the platform to handle");
      process.exit(1);
    }
    console.warn(`order-exporter exited (code ${code}, signal ${signal}); restarting in ${restartDelayMs} ms`);
    await sleep(restartDelayMs);
    runExporter(Math.min(restartDelayMs * 2, 60_000));
  });
}

runExporter();
```

工作者只在一个批次被持久地导出之后才踢狗。一次什么都没有找到的空闲轮询也算作进展，因为循环完成了一个完整的周期。

```typescript
interface PaidOrder {
  id: string;
  sku: string;
  quantity: number;
}

declare function claimNextBatch(limit: number): Promise<PaidOrder[]>;
declare function exportToWarehouse(orders: PaidOrder[]): Promise<void>;
declare function markExported(orderIds: string[]): Promise<void>;

async function exporterMain(): Promise<never> {
  for (;;) {
    const batch = await claimNextBatch(100);
    if (batch.length > 0) {
      await exportToWarehouse(batch);
      await markExported(batch.map((order) => order.id));
    }
    // Kick only after a full cycle of real work.
    process.send?.({ type: "kick", exported: batch.length } satisfies KickMessage);
    if (batch.length === 0) await sleep(2_000);
  }
}
```

如果 `exportToWarehouse` 永远挂起，就不会有踢狗到达，而 30 秒之后父进程会杀死子进程并启动一个新的子进程。如果它抛出了异常，子进程会崩溃，而同一个退出处理器会重启它。一种机制覆盖了两种失败模式。

## 何时使用

- 一个组件可能会挂起而不崩溃：阻塞式 I/O、锁、第三方库、固件循环、长时间运行的消费者。
- 重启组件会让它回到一个良好的状态，而在途的工作可以安全地重做（被认领的作业、[幂等的](https://en.wikipedia.org/wiki/Idempotence)操作）。
- 没有人在实时地看守：无人值守的设备、夜间的批处理系统、远程的安装点。
- 你已经在监督退出，而你需要缺失的那一半：把无声的停滞变成监督者可以看到的退出。
- 你运行在一个廉价地提供看门狗的平台上：systemd 的 `WatchdogSec=`、Kubernetes 的存活探针、板载的硬件看门狗。

## 何时不使用

- 工作有着合理地没有上限或高度可变的持续时间（一份大报表、一次迁移），而你无法在其中定义一个合理的进展信号。重启它只会丢弃好几个小时的工作。
- 重启是不安全的：组件持有非幂等的、只应用了一半的副作用，而一次重启会让它们重复或被损坏。
- 你需要修复一次特定的缓慢调用。在那次调用上放置一个[超时](../超时/)；看门狗是一个兜底，而不是一个替代品。
- 你想知道一个远程对等节点是否存活，以便绕过它进行路由。那是一个[心跳](../心跳/)和故障检测，而不是一个看门狗。
- 挂起是确定性的（同一条记录总是会触发一个无限循环）。一个看门狗会永远重启进同一个挂起之中；转而隔离这个输入。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 检测出任何异常或退出码都无法揭示的无声挂起 | 一次放置不当的踢狗（来自一个后台定时器）恰恰会隐藏它本应捕获的那些挂起 |
| 恢复是自动的，并且不依赖于失败的组件 | 太短的超时会杀死健康但缓慢的工作；太长的超时会让中断持续下去 |
| 非常简单的机制，易于推理和信任 | 重启会丢失内存中的状态和在途的工作 |
| 覆盖了由任何原因导致的挂起，包括那些你没有预料到的 | 除非你对它们进行计数和告警，否则反复的到期可能会掩盖一个真正的缺陷 |
| 在每一个层面上都可用：硬件、初始化系统、编排器、父进程 | 为了让看门狗独立，增加了一个进程边界或外部依赖 |

核心矛盾在于检测速度与误报之间。超时必须比最慢的正常周期更长，并为垃圾回收停顿和负载尖峰留出余量，但又要足够短，使一次真正的挂起不会持续下去。度量周期时间的分布，把超时设定为一个高百分位的一个宽裕的倍数，并让周期更短、更均匀（更小的批次、每次调用的超时），使“缓慢”与“卡住”之间的差距扩大。

## 实现要点

- **从关键路径上踢狗。** 踢狗必须位于它所担保的工作之后。如果好几个循环必须全部都是健康的，就让每一个循环报告进展，并且只在自上一次踢狗以来它们全都报告过之后才踢狗。
- **独立性就是一切。** 看门狗不能与组件共享同一个故障域。在 Node.js 中，同一个进程中的一个定时器无法检测出一个被阻塞的事件循环；使用一个父进程、一个工作线程或者平台。
- **窗口式看门狗。** 有些硬件看门狗也会拒绝那些到达得*太早*的踢狗，这能捕获一个不断踢狗的失控循环。你可以通过检查一个最小间隔在软件中应用同样的思想。
- **在杀死之前捕获证据。** 如果可以的话，在到期时请求一个堆快照、线程转储或核心转储，使挂起可以在之后被诊断。
- **对到期进行计数。** 一次到期就是一个事故信号。输出一个指标，并在到期反复发生时进行升级（退出、呼叫某人），就像一个[监督树](../监督树/)使用重启强度那样。
- **就绪并不是存活。** 在 Kubernetes 中，一个存活探针是一个看门狗，它会重启容器；一个就绪探针只会把它从负载均衡中移除。不要让一个存活探针依赖于下游服务，否则一次数据库中断会重启每一个 Pod。参见[健康端点监控](../健康端点监控/)。
- **通过挂起进行测试。** 注入一个等待一个永远不会解决的 Promise 的故障，并断言看门狗会触发、进程会重启，而被认领的工作会被重试。

## 已知应用

- 微控制器和服务器基板管理控制器中的硬件看门狗定时器，它们会在固件停止踢狗时重置处理器。
- Linux 内核的看门狗 API（`/dev/watchdog`），它会在用户空间的守护进程停止写入设备时重启机器。
- systemd 的 `WatchdogSec=` 服务设置：服务必须在间隔之内通过 `sd_notify` 发送 `WATCHDOG=1`，否则 systemd 会把它视为失败，并应用它的重启策略。
- Kubernetes 的存活探针，它会重启那些停止应答的容器。
- Erlang 的 `heart` 模块，它从一个外部的端口程序监控 Erlang 运行时，并在心跳停止时重启它。
- NASA 1997 年的火星探路者着陆器，在那里一次优先级反转导致一个任务错过了它的截止时间，而一个看门狗式的检查触发了反复的系统重置；工程师们从地球上诊断出了它并进行了修补。

## 相关模式

- [监督树](../监督树/)：重启那些退出的组件；看门狗把挂起变成它可以看到的退出。
- [心跳](../心跳/)：一个分布式系统中对等节点之间的存活信号，用于检测失败并触发故障转移，而不是重置发送方。
- [超时](../超时/)：从内部为一个操作设定边界；当一个超时缺失时，看门狗是外层的兜底。
- [健康端点监控](../健康端点监控/)：为外部检查暴露健康状况，常常由一个类似看门狗的存活探针来使用。
- [任其崩溃](../任其崩溃/)：共享同一个思想，即重置到一个已知的状态胜过修复一个未知的状态。
- [快速失败](../快速失败/)：一个快速失败的组件很少需要一个看门狗；一个可能会挂起的组件则总是需要。
- [稳态](../稳态/)：让一个系统在无人值守的情况下保持运行，而看门狗让这变得切实可行。

## 参考文献与延伸阅读

- Wikipedia，“Watchdog timer”。<https://en.wikipedia.org/wiki/Watchdog_timer>
- Jack Ganssle，“Great Watchdog Timers For Embedded Systems”，The Ganssle Group。一份关于设计真正能捕获失败的看门狗的实用指南。
- Linux 内核文档，“The Linux Watchdog driver API”。<https://docs.kernel.org/watchdog/watchdog-api.html>
- systemd 文档，`systemd.service`（参见 `WatchdogSec=`）。<https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html>
- systemd 文档，`sd_notify`。<https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html>
- Kubernetes 文档，“Configure Liveness, Readiness and Startup Probes”。<https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Erlang/OTP 文档，`heart`。<https://www.erlang.org/doc/apps/kernel/heart.html>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。介绍了被阻塞的线程以及遏制它们的稳定性模式。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
