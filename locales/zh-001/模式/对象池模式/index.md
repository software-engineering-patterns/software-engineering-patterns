---
title: 对象池模式
slug: 对象池模式
category: object-oriented-design
kind: pattern
summary: 维护一组数量有限、已初始化、可复用的对象，按需借出，使代价高昂的创建很少发生，存活对象的数量也永远不会超过上限。
aliases:
  - 资源池
  - 池化
  - Resource Pool
  - Pooling
tags:
  - creational
  - performance
  - resource-management
related:
  - 连接池
  - 线程池
  - 享元模式
  - 资源获取即初始化
  - 舱壁
  - 背压
  - 延迟初始化
  - 过早优化
---
# 对象池模式

## 概要

对象池预先或在首次需要时创建代价高昂的对象，在客户端请求时借出一个，并在客户端用完后收回，以便下一个客户端复用它。它限制了这类对象同时存在的数量，并在所有对象都在使用中时让客户端等待，或者快速失败。数据库连接池是最为人熟知的例子，而这个通用模式适用于任何代价高昂、可复用、可互换的资源。

## 别名

资源池（Resource Pool）、池化（Pooling）。Mark Grand 在 *Patterns in Java* 中以对象池（Object Pool）之名收录了它；Michael Kircher 和 Prashant Jain 在 *Pattern-Oriented Software Architecture, Volume 3* 中把它的通用形式描述为池化（Pooling）。

## 意图

通过复用那些创建代价高昂或数量有限的对象，而不是每次使用都创建和销毁一个，来提升性能并控制资源的使用。

## 问题

一个财务服务通过驱动一个无头浏览器来渲染发票 PDF。每次渲染都需要一个浏览器页面：启动一个页面大约需要 300 毫秒和 100 MB 内存，而在一个已经预热的页面上渲染一张发票只需要 40 毫秒。到了月末，这个服务要成批地渲染 50,000 张发票。

第一个实现为每张发票启动一个页面，用完后关闭它。渲染时间主要被启动所占据，大约 90% 的时间被浪费了。更糟糕的是，没有任何东西限制并发：一批 200 个并行请求启动了 200 个页面，容器耗尽了内存，编排器杀掉了它，丢失了所有正在进行中的渲染。

团队尝试只保留一个共享的页面。吞吐量随之崩溃，因为现在每次渲染都要排在其他渲染之后，而且一个租户的发票偶尔会带上上一个租户的渲染所遗留下来的字体和 cookie。

这个服务需要的是少量固定数目的预热页面，每个页面一次只供一次渲染使用，在两次使用之间被清理，崩溃时被替换，此外还需要一个队列，用来容纳在所有页面都忙碌时到达的请求。

## 背景与制约因素

- **创建的代价高昂。** 构造过程涉及进程启动、网络握手、身份验证或大块内存分配，其代价远远超过使用对象的代价。
- **对象可以复用且可以互换。** 经过重置之后，任何一个空闲实例都能同样好地服务于任何客户端。
- **资源是有限的。** 数据库允许 100 个连接，许可证允许 8 个席位，内存允许 4 个浏览器页面。
- **需求是突发的。** 如果没有上限，高峰期会创建出比系统所能承受的更多的对象。
- **复用有泄漏状态的风险。** 一个没有清理干净就被归还的对象，可能会把一个客户端的数据暴露给下一个客户端。
- **借用者会忘记归还。** 每个池都必须能够在客户端崩溃、超时或根本不释放的情况下存活下来。

## 解决方案

在对象创建之前放置一个池。客户端请求池获取一个对象，而不是自己构造一个，并在用完后通过释放把它交还。池把空闲对象保存在一个列表中，只在低于最大数量时才创建新对象，并在所有对象都在使用中时让调用者等待（带有超时）。在释放时，池重置这个对象，然后要么直接把它交给一个正在等待的调用者，要么把它放回空闲列表。未能通过校验的对象会被销毁并替换。

参与者包括：

- **池（Pool）**：拥有空闲列表、已借出集合、等待队列和数量上限。暴露 `acquire`、`release` 和 `close`，通常还有一个保证释放的 `use(fn)` 辅助方法。
- **工厂（Factory）**：知道如何创建、重置、校验和销毁被池化的类型，从而让池本身保持通用。
- **可复用对象（Reusable object）**：代价高昂、可以互换的资源，例如连接、页面或缓冲区。
- **客户端（Client）**：为一个工作单元借用一个对象，并及时归还它。

