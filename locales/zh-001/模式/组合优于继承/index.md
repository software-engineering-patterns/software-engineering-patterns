---
title: 组合优于继承
slug: 组合优于继承
category: principles
kind: principle
summary: 优先通过组合相互持有引用的小对象来构建行为，而不是扩展类，并把继承留给真正的、稳定的“是一个”关系。
aliases:
  - 合成复用原则
  - 优先使用组合而非继承
  - Composite Reuse Principle
  - Favor composition over inheritance
tags:
  - object-oriented-design
  - reuse
  - coupling
  - delegation
related:
  - 策略模式
  - 装饰器模式
  - 以委托取代子类
  - 以委托取代超类
  - 里氏替换原则
  - 被拒绝的遗赠
  - 溜溜球问题
  - 模板方法模式
---
# 组合优于继承

## 概要

组合优于继承说的是，当你想要复用或改变行为时，通常应当给一个对象一个指向提供该行为的另一个对象的引用，而不是让它成为一个子类。继承把一个子类与它父类的实现耦合在一起，在编译时就固定了这种关系，并迫使每一种变化都挤进同一个层次结构中。组合让各个部分保持独立，让你可以在运行时替换它们，并让你可以自由地组合各种变化。对于那些为扩展而设计的、真正的子类型关系，继承仍然是正确的工具。

## 表述

权威的措辞出自“四人帮”（Gang of Four）Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides 所著的 *Design Patterns: Elements of Reusable Object-Oriented Software*（1994 年）：

> 优先使用对象组合，而不是类继承。

Joshua Bloch 把同样的观点作为 *Effective Java* 中一个条目的标题：“优先使用组合而非继承”（第二版中的第 16 条，第三版中的第 18 条）。两者用的都是“优先”，而不是“总是”。这条原则是一种默认选择，而举证的责任落在继承一方。

## 起源

这场争论与面向对象编程一样古老。Simula 和 Smalltalk 把[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))作为招牌特性，早期的面向对象设计常常把深层的类层次结构当作复用的主要载体。到了 1980 年代后期，实践者们已经看到了代价：难以修改的层次结构、在父类改变时会出错的子类，以及继承了它们并不想要的方法的类。

四人帮区分了两种复用。通过继承进行的“白盒复用”让子类可以看到并依赖于它父类的内部。通过组合进行的“黑盒复用”让对象只能通过接口相互使用。他们注意到，继承是在编译时静态定义的，并且由于它把子类暴露于父类的实现细节之下，人们常说它破坏了封装。他们的许多模式，包括[策略模式](../策略模式/)、[装饰器模式](../装饰器模式/)、桥接和状态，都是把组合应用于那些否则会为每一种组合产生一个子类的问题。

Leonid Mikhajlov 和 Emil Sekerinski 在他们 1998 年的 ECOOP 论文“A Study of the Fragile Base Class Problem”中把这种风险形式化了，表明了对一个基类所做的看似安全的改动，如何会破坏基类作者从未见过的子类。Bloch 的 *Effective Java* 给出了最常被引用的实际例子：一个通过覆写 `add` 和 `addAll` 来统计插入次数的 `HashSet` 子类，因为父类的 `addAll` 恰好会调用 `add` 而重复计数。他的修复办法是一个转发给它所持有的集合的包装类，其结构与装饰器模式相同。

较新的语言把这个教训牢记在心。Go 完全没有类继承，而是提供了结构体嵌入，这是一种带有自动转发的组合形式。Rust 使用 trait 来共享行为，结构体之间没有实现继承。

## 解释

