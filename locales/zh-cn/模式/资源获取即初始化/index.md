---
title: 资源获取即初始化
slug: 资源获取即初始化
category: object-oriented-design
kind: pattern
summary: 把每一项资源与一个对象的生命周期绑定在一起，对象在创建时获取资源，并在离开作用域时自动释放它，使清理工作在每一条退出路径上都会发生。
aliases:
  - RAII
  - 作用域绑定资源管理
  - Scope-Bound Resource Management
  - SBRM
tags:
  - resource-management
  - exception-safety
  - idiom
  - cpp
related:
  - 作用域锁
  - 连接池
  - 对象池模式
  - 租约
  - 结构化并发
  - 工作单元
---
# 资源获取即初始化

## 概要

资源获取即初始化（RAII）把一项资源，例如文件句柄、锁、池化的数据库连接或者一个已打开的事务，绑定到一个对象上。创建对象就获取资源；对象作用域的结束则自动释放资源，无论作用域是正常结束、通过提前的 `return` 结束，还是因为一个异常正在展开而结束。这个惯用法来自 C++，在那里析构函数让它成为默认的风格。TypeScript 和现代 JavaScript 现在通过 `using` 和 `await using` 声明直接支持它。

## 别名

RAII；作用域绑定资源管理（Scope-Bound Resource Management，SBRM），许多人觉得这个名字更具描述性。密切相关的语言特性有着别的名字：C# 中的 `using`、Java 中的 try-with-resources、Python 中的 `with`、Go 和 Swift 中的 `defer`，以及 Rust 中的 `Drop` trait。

## 意图

把资源的释放附加到语言保证一定会发生的某件事情上，即作用域的结束，从而让释放资源变得不可能被遗忘。每一种资源的清理只需在一个类中编写一次，而不是在每个使用处各写一次。

## 问题

一个库存服务在仓库之间调拨库存。每一次调拨都会从数据库连接池借用一个连接，打开一个事务，锁定两行库存记录，检查数量，并更新这两行。以经典的风格写出来，它看起来是这样的：

```typescript
async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      const onHand = await readOnHand(client, sku, from);
      if (onHand < qty) return { ok: false as const, reason: "insufficient" };
      await move(client, sku, from, to, qty);
      await client.query("COMMIT");
      return { ok: true as const };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    client.release();
  }
}
```

看看库存不足时那个提前的 `return`。它同时跳过了 `COMMIT` 和 `ROLLBACK`，于是连接带着一个持有行锁的未结束事务回到了连接池中。下一个借用这个连接的请求，会继承别人的事务。在生产环境中，这表现为神秘的锁等待，并最终在一次流量高峰期间导致连接池耗尽，让整个服务宕机。

这个缺陷并不罕见。每一个接触连接池的函数，都在重复同样的嵌套 `try`/`finally` 舞步，而每一次重复都是又一次把某条退出路径弄错的机会。垃圾回收帮不上忙，因为它在某个未指定的较晚时刻回收内存，对数据库连接或锁一无所知。

## 背景与制约因素

- **资源是稀缺的、外部的。** 连接、文件描述符、锁和套接字都是有限的，持有它们太久会损害其他请求。
- **函数有许多条退出路径。** 提前返回、抛出的错误和被拒绝的 promise，都需要同样的清理。
- **清理顺序很重要。** 事务必须在它的连接回到池中之前回滚；锁要按照获取顺序的逆序释放。
- **垃圾回收是不确定的。** 终结器可能运行得很晚，或者根本不运行，所以除了内存之外，什么都不能托付给它们。
- **重复的清理代码会腐烂。** 写 `finally { release() }` 的地方越多，最终会出错的地方也就越多。
- **清理本身也可能失败。** 一次回滚可能会在一个更早的错误正在传播时抛出异常，而你希望两个错误都保留下来。

## 解决方案

