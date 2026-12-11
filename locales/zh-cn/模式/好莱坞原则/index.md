---
title: 好莱坞原则
slug: 好莱坞原则
category: principles
kind: principle
summary: “别打电话给我们，我们会打给你”：让框架或更高层的组件决定你的代码何时运行，而不是由你的代码驱动流程。
aliases:
  - 别打电话给我们
  - 我们会打给你
  - Don't call us
  - we'll call you
tags:
  - frameworks
  - inversion-of-control
  - callbacks
  - object-oriented-design
related:
  - 控制反转
  - 模板方法模式
  - 依赖注入
  - 依赖倒置原则
  - 观察者模式
  - 插件模式
  - 事件循环
  - 告诉而非询问
---
# 好莱坞原则

## 概要

好莱坞原则可以用选角经纪人对一位满怀希望的演员说的那句话来概括：“别打电话给我们，我们会打给你。”低层的组件不会向上伸手去驱动系统。相反，它们让自己处于可用状态（通过实现一个钩子、注册一个处理器或覆写一个步骤），由更高层的组件在合适的时候调用它们。它是[控制反转](https://en.wikipedia.org/wiki/Inversion_of_control)在日常中的面貌，也是区分框架与库的东西。

## 表述

别打电话给我们，我们会打给你。用设计的术语来说：让高层组件控制低层组件何时以及如何被调用，并防止低层组件向上调用高层组件。

## 起源

这个说法被用于软件，出现在 Richard E. Sweet 1985 年的论文“The Mesa Programming Environment”中，描述了施乐的 Mesa 开发环境如何调用工具，而不是由工具驱动环境。图形用户界面工具包让每一位程序员都熟悉了这个思想：你不会编写一个轮询鼠标的循环，而是注册一个点击处理器，由工具包的[事件循环](../事件循环/)来调用它。

Ralph Johnson 和 Brian Foote 1988 年的论文“Designing Reusable Classes”把同样的反转描述为面向对象框架的决定性特性：框架掌握着主要的控制流，并调用由应用程序提供的方法。Martin Fowler 把“控制反转”这个术语追溯到了那篇论文。Gamma、Helm、Johnson 和 Vlissides 所著的 *Design Patterns* 一书（1994 年）在讨论[模板方法模式](../模板方法模式/)时提到了这条原则，为它赢得了最广泛的读者：基类中的一个模板方法调用由子类覆写的操作，而永远不会反过来。*Head First Design Patterns* 后来在同一章中把好莱坞原则作为一条独立的、有名字的设计原则来介绍。

## 解释

在普通的库使用中，你的代码说了算。你调用 `parseCsv(text)`，得到一个结果，然后决定下一步做什么。控制流从你的代码进入库，然后再返回。

好莱坞原则针对一类特定的组件把这一点反转了过来。框架拥有流程：它决定一个请求何时到达、一个测试何时运行、一个定时作业何时触发、一个组件何时渲染。你的代码填充那些变化的部分，然后等待被调用。有三种常见的机制来传递这次调用：

- **子类钩子。** 一个基类定义算法，并调用抽象的或可覆写的步骤，就像在模板方法中那样。
- **回调和处理器。** 你把一个函数或对象传给框架，由框架在某个事件发生时调用它，就像在[观察者模式](../观察者模式/)中，或者在向一个 HTTP 路由器注册的[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))中那样。
- **生命周期接口。** 你实现一个诸如 `start`、`stop` 或 `handle` 的接口，由一个容器按照规定的顺序调用这些方法，就像在[插件模式](../插件模式/)架构中那样。

究竟为什么要反转控制？因为一个程序中困难的、重复的部分通常就是控制流：调度、重试、并发、错误处理、资源清理、生命周期步骤的顺序。如果每一个组件都驱动它自己的流程，那么每一个组件都会重新实现这些部分，而且各有细微的差别。当框架拥有流程并调用组件时，困难的部分只写一次，每一个组件都继承了它们。

还有第二个好处：依赖的方向。一个向上调用框架的低层组件必须了解框架的内部，而框架也必须了解它，这就形成了一个循环。一个只实现一个钩子的低层组件只知道一个狭窄的接口，而框架也只知道那个接口。这就是为什么这条原则经常与[依赖倒置原则](../依赖倒置原则/)一起被提及，尽管它们是不同的思想。

对这些相邻的概念加以精确区分是值得的，因为这些术语常常被混为一谈：

- **控制反转**是一般性的现象：由别的东西来决定你的代码何时运行。[控制反转](../控制反转/)条目讲解了它的机制。好莱坞原则是要求你以这种方式构建组件的设计指导原则。
- **[依赖注入](../依赖注入/)**是一种更窄的反转：由别的东西来决定你的对象接收哪些协作者。它反转的是依赖的创建和连接，而不是调用的流程。
- **[依赖倒置原则](../依赖倒置原则/)**关乎源代码依赖的方向（双方都依赖于抽象），而不是在运行时谁调用谁。

## 示例

