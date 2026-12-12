---
title: 中间人
slug: 中间人
category: code-smells
kind: code-smell
summary: 一个其方法大多只是把调用转发给另一个对象的类，它增加了一个需要阅读和维护的层次，却没有增加任何行为。
aliases:
  - 中间人
  - Middle Man
tags:
  - refactoring
  - delegation
  - encapsulation
  - indirection
related:
  - 移除中间人
  - 隐藏委托关系
  - 过长的消息链
  - 冗赘的元素
  - 外观模式
  - 代理模式
  - 委托
  - 内联函数
---
# 中间人

## 概要

[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))常常涉及委托：一个对象隐藏它的协作者，并代表它们处理请求。中间人就是这种做法走得太远时发生的事情：一个类的接口主要由那些把调用直接传给另一个对象的方法组成。Martin Fowler 和 Kent Beck 在 *Refactoring* 中描述了这种异味：如果一个类有一半的方法都在委托，那么就是时候去和那个真正知道发生了什么的对象打交道了。通常的修复办法是[移除中间人](../移除中间人/)，让客户端直接调用被委托的对象，并把任何真正的行为移到它应属的地方。

## 症状

- 一个类的大多数公共方法都是 `return this.delegate.sameName(...args)` 这种形式的单行代码，签名完全相同或几乎相同。
- 给被委托的对象添加一个功能，总是需要在同一个拉取请求中给包装器添加一个对应的转发方法。
- 包装器除了对它的被委托对象的引用之外，没有任何自己的状态。
- 包装器的测试模拟了被委托的对象，并断言每一次调用都被转发了，这测试的是管道，而不是任何行为。
- 关于“这个应该放在哪一层”的代码评审讨论经常发生，而答案通常是“下面那一层”。
- 一个自己什么也不管理、不处理、不服务的类，却有着诸如 `Manager`、`Handler` 或 `Service` 之类的名称。

## 危害

**每一个功能都要付出两倍的代价。** 真正的对象的每一项新能力，都需要中间人上的一个对应方法，加上它的测试，再加上它的文档。转发层变成了每一次修改都要经过的收费站，也是[霰弹式修改](../霰弹式修改/)的一个常见来源。

**它隐藏了行为住在哪里。** 一位想知道 `inventory.reserve()` 做了什么的读者打开包装器，发现了一次转发，然后打开下一个文件。John Ousterhout 在 *A Philosophy of Software Design* 中把这些称为“直通方法”：它们让类变得更浅，因为它们增加了接口，却没有增加功能。

**它会逐渐失去同步。** 转发方法很少能与被委托的对象保持完全一致。其中一个得到了另一个没有的默认参数，或者吞掉了被委托对象报告的一个错误，于是两个接口以没有人想要的方式产生了分歧。

**它招来了放错地方的逻辑。** 因为这个层次存在，人们就往里面放东西：这里一点验证，那里一次转换。很快，“真正的”规则被分散在两个类之中，而其中没有一个是完整的。

## 成因

- **对过长的消息链矫枉过正。** 对每一条链都应用[隐藏委托关系](../隐藏委托关系/)，每次都会添加一个转发方法。一次一个地看，每一个都是合理的；合在一起，它们就让服务端的类变成了一个中间人。Fowler 正是出于这个原因把隐藏委托关系和移除中间人作为互逆的手法提出来：恰当的隐藏程度会随着一个系统的演化而改变。
- **分层架构的模板。** 一条每一个控制器都必须调用一个服务、每一个服务都必须调用一个仓储的规则，会在一个操作只是纯粹的数据访问时，创建出无事可做的服务类。
- **行为被移走，外壳留了下来。** 这个类曾经有过逻辑；重构把它移到了被委托的对象上，而转发方法为了兼容性而留了下来。
- **想象中的未来需求。** “我们以后可能会想在这里添加缓存或验证。”当以后从未到来时，这与[夸夸其谈通用性](../夸夸其谈通用性/)有所重叠。
- **用委托来模拟继承。** 一个类包装另一个类以复用它的接口，并转发几乎一切，而包装器从未添加或改变任何行为。

## 示例

一个仓库系统有一个记录库存水平和预留的 `StockLedger`。一个 `InventoryService` 位于它的前面，因为架构模板规定控制器要调用服务。

```typescript
interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface StockLedger {
  level(sku: string, warehouseId: string): Promise<StockLevel | undefined>;
  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
  receive(sku: string, warehouseId: string, quantity: number): Promise<void>;
}

class InventoryService {
  constructor(private readonly ledger: StockLedger) {}

  getLevel(sku: string, warehouseId: string): Promise<StockLevel | undefined> {
    return this.ledger.level(sku, warehouseId);
  }

  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void> {
    return this.ledger.reserve(sku, warehouseId, quantity, orderId);
  }

  release(orderId: string): Promise<void> {
    return this.ledger.release(orderId);
  }

  receive(sku: string, warehouseId: string, quantity: number): Promise<void> {
    return this.ledger.receive(sku, warehouseId, quantity);
  }

  // The only method with behavior of its own.
  async available(sku: string, warehouseId: string): Promise<number> {
    const level = await this.ledger.level(sku, warehouseId);
    return level ? level.onHand - level.reserved : 0;
  }
}
```

五个方法中有四个原封不动地进行转发。当账本在下一个迭代中获得一个 `transfer` 操作时，有人也会添加 `InventoryService.transfer`，并配上一个检查转发是否发生的测试。

