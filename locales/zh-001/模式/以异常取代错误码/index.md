---
title: 以异常取代错误码
slug: 以异常取代错误码
category: refactorings
kind: refactoring
summary: 不再用诸如 -1、null 或一个状态码之类的特殊返回值来表示失败，而是抛出一个调用方无法悄无声息地忽略的异常。
aliases:
  - 以异常取代错误码
  - 以异常取代返回码
  - Replace Return Code with Exception
tags:
  - refactoring
  - error-handling
  - exceptions
  - api-design
related:
  - 结果类型
  - 用异常控制流程
  - 错误隐藏
  - 快速失败
  - 引入特例
  - 将查询函数和修改函数分离
  - 引入断言
---
# 以异常取代错误码

## 概要

以异常取代错误码修改一个通过它的返回值（一个 `-1`、一个 `false`、一个 `null` 或者一个数字状态）来报告失败的函数，使它改为抛出一个[异常](https://en.wikipedia.org/wiki/Exception_handling)。于是正常的返回值只意味着成功，而失败则通过一条调用方无法意外忽略的独立通道传递。Martin Fowler 在 *Refactoring* 第 1 版（1999 年）中收录了这一手法，它至今仍然保留在在线重构目录之中。它属于关于代码如何报告失败的一族选择，而只有当失败对于调用方来说是不寻常的时，它才是正确的选择；这个页面也会介绍何时应该朝另一个方向走。

## 动机

[返回码](https://en.wikipedia.org/wiki/Return_code)来自没有异常的语言。在 C 中，一个函数返回 `-1` 并设置 `errno`，而每一个调用方都被期望进行检查。麻烦就在于“被期望”这个词。没有任何东西强制进行这项检查，而在实践中，许多调用方都跳过了它，尤其是那些在匆忙中编写的、那些位于三层之上的，以及那些位于没有人测试的代码路径之中的调用方。

错误码会造成好几个截然不同的问题：

- **它们很容易被忽略。** 一个忘记与 `-1` 进行比较的调用方，会带着一个虚假的值继续执行。失败会在以后、在别的地方、以一种误导性的症状浮现出来。这与[快速失败](../快速失败/)恰恰相反，而且它经常会变成[错误隐藏](../错误隐藏/)。
- **它们让返回值承担了多重含义。** 当 `-1` 意味着“未找到”、而任何其他数字意味着“索引”时，返回类型混合了两种含义。那就是[半谓词问题](https://en.wikipedia.org/wiki/Semipredicate_problem)：当一个合法的结果恰好等于错误值时会发生什么？
- **它们必须被手工向上传递。** 如果能够处理失败的代码与检测到失败的代码相隔三次调用，那么中间的每一个函数都需要一行 `if (result < 0) return result;`。那些管道代码挤占了真正的逻辑。
- **它们携带的信息很少。** 一个 `-2` 告诉你某样东西失败了，却没有告诉你是哪一个订单、哪一件商品，或者缺少了多少件。

一个异常修复了这些问题。它不可能被意外地忽略：如果没有人捕获它，操作就会停止，而失败会被报告出来。它会自动跳过中间的各个层次。它携带着一个处理器可以据以分支的类型、一条消息、结构化的字段以及一份栈追踪。而函数的返回类型现在只描述成功的情况。

Fowler 自己的告诫是用好这项重构的核心：异常应当被用于异常的行为，也就是那些直接调用方并不期望作为正常流程一部分的失败。如果一种失败是例行公事，是日常业务的一部分（一次什么都没找到的搜索、一次拒绝了用户输入的验证、一个不存在的优惠码），那么异常就是错误的工具。把异常用于普通的结果，就是[用异常控制流程](../用异常控制流程/)反模式，而在那种情况下，*Refactoring* 的第 2 版会把你引向 Replace Exception with Precheck（以预先检查取代异常），让调用方先测试条件。在 TypeScript 中，一个明确的[结果类型](../结果类型/)是针对预期中的失败的另一个强有力的选项。在这些之中做出选择才是真正的决策；做法本身很简单。

## 做法

1. **判断这种失败是否是异常的。** 问一问一个典型的调用方是否会把这个结果作为正常工作的一部分来预期。如果会，就停下来，改为考虑一个[结果类型](../结果类型/)或者一项预先检查。如果不会，就继续。
2. **定义异常类型。** 创建一个以失败命名的 `Error` 子类（`InsufficientStockError`，而不是 `InventoryError2`），带有处理器或日志所需要的数据的字段。判断现有的错误类型是否已经涵盖了它。
3. **找到每一个调用方，并决定每一个应当如何处理失败。** 那些检查代码并进行恢复的调用方，在调用的周围加上一个 `try/catch`。那些只是传播代码的调用方，通常可以直接停止检查。那些忽略了代码的调用方什么都不用加，而这常常是一个你应当在提交中提及的缺陷修复。
4. **如果有许多调用方，就分阶段进行迁移。** Fowler 的方法是创建一个会抛出异常的新函数，用旧函数来实现它，或者反过来，一次一个地迁移调用方，并在旧函数没有调用方剩下时删除它。每迁移一个调用方之后都运行测试。
5. **修改函数，让它在过去返回代码的地方抛出异常**，并修改它的返回类型，使它不再包含错误值。
6. **移除中间各层中的错误码检查**以及传播用的样板代码。
7. **编译并测试，**包括断言会以正确的类型和数据抛出异常的测试。

## 示例

一个仓库服务为一个订单行预留库存。原作者使用的是错误码，而调用方体现出了代价。

```typescript
const ERR_UNKNOWN_SKU = -1;
const ERR_INSUFFICIENT_STOCK = -2;
const ERR_WAREHOUSE_LOCKED = -3;

class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  /** Returns the remaining quantity, or a negative error code. */
  reserve(sku: string, quantity: number): number {
    if (this.locked) return ERR_WAREHOUSE_LOCKED;
    const available = this.onHand.get(sku);
    if (available === undefined) return ERR_UNKNOWN_SKU;
    if (available < quantity) return ERR_INSUFFICIENT_STOCK;
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

function reserveOrder(inventory: Inventory, lines: OrderLine[]): number {
  for (const line of lines) {
    const result = inventory.reserve(line.sku, line.quantity);
    if (result < 0) return result; // propagate
  }
  return 0;
}

function placeOrder(inventory: Inventory, lines: OrderLine[]): string {
  const result = reserveOrder(inventory, lines);
  if (result === ERR_INSUFFICIENT_STOCK) return "Some items are out of stock.";
  if (result === ERR_WAREHOUSE_LOCKED) return "Ordering is paused, try again shortly.";
  return "Order placed.";
}
```

这里隐藏着三个缺陷和异味。`placeOrder` 忘记了 `ERR_UNKNOWN_SKU`，所以一个包含着一件不存在的商品的订单会报告“Order placed.”。`reserveOrder` 的存在部分是为了转发代码。而当库存耗尽时，没有人能说出是哪一个 SKU（库存单位）导致了它，或者有多少件可用，所以客户得到的是一条含糊的消息。还有第四个更微妙的问题，这项重构本身并不能解决它：当后面的一行失败时，前面的行仍然处于被预留的状态。异常会让在一个地方处理这个问题变得更容易，你马上就会看到。

库存短缺是异常的吗？在这项业务中，店面在显示结账按钮之前会检查可用性，所以当 `reserve` 运行时，短缺意味着与另一位买家发生了竞争，或者出现了一个数据问题。它很罕见，而直接调用方对此也无能为力。一个未知的 SKU 是一个编程错误或数据错误。一个被锁定的仓库是一种运营状况。三者都符合条件。

**第 1 步：定义异常类型，**携带处理器所需要的数据。

```typescript
export class ReservationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class UnknownSkuError extends ReservationError {
  constructor(readonly sku: string) {
    super(`Unknown SKU ${sku}`);
  }
}

export class InsufficientStockError extends ReservationError {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
  }
}

export class WarehouseLockedError extends ReservationError {
  constructor() {
    super("Warehouse is locked for stocktake");
  }
}
```

一个共同的基类让调用方可以用一次 `instanceof` 检查捕获整个家族，而特定的处理器仍然可以区分各种情况。根据 `new.target` 设置 `name`，会为每一个子类提供可读的日志输出。

**第 2 步：抛出异常，而不是返回代码。** 返回类型现在只意味着一件事情：剩余的数量。

```typescript
class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  reserve(sku: string, quantity: number): number {
    if (this.locked) throw new WarehouseLockedError();
    const available = this.onHand.get(sku);
    if (available === undefined) throw new UnknownSkuError(sku);
    if (available < quantity) throw new InsufficientStockError(sku, quantity, available);
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }

  release(sku: string, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }
}
```

**第 3 步：移除转发，并在你能够采取行动的地方处理失败。** 中间的函数不再转发任何东西。它获得了它一直都需要的回滚，因为一个 `catch` 给了它一个撤销部分工作的地方。

```typescript
function reserveOrder(inventory: Inventory, lines: readonly OrderLine[]): void {
  const reserved: OrderLine[] = [];
  try {
    for (const line of lines) {
      inventory.reserve(line.sku, line.quantity);
      reserved.push(line);
    }
  } catch (error) {
    for (const line of reserved) inventory.release(line.sku, line.quantity);
    throw error;
  }
}

function placeOrder(inventory: Inventory, lines: readonly OrderLine[]): string {
  try {
    reserveOrder(inventory, lines);
    return "Order placed.";
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return `Sorry, only ${error.available} of ${error.sku} left.`;
    }
    if (error instanceof WarehouseLockedError) {
      return "Ordering is paused, try again shortly.";
    }
    throw error; // unknown SKU and anything unexpected go to the global handler
  }
}
```

以及用法：

```typescript
const inventory = new Inventory({ "MUG-01": 5, "TEA-07": 1 });

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }, { sku: "TEA-07", quantity: 3 }]));
// "Sorry, only 1 of TEA-07 left."  (the two mugs were released)

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }]));
// "Order placed."

placeOrder(inventory, [{ sku: "MUG-99", quantity: 1 }]);
// throws UnknownSkuError: Unknown SKU MUG-99, instead of silently succeeding
```

注意 `catch (error)`。在 TypeScript 的 `strict` 标志之下，`useUnknownInCatchVariables` 会让 `error` 的类型为 `unknown`，所以你必须在读取字段之前用 `instanceof` 收窄它。这是一项特性：JavaScript 可以抛出任何东西，而编译器强制你进行检查。还要注意最后的 `throw error`。捕获每一个异常并返回一个友好的字符串，会重新引入你刚刚消除的那种悄无声息的失败。

当把一个低层错误包装在一个领域错误之中时，把它作为原因传进去（`new ReservationError("…", { cause: error })`）。从 ES2022 起可用的标准 `Error` 的 `cause` 选项，会为调试保留原始的栈。

## 何时使用

- **当调用方经常忘记检查代码时。** 如果你发现哪怕只有一个调用方忽略了一次失败，这个 API 就太容易被误用了。
- **当失败很罕见、而直接调用方无法修复它时。** 一个缺失的配置文件、一条损坏的记录、一个丢失的连接、一个被违反的不变式：这些都应当停止操作，并到达一个能够记录、重试或报告的处理器。
- **当好几个层次除了转发代码之外什么都不做时。** 异常会跳过那些层次，并删除样板代码。
- **当错误值与有效的结果相冲突时。** 如果 `-1`、`0` 或 `null` 也可能是一个合法的答案，返回类型就是有歧义的。
- **当处理器需要细节时。** 一个异常对象携带着有类型的字段和一份栈追踪；一个整数则没有。

## 何时不使用

- **当失败是一种普通的、预期中的结果时。** “没有使用该电子邮件的用户”、“优惠券已过期”和“表单字段无效”是业务结果，而不是异常。用一个[结果类型](../结果类型/)、一个诸如 `{ ok: true; value } | { ok: false; reason }` 之类的联合类型，或者一个由类型系统追踪的 `undefined`，明确地返回它们。为它们抛出异常就是[用异常控制流程](../用异常控制流程/)。
- **当调用方可以廉价地先进行检查时。** 如果 `inventory.has(sku)` 能回答这个问题，那么让调用方在调用之前进行测试（Fowler 的以预先检查取代异常），比抛出并捕获更简单。
- **当每一个调用方都必须处理失败、而编译器应当强制这一点时。** TypeScript 没有受检异常：一个函数的签名不会声明它抛出什么。如果忘记处理一种失败会是一个严重的缺陷，那么一个 Result 类型会把它变成签名的一部分，而一个异常做不到这一点。
- **在一条失败很频繁的热点路径上。** 创建一个 `Error` 会捕获一份栈追踪，这比返回一个值的代价高得多。对于一个会拒绝大部分输入的解析器来说，代码或结果会更好。
- **跨越进程或语言边界时。** 一个 HTTP API、一个消息队列或者一个命令行工具，无法向它的调用方抛出异常。在那里，状态码和退出码才是正确的契约；在边界上把异常转换为代码，并在另一边再转换回来。
- **当存在一个合理的默认值时。** 如果“没有折扣”或“访客”是一个完全没问题的答案，就返回一个特例值，而不是报告失败。参见[引入特例](../引入特例/)。

## 逆向重构

*Refactoring* 的第 1 版中没有以这个名称命名的逆操作，但如今在 TypeScript 代码库中，朝另一个方向移动是很常见的。当你发现一个被抛出的异常实际上是一个调用方总是会捕获的例行结果时，就用一个返回的[结果类型](../结果类型/)取代这个异常，或者用一项由调用方先运行的预先检查来取代它。两个方向的检验标准是一样的：这种失败对于调用这个函数的代码来说有多令人意外？

## 相关模式

- [结果类型](../结果类型/)：主要的替代方案，让失败成为一个明确的、有类型的返回值；对于预期中的失败更好。
- [用异常控制流程](../用异常控制流程/)：如果你把这项重构应用于普通的结果，就会制造出的反模式。
- [错误隐藏](../错误隐藏/)：被忽略的错误码以及过于宽泛的 `catch` 块会变成的东西。
- [快速失败](../快速失败/)：异常所支持的原则，在出现无效状态的第一个迹象时就停下来。
- [引入特例](../引入特例/)：当“失败”有一个合理的默认值时，返回一个代表它的对象，而不是报告一个错误。
- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：一个既改变状态又报告代码的 `reserve` 做了两件事情；把它们分开常常会澄清哪些失败是异常的。
- [引入断言](../引入断言/)：对于在正确的代码中永远不应该发生的条件，一个断言比一个领域异常更直接地记录了这个假设。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Error Code with Exception，与 Replace Exception with Test 并列。
- Martin Fowler，“Replace Error Code with Exception”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceErrorCodeWithException.html>
- Martin Fowler，“Replace Exception with Precheck”，Refactoring 目录，refactoring.com。当一种失败并非异常时应当使用的手法。<https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler，“Replacing Throwing Exceptions with Notification in Validations”，martinfowler.com，2014 年。为什么验证失败不应该是异常。<https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 10 章“Exceptions”，包括只把异常用于异常情况的建议。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。由 Michael Feathers 撰写的第 7 章“Error Handling”，主张使用异常而不是返回码。
- Steve Klabnik 和 Carol Nichols，*The Rust Programming Language*，第 9 章“Error Handling”。一门把可恢复的错误（`Result`）与不可恢复的错误（`panic!`）区分开来的语言，为这一决策提供了一个有用的模型。<https://doc.rust-lang.org/book/ch09-00-error-handling.html>
- MDN Web Docs，“Error: cause”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause>
- TypeScript 文档，“useUnknownInCatchVariables”。<https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables>
- Wikipedia，“Exception handling”。<https://en.wikipedia.org/wiki/Exception_handling>
