---
title: 组合模式
slug: 组合模式
category: object-oriented-design
kind: pattern
summary: 把对象组合成树形结构，让客户端通过同一个接口来对待单个对象和对象组。
aliases:
  - 对象树
  - Object Tree
tags:
  - gof
  - structural
  - recursion
  - trees
related:
  - 装饰器模式
  - 迭代器模式
  - 访问者模式
  - 解释器模式
  - 责任链模式
  - 享元模式
  - 生成器模式
  - 命令模式
---
# 组合模式

## 概要

组合模式让单个对象（叶子）和对象的容器（组合）拥有一个共同的接口，并允许容器持有这两种对象中的任意一种。客户端在一棵[树](https://en.wikipedia.org/wiki/Tree_(data_structure))的根上调用一个操作，这个操作会在整棵树中递归下去，于是客户端永远不必问“这是一个东西还是多个东西？”它是建模部分与整体层次结构的标准方式，例如文档、菜单、文件系统、商品套装和组织结构图。

## 别名

“对象树”（Object Tree）是一个非正式的名字。这个模式有时也被描述为“部分-整体层次结构”，这正是《设计模式》一书在其意图中所用的说法。

## 意图

将对象组合成树形结构以表示“部分-整体”的层次结构，并使得客户对单个对象和组合对象的使用具有一致性。重点在后半句。树很容易构建；这个模式关注的是让客户端不必在意一个节点与一棵子树之间的区别。

## 问题

一家在线咖啡器具商店既销售单件商品（一台磨豆机、一把水壶、一袋咖啡豆），也销售套装。“手冲必备”套装包含一把水壶、一个滤杯和两包滤纸。后来市场部又推出了“家庭咖啡师入门”套装，其中包含一台磨豆机、两袋咖啡豆以及整个“手冲必备”套装，并额外再打九折。

第一个实现把套装存储为一个 SKU（库存单位）列表，并在购物车服务中用一个循环来计算套装的价格。当套装开始包含套装时，有人为一层嵌套又加了第二个循环。现在，同样的“如果是套装，就遍历它的部件”的逻辑出现在定价、运输重量、库存可用性检查、装箱单和退货流程中。每一份副本处理嵌套的方式都略有不同。可用性检查只深入一层，所以当仓库里的滤纸已经缺货时，网站还在欢快地销售入门套装。每一个涉及目录商品的新功能都必须了解套装，而每一个由忘了这件事的人编写的功能都有缺陷。

在“单件还是组”上反复进行的类型检查就是那个异味。你希望套装回答“你多少钱？”和“我能卖出多少？”的方式，与单件商品完全一样。

## 背景与制约因素

- **结构是递归的。** 组包含条目，也包含其他组，深度不限。
- **客户端希望使用同一套词汇。** 购物车、运费计算器和装箱单都不应根据条目的种类进行分支。
- **组的行为通常是子节点行为的聚合。** 价格是打了折的总和，重量是总和，可用性是各部件中的最小值。
- **新种类的叶子会出现。** 礼品卡、数字下载和服务都应当能放进套装，而不必触碰套装的代码。
- **有些操作只对组有意义。** 给单件商品添加子节点是没有意义的，这与拥有一个统一接口的愿望相互牵制。
- **不变式跨越整棵树。** 套装不能直接或间接地包含自己，而共享的部件必须被正确计数。

## 解决方案

定义一个组件接口，声明客户端所需的操作。在叶子类中实现它，由叶子自己完成工作；在组合类中也实现它，组合类持有一个子组件列表，并通过委托给子节点、再合并结果的方式实现每个操作。由于组合本身也是一个组件，组合可以包含组合，递归也就自然而然地形成了。

参与者包括：

- **组件（Component）**：共同的接口，例如带有 `priceCents()`、`weightGrams()` 和 `requirements()` 的 `CatalogItem`。
- **叶子（Leaf）**：没有子节点、直接实现各项操作的对象，例如 `Product`。
- **组合（Composite）**：存储子节点、并通过遍历它们来实现各项操作的对象，例如 `Bundle`。它还提供子节点管理（`add`，通常还有 `remove`）。
- **客户端（Client）**：通过组件接口与任意 `CatalogItem` 打交道。

这个模式的核心处有一个设计抉择：在哪里声明子节点管理。《设计模式》一书讨论了*透明性*（在组件上声明 `add` 和 `remove`，使客户端永远不需要知道具体类型，代价是叶子必须拒绝这些调用）与*安全性*（只在组合上声明它们，使类型系统防止向叶子添加子节点，代价是构建树时需要进行类型检查）之间的取舍。在 TypeScript 中，安全性通常是更好的默认选择：树在少数几个地方构建，却在许多地方使用。

## 结构

```mermaid
classDiagram
    class CatalogItem {
        <<interface>>
        +sku: string
        +name: string
        +priceCents() number
        +weightGrams() number
        +requirements(multiplier, into) Map
        +outline(depth) string[]
    }
    class Product {
        +priceCents() number
        +weightGrams() number
    }
    class Bundle {
        -entries: BundleEntry[]
        +add(item, quantity) Bundle
        +priceCents() number
        +weightGrams() number
    }
    CatalogItem <|.. Product
    CatalogItem <|.. Bundle
    Bundle o--> "0..*" CatalogItem : children
```

`Product` 和 `Bundle` 都实现了 `CatalogItem`。从 `Bundle` 指回 `CatalogItem`（而不是 `Product`）的聚合关系，正是让这个结构成为递归结构的原因：套装的子节点可以是商品，也可以是其他套装。持有一个 `CatalogItem` 的客户端调用 `priceCents()`；商品返回自己的价格，而套装询问每个子节点，然后应用自己的折扣。

## 示例

组件接口涵盖了商店对任何可售条目的需求。`requirements` 把一个条目展平为它所消耗的叶子 SKU，这是当同一个部件出现在多个分支中时检查库存的正确方式。

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface CatalogItem {
  readonly sku: string;
  readonly name: string;
  priceCents(): number;
  weightGrams(): number;
  /** Adds the leaf SKUs this item consumes, times multiplier, to the map. */
  requirements(multiplier: number, into: Map<string, number>): Map<string, number>;
  outline(depth?: number): string[];
}

class Product implements CatalogItem {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents; }
  weightGrams() { return this.unitWeightGrams; }

  requirements(multiplier: number, into: Map<string, number>) {
    return into.set(this.sku, (into.get(this.sku) ?? 0) + multiplier);
  }

  outline(depth = 0) {
    return [`${"  ".repeat(depth)}${this.name} (${this.sku}) ${money(this.unitPriceCents)}`];
  }
}