把每一种资源包装在一个小类中。构造函数（或者一个静态的异步工厂，因为构造函数不能是异步的）获取资源，如果无法获取就失败。一个释放方法释放资源，并且可以安全地被调用多次。然后用一个绑定到作用域的结构来声明实例，使语言在每一次退出作用域时，按照声明的逆序调用释放方法。

在 C++ 中，这个结构就是局部变量的析构函数。在 TypeScript 5.2 及更高版本中，它是 `using` 声明，会调用 `[Symbol.dispose]()`，或者是 `await using`，会等待 `[Symbol.asyncDispose]()`。它们来自 ECMAScript 的显式资源管理（Explicit Resource Management）提案。

参与者包括：

- **资源（Resource）**：稀缺的外部事物（连接、事务、锁、文件）。
- **资源句柄（Resource handle）**：拥有资源的对象。它在创建时获取，在释放时释放，并且常常是使用这项资源的唯一途径。
- **作用域（Scope）**：其结束会触发释放的代码块。它精确地定义了资源被持有多长时间。
- **客户端（Client）**：在作用域中声明句柄并使用它们，自己没有任何清理代码。

这个模式在正确的层级上应用了“只写一次”的思想：每个资源类知道如何释放它的资源，而语言知道何时释放。

## 结构

```mermaid
sequenceDiagram
    participant F as transferStock
    participant C as LeasedConnection
    participant T as Transaction
    F->>C: acquire(pool)
    F->>T: begin(connection)
    F->>T: query, query
    alt success
        F->>T: commit()
    else error or early return
        Note over F: no explicit cleanup code
    end
    Note over F: scope ends
    F->>T: [Symbol.asyncDispose]() rolls back if not committed
    F->>C: [Symbol.dispose]() releases to pool
```

函数先获取一个连接，然后在它之上获取一个事务。无论代码体中发生了什么，离开这个代码块时都会先释放事务（如果尚未提交就回滚），再释放连接（把它还给连接池）。这个顺序是声明顺序的逆序，与两者之间的依赖关系相吻合。

## 示例

这些句柄包装了一个最小的连接池接口，其形态仿照流行的 PostgreSQL 驱动 `pg`。

```typescript
interface QueryResult { rows: Record<string, unknown>[] }
interface PoolClient {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  release(): void;
}
interface Pool { connect(): Promise<PoolClient> }

class LeasedConnection implements Disposable {
  #released = false;
  private constructor(readonly client: PoolClient) {}

  static async acquire(pool: Pool): Promise<LeasedConnection> {
    return new LeasedConnection(await pool.connect());
  }

  [Symbol.dispose](): void {
    if (this.#released) return;
    this.#released = true;
    this.client.release();
  }
}

class Transaction implements AsyncDisposable {
  #finished = false;
  private constructor(private readonly client: PoolClient) {}

  static async begin(client: PoolClient): Promise<Transaction> {
    await client.query("BEGIN");
    return new Transaction(client);
  }

  query(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (this.#finished) throw new Error("transaction already finished");
    return this.client.query(sql, params);
  }

  async commit(): Promise<void> {
    await this.client.query("COMMIT");
    this.#finished = true;
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    await this.client.query("ROLLBACK");
  }
}
```

业务函数现在只包含业务逻辑。每一条退出路径，包括那个提前的返回，都会回滚并释放：

```typescript
type TransferResult = { ok: true } | { ok: false; reason: "insufficient-stock"; onHand: number };

async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number): Promise<TransferResult> {
  using conn = await LeasedConnection.acquire(pool);
  await using tx = await Transaction.begin(conn.client);

  const { rows } = await tx.query(
    "SELECT on_hand FROM stock WHERE sku = $1 AND warehouse = $2 FOR UPDATE",
    [sku, from],
  );
  const onHand = Number(rows[0]?.on_hand ?? 0);
  if (onHand < qty) return { ok: false, reason: "insufficient-stock", onHand };

  await tx.query("UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND warehouse = $3", [qty, sku, from]);
  await tx.query(
    "INSERT INTO stock (sku, warehouse, on_hand) VALUES ($1, $2, $3) " +
      "ON CONFLICT (sku, warehouse) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand",
    [sku, to, qty],
  );
  await tx.commit();
  return { ok: true };
}

const result = await transferStock(pool, "PUMP-220V", "DAL-1", "PHX-2", 12);
if (!result.ok) console.warn(`Only ${result.onHand} on hand in DAL-1`);
```

