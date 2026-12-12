---
title: 包装方法
slug: 包装方法
category: testing
kind: pattern
summary: 通过重命名旧方法，并用一个沿用原名的新方法把它包裹起来，来添加必须在一个现有方法之前或之后运行的行为。
aliases:
  - 包装类
  - Wrap Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - 萌生方法
  - 接缝
  - 装饰器模式
  - 特征测试
  - 代理模式
  - 测试替身
  - 提炼函数
---
# 包装方法

## 概要

当一项新的需求说“每当 X 发生时，也要做 Y”，而 X 是一个未经测试的遗留方法时，就重命名旧方法，创建一个沿用原名的新方法，让它调用旧方法然后做 Y，并单独测试 Y。调用者继续调用同一个名称，现在却能同时得到两种行为。类层次的版本，即包装类（Wrap Class），把新的行为放在一个包装对象中，这就是应用于遗留代码的[装饰器模式](../装饰器模式/)。

## 别名

包装类（Wrap Class）是用一个对象而不是一个方法来实现的同一个思想。两者都出自 Michael Feathers 的 *Working Effectively with Legacy Code*，在“I Don't Have Much Time and I Have to Change It”（我没有多少时间，而我必须修改它）一章中。

## 意图

添加与一个现有方法一同运行的行为，而无需编辑这个方法的主体，使新的行为是独立的、可测试的、易于移除的，而旧的逻辑则保持原封不动。

## 问题

你的仓库系统有一个 `InventoryService.reserveStock(orderId, lines)` 方法。它是 120 行关于加锁、跨库位分配、缺货处理和数据库写入的代码。没有人为它写过测试，而它被结账、管理控制台和一个夜间重新分配任务所调用。

合规部门现在要求为每一次预留生成一条审计记录：谁为哪个订单预留了什么、在什么时候，并写入审计日志。自然的编辑是往 `reserveStock` 中散布几行代码，也许放在接近末尾、已知预留数量的地方。这把一个横切关注点（审计）放进了分配逻辑之中，让本来就很长的方法变得更长，并且让你无法在不针对一个数据库运行整个分配过程的情况下，测试审计条目是否正确。

你也可以改为在三个调用位置的每一处都添加审计调用，但那样一来，明年编写的第四个调用者就会忘记它。

## 背景与制约因素

- **新的行为是时间上的，而不是结构上的。** 它发生在现有工作之前或之后，而不是在它的中间。
- **所有的调用者都必须得到它。** 需求说的是“每一次预留”，所以修改应当放在方法上，而不是它的调用者上。
- **编辑旧方法是有风险的。** 它的主体未经测试；你在那里修改的每一行都是你无法验证的一行。
- **新的行为值得拥有它自己的测试。** 审计记录是一项合规要求；你需要证明它们是正确的。
- **名称承载着含义。** 重命名一个方法会触及每一位读者的心智模型，所以你为旧方法和新方法选择的名称很重要。

## 解决方案

包装方法有两种形式。

**第一种形式（保留名称）。**

1. 重命名现有方法的声明，例如把 `reserveStock` 改为 `allocateStock`，并让它成为私有的。不要重命名调用位置：调用者继续使用原来的名称，而包装方法即将接管这个名称。
2. 创建一个具有原来的名称和签名的新方法。
3. 在新方法中调用被重命名的方法，然后（或者在它之前）调用一个包含新增行为的新方法。
4. 用测试来开发新增的行为，就像你开发一个[萌生方法](../萌生方法/)那样。

**第二种形式（新名称）。** 让旧方法保持原样，并添加一个新的公共方法，例如 `reserveStockAndAudit`，它调用旧方法和新的行为。调用者通过切换名称来选择加入。当只有一部分调用者应当得到新的行为时，或者当你想要一次明确的、渐进的迁移时，使用这种形式。

参与者有：

- **原有行为**：旧的方法主体，被重命名了，但其他方面没有改变。
- **包装方法**：调用者所使用的方法，它协调旧的和新的行为。
- **新增行为**：一个新的、单独测试的方法或协作者。

**包装类**在对象的层次上应用同样的思想：编写一个新类，它实现同样的接口，持有旧类的一个实例，并在每一次调用的周围添加行为。这就是[装饰器模式](../装饰器模式/)。当宿主类太难在测试中构造时，或者当新增的行为是一项你可能也想应用于其他实现的策略（审计、缓存、指标）时，选择它。

## 结构

```mermaid
sequenceDiagram
    participant Caller
    participant Wrapper as reserveStock() (wrapper)
    participant Old as allocateStock() (old body)
    participant Audit as recordReservation() (new, tested)
    Caller->>Wrapper: reserveStock(orderId, lines, actor)
    Wrapper->>Old: allocateStock(orderId, lines)
    Old-->>Wrapper: Reservation
    Wrapper->>Audit: recordReservation(reservation, actor)
    Wrapper-->>Caller: Reservation
```

