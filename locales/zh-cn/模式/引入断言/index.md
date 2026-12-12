---
title: 引入断言
slug: 引入断言
category: refactorings
kind: refactoring
summary: 当代码只有在某个条件为真时才能工作时，用一个断言陈述那个条件，使读者可以看到这个假设，而违反它的情况会立即失败。
aliases:
  - 引入断言
  - Introduce Assertion
tags:
  - refactoring
  - assertions
  - correctness
  - debugging
related:
  - 契约式设计
  - 快速失败
  - 以卫语句取代嵌套条件表达式
  - 引入特例
  - 以异常取代错误码
  - 注释
---
# 引入断言

## 概要

引入断言取出一段代码默默依赖着的一个假设，例如“这个列表在这里永远不会为空”或者“折扣率介于 0 和 1 之间”，并把它写成一个[断言](https://en.wikipedia.org/wiki/Assertion_(software_development))：一条在条件一旦为假时就会抛出异常的语句。当程序正确时，断言不会改变任何东西。它的价值在于它告诉读者的东西，以及它能以多快的速度让一个已经出错的程序停下来。它出现在 Martin Fowler 的 *Refactoring* 中“Simplifying Conditional Logic”一章，在第 1 版中也以同样的名称出现。

## 动机

每一个不简单的函数都有一些假设，它们之所以为真，只是因为别处发生了某件事情。分配函数假设它的调用方已经检查过了总库存。定价函数假设费率在促销活动被创建时就已经被验证过了。调度器假设时段是按开始时间排序的。这些事实通常是看不见的：它们存在于原作者的脑海之中、一条注释之中，或者根本就不存在于任何地方。下一个编辑调用方的人会在不知道这个假设存在的情况下打破它，而失败会出现在三个模块之外，表现为一个负数的库存数量，或者一张金额为负四美元的发票。

一个断言做两份工作。

- **它记录。** 一行读作 `assert(时段已排序)` 的代码，是一条由编译器和运行时强制执行的注释。与注释不同，它无法悄无声息地过时，因为在它不再为真的那一刻，它就会失败。关于为什么可执行的语句胜过文字，参见[注释](../注释/)。
- **它快速失败。** 当一个假设被违反时，程序会在坏状态第一次可见的那一点停下来，并带着一条指出被打破的假设的消息。那是应用于单独一行代码的[快速失败](../快速失败/)原则，它把一场漫长的调试变成了一份栈追踪。

Fowler 对其界限说得很清楚。一个断言陈述的是如果代码正确就应当*始终*为真的东西。如果它可能因为用户输入、网络数据或者一个配置文件而为假，那它就不是一个断言；它是验证，并且需要真正的错误处理。检验方法是：如果你删除了程序中的每一个断言，一个正确的程序的行为会完全一样。断言捕捉的是程序员的错误，而不是用户的错误。

这也是[契约式设计](../契约式设计/)在日常中的轻量形式。Bertrand Meyer 的 Eiffel 语言把[前置条件](https://en.wikipedia.org/wiki/Precondition)、后置条件和类不变式内建到了语言之中。在 TypeScript 中，你可以用一个会抛出异常的函数，一次一个假设地获得同样的好处。

## 做法

1. **找到一个假设。** 寻找那些写着“应该永远不会发生”、“总是”、“在这一点上 X 已被设置”或者“调用方保证”的注释。寻找非空断言（`!`）、类型强制转换（`as`）以及返回无意义结果的 `default:` 分支。每一个都隐藏着一个假设。
2. **确认它确实始终为真。** 追踪调用方。如果有任何输入路径可以让条件为假，就停下来：你需要的是验证和错误处理，而不是一个断言。
3. **在代码开始依赖这个条件的那一点上编写断言。** 给它一条用领域术语说明预期是什么的消息。
4. **移除断言所取代的东西。** 删除描述这个假设的注释，并且如果断言收窄了一个类型，就删除它使之变得不必要的强制转换或 `!`。
5. **运行测试。** 行为必须保持不变。如果一个测试现在因为这个断言而失败了，你就发现了一个缺陷，这是一个好结果，但要把修复它作为一次独立的修改。

## 示例

**之前。** 一个库存服务把订单行分配到各个仓库。它假设了三件事情：调用方已经检查过总库存是充足的，仓库列表是按发货优先级排序的，并且数量是正整数。除了一条注释之外，这些都没有被写下来。

```typescript
interface WarehouseStock {
  warehouseId: string;
  priority: number; // lower ships first
  available: number;
}

interface Allocation {
  warehouseId: string;
  quantity: number;
}

// Caller has already confirmed enough total stock.
export function allocate(sku: string, quantity: number, stock: WarehouseStock[]): Allocation[] {
  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }
  return allocations;
}
```

当后来有人添加了一条跳过库存检查的快速路径时，`allocate` 会毫无怨言地返回一个部分分配。订单被确认，客户被扣款，而短缺要在几天之后才在仓库中被发现。

**之后。** 首先，一个小小的断言函数。TypeScript 的 `asserts condition` 返回类型从 TypeScript 3.7 起可用，它告诉编译器在调用之后条件成立，所以断言也会收窄类型。

```typescript
export class AssertionError extends Error {
  override name = "AssertionError";
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssertionError(message);
}
```

现在假设变成了代码：

```typescript
export function allocate(sku: string, quantity: number, stock: readonly WarehouseStock[]): Allocation[] {
  assert(Number.isInteger(quantity) && quantity > 0, `allocate(${sku}): quantity must be a positive integer, got ${quantity}`);
  assert(
    stock.every((w, i) => i === 0 || stock[i - 1]!.priority <= w.priority),
    `allocate(${sku}): warehouses must be sorted by priority`,
  );

  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }

  assert(remaining === 0, `allocate(${sku}): ${remaining} units unallocated; caller must check total stock first`);
  return allocations;
}
```

注释不见了，因为最后一个断言说了同样的事情，而且有约束力。这个函数现在有了一个可见的前置条件和一个后置条件。

这里是第二个更小的例子中的收窄好处。一次“不可能”找不到的查找，过去需要一个非空断言：

```typescript
const priceBySku = new Map<string, number>([["MUG-01", 1_250], ["TEA-07", 1_899]]);

function unitPriceCents(sku: string): number {
  const price = priceBySku.get(sku);
  assert(price !== undefined, `no price for ${sku}; catalog and cart are out of sync`);
  return price; // narrowed to number, no "!" needed
}

console.log(allocate("MUG-01", 5, [
  { warehouseId: "east", priority: 1, available: 3 },
  { warehouseId: "west", priority: 2, available: 10 },
])); // [{ warehouseId: "east", quantity: 3 }, { warehouseId: "west", quantity: 2 }]
console.log(unitPriceCents("TEA-07")); // 1899
```

`!` 运算符对编译器说“相信我”，而在运行时什么都不做。断言对编译器说了同样的事情，并在运行时检查它。

### 断言还是验证？

把这与一个从网页表单接收数量的结账端点对比一下。数量可能是零、负数或者 `"abc"`，因为用户什么都会输入。检查它是验证：返回一个带有有用消息的 400 响应。不要在那里调用 `assert`。如果你在生产日志中看到一个断言因为用户输入而被触发，那就是一个迹象，表明边界缺少了它的验证，而一个断言正被用于一份它本不该承担的工作。

## 何时使用

- **当一条注释陈述了一个假设时。** “这里永远不会为空”、“已经排好序了”、“调用方检查过了”：每一条都是一个等待被写出来的断言。
- **当你即将使用 `!` 或 `as` 来让类型检查器闭嘴时。** 一个断言给了你同样的收窄，外加一次运行时检查和一条有用的消息。
- **当调试总是落在离原因很远的地方时。** 位于模块边界上以及复杂计算之后的断言，会在被破坏的状态开始的地方捕捉到它。
- **当一个算法有一个不变式时。** 必须平衡的总和、必须保持非负的计数器、必须保持有序的集合。在每一次修改之后断言这个[不变式](https://en.wikipedia.org/wiki/Invariant_(mathematics)#Invariants_in_computer_science)，会在开发和测试期间捕捉到缺陷。
- **当你正在重构有风险的代码时。** 关于中间状态的临时断言会在你重组的过程中给你一张额外的安全网；保留那些最终证明记录了某种真实东西的断言。

## 何时不使用

- **对于任何可能合理地为假的东西。** 用户输入、来自其他服务的数据、文件内容和环境变量都需要带有适当错误的验证，而不是断言。
- **对于类型系统已经保证了的条件。** 在严格模式的 TypeScript 中，对一个类型为 `number` 的参数断言 `typeof quantity === "number"` 是噪声，除非这个值跨越了一个无类型的边界。
- **当检查在一条热点路径上代价高昂时。** 在每一次调用时断言一个有 100,000 个元素的数组是有序的，会花费线性时间。要么进行廉价的检查（第一个和最后一个元素），要么只在开发构建中检查，要么把这项保证移进一个类型之中，例如一个其构造函数只检查一次的 `SortedSlots` 类。
- **当你想要断言一切时。** Fowler 对此提出了警告。断言代码真正依赖的东西，以及读者会想要知道的东西。一个断言比逻辑还多的函数会隐藏它的目的。
- **当断言带有副作用时。** `assert(queue.shift() !== undefined, ...)` 会改变状态。如果以后有人剥离或禁用了断言，行为就会改变。让断言条件保持纯粹。
- **当你会捕捉断言错误来驱动控制流时。** 如果代码捕捉了 `AssertionError` 并继续执行，那么那个条件就不是一个假设。使用一个普通的条件判断或者一个[卫语句](../以卫语句取代嵌套条件表达式/)。

## 实现说明

与 Java（`-ea`）、C（`NDEBUG`）或 Python（`-O`）不同，JavaScript 没有在生产环境中剥离断言的内建开关，所以你的断言在任何地方都会运行。对于廉价的检查来说，这通常正是你想要的：一次带有精确消息的生产故障，胜过悄无声息的数据损坏。Node.js 自带了一个具有类型化签名的 `assert` 模块（`node:assert`），而对于浏览器打包，也存在诸如 tiny-invariant 之类的小型库。无论你使用什么，都要确保错误类型是独特的，使监控可以区分“程序有缺陷”与“用户犯了错误”。

## 相关模式

- [契约式设计](../契约式设计/)：关于前置条件、后置条件和不变式的完整规范；引入断言是它渐进的、单行的形式。
- [快速失败](../快速失败/)：它背后的原则；在出现不可能状态的第一个迹象时就停下来。
- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：卫语句处理的是不寻常但合理的情况，并继续执行或返回；断言处理的是不可能的情况，并抛出异常。
- [以异常取代错误码](../以异常取代错误码/)：用于调用方应当处理的预期中的失败，而不是程序员的错误。
- [引入特例](../引入特例/)：当那个“不可能”的值最终被证明是一个带有合理默认值的合法情况时的替代方案。
- [注释](../注释/)：一个被写成注释的假设，通常写成一个断言会更好。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”涵盖了引入断言，以及断言永远不应当是正确行为所必需的这条规则。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Introduce Assertion”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/introduceAssertion.html>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。对契约式设计、断言和类不变式的权威论述。
- C. A. R. Hoare，“An Axiomatic Basis for Computer Programming”，载于 *Communications of the ACM* 12(10)，1969 年。前置条件与后置条件的逻辑基础。<https://doi.org/10.1145/363235.363259>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。包括“Use Assertions to Prevent the Impossible”和“Crash Early”这两条提示。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 8 章“Defensive Programming”讨论了何时使用断言、何时使用错误处理。
- TypeScript 3.7 发布说明，“Assertion Functions”。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Node.js 文档，“Assert”。<https://nodejs.org/api/assert.html>
- Wikipedia，“Assertion (software development)”。<https://en.wikipedia.org/wiki/Assertion_(software_development)>