interface BundleEntry { item: CatalogItem; quantity: number }

class Bundle implements CatalogItem {
  private readonly entries: BundleEntry[] = [];

  constructor(readonly sku: string, readonly name: string, private readonly discountPercent = 0) {}

  add(item: CatalogItem, quantity = 1): this {
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError(`Invalid quantity ${quantity}`);
    if (item === this || (item instanceof Bundle && item.contains(this))) {
      throw new Error(`Adding ${item.sku} to ${this.sku} would create a cycle`);
    }
    this.entries.push({ item, quantity });
    return this;
  }

  contains(target: CatalogItem): boolean {
    return this.entries.some(({ item }) => item === target || (item instanceof Bundle && item.contains(target)));
  }

  priceCents() {
    const gross = this.entries.reduce((sum, e) => sum + e.item.priceCents() * e.quantity, 0);
    return Math.round((gross * (100 - this.discountPercent)) / 100);
  }

  weightGrams() {
    return this.entries.reduce((sum, e) => sum + e.item.weightGrams() * e.quantity, 0);
  }

  requirements(multiplier: number, into: Map<string, number>) {
    for (const e of this.entries) e.item.requirements(multiplier * e.quantity, into);
    return into;
  }

  outline(depth = 0) {
    const pad = "  ".repeat(depth);
    const off = this.discountPercent ? `, ${this.discountPercent}% off` : "";
    return [
      `${pad}${this.name} (${this.sku}) ${money(this.priceCents())}${off}`,
      ...this.entries.flatMap((e) =>
        e.item.outline(depth + 1).map((line, i) => (i === 0 && e.quantity > 1 ? `${line} x${e.quantity}` : line)),
      ),
    ];
  }
}
```

构建树发生在一个地方，通常是根据目录数据来构建：

```typescript
const grinder = new Product("GRND-200", "Burr grinder", 12_900, 2_300);
const kettle = new Product("KTL-GOOSE", "Gooseneck kettle", 5_900, 1_100);
const dripper = new Product("DRP-02", "Ceramic dripper", 2_400, 450);
const filters = new Product("FLT-100", "Paper filters, 100 pack", 650, 180);
const beans = new Product("BEAN-1KG", "Espresso beans, 1 kg", 2_400, 1_000);

