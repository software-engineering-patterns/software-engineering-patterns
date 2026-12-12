---
title: 以工厂函数取代构造函数
slug: 以工厂函数取代构造函数
category: refactorings
kind: refactoring
summary: 用一个创建对象的具名函数取代对构造函数的直接调用，使创建可以有一个有意义的名称、可以选择一个子类、可以复用实例，或者可以先进行验证。
aliases:
  - 以工厂函数取代构造函数
  - 以工厂方法取代构造函数
  - Replace Constructor with Factory Method
  - Replace Constructors with Creation Methods
tags:
  - refactoring
  - object-creation
  - constructors
  - encapsulation
related:
  - 工厂方法模式
  - 工厂
  - 生成器模式
  - 以子类取代类型码
  - 移除设值函数
  - 改变函数声明
  - 移除标记参数
---
# 以工厂函数取代构造函数

## 概要

以工厂函数取代构造函数把一个类的构造函数隐藏在一个创建并返回对象的普通函数（或者一个静态方法）之后。调用方写的是 `createExpressShipment(order)`，而不是 `new Shipment(order, "express", true)`。因为工厂只是一个函数，所以它可以有一个说出你得到的是哪一种对象的名称，它可以返回一个子类或者一个被缓存的实例，并且它可以在任何对象存在之前就验证输入。Martin Fowler 的第 1 版把它称为 Replace Constructor with Factory Method（以工厂方法取代构造函数）；Joshua Bloch 的 *Effective Java* 以“考虑用静态工厂方法代替构造器”提出了同样的论点。

## 动机

构造函数是特殊的函数，而它们的特殊之处也正是它们的局限。在 TypeScript 中，以及在大多数基于类的语言中：

- **一个构造函数只有一个名称：类名。** `new Shipment(...)` 无法告诉你，你正在创建的是一批标准、加急还是货运货物。你只能退而使用调用方必须正确传入的类型码和标记参数。
- **一个构造函数必须用 `new` 来调用。** 这让把它作为一个函数四处传递变得很别扭，而想要“某个能创建货物的东西”的代码必须知道它在与一个类打交道。
- **一个构造函数总是会创建恰好那个类的一个新实例。** 它无法返回一个根据它的实参所选择的子类，无法复用一个现有的实例，也无法针对无效的输入返回 `null` 或一个错误结果。（从技术上讲，JavaScript 允许一个构造函数返回一个不同的对象，但依赖于这一点的 TypeScript 代码会令人意外，也很难为它写出良好的类型。）
- **一个类只能有一个构造函数实现。** TypeScript 支持重载签名，但单独一个函数体必须处理每一种组合，这往往会产生一团由可选参数和类型检查组成的乱麻。

一个工厂函数没有这些局限中的任何一个。它有一个由你选择的名称，而且你需要多少个就可以有多少个。它可以作为一个值被传递。它可以返回任何子类型，可以在一个新的对象和一个被缓存的对象之间做出决定，或者返回一个 `Result` 而不是抛出异常。而且因为调用方依赖的是这个函数而不是 `new ClassName`，所以你以后可以修改它所返回的东西，而无需触及它们。

最后这一点常常才是真正的动机。Fowler 自己的示例用 `createEngineer(name)` 取代了 `new Employee(name, "E")`，其中 `"E"` 是代表工程师的类型码。一旦调用方使用了工厂，类型码就被隐藏了起来，而你可以接着进行[以子类取代类型码](../以子类取代类型码/)，而不会有任何调用方察觉到。工厂是让更大的修改变得安全的接缝。

### 这与创建型模式有何不同

这个目录中有好几个关于对象创建的条目，它们很容易混淆在一起：

- **这项重构**是一个小小的、局部的修改：把一个构造函数包装在一个名称更好的函数之中。没有新的接口，没有创建者的层次结构。
- **[工厂方法模式](../工厂方法模式/)**是四人帮的模式，其中一个超类定义一个创建方法，而子类覆写它来决定要创建哪一个具体类。它关乎的是通过继承进行的多态创建。由这项重构产生的工厂函数不会被任何人覆写。
- **[工厂](../工厂/)**指的是一个对象或函数的工作就是创建其他对象这一一般性思想，包括领域驱动设计中用于复杂聚合的工厂这一含义。
- **[抽象工厂模式](../抽象工厂模式/)**提供了一个用于创建相关对象族的接口，使客户端代码可以一次性地切换整个族。
- **[生成器模式](../生成器模式/)**把一个复杂对象的逐步构造与它的最终表示分离开来。当有许多可选的部分、而不是少数几种不同的具名种类时，求助于它。

