---
title: 保持对象完整
slug: 保持对象完整
category: refactorings
kind: refactoring
summary: 当一个调用方从一个对象中取出好几个值、只是为了把它们传给一个函数时，就把对象本身传过去，让函数读取它所需要的东西。
aliases:
  - 保持对象完整
  - Preserve Whole Object
tags:
  - refactoring
  - parameters
  - functions
  - coupling
related:
  - 引入参数对象
  - 过长参数列表
  - 数据泥团
  - 依恋情结
  - 以查询取代参数
  - 改变函数声明
  - 搬移函数
  - 迪米特法则
---
# 保持对象完整

## 概要

保持对象完整用一个单一的参数，也就是对象本身，取代一组全都从同一个对象中读取出来的参数。调用方不再写 `discountFor(customer.tier, customer.joinedAt, customer.lifetimeSpendCents)`，而是写 `discountFor(customer)`，由函数自己读取这三个值。它是 Martin Fowler 的 *Refactoring* 中的 API 重构手法之一，它缩短了参数列表，从调用方中移除了重复的拆解代码，并且让函数在以后需要从同一个对象中多取一个值时更有韧性。

## 动机

寻找这样一种模式：一个调用方把一个对象拆开，只是为了让一个函数可以把这些碎片重新组装起来。调用方并不关心这些碎片；它持有一位客户，并想要一个折扣。每一个调用点都重复着同样的拆解，而每一个都是一个有人可能会在本该传入 `customer.lastOrderAt` 的地方传入 `customer.joinedAt` 的地方，因为两者都是日期，而编译器无法区分它们。

传入整个对象一次性地修复了好几件事情：

- **更短的参数列表。** [过长参数列表](../过长参数列表/)难以阅读，也很容易出错，尤其是当好几个参数共享同一个类型时。一个类型良好的参数很难被误用。
- **更少的重复拆解。** 每一个原来写着 `a.x, a.y, a.z` 的调用方都缩减成了 `a`。那种拆解是一小块[重复代码](../重复代码/)，在每一个调用点上重复出现。
- **更容易演进。** 当折扣规则以后还要取决于客户所在的地区时，你修改函数体，而不修改其他任何东西。如果使用独立的参数，你就要修改每一个调用方，而那正是[霰弹式修改](../霰弹式修改/)的形态。
- **一个关于逻辑应当属于哪里的更清晰的信号。** 一旦函数接收一个 `Customer`，并把它的整个函数体都花在向那位客户提问上，就很明显，这段逻辑可能应该位于 `Customer` 自身之上。Fowler 直接指出了这一点：当一个对象的好几个部分一起进入一个函数时，这常常揭示出了[依恋情结](../依恋情结/)，而[搬移函数](../搬移函数/)就是下一步。

