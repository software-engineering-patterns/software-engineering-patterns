---
title: 双重分派
slug: 双重分派
category: object-oriented-design
kind: pattern
summary: 通过两次链式的虚调用（每次解析其中一个类型），根据两个对象的运行时类型来选择要运行的代码。
aliases:
  - 多重多态
  - Multiple polymorphism
tags:
  - polymorphism
  - behavioral
  - dispatch
  - type-systems
related:
  - 访问者模式
  - 多态
  - 以多态取代条件表达式
  - 代数数据类型
  - 开闭原则
  - 解释器模式
  - 组合模式
---
# 双重分派

## 概要

在面向对象语言中，普通的方法调用根据一个对象（接收者）的运行时类型来挑选实现。双重分派则根据两个对象的运行时类型来挑选实现：第一次调用解析接收者的类型，然后这个接收者回调参数对象，并把自己传过去，于是第二次调用解析另一个类型。Dan Ingalls 在 1986 年为 Smalltalk 描述了这种技术，它是[访问者模式](../访问者模式/)内部的引擎。

## 别名

多重多态（Multiple polymorphism），这是 Ingalls 原始论文中使用的术语。双重分派是[多重分派](https://en.wikipedia.org/wiki/Multiple_dispatch)在两个参数时的特例，有些语言（Common Lisp 的 CLOS、Julia）原生地提供了多重分派。

## 意图

根据一次操作中两个参与者的具体类型来选择行为，而不进行类型测试，使每一种组合都有自己位置清晰的实现，并让编译器帮助你保持组合集合的完整。

## 问题

一个开票服务为每张发票的每一行计算销售税。税额同时取决于两件事：卖的是什么，以及在哪里卖。在美国的某个州，实物商品按州税率征税，除非它是食品而该州免征食品税。在美国的某个州，数字下载内容只在对数字商品征税的州才征税。在简化的模型中，服务不征税。在欧盟国家，实物商品缴纳标准增值税（VAT）税率，食品和电子书缴纳优惠税率，服务缴纳标准税率。

第一个实现看起来是这样的：

```typescript
function taxFor(item: LineItem, place: Jurisdiction): number {
  if (place instanceof UsState) {
    if (item instanceof PhysicalGood) { /* food exemption, state rate */ }
    else if (item instanceof DigitalGood) { /* digital flag */ }
    else if (item instanceof ServiceItem) { return 0; }
  } else if (place instanceof EuCountry) {
    if (item instanceof PhysicalGood) { /* reduced rate for food */ }
    // ...
  }
  throw new Error("unsupported combination");
}
```

每一种新的商品类型或司法管辖区，都意味着要找到每一个这样的类型测试嵌套并增加分支。漏掉一处，错误就会在运行时、在生产环境中，在第一张碰上那个缺失组合的发票上浮现出来。普通的多态并不能直接帮上忙：`LineItem` 上的一个方法知道商品的类型，却只能通过接口看到司法管辖区，反之亦然。重载看起来可能有帮助，但 TypeScript 根本没有运行时重载，而在 Java 和 C# 中，重载是在编译时根据声明类型而不是实际类型来选择的。

## 背景与制约因素

- **行为取决于一对类型。** 单凭任何一个类型都无法决定结果。
- **语言给你的是单分派。** 虚调用只根据接收者进行选择。
- **类型测试很脆弱。** `instanceof` 链把关于每一种组合的知识分散开来，并且在增加一个类型时，会悄无声息地失败或在运行时失败。
- **你想要编译期的完备性。** 增加一个类型，应当在每一个必须处理它的地方产生错误。
- **两个层次结构以不同的速度变化。** 司法管辖区经常增加；商品种类很少增加。哪一边变化得更多，决定了哪一边的扩展是廉价的。
- **相互知晓是有代价的。** 让两个层次结构彼此了解，会把它们耦合在一起。

## 解决方案

把决策拆分成两次虚调用。

1. 客户端调用第一个对象上的一个方法，并把第二个对象传进去：`item.taxIn(jurisdiction)`。单分派解析出商品的具体类型。
2. 在内部，每个具体商品调用第二个对象上的一个方法，这个方法的名称（或者在支持重载的语言中，它的参数类型）编码了商品自己的类型，并把自己传过去：`jurisdiction.taxOnPhysical(this)`。单分派现在解析出司法管辖区的类型，而商品的类型已经由被调用的是哪个方法确定了下来。

最终运行的方法，例如 `EuCountry.taxOnPhysical`，静态地知道两个具体类型，并且只包含针对这一对类型的规则。

参与者包括：

- **主元素（Primary element）**（`LineItem` 及其子类）：声明第一个分派方法，并在每个子类中转发给另一个参与者上特定于类型的方法。
- **次处理者（Secondary handler）**（`Jurisdiction` 及其子类）：为每一种主元素类型声明一个方法，并为每一对类型实现规则。
- **客户端（Client）**：调用第一个方法，从不测试类型。

[访问者模式](../访问者模式/)正是这种安排，只是把次处理者改名为“访问者”，把第一个方法改名为 `accept`，其目标是在一个稳定的元素层次结构上增加新的操作。双重分派是机制；访问者是建立在它之上的一种设计。

## 结构

```mermaid
sequenceDiagram
    participant C as Invoice (client)
    participant I as PhysicalGood
    participant J as EuCountry
    C->>I: taxIn(jurisdiction)
    Note over I: dispatch 1 resolves item type
    I->>J: taxOnPhysical(this)
    Note over J: dispatch 2 resolves jurisdiction type
    J-->>I: tax in cents
    I-->>C: tax in cents
```

发票持有类型为 `LineItem` 的各行，以及一个类型为 `Jurisdiction` 的司法管辖区。它调用 `taxIn`。第一次虚调用落在 `PhysicalGood` 中，它知道自己是实物，于是调用 `taxOnPhysical`。第二次虚调用落在 `EuCountry` 中。两跳，没有类型测试，而规则就住在一个以这对类型命名的方法里。

## 示例

下面的税率仅作示意，不构成税务建议。

```typescript
type Cents = number;

interface Jurisdiction {
  readonly code: string;
  taxOnPhysical(item: PhysicalGood): Cents;
  taxOnDigital(item: DigitalGood): Cents;
  taxOnService(item: ServiceItem): Cents;
}

interface LineItem {
  readonly sku: string;
  readonly priceCents: Cents;
  taxIn(place: Jurisdiction): Cents;
}

class PhysicalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isFood: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnPhysical(this); }
}

class DigitalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isEbook: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnDigital(this); }
}

class ServiceItem implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnService(this); }
}

const pct = (cents: Cents, rate: number): Cents => Math.round(cents * rate);

class UsState implements Jurisdiction {
  constructor(
    readonly code: string,
    private readonly rate: number,
    private readonly taxesDigital: boolean,
    private readonly exemptsFood: boolean,
  ) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return item.isFood && this.exemptsFood ? 0 : pct(item.priceCents, this.rate);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return this.taxesDigital ? pct(item.priceCents, this.rate) : 0;
  }
  taxOnService(_item: ServiceItem): Cents { return 0; }
}

class EuCountry implements Jurisdiction {
  constructor(readonly code: string, private readonly standard: number, private readonly reduced: number) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return pct(item.priceCents, item.isFood ? this.reduced : this.standard);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return pct(item.priceCents, item.isEbook ? this.reduced : this.standard);
  }
  taxOnService(item: ServiceItem): Cents { return pct(item.priceCents, this.standard); }
}
```

客户端只看到这两个接口：

```typescript
function invoiceTax(lines: readonly LineItem[], place: Jurisdiction): Cents {
  return lines.reduce((sum, line) => sum + line.taxIn(place), 0);
}

const cart: LineItem[] = [
  new PhysicalGood("COFFEE-1KG", 2_400, true),
  new PhysicalGood("GRINDER", 8_900, false),
  new DigitalGood("BREW-GUIDE-EPUB", 1_200, true),
  new ServiceItem("INSTALL", 5_000),
];

const places: Record<string, Jurisdiction> = {
  "US-WA": new UsState("US-WA", 0.065, true, true),
  "US-CA": new UsState("US-CA", 0.0725, false, true),
  NL: new EuCountry("NL", 0.21, 0.09),
};

for (const [code, place] of Object.entries(places)) {
  console.log(code, invoiceTax(cart, place));
}
// US-WA 657   (grinder 579 + e-book 78)
// US-CA 645   (grinder only)
// NL 3243     (216 + 1869 + 108 + 1050)
```

增加一个 `Subscription` 商品类型，编译器就会拦住你，直到 `Jurisdiction` 有了 `taxOnSubscription`，并且两个司法管辖区都实现了它。增加一个 `CanadianProvince`，你只需编写一个类；其他什么都不变。

### TypeScript 原生的替代方案

TypeScript 程序员常常把封闭的变体集合建模为可辨识联合，而不是类层次结构。你可以借助一张以两个判别字段为键的表，并使用一个模板字面量类型，让编译器检查整个矩阵，从而获得同样的“每一对都已处理”的保证：

```typescript
type Item =
  | { kind: "physical"; priceCents: Cents; isFood: boolean }
  | { kind: "digital"; priceCents: Cents; isEbook: boolean }
  | { kind: "service"; priceCents: Cents };
type Place = { kind: "us"; rate: number; taxesDigital: boolean } | { kind: "eu"; standard: number; reduced: number };

type Rule<I extends Item["kind"], P extends Place["kind"]> =
  (item: Extract<Item, { kind: I }>, place: Extract<Place, { kind: P }>) => Cents;
type RuleTable = { [K in `${Item["kind"]}:${Place["kind"]}`]:
  K extends `${infer I extends Item["kind"]}:${infer P extends Place["kind"]}` ? Rule<I, P> : never };

const rules: RuleTable = {
  "physical:us": (i, p) => (i.isFood ? 0 : pct(i.priceCents, p.rate)),
  "digital:us": (i, p) => (p.taxesDigital ? pct(i.priceCents, p.rate) : 0),
  "service:us": () => 0,
  "physical:eu": (i, p) => pct(i.priceCents, i.isFood ? p.reduced : p.standard),
  "digital:eu": (i, p) => pct(i.priceCents, i.isEbook ? p.reduced : p.standard),
  "service:eu": (i, p) => pct(i.priceCents, p.standard),
};

function taxOf(item: Item, place: Place): Cents {
  const rule = rules[`${item.kind}:${place.kind}`] as (i: Item, p: Place) => Cents;
  return rule(item, place);
}
```

在这里，分派是一次查表，而不是两次虚调用，缺失的键会导致编译错误。`taxOf` 中唯一的那次类型转换，是 TypeScript 无法自行关联两个判别字段所付出的代价。

## 何时使用

- 一次操作的结果取决于两个对象的具体类型，例如游戏实体之间的碰撞处理、按商品和司法管辖区计算的税额，或者在成对的格式之间进行转换。
- 你正要针对两个类型码编写嵌套的 `instanceof` 或 `switch` 代码块。
- 你希望在增加一个类型时，编译器能标出每一个缺失的组合。
- 你在实现[访问者模式](../访问者模式/)，并想理解 `accept` 为什么存在。
- 一个层次结构是稳定的，而另一个在增长：把特定于类型的方法放在增长一方的接口上，这样增长就意味着增加类。

## 何时不使用

- 行为只取决于一个类型。普通的多态，或者[以多态取代条件表达式](../以多态取代条件表达式/)，就足够了。
- 两个层次结构都经常增长。主元素一方的每一个新类型，都会触及次处理者一方的每一个类。这就是[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)，而双重分派只是转移了痛苦。
- 各种组合大多相同，只有少数例外。一条默认规则加上一个小小的覆盖查找表，比 N 乘以 M 个方法更简单。
- 你的语言拥有多重分派，或者对元组进行穷尽的[模式匹配](https://en.wikipedia.org/wiki/Pattern_matching)（Julia、CLOS、Rust、Scala、OCaml）。使用原生的特性。
- 你无法修改主元素类（它们来自一个库）。你无法加上第一个分派方法，所以改用一张以类型为键的查找表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有类型测试；每一对的规则都有自己的具名方法 | 两个层次结构变得相互知晓，形成循环依赖 |
| 增加一个类型时，编译器会报告缺失的组合 | 增加一个主元素类型会触及每一个次处理者类 |
| 可以在普通的单分派语言中工作 | 控制流在对象之间来回跳转，更难追踪 |
| 能与访问者、组合和解释器自然地结合 | N 乘以 M 个方法增长得很快；每个主元素类中都有样板代码 |
| 速度快：两次虚调用，没有反射 | 对称的操作（A 与 B 等于 B 与 A）需要小心处理，以避免规则重复 |

核心矛盾在于你让哪一条变化的轴线变得廉价。双重分派让增加次处理者类型（司法管辖区、访问者、操作）变得廉价，让增加主元素类型变得昂贵。如果你猜错了哪一边会增长，你就会得到两者最坏的一面。在做选择之前看一看你的变更历史，当两边都经常变化时，优先采用表驱动或模式匹配的设计。

## 实现要点

- **不要依靠重载来进行第二次分派。** 在 Java 和 C# 中，把 `visit(Physical)` 和 `visit(Digital)` 写成重载之所以可行，只是因为调用发生在具体类的内部，在那里 `this` 有一个精确的静态类型。如果从外部用一个基类型的变量来调用，重载会被静态地选定，运行的就是错误的方法。TypeScript 没有运行时重载，所以要使用不同的方法名。
- **显式地处理对称的组合。** 对于碰撞，要决定 `asteroid.collideWith(ship)` 和 `ship.collideWith(asteroid)` 是否共用一条规则，并把其中一个路由到另一个。
- **有意识地提供默认值。** 一个带有默认实现的抽象基处理者可以节省样板代码，但会把这个模式本来要消除的“悄无声息地落空”问题带回来。对于任何重要的东西，优先使用显式的方法。
- **算术运算是经典的案例。** Ingalls 的论文使用了数值类型的强制转换：`Integer + Float` 无论操作数顺序如何，都应当产生一个 `Float`。Python 的 `__add__` 和 `__radd__` 协议是同一思想在语言层面的版本。
- **测试。** 编写一个表驱动的测试，每一对类型一行。如果这张表缺了一行，代码可能也缺了。

## 已知应用

- Ingalls 的论文在 Smalltalk 中把这种技术应用于混合类型的算术运算，以及在不同的输出介质上显示图形对象，在那里，代码同时取决于形状和介质。
- javac 编译器的树 API（带有 `TreeVisitor` 的 `com.sun.source.tree.Tree.accept`）和 Eclipse JDT 的 `ASTVisitor`，都是基于语法树的访问者，因而也是双重分派。
- Python 的二元运算符会先尝试左操作数的方法，然后回退到右操作数的反射方法（例如 `__radd__`），所以结果同时取决于两个操作数的类型。
- C# 的 `dynamic` 类型在运行时根据参数类型进行重载解析，这无需回调就实现了双重分派。
- Julia 和 Common Lisp 的 CLOS 根据所有参数的类型选择方法，让双重分派成为一项内置特性。

## 相关模式

- [访问者模式](../访问者模式/)：双重分派最著名的应用，在一个元素层次结构上增加操作。
- [多态](../多态/)：单分派，双重分派把它链接了两次的基本构件。
- [以多态取代条件表达式](../以多态取代条件表达式/)：针对一条类型轴线的重构手法；双重分派把它扩展到两条。
- [代数数据类型](../代数数据类型/)：函数式的替代方案，对一对变体进行穷尽匹配，取代了两次调用。
- [开闭原则](../开闭原则/)：双重分派让一个层次结构对扩展保持开放，另一个保持封闭。
- [解释器模式](../解释器模式/)和[组合模式](../组合模式/)：访问者和双重分派常常在其上运作的树形结构。

## 参考文献与延伸阅读

- Daniel H. H. Ingalls，“A Simple Technique for Handling Multiple Polymorphism”，*Proceedings of OOPSLA '86*，ACM，1986 年。<https://doi.org/10.1145/28697.28732>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。访问者一章讨论了双重分派。
- Scott Meyers，*More Effective C++: 35 New Ways to Improve Your Programs and Designs*，Addison-Wesley，1996 年。第 31 条“Making functions virtual with respect to more than one object”详细讲解了碰撞处理。
- Philip Wadler，“The Expression Problem”，发往 java-genericity 邮件列表的电子邮件，1998 年。<https://homepages.inf.ed.ac.uk/wadler/papers/expression/expression.txt>
- Sonya E. Keene，*Object-Oriented Programming in Common Lisp: A Programmer's Guide to CLOS*，Addison-Wesley，1989 年。原生的多重方法。
- Julia 文档，“Methods”。<https://docs.julialang.org/en/v1/manual/methods/>
- Wikipedia，“Double dispatch”。<https://en.wikipedia.org/wiki/Double_dispatch>
