---
title: 延迟初始化
slug: 延迟初始化
category: object-oriented-design
kind: pattern
summary: 把创建对象、计算值或获取资源推迟到第一次真正需要它的时候，然后为之后的每一次使用保留这个结果。
aliases:
  - 延迟实例化
  - 按需初始化
  - Lazy Instantiation
  - Initialization on Demand
tags:
  - creational
  - performance
  - startup-time
related:
  - 延迟加载
  - 惰性求值
  - 记忆化
  - 单例模式
  - 双重检查锁定
  - 代理模式
  - future-与-promise
  - 对象池模式
---
# 延迟初始化

## 概要

延迟初始化把“在构造函数中构建它”换成了“在第一次有人请求时构建它，然后记住它”。第一次访问承担代价，之后的每一次访问都获得已保存的值。它缩短了启动时间，并跳过了某次运行根本不需要的工作，代价是把这份成本以及任何故障转移到了一个无法预测的首次使用时刻。

## 别名

延迟实例化（Lazy Instantiation）、按需初始化（Initialization on Demand）。Kircher 和 Jain 在 *Pattern-Oriented Software Architecture, Volume 3* 中把它在资源管理方面的形式描述为延迟获取（Lazy Acquisition）。

## 意图

把代价高昂的对象的创建、开销巨大的值的计算，或者稀缺资源的获取，推迟到第一次需要它的那一刻，并且这项工作最多只执行一次。

## 问题

一个结账服务以无服务器函数的形式运行。每次冷启动都会在模块作用域中构造同一组协作者：它从磁盘解析一张 40,000 行的邮政编码税率表，编译几百条反欺诈规则，并打开一个到报表数据仓库的连接。

大多数调用只是简单的购物车更新，这些东西一个都用不上。然而每次冷启动都要为这三者付出代价，在返回第一个字节之前增加了大约 1.2 秒。数据仓库连接是最糟糕的部分：只有一个日终报表接口会用到它，但每个实例都会打开一个连接，在繁忙的日子里，数百个实例在闲置的同时耗尽了数据仓库的连接数上限。

显而易见的修复方法，“在需要时再创建它”，也有它自己的陷阱。如果一个冷实例上的两个并发请求都看到“尚未创建”，两者都会打开一个数据仓库连接，其中一个就泄漏了。如果第一次尝试因为网络抖动而失败，一个天真的缓存会把这次失败保存下来，之后的每个请求也都会失败。而如果税率表在某位顾客结账时才延迟加载，等待那额外 400 毫秒的就是这位顾客，而不是部署过程。

## 背景与制约因素

- **有些工作代价高昂，而且常常用不上。** 许多次运行从不触及某个依赖，所以急切地构建它会浪费时间和内存。
- **启动时间很重要。** 冷启动、命令行工具、测试套件和桌面应用，在一开始就构建一切时都会让人感觉很慢。
- **稀缺资源只应在需要时才占用。** 连接、文件句柄和许可证都是有限的。
- **并发的首次访问确实存在。** 线程，或者 JavaScript 中相互重叠的异步调用，可能会竞相初始化同一个东西。
- **故障会转移。** 一个原本会让启动崩溃的错误，现在会在一个请求的中途浮现出来。
- **延迟变得不均匀。** 第一个调用者为所有人买单；尾部延迟会因此受损。

## 解决方案

把持有对象的字段替换成一个一开始为空的持有者。在访问时，如果持有者是空的，就运行初始化，保存结果并返回它；否则就返回已保存的结果。把“先检查再创建”这一步包装起来，让并发的首批调用者共享同一次初始化，而不是各自启动自己的初始化，并且明确地决定初始化失败时会发生什么。

参与者包括：

- **客户端（Client）**：通过一个访问器读取值，并不知道它是不是刚刚才被创建出来的。
- **延迟持有者（Lazy holder）**：保存“尚未初始化”“正在初始化”或者值本身。下文中的 `Lazy<T>` 和 `AsyncLazy<T>` 就是持有者。
- **工厂（Factory）**：执行代价高昂工作的函数，每次成功的初始化最多只运行一次。

