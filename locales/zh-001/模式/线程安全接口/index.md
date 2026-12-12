---
title: 线程安全接口
slug: 线程安全接口
category: concurrency
kind: pattern
summary: 只在一个组件的公共入口点获取锁，并在假定锁已经被持有的私有方法中完成实际的工作，使内部调用永远不会加锁两次。
aliases: []
tags:
  - posa2
  - locking
  - synchronization
  - deadlock
related:
  - 作用域锁
  - 策略化锁
  - 监视器对象
  - 主动对象
  - 读写锁
  - 信息隐藏
---
# 线程安全接口

## 概要

线程安全接口把一个并发组件拆分为两层。公共方法构成接口：每一个都获取一次组件的锁，调用实现，然后释放锁。私有方法构成实现：它们假定锁已经被持有，从不获取它，并且可以自由地相互调用。这种拆分防止一个组件在它自己的锁上死锁，并阻止它为它对自身的调用一次又一次地付出加锁的代价。

## 意图

把加锁的开销降到最低，并确保组件内部的方法调用不会因为试图重新获取一把组件已经持有的锁而“自死锁”。

## 问题

一个履约服务在一个较慢的库存数据库前面保存着一个库存预留的内存中账本。账本有几个方法：`available(sku)`、`reserve(orderId, lines)` 和 `release(orderId)`，每一个都受到一个异步互斥锁的保护，因为每一个都会在读取和更新共享状态的中途等待数据库。团队使用了[作用域锁](../作用域锁/)，所以每一个方法都以 `using guard = await this.mutex.lock()` 开始，而账本几个月来一直是正确的。

然后，客户获得了在订单发货之前编辑它的能力。自然的实现会重用已有的东西：

```typescript
async replace(orderId: string, lines: OrderLine[]): Promise<void> {
  using guard = await this.mutex.lock();
  await this.release(orderId);       // tries to lock the same mutex: waits forever
  await this.reserve(orderId, lines);
}
```

