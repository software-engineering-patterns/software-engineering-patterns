---
title: 依恋情结
slug: 依恋情结
category: code-smells
kind: code-smell
summary: 一个函数花在另一个模块的数据上的时间比花在它自己的数据上更多，所以它很可能住错了地方。
aliases:
  - 依恋情结
  - 特性依恋
  - Feature Envy
tags:
  - refactoring
  - coupling
  - encapsulation
  - object-oriented-design
related:
  - 搬移函数
  - 纯数据类
  - 贫血领域模型
  - 告诉而非询问
  - 信息专家
  - 内幕交易
  - 过长的消息链
  - 迪米特法则
---
# 依恋情结

## 概要

依恋情结是一个函数对另一个模块的兴趣超过了对它所在模块的兴趣时所散发的异味。它从某个其他对象中读取五个字段，调用它的三个 getter，根据它们计算出一个结果，却几乎不触及它自己的类。这个函数想要和它所使用的数据住在一起。通常的解药很简单：把它移到那里，或者把依恋的那一部分提取出来，然后移动那一部分。

## 症状

- 一个方法调用另一个对象的 getter 的次数，远多于它使用 `this` 的次数。像 `item.onHand - item.reserved` 和 `item.supplier.leadTimeDays` 这样的行主导了函数体。
- 这个方法可以在不改动一行的情况下变成静态的，或者变成一个自由函数，因为它从不读取它自己的字段。
- 对另一个对象的数据进行的同一个计算出现在好几个调用方之中，每一个都略有不同，因为拥有这份数据的对象从来没有提供它。
- 另一个类几乎只是一些带有 getter 和 setter 的字段，而关于那些字段的逻辑散布在各个服务和控制器之中。那个类是一个[纯数据类](../纯数据类/)，而依恋情结是它天然的伴侣。
- 当另一个类修改了一个字段时，你必须更新那些本不应该关心它的类中的方法。
- 这个方法的测试构建了另一个类的一个精心设计的实例，却几乎没有构建被测类的任何东西。

工具可以测量这一点。诸如 JDeodorant 之类的研究工具会为每一个方法计算它访问了每一个类的多少个成员，并在一个外部的类胜出时建议进行一次 Move Method。你也可以用肉眼进行同样的计数。

## 危害

一个模块的意义在于，把数据和依赖于它的行为放在一起，放在一道边界之后，使一个地方的修改不会波及到别处。依恋情结打破了这道边界。

- **它传播了关于内部的知识。** 依恋的方法知道另一个对象是如何构造的：有哪些字段，它们如何组合，它们意味着什么。每一个这样的方法，都是当那个结构变化时又一个需要更新的地方，这会直接导致[霰弹式修改](../霰弹式修改/)。
- **它复制了逻辑。** 当拥有者不把“可用数量”作为一个操作提供出来时，每一个客户端都会自己计算它，而这些副本会逐渐偏离。一个减去了预留的库存，另一个则忘记了。
- **它削弱了[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))。** 为了支持依恋的客户端，拥有者不得不为一切都暴露 getter，所以它无法强制执行不变式，也无法自由地改变表示方式。
- **它隐藏了领域。** “这个商品需要补货吗？”是一个关于商品的问题。当答案住在一个 `ReorderService` 之中时，阅读 `StockItem` 的人无法看到一个商品能做什么。
- **它妨碍了测试。** 这条规则只能通过持有它的服务来测试，而且常常还需要接入额外的协作者，而不是构造一个库存商品然后提问。

指导性的启发式规则是 GRASP 原则[信息专家](../信息专家/)：把一项职责分配给拥有履行它所需信息的那个类。一种更友好的说法是[告诉而非询问](../告诉而非询问/)：与其向一个对象索要它的数据并替它作出决定，不如告诉它你需要什么，让它自己决定。

## 成因

- **面向对象代码库中的过程式习惯。** 数据住在普通的记录之中，逻辑住在服务之中，而每一个服务都伸手到记录里面。这就是大规模的[贫血领域模型](../贫血领域模型/)。
- **从调用方的角度编写的代码。** 当你在一个控制器或服务中实现一个功能时，最快的路径就是在那里读取你需要的任何字段。没有人停下来问一问这是谁的行为。
- **所有权的边界。** 开发者不能或者不愿编辑另一个类，也许是因为它属于另一个团队，或者是生成的代码，所以他们把逻辑写在了自己这一边。
- **被部分移动的代码。** 一次重构把数据移到了一个新的类之中，却把使用它的方法留在了原地。
- **鼓励被动模型的框架。** 一些持久化和序列化工具在配合普通数据对象时效果最好，默认就把逻辑推向了服务。

