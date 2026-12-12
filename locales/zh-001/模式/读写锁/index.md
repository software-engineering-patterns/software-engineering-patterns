---
title: 读写锁
slug: 读写锁
category: concurrency
kind: pattern
summary: 一把有两种模式的锁，读取者使用共享模式，写入者使用独占模式，使许多读取者可以一起进行，而一个写入者可以独占数据。
aliases:
  - 读者-写者锁
  - 共享-独占锁
  - RW Lock
  - Readers-Writer Lock
  - Shared-Exclusive Lock
tags:
  - concurrency
  - locking
  - synchronization
  - performance
related:
  - 监视器对象
  - 写时复制
  - 乐观并发控制
  - 作用域锁
  - 策略化锁
  - 悲观离线锁
  - 双重检查锁定
  - 分布式锁
---
# 读写锁

## 概要

一个读写锁用两种模式取代了一把独占锁。任意数量的读取者可以同时持有这把锁，因为读取不会改变任何东西；一个写入者需要独占的访问，所以它会等待，直到没有读取者或写入者剩下，然后阻塞其他所有人。当读取的数量远远超过写入、并且每一次读取都要花费实实在在的时间时，这让读取者可以并行地运行，而不是排成单列纵队。

## 别名

读者-写者锁（Readers-Writer Lock）、共享-独占锁（Shared-Exclusive Lock）、RW Lock。在数据库中，同样的思想以共享（S）锁和排他（X）锁的形式出现。Wikipedia 把它归在 [readers-writer lock](https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock) 之下。

## 意图

允许对共享数据进行并发的只读访问，同时保证一个写入者可以独占数据，使读取者永远不会看到一个完成到一半的更新，而写入者之间永远不会发生冲突。

## 问题

一个订单服务根据存储在本地磁盘上的一组区域价格表进行报价：一个保存着货币汇率和一个目录版本的 `manifest.json`，再加上每个区域一个文件。一次报价先读取清单，然后读取该区域的文件，而它必须看到来自同一次发布的两者；一个来自版本 42 的清单与一个来自版本 43 的价格文件组合在一起，会产生一个错误的总额。

每小时一次，一个同步作业下载新的价格表，并一个接一个地重写这些文件。每一步都是一次异步的文件操作，所以在写入之间报价会继续运行。如果没有协调，一些报价会读到新旧文件的混合。

