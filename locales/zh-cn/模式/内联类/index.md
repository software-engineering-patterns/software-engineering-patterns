---
title: 内联类
slug: 内联类
category: refactorings
kind: refactoring
summary: 把一个不再做足够多的事情、不足以证明自身存在的类合并到使用它的类之中，把它的字段和方法移过去，然后删除它。
aliases:
  - 内联类
  - 将类内联化
  - Inline Class
tags:
  - refactoring
  - classes
  - simplification
related:
  - 提炼类
  - 冗赘的元素
  - 内联函数
  - 折叠继承体系
  - 搬移字段
  - 搬移函数
  - 移除中间人
  - 夸夸其谈通用性
---
# 内联类

## 概要

内联类把一个小类的每一个特性都移进另一个类之中，通常是它唯一的客户端，然后删除这个小类。它是[提炼类](../提炼类/)的逆操作。当一个类已经缩小到不再代表一个有用的概念时，当它是为了一个从未到来的未来而被创建时，或者作为一个有意的中间步骤时，你会使用它：把两个拆分得很糟糕的类合并成一个，以便能够沿着一条更好的线再次拆分它们。

## 动机

类不是免费的。每一个类都是一个读者必须学习的名称，一个需要打开的文件，一个需要在测试中调用的构造函数，以及一条每一个调用方都必须穿越的边界。当这个类捕捉到了一个有着它自己的数据和规则的真实概念时，这个代价是值得付出的。当这个类只是一个空壳时，它就不再值得付出了。

类变成空壳有几种常见的方式：

- **职责被移走了。** 一个类过去做着真正的工作，但过去一年中的重构把它的逻辑移到了别处，而现在它只持有两个字段和一个 getter。
- **它被提炼得过于急切。** 有人预期会有复用或变化而拆分了一个类，但那从未发生。结果是[夸夸其谈通用性](../夸夸其谈通用性/)：一个恰好只有一个使用者、也没有什么可抽象的东西的抽象。
- **它是一个纯粹的直通。** 每一个方法都转发给拥有者或另一个对象。这接近于[中间人](../中间人/)异味，只不过针对的是一个完整的类，而不是一两个委托方法。
- **两个类实际上是同一个概念。** 每一次修改都会触及两者，其中一个类的每一个方法都读取另一个类的字段，而你无法用一句话解释它们之间的区别。

Fowler 的目录把前三种情况背后的异味命名为[冗赘的元素](../冗赘的元素/)：一个不能物尽其用的程序元素。内联类是针对类这一尺度的疗法，就像[内联函数](../内联函数/)针对函数、而[折叠继承体系](../折叠继承体系/)针对一个已经变得与它的父类几乎完全相同的子类一样。

第四种情况是更有意思的一种。有时问题并不在于一个类太小，而在于两个类之间的界线画错了位置。跨越一条糟糕的边界一个一个地移动特性，既缓慢，又会让代码处于奇怪的中间状态。常常更快的做法是把一个类内联到另一个类之中，得到一个暂时更大的单一合并类，然后使用提炼类沿着正确的线拆分它。Fowler 明确推荐这种两步走的手法：内联以去掉一条糟糕的边界，提炼以创建一条好的边界。

## 做法

1. **选择目标类**，通常是持有对你想要移除的那个类的引用的类。
2. **在目标类中，为源类的每一个公共函数创建一个函数。** 暂时让每一个都只是委托给源对象。原来经过源类的调用方现在可以改为经过目标类。
3. **修改对源类方法的每一处引用，让它调用目标类的委托方法。** 每一次修改之后，或者每一小批修改之后，都进行测试。
4. **用[搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)把每一个函数和字段从源类移进目标类之中**，边做边测试。委托方法变成了真正的实现。
5. **删除源类。** 如果你愿意，可以举行一个小小的仪式；Fowler 建议举行一场简单的葬礼。

如果源类在好几个地方被使用，而不只是被目标类使用，就先检查每一个客户端。当只有一个拥有者时，内联是最容易的。如果有好几个类使用它，那么把它内联到其中一个之中，会迫使其他的类依赖于那个类，这可能会造成你不想要的耦合。

## 示例

一个电子商务履约服务有一个 `Shipment` 类和一个独立的 `TrackingInformation` 类。最初，`TrackingInformation` 承载着承运商集成：它构建追踪 URL，轮询承运商的 API，并解析状态码。上个季度，这些逻辑被移进了专门的承运商适配器之中，每家承运商一个，而 `TrackingInformation` 只剩下了这些：

```typescript
export class TrackingInformation {
  constructor(
    private _carrier: string,
    private _trackingNumber: string,
  ) {}

  get carrier(): string {
    return this._carrier;
  }
  set carrier(value: string) {
    this._carrier = value;
  }

  get trackingNumber(): string {
    return this._trackingNumber;
  }
  set trackingNumber(value: string) {
    this._trackingNumber = value;
  }

  get display(): string {
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
    public trackingInformation: TrackingInformation,
  ) {}

  get trackingInfo(): string {
    return this.trackingInformation.display;
  }
}

// label-printing.ts
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.trackingInformation.carrier = carrier;
  shipment.trackingInformation.trackingNumber = trackingNumber;
}
```

每一个接触追踪数据的调用方都要穿过 `Shipment` 伸手进入 `TrackingInformation`。代码库中除了创建 `Shipment` 的代码之外，没有任何东西会创建一个 `TrackingInformation`。这个类没有规则，没有验证，也没有独立的生命。是时候内联它了。

**第 2 步：在目标类上添加委托方法。**