## 示例

一个仓库系统决定何时为库存补货。这个决定是在一个服务中作出的，但它所读取的几乎一切都属于库存商品和它的供应商。

```typescript
interface Supplier {
  name: string;
  leadTimeDays: number;
  minimumOrderQuantity: number;
}

class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public averageDailyDemand: number,
    public safetyStockDays: number,
    public supplier: Supplier,
  ) {}
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<void> {
    for (const item of items) {
      // Every line below is about the item, not about the service.
      const available = item.onHand - item.reserved;
      const coverDays = item.supplier.leadTimeDays + item.safetyStockDays;
      const reorderPoint = Math.ceil(item.averageDailyDemand * coverDays);
      if (available <= reorderPoint) {
        const shortfall = reorderPoint * 2 - available;
        const quantity = Math.max(shortfall, item.supplier.minimumOrderQuantity);
        await this.purchasing.submit({ sku: item.sku, supplier: item.supplier.name, quantity });
      }
    }
  }
}

interface PurchaseOrderGateway {
  submit(order: { sku: string; supplier: string; quantity: number }): Promise<void>;
}
```

数一数引用：循环体读取了 `item` 及其供应商的八个成员，而只触及了服务自身的状态一次，即调用 `this.purchasing`。那一行才是这个服务真正的工作：决定下一个订单并把它发送出去。其余的都是关于商品的算术，而它们也以略微不同的形式出现在库存仪表盘和低库存警报作业之中。

这次重构使用[提炼函数](../提炼函数/)来隔离依恋的计算，然后使用[搬移函数](../搬移函数/)把它们放到 `StockItem` 上。服务保留了真正属于它自己的那一部分。

```typescript
class StockItem {
  constructor(
    readonly sku: string,
    private onHand: number,
    private reserved: number,
    private readonly averageDailyDemand: number,
    private readonly safetyStockDays: number,
    readonly supplier: Supplier,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  get reorderPoint(): number {
    const coverDays = this.supplier.leadTimeDays + this.safetyStockDays;
    return Math.ceil(this.averageDailyDemand * coverDays);
  }

  needsReorder(): boolean {
    return this.available <= this.reorderPoint;
  }

  suggestedOrderQuantity(): number {
    const shortfall = this.reorderPoint * 2 - this.available;
    return Math.max(shortfall, this.supplier.minimumOrderQuantity);
  }

  reserve(quantity: number): void {
    if (quantity > this.available) throw new Error(`Only ${this.available} of ${this.sku} available`);
    this.reserved += quantity;
  }
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<number> {
    const due = items.filter((item) => item.needsReorder());
    for (const item of due) {
      await this.purchasing.submit({
        sku: item.sku,
        supplier: item.supplier.name,
        quantity: item.suggestedOrderQuantity(),
      });
    }
    return due.length;
  }
}

// Usage
const acme: Supplier = { name: "Acme Fasteners", leadTimeDays: 5, minimumOrderQuantity: 500 };
const bolts = new StockItem("BOLT-M8-40", 320, 60, 40, 2, acme);
console.log(bolts.available, bolts.reorderPoint, bolts.needsReorder()); // 260 280 true

declare const gateway: PurchaseOrderGateway;
const ordered = await new ReorderService(gateway).reviewStock([bolts]);
console.log(`Placed ${ordered} purchase order(s)`);
```

好几件事情同时得到了改善。库存仪表盘和警报作业可以调用 `item.available` 和 `item.needsReorder()`，而不是重新计算它们。`onHand` 和 `reserved` 现在是私有的，所以 `reserve` 可以强制保证你永远不会预留超过可用数量的库存，这是一个在任何服务都可以给字段赋值时不可能保证的不变式。而补货规则可以用一个单独的 `StockItem` 来进行单元测试，不需要任何网关。

