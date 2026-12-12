---
title: 新鲜夹具
slug: 新鲜夹具
category: testing
kind: pattern
summary: 给每一个测试它自己新构建的夹具，用过一次就扔掉，使任何测试都无法看到或干扰另一个测试留下的状态。
aliases:
  - 新鲜上下文
  - 私有夹具
  - Fresh Context
  - Private Fixture
tags:
  - test-fixtures
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - 共享夹具
  - 四阶段测试
  - 准备-执行-断言
  - 对象母亲
  - 测试数据生成器
  - 伪对象
  - 封闭测试
  - 不稳定测试
---
# 新鲜夹具

## 概要

使用新鲜夹具时，每一个测试都从零开始构建它所需要的对象、数据和环境，运行，然后丢弃它们。没有任何东西能从一个测试存活到下一个测试，所以测试可以以任何顺序、单独地或并行地运行，并且仍然表现得一样。它之所以是默认的夹具策略是有充分理由的：它用一点设置时间换来了大量的可预测性。

## 别名

新鲜上下文（fresh context）、私有夹具（private fixture）。Gerard Meszaros 在 *xUnit Test Patterns* 中使用了这些名称，在那里新鲜夹具是两种基本的夹具策略之一；另一种是[共享夹具](../共享夹具/)。

## 意图