第一次编辑挂起了，之后对账本的每一次调用也都挂起了，因为 `release` 在等待一把被它自己的调用方持有的锁。这就是[自死锁](https://en.wikipedia.org/wiki/Deadlock_(computer_science))。把锁从 `replace` 中去掉会让挂起消失，却悄无声息地破坏了原子性：在 `release` 和 `reserve` 之间，另一个订单可能会拿走客户刚刚归还的库存，而编辑会失败，客户原来的商品也没了。

更深层的问题在于，每一个方法都混合了两种职责：*同步*（获得独占的访问）和*功能*（完成工作）。只要每一个方法都同时做这两件事，方法就无法被组合。

## 背景与制约因素

- **组件会调用它们自己。** 更大的操作自然地由更小的操作构建而成，而更小的操作已经是方法了。
- **大多数锁是不可重入的。** 许多互斥锁，以及几乎所有的异步互斥锁，在持有者再次获取它们时都会死锁或失败。
- **可重入锁会隐藏问题。** 一个[可重入互斥锁](https://en.wikipedia.org/wiki/Reentrant_mutex)避免了挂起，但每一次获取的代价更高，并且会让一个方法在它的调用方把对象的不变量更新到一半时运行。
- **异步代码没有线程标识。** JavaScript 中的一把锁很难分辨请求它的任务是不是已经持有它的那一个。
- **加锁是有代价的。** 即使在没有竞争时，每一次获取也都要花费时间，而在一个操作之内反复地持有和释放会给其他任务打开窗口。
- **组件之外的调用方不应当需要知道锁的存在。** 线程安全是组件的工作。

## 解决方案

沿着同步边界把接口与实现分离开来：

- **接口方法**是公共的。每一个都恰好获取一次组件的锁，理想情况下是用一个作用域守卫，委托给一个或多个实现方法，并在退出时释放锁。接口方法从不调用同一个组件的其他接口方法。
- **实现方法**是私有的。它们相信调用方持有锁。它们从不获取或释放它，并且只调用其他的实现方法。

一个命名约定让这条规则在每一个调用点都可见。本页使用后缀 `Locked`，就像在 Linux 内核中那样，它的意思是“调用方必须持有锁”，而不是“这个方法会加锁”。有了这种拆分，`replace` 变成了一个接口方法，它获取一次锁并组合 `releaseLocked` 和 `reserveLocked`，所以整个编辑是原子的，并且没有任何东西会加锁两次。

参与者有：

- **线程安全组件**：其状态在并发的任务或线程之间共享的对象。
- **锁**：组件的同步机制，是固定的，或者通过[策略化锁](../策略化锁/)提供。
- **接口方法**：公共的、加锁的入口点。
- **实现方法**：私有的、不加锁的、假定锁已被持有的工作者。

## 结构

```mermaid
flowchart LR
    Client1[Client task] --> A[available]
    Client2[Client task] --> R[reserve]
    Client3[Client task] --> X[replace]
    subgraph Interface["Public interface: lock once"]
        A
        R
        X
        L[release]
    end
    subgraph Impl["Private implementation: lock already held"]
        AL[availableLocked]
        RL[reserveLocked]
        LL[releaseLocked]
    end
    A --> AL
    R --> RL
    RL --> AL
    L --> LL
    X --> LL
    X --> RL
```

来自客户端的箭头只会进入公共层。来自公共层的箭头只会向下，从不横向指向另一个公共方法。在实现层之内，方法可以自由地相互调用，因为锁已经被持有了。如果你画出了一个从底层回到顶层的箭头，你就重新引入了自死锁。

## 示例

示例包含了一个小的异步互斥锁，所以它是自成一体的。它的 `lock` 方法返回一个用于 `using` 的 `Disposable` 守卫。

```typescript
class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return;
        held = false;
        const next = this.waiters.shift();
        if (next) next();
        else this.locked = false;
      },
    };
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
}

export interface StockLevels {
  onHand(sku: string): Promise<number>; // slow: backed by the stock database
}

export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`${sku}: requested ${requested}, available ${available}`);
    this.name = "InsufficientStockError";
  }
}
```

账本应用了这个模式。先阅读公共部分：那里的每一个方法都是三行同步和委托代码。

```typescript
export class ReservationLedger {
  private readonly mutex = new AsyncMutex();
  private readonly reservations = new Map<string, readonly OrderLine[]>();

  constructor(private readonly stock: StockLevels) {}

  // ----- Interface methods: acquire the lock once, then delegate. -----

  async available(sku: string): Promise<number> {
    using _guard = await this.mutex.lock();
    return this.availableLocked(sku);
  }

  async reserve(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    await this.reserveLocked(orderId, lines);
  }

  async release(orderId: string): Promise<boolean> {
    using _guard = await this.mutex.lock();
    return this.releaseLocked(orderId);
  }

  // Atomic edit: no other task can take the released stock in between.
  async replace(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    const previous = this.reservations.get(orderId);
    this.releaseLocked(orderId);
    try {
      await this.reserveLocked(orderId, lines);
    } catch (error) {
      if (previous) this.reservations.set(orderId, previous); // restore the original order
      throw error;
    }
  }

  // ----- Implementation methods: the caller holds the lock. Never lock here. -----

  private async availableLocked(sku: string): Promise<number> {
    const onHand = await this.stock.onHand(sku);
    let reserved = 0;
    for (const lines of this.reservations.values()) {
      for (const line of lines) if (line.sku === sku) reserved += line.quantity;
    }
    return onHand - reserved;
  }

  private async reserveLocked(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    if (this.reservations.has(orderId)) throw new Error(`order ${orderId} already has a reservation`);
    const wanted = new Map<string, number>();
    for (const { sku, quantity } of lines) wanted.set(sku, (wanted.get(sku) ?? 0) + quantity);

    for (const [sku, quantity] of wanted) {
      const free = await this.availableLocked(sku);
      if (free < quantity) throw new InsufficientStockError(sku, quantity, free);
    }
    this.reservations.set(orderId, lines);
  }

  private releaseLocked(orderId: string): boolean {
    return this.reservations.delete(orderId);
  }
}
```

使用账本就像使用任何其他对象一样。调用方永远看不到锁：

```typescript
const stockDb: StockLevels = {
  async onHand(sku) {
    await new Promise((resolve) => setTimeout(resolve, 10)); // simulated query latency
    return ({ "CHAIR-OAK": 4, "TABLE-OAK": 1 } as Record<string, number>)[sku] ?? 0;
  },
};

const ledger = new ReservationLedger(stockDb);

await ledger.reserve("ord-501", [{ sku: "CHAIR-OAK", quantity: 2 }]);

// The customer edits the order while another customer tries to buy chairs.
const [edit, competitor] = await Promise.allSettled([
  ledger.replace("ord-501", [
    { sku: "CHAIR-OAK", quantity: 4 },
    { sku: "TABLE-OAK", quantity: 1 },
  ]),
  ledger.reserve("ord-502", [{ sku: "CHAIR-OAK", quantity: 1 }]),
]);

console.log(edit.status, competitor.status, await ledger.available("CHAIR-OAK"));
// fulfilled rejected 0: the edit ran atomically, and the competitor saw no chairs left
```

编辑和竞争的预留并发地运行，但因为 `replace` 在整个释放再预留的序列中都持有锁，竞争者要么完全在它之前运行，要么完全在它之后运行。在这里，它排在编辑之后，发现已经没有椅子了。没有任何东西挂起，也没有任何公共方法会等待一把被它自己的调用方持有的锁。

## 何时使用

- 一个组件用一把锁保护它的状态，而它的方法会相互调用。
- 锁是不可重入的，这包括大多数异步互斥锁和许多操作系统互斥锁。
- 你希望复合操作（编辑、转移、交换）是原子的，并由那些也会被单独提供的更小的操作构建而成。
- 锁的获取足够昂贵或者竞争足够激烈，以至于在一个操作之内反复获取它会在性能分析中显现出来。
- 你正在设计一个[监视器对象](../监视器对象/)，或者任何其实例会在线程、工作者或并发的异步任务之间共享的类。

## 何时不使用

- 组件的方法从不相互调用。每个公共方法一把锁，配合[作用域锁](../作用域锁/)，就已经足够了。
- 对象被限制在一个线程或任务中，或者是不可变的。没有什么需要加锁的。
- 客户端需要从外部原子地组合好几次调用，例如“检查，然后预留”。这个模式让每一次调用都是原子的，而不是调用的序列；改为暴露一个复合方法或一个事务。
- 在持有锁的同时会发生对客户端代码的回调，而那段代码可能会回调组件。这个模式无法阻止那种重入；在向外调用之前释放锁，或者把回调放入队列。
- 组件作为一个[主动对象](../主动对象/)或者放在一个单写者队列后面会更简单，在那里串行化完全取代了加锁。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了组件内部调用的自死锁 | 方法数量翻倍：每一个操作都有一个公共包装器和一个私有工作者 |
| 每一个公共操作恰好加锁一次，减少了开销 | “调用方持有锁”这条规则是一个编译器不会检查的约定 |
| 复合操作变得原子而易于构建 | 公共方法不能相互重用，这可能会让人觉得别扭 |
| 适用于廉价的、不可重入的锁 | 无法防止回调或其他对象重入组件 |
| 让同步边界变得明确而可审查 | 锁在整个公共方法期间都被持有，可能比必要的时间更长 |

核心矛盾在于可组合性与纪律之间。这个模式给了你可以自由组合的内部方法以及每个操作一次锁获取，但前提是每个人都尊重这种分层。一个捷径，一个“就这一次”调用了一个公共方法的实现方法，就会把死锁带回来。一把可重入锁消除了那条锋利的边缘，代价是速度，以及让代码在更新到一半的状态之上运行。优先选择显式的拆分，用一个命名约定来支撑它，并在代码审查中或者用一条 lint 规则来检查它，这条规则会标记从 `...Locked` 方法到同一个类的公共方法的调用。

## 实现要点

- **使用一个命名约定并坚持它。** 一个 `Locked` 后缀、一个 `_unlocked` 后缀，或者一个用于实现的单独的内部类都是可行的。重要的是读者可以在一个调用点分辨出一个方法属于哪一层。
- **考虑一个内部的实现对象。** 把实现方法移到一个无法访问锁的私有类中，会让这条规则成为结构性的：实现即使是意外也无法加锁。
- **与作用域锁配对。** 每一个接口方法都用 `using` 获取它的守卫，所以锁在每一个出口上都会被释放，包括 `reserveLocked` 中的 `throw`。
- **与策略化锁配对。** 因为每一个公共方法恰好加锁一次，任何策略都可以工作，包括不可重入的互斥锁和空锁。
- **在抛出异常之前恢复不变量。** 当新的预留失败时，`replace` 方法会恢复之前的预留。一个原子操作在失败时必须让状态保持它被发现时的样子。
- **不要在持有锁的同时向外调用。** 从一个实现方法中调用监听器、回调或其他组件，会招致重入和锁顺序死锁。收集需要发生的事情，并在守卫被释放之后再去做。
- **用并发进行测试，而不仅仅是顺序调用。** 让复合操作与简单操作并发地运行，并既对结果进行断言，也对没有挂起进行断言，例如用一个测试超时。

## 已知应用

- ACE 框架在它的并发组件中普遍应用了这个模式；这个模式最初的论文使用一个基于 ACE 的文件缓存作为它的例子。
- Go 的标准库为要求调用方持有一个互斥锁的方法使用 `Locked` 后缀；例如在 `net/http` 中，`persistConn.CloseWithError` 获取连接的互斥锁，并委托给 `persistConn.closeLocked`。
- Linux 内核常常把一个加锁的函数与一个期望调用方持有锁的变体配对，用一个 `_locked` 后缀或一个双下划线前缀标记：`skb_dequeue` 获取套接字缓冲区队列的锁，而 `__skb_dequeue` 假定它已经被持有。

## 相关模式

- [作用域锁](../作用域锁/)：每一个接口方法如何安全地获取和释放锁。
- [策略化锁](../策略化锁/)：让锁变得可插拔；线程安全接口防止不可重入的策略发生死锁。
- [监视器对象](../监视器对象/)：一个同步的对象，它的方法遵循这种拆分，再加上用于等待状态的条件变量。
- [主动对象](../主动对象/)：一种替代方案，它通过一个队列和一个专用线程把调用串行化，所以组件不需要锁。
- [读写锁](../读写锁/)：接口方法可以根据它们是否修改状态来获取一个共享的或独占的守卫。
- [信息隐藏](../信息隐藏/)：实现层被隐藏起来，恰恰是因为在没有锁的情况下调用它是不安全的。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。权威的目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt，“Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”，*C++ Report*，1999 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。第 4 章讨论了组合线程安全的类以及客户端加锁。
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。
- Maurice Herlihy 和 Nir Shavit，*The Art of Multiprocessor Programming*，Morgan Kaufmann，2008 年。
- Wikipedia，“Reentrant mutex”。<https://en.wikipedia.org/wiki/Reentrant_mutex>
- Wikipedia，“Thread safety”。<https://en.wikipedia.org/wiki/Thread_safety>
