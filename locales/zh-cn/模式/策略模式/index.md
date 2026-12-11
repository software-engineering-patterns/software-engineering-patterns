---
title: 策略模式
slug: 策略模式
category: object-oriented-design
kind: pattern
summary: 在一个接口之后定义一族可以互换的算法，使使用它们的代码可以在运行时挑选其中一个，而不必知道它如何工作。
aliases:
  - 政策
  - Policy
tags:
  - gof
  - behavioral
  - polymorphism
  - composition
related:
  - 状态模式
  - 模板方法模式
  - 命令模式
  - 装饰器模式
  - 开闭原则
  - 组合优于继承
  - 以策略取代条件逻辑
  - 高阶函数
---
# 策略模式

## 概要

策略模式把算法的每一种变体都放进它自己的对象中，置于一个共享的接口之后，并让需要这个算法的代码（上下文）持有对适用的那个变体的引用。替换行为变成了传入一个不同对象的事情，而不是去编辑一个越来越长的 `if`/`switch` 代码块。在 TypeScript 中，一个策略往往只是一个类型选得恰当的函数。

## 别名

政策（Policy）。这个名字来自《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书，书中把 Policy 列为别名；C++ 开发者还知道“基于策略的设计”（policy-based design），这是一个建立在模板之上的编译期近亲。

## 意图

定义一系列的算法，把它们一个个封装起来，并且使它们可相互替换，使得算法可独立于使用它的客户而变化。这与那本书本身的措辞很接近，而且在三十年后依然站得住脚。

## 问题

设想一家网店的结账服务。它需要为每个购物车给出运费报价。在第一个版本中只有一条规则：统一收费 5.99 美元。然后，业务增加了满 75 美元免运费。再后来，重物需要按重量计价。接着，一家高端承运商需要从它的 API 获取实时报价，而平台团队希望让卖家选择自己的规则。

这个函数现在看起来是这样的：

```typescript
async function quoteShipping(cart: Cart, method: string): Promise<number> {
  if (method === "flat") return cart.subtotalCents >= 7_500 ? 0 : 599;
  if (method === "weight") return 300 + Math.ceil(cart.weightGrams / 500) * 150;
  if (method === "express") {
    const res = await fetch(/* carrier API */ "...");
    // 40 lines of request building, parsing, and error handling
  }
  // ...and three more branches, each with its own edge cases
  throw new Error("unknown method");
}
```

每一条新规则都意味着编辑这个函数、重新测试每一个分支，并与其他同样在编辑它的团队协调合并。承运商集成把 HTTP 方面的关注点拖进了本应只关乎价格的代码中。统一费率的单元测试不得不绕开网络分支。最糟糕的是，订单确认邮件和管理后台中也在针对同一个 `method` 字符串进行 switch，所以每一条新规则都要触及三个地方。这就是[重复的 switch](../重复的-switch/) 坏味道，也是通往策略模式的经典门户。

## 背景与制约因素

- **算法在变，而周围的工作流程不变。** 结账总是需要一个报价，然后是总额，然后是付款。只有报价规则在变化。
- **新的变体不断到来。** 产品、销售和合作伙伴发明规则的速度，比你发布核心服务的速度还快。
- **各个变体有着不同的依赖。** 一个需要费率表，另一个需要 HTTP 客户端，还有一个什么都不需要。把这些依赖混在一个函数中，会让一切都难以构造和测试。
- **选择是在运行时做出的。** 由配置、顾客、卖家或者一次实验来决定适用哪条规则。
- **调用者不应关心。** 结账流程不应知道一个价格是来自算术运算还是一次远程调用。
- **间接是有代价的。** 每一个接口都是又一个需要命名、查找和阅读的东西。两个稳定的分支很少足以证明需要一个接口。

## 解决方案

把变化的算法提取到一个接口之后。为每个变体编写一个实现。给上下文一个对某个实现的引用（通常通过它的构造函数，这就是普通的[依赖注入](../依赖注入/)），并让它把变化的那一步委托给这个引用。选择只在系统的边缘发生一次，而不是在工作流程的每一个分支中重复。

参与者包括：

- **策略（Strategy）**：所有变体共有的接口，例如带有 `quote(cart)` 方法的 `ShippingStrategy`。
- **具体策略（Concrete strategies）**：各个独立的算法，例如 `FlatRateShipping` 或 `CarrierApiShipping`。
- **上下文（Context）**：使用策略的对象，例如 `Checkout`。它掌管工作流程，并在变化的那一步调用策略。它可以传入策略所需的数据，也可以传入自身，让策略拉取它需要的东西。
- **客户端（Client）**（或者一个工厂或注册表）：决定上下文得到哪一个具体策略。

