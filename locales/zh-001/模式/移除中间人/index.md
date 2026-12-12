---
title: 移除中间人
slug: 移除中间人
category: refactorings
kind: refactoring
summary: 当一个类把它的大部分接口都花在把调用转发给另一个对象上时，把受托对象交给客户端，让它们直接调用它，并删除那些转发方法。
aliases:
  - 移除中间人
  - Remove Middle Man
tags:
  - refactoring
  - encapsulation
  - delegation
  - simplification
related:
  - 隐藏委托关系
  - 中间人
  - 过长的消息链
  - 迪米特法则
  - 内联类
  - 内联函数
  - 代理模式
  - 委托
---
# 移除中间人

## 概要

移除中间人从一个类中删除委托方法，并暴露它们所委托的那个对象，使客户端直接调用它。它是[隐藏委托关系](../隐藏委托关系/)的逆操作。当隐藏受托对象做得过了头时，你会求助于它：服务类已经变成了一长串一行的转发方法，受托对象上的每一个新功能都需要在服务类上再加一个转发方法，而服务类本身没有增加任何含义。那种情况就是[中间人](../中间人/)代码异味。

## 动机

隐藏委托关系是一项好的重构，但它的代价会悄无声息地增长。每一个委托方法写起来都很便宜。但每当受托对象获得了一个客户端想要的功能时，就得有人在服务类上添加一个相应的方法。一年之后，服务类的接口有一半是受托对象接口的副本，而服务类自己的职责则很难在那些直通方法之中被找到。

那就是封装不再物有所值的时候。隐藏一个受托对象的意义，在于保护客户端免受结构变化的影响。但如果客户端几乎需要受托对象所提供的一切，那么它们已经依赖于它的完整接口了，只不过是通过一个必须手工保持同步的代理。转发层已经变成了服务类这一侧的一个[冗赘的元素](../冗赘的元素/)：为了存在而存在的代码。

Fowler 对这种来回切换持宽松的态度。他在 *Refactoring* 中指出，很难预先知道隐藏到什么程度才是恰当的，而你也不必知道：隐藏委托关系和移除中间人让你可以随着系统的变化进行调整。[迪米特法则](../迪米特法则/)是一个有用的指南，而 Fowler 曾经说过，他更希望它被称为“迪米特的偶尔有用的建议”，因为机械地应用它恰恰会产生这项重构所要移除的那些臃肿的中间人。

一个类已经变成了中间人的迹象：

- **它的大部分公共方法都是转发给同一个字段的一行代码。**
- **给受托对象添加一个功能，通常意味着也要给服务类添加一个方法**，而没有其他任何修改。
- **转发方法的名称带有一个**说出受托对象名称的**前缀**（`supplierEmail`、`supplierPhone`、`supplierLeadTimeDays`）。这个前缀就是试图挣脱出来的受托对象。
- **评审者如果不列出另一个类做了什么，就无法回答“这个类是做什么的？”。**

移除中间人并不意味着移除所有的委托。一个典型的结果是混合的：对于受托对象的普通功能，客户端获得了直接的访问，而在服务类增加了一条规则、一个默认值或一次转换的地方，它保留了少数几个委托方法。目标是让每一个剩下的转发方法都有一个你能说得出来的存在理由。

## 做法

1. 如果服务类上还没有针对受托对象的 getter，就**为它创建一个**。
2. **对于客户端对一个委托方法的每一次使用，用一次经过这个 getter 的调用取代它**（`item.supplierEmail` 变成 `item.supplier.email`）。每一次修改之后，或者在一个模块中完成一批修改之后，都进行测试。
3. **一旦没有任何客户端使用它，就移除这个委托方法。** 在 TypeScript 中，删除这个方法然后编译，就会列出每一个剩下的调用方。支持对方法进行“内联”的编辑器可以同时完成第 2 步和第 3 步：这就是对每一个转发方法应用[内联函数](../内联函数/)。
4. **保留那些增加了行为的委托方法。** 任何不只是转发的东西，例如在两个来源之间进行选择或者应用一个默认值，都留在服务类之上，而现在它变得显眼了，也许值得一个更好的名称。

