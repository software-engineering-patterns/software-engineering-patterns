---
title: 脆弱测试
slug: 脆弱测试
category: anti-patterns
kind: anti-pattern
summary: 一个在代码以不影响它所要检查的行为的方式发生变化时就会出问题的测试，因为它与结构、数据或上下文耦合，而不是与结果耦合。
aliases:
  - 脆弱的测试
  - 易碎测试
  - 过度指定的测试
  - Brittle Test
  - Overspecified Test
tags:
  - testing
  - test-design
  - coupling
  - refactoring
related:
  - 不稳定测试
  - 冰淇淋蛋筒
  - 模拟对象
  - 伪对象
  - 页面对象
  - 测试数据生成器
  - 自定义断言
  - 共享夹具
---
# 脆弱测试

## 概要

脆弱的测试会在你以一种本不应该对它有影响的方式修改被测系统时失败。你重命名了一个私有方法，把两次数据库调用合并为一次，给一条记录添加了一个字段，或者改写了一条日志消息，然后十几个测试变红了，即使每一个用户可见的行为都没有变化。这些测试检查的是代码如何完成它的工作，而不是这项工作是什么，所以它们惩罚重构，而不是保护重构。

## 别名

易碎测试（Brittle Test）、过度指定的测试（Overspecified Test）。Gerard Meszaros 在 *xUnit Test Patterns*（2007 年）中把 Fragile Test 归类为一种测试异味。Vladimir Khorikov 在 *Unit Testing Principles, Practices, and Patterns*（2020 年）中把相反的品质表述为“对重构的抵抗力”，这是他所说的一个好的单元测试的四大支柱之一，并把脆弱的测试所产生的失败称为“假阳性”。

脆弱与[不稳定测试](../不稳定测试/)并不相同。一个不稳定的测试在同样的代码上会给出不同的结果。一个脆弱的测试每次都给出同样的错误结果，但只在一次本应无害的修改之后。两者都会侵蚀信任，而它们需要不同的解药。

## 症状

- **重构会破坏测试。** 一次没有改变任何行为的纯粹的重新组织，让你花一个小时去编辑测试文件。
- **许多测试因为一个原因而失败。** 修改一个构造函数的签名、一个数据库列、一个 CSS（层叠样式表）选择器或一个共享的夹具，会让 30 个测试同时失败。
- **测试的差异反映了生产代码的差异。** 每一个修改了 `OrderService` 的拉取请求也会逐行修改 `OrderService.test.ts`，即使没有任何行为发生变化。
- **到处都是模拟验证。** 测试断言协作者 A 恰好以这些参数被调用了一次，然后 B 被调用了，然后是 C，包括那些与任何其他人都无关的内部协作者。
- **对整个对象的字符串和快照比较。** 一个测试比较一个大的 JSON 字符串或一个大的快照，而任何新的字段、重新排序的键或者格式上的修改都会让它失败。
- **测试私有方法。** 测试通过类型断言、反射或“为测试而可见”的导出深入到内部。
- **“更新一下快照就行了。”** 对一个红色的快照测试的通常反应，是在不阅读差异的情况下重新生成它。

## 成因

Meszaros 把根本原因分为四种“敏感性”，再加上几种特定的编码习惯：

- **接口敏感性。** 测试直接调用了接口的许多部分，所以任何签名的修改都会破坏它们。通过录制的点击或原始的选择器来驱动一个用户界面的测试是经典的例子，而它们正是[冰淇淋蛋筒](../冰淇淋蛋筒/)的维护成本如此之高的原因。
- **行为敏感性。** 对一个行为的修改破坏了关于别的东西的测试，因为那些测试使用了被修改的行为来设置它们的夹具，或者间接地到达它们的目标。
- **数据敏感性。** 测试依赖于一个[共享夹具](../共享夹具/)或一个预置数据的数据库中的行。有人为他们的新测试添加了一个产品，于是你关于“产品数量”的断言就出问题了。
- **上下文敏感性。** 测试依赖于代码之外的某种东西：日期、区域设置、机器的时区、一个功能开关。
- **过度指定的软件。** 大量使用[模拟对象](../模拟对象/)来验证每一次出站调用，包括对内部辅助函数的调用。Fowler 的“Mocks Aren't Stubs”讨论了“模拟派”风格的这种代价：测试变得与实现耦合在一起。
- **敏感的相等性。** 通过对象的字符串形式来比较它们，所以格式上的修改会破坏相等性。
- **脆弱的夹具。** 一个标准的夹具被修改以适应一个新的测试，而使用它的其他测试就出问题了。

