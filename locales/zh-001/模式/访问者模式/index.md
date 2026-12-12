---
title: 访问者模式
slug: 访问者模式
category: object-oriented-design
kind: pattern
summary: 把作用于对象结构中各元素的一个操作表示为一个独立的对象，使你无需修改元素类就能增加新的操作。
aliases: []
tags:
  - gof
  - behavioral
  - double-dispatch
  - syntax-trees
related:
  - 双重分派
  - 组合模式
  - 解释器模式
  - 迭代器模式
  - 代数数据类型
  - 开闭原则
  - 策略模式
---
# 访问者模式

## 概要

有些操作（求值、打印、校验）原本会以一个方法的形式分散在结构中的每一个类里，访问者模式把这样的操作收拢到单个访问者对象中，每种元素类型对应一个方法。每个元素只有一个 `accept(visitor)` 方法，它回调访问者中对应的方法，这种技术被称为[双重分派](https://en.wikipedia.org/wiki/Double_dispatch)。之后，你就可以通过编写新的访问者来增加新的操作，而不必触碰元素类。

## 意图

表示一个作用于某对象结构中的各元素的操作。它使你可以在不改变各元素的类的前提下定义作用于这些元素的新操作。这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书的措辞，它准确地说明了其中的取舍：新的操作很廉价，新的元素类型则不然。

## 问题

一个促销引擎让营销人员为折扣构建资格规则：“购买 KETTLE-01 水壶或者消费至少 100 美元的金卡顾客，除非购物车中有礼品卡”。这些规则是由几种节点类型构成的树：最低小计、包含某个 SKU、顾客等级，以及组合子“全部满足”“任一满足”和“非”。营销人员在一个管理界面中构建它们，这些树以 JSON 的形式存储。

第一个操作是求值：这个购物车符合条件吗？于是每个节点类都得到了一个 `evaluate(cart)` 方法。然后，管理界面需要一段可读的描述，于是每个类都得到了 `describe()`。然后，缓存团队需要知道一条规则提到了哪些 SKU，以便店面在这些商品发生变化时让促销失效：每个类都得到了 `referencedSkus()`。然后，定价团队想要一个成本估算，以拒绝那些在结账时运行代价过高的规则。然后，合规部门想要一项检查，找出针对受保护类别的规则。

每一项新需求都要编辑全部六个节点类。这些节点类本应是一个小而稳定的词汇表，现在却导入了格式化辅助函数、缓存键和合规名单。“描述一条规则”的代码分散在六个文件中，所以评审它就意味着要打开所有这些文件。而且每个团队都需要为自己的功能修改同样的核心文件，于是冲突不断。

节点类型几乎不变。操作却源源不断。你希望每个操作都集中在一个地方。

## 背景与制约因素

- **结构是稳定的。** 元素类型的集合（这里是规则节点类型）很少变化，增加一种类型是一件经过深思熟虑、需要评审的事情。
- **操作在成倍增加。** 对结构的新分析、新变换和新渲染定期到来，而且常常来自不同的团队。
- **每个操作都需要针对类型的逻辑。** 描述一个“全部满足”节点与描述一项 SKU 检查不同，所以你无法写出一个通用的方法。
- **操作应当是内聚的。** “描述”的所有逻辑，连同它所积累的任何状态，都应当放在一起。
- **元素类应当保持专注。** 它们应当为领域建模，而不是承载每一个想要遍历它们的关注点。
- **单分派是不够的。** 大多数面向对象语言只根据一个对象的类型来选择方法；你需要这个选择同时取决于操作和元素类型。

## 解决方案

声明一个访问者接口，为每种具体元素类型提供一个方法，例如 `visitMinSubtotal` 和 `visitAllOf`。给每个元素一个 `accept(visitor)` 方法，它调用访问者中针对自身类型的方法，并把自己传进去。把每个操作写成一个实现访问者接口的类。要运行一个操作，就调用 `element.accept(operation)`。

参与者包括：

- **访问者（Visitor）**：一个接口，每种具体元素类型对应一个 `visitX` 方法。让它在结果类型上是泛型的，即 `RuleVisitor<R>`，可以让每个操作返回它自己类型的值。
- **具体访问者（Concrete visitors）**：各个操作，例如 `Evaluate`、`Describe` 和 `ReferencedSkus`。每个访问者都保存它自己的状态，例如正在被求值的购物车。
- **元素（Element）**：带有 `accept(visitor)` 的接口。
- **具体元素（Concrete elements）**：各个节点类。每个 `accept` 都只有一行，而且从不改变。
- **对象结构（Object structure）**：由元素组成的集合或树，常常是一个[组合模式](../组合模式/)结构。这里，组合节点持有子节点，访问者递归地进入它们。

这两次调用（先是 `rule.accept(visitor)`，然后是 `visitor.visitAllOf(rule)`）就是双重分派。第一次根据元素的类型进行选择，第二次根据访问者的类型进行选择，所以最终运行的方法同时取决于两者。

## 结构

```mermaid
classDiagram
    class Rule {
        <<interface>>
        +accept(visitor) R
    }
    class RuleVisitor~R~ {
        <<interface>>
        +visitMinSubtotal(rule) R
        +visitContainsSku(rule) R
        +visitCustomerTier(rule) R
        +visitAllOf(rule) R
        +visitAnyOf(rule) R
        +visitNot(rule) R
    }
    class MinSubtotal
    class ContainsSku
    class AllOf {
        +rules: Rule[]
    }
    class Evaluate
    class Describe
    class ReferencedSkus
    Rule <|.. MinSubtotal
    Rule <|.. ContainsSku
    Rule <|.. AllOf
    AllOf o--> Rule : children
    RuleVisitor <|.. Evaluate
    RuleVisitor <|.. Describe
    RuleVisitor <|.. ReferencedSkus
    Rule ..> RuleVisitor : accept calls
```

为了节省空间，图中省略了 `CustomerTierIs`、`AnyOf` 和 `Not`；它们的形态与其他节点相同。元素只依赖于访问者接口。每个具体访问者都实现每一个 `visit` 方法。增加一个新操作，意味着在右侧增加一个方框；增加一种新的元素类型，则意味着要在 `RuleVisitor` 中增加一个方法，因而也要在右侧的每一个访问者中增加它。

## 示例

元素类很小。它们唯一的行为就是 `accept`。

```typescript
type Tier = "standard" | "gold" | "platinum";

interface RuleVisitor<R> {
  visitMinSubtotal(rule: MinSubtotal): R;
  visitContainsSku(rule: ContainsSku): R;
  visitCustomerTier(rule: CustomerTierIs): R;
  visitAllOf(rule: AllOf): R;
  visitAnyOf(rule: AnyOf): R;
  visitNot(rule: Not): R;
}

interface Rule {
  accept<R>(visitor: RuleVisitor<R>): R;
}

class MinSubtotal implements Rule {
  constructor(readonly cents: number) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitMinSubtotal(this); }
}

class ContainsSku implements Rule {
  constructor(readonly sku: string) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitContainsSku(this); }
}

class CustomerTierIs implements Rule {
  constructor(readonly tier: Tier) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitCustomerTier(this); }
}

class AllOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAllOf(this); }
}

class AnyOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAnyOf(this); }
}

class Not implements Rule {
  constructor(readonly rule: Rule) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitNot(this); }
}
```

每个操作都是一个类，它的全部逻辑都在一起：

```typescript
interface CartSnapshot {
  subtotalCents: number;
  skus: ReadonlySet<string>;
  customerTier: Tier;
}

class Evaluate implements RuleVisitor<boolean> {
  constructor(private readonly cart: CartSnapshot) {}
  visitMinSubtotal(r: MinSubtotal): boolean { return this.cart.subtotalCents >= r.cents; }
  visitContainsSku(r: ContainsSku): boolean { return this.cart.skus.has(r.sku); }
  visitCustomerTier(r: CustomerTierIs): boolean { return this.cart.customerTier === r.tier; }
  visitAllOf(r: AllOf): boolean { return r.rules.every((child) => child.accept(this)); }
  visitAnyOf(r: AnyOf): boolean { return r.rules.some((child) => child.accept(this)); }
  visitNot(r: Not): boolean { return !r.rule.accept(this); }
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

class Describe implements RuleVisitor<string> {
  visitMinSubtotal(r: MinSubtotal): string { return `subtotal is at least ${dollars(r.cents)}`; }
  visitContainsSku(r: ContainsSku): string { return `cart contains ${r.sku}`; }
  visitCustomerTier(r: CustomerTierIs): string { return `customer is ${r.tier}`; }
  visitAllOf(r: AllOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" and ")})`; }
  visitAnyOf(r: AnyOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" or ")})`; }
  visitNot(r: Not): string { return `not ${r.rule.accept(this)}`; }
}

class ReferencedSkus implements RuleVisitor<string[]> {
  visitMinSubtotal(): string[] { return []; }
  visitContainsSku(r: ContainsSku): string[] { return [r.sku]; }
  visitCustomerTier(): string[] { return []; }
  visitAllOf(r: AllOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitAnyOf(r: AnyOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitNot(r: Not): string[] { return r.rule.accept(this); }
}
```