调用者并不知道有任何东西发生了变化。包装方法先调用旧的主体，因为审计记录需要预留的结果，然后再调用新的行为。如果新的行为必须先发生（比如一项权限检查），顺序就会反过来。

## 示例

修改之前的类，有所删节。

```typescript
// inventory-service.ts (before)
export class InventoryService {
  constructor(private readonly db: WarehouseDb) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...120 lines: lock rows, choose bins, split backorders, write allocations...
  }
}
```

审计行为是新的，所以先把它编写为它自己的、小的、可测试的单元。它依赖于一个 `AuditLog` 接口，而不是一个具体的日志记录器。

```typescript
// reservation-audit.ts
export interface OrderLine { sku: string; quantity: number }
export interface Reservation {
  orderId: string;
  allocated: ReadonlyArray<{ sku: string; quantity: number; bin: string }>;
  backordered: ReadonlyArray<{ sku: string; quantity: number }>;
}
export interface AuditEntry {
  type: "stock.reserved";
  actor: string;
  orderId: string;
  at: string;
  details: { allocatedUnits: number; backorderedUnits: number; skus: string[] };
}
export interface AuditLog { append(entry: AuditEntry): Promise<void> }

export function buildReservationAudit(reservation: Reservation, actor: string, at: Date): AuditEntry {
  const sum = (rows: ReadonlyArray<{ quantity: number }>) => rows.reduce((n, row) => n + row.quantity, 0);
  const skus = [...new Set([...reservation.allocated, ...reservation.backordered].map((row) => row.sku))].sort();
  return {
    type: "stock.reserved",
    actor,
    orderId: reservation.orderId,
    at: at.toISOString(),
    details: { allocatedUnits: sum(reservation.allocated), backorderedUnits: sum(reservation.backordered), skus },
  };
}
```

现在进行包装。旧的主体原封不动地移到一个私有方法中。公共名称变成了一个简短的协调者。

```typescript
// inventory-service.ts (after)
import { buildReservationAudit, type AuditLog, type OrderLine, type Reservation } from "./reservation-audit.js";

export class InventoryService {
  constructor(
    private readonly db: WarehouseDb,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[], actor: string): Promise<Reservation> {
    const reservation = await this.allocateStock(orderId, lines);
    await this.audit.append(buildReservationAudit(reservation, actor, this.now()));
    return reservation;
  }

  private async allocateStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...the same 120 lines as before, not edited...
  }
}
```

对调用者来说有两处变化：构造函数需要一个 `AuditLog`，而 `reserveStock` 接受一个 `actor`。TypeScript 的编译器会指出每一个需要更新的调用位置，而这正是你在面对一个未经测试的方法时想要的帮助。如果修改签名的破坏性太大，就改用第二种形式：让 `reserveStock` 保持原样，添加 `reserveStockAndAudit`，然后一次一个地迁移调用者。

测试在不接触仓库数据库的情况下覆盖了新的行为。

```typescript
// reservation-audit.test.ts
import { describe, it, expect } from "vitest";
import { buildReservationAudit, type Reservation } from "./reservation-audit.js";

describe("buildReservationAudit", () => {
  const reservation: Reservation = {
    orderId: "ord_1042",
    allocated: [
      { sku: "MUG-RED", quantity: 2, bin: "A-03" },
      { sku: "MUG-RED", quantity: 1, bin: "B-11" },
    ],
    backordered: [{ sku: "TEAPOT", quantity: 1 }],
  };

  it("summarizes allocated and backordered units", () => {
    const entry = buildReservationAudit(reservation, "user:maria", new Date("2026-05-04T09:30:00Z"));
    expect(entry).toEqual({
      type: "stock.reserved",
      actor: "user:maria",
      orderId: "ord_1042",
      at: "2026-05-04T09:30:00.000Z",
      details: { allocatedUnits: 3, backorderedUnits: 1, skus: ["MUG-RED", "TEAPOT"] },
    });
  });
});
```

如果你还想要一个测试来验证 `reserveStock` 确实调用了审计日志，你就需要用一个伪造的 `WarehouseDb` 来构造 `InventoryService`，而这就是[接缝](../接缝/)发挥作用的地方。当那太难时，包装类就是替代方案：一个实现同样接口、持有真实服务的 `AuditedInventory`，可以用一个代替内部服务的[测试替身](../测试替身/)来测试。

## 何时使用

