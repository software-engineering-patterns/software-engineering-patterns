---
title: 函数组合成变换
slug: 函数组合成变换
category: refactorings
kind: refactoring
summary: 把那些从一条记录推导出值的计算聚集到一个函数之中，这个函数接收这条记录，并返回一个补充了所有派生字段的副本。
aliases:
  - 函数组合成变换
  - Combine Functions into Transform
tags:
  - refactoring
  - functions
  - data-transformation
  - immutability
related:
  - 函数组合成类
  - 拆分阶段
  - 提炼函数
  - 以查询取代派生变量
  - 纯函数
  - 内容扩充器
  - 重复代码
---
# 函数组合成变换

## 概要

函数组合成变换取出那些从一条记录推导出值（一个展示价格、一个可用状态、一笔税额）的分散的计算，并把它们聚集到一个函数之中，也就是变换。变换接收源记录，并返回一条新的记录：原始记录的一个副本，再加上每一个派生字段。客户端读取预先计算好的字段，而不是各自重新计算它们。它是[函数组合成类](../函数组合成类/)的面向数据的孪生兄弟，而 Martin Fowler 在 *Refactoring* 第 2 版中同时引入了两者。

## 动机

软件常常是把数据拿进来，根据它计算出一些东西，然后把结果推送给模板、API 响应、报表或其他系统。推导往往出现在它们第一次被需要的地方。商品页面计算促销价格，搜索结果再计算一次，而每晚向一个比价网站进行的导出则第三次计算它，还带着一个尚未有人注意到的舍入差异。

Fowler 的观点是，把所有这些推导放在一个地方是有帮助的，这样你就可以找到它们，一致地更新它们，并避免[重复代码](../重复代码/)。他给出了两种到达那里的方式。一种是把数据包装在一个类之中，让推导成为方法。另一种是一个变换：一个一次性计算出每一个派生值、并把结果附加到数据的一个副本之上的单一函数。

为什么选择变换而不是类？变换让数据保持为普通数据。这在以下情况下很重要：

