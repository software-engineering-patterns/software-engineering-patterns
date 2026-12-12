---
title: 策略化锁
slug: 策略化锁
category: concurrency
kind: pattern
summary: 让一个组件的同步机制成为一个可插拔的参数，使同样的代码可以根据它的使用方式，不带锁、带一个互斥锁或者带一个读写锁运行。
aliases: []
tags:
  - posa2
  - locking
  - synchronization
  - policy
related:
  - 策略模式
  - 作用域锁
  - 线程安全接口
  - 读写锁
  - 空对象模式
  - 监视器对象
  - 依赖注入
---
# 策略化锁

## 概要

策略化锁把锁从一个组件的源代码中取出来，并把它作为一个参数传入。组件在它被给予的任何锁策略上调用“为读取而获取”和“为写入而获取”，而由调用方决定这意味着一个空操作、一个互斥锁、一个读写锁，还是某种更特别的东西。这样，一个实现就可以服务于单线程的工具、高度并发的服务器以及测试，而不会出现日渐偏离的副本。

## 意图

把一个组件的同步机制参数化，使它可以针对它实际将要面对的并发进行配置，同时为它的功能逻辑只保留一个单一的实现。

## 问题

一个支付平台把外汇汇率保存在一个键值存储中，每种货币一个键。一个小的 `ExchangeRateTable` 组件包装了那个存储：`convert` 读取两个汇率并计算一个金额，`replaceAll` 写入一个包含 160 种货币的新快照，一次一个键。因为每一次存储调用都是异步的，一次在 `replaceAll` 中途开始的 `convert` 可能会读到一个新的欧元汇率和一个旧的日元汇率，并产生一个从来没有人报过价的兑换结果。在结账服务中，它每分钟兑换数千个金额，而一个刷新作业每隔几分钟运行一次，那种不一致是一个真实的缺陷。

团队的第一个修复是在 `ExchangeRateTable` 内部加一个互斥锁。这让结账变得正确了，但现在兑换要相互等待，尽管读取与读取之间从不冲突，于是结账的 p99 延迟上升了。与此同时，财务团队的夜间对账作业从一个单独的顺序循环中使用同一个组件，却要为一把它从来都不需要的锁付出代价。有人提议为批处理作业做一个副本 `ExchangeRateTableUnsafe`，另一个人提议为结账做一个带读写锁的 `ExchangeRateTableRW`。现在有了三个版本的兑换算术，而下一次舍入修复只会落到其中一个上。

在每一种情况下，功能逻辑都是一样的。只有同步是不同的，而它的不同取决于*部署上下文*，而不是业务规则。

## 背景与制约因素

- **一个组件，好几种并发上下文。** 同样的代码在一个单线程的批处理、一个繁忙的并发服务器以及单元测试中运行。
- **加锁是有代价的。** 不需要的锁会增加延迟和竞争；错误种类的锁（在共享就足够的地方使用独占）会浪费并发性。
- **重复的逻辑会偏离。** 只在加锁上有所不同的副本，一旦其中一个得到了其他副本错过的缺陷修复，就会产生分歧。
- **同步是一个正确性的问题。** 选择“不加锁”必须是由某个知道这个组件不会被共享的人做出的深思熟虑的决定。
- **锁的获取必须保持安全。** 无论策略是什么，释放仍然必须在每一条退出路径上发生。
- **间接性不是免费的。** 一把可插拔的锁增加了一个接口和一个构造函数参数，在某些语言中还会增加少量的运行时开销。

## 解决方案

定义一个锁策略接口，它描述组件所需要的操作（通常是为读取进行的共享获取和为写入进行的独占获取），并返回一个释放锁的守卫。通过组件的构造函数给它一个锁策略，并在每一个临界区周围把它与[作用域锁](../作用域锁/)一起使用。提供一组具体的策略：

- **空锁**：获取和释放什么也不做。它是用于同步的[空对象模式](../空对象模式/)，在组件被限制在一个任务或线程中时使用。
- **互斥锁**：每一次获取都是独占的。
- **读写锁**：读取共享，写入排斥所有人；参见[读写锁](../读写锁/)。
- **特化的锁**：递归锁、文件锁、工作者线程之间基于共享内存的锁，或者用于测试的带插桩的锁。

参与者有：

- **组件**：带有临界区的代码，针对锁策略接口只编写一次。
- **锁策略**：用于获取守卫的接口。
- **具体锁策略**：空锁、互斥锁、读写锁以及其他。
- **守卫**：在作用域退出时释放锁的对象，所以释放不依赖于策略。
- **配置者**：为组件的每一次使用挑选一个策略的客户端或组合根。

