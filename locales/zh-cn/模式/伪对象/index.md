---
title: 伪对象
slug: 伪对象
category: testing
kind: pattern
summary: 在测试中用同一个接口的一个小的、可以工作的实现替换一个沉重的依赖项，例如一个内存仓储，它的行为保持一致，却没有真实事物的代价或副作用。
aliases:
  - Fake
  - 内存伪对象
  - In-memory fake
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - 测试替身
  - 测试桩
  - 模拟对象
  - 测试间谍
  - 哑对象
  - 仓储
  - 封闭测试
  - 服务虚拟化
---
# 伪对象

## 概要

伪对象是一个依赖项接口的真实的、可以工作的实现，它走了一条生产版本无法走的捷径：它把数据保存在一个映射中而不是一个数据库中，把“电子邮件”发送到一个数组中，或者从一个变量而不是系统时钟中读取时间。被测代码与它交谈的方式与它和真实事物交谈的方式完全相同，而伪对象一致地作答，所以在一次调用中写入的值会在下一次调用中返回。你得到的是快速的、确定的测试，它们仍然演练了逼真的行为序列。

## 别名

Fake、内存伪对象（in-memory fake）。Gerard Meszaros 把它列为五种[测试替身](https://en.wikipedia.org/wiki/Test_double)之一，与[哑对象](../哑对象/)、[测试桩](../测试桩/)、[测试间谍](../测试间谍/)和[模拟对象](../模拟对象/)并列。具体的伪对象常常以它们所替换的东西来命名：伪数据库、内存数据库、伪 Web 服务、伪时钟。

## 意图

让测试针对一个行为与真实依赖项相同的依赖项来演练被测系统（SUT），而没有真实实现的缓慢、代价、不确定性或副作用。

## 问题

考虑一个订单服务。下一个订单会预留库存，保存订单，并在之后让一位客户可以取消它，这会释放预留。每一个步骤都要经过一个由 PostgreSQL 支持的 `OrderRepository` 和一个调用仓库 API 的 `InventoryGateway`。

你可以针对真实的数据库测试这一点，但那样每一个测试都需要一个正在运行的服务器、模式迁移和清理，而测试套件要花好几分钟。你可以用一个返回预设值的测试桩替换仓储，但取消测试会有一个问题：它需要找到“下订单”步骤刚刚保存的那个订单，并且带有那一步所设置的状态。一个用 `findById.mockResolvedValue(someOrder)` 配置的测试桩，无论 SUT 写入了什么，都会返回你告诉它的东西。这时测试编码的是测试作者对 SUT 写入内容的猜测，而不是 SUT 实际写入的内容，于是一个服务忘记保存状态变更的缺陷会顺利过关。

随着场景的增长，模拟框架会让情况变得更糟。一个“下单，然后部分发货，然后取消剩余部分”的测试，最终会有一打 `when(...).thenReturn(...)` 行，一步一步地映照着实现。把服务重构为只调用一次 `save` 而不是两次，即使行为完全相同，测试也会失败。那就是[脆弱测试](../脆弱测试/)的坏味道，它来自于让一个照本宣科的替身去扮演一个有状态的角色。

## 背景与制约因素

- **真实的依赖项缓慢或不可用。** 数据库、消息代理、支付网关和第三方 API 会让每个测试增加好几秒，需要凭据，或者每次调用都要花钱。
- **真实的依赖项是不确定的。** 时钟会走动，ID 是随机的，网络会丢包。
- **SUT 与依赖项进行着一场对话。** 它写入、读回、更新和查询。它之前传入的值必须在之后返回。
- **照本宣科的替身把测试与调用序列耦合在一起。** 每一个被提供了桩的返回值都是一个关于 SUT 是如何实现的陈述。
- **伪对象是代码，而代码可能会出错。** 如果伪对象的行为与真实事物不同，测试会通过，而生产环境会失败。
- **总得有人维护它。** 一个伪对象会随着它所实现的接口而增长。

## 解决方案

编写依赖项接口的一个轻量级实现，它为你的代码所使用的操作提供同样的可观察行为，同时舍弃测试不需要的品质：持久性、可扩展性、安全性、网络传输。通过真实实现所使用的同一个接缝把它安装到 SUT 中，通常是构造函数[依赖注入](../依赖注入/)。

与一个测试桩或模拟对象不同，一个伪对象不会在每个测试中被配置期望的调用或返回值。测试让它进入一个起始状态（常常通过一个仅供测试使用的“后门”方法，例如 `seed`），运行 SUT，然后检查 SUT 的结果或伪对象最终的状态。

参与者有：

- **被测系统**：正在被测试的代码，例如 `OrderService`。
- **被依赖组件（DOC）**：SUT 所需要的接口，例如 `OrderRepository`。
- **真实实现**：生产类，例如 `PostgresOrderRepository`。
- **伪对象**：同一个接口的轻量级实现，例如 `InMemoryOrderRepository`。
- **契约测试**：一套针对真实实现和伪对象两者运行的共享测试套件，它让伪对象保持诚实。

## 结构

```mermaid
classDiagram
    class OrderService {
        +placeOrder(cmd)
        +cancelOrder(id)
    }
    class OrderRepository {
        <<interface>>
        +save(order)
        +findById(id)
    }
    class PostgresOrderRepository {
        +save(order)
        +findById(id)
    }
    class InMemoryOrderRepository {
        -orders: Map
        +save(order)
        +findById(id)
        +seed(orders)
    }
    OrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
```

`OrderService` 只依赖于 `OrderRepository` 接口。生产环境的装配传入 `PostgresOrderRepository`；测试传入 `InMemoryOrderRepository`。伪对象的 `seed` 方法不是接口的一部分，所以生产代码无法调用它；它的存在只是为了让测试可以快速地准备状态。一套共享的契约测试套件演练两个实现，使它们的可观察行为保持一致。

## 示例

领域类型以及服务所依赖的接口：

```typescript
export type OrderStatus = "placed" | "canceled";

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: ReadonlyArray<{ sku: string; quantity: number }>;
  readonly status: OrderStatus;
  readonly placedAt: Date;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | undefined>;
  findOpenByCustomer(customerId: string): Promise<Order[]>;
}

export interface Clock {
  now(): Date;
}
```

伪仓储。它在对象进入和离开时都进行复制，使测试无法通过共享的引用意外地通过，而这正是伪对象比一个数据库更宽容的一种经典方式。

```typescript
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, structuredClone(order));
  }

  async findById(id: string): Promise<Order | undefined> {
    const found = this.orders.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async findOpenByCustomer(customerId: string): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === customerId && o.status === "placed")
      .sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime())
      .map((o) => structuredClone(o));
  }

  // Test-only back door: arrange state without going through the SUT.
  seed(...orders: Order[]): void {
    for (const order of orders) this.orders.set(order.id, structuredClone(order));
  }
}

export class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
```

被测服务强制执行一条业务规则：一个订单只能在下单之后的 30 分钟之内被取消。

```typescript
export class CancellationWindowClosedError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} can no longer be canceled`);
    this.name = "CancellationWindowClosedError";
  }
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async placeOrder(customerId: string, lines: Order["lines"]): Promise<Order> {
    const order: Order = { id: this.newId(), customerId, lines, status: "placed", placedAt: this.clock.now() };
    await this.orders.save(order);
    return order;
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    if (this.clock.now().getTime() - order.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new CancellationWindowClosedError(orderId);
    }
    await this.orders.save({ ...order, status: "canceled" });
  }
}
```

测试使用 Node 内置的测试运行器。注意这里没有任何东西为 `findById` 编写脚本：服务写入一个订单，而伪对象准确地返回被写入的内容。

```typescript
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let repo: InMemoryOrderRepository;
let clock: FakeClock;
let service: OrderService;

