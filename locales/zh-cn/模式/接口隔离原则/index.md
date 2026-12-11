---
title: 接口隔离原则
slug: 接口隔离原则
category: principles
kind: principle
summary: 给每个客户端一个狭窄的接口，只包含它所使用的操作，使不相关操作的变化不会波及它。
aliases:
  - ISP
  - 角色接口
  - Role interfaces
tags:
  - solid
  - interfaces
  - coupling
  - object-oriented-design
related:
  - 单一职责原则
  - 依赖倒置原则
  - 里氏替换原则
  - 适配器模式
  - 外观模式
  - 扩展接口模式
  - 测试替身
  - 被拒绝的遗赠
---
# 接口隔离原则

## 概要

接口隔离原则（ISP，Interface Segregation Principle）说的是，不应强迫任何客户端依赖于它不使用的方法。与其提供一个服务于所有人的宽接口，不如提供好几个窄接口，每一个都围绕某一类客户端所需要的东西来塑造。一个类仍然可以实现它们全部。改变的是每个客户端能看到什么，因而也就是什么能够破坏它。

## 表述

Robert C. Martin 的表述是：

> 不应强迫客户端依赖于它们不使用的接口。

它是 SOLID 中的“I”。Martin Fowler 把由此产生的接口称为*角色接口*（role interfaces），每一个都由协作者如何使用一个对象来定义，与之相对的是*头接口*（header interfaces），后者只是照搬一个类的每一个公开方法。

## 起源

Martin 在 1990 年代为施乐公司提供咨询时提出了这条原则。按照他的讲述，一个新的打印机系统有一个被每一项任务使用的单一 `Job` 类：打印、装订、传真。每一项任务都依赖于整个类，所以为一项任务所做的改动，会迫使所有其他任务重新编译和重新部署，构建已经慢得令人痛苦。解决办法是在 `Job` 前面为每一种任务放置一个单独的接口。`Job` 类实现了所有这些接口，但装订代码只能看到装订接口。

Martin 在 1996 年的一篇 *C++ Report* 文章“The Interface Segregation Principle”中发表了这条原则，并把它收入了 *Agile Software Development*（2002 年）和 *Clean Architecture*（2017 年）。促使它诞生的编译代价在现代语言中已不那么引人注目，但底层的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))问题依然相同。

## 解释

当一个客户端依赖于一个接口时，它就依赖于这个接口的全部。在静态类型语言中，这意味着接口中任何一个方法签名的任何一次改动，都可能迫使客户端修改、重新编译，或者至少重新评审和重新部署。在测试中，这意味着为这个客户端编写的伪对象必须实现客户端从不调用的方法。在推理中，这意味着读者无法从依赖关系中看出客户端真正需要哪些能力。

ISP 是[单一职责原则](../单一职责原则/)面向客户端的伙伴。SRP 问的是一个模块的实现是否服务于不止一群利益相关者。ISP 问的是一个模块的接口是否暴露了超出某个客户端应当看到的东西。它们常常指向同一个类，但它们是不同的问题：一个类可以恰好只有一项职责，却仍然向一些客户端提供读操作、向另一些客户端提供写操作。ISP 说，这些客户端应当依赖于不同的接口，即使由同一个类来实现它们。

这条原则还能提高安全性。一个持有只包含查询方法的接口的报表作业，不可能意外地预留库存，即使它背后的对象可以。这就是在类型层面上应用的[最小权限原则](../最小权限原则/)。