- 数据流入期待普通对象的使用者：视图模板、`JSON.stringify`、日志、消息队列、一个通过 HTTP 接收它的前端。
- 代码库已经偏爱[纯函数](../纯函数/)和[不可变](https://en.wikipedia.org/wiki/Immutable_object)的记录，而不是带有行为的对象。
- 你想要在流程中一个已知的点上一次性计算出所有东西，而不是在每一次访问时惰性地计算。

按照 Fowler 的说法，决定性的问题是源数据是否会被更新。一个变换拍下的是一张快照。如果某段代码后来修改了原始记录的价格，被丰富后的副本仍然带着旧的促销价格，而你现在就有了两个相互矛盾的事实来源。当数据在到达之后会发生变化时，改为使用一个类，因为一个类会根据当前状态计算派生值。

这项重构也与[拆分阶段](../拆分阶段/)很接近。一个产生了一个专门为下一个处理阶段设计的新数据结构的变换，就是两个阶段之间的边界。拆分阶段是更大的结构性手法；函数组合成变换常常就是它的第一阶段开始的方式。

不要把它与[内容扩充器](../内容扩充器/)这一消息传递模式相混淆。一个内容丰富器会把从外部来源获取的数据（根据 ID 查找一位客户的地址）添加到一条传输中的消息之上。这项重构中的变换只从记录已经持有的东西中推导出值。

## 做法

1. **创建一个接收这条记录、并返回它的一个副本的变换函数。** 使用深拷贝（对于普通数据，[`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) 很好用），使你添加的任何东西都不会泄漏回原始记录之中。编写一个测试，检查变换不会修改它的输入。
2. **挑选一项派生计算，把它的逻辑作为结果上的一个新字段移进变换之中。** 如果计算很长，先应用[提炼函数](../提炼函数/)，然后让变换调用被提炼出来的函数。
3. **修改客户端代码，让它读取新的字段**，而不是自己计算这个值。
4. **运行测试。**
5. **对每一项剩下的计算重复上述步骤。** 当一个旧的辅助函数的最后一个调用方切换到字段之后，就删除它。

以变换所做的事情来为它命名。Fowler 的惯例是，当输出是同一种记录、只是带有更多的信息时，使用 `enrichX`，而当输出是某种不同的东西时，使用 `transformX`。

在 TypeScript 中，给变换一个独特的返回类型。被丰富后的记录类型（`ListedProduct`）与原始的记录类型（`ProductRecord`）不同，所以编译器会告诉每一个函数，它拿到的是原始数据还是被丰富后的数据。这一个类型上的区分，就能防止大多数代码读取了一个从未被计算过的派生字段的缺陷。

## 示例

一家网上商店从它的库存服务中加载商品。有三个功能需要从这些记录中推导出的值。

```typescript
export interface ProductRecord {
  sku: string;
  name: string;
  listPriceCents: number;
  salePriceCents?: number;
  stockOnHand: number;
  reservedUnits: number;
}

// product-page.ts
export function renderPrice(p: ProductRecord): string {
  const price = p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
  return `$${(price / 100).toFixed(2)}`;
}

// search-results.ts
export function availabilityBadge(p: ProductRecord): string {
  const available = p.stockOnHand - p.reservedUnits;
  if (available <= 0) return "Sold out";
  return available < 5 ? "Only a few left" : "In stock";
}

// feed-export.ts
export function feedRow(p: ProductRecord): string {
  const price = p.salePriceCents ?? p.listPriceCents; // differs from the product page
  const inStock = p.stockOnHand > 0; // ignores reservations
  return [p.sku, p.name, (price / 100).toFixed(2), inStock ? "in stock" : "out of stock"].join("\t");
}
```

导出在两个方面与商品页面不一致：即使促销价格高于标价，它也信任这个促销价格，而且它忽略了已被预留的库存。客户在比价网站上看到的是“有货”，而在商店里看到的是“Sold out”（已售罄）。

**第 1 步：创建变换。** 它一开始是一次带有它自己类型的深拷贝。

```typescript
export type Availability = "in-stock" | "low-stock" | "sold-out";

export interface ListedProduct extends Readonly<ProductRecord> {
  readonly effectivePriceCents: number;
  readonly discountPercent: number;
  readonly availableUnits: number;
  readonly availability: Availability;
}

export function enrichProduct(record: ProductRecord): ProductRecord {
  return structuredClone(record);
}
```

**第 2 到第 5 步：把每一项推导移进来。** 先是价格，然后是可用状态，每当一个字段出现时，就把客户端切换过去。完成后的变换：

```typescript
const LOW_STOCK_THRESHOLD = 5;

export function enrichProduct(record: ProductRecord): ListedProduct {
  const result = structuredClone(record);
  const effectivePriceCents = effectivePrice(result);
  const availableUnits = Math.max(result.stockOnHand - result.reservedUnits, 0);

  return {
    ...result,
    effectivePriceCents,
    discountPercent: Math.round((1 - effectivePriceCents / result.listPriceCents) * 100),
    availableUnits,
    availability: availableUnits === 0 ? "sold-out" : availableUnits < LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock",
  };
}

function effectivePrice(p: ProductRecord): number {
  return p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
}
```

现在客户端接收一个 `ListedProduct`，并变成了只负责展示的代码：

```typescript
const formatMoney = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const BADGE: Record<Availability, string> = {
  "in-stock": "In stock",
  "low-stock": "Only a few left",
  "sold-out": "Sold out",
};

export const renderPrice = (p: ListedProduct): string =>
  p.discountPercent > 0 ? `${formatMoney(p.effectivePriceCents)} (${p.discountPercent}% off)` : formatMoney(p.effectivePriceCents);

export const availabilityBadge = (p: ListedProduct): string => BADGE[p.availability];

export const feedRow = (p: ListedProduct): string =>
  [p.sku, p.name, formatMoney(p.effectivePriceCents), p.availability === "sold-out" ? "out of stock" : "in stock"].join("\t");

// At the boundary: enrich once, then hand plain data to every consumer.
const listed = (await inventory.fetchProducts()).map(enrichProduct);
response.json(listed.filter((p) => p.availability !== "sold-out"));
```

（`inventory` 和 `response` 代表你的库存客户端和 HTTP 框架。）导出与商品页面现在从构造上就保持一致。被丰富后的商品可以直接序列化为 JSON 交给前端，而这正是在这里优先使用变换的理由：这些记录是用于展示的只读快照，没有人会通过它们修改库存水平。

针对变换的一个测试很短，而且不需要任何模拟对象：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("enrichProduct derives fields without mutating its input", () => {
  const record: ProductRecord = { sku: "MUG-01", name: "Mug", listPriceCents: 2_000, salePriceCents: 1_500, stockOnHand: 6, reservedUnits: 3 };
  const before = structuredClone(record);
  const listed = enrichProduct(record);

  assert.equal(listed.effectivePriceCents, 1_500);
  assert.equal(listed.discountPercent, 25);
  assert.equal(listed.availability, "low-stock");
  assert.deepEqual(record, before);
});
```

## 何时使用

- **当好几个模块从同一条输入记录中推导出同样的值时**，而你想要一个一致的定义。
- **当数据在到达之后是只读的时。** 导入的记录、API 响应、查询结果和事件都是典型的例子：它们被产生一次，被消费许多次。
- **当输出会流向想要普通数据的使用者时**：模板、序列化器、其他服务或者一个前端。
- **当代码库偏爱函数式风格时。** 一个变换是一个从一种记录类型到另一种记录类型的纯函数，易于测试、组合，也易于在一条管道中运行。
- **当为一次[拆分阶段](../拆分阶段/)做准备时。** 把输入丰富为一个中间结构，常常就是把计算与展示分开的前一半工作。

## 何时不使用

- **当源数据在丰富之后会被修改时。** 派生字段会变得过时，并悄无声息地出错。使用[函数组合成类](../函数组合成类/)，或者用[以查询取代派生变量](../以查询取代派生变量/)按需重新计算。
- **当派生值的计算代价高昂、而大多数使用者只需要其中一个时。** 一个变换会预先计算所有东西。如果一个字段需要一项只有一个页面才会用到的高昂计算，就改为惰性地计算那一个字段。
- **当推导需要外部数据时。** 查找汇率或客户等级会把一个纯粹的变换变成一个带有输入输出和失败模式的变换。把查找分开（一个[内容扩充器](../内容扩充器/)步骤，或者变换的一个参数），使变换保持纯粹。
- **当变换会成长为一个垃圾场时。** 为十二个使用者提供五十个派生字段，而其中大多数只使用两个，这是一个信号，表明你需要好几个更小的、针对特定目的的变换，或者一个不同的模型。
- **当你无法防止源数据被修改时。** 在记录经常被原地修改的代码中，一张派生值的快照是一个陷阱。先解决修改的问题，也许可以使用[封装记录](../封装记录/)。

## 相关模式

- [函数组合成类](../函数组合成类/)：针对同一种异味的替代方案；当数据在被创建之后会发生变化时，优先使用类。
- [拆分阶段](../拆分阶段/)：一个产生新的中间结构的变换，常常就是两个阶段之间的接缝。
- [提炼函数](../提炼函数/)：用于在变换调用它之前，先把一项很长的计算抽取出来。
- [以查询取代派生变量](../以查询取代派生变量/)：相反的权衡，按需计算一个值，而不是存储它；如果被存储的派生字段总是过时，就求助于它。
- [纯函数](../纯函数/)：一个良好构成的变换就是一个纯函数，而这正是让它易于测试和复用的原因。
- [内容扩充器](../内容扩充器/)：一种把来自外部来源的数据添加到一条消息之上的集成模式，与从记录本身推导出数据形成对比。
- [重复代码](../重复代码/)：这项重构最常消除的异味。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了函数组合成变换，并讨论了什么时候应该优先使用它而不是类。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Combine Functions into Transform”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler，“Combine Functions into Class”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler，“Collection Pipeline”，martinfowler.com，2015 年。对普通数据进行变换的管道，这项重构所契合的风格。<https://martinfowler.com/articles/collection-pipeline/>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。内容丰富器模式，作为对比。
- Redux 文档，“Deriving Data with Selectors”。从普通状态计算派生值的一种前端视角。<https://redux.js.org/usage/deriving-data-selectors>
- MDN Web Docs，“structuredClone()”。<https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
