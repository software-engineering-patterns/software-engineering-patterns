---
title: 折叠继承体系
slug: 折叠继承体系
category: refactorings
kind: refactoring
summary: 当一个子类与它的超类已经变得如此相似、以至于把它们分开只会增加间接层时，把子类合并到超类之中，或者把超类合并到子类之中。
aliases:
  - 折叠继承体系
  - Collapse Hierarchy
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - 移除子类
  - 提炼超类
  - 内联类
  - 函数上移
  - 函数下移
  - 冗赘的元素
  - 夸夸其谈通用性
  - 溜溜球问题
---
# 折叠继承体系

## 概要

折叠继承体系在一个父类和一个子类不再有足够的差异、不值得成为两个类时，把它们合并成一个单一的类。你挑选一个保留下来，用上移或下移重构把另一个类中的每一个字段和方法都搬移进去，把所有的引用都指向幸存者，然后删除空的类。它出现在 Martin Fowler 的 *Refactoring* 第 2 版的第 12 章，是偿还一个[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))层次结构中的[冗赘的元素](../冗赘的元素/)或[夸夸其谈通用性](../夸夸其谈通用性/)的方式之一。

## 动机

层次结构会漂移。一个超类之所以被提炼出来，是因为计划了两个子类；其中一个被删除了。一个子类曾经覆写了五个方法；当其中四种行为被证明是通用的之后，它们被上移了。一个框架要求一个基类；框架被移除了，而基类留了下来。在每一种情况下，你最终都得到了两个类，而一个就足够了，每一位读者都要为这种拆分付出代价：

- 要理解一个对象，他们必须阅读两个文件，并弄清楚哪些方法来自哪里。
- 他们会想知道是否存在其他子类，或者是否预期会有其他子类，并为此进行搜索。
- 他们看到 `extends`，就会假设存在一种设计意图（“这种东西有好几个种类”），而这已经不再是事实了。
- 测试为两个层次分别编写，或者两个层次都没有测试，因为没有人确定哪一个层次拥有这种行为。

当一个类与它的父类不再有所不同时，Fowler 的建议很简单：合并它们。检验标准不是“这个层次结构是否完美？”，而是“这种分离是否仍然告诉了读者某种真实的东西？”。

**折叠继承体系与移除子类。** 两者很容易混淆，而选择很重要。[移除子类](../移除子类/)适用于有好几个子类、而它们剩下的差异只是数据的情况：你用一个字段取代这些子类，使差异作为一个值存留下来。折叠继承体系适用于差异本身已经消失了的情况：没有任何东西需要记录在一个字段之中，所以你只需合并。如果你最终会得到一个只有一个可能取值的字段，那么你想要的就是折叠继承体系。

**折叠继承体系与内联类。** [内联类](../内联类/)是针对组合的同一种思想：一个做得太少的委托对象被折叠回它的拥有者之中。折叠继承体系是它的继承版本。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一步之后都进行测试。

1. **选择要移除哪一个类。** 通常幸存者是名称能更好地描述合并后的类的那一个，而那常常是调用方已经在使用的那一个。如果外部代码会实例化子类，保留子类的名称并移除父类，造成的干扰可能会更小；如果代码在许多地方把父类作为一个类型来引用，就保留父类。
2. **把所有东西都搬移到幸存者之中。** 如果子类要被移除，就使用[字段上移](../字段上移/)和[函数上移](../函数上移/)；如果超类要被移除，就使用[字段下移](../字段下移/)和[函数下移](../函数下移/)。在一个子类方法覆写了一个父类方法的地方，通常子类的版本胜出；确保没有任何东西仍然依赖于旧的父类行为。
3. **调整所有对被移除的类的引用**，使它们使用幸存者：类型注解、`new` 表达式、`instanceof` 检查、导入、依赖注入的注册，以及以类名为键的序列化或映射配置。
4. **删除空的类。**
5. **测试。**

如果还有其他子类继承着你正要移除的那个类，就停下来。你面对的不是一个可以折叠的两层层次结构；你面对的是一个有好几个子类的父类，而正确的手法很可能是[移除子类](../移除子类/)，或者什么都不做。

## 示例

一个订阅服务以一个通用的基类起步，因为团队预期会有好几种计费模式。最终只有按月计费上线了。

```typescript
// subscription.ts
export abstract class Subscription {
  protected status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    protected nextRenewal: Date,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  abstract renew(today: Date): void;
  abstract priceCents(): number;
}

// monthly-subscription.ts
import { Subscription } from "./subscription.js";

export class MonthlySubscription extends Subscription {
  constructor(
    id: string,
    customerId: string,
    planCode: string,
    nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {
    super(id, customerId, planCode, nextRenewal);
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}

// checkout.ts
const sub = new MonthlySubscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
```

只有一个子类，而业务部门后来已经决定，年度套餐将会是通过开票系统一次按十二个月计费的月度套餐，而不是一种新的订阅类型。抽象基类现在向读者讲述的是一个不真实的故事。