beforeEach(() => {
  repo = new InMemoryOrderRepository();
  clock = new FakeClock(new Date("2026-03-02T10:00:00Z"));
  service = new OrderService(repo, clock);
});

test("a customer can cancel an order within the window", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 2 }]);
  clock.advance(10 * 60 * 1000);

  await service.cancelOrder(order.id);

  assert.equal((await repo.findById(order.id))?.status, "canceled");
  assert.deepEqual(await repo.findOpenByCustomer("cus_42"), []);
});

test("cancellation is refused after 30 minutes", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 1 }]);
  clock.advance(31 * 60 * 1000);

  await assert.rejects(service.cancelOrder(order.id), CancellationWindowClosedError);
  assert.equal((await repo.findById(order.id))?.status, "placed");
});
```

最后是让伪对象保持诚实的契约测试套件。同一个函数在每一次构建中针对伪对象运行，并在一个较慢的集成阶段针对 PostgreSQL 仓储运行。

```typescript
export function orderRepositoryContract(name: string, makeRepo: () => Promise<OrderRepository>): void {
  test(`${name}: findOpenByCustomer excludes canceled orders and sorts by placement`, async () => {
    const repo = await makeRepo();
    const base = { customerId: "cus_7", lines: [{ sku: "TEA-02", quantity: 1 }] };
    await repo.save({ ...base, id: "o2", status: "placed", placedAt: new Date("2026-01-02T00:00:00Z") });
    await repo.save({ ...base, id: "o1", status: "placed", placedAt: new Date("2026-01-01T00:00:00Z") });
    await repo.save({ ...base, id: "o3", status: "canceled", placedAt: new Date("2026-01-03T00:00:00Z") });

    const open = await repo.findOpenByCustomer("cus_7");
    assert.deepEqual(open.map((o) => o.id), ["o1", "o2"]);
  });
}