其底层机制是[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))：上下文调用一个方法，由它背后的对象决定发生什么。策略模式也是[组合优于继承](../组合优于继承/)的教科书式案例。你不必把 `Checkout` 子类化为 `FlatRateCheckout` 和 `ExpressCheckout`，而是用不同的报价对象来组合同一个 `Checkout`，并且可以在运行时改变这种组合。

## 结构

```mermaid
classDiagram
    class Checkout {
        -shipping: ShippingStrategy
        +total(cart) Promise~Total~
    }
    class ShippingStrategy {
        <<interface>>
        +quote(cart) Promise~Quote~
    }
    class FlatRateShipping {
        +quote(cart) Promise~Quote~
    }
    class WeightBasedShipping {
        +quote(cart) Promise~Quote~
    }
    class CarrierApiShipping {
        +quote(cart) Promise~Quote~
    }
    Checkout o--> ShippingStrategy : delegates to
    ShippingStrategy <|.. FlatRateShipping
    ShippingStrategy <|.. WeightBasedShipping
    ShippingStrategy <|.. CarrierApiShipping
```

`Checkout` 上下文持有一个 `ShippingStrategy`。在计算总额时，它向这个策略请求一个报价，然后继续它自己的工作流程（税费、舍入、合计）。每个具体策略都以自己的方式实现这个接口，并带来它自己的依赖。从 `Checkout` 出发的箭头只指向接口，所以增加第四个策略不会改变 `Checkout` 中的任何东西，这正是[开闭原则](../开闭原则/)在发挥作用。

## 示例

这个示例沿用问题中的运费领域。策略接口很小，而且是异步的，因为有一个变体需要访问网络，而接口必须适应要求最高的那个变体。

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }

interface Cart {
  lines: readonly CartLine[];
  destinationCountry: string;
}

interface ShippingQuote {
  amountCents: number;
  carrier: string;
  estimatedDays: number;
}

interface ShippingStrategy {
  readonly id: string;
  quote(cart: Cart): Promise<ShippingQuote>;
}

const subtotal = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
const weight = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);

class FlatRateShipping implements ShippingStrategy {
  readonly id = "flat";
  constructor(private readonly feeCents: number, private readonly freeOverCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const free = subtotal(cart) >= this.freeOverCents;
    return { amountCents: free ? 0 : this.feeCents, carrier: "postal", estimatedDays: 5 };
  }
}

class WeightBasedShipping implements ShippingStrategy {
  readonly id = "weight";
  constructor(private readonly baseCents: number, private readonly perHalfKiloCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const units = Math.ceil(weight(cart) / 500);
    return { amountCents: this.baseCents + units * this.perHalfKiloCents, carrier: "ground", estimatedDays: 4 };
  }
}

class CarrierApiShipping implements ShippingStrategy {
  readonly id = "express";
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const response = await fetch(new URL("/v2/rates", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ country: cart.destinationCountry, grams: weight(cart) }),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`carrier rate request failed: ${response.status}`);
    const body = (await response.json()) as { price_cents: number; transit_days: number };
    return { amountCents: body.price_cents, carrier: "express-co", estimatedDays: body.transit_days };
  }
}
```

上下文了解工作流程，却对报价是如何得出的一无所知：

```typescript
interface Total { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number }

class Checkout {
  constructor(private readonly shipping: ShippingStrategy, private readonly taxRate: number) {}

  async total(cart: Cart): Promise<Total> {
    const subtotalCents = subtotal(cart);
    const { amountCents: shippingCents } = await this.shipping.quote(cart);
    const taxCents = Math.round((subtotalCents + shippingCents) * this.taxRate);
    return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
  }
}
```

选择在边缘只发生一次。一个注册表把顾客的选择映射为一个策略，所以字符串 `"express"` 只在一个地方被解释：

```typescript
const strategies = new Map<string, ShippingStrategy>(
  [
    new FlatRateShipping(599, 7_500),
    new WeightBasedShipping(300, 150),
    new CarrierApiShipping("https://rates.express-co.example", "secret-from-config"),
  ].map((s) => [s.id, s]),
);

function checkoutFor(methodId: string): Checkout {
  const strategy = strategies.get(methodId);
  if (!strategy) throw new Error(`Unknown shipping method: ${methodId}`);
  return new Checkout(strategy, 0.08);
}

