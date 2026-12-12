---
title: 双重检查锁定
slug: 双重检查锁定
category: concurrency
kind: pattern
summary: 在不加锁的情况下检查一个条件，只有当它看起来未被满足时，才获取锁并再检查一次，然后再去做昂贵的一次性工作。
aliases:
  - 双重检查锁定优化
  - DCL
  - Double-Checked Locking Optimization
tags:
  - concurrency
  - lazy-initialization
  - locking
  - memory-model
related:
  - 延迟初始化
  - 单例模式
  - 作用域锁
  - 线程安全接口
  - 监视器对象
  - future-与-promise
  - 读写锁
---
# 双重检查锁定

## 概要

双重检查锁定保护一项一次性的（或者很少重复的）工作，例如构建一个共享的对象或者刷新一个缓存的凭据。调用方首先在不加任何锁的情况下测试条件；只有当它看起来未被满足时，它们才会获取锁，再测试一次，并在仍然需要时完成这项工作。快速路径只花费一次读取，缓慢路径是正确的，而即使许多调用方同时到达，这项工作也恰好只发生一次。它也是软件中被错误实现得最出名的模式之一，所以细节很重要。

## 别名

双重检查锁定优化（Double-Checked Locking Optimization，这是 Douglas Schmidt 和 Tim Harrison 以及 POSA2 中使用的名字）。常常简称为 DCL。

## 意图

当一把锁只在一个条件第一次（或者罕见地）变为假时才被需要时，减少在一条热路径上获取这把锁的代价，同时仍然保证受保护的工作只运行一次，并且每一个调用方都能看到它完整完成的结果。

## 问题

