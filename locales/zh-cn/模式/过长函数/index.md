---
title: 过长函数
slug: 过长函数
category: code-smells
kind: code-smell
summary: 一个做了太多事情、跨越了太多细节层次的函数，以至于你不读完每一行就看不出它做了什么。
aliases:
  - 过长函数
  - 过长方法
  - Long Method
tags:
  - readability
  - refactoring
  - maintainability
  - complexity
related:
  - 提炼函数
  - 拆分阶段
  - 分解条件表达式
  - 以查询取代临时变量
  - 以命令取代函数
  - 过大的类
  - 箭头型代码
  - 条件复杂度
---
# 过长函数

## 概要

过长函数把许多步骤、决策和细节层次塞进了一个函数体之中。要了解它做了什么，你必须把它全部读完；要修改其中一个步骤，你必须理解它如何通过共享的局部变量与其他步骤相互作用。*Refactoring* 的第 1 版把这种异味称为“Long Method”（过长方法）；第 2 版把它重命名为“Long Function”（过长函数），以涵盖任何可调用的东西。Fowler 的建议不是“让函数保持在 N 行以下”，而是“把意图与实现分开”：每当你觉得需要解释一段代码做了什么时，就把那段代码放进一个以这个解释来命名的函数之中。

## 症状

- 你必须滚动屏幕才能看到整个函数，或者你在编辑器中折叠一些区域来浏览它。
- 注释充当了小节标题：`// validate`、`// compute totals`、`// send email`。
- 许多局部变量在顶部被声明，并在整个函数中被重新赋值。
- 条件和循环层层深入地嵌套，常常还带有提前的 `continue` 和 `break` 语句。
- 函数的名称很含糊（`process`、`handle`、`run`），因为没有一个精确的名称能涵盖它所做的一切。
- 这个函数的测试需要精心的设置和许多用例，却仍然遗漏了一些分支。
- 合并冲突集中在这个函数上，因为每一个功能都会触及它。
- lint 工具发出抱怨：很高的[圈复杂度](https://en.wikipedia.org/wiki/Cyclomatic_complexity)，或者诸如 ESLint 的 `max-lines-per-function` 和 `complexity` 之类的规则被触发。

## 危害

长度本身只是一个替代指标。造成伤害的是长度通常所附带的那些东西。

- **混杂的抽象层次。** 函数在相邻的几行之间从“为订单预留库存”跳到“为第 3 行构建 SQL 字符串”。你的大脑必须不断地切换缩放比例，于是你丢失了整体的脉络。
- **共享的可变局部变量。** 一个在第 12 行被赋值、在第 40 行被修改、在第 85 行被读取的变量，是函数中三个部分之间的一种看不见的依赖。你无法在不追踪其他部分的情况下安全地修改其中任何一个。
- **难以测试。** 你无法在不同时设置验证、库存、支付和电子邮件的情况下测试定价这个步骤。所以人们测试得更少，或者只通过缓慢的端到端路径进行测试。
- **难以复用。** 埋在中间的税费计算无法从任何其他地方被调用，所以它被复制了（参见[重复代码](../重复代码/)）。
- **变更磁铁。** 因为一切都住在一个地方，每一次修改都会去到那里，而函数不断地膨胀。过长的函数很少会自己变短。
- **糟糕的名称。** 一个做了六件事情的函数不可能有一个准确而简短的名称，所以它最终得到了一个含糊的名称（[神秘命名](../神秘命名/)）。

小的函数也有代价：你必须跳转到它们的定义。Fowler 在他的“FunctionLength”文章中的论点是，有了好的名称，你很少需要这样做，因为名称告诉了你函数体做了什么。这只有在名称起得好的时候才行得通。

## 成因

- **添加比重新组织更容易。** 一个新的需求到来了；放置它最容易的地方，就是在已经处理这个流程的函数里再加几行。如此重复两年。
- **过程式的习惯。** 以从上到下的脚本方式写成的代码，就像在[事务脚本](../事务脚本/)中那样，往往会随着业务规则的数量而线性增长。
- **对性能的担忧。** 一些开发者因为担心开销而避免函数调用。在现代的运行时中，对于几乎所有的业务代码来说，一次函数调用的成本都可以忽略不计。
- **害怕破坏东西。** 没有测试时，提取一个函数让人感觉有风险，所以人们往已有的东西上添加。
- **共享的局部状态。** 当许多步骤读写同样的局部变量时，提取任何一个步骤都意味着要传递许多参数，这让人感觉比保持原样更糟。这是可以解决的（参见下面的重构手法），但它确实是一种阻碍。

## 示例

下面是一个小型电子商务后端中的下单处理程序。按照业界的标准，它并不极端，而这正是要点所在：像这样的函数随处可见。

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  // validate
  if (req.lines.length === 0) return { ok: false, error: "Cart is empty" };
  for (const line of req.lines) {
    if (line.quantity <= 0 || !Number.isInteger(line.quantity)) {
      return { ok: false, error: "Invalid quantity for " + line.sku };
    }
  }
  const customer = await deps.customers.findById(req.customerId);
  if (!customer) return { ok: false, error: "Unknown customer" };

  // price
  let subtotal = 0;
  for (const line of req.lines) {
    const product = await deps.catalog.findBySku(line.sku);
    if (!product) return { ok: false, error: "Unknown product " + line.sku };
    let price = product.priceCents;
    if (customer.tier === "member" && product.memberDiscountEligible) {
      price = Math.round(price * 0.9);
    }
    subtotal += price * line.quantity;
  }
  let shipping = subtotal >= 7500 ? 0 : 499;
  if (req.shippingAddress.country !== "US") shipping += 1500;
  const tax = Math.round(subtotal * (await deps.tax.rateFor(req.shippingAddress)));
  const total = subtotal + shipping + tax;

  // reserve stock
  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  // charge
  const charge = await deps.payments.charge(customer.paymentMethodId, total);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    return { ok: false, error: "Payment declined" };
  }

  // persist and notify
  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, subtotal, shipping, tax, total, chargeId: charge.id });
  await deps.email.send(customer.email, "Your order " + order.id, "Thanks! Total: $" + (total / 100).toFixed(2));
  return { ok: true, orderId: order.id };
}
```

注释暴露了问题：每一条注释都是一个等待诞生的函数名。定价部分还在循环中获取每一个产品，并内联地计算运费和税费，所以没有人能在不桩化六个依赖的情况下测试定价。下面是对每一个带注释的代码块应用[提炼函数](../提炼函数/)，并用[拆分阶段](../拆分阶段/)把纯粹的定价与副作用分开之后，同样的行为。

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  const validation = await validateRequest(req, deps);
  if (!validation.ok) return validation;
  const { customer, products } = validation;

  const taxRate = await deps.tax.rateFor(req.shippingAddress);
  const pricing = priceOrder(req.lines, products, customer, req.shippingAddress, taxRate);

  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  const charge = await chargeOrRelease(customer, pricing.totalCents, reservation.id, deps);
  if (!charge.ok) return { ok: false, error: "Payment declined" };

  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, ...pricing, chargeId: charge.id });
  await sendConfirmation(customer, order.id, pricing.totalCents, deps);
  return { ok: true, orderId: order.id };
}

// Pure: no I/O, easy to test exhaustively.
export function priceOrder(
  lines: readonly OrderLine[],
  products: ReadonlyMap<string, Product>,
  customer: Customer,
  address: Address,
  taxRate: number,
): Pricing {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + unitPriceCents(products.get(line.sku)!, customer) * line.quantity,
    0,
  );
  const shippingCents = shippingFeeCents(subtotalCents, address);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
}

function unitPriceCents(product: Product, customer: Customer): number {
  const discounted = customer.tier === "member" && product.memberDiscountEligible;
  return discounted ? Math.round(product.priceCents * 0.9) : product.priceCents;
}

function shippingFeeCents(subtotalCents: number, address: Address): number {
  const base = subtotalCents >= 7500 ? 0 : 499;
  return address.country === "US" ? base : base + 1500;
}
```