池不是缓存。缓存把键映射到特定的值，任意数量的读取者都可以共享同一个条目；池中的对象是可以互换的，并且每个对象一次只借给一个客户端。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Pool
    participant F as Factory
    C->>P: acquire()
    alt idle object available and valid
        P-->>C: idle object
    else under max size
        P->>F: create()
        F-->>P: new object
        P-->>C: new object
    else pool exhausted
        P-->>P: queue caller until release or timeout
    end
    C->>C: do work
    C->>P: release(object)
    P->>F: reset(object)
    alt a caller is waiting
        P-->>C: hand object to waiting caller
    else
        P->>P: return to idle list
    end
```

在客户端看来只有两次调用：获取和释放。在它们背后，池要做出三个决定：获取时是复用、创建还是等待；释放时是重置后转交、放回空闲列表还是销毁。工厂隔离了所有与特定资源相关的东西。

## 示例

一个通用的、基于 promise 的池。它限制对象的总数，让调用者带着超时排队，在借出和归还时进行校验，在两次使用之间进行重置，并替换损坏的对象，以免等待者被困住。

```typescript
interface PoolFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
  validate?(resource: T): boolean;
  reset?(resource: T): Promise<void> | void;
}

interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
}

interface Waiter<T> {
  resolve(resource: T): void;
  reject(error: unknown): void;
}

class PoolTimeoutError extends Error {
  override name = "PoolTimeoutError";
}

class PoolClosedError extends Error {
  override name = "PoolClosedError";
}

class ObjectPool<T> {
  private readonly idle: T[] = [];
  private readonly borrowed = new Set<T>();
  private readonly waiters: Waiter<T>[] = [];
  private creating = 0;
  private closed = false;

  constructor(private readonly factory: PoolFactory<T>, private readonly options: PoolOptions) {}

  async acquire(): Promise<T> {
    if (this.closed) throw new PoolClosedError("pool is closed");

    while (this.idle.length > 0) {
      const candidate = this.idle.pop()!;
      if (this.isValid(candidate)) return this.lend(candidate);
      await this.factory.destroy(candidate);
    }

    if (this.borrowed.size + this.creating < this.options.max) return this.lend(await this.createOne());

    return this.waitForRelease();
  }

  async release(resource: T): Promise<void> {
    if (!this.borrowed.delete(resource)) throw new Error("resource is not borrowed from this pool");
    try {
      await this.factory.reset?.(resource);
    } catch {
      return this.replace(resource);
    }
    if (this.closed || !this.isValid(resource)) return this.replace(resource);

    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(this.lend(resource));
    else this.idle.push(resource);
  }

  async use<R>(work: (resource: T) => Promise<R>): Promise<R> {
    const resource = await this.acquire();
    try {
      return await work(resource);
    } finally {
      await this.release(resource);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new PoolClosedError("pool is closed"));
    await Promise.all(this.idle.splice(0).map((r) => this.factory.destroy(r)));
  }

  get stats() {
    return { idle: this.idle.length, borrowed: this.borrowed.size, waiting: this.waiters.length };
  }

  private isValid(resource: T): boolean {
    return this.factory.validate?.(resource) ?? true;
  }

  private lend(resource: T): T {
    this.borrowed.add(resource);
    return resource;
  }

  private async createOne(): Promise<T> {
    this.creating++;
    try {
      return await this.factory.create();
    } finally {
      this.creating--;
    }
  }

  // Destroy a broken object; if someone is waiting, build its replacement for them.
  private async replace(resource: T): Promise<void> {
    await this.factory.destroy(resource);
    const waiter = this.closed ? undefined : this.waiters.shift();
    if (!waiter) return;
    try {
      waiter.resolve(this.lend(await this.createOne()));
    } catch (error) {
      waiter.reject(error);
    }
  }

