---
title: 标识字段
slug: 标识字段
category: enterprise-application
kind: pattern
summary: 在每一个内存中的对象里存储数据库主键，使对象始终知道它属于哪一行。
aliases:
  - 主键字段
  - Primary Key Field
tags:
  - persistence
  - object-relational-mapping
  - identity
  - databases
  - orm
related:
  - 标识映射
  - 外键映射
  - 实体
  - 值对象
  - 嵌入值
  - 数据映射器
  - 层超类型
  - 工作单元
---
# 标识字段

## 概要

标识字段是领域对象上的一个字段，它持有该对象所来自的、或者将要被保存到的那条数据库数据行的[主键](https://en.wikipedia.org/wiki/Primary_key)。它是两种身份概念之间的桥梁：内存中的引用身份与数据库中的键身份。这个模式很小；而围绕着它的决策（使用哪个键、什么类型、由谁生成以及何时生成）塑造了你的持久化层的其余部分。

## 别名

主键字段（Primary Key Field）。对象关系映射（ORM）库通常称它为“id 属性”或“键属性”。

## 意图

让每一个持久化对象携带足够的信息来查找、更新和引用它的数据行，使保存、加载和链接对象都毫无歧义。

## 问题

内存中的一个对象是通过它的引用来标识的：两个变量要么指向同一个对象，要么不是。关系数据库中的一行是通过它的键来标识的。当你把一行数据加载到一个对象中、修改这个对象、然后保存它时，保存操作必须知道要更新哪一行。当一个订单在内存中引用一位客户时，保存这个订单必须知道要把哪个键写入 `orders.customer_id`。如果没有把键存储在某个地方，持久化代码就无从下手。

存储它很容易。选择它则不然。设想一家商店因为“电子邮件是唯一的”而以电子邮件地址作为客户的键。然后一位客户修改了她的电子邮件。每一个存储了旧电子邮件的订单、会话、评价和分析事件都必须被更新，而导出到仓储系统的数据早已使用了旧的那个。或者设想一家依靠数据库在插入时生成键的商店：一个在内存中创建的订单在被保存之前没有 ID，所以它无法被放进一个[标识映射](../标识映射/)，无法被与它一起创建的订单明细行所引用，而 API 也要等到一次往返之后才能返回它的 ID。

## 背景与制约因素

- **数据行需要稳定的键。** 一个会变化的键，会迫使每一张引用它的表和每一个引用它的系统进行级联更新。
- **有意义的键很诱人。** 订单编号、电子邮件地址和商品代码看起来已经是唯一的了，但业务含义往往会发生变化。
- **生成必须在某个地方进行。** 数据库（自增、序列）、应用程序（[通用唯一标识符](https://en.wikipedia.org/wiki/Universally_unique_identifier)，即 UUID），或者一种混合方案。
- **新对象需要尽早拥有身份。** 当 ID 在插入之前就已存在时，一个[工作单元](../工作单元/)和一个标识映射的效果最好。
- **键的大小和顺序会影响性能。** 随机的 128 位键会让 B 树索引变得碎片化；顺序的 64 位整数很紧凑，但会暴露行数，并且需要协调。
- **有些表有复合键。** 连接表和从属数据行常常以两个或更多的列作为键。

## 解决方案

为每一个持久化类增加一个持有数据行主键的字段。映射器在加载时读取它，在插入时写入它，并在更新或删除时把它用在 `WHERE` 子句中。然后有意识地作出四个决策：

1. **有意义的键还是无意义的键。** 一个[自然键](https://en.wikipedia.org/wiki/Natural_key)带有业务含义（一个电子邮件、一个 ISBN）。一个[代理键](https://en.wikipedia.org/wiki/Surrogate_key)没有任何含义，只是为了标识数据行而存在。对于身份，优先选择代理键，并用单独的唯一约束来保证自然的唯一性，使业务数据可以在不触及身份的情况下发生变化。
2. **简单键还是复合键。** 对于映射器、标识映射和外键来说，单个列是最简单的。复合键适合连接表以及只存在于一个父数据行内部的数据行，例如订单 42 的第 3 个明细行；用一个小小的键对象来表示它们。
3. **键的类型。** 64 位整数紧凑而快速。UUID 可以在任何地方生成，而无需协调。按时间排序的 UUID（RFC 9562 中的第 7 版）保留了整数的大部分索引局部性。
4. **由谁生成，以及何时生成。** 数据库生成的键只在插入之后才会到来。应用程序生成的键从构造时就存在。[Hi/Lo 算法](https://en.wikipedia.org/wiki/Hi/Lo_algorithm)是一种混合方案：应用程序从数据库预留一批整数，并在本地把它们分发出去。

参与者有：

- **实体**：带有标识字段的领域对象。用领域驱动设计的术语来说，这正是让它成为一个[实体](../实体/)而不是一个[值对象](../值对象/)的东西。
- **键**：一个基本类型、一个品牌类型，或者用于复合键的一个键对象。
- **键生成器**：数据库、一个序列、一个 UUID 函数或一个 hi/lo 分配器。
- **映射器**：读取和写入键，并把它用于更新、删除和标识映射的查找。

标识字段是好几个相邻模式的基础。[外键映射](../外键映射/)存储另一个对象的标识字段来表示一个引用。[标识映射](../标识映射/)以它为索引来存放已加载的对象。[嵌入值](../嵌入值/)则是相反的情形：一个存储在其所有者的数据行中、没有自己的标识字段的对象。

## 结构

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +equals(other) boolean
    }
    class Order {
        +id: OrderId
        +customerId: CustomerId
        +lines: OrderLine[]
    }
    class OrderLine {
        +key: OrderLineKey
        +sku: string
        +quantity: number
    }
    class OrderLineKey {
        +orderId: OrderId
        +lineNo: number
    }
    Entity <|-- Order
    Order *-- OrderLine
    OrderLine --> OrderLineKey
```

一个[层超类型](../层超类型/)为每一个实体持有标识字段以及基于身份的相等性。`Order` 使用一个在应用程序中生成的简单代理键。`OrderLine` 是一个从属数据行，带有一个由其父对象的 ID 和一个明细行号组成的复合键。`customerId` 字段是一个外键映射，它引用另一个实体的标识字段。

## 示例

品牌字符串类型可以防止在期望 `CustomerId` 的地方传入一个 `OrderId`，而运行时代价为零。键在应用程序中以按时间排序的 UUID 的形式生成，所以每一个对象从它被构造的那一刻起就拥有它的 ID。

```typescript
// ids.ts
declare const brand: unique symbol;
type Id<Tag extends string> = string & { readonly [brand]: Tag };

export type OrderId = Id<"Order">;
export type CustomerId = Id<"Customer">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Time-ordered UUID (version 7, RFC 9562): 48-bit Unix milliseconds, then random bits.
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseId<T extends string>(kind: string, raw: string): T {
  if (!UUID_PATTERN.test(raw)) throw new Error(`Invalid ${kind} id: ${raw}`);
  return raw as T;
}

export const OrderId = {
  next: (): OrderId => uuidv7() as OrderId,
  parse: (raw: string): OrderId => parseId<OrderId>("order", raw),
};

export const CustomerId = {
  parse: (raw: string): CustomerId => parseId<CustomerId>("customer", raw),
};
```

一个层超类型给每一个实体提供了它的标识字段以及基于身份的相等性。订单明细行有一个由一个小小的值对象表示的复合键。

```typescript
// domain.ts
import { OrderId, type CustomerId } from "./ids";

export abstract class Entity<TId> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId>): boolean {
    return other.constructor === this.constructor && this.idEquals(other.id);
  }

  protected idEquals(otherId: TId): boolean {
    return this.id === otherId;
  }
}

export class OrderLineKey {
  constructor(readonly orderId: OrderId, readonly lineNo: number) {}
  equals(other: OrderLineKey): boolean {
    return this.orderId === other.orderId && this.lineNo === other.lineNo;
  }
  toString(): string {
    return `${this.orderId}#${this.lineNo}`; // handy as an identity map key
  }
}

export class OrderLine extends Entity<OrderLineKey> {
  constructor(key: OrderLineKey, readonly sku: string, readonly quantity: number) {
    super(key);
  }
  protected override idEquals(otherId: OrderLineKey): boolean {
    return this.id.equals(otherId);
  }
}

export class Order extends Entity<OrderId> {
  private readonly lines: OrderLine[] = [];

  private constructor(id: OrderId, readonly customerId: CustomerId) {
    super(id);
  }

  static create(customerId: CustomerId): Order {
    return new Order(OrderId.next(), customerId); // id exists before any insert
  }

  static load(id: OrderId, customerId: CustomerId, lines: OrderLine[]): Order {
    const order = new Order(id, customerId);
    order.lines.push(...lines);
    return order;
  }

  addLine(sku: string, quantity: number): OrderLine {
    const line = new OrderLine(new OrderLineKey(this.id, this.lines.length + 1), sku, quantity);
    this.lines.push(line);
    return line;
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }
}
```

映射器显式地写入键。因为 ID 预先就存在，订单及其明细行可以在一个批次中被插入，而无需读回生成的值。

```typescript
// order-mapper.ts
import { CustomerId, OrderId } from "./ids";
import { Order, OrderLine, OrderLineKey } from "./domain";

interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async insert(order: Order): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [order.id, order.customerId]);
    for (const line of order.orderLines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, line_no, sku, quantity) VALUES ($1, $2, $3, $4)",
        [line.id.orderId, line.id.lineNo, line.sku, line.quantity],
      );
    }
  }

  async findById(id: OrderId): Promise<Order | null> {
    const [row] = await this.db.query<{ customer_id: string }>("SELECT customer_id FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lineRows = await this.db.query<{ line_no: number; sku: string; quantity: number }>(
      "SELECT line_no, sku, quantity FROM order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    const lines = lineRows.map((l) => new OrderLine(new OrderLineKey(id, l.line_no), l.sku, l.quantity));
    return Order.load(id, CustomerId.parse(row.customer_id), lines);
  }
}

