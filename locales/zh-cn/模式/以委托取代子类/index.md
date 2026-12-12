---
title: 以委托取代子类
slug: 以委托取代子类
category: refactorings
kind: refactoring
summary: 把一个子类的行为搬移到一个由原来的超类持有的独立委托对象之中，使变化可以在运行时改变，并且可以与其他变化相组合。
aliases:
  - 以委托取代子类
  - Replace Subclass with Delegate
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
related:
  - 以委托取代超类
  - 组合优于继承
  - 委托
  - 以子类取代类型码
  - 以工厂函数取代构造函数
  - 搬移函数
  - 策略模式
  - 状态模式
---
# 以委托取代子类

## 概要

以委托取代子类取出一个子类所增加或覆写的行为，并把它搬移到一个独立的对象之中，也就是委托对象，由超类在一个字段中持有它。过去作为子类被创建的实例，现在作为附带着一个委托对象的超类被创建。变化不再是关于一个对象的类的一个固定事实，而是变成了一个你可以替换、添加或组合的部件。Martin Fowler 在 *Refactoring* 第 2 版（2018 年）中加入了它；它是[以委托取代超类](../以委托取代超类/)在子类一侧的对应手法。

## 动机

子类化是表达“这些对象的行为与那些对象相似，除了这一点之外”最直接的方式。它写起来很快，读起来也很容易。它也有三个局限，会随着一个系统的成长而显现出来：

- **你只能得到一个维度。** 一个类只能通过继承在一件事情上有所变化。如果订单既因配送速度而异，又因是否是礼品而异，子类会给你 `ExpressOrder`、`GiftOrder`，然后是 `ExpressGiftOrder`。每一个新的维度都会让类的数量成倍增加。
- **一个对象无法改变它的类。** 如果一位客户在下单之后把一个标准订单升级为加急订单，这个订单对象无法变成一个 `ExpressOrder`。你将不得不构建一个新的对象，并重定向所有指向旧对象的东西。
- **耦合很紧密。** 一个子类可以看到它的父类受保护的内部细节，并会受到对它们的每一次修改的影响。这就是[脆弱基类问题](https://en.wikipedia.org/wiki/Fragile_base_class)。

[委托](../委托/)解决了所有这三个问题。宿主对象持有一个对委托对象的引用，并把变化的行为转发给它。委托对象可以在运行时被替换，一个宿主可以为好几个维度持有好几个委托对象，而宿主与委托对象之间的接口是明确的。这是四人帮的建议“优先使用对象组合，而不是类继承”的实践形式，在[组合优于继承](../组合优于继承/)中有所讨论。

Fowler 的立场是平衡的，值得重述：他并没有说继承是错误的。他常常从一个子类开始，因为它很简单，而当上述局限之一开始造成痛苦时，再使用这项重构。知道这一手法的存在并且它是机械性的，正是让从继承开始变得安全的原因。

**这与以委托取代超类有何不同。** 在这里，*子类*是你要移除的部分：父类保留下来，并获得一个承载着变体行为的委托对象。在[以委托取代超类](../以委托取代超类/)中，*超类*是你要移除的部分：子类不再继承，而是改为持有原来的父类的一个实例。当继承是一种良好的“是一种”关系、但过于僵化时，使用这一项；当继承从一开始就不是一种真正的“是一个”关系时，使用另一项。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一个改变行为的步骤之后都进行测试。

1. **包装构造过程。** 如果子类构造函数有许多调用方，就应用[以工厂函数取代构造函数](../以工厂函数取代构造函数/)，使决定构建哪一个种类的逻辑发生在一个地方。
2. **创建一个空的委托类。** 它的构造函数接收子类特定的数据，并且通常还接收一个指向宿主（原来的超类）的反向引用。
3. **向超类添加一个字段**来持有委托对象。一开始它是可选的：不存在意味着“标准行为”。
4. **让子类的创建初始化委托对象。** 在工厂（或子类构造函数）中，创建委托对象，并把它存储在新的字段之中。
5. **选择一个子类方法，并用[搬移函数](../搬移函数/)把它搬移到委托对象之中。** 把子类方法留在原处，让它转发给委托对象，使目前还不会有任何东西坏掉。
6. **搬移或引用这个方法所需要的数据。** 只属于子类的数据搬移到委托对象之中。属于宿主的数据通过反向引用来访问。
7. **搬移转发逻辑。** 如果类之外的调用方使用了这个方法，就把分派逻辑放进超类方法之中，并用一项对委托对象的检查进行守护：如果有委托对象，就询问它；否则就运行标准行为。移除子类的版本。
8. **测试，并重复第 5 到第 7 步**，直到子类不再持有任何东西。
9. **用超类的构造加上一个委托对象取代子类的构造**，然后删除子类。

如果第 7 步中的守护检查越来越多，一种常见的后续做法，是给每一个宿主都配上一个委托对象，包括一个“标准”委托对象，并把这些委托对象变成一个它们自己的小型层次结构。这会通过[以多态取代条件表达式](../以多态取代条件表达式/)消除那些 `if (this.delegate)` 检查。Fowler 也展示了这种变体。注意你到那时已经构建出了什么：继承又回来了，但它位于一个小而专注的委托类型之上，而不是位于主要的领域类之上。

## 示例

一家网上商店把加急订单建模为一个子类。

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Order {
  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    return this.subtotalCents() >= 5_000 ? 0 : 599;
  }

  estimatedDelivery(): Date {
    return new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}

export class ExpressOrder extends Order {
  constructor(id: string, lines: readonly OrderLine[], placedAt: Date, readonly cutoffHourUtc = 14) {
    super(id, lines, placedAt);
  }

  override shippingCents(): number {
    return super.shippingCents() + 1_500;
  }

  override estimatedDelivery(): Date {
    const days = this.placedAt.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(this.placedAt.getTime() + days * DAY_MS);
  }
}

const order = new ExpressOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
```

产品部门现在想要两样东西。客户应当可以在结账之后从订单页面升级为加急配送。而且礼品包装应当可以用于任何订单，无论是否加急。第一样在使用子类的情况下是不可能的；第二样会需要 `ExpressGiftOrder`。

**第 1 到第 4 步：一个工厂、一个委托类和一个字段。**

```typescript
export class ExpressDelivery {
  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}
}

