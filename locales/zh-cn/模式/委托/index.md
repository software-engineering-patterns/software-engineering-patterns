---
title: 委托
slug: 委托
category: object-oriented-design
kind: pattern
summary: 让一个对象把它的部分工作交给它所持有的另一个对象，而不是从超类继承这部分工作，使复用来自于你所掌控的组合。
aliases:
  - 转发
  - 委托模式
  - Forwarding
  - Delegation pattern
tags:
  - composition
  - code-reuse
  - inheritance
  - prototypes
related:
  - 组合优于继承
  - 装饰器模式
  - 代理模式
  - 策略模式
  - 以委托取代超类
  - 以委托取代子类
  - 中间人
  - 混入
---
# 委托

## 概要

委托是指一个对象把某些请求传给另一个对象（它的委托对象）来应答，而不是自己处理，或者从超类继承处理方式。委托方可以精确地选择要暴露什么，可以在运行时替换委托对象，并保持它自己的不变式。委托是许多熟悉的模式背后的机制，包括[策略模式](../策略模式/)、[装饰器模式](../装饰器模式/)和[代理模式](../代理模式/)，它也是[组合优于继承](../组合优于继承/)的实际形式。

## 别名

转发（Forwarding），以及委托模式（delegation pattern）。严格说来，它们是不同的东西，而这种区别很重要：

- **Henry Lieberman 意义上的委托**（1986 年）是一种语言机制：当一个对象把消息传给它的委托对象时，`this`（或 `self`）仍然指向原来的接收者。JavaScript 的原型链和 Self 语言就是这样工作的。
- **[转发](https://en.wikipedia.org/wiki/Forwarding_(object-oriented_programming))**是大多数基于类的代码所做的事情：包装者调用辅助对象上的一个方法，而在那个方法内部，`this` 是辅助对象。
- **Cocoa 意义上的委托对象**是一个框架为了定制行为而征询意见的对象，例如一个表格视图询问它的委托对象某一行应该有多高。

TypeScript 中大多数日常所说的“委托”其实是转发，有时委托方会把自己一并传过去，以便委托对象可以回调。本页涵盖了这三种含义，并说明每个示例使用的是哪一种。[Wikipedia 上关于委托的条目](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming))更深入地介绍了语言层面的含义。

## 意图

通过在运行时组合对象，而不是在编译时继承类来复用行为，使进行复用的对象能够掌控它自己的接口，并能更换它所依赖的对象。《设计模式》一书把委托描述为一种让组合在复用方面与继承同样强大的方式。

## 问题

设想一个仓库系统中的库存管理部分。库存水平是一个从 SKU 到数量的映射，而有人注意到 JavaScript 已经有了一个 `Map`。于是第一个版本看起来是这样的：

```typescript
class StockLevels extends Map<string, number> {
  reserve(sku: string, quantity: number): void {
    const available = this.get(sku) ?? 0;
    if (quantity > available) throw new Error(`Insufficient stock for ${sku}`);
    this.set(sku, available - quantity);
  }
}
```

它在一个迭代周期中工作得很好。然后问题浮现了。一位开发者在一次数据修复中调用了 `stock.set("KETTLE-01", -4)`，因为 `set` 是公开的，并且接受任何数字。另一位开发者在一个测试辅助函数中调用了 `stock.clear()`，而这个函数意外地作用在一个共享实例上。审计团队要求记录每一次库存变化，于是有人覆盖了 `set`，让它向审计日志追加记录，然后才发现 `Map` 的构造函数会为每个初始条目调用 `set`，为那些只是从数据库中加载出来的数据也产生了审计记录。最后，团队想把库存水平迁移到 Redis 中，却发现每一个调用者都依赖于完整的 `Map` 接口，包括 `forEach`、`entries` 和 `size`。

继承让 `StockLevels` 承诺了 `Map` 所承诺的一切，把它的行为与 `Map` 内部的自我调用绑在了一起，并在编译时固定了它的存储方式。这些都不是本意。这个类想要的是一个存放数字的地方，而不是成为一个映射表。

## 背景与制约因素