## 示例

一个仓库管理系统追踪库存商品。每一件商品都有一个供应商。多年来认认真真地应用隐藏委托关系，产生了这样的结果：

```typescript
export class Supplier {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly phone: string,
    readonly leadTimeDays: number,
    readonly minimumOrderUnits: number,
    readonly currency: string,
    readonly paymentTermsDays: number,
  ) {}
}

export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    private readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get supplierId(): string { return this.supplier.id; }
  get supplierName(): string { return this.supplier.name; }
  get supplierEmail(): string { return this.supplier.email; }
  get supplierPhone(): string { return this.supplier.phone; }
  get supplierMinimumOrderUnits(): number { return this.supplier.minimumOrderUnits; }
  get supplierCurrency(): string { return this.supplier.currency; }
  get supplierPaymentTermsDays(): number { return this.supplier.paymentTermsDays; }

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}
```

采购模块要构建采购订单，所以它几乎需要关于供应商的一切：

```typescript
// purchasing.ts
export interface PurchaseOrderDraft {
  supplierId: string;
  sendTo: string;
  currency: string;
  paymentTermsDays: number;
  lines: { sku: string; units: number }[];
  expectedBy: Date;
}

export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const units = Math.max(item.reorderPoint * 2 - item.onHand, item.supplierMinimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: item.supplierId,
    sendTo: item.supplierEmail,
    currency: item.supplierCurrency,
    paymentTermsDays: item.supplierPaymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}
```

上一个迭代中，一位开发者给 `Supplier` 添加了一个 `preferredOrderingChannel` 字段，并且不得不同样给 `InventoryItem` 添加 `supplierPreferredOrderingChannel`，而这个类没有其他任何修改。那正是应该注意到 `InventoryItem` 是供应商数据的一个中间人的时刻。

**第 1 步：暴露受托对象。** 在这里，这只需要去掉构造函数参数上的 `private`。`Supplier` 是不可变的，所以把它交出去是安全的。

**第 2 步和第 3 步：把客户端迁移到受托对象，并删除转发方法。**

**第 4 步：保留那个配得上它的位置的方法。** `leadTimeDays` 不是一个纯粹的转发：它应用了一个针对单件商品的覆盖值。客户端不应该需要知道那条规则，所以它留在 `InventoryItem` 之上，而现在它显然是那唯一一个有理由存在于此的与供应商相关的方法。

```typescript
export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}

// purchasing.ts
export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const { supplier } = item;
  const units = Math.max(item.reorderPoint * 2 - item.onHand, supplier.minimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: supplier.id,
    sendTo: supplier.email,
    currency: supplier.currency,
    paymentTermsDays: supplier.paymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}

// usage
const acmePaper = new Supplier("SUP-17", "Acme Paper Co.", "orders@acmepaper.example",
  "+1-555-0142", 10, 500, "USD", 30);
const item = new InventoryItem("PAP-A4-80", "A4 copy paper, 80 gsm", 120, 400, acmePaper, 7);

if (item.needsReorder()) {
  const po = draftPurchaseOrder(item, new Date(2026, 11, 1));
  console.log(po.sendTo, po.lines[0].units, po.expectedBy.toDateString());
  // orders@acmepaper.example 680 Tue Dec 08 2026
}
```

`InventoryItem` 失去了七个方法，现在读起来就是它本来的样子：库存水平、补货规则，以及那一个依赖于商品的、从供应商推导出来的值。新的供应商字段无需触及库存代码就能到达采购模块。代价是 `purchasing.ts` 现在知道了商品有供应商，而它实际上一直都知道；`item.supplier.email` 这条链反映的是领域中一种真实的关系。

## 何时使用

