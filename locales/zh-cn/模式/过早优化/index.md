---
title: 过早优化
slug: 过早优化
category: anti-patterns
kind: anti-pattern
summary: 在你知道它是否重要之前，就让代码变得更快、更紧凑或更巧妙，用清晰性去换取你从未测量过的性能提升。
aliases:
  - 过早优化
  - 不经测量的优化
  - Optimizing Without Measuring
tags:
  - performance
  - simplicity
  - maintainability
  - profiling
related:
  - 保持简单
  - 你不会需要它
  - n-1-查询问题
  - 记忆化
  - 旁路缓存
  - 镀金
  - 应用指标
  - 金锤子
---
# 过早优化

## 概要

过早优化是在你知道性能问题在哪里之前，就把设计精力和代码复杂性花在性能上。它表现为手工编写的缓存、位运算技巧、对象池、反规范化的数据，以及出现在从来就不慢的代码中的巧妙数据结构，而真正的瓶颈却原封不动地待在别处。这个说法来自 Donald Knuth 1974 年的论文，而完整的句子比这句口号更加平衡：“我们应当忘掉那些微小的效率，比如说在 97% 的时间里：过早优化是万恶之源。然而，我们不应当错过那关键的 3% 中的机会。”这个反模式在于缺失的测量，而不在于优化。

## 别名

不经测量的优化（optimizing without measuring）、微优化（micro-optimization）、“为了速度而速度”。你还会看到英式拼写 *premature optimisation*。Michael A. Jackson 的程序优化规则说得很直白：不要做它，以及（仅限专家）现在还不要做它。

## 症状

- **背后没有基准测试的巧妙代码。** 用位移代替除法，手工展开循环，或者手写解析，而没有任何性能剖析或测试表明朴素的版本太慢了。
- **没有命中率的缓存。** 一个没有人测量过的[记忆化](../记忆化/)层或进程内缓存，没有失效方案，也没有指标表明它有帮助。
- **在带有垃圾回收的语言中使用对象池和缓冲区复用**，而针对的是分配成本很低的对象，为了节省几微秒而增加了生命周期方面的缺陷。
- **“为了速度”而反规范化的数据**，在一个只有几千行数据的系统中，而它现在需要同步逻辑来保持一致。
- **从性能开始的设计讨论。** 关于一个新功能的第一个问题是“但它够快吗？”，而不是“它正确吗，有人需要它吗？”
- **像“这样更快”之类的注释。** 关于速度的断言，却没有附上任何数字。
- **经过优化的代码并不在其中的缓慢页面。** 结账需要三秒钟，而团队精心调优的那个函数只占了其中的两毫秒。

## 成因

- **关于性能的直觉是不可靠的。** Rob Pike 的编程规则一开头就指出，你无法判断一个程序会把时间花在哪里，因为瓶颈会出现在出人意料的地方。没有性能剖析器，人们优化的是看起来昂贵的东西，而不是实际上昂贵的东西。
- **优化既有趣又引人注目。** 削减几微秒是一个令人满足的、有着清晰分数的谜题，比厘清一个领域模型更能带来即时的回报。
- **来自其他场景的习惯。** 那些在嵌入式 C、游戏引擎或高频交易中很重要的技术，被带到了一个数据库往返主导一切的 Web 服务之中。
- **对未来规模的恐惧。** “如果我们有一百万用户怎么办？”导致了为一种可能永远不会到来的负载而增加的复杂性，这是[你不会需要它](../你不会需要它/)在性能方面的形式。
- **没有测量工具。** 如果你无法方便地对生产环境进行性能剖析或追踪，那么每一个性能决定都只是一种猜测。
- **反向误读了 Knuth。** 有些团队把“过早优化是万恶之源”当作完全忽视性能的许可，这造成了相反的问题。

## 后果

- **毫无益处的更难的代码。** 巧妙的代码更难阅读、评审和修改。每当有人触及它时都要付出代价；而速度上的收益可能为零。
- **新的缺陷。** 缓存提供过时的数据，对象池会泄漏或复用仍然被引用着的对象，而手工的技巧在边界情况（负数、Unicode、溢出）上会出错。
- **真正的瓶颈存活了下来。** 花在一个只运行几微秒的函数上的精力，就是没有花在那个要运行几秒钟的查询上的精力。
- **被锁定的设计。** 诸如反规范化的表或定制的二进制格式之类的结构性优化，在需求发生变化时撤销起来代价高昂。
- **误导性的信心。** 团队相信系统“已经优化过了”，于是不再去寻找。
- **相反的失败也是真实存在的。** 在那些之后修改起来代价高昂的决定中忽视性能，例如数据访问模式、API 粒度以及大规模输入上的算法复杂度，并不是避免了过早优化；而是一个设计错误。

