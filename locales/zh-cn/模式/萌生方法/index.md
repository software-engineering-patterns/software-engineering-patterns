---
title: 萌生方法
slug: 萌生方法
category: testing
kind: pattern
summary: 把新的行为编写为一个全新的、经过充分测试的方法，并从未经测试的遗留代码中调用它，而不是把新的逻辑混进旧的方法中。
aliases:
  - 萌生类
  - Sprout Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - 包装方法
  - 接缝
  - 特征测试
  - 提炼函数
  - 提炼类
  - 纯函数
  - 测试驱动开发
  - 童子军规则
---
# 萌生方法

## 概要

当你必须给一个没有测试、并且你也无法轻易测试的方法添加一项功能时，就把新的行为编写为一个单独的方法，用测试来开发这个方法，然后从遗留代码中插入对它的一次调用。旧代码仍然未经测试，但你所添加的一切都得到了覆盖。当甚至连宿主类都无法在测试中被创建时，就改为萌生一个全新的类。

## 别名

萌生类（Sprout Class）是在类的层次上进行的同样的举措。两者都出自 Michael Feathers 的 *Working Effectively with Legacy Code*，在“I Don't Have Much Time and I Have to Change It”（我没有多少时间，而我必须修改它）一章中。

## 意图

向遗留代码添加新的行为，使新的部分干净、隔离并经过测试，而无需先付出让整个旧方法接受测试的代价。

## 问题

你的订单服务有一个 250 行长的 `finalizeOrder` 方法。它验证购物车、应用促销、预留库存、写入三张表、发布一个事件并发送一张收据。它是多年前编写的，没有任何测试，而在一个测试中构建一个 `OrderService` 需要一个数据库连接、一个消息代理客户端，以及一个有四十个字段的配置对象。

市场部门想要积分：在符合条件的商品上每消费一整美元得一分，礼品卡除外，金卡会员双倍积分，客户的第一个订单额外奖励 50 分。显而易见的编辑是在 `finalizeOrder` 的中间、紧接着促销被应用之后，使用已经在作用域中的局部变量添加二十行代码。这个编辑很快，却让新的业务规则被埋在一个没有人能测试的方法之中。下一个接触这条规则的人将无从得知礼品卡是有意被排除的，还是意外被排除的。

负责任的替代方案，也就是先让整个 `finalizeOrder` 接受测试，可能需要好几天。而你只有一个下午。

## 背景与制约因素

- **截止日期是真实的。** 在修改宿主方法之前破除它的每一个依赖，往往比这项功能本身的工作量还要大。
- **新的逻辑值得拥有测试。** 积分规则是新的、具体的，并且很可能会变化；它们正是最需要测试的代码。
- **局部变量很诱人。** 旧方法的作用域中已经有了小计、客户和订单行，这会把新代码拉进来内联地编写。
- **旧代码仍然未经测试。** 无论你做什么，遗留方法中的调用位置都仍然不受保护，所以那里的编辑必须非常小。
- **小的类和方法更容易移动。** 今天单独编写的代码，比与宿主纠缠在一起的代码，在明天更容易被复用或迁移。

## 解决方案

把新功能当作一个碰巧从一个旧位置被调用的、单独的代码单元来对待。

