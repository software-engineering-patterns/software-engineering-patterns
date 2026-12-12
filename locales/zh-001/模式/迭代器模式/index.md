---
title: 迭代器模式
slug: 迭代器模式
category: object-oriented-design
kind: pattern
summary: 通过一个独立的游标对象顺序访问集合中的元素，而不暴露集合存储它们的方式。
aliases:
  - 游标
  - Cursor
tags:
  - gof
  - behavioral
  - collections
  - lazy-evaluation
related:
  - 组合模式
  - 访问者模式
  - 工厂方法模式
  - 备忘录模式
  - 惰性求值
  - 分页
  - 折叠
  - 以管道取代循环
---
# 迭代器模式

## 概要

迭代器模式把对集合的遍历与集合本身分离开来。集合交出一个迭代器对象，它记住自己所在的位置，每次返回一个元素，于是客户端代码可以用同一个 `for` 循环来遍历一棵树、一个哈希表、一个分页 API 或一个无限的流。在现代语言中，这个模式是内置的：在 TypeScript 中，它就是 `for...of`、展开语法和[生成器](https://en.wikipedia.org/wiki/Generator_(computer_programming))背后的迭代协议。

## 别名

游标（Cursor），这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书给出的别名。数据库程序员把同样的思想称为结果集上的[游标](https://en.wikipedia.org/wiki/Cursor_(databases))。C# 和 .NET 把它称为枚举器（enumerator）。

## 意图

提供一种方法顺序访问一个聚合对象中的各个元素，而又不需暴露该对象的内部表示。换句话说：集合决定它的数据如何布局，迭代器决定如何遍历它，而客户端只是不断地问“下一个？”，直到答案是“结束了”。

## 问题

设想一个仓库排班系统。班次存储在一个以日期为键的 `Map` 中，因为最常见的查询是“星期二谁上班？”。系统中还有其他几个部分也需要遍历班次：

- 工资核算按日期顺序遍历每一个班次，以合计工时。
- 排班界面列出某位员工未来两周的班次。
- 合规检查寻找连续工作超过六天的人。

第一个实现用一个 `getShiftsByDate()` 方法暴露了这个映射表，每个使用者都编写了自己的嵌套循环：对键排序，查找每一天，遍历当天的班次，进行过滤。三个月后，为了加快范围查询，团队把班次改存到一个有序数组中。每个使用者都坏了，因为每个使用者都知道存储的布局。

第二个问题随着订单历史导出功能一起到来。订单位于一个 REST API 之后，这个 API 每次返回 100 条，并附带一个 `nextCursor` 令牌。第一个导出函数在处理任何东西之前，先把每一页都加载进一个巨大的数组。对于一个大商户来说，这意味着内存中有数十万条订单，写出第一行之前要等上两分钟。当导出只需要“第一笔超过 1,000 美元的订单”时，它仍然会抓取全部数据。

两个问题的根源相同：消费元素的代码，与知道元素从哪里来、如何获取下一个元素的代码纠缠在一起。

## 背景与制约因素

- **表示应当保持私有。** 集合会为了性能而改变内部布局；使用者不应察觉。
- **一个集合，多种遍历。** 正序、逆序、按员工过滤、在某个日期范围内、深度优先或广度优先。
- **多个遍历可能同时进行。** 两个遍历同一集合的使用者绝不能共享一个位置。
- **元素可能代价高昂或者没有边界。** 页面通过网络传来，文件可能比内存还大，而有些序列永远不会结束。
- **统一的接口很有价值。** 遍历“一个班次序列”的代码，不应关心这些班次来自数组、树还是 API。
- **迭代与修改相互干扰。** 在遍历集合的同时修改它，可能会跳过或重复某些元素。

## 解决方案

把遍历状态（当前位置）和遍历逻辑（如何到达下一个元素）从集合中移出来，放进一个迭代器对象中。集合提供一个创建迭代器的方法。迭代器提供一个基本操作：给我下一个元素，或者告诉我已经没有了。由于每次调用都会创建一个新的迭代器，多个遍历可以同时进行而不会互相干扰。

参与者包括：

- **迭代器（Iterator）**：用于遍历的接口，在 TypeScript 中是带有 `next(): IteratorResult<T>` 的 `Iterator<T>`（以及它的异步兄弟 `AsyncIterator<T>`）。
- **具体迭代器（Concrete iterator）**：追踪一次遍历中的位置。大多数时候由一个生成器函数替你写好。
- **聚合（Aggregate）**：创建迭代器的接口，在 TypeScript 中是带有 `[Symbol.iterator]()` 的 `Iterable<T>`。
- **具体聚合（Concrete aggregate）**：集合，例如 `ShiftSchedule`，它返回了解其内部布局的迭代器。

GoF 一书区分了**外部迭代器**和**内部迭代器**：前者由客户端调用 `next()` 并控制循环；后者由客户端传入一个函数，由集合来运行循环（`forEach`、`map`、`reduce`）。JavaScript 的协议是外部迭代；数组方法是内部迭代。外部迭代器更灵活（你可以提前停止、交错遍历两个序列，或者在元素之间暂停），这就是为什么语言把它作为构建的基础。

生成器让编写具体迭代器变得廉价。生成器函数是一个[协程](https://en.wikipedia.org/wiki/Coroutine)，它在每个 `yield` 处暂停，并在下一次调用 `next()` 时恢复，所以迭代器的位置就是生成器被挂起的局部状态。通过生成器进行的迭代也是惰性的：在有人请求之前，不会计算任何元素，这正是让对大型或无限序列进行[惰性求值](../惰性求值/)变得可行的原因。

## 结构

```mermaid
classDiagram
    class Client
    class Iterable~T~ {
        <<interface>>
        +[Symbol.iterator]() Iterator~T~
    }
    class Iterator~T~ {
        <<interface>>
        +next() IteratorResult~T~
        +return?() IteratorResult~T~
    }
    class ShiftSchedule {
        -byDate: Map~string, Shift[]~
        +[Symbol.iterator]() Iterator~Shift~
        +forEmployee(id) Generator~Shift~
    }
    class ShiftGenerator {
        -suspended position
    }
    Client --> Iterable~T~ : asks for iterator
    Client --> Iterator~T~ : calls next()
    Iterable~T~ <|.. ShiftSchedule
    Iterator~T~ <|.. ShiftGenerator
    ShiftSchedule ..> ShiftGenerator : creates
```

客户端向 `ShiftSchedule` 请求一个迭代器，然后不断调用 `next()`，直到它报告 `done`。日程表的迭代器是一个了解“按日期组织的映射表”这种布局的生成器；客户端从来看不到那个映射表。`return()` 是一个可选的钩子，`for...of` 循环在提前退出时会调用它，让迭代器有机会释放资源。

## 示例

集合让自己的存储保持私有，并以迭代器的形式暴露多种遍历：

```typescript
type Role = "picker" | "packer" | "driver";

interface Shift {
  id: string;
  employeeId: string;
  date: string;  // YYYY-MM-DD
  start: string; // HH:MM
  end: string;
  role: Role;
}

class ShiftSchedule implements Iterable<Shift> {
  // Stored by date for fast daily lookups; consumers never see this layout.
  private readonly byDate = new Map<string, Shift[]>();

  add(shift: Shift): void {
    const day = this.byDate.get(shift.date) ?? [];
    day.push(shift);
    day.sort((a, b) => a.start.localeCompare(b.start));
    this.byDate.set(shift.date, day);
  }

  on(date: string): readonly Shift[] {
    return this.byDate.get(date) ?? [];
  }

  // Default traversal: every shift in date and start-time order.
  *[Symbol.iterator](): Generator<Shift> {
    for (const date of [...this.byDate.keys()].sort()) {
      yield* this.on(date);
    }
  }

  *between(from: string, to: string): Generator<Shift> {
    for (const shift of this) {
      if (shift.date > to) return; // sorted, so stop early
      if (shift.date >= from) yield shift;
    }
  }

  *forEmployee(employeeId: string): Generator<Shift> {
    for (const shift of this) if (shift.employeeId === employeeId) yield shift;
  }
}
```

使用者使用普通的语言结构。它们都不知道那个映射表：

```typescript
const schedule = new ShiftSchedule();
schedule.add({ id: "s1", employeeId: "e7", date: "2026-12-14", start: "06:00", end: "14:00", role: "picker" });
schedule.add({ id: "s2", employeeId: "e9", date: "2026-12-14", start: "14:00", end: "22:00", role: "packer" });
schedule.add({ id: "s3", employeeId: "e7", date: "2026-12-15", start: "06:00", end: "12:00", role: "driver" });

const hours = (s: Shift) => {
  const [sh = 0, sm = 0] = s.start.split(":").map(Number);
  const [eh = 0, em = 0] = s.end.split(":").map(Number);
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
};

let total = 0;
for (const shift of schedule) total += hours(shift);       // payroll: 22 hours

const mine = [...schedule.forEmployee("e7")].map((s) => s.date); // ["2026-12-14", "2026-12-15"]
const monday = Array.from(schedule.between("2026-12-14", "2026-12-14"), (s) => s.id); // ["s1", "s2"]
```

在底层，`for...of` 就是普通的外部迭代。手工写出来，就是 GoF 一书所描述的那个循环：

```typescript
const it = schedule[Symbol.iterator]();
for (let step = it.next(); !step.done; step = it.next()) {
  console.log(step.value.id);
}
```

现在来看订单导出。一个异步生成器隐藏了分页，并且只在使用者处理完当前页之后才抓取下一页：

```typescript
interface OrderSummary {
  id: string;
  placedAt: string;
  totalCents: number;
  status: "paid" | "shipped" | "refunded";
}

interface OrdersPage { orders: OrderSummary[]; nextCursor: string | null }

async function* allOrders(baseUrl: string, since: string, pageSize = 100): AsyncGenerator<OrderSummary> {
  let cursor: string | null = null;
  do {
    const url = new URL("/v1/orders", baseUrl);
    url.searchParams.set("since", since);
    url.searchParams.set("limit", String(pageSize));
    if (cursor) url.searchParams.set("cursor", cursor);

    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`orders request failed: ${response.status}`);
    const page = (await response.json()) as OrdersPage;

    yield* page.orders;
    cursor = page.nextCursor;
  } while (cursor);
}
```

使用者看起来与同步的完全一样，只是多了 `await`：

```typescript
const api = "https://api.shop.example";

// Streams every order through, one page in memory at a time.
let refundedCents = 0;
for await (const order of allOrders(api, "2026-11-01")) {
  if (order.status === "refunded") refundedCents += order.totalCents;
}

// Stops after the first match; later pages are never requested.
async function firstLargeOrder(since: string): Promise<OrderSummary | undefined> {
  for await (const order of allOrders(api, since)) {
    if (order.totalCents > 100_000) return order;
  }
  return undefined;
}
```

提前离开循环会调用生成器的 `return()`，于是生成器停在它当前的 `yield` 处，再也不会抓取下一页。如果它打开了一个文件或一个数据库游标，在生成器内部用 `try...finally` 包裹循环体就可以关闭它们。

一些小巧的通用辅助函数可以组合迭代器，而不必把它们物化成数组：

```typescript
function* take<T>(source: Iterable<T>, count: number): Generator<T> {
  if (count <= 0) return;
  for (const item of source) {
    yield item;
    if (--count === 0) return;
  }
}

const nextThreeShifts = [...take(schedule.between("2026-12-14", "2026-12-31"), 3)];
```

较新的 JavaScript 运行时在 `Iterator.prototype` 上提供了迭代器辅助方法（`map`、`filter`、`take`、`drop`），所以你往往可以直接链式调用这些操作，而不必自己编写。

## 何时使用

- 你希望客户端遍历一个集合时不依赖于它的存储方式，这样以后你就可以改变存储方式。
- 一个集合支持好几种有用的遍历（按日期、按员工、逆序、深度优先），而你希望每一种都是一个具名的、可复用的方法。
- 元素是惰性产生的：分页 API、逐行读取的文件、数据库结果集、生成的序列，或者无限的流。
- 使用者可能提前停止，而你不想为它们根本不会看的元素付出代价。
- 你希望自定义集合能与语言的循环、展开、解构和库函数协同工作。

## 何时不使用

- 数据本来就是一个数组，而使用者需要随机访问、长度或索引。返回一个 `readonly T[]`，省掉这些繁文缛节。
- 你需要对一个异构结构施加许多不同的操作，而不仅仅是遍历它。那是[访问者模式](../访问者模式/)，它可以在底层使用迭代器。
- 使用者需要重新访问元素，或者遍历两次。一个生成器只能被消费一次；应当给调用者一个新的可迭代对象，或者一个物化后的数组。
- 集合在遍历期间被其他代码修改。基于不断变化的数据的迭代器，要么快速失败，要么悄无声息地跳过和重复元素；应当先做快照，或者使用不可变的结构。
- 大家想要的只是一个聚合结果。[折叠](../折叠/)（`reduce`）或者数据库中的一条查询，比循环更清楚地表达了意图。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对客户端隐藏集合的表示 | 每次遍历多一个对象，带来少许运行时开销 |
| 对同一集合的多个遍历可以独立进行 | 单次遍历的迭代器会让试图遍历两次的调用者大吃一惊 |
| 惰性：只在被请求时才计算或获取元素 | 惰性把错误和副作用移到了消费的那一刻，可能离调用点很远 |
| 统一的协议可以与 `for...of`、展开语法和库代码协同工作 | 并发修改下的行为很容易被置之不理、未加定义 |
| 提前退出会停止工作，并通过 `return()` 释放资源 | 长长的生成器流水线比可以直接查看的数组更难调试 |

核心矛盾在于惰性与可见性之间。数组是急切求值的、可以查看的：你可以记录它、测量它，并遍历它两次。迭代器是惰性的、不透明的：它可以用恒定的内存流式处理数 GB 的数据，并在你完成的那一刻停止，但它在稍后、只做一次、而且在视线之外完成它的工作。当集合小而有限时返回数组，当大小、代价或提前退出很重要时返回迭代器。

## 实现要点

- **优先使用生成器，而不是手写的迭代器类。** 生成器会替你正确地处理状态、`done` 和 `return()`。只有当迭代器需要额外的方法（例如 `peek()`）时，才去写一个类。
- **每次都从 `[Symbol.iterator]()` 返回一个新的迭代器。** 一个两次返回同一个迭代器的可迭代对象，会悄无声息地破坏第二个循环。
- **在 `finally` 中清理。** 如果使用者提前退出，`yield` 之后的代码可能永远不会运行，但 `finally` 块会运行。在那里关闭文件、游标和连接。
- **决定如何对待并发修改。** 要么在文档中说明迭代期间的修改是未定义的，要么用一个版本计数器检测它并抛出异常（就像 Java 集合那样），要么遍历一份快照。对于在遍历中途绝不能改变的持久状态，迭代器可以把位置捕获为一个[备忘录模式](../备忘录模式/)对象。
- **把分页细节留在内部。** 对于 API，迭代器应当掌管游标、页面大小和重试。使用者只应看到元素。这是服务端[分页](../分页/)在客户端的天然搭档。
- **注意异步迭代器中的背压。** `for await` 循环一次拉取一个元素，这是天然的背压。在处理当前页的同时预取下一页可以提高速度，但要限制缓冲区的大小。
- **组合结构需要树迭代器。** 以深度优先的方式迭代一个[组合模式](../组合模式/)结构，就是一个在每个子节点上使用 `yield*` 的递归生成器。集合的[工厂方法模式](../工厂方法模式/)（这里是 `[Symbol.iterator]`）选择返回哪个具体迭代器。
- **循环可以变成流水线。** 当一个迭代器循环在做过滤和转换时，[以管道取代循环](../以管道取代循环/)往往能让意图更加清晰。

## 已知应用

- JavaScript 和 TypeScript 定义了可迭代协议和迭代器协议，供 `for...of`、展开语法、`Array.from`、`Map`、`Set` 和生成器使用，另外还有供 `for await...of` 使用的异步可迭代对象。
- Java 定义了 `Iterable` 和 `Iterator`，增强型 `for` 循环会使用它们；它的集合在迭代期间被修改时会抛出 `ConcurrentModificationException`。
- C# 定义了 `IEnumerable<T>` 和 `IEnumerator<T>`，而 `yield return` 会生成枚举器。
- Python 的迭代器协议（PEP 234）和生成器（PEP 255）支撑着这门语言中的每一个 `for` 循环。
- Rust 的 `Iterator` trait 提供了 `map` 和 `filter` 等惰性适配器，它们会被编译成紧凑的循环。
- Stripe 的 Node.js 库和 AWS SDK for JavaScript v3 把分页的列表接口暴露为异步可迭代对象，于是调用者无需处理页面令牌就能遍历结果。
- 由 Barbara Liskov 的团队在 20 世纪 70 年代设计的 CLU 编程语言，首次把迭代器作为一项语言特性引入。

## 相关模式

- [组合模式](../组合模式/)：迭代器是遍历组合结构的标准方式，常常是递归的。
- [访问者模式](../访问者模式/)：对结构中的每个元素施加一个操作；迭代器只负责提供元素。
- [工厂方法模式](../工厂方法模式/)：集合中用于创建其迭代器的方法，就是一个挑选正确具体迭代器的工厂方法。
- [备忘录模式](../备忘录模式/)：迭代器可以把自己的位置捕获为一个备忘录，使遍历可以暂停和恢复。
- [惰性求值](../惰性求值/)：生成器让迭代变成惰性的，只在需要时才计算元素。
- [分页](../分页/)：一个服务端模式，分页迭代器把它对客户端代码隐藏起来。
- [折叠](../折叠/)：内部迭代的对应物，把整个序列消费成一个值。
- [以管道取代循环](../以管道取代循环/)：把对迭代器的显式循环变成链式操作的重构手法。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。迭代器模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 9 章把迭代器与组合放在一起讲解。
- Barbara Liskov、Alan Snyder、Russell Atkinson 和 Craig Schaffert，“Abstraction Mechanisms in CLU”，*Communications of the ACM*，1977 年。把迭代器作为一种语言结构引入。
- Jeremy Gibbons 和 Bruno C. d. S. Oliveira，“The Essence of the Iterator Pattern”，*Journal of Functional Programming*，2009 年。从函数式的角度阐述了迭代真正需要什么。
- MDN Web Docs，“Iteration protocols”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols>
- Ka-Ping Yee 和 Guido van Rossum，“PEP 234: Iterators”，2001 年。<https://peps.python.org/pep-0234/>
- Refactoring.Guru，“Iterator”。<https://refactoring.guru/design-patterns/iterator>
- Wikipedia，“Iterator pattern”。<https://en.wikipedia.org/wiki/Iterator_pattern>
