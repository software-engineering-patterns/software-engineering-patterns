---
title: 主动对象
slug: 主动对象
category: concurrency
kind: pattern
summary: 给一个对象它自己的控制线程和一个请求队列，使调用方异步地调用它的方法并得到一个 future，而对象一次一个地运行这些方法。
aliases:
  - 并发对象
  - Concurrent Object
tags:
  - concurrency
  - asynchronous
  - posa2
  - futures
related:
  - 监视器对象
  - future-与-promise
  - actor-模型
  - 命令模式
  - 代理模式
  - 生产者-消费者
  - 半同步-半异步
  - 线程池
---
# 主动对象

## 概要

主动对象把调用一个方法与运行它分离开来。一个代理把每一次调用转换为一个请求对象，把它放进一个队列，并立即交给调用方一个 future。一个在对象自己的控制线程上运行的调度器从队列中取出请求，并针对真实的实现一次一个地执行它们，所以实现永远不需要锁。

## 别名

并发对象（Concurrent Object），这是 POSA2 中列出的别名。许多 Actor 库也把它们的 Actor 描述为主动对象。

## 意图

把方法调用与方法执行解耦，使客户端可以并发地调用一个对象而不会阻塞，同时对象在它自己的线程中顺序地处理这些调用，并且可以决定运行它们的顺序。

## 问题

设想一家在线商店的库存服务。结账、退货柜台、仓库扫描应用以及一个夜间补货作业都会改变同样的 SKU 的库存水平。每一个操作都会读取当前的数量，检查一条规则（“永远不要卖到零以下”、“为市场订单保留五件”），把新的数量写入数据库，并发布一个事件。