通过为每一个测试构造一个供它专用的全新[测试夹具](https://en.wikipedia.org/wiki/Test_fixture)，让每一个测试独立于其他每一个测试，也独立于它自己之前的运行。

## 问题

一个团队在测试一个连锁诊所的预约服务。为了省事，最初的测试共享一个在文件顶部创建的日历对象。测试“预约 9:00 的时段”首先运行并通过了。测试“列出周一的空闲时段”期望有八个时段，也通过了，但这只是因为它恰好第二个运行，而它的作者在编写它时把 9:00 的那次预约算了进去。几个月之后，有人添加了一个取消预约的测试，运行器的顺序改变了，于是“列出空闲时段”开始在持续集成中每逢周二就失败，却从来不会在任何人的笔记本电脑上失败。

Meszaros 把这一类失败归入不稳定测试（Erratic Test）的坏味道之下。相互影响的测试会在另一个测试改变了共享状态时失败。孤独的测试在完整的测试套件中通过，单独运行时却失败，因为它暗中依赖于另一个测试所做的设置。不可重复的测试第一次运行时通过，第二次运行时失败，因为第一次运行在一个数据库中留下了数据。每一种都会浪费好几个小时，而每一种都会侵蚀对测试套件的信任，直到人们开始重新运行失败的测试而不是阅读它们，这正是一种[不稳定测试](../不稳定测试/)文化的开端。

在每一种情况下，根本原因都是一样的：比单个测试存活得更久的状态。

## 背景与制约因素

- **隔离让失败变得有意义。** 如果一个测试只能因为它自己的代码和 SUT 而失败，那么一个红色的测试总是意味着些什么。
- **设置要花时间。** 为每一个测试构建一个夹具会重复工作，而对于数据库或外部系统来说，这可能会很慢。
- **测试应当可以单独阅读。** 读者应当能够理解一个测试的起始状态，而不需要滚动浏览其他测试，也不需要记住之前运行了什么。
- **并行需要独立性。** 现代的运行器会并发地执行测试；共享的可变状态让这变得不安全。
- **有些夹具会自己持久存在。** 任何被写入一个数据库、文件系统或队列的东西都会在测试之后存活下来，除非有人移除它。
- **重复会悄悄出现。** 为每一个测试构建一切可能会导致复制粘贴的设置，这本身就是一种维护代价。

## 解决方案

设计每一个测试，使它所使用的夹具在那个测试的运行期间被创建，并且永远不会被后面的测试或后面的运行复用。在[四阶段测试](../四阶段测试/)的设置阶段构建它，在演练和验证阶段使用它，并让拆卸移除它。

Meszaros 按照夹具消亡的方式区分了两种变体：

- **瞬时的新鲜夹具。** 夹具只存在于内存之中：普通对象、[伪对象](../伪对象/)、内存存储。当测试结束时，引用被丢弃，垃圾回收就是拆卸。这是廉价的、常见的情况。
- **持久的新鲜夹具。** 夹具包括某个比进程的引用存活得更久的东西，通常是一个数据库中的行或磁盘上的文件。测试仍然只打算使用它一次，但它必须被明确地拆卸（删除行、回滚一个事务、删除一个模式），或者被设置为唯一的，使后面的运行无法与它发生冲突。

设置本身可以用三种风格来完成：

- **内联设置**：测试在它自己的主体中构建一切。最明确，也最重复。
- **委托设置**：测试调用辅助函数，例如一个[对象母亲](../对象母亲/)或一个[测试数据生成器](../测试数据生成器/)，它们有着揭示意图的名称。
- **隐式设置**：一个 `beforeEach` 钩子为一组中的每一个测试构建夹具。重复更少，但起始状态不在视线之内。

## 结构

```mermaid
sequenceDiagram
    participant R as Test runner
    participant H as beforeEach / afterEach
    participant T1 as Test A
    participant T2 as Test B
    R->>H: setup
    H-->>T1: new fixture #1
    R->>T1: run
    R->>H: teardown fixture #1
    R->>H: setup
    H-->>T2: new fixture #2
    R->>T2: run
    R->>H: teardown fixture #2
```

每一个测试都接收它自己的夹具实例。1 号夹具在测试 B 开始之前就已经消失了，所以测试 A 所做的任何事情都无法影响测试 B。对于一个持久的夹具，拆卸步骤要做真正的工作；对于一个瞬时的夹具，它可以是空的。

## 示例

被测服务把预约安排到时段中，并拒绝重复预约。它的仓储是一个接口，使单元测试可以使用一个内存伪对象，而集成测试可以使用 PostgreSQL。

```typescript
export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  startsAt: Date;
}

export interface AppointmentStore {
  insert(appointment: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

export class SlotTakenError extends Error {}

export class BookingService {
  constructor(private readonly store: AppointmentStore, private readonly newId: () => string) {}

  async book(clinicId: string, patientId: string, startsAt: Date): Promise<Appointment> {
    if (await this.store.findByClinicAndStart(clinicId, startsAt)) {
      throw new SlotTakenError(`${clinicId} is already booked at ${startsAt.toISOString()}`);
    }
    const appointment = { id: this.newId(), clinicId, patientId, startsAt };
    await this.store.insert(appointment);
    return appointment;
  }
}

export class InMemoryAppointmentStore implements AppointmentStore {
  private readonly rows: Appointment[] = [];
  async insert(a: Appointment) { this.rows.push({ ...a }); }
  async findByClinicAndStart(clinicId: string, startsAt: Date) {
    return this.rows.find((r) => r.clinicId === clinicId && r.startsAt.getTime() === startsAt.getTime());
  }
  async listForDay(clinicId: string, day: string) {
    return this.rows.filter((r) => r.clinicId === clinicId && r.startsAt.toISOString().startsWith(day));
  }
}
```

一个瞬时的新鲜夹具。`beforeEach` 为每一个测试构建一个新的存储、一个新的 ID 序列和一个新的服务。然后每一个测试在它自己的主体中准备它需要的任何额外状态。

```typescript
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

describe("BookingService", () => {
  let store: InMemoryAppointmentStore;
  let service: BookingService;

  beforeEach(() => {
    store = new InMemoryAppointmentStore();
    let next = 0;
    service = new BookingService(store, () => `apt_${++next}`);
  });

  const monday9am = new Date("2026-06-01T09:00:00Z");

  test("books a free slot", async () => {
    const appointment = await service.book("clinic_north", "pat_1", monday9am);

    assert.equal(appointment.id, "apt_1");
    assert.equal((await store.listForDay("clinic_north", "2026-06-01")).length, 1);
  });

  test("refuses to double-book a slot", async () => {
    await service.book("clinic_north", "pat_1", monday9am);

    await assert.rejects(service.book("clinic_north", "pat_2", monday9am), SlotTakenError);
  });

  test("an empty day has no appointments", async () => {
    // Passes in any order, because this test never sees the bookings above.
    assert.deepEqual(await store.listForDay("clinic_north", "2026-06-01"), []);
  });
});
```

一个用于由 PostgreSQL 支持的存储的持久新鲜夹具。每一个测试都得到它自己的模式，在测试之前创建并迁移，在测试之后删除，所以测试可以针对同一个数据库服务器并行地运行，而一次崩溃的运行不会留下任何后面的运行可能会被绊倒的东西。

```typescript
import { randomUUID } from "node:crypto";

interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): Promise<void>;
}

declare function connect(options: { searchPath: string }): Promise<Sql>;
declare function migrate(sql: Sql): Promise<void>;
declare class PostgresAppointmentStore implements AppointmentStore {
  constructor(sql: Sql);
  insert(a: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

async function withFreshSchema<T>(run: (store: AppointmentStore) => Promise<T>): Promise<T> {
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect({ searchPath: "public" });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const sql = await connect({ searchPath: schema });
  try {
    await migrate(sql);
    return await run(new PostgresAppointmentStore(sql));
  } finally {
    await sql.release();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.release();
  }
}

test("postgres store: refuses to double-book a slot", () =>
  withFreshSchema(async (store) => {
    const service = new BookingService(store, randomUUID);
    const slot = new Date("2026-06-01T09:00:00Z");
    await service.book("clinic_north", "pat_1", slot);
    await assert.rejects(service.book("clinic_north", "pat_2", slot), SlotTakenError);
  }));
```

为每一个测试创建一个模式并运行迁移是最慢的选项。更便宜的替代方案，大致按速度递增的顺序，是在拆卸中截断表、把每一个测试包裹在一个会被回滚的[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)中，以及给每一个测试唯一的键（每个测试一个新的诊所 ID），使它的行即使在没有清理的情况下也不会与任何其他测试的行发生冲突。

## 何时使用

- 对于单元测试，作为默认选择。构建内存对象已经足够快，共享它们很少值得冒险。
- 每当测试修改夹具时：预约、取消、更新余额、消费消息。
- 当测试并行地或以随机顺序运行时，现代的运行器越来越多地默认这样做。
- 当你曾经被相互影响的、孤独的或不可重复的测试坑过，需要恢复对测试套件的信任时。
- 当测试应当记录它自己的前置条件，使读者可以单独地理解它时。
- 对于针对一个数据库的集成测试，使用带有事务回滚或唯一键的持久变体。

## 何时不使用

- 夹具确实代价高昂并且是只读的，例如一个大型参考数据集、一个已启动的应用服务器或一个已编译的模型。一个[共享夹具](../共享夹具/)，最好是不可变的，是更好的权衡。
- 设置的代价严重主导了测试套件，以至于开发者不再运行测试。先进行测量，然后只共享那些代价高昂的、不可变的部分。
- 测试是一个有意设计的端到端场景，它的步骤是层层递进的。把它做成一个包含好几个步骤的测试，而不是好几个暗中相互依赖的测试。
- 环境根本无法被廉价地重新创建，例如一个第三方沙箱账户。改为在其中通过唯一键进行隔离，而不是重新创建它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试是独立的：顺序、并行和重新运行都无关紧要 | 设置在每个测试中运行一次，对于沉重的夹具来说很慢 |
| 失败指向测试和 SUT，永远不会指向一个邻居 | 持久的夹具需要可靠的拆卸或唯一键 |
| 每一个测试都记录了它自己的起始状态 | 除非被提取到辅助函数中，否则重复的设置代码会增长 |
| 鼓励小的、最小化的夹具 | `beforeEach` 中的隐式设置可能会隐藏一个测试所依赖的东西 |
| 让单独运行任何一个测试都是安全的 | 每个测试一个数据库或容器可能会让 CI 资源吃紧 |

核心矛盾在于隔离与速度之间。一个新鲜夹具换来的是一个测试的结果只取决于这个测试本身的确定性，而代价是设置时间。对于内存夹具，这个代价可以忽略不计，选择很容易。对于持久的夹具，在放弃隔离之前先降低代价：回滚事务而不是重新创建模式，使用唯一键而不是清理，只共享不可变的、代价高昂的部分（一个数据库服务器、一个容器），同时让其中的数据保持新鲜。这种混合方式给了你共享夹具的大部分速度，以及新鲜夹具的大部分安全性。

## 实现要点

- **在设置中构造，而不是在模块加载时构造。** 测试文件顶部的一个 `const store = new Store()` 是一个伪装起来的共享夹具。用 `let` 声明，并在 `beforeEach` 中赋值。
- **让夹具保持最小化。** 只构建测试需要的东西。Meszaros 称之为最小夹具（Minimal Fixture）；一个每一个测试都共享其设置的通用夹具难以阅读并且很脆弱。
- **优先使用委托设置，而不是大的 `beforeEach` 块。** 测试之内的 `const order = anOrder().withItems(2).build()` 既新鲜又可读。
- **控制不确定性。** 一个带有真实时钟或随机 ID 的新鲜夹具仍然可能是不可重复的。注入一个固定的时钟和一个确定性的 ID 生成器。
- **让拆卸变得健壮。** 使用 `finally` 或 `afterEach`，使一个失败的断言仍然会进行清理。优先选择能够容忍部分设置的拆卸。
- **留意隐藏的全局变量。** 单例、模块级的缓存、环境变量和被模拟的计时器也是共享状态；为每一个测试重置它们。

## 已知应用

- xUnit 框架按设计在每一个测试方法之前运行 `setUp`：JUnit 默认为每一个测试方法创建一个新的测试类实例，这让字段每次都有一个新的值。
- Jest、Vitest、Mocha 和 Node 内置的测试运行器为按测试的设置和拆卸提供了 `beforeEach` 和 `afterEach` 钩子。
- pytest 夹具默认为函数作用域，这会为每一个测试函数创建一个新鲜的夹具。
- Django 的 `TestCase` 把每一个测试包裹在一个事务中并回滚它，这是数据库层面的一个持久新鲜夹具。
- Testcontainers 让测试套件可以启动一次性的数据库和代理，常常是每个测试类一个，并为每一个测试提供新鲜的数据。

## 相关模式

- [共享夹具](../共享夹具/)：相反的策略，为了速度在测试之间复用一个夹具。
- [四阶段测试](../四阶段测试/)：设置、演练、验证、拆卸；一个新鲜夹具完全存在于这些阶段的一次运行之内。
- [准备-执行-断言](../准备-执行-断言/)：准备步骤就是构建一个新鲜夹具的地方。
- [对象母亲](../对象母亲/)：一个分发现成夹具对象的委托设置辅助工具。
- [测试数据生成器](../测试数据生成器/)：构建新鲜的夹具对象，只把相关的细节写明。
- [伪对象](../伪对象/)：通过用内存实现替换缓慢的基础设施，让新鲜夹具变得廉价。
- [封闭测试](../封闭测试/)：把隔离从其他测试扩展到外部世界。
- [不稳定测试](../不稳定测试/)：残留的共享状态经常产生的反模式。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Fresh Fixture”，xunitpatterns.com。<http://xunitpatterns.com/Fresh%20Fixture.html>
- Gerard Meszaros，“Erratic Test”，xunitpatterns.com。<http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler，“Eradicating Non-Determinism in Tests”，martinfowler.com，2011 年。<https://martinfowler.com/articles/nonDeterminism.html>
- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。<https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- pytest 文档，“How to use fixtures”。<https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest 文档，“Setup and Teardown”。<https://jestjs.io/docs/setup-teardown>
- JUnit 5 用户指南。<https://junit.org/junit5/docs/current/user-guide/>
- Wikipedia，“Test fixture”。<https://en.wikipedia.org/wiki/Test_fixture>
