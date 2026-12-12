---
title: 将累积操作搬移到收集参数
slug: 将累积操作搬移到收集参数
category: refactorings
kind: refactoring
summary: 当一个长方法在一个局部变量中逐步构建一个结果时，把那个累加器作为一个参数传入那些被提炼出来的更小的方法之中，使每一个方法都把它的那一部分添加到同一个集合之中。
aliases:
  - 将累积搬移到收集参数
  - 收集参数
  - Collecting Parameter
tags:
  - refactoring
  - functions
  - decomposition
  - composite
related:
  - 提炼函数
  - 过长函数
  - 组合模式
  - 访问者模式
  - 生成器模式
  - 以管道取代循环
  - 纯函数
  - 拆分循环
---
# 将累积操作搬移到收集参数

## 概要

将累积搬移到收集参数拆分一个累积着一个结果（一组错误、一份报表的各行、一串标记）的长方法，方法是把它的各个部分提炼为更小的方法，并把累加器作为一个参数传给其中的每一个。每一个被提炼出来的方法都把它的贡献添加到同一个对象之中，这个对象被称为收集参数，而不是返回一个必须由调用方来合并的部分结果。Joshua Kerievsky 在 *Refactoring to Patterns*（2004 年）中描述了这项重构；其底层的模式，即收集参数（Collecting Parameter），来自 Kent Beck 的 *Smalltalk Best Practice Patterns*（1997 年）。

## 动机

[提炼函数](../提炼函数/)是缩短一个[过长函数](../过长函数/)的常用方法，而它的默认建议是返回值，而不是修改实参。对于产生单个值的计算，这条建议效果很好。当原方法的工作是累积时，它就会变得很别扭：它从一个空的列表或缓冲区开始，然后几十行代码各自向其中推入一些东西，常常带有条件，常常位于循环之中，有时还位于对一棵树的递归遍历之中。

如果你把那些部分提炼出来、让它们返回各自的结果，你会得到以下两种形态之一：

- **每一个被提炼出来的方法返回它自己的集合，**然后由调用方把它们连接起来。对于三个扁平的部分，这没有问题。在对一棵很深的树进行的递归遍历中，它会在每一个节点上创建并复制一个中间数组，而合并代码会分散对逻辑的注意力。
- **每一个方法都返回好几样东西**（一些行和一个计数、一些错误和一个标志），而这正是提炼函数的做法中的那个警告信号，表明这个片段与它的周围纠缠在一起。

一个收集参数解决了这两个问题。调用方创建一个累加器，并把它传递下去。每一个方法都追加它所知道的东西，并且什么都不返回（或者为了链式调用而返回累加器）。顶层方法变成了一份简短的具名步骤清单，就像 Beck 的组合方法（Composed Method）模式中那样，而对一个[组合模式](../组合模式/)结构的递归会变得很自然：每一个节点把它自己写进收集器之中，并把收集器传给它的子节点。

Beck 最初的示例是在一组辅助方法中把对象收集到一个集合之中。Kerievsky 在 *Refactoring to Patterns* 中的示例是根据一棵标签节点树构建一个 XML 字符串，并收集到一个 `StringBuffer` 之中。这个思想也出现在 Fowler 的[通知（Notification）](https://martinfowler.com/eaaDev/Notification.html)模式之中，在那里，验证代码把错误收集到一个通知对象之中，而不是在遇到第一个错误时就抛出异常。

代价是被提炼出来的方法现在对它们的实参有了一个[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))。那是一笔真实的代价：这样的方法比[纯函数](../纯函数/)更难复用，它们的顺序很重要，而且读者必须知道某个参数是一个输出。让作用范围保持紧凑，使修改只局限于一项操作之内，这样的交换通常是值得的。

## 做法