export function createOrder(id: string, lines: readonly OrderLine[], placedAt: Date, express = false): Order {
  const order = new Order(id, lines, placedAt);
  if (express) order.upgradeToExpress();
  return order;
}
```

**第 5 到第 9 步：把行为搬移到委托对象之中。** 子类中的 `shippingCents` 调用了 `super`；在委托对象中，它改为把标准金额作为一个参数来接收，这可以防止委托对象为了一个宿主完全可以直接传递的东西而回头去访问宿主。`estimatedDelivery` 需要订单的 `placedAt`，它留在宿主之上，并通过反向引用来读取。

```typescript
export class ExpressDelivery {
  static readonly SURCHARGE_CENTS = 1_500;

  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}

  extendShipping(standardCents: number): number {
    return standardCents + ExpressDelivery.SURCHARGE_CENTS;
  }

  estimatedDelivery(): Date {
    const placed = this.host.placedAt;
    const days = placed.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(placed.getTime() + days * DAY_MS);
  }
}

export class Order {
  #express: ExpressDelivery | undefined;
  giftMessage: string | undefined;

  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  get isExpress(): boolean {
    return this.#express !== undefined;
  }

  upgradeToExpress(cutoffHourUtc = 14): void {
    this.#express = new ExpressDelivery(this, cutoffHourUtc);
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    const standard = this.subtotalCents() >= 5_000 ? 0 : 599;
    const shipping = this.#express ? this.#express.extendShipping(standard) : standard;
    return shipping + (this.giftMessage ? 350 : 0);
  }