你的计费服务调用一个使用 [OAuth](https://en.wikipedia.org/wiki/OAuth) 客户端凭据的支付提供商。每一个请求都需要一个访问令牌，而一个令牌持续一个小时。获取一个令牌很慢（一次网络往返），并且受到提供商的速率限制。

第一个版本检查“我是否有一个新鲜的令牌？”，如果没有就获取一个。在流量很小时它是有效的。然后一次部署在高峰时段重启了服务，而 200 个请求在第一秒内到达。它们中的每一个都看到“没有令牌”，每一个都调用了令牌端点，而提供商因为超出了它的速率限制而拒绝了它们中的大多数。那些请求失败了，而下一个小时的过期又以更小的规模触发了同样的蜂拥。那是一个附带着[惊群](https://en.wikipedia.org/wiki/Thundering_herd_problem)的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。

显而易见的修复方法是把整个“检查并且可能获取”的序列放在一把锁之下。这是正确的，但现在每一个请求，在令牌有效的整整一个小时内，都要在一把锁上排队，只是为了读取一个几乎从不变化的字符串。在一个多线程的运行时中，那种串行化表现为每一个请求上的竞争；在一个异步的运行时中，它增加了一次队列跳转，并且每当其中任何一个请求迟迟不释放锁时，就会把并发的请求变成单列纵队。

你只想在锁可能起作用时才使用它：当令牌缺失或者陈旧时。

## 背景与制约因素

- **条件几乎总是已经被满足了。** 初始化只发生一次；刷新每小时发生一次。读取每秒发生数千次。
- **受保护的工作绝不能运行两次。** 重复的工作会浪费金钱、触发速率限制，或者对于真正的单例来说，会创建两个本应是一个的实例。
- **锁在每一次获取时都有代价**，即使是没有竞争的锁，而有竞争的锁会把调用方串行化。
- **读取者绝不能看到一个构建到一半的结果。** 在许多平台上，如果没有显式的内存顺序，另一个线程可能会在观察到一个新对象的字段之前就观察到指向它的引用。这正是多年来让这个模式失效的制约因素。
- **常常存在更简单的替代方案。** 许多语言现在都提供了一个能正确完成这一切的延迟或一次性原语。

## 解决方案

测试条件两次：一次不加锁，一次加锁。

1. 在不加锁的情况下读取共享状态。如果条件成立（对象存在，令牌是新鲜的），立即返回。这是快速路径，几乎每一次都会走这条路径。
2. 否则，获取锁。
3. 在锁之下再次读取共享状态。在你等待期间，另一个调用方可能已经完成了这项工作。如果条件现在成立了，释放锁并返回。
4. 仍然未被满足：完成这项工作，完整地构建结果，然后才把它发布到共享字段。
5. 释放锁。

参与者有：

- **受保护的状态**：持有结果的共享字段（单例、令牌、解析后的配置）。
- **条件**：说明是否需要这项工作的谓词（“字段被设置了吗？”、“令牌仍然新鲜吗？”）。
- **锁**：一个把缓慢路径串行化的[互斥锁](https://en.wikipedia.org/wiki/Lock_(computer_science))。
- **初始化器**：昂贵的工作，在每一次需要的转换中最多运行一次。

关键的规则是安全发布。第 1 步中不加锁的第一次读取，是一次与第 4 步中的写入不同步的读取。在 Java 5 之前的 Java 虚拟机（JVM）上，以及在 C++11 之前的 C++ 中，编译器和处理器被允许把构造一个对象的存储操作与发布它的地址的存储操作重新排序。一个读取者可能会看到一个指向某个对象的非空引用，而这个对象的构造函数还没有可见地完成。修复方法是一道[内存屏障](https://en.wikipedia.org/wiki/Memory_barrier)：在 Java 中，把字段声明为 `volatile`（JSR 133 中修订后的 [Java 内存模型](https://en.wikipedia.org/wiki/Java_memory_model)让这变得足够了）；在 C++11 及更高版本中，使用带有获取和释放顺序的 `std::atomic`，或者干脆使用 `std::call_once` 或一个函数局部的静态变量。

## 结构

```mermaid
flowchart TD
    A[Caller needs the resource] --> B{First check: ready? no lock}
    B -- yes --> R[Return cached result]
    B -- no --> C[Acquire lock]
    C --> D{Second check: ready? under lock}
    D -- yes --> E[Release lock] --> R
    D -- no --> F[Do the expensive work]
    F --> G[Publish complete result]
    G --> E
```

大多数调用方直接从第一次检查走到返回，从不触及锁。当条件未被满足时，调用方在锁前排队。第一个通过的调用方完成这项工作并进行发布。排在它后面的每一个调用方都会在它的第二次检查时发现条件已被满足，并在不重复这项工作的情况下返回。去掉第二次检查，每一个排队的调用方都会依次重复这项工作，而这正是你着手要修复的缺陷。

## 示例

JavaScript 在一个线程上运行你的代码，所以不需要担心被撕裂的内存，但 `await` 会产生完全相同的先检查后行动的竞争：在“令牌缺失”与“存储新的令牌”之间，任意数量的其他请求都可以运行。这个 TypeScript 令牌提供者使用双重检查锁定以及一个小的异步互斥锁。

```typescript
export class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}

export interface AccessToken {
  value: string;
  expiresAt: number; // epoch milliseconds
}

export class TokenProvider {
  private token: AccessToken | undefined;
  private readonly refreshLock = new AsyncMutex();

  constructor(
    private readonly fetchToken: () => Promise<AccessToken>,
    private readonly refreshSkewMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<string> {
    const current = this.token;
    if (current && this.isFresh(current)) return current.value; // first check, no lock

    return this.refreshLock.runExclusive(async () => {
      const latest = this.token;
      if (latest && this.isFresh(latest)) return latest.value; // second check, under lock

      const fresh = await this.fetchToken();
      this.token = fresh; // publish only a complete token
      return fresh.value;
    });
  }

  /** Called when the provider rejects a token early (revoked, rotated keys). */
  invalidate(rejected: string): void {
    if (this.token?.value === rejected) this.token = undefined;
  }

  private isFresh(token: AccessToken): boolean {
    return token.expiresAt - this.refreshSkewMs > this.now();
  }
}
```

下面把它接入了一个支付客户端。`invalidate` 方法会比较值，使一个持有旧令牌的缓慢请求无法丢弃另一个请求已经获取到的更新的令牌。

```typescript
const tokens = new TokenProvider(async () => {
  const response = await fetch("https://auth.payments.example.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.PAYMENTS_CLIENT_ID ?? "",
      client_secret: process.env.PAYMENTS_CLIENT_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`token endpoint returned ${response.status}`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  return { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1_000 };
});

export async function capturePayment(paymentId: string, amountCents: number): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.getToken();
    const response = await fetch(`https://api.payments.example.com/v1/payments/${paymentId}/capture`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });
    if (response.status === 401 && attempt === 0) {
      tokens.invalidate(token); // token was rejected early; refresh once and retry
      continue;
    }
    if (!response.ok) throw new Error(`capture failed with ${response.status}`);
    return;
  }
}

// After a restart, 200 concurrent captures trigger exactly one token request.
await Promise.all(pendingCaptures.map((p) => capturePayment(p.id, p.amountCents)));

declare const pendingCaptures: { id: string; amountCents: number }[];
```

对于 JavaScript 中纯粹的一次性初始化，存在一个更简单的惯用法：缓存 promise 本身（`this.ready ??= this.load()`）。第一个调用方同步地创建 promise，而之后的每一个调用方都等待同一个 promise，所以不需要锁。当条件可能会再次变为假（过期、作废）时，或者当一次失败的尝试绝不能被永远缓存时，双重检查锁定才物有所值。

## 何时使用

- 一个共享的资源创建或刷新起来很昂贵，在一条热路径上被需要，并且几乎总是已经可用的。
- 重复的创建是有害的：它会触发一个速率限制、耗费金钱、打开额外的连接，或者破坏一个“只有一个实例”的不变量。
- 值可能会过期或被作废，所以一个简单的“只初始化一次”的原语并不合适。
- 你的平台为你提供了一种清晰的、有文档记录的安全发布方式（Java 中的 `volatile`，C++ 或 Rust 中带有获取和释放顺序的原子操作，或者一个单线程的事件循环）。
- 性能分析显示，读取路径上的锁确实有代价。

## 何时不使用

- 你的语言有一个内置的延迟或一次性原语（.NET 中的 `Lazy<T>`，Rust 中的 `OnceLock`，Go 中的 `sync.Once`，Java 中的持有者类惯用法，C++11 中的函数局部静态变量）。使用它；它正确地编码了同一个模式。
- 你无法把你的平台的内存模型解释清楚到足以证明不加锁的读取是安全的程度。有缺陷的版本在 x86 上能通过每一个测试，而在较弱的硬件上会在生产中失败。
- 对象创建起来很廉价。在启动时进行急切初始化会完全消除这个问题。
- 锁没有竞争，而路径也不是热路径。在整个检查周围加一把普通的锁更简单，也是正确的。
- 受保护的状态是一个调用方会不断读取和写入的可变集合。双重检查锁定保护的是一个值的发布，而不是持续的访问；使用一个[读写锁](../读写锁/)或一个[监视器对象](../监视器对象/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速路径只花费一次读取，没有锁的获取 | 众所周知很容易出错；有缺陷的形式看起来是正确的 |
| 保证昂贵的工作在每一次需要的转换中只运行一次 | 正确性依赖于语言的内存模型，而不仅仅是代码 |
| 防止对共享的凭据和缓存进行惊群式的刷新 | 两次检查加一把锁比一个延迟原语更难阅读 |
| 适用于会过期的值，这与一次性的初始化原语不同 | 在一次缓慢的刷新期间到达的调用方仍然要在锁上等待 |
| 易于在缓慢路径周围添加可观测性 | 失败处理（如果初始化抛出异常怎么办？）需要明确的设计 |

核心矛盾在于常见路径上的速度与对正确性的信心之间。这个模式纯粹是作为一种优化而存在的，而它不加锁的读取恰恰是内存模型被设计为使其行为未定义或出人意料的那种数据竞争。只有当你能够证明锁确实有影响时，才为这种聪明付出代价，并且优先选择一个其他人已经证明是正确的库原语。当你确实要手工编写它时，让它保持很小，注释说明两次检查各自的原因，并让发布步骤保持为对一个完整构建好的值的单次赋值。

## 实现要点

- **只发布一次，发布完整的值。** 在一个局部变量中构建对象，并在最后一步把它赋值给共享字段。绝不要先给字段赋值，然后再填充它。
- **正确地标记字段。** Java 需要在字段上加 `volatile`。C++ 需要 `std::atomic<T*>`，在读取时使用 `memory_order_acquire`，在写入时使用 `memory_order_release`。在 .NET 中，使用 `Volatile.Read` 和 `Volatile.Write`，或者更好的做法是使用 `Lazy<T>`。
- **在检查之前复制到一个局部变量。** 把共享字段读一次到一个局部变量中，然后测试这个局部变量，就像示例所做的那样。读取字段两次可能会返回两个不同的值。
- **决定失败意味着什么。** 如果初始化抛出了异常，让字段保持未设置，使下一个调用方可以再试一次。永远缓存一个被拒绝的 promise，是“缓存 promise”惯用法中的一个常见缺陷。
- **在过期之前刷新。** 一个时间偏移（示例使用 60 秒）意味着调用方会在旧令牌仍然有效时进行刷新，所以进行中的请求不会在边界处失败。
- **用并发进行测试。** 让许多并发的调用方冲击一个会计数调用次数并缓慢完成的桩初始化器，然后断言计数为一。在多线程的语言中，在诸如 ARM 之类的弱顺序硬件上添加压力测试，并使用诸如 ThreadSanitizer 或 jcstress 之类的工具。
- **JavaScript 中的共享内存。** 如果你曾经用 `SharedArrayBuffer` 在工作者线程之间共享状态，同样的内存模型问题就会回来；对第一次检查和发布都使用 `Atomics` 操作。

## 已知应用

- .NET 中处于线程安全模式下的 `System.Lazy<T>` 以及 `LazyInitializer.EnsureInitialized` 为你实现了这个模式。
- Rust 的 `std::sync::OnceLock` 和 Go 的 `sync.Once` 使用一次原子的快速路径检查，后面跟着一条加锁的缓慢路径。
- C++11 保证了函数局部静态变量的线程安全初始化，而编译器通常用一次守卫变量检查后面跟着一把锁来实现它。
- 许多 OAuth 客户端库用一次检查、一把锁和一次重新检查来保护令牌刷新，就像示例中那样。

## 相关模式

- [延迟初始化](../延迟初始化/)：把创建推迟到第一次使用时的更宽泛的思想；双重检查锁定是实现它的一种线程安全的方式。
- [单例模式](../单例模式/)：这个模式的经典使用者，也是它的失效变得出名的场景。
- [作用域锁](../作用域锁/)：确保缓慢路径中的锁总是会被释放，即使初始化抛出了异常。
- [线程安全接口](../线程安全接口/)：另一个让内部调用免于加锁开销的 POSA2 模式。
- [监视器对象](../监视器对象/)：当访问是持续的而不是一次性的时，更简单的、总是加锁的替代方案。
- [Future 与 Promise](../future-与-promise/)：缓存一个共享的 promise 是 JavaScript 中用于一次性初始化的无锁惯用法。
- [读写锁](../读写锁/)：当受保护的数据被反复读取和修改、而不仅仅是被发布一次时，正确的工具。

## 参考文献与延伸阅读

- Douglas C. Schmidt 和 Tim Harrison，“Double-Checked Locking: An Optimization Pattern for Efficiently Initializing and Accessing Thread-safe Objects”，载于 *Pattern Languages of Program Design 3*，Addison-Wesley，1997 年。最初的模式文章。<https://www.dre.vanderbilt.edu/~schmidt/PDF/DC-Locking.pdf>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。包括双重检查锁定优化模式。
- Scott Meyers 和 Andrei Alexandrescu，“C++ and the Perils of Double-Checked Locking”，*Dr. Dobb's Journal*，2004 年。<https://www.aristeia.com/Papers/DDJ_Jul_Aug_2004_revised.pdf>
- David Bacon、Joshua Bloch、Jeff Bogda 等，“The 'Double-Checked Locking is Broken' Declaration”。<https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 16 章“The Java Memory Model”。<https://jcip.net/>
- Microsoft，“Lazy<T> Class”，.NET API 文档。<https://learn.microsoft.com/en-us/dotnet/api/system.lazy-1>
- Rust 标准库文档，“OnceLock”。<https://doc.rust-lang.org/std/sync/struct.OnceLock.html>
- Go 标准库文档，`sync` 包（`Once`）。<https://pkg.go.dev/sync>
- Wikipedia，“Double-checked locking”。<https://en.wikipedia.org/wiki/Double-checked_locking>
