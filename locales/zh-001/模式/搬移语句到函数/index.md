---
title: 搬移语句到函数
slug: 搬移语句到函数
category: refactorings
kind: refactoring
summary: 当每一次调用一个函数时都会运行同样的语句时，把它们移进那个函数之中，使重复的代码住在一个地方。
aliases:
  - 搬移语句到函数
  - Move Statements into Function
tags:
  - refactoring
  - duplication
  - functions
related:
  - 搬移语句到调用者
  - 提炼函数
  - 内联函数
  - 移动语句
  - 改变函数声明
  - 重复代码
  - 以函数调用取代内联代码
  - 霰弹式修改
---
# 搬移语句到函数

## 概要

搬移语句到函数取出出现在对一个函数的每一次调用旁边的语句，并把它们移进那个函数之中。如果 `renderShipment` 的每一个调用方在调用它之后都会紧接着添加同样的追踪行，那么这个追踪行实际上就是渲染一个货件的一部分，它应当住在那里。结果是代码只有一个副本，而不是许多个，而函数的名称现在涵盖了所有总是一起发生的事情。它是在 Martin Fowler 的 *Refactoring* 第 2 版中加入的；它的逆操作是[搬移语句到调用者](../搬移语句到调用者/)。

## 动机

消除[重复代码](../重复代码/)是一项重构所能做的最有用的事情之一。Fowler 针对这种情况的规则很简单：如果你看到每一次调用某个特定的函数时都会执行同样的代码，就设法把这段重复的代码合并到函数本身之中。这样，以后对这段重复代码的任何修改都发生在一个地方，而每一个调用方都会获得它。

这与[提炼函数](../提炼函数/)的不同之处在于重复的语句最终落在哪里。提炼函数围绕一段代码创建一个新函数。搬移语句到函数则把这段代码合并到一个已经存在的函数之中，因为这段代码实际上是那个函数所做之事的一部分。两者都会减少重复；问题在于这些语句是构成了一个新的概念（提炼），还是补全了一个现有的概念（移入）。

你需要它的迹象：

- **每一个调用点都有着同样的前奏或尾声。** 调用之前的一次验证，调用之后的一行日志，在函数自己的输出之前输出的一个标题。
- **一次缺陷修复必须在每一个调用点上重复进行。** 当追踪 URL 的格式改变时，有人编辑了五个文件。那就是[霰弹式修改](../霰弹式修改/)，而把共享的语句移进去，本可以让它变成一次编辑。
- **新的调用方总是忘记那个额外的步骤。** 如果调用 `chargeCard` 只有在你先调用了 `recordPaymentAttempt` 时才是正确的，那么这个函数的契约就是不完整的。把必需的步骤移进去，就为下一位开发者移除了一个陷阱。
- **函数的名称已经承诺了那个额外的行为。** 一个名为 `renderShipment`、却遗漏了每一个调用方随后都会添加的追踪行的函数，没有兑现它的名称。

重要的条件是*总是*。如果这些语句伴随着每一次调用，它们就属于函数内部。如果它们伴随着大多数调用，而有些调用方做的是不同的事情，那么把它们移进去会迫使那些调用方撤销这项工作，或者传递一个标志，而一个标志参数本身就是一种异味（参见[移除标记参数](../移除标记参数/)）。在那种情况下，把它们留在外面，或者把常见的组合提炼为一个新函数，放在旧函数的旁边。

还值得重申的是，“相同”指的是含义上的相同，而不仅仅是文本上的相同。两个在调用之后都写着 `log.info(...)`、却出于不同的理由记录不同事件的调用点，并不是重复。

## 做法