TypeScript 在这方面有一个有用的特性：[结构化类型](https://en.wikipedia.org/wiki/Structural_type_system)。一个类不需要声明它实现了某个接口，它的实例就能满足这个接口。这让每个客户端在自己旁边定义它所需要的小接口变得很廉价，而任何具有正确形态的对象都可以被传进去。Go 语言把同样的思想变成了一种惯例：接受由使用方声明的小接口。

## 示例

一个仓储系统有一个库存服务。随着时间的推移，它长出了一个被系统的每一个部分使用的单一接口。

```typescript
interface StockLevel { sku: string; warehouseId: string; onHand: number; reserved: number }
interface Reservation { id: string; orderId: string; sku: string; quantity: number }

// Before: one header interface that mirrors the whole implementation.
export interface InventoryService {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
  exportAuditCsv(from: Date, to: Date): Promise<string>;
  rebuildSearchIndex(): Promise<void>;
}

// The storefront only shows availability, but depends on all seven methods.
export class AvailabilityBadge {
  constructor(private readonly inventory: InventoryService) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.inventory.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}
```

看看在实践中会出什么问题：

- 为了对 `AvailabilityBadge` 进行单元测试，你必须编写一个有七个方法的伪对象，其中六个都抛出“未实现”。每当有人给 `InventoryService` 增加一个方法，代码库中的每一个伪对象都会出错。
- 当审计团队把 `exportAuditCsv` 改为流式输出数据行时，前台店铺包的构建出错了，而且它不得不为一个它毫不关心的改动重新部署。
- 代码评审者无法从构造函数中看出这个标记只是在读取。原则上，它可以调整数量或重建索引。
- 在库存之前编写一个只读缓存的人，必须以某种方式实现 `reserve` 和 `adjustCount`，通常是抛出异常，而这违反了[里氏替换原则](../里氏替换原则/)。

隔离之后，每个客户端都依赖于一个大小与其需要相称的角色接口。仍然由一个类来实现它们全部。

```typescript
export interface StockReader {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
}

export interface StockReservations {
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
}

export interface CycleCounting {
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
}

export interface ReorderQuery {
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
}

interface Db {
  one<T>(sql: string, params: unknown[]): Promise<T>;
  many<T>(sql: string, params: unknown[]): Promise<T[]>;
  exec(sql: string, params: unknown[]): Promise<void>;
}

// One implementation can satisfy every role.
export class PostgresInventory implements StockReader, StockReservations, CycleCounting, ReorderQuery {
  constructor(private readonly db: Db) {}

  getStock(sku: string, warehouseId: string) {
    return this.db.one<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE sku = $1 AND warehouse_id = $2",
      [sku, warehouseId],
    );
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<Reservation> {
    const id = crypto.randomUUID();
    await this.db.exec("SELECT reserve_stock($1, $2, $3, $4)", [id, orderId, sku, quantity]);
    return { id, orderId, sku, quantity };
  }

  release(reservationId: string) {
    return this.db.exec("SELECT release_stock($1)", [reservationId]);
  }

  adjustCount(sku: string, warehouseId: string, counted: number, reason: string) {
    return this.db.exec("SELECT adjust_count($1, $2, $3, $4)", [sku, warehouseId, counted, reason]);
  }

  listBelowReorderPoint(warehouseId: string) {
    return this.db.many<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE warehouse_id = $1 AND on_hand <= reorder_point",
      [warehouseId],
    );
  }
}

// Clients name exactly what they need.
export class AvailabilityLabel {
  constructor(private readonly stock: StockReader) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.stock.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}

export class CheckoutStockStep {
  constructor(private readonly reservations: StockReservations) {}
  async holdItems(orderId: string, lines: { sku: string; quantity: number }[]): Promise<Reservation[]> {
    const held: Reservation[] = [];
    try {
      for (const line of lines) held.push(await this.reservations.reserve(orderId, line.sku, line.quantity));
      return held;
    } catch (error) {
      await Promise.all(held.map((r) => this.reservations.release(r.id)));
      throw error;
    }
  }
}
```

连接和测试都变得简单了。审计导出和索引重建现在位于后台模块中各自的接口之后，前台店铺看不到它们。

```typescript
declare const db: Db;
const inventory = new PostgresInventory(db);

const badge = new AvailabilityLabel(inventory);   // sees only getStock
const checkout = new CheckoutStockStep(inventory); // sees only reserve and release

// A test fake implements one method, not seven.
const fakeStock: StockReader = {
  getStock: async (sku, warehouseId) => ({ sku, warehouseId, onHand: 3, reserved: 1 }),
};
const label = await new AvailabilityLabel(fakeStock).label("MUG-12", "ams-1");
console.log(label); // "Only 2 left"
console.log(await badge.label("MUG-12", "ams-1"), typeof checkout.holdItems);
```

一个直读缓存现在可以诚实地只实现 `StockReader`，而无需假装自己能够预留库存。

## 何时使用

- 一个接口被好几种客户端使用，每一种都使用它的方法的一个不同子集。
- 测试替身经常用“未实现”来敷衍某些方法。
- 对很少使用的操作所做的改动，迫使不相关的客户端重新构建、重新评审或重新部署。
- 你想要限制一个客户端能做的事情，例如让报表代码只读访问一个同样会写入的存储。
- 实现发现自己要为某些接口方法抛出“不支持”，这表明这个接口组合了一些并不总是同时出现的能力。
- 你发布了一个 API 或 SDK，其中不同的使用方有着明显不同的需要。

## 何时不使用

- 接口已经小而内聚，每一个客户端都使用了它的大部分。
- 只有一个客户端。如果出现了第二个需要不同的客户端，到时再拆分。
- 拆分会产生一堆单方法接口，它们的名字相比方法名本身没有增加任何信息。在 TypeScript 中，对于单个操作，一个函数类型往往更合适。
- 这些操作必须一起使用才是正确的（例如 `begin`、`commit` 和 `rollback`），把它们分开会让客户端误用它们。
- 远程 API，在那里每一个额外的接口都意味着又一个需要维护的端点、模式和版本。在那里，粗粒度的操作往往才是正确的选择；参见[远程外观](../远程外观/)。

## 应用该原则

1. **从客户端的一方去看。** 对于一个宽接口的每一个使用方，列出它实际调用的方法。清单相似的一簇簇客户端，就暗示了角色接口。
2. **以客户端所做的事情为角色命名**，例如 `StockReader` 或 `CycleCounting`，而不是以实现命名（`IInventoryServicePart2`）。
3. **尽可能让客户端拥有接口。** 在使用方旁边定义接口，是[依赖倒置原则](../依赖倒置原则/)的精髓，而有了结构化类型，它几乎不需要任何成本。
4. **如果更简单，就保留一个实现。** 隔离接口并不要求拆分类。只有当 SRP 也这么说时，才拆分类。
5. **谨慎地使用类型工具。** `Pick<InventoryService, "getStock">` 是一个快速的起点，也是重构中一个不错的步骤，不过一个具名的接口能更好地记录意图。
6. **适配你不拥有的东西。** 当一个第三方客户端库有着巨大的表面时，用一个[适配器模式](../适配器模式/)对象包装它，只暴露你的代码所需要的角色。这也让它变得可以替换。
7. **在需要的地方组合角色。** 一个确实需要两个角色的客户端，可以依赖于 `StockReader & StockReservations`。

## 误用与局限

- **接口爆炸。** 机械地为每个方法建一个接口，会产生什么也说明不了的名字，以及有十几个参数的构造函数。按角色而不是按方法进行隔离。
- **没有真实客户端的隔离。** 根据对未来使用方的猜测来拆分接口，是臆测性的设计。等待客户端显示出它们的需要。
- **把它与 SRP 混淆。** ISP 收窄了客户端所看到的东西。它本身并不会让实现变得内聚。一个实现了六个隔离良好的接口的类，仍然可能是一个[上帝对象](../上帝对象/)。
- **破坏原子性的协议。** 如果正确性依赖于一起调用两个操作，把它们放在不同的接口中，会招致客户端只调用其中一个而不调用另一个。
- **隐藏必要的信息。** 一个窄到客户端不得不把它转换为具体类型才能完成工作的接口，已经违背了它的目的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端不受它们不使用的操作的变化的影响 | 更多需要命名、查找和保持一致的接口类型 |
| 测试替身小而容易编写 | 当能力分散在许多角色中时，可发现性会受到影响 |
| 依赖关系记录了一个客户端实际需要的东西 | 构造函数可能需要为同一个对象接收好几个角色参数 |
| 由类型系统强制执行最小权限 | 选得不好的角色比一个宽接口更难修改 |
| 部分实现（缓存、只读副本）变得诚实 | 很容易做过头，为一切都产生一个单方法接口 |

核心矛盾在于一个方便、完整的接口与一个精确、最小的接口之间。一个宽接口很容易找到和使用，而每一个客户端都要为它的每一次改动付出代价。窄的角色接口保护了客户端，并让它们的需要变得明确，代价是更多的类型，以及对角色的更多思考。让客户端来做决定：当不同的使用方明显使用不同的子集时，就沿着那些线进行隔离。

## 相关模式

- [单一职责原则](../单一职责原则/)：实现一方的对应原则；ISP 拆分客户端所看到的东西，SRP 拆分模块所做的事情。
- [依赖倒置原则](../依赖倒置原则/)：由客户端拥有的抽象天然就是窄的，所以这两条原则相互加强。
- [里氏替换原则](../里氏替换原则/)：宽接口会迫使实现者抛出“不支持”，从而破坏可替换性。
- [适配器模式](../适配器模式/)：把一个大的第三方接口收窄为你的代码所需要的角色。
- [外观模式](../外观模式/)：为客户端简化一个子系统；ISP 则为一个特定的客户端收窄一个接口。
- [扩展接口模式](../扩展接口模式/)：一个组件暴露好几个独立的接口，客户端独立地发现和使用它们。
- [测试替身](../测试替身/)：小的角色接口让替身写起来轻而易举。
- [被拒绝的遗赠](../被拒绝的遗赠/)：一个实现者不想要它被给予的部分东西的坏味道，常常是由一个胖接口造成的。

## 参考文献与延伸阅读

- Robert C. Martin，“The Interface Segregation Principle”，*C++ Report*，1996 年。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 10 章“ISP: The Interface Segregation Principle”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，“The Principles of OOD”，butunclebob.com。<http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- Martin Fowler，“RoleInterface”，martinfowler.com。<https://martinfowler.com/bliki/RoleInterface.html>
- Martin Fowler，“HeaderInterface”，martinfowler.com。<https://martinfowler.com/bliki/HeaderInterface.html>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。讲解了把提炼接口作为一种为测试而打破依赖的方式。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。
- Wikipedia，“Interface segregation principle”。<https://en.wikipedia.org/wiki/Interface_segregation_principle>