应用这项重构常常是迈向那些模式之一的第一步，而且常常也是你唯一需要的一步。

## 做法

1. **创建一个工厂函数。** 它的函数体用同样的实参调用构造函数，或者为那些现在由名称所暗示的实参（例如一个类型码）使用固定的值。给它一个说出它创建的是什么的名称。
2. **用对工厂函数的调用取代对构造函数的每一次调用。** 每替换一个之后，或者每完成一批机械性的替换之后，都运行测试。
3. **尽可能地限制构造函数的可见性。** 在 TypeScript 中，如果工厂是类上的一个静态方法，就把构造函数标记为 `private`。如果工厂是同一个模块中的一个顶层函数，编译器就无法强制只有它才能调用 `new`，所以要依靠不导出类的值（只导出它的类型）、一条代码检查规则，或者一项代码评审惯例。

Fowler 的第 2 版使用的是一个顶层函数，并指出可见性限制在 JavaScript 中很难表达。在 TypeScript 中，一个带有 `private constructor` 的静态方法会免费给你这种强制，代价是工厂位于类之上。两者都是合理的；根据你是否想要把构造函数封闭起来做出选择。

## 示例

一个履约服务创建货运单。构造函数接收一个服务等级类型码和一个布尔标记，而它已经积累了一串调用方必须知道的规则。

```typescript
type ServiceLevel = "standard" | "express" | "freight";

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  get carrierCode(): string {
    switch (this.serviceLevel) {
      case "standard": return "POST";
      case "express": return "AIR";
      case "freight": return "LTL";
    }
  }

  get promisedDays(): number {
    return this.serviceLevel === "express" ? 1 : this.serviceLevel === "standard" ? 5 : 10;
  }
}
```

调用方把业务规则散布得到处都是：加急货运总是需要签收，货运只适用于超过 30 千克的包裹，而且没有人记得哪个布尔值是什么意思。

```typescript
// checkout
const s1 = new Shipment(order.id, "express", parcel.weightGrams, true);

// warehouse bulk import
const s2 = new Shipment(row.orderId, "freight", row.weightGrams, false);

// customer service re-ship tool
const s3 = new Shipment(ticket.orderId, "standard", ticket.weightGrams, false);
```

**第 1 步：创建具名的工厂。** 把每一个调用方都在重复的规则放进它们之中。一个私有的构造函数可以防止任何人绕过那些规则。

```typescript
export class Shipment {
  private constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  static standard(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "standard", weightGrams, false);
  }

  static express(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "express", weightGrams, true);
  }

  static freight(orderId: string, weightGrams: number): Shipment {
    if (weightGrams < 30_000) {
      throw new RangeError(`Freight requires at least 30 kg, got ${weightGrams / 1000} kg`);
    }
    return new Shipment(orderId, "freight", weightGrams, false);
  }

  // carrierCode and promisedDays unchanged
}
```

**第 2 步：取代构造函数调用。** 调用现在读起来就像业务语言。

```typescript
const s1 = Shipment.express(order.id, parcel.weightGrams);
const s2 = Shipment.freight(row.orderId, row.weightGrams);
const s3 = Shipment.standard(ticket.orderId, ticket.weightGrams);
```

**第 3 步：构造函数已经是私有的了，**所以任何残留的 `new Shipment(...)` 都是一个编译错误。

