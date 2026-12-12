---
title: 写时复制
slug: 写时复制
category: concurrency
kind: pattern
summary: 让许多读取者共享某份数据的一个副本，并且只在有人需要改变它的那一刻才制作一个私有副本。
aliases:
  - COW
  - 隐式共享
  - 延迟复制
  - Implicit sharing
  - Lazy copy
tags:
  - concurrency
  - immutability
  - performance
  - memory
related:
  - 不可变对象
  - 读写锁
  - 乐观并发控制
  - 软件事务内存
  - 原型模式
  - 享元模式
  - 延迟初始化
---
# 写时复制

## 概要

写时复制（COW）让好几个所有者在只读取某份数据的期间共享它的一个副本。第一个想要改变这份数据的所有者会得到它自己的私有副本，改变那个副本，并让其他所有人继续看着原件。在一次写入发生之前，副本不花费任何代价，而读取者永远不会看到一个完成到一半的变更。

## 别名

COW、隐式共享（implicit sharing，这是 Qt 中的名字）、延迟复制（lazy copy）。当副本由一个写入者制作、然后通过交换一个单一的引用进行发布时，这种技术常常被称为“写时复制发布”或“读-复制-更新”，尽管 Linux 内核中的读-复制-更新（RCU）是一个更特化的亲戚，它有自己回收旧版本的规则。

## 意图

通过把复制推迟到需要时才进行，让复制变得廉价；并通过保证一个读取者所持有的数据永远不会被就地修改，让读取在没有锁的情况下也是安全的。

## 问题

设想一个订单服务，它为“订单已下达”事件保存着一个监听器列表：一个欺诈检查器、一个邮件发送器、一个分析记录器。分派一个事件会遍历这个列表，并依次等待每一个监听器。与此同时，一次功能开关的变更可能会订阅一个新的监听器，而一个失败了三次的监听器会取消它自己的订阅。

对于一个普通的可变数组，这两种活动会发生冲突。分派器在 `for (const listener of listeners)` 进行到一半时，一个 `await` 让出了控制权，另一个请求调用了 `unsubscribe`，于是数组在循环之下发生了移动。一个监听器被跳过了，或者另一个运行了两次。在一个多线程的语言中，同样的代码可能会抛出一个 `ConcurrentModificationException` 或者破坏内存。在每一次访问周围加一把锁修复了正确性，但现在每一次分派，它每秒发生数千次，都要为只在列表变化时才需要的协调付出代价，而列表的变化一天只发生几次。

第二个相关的问题出现在值类型中。一个购物车服务克隆一个购物车，使客户可以尝试一次“如果我加上这张优惠券会怎样”的预览。大多数预览都会在没有任何改变的情况下被丢弃。为每一次预览深度复制一个 200 行的购物车，会把内存和时间浪费在没有人写入的副本上。

这两个问题有着同样的形态：读取很频繁，写入很罕见，而你想要避免的代价是在每一次读取时都为写入付出代价。

## 背景与制约因素

