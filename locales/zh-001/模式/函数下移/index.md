---
title: 函数下移
slug: 函数下移
category: refactorings
kind: refactoring
summary: 把一个方法从超类搬移到真正需要它的那一个子类或少数几个子类之中，使父类不再承诺它的大多数子类都无法提供的行为。
aliases:
  - 函数下移
  - 方法下移
  - Push Down Method
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - 函数上移
  - 字段下移
  - 被拒绝的遗赠
  - 里氏替换原则
  - 以多态取代条件表达式
  - 提炼超类
  - 移除子类
  - 以委托取代子类
---
# 函数下移

## 概要

函数下移把一个方法从一个超类中移出，搬移到与它相关的那一个或那几个子类之中。层次结构中的其他所有东西都不再继承它。它是[函数上移](../函数上移/)的逆操作，也是修复一个积累了只有某一种子类才真正支持的行为的超类的方式。用 Martin Fowler 的话说，它是[被拒绝的遗赠](../被拒绝的遗赠/)异味的主要疗法之一。

## 动机

超类上的一个方法做出了一项承诺：每一个子类的每一个实例都能做这件事。当那项承诺是假的时，层次结构就开始撒谎了。你会以几种可以辨认的方式看到它：

- 一个子类覆写这个方法，只是为了抛出“不支持”、返回一个虚设的值，或者什么都不做。
- 调用方在调用这个方法之前用 `instanceof`（或一个类型码）检查具体的类型，因为它们知道它只对一种对象有意义。
- 这个方法的函数体读取一些只为一个子类设置、而对其余子类来说是 `undefined` 或零的字段。
- 在一个声明于父类之上的方法旁边，文档写着“只能对 X 调用这个方法”。

这些迹象表明这个方法的位置太高了。它当初落在那里可能有一个合理的理由：超类是先被编写出来的，那时只有一种对象，或者有人预期其他子类会需要它而把它上移了。后来层次结构朝着一个不同的方向成长了。

保留它的代价是真实存在的。每一位子类作者都必须考虑一个并不适用的方法。每一个持有超类引用的调用方都可以调用它，并在运行时得到无意义的结果或一个异常，而不是一个编译错误。而且[里氏替换原则](../里氏替换原则/)以一种不声不响的方式被破坏了：一个从被继承的方法中抛出异常的子类，是无法替换它的父类的。

函数下移让类型系统说出真相。一旦方法位于子类之上，编译器就只允许你通过那个子类类型的引用来调用它。过去在运行时进行检查的调用方，现在会先收窄类型，而 TypeScript 用 `instanceof` 和可辨识联合类型自然地做到这一点。

Fowler 补充了一条重要的告诫：当调用方已经知道它们在与一个特定的子类打交道时，这项重构才奏效。如果调用方通过超类引用调用这个方法，并依赖于每一个子类做出恰当的事情（即使“恰当”意味着“什么都不做”），那么这个方法就是一份多态契约的一部分。在那种情况下，你想要的是[以多态取代条件表达式](../以多态取代条件表达式/)，可能还要在超类中提供一个合理的默认实现，而不是函数下移。

## 做法

1. **找到这个方法的每一个调用方**，并记下每一个调用方是通过哪一个静态类型来调用它的。已经持有一个子类类型的调用方不受影响。持有一个超类类型的调用方将需要收窄它。
2. **把这个方法复制到每一个需要它的子类之中。** 如果这个方法使用了 `private` 的超类成员，就让它们成为 `protected` 的，或者把它们也下移。
3. **从超类中移除这个方法。** 如果其他超类方法调用了它，你就无法直接移除它；要么把那些方法也下移，要么留下一个 `abstract` 声明，并重新考虑这是否真的是正确的重构。
4. **编译。** 在 TypeScript 中，每一次通过超类引用进行的调用现在都无法通过类型检查。那份列表就是你的工作队列。对于每一处，收窄类型（`if (item instanceof PhysicalProduct)`），或者如果调用方手里一直拿着的就是子类，就修改变量的声明类型。
5. **从任何不需要这个方法的子类中删除它，**包括那些会抛出异常或返回一个虚设值的覆写。
6. **运行测试。**

按子类逐个进行：复制到第一个子类之中，运行测试，然后是下一个。第 3 步之后的编译错误是主要的安全网，所以这项重构在 `strict` 模式的 TypeScript 中要比在普通的 JavaScript 中安全得多。

## 示例

一家网上商店销售实物商品和数字下载商品。`Product` 类是在这家商店只销售实物商品时编写的，它仍然携带着配送逻辑。

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  shippingWeightGrams(): number {
    throw new Error("override in subclass");
  }

  requiresHazmatLabel(): boolean {
    return false;
  }
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  override requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return 0;
  }
}

// A caller in the fulfillment service
function buildParcel(items: Product[]) {
  const shippable = items.filter((i) => !(i instanceof DigitalProduct));
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}
```

所有的迹象都在这里。`DigitalProduct` 覆写了 `shippingWeightGrams`，返回一个毫无意义的零。超类的函数体会抛出异常。而唯一的调用方在调用这两个方法中的任何一个之前，都会按类型过滤掉数字商品，所以多态从来没有真正被使用过。

**第 1 步和第 2 步。** 两个方法的调用方都位于履约服务和仓库拣货报表之中。`PhysicalProduct` 已经有了完整的实现，所以没有什么需要复制的；它的覆写成为了唯一的定义。

**第 3 步：从超类中移除这些方法，并去掉 `override`。**

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }
}
```