**第 1 步：选择幸存者。** 调用方构造的是 `MonthlySubscription`，但整个代码库中的类型注解写的都是 `Subscription`，而“subscription”（订阅）正是业务部门对它的称呼。保留 `Subscription`；移除 `MonthlySubscription`。

**第 2 步：把所有东西都上移。** 构造函数参数、字段以及两个具体的方法都搬移到父类之中。`abstract` 声明消失了，因为函数体现在就在那里，而这个类也不再是抽象的了。

```typescript
// subscription.ts
export class Subscription {
  private status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    private nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  get renewsOn(): Date {
    return new Date(this.nextRenewal);
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}
```

注意随之而来的一些小清理。`protected` 变成了 `private`，因为已经没有可以与之共享的子类了。添加了一个 `renewsOn` getter，因为过去有一个测试会深入子类内部去检查日期；合并后的类可以坦诚地把它暴露出来。

**第 3 到第 5 步：更新引用并删除文件。**

```typescript
// checkout.ts
import { Subscription } from "./subscription.js";

const sub = new Subscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
sub.renew(new Date("2026-06-01"));
console.log(sub.renewsOn.toISOString().slice(0, 10)); // 2026-07-01
console.log(sub.priceCents()); // 1900
```

现在在整个项目范围内搜索 `MonthlySubscription` 应该什么都找不到，包括配置文件、数据库映射元数据，以及会记录类名的日志或分析代码。TypeScript 编译器会找到代码中的引用；它找不到一个 JSON 映射中的字符串 `"MonthlySubscription"`。

如果以后确实出现了第二种计费模式，那也没关系。你可以再次运行[提炼超类](../提炼超类/)，这一次有两个真实的例子可以用来进行概括，而不是一个想象出来的例子。从具体的重复中提炼出来的层次结构，往往比预先设计出来的层次结构更好。

## 何时使用

- **当一个超类恰好只有一个子类、并且没有更多子类的计划时。** 这个抽象并没有抽象出任何东西。
- **当一个子类什么都没有增加、或者几乎什么都没有增加时。** 随着时间的推移，它的覆写被上移或者被删除了，剩下的只是一个名称。
- **当一个要求使用这个基类的框架或库已经被移除时。** 这个基类是那个依赖留下的化石。
- **当读者总是在两个层次之间迷失方向时。** 如果人们为了理解子类而经常要打开父类，反之亦然，那么一个类更容易记在脑子里。
- **在其他重构让一个层次变空之后。** 函数上移和函数下移常常会让一个类变得空洞；趁着上下文还很清晰的时候折叠它。

## 何时不使用

- **当存在其他子类时。** 把一个父类折叠到好几个子类中的一个之中，会破坏其他子类。考虑[移除子类](../移除子类/)，或者不去动这个层次结构。
- **当剩下的差异是真实的数据时。** 如果子类仍然意味着“这是加急的那一种”，折叠就会丢失那份信息。使用[移除子类](../移除子类/)，它会把差异保留为一个字段。
- **当超类是一个已发布的扩展点时。** 如果一个库暴露了一个抽象类供使用者继承，那么你的代码只有一个子类并不意味着全世界只有一个。移除它会破坏使用者。
- **当基类是为了测试或模拟而存在时。** 有些代码库把一个抽象类用作测试替身的接口。在 TypeScript 中，优先为那个角色使用一个 `interface`，然后再折叠具体的类。
- **当第二个子类确实即将到来时。** 如果第二个种类被安排在下一个迭代中，而不是“有朝一日”，那么现在折叠、下周再重新提炼，只是在制造波动。

## 逆向重构

Fowler 的目录中没有一个单一的逆操作。[提炼超类](../提炼超类/)会根据现有的类重新创建一个父类，而当特定于种类的行为回归时，下移重构或[以子类取代类型码](../以子类取代类型码/)会重新创建一个子类。

## 相关模式

- [移除子类](../移除子类/)：当子类仍然有所不同、但只在数据上有所不同时使用；折叠继承体系适用于它们根本不再有所不同的情况。
- [提炼超类](../提炼超类/)：常常创建出这个层次结构的手法，也是如果再次需要时可以求助的手法。
- [内联类](../内联类/)：组合方面的类似手法，把一个太小的委托对象折叠回它的拥有者之中。
- [函数上移](../函数上移/)和[函数下移](../函数下移/)：把一个类清空到另一个类之中的各个单独手法。
- [冗赘的元素](../冗赘的元素/)：一个不再物有所值的类的异味。
- [夸夸其谈通用性](../夸夸其谈通用性/)：那些为了从未到来的种类而构建的基类背后的异味。
- [溜溜球问题](../溜溜球问题/)：折叠所减少的、深层或不必要的层次结构的阅读代价。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”收录了折叠继承体系。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Collapse Hierarchy”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/collapseHierarchy.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。主张通过重构远离那些不再需要的模式和抽象。
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。它对简单性以及不为想象中的未来进行构建的强调，是移除未被使用的抽象的动机。
- TypeScript 手册，“Classes”，关于 `abstract`、`protected` 和 `private` 成员。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Yo-yo problem”。<https://en.wikipedia.org/wiki/Yo-yo_problem>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