const cart: Cart = {
  destinationCountry: "US",
  lines: [{ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999, weightGrams: 1_200 }],
};

const total = await checkoutFor("weight").total(cart);
console.log(total); // { subtotalCents: 4999, shippingCents: 750, taxCents: 460, totalCents: 6209 }
```

因为 TypeScript 函数是一个值，所以你并不总是需要类。当一个策略没有状态、只有一个操作时，函数类型是同一模式的更轻量的形式，而每一个接受回调的[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)都在使用它：

```typescript
type SortStrategy = (a: CartLine, b: CartLine) => number;

const byPrice: SortStrategy = (a, b) => a.unitPriceCents - b.unitPriceCents;
const byWeight: SortStrategy = (a, b) => b.weightGrams - a.weightGrams;

// Pack heaviest items first; show cheapest first on the receipt.
const packingOrder = cart.lines.toSorted(byWeight);
const receiptOrder = cart.lines.toSorted(byPrice);
```

测试也变得更简单了。可以用一个两行的伪策略、在没有网络的情况下测试 `Checkout`，而每个具体策略都可以脱离结账流程单独测试：

```typescript
const fixed: ShippingStrategy = { id: "test", quote: async () => ({ amountCents: 1_000, carrier: "test", estimatedDays: 1 }) };
const result = await new Checkout(fixed, 0.1).total(cart);
// result.totalCents === Math.round(4_999 + 1_000 + 599.9) === 6599
```

## 何时使用

- 你有同一个算法的几个变体（定价、排序、路由、重试策略、压缩、身份验证），而且这个集合在不断增长。
- 一个针对类型代码或模式字符串的条件判断决定了算法，而同样的条件判断出现在好几个地方。
- 各个变体有着不同的依赖，而你希望每一个都能单独构造和测试。
- 算法必须在运行时根据配置、用户输入、租户设置或一次实验来选择或替换。
- 你希望第三方或其他团队能够增加变体，而不必编辑你的核心代码（一个插件点）。
- 一族相关的类只在一种行为上有所不同；把它们合并成一个类加上若干策略。

## 何时不使用

- 只有两个变体，而且没有出现第三个的迹象。一个 `if` 比一个接口、两个类和一个注册表更清晰。等待[三次法则](../三次法则/)。
- 各个变体需要截然不同的输入。如果 `quote` 需要为每个变体使用不同的参数列表，这个抽象就是虚假的，调用者最终无论如何都要对策略进行类型检查。
- 行为应当随着对象自身状态的变化而自动改变。那是[状态模式](../状态模式/)，在那里由对象替换它自己的行为；在策略模式中，由客户端来选择。
- 一个固定骨架中只有一个步骤会变化，而各个变体天然就是子类。[模板方法模式](../模板方法模式/)可能更简单，代价是使用继承。
- 变化只是一种猜测。为没有人要求变化的算法构建策略接口，就是[夸夸其谈通用性](../夸夸其谈通用性/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了重复的条件判断；每个变体都集中在一个地方 | 更多的类型和文件；从上往下阅读更难跟上流程 |
| 增加新的变体不必编辑上下文 | 客户端必须足够了解各个变体才能做出选择 |
| 每个变体都小而专注，可以单独进行单元测试 | 接口必须适合每一个变体，所以它可能变得过宽或过于含糊 |
| 行为可以在运行时替换，并与其他对象组合 | 把数据传给不需要它的策略，或者策略反过来深入上下文，都会增加耦合 |
| 上下文的测试使用简单的伪对象，而不是真实的依赖 | 间接让“转到定义”落在接口上，而不是实际运行的代码上 |

核心矛盾在于灵活性与直接性之间。一条 `switch` 语句在一屏之内展示每一条规则，当只有三条稳定的规则时这很惬意，而当有十二条由四个团队拥有的规则时就很痛苦。策略模式用许多小而隔离的地方（它们之间有一条干净的接缝）换掉了那个单一的、可读的地方。当变化真实存在且反复出现时再做这个交换，让接口保持在最难的变体所允许的最窄程度，并把选择逻辑放在一个显而易见的地方，使读者仍然能找到运行的是哪个策略。

## 实现要点

- **决定数据如何流动。** 要么由上下文传入每次调用所需的数据（简单、解耦，但签名必须适合每一个变体），要么由它传入自身，让策略拉取数据（灵活，但会让策略与上下文耦合）。优先传入数据；只有当各个变体需要差异很大的数据子集时，才采用第二种方式。
- **对于单一方法、无状态的策略，优先使用函数。** `type Comparator = (a, b) => number` 就是一个没有任何繁文缛节的策略。当一个策略需要配置、好几个方法或者一个标识（就像上面的 `id`）时，再改用类或对象。
- **当存在合理的默认值时，让策略成为可选的。** 一个带有默认策略的上下文易于使用，同时仍然可以被替换。一个[空对象模式](../空对象模式/)策略（例如“无折扣”）常常可以去掉一次可空检查。
- **把选择集中在一个地方。** 应当由一个 `Map` 注册表、一个工厂或你的依赖注入容器来掌管从配置到策略的映射。如果你在上下文中发现了 `instanceof FlatRateShipping`，这个抽象就已经泄漏了。
- **有意识地利用类型系统让集合保持封闭或开放。** 如果各个变体是一个由你拥有的封闭集合，那么一个字符串字面量联合加上一个 `Record<ShippingMethodId, ShippingStrategy>`，可以让编译器标出缺失的策略。如果应当允许外部代码增加变体，就改为暴露接口和一个注册函数。
- **无状态的策略可以共享。** 单个实例可以服务于每一个上下文和每一个请求。带有可变状态的策略绝不能在并发请求之间共享。
- **两边都要测试。** 把每个具体策略当作一个纯粹的单元来测试，用一个伪策略来测试上下文，并保留一个运行真实装配的集成测试。
- **通过重构抵达。** 你很少需要一开始就使用策略模式。[以策略取代条件逻辑](../以策略取代条件逻辑/)和[以多态取代条件表达式](../以多态取代条件表达式/)描述了从 `switch` 安全地、一步步走向这个模式的途径。

## 已知应用

- JavaScript 的 `Array.prototype.sort` 和 Java 的 `Collections.sort` 接受一个比较函数或 `Comparator`，这是实践中使用最广泛的策略。
- .NET 集合接受 `IComparer<T>` 和 `IEqualityComparer<T>` 的实现，以改变排序和相等性。
- Node.js 的身份验证中间件 Passport.js 把它的身份验证机制称为“策略”，并为每个提供方加载一个（本地密码、OAuth、SAML 等等）。
- Java 的 `java.util.concurrent.ThreadPoolExecutor` 接受一个 `RejectedExecutionHandler`，由它决定线程池饱和时会发生什么。
- Java AWT 和 Swing 的容器把组件的摆放委托给一个 `LayoutManager`，这是一个用于布局的策略。
- 《设计模式》一书以 ET++ 和 InterViews 工具包中的断行策略作为引例。

## 相关模式

- [状态模式](../状态模式/)：结构相同，但对象随着自身状态的变化而切换自己的行为；在策略模式中，由客户端来选择。
- [模板方法模式](../模板方法模式/)：通过继承改变算法的一部分；策略模式则通过组合改变整个算法。
- [命令模式](../命令模式/)：同样把行为包装进一个对象，但目的是稍后请求一个动作、把它排队或撤销它，而不是在多个算法之间做选择。
- [装饰器模式](../装饰器模式/)：通过包装来改变对象的“外表”；策略模式通过替换一个内部部件来改变它的“内脏”（这是《设计模式》一书自己给出的对比）。
- [开闭原则](../开闭原则/)：策略模式是让模块对扩展开放、对修改封闭的最直接的方式之一。
- [组合优于继承](../组合优于继承/)：策略模式所践行的设计原则。
- [以策略取代条件逻辑](../以策略取代条件逻辑/)：把这个模式引入已有代码的重构手法。
- [高阶函数](../高阶函数/)：策略模式的函数式形式，其中的算法只是一个函数参数。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。策略模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 1 章通过策略模式介绍设计模式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Conditional with Polymorphism”。<https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Replace Conditional Logic with Strategy”。
- Joshua Bloch，*Effective Java*，第 2 版，Addison-Wesley，2008 年，第 21 条“Use function objects to represent strategies”。
- Peter Norvig，“Design Patterns in Dynamic Languages”，1996 年。展示了一等函数如何让许多模式（包括策略模式）几乎隐形。<https://norvig.com/design-patterns/>
- Refactoring.Guru，“Strategy”。<https://refactoring.guru/design-patterns/strategy>
- Wikipedia，“Strategy pattern”。<https://en.wikipedia.org/wiki/Strategy_pattern>