工厂打开了构造函数一直紧闭着的大门。批量导入器从一个电子表格中以字符串的形式接收服务等级，所以它想要一个能挑选出正确的工厂、并且在不抛出异常的情况下报告错误行的函数：

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function shipmentFromRow(row: {
  orderId: string;
  serviceLevel: string;
  weightGrams: number;
}): Result<Shipment> {
  try {
    switch (row.serviceLevel) {
      case "standard": return { ok: true, value: Shipment.standard(row.orderId, row.weightGrams) };
      case "express": return { ok: true, value: Shipment.express(row.orderId, row.weightGrams) };
      case "freight": return { ok: true, value: Shipment.freight(row.orderId, row.weightGrams) };
      default: return { ok: false, error: `Unknown service level "${row.serviceLevel}"` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const results = importedRows.map(shipmentFromRow);
const failures = results.filter((r) => !r.ok);
```

一个构造函数不可能返回一个 `Result`。而以后，当加急货运需要为航空承运商的海关数据增加额外的字段时，你可以应用[以子类取代类型码](../以子类取代类型码/)，并让 `Shipment.express` 返回一个 `ExpressShipment`。没有任何调用方需要修改，因为没有任何调用方曾经提到过具体的类名。

工厂函数也是普通的值，这在任何期待一个函数的地方都有帮助：

```typescript
const reshipFactories = { standard: Shipment.standard, express: Shipment.express } as const;
const make = reshipFactories[ticket.requestedLevel];
const reship = make(ticket.orderId, ticket.weightGrams);
```

这个示例中的静态方法没有使用 `this`，所以在不绑定的情况下把它们传来传去是安全的。

## 何时使用

- **当构造函数接收一个调用方必须正确传入的类型码或标记时。** 诸如 `express` 和 `freight` 之类的具名工厂，用一个含义取代了这个代码。参见[移除标记参数](../移除标记参数/)。
- **当你想要返回一个子类、或者以后可能会这样做时。** 工厂是[以子类取代类型码](../以子类取代类型码/)以及返回一个接口的不同实现的接缝。
- **当创建有时应当复用一个实例时。** 缓存、驻留或者返回一个共享的常量（例如 `Money.zero("USD")`），用 `new` 是不可能做到的。
- **当无效的输入应当产生一个结果而不是一个异常时，**或者当验证应当在任何对象存在之前就运行时。
- **当创建一个对象的好几种方式接收的是同样的参数类型时。** `Temperature.fromCelsius(21)` 和 `Temperature.fromFahrenheit(70)` 不可能都是只接收一个数字的构造函数。
- **当你需要把一个创建函数作为一个值时，**用于依赖注入、配置表或者高阶代码。

## 何时不使用

- **当这个类只有一种显而易见的创建方式时。** `new Point(x, y)` 完全清晰。一个 `createPoint` 包装函数只是增加了一个名称，却没有增加任何含义。
- **当一个框架必须实例化这个类时。** 依赖注入容器、ORM 和基于装饰器的框架常常会直接调用构造函数。为它们保持构造函数可以访问，如果你仍然想要的话，再为应用程序代码添加工厂。
- **当预期会有子类时。** 一个 `private` 构造函数会阻止子类调用 `super(...)`。如果子类是设计的一部分，就使用 `protected`。
- **当对象有许多可选的部分时。** 为十种组合准备十个工厂，比一个[生成器模式](../生成器模式/)或者一个选项对象更糟糕。
- **当你实际上需要多态创建时。** 如果不同的上下文必须创建不同的对象族，一个单一的工厂函数会变成一个 switch 语句。改为使用[工厂方法模式](../工厂方法模式/)或[抽象工厂模式](../抽象工厂模式/)。

## 逆向重构

Fowler 的目录中没有命名的逆操作。当一个工厂函数最终被证明没有增加任何东西（它用同样的实参调用构造函数，也没有更好的名称）时，就对它的调用方应用[内联函数](../内联函数/)，并让构造函数再次成为公开的。

## 相关模式

- [工厂方法模式](../工厂方法模式/)：通过可覆写的方法进行创建的四人帮模式；这项重构常常是它的第一步。
- [工厂](../工厂/)：一个专门的创建者对象或函数这一更宽泛的思想。
- [抽象工厂模式](../抽象工厂模式/)：在一个接口之后创建相关对象族。
- [生成器模式](../生成器模式/)：当创建涉及许多可选部分时更好的工具。
- [以子类取代类型码](../以子类取代类型码/)：这项重构最常促成的重构。
- [移除设值函数](../移除设值函数/)：把值移进构造过程之中；具名的工厂让由此产生的构造函数保持可读。
- [移除标记参数](../移除标记参数/)：传给一个构造函数的类型码或布尔值就是一个标记参数，而具名的工厂会移除它。
- [改变函数声明](../改变函数声明/)：一旦工厂的角色确定下来，就用它来重命名工厂。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”收录了以工厂函数取代构造函数以及 `createEngineer` 示例。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Constructor with Factory Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceConstructorWithFactoryFunction.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Constructor with Factory Method。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 1 条“Consider static factory methods instead of constructors”。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。“Replace Constructors with Creation Methods”以及后续迈向工厂的重构。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。工厂方法和抽象工厂。
- Alexander Shvets，“Replace Constructor with Factory Method”，Refactoring.Guru。<https://refactoring.guru/replace-constructor-with-factory-method>
- Wikipedia，“Factory method pattern”。<https://en.wikipedia.org/wiki/Factory_method_pattern>