一家物流公司运行着几十个定时的后台作业：同步承运商的费率、让被放弃的购物车过期、发送发货提醒。在第一个设计中，每一个作业都驱动它自己的循环。

```typescript
// Each job controls its own flow: timing, locking, retries, logging.
async function syncCarrierRatesForever(): Promise<void> {
  while (true) {
    const lock = await acquireLock("sync-carrier-rates");
    if (lock) {
      try {
        await syncRates();
      } catch (e) {
        console.log("failed", e); // and no retry, unlike the cart job
      } finally {
        await lock.release();
      }
    }
    await new Promise((r) => setTimeout(r, 15 * 60_000));
  }
}

declare function acquireLock(name: string): Promise<{ release(): Promise<void> } | null>;
declare function syncRates(): Promise<void>;
```

每一个作业都有一份循环、锁处理和错误处理的副本，而每一份副本都略有不同。干净地关闭是不可能的，因为没有人能够停止这些循环。

运用好莱坞原则，作业只声明它们做什么。一个运行器拥有调度、加锁、重试、超时、指标和关闭，并在每一个作业到期时调用它。

```typescript
interface JobContext {
  readonly runId: string;
  readonly signal: AbortSignal;
  log(message: string, fields?: Record<string, unknown>): void;
}

interface ScheduledJob {
  readonly name: string;
  readonly everyMs: number;
  readonly maxAttempts: number;
  run(context: JobContext): Promise<void>; // the only thing a job must provide
}

interface Lock { release(): Promise<void> }
interface LockService { tryAcquire(name: string, ttlMs: number): Promise<Lock | null> }

class JobRunner {
  #jobs: ScheduledJob[] = [];
  #timers = new Map<string, ReturnType<typeof setInterval>>();
  #shutdown = new AbortController();

  constructor(private readonly locks: LockService) {}

  register(job: ScheduledJob): void {
    this.#jobs.push(job);
  }

  start(): void {
    for (const job of this.#jobs) {
      const timer = setInterval(() => void this.#invoke(job), job.everyMs);
      this.#timers.set(job.name, timer);
    }
  }

  stop(): void {
    this.#shutdown.abort();
    for (const timer of this.#timers.values()) clearInterval(timer);
    this.#timers.clear();
  }

  // The framework calls the job; the job never calls the framework's control flow.
  async #invoke(job: ScheduledJob): Promise<void> {
    const lock = await this.locks.tryAcquire(job.name, job.everyMs);
    if (!lock) return; // another instance is running it

    const runId = crypto.randomUUID();
    const context: JobContext = {
      runId,
      signal: AbortSignal.any([this.#shutdown.signal, AbortSignal.timeout(job.everyMs)]),
      log: (message, fields) => console.log(JSON.stringify({ job: job.name, runId, message, ...fields })),
    };

    try {
      for (let attempt = 1; attempt <= job.maxAttempts; attempt++) {
        try {
          await job.run(context);
          context.log("succeeded", { attempt });
          return;
        } catch (error) {
          context.log("attempt failed", { attempt, error: String(error) });
          if (context.signal.aborted || attempt === job.maxAttempts) throw error;
        }
      }
    } catch {
      context.log("gave up");
    } finally {
      await lock.release();
    }
  }
}

// Application code: jobs say what to do, not when or how.
declare function fetchCarrierRates(signal: AbortSignal): Promise<Array<{ carrier: string; cents: number }>>;
declare function saveRates(rates: Array<{ carrier: string; cents: number }>): Promise<void>;
declare const lockService: LockService;

const syncCarrierRates: ScheduledJob = {
  name: "sync-carrier-rates",
  everyMs: 15 * 60_000,
  maxAttempts: 3,
  async run({ signal, log }) {
    const rates = await fetchCarrierRates(signal);
    await saveRates(rates);
    log("rates updated", { count: rates.length });
  },
};

const runner = new JobRunner(lockService);
runner.register(syncCarrierRates);
runner.start();
process.once("SIGTERM", () => runner.stop());
```

增加一个作业现在只需要编写 `run`。加锁、重试、超时、结构化日志和优雅关闭在每一个作业中都是一致的，因为它们存在于一个地方。作业只知道狭窄的 `JobContext` 接口；它无法伸手进入运行器的定时器，也不需要这样做。

## 何时使用

- 构建一个许多团队都会去扩展的框架、运行时或平台时：网页服务器、作业运行器、测试运行器、UI 工具包、插件宿主。
- 横切性的控制流（调度、重试、事务、生命周期顺序）在许多组件中重复出现时。
- 组件要响应那些它们无法预测其时机的事件时，例如用户输入、传入的消息或定时器的滴答。
- 你想要强制执行一个算法的骨架，同时让特定的步骤可以变化时，就像模板方法那样。
- 你需要在不改变协调它们的代码的情况下增加、移除或替换组件时。

## 何时不使用

