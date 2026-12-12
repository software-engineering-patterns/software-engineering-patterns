---
title: 模拟对象
slug: 模拟对象
category: testing
kind: pattern
summary: 用一个对象替换一个协作者，这个对象事先被告知应当期望哪些调用，并在被测代码没有恰好进行那些调用时让测试失败。
aliases:
  - Mock
  - 基于期望的测试替身
  - Expectation-based test double
tags:
  - unit-testing
  - test-doubles
  - interaction-testing
  - tdd
related:
  - 测试替身
  - 测试间谍
  - 测试桩
  - 伪对象
  - 依赖注入
  - 告诉而非询问
  - 脆弱测试
  - 测试驱动开发
---
# 模拟对象

## 概要

模拟对象是一个验证行为的[测试替身](../测试替身/)。在测试演练代码之前，你告诉模拟对象它应当接收哪些调用以及带有什么参数；在测试期间，模拟对象在每一个调用到达时检查它；在最后，你请模拟对象验证没有遗漏任何被期望的调用。模拟对象测试的是一个对象的*间接输出*，即它发送给它的邻居的命令，而这常常是你正在测试的代码唯一可以观察到的结果。

## 别名

Mock、基于期望的测试替身（expectation-based test double）。在日常使用中，“mock”已经漂移成了任何测试替身的同义词，而许多库把它们所创建的每一个替身都称为 mock。本条目使用的是来自 Mackinnon、Freeman 和 Craig 以及 Meszaros 的狭义含义：一个带有预先编程的期望、并自行验证的替身。

## 意图

让一个测试规定并验证一个对象如何与它的协作者交谈，使你可以测试那些工作是协调其他对象、而自身几乎没有或完全没有可供检查的状态的对象。

## 问题

一个仓库系统有一个履约服务。当一个订单被放行时，这个服务检查各个仓库的库存水平，挑选一个可以发运整个订单的仓库，并向那个仓库的调度器发送一个“安排发货”的命令。如果没有任何仓库能发运它，服务绝不能安排任何东西，而必须改为通知客户缺货。

这些都不会在履约服务中留下状态。它返回 `void`。它的全部价值在于它向谁发送了哪些命令。一个只检查返回值的测试什么也没测试。你可以接上一个真实的调度器并检查一个发货数据库，但那样测试就会很慢，需要一个数据库，并且会因为与选择逻辑毫不相干的原因而失败。而最重要的那些情况是关于什么*不能*发生的：一个缺货的商品绝不能被安排，一次发货绝不能被安排两次，因为每一次被安排的发货都会让一位拣货员在仓库里走一趟。

你需要一个能代替调度器和通知器的替身，它能够说：“我期望的恰好是这个调用，而我得到的却是别的东西。”

## 背景与制约因素

- **有些对象完全是交互。** 遵循[告诉而非询问](../告诉而非询问/)的协调者、控制器和服务在邻居中产生效果，而不是产生值。
- **错误的调用代价高昂。** 重复的付款、两次发货以及发给错误的人的电子邮件，都是交互的失败，而不是计算的失败。
- **“绝不能被调用”是一项真实的需求。** 断言一个调用的缺席，需要一个能注意到调用的替身。
- **交互测试会与设计耦合。** 一个测试规定的调用越多，对那些调用的一次无害重构就越会破坏它。
- **尽早失败有助于诊断。** 一个在意料之外的调用处失败的模拟对象会显示出出错代码的堆栈跟踪；一个在最后的断言只会报告总数错了。
- **读者需要看到意图。** 一大堆期望配置可能会埋没测试的主旨。

## 解决方案

把协作者定义为被测系统（SUT）所依赖的一个接口，并在测试中传入一个实现了它的模拟对象。分三步使用模拟对象，这三步与一个[四阶段测试](../四阶段测试/)的各个阶段相对应：

