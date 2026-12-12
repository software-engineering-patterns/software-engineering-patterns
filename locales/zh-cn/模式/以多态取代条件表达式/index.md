---
title: 以多态取代条件表达式
slug: 以多态取代条件表达式
category: refactorings
kind: refactoring
summary: 把一个按类型进行切换的条件判断的每一个分支移进一个它自己的类之中，让语言的动态分派挑选出正确的行为。
aliases:
  - 以多态取代条件表达式
  - Replace Conditional with Polymorphism
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - 重复的-switch
  - 以子类取代类型码
  - 以策略取代条件逻辑
  - 引入特例
  - 策略模式
  - 状态模式
  - 分解条件表达式
  - 开闭原则
---
# 以多态取代条件表达式

## 概要

以多态取代条件表达式取出一个根据它所查看的事物的种类来挑选行为的 `switch` 或 `if`/`else` 链，并把每一个分支移进一个代表那个种类的类（或对象）之中。原来的条件判断变成了一次单一的方法调用，而[动态分派](https://en.wikipedia.org/wiki/Dynamic_dispatch)替你选择分支。它是 Martin Fowler 的 *Refactoring* 中“Simplifying Conditional Logic”一章里的重构手法之一，也是治疗在许多地方重复出现的同一个类型检查的经典疗法。

## 动机

单独一个针对类型的 `switch` 很少会成为问题。你读一遍，就能看到每一种情况，然后继续前进。麻烦开始于同一个 switch 在一个代码库中出现了三次、五次、十次：一次用于计算价格，一次用于决定限额，一次用于渲染标签，一次用于选择支持队列。每一个 switch 都编码了成为一个“专业版套餐”或一批“货运货物”意味着什么的一个切片，而那些知识是分散的。添加一个新的种类意味着要找出每一个 switch，而你漏掉的那一个就会变成生产环境中的一个缺陷。Fowler 把这种异味命名为[重复的 switch](../重复的-switch/)，而它是[霰弹式修改](../霰弹式修改/)的一种特定的、令人痛苦的形式。

[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))把这一点扭转了过来。你得到的不再是许多每一个都了解每一种种类的函数，而是每个种类一个、了解关于它自己的一切的类。添加一个种类意味着添加一个类。修改一个种类的行为意味着编辑一个文件。这是在单项重构的尺度上的[开闭原则](../开闭原则/)：种类的集合变得对扩展开放，而调用代码则保持封闭。

Fowler 还指出了第二种更不显眼的用途。有时你有一个带有若干变体的基础行为：大多数情况做同样的事情，而少数情况做一些特别的事情。把共同的行为放在一个超类之中，让子类只覆写不同的部分。那个过去说着“如果它是这些特殊情况之一，就改为这样做”的条件判断，消失在了覆写之中。

表明这项重构会有回报的信号：

- 同一个 `switch (x.type)` 或 `if (x.kind === ...)` 链出现在不止一个函数之中。
- 每一个分支都有好几行长，以至于条件判断隐藏了真正的逻辑。
- 新的种类经常到来，而每一次添加都会触及许多文件。
- 当有人编辑另一个种类的分支时，针对某一个种类的测试总是会失败。

## 做法

Fowler 的步骤，针对 TypeScript 做了调整。每一步之后都运行测试。

1. **确保有某个东西可以承载行为。** 如果类型是一个普通记录上的一个字符串或枚举字段，就先为每一个种类创建一个类，通常是用[以子类取代类型码](../以子类取代类型码/)。如果这条记录被广泛共享、无法变成一个类，就把它包装在一个新的类之中。
2. **创建一个为每一个种类返回正确实例的工厂。** 这是唯一一个仍然按类型进行切换的地方。[以工厂函数取代构造函数](../以工厂函数取代构造函数/)描述了这一手法。
3. **修改调用代码，使它经过工厂。** 调用方现在持有的是正确的类的一个实例，即使每一个类仍然有着相同的行为。
4. **把包含条件判断的函数搬移到基类之上。** 如果条件判断只是一个更大的函数的一部分，就先使用[提炼函数](../提炼函数/)，使条件判断独立出来。
5. **挑选一个子类，并用那个子类的分支的一份副本覆写这个方法。** 调整方法体，让它使用 `this` 而不是类型字段。运行测试。
6. **对每一个分支重复上述步骤。** 每完成一个之后，你可以把基类方法中的分支作为死代码保留到最后，或者用一个 throw 取代它，以捕捉任何被遗漏的分派。
7. **把默认情况留在基类之中，或者让这个方法成为抽象的。** 如果现在每一个种类都覆写了这个方法，就把它声明为 `abstract`，使编译器强制将来的种类实现它。
8. **对每一个按同一个类型进行切换的函数重复上述步骤。** 每一个都变成这个层次结构上的一个方法。

当条件判断描述的是一个带有少数例外的基础行为时，步骤是相同的，但基类保留共同的逻辑，只有例外情况才得到覆写。

## 示例

一个软件即服务产品有三种订阅套餐。套餐是订阅记录上的一个字符串，而三个不同的模块都按它进行切换。

