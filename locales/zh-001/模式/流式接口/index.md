---
title: 流式接口
slug: 流式接口
category: object-oriented-design
kind: pattern
summary: 把 API 设计成调用可以串联起来、读起来就像问题领域中的一句话，通常的做法是让每个方法返回一个提供下一个合理步骤的对象。
aliases:
  - 流式 API
  - 方法链
  - Fluent API
  - Method chaining
tags:
  - api-design
  - dsl
  - readability
  - method-chaining
related:
  - 生成器模式
  - 测试数据生成器
  - 查询对象
  - 命令查询分离
  - 过长的消息链
  - 不可变对象
  - 规约模式
  - 类型状态
---
# 流式接口

## 概要

流式接口是一种为调用处的可读性而设计的 API：你把调用串联起来，例如 `orders().paid().placedInLast(30).largestFirst().first(20)`，代码读起来就接近领域专家会说的话。它的机制是[方法链](https://en.wikipedia.org/wiki/Method_chaining)，即每次调用都返回一个供下一次调用的对象，但这个模式关注的是设计一门小小的内部语言，而不是返回 `this`。Martin Fowler 和 Eric Evans 在 2005 年为它命名。

## 别名

流式 API（Fluent API）。方法链常常被当作同义词使用，但它只是一种技术；一串通用的 setter 虽然是链式的，却并不流畅。Fowler 的 *Domain-Specific Languages* 把流式接口视为构建内部[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)（DSL）的一种方式。

## 意图

通过从领域中选取方法名称，并塑造它们的返回类型，使每一次调用都自然地引向下一次调用，从而让一个 API 读起来就像是对调用者想要什么的描述。Fowler 在他的 bliki 条目中强调，主要目标是最终代码的流畅性，而为这种流畅性进行设计，比设计一个普通的命令与查询式 API 要花费更多的功夫。

## 问题

设想一个后台工具中的订单历史界面。客服人员按顾客、状态、日期范围和最低金额过滤订单，对它们排序，并翻页浏览。仓储类长出了一个搜索方法：

```typescript
const results = await repo.searchOrders(
  "cust-77",
  ["paid", "shipped"],
  new Date("2026-11-01"),
  undefined,
  50_000,
  "total_cents",
  "DESC",
  20,
);
```

不打开这个方法的签名，没有人能读懂那次调用。那个 `undefined` 是哪个参数？`50_000` 是最小值还是最大值，单位是美元还是美分？增加“有退款的订单”意味着第九个参数，以及对每一个调用处的修改。这就是[过长参数列表](../过长参数列表/)，而常见的修复方法，即一个选项对象，在命名上有所帮助，但读起来仍然像一张表单，而不是一个请求，而且对于阻止“最新的在前”和“金额最大的在前”同时被设置这样相互矛盾的组合也毫无作用。

还有一个复用的问题。客服工具、财务导出和反欺诈仪表盘，各自都想要同一个基础搜索（“过去 30 天内金额超过 500 美元的已付款或已发货订单”）的细微变体。用参数列表的话，每一个都要复制一遍基础参数，再调整其中一个。

## 背景与制约因素

- **调用处被阅读的次数远多于 API 的定义。** 一个在数百个地方使用的 API，会让额外的设计投入获得许多倍的回报。
- **领域词汇很有帮助。** `placedInLast(30)` 比 `{ placedFrom: subDays(now, 30) }` 表达得更多。
- **可选的部分可以自由组合。** 搜索、查询、测试夹具和配置都有许多没有固定顺序的可选部分。
- **有些部分必须按顺序出现。** “每 15 分钟，在 9 点到 17 点之间”说成“在 9 点到 17 点之间每”就毫无意义。
- **链式调用与[命令查询分离](../命令查询分离/)相冲突。** 一个既修改状态、又为链式调用返回对象的方法，既是命令又是查询。
- **调试链式调用更难。** 一个长表达式把许多步骤放在一行上，这会损害栈跟踪和断点。
- **可变的链会产生别名问题。** 如果每次调用都修改并返回 `this`，那么共享同一个基础对象的两个调用者就会相互干扰。

## 解决方案

设计一个对象，它的方法以领域的语言命名，并返回一个可以调用下一个合理方法的对象。用一个产生结果的终结方法（`toSql()`、`build()`、`execute()`）来结束这条链。

让一个流式接口变得优秀、而不只是能链式调用的选择包括：

- **为读者命名方法。** 用 `largestFirst()` 而不是 `orderBy("total_cents", "DESC")`。Fowler 正是出于这个原因，把流式接口称为一种内部 DSL。
- **返回新对象，而不是修改状态。** 每次调用都返回一个新的[不可变对象](../不可变对象/)，这样部分的链就可以被安全地共享和扩展。
- **当顺序很重要时，用类型来引导顺序。** 渐进式接口在每个阶段返回一个不同的类型，于是编辑器只会提供有效的下一步，这是[类型状态](../类型状态/)的一种轻量形式。
- **保留一个清晰的终结操作。** 构建描述与执行它是分开的，这让链在结束之前都没有副作用。

参与者包括：

- **流式对象（Fluent object）**：持有累积起来的描述，并暴露链式方法。
- **阶段类型（Stage types）**（可选）：限制每一步可用方法的接口。
- **终结方法（Terminal method）**：把描述转化为结果。
- **客户端（Client）**：编写这条链。

流式接口与[生成器模式](../生成器模式/)有所重叠，但并不是一回事。生成器把一个复杂对象的构建与它的表示分离开来，它可以是流式的，也可以不是。流式接口则可以什么都不构建：断言库、流式管道和 HTTP 路由 API 都是流式的，却不是生成器。它也不同于[过长的消息链](../过长的消息链/)坏味道：`order.getCustomer().getAddress().getCity()` 是在穿越不同对象的内部，而一条流式链始终在与同一个概念上的对象交谈。

## 结构

```mermaid
classDiagram
    class OrderSearch {
        -state: SearchState
        +forCustomer(id) OrderSearch
        +inStatus(statuses) OrderSearch
        +placedInLast(days) OrderSearch
        +worthAtLeast(cents) OrderSearch
        +largestFirst() OrderSearch
        +first(n) OrderSearch
        +toSql() SqlQuery
    }
    class SearchState {
        <<immutable>>
    }
    class SqlQuery {
        +text: string
        +values: unknown[]
    }
    OrderSearch *-- SearchState
    OrderSearch ..> OrderSearch : returns new
    OrderSearch ..> SqlQuery : produces
```

每一个链式方法都复制当前的 `SearchState`，修改其中一部分，并返回一个新的 `OrderSearch`。没有任何东西被共享或修改，所以一个基础搜索可以被存放在一个常量中，并由许多调用者扩展。终结方法 `toSql()` 把描述转换为一个[参数化查询](../参数化查询/)，在那之后才会有东西接触数据库。

## 示例

流式对象说的是订单搜索的语言。它是不可变的：每个方法都通过一个私有辅助方法返回一个新实例。

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface SearchState {
  readonly customerId?: string;
  readonly statuses: readonly OrderStatus[];
  readonly placedFrom?: Date;
  readonly minTotalCents?: number;
  readonly sort: { readonly column: "placed_at" | "total_cents"; readonly direction: "ASC" | "DESC" };
  readonly limit: number;
}

interface SqlQuery { text: string; values: unknown[] }

export class OrderSearch {
  private constructor(private readonly state: SearchState) {}

  static orders(): OrderSearch {
    return new OrderSearch({ statuses: [], sort: { column: "placed_at", direction: "DESC" }, limit: 100 });
  }

  forCustomer(customerId: string): OrderSearch { return this.#with({ customerId }); }

  inStatus(...statuses: OrderStatus[]): OrderSearch { return this.#with({ statuses }); }

  paid(): OrderSearch { return this.inStatus("paid", "shipped"); }

  placedInLast(days: number, now: Date = new Date()): OrderSearch {
    if (days <= 0) throw new RangeError("days must be positive");
    return this.#with({ placedFrom: new Date(now.getTime() - days * 86_400_000) });
  }

  worthAtLeast(cents: number): OrderSearch { return this.#with({ minTotalCents: cents }); }

  largestFirst(): OrderSearch { return this.#with({ sort: { column: "total_cents", direction: "DESC" } }); }

  newestFirst(): OrderSearch { return this.#with({ sort: { column: "placed_at", direction: "DESC" } }); }

  first(n: number): OrderSearch {
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new RangeError("page size must be 1-500");
    return this.#with({ limit: n });
  }

  toSql(): SqlQuery {
    const where: string[] = [];
    const values: unknown[] = [];
    const param = (v: unknown) => { values.push(v); return `$${values.length}`; };

    const s = this.state;
    if (s.customerId) where.push(`customer_id = ${param(s.customerId)}`);
    if (s.statuses.length) where.push(`status = ANY(${param(s.statuses)})`);
    if (s.placedFrom) where.push(`placed_at >= ${param(s.placedFrom)}`);
    if (s.minTotalCents !== undefined) where.push(`total_cents >= ${param(s.minTotalCents)}`);

    const text = [
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders",
      where.length ? `WHERE ${where.join(" AND ")}` : "",
      `ORDER BY ${s.sort.column} ${s.sort.direction}`,
      `LIMIT ${param(s.limit)}`,
    ].filter(Boolean).join(" ");
    return { text, values };
  }

  #with(patch: Partial<SearchState>): OrderSearch {
    return new OrderSearch({ ...this.state, ...patch });
  }
}
```

调用处现在读起来就像客服人员会提出的请求，而且由于没有任何东西会被修改，共享的基础搜索是安全的：

```typescript
const now = new Date("2026-12-11T12:00:00Z");

// A named, reusable base search.
const bigRecentOrders = OrderSearch.orders().paid().worthAtLeast(50_000).placedInLast(30, now);

const supportView = bigRecentOrders.forCustomer("cust-77").newestFirst().first(20);
const financeView = bigRecentOrders.largestFirst().first(500);

console.log(supportView.toSql());
// {
//   text: "SELECT ... FROM orders WHERE customer_id = $1 AND status = ANY($2) AND placed_at >= $3
//          AND total_cents >= $4 ORDER BY placed_at DESC LIMIT $5",
//   values: ["cust-77", ["paid", "shipped"], 2026-11-11T12:00:00.000Z, 50000, 20]
// }
console.log(financeView.toSql().text.includes("customer_id")); // false: the base was not changed
```

当顺序很重要时，渐进式接口为每个阶段使用一个类型。在这里，一个提醒日程必须依次说明频率、单位和时间窗口，而编辑器不会提供任何其他东西：

```typescript
interface ReminderSchedule { intervalMinutes: number; window: { from: string; to: string } | "always" }

interface UnitStep { minutes(): WindowStep; hours(): WindowStep }
interface WindowStep { between(from: string, to: string): ReminderSchedule; anyTime(): ReminderSchedule }

function every(n: number): UnitStep {
  const window = (intervalMinutes: number): WindowStep => ({
    between: (from, to) => ({ intervalMinutes, window: { from, to } }),
    anyTime: () => ({ intervalMinutes, window: "always" }),
  });
  return { minutes: () => window(n), hours: () => window(n * 60) };
}

const paymentReminder = every(4).hours().between("09:00", "18:00");
// every(4).between(...) is a compile error: UnitStep has no 'between'
```

## 何时使用

- 一个 API 在许多地方被调用，而调用处的可读性比实现的规模更重要。
- 请求有许多可以自由组合的可选部分：搜索过滤条件、查询构建器、测试夹具、HTTP 客户端、校验模式。
- 你在为一个拥有自己词汇的领域构建内部 DSL，例如日程、定价规则或路由。
- 你想共享部分配置（一个基础查询、一个默认请求），并安全地扩展它们，而一个不可变的流式对象能很好地支持这一点。
- 各个步骤有一个类型可以强制执行的自然顺序，于是渐进式接口可以在编译时阻止无效的序列。
- 测试的准备代码很嘈杂；一个流式的[测试数据生成器](../测试数据生成器/)可以让每个测试只说明对它重要的东西。

## 何时不使用

- API 只有少数几个必需参数，没有可选参数。一次带有具名参数的普通函数调用更清晰。
- 方法带有调用者需要看到的副作用。把一次数据库写入藏在一条链的中间，是一个调试陷阱；让命令与流式描述保持分离。
- 这条链需要在中途进行分支、循环或错误处理。流式代码只有在线性时才读起来顺畅；如果调用者要在每一步周围加上 `if` 语句来构建链，一个选项对象可能更清晰。
- 你承担不起设计上的投入。一个使用通用名称的半流式 API（`.set("x", 1).set("y", 2)`），只给你带来链式调用的代价，却没有可读性。
- 出于性能考虑必须使用修改操作，而对象又会被共享。一个返回 `this` 的可变流式对象会招致别名缺陷。
- 领域还没有确定的词汇。流式的名字会把可能变化的语言固定下来；等到术语稳定之后再说。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用处读起来就像领域陈述 | 比普通 API 需要更多的设计和实现投入 |
| 可选部分可以组合，而不需要过长的参数列表 | 除非对象是不可变的，否则每个链式方法都会模糊[命令查询分离](../命令查询分离/) |
| 不可变的链允许安全地共享部分配置 | 长链更难调试，栈跟踪也更不精确 |
| 渐进式类型引导调用者，并阻止无效的序列 | 阶段类型会成倍增加，维护者可能难以跟上 |
| 编辑器的自动补全成了文档 | 为阅读而命名的方法，单独调用或从其他语言调用时可能很别扭 |

核心矛盾在于调用者的可读性与实现者的简单性之间。流式接口把复杂性集中在 API 内部，通过精心的命名、复制的状态，有时还有每个阶段一个类型，让每一个调用处都变得更简单。对于一个在数百个地方使用的 API，这是一笔好交易；对于一个只有三个调用者的内部辅助工具，这是一笔坏交易。Fowler 在他最初的笔记中提出的告诫仍然适用：投入的功夫在于让结果读起来流畅，如果你不愿意付出它，一个常规的 API 会更好。

## 实现要点

- **优先使用不可变的流式对象。** 每次调用都返回一个新实例，可以消除别名缺陷，并让任何一条部分链的结果都成为一个可复用的值。
- **把描述与执行分开。** 让链构建一个描述，并在一次终结调用中执行它，就像这里的 `toSql()` 那样，或者像 Java 流把工作推迟到终结操作时才执行那样。
- **尽早校验。** 在每一步中检查参数（`first(0)` 会立即抛出异常），使错误指向出错的那次调用，而不是终结方法。
- **把链格式化为每行一个调用。** Prettier 之类的格式化工具会对长链这样做；它让差异对比和断点可以逐行工作。
- **只在顺序确实存在时才使用阶段类型。** 每一个阶段接口都是维护者必须理解的东西。对于可以自由排序的选项，一个流式类型就够了。
- **子类化流式类很别扭。** 继承来的方法返回的是基类型，会丢失子类的方法。TypeScript 的多态 `this` 类型对可变的 API 有帮助；对于不可变的 API，优先使用组合或一个泛型的自身类型。
- **保持词汇的一致。** 选择一种时态和风格（`placedInLast`、`worthAtLeast`），并坚持下去，就像在任何[意图揭示接口](../意图揭示接口/)中那样。
- **通过阅读来测试。** 对一个流式 API 最好的评审，是一组真实的调用处；如果它们大声读出来不通顺，就重新命名。

## 已知应用

- Java 模拟库 jMock 是 Fowler 在为这个模式命名时所用的例子；它的作者 Steve Freeman 和 Nat Pryce 撰文讲述了它的嵌入式 DSL 是如何演进的。
- Java 的 Stream API（`list.stream().filter(...).map(...).collect(...)`）和 .NET 的 LINQ 方法语法，都是带有延迟执行的流式管道。
- 面向 Java 的 jOOQ，以及面向 TypeScript 的 Knex 和 Kysely 等 SQL 构建器，把查询表达为流式链。
- Chai（`expect(total).to.be.above(0)`）和 AssertJ 等断言库使用流式链，使断言读起来像句子。
- jQuery 让流式 DOM 操作在 JavaScript 中流行起来（`$("#cart").addClass("open").fadeIn()`）。
- Zod 等模式库以流式的方式构建校验器（`z.string().email().max(254)`）。
- Java 的 `HttpRequest.Builder` 是标准库中的一个流式生成器。

## 相关模式

- [生成器模式](../生成器模式/)：常常以流式的方式实现，但关注的是构建一个复杂对象；流式接口则不必构建任何东西。
- [测试数据生成器](../测试数据生成器/)：一个专门用于编写可读测试夹具的流式生成器。
- [查询对象](../查询对象/)：上面的流式订单搜索就是一个带有流式表面的查询对象。
- [规约模式](../规约模式/)：可组合的业务规则，常常以流式的方式组合在一起（`isPaid().and(isLarge())`）。
- [不可变对象](../不可变对象/)：流式接口最安全的基础。
- [类型状态](../类型状态/)：渐进式接口背后的思想，即把有效的序列编码进类型中。
- [命令查询分离](../命令查询分离/)：可变的流式接口会弯折这条原则，而不可变的流式接口会遵守它。
- [过长的消息链](../过长的消息链/)：看起来相似、却穿越许多对象内部的坏味道。

## 参考文献与延伸阅读

- Martin Fowler，“FluentInterface”，bliki，2005 年。为这个模式命名的笔记，这个名字是他与 Eric Evans 一起创造的。<https://martinfowler.com/bliki/FluentInterface.html>
- Martin Fowler 与 Rebecca Parsons，*Domain-Specific Languages*，Addison-Wesley，2010 年。讲解了方法链（Method Chaining）、表达式生成器（Expression Builder）以及相关的内部 DSL 技术。<https://martinfowler.com/books/dsl.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。关于意图揭示接口和无副作用函数的背景知识。
- Steve Freeman 和 Nat Pryce，“Evolving an Embedded Domain-Specific Language in Java”，收录于 *Companion to OOPSLA 2006*，ACM，2006 年。jMock 流式 API 的设计历程。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 2 条“Consider a builder when faced with many constructor parameters”展示了一个流式生成器。
- Java SE 文档，“Interface Stream”。<https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html>
- Microsoft Learn，“Language Integrated Query (LINQ)”。<https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Wikipedia，“Fluent interface”。<https://en.wikipedia.org/wiki/Fluent_interface>