在其中大多数原因的背后是同一件事：测试知道得太多了。它依赖于那些代码本可以自由修改的实现细节，这从测试一侧违反了[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)。

## 后果

- **重构停止了。** 当每一次清理都要花一个下午来修复测试时，人们就不再清理了。那些本应让修改变得安全的测试让它变得昂贵了。
- **噪声训练人们盲目地编辑测试。** 如果大多数失败都是虚惊一场，习惯就会变成“让测试通过”。最终，一次真正的退化会通过修改期望值而被“修复”。
- **测试被删除了。** 处于截止日期压力之下的团队会删除或跳过那些最常出问题的测试，而它们常常是那些覆盖最复杂代码的测试。
- **高昂的维护成本。** Meszaros 指出，脆弱的测试对于那些增量式交付的项目尤其有害，因为代码在不断变化，而测试必须随之变化。
- **无论如何信心都很低。** 尽管付出了所有这些努力，一个验证调用序列的测试套件可能在实际结果错误的情况下仍然通过，因为没有人检查结果。

## 示例

一个订单服务为各个商品行定价，保存订单，并发布一个事件。它的测试模拟了每一个协作者，并验证每一次调用。

```typescript
// order-service.ts
export interface OrderLine { sku: string; quantity: number }
export interface PlaceOrder { orderId: string; customerId: string; lines: OrderLine[] }
export interface SavedOrder { id: string; customerId: string; totalCents: number; status: "placed" }

export interface PricingClient { priceOf(sku: string): Promise<number> }
export interface OrderRepository { save(order: SavedOrder): Promise<void> }
export interface EventBus { publish(topic: string, payload: string): Promise<void> }

export class OrderService {
  constructor(
    private readonly pricing: PricingClient,
    private readonly orders: OrderRepository,
    private readonly bus: EventBus,
  ) {}

  async place(cmd: PlaceOrder): Promise<SavedOrder> {
    let totalCents = 0;
    for (const line of cmd.lines) {
      totalCents += (await this.pricing.priceOf(line.sku)) * line.quantity;
    }
    const order: SavedOrder = { id: cmd.orderId, customerId: cmd.customerId, totalCents, status: "placed" };
    await this.orders.save(order);
    await this.bus.publish("orders", JSON.stringify({ type: "OrderPlaced", orderId: order.id, totalCents }));
    return order;
  }
}
```

```typescript
// order-service.test.ts
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { OrderService } from "./order-service.js";

test("place order", async () => {
  const priceOf = mock.fn(async (sku: string) => (sku === "MUG-01" ? 1_500 : 4_000));
  const save = mock.fn(async () => {});
  const publish = mock.fn(async () => {});
  const service = new OrderService({ priceOf }, { save }, { publish });

  await service.place({ orderId: "o-1", customerId: "c-9", lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] });

  assert.equal(priceOf.mock.callCount(), 2);
  assert.deepEqual(priceOf.mock.calls.map((c) => c.arguments), [["MUG-01"], ["KETTLE-04"]]);
  assert.deepEqual(save.mock.calls[0].arguments, [{ id: "o-1", customerId: "c-9", totalCents: 7_000, status: "placed" }]);
  assert.deepEqual(publish.mock.calls[0].arguments, ["orders", '{"type":"OrderPlaced","orderId":"o-1","totalCents":7000}']);
});
```

