---
title: 不可变对象
slug: 不可变对象
category: object-oriented-design
kind: pattern
summary: 构建状态在构造时就已固定的对象，并暴露返回新对象而不是修改旧对象的操作，使任何引用都可以被安全地共享。
aliases:
  - 不可变
  - 不可改变的对象
  - Immutable
  - Unchangeable object
tags:
  - immutability
  - concurrency
  - value-semantics
  - functional
related:
  - 值对象
  - 私有类数据模式
  - 写时复制
  - 生成器模式
  - 纯函数
  - 可变数据
  - 共享可变状态
  - 将引用对象改为值对象
---
# 不可变对象

## 概要

[不可变对象](https://en.wikipedia.org/wiki/Immutable_object)在构造之后就无法再改变。它的构造函数校验并设置一切，它没有 setter，每一个看起来像是修改的操作都会返回一个新对象，而原来的对象保持原样。因为没有任何东西会在你脚下发生变化，所以一个不可变对象可以在函数、线程、缓存和异步回调之间共享，而无需复制、加锁或编写防御性代码。

## 别名

不可变（Immutable）、不可改变的对象（unchangeable object）。在函数式编程中，不可变的值是默认的，这个思想很少需要一个名字。

## 意图

让一个对象的状态在它的整个生命周期中都保持固定，使对它进行推理、共享它和缓存它都变得轻而易举地安全，并使每一个有效的对象永远保持有效。

## 问题

一家网店的结账页面持有一个 `Order` 对象。当顾客点击“支付”时，页面把订单传给一个支付服务，后者读取总额，调用支付提供方，并在提供方答复之后，用订单的各个明细行写出一张收据。

`Order` 是可变的。在支付调用进行期间，不耐烦的顾客在另一个与同一页面状态同步的标签页中修改了一个数量。页面原地更新了同一个 `Order` 实例。提供方授权的金额是 43.19 美元，但在 await 之后根据被修改过的明细行生成的收据，列出的商品价值 56.24 美元。客服收到一张工单，财务出现一笔对账差异，而谁也无法复现它，因为它取决于时机。

同一类缺陷以许多形式出现：

- 一个函数以某个对象为键缓存一个计算出来的价格，而有人在它被缓存之后修改了这个对象。
- 一个配置对象被传给两个服务；其中一个为了自己的用途“调整”了它，悄无声息地改变了另一个服务的行为。
- 一个预约中保存的 `Date` 被传给一个辅助函数，后者对它调用了 `setHours`，于是预约被挪动了。
- 一个在入口处校验输入的方法形同虚设，因为调用者在校验之后修改了输入。

在一个可变的世界中，每一种修复都是在某处进行一次保护性拷贝。漏掉一次拷贝，缺陷就会卷土重来。

## 背景与制约因素

- **共享无处不在。** 引用流入缓存、事件负载、日志、异步回调和其他线程。每一个持有者都假定它所持有的值保持不变。
- **异步代码会交错执行。** 即使是单线程的 JavaScript，也会在每一个 `await` 处运行其他代码，所以“没有别人在碰这个东西”很少能长久成立。
- **不变式应当永远成立。** 一个总额为负、或者货币混杂的订单应当是不可能的，而不只是不太可能。
- **变化仍然需要被表达。** 用户会编辑购物车，价格会变化，所以你需要一种廉价的方式来描述“就是这个，只是有所不同”。
- **内存分配不是免费的。** 每次变化都创建一个新对象，会耗费内存和时间，这在热点循环和巨大的集合中很重要。
- **语言支持各不相同。** TypeScript 的 `readonly` 只在编译时有效，并且是浅层的；`Object.freeze` 在运行时有效，但它也是浅层的。

## 解决方案

把类设计成其状态只设置一次、此后再也不变：

1. 让每一个字段都是只读的，并让持有集合或对象的字段也持有不可变的集合或对象。
2. 在构造函数（或静态工厂）中校验一切，这样一个存在的实例就是有效的。
3. 不提供 setter。对于调用者可能需要的每一种变化，提供一个返回应用了该变化的新实例的方法，通常命名为 `withX`、`plus` 或 `adding`。
4. 在进来时复制可变的输入，在出去时绝不交出对任何可变东西的引用。
5. 可选地在运行时冻结实例，并防止可能增加可变状态的子类化。

旧的实例保持有效且不变。需要新状态的代码使用新的引用；持有旧引用的代码保留一份一致的快照。新的实例可以与旧的实例共享未改变的部分（结构共享），这让“复制”的代价保持在很低的水平。

参与者包括：

- **不可变类（Immutable class）**：持有状态，并暴露查询以及派生方法。
- **工厂或构造函数（Factory or constructor）**：校验和设置状态的唯一关口。
- **派生方法（Derivation methods）**：返回复用旧实例中未改变部分的新实例。
- **客户端（Clients）**：持有引用，并在需要更新的版本时替换它们。

不可变对象并不自动就是一个[值对象](../值对象/)。值对象由其内容的相等性来定义，没有标识；它应当是不可变的。一个不可变对象仍然可以带有一个标识，比如下面的订单 ID，并代表一个不断变化的实体的某一个版本。

## 结构

```mermaid
classDiagram
    class Order {
        +id: string
        +lines: readonly OrderLine[]
        +discountPercent: number
        +create(id, currency)$ Order
        +withLine(sku, quantity, unitPrice) Order
        +withoutSku(sku) Order
        +withDiscount(percent) Order
        +subtotal Money
        +total Money
    }
    class OrderLine {
        +sku: string
        +quantity: number
        +unitPrice: Money
    }
    class Money {
        +cents: number
        +currency: Currency
        +plus(other) Money
        +times(factor) Money
    }
    Order "1" o-- "*" OrderLine : shares unchanged lines
    OrderLine --> Money
    Order ..> Order : with... returns new instance
```

每一个箭头都指向一个不可变类型。`Order` 上的派生方法返回一个新的 `Order`，它与其前身共享未被触及的 `OrderLine` 对象。一个订单的两个版本可以共存，而任何一个都无法影响另一个。

## 示例

```typescript
type Currency = "USD" | "EUR" | "GBP";

class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(cents: number, currency: Currency): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`cents must be an integer, got ${cents}`);
    return new Money(cents, currency);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.cents + other.cents, this.currency);
  }

  times(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toString(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

class Order {
  private constructor(
    readonly id: string,
    readonly currency: Currency,
    readonly lines: readonly OrderLine[],
    readonly discountPercent: number,
  ) {
    Object.freeze(this);
  }

  static create(id: string, currency: Currency): Order {
    return new Order(id, currency, Object.freeze([]), 0);
  }

  withLine(sku: string, quantity: number, unitPrice: Money): Order {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
    if (unitPrice.currency !== this.currency) throw new Error("line currency must match order currency");
    const existing = this.lines.find((l) => l.sku === sku);
    const line: OrderLine = Object.freeze({ sku, quantity: (existing?.quantity ?? 0) + quantity, unitPrice });
    const lines = existing
      ? this.lines.map((l) => (l === existing ? line : l)) // untouched lines are shared, not copied
      : [...this.lines, line];
    return new Order(this.id, this.currency, Object.freeze(lines), this.discountPercent);
  }

  withoutSku(sku: string): Order {
    const lines = Object.freeze(this.lines.filter((l) => l.sku !== sku));
    return new Order(this.id, this.currency, lines, this.discountPercent);
  }

  withDiscount(percent: number): Order {
    if (percent < 0 || percent > 100) throw new RangeError("discount must be between 0 and 100");
    return new Order(this.id, this.currency, this.lines, percent);
  }

  get subtotal(): Money {
    return this.lines.reduce(
      (sum, l) => sum.plus(l.unitPrice.times(l.quantity)),
      Money.of(0, this.currency),
    );
  }

  get total(): Money {
    return this.subtotal.times(1 - this.discountPercent / 100);
  }
}
```

问题中的结账流程现在无论顾客在支付进行期间做了什么，都能正常工作：

```typescript
interface PaymentService {
  authorize(orderId: string, amount: Money): Promise<{ authorizationId: string }>;
}

async function checkout(order: Order, payments: PaymentService) {
  const { authorizationId } = await payments.authorize(order.id, order.total);
  // After the await, "order" is exactly what was authorized.
  return {
    authorizationId,
    receipt: order.lines.map((l) => `${l.quantity} x ${l.sku} @ ${l.unitPrice}`),
    charged: order.total.toString(),
  };
}

const usd = (cents: number) => Money.of(cents, "USD");

const submitted = Order.create("ord_5521", "USD")
  .withLine("MUG-12OZ", 2, usd(1_450))
  .withLine("BEANS-1LB", 1, usd(1_899))
  .withDiscount(10);

const fakePayments: PaymentService = {
  authorize: async () => ({ authorizationId: "auth_9f2c" }),
};

const pending = checkout(submitted, fakePayments);
const edited = submitted.withLine("MUG-12OZ", 1, usd(1_450)); // the customer keeps editing

const result = await pending;
console.log(result.charged);           // "43.19 USD"
console.log(edited.total.toString());  // "56.24 USD", a different version, untouched by checkout
console.log(submitted.lines === edited.lines); // false
console.log(submitted.lines[1] === edited.lines[1]); // true: the beans line is shared
```

页面状态持有当前的那个 `Order`，并在每一次编辑时替换它。React 和 Redux 等框架正是依赖于这一点：引用改变了就意味着数据改变了，所以一次廉价的 `===` 检查就取代了深度比较。

## 何时使用

- 被广泛共享的值：金额、日期和时间、标识符、配置、请求和事件负载。
- 跨越异步边界、线程或工作者的数据，在那里交错的修改会构成竞争。
- 映射表和集合中的键，以及缓存和[记忆化](https://en.wikipedia.org/wiki/Memoization)的输入，如果键发生变化，它们就会失效。
- 带有你希望在对象整个生命周期中都得到保证的不变式的领域类型。
- 需要历史记录、撤销、快照，或者通过引用进行廉价的变化检测的状态管理。
- 公开 API 的类型，在那里你无法信任调用者不会修改你交给他们的东西。

## 何时不使用

- 热点路径上大型的、频繁更新的结构（粒子模拟、像素缓冲区、矩阵求解器），在那里每次变化都分配内存会主导运行时间，而数据从未离开它唯一的所有者。
- 其全部用途就是在一个所有者之下原地变化的对象，例如生成器、缓冲区或累加器。让它们可变，并保持私有；参见[生成器模式](../生成器模式/)。
- 带有标识和生命周期的资源（连接、套接字、打开的文件）。它们的状态天然就会变化。
- 当语言或团队的工具让不可变的更新变得如此冗长，以至于人们会想办法绕开它时。先考虑使用 Immer 之类的库或持久化集合，不要盲目地与平台对抗。
- 带有环的深层对象图，在那里为每一次变化重建一条路径会变得很复杂。一个封装良好的可变聚合可能更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以在线程、回调和缓存之间安全地共享，无需加锁或复制 | 每次变化都会分配一个新对象；天真的实现会复制太多东西 |
| 不变式只检查一次，并永远成立 | 没有辅助工具时，更新深层嵌套的数据很冗长 |
| 更容易推理：读取过一次的值会一直保持为真 | `readonly` 和 `Object.freeze` 是浅层的；深度的不可变性需要纪律 |
| 通过引用（`===`）进行廉价的变化检测 | 持有旧引用的代码可能会基于过时的数据采取行动 |
| 免费获得历史记录、撤销和快照 | 有些 API 和 ORM 期望带有 setter 的可变对象 |

核心矛盾在于安全性与变化的代价之间。不可变性把一整类时序缺陷和别名缺陷变成了不可能，作为交换，每一次修改都会创建一个新东西。借助结构共享、小对象和现代的垃圾回收器，这个代价通常可以忽略不计；Bloch 的建议是，除非有非常充分的理由让类可变，否则就让它们不可变，而当确实有理由时，也要尽可能地限制可变性。在为了性能而放弃安全性之前，先进行测量。

## 实现要点

- **浅层是一个陷阱。** TypeScript 中的 `readonly` 和 JavaScript 中的 `Object.freeze` 只保护顶层。让嵌套的对象也不可变，或者复制它们，并把数组的类型写成 `readonly T[]`，这样 `push` 就会成为一个编译错误。
- **复制可变的输入。** 如果你接受一个 `Date` 或数组，在保存之前复制它。优先使用不可变的输入，例如纪元毫秒数，或者在可用时使用 `Temporal` 值。
- **使用结构共享。** 只复制发生变化的那条路径，复用其余的部分。Okasaki 所描述的持久化数据结构把这一点推向了其逻辑上的极致。
- **防止恶意的子类。** 在 Java 中，把类声明为 `final`。在 TypeScript 中，一个私有构造函数加上一个静态工厂可以达到类似的效果。
- **可变的生成器与不可变的产品搭配良好。** 当构造一个对象需要许多步骤时，使用一个[生成器模式](../生成器模式/)对象，然后冻结其结果。
- **安全地缓存派生值。** 因为状态永远不会变化，一个延迟计算出来的哈希值或总额，可以在没有失效逻辑的情况下被保存下来。
- **测试。** 断言派生方法不会改变原对象。一次简单的 `Object.isFrozen` 检查，就能捕获有人忘记冻结所导致的回归。

## 已知应用

- Java、C#、JavaScript 和 Python 中的字符串都是不可变的，Java 的装箱数值类型和 `BigDecimal` 也是如此。
- `java.time` API（`LocalDate`、`Instant`、`Duration`）用不可变类型取代了可变的 `java.util.Date`，而 Java 的记录（JEP 395）提供了浅层不可变的数据载体。
- Clojure 和 Scala 的标准集合默认是持久化的、不可变的。
- Redux 要求 reducer 返回新的状态对象，而不是修改已有的状态对象，而 Immer 让你可以编写修改风格的代码，却产生新的不可变状态。
- Git 的对象存储是内容寻址的、不可变的：提交、树和数据块一旦写入就永远不会改变。

## 相关模式

- [值对象](../值对象/)：不可变，并按内容进行比较；不可变对象是值对象所依赖的更宽泛的性质。
- [私有类数据模式](../私有类数据模式/)：只冻结一个原本可变的类中的部分属性。
- [写时复制](../写时复制/)：一种让复制在发生写入之前都很廉价的实现技术，常常隐藏在看起来不可变的 API 背后。
- [生成器模式](../生成器模式/)：一个一步步组装不可变对象的可变辅助对象。
- [纯函数](../纯函数/)：既不修改其输入、也不依赖于可变状态的函数，与不可变对象天然相配。
- [可变数据](../可变数据/)和[共享的可变状态](../共享可变状态/)：这个模式所消除的坏味道和反模式。
- [将引用对象改为值对象](../将引用对象改为值对象/)：把一个共享的可变引用变成一个不可变值的重构手法。

## 参考文献与延伸阅读

- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 17 条“Minimize mutability”。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。第 3 章讲解了不可变性和安全发布。
- Chris Okasaki，*Purely Functional Data Structures*，Cambridge University Press，1998 年。
- Martin Fowler，“Value Object”，2016 年。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。参见值对象（Value Objects）。
- OpenJDK，“JEP 395: Records”。<https://openjdk.org/jeps/395>
- MDN Web Docs，“Object.freeze()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- Immer 文档。<https://immerjs.github.io/immer/>
- Wikipedia，“Immutable object”。<https://en.wikipedia.org/wiki/Immutable_object>