1. **让重复的语句紧挨着调用。** 如果在每一个调用方中它们都不与调用相邻，就使用[移动语句](../移动语句/)把它们移到那里，并检查中间没有任何东西依赖于它们的顺序。
2. **如果目标函数只有一个调用方，** 就从调用方中剪切这些语句，把它们粘贴到函数之中，然后测试。你就完成了。
3. **否则，在一个调用方中，对调用加上你想要移动的语句应用[提炼函数](../提炼函数/)。** 给新函数一个容易搜索的临时名称，例如 `zzNewRenderShipment`。
4. **把每一个其他的调用方转换为使用新函数。** 每一个之后都进行测试。
5. **当所有的调用方都使用新函数时，用[内联函数](../内联函数/)把原来的函数内联到新函数之中。** 它的函数体现在与被移动的语句一起，位于新函数之内。
6. **用[改变函数声明](../改变函数声明/)把新函数重命名为原来的名称**，或者如果扩展后的职责值得一个更好的名称，就重命名为那个更好的名称。测试。

对于一个小示例来说，提炼、内联、重命名的序列看起来有些迂回，但它让每一步都保持很小，并且始终通过测试。当有许多调用方时，它还让你可以一次迁移一个调用方，如果需要的话，可以跨越好几次提交。

## 示例

一家物流公司通过三个渠道发送货件更新：电子邮件、一个客户网页以及一张打印的装箱单。每一个渠道都调用一个共享的函数来渲染货件的各行，然后每一个都会添加一个追踪行。

```typescript
interface Parcel {
  trackingNumber: string;
  weightGrams: number;
}

interface Shipment {
  id: string;
  carrierName: string;
  trackingBaseUrl: string;
  shippedAt: Date;
  parcels: Parcel[];
}

export function renderShipment(shipment: Shipment): string[] {
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
  ];
}

export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  const lines = [`Hi ${customerName}, your order is on its way.`, ""];
  lines.push(...renderShipment(shipment));
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  lines.push("", "Thanks for shopping with us.");
  return lines.join("\n");
}

export function shipmentStatusPage(shipment: Shipment): string {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines.join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  const header = `Packed at ${warehouse}`;
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return [header, ...lines].join("\n");
}
```

追踪行在三个地方完全相同，它总是跟在调用之后，而且它显然是描述一个货件的一部分。它还有一个潜在的缺陷：它只追踪第一个包裹。在三个地方修复它，你会漏掉一个。先把它移进去，然后一次修复它。

**第 1 步：滑动。** 在每一个调用方中，这些语句都已经与调用相邻了。在 `packingSlip` 中，`header` 那一行在调用之前，并且与调用没有相互作用，所以不需要滑动。

**第 2 步：在一个调用方中提炼调用加上语句。** 在 `shipmentStatusPage` 中：

```typescript
export function shipmentStatusPage(shipment: Shipment): string {
  return zzNewRenderShipment(shipment).join("\n");
}

function zzNewRenderShipment(shipment: Shipment): string[] {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines;
}
```

**第 3 步：转换其他的调用方。** 每一个之后都进行测试。

```typescript
export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  return [
    `Hi ${customerName}, your order is on its way.`,
    "",
    ...zzNewRenderShipment(shipment),
    "",
    "Thanks for shopping with us.",
  ].join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  return [`Packed at ${warehouse}`, ...zzNewRenderShipment(shipment)].join("\n");
}
```

**第 4 步：把原来的函数内联到新函数之中，然后重命名。** 不再有任何东西直接调用旧的 `renderShipment`，所以它的函数体被移进新函数之中，而新函数采用旧的名称。

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const firstParcel = shipment.parcels[0];
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
    `Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(firstParcel?.trackingNumber ?? "")}`,
  ];
}
```

现在每一个调用方产生的文本都与之前完全相同。测试仍然通过，而那就是一次提交。

**第 5 步，一次独立的修改：一次修复缺陷。** 追踪行位于一个地方之后，给每一个包裹它自己的链接就是一次单一的、可评审的编辑。

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const trackingUrl = (parcel: Parcel) => `${shipment.trackingBaseUrl}${encodeURIComponent(parcel.trackingNumber)}`;
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map(
      (parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg): ${trackingUrl(parcel)}`,
    ),
  ];
}

