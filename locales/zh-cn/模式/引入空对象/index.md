---
title: 引入空对象
slug: 引入空对象
category: refactorings
kind: refactoring
summary: 用一个有着同样接口、其方法执行中性的“什么都不做”的行为的对象，取代对一个缺失的协作者的重复检查，使调用方可以使用它而无需询问它是否存在。
aliases:
  - 引入 Null 对象
  - 引入空对象
  - Introduce Null Object
tags:
  - refactoring
  - null-handling
  - polymorphism
  - conditionals
related:
  - 空对象模式
  - 引入特例
  - 特例
  - 选项类型
  - 以多态取代条件表达式
  - 重复代码
  - 里氏替换原则
  - 告诉而非询问
---
# 引入空对象

## 概要

引入 Null 对象找出那些在每一次使用之前都会检查一个缺失的协作者（`null`、`undefined`、一个可选字段）的代码，并用一个实现了同样接口、在被调用时什么都不做或者返回一个中性值的对象取代那个缺失的值。调用方不再询问“它在那里吗？”，而只是调用它。这项重构出现在 Martin Fowler 的 *Refactoring* 第 1 版（1999 年）之中，并带着一份以模式为导向的逐步讲解再次出现在 Joshua Kerievsky 的 *Refactoring to Patterns*（2004 年）之中。它的结果是由 Bobby Woolf 最先撰写的[空对象模式](../空对象模式/)模式。*Refactoring* 的第 2 版把它推广为[引入特例](../引入特例/)；这个页面介绍的是范围更窄的经典形式，其中替代对象代表着“这里什么都没有”，而它的行为就是什么都不做。

## 动机