**第 4 步：修复编译器标记出的调用方。** `buildParcel` 无法通过编译，因为带有一个取反的 `instanceof` 的 `filter` 仍然返回 `Product[]`。用一个选择你想要的东西、而不是排除你不想要的东西的[类型守卫](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)取代这个过滤器：

```typescript
function buildParcel(items: readonly Product[]) {
  const shippable = items.filter((i): i is PhysicalProduct => i instanceof PhysicalProduct);
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}

// Usage
const cart: Product[] = [
  new PhysicalProduct("CHG-65W", "65W USB-C charger", 3_999, 180, 60, false),
  new PhysicalProduct("PWR-20K", "20,000 mAh power bank", 5_499, 410, 90, true),
  new DigitalProduct("EBK-TS5", "TypeScript in Depth (ebook)", 2_900, "https://downloads.example.com/ebk-ts5"),
];

console.log(buildParcel(cart)); // { weightGrams: 740, hazmat: true }
```

新的过滤器比旧的更好，原因不只在于类型。当这家商店在下个季度添加一个礼品卡类时，旧的 `!(i instanceof DigitalProduct)` 过滤器会让礼品卡通过并到达包裹构建器，而它们会在那里从超类的 `shippingWeightGrams` 中抛出异常。新的过滤器只接纳它能够处理的东西。

**第 5 步。** `DigitalProduct` 的零重量覆写已经不见了。运行测试。

## 何时使用

- **当一个超类方法只与一个子类或少数几个子类相关时。** 方法自然的归宿是它有意义的地方。
- **当子类覆写一个被继承的方法，只是为了抛出异常、返回一个虚设值或者什么都不做时。** 那就是[被拒绝的遗赠](../被拒绝的遗赠/)，而下移这个方法会消除这份遗赠。
- **当调用方在调用之前检查具体的类型时。** 如果每一个调用方都已经用 `instanceof` 或一个类型码进行收窄，那么这个方法就不是真正多态的，而它在父类上的声明是有误导性的。
- **当这个方法读取的是只有一个子类才会设置的字段时。** 下移这个方法，然后用[字段下移](../字段下移/)下移那个字段。
- **在清理一次过早的函数上移之后。** 那些因为预期其他子类会需要而被上移、但它们从来都不需要的行为，应该回到下面去。

## 何时不使用

- **当调用方依赖于多态时。** 如果代码通过超类类型对一组混杂的子类调用这个方法，并期望每一个都做它自己的事情，那么这个方法就是契约的一部分。把它保留在超类之上，可能作为 `abstract` 的，并参见[以多态取代条件表达式](../以多态取代条件表达式/)。对于“没有什么要做”的情况，一个超类中的默认实现或者一个[空对象模式](../空对象模式/)，比强迫调用方进行收窄更干净。
- **当这个方法是一个已发布接口的一部分时。** 从一个其他团队或库的使用者据以编程的超类中移除一个公共方法，是一项破坏性的修改。先弃用它。
- **当许多子类需要它、而只有一个不需要时。** 把一个方法下移到十个子类中的九个之中，会把它重复九次。优先为那九个子类准备一个中间超类，或者问一问那个例外的子类到底是否属于这个层次结构。
- **当其他超类方法调用它时。** 如果超类自己的逻辑依赖于这个方法，下移它会破坏父类。要么父类的设计是一个[模板方法模式](../模板方法模式/)，而这个方法应该是一个抽象的步骤，要么调用它的代码也需要搬移。
- **当真正的问题是继承本身时。** 如果一个子类拒绝了许多被继承的成员，那么一次一个地下移它们只是在治标。[以委托取代子类](../以委托取代子类/)或[以委托取代超类](../以委托取代超类/)可能才是诚实的修复方法。

## 逆向重构

[函数上移](../函数上移/)是它的逆操作。当好几个子类都携带着一个属于它们全体的方法的完全相同的副本时，使用它。随着一个层次结构的演进，两者常常会被来回应用；每一次起决定作用的问题都是：是否每一个子类都确实支持这种行为。

## 相关模式

- [函数上移](../函数上移/)：逆操作；当每一个子类都共享某种行为时，把它上移。
- [字段下移](../字段下移/)：状态方面的对应手法，通常在下移了使用该字段的方法之后紧接着应用。
- [被拒绝的遗赠](../被拒绝的遗赠/)：这项重构最常处理的代码异味。
- [里氏替换原则](../里氏替换原则/)：从被继承的方法中抛出异常的子类违反了它；下移这个方法会恢复可替换性。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当调用方确实想要每一个子类都做出响应时的替代方案。
- [移除子类](../移除子类/)：如果下移方法之后，一个子类不再有任何与众不同的东西，就考虑一下它是否应该存在。
- [以委托取代子类](../以委托取代子类/)：当子类关系本身导致了被拒绝的行为时。
- [提炼超类](../提炼超类/)：有时正确的手法，是为共享这个方法的那些子类准备一个新的中间父类。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Push Down Method”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/pushDownMethod.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Push Down Method 条目以及 Refused Bequest 异味。
- Barbara Liskov 和 Jeannette Wing，“A Behavioral Notion of Subtyping”，载于 *ACM Transactions on Programming Languages and Systems*，16(6)，1994 年。可替换性论证的形式化基础。<https://doi.org/10.1145/197320.197383>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。关于里氏替换原则的那一章，展示了不适合某个子类型的方法如何导致运行时的意外。
- TypeScript 手册，“Narrowing”，涵盖了 `instanceof` 收窄和用户自定义的类型守卫。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Liskov substitution principle”。<https://en.wikipedia.org/wiki/Liskov_substitution_principle>