1. 确定新的行为必须在遗留方法中的哪个位置发生。
2. 决定新代码需要什么作为输入、返回什么。优先使用作为参数传入的普通值，而不是深入到宿主的字段中去获取。
3. 编写一个具有那个签名的新方法，使用[测试驱动开发](https://en.wikipedia.org/wiki/Test-driven_development)，或者至少同时编写测试。如果它可以是静态的或一个[纯函数](../纯函数/)，就让它成为那样。
4. 在遗留代码中插入对这个新方法的一次调用，传入它所需要的值，并使用它的结果。
5. 暂时不去管遗留方法的其余部分。

参与者有：

- **宿主方法**：需要新行为的、现有的、未经测试的方法。
- **萌生物**：包含所有新逻辑的新方法（或类），单独进行测试。
- **调用位置**：宿主中调用萌生物的那一行。

当宿主类根本无法在一个测试工具中被实例化，以至于它上面的一个新方法也会是不可测试的时，使用**萌生类**。新的逻辑放在一个拥有自己构造函数的、新的小类中，而宿主创建或接收它的一个实例。Feathers 承认这样做的代价：一个萌生类可能看起来很奇怪，它持有的行为按理说属于宿主。把它当作迈向更好设计的一步，而不是设计本身。

## 结构

```mermaid
flowchart TD
    Host["finalizeOrder() (legacy, untested)"] -->|"one new line"| Sprout["calculateLoyaltyPoints() (new, tested)"]
    Tests["Unit tests"] --> Sprout
    Host --> Old1["validate, promotions, stock, persistence (unchanged)"]
```

宿主方法完全保留了它原来的步骤。它内部唯一的变化是对萌生物的一次调用以及对其结果的使用。测试直接演练萌生物，使用任何它们想要的输入，而永远不需要构造宿主。

## 示例

这是修改之前遗留方法的相关片段。

```typescript
// order-service.ts (before, abridged)
export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions...
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents });
    // ...60 lines of stock reservation and events...
    return orderId;
  }
}
```

首先是萌生物。它只接受普通的数据，所以它可以是一个没有任何依赖的静态方法。

```typescript
// loyalty.ts
export type Tier = "standard" | "gold";

export interface PricedLine {
  sku: string;
  category: "merchandise" | "gift-card" | "shipping";
  lineTotalCents: number; // after promotions
}

export interface LoyaltyInput {
  lines: readonly PricedLine[];
  tier: Tier;
  isFirstOrder: boolean;
}

export const FIRST_ORDER_BONUS = 50;

export function calculateLoyaltyPoints({ lines, tier, isFirstOrder }: LoyaltyInput): number {
  const eligibleCents = lines
    .filter((line) => line.category === "merchandise")
    .reduce((sum, line) => sum + line.lineTotalCents, 0);
  const basePoints = Math.floor(eligibleCents / 100);
  const multiplier = tier === "gold" ? 2 : 1;
  return basePoints * multiplier + (isFirstOrder ? FIRST_ORDER_BONUS : 0);
}
```

然后是测试，在函数之前或与函数同时编写。它们都不会接触数据库。

```typescript
// loyalty.test.ts
import { describe, it, expect } from "vitest";
import { calculateLoyaltyPoints, FIRST_ORDER_BONUS, type PricedLine } from "./loyalty.js";

const shoes: PricedLine = { sku: "SHOE-42", category: "merchandise", lineTotalCents: 8_999 };
const giftCard: PricedLine = { sku: "GIFT-50", category: "gift-card", lineTotalCents: 5_000 };
const shipping: PricedLine = { sku: "SHIP-STD", category: "shipping", lineTotalCents: 599 };

describe("calculateLoyaltyPoints", () => {
  it("awards one point per whole dollar of merchandise", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("ignores gift cards and shipping", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes, giftCard, shipping], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("doubles points for gold members but not the first-order bonus", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "gold", isFirstOrder: true })).toBe(178 + FIRST_ORDER_BONUS);
  });

  it("awards only the bonus on a first order of gift cards", () => {
    expect(calculateLoyaltyPoints({ lines: [giftCard], tier: "standard", isFirstOrder: true })).toBe(FIRST_ORDER_BONUS);
  });
});
```

最后是对遗留方法的编辑：寥寥几行，全都简单到可以通过阅读来验证。

```typescript
// order-service.ts (after, abridged)
import { calculateLoyaltyPoints } from "./loyalty.js";

export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions, unchanged...
    const loyaltyPoints = calculateLoyaltyPoints({
      lines: cart.pricedLines,
      tier: customer.tier,
      isFirstOrder: customer.orderCount === 0,
    });
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents, loyaltyPoints });
    // ...60 lines of stock reservation and events, unchanged...
    return orderId;
  }
}
```

注意这些选择。萌生物接收的是一个布尔值 `isFirstOrder`，而不是整个 `customer`，所以规则并不依赖于客户记录的样子。它是一个模块级的函数，而不是一个私有方法，因为一个不可测试的类上的私有方法也会是不可测试的；这是萌生类思想在 TypeScript 中最轻量的形式。唯一仍然未经测试的是连接：`finalizeOrder` 是否传入了正确的订单行并存储了结果。让这部分连接保持平淡无奇，并在以后打开宿主时，用一个[特征测试](../特征测试/)或一个集成测试来覆盖它。

## 何时使用

- 你需要向一个未经测试的方法添加一项独立的、可描述的行为（一个计算、一条验证规则、一个转换）。
- 让宿主方法或类接受测试所需要的时间远远超过修改本身。
- 新的行为可以用易于传入和返回的输入和输出来表达。
- 你希望新的规则可以被复用，或者在遗留代码最终被重组时易于迁移。
- 宿主类可以在测试中被构造，但方法是一座迷宫：萌生一个方法。宿主类无法被构造：萌生一个类。

## 何时不使用

- 宿主代码已经有了像样的测试。那就直接修改它，边改边重构。
- 修改是对贯穿整个方法的现有行为的修改（例如改变促销叠加的方式），而不是一项新增。萌生无法隔离一条散布在旧代码行之中的规则；改用[特征测试](../特征测试/)和谨慎的重构。
- 新的行为必须在整个现有方法之前或之后发生。[包装方法](../包装方法/)更适合这种情况。
- 萌生物需要十几个来自宿主状态的参数。这是你在错误的位置进行切分的信号；寻找一个更小的部分或一个更好的[接缝](../接缝/)。
- 作为永远不改进宿主的理由。永无止境的萌生会在一个不断增长的、未经测试的核心周围产生一圈整洁的、经过测试的函数。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的逻辑从第一天起就得到了充分的测试 | 宿主方法仍然未经测试，并且仍然有风险 |
| 旧代码与新代码之间有清晰的分离 | 行为被拆分到不同的地方，可能会让整体流程更难理解 |
| 对遗留方法的编辑非常小、易于评审 | 调用位置本身（传入了哪些值）没有得到验证 |
| 新代码往往会以小的纯函数的形式出现，易于复用 | 在宿主被重构之前，萌生类可能看起来像是奇怪的设计选择 |
| 让你能够赶上截止日期，而不会增加未经测试的代码总量 | 很容易止步于此，永远不去偿还遗留债务 |

核心矛盾在于当下的安全与日后的设计之间。萌生让你今天就能诚实地回答“新的规则是对的吗？”，而把“旧的方法是对的吗？”这个问题推迟了。在时间压力下，这种推迟是没有问题的，甚至是明智的，只要你把每一个萌生物都当作一个立足点。当你下一次有时间时，你所创建的萌生物就是对宿主进行[提炼函数](../提炼函数/)和[提炼类](../提炼类/)的天然起点。

## 实现要点

- **传递值，而不是宿主。** 如果萌生物接受 `this` 或整个宿主对象，它就继承了宿主的不可测试性。传入它所需要的具体字段。
- **返回结果，而不是进行修改。** 一个返回值的萌生物，比一个往通过引用传入的结构中写入东西的萌生物更容易测试。
- **以业务规则来命名它。** `calculateLoyaltyPoints` 说明了规则是什么；`processStep7` 说明的是它是从哪里切出来的。
- **把萌生物放在它所属的地方，而不是宿主旁边。** 一条积分规则属于一个积分模块，即使今天只有订单服务调用它。
- **格外仔细地评审调用位置。** 它是那一处不受保护的修改。结对处理它，或者请某人慢慢地阅读它。
- **萌生与[测试驱动开发](../测试驱动开发/)相得益彰。** 萌生物是有着清晰输入的新代码，是最容易先写测试的地方。

## 已知应用

- Feathers 把萌生方法和萌生类，与包装方法和包装类一起，作为在时间压力下修改代码的四项核心技术中的两项来介绍。
- 由 Emily Bache 以多种语言维护的 Gilded Rose 重构卡塔通常被用来练习这一点：“Conjured items”这项需求常常在其余代码被重构之前就以萌生的方式实现。

## 相关模式

- [包装方法](../包装方法/)：配套的技术，用于在一个现有方法之前或之后而不是在它的中间添加行为。
- [接缝](../接缝/)：当你需要测试宿主本身而不仅仅是新代码时，你所创建的东西。
- [特征测试](../特征测试/)：当你以后重构宿主时，确定它当前的行为。
- [提炼函数](../提炼函数/)：把现有代码移出一个方法的重构；萌生方法则在新代码进入之前就把它移了出去。
- [提炼类](../提炼类/)：一旦宿主被重构，一个萌生类常常最终落脚的地方。
- [纯函数](../纯函数/)：一个萌生物的理想形态。
- [童子军规则](../童子军规则/)：萌生是一种在不进行有风险的重写的情况下，让代码比你发现它时好一点的方法。

## 参考文献与延伸阅读

- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。第 6 章“I Don't Have Much Time and I Have to Change It”。<https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。
- Emily Bache，Gilded Rose Refactoring Kata。<https://github.com/emilybache/GildedRose-Refactoring-Kata>
- Nicolas Carlo，“The key points of Working Effectively with Legacy Code”，Understand Legacy Code。<https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia，“Legacy code”。<https://en.wikipedia.org/wiki/Legacy_code>