这是特化到同步上的[策略模式](../策略模式/)，而这种特化很重要。一个行为上的策略改变的是一个组件计算*什么*。一个锁策略则完全不能改变组件计算的东西；它只改变哪些交错是可能的。这就是为什么每一个策略都必须遵守同样的契约：一个读守卫排斥写入者，一个写守卫排斥所有人，而空锁只有在不可能发生任何交错时才是合法的。

## 结构

```mermaid
classDiagram
    class ExchangeRateTable {
        -store: RateStore
        -lock: LockStrategy
        +convert(amount, from, to)
        +replaceAll(snapshot)
    }
    class LockStrategy {
        <<interface>>
        +acquireRead() Guard
        +acquireWrite() Guard
    }
    class NullLock
    class MutexLock
    class ReadWriteLock
    class Guard {
        <<Disposable>>
        +[Symbol.dispose]()
    }
    ExchangeRateTable --> LockStrategy : uses
    LockStrategy <|.. NullLock
    LockStrategy <|.. MutexLock
    LockStrategy <|.. ReadWriteLock
    LockStrategy ..> Guard : returns
```

`ExchangeRateTable` 只知道 `LockStrategy` 接口。在每一个临界区中，它请求一个读守卫或写守卫，并用一个 `using` 声明持有它。组合根决定传入哪一个具体策略：在结账服务中是一个 `ReadWriteLock`，在夜间作业中是一个 `NullLock`。

## 示例

首先是锁策略。每一个都返回一个 `Disposable` 守卫，要么直接返回，要么通过一个 promise 返回，所以组件总是可以写 `using guard = await lock.acquireRead()`。

```typescript
export interface LockStrategy {
  readonly name: string;
  acquireRead(): Disposable | Promise<Disposable>;
  acquireWrite(): Disposable | Promise<Disposable>;
}

function guardFor(release: () => void): Disposable {
  let held = true;
  return {
    [Symbol.dispose]() {
      if (!held) return;
      held = false;
      release();
    },
  };
}

// For components confined to a single task: no synchronization at all.
export class NullLock implements LockStrategy {
  readonly name = "none";
  private static readonly guard: Disposable = { [Symbol.dispose]() {} };
  acquireRead(): Disposable {
    return NullLock.guard;
  }
  acquireWrite(): Disposable {
    return NullLock.guard;
  }
}

// Every acquisition is exclusive.
export class MutexLock implements LockStrategy {
  readonly name = "mutex";
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async acquireRead(): Promise<Disposable> {
    return this.acquireWrite();
  }

  async acquireWrite(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    return guardFor(() => {
      const next = this.waiters.shift();
      if (next) next();
      else this.locked = false;
    });
  }
}

// Readers share; a writer excludes everyone. Requests are granted in arrival order.
export class ReadWriteLock implements LockStrategy {
  readonly name = "read-write";
  private readers = 0;
  private writing = false;
  private readonly queue: Array<{ mode: "read" | "write"; grant: () => void }> = [];

  async acquireRead(): Promise<Disposable> {
    if (!this.writing && this.queue.length === 0) this.readers++;
    else await new Promise<void>((grant) => this.queue.push({ mode: "read", grant }));
    return guardFor(() => {
      this.readers--;
      this.drain();
    });
  }

  async acquireWrite(): Promise<Disposable> {
    if (!this.writing && this.readers === 0 && this.queue.length === 0) this.writing = true;
    else await new Promise<void>((grant) => this.queue.push({ mode: "write", grant }));
    return guardFor(() => {
      this.writing = false;
      this.drain();
    });
  }

  private drain(): void {
    while (!this.writing && this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.queue.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.queue.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

组件只编写一次。它从来不提到一把具体的锁：

```typescript
export interface RateStore {
  get(currency: string): Promise<number | undefined>; // units per 1 USD
  set(currency: string, rate: number): Promise<void>;
}

export interface RateSnapshot {
  asOf: Date;
  rates: Record<string, number>;
}

export class ExchangeRateTable {
  private asOf: Date | null = null;

  constructor(private readonly store: RateStore, private readonly lock: LockStrategy) {}

  async convert(amountMinor: number, from: string, to: string): Promise<number> {
    using guard = await this.lock.acquireRead();
    const [fromRate, toRate] = await Promise.all([this.store.get(from), this.store.get(to)]);
    if (fromRate === undefined) throw new Error(`no rate for ${from}`);
    if (toRate === undefined) throw new Error(`no rate for ${to}`);
    return Math.round((amountMinor / fromRate) * toRate);
  }

