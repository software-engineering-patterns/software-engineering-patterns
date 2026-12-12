---
title: 作用域锁
slug: 作用域锁
category: concurrency
kind: pattern
summary: 通过把锁绑定到一个守卫对象的生命周期上，在控制进入一个作用域时获取一把锁，并在控制离开时自动释放它，无论以何种方式离开。
aliases:
  - 守卫
  - 同步块
  - Guard
  - Synchronized Block
tags:
  - posa2
  - locking
  - synchronization
  - idiom
related:
  - 资源获取即初始化
  - 策略化锁
  - 线程安全接口
  - 监视器对象
  - 读写锁
  - 隐式锁
  - 分布式锁
---
# 作用域锁

## 概要

作用域锁让释放一把锁成为语言替你完成的事情。你通过在一个块的顶部创建一个守卫对象来获取锁，而守卫会在块结束时释放它，无论是执行到末尾、一次提前的 `return`、一次 `break`，还是一个被抛出的异常。它是应用于锁的[资源获取即初始化](../资源获取即初始化/)，并且它彻底消除了最常见的加锁缺陷：在某条路径上忘记解锁。

## 别名

守卫（Guard）、同步块（Synchronized Block）。C++ 程序员把它称为 `std::lock_guard` 或 `std::scoped_lock`；Java 和 C# 把它作为 `synchronized` 和 `lock` 块内置到了语言中。

## 意图

确保在控制进入一个临界区时获取一把锁，并在控制离开它时自动地释放这把锁，在离开这个区的每一条路径上都是如此。

## 问题

一个 Node.js 中的仓库服务为一家在线商店处理库存预留。一次预留从一个键值存储中读取当前的数量，检查它，写入新的数量，并记录一次库存变动。这些步骤中的每一步都是一个 `await`。Node.js 在一个线程上运行 JavaScript，但每一个 `await` 都是另一个请求的代码可以运行的地方。两个购买同一款台灯最后两件的顾客可能都读到“现有 2 件”，都减去他们的数量，并且都成功了。那是一个与多线程代码中任何竞态条件同样真实的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)，而商店现在承诺了一盏它并没有的台灯。

团队添加了一个互斥锁。第一个版本看起来像这样：

```typescript
await mutex.acquire();
const onHand = await store.getOnHand(sku);
if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // lock never released
await store.setOnHand(sku, onHand - quantity);
mutex.release();
```

缺货的路径在持有互斥锁的同时抛出了异常，而之后针对那个 SKU 的每一次预留都会永远等待下去。修复方法（在 `throw` 之前调用 `mutex.release()`）一直有效，直到有人为一个新的边界情况添加了一个 `return`，或者 `setOnHand` 因为存储超时而被拒绝。每一条退出路径都是一次泄漏锁的机会，而退出路径的数量只会增长。代码审查能发现其中的一些。生产环境会发现剩下的，通常表现为卡住的请求缓慢地、悄无声息地堆积起来。

## 背景与制约因素

- **临界区有许多出口。** 提前的返回、抛出的异常、被拒绝的 promise 以及循环的 `break` 都会离开这个区。
- **一把泄漏的锁是一次无声的故障。** 什么都不会崩溃；请求只是等待，直到某个东西超时，而原因远离症状。
- **释放两次也是一个缺陷。** 对于某些锁，这会破坏状态，或者释放一把现在由其他人持有的锁。
- **手工配对无法扩展。** 手工地让每一次获取都与一次释放相匹配，很容易在维护期间出错，而不是在第一次编写时。
- **锁的作用域应当是可见的。** 读者需要一眼就能看出哪些语句是在锁之下运行的。
- **语言必须配合。** 这个惯用法依赖于一个在作用域退出时确定性地运行清理的构造。

## 解决方案

定义一个守卫，它的创建会获取锁，而它的销毁会释放锁。在临界区的开始处，使用一个语言保证会在作用域退出时进行清理的构造来声明这个守卫：C++ 中一个栈对象的析构函数，Rust 中的 `Drop`，Python 中的一个 `with` 语句，C# 以及现代 JavaScript 和 TypeScript 中的一个 `using` 声明。块的作用域就成为了锁的作用域。

参与者有：