## 示例

一个订单历史页面很慢。一位开发者确信格式化是热点，于是用一个手工编写的缓存和整数技巧重写了格式化器。

```typescript
interface OrderRow { id: string; customerId: string; placedAt: Date; totalCents: number }
interface LineRow { orderId: string; sku: string; quantity: number }
interface Db {
  ordersFor(customerId: string): Promise<OrderRow[]>;
  linesFor(orderId: string): Promise<LineRow[]>;
}

// "Optimized" money formatting: a cache plus integer arithmetic.
const formatCache = new Map<number, string>();
function formatCents(cents: number): string {
  const hit = formatCache.get(cents);
  if (hit !== undefined) return hit;
  const dollars = (cents / 100) | 0; // truncates toward zero; wraps for very large values
  const rem = cents - dollars * 100;
  const out = "$" + dollars + "." + (rem < 10 ? "0" + rem : rem);
  formatCache.set(cents, out); // grows forever
  return out;
}

export async function orderHistory(db: Db, customerId: string) {
  const orders = await db.ordersFor(customerId);
  const result = [];
  for (const o of orders) {
    const lines = await db.linesFor(o.id); // one query per order
    result.push({ id: o.id, total: formatCents(o.totalCents), itemCount: lines.reduce((n, l) => n + l.quantity, 0) });
  }
  return result;
}
```

现在这个格式化器有三个缺陷：没有千位分隔符，对于诸如 `-5` 分之类的退款输出错误（它会打印 `$0.0-5`），以及一个在长期运行的服务器中会无限增长的缓存。而且页面并没有变快，因为格式化 200 个数字只需要几微秒，而循环却发出了 201 次顺序的数据库查询，这就是[N+1 查询问题](../n-1-查询问题/)。花十分钟看一眼调用链追踪就能发现这一点。

## 重构后的方案

先编写清晰的版本，测量时间花在了哪里，然后只优化测量结果所指向的那一部分。然后把测量保留下来，作为一个基准测试或一个生产指标，使这次优化始终有据可依。

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCents = (cents: number): string => usd.format(cents / 100);

interface BatchDb extends Db {
  lineCountsFor(orderIds: string[]): Promise<Map<string, number>>; // one GROUP BY query
}

async function timed<T>(label: string, work: () => Promise<T>, record: (label: string, ms: number) => void): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    record(label, performance.now() - start);
  }
}

export async function orderHistory(db: BatchDb, customerId: string, record: (label: string, ms: number) => void) {
  const orders = await timed("orders.query", () => db.ordersFor(customerId), record);
  const counts = await timed("lines.query", () => db.lineCountsFor(orders.map((o) => o.id)), record);
  return orders.map((o) => ({
    id: o.id,
    total: formatCents(o.totalCents),
    itemCount: counts.get(o.id) ?? 0,
  }));
}

