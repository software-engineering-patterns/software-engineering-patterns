---
title: 隐式锁
slug: 隐式锁
category: enterprise-application
kind: pattern
summary: 让框架或一个层超类型自动地获取、检查和释放离线锁，使应用程序开发者无法忘记加锁。
aliases:
  - 自动加锁
  - 框架管理的加锁
  - Automatic Locking
  - Framework-Managed Locking
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - frameworks
related:
  - 乐观离线锁
  - 悲观离线锁
  - 粗粒度锁
  - 层超类型
  - 数据映射器
  - 工作单元
  - 装饰器模式
  - 作用域锁
---
# 隐式锁

## 概要

隐式锁把加锁的工作从应用代码中移出，放进框架中：映射器、工作单元或事务包装器。开发者编写普通的“加载这个、修改那个、保存”的代码，而基础设施会加上[乐观离线锁](../乐观离线锁/)的版本检查，或者获取和释放[悲观离线锁](../悲观离线锁/)的锁。一个加锁方案的好坏取决于它最薄弱的那条代码路径，而隐式锁确保了没有任何代码路径会跳过它。

## 别名

自动加锁、框架管理的加锁。当你声明一个版本属性时，大多数对象关系映射工具就实现了它的乐观的那一半。

## 意图

通过让框架或一个共同的超类型在每一个相关的操作上应用锁，而不是信任每一位开发者在每一条代码路径上都记得这样做，使离线并发控制变得可靠。

## 问题

一个订单履约团队为发货计划采用了[悲观离线锁](../悲观离线锁/)，仓库计划员会长时间地编辑这些计划。锁管理器能正常工作。麻烦在于使用它的代码。“编辑计划”界面会获取锁。六个月后由另一位开发者编写的“重新分配承运商”端点，直接通过映射器加载计划并保存它，从不接触锁管理器。一个合并货物的批处理作业也是如此。释放路径也很脆弱：在获取和释放之间的一个异常会让锁悬而未决，直到它超时，而计划员会打电话给客服，询问为什么一个计划整个下午都处于“被 Dana 锁定”的状态。

乐观的一方也有同样的弱点。一条为了修复一个缺陷而匆忙添加的、没有 `AND version = $n` 子句的手写 `UPDATE` 语句，就重新打开了代码库其余部分小心关闭的丢失更新漏洞。

PoEAA 中支持这个模式的论证很简单：一个依赖于开发者记得加锁的加锁方案，就是一个有漏洞的方案，而这些漏洞会产生那些罕见的、难以重现的、没有人能追查出来的数据损坏缺陷。问题不在于锁的设计；而在于应用锁是可选的。

## 背景与制约因素

- **加锁必须是普遍的才能起作用。** 一条不受保护的路径就足以丢失更新，或者让两个写者都进来。
- **开发者会忘记。** 尤其是在新的端点、批处理作业以及在压力下编写的缺陷修复中。
- **加锁代码是样板代码。** 获取、检查、释放以及处理失败在各处看起来都一样，而这恰恰是框架的用武之地。
- **有些决定仍然属于应用程序。** 锁定什么、使用哪种锁类型，以及如何呈现一次冲突，都是业务上的选择。
- **隐藏的行为可能会令人意外。** 在代码中不可见却出现了的锁，可能会让没有预料到它们的开发者感到困惑。
- **释放必须得到保证。** 锁必须在提交、回滚以及两者之间的每一个异常时都被释放。

## 解决方案

把加锁逻辑放在每一个相关操作本来就会经过的地方，并让它在那里不可避免。

对于**乐观**锁，那个地方是映射器层。一个映射器的[层超类型](../层超类型/)（或者 ORM 的元数据）会给每一条 `UPDATE` 和 `DELETE` 加上版本，递增它，并在没有数据行匹配时引发一个并发异常。[工作单元](../工作单元/)还可以额外检查那些被读取了但没有被修改的对象的版本。应用代码从不编写版本检查。

对于**悲观**锁，包装映射器，使加载一个用于编辑的对象时先获取锁。Fowler 的例子是一个 `LockingMapper`，它装饰一个常规的映射器，并在委托之前于它的 `find` 方法中获取一个排他读锁。把它与一个业务事务包装器配对，后者在业务事务结束时，无论结果如何，都释放会话所持有的每一把锁。这样，常见的情况就完全不需要任何加锁代码。