在单线程的同步代码中，持有者就是一次简单的空值检查。在异步 JavaScript 中，要保存 promise 而不是值，这样在初始化期间到达的调用者会等待同一个 promise。在多线程语言中，要使用平台提供的线程安全原语（.NET 的 `Lazy<T>`、Kotlin 的 `by lazy`、Rust 的 `OnceLock`、Java 的持有者类惯用法），而不是手工编写[双重检查锁定](../双重检查锁定/)。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Uninitialized
    Uninitialized --> Initializing : first access
    Initializing --> Ready : factory succeeds
    Initializing --> Uninitialized : factory fails (retry on next access)
    Ready --> Ready : later access returns stored value
```

持有者一开始处于未初始化状态。第一次访问运行工厂；在初始化期间到达的访问会等待它，而不是另外启动一次。成功会让持有者进入就绪状态，并一直停留在那里。失败会让它回到未初始化状态，这样一次暂时性的错误就不会毒害之后的每一次调用。有些设计会有意地缓存失败；无论你选择哪一种，都要让它明确。

## 示例

两个小小的持有者就能满足大多数需要。同步的那个防止重入的初始化；异步的那个共享正在进行中的 promise，并在失败时清除它。

```typescript
type LazyState<T> =
  | { kind: "pending"; factory: () => T }
  | { kind: "initializing" }
  | { kind: "ready"; value: T };

class Lazy<T> {
  #state: LazyState<T>;

  constructor(factory: () => T) {
    this.#state = { kind: "pending", factory };
  }

  get value(): T {
    const state = this.#state;
    if (state.kind === "ready") return state.value;
    if (state.kind === "initializing") throw new Error("Circular lazy initialization");
    this.#state = { kind: "initializing" };
    try {
      const value = state.factory();
      this.#state = { kind: "ready", value };
      return value;
    } catch (error) {
      this.#state = state; // allow a retry on the next access
      throw error;
    }
  }

  get isInitialized(): boolean {
    return this.#state.kind === "ready";
  }
}

class AsyncLazy<T> {
  #promise: Promise<T> | undefined;

  constructor(private readonly factory: () => Promise<T>) {}

  get(): Promise<T> {
    this.#promise ??= this.factory().catch((error: unknown) => {
      this.#promise = undefined; // do not cache the failure
      throw error;
    });
    return this.#promise;
  }
}
```

服务持有的是延迟字段，而不是急切构建的字段：

```typescript
import { readFileSync } from "node:fs";

class TaxService {
  // 40,000 rows; parsed only if this instance ever computes tax.
  readonly #ratesByPostalCode = new Lazy(() => {
    const rows = readFileSync("data/tax-rates.csv", "utf8").trim().split("\n").slice(1);
    return new Map(rows.map((row): [string, number] => {
      const [postalCode = "", ratePercent = "0"] = row.split(",");
      return [postalCode, Number(ratePercent)];
    }));
  });

  taxCents(postalCode: string, subtotalCents: number): number {
    const rate = this.#ratesByPostalCode.value.get(postalCode) ?? 0;
    return Math.round((subtotalCents * rate) / 100);
  }
}

interface Warehouse {
  query<Row>(sql: string, params: unknown[]): Promise<Row[]>;
}

declare function connectWarehouse(url: string): Promise<Warehouse>;

class RevenueReports {
  readonly #warehouse: AsyncLazy<Warehouse>;

  constructor(url: string) {
    this.#warehouse = new AsyncLazy(() => connectWarehouse(url));
  }