  private waitForRelease(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new PoolTimeoutError(`no resource free within ${this.options.acquireTimeoutMs} ms`));
      }, this.options.acquireTimeoutMs);
      const waiter: Waiter<T> = {
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      this.waiters.push(waiter);
    });
  }
}
```

发票服务为它的渲染页面提供一个工厂，并且从不直接构造页面：

```typescript
interface RenderPage {
  readonly crashed: boolean;
  render(html: string): Promise<Uint8Array>;
  clearState(): Promise<void>; // drop cookies, storage, and per-tenant fonts
  close(): Promise<void>;
}

interface Invoice {
  id: string;
  tenantId: string;
  html: string;
}

// Starts a headless browser page; roughly 300 ms and 100 MB each.
declare function openRenderPage(): Promise<RenderPage>;

const pages = new ObjectPool<RenderPage>(
  {
    create: () => openRenderPage(),
    destroy: (page) => page.close(),
    validate: (page) => !page.crashed,
    reset: (page) => page.clearState(),
  },
  { max: 4, acquireTimeoutMs: 10_000 },
);

async function renderInvoice(invoice: Invoice): Promise<Uint8Array> {
  return pages.use((page) => page.render(invoice.html));
}

declare const monthEndBatch: Invoice[];

// 500 invoices at once, never more than 4 pages alive.
const pdfs = await Promise.all(monthEndBatch.slice(0, 500).map(renderInvoice));
console.log(pdfs.length, pages.stats); // 500 { idle: 4, borrowed: 0, waiting: 0 }