[移除中间人](../移除中间人/)让客户端直接使用账本。那一项真正的行为，即可用性规则，被移到了它所据以计算的数据旁边，在这里是作为一个针对 `StockLevel` 的函数（它同样也可以用[搬移函数](../搬移函数/)变成账本的一个方法）：

```typescript
export function availableUnits(level: StockLevel | undefined): number {
  return level ? Math.max(0, level.onHand - level.reserved) : 0;
}

export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
    this.name = "OutOfStockError";
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  warehouseId: string;
  lines: OrderLine[];
}

export async function reserveStockForOrder(ledger: StockLedger, order: Order): Promise<void> {
  for (const line of order.lines) {
    const available = availableUnits(await ledger.level(line.sku, order.warehouseId));
    if (available < line.quantity) {
      throw new OutOfStockError(line.sku, line.quantity, available);
    }
  }
  for (const line of order.lines) {
    await ledger.reserve(line.sku, order.warehouseId, line.quantity, order.id);
  }
}
```

结账代码现在依赖于一个接口而不是两个，给账本添加 `transfer` 不需要修改包装器，而 `reserveStockForOrder` 是一个有着值得测试的真正逻辑的函数。（一个生产版本会在账本内部让检查和预留成为原子操作；这里的拆分是为了让示例保持简短。）

如果以后你需要围绕每一次账本调用的横切行为，例如指标或重试，*那时*再添加一个包装器，而它不会是一个中间人：它会是一个在每一次调用时都做些事情的[装饰器模式](../装饰器模式/)或[代理模式](../代理模式/)。

## 有效的重构手法

- [移除中间人](../移除中间人/)：暴露被委托的对象（或者直接把它传给客户端），并用直接调用取代转发调用。这是[隐藏委托关系](../隐藏委托关系/)的逆操作。
- [内联函数](../内联函数/)：当只有少数几个方法是纯粹的转发时，把它们内联到调用方之中，并保留这个类的其余部分。
- [搬移函数](../搬移函数/)：在移除包装器之前，把少数几个有着真正行为的方法迁移到被委托的对象上，或者迁移到它们所使用的数据那里。
- [以委托取代超类](../以委托取代超类/)和[以委托取代子类](../以委托取代子类/)：当中间人也承载了一些行为时，Fowler 建议使用这些手法，这样你就可以把它干净地合并到真正的对象之中。
- [内联类](../内联类/)：当中间人和它的被委托对象都很小时，把它们合并成一个类。

## 何时使用

当一个转发层增加了某种东西时，它就是一个合理的、有意的选择，即使它的许多方法看起来都像是普通的转发：

- 它是一个[外观模式](../外观模式/)，在好几个协作者之上提供了一个更简单的接口，使客户端不必协调它们。
- 它是一个[防腐层](../防腐层/)或[适配器模式](../适配器模式/)，在你的模型与一个外部模型之间进行翻译；翻译就是它的行为。
- 它是一个[代理模式](../代理模式/)或[装饰器模式](../装饰器模式/)，在每一次调用时添加访问控制、缓存、日志、重试或惰性加载。
- 它是一个有意隐藏被委托对象的模块边界，使一个不同的团队或包可以在不破坏你的情况下修改它。在这里，转发是[信息隐藏](../信息隐藏/)的代价。
- 它隐藏了一个你正在积极替换的被委托对象，就像在一次迁移期间使用[抽象分支](../抽象分支/)那样。

## 何时不使用

在以下情况下，移除中间人，而不是容忍它：

- 它的方法有一半或更多都是原封不动的转发，而这个类没有增加任何翻译、策略或协调。
- 对被委托对象的每一次修改都需要对包装器进行一次对应的修改。
- 它的存在只是由一条分层规则，或者由“我们以后可能会在这里添加点什么”来证明其合理性。
- 它的测试只验证调用是否被转发了。
- 逻辑已经开始渗漏进它里面，把一项职责分散在了两个类之中。

## 相关模式

- [移除中间人](../移除中间人/)：消除这种异味的重构手法。
- [隐藏委托关系](../隐藏委托关系/)和[过长的消息链](../过长的消息链/)：相反的压力。隐藏得太少会产生过长的消息链；隐藏得太多会产生一个中间人。随着设计的变化在两者之间移动。
- [冗赘的元素](../冗赘的元素/)：中间人是一种特定的冗赘的元素，它唯一的工作就是转发。
- [委托](../委托/)：好的包装器和这种异味背后共同的机制；区别在于进行委托的对象是否增加了任何东西。
- [外观模式](../外观模式/)、[代理模式](../代理模式/)、[装饰器模式](../装饰器模式/)、[适配器模式](../适配器模式/)：看起来像中间人、但每一个都增加了一项明确职责的包装器模式。
- [内联函数](../内联函数/)：当只有一部分转发是毫无意义的时候，小规模的修复办法。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Middle Man”，Refactoring 目录。<https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler，“Hide Delegate”，Refactoring 目录。<https://refactoring.com/catalog/hideDelegate.html>
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年，第 7 章“Different Layer, Different Abstraction”，关于直通方法。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。定义了 Facade、Proxy、Decorator 和 Adapter，即那些正当的转发结构。
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，载于 Proceedings of the International Conference on Software Maintenance (ICSM)，IEEE，2003 年。把中间人与过长的消息链一起归入“耦合者”之中。
- Wikipedia，“Delegation pattern”。<https://en.wikipedia.org/wiki/Delegation_pattern>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