// Usage
async function placeOrder(mapper: OrderMapper, rawCustomerId: string) {
  const order = Order.create(CustomerId.parse(rawCustomerId));
  order.addLine("SKU-BLUE-KETTLE", 1);
  order.addLine("SKU-TEA-SAMPLER", 3);
  await mapper.insert(order);
  return order.id; // known before the insert, safe to return to the client
}
```

模式这一边很朴素：`orders.id` 是一个 `uuid` 主键，`order_lines` 有复合主键 `(order_id, line_no)` 以及一个指向 `orders` 的外键，而任何自然标识符，例如面向客户的订单编号，都有它自己的唯一约束。

## 何时使用

- 每一个作为实体的持久化对象：任何你会通过身份来更新、删除或引用的东西。
- 你使用一个[数据映射器](../数据映射器/)或[工作单元](../工作单元/)，并且需要一种可靠的方式把对象与数据行对应起来。
- 你维护着一个[标识映射](../标识映射/)，它需要一个键来索引对象。
- 对象会被跨越数据表、服务、URL 或消息来引用，而这些引用必须在多年之内保持有效。

## 何时不使用

- 对于诸如金额、地址或日期范围之类的值对象。它们由它们的属性来定义；用[嵌入值](../嵌入值/)或[序列化大对象](../序列化大对象/)来存储它们，并且不要给它们 ID。
- 当业务值可能发生变化时（电子邮件、电话号码、商品代码），不要把一个有意义的自然键暴露为标识字段。把它作为一个带有唯一约束的普通属性。
- 当顺序整数 ID 会泄露业务量、或者让人可以枚举其他客户的记录时，不要在公开的 URL 中使用它们。使用一个随机的或不透明的公开标识符。
- 在从不更新数据行的纯读模型和报表中。一个 ID 列也许仍然有用，但没有需要管理的身份。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对象与数据行之间有一个毫无歧义的链接，用于更新和删除 | 把一个数据库概念放进了每一个领域对象 |
| 使标识映射、外键映射和缓存成为可能 | 糟糕的键选择（有意义的、可变的）撤销起来代价高昂 |
| 应用程序生成的键让对象在插入之前就拥有身份 | 随机的 UUID 更大，并且可能让索引变得碎片化 |
| 代理键让业务数据可以自由地变化 | 代理键需要单独的唯一约束来保证自然的唯一性 |
| 复合键对象如实地对从属数据行进行建模 | 复合键让映射器、外键和标识映射变得复杂 |

核心矛盾在于含义与稳定性之间。有含义的键在当下很方便：它们可读，它们兼作业务标识符，并且不需要生成器。它们也把身份与终究会发生变化的业务事实捆绑在了一起。无意义的代理键在一开始要多付出一点代价（一个生成器、一个额外的唯一约束），并且永远不需要改变。第二个矛盾在于数据库生成的键与应用程序生成的键之间：数据库无需任何考虑就能保证唯一性，而应用程序能更早地获得身份并避免往返。对于大多数新系统来说，一个由应用程序生成的、按时间排序的代理键是务实的默认选择。

## 实现要点

- **把 ID 视为不可变的。** 在构造之后让这个字段成为只读的。修改一个 ID 就是一个新对象。
- **使用带类型的 ID。** 品牌类型或者小小的包装类能在编译时捕获“在需要订单 ID 的地方传入了一个客户 ID”。
- **决定如何检测“新”。** 对于数据库生成的键，一个为空的 ID 常常意味着“尚未插入”。对于应用程序生成的键，要单独地追踪是否为新，例如通过[工作单元](../工作单元/)。
- **注意索引局部性。** 随机的第 4 版 UUID 会把插入分散到整棵 B 树中；按时间排序的方案，例如第 7 版 UUID 或 [Snowflake ID](https://en.wikipedia.org/wiki/Snowflake_ID)，会让最近的插入聚集在一起。
- **键的唯一性范围。** 每张表内唯一的键是常态。在整个数据库（或系统）范围内唯一的键，可以简化标识映射、审计日志以及来自多个数据源的数据合并。
- **让相等性保持诚实。** 两个类型和 ID 都相同的实体就是同一个实体。带有数据库生成的键的未保存实体还没有 ID，所以要通过引用来比较它们。

## 已知应用

- JPA 和 Hibernate 用 `@Id` 来标记标识字段，支持诸如标识列、序列和基于表的分配器之类的生成策略，并用 `@EmbeddedId` 或 `@IdClass` 来对复合键进行建模。
- Entity Framework Core 按照约定把一个名为 `Id`（或 `<Type>Id`）的属性当作键，并支持复合键和值生成策略，包括 SQL Server 上的 hi/lo。
- Ruby on Rails 的 Active Record 默认使用一个 `id` 列，并在最近的版本中支持复合主键。
- PostgreSQL 为数据库生成的键提供了标识列和序列，并为应用程序生成的键提供了一个 `uuid` 类型。

## 相关模式

- [标识映射](../标识映射/)：以标识字段为索引存放已加载的对象，以保证每一行一个对象。
- [外键映射](../外键映射/)：通过存储另一个对象的标识字段来表示一个引用。
- [实体](../实体/)：标识字段在持久化中所实现的那个领域驱动设计概念。
- [值对象](../值对象/)：相反的那一类对象，由属性来定义，并且在存储时没有标识字段。
- [嵌入值](../嵌入值/)：把一个值对象映射到它的所有者的数据行中，没有它自己的键。
- [层超类型](../层超类型/)：标识字段和基于身份的相等性的一个自然归宿。
- [数据映射器](../数据映射器/)：读取和写入键，并用它来确定更新和删除的目标。
- [工作单元](../工作单元/)：受益于在插入之前就存在的键，使新对象可以相互引用。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 12 章定义了标识字段，并讨论了有意义的键与无意义的键、复合键以及键的生成。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Identity Field”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/identityField.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。实体与身份。<https://www.domainlanguage.com/ddd/>
- K. Davis、B. Peabody 和 P. Leach，“Universally Unique IDentifiers (UUIDs)”，RFC 9562，IETF，2024 年。定义了第 7 版 UUID。<https://www.rfc-editor.org/rfc/rfc9562>
- Microsoft，“Keys”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/keys>
- Microsoft，“Generated Values”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties>
- Hibernate ORM 用户指南，关于标识符和生成器的章节。<https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia，“Surrogate key”。<https://en.wikipedia.org/wiki/Surrogate_key>
- Wikipedia，“Hi/Lo algorithm”。<https://en.wikipedia.org/wiki/Hi/Lo_algorithm>