保持显式的是设计：哪些对象是可加锁的，一个类型使用的是乐观、悲观还是[粗粒度锁](../粗粒度锁/)语义，以及冲突如何到达用户。隐式锁自动化的是机制，而不是策略。不过，隐式并不意味着不可见：开发者仍然需要知道一次查找可能会抛出“已被他人锁定”，并且必须处理它。

参与者：

- **加锁映射器**：一个围绕数据访问的[装饰器模式](../装饰器模式/)或超类型，它在每一项操作上获取或检查锁。
- **锁管理器**：悲观锁所使用的离线锁存储。
- **业务事务包装器**：启动业务事务，并在完成时释放会话所拥有的所有锁。
- **感知版本的超类型**：为乐观锁给更新和删除加上版本检查。
- **应用代码**：正常地加载和保存对象，并处理锁异常。

## 结构

```mermaid
classDiagram
    class Mapper~T~ {
        <<interface>>
        +find(id) Promise~T~
        +update(entity) Promise~void~
    }
    class ShipmentPlanMapper {
        +find(id)
        +update(entity)
    }
    class LockingMapper~T~ {
        -inner Mapper~T~
        -locks LockManager
        -session Session
        +find(id)
        +update(entity)
    }
    class LockManager {
        +acquire(type, id, owner)
        +assertHeld(type, id, owner)
        +releaseAll(owner)
    }
    class BusinessTransaction {
        +run(work)
    }
    Mapper <|.. ShipmentPlanMapper
    Mapper <|.. LockingMapper
    LockingMapper o-- Mapper : decorates
    LockingMapper --> LockManager
    BusinessTransaction --> LockManager : releaseAll on finish
```

应用程序向一个注册表请求“发货计划映射器”，并收到一个包裹在真实映射器之外的 `LockingMapper`。每一次 `find` 都在加载之前获取锁；每一次 `update` 都验证锁仍然被持有。`BusinessTransaction.run` 保证释放。

## 示例

一个发货计划服务，带有由一个映射器装饰器隐式应用的悲观离线锁，以及由一个映射器超类型隐式应用的乐观版本检查。

```typescript
// locking.ts
export interface Session { id: string; userName: string }

export interface LockManager {
  acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void>;
  assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void>;
  releaseAll(ownerId: string): Promise<void>;
}

export interface Mapper<T extends { id: string }> {
  readonly entityType: string;
  find(id: string): Promise<T>;
  update(entity: T): Promise<void>;
}

/** Decorates any mapper so that loading acquires the lock and saving verifies it. */
export class LockingMapper<T extends { id: string }> implements Mapper<T> {
  constructor(
    private readonly inner: Mapper<T>,
    private readonly locks: LockManager,
    private readonly session: Session,
  ) {}

  get entityType(): string {
    return this.inner.entityType;
  }

  async find(id: string): Promise<T> {
    await this.locks.acquire(this.entityType, id, this.session.id, this.session.userName); // lock before load
    return this.inner.find(id);
  }

  async update(entity: T): Promise<void> {
    await this.locks.assertHeld(this.entityType, entity.id, this.session.id);
    await this.inner.update(entity);
  }
}

/** Runs one business transaction; locks are always released at the end. */
export class BusinessTransaction {
  constructor(private readonly locks: LockManager, private readonly session: Session) {}

  async run<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } finally {
      await this.locks.releaseAll(this.session.id);
    }
  }
}
```

乐观的一方住在一个映射器超类型中。子类描述列；超类型编写版本检查，使任何子类都无法忘记它。