- **锁**：底层的同步机制，例如一个互斥锁、一个[读写锁](../读写锁/)或者一个信号量。
- **守卫**：一个小对象，它在被创建时获取锁，并在它的清理钩子中释放锁。它记住它是否仍然持有锁，所以一次重复的释放是无害的。
- **临界区**：守卫所存在于其中的那个块。

在 TypeScript 5.2 及更高版本中，守卫实现 `Disposable`（一个 `[Symbol.dispose]()` 方法），而临界区用 `using` 声明它。编译器把它转换为一个在每一个出口上销毁守卫的 `try`/`finally` 的等价物。如果释放锁本身需要异步的工作，例如一个数据库咨询锁，那么守卫改为实现 `AsyncDisposable`，而你要写 `await using`。

## 结构

```mermaid
sequenceDiagram
    participant Caller
    participant Section as Critical section (block)
    participant Guard
    participant Lock
    Caller->>Section: enter block
    Section->>Lock: lock()
    Lock-->>Section: Guard (lock held)
    Section->>Section: work, may return or throw
    Section->>Guard: [Symbol.dispose]() at scope exit
    Guard->>Lock: release, or hand over to next waiter
    Section-->>Caller: result or exception
```

块向锁请求一个守卫，并把它保存在一个 `using` 声明中。无论在内部发生什么，离开这个块都会调用守卫的销毁方法，它会释放锁，或者把锁直接交给下一个等待者。调用方看到的是原始的结果或异常，没有变化。

## 示例

首先是一个异步互斥锁，它的 `lock` 方法返回一个守卫。等待者按顺序排队，而在释放时，所有权会直接传给下一个等待者，所以没有任何新来者能够插进来。

```typescript
export class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.locked = true;
    }
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return; // a second release is a no-op
        held = false;
        const next = this.waiters.shift();
        if (next) next(); // ownership passes directly to the next waiter
        else this.locked = false;
      },
    };
  }

  get isLocked(): boolean {
    return this.locked;
  }
}

// One mutex per key, so reservations for different SKUs do not wait on each other.
export class KeyedMutex {
  private readonly mutexes = new Map<string, AsyncMutex>();

  for(key: string): AsyncMutex {
    let mutex = this.mutexes.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.mutexes.set(key, mutex);
    }
    return mutex;
  }
}
```

现在是预留服务。临界区是 `reserve` 的方法体，而 `using` 声明把锁绑定到它上面：

```typescript
export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly onHand: number) {
    super(`${sku}: requested ${requested}, only ${onHand} on hand`);
    this.name = "OutOfStockError";
  }
}

export interface StockMovement {
  sku: string;
  delta: number;
  orderId: string;
  at: Date;
}

export interface StockStore {
  getOnHand(sku: string): Promise<number>;
  setOnHand(sku: string, onHand: number): Promise<void>;
  appendMovement(movement: StockMovement): Promise<void>;
}

export class InventoryService {
  private readonly locks = new KeyedMutex();

  constructor(private readonly store: StockStore) {}

  async reserve(sku: string, quantity: number, orderId: string): Promise<number> {
    if (quantity <= 0) throw new RangeError("quantity must be positive"); // no lock needed yet

    using guard = await this.locks.for(sku).lock();

    const onHand = await this.store.getOnHand(sku);
    if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // guard released
    const remaining = onHand - quantity;
    await this.store.setOnHand(sku, remaining); // if this rejects, guard released
    await this.store.appendMovement({ sku, delta: -quantity, orderId, at: new Date() });
    return remaining; // guard released after the return value is computed
  }
}
```

为了检查它是否站得住脚，针对一个在每一次调用时都模拟网络延迟的内存中存储运行一批并发的预留：

```typescript
class SlowMemoryStore implements StockStore {
  readonly movements: StockMovement[] = [];
  constructor(private readonly levels: Map<string, number>) {}

  private latency(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
  }
  async getOnHand(sku: string): Promise<number> {
    await this.latency();
    return this.levels.get(sku) ?? 0;
  }
  async setOnHand(sku: string, onHand: number): Promise<void> {
    await this.latency();
    this.levels.set(sku, onHand);
  }
  async appendMovement(movement: StockMovement): Promise<void> {
    await this.latency();
    this.movements.push(movement);
  }
}

const store = new SlowMemoryStore(new Map([["LAMP-ARC-01", 5]]));
const inventory = new InventoryService(store);

const attempts = Array.from({ length: 8 }, (_, i) => inventory.reserve("LAMP-ARC-01", 1, `ord-${2000 + i}`));
const results = await Promise.allSettled(attempts);

const sold = results.filter((r) => r.status === "fulfilled").length;
console.log({ sold, rejected: results.length - sold, onHand: await store.getOnHand("LAMP-ARC-01") });
// { sold: 5, rejected: 3, onHand: 0 }
```