第一个修复是在报价和同步周围都加上一把普通的[互斥锁](https://en.wikipedia.org/wiki/Lock_(computer_science))。这是正确的，但现在报价一次只能运行一个。每秒有数百次报价，而每小时只有一次同步，你却为了防范那一次而让数百次报价相互等待。读取与读取之间并不冲突；只有写入者才是危险的。

## 背景与制约因素

- **读取占主导。** 数据被读取的频率远远高于它变化的频率，常常相差好几个数量级。
- **读取花费的时间长到足以产生影响。** 如果一次读取只是几纳秒的内存中工作，一把普通的锁比一个读写锁的簿记更廉价。当读取涉及 I/O、大规模遍历或者多个步骤时，这个模式才会得到回报。
- **写入者需要独占。** 一个改变好几个相关部分的写入者绝不能被观察到进行到一半的状态。
- **写入者绝不能饥饿。** 在源源不断的相互重叠的读取者之下，一把朴素的锁永远不会达到零个读取者，而写入者会永远等待下去。
- **读取者也绝不能饥饿。** 一个总是偏向写入者的策略，可能会在写入繁重的负载下让读取者停滞。
- **升级很诱人，也很危险。** 持有一个读锁然后又想要写入的代码，在两个读取者同时尝试升级时，是[死锁](https://en.wikipedia.org/wiki/Deadlock)的一个典型来源。

## 解决方案

跟踪两件事：当前有多少个读取者持有这把锁，以及是否有一个写入者持有它。根据几条规则授予请求：

- 当没有写入者持有锁、并且在写入者优先或公平的策略下没有写入者在等待时，一个**读取**请求会被授予。
- 当没有写入者也没有读取者持有锁时，一个**写入**请求会被授予。
- 当一个写入者释放时，根据策略，唤醒下一个写入者，或者唤醒正在等待的整批读取者。
- 当最后一个读取者释放时，唤醒下一个正在等待的写入者。

参与者有：

- **共享资源**：被保护的数据或外部状态（价格文件）。
- **读写锁**：持有读取者计数、写入者标志以及等待者队列，并执行策略。
- **读取者**：以共享模式获取锁，并且绝不能修改资源。
- **写入者**：以独占模式获取锁，并且可以修改任何东西。

策略才是真正的设计决策。**读取者优先**让读取吞吐量最大化，但可能让写入者饥饿。**写入者优先**让新的读取者排在任何正在等待的写入者后面，这让数据保持新鲜，但可能在繁重的写入之下让读取者饥饿。**公平（FIFO，或阶段公平）**策略按到达的顺序授予，并把连续的读取者批量放行。Courtois、Heymans 和 Parnas 在 1971 年把前两种变体描述为[读者-写者问题](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem)。

## 结构

```mermaid
sequenceDiagram
    participant R1 as Reader 1
    participant R2 as Reader 2
    participant L as Read-write lock
    participant W as Writer
    participant R3 as Reader 3
    R1->>L: acquire read
    L-->>R1: granted (readers = 1)
    R2->>L: acquire read
    L-->>R2: granted (readers = 2)
    W->>L: acquire write
    Note over L: writer queued, readers active
    R3->>L: acquire read
    Note over L: queued behind the writer
    R1->>L: release read
    R2->>L: release read
    L-->>W: granted (exclusive)
    W->>L: release write
    L-->>R3: granted
```

读取者 1 和 2 共享这把锁。写入者到达，并因为有活跃的读取者而排队。读取者 3 在写入者之后到达，而在这个公平的策略下，它在写入者后面等待，而不是插队到前面；这正是防止写入者饥饿的东西。当最后一个较早的读取者离开时，写入者单独运行，然后排队的读取者继续进行。

## 示例

在 JavaScript 中，普通的同步代码无法被打断，所以只有当一个临界区跨越 `await` 点时锁才有意义，而这恰恰是多步骤文件 I/O 的情况。这把锁按到达的顺序授予请求，并让连续的读取者一起进入。

```typescript
type Waiter = { mode: "read" | "write"; grant: () => void };

export class AsyncReadWriteLock {
  private readers = 0;
  private writing = false;
  private readonly waiters: Waiter[] = [];

  async withRead<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("read");
    try {
      return await work();
    } finally {
      this.readers--;
      this.drain();
    }
  }

  async withWrite<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("write");
    try {
      return await work();
    } finally {
      this.writing = false;
      this.drain();
    }
  }

  private acquire(mode: "read" | "write"): Promise<void> {
    return new Promise<void>((grant) => {
      this.waiters.push({ mode, grant });
      this.drain();
    });
  }

  // Grant from the head of the queue: a batch of readers, or one writer.
  private drain(): void {
    while (this.waiters.length > 0 && !this.writing) {
      const next = this.waiters[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.waiters.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.waiters.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

存储使用这把锁，使一次报价总是看到来自同一次发布的清单和区域文件。

```typescript
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

interface Manifest { version: number; usdRates: Record<string, number> }
interface PriceList { currency: string; prices: Record<string, number> } // sku -> minor units

export class PriceListStore {
  private readonly lock = new AsyncReadWriteLock();

  constructor(private readonly directory: string) {}

  async quote(region: string, sku: string, quantity: number) {
    return this.lock.withRead(async () => {
      const manifest = await this.readJson<Manifest>("manifest.json");
      const list = await this.readJson<PriceList>(`${region}.json`);
      const unitPrice = list.prices[sku];
      if (unitPrice === undefined) throw new Error(`no price for ${sku} in ${region}`);
      const rate = manifest.usdRates[list.currency] ?? 1;
      return { version: manifest.version, totalUsdCents: Math.round(unitPrice * quantity * rate) };
    });
  }

  async publish(manifest: Manifest, lists: Map<string, PriceList>): Promise<void> {
    await this.lock.withWrite(async () => {
      for (const [region, list] of lists) await this.writeJson(`${region}.json`, list);
      await this.writeJson("manifest.json", manifest); // manifest last
    });
  }

  private async readJson<T>(name: string): Promise<T> {
    return JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as T;
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    const target = path.join(this.directory, name);
    await writeFile(`${target}.tmp`, JSON.stringify(value));
    await rename(`${target}.tmp`, target); // each file replaced atomically
  }
}

const store = new PriceListStore("/var/lib/orders/prices");

// Hundreds of concurrent quotes share the read lock...
const quotes = await Promise.all(
  cartLines.map((line) => store.quote("eu-west", line.sku, line.quantity)),
);
// ...while the hourly sync waits for them, then runs alone.
setInterval(async () => {
  const { manifest, lists } = await downloadPriceLists();
  await store.publish(manifest, lists);
}, 60 * 60 * 1_000);

declare const cartLines: { sku: string; quantity: number }[];
declare function downloadPriceLists(): Promise<{ manifest: Manifest; lists: Map<string, PriceList> }>;
```

注意下载发生在写锁之外。只有短暂的发布步骤是独占的；在一次缓慢的网络调用期间持有一个写锁，会在它的整个持续期间阻塞每一次报价。

## 何时使用

- 共享数据被读取的频率远高于被写入的频率，并且单次读取足够长（I/O、多步骤、大规模扫描），使并行地运行它们能得到回报。
- 一个写入者更新好几个必须看起来一起变化的相关部分。
- 你需要就地更新，并且负担不起在每一次写入时复制整个结构。
- 你的平台提供了一个经过良好测试的实现（Java 中的 `ReentrantReadWriteLock`，.NET 中的 `ReaderWriterLockSlim`，Rust 中的 `RwLock`，Go 中的 `sync.RWMutex`，POSIX 中的 `pthread_rwlock_t`）。

## 何时不使用

- 临界区很小。额外的簿记（以及共享读取者计数上的缓存行竞争）可能会让一个读写锁比一个普通的互斥锁更慢。在切换之前进行度量。
- 写入很频繁。在读取和写入大致平衡时，这把锁的行为就像一个带有额外开销的互斥锁。
- 数据小到可以被复制。[写时复制](../写时复制/)，其中写入者构建一个新的不可变快照并交换一个引用，让读取者完全不需要加锁。在示例中，把每一个版本写入一个新的目录并交换一个指针，就能完全去掉这把锁。
- 冲突很罕见，而读取者可以重试。[乐观并发控制](../乐观并发控制/)（或者 Java 的 `StampedLock` 乐观读取）避免了阻塞写入者。
- 保护必须跨越进程或机器。一把进程内的锁对另一个实例毫无作用；使用数据库加锁、文件锁或者一个[分布式锁](../分布式锁/)。
- 锁会在用户的思考时间内被持有。那是一个业务事务；参见[悲观离线锁](../悲观离线锁/)，它提供了它自己的共享和独占变体。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 读取者并行地运行，成倍地提高了读取吞吐量 | 比一个互斥锁更复杂，并且有一个你必须选择的策略 |
| 写入者仍然得到完全的独占和一致的视图 | 在错误的策略下，写入者或读取者会[饥饿](https://en.wikipedia.org/wiki/Starvation_(computer_science)) |
| 在读取繁重的代码中可以直接替换一个互斥锁 | 在许多核心上，共享的读取者计数器可能会变成一个竞争点 |
| 支持就地更新而无需复制 | 从读锁到写锁的升级会招致死锁 |
| 在标准库中广泛可用 | 一个长时间的读取者会推迟每一个写入者，然后一个排队的写入者又会推迟每一个新的读取者 |

核心矛盾在于读取并发与写入延迟之间。每一种策略都是一个关于谁来等待的选择：偏向读取者，写入可能永远不会发生；偏向写入者，一个繁忙的写入者会让读取停滞；保持公平，你就要接受两者各有一些。第二个矛盾是与更简单的设计之间的。一个读写锁是一个互斥锁的精细化，而对于许多以读取为主的工作负载，一个被整体替换的快照胜过两者。当更新必须就地进行、而读取很长时，才求助于一个读写锁；否则就考虑一下你到底是否需要一把锁。

## 实现要点

- **选择并记录策略。** 示例是公平的：请求按到达的顺序被授予，而连续的读取者被批量放行。Java 的 `ReentrantReadWriteLock` 提供了一个公平模式和一个非公平的默认模式；检查你的库是怎么做的。
- **不要升级。** 大多数实现禁止在持有读锁的同时获取写锁，因为两个同时升级的读取者会死锁。释放读锁，获取写锁，然后重新检查状态（[双重检查锁定](../双重检查锁定/)的风格）。从写锁降级到读锁通常是允许的。
- **让写入保持简短。** 在锁之外准备新的数据，并只在安装它时持有写锁。
- **总是释放。** 使用 `try`/`finally` 或[作用域锁](../作用域锁/)，使一个异常无法让锁被永远持有。
- **可重入性各不相同。** 有些锁让一个线程可以重新获取一个它已经持有的读锁；另一些在中间有一个写入者在排队时会死锁。像示例中这样的异步锁完全不可重入，所以不要从 `publish` 内部调用 `quote`。
- **显式地测试饥饿。** 启动一连串相互重叠的读取者，把一个写入者放入队列，并断言写入者在一个时限之内完成。然后反过来再做一次。
- **当你不确定它是否胜过一个互斥锁时，让锁策略可以替换**；[策略化锁](../策略化锁/)描述了那种设计。

## 已知应用

- Java 的 `java.util.concurrent.locks.ReentrantReadWriteLock` 和增加了乐观读取的 `StampedLock`。
- .NET 的 `System.Threading.ReaderWriterLockSlim`。
- Rust 的 `std::sync::RwLock` 和 Go 的 `sync.RWMutex`。
- POSIX 线程的 `pthread_rwlock_t`。
- Linux 内核的 `rwlock_t` 和 `rw_semaphore`，用于诸如进程地址空间映射之类的结构。
- 数据库引擎在行、页和表上的共享锁和排他锁。

## 相关模式

- [监视器对象](../监视器对象/)：单一模式的替代方案；更简单，并且在临界区很短时更好。
- [写时复制](../写时复制/)：读取者在不加锁的情况下获取一个快照，而写入者换入一个新的快照；对于以读取为主的数据常常是更好的选择。
- [乐观并发控制](../乐观并发控制/)：进行校验而不是阻塞，这适合冲突很少的工作负载。
- [作用域锁](../作用域锁/)：保证在每一条退出路径上都会释放。
- [策略化锁](../策略化锁/)：让在一个互斥锁、一个读写锁或者不加锁之间的选择变得可配置。
- [悲观离线锁](../悲观离线锁/)：共享锁和独占锁的业务事务版本。
- [双重检查锁定](../双重检查锁定/)：当从一个读锁转到一个写锁时，你所需要的获取后重新检查的纪律。
- [分布式锁](../分布式锁/)：当读取者和写入者位于不同的进程中时你所需要的东西。

## 参考文献与延伸阅读

- P. J. Courtois、F. Heymans 和 D. L. Parnas，“Concurrent Control with 'Readers' and 'Writers'”，*Communications of the ACM* 14(10)，1971 年。<https://doi.org/10.1145/362759.362813>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 13 章“Explicit Locks”。<https://jcip.net/>
- Maurice Herlihy、Nir Shavit、Victor Luchangco 和 Michael Spear，*The Art of Multiprocessor Programming*，第 2 版，Morgan Kaufmann，2020 年。介绍了读者-写者锁的实现以及公平性。
- Oracle，“ReentrantReadWriteLock”，Java SE 21 API 文档。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html>
- Oracle，“StampedLock”，Java SE 21 API 文档。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/StampedLock.html>
- Microsoft，“ReaderWriterLockSlim Class”，.NET API 文档。<https://learn.microsoft.com/en-us/dotnet/api/system.threading.readerwriterlockslim>
- Rust 标准库文档，“RwLock”。<https://doc.rust-lang.org/std/sync/struct.RwLock.html>
- Wikipedia，“Readers-writer lock”。<https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