现在，顶层函数读起来就像是处于同一个抽象层次上的一系列步骤。`priceOrder` 是一个[纯函数](../纯函数/)，你可以在几毫秒之内用普通的对象来测试它，而验证步骤会返回已加载的产品，所以定价不再在一个循环中进行 I/O。辅助函数 `validateRequest`、`chargeOrRelease` 和 `sendConfirmation` 以同样的方式被提取出来，这里没有展示。`priceOrder` 中的非空断言是安全的，因为验证已经确认了每一个 SKU 都存在；如果这种耦合让你感到不安，就让验证返回一个有类型的“已定价商品行”结构。

重构后的版本在总量上并没有变短。它更长了，因为每一个函数都有一个签名。收获在于，每一部分都可以被单独地阅读、命名、测试和修改。

## 有效的重构手法

- [提炼函数](../提炼函数/)：主力手法。Fowler 在 *Refactoring* 中指出，几乎在所有情况下，缩短一个函数都意味着应用这一个重构手法。把注释、循环体和条件分支作为候选来寻找。
- [以查询取代临时变量](../以查询取代临时变量/)：把临时变量变成小的函数，这消除了那些让提取变得别扭的共享局部变量。
- [引入参数对象](../引入参数对象/)和[保持对象完整](../保持对象完整/)：缩短那些提取原本会产生的参数列表。
- [以命令取代函数](../以命令取代函数/)：当局部变量纠缠得如此之深，以至于提取不切实际时，把函数变成一个用字段保存局部变量的对象，然后自由地提取方法。
- [分解条件表达式](../分解条件表达式/)：把一个复杂的 `if` 的条件和每一个分支提取为具名的函数。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当一个很长的 `switch` 按类型选择行为时。
- [拆分循环](../拆分循环/)：一个做了两件事情的循环变成两个循环，然后每一个都可以被提取出来。
- [拆分阶段](../拆分阶段/)：把一个计算分成若干阶段，例如“收集数据，然后计算，然后行动”，各阶段通过一个中间数据结构进行通信。