- **你想要的是复用，而不是“是一个”的关系。** `StockLevels` 使用一个映射表；它本身并不是映射表。
- **公开接口应当由你来决定。** 暴露每一个继承来的方法，就给了调用者破坏不变式的途径。
- **超类的内部实现并不是一份稳定的契约。** 覆盖一个超类会在自身上调用的方法，会让你与它的实现耦合在一起，这就是“脆弱的基类”问题。
- **协作者可能需要改变。** 今天是内存中的，明天是远程存储，测试中则是一个伪对象。
- **转发是有代价的。** 每一个被暴露的操作都需要一个传递调用的方法，而转发过多，就会产生什么别的事情都不做的类。
- **有时辅助对象需要调用者。** 一个做出决策的委托对象可能需要向委托方提出问题，这就引入了一个反向引用。

## 解决方案

把辅助对象保存在一个字段中，只把对你的类有意义的那些请求转发给它。当委托对象需要上下文时，把委托方（或者它所需要的数据）作为参数传过去。

参与者包括：

- **委托方（Delegator）**：客户端与之交谈的对象。它拥有公开接口和不变式。
- **委托对象（Delegate）**：完成部分工作的对象。它的类型是一个接口，因此可以被替换。
- **客户端（Client）**：使用委托方、并且从来看不到委托对象的代码。

GoF 自己的例子是一个 `Window`，它把面积计算委托给一个 `Rectangle`，而不是从它继承。每当一个类通过它的构造函数获得一个协作者时，同样的做法就会出现，这就是普通的[依赖注入](../依赖注入/)。建立在委托之上的各个模式，区别在于意图：策略模式委托一个算法，以便它可以变化；装饰器模式委托给同一个接口，同时增加行为；代理模式在委托的同时控制访问；而[状态模式](../状态模式/)委托给一个随委托方状态变化而变化的对象。

## 结构

```mermaid
classDiagram
    class StockLevels {
        -store: StockStore
        -policy: ReorderPolicy
        +available(sku) number
        +reserve(sku, qty)
        +receive(sku, qty)
    }
    class StockStore {
        <<interface>>
        +get(sku) number
        +set(sku, qty)
    }
    class ReorderPolicy {
        <<interface>>
        +check(sku, levels) ReorderRequest or null
    }
    class InMemoryStockStore
    class MinMaxReorderPolicy
    StockLevels o--> StockStore : forwards storage
    StockLevels o--> ReorderPolicy : delegates decision
    StockStore <|.. InMemoryStockStore
    ReorderPolicy <|.. MinMaxReorderPolicy
    ReorderPolicy ..> StockLevels : calls back
```

`StockLevels` 暴露三个领域操作，并保持它的不变式。存储请求被转发给一个 `StockStore`，它可以在内存中、在 Redis 中，或者是一个测试伪对象。再订货的决策被委托给一个 `ReorderPolicy`，而 `StockLevels` 把自己传给这个策略，以便策略可以读取当前的库存水平。这个反向引用就是 Lieberman 意义上的委托在基于类的代码中的近似：委托对象在原接收者的上下文中工作。

## 示例

存储委托对象有一个刻意设计得很窄的接口。`StockLevels` 只暴露对库存有意义的东西。

```typescript
interface StockStore {
  get(sku: string): number;
  set(sku: string, quantity: number): void;
}

class InMemoryStockStore implements StockStore {
  readonly #levels = new Map<string, number>();
  constructor(initial: Iterable<[string, number]> = []) {
    for (const [sku, qty] of initial) this.#levels.set(sku, qty);
  }
  get(sku: string) { return this.#levels.get(sku) ?? 0; }
  set(sku: string, quantity: number) { this.#levels.set(sku, quantity); }
}

interface ReorderRequest { sku: string; quantity: number }

interface ReorderPolicy {
  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null;
}

class MinMaxReorderPolicy implements ReorderPolicy {
  constructor(private readonly rules: Record<string, { min: number; max: number }>) {}

  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null {
    const rule = this.rules[sku];
    if (!rule) return null;
    const onHand = levels.available(sku);
    return onHand < rule.min ? { sku, quantity: rule.max - onHand } : null;
  }
}
```

委托方拥有规则和审计轨迹，并转发其他的一切：