- 新的行为必须在一个现有方法每次运行时都发生，在它的主要工作之前或之后。
- 新增的行为独立于方法的内部：审计、日志、指标、通知、缓存失效、权限检查。
- 现有方法很长并且未经测试，而你想避免编辑它的主体。
- 你希望新的行为易于查找、测试，并在以后易于移除。
- 只有一部分调用者应当得到新的行为（使用带有新名称的第二种形式）。

## 何时不使用

- 新的行为必须在方法的中间、使用中间值来发生。在那个位置改用[萌生方法](../萌生方法/)。
- 新增的行为需要改变旧方法所做的事情，而不只是在它之上添加东西。包装无法改变内部；你需要[特征测试](../特征测试/)的覆盖和真正的重构。
- 这个横切关注点适用于几十个方法。手工包装每一个会变成噪音；考虑在整个接口上使用一个[装饰器模式](../装饰器模式/)、中间件，或者你的平台所提供的[面向切面编程](https://en.wikipedia.org/wiki/Aspect-oriented_programming)设施。
- 重命名会让读者感到困惑，因为旧的名称恰好准确地描述了旧的行为。选择第二种形式，或者一对更好的名称。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 旧的方法主体完全没有被编辑 | 旧的行为得到了一个新的名称，这个名称可能很别扭或不清楚 |
| 新的行为是隔离的，并且完全可测试 | 包装方法本身（协调部分）常常未经测试 |
| 所有的调用者都自动得到新的行为（第一种形式） | 修改签名，就像示例中那样，会波及每一个调用者 |
| 易于移除：删除包装调用即可 | 随着时间的推移，层层包装可能会模糊一个方法真正做了什么 |
| 包装类复用了一个众所周知的设计（装饰器） | 包装类需要一个可以实现的接口，而遗留类常常缺少它 |

核心矛盾在于避免编辑有风险的代码与增加间接层之间。包装方法是把行为附加到一个你不信任的方法上的最安全方式，因为方法的主体完全没有改变。代价是多一点结构：一个被重命名的方法、一个协调者，有时还有一个新的类。这个代价通常值得付一次。如果你发现自己在包装那个包装方法，那就是时候让原来的方法接受测试并重组它了。

## 实现要点

- **重命名声明，而不是引用。** 编辑器的重命名重构也会把每一个调用者都改写为调用旧的主体，而这与你想要的恰恰相反。手工重命名声明，用原来的名称添加包装方法，然后让编译器确认一切仍然能够正确解析。
- **按照旧方法所做的事情来命名它。** `allocateStock` 比 `reserveStockOld` 或 `reserveStockInner` 更好地描述了旧的主体。
- **决定失败的语义。** 如果审计写入失败了，预留应当被回滚吗？包装让这个问题变得可见；有意识地回答它，并且也测试那条路径。
- **让包装方法保持平淡。** 它读起来应当是一个简短的调用列表。其中的任何逻辑都是未经测试的逻辑。
- **当策略反复出现时，优先使用包装类。** 如果审计将应用于库存、支付和退款，一个可复用的装饰器胜过三个手写的包装方法。
- **包装方法和[代理模式](../代理模式/)看起来很相似。** 一个代理控制对一个对象的访问（延迟加载、远程访问、权限），并且通常与主体具有相同的接口；包装方法则是一种用于安全地添加行为的遗留代码技术。形状有所重叠，原因各不相同。

## 已知应用

- Feathers 把包装方法和包装类与萌生方法和萌生类放在一起，作为在时间压力下修改未经测试的代码的核心技术来介绍。
- 诸如 Express 和 Koa 之类 Web 框架中的中间件链系统性地应用了包装的思想，在处理器之前和之后添加行为，而无需编辑它们。

## 相关模式

- [萌生方法](../萌生方法/)：配套的技术，用于在一个现有方法的中间添加新的行为。
- [装饰器模式](../装饰器模式/)：包装类是为了让遗留代码可测试而引入的一个装饰器。
- [代理模式](../代理模式/)：同样的结构，不同的目的（控制访问，而不是添加行为）。
- [接缝](../接缝/)：当你想测试包装方法的协调部分、而不仅仅是新的行为时需要它。
- [特征测试](../特征测试/)：在你以后重构被包装的方法之前，确定它的行为。
- [测试替身](../测试替身/)：在测试一个包装类时代替内部服务。
- [提炼函数](../提炼函数/)：一旦旧的主体有了测试，你最终会在它的内部应用的重构。

## 参考文献与延伸阅读

- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。第 6 章“I Don't Have Much Time and I Have to Change It”。<https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。Decorator 模式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Nicolas Carlo，“The key points of Working Effectively with Legacy Code”，Understand Legacy Code。<https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia，“Decorator pattern”。<https://en.wikipedia.org/wiki/Decorator_pattern>
- Wikipedia，“Legacy code”。<https://en.wikipedia.org/wiki/Legacy_code>