orderRepositoryContract("InMemoryOrderRepository", async () => new InMemoryOrderRepository());
// In the integration suite:
// orderRepositoryContract("PostgresOrderRepository", () => makePostgresRepoWithCleanSchema());
```

## 何时使用

- 依赖项在测试环境中缓慢、代价高昂、不稳定或不可用：一个数据库、一个支付网关、一个云存储桶、一个电子邮件提供商。
- SUT 与依赖项进行着一场多步骤的对话，在那里之前写入的值必须在之后被读回。
- 你发现自己在编写一长串映照着实现的、被提供了桩的返回值。
- 代码库中的许多测试使用同一个依赖项，所以一个构建良好的伪对象会成倍地收回成本。
- 你需要对时间、随机性或 ID 生成进行确定性的控制（伪时钟和伪 ID 生成器是最有价值的伪对象之一）。
- 你想在没有外部服务的情况下在本地或在演示中运行应用程序。

## 何时不使用

- 测试只需要对一个查询的一个预设答案。一个[测试桩](../测试桩/)更便宜，并且更直白地表达了它的意图。
- 测试的目的是检查进行了一个特定的调用，例如“发布了一个审计事件”。使用一个[测试间谍](../测试间谍/)或[模拟对象](../模拟对象/)。
- 被测试的路径实际上从未使用这个依赖项。传入一个[哑对象](../哑对象/)。
- 你需要验证的行为存在于真实的依赖项本身之中：SQL 查询语义、事务隔离、唯一约束、全文排序。针对真实的东西进行测试，例如在一个容器中。
- 编写一个忠实的伪对象比运行真实的东西更难。一个在容器中的轻量级真实数据库，常常比重新实现一种查询语言更简单。
- 接口非常庞大，而代码只使用了它的一小部分。先缩小接口（一个你拥有的适配器），然后再为那个接口制作伪对象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速而确定：测试在几毫秒之内运行，不需要网络 | 伪对象可能会偏离真实的行为，产生虚假的信心 |
| 支持逼真的、有状态的场景，而不需要为每个测试编写脚本 | 构建和维护它需要真正的工程投入 |
| 测试对结果进行断言，所以它们能在调用序列的重构中存活下来 | 隐藏了伪对象没有建模的行为（约束、隔离、延迟） |
| 一个伪对象可以服务数百个测试以及本地开发 | 伪对象中的一个缺陷可能会掩盖 SUT 中的一个缺陷 |
| 鼓励在依赖项周围建立一个干净的接口 | 很容易添加泄漏到接口中的仅供测试使用的功能 |

核心矛盾在于保真度与代价之间。一个伪对象通过比真实的依赖项更便宜来证明它的价值，而它只有在行为与真实的依赖项一致时才是值得信赖的。解决办法是：为一个你所拥有的狭窄接口而不是为一个供应商的庞杂接口制作伪对象，针对伪对象和真实实现运行一套共享的契约测试套件，并保留一小组使用真实事物的集成测试，用来覆盖伪对象有意跳过的行为。

## 实现要点

- **拥有你所伪造的接口。** 为你的 `OrderRepository` 制作伪对象，而不是为数据库驱动程序制作。伪造一个驱动程序或 ORM 会让你陷入重新实现 SQL 的境地。
- **在进入和离开时进行复制。** 交回同一个对象引用的内存伪对象，会让一个在 SUT 修改了一个实体却忘记保存它时的测试通过。真实的存储会丢失那个变更。
- **对重要的失败进行建模。** 如果真实的仓储在遇到重复键时抛出异常，伪对象也应当这样做。考虑添加一个开关，让伪对象可以按需失败，使错误路径变得可以测试。
- **让后门远离接口。** 像 `seed` 和 `clear` 这样的方法只属于伪对象类。
- **把伪对象与真实实现一起发布。** 当拥有一个客户端库的团队也发布了它的伪对象时，这个伪对象保持正确的可能性要大得多。Google 的测试书籍正是这样主张的。
- **变体。** Meszaros 指出了伪数据库、内存数据库、伪 Web 服务和伪服务层。捕获真实响应以供重放的录制代理（Martin Fowler 的“自初始化伪对象”）介于伪对象和[服务虚拟化](../服务虚拟化/)之间。
- **不要把“伪对象”与“任何替身”混淆。** 有些库把每一个替身都称为 fake。在本目录中，一个伪对象拥有可以工作的行为；一个测试桩拥有预设的答案。

## 已知应用

- Spring Boot 项目常常针对一个嵌入式的 H2 数据库而不是生产数据库运行仓储测试，这是数据库层面的一个伪对象；现代的指导越来越倾向于对数据库特定的行为使用容器。
- Go 标准库的 `net/http/httptest` 包提供了一个进程内的 HTTP 服务器，测试把它用作一个伪 Web 服务。
- LocalStack 在本地模拟了许多 Amazon Web Services API，用于开发和测试。
- Microsoft 的 Entity Framework Core 记录了一个用于测试的内存提供者，并明确地警告了它与一个关系数据库之间的差异。
- 诸如 Sinon 的伪计时器以及 Jest 和 Vitest 中的伪计时器之类的时间旅行伪对象替换了系统时钟。

## 相关模式

- [测试替身](../测试替身/)：总称；伪对象是拥有可以工作的行为的那种替身。
- [测试桩](../测试桩/)：返回为每个测试配置的预设间接输入；伪对象则根据它自己的状态计算答案。
- [模拟对象](../模拟对象/)：验证期望的调用；伪对象什么也不验证。
- [测试间谍](../测试间谍/)：记录调用以供之后断言；伪对象也可以记录状态，但它的目的是表现行为，而不是观察。
- [哑对象](../哑对象/)：填充一个从未被使用的参数；伪对象则被大量使用。
- [仓储](../仓储/)：最常被伪造的接口；一个内存仓储就是典型的例子。
- [封闭测试](../封闭测试/)：伪对象是把外部依赖项从一个测试中移除的主要工具。
- [服务虚拟化](../服务虚拟化/)：一个更重的、进程外的亲戚，模拟整个网络服务。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。这个模式名称和测试替身分类法的来源。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Fake Object”，xunitpatterns.com。<http://xunitpatterns.com/Fake%20Object.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler，“InMemoryTestDatabase”，martinfowler.com。<https://martinfowler.com/bliki/InMemoryTestDatabase.html>
- Martin Fowler，“SelfInitializingFake”，martinfowler.com。<https://martinfowler.com/bliki/SelfInitializingFake.html>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 13 章，“Test Doubles”。<https://abseil.io/resources/swe-book/html/ch13.html>
- Google Testing Blog，“Testing on the Toilet: Know Your Test Doubles”，2013 年。<https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