- **读取的数量远远超过写入。** 监听器列表、路由表、配置和功能开关在每一个请求上都会被读取，而很少被改变。
- **读取者想要一个稳定的视图。** 一个遍历数据的读取者，可能跨越 `await` 点或线程切换，应当从头到尾看到一个一致的版本。
- **读取路径上的锁代价很高。** 它们增加了延迟、竞争以及[死锁](https://en.wikipedia.org/wiki/Deadlock)的风险。
- **当副本很大或很频繁时，复制的代价很高。** 如果大多数克隆从来都不会被修改，在每一次克隆时进行复制就是在浪费工作。
- **内存是有限的。** 在旧的读取者完成期间，同一份数据的好几个存活的版本可能会共存。
- **写入者绝不能丢失彼此的变更。** 两个复制了同一个原件并各自独立发布的写入者，可能会覆盖彼此。

## 解决方案

把一份数据的标识与它的存储分离开来，并且永远不要修改任何其他人可能正在查看的存储。

有两种常见的形式。

**共享存储上的延迟复制。** 一个克隆共享原件的存储，并增加一个共享计数。每一个修改操作首先会问：“我是这份存储唯一的所有者吗？”如果是，它就地进行修改。如果不是，它复制这份存储，放弃它在旧存储中的份额，然后修改新的副本。这就是 [`fork()`](https://en.wikipedia.org/wiki/Fork_(system_call)) 在父进程和子进程之间共享内存页的方式，也是 Swift 数组和 Qt 容器的行为方式，以及 Rust 的 `Cow` 类型的工作方式。

**复制并发布。** 读取者获取一个指向当前版本的引用，并想用多久就用多久。一个写入者复制当前版本，修改副本，然后原子地替换引用。已经持有旧版本的读取者会继续持有它；新的读取者会看到新的版本。Java 的 `CopyOnWriteArrayList` 就是以这种方式工作的。

参与者有：

- **存储**：实际的字节、数组或树。一旦被共享，它就被当作只读的。
- **句柄**：客户端所持有的东西。它指向存储，并且知道它是否独占地拥有这份存储。
- **共享跟踪**：一个引用计数、一个所有权标志，或者垃圾回收器，取决于所采用的形式。
- **发布点**：在复制并发布的形式中，写入者交换、读取者加载的那个单一引用。

写时复制与[不可变对象](../不可变对象/)模式紧密相关。一个不可变对象永远不会改变；一个写时复制句柄在它的所有者看来是可变的，而它之下的存储在被共享的任何时候都表现为不可变的。

## 结构

```mermaid
sequenceDiagram
    participant A as Handle A
    participant B as Handle B
    participant S1 as Storage v1
    participant S2 as Storage v2
    A->>S1: owns (refs = 1)
    B->>S1: clone shares storage (refs = 2)
    A->>S1: read (no copy)
    B->>S1: write requested, refs > 1
    B->>S2: copy v1 into v2, mutate v2
    B-->>S1: release share (refs = 1)
    A->>S1: write in place (sole owner)
```

句柄 A 一开始是版本 1 唯一的所有者。克隆创建了句柄 B，它指向同一份存储，所以这次克隆只花费一次计数器递增。通过任何一个句柄进行的读取都直接触及共享的存储。当 B 想要写入时，它看到有其他人共享着这份存储，于是它进行复制，释放它的份额，并写入它的私有副本。A 现在又是唯一的所有者了，所以它的下一次写入会就地发生，完全没有复制。

## 示例

第一个示例是问题中的监听器注册表，使用的是复制并发布。在 JavaScript 中，一次“写入”和一次“读取”从来不会在字面意义上的同一时刻运行，但遍历中途的一个 `await` 恰恰会产生那种破坏朴素代码的交错。

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

type Listener = (event: OrderPlaced) => Promise<void>;

export class OrderEventBus {
  // Every published version is frozen and never mutated again.
  private listeners: readonly Listener[] = Object.freeze([]);

  subscribe(listener: Listener): () => void {
    this.listeners = Object.freeze([...this.listeners, listener]);
    return () => this.unsubscribe(listener);
  }

  unsubscribe(listener: Listener): void {
    const next = this.listeners.filter((l) => l !== listener);
    if (next.length !== this.listeners.length) this.listeners = Object.freeze(next);
  }

  async publish(event: OrderPlaced): Promise<void> {
    const snapshot = this.listeners; // one stable version for this dispatch
    for (const listener of snapshot) {
      try {
        await listener(event);
      } catch (error) {
        console.error("order listener failed", { orderId: event.orderId, error });
      }
    }
  }
}

const bus = new OrderEventBus();
let fraudFailures = 0;

const stopFraudCheck = bus.subscribe(async (event) => {
  const ok = await checkFraud(event);
  if (!ok && ++fraudFailures >= 3) stopFraudCheck(); // safe during dispatch
});
bus.subscribe(async (event) => sendConfirmationEmail(event.customerId, event.orderId));

await bus.publish({ orderId: "ord_1042", customerId: "cus_77", totalCents: 12_950 });

declare function checkFraud(event: OrderPlaced): Promise<boolean>;
declare function sendConfirmationEmail(customerId: string, orderId: string): Promise<void>;
```

第二个示例是延迟的形式：一个购物车商品行集合，它的克隆在被改变之前都是免费的。JavaScript 有一个垃圾回收器，而不是确定性的析构函数，所以共享计数只有在一个共享者复制离开时才会减少。这已经足够好了：最坏的情况下，在一个克隆未经改变就被丢弃之后，会多发生一次复制。

```typescript
class SharedStorage<T> {
  refs = 1;
  constructor(public readonly items: T[]) {}
}

export class CowList<T> implements Iterable<T> {
  private constructor(private storage: SharedStorage<T>) {}

  static from<T>(items: Iterable<T>): CowList<T> {
    return new CowList(new SharedStorage([...items]));
  }

  clone(): CowList<T> {
    this.storage.refs++;
    return new CowList(this.storage); // O(1): no items copied
  }

  get length(): number {
    return this.storage.items.length;
  }

  at(index: number): T | undefined {
    return this.storage.items.at(index);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.storage.items[Symbol.iterator]();
  }

  push(item: T): void {
    this.writable().push(item);
  }

  update(index: number, change: (item: T) => T): void {
    const items = this.writable();
    if (index < 0 || index >= items.length) throw new RangeError(`no line at ${index}`);
    items[index] = change(items[index]!);
  }

  private writable(): T[] {
    if (this.storage.refs > 1) {
      this.storage.refs--; // give up our share of the old storage
      this.storage = new SharedStorage(this.storage.items.slice());
    }
    return this.storage.items;
  }
}

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const cart = CowList.from<CartLine>([
  { sku: "KB-101", quantity: 1, unitPriceCents: 8_900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2_450 },
]);

const preview = cart.clone(); // shares storage
preview.update(0, (line) => ({ ...line, unitPriceCents: Math.round(line.unitPriceCents * 0.9) }));

console.log(cart.at(0)?.unitPriceCents);    // 8900: original untouched
console.log(preview.at(0)?.unitPriceCents); // 8010: preview has its own copy
```

注意商品行对象是被替换的，而从来不会被修改。一个写时复制容器只保护它自己的结构；如果 `update` 直接修改了 `line.unitPriceCents`，原来的购物车就会通过共享的对象看到这个变化。

## 何时使用

- 数据被读取的频率远远高于被写入的频率，例如监听器列表、路由表、权限集合以及配置快照。
- 读取者需要一个跨越遍历、`await` 点或长时间计算的一致视图，并且不应当阻塞写入者或者被写入者阻塞。
- 你经常克隆值，而大多数克隆从来都不会被修改，例如预览、撤销检查点和进程分叉。
- 数据足够小，或者结构足够清晰，使在每一次写入时复制它是负担得起的。
- 你想要值语义（赋值的行为就像一次复制），而不必为急切的复制付出代价。

## 何时不使用

- 写入很频繁。在每一次插入时复制一个 10,000 个元素的数组，会把一个 O(1) 的操作变成 O(n)，并让垃圾回收器不堪重负。
- 数据很大，而写入是分散的。使用一个带有结构共享的[持久化数据结构](https://en.wikipedia.org/wiki/Persistent_data_structure)，它只复制被改变的路径，而不是整个集合的复制。
- 写入者必须在读取-修改-写入的逻辑上相互协调。写时复制让读取者保持安全，但对于阻止两个写入者丢失彼此的更新毫无作用；你需要[乐观并发控制](../乐观并发控制/)或者在写入者周围加一把锁。
- 读取者必须总是看到最新的值。写时复制的读取者可以合法地根据一个稍微陈旧的快照行动。
- 元素是在版本之间共享的可变对象。容器的复制是浅复制，所以这个模式会给人一种虚假的隔离感。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无锁、无等待的读取，带有一个稳定的快照 | 每一次写入都要为一次复制付出代价，对于扁平的集合是 O(n) |
| 在被写入之前克隆是 O(1) 的 | 好几个版本可能会同时存活，提高了峰值内存 |
| 读取者和写入者永远不会相互阻塞 | 读取者可能会根据陈旧的数据行动 |
| 易于推理：共享的存储永远不会被修改 | 并发的写入者仍然需要它们自己的协调 |
| 天然适合值语义和撤销 | 浅复制会通过共享的元素泄漏修改 |

核心矛盾在于读取代价与写入代价之间。写时复制通过把所有的协调和复制都推给写入者，让读取变得尽可能地廉价。当写入很罕见时，这是一笔极好的交易；而当写入很常见时，这是一笔糟糕的交易。在做出承诺之前，度量读写比以及数据的大小。如果写入很频繁，但读取者仍然需要快照，考虑结构共享，或者一个[读写锁](../读写锁/)，它让读取者可以并行地进行，但在一个写入者持有锁时让它们等待。

## 实现要点

- **原子地发布。** 在多线程的运行时中，引用的交换必须是原子的，并且必须发布完全构建好的副本，例如通过 Java 中的一个 `volatile` 字段，或者 C++ 和 Rust 中的一个原子指针。在 JavaScript 中，一次普通的赋值就足够了，因为 `await` 点之间的代码在运行时不会被打断。
- **串行化写入者。** 两个都读取了版本 5、复制了它并进行发布的写入者，会悄无声息地丢掉一个变更。用一个互斥锁、一个比较并交换循环或者一个单一的写入者任务来保护写入路径。
- **冻结已发布的版本。** 在开发中使用 `Object.freeze` 可以发现意外修改了一个共享快照的代码。TypeScript 的 `readonly` 数组可以在编译时发现它。
- **了解唯一性检查。** 使用引用计数时，“我是唯一的所有者吗？”是一次计数器检查（Swift 的 `isKnownUniquelyReferenced`，C++ 的 `use_count`）。使用垃圾回收时，你无法知道，所以你要显式地跟踪共享，就像示例所做的那样。
- **在长时间的读取者之下关注内存。** 一个持有一个快照几分钟的读取者，会让那整个版本保持存活。在内核和数据库中，回收旧版本是设计中最难的部分。
- **测试交错。** 编写在分派期间取消订阅的测试，并断言快照中的每一个监听器都恰好运行了一次。

## 已知应用

- Unix 和 Linux 的 `fork()` 与子进程共享父进程的内存页，并且只在任何一个进程写入某一页时才复制那一页。
- `java.util.concurrent` 中 Java 的 `CopyOnWriteArrayList` 和 `CopyOnWriteArraySet` 在每一次修改时复制底层数组，并给迭代器一个快照。
- Swift 标准库的数组、字典和字符串为值语义使用了写时复制。
- Qt 的容器类和 `QString` 使用隐式共享。
- Rust 的 `std::borrow::Cow` 持有借用的或者拥有的数据，并且只在请求可变访问时才进行克隆。
- 诸如 ZFS 和 Btrfs 之类的写时复制文件系统从不覆盖存活的块，这让快照变得廉价。
- Immer，一个 JavaScript 库，让你可以针对一个草稿编写修改代码，并产生一个带有结构共享的新的不可变状态。

## 相关模式

- [不可变对象](../不可变对象/)：一个共享的写时复制句柄背后的存储实际上是不可变的；写时复制在其上增加了廉价的、所有者局部的修改。
- [读写锁](../读写锁/)：一种针对读取繁重的数据的替代方案，它避免了复制，但让读取者等待写入者。
- [乐观并发控制](../乐观并发控制/)：通常的伙伴，它阻止并发的写入者在发布新版本时相互覆盖。
- [软件事务内存](../软件事务内存/)：把“在一个私有版本上工作，然后发布”推广到同时处理许多引用。
- [原型模式](../原型模式/)：通过克隆来创建对象；当克隆很少被改变时，写时复制让这些克隆变得廉价。
- [享元模式](../享元模式/)：同样在许多所有者之间共享状态，但共享的状态是内在的，并且根本不会改变。
- [延迟初始化](../延迟初始化/)：把创建某个东西推迟到第一次使用时，就像写时复制把复制推迟到第一次写入时一样。

## 参考文献与延伸阅读

- Wikipedia，“Copy-on-write”。<https://en.wikipedia.org/wiki/Copy-on-write>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。讨论了写时复制集合以及安全发布。
- Oracle，Java SE 21 API 文档，“CopyOnWriteArrayList”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CopyOnWriteArrayList.html>
- Rust 标准库文档，“Cow”。<https://doc.rust-lang.org/std/borrow/enum.Cow.html>
- Chris Okasaki，*Purely Functional Data Structures*，Cambridge University Press，1998 年。关于带有结构共享的持久化结构的标准论述。
- Immer 文档。<https://immerjs.github.io/immer/>
- Wikipedia，“Persistent data structure”。<https://en.wikipedia.org/wiki/Persistent_data_structure>
- Wikipedia，“fork (system call)”。<https://en.wikipedia.org/wiki/Fork_(system_call)>
