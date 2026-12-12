---
title: 共享可变状态
slug: 共享可变状态
category: anti-patterns
kind: anti-pattern
summary: 多个并发的线程、任务或请求都可以读取和修改、却没有一个明确的所有者或协调机制的数据，它会产生竞态条件、丢失的更新以及难以重现的缺陷。
aliases:
  - 共享可变状态
  - 未同步的共享状态
  - 共享的全局状态
  - Unsynchronized Shared State
  - Shared Global State
tags:
  - concurrency
  - state-management
  - thread-safety
  - immutability
related:
  - 可变数据
  - 全局数据
  - 不可变对象
  - actor-模型
  - 监视器对象
  - 写时复制
  - 乐观并发控制
  - 单例模式
---
# 共享可变状态

## 概要

共享可变状态是不止一个并发控制流都可以触及并修改的数据：一个 Java 服务中的线程，Node.js 中相互重叠的 `async` 函数，由同一个进程处理的请求，共享内存的工作线程。每一部分单独来看都是合理的；问题在于它们的组合。当两个控制流在没有协调的情况下读写同样的数据时，结果取决于时序，于是你会得到丢失的更新、更新了一半的对象，以及从一位用户泄漏到另一位用户请求中的数据。

## 别名

未同步的共享状态、共享的全局状态。Rust 社区把它所违反的规则概括为“别名与可变性互斥”（aliasing XOR mutability）：一个值可以有许多读者或者一个写者，但绝不能同时两者兼有。Brian Goetz 及其合著者在 *Java Concurrency in Practice*（2006 年）的开头陈述了同样的想法：当几个线程在没有同步的情况下访问一个可变的状态变量时，程序就是有缺陷的，而你修复它的办法是不共享这个变量、让它不可变，或者对每一次访问进行同步。

这个条目关乎的是并发方面的危险。Fowler 的 *Refactoring* 中相邻的代码异味[可变数据](../可变数据/)和[全局数据](../全局数据/)描述的是单线程代码中同样的成分，在那里代价主要在于理解：你无法判断是谁修改了一个值。共享可变状态就是一旦有两件事情同时运行，那些异味所变成的样子。

## 症状

