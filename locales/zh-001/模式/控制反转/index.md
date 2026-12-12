---
title: 控制反转
slug: 控制反转
category: object-oriented-design
kind: pattern
summary: 让一个框架或容器掌管控制流，并在恰当的时刻调用你的代码，而不是由你的代码一步步地调用一个库。
aliases:
  - IoC
  - 好莱坞原则
  - Hollywood Principle
tags:
  - frameworks
  - callbacks
  - extensibility
  - decoupling
related:
  - 依赖注入
  - 好莱坞原则
  - 模板方法模式
  - 服务定位器模式
  - 观察者模式
  - 插件模式
  - 事件循环
  - 依赖倒置原则
---
# 控制反转

## 概要

控制反转（IoC）颠倒了谁说了算。在普通的代码中，你的程序按照它选择的顺序调用库函数。在 IoC 之下，由框架运行主循环，并在某件事发生时通过回调、可覆盖的方法或已注册的处理器来调用你的代码。你的代码提供会变化的部分；框架提供不变的流程。

## 别名

IoC，以及[好莱坞原则](../好莱坞原则/)（“不要给我们打电话，我们会打给你”）。Martin Fowler 把这个术语追溯到 Ralph Johnson 和 Brian Foote 1988 年的论文“Designing Reusable Classes”，而把好莱坞式的说法追溯到 Richard Sweet 关于 Mesa 编程环境的一篇论文。

## 意图

把一个应用的通用流程（何时开始、下一步做什么、如何处理故障、何时停止）移到可复用的代码中，并让特定于应用的代码在定义好的扩展点上接入这个流程。

## 问题

你的团队运行着十几个后台工作进程。每一个都在发送发票、同步库存或者让购物车过期。每一个都被写成了一个带有自己循环的脚本：

```typescript
while (true) {
  const msg = await queue.receive("invoices");
  if (!msg) { await sleep(1_000); continue; }
  try {
    await sendInvoice(JSON.parse(msg.body));
    await queue.ack(msg);
  } catch (err) {
    console.error(err);
    // retry? dead-letter? nobody remembers what this worker does
  }
}
```

每一份副本都略有不同。一个会永远重试，一个从不重试，还有一个在成功后忘了确认，于是会重新处理每一条消息。它们都无法在收到 `SIGTERM` 时干净地关闭，所以部署会丢掉正在进行中的工作。增加指标意味着要编辑十二个循环。每个工作进程中有意思的部分（如何处理一条发票消息）只有五行，却被埋在五十行人人都要重写、却没人能写得完全正确的管道代码之中。

管道代码应当只写一次。问题在于，那五行有意思的代码如何在它内部运行。

## 背景与制约因素

- **流程相同，步骤不同。** 接收、解码、处理、确认、重试和关闭，在所有工作进程中都是一样的；只有“处理”在变化。
- **控制流是缺陷藏身之处。** 重试、超时、顺序和关闭都很微妙。把它们集中起来，就能一处修复、处处生效。
- **应用开发者应当专注于领域逻辑。** 他们不应为了发送一张发票而去理解队列协议。
- **扩展点必须是稳定的。** 一旦许多团队都接入了一个框架，修改回调契约的代价就会很高。
- **反转的流程更难追踪。** 当框架调用你时，你无法从上到下地阅读程序；你需要了解框架的生命周期。
- **调试会跨越一条边界。** 栈跟踪从框架内部开始，而调用的顺序写在文档里，而不是摆在眼前。

## 解决方案

把流程以框架的形式写一次，并定义调用应用代码的扩展点。应用注册或提供它的代码；框架决定何时调用它。这就是库与[软件框架](https://en.wikipedia.org/wiki/Software_framework)之间的关键区别：你调用库，而框架调用你。

实现这种反转有好几种机制，IoC 就是它们共同之处的名称：

- **回调和处理器**：你传入一个函数，或者一个实现了某个接口的对象，框架在事件发生时调用它。这是 TypeScript 中最常见的形式，从 `addEventListener` 到 HTTP 路由处理器都是如此。参见[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))。
- **子类化钩子**：框架在一个基类中定义一个算法，由你覆盖其中的步骤，这就是[模板方法模式](../模板方法模式/)。
- **事件循环和观察者**：框架拥有一个[事件循环](../事件循环/)，并把事件分派给已注册的[观察者模式](../观察者模式/)。
- **依赖注入**：由一个容器控制你的对象的创建和装配，而不是由你的对象创建它们的协作者。这就是[依赖注入](../依赖注入/)，它是 IoC 应用于获取依赖时的一种更狭窄的形式。
- **插件**：宿主发现并加载你的模块，然后调用它的入口点，就像[插件模式](../插件模式/)中那样。