现在，三个合理的修改到来了，其中没有一个改变顾客所看到的东西：

1. 定价团队添加了 `priceAll(skus)` 来减少网络往返。切换到它会破坏调用次数和调用顺序的断言。
2. 订单记录增加了一个 `currency` 字段。对 `save` 参数的精确比较会被破坏。
3. 事件载荷为一个新的订阅者添加了 `customerId`，或者有人对键重新进行了排序。字符串比较会被破坏。

每一次失败都是一个假阳性。与此同时，那一件重要的事情（一个包含 2 个马克杯和 1 个水壶的订单花费 70.00 美元，并被记录为已下单）只是被间接地检查，埋在一个结构比较之中。

## 重构后的方案

通过公共接口测试可观察的行为，并且只验证结果以及那些属于契约一部分的交互。具体来说：

- 为你所拥有的协作者使用一个[伪对象](../伪对象/)（一个能工作的内存实现），并对它们最终所处的状态进行断言，而不是验证调用。
- 把交互检查留给那些离开你的系统、并且有其他人依赖的消息，例如被发布的事件。即使在那时，也要检查其含义（类型、关键字段），而不是精确的字节。
- 用一个[测试数据生成器](../测试数据生成器/)来构建输入，使一个新的必填字段只需要修改一个构建器，而不是五十个测试。
- 把有意义的比较包装在一个[自定义断言](../自定义断言/)之中，使“等价”的定义只存在于一个地方。

```typescript
// order-service.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderService, type EventBus, type OrderRepository, type PlaceOrder, type PricingClient, type SavedOrder } from "./order-service.js";

class InMemoryOrders implements OrderRepository {
  readonly byId = new Map<string, SavedOrder>();
  async save(order: SavedOrder): Promise<void> { this.byId.set(order.id, order); }
}

class PriceList implements PricingClient {
  constructor(private readonly cents: Record<string, number>) {}
  async priceOf(sku: string): Promise<number> {
    const price = this.cents[sku];
    if (price === undefined) throw new Error(`Unknown SKU ${sku}`);
    return price;
  }
}

class RecordingBus implements EventBus {
  readonly events: Array<{ topic: string; body: Record<string, unknown> }> = [];
  async publish(topic: string, payload: string): Promise<void> {
    this.events.push({ topic, body: JSON.parse(payload) as Record<string, unknown> });
  }
}

const anOrder = (overrides: Partial<PlaceOrder> = {}): PlaceOrder => ({
  orderId: "o-1",
  customerId: "c-9",
  lines: [{ sku: "MUG-01", quantity: 1 }],
  ...overrides,
});

function assertPublished(bus: RecordingBus, type: string, fields: Record<string, unknown>): void {
  const match = bus.events.find((e) => e.body.type === type);
  assert.ok(match, `expected a ${type} event`);
  for (const [k, v] of Object.entries(fields)) assert.equal(match.body[k], v, `${type}.${k}`);
}

function setup() {
  const orders = new InMemoryOrders();
  const bus = new RecordingBus();
  const service = new OrderService(new PriceList({ "MUG-01": 1_500, "KETTLE-04": 4_000 }), orders, bus);
  return { orders, bus, service };
}

test("an order is priced and recorded as placed", async () => {
  const { orders, service } = setup();
  await service.place(anOrder({ lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] }));

  const saved = orders.byId.get("o-1");
  assert.equal(saved?.totalCents, 7_000);
  assert.equal(saved?.status, "placed");
});

test("placing an order announces it to other services", async () => {
  const { bus, service } = setup();
  await service.place(anOrder({ orderId: "o-2" }));
  assertPublished(bus, "OrderPlaced", { orderId: "o-2", totalCents: 1_500 });
});
```