// On shutdown:
await pages.close();
```

这四个页面只需支付一次启动代价，等待队列吸收了突发流量，`clearState` 让各个租户相互隔离，而一个崩溃的页面会被替换，而不是被交给下一个调用者。

## 何时使用

- 对象的创建代价高昂（进程启动、TLS 和身份验证握手、大块本机内存分配），而重置的代价很低。
- 有一个外部限制规定了最多可以存在多少个：数据库连接数上限、许可证席位、文件句柄、GPU 上下文。
- 你需要限制针对某个下游系统的并发，使多余的请求等待，而不是压垮它。
- 一个实时循环（游戏、音频引擎、可视化）分配并丢弃大量短命对象，而性能剖析表明垃圾回收的停顿导致了掉帧。
- 被池化的对象可以互换，并且可以恢复到一个已知的干净状态。

## 何时不使用

- 对象很廉价。现代的内存分配器和分代垃圾回收器让短命的小对象几乎没有成本；池化它们会增加簿记工作和缺陷，而且常常会让速度变慢。这是典型的[过早优化](../过早优化/)。
- 对象无法被可靠地重置。复用一个带有旧状态的对象，是一个随时可能爆发的正确性和安全性缺陷。
- 已经有一个成熟的库为你池化了这种资源。使用你的数据库驱动的[连接池](../连接池/)或你的平台的[线程池](../线程池/)，而不是自己编写。
- 你想让许多客户端同时共享同一个不可变对象。那是[享元模式](../享元模式/)；池提供的是对可变对象的独占使用。
- 你需要按键查找值。那是缓存，而不是池。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 创建代价只需支付一次，并在多次使用中摊销 | 客户端必须可靠地释放；泄漏最终会耗尽池 |
| 硬性上限保护了内存和下游系统 | 在负载之下，等待空闲对象会增加延迟 |
| 突发流量被队列吸收，而不是让进程崩溃 | 如果重置不完整，脏对象可能在客户端之间泄漏数据 |
| 更少的内存分配减轻了垃圾回收的压力 | 空闲对象即使不被使用，也会占用内存和远程资源 |
| 有一个地方可以增加健康检查、指标和限制 | 确定大小很难：太小会限制吞吐量，太大则会让上限形同虚设 |

核心矛盾在于复用与隔离之间。池的每一项好处都来自于随着时间推移把同一个对象交给不同的客户端，而池的每一个缺陷也都源于同一个事实：泄漏的状态、泄漏的对象，或者一个被传递下去的损坏对象。只在创建确实代价高昂、或者资源受到外部限制时才使用池，把重置逻辑放在工厂中使其无法被跳过，并用一个 `use` 辅助方法让释放自动进行，这样就没有哪个客户端需要记住它。

## 实现要点

- **让释放自动进行。** 暴露一个带有 `try`/`finally` 的 `use(fn)` 辅助方法，或者返回一个可以配合 TypeScript 的 `await using` 声明和 `Symbol.asyncDispose` 使用的句柄。这就是把[资源获取即初始化](../资源获取即初始化/)应用于借用。
- **获取时始终设置超时。** 无限期的等待会把一次泄漏变成一次挂起。以一个清晰的错误快速失败，并把这个错误当作向调用者发出的[背压](../背压/)信号。
- **在借出时校验，而不仅仅是在归还时。** 远程连接会在空闲时断开。在借出时做一次廉价的检查，并对那些会随时间老化的对象运行周期性的空闲检查，或设置最大生命周期。
- **根据测量确定大小。** 从外部限制和下游系统的容量出发，而不是从传入请求的数量出发。对于数据库来说，小池子的性能往往优于大池子，因为数据库本身的核心数是有限的。
- **为每个依赖使用单独的池。** 每个下游系统一个池，可以防止一个缓慢的依赖耗尽其他依赖的资源，这就是[舱壁](../舱壁/)模式。
- **延迟创建或者急切预热。** 示例按需创建对象，这就是[延迟初始化](../延迟初始化/)。在启动时预热最少数量的对象，可以消除第一个请求的延迟，代价是启动变慢。
- **检测泄漏。** 在获取时记录调用栈或请求标识，并记录被持有时间超过阈值的对象。大多数生产环境中的池都以“泄漏检测”设置的形式提供这一功能。
- **暴露指标。** 空闲数、借出数、等待数、等待时间和创建失败次数，能告诉你池何时太小，或者某个依赖何时不健康。

## 已知应用

- 数据库连接池，例如面向 Java 的 HikariCP，以及 node-postgres 中的 `Pool` 类。
- .NET 中用于可复用缓冲区的 `ArrayPool<T>`，以及 ASP.NET Core 中用于通用对象的 `Microsoft.Extensions.ObjectPool`。
- Go 的 `sync.Pool`，一个垃圾回收器随时可以清空的临时对象池，标准库用它来管理缓冲区。
- Apache Commons Pool，好几个连接池背后的通用 Java 池化库。
- 游戏引擎池化子弹、粒子和敌人，以避免在游戏过程中分配内存，正如 Robert Nystrom 在 *Game Programming Patterns* 中所描述的那样。

## 相关模式

- [连接池](../连接池/)：最常见的特化，用于数据库连接和网络连接。
- [线程池](../线程池/)：池化工作线程，并增加一个任务队列；你提交的是工作，而不是借用一个对象。
- [享元模式](../享元模式/)：让许多客户端同时共享不可变对象；池则一次只把可变对象借给一个客户端。
- [资源获取即初始化](../资源获取即初始化/)：把释放与作用域绑定在一起，使借用者不会忘记它。
- [舱壁](../舱壁/)：使用相互独立、有上限的池，在各个依赖之间隔离故障。
- [背压](../背压/)：一个耗尽的池是向上游调用者发出的天然背压信号。
- [延迟初始化](../延迟初始化/)：池常常延迟地创建其成员，直到达到最大数量。
- [过早优化](../过早优化/)：未经测量就池化廉价对象的陷阱。

## 参考文献与延伸阅读

- Mark Grand，*Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*，Wiley，1998 年。把对象池列为一种创建型模式。
- Michael Kircher 和 Prashant Jain，*Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*，Wiley，2004 年。与延迟获取（Lazy Acquisition）、急切获取（Eager Acquisition）、租借（Leasing）和驱逐器（Evictor）一起描述了池化。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“Object Pool”。<https://gameprogrammingpatterns.com/object-pool.html>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 6 条“Avoid creating unnecessary objects”告诫不要池化轻量级对象。
- Microsoft，“Object reuse with ObjectPool in ASP.NET Core”。<https://learn.microsoft.com/en-us/aspnet/core/performance/objectpool>
- Microsoft，`ArrayPool<T>` 类参考。<https://learn.microsoft.com/en-us/dotnet/api/system.buffers.arraypool-1>
- Go 标准库，`sync.Pool` 文档。<https://pkg.go.dev/sync#Pool>
- HikariCP 项目及其维基文章“About Pool Sizing”。<https://github.com/brettwooldridge/HikariCP>
- Wikipedia，“Object pool pattern”。<https://en.wikipedia.org/wiki/Object_pool_pattern>