```typescript
type PlanCode = "free" | "pro" | "enterprise";

interface Subscription {
  accountId: string;
  plan: PlanCode;
  seats: number;
  annual: boolean;
  negotiatedSeatPriceCents?: number;
}

export function monthlyChargeCents(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 0;
    case "pro": {
      const perSeat = sub.annual ? 1_000 : 1_200;
      return perSeat * sub.seats;
    }
    case "enterprise": {
      const perSeat = sub.negotiatedSeatPriceCents ?? 2_500;
      return Math.max(perSeat * sub.seats, 50_000);
    }
  }
}

export function seatLimit(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 3;
    case "pro":
      return 100;
    case "enterprise":
      return Number.POSITIVE_INFINITY;
  }
}

export function supportResponseHours(sub: Subscription): number {
  if (sub.plan === "enterprise") return 1;
  if (sub.plan === "pro") return 24;
  return 72;
}
```

计费团队拥有 `monthlyChargeCents`，产品团队拥有 `seatLimit`，而支持团队拥有 `supportResponseHours`。当公司添加一个“团队”套餐时，所有三个团队都必须记得修改他们的代码。总会有人忘记。

**第 1 步和第 2 步：类和一个工厂。** 为每一种套餐把记录包装在一个类之中，并用一个工厂来执行剩下的唯一一个 switch。

```typescript
abstract class Plan {
  constructor(protected readonly sub: Subscription) {}

  abstract monthlyChargeCents(): number;
  abstract seatLimit(): number;

  supportResponseHours(): number {
    return 72;
  }

  canAddSeat(): boolean {
    return this.sub.seats < this.seatLimit();
  }
}

export function planFor(sub: Subscription): Plan {
  switch (sub.plan) {
    case "free":
      return new FreePlan(sub);
    case "pro":
      return new ProPlan(sub);
    case "enterprise":
      return new EnterprisePlan(sub);
  }
}
```

**第 5 到第 7 步：把每一个分支移进它的类之中。** 免费套餐保留默认的支持响应时间；其他套餐覆写它。

```typescript
class FreePlan extends Plan {
  monthlyChargeCents(): number {
    return 0;
  }
  seatLimit(): number {
    return 3;
  }
}

class ProPlan extends Plan {
  private static readonly MONTHLY_SEAT_CENTS = 1_200;
  private static readonly ANNUAL_SEAT_CENTS = 1_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.annual ? ProPlan.ANNUAL_SEAT_CENTS : ProPlan.MONTHLY_SEAT_CENTS;
    return perSeat * this.sub.seats;
  }
  seatLimit(): number {
    return 100;
  }
  override supportResponseHours(): number {
    return 24;
  }
}

class EnterprisePlan extends Plan {
  private static readonly LIST_SEAT_CENTS = 2_500;
  private static readonly MINIMUM_CENTS = 50_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.negotiatedSeatPriceCents ?? EnterprisePlan.LIST_SEAT_CENTS;
    return Math.max(perSeat * this.sub.seats, EnterprisePlan.MINIMUM_CENTS);
  }
  seatLimit(): number {
    return Number.POSITIVE_INFINITY;
  }
  override supportResponseHours(): number {
    return 1;
  }
}
```

**之后。** 调用方询问套餐，并且再也不会去看套餐代码了。

```typescript
const sub: Subscription = { accountId: "acct_481", plan: "pro", seats: 12, annual: true };
const plan = planFor(sub);

console.log(plan.monthlyChargeCents()); // 12000
console.log(plan.canAddSeat()); // true
console.log(plan.supportResponseHours()); // 24
```

现在添加一个“团队”套餐，意味着一个新的类，以及 `planFor` 中的一个新的 case。因为 `monthlyChargeCents` 和 `seatLimit` 是 `abstract` 的，所以在新的类实现它们之前，TypeScript 编译器会拒绝构建。因为 `supportResponseHours` 有一个默认值，所以除非有人另作决定，团队套餐会得到 72 小时的支持响应，而那是一个你现在可以在一个地方看到的产品决策。还要注意 `canAddSeat` 位于基类之上，并且对每一种套餐都有效；过去需要它自己的 switch 的行为，常常可以借助多态方法来表达。

### TypeScript 的替代方案：穷尽的联合类型

