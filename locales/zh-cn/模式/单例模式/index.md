---
title: 单例模式
slug: 单例模式
category: object-oriented-design
kind: pattern
summary: 确保一个类只有一个实例，并为程序提供一个众所周知的访问途径，代价通常是隐藏的全局状态。
aliases: []
tags:
  - gof
  - creational
  - global-state
  - lifecycle
related:
  - 多例模式
  - 依赖注入
  - 服务定位器模式
  - 延迟初始化
  - 双重检查锁定
  - 注册表
  - 全局数据
  - 抽象工厂模式
---
# 单例模式

## 概要

单例模式让一个类负责保证自己只有一个实例，并把这个实例交给任何请求它的人，通常通过一个静态的 `getInstance()` 方法。它解决了一个真实的问题（某些资源在每个进程中必须恰好存在一个），同时也引入了一个众所周知的问题：每个调用者现在都依赖于一个全局变量。大多数现代代码保留“只有一个实例”这一部分，而去掉“全局访问”这一部分：只创建一次实例，然后把它传递进去。

## 意图

保证一个类仅有一个实例，并提供一个访问它的全局访问点。这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书给出的定义，它把两个彼此独立的想法捆绑在了一起。在头脑中把它们分开，是用好这个模式的关键：“恰好一个”是一个关于生命周期的决定，而“从任何地方都能访问”是一个关于依赖关系的决定。

## 问题

你的订单服务通过连接池访问 PostgreSQL。连接池最多打开 20 个连接，而数据库在所有服务之间总共只允许 100 个连接。起初，每个仓储类都在自己的构造函数里创建自己的连接池：

```typescript
class OrderRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
class InventoryRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
// ...and five more repositories
```

在负载之下，七个各有 20 个连接的连接池试图打开 140 个连接，数据库拒绝新的连接，共享这个数据库的每个服务都开始出现请求失败。同样形态的缺陷也会出现在其他每个进程必须唯一的资源上：一个本应共享的进程内缓存，一个不能重复注册同一个计数器的指标注册表，一个计数器一旦分散到多个实例就失去意义的限流器。

显而易见的修复是“必须恰好有一个连接池”。问题在于如何强制做到这一点，以及七个仓储类如何找到它。

## 背景与制约因素

- **某些资源在每个进程中必须唯一。** 两个实例会浪费容量、分裂状态，或者破坏共享资源。
- **代码的许多部分都需要这个资源。** 把它穿过每一个构造函数传递下去显得很繁琐。
- **初始化可能代价高昂或者是异步的。** 你希望它只发生一次，可能是延迟发生，而且绝不能同时发生两次。
- **测试需要隔离。** 每个测试都想要一个全新的或伪造的实例，而在测试之间泄漏的状态会导致不稳定的失败。
- **依赖关系应当是可见的。** 一个伸手去拿全局变量的类隐藏了它所需要的东西，会让读者和测试感到意外。
- **“每个进程一个”比听起来更模糊。** 工作线程、无服务器实例、多个打包产物以及重复安装的包，都可能各自拥有一份副本。

## 解决方案