```typescript
interface StockChange { sku: string; delta: number; reason: "reserve" | "receive"; at: Date }

class StockLevels {
  readonly #audit: StockChange[] = [];

  constructor(
    private readonly store: StockStore,
    private readonly policy: ReorderPolicy,
    private readonly onReorder: (request: ReorderRequest) => void,
  ) {}

  available(sku: string): number {
    return this.store.get(sku); // plain forwarding
  }

  reserve(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const onHand = this.store.get(sku);
    if (quantity > onHand) throw new Error(`Insufficient stock for ${sku}: ${onHand} on hand`);
    this.#apply(sku, -quantity, "reserve");
    const request = this.policy.check(sku, this); // delegate gets the delegator
    if (request) this.onReorder(request);
  }

  receive(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.#apply(sku, quantity, "receive");
  }

  history(): readonly StockChange[] {
    return this.#audit;
  }

  #apply(sku: string, delta: number, reason: StockChange["reason"]): void {
    this.store.set(sku, this.store.get(sku) + delta);
    this.#audit.push({ sku, delta, reason, at: new Date() });
  }
}

const stock = new StockLevels(
  new InMemoryStockStore([["KETTLE-01", 12], ["MUG-02", 40]]),
  new MinMaxReorderPolicy({ "KETTLE-01": { min: 5, max: 20 } }),
  (r) => console.log(`Reorder ${r.quantity} x ${r.sku}`),
);

stock.reserve("KETTLE-01", 8); // logs "Reorder 16 x KETTLE-01"
console.log(stock.available("KETTLE-01"), stock.history().length); // 4 1
// stock.set(...) and stock.clear() no longer exist, and loading data creates no audit records.
```

注意策略收到的是 `Pick<StockLevels, "available">`，而不是整个类。传入委托方是有用的，但收窄委托对象能看到的东西，可以防止这个反向引用变成对一切的双向依赖。

作为对比，下面是 Lieberman 意义上的委托，JavaScript 通过原型为你提供了这种委托。方法是在原型上找到的，但 `this` 是接收调用的那个对象：

```typescript
interface Warehouse { code: string; cutoffHour: number; label(): string }

const defaults: Warehouse = {
  code: "DEFAULT",
  cutoffHour: 15,
  label() { return `${this.code} (orders before ${this.cutoffHour}:00 ship today)`; },
};

const berlin: Warehouse = Object.create(defaults);
berlin.code = "BER-1";

console.log(berlin.label()); // "BER-1 (orders before 15:00 ship today)"
```

`berlin` 没有它自己的 `label` 或 `cutoffHour`；它把两者都委托给 `defaults`，而 `label` 能看到 `berlin.code`，因为 `this` 仍然是 `berlin`。这就是 JavaScript 的类在底层的工作方式，也是为什么在这门语言中委托与继承是近亲。

## 何时使用

- 你想复用一个类的行为，却不想暴露它的整个接口，也不想继承它的不变式（以及它破坏你的不变式的能力）。
- 协作者应当可以在运行时或在测试中被替换：存储、传输、定价规则、策略。
- 一个子类覆盖了超类在内部调用的方法，而你总是被自我调用的顺序绊倒。
- 一个对象需要来自多个来源的行为，而单继承无法提供这一点。
- 一个框架允许你通过提供一个它会回调的对象来定制行为（Cocoa 风格的委托对象、事件处理器对象、钩子接口）。
- 你在使用[以委托取代超类](../以委托取代超类/)或[以委托取代子类](../以委托取代子类/)进行重构，以摆脱继承。

## 何时不使用

- 这种关系确实是“是一个”，子类遵守[里氏替换原则](../里氏替换原则/)，而且你想要完整的接口。在那里，继承更简短也更清晰。
- 你几乎会原封不动地转发每一个方法。那个类就是一个[中间人](../中间人/)；移除它，让客户端直接使用委托对象，或者重新考虑继承。
- 额外的间接位于一个热点循环中，而性能剖析表明它很重要。这种情况很少见，但在数值计算代码中确实存在。
- 你只需要为一个由你掌控的类型增加几个方法。直接加上它们，而不是构建一个包装器。
- 委托对象需要委托方的大量私有状态才能完成它的工作。那是乔装打扮的[依恋情结](../依恋情结/)，这部分逻辑很可能属于委托方。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 委托方掌控着它的公开接口和不变式 | 每一个被暴露的操作都需要一个转发方法 |
| 委托对象可以在运行时被替换，并在测试中伪造 | 行为被拆分到多个对象中，所以读一个类能了解到的东西更少 |
| 不依赖于超类内部的自我调用 | 标识可能令人困惑：委托方和委托对象是不同的对象 |
| 可以同时从多个协作者那里复用 | 从委托对象到委托方的反向引用，可能造成紧密的双向耦合 |
| 为策略、装饰器和代理等模式提供了清晰的接缝 | 长长的委托链难以调试，还可能隐藏[过长的消息链](../过长的消息链/) |