注意什么东西没有被移动。`suggestedOrderQuantity` 使用了供应商的最小订购量，所以你可能会问它是否依恋 `Supplier`。它从商品中读取的比从供应商中读取的更多，所以商品是更好的家。Fowler 针对难以抉择的情况的经验法则是：把函数放在持有它所使用的大部分数据的那个模块中，如果这一点并不清楚，就提取更小的函数，直到每一个都有一个显而易见的家。

## 有效的重构手法

- [搬移函数](../搬移函数/)：主要的解药。把依恋的函数移到它所使用的数据所在的类之中。
- [提炼函数](../提炼函数/)：当一个函数只有一部分是依恋的时，先提取那一部分，然后移动它。这是实践中最常见的情况。
- [搬移字段](../搬移字段/)：有时放错地方的是数据而不是函数。如果一个字段主要被另一个类的方法所使用，就改为移动这个字段。
- [隐藏委托关系](../隐藏委托关系/)：当依恋穿过了一条链（`item.supplier.leadTimeDays`）时，让较近的那个对象提供答案，使调用方不再在它的结构中导航。
- [封装记录](../封装记录/)：先把一个裸露的数据记录变成一个类，使它有地方放置你所移动的行为。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 你有意地把行为与数据分开，以便行为可以独立地变化。[策略模式](../策略模式/)和[访问者模式](../访问者模式/)都有意地把逻辑放在它所操作的对象之外。Fowler 把这些列为正当的例外：要点在于把一起变化的东西放在一起，而有时算法比数据变化得更频繁。
- 这个数据对象是一个跨越边界的[数据传输对象](../数据传输对象/)或者一个 API 载荷。这样的对象应当保持不带行为；读取它们的映射和验证代码“依恋”它们是意料之中的。
- 数据属于一个你无法修改的模块，例如一个第三方库或生成的代码。在你这一边的一个扩展函数或一个小的适配器是实际的答案。
- 代码有意地遵循一种函数式的风格，使用按模块分组的不可变记录和纯函数。在这里，一个读取记录字段的函数是正常的；问题变成了它是否住在紧挨着那个记录类型的模块之中。
- 读取许多字段来对它们进行格式化的报表或展示代码。格式化是展示者的关注点，而把它推进领域对象中会造成[发散式变化](../发散式变化/)。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 对另一个对象的数据进行的同一个计算出现在两个或更多的地方，并且各有变化。
- 另一个对象有着不变式（库存不能变成负数，一个订单的总额必须与它的商品行相符），而客户端可能会违反它们，因为它们直接操纵它的字段。
- 修改另一个类上的一个字段，迫使你编辑互不相关的服务。
- 依恋的逻辑是一条核心的领域规则。领域规则属于领域模型，读者会在那里寻找它们。
- 你已经为了一个功能在编辑这两个类了，所以移动这个函数的成本很低，而测试会捕捉到错误。

## 相关模式

- [纯数据类](../纯数据类/)：那个其数据被所有人依恋的被动的类。这两种异味通常一起出现，也一起被修复。
- [贫血领域模型](../贫血领域模型/)：架构层面的反模式，在那里依恋情结是整个领域层的常态。
- [告诉而非询问](../告诉而非询问/)和[信息专家](../信息专家/)：防止这种异味的设计指导。
- [内幕交易](../内幕交易/)：两个模块在两个方向上交换了太多的私有知识。依恋情结是单向的兴趣；内幕交易是相互的。
- [过长的消息链](../过长的消息链/)和[迪米特法则](../迪米特法则/)：在很深的对象图中导航，常常是对几跳之外的一个对象产生依恋的症状。
- [搬移函数](../搬移函数/)：解决大多数情况的重构手法。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。
- Martin Fowler，“Move Function”，重构目录。<https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler，“TellDontAsk”，martinfowler.com。<https://martinfowler.com/bliki/TellDontAsk.html>
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。介绍了 GRASP 模式，包括信息专家。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。Strategy 和 Visitor，即那些有意为之的例外。
- Nikolaos Tsantalis 和 Alexander Chatzigeorgiou，“Identification of Move Method Refactoring Opportunities”，载于 *IEEE Transactions on Software Engineering*，35(3)，2009 年。<https://doi.org/10.1109/TSE.2009.1> JDeodorant 的依恋情结检测背后的研究。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