- **当一个类的大部分接口都是在转发给一个受托对象时。** 这个类是一个[中间人](../中间人/)，而客户端直接与受托对象交谈会更简单。
- **当对受托对象的每一次修改都迫使服务类进行相应的修改时。** 那种同步工作是隐藏的代价，却没有隐藏的好处。
- **当客户端无论如何都需要受托对象的完整接口时。** 如果一个模块通过转发使用了受托对象八个功能中的七个，那么它就依赖于受托对象；让这种依赖变得诚实。
- **当转发遮蔽了服务类自己的职责时。** 移除直通方法让读者可以看到这个类实际上做了什么。
- **当隐藏的理由已经消失之后。** 也许受托对象曾经很可能会被替换或重组，而那件事后来已经尘埃落定了。保护层不再需要了。

## 何时不使用

- **当转发本身就是目的时。** 一个[代理模式](../代理模式/)、[装饰器模式](../装饰器模式/)或[适配器模式](../适配器模式/)按照设计进行委托：控制访问、增加行为或者转换一个接口。每一次转发都做了些什么，即使只是一个用于日志或延迟加载的钩子。那不是一个中间人。
- **当转发方法增加了一条规则时。** 一个挑选默认值、应用一个覆盖值或者合并两个来源的方法，是真正的行为。把它留在服务类之上，就像上面的 `leadTimeDays` 那样。
- **当受托对象是易变的时。** 如果服务类背后的结构即将改变，暴露它会在以后招来[过长的消息链](../过长的消息链/)和[霰弹式修改](../霰弹式修改/)。隐藏委托关系正是为这种情况而存在的。
- **在一个模块或服务的边界上。** 如果服务类是一个包的公共 API，而受托对象是内部的，那么暴露受托对象会把实现细节泄露给你无法更新的使用者。一个覆盖着一个子系统的[外观模式](../外观模式/)应当保留它的转发方法。
- **当只有少数几个方法在转发时。** 在一个有着大量自身行为的类上，两三个委托方法并不是一种异味。不要去动它们。

## 逆向重构

[隐藏委托关系](../隐藏委托关系/)是它确切的逆操作。它添加一个转发方法，使客户端不再穿过服务类导航到受托对象。在一个代码库的生命周期中，预料到会在两个方向上来回移动，随着你了解到哪些结构是稳定的、哪些不是，而调整隐藏的程度。如果在移除中间人之后，服务类几乎没有剩下任何属于它自己的东西，就考虑使用[内联类](../内联类/)，把它完全合并到它的受托对象或它的客户端之中。

## 相关模式

- [隐藏委托关系](../隐藏委托关系/)：逆操作，它添加这项重构所移除的转发。
- [中间人](../中间人/)：这项重构所治愈的代码异味。
- [过长的消息链](../过长的消息链/)：相反的异味；移除了过多的隐藏会把它带回来。
- [迪米特法则](../迪米特法则/)：隐藏受托对象背后的原则，最好凭判断而不是机械地应用。
- [内联函数](../内联函数/)：应用于每一个转发方法的机械步骤。
- [内联类](../内联类/)：当一个类只不过是一个中间人时的下一步。
- [代理模式](../代理模式/)：一种有意进行转发的模式，不应被误认为是一个中间人。
- [委托](../委托/)：在这项重构及其逆操作中起作用的机制。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”紧接着隐藏委托关系介绍了移除中间人。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Middle Man”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，位于“Moving Features Between Objects”一章之中，以及第 3 章中的中间人异味。
- Karl J. Lieberherr 和 Ian M. Holland，“Assuring Good Style for Object-Oriented Programs”，载于 *IEEE Software*，第 6 卷第 5 期，1989 年。迪米特法则，对它的过度热心的应用会产生中间人。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。讨论了迪米特式的解耦与许多小包装方法的开销之间的权衡。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。代理、装饰器和适配器，在这些模式中转发是有意为之的。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。关于直通方法是浅层的、划分糟糕的类的一个迹象的讨论。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。关于中间人和过长的消息链的练习。
- Wikipedia，“Delegation pattern”。<https://en.wikipedia.org/wiki/Delegation_pattern>