1. 在设置期间**设定期望**：SUT 应当进行的调用、它们的参数，以及可选的顺序和次数。SUT 所需要的任何返回值也在这里配置。
2. **演练** SUT。每一个到来的调用都会立即根据期望进行检查。一个意料之外的调用会立即失败。
3. 在演练之后**验证**：模拟对象确认每一个被期望的调用都发生了。缺失的调用会在这里失败。

参与者有：

- **被测系统**：其外发调用正在被规定的对象。
- **协作者接口**：SUT 与之交谈的角色，例如 `ShipmentScheduler`。
- **模拟对象**：实现这个接口，持有期望，在调用到达时检查它们，并在最后进行验证。
- **测试**：设定期望，演练 SUT，并调用验证（或者让库自动完成）。

把一个模拟对象与它的亲戚区分开来的，是检查发生在哪里。一个[测试间谍](../测试间谍/)记录调用，并把检查留给测试在之后编写的断言。一个[测试桩](../测试桩/)只提供答案，什么也不检查。一个[伪对象](../伪对象/)是一个可以工作的实现，你检查的是它的状态。而模拟对象把预期的行为携带在它自身之内。

关于模拟对象的原始论文，Tim Mackinnon、Steve Freeman 和 Philip Craig 的“Endo-Testing”，把它们作为一种从内部进行测试的方法提出；后来，Freeman、Mackinnon、Nat Pryce 和 Joe Walnes 在“Mock Roles, not Objects”中论证说，它们真正的价值在于设计：先编写期望，会让你在那些邻居存在之前，就发现一个对象需要从它的邻居那里得到的角色。

## 结构

```mermaid
sequenceDiagram
    participant Test
    participant Mock as Mock scheduler
    participant SUT as Fulfillment service
    Test->>Mock: expect schedule(order-7, warehouse-east)
    Test->>SUT: release(order-7)
    SUT->>Mock: schedule(order-7, warehouse-east)
    Mock-->>Mock: check against expectation (fail now if unexpected)
    Test->>Mock: verify()
    Mock-->>Test: pass, or fail listing missing calls
```

测试与模拟对象交谈两次，一次在演练之前，一次在演练之后。在两者之间，模拟对象掌握着控制权：由它来决定每一个调用是否可以接受。这就是为什么模拟对象能给出好的失败位置，也是为什么它们会把测试与对象之间确切的对话耦合在一起。

## 示例

履约服务依赖于三个角色：一个库存水平查询、一个接受命令的调度器，以及一个通知器。

```typescript
// fulfillment.ts
export interface OrderLine { sku: string; quantity: number }
export interface Order { id: string; customerId: string; lines: readonly OrderLine[] }
export interface ShipmentRequest { orderId: string; warehouseId: string; lines: readonly OrderLine[] }

export interface StockLevels {
  onHand(warehouseId: string, sku: string): Promise<number>;
}
export interface ShipmentScheduler {
  schedule(request: ShipmentRequest): Promise<void>;
}
export interface BackorderNotifier {
  notifyBackorder(customerId: string, orderId: string): Promise<void>;
}

export class FulfillmentService {
  constructor(
    private readonly warehousesByPreference: readonly string[],
    private readonly stock: StockLevels,
    private readonly scheduler: ShipmentScheduler,
    private readonly notifier: BackorderNotifier,
  ) {}

  async release(order: Order): Promise<void> {
    for (const warehouseId of this.warehousesByPreference) {
      if (await this.canShipAll(warehouseId, order)) {
        await this.scheduler.schedule({ orderId: order.id, warehouseId, lines: order.lines });
        return;
      }
    }
    await this.notifier.notifyBackorder(order.customerId, order.id);
  }

  private async canShipAll(warehouseId: string, order: Order): Promise<boolean> {
    for (const line of order.lines) {
      if ((await this.stock.onHand(warehouseId, line.sku)) < line.quantity) return false;
    }
    return true;
  }
}
```