对于不值得写一个类的一次性清理，`DisposableStack` 可以充当作用域守卫，而任何带有 `[Symbol.dispose]` 方法的对象都能配合 `using` 使用：

```typescript
function timed(metric: string, record: (name: string, ms: number) => void): Disposable {
  const started = performance.now();
  return { [Symbol.dispose]: () => record(metric, performance.now() - started) };
}

async function nightlyReorderReport(pool: Pool, record: (name: string, ms: number) => void) {
  using _timer = timed("reports.reorder.duration_ms", record);
  using cleanup = new DisposableStack();
  const conn = cleanup.use(await LeasedConnection.acquire(pool));
  cleanup.defer(() => console.info("reorder report finished"));

  const { rows } = await conn.client.query("SELECT sku FROM stock WHERE on_hand < reorder_point");
  return rows.map((r) => String(r.sku));
}
```

要编译这段代码，请把目标设为支持显式资源管理的运行时，或者在你的 `lib` 设置中包含 `esnext.disposable`，并为 `Symbol.dispose`、`Symbol.asyncDispose` 和 `DisposableStack` 提供一个 polyfill，正如 TypeScript 5.2 的发布说明中所描述的那样。

## 何时使用

- 任何必须被确定性地释放的资源：池化的连接、事务、文件句柄、套接字、锁、临时目录、订阅、子进程。
- 有好几条退出路径的函数，尤其是有提前返回和抛出错误的函数。
- 依次获取、必须按逆序释放的多项资源。
- 你希望调用者无法忘记清理的库 API；返回一个可释放的句柄。
- 创建了夹具（临时文件、服务器、数据库模式）的测试，即使某个断言失败，这些夹具也必须被拆除。

## 何时不使用

- 资源只是垃圾回收语言中的普通内存。让回收器去做它的工作。
- 资源的生命周期与任何词法作用域都不匹配，例如一个由长期存在的服务对象持有的连接，或者一个跨越许多请求的会话。改用显式的所有权、[连接池](../连接池/)，或者带有过期时间的[租约](../租约/)。
- 清理必须跨越进程或机器进行。一个进程中的作用域退出，无法在该进程崩溃时释放一把分布式锁；那需要租约和超时。
- 你的运行时和工具链尚不支持 `using`，而你又无法使用 polyfill。一个“环绕执行”的辅助函数，例如 `withConnection(pool, async (conn) => ...)`，可以通过回调提供同样的保证。
- 句柄会逃逸出作用域，例如被返回或被保存起来。一个已被释放却仍被引用的句柄，是一个随时可能发生的“释放后使用”缺陷。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 清理在每一条退出路径上都会运行，包括错误和提前返回 | 需要语言的支持（析构函数、`using`、`with`）或者纪律严明的包装器 |
| 释放逻辑每种资源类型只写一次 | 生命周期与一个作用域绑定，这并不适合所有资源 |
| 逆序释放自然地与依赖关系相吻合 | 在作用域结束时隐藏的工作可能会让读者吃惊，尤其是异步释放 |
| 让资源的所有权在代码中变得明确 | 释放期间的错误需要小心处理（TypeScript 把它们包装在 `SuppressedError` 中） |
| 能与连接池、锁和事务组合 | 一个逃逸出其作用域的句柄会在仍被引用时就被释放 |

核心矛盾在于自动控制与显式控制之间。RAII 把清理移到了视线之外，让你无法忘记它，这恰恰让代码变得更短、更安全，也恰恰让一个代码块的结束会执行真实的、可能缓慢或失败的工作。让释放方法保持快速、幂等和安静，那么对于任何生命周期与作用域形态相符的资源，这个交换都对你极为有利。

## 实现要点

