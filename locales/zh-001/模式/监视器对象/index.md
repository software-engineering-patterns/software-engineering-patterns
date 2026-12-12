---
title: 监视器对象
slug: 监视器对象
category: concurrency
kind: pattern
summary: 通过一次只让一个调用方运行它的方法，并为必须等待对象状态变化的调用方提供条件变量，让一个对象对于并发的调用方是安全的。
aliases:
  - 线程安全被动对象
  - 管程
  - Thread-Safe Passive Object
  - Monitor
tags:
  - concurrency
  - synchronization
  - posa2
  - condition-variables
related:
  - 主动对象
  - 作用域锁
  - 线程安全接口
  - 保护性暂挂
  - 生产者-消费者
  - 读写锁
  - 阻行模式
---
# 监视器对象

## 概要

监视器对象把共享的状态、保护它的锁以及调用方可以等待的条件捆绑在一起。每一个公共方法在进入时获取对象的锁，并在退出时释放它，所以在任何时刻最多只有一个调用方处于对象之内。当一个调用方无法继续时（缓冲区已满、没有空闲的资源），它会在一个条件上等待，这会释放锁，直到另一个方法发出信号说明状态已经改变。

## 别名

线程安全被动对象（Thread-Safe Passive Object），来自 POSA2。底层的语言构造就是一个[管程](https://en.wikipedia.org/wiki/Monitor_(synchronization))（monitor），而 Java 中带有 `wait` 和 `notify` 的 `synchronized` 方法是最为人熟知的实现。

## 意图

同步并发的方法执行，使一个对象之内在任何时刻只有一个方法在运行，并让方法可以通过等待和通知对象状态的变化来协作地调度它们的执行。

## 问题

一个配送中心有六个装卸口。来自好几家承运商的卡车在一天中陆续到达，而堆场管理服务给每一辆卡车分配一个装卸口。服务暴露了 `acquireDock(truckId)` 和 `releaseDock(dockId)`。每一次分配也会被写入一个审计日志，因为承运商合同会对等待时间收费。

第一个版本保存着一个空闲装卸口的集合，并在每一个方法中检查它。在负载之下，它以两种方式出错。两辆卡车偶尔会得到同一个装卸口，因为分配读取了空闲集合，等待审计写入，然后才移除这个装卸口；另一个请求在那个空隙中运行了。而在堆场已满时到达的卡车会得到一个错误，所以调用方应用每隔几秒钟就重试一次，填满了日志，并给了后来的卡车插队的机会。

你需要两样东西：互斥，使检查和更新作为一步发生；以及一种让调用方可以在不空转的情况下等待一个装卸口空闲下来的方式。把锁分散到调用方（“在调用这三个方法之前记得先锁住堆场”）以前就失败过；保护应当属于对象本身。

## 背景与制约因素

- **许多调用方，一份共享的状态。** 正确性要求状态转换不会交错进行。
- **调用方不应当需要了解加锁。** 如果每一个调用方都必须正确地加锁，总会有一个做不到。
- **有些调用方必须等待一次状态变化**，而这次变化将由另一个调用方引起，并且它们应当睡眠而不是轮询。
- **等待绝不能持有锁**，否则就没有其他人能够做出被等待的那个变化。
- **每一个方法内部的工作都很短**，而调用方乐于在它们自己的线程上运行它，而不是把它交出去。

## 解决方案

让对象本身负责同步。它的参与者有：

- **监视器对象**：带有共享状态和公共方法的类。它是被动的；它没有自己的线程，并在调用它的那个调用方的线程中运行。
- **同步方法**：每一个都在进入时获取监视器锁，并在每一条退出路径（包括异常）上释放它。
- **监视器锁**：一把[互斥](https://en.wikipedia.org/wiki/Mutual_exclusion)锁，每个对象一把，它串行化同步方法。
- **监视器条件**：与锁绑定的[条件变量](https://en.wikipedia.org/wiki/Condition_variable)。`wait()` 原子地释放锁并挂起调用方；`signal()` 唤醒一个等待者，而 `broadcast()` 唤醒所有的等待者。一个被唤醒的调用方在继续之前会重新获取锁。

总是在一个重新检查条件的循环中等待。大多数真实的管程遵循“Mesa”语义：一个信号是一个表明状态可能已经改变的提示，而等到等待者重新得到锁时，另一个调用方可能已经再次改变了它。Hoare 最初的管程把锁直接交给被唤醒的等待者，这保证了条件仍然成立，但这很少是你今天所能得到的。

## 结构

```mermaid
sequenceDiagram
    participant T1 as Truck A caller
    participant M as LoadingDocks monitor
    participant T2 as Truck B caller
    T1->>M: acquireDock() (lock)
    Note over M: no dock free
    M-->>M: dockFreed.wait() releases lock
    T2->>M: releaseDock(3) (lock)
    M-->>M: dockFreed.signal()
    M-->>T2: return (unlock)
    M-->>M: Truck A reacquires lock, re-checks
    M-->>T1: dock 3 (unlock)
```

卡车 A 进入监视器，发现没有空闲的装卸口，于是在 `dockFreed` 条件上等待，这会释放锁。然后卡车 B 可以进入，释放装卸口 3，并发出信号。当卡车 B 离开时，卡车 A 重新获取锁，在它的循环中重新检查条件，找到装卸口 3，并返回它。在任何时候都不会有两个调用方同时处于监视器之内。

## 示例

JavaScript 的每一个事件循环只有一个线程，所以你可能会认为监视器是不必要的。一旦一个方法在一次状态变化的中途等待某个东西，它们就是必需的，因为任何 `await` 都会让其他调用方得以运行。这个示例构建了一个异步的监视器锁和条件，然后用它们来实现装卸口。

```typescript
class MonitorLock {
  private held = false;
  private readonly queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    // Ownership is handed over directly in release(), so no re-check is needed.
    await new Promise<void>((resolve) => this.queue.push(resolve));
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.held = false;
  }
}

class MonitorCondition {
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly lock: MonitorLock) {}

  // Caller must hold the lock. Releases it while waiting, reacquires before returning.
  async wait(): Promise<void> {
    const signaled = new Promise<void>((resolve) => this.waiters.push(resolve));
    this.lock.release();
    await signaled;
    await this.lock.acquire();
  }

  signal(): void {
    this.waiters.shift()?.();
  }

  broadcast(): void {
    for (const wake of this.waiters.splice(0)) wake();
  }
}

abstract class MonitorObject {
  protected readonly lock = new MonitorLock();

  protected async synchronized<T>(body: () => Promise<T> | T): Promise<T> {
    await this.lock.acquire();
    try {
      return await body();
    } finally {
      this.lock.release();
    }
  }
}
```

`synchronized` 辅助函数就是[作用域锁](../作用域锁/)：`finally` 块保证锁在每一条路径上都会被释放。现在是监视器对象本身：

```typescript
interface AuditLog {
  record(event: { type: "assigned" | "released"; dockId: number; truckId: string; at: Date }): Promise<void>;
}

export class LoadingDocks extends MonitorObject {
  private readonly free: number[];
  private readonly occupiedBy = new Map<number, string>();
  private readonly dockFreed = new MonitorCondition(this.lock);
  private readonly allIdle = new MonitorCondition(this.lock);
  private closed = false;

  constructor(dockCount: number, private readonly audit: AuditLog) {
    super();
    this.free = Array.from({ length: dockCount }, (_, i) => i + 1);
  }

  acquireDock(truckId: string): Promise<number> {
    return this.synchronized(async () => {
      while (this.free.length === 0 && !this.closed) {
        await this.dockFreed.wait(); // Mesa semantics: always re-check in a loop
      }
      if (this.closed) throw new Error("yard is closed for the day");
      const dockId = this.free.shift()!;
      this.occupiedBy.set(dockId, truckId);
      // Safe to await while holding the lock: nobody else can see a half-made change.
      await this.audit.record({ type: "assigned", dockId, truckId, at: new Date() });
      return dockId;
    });
  }

  releaseDock(dockId: number): Promise<void> {
    return this.synchronized(async () => {
      const truckId = this.occupiedBy.get(dockId);
      if (truckId === undefined) throw new Error(`dock ${dockId} is not occupied`);
      this.occupiedBy.delete(dockId);
      this.free.push(dockId);
      await this.audit.record({ type: "released", dockId, truckId, at: new Date() });
      this.dockFreed.signal();
      if (this.occupiedBy.size === 0) this.allIdle.broadcast();
    });
  }

  // End of day: refuse new trucks, wake waiters so they fail, wait for docks to empty.
  closeAndDrain(): Promise<void> {
    return this.synchronized(async () => {
      this.closed = true;
      this.dockFreed.broadcast();
      while (this.occupiedBy.size > 0) {
        await this.allIdle.wait();
      }
    });
  }

  snapshot(): Promise<{ free: number; occupied: number }> {
    return this.synchronized(() => ({ free: this.free.length, occupied: this.occupiedBy.size }));
  }
}
```

下面是它的使用方式，卡车的数量多于装卸口：

```typescript
const audit: AuditLog = {
  async record(event) {
    await new Promise((r) => setTimeout(r, 5)); // simulated I/O
    console.log(`${event.type} dock ${event.dockId} for ${event.truckId}`);
  },
};

const docks = new LoadingDocks(2, audit);

async function unloadTruck(truckId: string, minutes: number): Promise<void> {
  const dockId = await docks.acquireDock(truckId); // waits if the yard is full
  try {
    await new Promise((r) => setTimeout(r, minutes * 10)); // compressed time
  } finally {
    await docks.releaseDock(dockId);
  }
}

await Promise.all([
  unloadTruck("TRK-ACME-17", 3),
  unloadTruck("TRK-NORTH-02", 1),
  unloadTruck("TRK-ACME-18", 2), // waits for the first free dock
  unloadTruck("TRK-FAST-44", 1), // waits too
]);
await docks.closeAndDrain();
console.log(await docks.snapshot()); // { free: 2, occupied: 0 }
```

有两个细节很重要。第一，`wait()` 周围的 `while` 循环：当一个等待者醒来时，另一个调用方可能已经拿走了装卸口，所以它必须再看一次。第二，`closeAndDrain` 使用 `broadcast`，因为每一辆正在等待的卡车都需要看到关闭标志，而 `releaseDock` 使用 `signal`，因为一个空闲的装卸口最多只能满足一个等待者。

## 何时使用

- 好几个线程或异步调用方共享一小块可变的状态，而每一个操作都很短。
- 操作有时必须等待由另一个调用方引起的状态变化：一个有界缓冲区、一个资源池、一道速率闸门、一个门闩。
- 你希望同步是对象的工作，使调用方不会忘记它。
- 调用方负担得起在它们自己的线程上运行操作并等待锁；它们不需要一个 future。

## 何时不使用

- 方法执行长时间的或阻塞的工作。在它期间持有监视器锁会把每一个调用方都串行化在最慢的那个后面；考虑一个[主动对象](../主动对象/)，或者重新组织结构，使缓慢的部分发生在锁之外。
- 读取的数量远远超过写入。用一把锁管理所有东西会浪费并发性；一个[读写锁](../读写锁/)或[写时复制](../写时复制/)会更合适。
- 对象的方法在持有它们的锁的同时调用其他监视器。嵌套的监视器调用是死锁的一个典型来源。
- 状态存在于一个数据库或另一个进程中。一旦你运行第二个实例，一个进程内的监视器就什么也保护不了；使用事务、[乐观并发控制](../乐观并发控制/)或一个[分布式锁](../分布式锁/)。
- 一个发现对象处于错误状态的调用方应当放弃，而不是等待。那是[阻行模式](../阻行模式/)，它只需要锁，而不需要条件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用方无需编写任何加锁代码就能获得线程安全 | 在任何时刻只有一个调用方在对象之内运行，即使是对于相互独立的操作 |
| 条件变量让调用方可以在不轮询的情况下等待 | 很容易误用：用 `if` 而不是 `while` 来等待，对错误的条件发出信号，忘记发出信号 |
| 同步的调用风格；没有 future 或回调 | 在缓慢的工作期间持有锁会串行化所有人 |
| 易于推理：只要锁是空闲的，不变量就成立 | 嵌套的监视器调用可能会死锁 |
| 与把工作交给另一个线程相比，开销很低 | 公平性取决于锁和调度器；等待者可能会饥饿 |

核心矛盾在于粗粒度的安全性与并发性之间。用一把锁围住整个对象让正确性很容易论证，因为每一个方法都看到一个一致的状态，但这意味着两个做着不相关事情的调用方仍然要相互排队。从每个对象一把锁开始；只有当性能分析显示出竞争时才拆分它，并且当你这样做时，写下哪把锁保护着哪个字段。

## 实现要点

- **总是在一个循环中重新检查。** 虚假唤醒（参见[虚假唤醒](https://en.wikipedia.org/wiki/Spurious_wakeup)）和丢失的竞争让 `if (!ready) wait()` 在大多数运行时中都是一个缺陷。
- **在改变状态之后、持有锁的同时发出信号。** 在变化之前或者在锁之外发出信号，会打开一些窗口，在其中一个等待者醒来，看到旧的状态，然后永远地回去睡眠。
- **当恰好有一个等待者可以继续时，优先使用 `signal`**；当变化可能会让好几个等待者继续时，或者当不同的等待者在同一个条件上等待不同的谓词时，使用 `broadcast`。
- **不要在持有锁的同时调用未知的代码。** 一个回调监视器的监听器回调，在使用不可重入锁时会造成死锁，在使用可重入锁时会破坏不变量。[线程安全接口](../线程安全接口/)模式把加锁的公共方法与不加锁的内部方法分开，以避免自死锁。
- **在 JavaScript 中**，锁只在跨越 `await` 时才重要。如果一个方法在读取和写入状态之间没有 `await`，它在事件循环上就已经是原子的了。
- **用刻意安排的交错进行测试。** 注入一个缓慢的 `AuditLog` 来扩大竞争窗口，并在数千次随机运行之后断言不变量（没有装卸口被分配两次）。

## 已知应用

- Java 把监视器内置到了每一个对象中：`synchronized` 方法获取对象的内置锁，而 `wait`、`notify` 和 `notifyAll` 作用于它唯一的条件。`java.util.concurrent.locks.ReentrantLock` 配合 `Condition` 提供了多个具名的条件。
- C# 提供了 `lock` 语句以及带有 `Wait`、`Pulse` 和 `PulseAll` 的 `System.Threading.Monitor` 类。
- POSIX 线程提供了 `pthread_mutex_t` 和 `pthread_cond_t`，它们是 C 和 C++ 中监视器对象的构建块。
- 由 Per Brinch Hansen 设计的 Concurrent Pascal 是第一个把管程作为内置构造的语言。
- Go 的 `sync.Mutex` 配合 `sync.Cond`，以及 Python 的 `threading.Condition`，都遵循同样的模型。

## 相关模式

- [主动对象](../主动对象/)：异步的替代方案；对象在它自己的线程上运行调用并返回 future，而不是在调用方的线程上、在一把锁之下运行它们。
- [作用域锁](../作用域锁/)：确保监视器锁在每一条退出路径上都会被释放。
- [线程安全接口](../线程安全接口/)：在监视器方法相互调用时避免自死锁。
- [保护性暂挂](../保护性暂挂/)：监视器中“等待直到一个条件成立”的那一部分，作为一个独立的模式。
- [阻行模式](../阻行模式/)：在状态错误时立即返回，而不是等待。
- [生产者-消费者](../生产者-消费者/)：一个有界缓冲区是教科书式的监视器对象。
- [读写锁](../读写锁/)：为读取者放宽了一次只有一个调用方的规则。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 5 章介绍了监视器对象。
- C. A. R. Hoare，“Monitors: An Operating System Structuring Concept”，*Communications of the ACM* 17(10)，1974 年。<https://doi.org/10.1145/355620.361161>
- Per Brinch Hansen，“The Programming Language Concurrent Pascal”，*IEEE Transactions on Software Engineering* SE-1(2)，1975 年。
- Butler W. Lampson 和 David D. Redell，“Experience with Processes and Monitors in Mesa”，*Communications of the ACM* 23(2)，1980 年。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 14 章“Building Custom Synchronizers”。<https://jcip.net/>
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。
- Wikipedia，“Monitor (synchronization)”。<https://en.wikipedia.org/wiki/Monitor_(synchronization)>