重放那三个修改。切换到 `priceAll` 意味着给 `PriceList` 添加一个方法；没有任何断言需要修改。一个新的 `currency` 字段会被那些不关心它的测试所忽略，而如果它在命令中变成了必填项，只有 `anOrder` 需要修改。给事件添加 `customerId` 或者对它的键重新排序不会改变任何东西。然而一个真正的缺陷，例如乘以了错误的数量或者忘记了发布，仍然会让一个测试带着一条清晰的消息失败。

同样的思路也适用于其他层次。对于用户界面测试，一个[页面对象](../页面对象/)把选择器放在一个地方，并让测试用用户的术语说话（“添加到购物车”），而基于角色或标签的定位器比 CSS 路径更能经受住标记的修改。对于快照测试，让快照保持小巧而有针对性，并像审查代码一样审查每一次快照的差异。对于数据敏感性，给每一个测试它自己的数据，而不是依赖于共享的预置数据行。

## 何时使用

有些对细节的耦合正是测试的目的所在，而那时“脆弱”就是一个特性：

- **已发布的契约和线路格式。** 如果其他团队要解析你的 JSON，那么一个固定了确切模式或字段名的测试，应当在你修改它们时出问题。那正是契约测试的目的。
- **交互本身就是行为的协议。** 当你所关心的结果是“恰好发送了一次扣款请求”或者“重试发生在锁被释放之后”时，用一个模拟对象验证交互就是正确的检查。
- **重写期间的黄金母版测试。** [批准测试](../批准测试/)和[特征测试](../特征测试/)有意地详细固定当前的输出，使任何差异都会被注意到。在迁移期间接受这种脆弱性，然后用有针对性的测试取代它们。
- **安全和合规方面的输出。** 审计日志或监管报告的确切格式可能是法律所要求的，所以字节级别的检查是合适的。

## 何时不使用

- **当测试验证对内部协作者的调用时。** 你所拥有并且可以自由重构的类，应当按结果而不是按调用序列来检查。
- **当一次没有行为变化的重构破坏了测试时。** 这就是这种异味的定义；把修复测试作为重构的一部分。
- **当测试把整个对象作为字符串或大型快照进行比较时。** 比较那些重要的字段，必要时使用一个自定义断言。
- **当许多测试依赖于一个共享的夹具或预置数据集时。** 给每一个测试它所需要的数据。
- **当测试导入私有函数或使用类型断言来触及内部时。** 通过公共接口进行测试，或者把逻辑提取到它自己的公共单元之中。

## 相关模式

- [不稳定测试](../不稳定测试/)：在没有变化的代码上的非确定性失败，而脆弱的测试在无害的修改之后确定性地失败。
- [冰淇淋蛋筒](../冰淇淋蛋筒/)：一个由用户界面测试主导的测试套件具有很高的接口敏感性，从结构上就是脆弱的。
- [模拟对象](../模拟对象/)：对于出站契约很强大，而当它被用于一切时，就成了过度指定的测试的主要来源。
- [伪对象](../伪对象/)：一个轻量级的、能工作的实现，它让测试对状态而不是对调用进行断言。
- [页面对象](../页面对象/)：隔离用户界面的结构，使测试能够经受住标记的修改。
- [测试数据生成器](../测试数据生成器/)：在一个地方吸收构造函数和模式的修改。
- [自定义断言](../自定义断言/)：只定义一次“等价”，使测试不会过度比较。
- [共享夹具](../共享夹具/)：数据敏感性和脆弱夹具的来源。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。Fragile Test 异味及其敏感性。<http://xunitpatterns.com/Fragile%20Test.html>
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。对重构的抵抗力，以及何时使用模拟对象。<https://www.manning.com/books/unit-testing>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。关于模拟角色而不是对象，以及倾听测试之痛的指导。
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年。关于单元测试的那一章讨论了易碎的测试以及通过公共 API 进行测试。<https://abseil.io/resources/swe-book>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。重构依赖于那些检查行为而不是结构的测试。<https://refactoring.com/>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler，“Test Double”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