Tony Hoare 把他发明空引用称为他的“十亿美元错误”。一个[空指针](https://en.wikipedia.org/wiki/Null_pointer)是每一种引用类型的一个值，它不支持这个类型的任何操作，所以每一次使用都需要一个守卫。TypeScript 的 `strictNullChecks` 让那些守卫成为了强制性的，这比在运行时崩溃是一个巨大的改进。但它并没有减少守卫的数量。它只是确保你把它们全部都写出来。

这项重构针对的是一种特定的异味：同样的空值检查，后面跟着同样的默认行为，在许多调用点上重复出现。例如，一个订单可能有、也可能没有一张优惠券，而在订单被定价、显示、审计或导出的每一个地方，都有人写着：

- `const discount = order.coupon ? order.coupon.discountFor(subtotal) : 0;`
- `const label = order.coupon?.code ?? "None";`
- `if (order.coupon && order.coupon.isExpired(now)) { … }`

每一行都很小，也都是正确的。它们合在一起就是一种微妙的[重复代码](../重复代码/)：“没有优惠券意味着零折扣、标签为‘None’，并且永远不会过期”这一决定分散在了整个代码库之中。一个忘记了某个守卫的新调用方会崩溃，或者在使用可选链的情况下，会在本该是一个数字的地方悄无声息地产生 `undefined`。而当业务部门决定“没有优惠券”应当显示一个空字符串而不是“None”时，你就要搜寻每一个选择了这个默认值的地方。

一个 Null 对象把那个决定收集到一个类之中。`NoCoupon` 对 `discountFor` 回答零，对 `code` 回答“None”，对 `isExpired` 回答 `false`。调用方相信订单总是有一个优惠券对象，并按照[告诉而非询问](../告诉而非询问/)的原则告诉它要做什么，而不是先盘问它。

可选链（`?.`）和空值合并（`??`）有时被当作现代的替代方案提出来。它们让每一个守卫变得更短，这是受欢迎的，但它们把重复留在了原处：每一个调用点仍然在挑选它自己的默认值。如果默认值在各处都是一样的，那么一个 Null 对象是更好的修复方法。如果它们因调用点而异，可选链就如实地反映了这一点，而一个 Null 对象则会是错误的。

## 做法

这些步骤遵循 Fowler 的第 1 版，并针对 TypeScript 做了调整，在 TypeScript 中，一个接口常常会取代子类。

1. **如果还没有接口，就为协作者提炼一个**，包含调用方所使用的操作。（在一个基于类的设计中，你可以改为创建子类，就像 Fowler 最初所做的那样。）
2. **创建实现了那个接口的 Null 类。** 给每一个方法中性的行为：对于命令什么都不做，对于查询返回零、一个空集合或者一个无害的默认值。只有当某个调用方确实需要区分时，才添加一个 `isNull` 属性。
3. **找到产生缺失值的地方**（构造函数、工厂、仓储查找、反序列化器），并让它们返回 Null 类的一个实例，而不是 `null` 或 `undefined`。修改字段或返回类型，使它不再是可选的。
4. **编译。** 在开启了 `strictNullChecks` 的情况下，编译器现在会标记出每一个已经变得不必要的可选链表达式和 `!== undefined` 检查，这给了你一份精确的待办清单。
5. **把每一个其默认值与 Null 对象的行为相匹配的守卫，替换为一次直接调用。** 每处理一组之后都运行测试。
6. **看一看剩下的守卫。** 如果一个调用方使用的默认值与 Null 对象不同，就判断是 Null 对象的行为是错误的，还是那个调用方确实有特殊的需求、应当保留一项显式的检查。
7. **如果 Null 类是无状态的，就共享这个实例。** 一个单一的冻结实例避免了不必要的分配，并让身份比较成为可能。

## 示例

一家网上商店为订单定价。优惠券是可选的，而每一个触及订单的模块都知道这一点。

```typescript
interface Coupon {
  readonly code: string;
  discountFor(subtotalCents: number): number;
  isExpired(now: Date): boolean;
}

class PercentOffCoupon implements Coupon {
  constructor(
    readonly code: string,
    private readonly percent: number,
    private readonly expiresAt: Date,
  ) {}

  discountFor(subtotalCents: number): number {
    return Math.round((subtotalCents * this.percent) / 100);
  }

  isExpired(now: Date): boolean {
    return now >= this.expiresAt;
  }
}

interface Order {
  id: string;
  subtotalCents: number;
  coupon?: Coupon;
}

function totalCents(order: Order, now: Date): number {
  const usable = order.coupon !== undefined && !order.coupon.isExpired(now);
  const discount = usable ? order.coupon!.discountFor(order.subtotalCents) : 0;
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon?.code ?? "None"}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon ? order.coupon.code : "None",
    discountCents: order.coupon?.discountFor(order.subtotalCents),
  };
}
```

三个函数，三种风格的守卫，一个编译器无法验证的非空断言（`!`），以及一个缺陷：对于没有优惠券的订单，`analyticsEvent` 会报告 `discountCents: undefined`，这会破坏一个对这个字段求和的仪表盘。

**第 1 步：创建 Null 类。** 接口已经存在，所以用中性的行为实现它。

```typescript
class NoCoupon implements Coupon {
  readonly code = "None";

  discountFor(_subtotalCents: number): number {
    return 0;
  }

  isExpired(_now: Date): boolean {
    return false;
  }
}

export const NO_COUPON: Coupon = Object.freeze(new NoCoupon());
```

对于没有优惠券的情况，“永远不会过期”是正确的答案吗？与领域专家一起把它想清楚。在这里，调用方唯一会问的问题是“我应该应用这张优惠券吗？”，而应用一个零折扣是无害的，所以 `false` 是可行的。如果某个调用方在 `isExpired` 为真时显示“你的优惠券已过期”，那么 Null 对象永远不会触发它是一件好事。

**第 2 步：让字段成为必需的，并在构建订单的地方提供 Null 对象。**

```typescript
interface Order {
  id: string;
  subtotalCents: number;
  coupon: Coupon;
}

function createOrder(id: string, subtotalCents: number, coupon?: Coupon): Order {
  return { id, subtotalCents, coupon: coupon ?? NO_COUPON };
}
```

剩下的那一个 `??` 位于边界之上，在那里，带有一张确实可选的优惠券的外部数据进入了领域。在内部的每一个地方，缺失都由一个对象来表示。

**第 3 步：移除守卫。** 当字段不再是可选的之后，编译器（以及一条诸如 typescript-eslint 的 `no-unnecessary-condition` 之类的代码检查规则）会指出每一个守卫。

```typescript
function totalCents(order: Order, now: Date): number {
  const { coupon } = order;
  const discount = coupon.isExpired(now) ? 0 : coupon.discountFor(order.subtotalCents);
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon.code}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon.code,
    discountCents: order.coupon.discountFor(order.subtotalCents),
  };
}
```

以及用法：

```typescript
const now = new Date("2026-11-27T12:00:00Z");
const blackFriday = new PercentOffCoupon("BF20", 20, new Date("2026-11-30T00:00:00Z"));

const withCoupon = createOrder("ORD-77", 8_000, blackFriday);
const without = createOrder("ORD-78", 8_000);

console.log(totalCents(withCoupon, now), receiptLine(withCoupon)); // 6400 "Coupon: BF20"
console.log(totalCents(without, now), receiptLine(without)); // 8000 "Coupon: None"
console.log(analyticsEvent(without)); // { orderId: "ORD-78", couponCode: "None", discountCents: 0 }
```

非空断言不见了，分析缺陷作为一个副作用被修复了，而下一位添加使用优惠券的功能的开发者不可能忘记一个守卫，因为没有任何东西需要守卫。

## 何时使用

- **当许多调用点检查同一个缺失的协作者、并且在它缺失时做同样的事情时。** 那种重复的默认行为正是 Null 对象所捕捉的东西。
- **当“缺失”有一种自然的“什么都不做”的行为时。** 一个丢弃消息的日志记录器、一个为零的折扣、一个忽略事件的事件监听器、一个空的权限集合。这些都是经典的用途。
- **当你想要一个无需分支的可选依赖时。** 在测试中或者在一个最小化的部署中，把一个 `NullLogger` 或 `NullMetrics` 传给一个组件，比让每一次调用都写成 `this.metrics?.increment(…)` 更干净。
- **当守卫总是被遗忘时。** 如果生产事故总是追溯到一个未经检查的 `undefined`，那么消除对检查的需要，比添加更多的检查更可靠。

## 何时不使用

- **当调用方需要不同的默认值时。** 如果一个调用方把缺失的优惠券当作零，而另一个调用方必须拒绝这个订单，那么 Null 对象就会隐藏一个属于每一个调用方的决定。保留显式的检查，或者用一个[选项类型](../选项类型/)来对缺失进行建模。
- **当缺失是一个错误时。** 结账时缺少支付方式应当停止操作，而不是悄无声息地什么都不做。在这里，一个 Null 对象会把一次响亮的失败变成一次安静的失败，这是[错误隐藏](../错误隐藏/)的一种形式。
- **当“缺失”的情况有着真正的行为、而不只是中性的行为时。** 一位仍然会得到一个默认计费套餐、一个访客名称和一组缩减的功能的未知客户，并不是一个 Null 对象；那是一个[特例](../特例/)。使用这项重构的推广形式[引入特例](../引入特例/)。
- **当只有一两个守卫时。** 单独一个 `?.` 比一个新的类更清晰。等到重复真正出现时再说。
- **当接口很大时。** 一个有二十个方法的接口的 Null 实现会招来错误，而接口上的每一个新方法也都必须被添加到 Null 类之中。考虑先收窄接口。
- **当对 Null 对象的查询没有诚实的中性答案时。** 如果 `NoCustomer.creditLimit` 可以合理地是零，也可以合理地是无穷大，那么任何选择都会误导某些调用方。那种歧义是一个迹象，表明缺失应当保持可见。

## 逆向重构

Fowler 和 Kerievsky 的目录中都没有命名的逆操作。要撤销这项重构，就让字段再次成为可选的，在产生 Null 对象的地方返回 `undefined`，并让编译器向你展示现在需要一个守卫的每一个调用点。当调用方最终被证明需要不同的默认值时，或者当 Null 对象开始积累它自己的条件逻辑时，你会这样做。

## 相关模式

- [空对象模式](../空对象模式/)：这项重构所产生的设计模式。
- [引入特例](../引入特例/)：第 2 版中的推广形式，针对带有真正行为、而不是“什么都不做”的行为的特殊值。
- [特例](../特例/)：Fowler 的企业模式，它涵盖了 Null 对象。
- [选项类型](../选项类型/)：在类型中保持缺失明确可见的替代方案，适用于调用方必须决定要做什么的情况。
- [以多态取代条件表达式](../以多态取代条件表达式/)：一般性的手法，这项重构是它的一个特例，其中空值检查就是那个条件判断。
- [重复代码](../重复代码/)：带有同样默认值的重复空值检查，就是这项重构所消除的重复。
- [里氏替换原则](../里氏替换原则/)：Null 对象必须遵守接口的契约，否则用它进行替换会破坏调用方。
- [告诉而非询问](../告诉而非询问/)：调用方不再询问一个协作者是否存在，而只是告诉它要做什么。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Introduce Null Object。
- Martin Fowler，“Introduce Special Case”，Refactoring 目录，refactoring.com。第 2 版中的推广形式，它把 Introduce Null Object 列为一个别名。<https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。包括带有逐步的、以模式为导向的讲解的 Introduce Null Object。<https://www.industriallogic.com/xp/refactoring/nullObject.html>
- Bobby Woolf，“Null Object”，载于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。最初的模式撰写。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。特例模式。<https://martinfowler.com/eaaCatalog/specialCase.html>
- Tony Hoare，“Null References: The Billion Dollar Mistake”，QCon London，2009 年。<https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- MDN Web Docs，“Optional chaining (?.)”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining>
- Wikipedia，“Null object pattern”。<https://en.wikipedia.org/wiki/Null_object_pattern>