- **让释放具有幂等性。** 用一个标志进行追踪，使两次释放（显式释放之后又遇到作用域退出）不会造成伤害。
- **在工厂中获取，而不是在工厂之后。** 一个构造了一半、尚未获取资源的句柄，或者已经获取了资源、却在构造后期失败的句柄，是经典的 RAII 缺陷。使用一个静态的异步工厂，并且只在获取成功之后才构造句柄。
- **不要随随便便地从释放中抛出异常。** 当代码体已经抛出异常时，在 JavaScript 中来自释放的第二个错误会被包装在 `SuppressedError` 中；在 C++ 中，在栈展开期间从析构函数抛出异常会终止程序。
- **对异步清理使用 `await using`。** 对一个只有 `Symbol.asyncDispose` 的对象使用普通的 `using` 是一个类型错误，这是一道有益的护栏。
- **锁守卫是典型的案例。** C++ 的 `std::lock_guard` 和[作用域锁定](../作用域锁/)模式，是专门用于互斥的 RAII。
- **显式提交，隐式回滚。** 对于事务，退出作用域时安全的默认行为是回滚；成功必须是一个有意为之的动作。
- **测试。** 使用一个统计未归还连接数量的伪连接池，并在每个测试之后断言这个数字为零，包括那些检验错误路径的测试。

## 已知应用

- C++ 标准库：`std::unique_ptr`、`std::shared_ptr`、`std::lock_guard`、`std::scoped_lock`、`std::fstream` 以及各种容器，都在析构函数中释放它们的资源。
- Rust 通过 `Drop` trait 把这个思想应用于每一个被拥有的值；`MutexGuard` 在被丢弃时释放它的锁。
- C# 的 `using` 语句和声明会调用 `IDisposable.Dispose`；Java 的 try-with-resources 会调用 `AutoCloseable.close`；Python 的 `with` 语句会调用上下文管理器的方法。
- TypeScript 5.2 增加了 `using` 和 `await using`，而 Node.js 和现代浏览器一直在为 `Symbol.dispose` 和 `DisposableStack` 增加原生支持。

## 相关模式

- [作用域锁定](../作用域锁/)：应用于锁的 RAII，使一个临界区恰好在其作用域结束的地方结束。
- [连接池](../连接池/)和[对象池模式](../对象池模式/)：RAII 句柄是从池中借用、并保证归还的安全方式。
- [租约](../租约/)：用于分布式资源的有时限的所有权，在那里无法依靠作用域退出。
- [结构化并发](../结构化并发/)：把同样的作用域绑定思想应用于并发任务，这些任务不能比它们所在的代码块存活得更久。
- [工作单元](../工作单元/)：常常被包装在一个可释放的句柄中，使未提交的工作单元在作用域退出时被丢弃。

## 参考文献与延伸阅读

- Bjarne Stroustrup，*The Design and Evolution of C++*，Addison-Wesley，1994 年。讨论了这个惯用法及其名称的由来。
- Bjarne Stroustrup，*The C++ Programming Language*，第 4 版，Addison-Wesley，2013 年。
- Bjarne Stroustrup，“Why doesn't C++ provide a 'finally' construct?”，C++ Style and Technique FAQ。<https://www.stroustrup.com/bs_faq2.html#finally>
- cppreference.com，“RAII”。<https://en.cppreference.com/w/cpp/language/raii>
- TC39，“ECMAScript Explicit Resource Management”提案。<https://github.com/tc39/proposal-explicit-resource-management>
- TypeScript 文档，“TypeScript 5.2”发布说明，“using Declarations and Explicit Resource Management”。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs，“using”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- Microsoft Learn，“using statement: ensure the correct use of disposable objects”。<https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using>
- Steve Klabnik 和 Carol Nichols，*The Rust Programming Language*，“Running Code on Cleanup with the Drop Trait”。<https://doc.rust-lang.org/book/ch15-03-drop.html>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。其中包括作用域锁定。
- Wikipedia，“Resource acquisition is initialization”。<https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
