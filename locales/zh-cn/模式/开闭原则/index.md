---
title: 开闭原则
slug: 开闭原则
category: principles
kind: principle
summary: 在设计模块时，让你能够通过编写新代码来增加新的行为，而不是去编辑那些已经能正常工作、并且被其他代码依赖的代码。
aliases:
  - OCP
  - 开放封闭原则
  - Open/Closed Principle
tags:
  - solid
  - extensibility
  - polymorphism
  - object-oriented-design
related:
  - 受保护变化
  - 策略模式
  - 插件模式
  - 以多态取代条件表达式
  - 重复的-switch
  - 里氏替换原则
  - 依赖倒置原则
  - 你不会需要它
---
# 开闭原则

## 概要

开闭原则（OCP，Open-Closed Principle）说的是，一个软件模块应当对扩展开放、对修改封闭。当需求沿着一个可以预测的方向增长时，例如一种新的支付方式、一种新的折扣类型或一种新的导出格式，你应当能够通过增加一段新代码来支持它们，而无需重新打开并重新测试那个已经能正常工作的模块。让这一点成为可能的工具，是一个恰好放置在预期会发生变化之处的抽象。

## 表述

Bertrand Meyer 在 *Object-Oriented Software Construction*（1988 年）中提出了这条原则：模块应当既是开放的，又是封闭的。如果你仍然可以扩展一个模块，例如为它增加字段或操作，那么它就是开放的。如果它可以供其他模块使用，并带有一个稳定的、定义明确的描述，那么它就是封闭的。

如今大多数人引用的是 Robert C. Martin 的措辞：

> 软件实体（类、模块、函数等）应当对扩展开放，但对修改封闭。

它是 SOLID 中的“O”。

## 起源

Meyer 面对的问题是复用与演进之间的矛盾。一个库模块一旦发布、其他团队针对它进行编译，修改它就既昂贵又有风险：每一个客户端都可能需要重新编译、重新测试或者修复。然而需求在不断增长。Meyer 的答案是实现[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))：让已发布的类保持原样，创建一个子类来增加你所需要的东西。原来的类保持封闭，而层次结构保持开放。

Martin 在 1996 年的一篇 *C++ Report* 文章“The Open-Closed Principle”中重新审视了这条原则，后来又在 *Agile Software Development*（2002 年）和 *Clean Architecture*（2017 年）中进行了阐述。他的版本把机制从继承实现转移到了依赖抽象接口上。客户端代码依赖于一个抽象；新的行为以该抽象的新实现的形式到来。这种“多态式的 OCP”是如今大多数工程师所使用的形式，它与 TypeScript 的接口和函数类型配合起来，就像与抽象基类配合一样好。

Craig Larman 后来把一个密切相关的思想表述为[受保护变化](../受保护变化/)：识别出预测会发生变化或不稳定的点，并用一个稳定的接口把它们包裹起来。他把 OCP 视为同一原则的另一种表达。

## 解释

OCP 是一个关于变化代价的陈述。编辑一个能正常工作的模块，其代价不止于编辑本身：你必须理解现有的代码，避免破坏它的其他调用者，重新运行、或许还要重写它的测试，并重新部署所有打包了它的东西。如果你在一个核心定价函数的 `switch` 语句中增加一个新分支，那么这个函数的每一个调用者现在运行的都是被修改过的代码。如果你增加一个实现某个现有接口的新类，那么已经能正常工作的东西完全没有发生任何改变。

这条原则关乎方向。没有任何模块能够对每一种可能的变化都保持封闭，Martin 对此说得很明确：封闭必须是策略性的。你选择那些你希望以低成本吸收的变化种类，在那个点上放置一个抽象，并接受其他种类的变化仍然需要修改。一个税务引擎可以对新的司法管辖区开放，并对它们保持封闭，而在发票的整个概念发生变化时，它完全可以接受修改。

有三个思想让 OCP 在实践中发挥作用：

