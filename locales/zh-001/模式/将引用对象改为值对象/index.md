---
title: 将引用对象改为值对象
slug: 将引用对象改为值对象
category: refactorings
kind: refactoring
summary: 把一个通过引用被共享的小型可变对象，变成一个按其内容进行比较、并且只会被替换而从不在原地更新的不可变值。
aliases:
  - 将引用对象改为值对象
  - Change Reference to Value
tags:
  - refactoring
  - value-object
  - immutability
  - data
related:
  - 将值对象改为引用对象
  - 值对象
  - 不可变对象
  - 移除设值函数
  - 以对象取代基本类型
  - 可变数据
  - 共享可变状态
  - 实体
---
# 将引用对象改为值对象

## 概要

将引用对象改为值对象取出一个嵌套在另一个对象之中、并在原地被更新的对象，并把它变成一个[值对象](https://en.wikipedia.org/wiki/Value_object)：不可变，按其内容进行比较，并且每当它需要改变时都被整体替换。你不再调用 `order.address.setStreet(...)`，而是给订单一个新的地址。别名缺陷，即通过一个引用修改对象会悄无声息地为其他每一个持有者修改它，变得不可能发生了。它出现在 Martin Fowler 的 *Refactoring* 关于组织数据的那一章，而它的逆操作是[将值对象改为引用对象](../将值对象改为引用对象/)。

## 动机

当一个对象持有另一个对象时，内部的对象可以用两种方式之一来对待。它可以是一个引用：一个有着自己身份的事物，你会更新它，而它的更新会被每一个持有它的人看到。或者它可以是一个值：一份数据，就像一个数字或一个日期，你从不更新它，而是替换它。两者都是合理的，而选择关乎的是含义。这项重构所回答的问题是：当内部的对象实际上是数据时，它为什么表现得像一个共享的、可变的事物？

可变的内部对象的麻烦在于[别名](https://en.wikipedia.org/wiki/Aliasing_(computing))。两个变量指向同一个对象，其中一个修改了它，而另一个大吃一惊。Fowler 把这称为别名缺陷。业务代码中的经典形态是：一个订单在下单时复制了客户的收货地址，但“复制”实际上意味着“存储一个对它的引用”。几个月之后，客户搬家并更新了他们的地址，而每一个历史订单、发票和装箱单现在都声称它被寄到了新的地方。没有任何东西崩溃。记录只是错了。

值通过让修改变得明确来解决这个问题。如果一个地址无法被修改，那么持有它的人都知道它会保持原样，而“修改”客户地址的唯一方式，就是给客户一个不同的地址对象。订单保留着旧的那一个。你还可以随意地传递值，把它们放进集合之中，把它们用作缓存的键，并在线程或工作进程之间无锁地共享它们，因为没有任何东西能修改它们。

典型的信号：

- 一个带有 setter 的小对象（一个地址、一笔金额、一个日期范围、一个电话号码、一个坐标），被好几个其他对象所持有。
- 散布各处的防御性复制：在存储或返回之前进行 `{ ...address }` 或 `structuredClone(range)`，因为曾经有人吃过亏。
- 在调用点上逐字段编写的相等性检查，因为 `===` 比较的是身份，而那并不是任何人想要的意思。
- 在一个地方修改数据会意外地修改另一个地方的数据的缺陷。
- 刚刚用[以对象取代基本类型](../以对象取代基本类型/)修复了的[基本类型偏执](../基本类型偏执/)，而新类默认被做成了可变的。

## 做法

1. **检查候选类是不可变的，或者可以变成不可变的。** 它不能有对领域来说很重要的身份。如果两个有着相同字段的实例应当被视为不同的事物（两位都叫 Ana Silva 的客户），那么它就是一个[实体](../实体/)，而不是一个值，这项重构对它来说就是错误的。
2. **对每一个 setter 应用[移除设值函数](../移除设值函数/)。** 原来使用 setter 的调用方，现在构造一个带有被修改字段的新实例，并把它赋给持有者。一个诸如 `withStreet(street)` 之类、返回一个修改后的副本的便利方法，会让那些调用点保持简短。
3. **让字段成为 `readonly`。** 在 TypeScript 中，编译器随后会拒绝任何剩下的赋值。为了额外的安全，在构造函数中对实例进行 `Object.freeze`，使 JavaScript 调用方也无法修改它。
4. **提供基于值的相等性。** TypeScript 和 JavaScript 没有运算符重载，所以 `===` 仍然会比较引用。添加一个比较字段的 `equals(other)` 方法，并且如果实例需要被用作 `Map` 的键或集合的成员，就添加一个稳定的 `key` 或 `toString`。
5. **运行测试。** 搜索那些依赖于共享修改的地方：修改了内部对象、并期望外部对象无需重新赋值就能看到这个修改的代码。那些地方现在需要把新的值赋给持有者。
6. **移除不再需要的防御性副本**，然后提交。

验证属于构造函数。一个只能以有效的状态被创建、并且之后永远不会改变的值，在它的整个生命周期中都保持有效，这是一个只需很少代码就能获得的强大的[类不变式](https://en.wikipedia.org/wiki/Class_invariant)。

## 示例

一家网上商店保存着一位客户的默认收货地址，而每一个订单都记录着它被寄往了哪里。地址类有着公共的 setter。

```typescript
export class Address {
  constructor(
    public street: string,
    public city: string,
    public postalCode: string,
    public country: string,
  ) {}

  setStreet(street: string): void {
    this.street = street;
  }

  setPostalCode(postalCode: string): void {
    this.postalCode = postalCode;
  }
}

export class Customer {
  constructor(readonly id: string, public defaultAddress: Address) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly shipTo: Address,
  ) {}
}

export function placeOrder(customer: Customer, orderId: string): Order {
  return new Order(orderId, customer.id, customer.defaultAddress);
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

// The customer moves.
customer.defaultAddress.setStreet("400 Oak Ave");
customer.defaultAddress.setPostalCode("62704");

console.log(firstOrder.shipTo.street); // "400 Oak Ave": the past order changed
```

`Order.shipTo` 上的 `readonly` 是有误导性的。它阻止了任何人让订单指向一个不同的地址，但它完全无法阻止地址本身发生变化。订单和客户共享着一个可变的对象。

**第 1 到第 3 步：移除 setter，并冻结字段。** 在这个领域中，一个地址没有它自己的身份：两个有着相同街道、城市、邮政编码和国家的地址就是同一个地址。所以它可以是一个值。用返回一个新实例的“with”方法取代 setter。

```typescript
export class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new RangeError(`Country must be an ISO 3166 alpha-2 code, got "${country}"`);
    }
    Object.freeze(this);
  }

  withStreet(street: string): Address {
    return new Address(street, this.city, this.postalCode, this.country);
  }

  withPostalCode(postalCode: string): Address {
    return new Address(this.street, this.city, postalCode, this.country);
  }

  // Step 4: equality by content.
  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.city === other.city &&
      this.postalCode === other.postalCode &&
      this.country === other.country
    );
  }

  get key(): string {
    return [this.country, this.postalCode, this.city, this.street].join("|");
  }
}
```

**第 5 步：修复那些依赖于修改的调用方。** 编译器现在会拒绝 `customer.defaultAddress.setStreet(...)`。客户的地址必须被替换，而这才是搬家真正的含义。

```typescript
export class Customer {
  constructor(readonly id: string, private address: Address) {}

  get defaultAddress(): Address {
    return this.address;
  }

  moveTo(newAddress: Address): void {
    this.address = newAddress;
  }
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

customer.moveTo(customer.defaultAddress.withStreet("400 Oak Ave").withPostalCode("62704"));

console.log(firstOrder.shipTo.street); // "12 Elm St": history is preserved
console.log(customer.defaultAddress.street); // "400 Oak Ave"

// Equality by content, usable for deduplication.
const sameAsBefore = new Address("12 Elm St", "Springfield", "62701", "US");
console.log(sameAsBefore.equals(firstOrder.shipTo)); // true
console.log(sameAsBefore === firstOrder.shipTo); // false: different instances

const uniqueDestinations = new Map<string, Address>();
for (const address of [firstOrder.shipTo, sameAsBefore, customer.defaultAddress]) {
  uniqueDestinations.set(address.key, address);
}
console.log(uniqueDestinations.size); // 2
```

注意 `Customer` 仍然是可变的，而且它也应该是可变的。一位客户是一个实体：它有着一个身份（`C-17`），在它的属性改变时这个身份依然持续存在。这项重构被应用于地址，而不是所有东西。这是[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)中常见的结果：带有身份和生命周期的实体，持有着被整体换掉的值。

还要注意你不必编写的东西：`placeOrder` 中的一个防御性副本。因为一个 `Address` 无法改变，所以在客户和订单之间共享它是完全安全的。不可变性让共享变得廉价，而不是危险。

## 何时使用

- **当一个小对象被共享、而对它的修改令人意外时。** 如果有人曾经不得不问“谁修改了这个地址？”，就让它成为一个值。
- **当这个对象代表的是一个度量、数量或描述**，而不是一个事物时：金额、日期和日期范围、地址、坐标、单位、颜色、版本号。
- **当你按内容比较实例时。** 在调用点上逐字段的比较，是一个迹象，表明这个类想要一个 `equals` 方法和值语义。
- **当你需要把实例用作键或集合成员时，**或者以它们为键缓存结果时。当可变的键发生变化时，它们会破坏映射。
- **当对象在异步任务、工作进程或模块之间被传递时**，而你想要在不加锁的情况下排除并发修改。参见[共享可变状态](../共享可变状态/)。
- **当你想要记录历史时。** 订单、发票和审计记录应当捕捉值在当时的样子，而不是指向不断变化的数据的活链接。

## 何时不使用

- **当这个对象有着重要的身份时。** 如果一次更新应当被每一个持有这个对象的人看到，因为它是同一个现实世界中的事物，就让它保持为一个引用。一位客户、一个账户或者商品目录中的一件商品，都是一个实体。使用[将值对象改为引用对象](../将值对象改为引用对象/)朝那个方向移动。
- **当这个对象很大、并且经常以细小的方式发生变化时。** 为每一次微小的编辑替换一个大对象，会造成分配上的波动，而且可能会很慢。带有结构共享的持久化数据结构会有帮助，但有时一个小心封装的可变对象更简单。
- **当一个对象关系映射器或框架要求可变的、被追踪身份的对象时。** 有些持久化库把每一个类都映射为一个带有 setter 的实体。在与它对抗之前，先检查你的库是否支持嵌入类型或值类型（参见[嵌入值](../嵌入值/)）。
- **当对性能至关重要的代码有意地复用一个缓冲区时，**例如一个游戏循环在原地更新一个向量，以避免垃圾回收造成的停顿。那是一种有意的权衡。让它保持局部，并记录下来。

## 逆向重构

[将值对象改为引用对象](../将值对象改为引用对象/)是它的逆操作。当你发现你作为一个值来对待的东西的各个副本实际上代表着同一个共享的事物、而更新其中一个副本应当更新所有副本时，使用它。

## 相关模式

- [将值对象改为引用对象](../将值对象改为引用对象/)：逆操作，用于你需要的是共享身份的情况。
- [值对象](../值对象/)：这项重构所产生的设计模式。
- [不可变对象](../不可变对象/)：更宽泛的技术，即在构造之后状态就无法改变的对象。
- [移除设值函数](../移除设值函数/)：主要的机械步骤，应用于每一个 setter。
- [以对象取代基本类型](../以对象取代基本类型/)：常常会创建出你随后会把它变成一个值的那个类。
- [可变数据](../可变数据/)：值语义所减少的代码异味。
- [共享可变状态](../共享可变状态/)：在系统尺度上造成别名缺陷的反模式。
- [实体](../实体/)：对应的概念；由身份而不是属性来定义的对象。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 9 章“Organizing Data”涵盖了将引用对象改为值对象及其逆操作。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Change Reference to Value”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/changeReferenceToValue.html>
- Martin Fowler，“ValueObject”，martinfowler.com bliki。<https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler，“AliasingBug”，martinfowler.com bliki。<https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。值对象模式。<https://martinfowler.com/eaaCatalog/valueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 5 章区分了实体与值对象。<https://www.domainlanguage.com/ddd/>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 17 条“Minimize mutability”。
- Wikipedia，“Value object”。<https://en.wikipedia.org/wiki/Value_object>
- Wikipedia，“Immutable object”。<https://en.wikipedia.org/wiki/Immutable_object>
