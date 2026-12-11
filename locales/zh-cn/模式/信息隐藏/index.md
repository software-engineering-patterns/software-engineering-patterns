---
title: 信息隐藏
slug: 信息隐藏
category: principles
kind: principle
summary: 把每一个可能变化的设计决策隐藏在一个模块之内，位于一个尽可能少地透露信息的接口之后，使这个决策可以改变而不波及整个系统。
aliases:
  - 封装
  - Parnas 原则
  - Encapsulation
  - Parnas's principle
tags:
  - modularity
  - encapsulation
  - interfaces
  - coupling
related:
  - 关注点分离
  - 迪米特法则
  - 模块模式
  - 抽象泄漏
  - 受保护变化
  - 私有类数据模式
  - 封装集合
  - 封装变量
---
# 信息隐藏

## 概要

信息隐藏是这样一种做法：把每一个困难的或可能变化的设计决策放在一个模块之内，只暴露一个不会透露这个决策的接口。调用者依赖的是一个模块做什么，而不是它怎么做，所以“怎么做”可以改变而不会破坏它们。David Parnas 在 1970 年代初提出了这个思想，它至今仍是决定模块边界应当划在哪里的最有用的单一标准。

## 表述

用通俗的话来说，沿用 Parnas 的思路：

> 对系统进行分解，使每一个模块都向系统的其余部分隐藏一个设计决策，并选择那些最可能会变化的决策。模块的接口应当尽可能少地透露其内部运作的方式。

被隐藏的“信息”并不是安全意义上的秘密数据。它是知识：一种数据格式、一个算法、一种存储布局、对某家供应商的选择、一个关于顺序的假设、一个硬件细节。如果两个模块都知道同一个这样的事实，那么这个事实的改变就必须在两处进行。信息隐藏意味着组织代码，使只有一个模块知道。

## 起源

David L. Parnas 在他 1972 年发表于 *Communications of the ACM* 的论文“On the Criteria To Be Used in Decomposing Systems into Modules”中阐述了这条原则。他比较了对一个生成 KWIC（上下文关键词）索引的小程序进行模块化的两种方式。传统的分解方式遵循处理的步骤：输入、循环移位、按字母排序、输出。每一个模块都很简单，但每一个模块都知道共享的数据格式，所以改变行在内存中的存储方式几乎会影响所有模块。另一种分解方式让每一个模块负责一个设计决策（行如何存储、移位如何表示、排序如何进行），并把这个决策隐藏在一个由函数构成的接口之后。于是，同样的那些改动都保持在单个模块之内。

Parnas 的结论是，一张描述处理步骤的流程图是模块边界的糟糕向导。相反，你应当从一份困难的或可变的设计决策清单开始，并把每一个模块设计成隐藏其中的一个决策。

这篇论文改变了这一领域的思维方式，尽管不是一夜之间。Fred Brooks 在 1975 年初版的 *The Mythical Man-Month* 中曾主张，一个项目中的每一位程序员都应当看到它的全部材料。在 1995 年的纪念版中，他改变了自己的立场，写道：“Parnas 是对的，而我错了。”Parnas、Paul Clements 和 David Weiss 后来在他们 1985 年的论文“The Modular Structure of Complex Systems”中展示了这种方法在大规模系统上的应用，描述了一份针对美国海军 A-7E 飞机飞行软件的模块指南。

[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)是抽象数据类型、从 Modula-2 和 Ada 往后各种语言的模块系统，以及面向对象[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))的基础。这些术语常常被交替使用；一个有用的区分是，信息隐藏是设计原则，而封装（把数据与作用于它的操作捆绑在一起，并限制访问）是实现它的一种语言机制。

## 解释

每一条模块边界都是一次关于变化的押注。一个接口实际上是在说：“这部分是稳定的；它背后的一切都可能变化。”信息隐藏要求你有意识地下这个注，找出哪些决策是不确定的，并把每一个都放在一条边界之后。

适合隐藏的候选包括：

- **数据表示。** 库存是一个单一的数字、一个批次列表，还是数据库中的数据行。
- **算法和策略。** 价格如何舍入，由哪个仓库履约一个订单，重试如何退避。
- **外部依赖。** 哪一家支付服务商，哪一个消息代理，哪一种文件格式。
- **平台细节。** 操作系统调用、硬件怪癖、网络协议。
- **关于顺序和时序的假设。** 初始化必须在使用之前进行，或者写入是批量进行的。

只有当接口本身不泄漏决策时，隐藏才会起作用。一个名为 `getStockMap(): Map<string, number>` 的方法什么也没隐藏；它只是在表示的前面加了一个 getter，然后把它公之于众。John Ousterhout 的 *A Philosophy of Software Design* 把另一种做法称为“深模块”（deep module）：在大量功能之上的一个简单接口，接口比它所隐藏的实现要小得多。他把相反的失败称为“信息泄漏”（information leakage）：同样的知识出现在好几个模块中，使它们必须一起变化。