const pourOver = new Bundle("KIT-POUR", "Pour-Over Essentials", 5)
  .add(kettle)
  .add(dripper)
  .add(filters, 2);

const starter = new Bundle("KIT-START", "Home Barista Starter", 10)
  .add(grinder)
  .add(beans, 2)
  .add(pourOver)
  .add(filters); // the same leaf can appear in several branches
```

现在每个客户端对待套装都与对待商品完全一样。购物车不知道哪个是哪个，而库存检查在与现有库存比较之前，先在整棵树范围内汇总需求：

```typescript
interface CartLine { item: CatalogItem; quantity: number }

function cartTotals(lines: readonly CartLine[]) {
  return {
    subtotalCents: lines.reduce((s, l) => s + l.item.priceCents() * l.quantity, 0),
    shippingGrams: lines.reduce((s, l) => s + l.item.weightGrams() * l.quantity, 0),
  };
}

function sellable(item: CatalogItem, onHand: ReadonlyMap<string, number>): number {
  const needed = item.requirements(1, new Map());
  let max = Number.POSITIVE_INFINITY;
  for (const [sku, perUnit] of needed) max = Math.min(max, Math.floor((onHand.get(sku) ?? 0) / perUnit));
  return Number.isFinite(max) ? max : 0;
}

const cart: CartLine[] = [
  { item: starter, quantity: 1 },
  { item: beans, quantity: 3 },
];

const stock = new Map([["GRND-200", 14], ["KTL-GOOSE", 9], ["DRP-02", 30], ["FLT-100", 20], ["BEAN-1KG", 50]]);