- **海森堡缺陷。** 当你添加日志或挂上一个调试器时就消失了的失败，因为那些会改变时序。这个术语是对海森堡不确定性原理的一个双关；参见 [Heisenbug](https://en.wikipedia.org/wiki/Heisenbug)。
- **丢失的更新和不可能的总数。** 库存变成了负数，计数器少计了数，两位顾客得到了同一个座位，一个余额恰好差了一笔交易。
- **来自错误用户的数据。** 一个响应包含了另一个租户的名字或者另一个请求的 ID，通常是在负载之下。
- **只在负载之下或生产环境中出现的问题。** 在单用户的本地运行中一切正常，有 50 个并发请求时就出问题了。
- **围绕并发的不稳定测试。** 单独运行时通过、并行运行时失败，或者每运行一百次失败一次的测试。参见[不稳定测试](../不稳定测试/)。
- **到处都是防御性的锁。** 代码中零星散布着没有人能说出理由的 `synchronized` 或互斥锁调用，再加上它们所导致的死锁和争用。
- **保存着每个请求数据的模块级 `let` 变量或可变单例**，例如“当前用户”、“当前租户”或“当前事务”。

## 成因

- **把并发当作事后才考虑的事情。** 为一次只有一个调用方而编写的代码，之后被一个线程池、一个异步 Web 框架或者一个会复用实例的无服务器运行时所运行。
- **全局变量的便利。** 一个模块级别的映射或一个[单例模式](../单例模式/)是缓存数据或存放“当前请求”最容易的地方，而它在一次演示中能完美地工作。
- **误解了运行时。** “JavaScript 是单线程的，所以没有竞态条件”只说对了一半。JavaScript 在普通对象上没有数据竞争，但每一个 `await` 都是一个其他任务会运行的点，所以一个跨越了一个 `await` 的“先检查再行动”序列就是一个[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。
- **别名。** 从一个方法中返回一个内部的数组或映射，会把一个可变的引用交出去。Fowler 的 bliki 把单线程的版本称为别名缺陷；有了并发，它就变成了一个竞态条件。
- **先检查再行动以及读取、修改、写入。** “如果库存足够，就减少它”和 `count = count + 1` 是两三个必须作为一个整体发生的步骤。没有[原子性](https://en.wikipedia.org/wiki/Linearizability)，另一个控制流就可能溜进它们之间。这与[检查时间到使用时间](https://en.wikipedia.org/wiki/Time_of_check_to_time_of_use)这一安全缺陷是同样的形态。
- **在没有重新考虑状态的情况下进行横向扩展。** 一个在一台服务器上是事实来源的内存缓存，在第二个实例启动的那一刻就变成错误的了。

## 后果

- **损坏的数据。** 丢失的更新和不一致的不变式到达了数据库和账本，在那里发现和修复它们代价高昂。
- **安全和隐私事故。** 共享变量中的每个请求数据在用户之间泄漏。
- **无法重现的缺陷。** 缺陷取决于一种特定的交错执行，所以它会在流量高峰时出现在生产环境中，而永远不会出现在一位开发者的机器上。调试的成本非常高。
- **对修改的恐惧。** 人们害怕触碰他们无法推理的代码，于是它变得僵化。
- **与锁相关的失败。** 零敲碎打地用锁来修复竞态条件，会引入死锁、优先级反转以及在争用之下的吞吐量崩溃。
- **受阻的扩展。** 你无法安全地运行更多的实例或更多的线程，所以性能方面的工作停滞了。

## 示例

一个票务服务出售普通入场券。一个中间件设置当前顾客，而预订代码检查库存，进行一次支付预授权，然后减少库存。

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation { holdId: string; customerId: string; sku: string; quantity: number }

const PRICE_CENTS = 5_000;
export const stock = new Map<string, number>([["GA-2030-06-01", 2]]);
export const reservations: Reservation[] = [];
let currentCustomerId = "anonymous";

// Called by request middleware before the handler runs.
export function setCurrentCustomer(id: string): void { currentCustomerId = id; }

export async function reserve(sku: string, quantity: number, payments: PaymentHolds): Promise<Reservation> {
  const available = stock.get(sku) ?? 0;
  if (available < quantity) throw new Error(`Sold out: ${sku}`);

  const holdId = await payments.hold(currentCustomerId, quantity * PRICE_CENTS); // other requests run here

  stock.set(sku, available - quantity);
  const reservation = { holdId, customerId: currentCustomerId, sku, quantity };
  reservations.push(reservation);
  return reservation;
}

export function allReservations(): Reservation[] { return reservations; } // hands out the live array
```

两个请求几乎同时到达：

```typescript
import { allReservations, reserve, setCurrentCustomer, stock, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20)); // network latency
    return `hold-${customerId}-${cents}`;
  },
};

setCurrentCustomer("alice");
const forAlice = reserve("GA-2030-06-01", 2, payments);
setCurrentCustomer("bob");
const forBob = reserve("GA-2030-06-01", 2, payments);

console.log(await Promise.all([forAlice, forBob]));
// [ { holdId: 'hold-alice-10000', customerId: 'bob', ... },
//   { holdId: 'hold-bob-10000',   customerId: 'bob', ... } ]
console.log(stock.get("GA-2030-06-01")); // 0, after selling 4 tickets out of 2