任何接口所能隐藏的东西都是有限度的。Hyrum Wright 的观察，即所谓的海勒姆定律（Hyrum's Law），说的是：“当一个 API 有足够多的用户时，你在契约中承诺了什么已经无关紧要：你的系统所有可观察到的行为，都会被某个人所依赖。”迭代顺序、时间、错误消息的文本：调用者会发现并依赖它们。信息隐藏减少了这种暴露；却无法消除它。这就是为什么接口应当尽可能少地透露信息，以及为什么测试和文档应当说明哪些行为是被承诺的。

## 示例

一个仓储系统追踪可用的库存。第一个版本直接暴露了它的数据：

```typescript
// Leaky: the representation is the interface.
export class Inventory {
  public readonly onHand = new Map<string, number>(); // sku -> units
}

// Callers everywhere know that stock is "a number per SKU".
function reserveForOrder(inventory: Inventory, sku: string, qty: number): boolean {
  const available = inventory.onHand.get(sku) ?? 0;
  if (available < qty) return false;
  inventory.onHand.set(sku, available - qty);
  return true;
}

function lowStockReport(inventory: Inventory): string[] {
  return [...inventory.onHand].filter(([, units]) => units < 5).map(([sku]) => sku);
}
```

然后，业务方提出了两项改动：如果一个订单在 30 分钟内没有付款，预留必须过期；库存必须按仓库进行追踪。由于表示是公开的，这两项改动都会触及每一个调用者，包括报表、结账，以及任何曾经在这个映射表中设置过值的脚本。更糟的是，没有任何东西能阻止调用者写入一个负数。

下面是一个隐藏了表示和预留策略的版本：

```typescript
export interface Reservation {
  readonly id: string;
  readonly sku: string;
  readonly qty: number;
}

export class Inventory {
  // Private (runtime-enforced) state: callers cannot see or depend on it.
  #lots = new Map<string, Map<string, number>>(); // sku -> warehouse -> units
  #holds = new Map<string, Reservation & { expiresAt: number }>();
  #nextId = 1;

  constructor(
    private readonly holdMs = 30 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  receive(sku: string, warehouse: string, qty: number): void {
    if (!Number.isInteger(qty) || qty <= 0) throw new RangeError("qty must be a positive integer");
    const byWarehouse = this.#lots.get(sku) ?? new Map<string, number>();
    byWarehouse.set(warehouse, (byWarehouse.get(warehouse) ?? 0) + qty);
    this.#lots.set(sku, byWarehouse);
  }

  available(sku: string): number {
    this.#expireHolds();
    const total = [...(this.#lots.get(sku)?.values() ?? [])].reduce((a, b) => a + b, 0);
    const held = [...this.#holds.values()].filter((h) => h.sku === sku).reduce((a, h) => a + h.qty, 0);
    return total - held;
  }

  reserve(sku: string, qty: number): Reservation | undefined {
    if (this.available(sku) < qty) return undefined;
    const reservation = { id: `res_${this.#nextId++}`, sku, qty };
    this.#holds.set(reservation.id, { ...reservation, expiresAt: this.now() + this.holdMs });
    return reservation;
  }

  release(reservationId: string): void {
    this.#holds.delete(reservationId);
  }

  lowStock(threshold: number): readonly string[] {
    return [...this.#lots.keys()].filter((sku) => this.available(sku) < threshold);
  }

  #expireHolds(): void {
    const now = this.now();
    for (const [id, hold] of this.#holds) if (hold.expiresAt <= now) this.#holds.delete(id);
  }
}

// Usage
const inventory = new Inventory();
inventory.receive("KETTLE-01", "reno", 3);
inventory.receive("KETTLE-01", "columbus", 4);

const hold = inventory.reserve("KETTLE-01", 5);
console.log(hold?.id, inventory.available("KETTLE-01")); // res_1 2
console.log(inventory.lowStock(5));                       // [ 'KETTLE-01' ]
```

调用者现在知道四个事实：你可以收货入库、询问可用数量、预留，以及释放。它们不知道仓库、过期，或者预留是如何存储的。如果下一次改动把库存移进一个数据库，或者把预留分配给特定的仓库，接口都会保持不变。

有两个 TypeScript 细节很重要。`#` 字段是 JavaScript 的私有元素，在运行时得到强制执行，而 `private` 关键字只由编译器检查，并会在生成的代码中消失。`lowStock` 返回一个类型为 `readonly` 的新数组，所以调用者无法伸手进入内部的集合；直接返回一个内部集合是一种常见的泄漏，[封装集合](../封装集合/)重构手法正是用来处理它的。

## 何时使用

- 当一个设计决策不确定、有争议或者很可能会变化时：数据格式、供应商、算法、策略。
- 当系统的好几个部分本来都需要同样的知识才能正确工作时。
- 当一个不变式必须成立（库存永远不为负、余额总是对得上），而你需要一个地方来强制执行它时。
- 在团队、包和服务之间的边界上，在那里变化需要相互独立。
- 在包装第三方库或平台 API 时，使你的其余代码不依赖于它们的怪癖。
- 当一个模块的内部很复杂，而调用者只需要它所知道的一小部分时。

## 何时不使用