1. **确定累积方法**及其累加器：那个以空值开始、并在整个方法中接收结果的局部变量。确保测试覆盖了完整的输出。
2. **选择收集器的类型。** 一个数组、一个字符串构建器，或者一个小小的专用类。当追加涉及格式化、缩进或计数时，一个专用类（例如 `ValidationErrors` 或 `SlipWriter`）是值得的，因为它给了那些逻辑一个家。
3. **挑选一个对累加器有所贡献的片段**，并把它提炼为一个接收累加器作为参数、并向其中追加内容的方法。返回 `void`，或者如果链式调用读起来更好，就返回累加器。
4. **用一次传入累加器的调用取代这个片段。** 运行测试。
5. **对其他每一个片段重复上述步骤**，直到原方法变成了对收集器的一连串调用。
6. **对于一个递归结构，**把收集方法搬移到节点类型之上，使每一个节点追加它自己的贡献，然后用同一个收集器调用它的子节点。
7. **让收集器局限于这项操作之内。** 在顶层方法中创建它，并返回它最终的内容。不要把它存储在一个字段之中，也不要在多次调用之间共享它。

## 示例

一个仓库打印装箱单。订单包含商品和套装，而套装可以包含其他商品和套装（一个装着一套马克杯的礼盒）。装箱单带着缩进列出所有东西，标记出处于缺货待补状态的商品，并在最后给出需要拣选的实物件数。

```typescript
type SlipEntry =
  | { kind: "item"; sku: string; name: string; quantity: number; backordered: boolean }
  | { kind: "bundle"; name: string; quantity: number; contents: SlipEntry[] };

interface PackingOrder {
  id: string;
  shipTo: string;
  entries: SlipEntry[];
}

export function packingSlip(order: PackingOrder): string {
  let out = `PACKING SLIP ${order.id}\nShip to: ${order.shipTo}\n\n`;
  let pieces = 0;
  let backorders = 0;

  for (const entry of order.entries) {
    if (entry.kind === "item") {
      out += `${entry.quantity} x ${entry.sku} ${entry.name}${entry.backordered ? " [BACKORDER]" : ""}\n`;
      if (entry.backordered) backorders++;
      else pieces += entry.quantity;
    } else {
      out += `${entry.quantity} x ${entry.name} (bundle)\n`;
      for (const child of entry.contents) {
        if (child.kind === "item") {
          const qty = child.quantity * entry.quantity;
          out += `    ${qty} x ${child.sku} ${child.name}${child.backordered ? " [BACKORDER]" : ""}\n`;
          if (child.backordered) backorders++;
          else pieces += qty;
        } else {
          out += `    (nested bundle ${child.name} not expanded)\n`;
        }
      }
    }
  }

  out += `\nPieces to pick: ${pieces}\n`;
  if (backorders > 0) out += `Backordered lines: ${backorders}\n`;
  return out;
}
```

这个方法同时累积着三样东西（文本、件数计数、缺货待补计数），为它所知道的两个层级重复了商品格式化逻辑，并且放弃了更深的嵌套，因为手工编写第三个层级实在太麻烦了。把商品逻辑提炼出来并让它返回一个值，将会需要返回一个字符串和两个数字。一个收集参数正合适。

**第 1 步：创建一个收集器**，它拥有输出和累计的总数，外加嵌套层级所需要的缩进。

```typescript
class SlipWriter {
  private readonly lines: string[] = [];
  private depth = 0;
  pieces = 0;
  backorders = 0;

  line(text: string): void {
    this.lines.push("    ".repeat(this.depth) + text);
  }

  indented(write: () => void): void {
    this.depth++;
    try {
      write();
    } finally {
      this.depth--;
    }
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
```

**第 2 步：提炼针对每一个条目的逻辑，**并把写入器传进去。每一个函数都追加它的那一部分，并且什么都不返回。套装函数会回调条目函数，所以递归能够处理任意的深度。数量乘数被向下传递，因为一个包含两个礼盒的套装意味着两倍的内容物。