经典形式把构造函数设为私有，把唯一的实例存放在一个静态字段中，并暴露一个静态访问器：它在第一次使用时创建实例（[延迟初始化](https://en.wikipedia.org/wiki/Lazy_initialization)），之后一直返回这个实例。

参与者包括：

- **单例（Singleton）**：拥有私有构造函数、静态实例字段和静态访问器的类。
- **客户端（Clients）**：任何调用该访问器的代码。

这就是整个模式。它的简单正是它被滥用的原因。由于访问器是静态的，调用者直接去获取它，而不是接收它，于是你就得到了[全局变量](https://en.wikipedia.org/wiki/Global_variable)的种种问题：隐藏的耦合、依赖执行顺序的测试，以及任何代码都能修改的状态。这些问题使许多从业者（包括几位原作者在后来的访谈中）认为单例是那本书中最值得怀疑的模式。

如今大多数团队更喜欢的替代方案把这两个想法分开。在程序的入口点（组合根）恰好创建一个实例，然后通过构造函数把它传给需要它的类，可以手工使用[依赖注入](../依赖注入/)，也可以借助一个配置了“单例”生命周期的容器。你仍然只有一个连接池，但不再有全局变量。

## 结构

```mermaid
classDiagram
    class Database {
        -Database instance$
        -pool: Pool
        -Database(config)
        +getInstance()$ Database
        +query(sql, params) Promise~Rows~
    }
    class OrderRepository
    class InventoryRepository
    OrderRepository ..> Database : getInstance()
    InventoryRepository ..> Database : getInstance()
```

`Database` 隐藏了自己的构造函数，并把唯一的实例保存在一个静态字段中（静态成员用 $ 标示）。各个仓储类直接调用 `Database.getInstance()`。注意依赖箭头：它们通过静态调用，从代码库的任何地方指向一个具体类。如果使用依赖注入，同一张图会显示仓储类依赖于它们在构造函数中接收的 `Database` 接口，只有组合根知道这个实例恰好只有一个。

## 示例

先看经典形式，它针对 JavaScript 的实际情况做了调整。连接池的建立是异步的，所以缓存的是一个 promise；否则，在第一次初始化完成之前到达的两个调用者会创建两个连接池。

```typescript
import { Pool, type QueryResultRow } from "pg";

class Database {
  private static instance: Promise<Database> | undefined;

  private constructor(private readonly pool: Pool) {}

  static getInstance(): Promise<Database> {
    Database.instance ??= Database.connect();
    return Database.instance;
  }

  private static async connect(): Promise<Database> {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
    await pool.query("select 1"); // fail fast if the database is unreachable
    return new Database(pool);
  }

  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query<T>(sql, params);
    return result.rows;
  }

  async close(): Promise<void> {
    await this.pool.end();
    Database.instance = undefined;
  }
}

class OrderRepository {
  async findOpen(customerId: string) {
    const db = await Database.getInstance(); // hidden dependency
    return db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}
```

这样做是可行的，也修复了连接风暴：每个仓储类共享同一个连接池。现在从测试的角度来看它。`OrderRepository` 的构造函数是空的，所以没有任何东西告诉你它需要一个数据库。要用伪对象测试它，你必须伸手进入一个私有静态字段，或者设置 `DATABASE_URL` 并运行一个真实的 PostgreSQL。在同一进程中并行运行的测试共享同一个实例，可能看到彼此的数据。而且你无法只在某一个模块中把 `Database` 换成只读副本，而不影响所有模块。

注入形式保留了唯一的实例，并把这个决定移到一个地方：

```typescript
interface Db {
  query<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]>;
}

class PgDb implements Db {
  constructor(private readonly pool: Pool) {}
  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query<T>(sql, params)).rows;
  }
}

class OrderRepo {
  constructor(private readonly db: Db) {}
  findOpen(customerId: string) {
    return this.db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}

class InventoryRepo {
  constructor(private readonly db: Db) {}
  onHand(sku: string) {
    return this.db.query<{ warehouse: string; quantity: number }>("select warehouse, quantity from stock where sku = $1", [sku]);
  }
}

// Composition root (main.ts): the only place that knows there is exactly one pool.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
const db = new PgDb(pool);
const orders = new OrderRepo(db);
const inventory = new InventoryRepo(db);

process.once("SIGTERM", () => void pool.end());
```

现在测试变得轻而易举，两个测试可以使用不同的伪对象并排运行：

```typescript
const fakeDb: Db = {
  query: async <T extends QueryResultRow>() => [{ id: "ord_1", total_cents: 4_200 }] as unknown as T[],
};
const open = await new OrderRepo(fakeDb).findOpen("cus_7");
// open[0].id === "ord_1"
```

在 Node.js 中，模块级的 `export const db = new PgDb(pool)` 也是一个单例，因为模块只会被求值一次并被缓存。在组合根中用它来持有实例是完全可行的做法。只有当深层代码直接导入它、而不是接收它时，它才会重新变回经典的问题。

## 何时使用

- 出于正确性或容量的原因，某个资源在每个进程中必须恰好存在一个：连接池、共享的内存缓存、指标注册表、硬件设备句柄。
- 实例确实是无状态的，或者在启动之后只读（一次性配置好的日志记录器、解析后的配置），而把它到处传递只会增加噪音，不会增加清晰度。
- 你正在编写组合根或框架胶水代码，而模块级实例是创建那个随后要被注入的唯一对象的最简单方式。
- 某个平台 API 要求每个进程只有一个实例，而你正在封装它。
- 你的依赖注入容器支持单例生命周期：以这种方式注册服务，就能得到“恰好一个”，而不需要全局访问。

## 何时不使用

- 真正的目标是访问方便，而不是唯一性。把对象传递进去；方便也正是[全局数据](../全局数据/)所承诺的东西。
- 对象持有可变的、特定于请求的或特定于用户的状态。单例会让这些状态在请求之间、用户之间泄漏。
- 你需要每个键一个实例（每个租户、每个区域、每个数据库）。那是[多例模式](../多例模式/)，或者干脆是由工厂持有的一个映射表。
- 测试需要替换或重置这个对象。静态访问器会处处与测试作对。
- “每个进程一个”实际上并不是一个：在工作线程、集群、无服务器函数或多个应用实例的情况下，每一个都有自己的副本，你所依赖的任何保证（单一计数器、单一锁）都不成立。
- 你想把它当作查找许多服务的入口。那是[服务定位器模式](../服务定位器模式/)，有着类似的缺点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 保证稀缺或共享资源只有一个实例 | 全局访问隐藏了依赖关系；构造函数不再说出真相 |
| 延迟创建把昂贵的初始化推迟到第一次使用时 | 在测试中难以替换；状态会在共享同一进程的测试之间泄漏 |
| 编写和理解都很简单 | 通过静态调用把调用者耦合到一个具体类上 |
| 不必把对象穿过许多层传递 | 在多线程运行时中，除非仔细同步，否则延迟初始化会出现竞态 |
| 生命周期集中在一个类中管理 | 违反单一职责原则：这个类既管理自己的生命周期，又要完成真正的工作 |

核心矛盾在于，单例把一个合理的约束（一个实例）和一个代价高昂的便利（全局访问）捆绑在一起。只要领域需要，就接受这个约束；但要对这个便利保持警惕。经受住时间考验的指导原则是：在组合根决定唯一性，然后把实例向下传递。除了不必写一个构造函数参数之外，你保留了所有好处，同时换回了诚实的依赖关系和容易编写的测试。

## 实现要点

- **对于 JavaScript 中的异步初始化，缓存 promise 而不是结果**，就像示例中那样。否则，同时到达的第一批调用者会各自启动一次初始化。
- **其他运行时中的线程安全。** 在 Java 和 C# 中，延迟初始化必须加以同步。优先使用语言支持的惯用法（Java 中的静态持有者类或 `enum`，.NET 中的 `Lazy<T>`），而不是手写的[双重检查锁定](../双重检查锁定/)，后者以容易写错而出名。
- **模块重复。** 如果一个包的两份副本出现在 `node_modules` 中（不同版本，或者同一个包被链接了两次），每一份都有自己的模块级实例。跨打包产物和跨工作线程时也会发生同样的情况。
- **如果必须保留经典单例，就为测试提供重置手段。** 一个 `resetForTests()` 方法或一个实例的设置器虽然难看，但总比依赖执行顺序的测试要好。
- **避免可变的单例。** 一个只持有配置或连接池的单例大体无害。一个不断累积状态的单例（“当前用户”、请求上下文）则是缺陷工厂；应改用显式参数或异步本地存储。
- **注意关闭过程。** 持有连接的单例需要一条关闭路径，否则测试和优雅停机会因为等待未关闭的句柄而挂起。
- **逐步重构掉它。** 添加一个默认值为 `Database.getInstance()` 的构造函数参数，迁移调用者让它们显式传入，然后删除默认值。Kerievsky 把完整的这一步称为“Inline Singleton”（内联单例）。

## 已知应用

- Java 的 `Runtime.getRuntime()` 返回当前 Java 应用唯一的 `Runtime` 对象。
- Node.js 在首次加载后缓存模块，所以导出一个实例的模块会把它共享给该进程中的每个导入者（参见 Node.js 模块文档）。
- 用 `AddSingleton` 注册的 Spring bean 和 ASP.NET Core 服务具有由容器管理的单例生命周期，没有静态访问器。
- 日志框架通常会暴露一个进程范围的根日志记录器或日志记录器仓库。
- 《设计模式》一书提到打印假脱机程序、文件系统和窗口管理器，作为一个系统只应拥有一个的资源。

## 相关模式

- [多例模式](../多例模式/)：每个键一个实例，而不是总共一个，同样有全局访问的问题。
- [依赖注入](../依赖注入/)：通常的替代方案，在保留一个实例的同时让依赖关系显式化。
- [服务定位器模式](../服务定位器模式/)：服务的全局注册表，常常以单例实现，共享它的缺点。
- [延迟初始化](../延迟初始化/)：大多数单例用来推迟创建的技术。
- [双重检查锁定](../双重检查锁定/)：多线程运行时中用于延迟单例的并发惯用法，有着众所周知的陷阱。
- [注册表](../注册表/)：用于查找其他对象的众所周知的对象，它本身常常就是单例。
- [全局数据](../全局数据/)：被误用的单例会变成的那种代码异味。
- [抽象工厂模式](../抽象工厂模式/)：具体工厂常常以单例实现。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。单例模式最初的目录条目。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 3 条，“Enforce the singleton property with a private constructor or an enum type”（用私有构造器或者枚举类型强化单例属性）。
- Mark Seemann 和 Steven van Deursen，*Dependency Injection: Principles, Practices, and Patterns*，Manning，2019 年。讲解了各种生命周期，包括单例生命周期，以及为什么环境上下文（Ambient Context）和服务定位器是有问题的。
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，2004 年。<https://martinfowler.com/articles/injection.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Limit Instantiation with Singleton”和“Inline Singleton”。
- Microsoft，“Dependency injection in .NET”，.NET 文档。描述了瞬时、作用域和单例三种服务生命周期。<https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection>
- Node.js，“Modules: CommonJS modules”，Node.js 文档，关于缓存的章节。<https://nodejs.org/api/modules.html>
- Refactoring.Guru，“Singleton”。<https://refactoring.guru/design-patterns/singleton>
- Wikipedia，“Singleton pattern”。<https://en.wikipedia.org/wiki/Singleton_pattern>