```typescript
export class Shipment {
  // ...constructor and trackingInfo as before

  get carrier(): string {
    return this.trackingInformation.carrier;
  }
  set carrier(value: string) {
    this.trackingInformation.carrier = value;
  }

  get trackingNumber(): string {
    return this.trackingInformation.trackingNumber;
  }
  set trackingNumber(value: string) {
    this.trackingInformation.trackingNumber = value;
  }
}
```

**第 3 步：把客户端迁移到委托方法上。**

```typescript
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.carrier = carrier;
  shipment.trackingNumber = trackingNumber;
}
```

运行测试。搜索 `Shipment` 之外任何剩下的 `.trackingInformation.`；在 TypeScript 中，你也可以暂时把这个字段设为 `private`，让编译器列出每一处违规。

**第 4 步和第 5 步：移动数据和行为，然后删除这个类。**

```typescript
export class Shipment {
  carrier: string | undefined;
  trackingNumber: string | undefined;

  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
  ) {}

  get trackingInfo(): string {
    if (this.carrier === undefined || this.trackingNumber === undefined) {
      return "not yet shipped";
    }
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

// usage
const shipment = new Shipment("ORD-58213", new Date("2026-11-02T14:05:00Z"));
console.log(shipment.trackingInfo); // not yet shipped

attachTracking(shipment, "UPS", "1Z999AA10123456784");
console.log(shipment.trackingInfo); // UPS: 1Z999AA10123456784
```

除了移动之外，还有两件事情发生了变化。getter 与 setter 对变成了普通的公共字段，因为它们之中没有任何逻辑，只是繁文缛节；如果以后出现了一条规则，TypeScript 让你可以在不改变调用方的情况下把一个字段变回一个访问器。而这次移动揭示出了一个隐藏的问题：旧代码要求在构造时就提供追踪数据，这迫使打包站在创建货件时用空字符串作为占位符。既然数据现在住在 `Shipment` 之上，用 `undefined` 明确地为“尚未发货”建模就是很自然的了。内联常常会暴露出一条不必要的边界所隐藏的别扭决定。

## 何时使用

- **当一个类在其他重构把它的职责移到别处之后几乎没有剩下任何行为时**，并且它被另一个类所使用。
- **当一个类的存在只是因为有人预期会有第二个实现**，或者一次从未到来的复用时。一个使用者、没有变化，意味着这个抽象配不上它的位置。
- **当两个类总是一起变化时**，而你又无法说出它们的职责之间的区别。合并它们会让真正的概念变得可见。
- **作为重新拆分的前一半。** 当两个类之间的边界是错误的时，把一个内联到另一个之中，然后沿着一条更好的线应用[提炼类](../提炼类/)。这常常比零零碎碎地跨越边界移动特性更快。
- **当一个类上的每一个方法都转发到别处时。** 一个由纯粹的委托构成的类增加了一次跳转，却没有增加含义；把它合并到它的客户端之中，或者用[移除中间人](../移除中间人/)移除它，会缩短路径。

## 何时不使用

- **当这个小类代表一个真实的领域概念时。** 一个 `Money`、`EmailAddress` 或 `DateRange` 类可能很小，但它承载着规则，并让类型说出它们的含义。小没有问题；没有意义才是问题。参见[值对象](../值对象/)。
- **当好几个类使用它时。** 把它内联到一个客户端之中，会迫使其他的类依赖于那个客户端。要么不去动这个类，要么先找到一个共同的家。
- **当这个类是一条有意设置的接缝时。** 一个包装第三方库的薄薄的包装器、一个[六边形架构](../六边形架构/)中的端口，或者一条测试接缝，看起来可能什么也不做，但它的工作是隔离一个依赖。内联它会把这个依赖扩散到你的核心代码之中。
- **当这个类位于一个模块或包的边界上时。** 合并它可能会在架构有意保持分离的模块之间造成一个依赖。
- **当目标类已经是一个[过大的类](../过大的类/)时。** 往一个负担过重的类中添加更多的东西会让它变得更糟。考虑一下是否应该改为由这个小类吸收那个大类的特性。

## 逆向重构

[提炼类](../提炼类/)是它确切的逆操作：它从一组字段和方法中创建一个新类。Fowler 把两者作为一对来介绍，而“先内联、再提炼”的组合是修复一种糟糕的职责划分最有效的方式之一。

## 相关模式

- [提炼类](../提炼类/)：逆操作，也是重新拆分职责时通常的搭档。
- [冗赘的元素](../冗赘的元素/)：一个不再物尽其用的类或函数的代码异味。
- [内联函数](../内联函数/)：单个函数尺度上的同一种思想。
- [折叠继承体系](../折叠继承体系/)：当一个子类与它的父类不再有足够的区别时，把它合并到父类之中；内联类合并的是两个协作的类，而不是一个父类和一个子类。
- [移除中间人](../移除中间人/)：当一个类只是转发调用时，让客户端直接调用受托对象；内联类则是移除那个被委托的类。
- [搬移字段](../搬移字段/)和[搬移函数](../搬移函数/)：把特性搬过去的步骤。
- [夸夸其谈通用性](../夸夸其谈通用性/)：最终被内联的类的一个常见成因。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”把内联类与提炼类放在一起介绍。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Inline Class”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，位于“Moving Features Between Objects”一章之中，在那里这种异味被称为 Lazy Class（冗赘类）。
- Martin Fowler，“CodeSmell”，martinfowler.com。一篇把异味解释为信号而不是规则的简短文章。<https://martinfowler.com/bliki/CodeSmell.html>
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了读者必须学习的每一个类的代价，以及一个类什么时候配得上它的位置。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。关于深模块与浅模块的章节反对那些增加了接口、却没有增加功能的类。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。关于冗赘类和中间人的练习。
- Wikipedia，“Code refactoring”。<https://en.wikipedia.org/wiki/Code_refactoring>