```typescript
function writeEntry(entry: SlipEntry, slip: SlipWriter, multiplier = 1): void {
  if (entry.kind === "item") writeItem(entry, slip, multiplier);
  else writeBundle(entry, slip, multiplier);
}

function writeItem(
  item: Extract<SlipEntry, { kind: "item" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = item.quantity * multiplier;
  slip.line(`${qty} x ${item.sku} ${item.name}${item.backordered ? " [BACKORDER]" : ""}`);
  if (item.backordered) slip.backorders++;
  else slip.pieces += qty;
}

function writeBundle(
  bundle: Extract<SlipEntry, { kind: "bundle" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = bundle.quantity * multiplier;
  slip.line(`${qty} x ${bundle.name} (bundle)`);
  slip.indented(() => {
    for (const child of bundle.contents) writeEntry(child, slip, qty);
  });
}
```

**第 3 步：顶层函数变成了一个组合方法。** 它创建收集器，进行委托，并返回结果。收集器从不逃逸出去。

```typescript
export function packingSlip(order: PackingOrder): string {
  const slip = new SlipWriter();
  slip.line(`PACKING SLIP ${order.id}`);
  slip.line(`Ship to: ${order.shipTo}`);
  slip.line("");

  for (const entry of order.entries) writeEntry(entry, slip);

  slip.line("");
  slip.line(`Pieces to pick: ${slip.pieces}`);
  if (slip.backorders > 0) slip.line(`Backordered lines: ${slip.backorders}`);
  return slip.toString();
}
```

以及用法，其中有一个嵌套在套装之中的套装，而旧代码无法打印它：

```typescript
console.log(
  packingSlip({
    id: "ORD-5120",
    shipTo: "Sam Okafor, 12 Harbor Rd, Portland, ME",
    entries: [
      { kind: "item", sku: "TEA-07", name: "Loose-leaf tea", quantity: 2, backordered: false },
      {
        kind: "bundle",
        name: "Holiday gift box",
        quantity: 2,
        contents: [
          { kind: "item", sku: "CARD-01", name: "Greeting card", quantity: 1, backordered: false },
          {
            kind: "bundle",
            name: "Mug pair",
            quantity: 1,
            contents: [{ kind: "item", sku: "MUG-01", name: "Ceramic mug", quantity: 2, backordered: true }],
          },
        ],
      },
    ],
  }),
);
// PACKING SLIP ORD-5120
// Ship to: Sam Okafor, 12 Harbor Rd, Portland, ME
//
// 2 x TEA-07 Loose-leaf tea
// 2 x Holiday gift box (bundle)
//     2 x CARD-01 Greeting card
//     2 x Mug pair (bundle)
//         4 x MUG-01 Ceramic mug [BACKORDER]
//
// Pieces to pick: 4
// Backordered lines: 1
```

把这与返回值的替代方案比较一下。`writeEntry` 将会返回 `{ lines: string[]; pieces: number; backorders: number }`，每一个套装都会合并它的子节点的结果并重新缩进它们的行，而合并会成为代码中最大的部分。有了收集器，每一个函数只说出它所贡献的东西。

如果条目类型是类而不是一个可辨识联合类型，那么第 2 步就会把 `writeTo(slip)` 搬移到每一个类之上，就像 Kerievsky 对他的标签节点所做的那样。每一个节点写入它自己，并委托给它的子节点，这就是贯穿着一个收集参数的[组合模式](../组合模式/)模式。当你需要对同一棵树进行好几项不相关的操作（装箱单、发票、重量合计）时，一个[访问者模式](../访问者模式/)会把它们与节点类分离开来，而访问者本身常常就扮演着收集器的角色。

## 何时使用