核心矛盾在于掌控与便利之间。继承免费给你每一个方法，包括那些你并不想要的方法，并把你与父类调用自身的方式耦合在一起。委托只给你你所写下的东西，这更安全、更灵活，但意味着更多的代码和更多的对象。当你想提供的接口与你所复用的那个东西的接口不同时，选择委托；当它们确实相同、而且父类本来就是为扩展而设计的时候，选择继承。

## 实现要点

- **按接口为委托对象指定类型。** 依赖于 `StockStore`，而不是 `InMemoryStockStore`，这样你就可以替换它。
- **收窄反向引用。** 当委托对象需要委托方时，传入一个窄的类型（`Pick` 或一个小接口），而不是整个类。
- **只在值得时才生成转发代码。** TypeScript 没有内置的委托语法。Kotlin 的 `by` 关键字以及类似的特性会生成转发方法；在 TypeScript 中，手工编写它们，并少暴露一些方法，而不是求助于一个动态转发一切的 `Proxy` 对象。
- **在传递方法时注意 `this`。** 把 `store.get` 作为回调传出去，会丢失它的接收者。使用箭头函数或 `bind`。
- **注意对象标识。** 如果调用者会比较对象或者把它们用作映射表的键，就要决定他们应当看到的是委托方还是委托对象，并保持一致。
- **不要什么都转发。** 如果一个类的方法全都是一行的转发，就考虑[移除中间人](../移除中间人/)。
- **用一个伪委托对象测试委托方。** `InMemoryStockStore` 本身就是一个伪对象；一个总是返回 `null` 的桩 `ReorderPolicy` 可以隔离出预留逻辑。

## 已知应用

- JavaScript 的原型链实现了 Lieberman 意义上的委托：在一个对象上未命中的属性查找会继续在它的原型上进行，而 `this` 绑定到原来的对象。
- 启发了 JavaScript 对象模型的 Self 语言，就是建立在原型和委托之上的。
- Kotlin 通过 `by` 关键字支持类委托，为一个实现了同一接口的委托对象生成转发方法。
- Apple 的 UIKit 和 AppKit 处处使用委托对象，例如 `UITableViewDelegate`，表格视图在布局和选择方面会征询它的意见。
- Java 的 `java.util.Collections.unmodifiableList` 以及类似的包装器把读取转发给一个底层集合，并拒绝写入。

## 相关模式

- [组合优于继承](../组合优于继承/)：原则；委托是它的日常机制。
- [策略模式](../策略模式/)：把一个算法委托给一个可以互换的对象。
- [装饰器模式](../装饰器模式/)：委托给一个具有相同接口的对象，同时在它周围增加行为。
- [代理模式](../代理模式/)：委托给一个真实主体，同时控制对它的访问。
- [混入](../混入/)：另一种复用行为的方式，它把行为保留在对象自己的类链之中。
- [以委托取代超类](../以委托取代超类/)：从 `extends Map` 版本走向委托版本的重构手法。
- [以委托取代子类](../以委托取代子类/)：把以子类表达的变化转变为委托对象。
- [中间人](../中间人/)：委托过度时的坏味道。

## 参考文献与延伸阅读

- Henry Lieberman，“Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems”，收录于 *Proceedings of OOPSLA '86*，ACM，1986 年。把委托定义为一种语言机制的论文。
- David Ungar 和 Randall B. Smith，“Self: The Power of Simplicity”，收录于 *Proceedings of OOPSLA '87*，ACM，1987 年。一门建立在委托之上的基于原型的语言。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。第 1 章讨论了委托，以及组合与继承之比较。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 18 条“Favor composition over inheritance”，包括转发包装器的示例，以及它与真正的委托之间的区别。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。“Replace Superclass with Delegate”“Replace Subclass with Delegate”“Hide Delegate”和“Remove Middle Man”。<https://martinfowler.com/books/refactoring.html>
- MDN Web Docs，“Inheritance and the prototype chain”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain>
- Kotlin 文档，“Delegation”。<https://kotlinlang.org/docs/delegation.html>
- Apple 开发者文档，“UITableViewDelegate”。<https://developer.apple.com/documentation/uikit/uitableviewdelegate>
- Wikipedia，“Delegation pattern”。<https://en.wikipedia.org/wiki/Delegation_pattern>
