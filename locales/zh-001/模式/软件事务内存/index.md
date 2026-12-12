---
title: 软件事务内存
slug: 软件事务内存
category: concurrency
kind: pattern
summary: 把对共享内存的读取和写入组合成原子地提交或重试的事务，而不是用锁来保护这块内存。
aliases:
  - STM
  - 事务内存
  - Transactional memory
tags:
  - concurrency
  - transactions
  - lock-free
  - composability
related:
  - 乐观并发控制
  - 监视器对象
  - 读写锁
  - actor-模型
  - 写时复制
  - 工作单元
  - 通信顺序进程
---
# 软件事务内存

## 概要

软件事务内存（STM）把数据库风格的事务带到了普通的内存中变量上。你把一段代码包装在 `atomically` 中，在其中读写特殊的事务变量，而运行时让整段代码看起来像是在单一的瞬间发生的。如果另一个事务改变了你读取过的某个东西，你的事务会被回滚并重新运行，所以你永远不需要编写一把锁，而小的原子操作可以组合成更大的原子操作。

## 别名

STM。事务内存（TM）是一个总称，它也涵盖了诸如 Intel 的事务同步扩展（TSX）之类的硬件实现。

## 意图

让程序员声明哪些操作必须是原子的，并把并发地运行它们、检测冲突以及重试的工作留给运行时，使正确的并发代码可以像顺序代码那样组合。

## 问题

一个票务服务跟踪每一场活动的座位以及每一个客户的一个预付费钱包。购票必须同时扣减钱包并占用座位：绝不能只做其中一件。退款做的是相反的事情，而当一场演出改期时，一次转移会在两场活动之间移动座位。