通常的反对意见是耦合。一个接收三个数字的函数不依赖于任何东西；一个接收一个 `Customer` 的函数依赖于 `Customer` 类型。这个反对意见是真实存在的，它也是不应用这项重构的主要理由（见下文）。但在大多数应用程序代码中，函数在概念上已经了解这个领域对象了；独立的参数只是隐藏了这一事实。在 TypeScript 中，你还有一条其他语言所缺乏的中间道路：得益于[结构类型](https://en.wikipedia.org/wiki/Structural_type_system)，你可以接收整个对象，同时只声明你所使用的那一部分，例如 `Pick<Customer, "tier" | "joinedAt" | "lifetimeSpendCents">`。调用方传入对象；函数则与它不读取的字段保持解耦。

保持对象完整与[引入参数对象](../引入参数对象/)很接近，两者很容易混淆。引入参数对象适用于一组值总是一起出现、但还没有任何对象持有它们的情况：你为这个[数据泥团](../数据泥团/)创建一个新的类型。保持对象完整适用于对象已经存在、而调用方正在把它拆开的情况。如果你发现自己正在编写一个新的 `DiscountInputs` 类型，而它的字段是直接从 `Customer` 复制过来的，那么你可能想要的是保持对象完整。

## 做法

Fowler 的第 2 版描述了一个在每一步都能让代码保持可运行的序列，即使在你无法一次性修改所有调用方的情况下也同样有效。

1. **创建一个带有你想要的参数列表的空函数。** 给它一个临时的、容易搜索的名称，例如 `discountForCustomer`。它接收整个对象。
2. **让新函数调用旧函数。** 在函数体中，拆解对象并进行委托：`return discountFor(c.tier, c.joinedAt, c.lifetimeSpendCents)`。运行类型检查器。
3. **把每一个调用方改为使用新函数，一次一个。** 每一次修改之后都运行测试。一些调用方现在可能会有一些只是为了喂给旧调用而存在的局部变量；用[移除死代码](../移除死代码/)或[内联变量](../内联变量/)移除它们。
4. **把旧函数内联到新函数之中。** 一旦再没有其他人调用原函数，就应用[内联函数](../内联函数/)，使逻辑位于新函数之中，并直接从对象中读取。
5. **用[改变函数声明](../改变函数声明/)把新函数重命名为原来的名称**，并更新调用方。支持“重命名符号”的编辑器可以一步完成这件事。

并不是每一个调用方都必须迁移。如果一个调用方是从好几个来源（一个表单、一个查询结果、一条消息）而不是从一个对象中组装出这些值的，就暂时让它继续使用旧函数。在迁移期间，你可以让两个函数并存，并在以后再决定那个调用方应当构建一个正规的对象，还是保留基本类型的版本。

如果你的编辑器支持带有默认表达式的“修改签名”，它有时可以一次性完成第 1 到第 4 步。要审查结果，因为工具有时会在调用点上留下现在已经不再使用的局部变量。

## 示例

一家订阅制企业在续订一个套餐时计算一项忠诚度折扣。这条规则取决于客户的等级、他们成为客户已经有多久，以及他们花费了多少。

```typescript
type Tier = "basic" | "plus" | "pro";

interface Customer {
  id: string;
  name: string;
  tier: Tier;
  joinedAt: Date;
  lifetimeSpendCents: number;
  region: "us" | "eu" | "apac";
}

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function loyaltyDiscountRate(
  tier: Tier,
  joinedAt: Date,
  lifetimeSpendCents: number,
  asOf: Date,
): number {
  const years = (asOf.getTime() - joinedAt.getTime()) / MS_PER_YEAR;
  let rate = tier === "pro" ? 0.05 : tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (lifetimeSpendCents >= 500_000) rate += 0.03;
  return Math.min(rate, 0.1);
}
```

有三个不同的地方调用它：续订作业、结账页面，以及预览明年价格的账户仪表盘。

```typescript
// renewal job
const rate = loyaltyDiscountRate(
  customer.tier,
  customer.joinedAt,
  customer.lifetimeSpendCents,
  runDate,
);

// account dashboard
const preview = loyaltyDiscountRate(
  account.owner.tier,
  account.owner.joinedAt,
  account.owner.lifetimeSpendCents,
  new Date(),
);
```

每一个调用方都以同样的顺序拆解出同样的三个字段。现在业务部门希望欧盟客户能多得到一个百分点。按照当前的签名，这意味着要增加第四个从客户派生出来的参数，并在每一个调用点上进行编辑。

**第 1 步和第 2 步：一个进行委托的新函数。**

```typescript
export function loyaltyDiscountRateFor(customer: Customer, asOf: Date): number {
  return loyaltyDiscountRate(
    customer.tier,
    customer.joinedAt,
    customer.lifetimeSpendCents,
    asOf,
  );
}
```

**第 3 步：逐个迁移调用方，**每迁移一个之后都运行测试。

```typescript
const rate = loyaltyDiscountRateFor(customer, runDate);
const preview = loyaltyDiscountRateFor(account.owner, new Date());
```

**第 4 步和第 5 步：内联并重命名。** 当旧函数上没有调用方剩下之后，把它的函数体折叠进新函数之中，并收回原来的名称。这也是 TypeScript 让你可以收窄依赖的地方。参数类型只列出规则所读取的字段，所以一个测试可以传入一个小小的字面量，而函数也不会与 `name` 或 `id` 耦合。

```typescript
export type LoyaltyProfile = Pick<
  Customer,
  "tier" | "joinedAt" | "lifetimeSpendCents" | "region"
>;

export function loyaltyDiscountRate(customer: LoyaltyProfile, asOf: Date): number {
  const years = (asOf.getTime() - customer.joinedAt.getTime()) / MS_PER_YEAR;
  let rate = customer.tier === "pro" ? 0.05 : customer.tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (customer.lifetimeSpendCents >= 500_000) rate += 0.03;
  if (customer.region === "eu") rate += 0.01;
  return Math.min(rate, 0.1);
}
```

欧盟规则落在了一个地方。调用方没有改变，因为它们传入的已经是客户了。

```typescript
const rate = loyaltyDiscountRate(customer, runDate);

// In a unit test, a literal that satisfies the narrowed type is enough.
const rateForTest = loyaltyDiscountRate(
  { tier: "plus", joinedAt: new Date("2021-01-01"), lifetimeSpendCents: 120_000, region: "eu" },
  new Date("2026-01-01"),
);
```

注意 `asOf` 仍然是一个参数。它并不来自客户，而把它传进来能让函数保持确定性和可测试性。那是对[以参数取代查询](../以参数取代查询/)的有意运用：日期是一个输入，而不是函数应当自己去查找的东西。

现在看一看函数体。每一行都在向客户提问。那是一个暗示，表明这条规则可能应该作为一个方法属于一个 `Customer` 或 `LoyaltyProfile` 类，而一次[搬移函数](../搬移函数/)就能把它送到那里。是否要迈出那一步，取决于你的代码库是把客户建模为普通数据，还是建模为丰富的对象；两者都是合理的。

## 何时使用

- **当调用方从同一个对象中取出两个或更多的值、只是为了把它们传下去时。** 每一个调用点上重复出现的 `x.a, x.b, x.c` 是最清晰的信号。
- **当函数以后很可能需要从那个对象中获取更多数据时。** 业务规则会增长。传入对象意味着下一个字段只是对一个函数的修改，而不是对每一个调用方的修改。
- **当好几个参数共享同一个类型、并且很容易被调换时。** 连续的两个日期或三个数字是一场随时会发生的意外；一个对象参数不可能以错误的顺序被传入。
- **当你正准备把逻辑搬移到对象之上时。** 先接收整个对象，会让函数对它的依赖变得明确，从而为用[搬移函数](../搬移函数/)治疗[依恋情结](../依恋情结/)做好准备。
- **当被调用方已经依赖于对象所在的模块时。** 如果函数与这个类型位于同一个模块或层次之中，传入对象不会增加新的耦合。

## 何时不使用

- **当函数绝不能依赖于对象的类型时。** 一个通用的工具函数，例如一个日期差辅助函数或一个货币格式化函数，不应当接收一个 `Customer`。传入基本类型能让它在整个代码库中保持可复用。把一个低层模块耦合到一个高层的领域类型上，会颠倒你的依赖关系。
- **当被调用方位于另一个限界上下文或服务之中时。** 跨越一个模块、包或网络边界传递一个完整的内部实体，会泄漏它的形态。只发送另一方所需要的值，或者一个属于那个边界的专用类型。
- **当函数只使用一个值时。** `formatTier(customer.tier)` 比 `formatTier(customer)` 更清晰。只有当从同一个来源获取两个或更多的值时，这项重构才物有所值。
- **当并非所有调用方都拥有完整的对象时。** 如果一些调用方是根据一个表单、一个查询结果或一条消息来构建这些值的，那么强迫它们构造一个虚假的 `Customer` 比原来的参数列表更糟糕。使用[引入参数对象](../引入参数对象/)定义一个双方都能提供的更小的类型，或者用 `Pick` 收窄参数。
- **当对象是可变的、被共享的，而函数会在以后才运行时。** 把一个对象传给一个会存储它或异步运行的函数，意味着函数看到的是对象在那一刻的样子，而不是它在调用时的样子。如果调用方的本意是传入一张快照，就传入那些值或者一份副本。
- **当它会扩大一个安全或隐私方面的暴露面时。** 一个会记录或序列化其实参的函数，现在会处理整个对象，包括诸如电子邮件或支付详情之类它从来都不需要的字段。

## 逆向重构

Fowler 的目录没有命名一个直接的逆操作。在实践中，当你需要让一个函数与一个类型解耦时，你会用[改变函数声明](../改变函数声明/)把它的签名改为只接收它所使用的值，然后调用方再次拆解对象。在 TypeScript 中，用 `Pick` 或一个小接口收窄参数类型，常常可以在不修改调用点的情况下给你那种解耦。

## 相关模式

- [引入参数对象](../引入参数对象/)：针对还没有任何对象持有这些值的情况的兄弟手法；创建一个对象，然后传递它。
- [过长参数列表](../过长参数列表/)：这项重构最常处理的代码异味。
- [数据泥团](../数据泥团/)：总是一起出现的值；如果它们已经位于一个对象之中，就保持它完整。
- [依恋情结](../依恋情结/)：一个从一个对象中读取许多字段的函数，可能应该属于那个对象。
- [以查询取代参数](../以查询取代参数/)：移除一个函数可以自己推导出来的参数，通常是从你现在传入的整个对象中推导。
- [改变函数声明](../改变函数声明/)：用于重塑签名的一般性重构，在最后的重命名步骤中使用。
- [搬移函数](../搬移函数/)：一旦函数对对象的依赖变得明确，常见的后续步骤。
- [迪米特法则](../迪米特法则/)：一个提醒，要传入函数直接与之交谈的对象，而不是一个它必须穿行而过的遥远的拥有者。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”介绍了保持对象完整，以及这里所使用的委托函数做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Preserve Whole Object”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的目录条目以及相关的“Long Parameter List”异味。
- Alexander Shvets，“Preserve Whole Object”，Refactoring.Guru。<https://refactoring.guru/preserve-whole-object>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 7 章讨论了如何选择例程参数并保持参数列表简短。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 3 章“Functions”，关于函数实参和实参对象。
- TypeScript 手册，“Utility Types”，包括 `Pick`。<https://www.typescriptlang.org/docs/handbook/utility-types.html>
- Wikipedia，“Coupling (computer programming)”。<https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
