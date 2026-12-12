---
title: 惰性求值
slug: 惰性求值
category: functional
kind: pattern
summary: 把一个值的计算推迟到某个东西真正需要它的时候，并且最多只计算一次，使你可以描述大型或无限的数据，而只为你使用的那一部分付出代价。
aliases:
  - 按需调用
  - 延迟求值
  - 非严格求值
  - Call-by-need
  - Deferred evaluation
  - Non-strict evaluation
tags:
  - performance
  - streams
  - generators
  - functional-programming
related:
  - 记忆化
  - 迭代器模式
  - 延迟初始化
  - 延迟加载
  - 函数组合
  - 管道与过滤器
  - 以管道取代循环
  - 虚拟化列表
---
# 惰性求值

## 概要

[惰性求值](https://en.wikipedia.org/wiki/Lazy_evaluation)把一个表达式的求值推迟到它的值被需要的时候，然后缓存结果，使它最多只被求值一次。它让你可以编写一个产生大型的、昂贵的甚至无限的数据的生产者，把它与只取用它们所需要的东西的消费者组合起来，并让程序只完成消费者所拉取的工作。Haskell 默认是惰性的；在像 TypeScript 这样的严格语言中，你可以用 thunk、迭代器和生成器获得同样的好处。

## 别名

按需调用（call-by-need）、延迟求值（deferred evaluation）、非严格求值（non-strict evaluation，严格来说，非严格性是语义，而惰性是它的一种实现）。

## 意图

把一个计算*可能*产生哪些值与需要其中*多少*个值分离开来，使生成和选择可以被独立地编写和重用，而永远不需要的工作永远不会被完成。

## 问题

应收账款部门想要一份“催收清单”：良好信誉客户的前 20 张逾期发票，按照计费 API 返回它们的顺序排列。计费 API 是分页的，每页 200 张发票，而一个大型租户有 400 页。

显而易见的代码是急切的。把所有的页面获取到一个数组中，过滤出逾期的，过滤出信誉良好的（这需要为每一张发票进行一次客户查找），然后截取前 20 个。对于一个大型租户，这意味着 400 个 HTTP 请求、内存中的 80,000 张发票以及数千次客户查找，只是为了产生一个在第二页之后就已经完整的列表。

于是团队把它重写为一个循环：获取一页，检查每一张发票，查找客户，推入结果，到 20 个时跳出，获取下一页。它现在很快，但每一个关注点都纠缠在一起。分页、过滤、客户检查以及数量限制都存在于一个 60 行的函数之中。当另一份报表需要“来自欧洲客户的、金额超过 10,000 美元的前 50 张发票”时，没有任何东西可以重用，于是有人复制了这个循环并编辑它。

John Hughes 在“Why Functional Programming Matters”中恰好描述了这种矛盾：急切求值迫使你为了效率而融合生产者和消费者，而这破坏了模块化。惰性让你可以让它们保持分离*并且*高效。

## 背景与制约因素

- **模块化需要小的、可组合的阶段。** “所有发票”、“只要逾期的”、“只要好客户的”和“前 20 个”是各自独立的想法。
- **效率需要提前终止。** 一旦消费者有了足够的东西，就停止获取。
- **有些数据是无界的。** 事件流、带有不断增长的延迟的重试以及 ID 序列都没有天然的终点。
- **有些值很昂贵，并且常常不被使用。** 一份详细的审计差异、一个大型的报表章节，或者一个只有一条代码路径需要的配置对象。
- **效果的时间和顺序很重要。** 在一门有副作用的语言中，推迟求值也会推迟效果发生的时间，这可能会让你感到意外。
- **内存可能向任何一个方向变化。** 惰性避免了构建大型的中间集合，但未被求值的 thunk 也可能堆积起来并造成泄漏。

## 解决方案

把一个尚未计算的值表示为一个 *[thunk](https://en.wikipedia.org/wiki/Thunk)*：一个零参数的函数加上一个用于存放结果的槽位。第一次强制求值这个 thunk 时会运行函数并存储结果；再次强制求值它会返回被存储的结果。这就是按需调用，它是对单个值的[记忆化](../记忆化/)。

把一个惰性序列表示为某种你一次从中拉取一个元素的东西。在 TypeScript 中，天然的工具是[生成器](https://en.wikipedia.org/wiki/Generator_(computer_programming))和迭代器协议：一个生成器函数只运行到它的下一个 `yield`，然后挂起，直到消费者请求更多。异步生成器对需要 `await` 的来源做同样的事情，例如分页的 API。

用小的惰性阶段（`map`、`filter`、`take`）构建管道，每一个阶段都从它之前的那个阶段拉取。末尾的消费者驱动着整个链条；当它停止拉取时，每一个阶段都会停止。

参与者有：

- **Thunk**：一个被推迟的、被记忆化的值。
- **生产者**：一个可以产出任意长、可能是无限的序列的生成器。
- **惰性转换器**：接受一个可迭代对象、并在不急切地消费它的情况下返回一个可迭代对象的阶段。
- **消费者**：拉取值（`for...of`、`for await...of`、展开）并决定何时停止的代码。

## 结构

```mermaid
sequenceDiagram
    participant C as Consumer (take 20)
    participant F as filter(goodStanding)
    participant O as filter(overdue)
    participant P as invoicePages
    participant API as Billing API
    C->>F: next()
    F->>O: next()
    O->>P: next()
    P->>API: GET page 1 (only when buffer is empty)
    API-->>P: 200 invoices
    P-->>O: invoice
    O-->>F: overdue invoice
    F-->>C: invoice for good customer
    Note over C,P: repeats until the consumer has 20, then return() closes every stage
```

需求从右向左流动：消费者发出请求，每一个阶段都向它之前的阶段发出请求，而只有生产者才会触及 API。数据一次一个元素地流回来。当消费者停止时，`return()` 会沿着链条向上传播，使生产者可以释放资源。

## 示例

一个用于单个被推迟的值的、记忆化的 thunk：

```typescript
class Lazy<T> {
  private state: { forced: false; thunk: () => T } | { forced: true; value: T };

  constructor(thunk: () => T) {
    this.state = { forced: false, thunk };
  }

  get value(): T {
    if (!this.state.forced) {
      this.state = { forced: true, value: this.state.thunk() };
    }
    return this.state.value;
  }

  map<U>(f: (t: T) => U): Lazy<U> {
    return new Lazy(() => f(this.value));
  }
}
```

用于异步序列的可重用的惰性阶段：

```typescript
async function* filterAsync<T>(source: AsyncIterable<T>, keep: (t: T) => boolean | Promise<boolean>): AsyncGenerator<T> {
  for await (const item of source) {
    if (await keep(item)) yield item;
  }
}

async function* takeAsync<T>(source: AsyncIterable<T>, count: number): AsyncGenerator<T> {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    if (++taken >= count) return; // leaving the loop calls source.return()
  }
}

async function toArray<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}
```

生产者只了解分页。当且仅当消费者用完了上一页时，它才会获取下一页：

```typescript
interface Invoice { id: string; customerId: string; amountCents: number; dueDate: string; paid: boolean }
interface Page { items: Invoice[]; nextCursor: string | null }

interface BillingApi {
  listInvoices(cursor: string | null): Promise<Page>;
  customerStanding(customerId: string): Promise<"good" | "collections" | "closed">;
}

async function* allInvoices(api: BillingApi): AsyncGenerator<Invoice> {
  let cursor: string | null = null;
  let pages = 0;
  try {
    do {
      const page: Page = await api.listInvoices(cursor);
      pages++;
      yield* page.items;
      cursor = page.nextCursor;
    } while (cursor !== null);
  } finally {
    console.info(`invoice scan stopped after ${pages} page(s)`);
  }
}
```

组合读起来就像需求一样，而每一个阶段都是可重用的：

```typescript
const isOverdue = (today: string) => (inv: Invoice) => !inv.paid && inv.dueDate < today;

function chaseList(api: BillingApi, today: string, limit = 20): Promise<Invoice[]> {
  const standing = new Map<string, Lazy<Promise<boolean>>>();
  const inGoodStanding = (inv: Invoice): Promise<boolean> => {
    let lazy = standing.get(inv.customerId);
    if (!lazy) {
      lazy = new Lazy(() => api.customerStanding(inv.customerId).then((s) => s === "good"));
      standing.set(inv.customerId, lazy);
    }
    return lazy.value; // looked up once per customer, and only for overdue invoices
  };

  return toArray(takeAsync(filterAsync(filterAsync(allInvoices(api), isOverdue(today)), inGoodStanding), limit));
}

// A different report reuses the same producer with different stages.
async function firstLargeOverdue(api: BillingApi, today: string): Promise<Invoice | undefined> {
  for await (const inv of filterAsync(allInvoices(api), (i) => isOverdue(today)(i) && i.amountCents > 1_000_000)) {
    return inv;
  }
  return undefined;
}
```

对于那个大型租户，`chaseList` 通常会记录“在 2 页之后停止”。`allInvoices` 中没有任何东西知道数量限制，而 `takeAsync` 中也没有任何东西知道分页：正是生成器的惰性让它们可以相互协作。

## 何时使用

- 一个消费者只需要一个可能很大的结果的一个前缀：前 N 个匹配项、“是否有任何一项满足 X”、搜索直到找到为止。
- 来源是分页的、流式的或无限的（基于游标的 API、消息流、ID 或日期序列、重试调度）。
- 你想要用小的、可重用的转换组成一条管道，而不物化中间数组。
- 一个值很昂贵，并且只在某些代码路径上才需要，例如只有在某个日志级别被启用时才包含的一份详细差异。
- 你正在编写 Haskell，或者在其他语言中使用惰性结构（Scala 的 `LazyList`、Java 的流、C# 的 LINQ、Python 的生成器），并希望以惯用的方式使用它们。

## 何时不使用

- 你无论如何都需要每一个元素，而集合可以轻松地放进内存。急切的数组调试起来更简单，而且常常更快。
- 求值有着时间很重要的副作用（写入、扣款、通知）。推迟它们会让效果的顺序取决于谁在何时拉取。
- 惰性序列会被消费不止一次。生成器是一次性的；第二遍会悄无声息地什么也看不到，而重新创建来源会重复工作。
- 错误必须在一个已知的位置浮现。使用惰性时，第 37 页中的一次失败会出现在消费者拉取到那么远时碰巧所在的任何地方。
- 长期存在的惰性结构会保留一长串未被求值的 thunk，或者对大型输入的引用（一次[空间泄漏](https://en.wikipedia.org/wiki/Space_leak)）。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产者和消费者保持分离并且可重用，而只有需要的工作才会被完成。 | 更难预测代码何时（以及是否）运行。 |
| 可以处理无界的和非常大的来源。 | 由累积的 thunk 或被保留的引用造成的空间泄漏。 |
| 避免了管道中的中间集合。 | 调试更难：栈跟踪显示的是消费者，而不是生产者的逻辑。 |
| 昂贵的值在不被使用时不花费任何代价。 | 一次性的迭代器会让迭代两次的人感到意外。 |
| 提前终止会通过 `return()` 关闭资源。 | 生成器每个元素的开销可能会超过一个紧凑的急切循环。 |

核心矛盾在于一方面的模块化和效率与另一方面的可预测性之间。Hughes 论证说，惰性是让函数式程序变得模块化的两种“粘合剂”之一（另一种是高阶函数）。代价是求值的顺序不再是你阅读代码的顺序。在一门纯粹的语言中，这大多是无害的；在 TypeScript 中，把副作用保持在惰性管道的边缘，并让消费者成为唯一决定拉取多少的地方。

## 实现要点

- **默认严格，有意惰性。** 在 TypeScript 中，惰性是需要主动选择的。为序列使用生成器，为单个值使用一个 `Lazy` thunk。不要用每次都重新计算的 getter 来伪造它；那是按名调用（call-by-name），而不是按需调用。
- **在 `finally` 中进行清理。** 当一个消费者跳出 `for...of` 或 `for await...of` 时，运行时会在迭代器上调用 `return()`，这会运行生产者的 `finally` 块。在那里关闭游标、连接和文件句柄。
- **不要忘记背压。** 一个基于拉取的异步生成器天然具有背压：它只在被请求时才进行获取。把它转换为一个事件发射器或进行预取会失去这一点，除非你添加一个有界的缓冲区。
- **进行记忆化，但要有意为之。** Thunk 会永远记住它们的值。按请求进行缓存（就像 `chaseList` 用它的 `standing` 映射所做的那样），而不是全局地缓存，除非数据真的永远不会改变。
- **迭代器辅助方法。** 较新的 JavaScript 运行时为同步迭代器提供了 `Iterator.prototype.map`、`filter`、`take` 和 `drop`，这在许多情况下让手工编写的阶段变得不再必要。在依赖它们之前检查你的目标运行时。
- **测试。** 使用一个对拉取了多少项或多少页进行计数的伪造生产者，并断言消费者提前停止了。

## 已知应用

- Haskell 默认进行惰性求值，而它的标准列表函数都是围绕着这一点设计的。
- Python 的生成器和 `itertools`、带有 `IEnumerable` 的 C# LINQ、Java 的流、Scala 的 `LazyList` 以及 Kotlin 的序列，都提供了惰性的、基于拉取的管道。
- JavaScript 的生成器和异步生成器在语言中实现了惰性序列，而 Node.js 的可读流可以用 `for await...of` 被惰性地消费。
- 数据库游标和 ORM 查询构建器会推迟执行，直到结果被迭代。
- Nix 表达式语言是惰性的，所以从一个大型的包集合中求值一个包，只会求值那个包所依赖的定义。

## 相关模式

- [记忆化](../记忆化/)：按需调用记忆化的是一个被推迟的值；记忆化在许多输入之间缓存一个函数。
- [迭代器模式](../迭代器模式/)：惰性序列所建立在其上的面向对象协议。
- [延迟初始化](../延迟初始化/)：把一个对象的创建推迟到第一次使用时；它是应用于一个字段或单例的惰性求值。
- [延迟加载](../延迟加载/)：把从数据库加载相关数据推迟到被访问时，这是同一个思想的一种企业应用形式。
- [管道与过滤器](../管道与过滤器/)：架构上的亲戚；惰性阶段是带有基于拉取的流动的进程内过滤器。
- [以管道取代循环](../以管道取代循环/)：把一个手工融合的循环转变为可组合的阶段的重构，而惰性让它们保持高效。
- [函数组合](../函数组合/)：惰性管道是序列转换器的组合。
- [虚拟化列表](../虚拟化列表/)：只渲染一个长列表中可见的行，这是应用于 UI 的惰性。

## 参考文献与延伸阅读

- John Hughes，“Why Functional Programming Matters”，*The Computer Journal* 32(2)，1989 年。<https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html>
- Peter Henderson 和 James H. Morris Jr.，“A Lazy Evaluator”，*Proceedings of the 3rd ACM Symposium on Principles of Programming Languages*（POPL），1976 年。
- Daniel P. Friedman 和 David S. Wise，“CONS Should Not Evaluate Its Arguments”，载于 *Automata, Languages and Programming*（ICALP），Edinburgh University Press，1976 年。
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 3.5 节“Streams”。
- Chris Okasaki，*Purely Functional Data Structures*，Cambridge University Press，1998 年。把惰性求值作为一种实现摊还效率的工具。
- John Launchbury，“A Natural Semantics for Lazy Evaluation”，*Proceedings of the 20th ACM Symposium on Principles of Programming Languages*（POPL），1993 年。
- MDN Web Docs，“function*”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*>
- Wikipedia，“Lazy evaluation”。<https://en.wikipedia.org/wiki/Lazy_evaluation>