- 简单的、线性的程序和脚本，在那里几次直接的调用比注册和回调更清晰。
- 应当由调用者驱动的工具代码：解析器、格式化器、数学辅助函数。它们是库，并且应当保持为库。
- 当反转的流程会把重要的顺序或业务逻辑藏进没有人能读懂的框架配置中时。
- 当你只有一个实现，并且没有任何增加更多实现的现实前景时。一个只有一个客户端的框架常常是[夸夸其谈的通用性](../夸夸其谈通用性/)。
- 当调试比可扩展性更重要时，例如在一个小团队的关键路径上，穿过框架代码的冗长调用栈会拖慢所有人。

## 应用该原则

1. **找出重复的控制流。** 寻找在各个组件之间复制的循环、重试块、生命周期序列和错误处理。
2. **把那个流程移进一个协调者中**（一个基类、一个运行器、一个分派器），并让它留在那里。
3. **定义一个狭窄的钩子。** 暴露协调者所调用的最小接口，例如 `run(context)` 或 `handle(event)`。传入一个上下文对象，而不是让组件反过来伸手进入协调者。
4. **不要让组件向上调用。** 如果一个组件需要一项框架服务，就通过上下文或者[依赖注入](../依赖注入/)提供它，而不是通过导入协调者。
5. **记录调用顺序。** 框架的使用者无法在他们自己的代码中看到流程，所以生命周期图和清晰的名字（`beforeEach`、`onShutdown`）很重要。
6. **让反转的流程可以被测试。** 提供一种在测试中直接调用单个钩子的方式，就像示例中允许用一个伪造的上下文调用 `syncCarrierRates.run` 那样。

## 误用与局限

反转的控制让代码更难跟踪。当一切都是回调时，阅读单个文件已经无法告诉你会发生什么，以及按什么顺序发生。这是框架的经典代价，它会随着钩子的数量以及它们的注册有多“神奇”（注解、命名约定、类路径扫描）而增长。

深层嵌套的回调是它们自己的问题：当一个顺序工作流程的每一步都被表达为“完成时回调我”时，就会出现[回调地狱](../回调地狱/)。Promise 和 `async`/`await` 恢复了可读的、线性的流程，而无需放弃框架对事情何时开始的控制。

这条原则还诱使团队过早地构建框架。一个带有复杂生命周期规则、只有一个使用者的自制框架，比三个普通的函数还要糟糕。在重复出现之后再提取协调者，而不是之前（参见[三次法则](../三次法则/)）。

最后，“我们会打给你”依赖于框架可靠地、按照记录在案的顺序进行调用。当它做不到时，使用者就会编写从侧面调用框架的变通办法，反转也就瓦解了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 共享的控制流只写一次，并且行为一致 | 通过阅读应用程序代码来追踪流程更加困难 |
| 组件保持小巧，专注于它们自己的行为 | 必须学习框架的规则和生命周期 |
| 低层代码只依赖于狭窄的钩子，这减少了耦合 | 调用栈和调试会穿过框架代码 |
| 容易增加、移除或替换组件 | 存在只有一个客户端的过早框架的风险 |
| 横切关注点（超时、重试、日志记录）得到了强制执行 | 过度使用会导致大量回调、支离破碎的代码 |

核心矛盾在于控制与理解之间。把流程的控制权交给框架，消除了重复，并强制了一致性，但它把“发生了什么”的故事移出了你正在阅读的代码。在流程确实是共享的、稳定的地方反转控制，让钩子保持狭窄并命名良好，并让简单的顺序逻辑保留为普通的调用。

## 相关模式

- [控制反转](../控制反转/)：一般性的机制；好莱坞原则是要求使用它的设计规则。
- [模板方法模式](../模板方法模式/)：基于类的形式，由一个基类调用子类覆写的步骤。
- [依赖注入](../依赖注入/)：反转的是由谁提供协作者，而不是由谁驱动流程。
- [依赖倒置原则](../依赖倒置原则/)：支配源代码依赖的方向；常常一起使用。
- [观察者模式](../观察者模式/)：订阅者等待被通知，而不是轮询主题。
- [插件模式](../插件模式/)：扩展实现一个接口，由宿主调用它们。
- [事件循环](../事件循环/)：在事件到达时调用你的处理器的运行时机制。
- [告诉而非询问](../告诉而非询问/)：另一种反转，关乎决策住在哪里，而不是由谁驱动流程。

## 参考文献与延伸阅读

- Richard E. Sweet，“The Mesa Programming Environment”，*ACM SIGPLAN Notices*，第 20 卷第 7 期，1985 年，第 216–229 页。
- Ralph E. Johnson 和 Brian Foote，“Designing Reusable Classes”，*Journal of Object-Oriented Programming*，第 1 卷第 2 期，1988 年。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。参见“Template Method”。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly，2020 年。参见模板方法一章。
- Martin Fowler，“InversionOfControl”，martinfowler.com，2005 年。<https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。<https://martinfowler.com/articles/injection.html>
- Wikipedia，“Inversion of control”。<https://en.wikipedia.org/wiki/Inversion_of_control>
- Wikipedia，“Software framework”。<https://en.wikipedia.org/wiki/Software_framework>