const shipment: Shipment = {
  id: "SHP-30051",
  carrierName: "Northwind Freight",
  trackingBaseUrl: "https://track.example.com/?n=",
  shippedAt: new Date("2026-09-02T15:40:00Z"),
  parcels: [
    { trackingNumber: "NW1029384", weightGrams: 2_300 },
    { trackingNumber: "NW1029385", weightGrams: 850 },
  ],
};
console.log(packingSlip(shipment, "Reno DC"));
```

把重构和修复放在独立的提交之中是很重要的。第一次提交可以被证明是保持行为不变的：测试没有改变。第二次提交有意地改变了行为，而其中的测试修改准确地记录了什么发生了变化。

## 何时使用

- **当同样的语句伴随着对一个函数的每一次调用时。** 把它们合并进去，使它们住在一个地方。
- **当调用方必须记住一个额外的步骤才能正确地使用一个函数时。** 把这个步骤移进去，会让正确的用法成为唯一的用法。
- **当对共享语句的一次修改总是会触及好几个文件时。** 在下一次修改之前把它们合并起来。
- **当你即将修复重复代码中的一个缺陷时。** 先把这些副本移到一个地方，然后一次修复它。
- **当函数的名称已经描述了那个更大的行为时。** 被移入的语句完成了名称所承诺的事情。

## 何时不使用

- **当只有一些调用方会运行这些语句时。** 把它们移进去会迫使其他的调用方绕过它们，通常是借助一个标志。把它们留在外面，或者为那些两者都想要的调用方创建第二个把调用和语句组合在一起的函数。
- **当这些语句看起来相似、但含义不同时。** 文本上的相似并不是重复。如果两个调用方以后很可能会合理地分道扬镳，就让它们保持分开。
- **当这些语句属于一个不同的抽象层次时。** 一个低层的格式化函数不应该因为当前每一个调用方碰巧都会在之后记录日志，就开始写审计日志。改为提炼一个同时做这两件事的更高层的函数。
- **当目标函数是一个稳定的、共享的工具函数时。** 把特定于应用程序的语句移进一个被广泛使用的库函数之中，会让那个库的每一个其他使用者都与你的关注点耦合在一起。
- **当这些语句有着时机对调用方很重要的副作用时。** 如果一个调用方依赖于（比如说）日志行在它自己的事务提交之后才被写入，那么把这一行移进函数之中就会改变那个顺序。

## 逆向重构

[搬移语句到调用者](../搬移语句到调用者/)是它确切的逆操作。当一个函数的调用方开始需要它内部某些语句的不同变体时，使用它。在一个代码库的生命周期中，两者常常交替出现：当行为变得常见时，它被移进一个函数之中；当它不再常见时，它又被移出来。

## 相关模式

- [搬移语句到调用者](../搬移语句到调用者/)：逆操作，用于共享的行为开始在调用方之间有所不同的情况。
- [提炼函数](../提炼函数/)：围绕一段代码创建一个新函数；这项重构把它用作一个中间步骤。
- [内联函数](../内联函数/)：在做法中把原来的函数合并到新函数之中。
- [移动语句](../移动语句/)：在你移动重复的语句之前，让它们紧挨着调用。
- [改变函数声明](../改变函数声明/)：把原来的名称（或者一个更好的名称）还给合并后的函数。
- [重复代码](../重复代码/)：当重复出现在一次调用周围时，这项重构所消除的异味。
- [以函数调用取代内联代码](../以函数调用取代内联代码/)：处理一个函数的函数体在别处的重复，而不是它的调用周围的重复。
- [霰弹式修改](../霰弹式修改/)：重复的调用点代码是触及许多文件的编辑的一个成因。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。搬移语句到函数及其逆操作出现在关于移动特性的那一章。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Move Statements into Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/moveStatementsIntoFunction.html>
- Martin Fowler，“Changes for the 2nd Edition of Refactoring”，martinfowler.com。列出了第 2 版中新增的重构手法。<https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。DRY 原则，这项重构把它应用于一次调用周围的代码。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了让逻辑与它所处理的数据待在一起，以及重复代码的代价。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。在合并调用点之前让它们处于测试之下的技术。
- Wikipedia，“Don't repeat yourself”。<https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