// Usage: in production, record feeds a histogram; here it logs.
const fakeDb: BatchDb = {
  ordersFor: async () => [{ id: "A-1", customerId: "c-1", placedAt: new Date(), totalCents: -5 }],
  linesFor: async () => [],
  lineCountsFor: async (ids) => new Map(ids.map((id) => [id, 3])),
};
orderHistory(fakeDb, "c-1", (label, ms) => console.log(`${label} ${ms.toFixed(1)}ms`)).then((rows) => console.log(rows));
```

格式化器现在只有一行，对负数、分隔符和区域设置都是正确的，而且仍然快得根本不会对这个页面产生影响。真正的修复是批量查询：两次往返，而不是 201 次。计时钩子保留在原处，所以如果页面再次变慢，数据会说明原因在哪里。

一种行之有效的性能工作方法：

1. **设定一个目标。** “订单历史页面在第 95 百分位上的响应时间低于 300 毫秒”是你可以测试的东西。“快”则不是。
2. **在修改任何东西之前进行测量。** 在真实的数据上使用一个[性能剖析器](https://en.wikipedia.org/wiki/Profiling_(computer_programming))、分布式追踪或[应用指标](../应用指标/)。
3. **首先修复最大的成本。** [阿姆达尔定律](https://en.wikipedia.org/wiki/Amdahl%27s_law)说，加速一个只占用 1% 时间的部分，节省的时间永远不可能超过 1%。
4. **优先选择结构性的修复而不是技巧。** 更少的往返、更好的索引、正确的算法，或者用[旁路缓存](../旁路缓存/)在正确的层次进行缓存，通常都胜过微优化。
5. **再次测量**，并保留一个基准测试或警报，使性能退化能够被捕捉到。
6. **让其余的部分保持清晰。** 不在热点路径上的代码应当为读者而优化。

## 何时使用

尽早进行优化有时候是正确的，因为那“关键的 3%”是事先就知道的：

- **已知的大规模输入上的算法复杂度。** 对于一个你知道将会有数百万条记录的数据集，选择一种 O(n log n) 的方法而不是 O(n²)，这是设计，而不是过早优化。
- **逆转起来代价高昂的决定。** 数据访问模式、API 粒度、存储布局和网络拓扑之后很难修改；对性能进行一点早期的思考是一份便宜的保险。
- **性能就是产品。** 游戏引擎、交易系统、数据库、编译器和实时控制系统从第一天起就有性能要求，而那里的团队会不断地进行性能剖析。
- **硬性的资源限制。** 嵌入式设备、移动设备的电池预算或者无服务器的成本上限，让效率成为一项功能性需求。
- **来自以往系统的已知热点路径。** 如果你以前测量过同样的工作负载，你就不是在猜测。

## 何时不使用

- **当你没有测量时。** 没有性能剖析，没有调用链追踪，没有基准测试：就不要优化。
- **当代码不在热点路径上时。** 配置加载、管理界面和一次性脚本很少值得写出巧妙的代码。
- **当优化会损害正确性或清晰性**，而收益很小或者未知时。
- **当需求仍在变化时。** 经过优化的结构会让修改在最有可能发生修改的时刻变得代价高昂。
- **当存在一个更简单的结构性修复时。** 在调优循环之前，先批量执行查询、添加索引或者缓存响应。

## 相关模式

- [保持简单](../保持简单/)：这个反模式所违反的默认做法；简单的代码在你知道问题在哪里之后更容易优化。
- [你不会需要它](../你不会需要它/)：为你所没有的负载而构建，是构建你所不需要的东西的一种特殊情况。
- [N+1 查询问题](../n-1-查询问题/)：一个过早的微优化所忽视的常见的真实瓶颈。
- [记忆化](../记忆化/)和[旁路缓存](../旁路缓存/)：当测量结果证明其合理、并且失效机制已被理解时，它们是正当的优化。
- [镀金](../镀金/)：添加没有被要求的功能；过早优化是添加没有被要求的速度。两者都把精力花在了没有人要求的价值上。
- [应用指标](../应用指标/)：把一个猜测变成一个决定的测量。
- [金锤子](../金锤子/)：不管问题是否需要，都伸手去用一种心爱的性能技术。

## 参考文献与延伸阅读

- Donald E. Knuth，“Structured Programming with go to Statements”，载于 *ACM Computing Surveys*，6(4)，1974 年。“过早优化”这句引文的出处，出现在一段关于效率何时重要的讨论之中。<https://doi.org/10.1145/356635.356640>
- Rob Pike，“Notes on Programming in C”，1989 年。其中包括他关于在调优之前先进行测量的规则。
- Michael A. Jackson，*Principles of Program Design*，Academic Press，1975 年。“优化规则”的出处。
- Jon Bentley，*Programming Pearls*，第 2 版，Addison-Wesley，1999 年。由测量和更好的算法驱动的实用性能工作。
- Brendan Gregg，*Systems Performance: Enterprise and the Cloud*，第 2 版，Addison-Wesley，2020 年。找出真正瓶颈的方法论。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讨论了重构与性能，以及为什么结构良好的代码更容易调优。<https://refactoring.com/>
- Wikipedia，“Program optimization”。<https://en.wikipedia.org/wiki/Program_optimization>
- Wikipedia，“Amdahl's law”。<https://en.wikipedia.org/wiki/Amdahl%27s_law>
