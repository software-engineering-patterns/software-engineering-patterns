---
title: 多例模式
slug: 多例模式
category: object-oriented-design
kind: pattern
summary: 保证一个类对于每个键恰好只有一个实例，并给调用者提供一个统一的访问点，返回某个键对应的实例，在首次请求时创建它。
aliases:
  - 单例注册表
  - 按键单例
  - Registry of Singletons
  - Keyed Singleton
tags:
  - creational
  - instance-control
  - caching
  - global-state
related:
  - 单例模式
  - 享元模式
  - 对象池模式
  - 注册表
  - 延迟初始化
  - 标识映射
  - 依赖注入
  - 工厂方法模式
---
# 多例模式

## 概要

多例模式把[单例模式](../单例模式/)从“一个实例”推广到“每个键一个实例”。一个类维护一张从键到实例的私有映射表，并暴露一个查找方法，例如 `forRegion("eu-west")`，它返回该键已有的实例，或者在第一次时创建它。每个请求同一个键的调用者都会得到同一个对象，于是代价高昂或带有状态的资源被共享，而不是被复制。

## 别名

单例注册表（Registry of Singletons）、按键单例（Keyed Singleton）。[Wikipedia 上的条目](https://en.wikipedia.org/wiki/Multiton_pattern)使用“multiton”这个名字；一些 Java 著作把同样的思想描述为“单例注册表”，这也正是《设计模式》一书所建议的、按名称查找子类化单例的方式。

## 意图

控制实例的创建，使在一个已知的或不断增长的键空间中，每个键最多只有一个存活的实例，并给整个程序提供一个获取该实例的地方。

## 问题

你的订单服务向三个地区的顾客发货。每个地区都有自己的库存数据库，而每个数据库客户端都持有一个由二十个套接字组成的连接池、一个预编译语句缓存和一个后台健康检查。打开一个客户端很慢（每个套接字都要进行一次 TLS 握手），持有一个客户端则代价高昂。

第一个版本在每个需要的地方都创建一个客户端：

```typescript
async function reserveStock(order: Order): Promise<void> {
  const db = await InventoryDb.connect(regionConfig[order.region]);
  await db.reserve(order.lines);
}
```

在负载之下，每个请求都会打开一个新的连接池，数据库达到了它们的连接数上限，健康检查的定时器也泄漏了。有人把客户端改成了单例，这为一个地区修复了泄漏，却让另外两个地区坏掉了。又有人加了一个模块级的 `Map<Region, InventoryDb>`，然后第二个模块又加了它自己的映射表，于是这个进程再次为每个地区持有两个连接池。第三位开发者注意到，两个针对 `"ap-south"` 的并发首次请求都没有在映射表中命中，于是都去建立了连接。

你想要的东西说起来很简单：每个地区一个客户端，在第一次有人需要时创建，之后由所有人共享，而且不可能以任何其他方式构造它。

## 背景与制约因素

- **实例代价高昂或带有状态。** 对于同一个底层资源，连接、缓存、限流令牌桶和文件句柄都不应被复制。
- **每个键的标识都很重要。** 同一种货币、同一个租户或同一台打印机如果有两个对象，它们就会在状态上产生分歧，或者浪费资源。
- **键空间是已知的，或者增长缓慢。** 少数几个地区、几百种货币、一个按天而不是按请求变化的租户集合。
- **调用者分散在整个代码库中。** 把一张映射表传递到每个地方显得很笨重，所以人们会转而使用一个全局访问点。
- **全局访问是一种负担。** 静态查找是一种隐藏的耦合：测试很难替换成伪对象，状态还会在测试用例之间泄漏。
- **实例可能需要被移除。** 一个租户下线了，一个地区被排空了；一张不断增长的映射表就是一个伪装起来的内存泄漏。
- **创建可能是异步的、并发的。** 在 JavaScript 中，两个调用者可能在任何一个完成实例创建之前，都没有在缓存中命中。

## 解决方案

把构造函数设为私有。维护一张从键到实例的私有静态映射表。暴露一个静态访问器，它查找键，在未命中时创建并保存实例，然后返回它。创建是延迟的（[延迟初始化](../延迟初始化/)），除非键空间是一个小的封闭集合，那样你就可以预先创建所有实例。

参与者包括：

- **多例类（Multiton class）**：其实例受到控制的类型。它隐藏了自己的构造函数。
- **键（Key）**：标识一个实例的值，例如地区代码、货币代码或租户 ID。键必须具有稳定的相等性（字符串、数字，或者组合键的规范字符串形式）。
- **实例映射表（Instance map）**：从键到实例的私有存储。在 TypeScript 中是一个 `Map`，当创建是异步的时候，常常是 `Map<Key, Promise<Instance>>`。
- **访问器（Accessor）**：返回某个键对应实例的静态方法（`for(key)`、`of(code)`、`getInstance(name)`）。
- **可选的生命周期操作**：释放一个键或清空所有键的方法，用于关闭和测试。

底层的数据结构只是一个[关联数组](https://en.wikipedia.org/wiki/Associative_array)。让它成为一个模式的是那份保证：因为没有其他人能调用构造函数，这张映射表就是实例的唯一来源。

## 结构

```mermaid
classDiagram
    class InventoryDb {
        -instances: Map$
        -constructor(region, pool)
        +forRegion(region)$ Promise~InventoryDb~
        +release(region)$ Promise~void~
        +reserve(lines) Promise~void~
    }
    class Client {
        +placeOrder(order)
    }
    class Pool {
        +query(sql, params)
        +end()
    }
    Client ..> InventoryDb : forRegion(order.region)
    InventoryDb --> Pool : owns one
    InventoryDb --> InventoryDb : instances by key
```

客户端用一个键调用静态访问器 `forRegion`。访问器检查私有映射表；命中时返回已保存的实例，未命中时通过私有构造函数构建一个新实例，保存并返回它。每个实例都拥有自己的连接池。客户端从来看不到映射表，也从不调用 `new`。

## 示例

下面的库存客户端是一个以地区为键的多例。由于建立连接需要时间，创建是异步的，所以映射表保存的是 promise：在第一次连接仍在进行时到达的第二个调用者，会得到同一个进行中的 promise，而不是再发起一次连接。失败的连接会从映射表中移除，这样下一个调用者可以重试。

```typescript
type Region = "us-east" | "eu-west" | "ap-south";

interface Pool {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  end(): Promise<void>;
}

interface OrderLine { sku: string; quantity: number }

// Assume this is provided by your database driver.
declare function createPool(connectionString: string, size: number): Promise<Pool>;

const connectionStrings: Record<Region, string> = {
  "us-east": "postgres://inventory.us-east.internal/inv",
  "eu-west": "postgres://inventory.eu-west.internal/inv",
  "ap-south": "postgres://inventory.ap-south.internal/inv",
};

export class InventoryDb {
  static readonly #instances = new Map<Region, Promise<InventoryDb>>();

  private constructor(readonly region: Region, private readonly pool: Pool) {}

  static forRegion(region: Region): Promise<InventoryDb> {
    const existing = InventoryDb.#instances.get(region);
    if (existing) return existing;

    const created = createPool(connectionStrings[region], 20).then(
      (pool) => new InventoryDb(region, pool),
    );
    InventoryDb.#instances.set(region, created);
    // Do not cache failures: drop the entry so a later call can retry.
    created.catch(() => InventoryDb.#instances.delete(region));
    return created;
  }

  static async release(region: Region): Promise<void> {
    const pending = InventoryDb.#instances.get(region);
    InventoryDb.#instances.delete(region);
    const db = await pending?.catch(() => undefined);
    await db?.pool.end();
  }

  static async releaseAll(): Promise<void> {
    await Promise.all([...InventoryDb.#instances.keys()].map((r) => InventoryDb.release(r)));
  }

  async reserve(lines: readonly OrderLine[]): Promise<void> {
    for (const line of lines) {
      const rows = await this.pool.query<{ reserved: boolean }>(
        "UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1 RETURNING true AS reserved",
        [line.quantity, line.sku],
      );
      if (rows.length === 0) throw new Error(`Out of stock in ${this.region}: ${line.sku}`);
    }
  }
}
```

调用者请求它们需要的地区，从不管理连接：

```typescript
interface Order { id: string; region: Region; lines: OrderLine[] }

async function placeOrder(order: Order): Promise<void> {
  const db = await InventoryDb.forRegion(order.region);
  await db.reserve(order.lines);
}

// Two concurrent first requests for the same region share one connect.
const [a, b] = await Promise.all([
  InventoryDb.forRegion("eu-west"),
  InventoryDb.forRegion("eu-west"),
]);
console.log(a === b); // true

// On shutdown, close every pool that was opened.
process.once("SIGTERM", () => void InventoryDb.releaseAll());
```

当键空间小而封闭时，多例可以急切地创建每一个实例，并让标识比较变得安全。货币类型是经典的例子：`Currency.of("USD") === Currency.of("USD")` 成立，所以你可以用 `===` 比较货币，并把它们用作映射表的键。

```typescript
export class Currency {
  static readonly #byCode = new Map<string, Currency>();

  private constructor(readonly code: string, readonly minorUnits: number) {}

  static {
    for (const [code, minor] of [["USD", 2], ["EUR", 2], ["JPY", 0], ["KWD", 3]] as const) {
      Currency.#byCode.set(code, new Currency(code, minor));
    }
  }

  static of(code: string): Currency {
    const currency = Currency.#byCode.get(code.toUpperCase());
    if (!currency) throw new RangeError(`Unsupported currency: ${code}`);
    return currency;
  }
}

const price = { amountMinor: 1_999, currency: Currency.of("usd") };
console.log(price.currency === Currency.of("USD")); // true
```

关于测试的一点说明：因为这两个类都持有静态状态，接触它们的测试必须重置它。在 `afterEach` 钩子中调用 `releaseAll()` 可以让库存测试相互独立，但没有任何办法让测试注入一个伪连接池。这一局限正是在选择这个模式之前应当读一读下面权衡部分的主要原因。

## 何时使用

- 你需要每个外部资源最多只有一个对象（每个数据库分片一个客户端、每个 API 密钥一个限流器、每台设备一个打印机驱动），而创建副本会浪费资源或破坏状态。
- 一个值类型有一个小的封闭成员集合，而标识比较很有用，例如货币、计量单位或 HTTP 方法。
- 实例的创建代价高昂，而程序中互不相关的部分会反复用同一个键请求它们。
- 你在编写一个库，而实例必须在彼此无法协调的调用者之间共享，例如具名的日志记录器。
- 并发的首次请求绝不能创建出副本，而你希望在一个地方强制执行这条规则。

## 何时不使用

- 永远只存在一个实例。使用[单例模式](../单例模式/)，或者更好的做法是，在启动时创建一个对象并把它传进去。
- 应用程序可以拥有这些实例。在启动时构建一张映射表，并通过[依赖注入](../依赖注入/)交给使用者，能在没有静态状态的情况下实现同样的共享，而且测试起来要容易得多。
- 键空间是无界的，或者由用户输入驱动（会话 ID、请求 ID）。映射表会无限增长；应改用带有淘汰机制的缓存或者[对象池模式](../对象池模式/)。
- 你想在许多轻量级对象之间共享不可变的内在状态。那是[享元模式](../享元模式/)，它通常位于一个工厂之后，并不需要全局访问点。
- 你需要在一个工作单元内，每个数据库行对应一个内存对象。那是[标识映射](../标识映射/)，它的作用域是一个会话，而不是整个进程。
- 实例必须是可以互换、可以回收的，而不是按键标识的。那是[对象池模式](../对象池模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个键恰好一个实例，由类自身强制保证 | 全局的静态状态：每个调用者与这个类之间存在隐藏的耦合 |
| 延迟创建意味着你只为被用到的键付出代价 | 没有额外的钩子，测试就无法替换成伪对象，状态还会在测试之间泄漏 |
| 对于同一个键的实例，标识比较（`===`）是有效的 | 映射表可能无限增长，泄漏内存和资源 |
| 有一个地方处理并发、重试和关闭 | 除非你构建释放逻辑，否则生命周期就是整个进程的生命周期 |
| 调用者不需要装配；任何模块都能获取实例 | 依赖关系在构造函数签名中不可见，这损害了可读性 |

核心矛盾在于便利的共享与明确的所有权之间。多例模式让共享变得毫不费力，因为任何代码都可以调用访问器，而同样的便利也让依赖关系变得不可见、让状态变成全局的。如果你的应用有一条清晰的启动路径，就在那里构建以键索引的映射表，并把它传给需要它的代码；你保留了每键一个实例的保证，却不需要静态访问器。把经典的多例模式留给库和封闭的值集合，在那些场合，没有一个组合根来拥有这些实例。

## 实现要点

- **为异步创建保存 promise。** 只在 `await` 之后才缓存实例，会让并发的调用者创建出副本。立即缓存 promise 可以关闭这个时间窗口。移除被拒绝的 promise，以免一次暂时性的失败被永远缓存下来。
- **规范化键。** `"usd"` 和 `"USD"` 应当映射到同一个实例。对于组合键，构建一个规范字符串（`${tenantId}:${region}`），因为 JavaScript 的 `Map` 按引用比较对象键。
- **为释放做好计划。** 为租户下线、优雅关闭和测试提供 `release(key)` 和 `releaseAll()`。对于可以重新创建的实例缓存，一个基于[弱引用](https://en.wikipedia.org/wiki/Weak_reference)的映射表（`WeakRef` 加上 `FinalizationRegistry`）可以让未被使用的实例被回收，尽管回收的时机并没有保证。
- **注意模块重复。** 在 Node.js 中，`node_modules` 中同一个包的两份副本，或者同时以 ESM 和 CommonJS 方式加载的同一个模块，会给你两张映射表，以及每个键两个“唯一”的实例。如果这很重要，就把映射表锚定在 `globalThis` 上，以一个 `Symbol.for` 键存放。
- **多线程运行时需要加锁。** 在 Java 或 C# 中，使用一个带有原子性“不存在则计算”操作的并发映射表（`ConcurrentHashMap.computeIfAbsent`、值为 `Lazy<T>` 的 `ConcurrentDictionary.GetOrAdd`），而不是先检查再放入。
- **为了可测试性，把多例隐藏在一个接口之后。** 使用者可以依赖一个 `(region: Region) => Promise<Inventory>` 函数，它在生产环境中连接到 `InventoryDb.forRegion`，在测试中连接到一个内存中的伪对象。这条小小的接缝消除了大部分测试上的痛苦。
- **不要把它与缓存混为一谈。** 随着条目过期，缓存可能会在不同时间交出不同的实例；多例则承诺在键的整个生命周期内返回同一个实例。

## 已知应用

- Java 的 `java.util.Currency.getInstance` 为每个 ISO 4217 代码返回一个 `Currency` 对象；它的文档声明，对于一种给定的货币，永远不会有多于一个实例。
- Python 的 `logging.getLogger(name)` 对每次以同一名称进行的调用都返回同一个日志记录器对象，各个独立的模块正是借此共享日志配置的。
- Java 的 `java.util.logging.Logger.getLogger(name)` 和 SLF4J 的 `LoggerFactory.getLogger` 系列方法，遵循同样的具名实例方法。
- Java 的 `enum` 类型是一种编译期的多例：一个固定的实例集合，每个常量一个，可以用 `valueOf` 按名称查找。

## 相关模式

- [单例模式](../单例模式/)：只有一个键的特例。多例模式继承了单例模式所有关于全局状态的问题。
- [享元模式](../享元模式/)：同样按键共享实例，但目的是为许多细粒度的不可变对象减少内存；工厂是一个实现细节，而不是一个全局访问点。
- [对象池模式](../对象池模式/)：管理几个可以互换、被借出和归还的实例；多例模式管理的是按键标识的各不相同的实例。
- [注册表](../注册表/)：一个用来查找其他对象的众所周知的对象；多例就是一个同时负责创建其条目的注册表。
- [延迟初始化](../延迟初始化/)：多例模式在首次请求时创建每个实例的常用方式。
- [标识映射](../标识映射/)：每个数据库标识对应一个内存对象，其作用域是一个工作单元，而不是整个进程。
- [依赖注入](../依赖注入/)：常用的替代方案；一张被注入的、以键索引的映射表，无需静态访问就能实现同样的共享。
- [工厂方法模式](../工厂方法模式/)：访问器就是一个有时返回已有对象而不是新对象的工厂方法。

## 参考文献与延伸阅读

- Wikipedia，“Multiton pattern”。<https://en.wikipedia.org/wiki/Multiton_pattern>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。单例模式条目讨论了按名称查找的单例注册表，这正是这个模式的根源。
- Wikipedia，“Singleton pattern”。<https://en.wikipedia.org/wiki/Singleton_pattern>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。讲解了控制实例的静态工厂方法，以及作为固定实例集合的枚举类型。
- Oracle，Java SE 21 API 文档，“Currency”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Currency.html>
- Python Software Foundation，“logging: Logging facility for Python”。<https://docs.python.org/3/library/logging.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。参见“Registry”和“Identity Map”。<https://martinfowler.com/eaaCatalog/registry.html>
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。解释了为什么环境式的静态访问是一个问题，以及如何改为显式地管理生命周期。<https://www.manning.com/books/dependency-injection-principles-practices-patterns>