去掉 `using` 那一行，然后再运行一次：好几次预留读到了同样的数量，`sold` 攀升到 8，而存储仍然声称还剩下一些库存。有了守卫，恰好有五次成功，而三次拒绝在它们离开时释放了锁，所以没有人会永远等待。变量名 `guard` 再也没有被提到过，而这正是关键：这个声明唯一的工作就是在块的剩余部分拥有这把锁。

作为对比，`using` 大致会被编译成下面这样，如果没有它，这就是你每一次都必须正确地编写的东西：

```typescript
async function reserveManually(mutex: AsyncMutex, work: () => Promise<number>): Promise<number> {
  const guard = await mutex.lock();
  try {
    return await work();
  } finally {
    guard[Symbol.dispose]();
  }
}
```

## 何时使用

- 任何有不止一个出口的临界区，包括那些可能会抛出异常或被拒绝的临界区。
- 异步代码，其中一个读取-检查-写入的序列跨越了一个 `await`，而其他任务会触及同样的状态。
- 在有确定性清理的语言（C++、Rust、C#、Python、带有 `synchronized` 或 try-with-resources 的 Java）中的多线程代码。
- 将由其作者之外的人来维护的代码，也就是说，几乎所有的代码。
- 任何带有成对的获取和释放操作的资源，而不仅仅是锁：文件句柄、数据库事务、信号量、连接租约。

## 何时不使用

- 当锁必须比获取它的块存活得更久时，例如一把在回调之间传递的锁，或者一把跨越好几个请求而被持有的锁。基于作用域的释放会过早地放开它；显式地、小心地管理那个生命周期，或者重新设计。
- 当你需要交接式加锁（锁住 A，锁住 B，释放 A，锁住 C）时，其中锁被释放的顺序与它们被获取的顺序不同。嵌套的作用域无法表达那种情况。
- 当状态需要跨进程或跨机器进行保护时。一个进程局部的互斥锁对两个服务实例毫无作用；使用一个数据库事务、乐观并发，或者一个[分布式锁](../分布式锁/)。
- 在没有作用域退出时确定性清理的语言或运行时中，其中终结器在一个未知的时间运行。改为使用 `try`/`finally` 或者一个高阶的“带锁执行”函数。
- 当锁根本就是错误的工具时：单写者设计、不可变数据或者消息传递都可能消除加锁的需要。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 锁在每一条退出路径上都会被释放，包括异常和提前返回 | 锁的作用域等于块的作用域，这可能比需要保护的状态更宽 |
| 锁的作用域在代码的缩进中是可见的 | 隐藏了释放，所以读者可能不会注意到一把锁被持有了多久 |
| 去掉了重复的 `try`/`finally` 样板代码 | 对死锁、锁的顺序或者跨越缓慢的 I/O 持有锁毫无帮助 |
| 当守卫跟踪状态时，重复的释放变得无害 | 需要语言的支持（`using`、析构函数、`with`），并且在 JavaScript 中，需要一个带有 `Symbol.dispose` 或一个 polyfill 的运行时 |
| 适用于任何成对获取和释放的资源 | 在块结束之前提前释放，需要一个显式的方法或一个额外的嵌套块 |

核心矛盾在于安全性与精确性之间。把锁绑定到一个块上让释放变得自动而正确，但它也让块成为了加锁的单位，而块往往会变大。一个在一个 60 行函数的顶部声明的守卫会在全部 60 行中持有锁，包括那些从来都不需要它的日志调用和度量更新。让临界区保持很小：在获取守卫之前计算你能计算的东西，并在只有一个函数的一部分需要锁时引入一个嵌套的块或者一个辅助函数。

## 实现要点