在一个多线程的运行时中，两个结账可能会在同一时刻读到“还剩 3 件”，并且都卖出 2 件。在 Node.js 中，你可能会认为单线程能保护你，但它不能：每一个操作都会等待数据库写入，而在它等待期间，另一个操作会运行并读取旧的数量。无论哪种方式，你都有了一个[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。

显而易见的修复方法是在每一个方法周围加一把锁。这一直有效，直到方法变得有意思起来。对一件缺货商品的预留应当等待补货作业，而不是失败。请求路径上的调用方不应当在数据库缓慢时阻塞。而每一个新的方法都是又一个有人可能会忘记加锁、或者以错误的顺序加两把锁的地方。

你想要的是让库存表现得像柜台后面的一位办事员：每个人都递上一张请求单并拿到一张取件凭证，而办事员按照他自己选择的顺序处理这些请求单。

## 背景与制约因素

- **调用方不应当阻塞。** 请求处理器希望发起工作然后继续做其他事情，稍后再收取结果。
- **状态应当保持简单。** 如果拥有库存水平的代码可以假定在它运行时没有其他东西会触及状态，它就更容易编写和测试。
- **有些调用必须等待一个条件。** 一次预留可能需要等到库存到达，而这种等待不应当阻碍不相关的调用。
- **顺序很重要，但并不总是先到先得。** 补货应当插队到正在等待它们的预留之前。
- **并发是有开销的。** 每次调用一个队列、一个调度器和一次上下文切换的代价，比一次直接的方法调用更高。

## 解决方案

把对象拆分为一个调用方所看到的公共界面和一个完成工作的私有引擎，并用一个队列把它们连接起来。

参与者有：

- **代理**：暴露与真实对象相同的方法。每一个方法把它的参数打包成一个方法请求，把它放入队列，并返回一个 [future](https://en.wikipedia.org/wiki/Futures_and_promises)（在 TypeScript 中是一个 `Promise`）。它是经典意义上的一个[代理模式](../代理模式/)。
- **方法请求**：一个[命令模式](../命令模式/)对象，它持有调用的参数、一个说明这次调用现在是否可以运行的守卫，以及运行它的代码。
- **激活列表**：待处理的方法请求的队列。
- **调度器**：在主动对象的控制线程中运行。它反复地从激活列表中挑选一个可运行的请求（其守卫为真的请求）并执行它。
- **仆人**：真实的实现。只有调度器会调用它，一次一个请求，所以它持有普通的、未同步的状态。
- **Future**：调用方对最终结果或错误的句柄。

守卫正是让这不仅仅是一个类前面的队列的东西。一个前置条件为假的方法请求会留在列表上，而之后的请求会运行，并且调度器会在每一次状态变化之后再次检查它。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Proxy
    participant A as Activation list
    participant S as Scheduler
    participant V as Servant
    C->>P: reserve(order, sku, qty)
    P->>A: enqueue(MethodRequest)
    P-->>C: Promise
    S->>A: take next runnable request
    A-->>S: MethodRequest (guard true)
    S->>V: reserve(order, sku, qty)
    V-->>S: reservation id
    S-->>C: resolve Promise
```

一旦代理把请求放入了队列，客户端的调用就会返回。从那时起，客户端只持有一个 future。拥有仆人的调度器把守卫通过的请求从队列中取出，依次运行它们，并兑现每一个 future。守卫失败的请求会留在队列中，直到之后的某个请求改变了仆人的状态。

## 示例

这个示例在一个异步调度器循环中串行化库存操作。仆人的方法会等待数据库写入，而调度器会等待每一个操作完成之后才开始下一个，所以没有任何两个操作会交错进行。预留可以选择等待库存到达。

```typescript
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Runnable {
  readonly name: string;
  canRun(): boolean;
  run(): Promise<void>;
  fail(reason: unknown): void;
}

class MethodRequest<T> implements Runnable {
  private readonly result = deferred<T>();

  constructor(
    readonly name: string,
    private readonly body: () => Promise<T>,
    private readonly guard: () => boolean = () => true,
  ) {}

  get promise(): Promise<T> {
    return this.result.promise;
  }

  canRun(): boolean {
    return this.guard();
  }

  async run(): Promise<void> {
    try {
      this.result.resolve(await this.body());
    } catch (error) {
      this.result.reject(error);
    }
  }

  fail(reason: unknown): void {
    this.result.reject(reason);
  }
}

export class QueueFullError extends Error {}

class Scheduler {
  private readonly activationList: Runnable[] = [];
  private wake: (() => void) | undefined;
  private stopped = false;
  private readonly loop: Promise<void>;

  constructor(private readonly capacity: number) {
    this.loop = this.dispatch();
  }

  submit<T>(request: MethodRequest<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error("scheduler stopped"));
    if (this.activationList.length >= this.capacity) {
      return Promise.reject(new QueueFullError(`${request.name}: activation list full`));
    }
    this.activationList.push(request);
    this.nudge();
    return request.promise;
  }

  // Re-check guards, for example after a deadline passes.
  nudge(): void {
    this.wake?.();
    this.wake = undefined;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.nudge();
    await this.loop;
    for (const pending of this.activationList.splice(0)) {
      pending.fail(new Error("scheduler stopped"));
    }
  }

  private async dispatch(): Promise<void> {
    while (!this.stopped) {
      const index = this.activationList.findIndex((r) => r.canRun());
      if (index >= 0) {
        const [next] = this.activationList.splice(index, 1);
        await next!.run(); // one request at a time, even across awaits
        continue;
      }
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }
}

interface StockStore {
  saveLevel(sku: string, quantity: number): Promise<void>;
  saveReservation(orderId: string, sku: string, quantity: number): Promise<string>;
}

export class InsufficientStockError extends Error {}

// The servant: plain state, no locks.
class InventoryServant {
  private readonly levels = new Map<string, number>();

  constructor(private readonly store: StockStore) {}

  available(sku: string): number {
    return this.levels.get(sku) ?? 0;
  }

  async restock(sku: string, quantity: number): Promise<number> {
    const next = this.available(sku) + quantity;
    await this.store.saveLevel(sku, next);
    this.levels.set(sku, next);
    return next;
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<string> {
    const current = this.available(sku);
    if (current < quantity) {
      throw new InsufficientStockError(`${sku}: wanted ${quantity}, have ${current}`);
    }
    await this.store.saveLevel(sku, current - quantity);
    this.levels.set(sku, current - quantity);
    return this.store.saveReservation(orderId, sku, quantity);
  }
}

// The proxy: the only thing callers see.
export class Inventory {
  constructor(
    private readonly servant: InventoryServant,
    private readonly scheduler: Scheduler,
  ) {}

  restock(sku: string, quantity: number): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("restock", () => this.servant.restock(sku, quantity)),
    );
  }

  reserve(orderId: string, sku: string, quantity: number, waitMs = 0): Promise<string> {
    const deadline = Date.now() + waitMs;
    if (waitMs > 0) setTimeout(() => this.scheduler.nudge(), waitMs);
    return this.scheduler.submit(
      new MethodRequest(
        "reserve",
        () => this.servant.reserve(orderId, sku, quantity),
        // Run when stock is there, or when it is time to give up and fail.
        () => this.servant.available(sku) >= quantity || Date.now() >= deadline,
      ),
    );
  }

  available(sku: string): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("available", async () => this.servant.available(sku)),
    );
  }

  shutdown(): Promise<void> {
    return this.scheduler.stop();
  }
}