下面是一个小的、手写的模拟对象。它在意料之外的调用上快速失败，按顺序检查参数，并在 `verify` 时报告缺失的调用。像这样的一个严格的模拟对象常常被称为“严格”或“有序”的模拟对象。

```typescript
// expectation-mock.ts
import assert from "node:assert/strict";

export class ExpectationMock<Args extends unknown[]> {
  private readonly expected: Args[] = [];
  private received = 0;

  constructor(private readonly name: string) {}

  expect(...args: Args): this {
    this.expected.push(args);
    return this;
  }

  // Called by the double's methods; throws immediately on a surprise.
  call(...args: Args): void {
    const next = this.expected[this.received];
    if (!next) assert.fail(`Unexpected call: ${this.name}(${JSON.stringify(args)})`);
    assert.deepEqual(args, next, `Wrong arguments in call #${this.received + 1} to ${this.name}`);
    this.received++;
  }

  verify(): void {
    const missing = this.expected.slice(this.received);
    assert.equal(missing.length, 0, `${this.name} never received: ${JSON.stringify(missing)}`);
  }
}
```

测试为那两个其调用就是结果的角色使用模拟对象，而为库存水平使用一个普通的测试桩，库存水平的答案是输入：

```typescript
// fulfillment.test.ts
import { test } from "node:test";
import {
  FulfillmentService, type BackorderNotifier, type Order, type ShipmentRequest,
  type ShipmentScheduler, type StockLevels,
} from "./fulfillment.js";
import { ExpectationMock } from "./expectation-mock.js";

const stockStub = (levels: Record<string, Record<string, number>>): StockLevels => ({
  onHand: async (warehouseId, sku) => levels[warehouseId]?.[sku] ?? 0,
});

function setup(levels: Record<string, Record<string, number>>) {
  const schedule = new ExpectationMock<[ShipmentRequest]>("schedule");
  const notify = new ExpectationMock<[string, string]>("notifyBackorder");
  const scheduler: ShipmentScheduler = { schedule: async (r) => schedule.call(r) };
  const notifier: BackorderNotifier = { notifyBackorder: async (c, o) => notify.call(c, o) };
  const service = new FulfillmentService(["east", "west"], stockStub(levels), scheduler, notifier);
  return { service, schedule, notify };
}

const order: Order = {
  id: "ord-7",
  customerId: "cus-3",
  lines: [{ sku: "KETTLE-01", quantity: 2 }, { sku: "TEAPOT-02", quantity: 1 }],
};

test("schedules from the first warehouse that can ship the whole order", async () => {
  const { service, schedule, notify } = setup({
    east: { "KETTLE-01": 5, "TEAPOT-02": 0 },
    west: { "KETTLE-01": 2, "TEAPOT-02": 4 },
  });
  schedule.expect({ orderId: "ord-7", warehouseId: "west", lines: order.lines });

  await service.release(order);

  schedule.verify();
  notify.verify(); // no expectations, so any call would already have failed
});

test("a backordered order is never scheduled and the customer is told", async () => {
  const { service, schedule, notify } = setup({ east: { "KETTLE-01": 1 }, west: {} });
  notify.expect("cus-3", "ord-7");

  await service.release(order);

  notify.verify();
  schedule.verify();
});
```

第二个测试展示了模拟对象最擅长的东西。需求“永远不要安排一个缺货订单”是由一个没有任何期望的调度器模拟对象来强制执行的：如果 `release` 曾经调用了 `schedule`，模拟对象就会在 `release` 之内抛出异常，并带有一个指向这次调用的堆栈跟踪。

作为对比，下面是用一个测试间谍编写的第一个测试，使用的是 Node 测试运行器中的 `mock.fn` 辅助函数。尽管它叫这个名字，它记录调用，并把检查留给你在之后进行：

```typescript
import { mock, test } from "node:test";
import assert from "node:assert/strict";