- **在变化点上放置一个抽象。** 一个接口、一个函数类型、一个带有注册表的[可辨识联合](https://en.wikipedia.org/wiki/Tagged_union)，或者一张配置表。客户端依赖于它，而不是依赖于具体的变体。
- **一个组合点。** 在某个地方，通常是在应用程序启动时，具体的变体被注册或注入。这是增加一个变体时唯一会发生变化的地方，它应当小而乏味。
- **可替换性。** 新的实现必须遵守抽象的契约，否则客户端就不得不开始检查它拿到的是哪一个变体，而这会让它重新接受修改。这就是为什么 OCP 依赖于[里氏替换原则](../里氏替换原则/)。

这里有一个众所周知的局限，即[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)。面向对象的设计让增加新类型（新的类）变得容易，而让增加新操作（每一个类都必须改变）变得困难。使用标签联合的函数式设计让增加新操作（新的函数）变得容易，而让增加新类型（每一个函数都必须改变）变得困难。无论采用哪种风格，OCP 都是在挑选你预期会发生变化的那条轴线。

## 示例

一个电商结账流程对购物车应用促销。第一个版本根据促销类型进行 switch。

```typescript
interface CartLine {
  sku: string;
  category: string;
  quantity: number;
  unitPriceCents: number;
}

interface Cart {
  customerId: string;
  lines: CartLine[];
  couponCodes: string[];
}

type Promotion =
  | { kind: "percent-off-cart"; percent: number }
  | { kind: "buy-x-get-y"; sku: string; buy: number; free: number }
  | { kind: "category-discount"; category: string; percent: number };

// Before: every new promotion type means editing this function.
export function discountCents(cart: Cart, promotions: Promotion[]): number {
  let total = 0;
  for (const promo of promotions) {
    switch (promo.kind) {
      case "percent-off-cart":
        total += Math.round(subtotal(cart.lines) * promo.percent / 100);
        break;
      case "buy-x-get-y": {
        const line = cart.lines.find((l) => l.sku === promo.sku);
        if (line) {
          const groups = Math.floor(line.quantity / (promo.buy + promo.free));
          total += groups * promo.free * line.unitPriceCents;
        }
        break;
      }
      case "category-discount":
        total += Math.round(
          subtotal(cart.lines.filter((l) => l.category === promo.category)) * promo.percent / 100,
        );
        break;
    }
  }
  return total;
}

function subtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
}
```

市场部门每隔几周就推出一个新的促销点子。每一个都要编辑 `discountCents`，而同样的 `switch` 往往还会出现在在收据上描述促销的代码中，以及在管理页面中校验促销的代码中。这就是[重复的 switch](../重复的-switch/) 坏味道，每一份副本都必须同步修改。

重构后的版本在预测会发生变化的点上放置了一个抽象：促销规则。

```typescript
export interface PromotionRule {
  readonly id: string;
  describe(): string;
  discountCents(cart: Cart): number;
}

export class PercentOffCart implements PromotionRule {
  constructor(readonly id: string, private readonly percent: number) {}
  describe() { return `${this.percent}% off your order`; }
  discountCents(cart: Cart) { return Math.round(subtotal(cart.lines) * this.percent / 100); }
}

export class BuyXGetY implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly sku: string,
    private readonly buy: number,
    private readonly free: number,
  ) {}
  describe() { return `Buy ${this.buy}, get ${this.free} free on ${this.sku}`; }
  discountCents(cart: Cart) {
    const line = cart.lines.find((l) => l.sku === this.sku);
    if (!line) return 0;
    const groups = Math.floor(line.quantity / (this.buy + this.free));
    return groups * this.free * line.unitPriceCents;
  }
}

// The checkout is closed: it knows only the PromotionRule contract.
export class PromotionEngine {
  constructor(private readonly rules: readonly PromotionRule[]) {}

  apply(cart: Cart): { totalDiscountCents: number; applied: string[] } {
    const applied: string[] = [];
    let totalDiscountCents = 0;
    for (const rule of this.rules) {
      const amount = rule.discountCents(cart);
      if (amount > 0) {
        totalDiscountCents += amount;
        applied.push(rule.describe());
      }
    }
    const cap = subtotal(cart.lines);
    return { totalDiscountCents: Math.min(totalDiscountCents, cap), applied };
  }
}
```

现在，市场部门想要一个忠诚度促销：持有优惠券的回头客，在订单金额超过某个门槛时可以享受固定金额的减免。你增加一个类并注册它。`PromotionEngine` 和已有的规则都没有被触碰。

```typescript
interface LoyaltyDirectory {
  isReturningCustomer(customerId: string): boolean;
}

export class LoyaltyCoupon implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly code: string,
    private readonly minimumCents: number,
    private readonly amountOffCents: number,
    private readonly loyalty: LoyaltyDirectory,
  ) {}
  describe() { return `${this.amountOffCents / 100} USD off for returning customers`; }
  discountCents(cart: Cart) {
    const eligible =
      cart.couponCodes.includes(this.code) &&
      this.loyalty.isReturningCustomer(cart.customerId) &&
      subtotal(cart.lines) >= this.minimumCents;
    return eligible ? this.amountOffCents : 0;
  }
}

// Composition root: the one place that changes when a rule is added.
declare const loyalty: LoyaltyDirectory;

const engine = new PromotionEngine([
  new PercentOffCart("spring-10", 10),
  new BuyXGetY("socks-3for2", "SOCK-01", 2, 1),
  new LoyaltyCoupon("welcome-back", "THANKYOU", 50_00, 5_00, loyalty),
]);

const result = engine.apply({
  customerId: "c-42",
  couponCodes: ["THANKYOU"],
  lines: [
    { sku: "SOCK-01", category: "apparel", quantity: 3, unitPriceCents: 8_00 },
    { sku: "BOOT-07", category: "footwear", quantity: 1, unitPriceCents: 120_00 },
  ],
});
console.log(result.applied, result.totalDiscountCents);
```

有两样东西被有意地保留为对修改开放。每当增加一条规则时，组合根都会改变，这没有问题，因为它不包含任何逻辑。而引擎的叠加策略（这里是以小计为上限）仍然是引擎内部的一个单一决策：如果市场部门后来想要“最优的单个促销胜出”，你就要修改引擎。这就是策略性的封闭：你让设计对新的规则类型保持封闭，这是你预期每周都会发生的变化；而没有对新的叠加策略保持封闭，那是你预期很少发生的变化。

## 何时使用

- 同一个概念的新变体定期到来：支付服务商、物流承运商、文件格式、通知渠道、定价规则。
- 针对一个类型码的同一个 `switch` 或 `if` 链出现在好几个地方，并且必须保持同步。
- 这个模块被其他团队使用，或者作为一个库发布，所以修改它会迫使他们重新测试或重新部署。
- 你希望第三方或其他团队在无法访问你的源代码的情况下增加行为，就像在一个[插件模式](../插件模式/)系统中那样。
- 一个核心模块至关重要、经过了充分的测试，而你希望新功能的上线对已有的路径零风险。

## 何时不使用

- 你今天只有一个变体，对其他变体只有一个模糊的猜测。构建简单的版本；[你不会需要它](../你不会需要它/)适用于此。
- 变化是沿着“新操作”而不是“新类型”的轴线发生的，例如在一组固定的订单类型之上编写许多新的报表。一个由编译器检查的、带有穷尽 `switch` 语句的封闭类型集合，可能会对你更有用。
- 你拥有所有的调用者，可以在一次提交中把它们一起修改和部署。在那里，修改的代价很低。
- 这个抽象将永远只有一个实现，它的存在只是为了满足这条原则。
- 在一个产品的早期，你还不知道哪一个维度会变化。

## 应用该原则

1. **找到变化的轴线。** 看看最近的历史。哪一种请求在不断到来？Martin 建议等到某一种变化真正发生了一次之后，再针对同一种变化的进一步发生进行保护。这与[三次法则](../三次法则/)相吻合。
2. **以领域概念为抽象命名**，例如 `PromotionRule`、`ShippingCarrier` 或 `ExportFormat`，而不是以机制命名。
3. **把每一个变体移进它自己的实现中。** [以多态取代条件表达式](../以多态取代条件表达式/)是标准的重构手法。在函数式代码中，一个从键到函数的映射表往往就足够了。
4. **让组合点保持小巧。** 在一个地方注册变体：一个构造函数列表、一个依赖注入容器，或者一个插件加载器。
5. **测试契约。** 编写一套每一个实现都必须通过的共享测试，使新的变体无法破坏客户端的假设。
6. **挑选一种结构。** [策略模式](../策略模式/)替换一个算法；[装饰器模式](../装饰器模式/)层层叠加行为；[模板方法模式](../模板方法模式/)固定一个骨架并开放其中的步骤；[观察者模式](../观察者模式/)让新的监听者能够做出反应，而无需修改发布者。

## 误用与局限

- **臆测性的扩展点。** 为永远不会到来的变化而构建的接口、工厂和注册表，就是[夸夸其谈通用性](../夸夸其谈通用性/)。它们耗费阅读时间，并让简单的改动变得更难。
- **对错误的东西保持封闭。** 如果你猜错了变化的轴线，抽象就会碍事，而你无论如何还是要修改它，而且现在要修改的地方更多了。
- **对编辑的恐惧。** OCP 并不是一条禁止修改代码的规则。缺陷修复、重构，以及设计本来就没有打算吸收的变化，都是修改，这很正常。如果照字面理解，“永不修改”会产生一层层相互打补丁的子类。
- **重度依赖继承的版本。** Meyer 最初的机制，即通过继承实现来扩展它，往往会产生又深又脆弱的层次结构。优先使用接口和组合；参见[组合优于继承](../组合优于继承/)。
- **有漏洞的抽象。** 如果客户端开始问 `if (rule instanceof LoyaltyCoupon)`，这个模块就不再是封闭的了。这通常意味着违反了[里氏替换原则](../里氏替换原则/)，或者抽象缺少了某个操作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的变体可以在不触碰已测试代码的情况下发布 | 额外的抽象层和间接层 |
| 降低了核心模块中的回归风险 | 需要预测变化的轴线，而预测可能是错的 |
| 支持插件以及来自其他团队的贡献 | 行为分散在许多小类中 |
| 消除了重复的类型 switch | 增加一个新操作现在可能要触及每一个实现 |
| 变体很容易单独测试 | 组合和注册逻辑本身也会增加复杂性 |

核心矛盾在于灵活性与简洁性之间。每一个扩展点都是一次押注，赌某一种特定的变化将会到来。当押注获得回报时，增加功能既廉价又安全。当它没有回报时，你就为一个没有人使用的间接层付出了代价。基于证据去押注：让某一种变化的第一次具体出现告诉你接缝应当在哪里，然后只针对那一种变化让设计保持封闭。

## 相关模式

- [受保护变化](../受保护变化/)：Larman 对同一思想的推广，超出了类的范围。
- [策略模式](../策略模式/)：在算法变化时让客户端保持封闭的最直接的结构型模式。
- [插件模式](../插件模式/)：部署层面的 OCP，通过单独交付的模块来增加行为。
- [里氏替换原则](../里氏替换原则/)：新的实现必须是可替换的，否则封闭就会被打破。
- [依赖倒置原则](../依赖倒置原则/)：让高层模块拥有各个变体所实现的抽象。
- [以多态取代条件表达式](../以多态取代条件表达式/)：通常把 OCP 引入已有代码的重构手法。
- [重复的 switch](../重复的-switch/)：OCP 最常治愈的坏味道。
- [你不会需要它](../你不会需要它/)：防止 OCP 变成臆测性设计的制衡力量。

## 参考文献与延伸阅读

- Bertrand Meyer，*Object-Oriented Software Construction*，Prentice Hall，1988 年；第 2 版，Prentice Hall，1997 年。这条原则的起源。
- Robert C. Martin，“The Open-Closed Principle”，*C++ Report*，1996 年。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 8 章“OCP: The Open-Closed Principle”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，“The Open Closed Principle”，The Clean Code Blog，2014 年。<https://blog.cleancoder.com/uncle-bob/2014/05/12/TheOpenClosedPrinciple.html>
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。介绍了受保护变化，并把它与 OCP 联系起来。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Wikipedia，“Open-closed principle”。<https://en.wikipedia.org/wiki/Open%E2%80%93closed_principle>