[组合](https://en.wikipedia.org/wiki/Composition_over_inheritance)意味着一个对象通过持有对其他对象的引用并调用它们来实现自己的行为，这常被称为[委托](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming))或转发。继承意味着一个类接收它父类的字段和方法，并可以覆写其中的一些。

继承会产生四种组合可以避免的耦合：

- **实现耦合。** 一个覆写了某个方法的子类，可能会悄无声息地依赖于父类在内部调用了哪些其他方法。这种自我调用很少被记录下来，并且可能在任何一个版本中改变。这就是[脆弱基类问题](https://en.wikipedia.org/wiki/Fragile_base_class)。
- **静态绑定。** 一个类的父类在编写代码时就固定了。你无法在运行时决定这个特定的订单应当使用一种不同的定价行为。
- **单一的变化轴线。** 一个层次结构一次只沿着一个维度变化。如果你需要变化两件相互独立的事情，例如导出格式和压缩方式，继承会给你每一种组合一个类，这就是[平行继承体系](../平行继承体系/)的开端。
- **你没有要求的接口继承。** 一个子类会继承每一个公开方法，包括那些对它来说毫无意义的方法。Fowler 的 *Refactoring* 把这称为[被拒绝的遗赠](../被拒绝的遗赠/)。

组合用更显式的连接换掉了这些耦合。你要编写转发方法，定义接口，并通过构造函数传入协作者。回报是每一部分都只依赖于其他部分的接口，各个部分可以在运行时被替换，而相互独立的变化可以在不增加新类的情况下组合起来。

这条原则并不谴责继承。子类型化，即一个子类在任何地方都可以代替它的父类（[里氏替换原则](../里氏替换原则/)），是一种合理的用法。从一个被明确地为扩展而设计并记录在案的类继承，例如一个带有定义明确的钩子的框架基类，也就是经典的[模板方法模式](../模板方法模式/)安排，同样是合理的。Bloch 的配套建议是：要么为继承而设计并编写文档，要么禁止继承。

## 示例

一家商店的购物车需要一个每消费一美元奖励一积分的会员变体。显而易见的做法是扩展购物车：

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

class Cart {
  protected readonly items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    for (const item of items) this.addItem(item); // self-use: an undocumented detail
  }

  totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

class LoyaltyCart extends Cart {
  pointsEarned = 0;

  override addItem(item: LineItem): void {
    super.addItem(item);
    this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }

  override addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    super.addItems(list);
    for (const item of list) this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }
}

const cart = new LoyaltyCart();
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
console.log(cart.pointsEarned); // 100, not 50: points counted twice
```

积分被重复计算了，因为 `Cart.addItems` 调用了 `this.addItem`，而它被分派到了覆写版本上。一位注意到这一点的开发者可能会删掉对 `addItems` 的覆写，这只能在 `Cart` 继续在内部调用 `addItem` 的前提下修复这个缺陷。当购物车团队后来把 `addItems` “优化”为 `this.items.push(...items)` 时，批量添加就悄无声息地不再奖励会员积分了。没有人碰过 `LoyaltyCart`，而它的行为却改变了。这个子类还拥有对 `items` 的写访问权限，并且会继承 `Cart` 未来的每一个公开方法，无论想要与否。

下面是组合的版本：

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

interface ShoppingCart {
  addItem(item: LineItem): void;
  addItems(items: Iterable<LineItem>): void;
  totalCents(): number;
}

class BasicCart implements ShoppingCart {
  readonly #items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.#items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    this.#items.push(...items); // free to change: nobody can depend on self-use
  }

  totalCents(): number {
    return this.#items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

interface PointsPolicy {
  pointsFor(item: LineItem): number;
}

const onePointPerDollar: PointsPolicy = {
  pointsFor: (item) => Math.floor((item.unitPriceCents * item.qty) / 100),
};

const doublePointsOnTea: PointsPolicy = {
  pointsFor: (item) => onePointPerDollar.pointsFor(item) * (item.sku.startsWith("TEA-") ? 2 : 1),
};

class LoyaltyCart implements ShoppingCart {
  #points = 0;

  constructor(
    private readonly inner: ShoppingCart,
    private policy: PointsPolicy,
  ) {}

  addItem(item: LineItem): void {
    this.inner.addItem(item);
    this.#points += this.policy.pointsFor(item);
  }

  addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    this.inner.addItems(list);
    for (const item of list) this.#points += this.policy.pointsFor(item);
  }

  totalCents(): number {
    return this.inner.totalCents();
  }

  usePolicy(policy: PointsPolicy): void {
    this.policy = policy; // swap behavior at runtime, for a promotion
  }

  get pointsEarned(): number {
    return this.#points;
  }
}

// Usage
const cart = new LoyaltyCart(new BasicCart(), onePointPerDollar);
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
cart.usePolicy(doublePointsOnTea);
cart.addItem({ sku: "TEA-02", unitPriceCents: 10_00, qty: 1 });
console.log(cart.totalCents(), cart.pointsEarned); // 6000 70
```

`LoyaltyCart` 只依赖于 `ShoppingCart` 接口。当它调用 `inner.addItems` 时，内部的购物车在内部做了什么，都无法反过来触及 `LoyaltyCart`，所以重复计算不可能发生，而基础购物车也可以自由地改变它的实现。积分规则是一个可以在促销期间于会话中途更换的[策略模式](../策略模式/)对象。而且因为 `LoyaltyCart` 本身就是一个 `ShoppingCart`，它可以以任意顺序与其他包装器叠加起来，例如一个 `TaxedCart` 或一个 `AuditedCart`，这就是[装饰器模式](../装饰器模式/)。如果使用继承，每一种组合都需要它自己的子类。

代价也是看得见的：`totalCents` 是一个转发方法，而 `ShoppingCart` 每增加一个方法，每一个包装器中都需要相应增加一个。

## 何时使用

- 当你想要复用一个不归你所有、或者并非为扩展而设计的类的行为时。
- 当行为必须在运行时、按对象或者按配置而变化时。
- 当有两个或更多相互独立的维度在变化时，例如格式和传输方式，或者定价和税费。
- 当一个子类会覆写一些你无法控制其内部调用模式的方法时。
- 当一个候选的子类只需要父类接口的一部分时。
- 当使用可以通过构造函数参数替换的协作者会让测试更容易时。

## 何时不使用

- 当存在一种真正的、稳定的“是一个”关系，并且子类遵守里氏替换原则时。
- 当一个框架或基类被明确地设计为通过钩子进行扩展、并有文档说明时，就像模板方法那样。
- 当类型层次结构是封闭而小巧的，例如一组密封的 AST 节点类型，并且每一个变体都共享大部分行为时。
- 当转发需要几十个样板方法，却换不来任何灵活性时。
- 在继承是惯用的集成点的语言或框架中，例如某些 UI 工具包和 ORM，在那里与惯例对抗的代价比它节省的更多。

## 应用该原则

- **问一问“是一个”还是“有一个”？** 如果诚实的答案是“使用”或“拥有”，就使用组合。如果是“是一种”，在继承之前先检查可替换性。
- **提取变化的部分。** 找出各个候选子类之间不同的行为，给它一个接口，然后注入它。
- **针对接口编程。** 调用者应当依赖于 `ShoppingCart`，而不是 `BasicCart`，这样包装器才能无缝地融入。
- **注入协作者。** 通过构造函数传入各个部分，这让组合变得显式，也让测试变得容易。参见[依赖注入](../依赖注入/)。
- **逐步重构已有的层次结构。** Fowler 的[以委托取代子类](../以委托取代子类/)和[以委托取代超类](../以委托取代超类/)给出了安全的、循序渐进的做法。
- **把你没有为扩展而设计的东西封闭起来。** 在语言允许的地方把类标记为 `final`，或者记录它们不打算被继承。在 TypeScript 中，优先导出接口和工厂函数，而不是基类。

## 误用与局限

组合也可能做过头。一个每一种行为都是一个由容器连接起来的微小注入对象的系统，可能比一个两层的层次结构更难跟踪。读者要在接口之间跳转，才能找到运行的是哪一个实现，而连接本身也变成了一个配置问题。在变化是真实的地方使用组合，而不是到处使用。

转发是样板代码，而样板代码会逐渐偏离。当被包装的接口增长时，包装器也必须随之增长，而一个被遗忘的方法会悄无声息地丢失行为。支持委托的语言（Kotlin 的 `by` 关键字、Go 的嵌入）减轻了这一点；在 TypeScript 中，让接口保持小巧，正如接口隔离原则所建议的那样。

组合还会以可能令人意外的方式破坏对象的同一性。一个被包装的对象把 `this` 传给一个回调时，传递的是它自己，而不是它的包装器，所以回调绕过了包装器的行为。这个“self 问题”是继承仍然占有一席之地的原因之一。

最后，这条原则有时会被解读为“继承是坏的”。并非如此。混入、用于共享基础设施的抽象基类，以及设计良好的扩展点，都是合理的。[溜溜球问题](../溜溜球问题/)和脆弱的基类来自深层的、未经设计的层次结构，而不是来自继承本身。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 各个部分只依赖于接口，而不依赖于彼此的内部 | 需要转发代码，那是样板代码 |
| 行为可以在运行时、按对象进行替换 | 需要理解更多的对象和连接 |
| 相互独立的变化可以组合起来，而不会导致类爆炸 | 同一性和 `this` 的行为与继承时不同 |
| 基础实现可以改变而不破坏客户端 | 更难共享受保护的状态或默认行为 |
| 使用替换后的协作者更容易测试 | 可能被过度使用，变成一个由微小间接层组成的迷宫 |

核心矛盾在于便利与耦合之间。继承几乎不用写代码就给了你复用，代价是把子类与父类的实现永远绑在一起。组合让关系变得显式而狭窄，代价是要把它写出来。对于将会变化的关系，或者跨越所有权边界的关系，付出组合的代价。对于一个模块内部稳定的、为扩展而设计的层次结构，继承就很好。

## 相关模式

- [策略模式](../策略模式/)：把一个变化的算法组合进一个对象，而不是通过继承。
- [装饰器模式](../装饰器模式/)：通过用相同的接口包装一个对象来增加行为，这正是组合后的购物车的结构。
- [以委托取代子类](../以委托取代子类/)：把一个子类变成一个被组合的委托对象的重构手法。
- [以委托取代超类](../以委托取代超类/)：针对那些为了方便、而不是为了可替换性而继承的子类的重构手法。
- [里氏替换原则](../里氏替换原则/)：检验继承何时合理的标准。
- [被拒绝的遗赠](../被拒绝的遗赠/)：一个子类不想要它所继承的东西的坏味道。
- [溜溜球问题](../溜溜球问题/)：深层层次结构在可读性上的代价。
- [模板方法模式](../模板方法模式/)：基于继承的替代方案，在一个基类为扩展而设计时是合适的。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。<https://www.informit.com/store/design-patterns-elements-of-reusable-object-oriented-9780201633610>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年，第 18 条“Favor composition over inheritance”，以及第 19 条“Design and document for inheritance or else prohibit it”。<https://www.informit.com/store/effective-java-9780134685991>
- Leonid Mikhajlov 和 Emil Sekerinski，“A Study of the Fragile Base Class Problem”，*ECOOP '98*，Lecture Notes in Computer Science，Springer，1998 年。<https://doi.org/10.1007/BFb0054099>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了以委托取代子类、以委托取代超类以及被拒绝的遗赠。<https://martinfowler.com/books/refactoring.html>
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly，2020 年。
- The Go Authors，“Effective Go: Embedding”。<https://go.dev/doc/effective_go#embedding>
- Wikipedia，“Fragile base class”。<https://en.wikipedia.org/wiki/Fragile_base_class>
- Wikipedia，“Composition over inheritance”。<https://en.wikipedia.org/wiki/Composition_over_inheritance>