```typescript
// versioned-mapper.ts
import { Mapper } from "./locking.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export class ConcurrencyConflict extends Error {}

export abstract class VersionedMapper<T extends { id: string; version: number }> implements Mapper<T> {
  abstract readonly entityType: string;
  protected abstract readonly table: string;
  protected abstract columns(entity: T): Record<string, unknown>;
  protected abstract fromRow(row: Record<string, unknown>): T;

  constructor(protected readonly db: Db) {}

  async find(id: string): Promise<T> {
    const { rows } = await this.db.query<Record<string, unknown>>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    if (!rows[0]) throw new Error(`${this.entityType} ${id} not found`);
    return this.fromRow(rows[0]);
  }

  async update(entity: T): Promise<void> {
    const cols = Object.entries(this.columns(entity));
    const assignments = cols.map(([name], i) => `${name} = $${i + 1}`).join(", ");
    const n = cols.length;
    const res = await this.db.query(
      `UPDATE ${this.table} SET ${assignments}, version = version + 1 WHERE id = $${n + 1} AND version = $${n + 2}`,
      [...cols.map(([, v]) => v), entity.id, entity.version],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict(`${this.entityType} ${entity.id} was changed by someone else`);
    entity.version += 1;
  }
}

// shipment-plan-mapper.ts
import { VersionedMapper } from "./versioned-mapper.js";

export interface ShipmentPlan { id: string; version: number; carrier: string; departureDate: string; palletCount: number }

export class ShipmentPlanMapper extends VersionedMapper<ShipmentPlan> {
  readonly entityType = "shipment_plan";
  protected readonly table = "shipment_plans";

  protected columns(p: ShipmentPlan) {
    return { carrier: p.carrier, departure_date: p.departureDate, pallet_count: p.palletCount };
  }

  protected fromRow(r: Record<string, unknown>): ShipmentPlan {
    return {
      id: String(r.id),
      version: Number(r.version),
      carrier: String(r.carrier),
      departureDate: String(r.departure_date),
      palletCount: Number(r.pallet_count),
    };
  }
}
```

连接工作每个请求进行一次，而应用代码中完全不包含任何加锁调用：

```typescript
// request-scope.ts
import { BusinessTransaction, LockingMapper, LockManager, Mapper, Session } from "./locking.js";
import { Db } from "./versioned-mapper.js";
import { ShipmentPlan, ShipmentPlanMapper } from "./shipment-plan-mapper.js";

export function createRequestScope(db: Db, locks: LockManager, session: Session) {
  const plans: Mapper<ShipmentPlan> = new LockingMapper(new ShipmentPlanMapper(db), locks, session);
  return { plans, tx: new BusinessTransaction(locks, session) };
}

// reassign-carrier.ts: the endpoint that used to skip locking
export async function reassignCarrier(
  scope: ReturnType<typeof createRequestScope>,
  planId: string,
  carrier: string,
): Promise<ShipmentPlan> {
  return scope.tx.run(async () => {
    const plan = await scope.plans.find(planId); // lock acquired here, implicitly
    plan.carrier = carrier;
    await scope.plans.update(plan); // lock verified and version checked, implicitly
    return plan;
  }); // all locks released here, even on error
}
```

新的端点和批处理作业得到了与原来的编辑界面相同的保护，因为访问一个 `ShipmentPlan` 的唯一途径就是经过一个会加锁的映射器。如果另一位计划员持有这个计划，`find` 会抛出锁管理器的“已被锁定”错误，而 HTTP 层会把它转换为一个带有持有者姓名的 409 响应。

## 何时使用

- 你在任何地方使用了离线锁，并且不止一位开发者或一条代码路径会触及被锁定的数据。
- 你的应用程序有一个清晰的数据访问层（映射器、仓储、一个 ORM），所有的加载和保存都经过它。
- 锁必须被可靠地释放，包括在异常和超时的情况下。
- 你在构建一个框架或平台，其他团队会在其上编写业务代码。
- 一次审计或事故已经发现了一条绕过加锁的代码路径。

## 何时不使用

- 加锁的决定因用例而差异巨大，以至于一个通用的包装器对每一次调用都需要一个标志。让机制保持共享，但显式地调用它。
- 有些读取不能加锁（报表、搜索结果、仪表盘），而你的数据访问层无法把它们与编辑区分开来。为编辑锁定每一次读取会无缘无故地阻塞用户；先提供单独的只读映射器或查询路径。
- 没有单一的数据访问路径（原始 SQL 散布在许多地方，好几个服务写入同样的数据表）。先修复这一点，否则隐式锁只能覆盖系统的一部分。
- 一个只有一位开发者和一个编辑界面的小型应用程序，在那里一次显式的加锁调用比基础设施更清晰。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有任何代码路径会忘记加锁。 | 加锁变得不那么可见，这可能会让开发者感到意外。 |
| 在每一种结果下锁都会被可靠地释放。 | 通用的包装器可能会锁定超出需要的东西，例如在只读视图上。 |
| 消除了重复的加锁样板代码。 | 要求所有的数据访问都经过框架。 |
| 策略只定义一次，并被统一地应用。 | 调试“为什么这个被锁定了？”意味着要理解框架。 |
| 新的端点和作业默认就是安全的。 | 不决定锁定什么；糟糕的锁设计也会被同样忠实地自动化。 |