  async replaceAll(snapshot: RateSnapshot): Promise<void> {
    using guard = await this.lock.acquireWrite();
    for (const [currency, rate] of Object.entries(snapshot.rates)) {
      await this.store.set(currency, rate);
    }
    this.asOf = snapshot.asOf;
  }

  get ratesAsOf(): Date | null {
    return this.asOf;
  }
}
```

配置发生在每一个程序被组装的地方。结账服务在所有请求之间共享一张表，所以它需要真正的加锁，并且因为兑换的数量远远超过刷新，一个读写锁让它们可以并排运行：

```typescript
class LatentStore implements RateStore {
  private readonly rates = new Map<string, number>();
  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 5));
  }
  async get(currency: string): Promise<number | undefined> {
    await this.pause();
    return this.rates.get(currency);
  }
  async set(currency: string, rate: number): Promise<void> {
    await this.pause();
    this.rates.set(currency, rate);
  }
}

// Checkout service: shared by every request.
const checkoutRates = new ExchangeRateTable(new LatentStore(), new ReadWriteLock());
await checkoutRates.replaceAll({ asOf: new Date("2026-03-02T08:00:00Z"), rates: { USD: 1, EUR: 0.9, JPY: 150 } });

const refresh = checkoutRates.replaceAll({
  asOf: new Date("2026-03-02T08:05:00Z"),
  rates: { USD: 1, EUR: 0.8, JPY: 120 },
});
const quotes = await Promise.all([
  checkoutRates.convert(10_000, "EUR", "JPY"), // queued behind the refresh
  checkoutRates.convert(10_000, "EUR", "JPY"),
]);
await refresh;
console.log(quotes, await checkoutRates.convert(10_000, "EUR", "JPY"));
// [ 1500000, 1500000 ] 1500000: new rates only, never a mix such as 0.8 with 150

// Nightly reconciliation: one sequential loop owns its own table.
const nightlyRates = new ExchangeRateTable(new LatentStore(), new NullLock());
```

刷新先拿到了写守卫，所以在它待处理期间发出的两次报价会等待它，然后从完整的新快照中得到服务。如果它们先到达，它们会在旧的快照上一起运行，而刷新会等待它们。无论哪种方式，每一次报价看到的都是一组一致的汇率，而报价之间永远不会相互阻塞。在结账服务中把 `ReadWriteLock` 换成 `NullLock`，就没有任何东西能阻止一次与刷新重叠的报价把新的欧元汇率与旧的日元汇率组合在一起。那就是这个模式所引入的风险：空锁只有在组件不被共享的地方才是正确的，而把它配置到一个共享的组件中会把最初的缺陷带回来。

测试有它自己的策略。一个记录锁包装任何其他策略，并记录组件获取了什么，所以一个测试可以断言，例如，`replaceAll` 获取一个写守卫，而 `convert` 只会获取读守卫：

```typescript
export class RecordingLock implements LockStrategy {
  readonly name: string;
  readonly events: string[] = [];

  constructor(private readonly inner: LockStrategy) {
    this.name = `recording(${inner.name})`;
  }

  async acquireRead(): Promise<Disposable> {
    return this.record("read", await this.inner.acquireRead());
  }

  async acquireWrite(): Promise<Disposable> {
    return this.record("write", await this.inner.acquireWrite());
  }