allReservations().length = 0; // any caller can wipe the live list
```

三个不同的缺陷来自同一个原因：

1. **丢失的更新（超卖）。** 两个请求都在任何一个到达 `stock.set` 之前读取到了 `available = 2`，所以两者都成功了，并且都写入了 0。一个只有两张票的场馆区域卖出了四张票。
2. **上下文泄漏。** `currentCustomerId` 在 `await` 之后被再次读取，而那时 Bob 的中间件已经覆盖了它。Alice 已付款的预订被记录在了 Bob 的名下。
3. **别名。** `allReservations` 返回了内部的数组，所以一个对它的结果进行排序或清空的报表端点，会改变服务自己的数据。

这里不涉及任何线程。同样的代码在 Java 或 Go 中，有了真正的线程，还会在此之上增加读取撕裂和内存可见性的问题。

## 重构后的方案

Goetz 的三种修复办法就是菜单：不共享，只共享不可变的数据，或者协调每一次访问。在实践中，你会把它们组合起来。给每一份可变状态一个所有者，让一切跨越边界的东西都不可变，并让每一次“检查并更新”成为一个单一的原子步骤。

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation {
  readonly holdId: string;
  readonly customerId: string;
  readonly sku: string;
  readonly quantity: number;
}
export interface RequestContext { readonly customerId: string }

const PRICE_CENTS = 5_000;

// Owns the counts. Every method is synchronous, so in JavaScript's event loop
// each call runs to completion with no other task interleaving.
export class Inventory {
  readonly #onHand: Map<string, number>;
  constructor(initial: Iterable<readonly [string, number]>) { this.#onHand = new Map(initial); }

  tryTake(sku: string, quantity: number): boolean {
    const available = this.#onHand.get(sku) ?? 0;
    if (available < quantity) return false;
    this.#onHand.set(sku, available - quantity);
    return true;
  }

  giveBack(sku: string, quantity: number): void {
    this.#onHand.set(sku, (this.#onHand.get(sku) ?? 0) + quantity);
  }

  snapshot(): ReadonlyMap<string, number> { return new Map(this.#onHand); }
}

export class TicketDesk {
  readonly #reservations: Reservation[] = [];
  constructor(private readonly inventory: Inventory, private readonly payments: PaymentHolds) {}

  // Context is a parameter, not a global, so it cannot change under us.
  async reserve(ctx: RequestContext, sku: string, quantity: number): Promise<Reservation> {
    if (!this.inventory.tryTake(sku, quantity)) throw new Error(`Sold out: ${sku}`);
    try {
      const holdId = await this.payments.hold(ctx.customerId, quantity * PRICE_CENTS);
      const reservation: Reservation = Object.freeze({ holdId, customerId: ctx.customerId, sku, quantity });
      this.#reservations.push(reservation);
      return reservation;
    } catch (err) {
      this.inventory.giveBack(sku, quantity); // compensate if the hold fails
      throw err;
    }
  }

  reservations(): readonly Reservation[] { return [...this.#reservations]; }
}
```

```typescript
import { Inventory, TicketDesk, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20));
    return `hold-${customerId}-${cents}`;
  },
};

const desk = new TicketDesk(new Inventory([["GA-2030-06-01", 2]]), payments);
const results = await Promise.allSettled([
  desk.reserve({ customerId: "alice" }, "GA-2030-06-01", 2),
  desk.reserve({ customerId: "bob" }, "GA-2030-06-01", 2),
]);
console.log(results.map((r) => (r.status === "fulfilled" ? r.value.customerId : String(r.reason))));
// [ 'alice', 'Error: Sold out: GA-2030-06-01' ]
console.log(desk.reservations().length); // 1, and callers get a copy
```

改变了什么：

- **一个所有者，原子操作。** `Inventory` 是唯一触及数量的代码，而 `tryTake` 在一个同步的步骤中完成检查和减少。现在，`await` 位于库存已经被取走之后，如果支付失败，还有一个补偿性的 `giveBack`。在一门有线程的语言中，同样的类会用一个锁来保护它的方法，这就是[监视器对象](../监视器对象/)模式。
- **没有环境上下文。** 顾客作为一个参数传递。当把一个参数穿过许多层传递不切实际时，就使用一种按任务划分的机制，例如 Node 的 `AsyncLocalStorage` 或线程本地存储，而绝不要使用一个模块变量。
- **在边界处使用不可变的值。** 预订是被冻结的[不可变对象](../不可变对象/)，而集合作为副本返回。调用方可以在没有协调的情况下自由地读取。对于以读为主的集合，[写时复制](../写时复制/)提供了同样的保证，而无需在每一次读取时进行复制。

这修复了一个进程内部的竞态条件。一旦你运行两个实例，无论你多么小心地保护内存中的库存，它都是错误的，因为每一个实例都有它自己的副本。把共享的状态移到为协调它而构建的系统之中，并让更新成为有条件的：

```typescript
interface Sql { query(text: string, params: unknown[]): Promise<{ rowCount: number | null }> }

export async function tryTakeInDb(db: Sql, sku: string, quantity: number): Promise<boolean> {
  const result = await db.query(
    "UPDATE ticket_stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1",
    [quantity, sku],
  );
  return result.rowCount === 1;
}
```