TypeScript 给了你一个传统面向对象语言所缺乏的强大替代方案。借助一个[带标签的联合类型](https://en.wikipedia.org/wiki/Tagged_union)和 `strict` 模式，当函数必须返回一个值时，一个漏掉了某个 case 的 `switch` 会编译失败，而一个 `never` 检查会把这一点变得明确：

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled plan: ${JSON.stringify(value)}`);
}

export function seatLimitOf(sub: Subscription): number {
  switch (sub.plan) {
    case "free": return 3;
    case "pro": return 100;
    case "enterprise": return Number.POSITIVE_INFINITY;
    default: return assertNever(sub.plan);
  }
}
```

这消除了重复的 switch 最糟糕的风险（被漏掉的 case），而无需引入类。两者之间的选择是一个缩微版的[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)。类让添加一个新的种类变得廉价，而让添加一个新的操作变得昂贵，因为每一个类都需要新的方法。穷尽的 switch 让添加一个操作变得廉价，而让添加一个种类变得昂贵。如果你的套餐经常变化而你的操作很稳定，多态会胜出。如果种类的集合是固定的，而新的操作（报表、导出、迁移）不断到来，那么一个带有穷尽 switch 的联合类型通常会更好，而[访问者模式](../访问者模式/)模式是获得同样性质的面向对象方式。

## 何时使用

- **当同一个类型 switch 出现在好几个函数之中时。** 每个种类一个类，把分散的知识收集到一个地方。这是核心情况。
- **当新种类被添加的频率高于新操作时。** 每一个新的种类都变成一个新的类，而不是对每一个 switch 的编辑。
- **当大多数种类共享行为、而少数种类有所不同时。** 一个带有覆写的基类，比一个满是特殊情况的条件判断更清楚地表达了“通常如此，除了这些之外”。
- **当分支很长、并且携带着它们自己的数据时。** 企业版定价需要一个协商价格和一个最低消费；免费定价什么都不需要。类让每一个种类恰好持有它所需要的状态。
- **当行为应当随着状态的改变而在运行时改变时。** 那时对象就变成了状态，而这项重构会把你引向[状态模式](../状态模式/)模式。

## 何时不使用

- **当只有一个地方的一个条件判断时。** 一个只出现一次的 switch，已经是对规则最直接的表达了。为它建立一个类层次结构就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- **当条件判断关乎的是值、而不是种类时。** `if (total > 5_000)` 是一条业务规则，而不是一个类型。多态帮不上忙；[分解条件表达式](../分解条件表达式/)或[合并条件表达式](../合并条件表达式/)才能帮上忙。
- **当种类的集合是封闭的、而操作不断增多时。** 一个带有穷尽 switch 的可辨识联合类型，如上所示，让每一个操作都保持在一个可读的函数之中，而编译器仍然会捕捉到被漏掉的 case。
- **当数据来自序列化边界时。** 从 JSON 或数据库中解析出来的记录是普通对象。在每一个边界上把它们包装在类之中是要花费精力的；一个联合类型和纯函数可能更适合你的架构。
- **当各个“种类”只在一个小小的值上有所不同时。** 如果套餐之间唯一的区别是一个数字，就把这个数字放在一张查找表或配置之中。为一张表的每一行建立一个类是小题大做。
- **当你会需要多重分派时。** 如果行为同时取决于两个对象的种类（例如货物类型和承运商），单分派的多态就会变得别扭。考虑一张表、一个[访问者模式](../访问者模式/)，或者保留条件判断。

## 逆向重构

Fowler 的目录中没有单独命名的逆操作，但你可以沿着同一条路往回走。当子类不再承载足以证明它们存在价值的行为时，[移除子类](../移除子类/)把子类折叠回一个类型字段，而[折叠继承体系](../折叠继承体系/)把一个子类合并到它的父类之中。在那之后，行为又一次存在于条件判断之中。当一个层次结构已经萎缩成每一个类都只覆写一个微不足道的方法时，这就是正确的手法。

## 相关模式

- [重复的 switch](../重复的-switch/)：这项重构最直接处理的代码异味。
- [以子类取代类型码](../以子类取代类型码/)：通常是第一步，创建出分支将要移入的类。
- [以策略取代条件逻辑](../以策略取代条件逻辑/)：Joshua Kerievsky 的变体，把分支移进由原来的类所持有的独立的策略对象之中，而不是为它创建子类。当宿主类已经有一个层次结构，或者当行为应当可以在运行时被替换时，优先使用它。
- [策略模式](../策略模式/)：当变化的行为位于一个委托对象之中时，你最终得到的设计模式。
- [状态模式](../状态模式/)：当种类在一个对象的生命周期中发生变化时，你最终得到的设计模式。
- [引入特例](../引入特例/)：同一种思想对某一个特定种类的有针对性的应用，通常是“缺失”或“未知”。
- [分解条件表达式](../分解条件表达式/)：当条件判断测试的是值而不是类型时的正确工具。
- [开闭原则](../开闭原则/)：这项重构付诸实践的原则。
- [访问者模式](../访问者模式/)：当操作比种类变化得更频繁时的替代方案。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”给出了以多态取代条件表达式及其完整的做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Conditional with Polymorphism”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。同名的最初条目。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。涵盖了 Replace Conditional Logic with Strategy 和 Replace State-Altering Conditionals with State。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。策略、状态和访问者模式。
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。开闭原则的来源，以及一段支持动态绑定而反对类型分情况分析的详尽论证。
- Philip Wadler，“The Expression Problem”，发往 Java Genericity 邮件列表的消息，1998 年。为添加种类与添加操作之间的权衡命了名。
- TypeScript 手册，“Narrowing”，包括可辨识联合类型以及用 `never` 进行的穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Polymorphism (computer science)”。<https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