  estimatedDelivery(): Date {
    return this.#express?.estimatedDelivery() ?? new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}
```

`ExpressOrder` 不见了。用法现在涵盖了这两项新需求，而没有任何新的类：

```typescript
const order = createOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
console.log(order.shippingCents(), order.estimatedDelivery().toISOString()); // 599, five days out

order.upgradeToExpress(); // customer clicks "Upgrade" after checkout
order.giftMessage = "Happy birthday, Sam!";
console.log(order.isExpress, order.shippingCents(), order.estimatedDelivery().toISOString()); // true, 2449, next day
```

在这里，礼品选项被作为普通的数据添加到了 `Order` 之上，因为它很小。如果它长出了它自己的规则（包装材料、单独的装箱单、配送限制），它就可以成为第二个委托对象。每一个维度都有它自己的委托对象，而它们会组合起来，而不是让子类成倍增加。

也要注意代价。`Order` 现在包含了子类版本所不需要的分派逻辑（`this.#express ? ... : ...`）；继承过去会免费完成那种分派。而读者必须查看两个类，才能看出一个加急订单的行为方式，这在以前也是如此，但现在这个联系是一个字段，而不是一个 `extends`。这些就是你为了换取灵活性而接受的权衡。

## 何时使用

- **当一个对象需要在它的生命周期中改变它的变体时。** 升级、降级、晋升、状态改变：一个委托对象可以被替换；一个类不能。
- **当对象沿着不止一个维度变化时。** 每个维度一个委托对象，避免了子类的组合爆炸。
- **当子类严重依赖于父类的内部细节时。** 把行为搬移到一个委托对象之中，会强制在两者之间建立一个明确的接口，并减少脆弱基类造成的破坏。
- **当这个类需要把它唯一的继承位置用于其他事情时。** 例如，一个框架基类，或者另一个不同的、更重要的变化维度。
- **当你想要孤立地测试变体行为时。** 一个委托对象可以用一个简单的宿主桩来构造和测试。

## 何时不使用

- **当变化在创建时就固定下来、并且只有一个维度时。** 一个子类更简单，而且继承会替你处理分派。不要提前支付委托的代价。
- **当子类持有的东西非常少时。** 如果子类只在一个常量上有所不同，那么[移除子类](../移除子类/)是一个比构建一个委托对象更小的步骤。
- **当子类关系根本就不是“是一种”时。** 如果子类继承父类只是为了借用它的代码，那么问题出在父类身上；使用[以委托取代超类](../以委托取代超类/)。
- **当委托对象几乎需要宿主的一切时。** 一个为了每一个字段都要回调它的宿主的委托对象，是以一种新形式出现的[依恋情结](../依恋情结/)。重新考虑这种拆分。
- **当对性能敏感的代码依赖于单态调用时。** 这在 TypeScript 应用程序代码中很少见，但在一个紧凑的循环中，每次调用多一跳可能会有影响。先进行度量。

## 逆向重构

*Refactoring* 的第 2 版没有列出直接的逆操作。要回退，就用[以子类取代类型码](../以子类取代类型码/)的做法，把委托对象的方法搬移到一个新的子类之中，并把委托对象是否存在当作类型码。第 1 版中的 Replace Delegation with Inheritance（以继承取代委托）针对的是超类一侧的关系，并在第 2 版中被删除了。

## 相关模式

- [以委托取代超类](../以委托取代超类/)：镜像手法，移除一个不恰当的超类，而不是一个僵化的子类。
- [组合优于继承](../组合优于继承/)：这项重构付诸实践的设计原则。
- [委托](../委托/)：把工作转发给一个被持有对象的底层机制。
- [策略模式](../策略模式/)：委托对象常常会变成一个策略，尤其是一旦还存在一个“标准”委托对象时。
- [状态模式](../状态模式/)：当委托对象随着对象在一个生命周期中推进而改变时，它就是状态模式。
- [以子类取代类型码](../以子类取代类型码/)：它的间接变体从一个类型字段出发，到达了类似的形态。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：第一步，把创建集中起来。
- [搬移函数](../搬移函数/)：被反复使用、用来把方法搬进委托对象之中的手法。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”引入了以委托取代子类。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Subclass with Delegate”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceSubclassWithDelegate.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。“优先使用对象组合，而不是类继承”这条原则，以及状态模式和策略模式。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Favor composition over inheritance”这一条解释了转发以及子类化的脆弱性。
- Leonid Mikhajlov 和 Emil Sekerinski，“A Study of the Fragile Base Class Problem”，载于 *ECOOP'98: Object-Oriented Programming*，Lecture Notes in Computer Science 第 1445 卷，Springer，1998 年。
- Henry Lieberman，“Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems”，载于 *OOPSLA '86 Proceedings*，ACM，1986 年。一份把委托作为类继承的替代方案的早期论述。
- Wikipedia，“Composition over inheritance”。<https://en.wikipedia.org/wiki/Composition_over_inheritance>
- Wikipedia，“Delegation (object-oriented programming)”。<https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)>