核心矛盾在于默认安全与可见性之间。让加锁变得隐式，关闭了那些来自人的健忘的漏洞，而这些在实践中是最常见的漏洞。代价是加锁现在发生在业务代码的读者看不到的地方，所以一位在循环中调用 `find` 来生成报表的开发者，可能会惊讶地发现自己持有两百把锁。好的实现让机制保持隐式，而让策略保持显式：可加锁的类型被声明出来，只读路径被清晰地分开，而锁异常被记录在数据访问接口的文档中。

## 实现要点

- **把为编辑而加载与为查看而加载分开。** 提供 `findForEdit`（加锁）和 `findForView`（不加锁），或者不同的映射器，使报表不会获取锁。
- **总是在 `finally` 中释放。** 业务事务包装器是合适的地方，这很像[作用域锁](../作用域锁/)把进程内的锁与作用域的退出绑定在一起。还要在会话过期和登出时释放。
- **每一次都先加锁再加载。** 一个先委托再加锁的装饰器，会重新引入悲观锁正是为了防止而存在的那种竞争。
- **也要隐式地应用组锁。** 使用一个[粗粒度锁](../粗粒度锁/)时，加锁映射器应当把任何成员解析到它的根并锁定根，使调用者永远不必知道组的边界。
- **拦截器是可行的。** 在带有方法拦截的框架中，一个[拦截器模式](../拦截器模式/)或者围绕仓储方法的[面向切面编程](https://en.wikipedia.org/wiki/Aspect-oriented_programming)通知可以应用锁。让规则保持足够简单，使人们可以预测它。
- **按类型选择策略。** 一个把实体类型映射到乐观、悲观或不加锁的注册表，让策略保持在一个地方，这接近于[策略化锁](../策略化锁/)的思想。
- **测试绕过的情况。** 编写一个测试，它尝试通过正常的应用路径更新一个实体，而事先没有为编辑而加载它，并断言它会失败。

## 已知应用

- Jakarta Persistence（JPA）和 Hibernate：声明一个 `@Version` 属性会让提供者为每一次更新和删除加上版本检查，而无需应用代码。
- Entity Framework Core：被配置为并发令牌的属性会在 `SaveChanges` 中被自动检查。
- Ruby on Rails：添加一个 `lock_version` 列会为该模型的每一次保存启用乐观锁。
- Hibernate 和 JPA 还允许一次查询或 `find` 请求一种悲观锁模式，提供者会把它转换为 `SELECT ... FOR UPDATE`（一个系统事务锁，而不是一个离线锁）。

## 相关模式

- [乐观离线锁](../乐观离线锁/)：隐式锁最常自动化的版本检查机制。
- [悲观离线锁](../悲观离线锁/)：隐式锁包装在映射器周围的锁管理器机制。
- [粗粒度锁](../粗粒度锁/)：组锁在被隐式应用时最容易做对。
- [层超类型](../层超类型/)：一个只需编写一次版本检查的共同基类。
- [数据映射器](../数据映射器/)：一个加锁装饰器所包装的数据访问层。
- [工作单元](../工作单元/)：在提交时运行隐式的版本检查，并标记业务事务的边界。
- [装饰器模式](../装饰器模式/)：一个加锁映射器背后的结构型模式。
- [作用域锁](../作用域锁/)：保证在一个作用域结束时释放的进程内对应物。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 16 章“Offline Concurrency Patterns”，David Rice 在其中描述了隐式锁。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Implicit Lock”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/implicitLock.html>
- Jakarta EE，“Jakarta Persistence 3.1”规范，涵盖了版本属性和锁模式。<https://jakarta.ee/specifications/persistence/3.1/>
- Hibernate ORM 用户指南，“Locking”。<https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft，“Handling Concurrency Conflicts”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API，“ActiveRecord::Locking::Optimistic”。<https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。定义了装饰器模式，即一个加锁映射器的结构。
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。描述了作用域锁定和策略化锁定。
- Wikipedia，“Optimistic concurrency control”。<https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