使用锁时，这些操作中的每一个都需要获取好几把锁。如果 `buy` 先锁住钱包再锁住活动，而 `reschedule` 先锁住活动再锁住钱包，两个并发的调用就可能[死锁](https://en.wikipedia.org/wiki/Deadlock)。你用一个全局的锁顺序来修复这个问题，而每一个开发人员都必须永远记住它。更糟的是，锁无法组合：你有一个正确的、线程安全的 `debit`，以及一个正确的、线程安全的 `takeSeats`，但先调用一个再调用另一个并不是原子的，而且如果不把它们两个都打开并重写它们的加锁，就没有办法把它们组合起来。

同样的问题也存在于单线程的异步代码中。一次读取钱包、`await` 一个手续费报价、然后写入新余额的购买，可能会在 `await` 处与另一次购买交错，而一次扣款就丢失了。

## 背景与制约因素

- **跨越好几个变量的原子性。** 业务不变量跨越不止一份状态。
- **锁无法组合。** 两个正确的、基于锁的操作组合在一起并不会自动地正确，而锁的顺序是一个全局的、没有强制执行的约定。
- **粗粒度的锁会扼杀并发。** 一把大锁是安全的，但会把一切都串行化。
- **冲突通常很罕见。** 大多数并发的操作触及的是不同的数据。
- **等待一个条件很常见。** “阻塞直到有座位可用”很难用锁和条件变量正确地表达。
- **副作用无法撤销。** 任何离开内存的东西（I/O、网络调用）都无法被运行时回滚。

## 解决方案

用事务变量（TVar，或 ref）取代共享的可变变量，并只允许在一个事务之内触及它们。

1. 一个事务把它读取的每一个变量，连同它看到的版本，记录在一个**读集合**中，并把每一次写入缓冲在一个**写集合**中，而不触及共享的内存。
2. 在提交时，运行时进行**校验**：读集合中的每一个变量都必须仍然是事务所看到的那个版本。如果是，它原子地发布写集合并提升版本。如果不是，它丢弃写集合，并从头重新运行这个事务。
3. 一个事务可以调用 **retry** 来表示“状态对我来说还不合适”。运行时放弃它，并只在它读取过的某个变量发生变化之后才重新运行它，这取代了条件变量。

参与者有：

- **事务变量**：持有一个值和一个版本号。
- **事务**：读集合、写集合，以及它开始时所基于的快照版本。
- **原子块**：作为一个事务运行、并且可能会被重新运行许多次的代码。
- **运行时**：执行校验、提交、冲突处理以及为 retry 进行唤醒。

这是带着语言支持应用于内存的[乐观并发控制](../乐观并发控制/)。STM 所增加的是组合：任何接受一个事务的函数都可以从任何其他函数中被调用，而组合起来的工作作为一个整体提交。Tim Harris、Simon Marlow、Simon Peyton Jones 和 Maurice Herlihy 在 2005 年展示了 `retry` 和 `orElse` 如何让即使是阻塞的操作也变得可以组合。

## 结构

```mermaid
flowchart TD
    Start([atomically]) --> Run[run block: reads logged, writes buffered]
    Run --> Retry{called retry?}
    Retry -- yes --> Wait[wait until a variable in the read set changes]
    Wait --> Start
    Retry -- no --> Validate{read set unchanged?}
    Validate -- no --> Start
    Validate -- yes --> Commit[publish write set, bump versions, wake waiters]
    Commit --> Done([return result])
```

每一次尝试都针对一个一致的快照运行这段代码，记录读取并缓冲写入。如果这段代码请求重试，运行时会把它停放起来，直到它读取过的某个东西发生变化。否则运行时会校验读集合。一次冲突会让事务带着一个新的快照回到开头；一个干净的读集合让被缓冲的写入一下子全部变得可见。

## 示例

这个紧凑的 STM 使用一个全局的版本时钟，秉承了事务锁定 II（TL2）算法的精神。在 JavaScript 中，提交步骤是同步运行的，所以它在事件循环上无需任何锁就是原子的。有趣的冲突来自跨越 `await` 点的事务。

```typescript
let globalClock = 0;

export class TVar<T> {
  version = 0;
  readonly waiters = new Set<() => void>();
  constructor(public value: T) {} // touch only through a Transaction
}

class ConflictSignal extends Error {}
class RetrySignal extends Error {}

export class Transaction {
  private readonly readVersion = globalClock;
  private readonly reads = new Map<TVar<unknown>, number>();
  private readonly writes = new Map<TVar<unknown>, unknown>();

  read<T>(tvar: TVar<T>): T {
    if (this.writes.has(tvar)) return this.writes.get(tvar) as T;
    // Changed since we started: reading it would mix two snapshots.
    if (tvar.version > this.readVersion) throw new ConflictSignal();
    this.reads.set(tvar, tvar.version);
    return tvar.value;
  }

  write<T>(tvar: TVar<T>, value: T): void {
    this.writes.set(tvar, value);
  }

  modify<T>(tvar: TVar<T>, change: (current: T) => T): void {
    this.write(tvar, change(this.read(tvar)));
  }

  retry(): never {
    throw new RetrySignal();
  }

  commit(): boolean {
    for (const [tvar, seen] of this.reads) if (tvar.version !== seen) return false;
    if (this.writes.size === 0) return true;
    const writeVersion = ++globalClock;
    const toWake = new Set<() => void>();
    for (const [tvar, value] of this.writes) {
      tvar.value = value;
      tvar.version = writeVersion;
      tvar.waiters.forEach((w) => toWake.add(w));
    }
    toWake.forEach((wake) => wake());
    return true;
  }

  waitForChange(signal?: AbortSignal): Promise<void> {
    if (this.reads.size === 0) throw new Error("retry() without reads would wait forever");
    return new Promise((resolve, reject) => {
      const vars = [...this.reads.keys()];
      const cleanup = () => {
        vars.forEach((v) => v.waiters.delete(wake));
        signal?.removeEventListener("abort", onAbort);
      };
      const wake = () => { cleanup(); resolve(); };
      const onAbort = () => { cleanup(); reject(signal?.reason); };
      if ([...this.reads].some(([v, seen]) => v.version !== seen)) return resolve();
      vars.forEach((v) => v.waiters.add(wake));
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export async function atomically<T>(
  block: (tx: Transaction) => T | Promise<T>,
  options: { maxConflicts?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const maxConflicts = options.maxConflicts ?? 100;
  for (let conflicts = 0; conflicts < maxConflicts; ) {
    options.signal?.throwIfAborted();
    const tx = new Transaction();
    try {
      const result = await block(tx);
      if (tx.commit()) return result;
      conflicts++;
    } catch (error) {
      if (error instanceof ConflictSignal) conflicts++;
      else if (error instanceof RetrySignal) await tx.waitForChange(options.signal);
      else throw error; // business error: abort, nothing was written
    }
  }
  throw new Error(`transaction gave up after ${maxConflicts} conflicts`);
}
```

小的操作接受一个事务，并可以自由地组合。`buyTickets` 是原子的，因为两个辅助函数都在同一个事务之内运行，而它们中的任何一个都不知道也不在乎这一点。

```typescript
class InsufficientFundsError extends Error {}
class SoldOutError extends Error {}

function debit(tx: Transaction, wallet: TVar<number>, cents: number): void {
  const balance = tx.read(wallet);
  if (balance < cents) throw new InsufficientFundsError(`balance ${balance} < ${cents}`);
  tx.write(wallet, balance - cents);
}

function takeSeats(tx: Transaction, seats: TVar<number>, count: number): void {
  const available = tx.read(seats);
  if (available < count) throw new SoldOutError(`only ${available} seats left`);
  tx.write(seats, available - count);
}

const wallets = new Map([["cus_77", new TVar(20_000)], ["cus_91", new TVar(9_000)]]);
const concertSeats = new TVar(2);
const priceCents = 4_500;

async function buyTickets(customerId: string, count: number): Promise<number> {
  const wallet = wallets.get(customerId);
  if (!wallet) throw new Error(`unknown customer ${customerId}`);
  return atomically(async (tx) => {
    takeSeats(tx, concertSeats, count);
    const feeCents = await quoteServiceFee(count); // must be a pure, repeatable read
    const total = count * priceCents + feeCents;
    debit(tx, wallet, total);
    return total;
  });
}

// Waits (without polling) until a refund or a new release frees seats.
function waitForSeats(tx: Transaction, minimum: number): void {
  if (tx.read(concertSeats) < minimum) tx.retry();
}

const results = await Promise.allSettled([buyTickets("cus_77", 2), buyTickets("cus_91", 2)]);
// One purchase commits; the other reruns, sees 0 seats, and rejects with SoldOutError.

declare function quoteServiceFee(ticketCount: number): Promise<number>;
```

两次购买都在版本 0 读取了 `concertSeats`，然后在手续费报价处暂停。第一个恢复的提交了，并提升了版本。第二个校验失败，针对新的快照重新运行，然后抛出 `SoldOutError`，钱包保持不变。一个候补名单工作者可以调用 `atomically((tx) => { waitForSeats(tx, 2); takeSeats(tx, concertSeats, 2); })`，并睡眠直到有座位出现。

## 何时使用

- 好几个共享的变量必须一起变化，而操作的组合是开放的。
- 竞争处于低到中等的程度：许多事务并发地运行，但它们很少触及同样的变量。
- 你需要可组合的阻塞，例如“从这个队列中取，否则就从那个队列中取”，这用锁和条件变量来实现很别扭。
- 你的语言或运行时有成熟的 STM 支持，例如 Haskell、Clojure 或 Scala 的库。
- 正确性和可维护性比榨取最后一纳秒更重要。

## 何时不使用

- 事务必须执行 I/O、发送消息或调用带有副作用的外部服务。那些无法被回滚，而一次重新运行会重复它们。
- 少数几个变量极其热门。持续的冲突会导致反复的重新运行、浪费的工作，并可能让长事务[饥饿](https://en.wikipedia.org/wiki/Starvation_(computer_science))；一把锁或者一个单一的所有者，就像在[Actor 模型](../actor-模型/)中那样，效果更好。
- 状态无论如何都由一个线程或一个 Actor 拥有。消息传递完全避免了共享。
- 你的运行时没有 STM，而你要为生产环境自己实现一个。其中的微妙之处（不透明性、内存回收、公平性）相当可观。
- 数据存在于一个数据库中。使用数据库的事务，或者在行上使用[乐观并发控制](../乐观并发控制/)，而不是一个可能会与之不一致的内存中的层。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有由锁顺序导致的死锁 | 当事务发生冲突并重新运行时会浪费工作 |
| 原子操作可以组合成更大的原子操作 | 事务之内不能有 I/O 或不可逆的副作用 |
| `retry` 提供了无需条件变量的阻塞 | 每一次读取和写入都有簿记的开销 |
| 不相交数据的读取者和写入者完全并行地运行 | 在竞争之下，长事务可能会饥饿 |
| 代码说明的是什么必须是原子的，而不是如何加锁 | 性能比使用锁更难预测 |

核心矛盾在于可组合性与可预测性之间。锁让你可以精确地控制代价和顺序，而当你试图组合它们时就会分崩离析。STM 给了你组合能力以及免于死锁的自由，而作为交换，你要接受那些代价取决于你在代码中看不到的竞争的重新运行。STM 在能够强制执行“事务之内没有副作用”这条规则的语言中大放异彩，这就是为什么 Haskell 的类型系统，其中 `STM` 动作不能执行 `IO`，让它在那里如此成功。

## 实现要点

- **让事务保持简短而纯粹。** 在之前或之后进行 I/O。如果你必须在内部读取外部数据，就像手续费报价那样，让它是幂等的，并接受它可能会运行好几次。
- **保证一致的快照。** 一个看到了另一个事务一半写入的事务，可能会在校验发现之前永远循环下去或者除以零。一个全局的版本时钟，就像示例中那样，提供了这种被称为不透明性（opacity）的性质。
- **存储不可变的值。** 一个持有可变对象的 `TVar` 可能会在运行时没有注意到的情况下被改变。与[写时复制](../写时复制/)或不可变数据结合使用。
- **为重新运行设定上限并添加退避。** 在竞争之下，在尝试之间进行退避，并在冲突太多次之后给出一个清晰的错误。
- **注意混合使用。** 把受 STM 保护的状态与受锁保护的或不受保护的状态混合在一起，会重新引入你已经消除的竞争。
- **用强制的冲突进行测试。** 在读取与提交之间插入 `await` 点或随机延迟，使重新运行在测试中发生。

## 已知应用

- Glasgow Haskell Compiler（GHC）在 `stm` 包中提供了 STM，带有 `TVar`、`retry` 和 `orElse`。
- Clojure 的 ref 和 `dosync` 实现了多版本 STM，用于对好几个引用进行协调的变更。
- ZIO 和 Cats Effect 为 Scala 提供了 STM 库。
- Intel TSX 和 IBM POWER 处理器实现了硬件事务内存，而一些运行时用它来省略锁。
- 研究人员把 STM 移植到了 C++、Java 和 .NET；Microsoft 的实验性 STM.NET 已经停止开发，这本身就是关于在不纯的语言中实现它的难度的一个有用的数据点。

## 相关模式

- [乐观并发控制](../乐观并发控制/)：STM 应用于内存变量的那个通用的读取、校验、写入方案。
- [监视器对象](../监视器对象/)：基于锁的替代方案，它一次保护一个对象，并且无法跨对象组合。
- [读写锁](../读写锁/)：改善了一个资源的读取并发性，但仍然需要跨越好几个资源的锁顺序。
- [Actor 模型](../actor-模型/)：通过给每一份状态一个所有者，完全避免了共享内存。
- [通信顺序进程](../通信顺序进程/)：通过通道而不是共享变量进行协调。
- [写时复制](../写时复制/)：让存储在事务变量中的值安全地保持不可变。
- [工作单元](../工作单元/)：企业级的对应物，它缓冲对领域对象的变更，并把它们一起提交到一个数据库。

## 参考文献与延伸阅读

- Nir Shavit 和 Dan Touitou，“Software Transactional Memory”，*Proceedings of the 14th ACM Symposium on Principles of Distributed Computing (PODC)*，1995 年。<https://doi.org/10.1145/224964.224987>
- Tim Harris、Simon Marlow、Simon Peyton Jones 和 Maurice Herlihy，“Composable Memory Transactions”，*Proceedings of the 10th ACM SIGPLAN Symposium on Principles and Practice of Parallel Programming (PPoPP)*，2005 年。<https://doi.org/10.1145/1065944.1065952>
- Maurice Herlihy 和 J. Eliot B. Moss，“Transactional Memory: Architectural Support for Lock-Free Data Structures”，*Proceedings of the 20th Annual International Symposium on Computer Architecture (ISCA)*，1993 年。<https://doi.org/10.1145/165123.165164>
- Dave Dice、Ori Shalev 和 Nir Shavit，“Transactional Locking II”，*Distributed Computing (DISC 2006)*，Lecture Notes in Computer Science 4167，Springer，2006 年。
- Simon Peyton Jones，“Beautiful Concurrency”，载于 Andy Oram 和 Greg Wilson（编），*Beautiful Code*，O'Reilly，2007 年。
- Maurice Herlihy 和 Nir Shavit，*The Art of Multiprocessor Programming*，Morgan Kaufmann，2008 年。包括一章关于事务内存的内容。
- Calin Cascaval 等，“Software Transactional Memory: Why Is It Only a Research Toy?”，*ACM Queue*，2008 年。
- Haskell `stm` 包文档。<https://hackage.haskell.org/package/stm>
- Clojure 文档，“Refs and Transactions”。<https://clojure.org/reference/refs>
- Wikipedia，“Software transactional memory”。<https://en.wikipedia.org/wiki/Software_transactional_memory>