对于每一个操作，使用方式看起来都一样：

```typescript
const goldKettlePromo: Rule = new AllOf([
  new CustomerTierIs("gold"),
  new AnyOf([new ContainsSku("KETTLE-01"), new MinSubtotal(10_000)]),
  new Not(new ContainsSku("GIFT-CARD")),
]);

const cart: CartSnapshot = {
  subtotalCents: 6_499,
  skus: new Set(["KETTLE-01", "MUG-02"]),
  customerTier: "gold",
};

console.log(goldKettlePromo.accept(new Evaluate(cart)));   // true
console.log(goldKettlePromo.accept(new Describe()));
// (customer is gold and (cart contains KETTLE-01 or subtotal is at least $100.00) and not cart contains GIFT-CARD)
console.log(goldKettlePromo.accept(new ReferencedSkus())); // ["KETTLE-01", "GIFT-CARD"]
```

当合规部门在下个季度提出它的检查时，只需编写一个实现 `RuleVisitor<string[]>` 并返回违规项的新类。没有任何节点类需要改变。而当有人增加第七种节点类型时，编译器会列出每一个缺少新方法的访问者，这恰恰就是需要做出决定的操作清单。

在 TypeScript 中，借助一个[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)和一个穷尽的 `switch`，你常常可以用更少的代码获得同样的好处，因为这门语言可以直接根据 `kind` 字段进行分派：