- 对于其字段本身就是要点的普通数据记录，例如配置对象、事件和数据传输对象。
- 当那个“被隐藏的”决策实际上是稳定的、众所周知的，包装它只会增加间接层时。
- 当隐藏会阻碍调用者获得它们确实需要的东西时，例如性能攸关的访问模式，迫使它们绕开接口。
- 在一个小模块的内部，在那里每一个辅助函数都对它的邻居隐藏些什么，是大材小用。
- 作为安全的替代品。在代码中隐藏实现细节并不是访问控制。

## 应用该原则

- **先列出可变的决策。** 在划分模块之前，写下哪些东西是不确定的。给每一项一个归宿。
- **从调用者一方设计接口。** 以调用者想要达成的目标来为操作命名（`reserve`、`available`），而不是以内部的机制来命名（`decrementCount`、`getHoldsMap`）。
- **让接口保持小而深。** 优先选择少数几个强大的操作，而不是许多轻薄的 getter 和 setter。
- **返回副本或只读视图。** 永远不要交出可变的内部集合。Fowler 的[封装变量](../封装变量/)和封装集合重构手法展示了如何事后加上这一点。
- **使用语言提供的工具。** 模块导出、`#private` 字段和不导出的类型，让边界变得可以强制执行，而不仅仅是一种约定。
- **把供应商隐藏在你自己的接口之后。** 一个由你拥有的适配器，可以把第三方 API 的形态与其余代码隔离开来。
- **记录被承诺的东西。** 说明调用者可以依赖哪些行为，使那些没有记录的行为可以改变。

## 误用与局限

一种常见的误用是机械的封装：把每一个字段都设为私有，然后为每一个字段加上一个公开的 getter 和 setter。表示仍然是接口，只是要打的字更多了。信息隐藏关乎决策，而不是访问修饰符。

过度隐藏是相反的失败。一个隐藏了太多东西的接口，会迫使调用者采用别扭的变通办法，比如取回所有东西来计算一些模块本可以直接暴露的东西。抽象也会泄漏：[有漏洞的抽象](../抽象泄漏/)反模式描述了那些性能、失败模式或时序无论如何都会暴露内部的情况。一个远程仓储可以隐藏 SQL，却无法隐藏一次调用要花 50 毫秒并且可能会失败。

海勒姆定律为被广泛使用的接口设定了一个硬性的限度：调用者会依赖于你从未承诺过的可观察行为。缓解的办法是让接口保持小巧、记录保证的内容，有时还可以有意地让未规定的行为随机化（有些语言出于这个原因会随机化哈希映射表的迭代顺序）。

最后，当被隐藏的细节恰恰是你需要看到的东西时，信息隐藏会让调试变得更难。提供不会成为常规接口一部分的诊断钩子、结构化日志或检查工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对被隐藏决策的改动保持在一个模块的局部 | 需要对什么可能会变化做出前期判断 |
| 不变式在一个地方得到强制执行 | 接口可能会隐藏调用者合理需要的东西 |
| 模块可以被独立地构建、测试和替换 | 增加了间接层，有时还有性能代价 |
| 减少了每位开发者处理某一部分时必须知道的东西 | 被隐藏的内部可能会让调试更加困难 |
| 让团队能够基于稳定的契约并行工作 | 无法阻止调用者依赖于可观察的行为 |

核心矛盾在于保护与访问之间。你隐藏的每一个事实，都是你可以自由改变的，也是你的调用者无法直接使用的。隐藏那些最可能变化的决策，暴露按照调用者的需要塑造的操作，并在调用者不断绕开边界时重新审视它。

## 相关模式

- [关注点分离](../关注点分离/)：更宽泛的原则；信息隐藏给出了在哪里进行分离的标准。
- [迪米特法则](../迪米特法则/)：把信息隐藏应用于对象图的结构。
- [模块模式](../模块模式/)：把一个决策隐藏在一个接口之后的结构单元。
- [受保护变化](../受保护变化/)：GRASP 原则，把信息隐藏重新表述为保护元素不受其他元素变化的影响。
- [有漏洞的抽象](../抽象泄漏/)：当被隐藏的细节逃逸出来时会发生的事情。
- [私有类数据模式](../私有类数据模式/)：一个限制对对象状态访问的模式。
- [封装集合](../封装集合/)：停止交出内部集合的重构手法。
- [封装变量](../封装变量/)：把被广泛使用的数据放在函数之后的重构手法。

## 参考文献与延伸阅读

- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM* 15(12)，1972 年，第 1053–1058 页。<https://doi.org/10.1145/361598.361623>
- David L. Parnas、Paul C. Clements 和 David M. Weiss，“The Modular Structure of Complex Systems”，*IEEE Transactions on Software Engineering* SE-11(3)，1985 年，第 259–266 页。<https://doi.org/10.1109/TSE.1985.232209>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。<https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了封装变量、封装集合和封装记录。<https://martinfowler.com/books/refactoring.html>
- Hyrum Wright，“Hyrum's Law”。<https://www.hyrumslaw.com/>
- MDN Web Docs，“Private elements”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- Wikipedia，“Information hiding”。<https://en.wikipedia.org/wiki/Information_hiding>