- **当一个长方法累积着结果、而你想要把它拆分时**，拆分成具名的步骤，而不让每一个步骤都返回需要调用方来合并的部分结果。
- **当累积跨越一个递归结构时，**例如一棵套装树、一份文档大纲或者一个菜单层次结构，而每一个节点都应当贡献它的那一部分。
- **当你想要所有的错误、而不只是第一个时。** 把每一个问题都收集到一个通知对象之中的验证，会给用户一份完整的清单，而不是让他们一次修复一个字段。
- **当追加涉及共享的状态时，**例如缩进、分隔符、编号或者累计的总数，而这些可以由一个专用的收集器类来拥有。
- **当中间集合会造成浪费时，**例如在生成一份大型报表或文档时，在每一个层级上连接数组的开销会不断累积。

## 何时不使用

- **当每一个部分自然地会返回一个值时。** 如果被提炼出来的函数可以返回一个数字或一个短数组，而调用方用一行代码就能把它们组合起来，那么返回值会更简单，并且能让函数保持纯粹。优先使用其通常形式的[提炼函数](../提炼函数/)。
- **当累积是对一个集合的简单变换时。** `items.filter(…).map(…)` 或者一个 `reduce`（一次[折叠](https://en.wikipedia.org/wiki/Fold_(higher-order_function))）能更好地表达它。参见[以管道取代循环](../以管道取代循环/)。
- **当收集器的生命周期会比操作更长时。** 一个被存储在字段之中、或者在请求之间被共享的收集参数，会变成带有顺序缺陷和并发隐患的隐藏可变状态。
- **当修改会让调用方感到意外时。** 修改一个实参的公共 API 很容易被误用。把收集参数保持在一个模块的内部，放在一个创建收集器并返回最终结果的函数后面。
- **当结果需要一种复杂的、经过验证的构造过程时。** 如果最终产品是一个带有关于哪些部分是必需的、以及它们以什么顺序出现的规则的对象，那么一个[生成器模式](../生成器模式/)比一个开放的收集器能更好地表达那些规则。

## 逆向重构

没有命名的逆操作。要逆转它，就把每一个收集方法改为返回它的贡献，然后让调用方组合这些结果，通常是用展开语法、`flatMap` 或者一次折叠。当各个部分最终被证明是相互独立并且可复用的时，或者当你想要在无需设置一个收集器的情况下把每一个部分作为纯函数来测试时，这样做是值得的。

## 相关模式

- [提炼函数](../提炼函数/)：基本的手法；这项重构就是传入一个累加器、而不是返回一个值的提炼函数。
- [过长函数](../过长函数/)：通常会促使进行这项重构的异味。
- [组合模式](../组合模式/)：收集参数最自然地会遍历的树结构。
- [访问者模式](../访问者模式/)：把操作与一个节点层次结构分离开来；一个访问者常常就是收集器。
- [生成器模式](../生成器模式/)：一个带有关于什么是必需的规则的收集器，用于逐步构造复杂的对象。
- [以管道取代循环](../以管道取代循环/)：当累积只是一次普通的过滤、映射或归约时更好的选择。
- [纯函数](../纯函数/)：你在被提炼出来的方法中所放弃的东西，以及收集器应当保持局部的原因。
- [拆分循环](../拆分循环/)：在你决定哪些东西需要一个收集器之前，先解开一个累积着好几样不相关的东西的循环。

## 参考文献与延伸阅读

- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。将累积搬移到收集参数的来源，带有一个根据一棵标签节点树构建 XML 的示例。<https://martinfowler.com/books/r2p.html>
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。定义了收集参数和组合方法模式。
- Martin Fowler，“Notification”，martinfowler.com，2004 年。一个用于验证错误的收集参数。<https://martinfowler.com/eaaDev/Notification.html>
- Martin Fowler，“Replacing Throwing Exceptions with Notification in Validations”，martinfowler.com，2014 年。<https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。提炼函数和以管道取代循环，这项重构就位于这两个替代方案之间。<https://martinfowler.com/books/refactoring.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。组合模式和访问者模式。
- Ward Cunningham 的 wiki，“Collecting Parameter”。<https://wiki.c2.com/?CollectingParameter>
- Wikipedia，“Composite pattern”。<https://en.wikipedia.org/wiki/Composite_pattern>