参与者包括：

- **框架（宿主）**：拥有主循环或生命周期，以及围绕它们的各项策略。
- **扩展点**：框架所调用的契约，例如一个接口、一个回调类型或者一个抽象方法。
- **应用组件**：你的代码，实现扩展点。
- **注册**：组件抵达框架的方式（构造函数参数、`register()` 调用、装饰器、配置或自动发现）。

## 结构

```mermaid
sequenceDiagram
    participant Main as Application main
    participant Runner as JobRunner (framework)
    participant Queue
    participant Handler as InvoiceHandler (your code)
    Main->>Runner: register("invoices", handler)
    Main->>Runner: start()
    loop until stopped
        Runner->>Queue: receive()
        Queue-->>Runner: message
        Runner->>Handler: handle(payload, context)
        Handler-->>Runner: resolved or thrown
        Runner->>Queue: ack() or retry / dead-letter
    end
    Main->>Runner: stop() on SIGTERM
    Runner->>Runner: drain in-flight jobs
```

应用对框架进行两次调用：注册和启动。此后，箭头就朝着另一个方向了。运行器拥有循环，决定何时调用处理器，解释结果，并施行重试和确认策略。处理器从来看不到队列，也从不决定它返回之后会发生什么。

## 示例

框架一方定义扩展点和生命周期。处理器接收一个已解码的负载和一个小小的上下文；其余的一切都是运行器的工作。

```typescript
interface QueueMessage { id: string; body: string; attempt: number }

interface Queue {
  receive(topic: string, waitMs: number): Promise<QueueMessage | undefined>;
  ack(topic: string, id: string): Promise<void>;
  retryLater(topic: string, id: string, delayMs: number): Promise<void>;
  deadLetter(topic: string, id: string, reason: string): Promise<void>;
}

export interface JobContext {
  attempt: number;
  signal: AbortSignal;
  log(message: string): void;
}

export interface JobHandler<T> {
  decode(body: string): T;
  handle(payload: T, ctx: JobContext): Promise<void>;
  maxAttempts?: number;
}

export class JobRunner {
  readonly #handlers = new Map<string, JobHandler<unknown>>();
  readonly #stop = new AbortController();
  readonly #loops: Promise<void>[] = [];

  constructor(private readonly queue: Queue) {}

  register<T>(topic: string, handler: JobHandler<T>): this {
    this.#handlers.set(topic, handler as JobHandler<unknown>);
    return this;
  }

  start(): void {
    for (const [topic, handler] of this.#handlers) {
      this.#loops.push(this.#run(topic, handler));
    }
  }

  async stop(): Promise<void> {
    this.#stop.abort();
    await Promise.all(this.#loops); // let in-flight jobs finish
  }

  async #run(topic: string, handler: JobHandler<unknown>): Promise<void> {
    const signal = this.#stop.signal;
    while (!signal.aborted) {
      const msg = await this.queue.receive(topic, 5_000);
      if (!msg) continue;

      const ctx: JobContext = {
        attempt: msg.attempt,
        signal,
        log: (m) => console.log(`[${topic}:${msg.id}] ${m}`),
      };
      try {
        await handler.handle(handler.decode(msg.body), ctx);
        await this.queue.ack(topic, msg.id);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        if (msg.attempt >= (handler.maxAttempts ?? 5)) {
          await this.queue.deadLetter(topic, msg.id, reason);
        } else {
          await this.queue.retryLater(topic, msg.id, 2 ** msg.attempt * 1_000);
        }
      }
    }
  }
}
```

应用一方现在只剩下领域逻辑。它实现扩展点，并把它交给框架：