  private record(mode: string, guard: Disposable): Disposable {
    this.events.push(`acquire ${mode}`);
    return guardFor(() => {
      this.events.push(`release ${mode}`);
      guard[Symbol.dispose]();
    });
  }
}
```

## 何时使用

- 一个可重用的组件、库或数据结构既会在共享的、并发的环境中使用，也会在受限的、单一所有者的环境中使用。
- 同一个组件的不同部署面临不同的竞争模式，例如在一个服务中以读取为主，而在另一个服务中写入繁重。
- 你很想复制一个类来创建“线程安全”和“不安全”的变体。
- 你希望替换同步机制（进程内的互斥锁、基于共享内存的跨工作者锁、文件锁）而不触及功能逻辑。
- 测试需要观察或控制加锁，例如为了断言加锁的纪律，或者为了强制一个特定的交错。

## 何时不使用

- 组件恰好只有一种使用上下文，并且永远都是如此。把正确的锁硬编码进去；一个没有人会改变的参数就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- 选择错误的策略会很容易并且很危险，而配置组件的人无法合理地知道它是否会被共享。一个总是安全的组件好过一个灵活但有时会出错的组件。
- 组件的正确性依赖于一把特定的锁的语义，例如可重入性或条件变量。那时这个“策略”并不是真正可互换的。
- 同步根本就不应当在组件之中。不可变数据、[写时复制](../写时复制/)、消息传递或者把状态限制在一个所有者中，可能会完全消除加锁。
- 当加锁必须跨越好几个组件时，每一个组件上的一个锁参数并不能给你跨越它们的原子性；在一个更高的层次上进行协调。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于每一种并发上下文，功能逻辑都只有一个实现 | 必须有人选择正确的策略，而一个错误的选择就是一个无声的竞争 |
| 恰好为每一次部署所需要的同步付出代价 | 每一个加锁的组件上都多了一个参数和接口 |
| 新的锁类型可以插入而无需编辑组件 | 所有的策略都必须遵守同样的语义契约，而这很容易被违反 |
| 加锁的纪律通过带插桩的策略变得可以测试 | 运行时的间接性；在 JavaScript 中，即使是一个空锁也会在每一次调用中增加一个 `await` |
| 鼓励清晰的临界区，针对一个接口只编写一次 | 并非真正可互换的策略（可重入与不可重入）会导致死锁 |

核心矛盾在于灵活性与安全性之间。让锁成为一个参数意味着一个组件可以适应每一种上下文，但它也把一个正确性的决定交给了构造这个组件的人。默认使用一个安全的策略（一个互斥锁或读写锁），并要求一个显式的、名字醒目的选择，例如在组合根中的 `new NullLock()`，才能选择退出。确保组件的文档说明了每一个策略都必须满足的契约。

## 实现要点

- **与作用域锁结合。** 策略返回守卫，而组件总是在 `using` 声明中持有它们，所以无论策略是什么，释放都是正确的。
- **与线程安全接口结合。** 只在公共方法中加锁，并从那里调用不加锁的内部方法。否则一个不可重入的策略会让组件对它自己造成死锁。参见[线程安全接口](../线程安全接口/)。
- **编译时配置与运行时配置。** C++ 常常把锁作为一个模板参数传入，这是[基于策略的设计](https://en.wikipedia.org/wiki/Policy-based_design)的一种形式，所以一个空锁在编译后会完全消失。TypeScript 的泛型会被擦除，所以策略是一个在运行时选择的对象；代价很小，但不是零。
- **让接口保持最小。** 读取和写入的获取覆盖了大多数组件。只在一个组件需要时才添加尝试获取或超时，因为那时每一个策略都必须实现它们。
- **醒目地命名空锁。** 搜索 `NullLock` 应当能找到每一个有人认定一个组件不会被共享的地方。
- **避免在一个资源上混用策略。** 两个用不同的锁实例保护同一个底层存储的组件什么也保护不了。当它们共享状态时，共享策略实例。
- **超越一个进程。** 工作者线程可以共享一把基于 `SharedArrayBuffer` 和 `Atomics` 构建的锁，它可以作为另一个策略插入进来。跨进程或跨机器的锁是一个不同的问题；参见[分布式锁](../分布式锁/)。

## 已知应用

- ACE 框架按锁类型对许多组件进行了参数化，例如它的消息队列和内存分配器，并以 `ACE_Null_Mutex` 作为空策略。
- Booch Components，一个早期的 C++ 类库，用模板对加锁策略进行了参数化；这个模式最初的论文引用了它们。
- Andrei Alexandrescu 的 Loki 库出于同样的目的使用了一个线程模型策略类（`SingleThreaded`、`ClassLevelLockable`、`ObjectLevelLockable`）。
- Java 的 `java.util.concurrent.locks.Lock` 和 `ReadWriteLock` 接口让组件可以接受任何锁实现，包括 `ReentrantReadWriteLock` 以及 `StampedLock` 所提供的锁视图。

## 相关模式

- [策略模式](../策略模式/)：通用的模式；策略化锁把它应用于同步，在那里每一个变体都必须保持组件的行为。
- [作用域锁](../作用域锁/)：让任何策略都能正确释放的守卫惯用法。
- [线程安全接口](../线程安全接口/)：当策略不可重入时防止自死锁的配套模式。
- [读写锁](../读写锁/)：对于以读取为主的组件最有用的具体策略之一。
- [空对象模式](../空对象模式/)：空锁是一个无需条件判断就能关闭同步的空对象。
- [监视器对象](../监视器对象/)：一种固定的、内置的同步形式，这是相反的设计选择。
- [依赖注入](../依赖注入/)：配置者把所选的策略提供给组件的方式。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。权威的目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt，“Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”，*C++ Report*，1999 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Andrei Alexandrescu，*Modern C++ Design: Generic Programming and Design Patterns Applied*，Addison-Wesley，2001 年。介绍了基于策略的设计，包括线程策略。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。这个模式所特化的策略模式。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。第 13 章介绍了显式锁和读写锁。
- MDN Web Docs，“Atomics”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia，“Readers-writer lock”。<https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