- **让释放是幂等的。** 守卫应当记录它是否仍然持有锁，就像上面的 `held` 所做的那样。这样，显式的提前释放之后再发生作用域退出就不会造成任何损害。
- **不要让守卫逃逸。** 返回一个守卫、把它保存在一个字段中，或者在一个回调中捕获它，都会破坏作用域的保证。
- **注意锁之内的 `await`。** 一个守卫之下的每一个 `await` 都会延长其他任务等待的时间。在正确性允许的情况下，在获取锁之前获取你需要的只读数据。
- **当心自死锁。** 一个由某个方法获取的不可重入锁，如果这个方法接着调用另一个获取同一把锁的方法，就会永远等待下去。[线程安全接口](../线程安全接口/)是标准的解药。
- **配置好工具链。** TypeScript 需要 5.2 或更高的版本以及 `esnext.disposable` 库（或者一个包含它的更新的 ECMAScript 库）。当运行时缺少原生的 `using` 时，TypeScript 会把它编译为 `try`/`finally`，但 `Symbol.dispose` 在运行时仍然必须存在。启用 `noUnusedLocals` 时，编译器会报告一个从未被读取的守卫；给它的名字加上一个下划线前缀（`_guard`），以表明这个声明只是为了它的作用域而存在。
- **清理按键的锁。** 一个从不遗忘键的 `KeyedMutex` 会随着见过的 SKU 的数量而增长。如果键空间很大，在一个键的互斥锁被解锁并且没有等待者时移除它。
- **测试不愉快的路径。** 编写在临界区之内抛出异常、提前返回以及被拒绝的测试，然后断言下一个调用方能迅速地获取锁。

## 已知应用

- C++ 的 `std::lock_guard`、`std::scoped_lock` 和 `std::unique_lock` 在它们的构造函数中获取一个互斥锁，并在它们的析构函数中释放它。
- Rust 的 `Mutex::lock` 返回一个 `MutexGuard`；受保护的数据只能通过守卫访问，而丢弃守卫会解锁互斥锁。
- Java 的 `synchronized` 块和 C# 的 `lock` 语句会在每一个出口上释放监视器，包括异常。
- Python 的 `threading.Lock` 支持 `with` 语句，它会在块退出时释放锁。
- ACE 框架的 `ACE_Guard` 模板是这个惯用法在 POSA2 中最初的例子。
- TypeScript 5.2 为实现了 `Symbol.dispose` 和 `Symbol.asyncDispose` 的对象引入了 `using` 和 `await using` 声明。

## 相关模式

- [资源获取即初始化](../资源获取即初始化/)：通用的惯用法；作用域锁是它在锁上的应用。
- [策略化锁](../策略化锁/)：让一个守卫所获取的锁的种类变得可插拔，使一个组件可以带着一把真正的锁运行，也可以不带锁运行。
- [线程安全接口](../线程安全接口/)：决定守卫放在*哪里*（只在公共方法中），以避免自死锁和冗余的加锁。
- [监视器对象](../监视器对象/)：一个对象，它的每一个同步方法都使用一把作用域锁，再加上用于等待的条件变量。
- [读写锁](../读写锁/)：一把带有单独的读守卫和写守卫的锁，每一个都可以与这个惯用法一起使用。
- [隐式锁](../隐式锁/)：把锁的获取移到一个框架层中，使应用程序代码无法忘记它，这是在更粗的粒度上的同一个目标。
- [分布式锁](../分布式锁/)：当状态在进程之间共享时你所需要的东西，一个进程局部的守卫够不到那里。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。权威的目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt，“Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”，*C++ Report*，1999 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Bjarne Stroustrup，*The C++ Programming Language*，第 4 版，Addison-Wesley，2013 年。解释了通过构造函数和析构函数进行的资源管理。
- TypeScript 团队，“TypeScript 5.2 release notes”，关于 `using` 声明和显式资源管理的部分。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs，“using”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- cppreference.com，“std::lock_guard”。<https://en.cppreference.com/w/cpp/thread/lock_guard>
- Rust 标准库文档，“MutexGuard”。<https://doc.rust-lang.org/std/sync/struct.MutexGuard.html>
- Microsoft，“The lock statement”，C# 语言参考。<https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/lock>
- Wikipedia，“Lock (computer science)”。<https://en.wikipedia.org/wiki/Lock_(computer_science)>