export function createInventory(store: StockStore): Inventory {
  return new Inventory(new InventoryServant(store), new Scheduler(10_000));
}
```

下面是它的使用方式。两个结账争夺最后的几件商品，而一个缺货订单等待片刻之后到达的补货。

```typescript
const store: StockStore = {
  async saveLevel() {
    await new Promise((r) => setTimeout(r, 20)); // simulated database latency
  },
  async saveReservation(orderId) {
    return `res-${orderId}`;
  },
};

const inventory = createInventory(store);
await inventory.restock("SKU-BLUE-MUG", 3);

const results = await Promise.allSettled([
  inventory.reserve("A-100", "SKU-BLUE-MUG", 2),
  inventory.reserve("A-101", "SKU-BLUE-MUG", 2),          // fails: only 1 left
  inventory.reserve("A-102", "SKU-BLUE-MUG", 4, 5_000),   // waits for stock
  (async () => {
    await new Promise((r) => setTimeout(r, 100));
    return inventory.restock("SKU-BLUE-MUG", 10);
  })(),
]);

console.log(results.map((r) => r.status)); // fulfilled, rejected, fulfilled, fulfilled
console.log(await inventory.available("SKU-BLUE-MUG")); // 7
await inventory.shutdown();
```

仆人在 `reserve` 的中间等待一次 20 毫秒的写入，而这恰恰是一个朴素的异步类会让第二次预留读到陈旧库存的地方。在这里它不会，因为调度器在当前请求完成之前不会开始下一个请求。缺货订单（`A-102`）在其他工作运行期间一直待在激活列表上，而补货的到来让它的守卫变为真。

## 何时使用

- 许多调用方在一个有状态的组件上调用操作，而你希望这个组件的代码可以像单线程那样编写。
- 调用方应当得到一个 future 而不是阻塞，例如一个必须保持响应的 UI 线程，或者一个有着它自己的超时的请求处理器。
- 有些操作有着之后可能会变为真的前置条件，而你希望它们在不阻塞其他操作的情况下等待。
- 你希望用一个策略（优先级、公平性、截止时间）来控制执行顺序，而不是谁先抢到锁谁就先执行。
- 这个对象包装了一个只能从一个线程触及的资源，例如一个 UI 工具包、一个硬件设备或者一个非线程安全的客户端库。

## 何时不使用

- 操作很短，而竞争很少。一个[监视器对象](../监视器对象/)或一把简单的锁的代价，远远低于每次调用一个队列和一次上下文切换。
- 调用方需要立即得到结果，而无论如何都会在下一行就等待那个 future；你增加了延迟，却什么也没有得到。
- 工作是 CPU 密集型的并且可以并行化。一个主动对象一次运行一个请求；改为使用一个[线程池](../线程池/)或[分叉-合并](../分叉-合并/)。
- 你需要许多独立的组件，它们各自串行化自己的状态并相互发送消息。那是带有监督和寻址的[Actor 模型](../actor-模型/)，而不是一个手工构建的主动对象。
- 状态存在于一个已经提供了事务或[乐观并发控制](../乐观并发控制/)的数据库中；在内存中进行串行化重复了那项工作，并且一旦你运行两个实例它就会失效。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 仆人代码不需要锁，并且易于推理 | 每一次调用都要为分配、排队以及一次线程或任务跳转付出代价 |
| 调用方永远不会在仆人上阻塞 | 结果稍后才到达；调用方必须异步地处理 future 和错误 |
| 守卫让调用可以在不阻塞其他调用的情况下等待前置条件 | 一个永远不会变为真的守卫会让一个请求永远留在队列中，除非你添加截止时间 |
| 调度器可以应用排序策略 | 一个调度器是一个吞吐量上限和一个单一的竞争点 |
| 易于单独地、同步地测试仆人 | 调试更困难：调用栈在队列处就中断了 |

核心矛盾在于对象内部的简单性与它边缘处的代价之间。把所有的同步都移到一个队列中，让仆人变得轻而易举地正确，但现在每一个调用方都要处理异步，而队列变成了瓶颈。当复杂的、有状态的逻辑的正确性比每一次调用的延迟更有价值时，使用一个主动对象，并为激活列表设定一个上限，使大量涌入的调用方会被拒绝，而不是无限制地排队。

## 实现要点

- **为激活列表设定上限。** 一个无界的队列会隐藏过载，直到内存耗尽。像 `QueueFullError` 那样用一个清晰的错误进行拒绝，并让调用方应用[减载](../减载/)或者进行退避。
- **给守卫设定截止时间。** 一个没有超时的受守卫请求就是一个等待发生的泄漏。示例在一个截止时间过去时会推动调度器，使请求可以运行并干净地失败。
- **扫描可运行的请求是 O(n) 的。** 对于几百个排队的请求，这没有问题。对于更多的请求，为每一个守卫条件保留单独的队列，并只重新检查那些可能受到一次状态变化影响的队列。
- **真正的线程。** 在 Java 或 C++ 中，调度器在一个专用的线程上运行，而激活列表是一个线程安全的队列。在 JavaScript 中，你可以把仆人放在一个 worker（`worker_threads` 或一个 Web Worker）中，并把 `postMessage` 用作激活列表，这以复制参数为代价，增加了与调用方之间真正的并行性。
- **不要从仆人中回调代理并等待它。** 调度器正忙于运行当前的请求，所以嵌套的请求永远无法开始：一种自死锁。
- **直接测试仆人。** 它是一个普通的类；同步地对它的规则进行单元测试，并为顺序和守卫行为保留几个集成测试。

## 已知应用

- Lavender 和 Schmidt 根据这个模式在通信网关以及 ACE（ADAPTIVE Communication Environment）C++ 框架中的使用描述了它，该框架提供了用于构建主动对象的 `ACE_Task` 和 `ACE_Activation_Queue`。
- Android 的 `Looper` 和 `Handler` 把一个线程变成一个主动对象：其他线程把消息投递给处理器，而 looper 在它自己的线程上运行它们。
- 诸如 Swing（`SwingUtilities.invokeLater`）和 WPF（`Dispatcher.InvokeAsync`）之类的 UI 工具包让 UI 线程成为一个拥有所有组件状态的主动对象。
- 诸如 Akka 和 Microsoft Orleans 之类的 Actor 运行时推广了这个思想：每一个 Actor 都是一个带有邮箱和单一逻辑线程的主动对象。

## 相关模式

- [监视器对象](../监视器对象/)：同步的替代方案。调用方在它们自己的线程上、在一把锁之下运行方法，而不是把它交给对象的线程。
- [Future 与 Promise](../future-与-promise/)：每一个主动对象方法返回的结果句柄。
- [命令模式](../命令模式/)：方法请求是一个带有守卫的命令对象。
- [代理模式](../代理模式/)：这个模式中面向客户端的那一半。
- [Actor 模型](../actor-模型/)：许多只通过消息进行通信的主动对象，带有寻址和监督。
- [生产者-消费者](../生产者-消费者/)：激活列表是一个只有单个消费者的生产者-消费者队列。
- [半同步-半异步](../半同步-半异步/)：常常把主动对象用作异步和同步两半之间的排队层。
- [线程池](../线程池/)：当请求相互独立、而你想要的是并行而不是串行化时，你会求助的东西。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 5 章介绍了主动对象。
- R. Greg Lavender 和 Douglas C. Schmidt，“Active Object: An Object Behavioral Pattern for Concurrent Programming”，载于 *Pattern Languages of Program Design 2*，John Vlissides、James Coplien 和 Norman Kerth（编），Addison-Wesley，1996 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/Act-Obj.pdf>
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。<https://jcip.net/>
- Android Developers，“Looper”API 参考。<https://developer.android.com/reference/android/os/Looper>
- Node.js 文档，“Worker threads”。<https://nodejs.org/api/worker_threads.html>
- Wikipedia，“Active object”。<https://en.wikipedia.org/wiki/Active_object>