```typescript
interface InvoiceRequested { orderId: string; customerEmail: string; totalCents: number }

interface InvoiceService {
  render(orderId: string, totalCents: number): Promise<Uint8Array>;
  email(to: string, pdf: Uint8Array, signal: AbortSignal): Promise<void>;
}

class SendInvoiceHandler implements JobHandler<InvoiceRequested> {
  readonly maxAttempts = 3;
  constructor(private readonly invoices: InvoiceService) {}

  decode(body: string): InvoiceRequested {
    const data = JSON.parse(body) as Partial<InvoiceRequested>;
    if (!data.orderId || !data.customerEmail || typeof data.totalCents !== "number") {
      throw new Error("malformed InvoiceRequested message");
    }
    return data as InvoiceRequested;
  }

  async handle(msg: InvoiceRequested, ctx: JobContext): Promise<void> {
    const pdf = await this.invoices.render(msg.orderId, msg.totalCents);
    await this.invoices.email(msg.customerEmail, pdf, ctx.signal);
    ctx.log(`invoice sent for ${msg.orderId} (attempt ${ctx.attempt})`);
  }
}

// main.ts
declare const queue: Queue;
declare const invoiceService: InvoiceService;

const runner = new JobRunner(queue)
  .register("invoices", new SendInvoiceHandler(invoiceService));

runner.start();
process.once("SIGTERM", () => void runner.stop().then(() => process.exit(0)));
```

注意有什么东西被移走了。带退避的重试、死信处理、确认和优雅关闭，现在都只存在于一个地方，而且对每一个工作进程都是正确的。可以通过用一个伪上下文直接调用 `handle` 来对处理器进行单元测试。而且因为 `SendInvoiceHandler` 通过它的构造函数接收 `InvoiceService`，这个示例也展示了更狭窄的 IoC 形式，即依赖注入，舒适地栖身于更宽泛的 IoC 之中。

## 何时使用

- 许多组件共享同样的生命周期或控制流（请求处理、作业处理、UI 事件、测试执行），只在少数几个步骤上有所不同。
- 流程涉及重试、顺序、并发限制、事务或关闭之类的微妙策略，它们应当只实现一次，并且要实现正确。
- 你在构建一个框架、SDK 或平台，供其他团队在不修改它的情况下进行扩展。
- 程序本质上是响应式的：它等待事件（HTTP 请求、消息、点击、定时器）并对它们做出响应。
- 你希望应用代码能够脱离驱动它的基础设施进行测试。

## 何时不使用

- 流程是某一个程序独有的，不太可能被复用。一个平铺直叙、从上到下的脚本，比一个自制的框架更容易阅读和调试。
- 控制流本身就是业务逻辑（一个带有分支规则的特定多步骤对账过程）。把它藏在框架之中，会让读者最需要看到的东西变得模糊；应把它写成一个直接的[事务脚本](../事务脚本/)或者一个显式的工作流程。
- 你只需要以不同的方式获取依赖。那是[依赖注入](../依赖注入/)或[服务定位器模式](../服务定位器模式/)；你不需要反转整个流程。
- 你的团队并不掌控、也不理解框架的生命周期。一个陌生的框架以没有文档说明的顺序调用你的代码，会产生“魔法般”的缺陷。
- 性能要求对调度和内存分配进行严格的控制，而一个通用框架会把这种控制拿走。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通用流程及其困难的策略只需编写和修复一次 | 程序的流程是隐式的；你必须了解框架的生命周期才能跟上它 |
| 应用代码很小，专注于领域，易于测试 | 栈跟踪和调试都从不是你写的代码内部开始 |
| 组件之间保持一致（每个工作进程都以同样的方式重试） | 扩展点约束着你；任何框架没有预料到的东西都会很别扭 |
| 新的组件可以接入，而不必修改框架 | 修改一个扩展点契约会影响到每一个插件和团队 |
| 能在架构层面而不仅仅是函数层面实现复用 | 很容易过度设计：为一个用例构建一个“框架” |

核心矛盾在于控制的复用与控制的可见性之间。框架通过把流程从你手中拿走，让正确的事情自动发生，而这恰恰也让程序在出问题时更难追踪。在流程真正通用、并且被充分理解的地方反转控制，让扩展点保持少量并有文档说明，并把领域决策留在你的代码中，而不是放进框架的配置里。

