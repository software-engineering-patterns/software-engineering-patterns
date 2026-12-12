---
title: 提炼函数
slug: 提炼函数
category: refactorings
kind: refactoring
summary: 取出一段做着一件可识别之事的代码，把它移进它自己的函数之中，并以这段代码的用途为这个函数命名。
aliases:
  - 提炼函数
  - 提取函数
  - 提炼方法
  - Extract Method
tags:
  - refactoring
  - readability
  - functions
  - decomposition
related:
  - 内联函数
  - 提炼变量
  - 过长函数
  - 重复代码
  - 以查询取代临时变量
  - 拆分阶段
  - 分解条件表达式
  - 注释
---
# 提炼函数

## 概要

提炼函数取出一段做着一件可识别之事的代码，把它移进一个新的函数之中，并用一次对这个函数的调用取代这段代码。新函数以这段代码的用途来命名，而不是以它是如何做的来命名。它是现有最常见的[重构](https://en.wikipedia.org/wiki/Code_refactoring)手法，而大多数冗长、纠缠的函数就是这样开始变得可读的。在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Extract Method（提炼方法），而大多数编辑器仍然使用这个名称。

## 动机

提炼一个函数最好的理由，是把意图与实现分开。当你读到一段代码、不得不停下来弄清楚它在做什么时，这段代码就值得拥有一个名称。一旦它有了名称，下一位读者看到这个名称就能理解它的目的，只有在关心细节时才会深入到函数体之中。

Fowler 在 *Refactoring* 第 2 版中的经验法则是，每当你需要花力气才能弄清楚一段代码在做什么时，就把它提炼出来，即使结果是一个只有一行的函数。这让那些出于性能或者“跳来跳去”的原因而学会了害怕小函数的人感到惊讶。这两种恐惧大多已经过时了：

- **性能。** 现代的编译器和 JavaScript 引擎会替你[内联](https://en.wikipedia.org/wiki/Inline_expansion)那些小而热的函数。一次函数调用几乎永远不会是你的瓶颈，而如果一个性能分析器说它是，你可以内联那一次调用。参见[过早优化](../过早优化/)。
- **导航。** 只有当短函数命名糟糕时，它们才会让你在导航上付出代价。一个好的名称意味着你根本不需要打开这个函数。“转到定义”会处理剩下的事情。

需要使用提炼函数的典型信号：

- 一个[过长函数](../过长函数/)，你需要滚动屏幕才能理解它，或者空行和注释把它分成了若干“段落”。
- 一条解释接下来几行代码在做什么的注释。这条注释通常就是这个函数本应拥有的名称（参见[注释](../注释/)）。
- [重复代码](../重复代码/)，同样的代码片段出现在两个或更多的地方。提炼一次，调用两次。
- 一个其分支或条件难以阅读的条件判断（参见[分解条件表达式](../分解条件表达式/)）。
- 一个做了好几件事情的循环，在应用[拆分循环](../拆分循环/)之后，每一个循环体都值得拥有它自己的名称。
- 混杂了不同[抽象](https://en.wikipedia.org/wiki/Abstraction_(computer_science))层次的代码：业务规则紧挨着字符串格式化，再紧挨着数据库调用。

提炼函数也是一个使能步骤。许多更大的重构手法，例如[搬移函数](../搬移函数/)、[拆分阶段](../拆分阶段/)、[以查询取代临时变量](../以查询取代临时变量/)和[以多态取代条件表达式](../以多态取代条件表达式/)，都是从把一段代码拉进它自己的函数开始的，这样它才能被移动、复用或重写。

Kent Beck 在 *Smalltalk Best Practice Patterns* 中把目标状态描述为组合方法（Composed Method）模式：每一个方法都完成一项可识别的任务，而其中的每一个操作都处于同一个抽象层次。提炼函数就是你为了到达那里而反复进行的手法。

## 做法

以小步进行，每一步之后都让测试通过。如果你有一个支持自动“提炼函数”的[集成开发环境](https://en.wikipedia.org/wiki/Integrated_development_environment)（Visual Studio Code、WebStorm 以及大多数支持 TypeScript 的编辑器都有），就让工具完成第 2 到第 5 步，然后审查它所产生的结果。

1. **创建一个新函数，并以它的意图来命名。** 问“这做的是什么？”，而不是“它是如何做的？”。如果你想不出一个好名称，这表明这段代码不是一个内聚的单元；尝试一段更小或更大的代码。一个占位用的名称用上一分钟没有问题，但在提交之前要重命名它。
2. **把这段代码复制到新函数之中。** 暂时把原来的代码留在原处。
3. **查找这段代码使用了、但没有声明的变量。** 这些是源函数的局部变量和参数。
   - 这段代码只读取的变量变成参数。
   - 只为在这段代码内部使用而声明的变量移进新函数之中。
   - 这段代码赋值、而调用方之后会使用的变量变成返回值。如果恰好只有一个，就返回它。如果有好几个，那通常意味着这段代码做得太多了：挑选一段更小的代码，或者先使用[以查询取代临时变量](../以查询取代临时变量/)或[拆分变量](../拆分变量/)。作为最后的手段，返回一个对象或元组也是可行的。
   - 留意这段代码会修改的参数。优先返回一个新的值，而不是修改一个实参。
4. **编译。** 在启用了 `strict` 的 TypeScript 中，类型检查器会立即捕捉到大多数遗漏的变量：任何你忘记的东西都是一个“未知名称”错误。
5. **用一次对新函数的调用取代原来的代码。** 把返回值赋给调用方所需要的变量。
6. **运行测试。** 行为必须与之前完全相同。提交。
7. **查找重复。** 搜索其他做着同样事情的代码，并使用[以函数调用取代内联代码](../以函数调用取代内联代码/)用一次对新函数的调用取代它。

如果第 3 步变成了一长串参数和输出，就停下来。这段代码与它的周围纠缠在了一起。退回去，先用[移动语句](../移动语句/)把相关的行归在一起来解开纠缠，或者提炼一个更小的片段。对于一个因为局部变量而抗拒提炼的函数，Fowler 的最后手段是[以命令取代函数](../以命令取代函数/)，它把局部变量变成字段。

## 示例

下面是一个为网上商店中的一个订单打印收据的函数。它能工作，它有测试，而没有人喜欢阅读它。

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  id: string;
  customerName: string;
  placedAt: Date;
  items: LineItem[];
  couponCode?: string;
  shippingCountry: string;
}

export function printReceipt(order: Order): string {
  const lines: string[] = [];

  // header
  lines.push("==============================");
  lines.push(`Receipt for order ${order.id}`);
  lines.push(`Customer: ${order.customerName}`);
  lines.push(`Date: ${order.placedAt.toISOString().slice(0, 10)}`);
  lines.push("==============================");

  // items and subtotal
  let subtotal = 0;
  for (const item of order.items) {
    const lineTotal = item.quantity * item.unitPriceCents;
    subtotal += lineTotal;
    lines.push(
      `${item.quantity} x ${item.description.padEnd(20)} ${(lineTotal / 100).toFixed(2)}`,
    );
  }

  // discount: 10% off with SAVE10, capped at $25
  let discount = 0;
  if (order.couponCode === "SAVE10") {
    discount = Math.min(Math.round(subtotal * 0.1), 2_500);
  }

  // shipping: free over $50 domestic, flat $15 international
  let shipping = 0;
  if (order.shippingCountry !== "US") {
    shipping = 1_500;
  } else if (subtotal - discount < 5_000) {
    shipping = 599;
  }

  const total = subtotal - discount + shipping;
  lines.push(`Subtotal: ${(subtotal / 100).toFixed(2)}`);
  if (discount > 0) lines.push(`Discount: -${(discount / 100).toFixed(2)}`);
  lines.push(`Shipping: ${(shipping / 100).toFixed(2)}`);
  lines.push(`Total: ${(total / 100).toFixed(2)}`);
  return lines.join("\n");
}
```

注释在做着本应由名称来做的工作，而金额格式化 `(x / 100).toFixed(2)` 出现了五次。让我们分步进行提炼，每一步之后都运行测试。

**第 1 步：没有局部变量。** 抬头只使用了 `order` 和 `lines`。与其把 `lines` 传进去并修改它，不如让新函数返回它自己的行。

```typescript
function receiptHeader(order: Order): string[] {
  return [
    "==============================",
    `Receipt for order ${order.id}`,
    `Customer: ${order.customerName}`,
    `Date: ${order.placedAt.toISOString().slice(0, 10)}`,
    "==============================",
  ];
}
```

**第 2 步：一个重复的表达式。** 格式化金额只有一行，但它出现了五次，而它的意图并不是一眼就能看出来的。一个只有一行的函数没有问题。

```typescript
function formatMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}
```

**第 3 步：一个被读取的变量。** 折扣规则读取 `subtotal` 和 `order.couponCode`，并产生一个值。只读的输入变成参数；唯一被赋值的值变成返回值。

```typescript
const SAVE10_RATE = 0.1;
const SAVE10_CAP_CENTS = 2_500;

function discountFor(couponCode: string | undefined, subtotalCents: number): number {
  if (couponCode !== "SAVE10") return 0;
  return Math.min(Math.round(subtotalCents * SAVE10_RATE), SAVE10_CAP_CENTS);
}

function shippingFor(country: string, discountedSubtotalCents: number): number {
  if (country !== "US") return 1_500;
  return discountedSubtotalCents < 5_000 ? 599 : 0;
}
```

**第 4 步：一个做了两件事情的循环。** 商品循环既累加小计，又格式化各行。原样提炼它将需要两个输出，这就是做法中提到的那个警告信号。所以先应用[拆分循环](../拆分循环/)，然后分别提炼每一半。小计变成了一个查询，这也让你可以去掉那个可变的 `let`。

```typescript
function lineTotal(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

function subtotalOf(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

function itemLines(items: readonly LineItem[]): string[] {
  return items.map(
    (item) => `${item.quantity} x ${item.description.padEnd(20)} ${formatMoney(lineTotal(item))}`,
  );
}
```

**之后。** 顶层函数现在读起来就像一张收据的目录。

```typescript
export function printReceipt(order: Order): string {
  const subtotal = subtotalOf(order.items);
  const discount = discountFor(order.couponCode, subtotal);
  const shipping = shippingFor(order.shippingCountry, subtotal - discount);
  const total = subtotal - discount + shipping;

  return [
    ...receiptHeader(order),
    ...itemLines(order.items),
    ...totalsLines({ subtotal, discount, shipping, total }),
  ].join("\n");
}

function totalsLines(t: { subtotal: number; discount: number; shipping: number; total: number }): string[] {
  return [
    `Subtotal: ${formatMoney(t.subtotal)}`,
    ...(t.discount > 0 ? [`Discount: -${formatMoney(t.discount)}`] : []),
    `Shipping: ${formatMoney(t.shipping)}`,
    `Total: ${formatMoney(t.total)}`,
  ];
}
```

而使用方式没有改变，这正是要点所在：调用方和测试都不会察觉。

```typescript
const receipt = printReceipt({
  id: "ORD-1042",
  customerName: "Dana Reyes",
  placedAt: new Date("2026-03-14T10:22:00Z"),
  items: [
    { sku: "MUG-01", description: "Ceramic mug", quantity: 2, unitPriceCents: 1_250 },
    { sku: "TEA-07", description: "Loose-leaf tea", quantity: 1, unitPriceCents: 1_899 },
  ],
  couponCode: "SAVE10",
  shippingCountry: "US",
});
console.log(receipt);
```

注意你在可读性之外所获得的东西。折扣和运费规则现在是你可以直接进行[单元测试](https://en.wikipedia.org/wiki/Unit_testing)的[纯函数](../纯函数/)，而无需构建一个完整的订单并解析一个字符串。定价的数学运算与格式化分开了，这是通向[拆分阶段](../拆分阶段/)的第一步：一个阶段计算出一个收据模型，第二个阶段把它渲染为文本、HTML 或 PDF。而一位问“运费是怎么计算的？”的产品经理，现在可以被展示一个五行的函数。

## 何时使用

- **当你必须把一段代码读两遍才能理解它时。** 如果一条注释解释了一个代码块在做什么，就提炼这个代码块，并用这条注释作为函数名。
- **当一个函数按顺序做了好几件事情时。** 提炼每一个步骤，使父函数读起来就像一份由具名步骤组成的简短列表。参见[过长函数](../过长函数/)。
- **当同样的代码片段出现在不止一个地方时。** 提炼一次，然后在每一个地方调用它，以消除[重复代码](../重复代码/)。
- **当你想单独测试一段逻辑时。** 一个纯粹的、被提炼出来的计算，比埋在一个处理程序内部的同样几行代码容易测试得多。
- **当你在为一次更大的修改做准备时。** 把你需要修改的部分提炼出来会把它隔离开，使下一次重构或功能只触及一个小函数。

## 何时不使用

- **当你找不到一个好名称时。** 一个名为 `doStuff`、`processPart2` 或 `helper` 的函数隐藏了代码，却没有解释它。那比让它保持内联更糟。寻找一个不同的边界，或者在领域变得更清晰之前不去动它。参见[神秘命名](../神秘命名/)。
- **当函数体已经说得和一个名称一样清楚时。** 把 `order.items.length === 0` 提炼为 `hasNoItems(order)` 可能会有帮助；把 `a + b` 提炼为 `add(a, b)` 则不会。检验的标准是读者是否需要思考才能理解内联的代码。
- **当这段代码与它的周围纠缠在一起时。** 如果这次提炼需要五个参数并返回三个值，那么你是在移动纠缠，而不是消除它。先解开纠缠，或者提炼一个更小的片段。一个[过长参数列表](../过长参数列表/)就是可见的症状。
- **当你会把一个单一的概念打散时。** 把一个内聚的 15 行算法切成五个只有合在一起才有意义的三行函数，会迫使读者把它重新组装起来。沿着含义的界线进行提炼，而不是按行数提炼。
- **当既没有测试、也没有可靠的工具时。** 在一个没有测试的动态类型代码库中手工进行提炼，可能会悄无声息地改变行为：一个遗漏的变量，一次被改变的求值顺序，一个丢失的提前 `return`。先让代码处于测试之下，就像 Michael Feathers 在 *Working Effectively with Legacy Code* 中所描述的那样，或者使用你的编辑器的自动重构功能。
- **当这段代码有提前退出时。** 这段代码中间的一个 `return`、`break` 或 `continue` 会改变调用方的控制流。你仍然可以进行提炼，但你需要把这次退出翻译成一个由调用方检查的返回值，而这常常是一个应当先用[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)重新组织结构的迹象。
- **在一条测量表明调用确实重要的真正的热点路径上。** 这在 TypeScript 中很少见，但在某些引擎的紧密数值循环中是有可能的。先进行测量。

## 逆向重构

[内联函数](../内联函数/)是它确切的逆操作。当一个函数的函数体和它的名称一样清晰时，当间接层已经堆积成一条只是相互委托的函数链时，或者作为一个临时步骤时，使用它：把一组拆分得很糟糕的函数内联回一个，然后沿着更好的边界再次提炼。这种先内联、再重新提炼的手法，常常是修复上一轮过于急切的提炼的最快方式。

## 相关模式

- [内联函数](../内联函数/)：逆操作；撤销一次不值得的提炼。
- [提炼变量](../提炼变量/)：更轻量级的兄弟，在局部为一个表达式命名，而不是创建一个函数。
- [过长函数](../过长函数/)：提炼函数最常治疗的代码异味。
- [重复代码](../重复代码/)：把共享的代码片段提炼一次，然后在它出现过的每一个地方调用它。
- [注释](../注释/)：一条描述一个代码块的注释，通常是一个等待诞生的函数名。
- [以查询取代临时变量](../以查询取代临时变量/)：把临时变量变成函数，这消除了那些让提炼变得别扭的局部变量。
- [拆分阶段](../拆分阶段/)：一种由好几次提炼构建起来的更大的重组，把计算与展示分开。
- [分解条件表达式](../分解条件表达式/)：把提炼函数应用于一个 `if` 的条件和每一个分支。
- [改变函数声明](../改变函数声明/)：一旦被提炼出来的函数的角色变得更清晰，就重命名或重塑它。
- [单一职责原则](../单一职责原则/)：小而命名良好的函数在最小的尺度上所践行的设计原则。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章以提炼函数开篇，包括它的做法以及“意图与实现”的理由。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Extract Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/extractFunction.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的“Extract Method”条目。
- Martin Fowler，“FunctionLength”，martinfowler.com，2016 年。Fowler 关于以意图命名的小函数的论证。<https://martinfowler.com/bliki/FunctionLength.html>
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。介绍了提炼函数所产生的组合方法模式。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。“Compose Method”重构手法建立在反复的提炼之上。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 3 章“Functions”。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。如何让未经测试的代码处于测试之下，使提炼变得安全。
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。对保持行为不变的重构的早期形式化论述。
- Visual Studio Code 文档，“Refactoring”，包括针对 TypeScript 的 Extract Method 和 Extract Function。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Code refactoring”。<https://en.wikipedia.org/wiki/Code_refactoring>