```typescript
type RuleNode =
  | { kind: "minSubtotal"; cents: number }
  | { kind: "containsSku"; sku: string }
  | { kind: "allOf"; rules: RuleNode[] }
  | { kind: "not"; rule: RuleNode };

function referencedSkus(node: RuleNode): string[] {
  switch (node.kind) {
    case "minSubtotal": return [];
    case "containsSku": return [node.sku];
    case "allOf": return node.rules.flatMap(referencedSkus);
    case "not": return referencedSkus(node.rule);
    default: {
      const unhandled: never = node; // compile error if a kind is missing
      throw new Error(`unknown rule ${JSON.stringify(unhandled)}`);
    }
  }
}
```

这是对同一问题的函数式回答，即带有[模式匹配](https://en.wikipedia.org/wiki/Pattern_matching)的[代数数据类型](../代数数据类型/)。它还能直接对应到管理界面所存储的 JSON 上。对于你所拥有的数据，优先使用这种方式；当元素带有它们自己的行为或不变式时，或者当你在扩展一个已经暴露了访问者接口的库时，保留基于类的访问者模式。

## 何时使用

- 一个结构中的元素类型是稳定的，但你不断地在它们之上增加操作。
- 许多各不相同、互不相关的操作都需要为每个元素编写针对类型的逻辑，而你不想用它们把元素类弄得杂乱不堪。
- 你在处理[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)：编译器、代码检查工具、代码格式化工具、查询构建器和规则引擎。
- 操作需要在一次遍历中积累状态（符号表、累计成本、违规清单），这些状态很自然地放在访问者的字段中。
- 不同的团队拥有不同的操作，不应当需要编辑共享的元素类。
- 你的语言缺少基于类型的模式匹配，而你希望编译器标出每一个漏掉了新元素类型的操作。

## 何时不使用

- 元素类型经常变化。每一种新类型都会迫使访问者接口和每一个访问者随之改变，这与这个模式所优化的方向恰好相反。
- 只有一两个操作。元素上的方法或者普通的多态更简单。
- 你的语言拥有可辨识联合和穷尽的模式匹配（TypeScript、Rust、Kotlin、Scala、F#、现代的 Java 和 C#）。上面的“联合加 switch”形式能以更少的繁文缛节提供同样的安全性。
- 操作需要私有地访问元素的内部。访问者通过公开成员工作，所以你将不得不削弱封装。
- 你只需要遍历一个结构，并在每个元素上做同样的事情。那是[迭代器模式](../迭代器模式/)，或者一个简单的递归函数。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 增加新的操作不必触碰元素类 | 新的元素类型需要修改每一个访问者 |
| 每个操作的逻辑和状态都集中在一个类中 | 元素类必须暴露足够多的公开状态，访问者才能工作 |
| 元素类保持小巧，专注于领域 | 通过 `accept` 进行的两步分派是间接的，会让新手感到困惑 |
| 编译器会标出漏掉某种元素类型的访问者 | 样板代码：每个元素一个 `accept`，每个访问者中每种元素一个方法 |
| 可以跨越不共享任何有用基类的类层次结构工作 | 当每个访问者各自进行递归时，遍历顺序很容易变得不一致 |

核心矛盾就是[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)：你可以让增加新类型变得容易，或者让增加新操作变得容易，但普通的设计无法让两者都变得容易。经典的面向对象代码（每个类上每个操作一个方法）让新类型变得廉价，让新操作变得昂贵。访问者模式把这一点翻转了过来。当你的结构稳定而操作不稳定时选择它，并且要诚实地判断这两者中究竟是哪一个在真正变化。

## 实现要点

- **决定由谁来遍历。** 在访问者内部递归（如上所示），可以让每个操作控制顺序和短路。一个在每个节点上调用访问者的独立遍历器，可以去掉重复的递归代码，但会让提前退出变得更难。编译器常常两者都提供。
- **返回值，而不是修改状态。** 泛型的 `RuleVisitor<R>` 让访问者可以返回结果，这比写入一个共享字段的访问者组合得更好。只有当结果天然是逐步积累起来的（比如符号表）时，才使用累加器字段。
- **提供一个默认的基础访问者。** 一个其方法会递归进入子节点并返回中性值的基类，可以让每个具体访问者只覆盖它关心的节点。Babel 和 ESLint 的访问者就是这样工作的，以节点类型作为键。
- **按类型为方法命名。** 使用 `visitAllOf`，而不是重载 `visit`；TypeScript 没有运行时重载，而不同的名字让分派变得明确。
- **对于开放的层次结构，考虑使用无环访问者。** Robert C. Martin 的这个变体用每种元素类型一个小接口加上一次运行时检查，取代了单一的访问者接口，这样新的元素类型就不会迫使每一个访问者随之改变。你为这种灵活性付出的代价是编译期的完备性。
- **用变换型访问者重建不可变的树。** 一个返回新节点的访问者（`RuleVisitor<Rule>`）是在不修改树的情况下简化、优化或重写树的标准方式。
- **用小树测试每个访问者。** 访问者是关于树及其输入的纯函数，这让表驱动的测试变得很直接。

## 已知应用

- Babel 插件声明一个访问者对象，其方法以语法节点类型为键，Babel 的遍历器在遍历语法树时调用它们。
- ESLint 规则返回一个由节点类型处理函数组成的对象，代码检查工具在遍历语法树时调用它们。
- ANTLR 可以为任何语法生成一个访问者接口，每条解析规则对应一个方法。
- .NET 的 Roslyn 编译器平台为分析器和代码修复提供了 `CSharpSyntaxVisitor` 和 `CSharpSyntaxWalker` 基类。
- Java 的注解处理 API 在 `javax.lang.model` 中定义了 `ElementVisitor` 和 `TypeVisitor`。

## 相关模式

- [双重分派](../双重分派/)：访问者模式用来同时根据元素类型和操作类型选择行为的机制。
- [组合模式](../组合模式/)：访问者通常遍历的结构；组合节点把访问者传给它们的子节点。
- [解释器模式](../解释器模式/)：把一种语法定义为一个类层次结构；访问者模式是为它增加求值、打印和分析的常用方式。
- [迭代器模式](../迭代器模式/)：遍历一个结构，但没有针对类型的行为；访问者模式为每种元素类型增加行为。
- [代数数据类型](../代数数据类型/)：函数式的替代方案，用模式匹配取代 `accept` 和 `visit`。
- [开闭原则](../开闭原则/)：访问者模式让元素类对修改保持封闭，同时对新的操作保持开放，但对新的元素类型放弃了同样的性质。
- [策略模式](../策略模式/)：同样把行为打包进一个对象，但一个策略是一个算法、一个接口，而不是每种元素类型一个方法。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。访问者模式最初的目录条目。
- Robert Nystrom，*Crafting Interpreters*，Genever Benning，2021 年，“Representing Code”一章。一步步构建了一个语法树访问者，并讨论了表达式问题。<https://craftinginterpreters.com/representing-code.html>
- Robert C. Martin，“Acyclic Visitor”，收录于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1997 年。
- Jens Palsberg 和 C. Barry Jay，“The Essence of the Visitor Pattern”，第 22 届国际计算机软件与应用会议（COMPSAC）论文集，IEEE，1998 年。
- Philip Wadler，“The Expression Problem”，发往 java-genericity 邮件列表的消息，1998 年。正是这条短讯为访问者模式所处一侧的那个问题命了名。
- Terence Parr，*The Definitive ANTLR 4 Reference*，Pragmatic Bookshelf，2013 年。讲解了为解析树生成的监听器和访问者。
- Jamie Kyle，“Babel Plugin Handbook”。<https://github.com/jamiebuilds/babel-handbook>
- Refactoring.Guru，“Visitor”。<https://refactoring.guru/design-patterns/visitor>
- Wikipedia，“Visitor pattern”。<https://en.wikipedia.org/wiki/Visitor_pattern>