test("spy version: schedules from the west warehouse", async () => {
  const schedule = mock.fn(async (_request: ShipmentRequest) => {});
  const notifyBackorder = mock.fn(async (_customerId: string, _orderId: string) => {});
  const service = new FulfillmentService(
    ["east", "west"],
    stockStub({ east: { "KETTLE-01": 5 }, west: { "KETTLE-01": 2, "TEAPOT-02": 4 } }),
    { schedule },
    { notifyBackorder },
  );

  await service.release(order);

  assert.deepEqual(schedule.mock.calls.map((c) => c.arguments), [
    [{ orderId: "ord-7", warehouseId: "west", lines: order.lines }],
  ]);
  assert.equal(notifyBackorder.mock.callCount(), 0);
});
```

两者都是合理的。测试间谍版本按照熟悉的准备-执行-断言顺序来阅读；模拟对象版本则预先陈述期望的对话，并在一次错误调用的确切位置失败。

## 何时使用

- 被测试的行为是发送给一个协作者的一个命令：对一张卡扣款、安排一次发货、发布一个事件、发送一封电子邮件。
- 一项需求说某件事*不能*发生，而一次偏离的调用会代价高昂。
- 你正在用[测试驱动开发](../测试驱动开发/)由外向内地进行设计，并且想要发现一个对象从尚不存在的邻居那里需要的接口。
- 协作者的效果无法用任何其他方式以低廉的代价观察到，而一个伪对象的工作量会得不偿失。
- 确切的调用顺序或次数是契约的一部分，就像一笔付款必须在被捕获之前先被授权一样。

## 何时不使用

- 对于查询。如果一个协作者只返回数据，就使用一个[测试桩](../测试桩/)并对 SUT 的结果进行断言；期望一个查询被调用，会把测试与一个实现细节耦合在一起。
- 当一个[伪对象](../伪对象/)能给出一个更清晰的基于状态的测试时，例如一个你可以在执行之后进行查询的内存仓储。
- 对于你并不拥有的类型，例如一个 HTTP 客户端或一个数据库驱动程序。模拟它们的方法，是把你对它们行为方式的猜测编码进去；把它们包裹在你自己的接口中并模拟那个接口，或者真实地测试它们。
- 对于值对象和纯函数。使用真实的东西。
- 当一个测试需要在许多模拟对象之间设定许多期望时。那是 SUT 中的一种设计坏味道（太多的协作者），或者是一个规定了实现的测试，它会变成一个[脆弱测试](../脆弱测试/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试那些自身没有可观察状态的对象 | 把测试与对象之间的对话耦合在一起，所以重构会破坏它们 |
| 意料之外的调用会立即在出错的那一行失败 | 在执行之前设置期望可能会让测试更难阅读 |
| 直接表达了“绝不能被调用” | 很容易过度规定并不重要的参数、顺序和次数 |
| 在由外向内的设计中推动发现狭窄的角色接口 | 模拟对象可能会编码关于协作者的错误假设，于是测试通过而集成失败 |
| 不需要基础设施，所以测试快速而确定 | 大量的模拟常常是一个设计有太多协作者的迹象 |

核心矛盾在于精确与弹性之间。一个规定了每一个参数和每一个调用顺序的模拟对象会捕获行为上的每一个变化，包括那些你本来就打算做出的变化。Fowler 的“Mocks Aren't Stubs”把这表述为经典的（基于状态的）测试与模拟主义的（基于交互的）测试之间的区别。一个适合大多数团队的务实立场是：只在你自己代码的边界处，模拟那些作为测试要点的外发命令，而对其他一切使用测试桩、伪对象和真实对象。

## 实现要点

- **模拟角色，而不是对象。** 模拟描述 SUT 所需要的一个角色的接口（`ShipmentScheduler`），而不是带有许多不相关方法的具体类。
- **只模拟你拥有的类型。** 在第三方 API 周围放置一个适配器并模拟这个适配器；针对真实的 API 测试适配器本身。
- **尽可能少地进行规定。** 只匹配重要的参数（许多库提供诸如“任意字符串”或“包含某些内容的对象”之类的匹配器）。除非顺序就是需求，否则不要断言顺序。
- **不要验证被提供了桩的查询。** 如果一个方法返回数据，就配置它的答案并到此为止；断言它被调用了与断言结果是重复的。
- **记得进行验证。** 手写的模拟对象需要一次明确的 `verify()` 调用；许多库会在每一个测试结束时自动进行验证，或者提供一个钩子来完成它。一次被遗忘的验证会悄无声息地忽略缺失的调用。
- **有意识地使用宽松模式和严格模式。** 一个严格的模拟对象在任何意料之外的调用上都会失败；一个宽松的模拟对象则会忽略它们。当偏离的调用很危险时，严格是正确的；宽松对重构更友好。
- **用契约测试来支撑模拟对象。** 因为一个模拟对象编码了一个关于它的协作者的假设，所以要单独检查那个假设，使用集成测试或[消费者驱动契约](../消费者驱动契约/)。

## 已知应用

- 模拟对象方法是在 XP2000 会议上 Tim Mackinnon、Steve Freeman 和 Philip Craig 的论文“Endo-Testing: Unit Testing with Mock Objects”中被引入的。
- 由那个团体的成员创建的 jMock，以及 EasyMock，是围绕期望和验证构建的早期 Java 模拟库。
- Mockito 让一种“事后验证”的风格在 Java 中流行起来；Moq 和 NSubstitute 在 .NET 中做了同样的事情。
- Python 的 `unittest.mock`、Jest 和 Vitest 的 `fn`，以及 Sinon.JS 的 `mock` 和 `spy`，在它们各自的生态系统中提供了模拟对象和测试间谍。
- Steve Freeman 和 Nat Pryce 的 *Growing Object-Oriented Software, Guided by Tests* 是一本书篇幅的、关于由模拟驱动的、由外向内的设计的实例。

## 相关模式

- [测试替身](../测试替身/)：总类别；模拟对象是验证它自己的调用的那一种。
- [测试间谍](../测试间谍/)：记录调用以供之后断言；检查输出时最常见的模拟对象替代方案。
- [测试桩](../测试桩/)：提供输入而不是检查输出；常常在同一个测试中与一个模拟对象一起使用。
- [伪对象](../伪对象/)：一个可以工作的轻量级实现，在可以进行基于状态的检查时优先使用。
- [依赖注入](../依赖注入/)：模拟对象到达 SUT 的方式。
- [告诉而非询问](../告诉而非询问/)：产生其行为最好用模拟对象来测试的对象的那种设计风格。
- [脆弱测试](../脆弱测试/)：过度规定的模拟对象所导致的反模式。
- [测试驱动开发](../测试驱动开发/)：模拟对象被发明、模拟主义风格得以发展的那个实践。

## 参考文献与延伸阅读

- Tim Mackinnon、Steve Freeman 和 Philip Craig，“Endo-Testing: Unit Testing with Mock Objects”，XP2000 会议，2000 年。
- Steve Freeman、Tim Mackinnon、Nat Pryce 和 Joe Walnes，“Mock Roles, not Objects”，OOPSLA 2004 companion。<https://www.jmock.org/oopsla2004.pdf>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。参见“Mock Object”。<http://xunitpatterns.com/Mock%20Object.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com。<https://martinfowler.com/articles/mocksArentStubs.html>
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。讨论了模拟对象何时有帮助、何时会让测试变得脆弱。<https://www.manning.com/books/unit-testing>
- Node.js 文档，“Test runner: Mocking”。<https://nodejs.org/api/test.html>
- Wikipedia，“Mock object”。<https://en.wikipedia.org/wiki/Mock_object>