console.log(cartTotals(cart));
console.log(sellable(starter, stock)); // 6: filters run out first (3 per kit, 20 on hand)
console.log(starter.outline().join("\n"));
// Home Barista Starter (KIT-START) ... , 10% off
//   Burr grinder (GRND-200) $129.00
//   Espresso beans, 1 kg (BEAN-1KG) $24.00 x2
//   Pour-Over Essentials (KIT-POUR) ... , 5% off
//     Gooseneck kettle (KTL-GOOSE) $59.00
//     ...
```

礼品卡、订阅或数字下载都只是另一个实现 `CatalogItem` 的类，它可以被放进任何套装，而无需编辑 `Bundle`、购物车或库存检查。

## 何时使用

- 你的领域有一个真正的、深度任意的部分-整体层次结构：套装中的套装、文件夹中的文件夹、章节中的章节、团队中的团队。
- 客户端应当以同样的方式对待单个条目和一组条目，而你发现“如果是组，就循环”的逻辑在各个功能中重复出现。
- 组的行为是子节点行为的自然聚合（求和、最小值、全部、任一、拼接）。
- 你需要在运行时根据数据构建结构，例如根据配置构建菜单，或者根据策略文件构建规则树。
- 你希望新的叶子类型能够放进现有的组中，而不必修改组的代码。

## 何时不使用

- 层次结构的形状固定且很浅（订单总是有明细行，而明细行从不包含订单）。带有显式字段的普通类型更加清晰。
- 叶子和组需要截然不同的操作。把它们强行放在一个接口后面，会在一半的类上产生抛出“不支持”的方法。
- 结构是一个带有共享节点和环的图，而不是一棵树。组合模式的递归操作假定结构是一棵树；在图上，它们会重复计数，或者永不终止。
- 操作的变化远比节点类型的变化频繁。如果你不断增加新的操作（导出、审计、计税），考虑使用[访问者模式](../访问者模式/)，或者在可辨识联合类型上使用普通函数。
- 你需要按类型施加严格的规则，限定组可以包含什么（“托盘可以包含箱子，但不能包含其他托盘”）。统一的组件接口让这类约束很难用类型来表达。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端用同一个接口处理一个条目或一整棵树 | 组件接口可能变得过于泛化，以至于说不出任何具体的东西 |
| 递归只存在于一个类中，而不是每个调用者中 | 限制组合接受哪些子节点需要运行时检查 |
| 新的叶子和组合类型可以直接接入，无需修改客户端 | 深层的树会让简单的调用变得昂贵且难以剖析 |
| 天然适合在运行时由数据驱动构建的结构 | 透明性（叶子上有子节点方法）与安全性（只有组合上有子节点方法）不可兼得 |
| 操作组合得很好：求和、求最小值和生成大纲都遵循同样的形状 | 共享子节点和环需要显式处理 |

核心矛盾在于统一性与具体性之间。组件接口越是隐藏叶子与组合之间的区别，客户端就越简单，但类型系统对“哪里允许什么”能说的也就越少。让组件接口只包含对每个节点都有意义的操作，把子节点管理留在组合上，并在构造时校验结构规则（没有环、允许的子节点类型），这样其余代码就可以信任这棵树。

## 实现要点

- **在插入时防止出现环。** 一个通过嵌套子节点包含了自身的套装，会让每一次递归调用都变成栈溢出。像示例那样在 `add` 时检查，或者在从数据加载时进行校验。
- **小心对待共享的子节点。** 如果同一个叶子出现在两个分支中，就要先汇总再比较。“对每个子节点的可用性取最小值”这种朴素做法，在部件被共享时会高估库存，这就是示例先展平需求的原因。
- **决定子节点是否知道它的父节点。** 父节点引用让向上导航变得容易（面包屑导航、级联样式），但在节点移动时必须保持一致。许多树都保留了父节点引用，DOM 也是如此。
- **谨慎地使用缓存。** 组合可以缓存价格等代价高昂的聚合值，但它下方的每一次变化都必须沿着链条向上使缓存失效。不可变的树可以避免这个问题：重建，而不是修改。
- **在 TypeScript 中考虑使用可辨识联合。** 对于以数据为主的树，`type Item = { kind: "product"; ... } | { kind: "bundle"; children: Item[] }` 加上递归函数，是对同一思想的函数式诠释。编译器会强制进行穷尽处理，而增加一个操作不会触及节点类型。
- **用迭代器遍历。** 当客户端需要访问每个节点时，暴露一个生成器（`*walk()`）；这就是作用于组合之上的[迭代器模式](../迭代器模式/)，它把遍历顺序集中在一个地方。
- **用小树来测试。** 一个叶子、一个空组合、一个单层组合、一个嵌套组合，以及一个共享的子节点，就能覆盖大多数缺陷。

## 已知应用

- 浏览器的 DOM（文档对象模型）：每个 `Node` 都可以有子节点，而 `textContent` 等操作既可以作用于单个文本节点，也可以作用于整棵子树。
- Java AWT 和 Swing：`Container` 扩展了 `Component` 并持有子组件，所以一个面板的布局和绘制方式与任何控件都一样。
- JUnit 3：`TestSuite` 实现了 `Test`，并包含测试或其他测试套件，所以运行单个测试和运行整个项目使用的是同一个调用。
- React 和其他组件框架渲染一棵树，其中一个组件可以返回基本元素，也可以返回其他组件。
- 3D 引擎中的场景图，例如 three.js 中的 `Object3D`，其中变换作用于一个节点及其全部子节点。
- 《设计模式》一书中起启发作用的例子：`Graphic`，以 `Line` 和 `Text` 为叶子，以 `Picture` 为组合。

## 相关模式

- [装饰器模式](../装饰器模式/)：同样是具有相同接口的递归包装器，但装饰器恰好只有一个子节点并增加行为；组合有许多子节点并对它们进行聚合。
- [迭代器模式](../迭代器模式/)：在不暴露组合内部结构的情况下遍历它。
- [访问者模式](../访问者模式/)：在不修改节点类的情况下，为组合结构增加新的操作。
- [解释器模式](../解释器模式/)：把语法的抽象语法树表示为一个组合，并递归地对它求值。
- [责任链模式](../责任链模式/)：常常利用组合中子节点到父节点的链接把请求向上传递，就像 UI 中的事件冒泡。
- [享元模式](../享元模式/)：在大型组合中共享叶子对象，例如文档中的字符。
- [生成器模式](../生成器模式/)：分步骤组装复杂的组合树。
- [命令模式](../命令模式/)：宏命令就是由命令组成的组合。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。组合模式最初的目录条目，包括关于透明性和安全性的讨论。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。借助嵌套菜单一并讲解迭代器和组合。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Replace Implicit Tree with Composite”和“Replace One/Many Distinctions with Composite”。
- MDN Web Docs，“Node”。<https://developer.mozilla.org/en-US/docs/Web/API/Node>
- Refactoring.Guru，“Composite”。<https://refactoring.guru/design-patterns/composite>
- Wikipedia，“Composite pattern”。<https://en.wikipedia.org/wiki/Composite_pattern>