## 实现要点

- **让扩展点保持狭窄。** 单个 `handle(payload, ctx)` 方法，比一个带有十个可覆盖钩子的基类更容易保持稳定。
- **对于钩子，优先使用组合而不是继承。** 回调接口和被注入的处理器，比一个很深的[模板方法模式](../模板方法模式/)层次结构更容易测试和组合。当框架确实需要一个固定的算法骨架时，再使用子类钩子。
- **传入一个上下文对象。** 通过一个显式参数而不是全局变量，把处理器需要从框架获得的东西（尝试次数、取消信号、日志记录器）交给它们。向上下文中增加字段，不会破坏处理器的签名。
- **为错误和取消定义契约。** 说明当处理器抛出异常、挂起或忽略一个 `AbortSignal` 时会发生什么。大多数框架缺陷都是生命周期缺陷。
- **把生命周期以序列的形式写进文档。** 一张说明调用了什么、以什么顺序、在哪条故障路径上的图，对用户的帮助比 API 参考页面更大。
- **不要把 IoC 等同于 DI 容器。** Fowler 在 2004 年写下那篇为依赖注入命名的文章，恰恰是因为“IoC 容器”这个说法太含糊了：每个框架都以某种方式反转了控制。用 IoC 指代一般性的思想，用 DI 指代依赖装配这一特定情形。
- **两边都要测试。** 把处理器当作普通对象直接测试。用会抛出异常、会挂起、会成功的伪处理器来测试框架，以证明它的各项策略。

## 已知应用

- Express、ASP.NET Core 和 Spring MVC 等 Web 框架拥有 HTTP 服务器循环，并调用你的路由处理器和中间件。
- UI 工具包和浏览器 DOM 运行一个事件循环，并调用已注册的监听器；React 在它决定渲染时调用你的组件。
- 测试运行器（JUnit、xUnit、Jest、`node:test`）发现你的测试函数并调用它们，在每个测试前后还有初始化和清理钩子。
- Servlet 容器通过 `init`、`service` 和 `destroy` 回调管理 servlet 的生命周期。
- Spring、Angular、NestJS 和 .NET 的通用主机，把由框架驱动的生命周期与依赖注入容器结合在一起。
- 操作系统为信号处理程序和中断服务程序反转了控制。

## 相关模式

- [依赖注入](../依赖注入/)：应用于依赖的创建和装配的 IoC。
- [好莱坞原则](../好莱坞原则/)：“不要给我们打电话，我们会打给你”这一设计原则，即 IoC 的口号形式。
- [模板方法模式](../模板方法模式/)：通过继承实现的 IoC；基类调用你所覆盖的步骤。
- [服务定位器模式](../服务定位器模式/)：获取依赖时 DI 的替代方案；它反转得更少，因为你的代码仍然要主动索取。
- [观察者模式](../观察者模式/)：一种常见的 IoC 机制；主题在事件发生时调用已注册的观察者。
- [插件模式](../插件模式/)：宿主通过一个定义好的扩展点加载并调用你的代码。
- [事件循环](../事件循环/)：JavaScript 和 UI 框架中大多数 IoC 背后的运行时结构。
- [依赖倒置原则](../依赖倒置原则/)：一个名字相似、但含义不同的概念；它关注的是源代码依赖的方向，而不是控制流的方向。

## 参考文献与延伸阅读

- Ralph E. Johnson 和 Brian Foote，“Designing Reusable Classes”，*Journal of Object-Oriented Programming*，1(2)，1988 年。关于调用应用代码的框架的早期讨论。
- Martin Fowler，“InversionOfControl”，martinfowler.com bliki，2005 年。简述了这个术语和好莱坞原则的历史。<https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。<https://martinfowler.com/articles/injection.html>
- Richard E. Sweet，“The Mesa Programming Environment”，*ACM SIGPLAN Notices*，1985 年。Fowler 认为“好莱坞法则”的说法源自于它。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。模板方法，以及关于框架与工具包之别的讨论。
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。<https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Wikipedia，“Inversion of control”。<https://en.wikipedia.org/wiki/Inversion_of_control>
- Spring Framework 参考文档，“Introduction to the Spring IoC Container and Beans”。<https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
