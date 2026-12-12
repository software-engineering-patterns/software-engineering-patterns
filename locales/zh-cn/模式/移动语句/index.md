---
title: 移动语句
slug: 移动语句
category: refactorings
kind: refactoring
summary: 在一个函数之内把一条语句或一组语句上移或下移，使一起工作的代码待在一起。
aliases:
  - 移动语句
  - 合并重复的条件片段
  - Consolidate Duplicate Conditional Fragments
tags:
  - refactoring
  - readability
  - functions
  - cohesion
related:
  - 提炼函数
  - 拆分循环
  - 搬移语句到函数
  - 搬移语句到调用者
  - 拆分阶段
  - 提炼变量
  - 过长函数
  - 可变数据
---
# 移动语句

## 概要

移动语句把一条语句，或者一小组连续的语句，移到同一个函数中的一个不同位置，而不改变这个函数所做的事情。目标是把一起工作的代码放在彼此旁边：一个在第一次使用之前才声明的变量，一项计算的各个步骤位于一个代码块之中，一个操作的各种副作用位于一个地方。它是一项很小的[重构](https://en.wikipedia.org/wiki/Code_refactoring)，也是让许多更大的重构成为可能的准备步骤，尤其是[提炼函数](../提炼函数/)。

## 动机

当相关的东西靠得很近时，代码更容易阅读。如果有五行代码接触同一个数据结构，而它们散布在四十行无关的工作之中，读者就必须把全部四十行都记在脑子里，才能看出那一个想法。把这五行滑到一起，想法就变得可见了，周围常常还会有一个空行，这强烈地暗示着它想要一个名称。

最常见的情况是声明。许多代码库，尤其是那些由接受 C 或 Pascal 训练的人编写的较老的代码库，会在函数的顶部声明每一个变量。等你读到使用 `discount` 的那一行时，你已经忘记了它从何而来，以及中间是否有什么东西修改了它。在第一次使用之前才声明一个变量，会缩短它的活跃范围，也就是读者必须追踪它的值的那一段代码。Steve McConnell 在 *Code Complete* 中提出了同样的论点：让对一个变量的各次引用之间的跨度保持很短，并让它的存活时间保持很短。

第二种情况是为提炼而对工作进行分组。你想把“为订单定价”抽取为它自己的函数，但定价的各行与一次库存调用和一条日志语句交错在一起。你无法提炼一段不连续的代码。先把定价的各行滑到一起，然后再提炼它们。Martin Fowler 的 *Refactoring* 第 2 版把移动语句放在“Moving Features”一章之中，与[搬移语句到函数](../搬移语句到函数/)和[搬移语句到调用者](../搬移语句到调用者/)放在一起，而那些重构也依赖于它：在把一条语句移进或移出被调用方之前，你要先把它滑到一次调用的旁边。

第三种情况是一个条件判断边缘的重复。如果一个 `if` 的两个分支都以同一条语句结尾，你可以把它从分支中滑出来，放在条件判断之后，于是重复就消失了。*Refactoring* 第 1 版为此有一个独立的条目，Consolidate Duplicate Conditional Fragments（合并重复的条件片段）。第 2 版把它并入了移动语句，这就是为什么那个名称作为一个别名出现在这里。

Kent Beck 的 *Tidy First?* 在它的好几种整理手法之下描述了同样的手法，包括“Reading Order”（阅读顺序）、“Cohesion Order”（内聚顺序）以及“Move Declaration and Initialization Together”（把声明与初始化放在一起）。词汇不同，动机相同：重新排列代码，使读者以最容易理解的顺序遇到它。

## 做法

滑动唯一困难的部分，是知道你是否被允许这样做。移动一条语句会改变求值的顺序，而每当一条语句通过[数据依赖](https://en.wikipedia.org/wiki/Data_dependency)或[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))依赖于另一条语句时，顺序就很重要。

1. **挑选代码片段及其目标位置。** 决定哪些语句要移动，以及它们要去哪里。通常目标是“就在第一次使用之前”或者“紧挨着做同样工作的其他行”。
2. **检查你会滑过的每一条语句是否存在干扰。** 如果以下任何一条成立，就放弃，或者滑动一段更短的距离：
   - 代码片段引用了一个在它的旧位置与新位置之间被声明或赋值的变量，而你正在把它移到那一点之前。
   - 两个位置之间的一条语句读取了代码片段所声明或赋值的一个变量，而你正在把代码片段移到它之后。
   - 两个位置之间的一条语句修改了代码片段所读取的某样东西，例如一个共享对象的一个属性。
   - 代码片段修改了中间的一条语句所读取的某样东西。
   - 代码片段和中间的一条语句都有着外部可见的副作用（网络调用、数据库写入、日志或审计条目、指标），而它们的相对顺序对函数之外的某个人很重要。
3. **剪切代码片段，并把它粘贴到目标位置。** 你的编辑器的“向上移动行”和“向下移动行”命令会让这件事变得很快，并让每一步都保持很小。
4. **运行测试。** 如果有任何失败，就撤销，并以更小的步骤进行滑动，直到你找到那条造成干扰的语句。

当代码遵循[命令查询分离](../命令查询分离/)时，干扰检查很容易：一个只计算并返回一个值的函数几乎可以滑过任何东西，因为它既不改变状态，也不依赖于隐藏的状态。当函数会修改它们的实参或共享对象时，检查就很困难，因为你必须阅读被调用方才能知道什么会改变。这种困难是[可变数据](../可变数据/)的代价之一，而 TypeScript 的 `readonly` 修饰符和 `const` 声明在这里会帮助你，因为它们让编译器可以证明一个值在两点之间无法改变。

异步代码值得多看一眼。每一个 `await` 都是其他工作可以运行的一个点，所以如果状态是在函数之外共享的，那么把一条语句滑过一个 `await` 可能会改变它所观察到的状态。

## 示例

下面是一家网上商店的一个下单函数。它能工作，但声明都聚集在顶部，库存预留在需要它之前很久就发生了，而定价计算被无关的工作分隔开了。

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Customer {
  id: string;
  region: string;
  loyaltyTier: "standard" | "gold";
  paymentMethodId: string;
}

interface Deps {
  ids: { next(): string };
  pricing: { forRegion(region: string): Promise<{ taxRate: number }> };
  inventory: {
    reserve(orderId: string, lines: readonly CartLine[]): Promise<{ id: string }>;
    release(reservationId: string): Promise<void>;
  };
  payments: {
    charge(
      methodId: string,
      amountCents: number,
      reference: string,
    ): Promise<{ ok: true; id: string } | { ok: false; reason: string }>;
  };
  audit: { record(event: string, data: Record<string, unknown>): void };
}

class PaymentDeclinedError extends Error {
  constructor(readonly orderId: string, readonly reason: string) {
    super(`Payment declined for order ${orderId}: ${reason}`);
  }
}

export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();
  const pricing = await deps.pricing.forRegion(customer.region);
  let discountCents = 0;
  const reservation = await deps.inventory.reserve(orderId, cart);

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  deps.audit.record("order.priced", { orderId, subtotalCents });
  if (customer.loyaltyTier === "gold") {
    discountCents = Math.round(subtotalCents * 0.05);
  }
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;

  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

你想把定价抽取为它自己的函数，但定价的各行并不连续。以小步进行滑动，每一步之后都运行测试。

**第 1 步：把折扣的声明向下滑到它第一次被使用的地方。** 在它的旧位置与新位置之间，没有任何东西读取或写入 `discountCents`，所以这次移动是安全的。一旦声明紧挨着位于 `if` 之上，你就可以看到这个变量在每一条路径上恰好只被赋值一次，所以它可以变成一个带有条件表达式的 `const`。最后的这个修改是一个小小的后续步骤，而不是滑动本身的一部分。

**第 2 步：把税率查找向下滑到税额计算的正上方。** `pricing` 只在一个地方被读取。这次查找是一个查询，没有对调用方来说重要的副作用，所以把它移过预留和小计是安全的。

**第 3 步：把审计记录滑到定价代码块的下方。** 它读取 `orderId` 和 `subtotalCents`，两者都已经被赋值了。它所滑过的语句只计算局部的值，所以它们读取的东西都没有改变。

**第 4 步：把预留向下滑到扣款的正前方。** 这是需要思考的一步。预留是一次带有可见效果的远程调用：库存在仓库系统中被保留下来。把它滑得更晚，意味着审计条目现在是在库存被预留之前、而不是之后写入的。这个函数中在失败分支之前没有任何东西读取 `reservation`，所以数据依赖没有问题。两个副作用的顺序才是问题所在。在这里，审计日志用于定价分析，没有人依赖于它相对于预留的顺序，所以这次滑动是可以接受的，而且它还有一个令人愉快的附带好处：库存现在被保留的时间更短了。在一个审计记录是精确操作顺序的合规记录的团队中，你会把预留留在原处。

滑动之后，函数读起来分成了三个清晰的段落：

```typescript
export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const pricing = await deps.pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;
  deps.audit.record("order.priced", { orderId, subtotalCents });

  const reservation = await deps.inventory.reserve(orderId, cart);
  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

定价段落现在是连续的，并且只有一个输出 `totalCents`，所以[提炼函数](../提炼函数/)是直截了当的：

```typescript
async function priceCart(
  cart: readonly CartLine[],
  customer: Customer,
  pricing: Deps["pricing"],
): Promise<{ subtotalCents: number; totalCents: number }> {
  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const { taxRate } = await pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * taxRate);
  return { subtotalCents, totalCents: subtotalCents - discountCents + taxCents };
}

// Usage inside placeOrder:
const { subtotalCents, totalCents } = await priceCart(cart, customer, deps.pricing);
deps.audit.record("order.priced", { orderId, subtotalCents });
```

每一次单独的移动都不算巧妙。合在一起，它们把一个你必须逐行追踪的函数，变成了一个读起来是“定价、预留、扣款”的函数，并在此过程中消除了一个可变变量。

## 何时使用

- **当一个变量在远离它第一次被使用的地方被声明时。** 把声明向下滑，使读者在它要紧的那一刻遇到它，也使工具和评审者可以看到它只被赋值一次。
- **当你想要提炼一个函数、而代码片段并不连续时。** 把相关的各行滑到一起，然后提炼。
- **当一个条件判断的两个分支都以同一条语句开头或结尾时。** 把共享的语句从分支中滑出来，并移除重复。
- **当一个函数的各个段落交错在一起时。** 按照各行所做的工作对它们进行分组，常常就足以让一个[过长函数](../过长函数/)变得可读，并向你展示函数的边界应该在哪里。
- **在搬移语句到函数或搬移语句到调用者之前。** 先把语句滑到调用的旁边，使移动变成一次简单的剪切和粘贴。
- **当一个资源在需要它之前很久就被获取时。** 把获取滑到更靠近它的使用之处，就像上面的预留那样，会缩短它被持有的时间。

## 何时不使用

- **当中间的一条语句有着顺序很重要的副作用时。** 重新排列两次写入、两次远程调用，或者一次写入和一条日志条目，即使没有任何变量把它们连接起来，也可能是一次真正的行为变更。如果你无法说服自己函数之外没有人在意这个顺序，就不要去动它。
- **当你无法判断一个被调用的函数会修改什么时。** 如果中间的一次调用接收一个共享对象，并且可能会修改它，那么把对那个对象的一次读取滑过这次调用就是一场赌博。先让被调用方的效果变得可见，或者使用[将查询函数和修改函数分离](../将查询函数和修改函数分离/)。
- **当顺序是为了性能或正确性而有意为之的时。** 提前发起一个缓慢的请求，使它与本地工作并行运行，或者以一个固定的顺序获取锁以避免死锁，都是代码待在它所在之处的好理由。留下一条简短的注释，使下一个人不会去滑动它。
- **当你要滑过一个会让其他代码接触到共享状态的 `await` 时。** 语句在另一侧可能会观察到不同的值。除非状态是局部的，否则就把它留在原处。
- **当没有测试、而代码中充满了修改时。** 干扰检查依赖于知道每一条语句读取和写入了什么。没有测试，又有着大量共享的可变状态，风险就会超过可读性上的收益。先添加特征测试。
- **当滑动在没有人修改的代码中只是表面上的美化时。** 在一个稳定的模块中重新排列代码行，会在版本控制历史中制造波动，却对任何人都没有帮助。作为你本来就在进行的修改的一部分来进行滑动。

## 逆向重构

移动语句是它自己的逆操作。如果一次滑动让事情变得更糟，就把代码片段滑回去。同样的干扰规则在两个方向上都适用。

## 相关模式

- [提炼函数](../提炼函数/)：移动语句最常为之做准备的重构，它通过让一段代码变得连续来做到这一点。
- [拆分循环](../拆分循环/)：在拆分了一个循环之后，你通常会把每一个新的循环滑到使用它的结果的代码旁边。
- [搬移语句到函数](../搬移语句到函数/)：把一条语句滑到一次调用的旁边，然后把它移进被调用方之中。
- [搬移语句到调用者](../搬移语句到调用者/)：相反的方向，在把一条语句滑到函数体的边缘之后，把它从一个函数中移出去。
- [拆分阶段](../拆分阶段/)：滑动和提炼所朝向的一种更大的重组，把计算与效果分开。
- [提炼变量](../提炼变量/)：一旦相关的各行待在一起，为中间值命名就变得更容易了。
- [过长函数](../过长函数/)：滑动有助于把它拆分为具名段落的异味。
- [可变数据](../可变数据/)：让滑动变得有风险的异味，因为隐藏的写入会造成隐藏的依赖。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 8 章“Moving Features”描述了移动语句及其做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Slide Statements”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/slideStatements.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。包含 Consolidate Duplicate Conditional Fragments，第 2 版把它并入了移动语句。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。“Reading Order”、“Cohesion Order”和“Move Declaration and Initialization Together”整理手法是从一个不同角度看待的同一种手法。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 10 章“General Issues in Using Variables”论证了让变量的跨度和存活时间保持很短。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。让代码处于测试之下、从而使重新排序变得安全的技术。
- Wikipedia，“Data dependency”。<https://en.wikipedia.org/wiki/Data_dependency>
- Wikipedia，“Code refactoring”。<https://en.wikipedia.org/wiki/Code_refactoring>