  async monthlyRevenue(month: string): Promise<number> {
    const db = await this.#warehouse.get();
    const [row] = await db.query<{ total_cents: number }>(
      "select sum(total_cents) as total_cents from orders where to_char(placed_at, 'YYYY-MM') = $1",
      [month],
    );
    return row?.total_cents ?? 0;
  }
}
```

在一个冷实例上的用法。购物车更新从不触及任何一个延迟字段。当报表接口同时收到三个并发请求时，它们共享同一次连接尝试：

```typescript
const tax = new TaxService();          // instant: nothing parsed yet
const reports = new RevenueReports("postgres://reports.internal:5432/warehouse");

console.log(tax.taxCents("94103", 4_999)); // first call parses the table

const [oct, nov, dec] = await Promise.all([
  reports.monthlyRevenue("2026-10"),
  reports.monthlyRevenue("2026-11"),
  reports.monthlyRevenue("2026-12"),
]);
// connectWarehouse ran once; all three queries used the same connection.
```

如果 `connectWarehouse` 被拒绝，三个调用者都会看到这个错误，持有者被重置，下一个请求会再次尝试。如果 `AsyncLazy` 中没有那个 `catch`，一次五秒钟的网络抖动就会让报表功能一直坏下去，直到实例被回收为止。

## 何时使用

- 一个对象的构建代价高昂，而程序的许多次运行都用不到它：可选功能、很少使用的接口、错误上报客户端。
- 启动时间是用户可见的，或者是要计费的：无服务器冷启动、命令行工具、移动和桌面应用的启动、大型测试套件。
- 连接或许可证这样的稀缺资源，应当只由需要它的实例来获取。
- 一个值依赖于在构造时还不可用、但在首次使用时已经可用的配置或上下文。
- 你在打破一个构造顺序上的环：两个对象都需要对方，而其中一个可以推迟它的访问。
- 一个计算属性代价高昂，而对象是不可变的，所以计算一次并缓存它是安全的。

## 何时不使用

- 对象很廉价。持有者、检查和间接的成本，比你推迟的那份工作还要高。
- 对象总是会被用到。你什么也没省下，只是把成本从启动时转移到了第一个请求上，在那里它伤害的是顾客，而不是部署。
- 可预测的延迟比启动时间更重要。交易系统、实时控制，以及有着严格尾部延迟目标的请求路径，都应当急切地预热。
- 故障应当让部署停下来。在启动时发现一个配置错误的数据库 URL，会导致健康检查失败并回滚；延迟发现它，则会导致顾客的请求失败。
- 你需要从数据库中延迟加载相关的领域对象。那是[延迟加载](../延迟加载/)，它要处理标识、会话和查询次数，而一个简单的持有者会忽略这些。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 当功能未被使用时，启动更快、内存更少 | 第一个调用者要承担全部代价，这会推高尾部延迟 |
| 稀缺资源只在需要的地方才被占用 | 配置错误和连接错误出现得很晚，在请求的中途才浮现 |
| 可以打破构造顺序上的环 | 并发的首次访问在每种语言中都需要小心处理，包括异步 JavaScript |
| 持有者是一个单一的、可复用的抽象 | 调试更难了：“这是什么时候创建的？”取决于运行时的历史 |
| 避免了依赖于尚不可用信息的工作 | 如果实例是共享的，隐藏的状态转换会让测试依赖于执行顺序 |

核心矛盾在于启动成本与首次使用成本之间。延迟初始化并不会消除工作；它只是把工作转移到一个更晚、更难预测的时刻，转移给恰好最先到达的那个调用者。当大部分工作根本不会发生时，这个交换非常划算；当工作总是会发生时，它就很糟糕。测量一下你的典型运行实际需要哪些工作，推迟那些工作，并在接收流量之前显式地预热其余的部分。

## 实现要点

- **在异步代码中，保存 promise 而不是值。** 只缓存已兑现的值，会留下一个时间窗口，让并发的调用者各自启动自己的初始化。
- **决定故障如何表现。** 清空持有者能让暂时性错误自行恢复；缓存故障则可以避免对一个已经损坏的依赖反复施压。如果要重试，就加上退避。
- **为线程使用平台原语。** .NET 的 `Lazy<T>` 和 `LazyInitializer`、Kotlin 的 `by lazy`（默认是同步的）、Java 的按需初始化持有者惯用法，以及 Rust 的 `OnceLock` 和 `LazyLock`，在并发下都是正确的。手写的双重检查锁定在 Java 5 内存模型之前的 Java 中是出了名的不可靠，至今仍然很容易写错。
- **避免把延迟单例当作隐藏的全局变量。** 延迟初始化是实现[单例模式](../单例模式/)的常见方式，而两者的结合同时隐藏了创建时间和依赖关系。优先注入一个延迟持有者。
- **不要把它与惰性求值或记忆化混为一谈。** [惰性求值](../惰性求值/)是一种在语言层面推迟表达式求值的策略。[记忆化](../记忆化/)按参数缓存结果；延迟初始化是它的零参数特例。
- **当调用者不应知道时，把延迟隐藏在接口之后。** 一个虚拟[代理模式](../代理模式/)对象实现真实的接口，并在第一次调用时初始化真实对象。
- **提供一条预热路径。** 暴露一种强制初始化的方式（在就绪检查中调用 `.value` 或 `.get()`），这样生产环境无需修改代码就能选择急切的行为。
- **两条路径都要测试。** 断言构造时不做任何工作，首次访问时才做，并发的首次访问只初始化一次，以及失败之后紧接着的一次成功能够恢复。

## 已知应用

- .NET 的 `System.Lazy<T>` 和 `LazyInitializer`，它们的线程安全模式是可配置的。
- Kotlin 的 `lazy` 委托、Swift 的 `lazy var` 和 Scala 的 `lazy val`。
- Python 的 `functools.cached_property`，它在首次访问时计算一个属性，并把它保存在实例上。
- Rust 标准库中的 `std::sync::OnceLock` 和 `LazyLock`。
- Java 的按需初始化持有者惯用法，它依赖于 JVM 保证类在首次使用时才被初始化。
- 浏览器支持在图片和 iframe 上使用 `loading="lazy"`，把网络请求推迟到元素接近视口时才发出。

## 相关模式

- [延迟加载](../延迟加载/)：Fowler 提出的按需从数据库加载领域对象的企业模式；延迟初始化是它的实现技术之一。
- [惰性求值](../惰性求值/)：语言层面的对应物，其中表达式只在需要它们的值时才被求值。
- [记忆化](../记忆化/)：为每个不同的输入缓存结果；延迟初始化缓存的是一个零参数计算的单一结果。
- [单例模式](../单例模式/)：常常以延迟的方式实现，尽管两者是相互独立的概念。
- [双重检查锁定](../双重检查锁定/)：一种线程安全的实现技术，其陷阱众所周知。
- [代理模式](../代理模式/)：虚拟代理把延迟初始化隐藏在真实对象的接口之后。
- [Future 与 Promise](../future-与-promise/)：异步持有者保存一个 promise，使并发的调用者共享同一次初始化。
- [对象池模式](../对象池模式/)：池通常延迟地创建它的成员，直到达到最大数量。

## 参考文献与延伸阅读

- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 83 条“Use lazy initialization judiciously”。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。讲解了安全发布、延迟初始化持有者类惯用法，以及为什么没有恰当的内存模型时双重检查锁定会失效。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Lazy Load”。<https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Michael Kircher 和 Prashant Jain，*Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*，Wiley，2004 年。描述了延迟获取（Lazy Acquisition）及其对应物急切获取（Eager Acquisition）。
- Microsoft，“Lazy Initialization”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/framework/performance/lazy-initialization>
- Kotlin 文档，“Delegated properties”，关于延迟属性的部分。<https://kotlinlang.org/docs/delegated-properties.html>
- David Bacon、Joshua Bloch 等人，“The 'Double-Checked Locking is Broken' Declaration”。<https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Wikipedia，“Lazy initialization”。<https://en.wikipedia.org/wiki/Lazy_initialization>