数据库把检查和减少作为一条原子语句来执行。对于需要先读取的更新，使用版本列和[乐观并发控制](../乐观并发控制/)。对于有着复杂不变式和许多写者的状态，考虑[Actor 模型](../actor-模型/)：一个参与者拥有状态，并一次处理一条消息，所以状态从来都不会被共享，被共享的只有消息。

## 何时使用

共享可变状态有时是正确的工具，只要它是有意为之的、有所有者的、并且是经过协调的：

- **对性能至关重要的数据结构。** 运行时和数据库内部的并发队列、缓存和计数器有意地共享内存，它们由专家借助原子操作和仔细的内存顺序推理构建而成（Java 的 `java.util.concurrent` 是权威的例子）。使用这些库，而不是自己动手实现。
- **并行的数值计算。** 把一个大缓冲区拆分成互不相交的区域的工作线程（例如 JavaScript 中配合 `Atomics` 使用的 `SharedArrayBuffer`）避免了复制几 GB 的数据。每一个区域在同一时间仍然只有恰好一个写者。
- **进程范围的、以读为主的配置和缓存**，它们在启动时被写入一次，或者通过一次原子的引用交换被整体替换，使读者总是看到一个完整的版本。
- **单线程的工具和脚本**，在那里没有任何东西并发地运行。那时你最多只有较温和的[可变数据](../可变数据/)和[全局数据](../全局数据/)异味。

## 何时不使用

- **对于每个请求或每个用户的数据。** 当前用户、租户、区域设置和事务属于参数或任务本地的上下文，绝不能放在模块变量或单例之中。
- **当一次检查和一次更新跨越了一个 `await` 或一次锁的释放时。** 让这一对操作成为原子的，或者对失败进行补偿。
- **当数据必须在多个实例之间保持正确时。** 一个横向扩展的服务中的内存状态充其量只是一个缓存；把事实来源保存在一个带有事务或条件更新的存储之中。
- **当你返回内部的集合或对象时。** 返回副本或不可变的视图。
- **当你说不出所有者是谁时。** 如果没有人能说出哪个组件被允许修改这份数据，那么这个设计在需要一个锁之前，首先需要一个所有者。

## 相关模式

- [可变数据](../可变数据/)：从许多地方修改数据的代码异味；共享可变状态给它加上了并发。
- [全局数据](../全局数据/)：可以从任何地方触及的数据这一异味，是共享可变状态的一种常见载体。
- [不可变对象](../不可变对象/)：无法改变的状态可以在没有协调的情况下被共享。
- [Actor 模型](../actor-模型/)：通过给每一份状态一个按顺序处理消息的所有者来避免共享。
- [监视器对象](../监视器对象/)：通过用一个锁保护一个对象的方法来协调访问。
- [写时复制](../写时复制/)：让许多读者共享一个值，而写者在私有的副本上工作。
- [乐观并发控制](../乐观并发控制/)：在提交时检测对共享数据的冲突更新。
- [单例模式](../单例模式/)：意外的共享可变状态的一个常见栖身之所。

## 参考文献与延伸阅读

- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。线程安全、原子性、可见性，以及修复不安全共享的三种方式。<https://jcip.net/>
- Maurice Herlihy 和 Nir Shavit，*The Art of Multiprocessor Programming*，Morgan Kaufmann，2008 年。可线性化和并发数据结构的理论。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Mutable Data 和 Global Data 异味。<https://refactoring.com/>
- Martin Fowler，“Aliasing Bug”，martinfowler.com。<https://martinfowler.com/bliki/AliasingBug.html>
- Ben Moseley 和 Peter Marks，“Out of the Tar Pit”，2006 年。论证了可变状态是偶然复杂性的主要来源。
- Steve Klabnik 和 Carol Nichols，*The Rust Programming Language*，“Fearless Concurrency”一章。所有权规则如何在编译时防止数据竞争。<https://doc.rust-lang.org/book/ch16-00-concurrency.html>
- Node.js 文档，“Asynchronous context tracking”（`AsyncLocalStorage`）。<https://nodejs.org/api/async_context.html>
- MDN Web Docs，“SharedArrayBuffer”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>
- Wikipedia，“Thread safety”。<https://en.wikipedia.org/wiki/Thread_safety>