## 何时使用

在以下情况下，容忍一个过长的函数是合理的：

- 这个函数是一个由处于同一个抽象层次上的简单语句组成的扁平的线性序列，例如一个配置构建器、一个迁移脚本或者一张路由表。拆分它只会把一个列表打散。
- 它实现了一个众所周知的算法，而这个算法发表的形式就是一个单一的过程，拆分它会模糊它与参考文献之间的对应关系。
- 它是一个性能分析已经表明其结构很重要的热点内层循环。这在业务代码中很少见，并且应当有测量数据作为支撑。
- 一个大型的 `switch` 语句把许多情况一对一地映射到简单的结果上，而这种映射就是最清晰的形式。
- 它是一个一步一步地走过一个很长场景的测试，而每一步都是可读的。

John Ousterhout 的 *A Philosophy of Software Design* 是一个有用的平衡：他警告不要把函数拆分得如此之细，以至于每一部分都很浅，而读者必须在许多微小的函数之间拼凑出逻辑。目标是让每一个函数都在一个简单的名称背后隐藏相当数量的复杂性。

## 何时不使用

在以下情况下，把它拆开：

- 你需要注释来解释函数的各个部分做了什么。
- 函数混杂了不同的抽象层次，例如业务决策紧挨着字符串格式化或 SQL。
- 不同的部分因为不同的原因而变化，或者不同的人一直在编辑它的不同部分。
- 你无法在不设置所有其他部分的情况下测试其中一部分。
- 嵌套深到产生了[箭头型代码](../箭头型代码/)，或者条件逻辑已经变得难以理解（[条件复杂度](../条件复杂度/)）。
- 你正要给它再添加一个步骤。先提取，再添加。

## 相关模式

- [过大的类](../过大的类/)和[上帝对象](../上帝对象/)：高一个层次上的同样问题，做得太多的是一个类而不是一个函数。
- [箭头型代码](../箭头型代码/)：深度嵌套的条件，是过长函数内部的一种常见形态。
- [条件复杂度](../条件复杂度/)：不断增长、直到主导了一个函数的分支逻辑。
- [过长参数列表](../过长参数列表/)：天真地提取函数会产生过长的参数列表；这两种异味常常被一起修复。
- [神秘命名](../神秘命名/)：过长的函数往往有着含糊的名称，因为没有一个精确的名称合适。
- [事务脚本](../事务脚本/)：一个合理的模式，但如果放任不管，往往会产生过长的函数。
- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：重构后的示例所趋向的结构，纯粹的计算与 I/O 分离。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“FunctionLength”，martinfowler.com，2016 年。<https://martinfowler.com/bliki/FunctionLength.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 3 章“Functions”。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。
- Thomas J. McCabe，“A Complexity Measure”，载于 *IEEE Transactions on Software Engineering*，1976 年。圈复杂度的起源。
- ESLint，“max-lines-per-function”规则。<https://eslint.org/docs/latest/rules/max-lines-per-function>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
