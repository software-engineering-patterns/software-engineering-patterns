---
title: 数据库会话状态
slug: 数据库会话状态
category: enterprise-application
kind: pattern
summary: 把用户的会话状态作为普通记录存储在应用程序数据库中，并在业务事务提交之前把它们标记为待处理。
aliases: []
tags:
  - poeaa
  - session-state
  - persistence
  - scalability
related:
  - 服务器会话状态
  - 客户端会话状态
  - 工作单元
  - 乐观离线锁
  - 悲观离线锁
  - 数据映射器
  - 仓储
  - 无共享架构
---
# 数据库会话状态

## 概要

数据库会话状态把一段进行中的对话数据保存在应用程序自己的数据库中，作为普通数据表中的普通数据行，而只在客户端保留一个会话或草稿标识符。服务器在每一个请求上从数据库读取它所需要的东西，并在响应之前把修改写回去，所以它在两次请求之间不在内存中持有任何东西。因为会话与已提交的数据住在一起，你必须防止待处理的数据被误认为真实的业务记录，并清理用户放弃的草稿。

## 意图

通过把会话数据存储在与它最终将要成为的业务数据相同的数据库中，让 Web 层和应用层保持无状态，并让进行中的工作变得持久和可查询。

## 问题

一家批发供应商让它的企业客户在一个网络门户上构建采购订单。一位采购员在周一开始一个订单，从目录中添加了四十个明细行，离开去开会，周二在另一台笔记本电脑上继续，并请一位同事在周三提交之前进行审查。与此同时，供应商的销售团队希望看到那些仍在构建中的大订单，以便他们可以打电话给客户谈谈批量折扣。

[客户端会话状态](../客户端会话状态/)无法容纳四十个明细行，不会随采购员转移到另一台笔记本电脑上，并且对销售团队是不可见的。[服务器会话状态](../服务器会话状态/)可以容纳这些明细行，但它住在一个有着 30 分钟空闲超时的缓存中，并把草稿作为一个不透明的大对象存储。同事无法打开它，销售团队无法查询它，而周一晚上的一次缓存驱逐会让采购员的工作丢失。

草稿订单看起来很像一个真实的订单。它有明细行、商品、数量和一位客户。它的天然归宿就是订单数据表。问题在于，一份草稿不是一个订单：它不能被拣货、开具发票、计入收入报表，也不能被允许永远预留库存。

## 背景与制约因素

- **无状态的服务器易于扩展。** 如果每一个请求都从数据库读取它的状态，任何实例都可以服务于任何请求。
- **有些会话很长并且很有价值。** 因为一次缓存驱逐或一次部署而丢失几个小时的工作是不可接受的。
- **其他人需要看到进行中的工作。** 同事、审批人、支持人员和分析都可能会查询草稿。
- **待处理的数据必须被隔离。** 已提交的业务记录有着规则、报表和下游的消费者，而草稿绝不能触发它们。
- **数据库已经是瓶颈了。** 在每一个请求上读取和写入会话数据，会给最昂贵的层级增加负载。
- **被放弃的会话会不断积累。** 没有清理的话，草稿数据行会无限地增长，并拖慢在真实数据表上的查询。

## 解决方案

把会话数据当作数据来对待。在每一个请求上，服务器从客户端获取会话标识符（常常是 URL 或 cookie 中的一个草稿 ID），从数据库加载相关的记录，应用修改，并把记录写回去。没有任何对象会在两次请求之间在内存中存活下来。

困难的部分在于待处理数据与已提交数据之间的边界。Fowler 描述了两种主要的方式：

- **在真实的数据表上设置一个待处理标记。** 给草稿所使用的数据表增加一个状态或 `is_pending` 列，以及一个会话标识符。提交完成业务事务的那个[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)时翻转这个标记。每一个只应当看到已提交数据的查询都必须按它进行过滤，而这很容易被遗忘；视图或行级策略会有所帮助。
- **单独的待处理数据表。** 把草稿保存在 `draft_orders` 和 `draft_order_lines` 中，使用相同的或更宽松的模式，并在提交时把它们复制到真实的数据表中。针对已提交数据的查询默认就是安全的，代价是重复的模式和一个复制步骤。

参与者有：

- **会话或草稿标识符**：客户端发送回来的键；它可以是一个数据库主键。
- **会话记录**：持有进行中状态的数据行，与标识符关联在一起。
- **映射器或仓储**：在每一个请求上加载和保存记录，常常是一个[数据映射器](../数据映射器/)或[仓储](../仓储/)。
- **提交步骤**：校验草稿，并在一个数据库事务中把它变成已提交的业务数据。
- **收割器**：一个删除或归档已过期草稿的定时作业。

## 结构

```mermaid
flowchart LR
    B[Browser] -- "draftId" --> W1[Web server A]
    B -- "draftId" --> W2[Web server B]
    W1 -- "load / save draft rows" --> DB[(Database)]
    W2 -- "load / save draft rows" --> DB
    DB --- D["purchase_orders (status = draft)"]
    DB --- C["purchase_orders (status = submitted)"]
    R[Reaper job] -- "delete expired drafts" --> DB
    Rep[Reports and fulfillment] -- "status = submitted only" --> DB
```

每一个请求都要经过数据库，所以任何 Web 服务器都可以服务于它。草稿订单与已提交的订单共享数据表，但通过状态被区分开来，而已提交数据的每一个消费者都按它进行过滤。收割器移除在一段设定的时间内没有人触碰过的草稿。

## 示例

这个示例使用待处理标记的方式：草稿住在 `purchase_orders` 中，带有 `status = 'draft'`。一个小小的 `Db` 接口代表一个 PostgreSQL 客户端。

```typescript
export interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface DraftLine { sku: string; quantity: number; unitPriceCents: number }
export interface DraftOrder {
  id: string;
  customerId: string;
  version: number;
  lines: DraftLine[];
  updatedAt: Date;
}

export class ConcurrentEditError extends Error {}

export class DraftOrderStore {
  constructor(private readonly db: Db, private readonly draftLifetimeDays = 14) {}

  async start(customerId: string, createdBy: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      `INSERT INTO purchase_orders (customer_id, created_by, status, version, updated_at)
       VALUES ($1, $2, 'draft', 1, now()) RETURNING id`,
      [customerId, createdBy],
    );
    return row.id;
  }

  async load(draftId: string, customerId: string): Promise<DraftOrder | undefined> {
    const [order] = await this.db.query<{ id: string; customer_id: string; version: number; updated_at: Date }>(
      `SELECT id, customer_id, version, updated_at FROM purchase_orders
       WHERE id = $1 AND customer_id = $2 AND status = 'draft'`,
      [draftId, customerId],
    );
    if (!order) return undefined;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      `SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY sku`,
      [draftId],
    );
    return {
      id: order.id,
      customerId: order.customer_id,
      version: order.version,
      updatedAt: order.updated_at,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    };
  }

  async setLine(draft: DraftOrder, line: DraftLine): Promise<number> {
    return this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ version: number }>(
        `UPDATE purchase_orders SET version = version + 1, updated_at = now()
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING version`,
        [draft.id, draft.version],
      );
      if (bumped.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      if (line.quantity === 0) {
        await tx.query(`DELETE FROM purchase_order_lines WHERE order_id = $1 AND sku = $2`, [draft.id, line.sku]);
      } else {
        await tx.query(
          `INSERT INTO purchase_order_lines (order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (order_id, sku) DO UPDATE SET quantity = EXCLUDED.quantity,
             unit_price_cents = EXCLUDED.unit_price_cents`,
          [draft.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      return bumped[0].version;
    });
  }

  async submit(draft: DraftOrder): Promise<void> {
    if (draft.lines.length === 0) throw new Error("Cannot submit an empty order");
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE purchase_orders SET status = 'submitted', submitted_at = now(), version = version + 1
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING id`,
        [draft.id, draft.version],
      );
      if (updated.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      await tx.query(`INSERT INTO outbox (topic, payload) VALUES ('order-submitted', $1)`, [
        JSON.stringify({ orderId: draft.id }),
      ]);
    });
  }

  async reapExpired(): Promise<number> {
    const removed = await this.db.query<{ id: string }>(
      `DELETE FROM purchase_orders
       WHERE status = 'draft' AND updated_at < now() - make_interval(days => $1)
       RETURNING id`,
      [this.draftLifetimeDays],
    );
    return removed.length; // lines go too, via ON DELETE CASCADE
  }
}
```

一个请求处理器加载草稿，应用一项修改，然后返回。内存中什么也不保留，所以下一个请求可以去往任何地方，而审查订单的同事看到的恰好就是采购员所保存的内容。

```typescript
declare const drafts: DraftOrderStore;
declare function currentCustomerId(request: Request): Promise<string>;
declare function priceFor(customerId: string, sku: string): Promise<number>;

export async function handleSetLine(request: Request, draftId: string): Promise<Response> {
  const customerId = await currentCustomerId(request);
  const draft = await drafts.load(draftId, customerId);
  if (!draft) return new Response("Draft not found", { status: 404 });

  const { sku, quantity, expectedVersion } = (await request.json()) as {
    sku: string; quantity: number; expectedVersion: number;
  };
  if (expectedVersion !== draft.version) return new Response("Draft changed; reload", { status: 409 });

  try {
    const version = await drafts.setLine(draft, { sku, quantity, unitPriceCents: await priceFor(customerId, sku) });
    return Response.json({ draftId, version });
  } catch (error) {
    if (error instanceof ConcurrentEditError) return new Response(error.message, { status: 409 });
    throw error;
  }
}

// Run hourly from a scheduler
export async function reapDrafts(): Promise<void> {
  const count = await drafts.reapExpired();
  console.info(`Removed ${count} expired draft orders`);
}
```

三个细节承载了这个设计。`version` 列是一个[乐观离线锁](../乐观离线锁/)，所以采购员和审查者无法悄无声息地覆盖彼此。提交是单个数据库事务，它翻转状态并写入一条发件箱消息，所以下游系统只会听到已提交的订单。而收割器防止被放弃的草稿在真实的数据表中堆积起来。

## 何时使用

- 进行中的工作存在时间很长，并且价值高到丢失它会激怒用户。
- 好几个人、好几台设备或者后台流程需要查看或继续同一份进行中的工作。
- 你想要无状态的应用服务器，而你没有一个共享的缓存，或者不想依赖于一个共享的缓存。
- 会话数据与它将要成为的已提交业务数据非常相似。
- 你需要对进行中的活动进行报表，例如被放弃的购物车或正在构建中的订单。

## 何时不使用

- 会话很短、很小，并且是私有的；[客户端会话状态](../客户端会话状态/)或[服务器会话状态](../服务器会话状态/)的代价要低得多。
- 每一个请求都会仅仅为了重建会话上下文而大量地访问数据库，而数据库已经是你的瓶颈了。
- 大多数会话是匿名的，并在几分钟之内被放弃，所以数据库被垃圾填满的速度快于一个收割器清理它的速度。
- 你针对已提交数据的查询数量众多，并分布在各个团队之中，而你无法可靠地让它们全部过滤掉待处理的数据行。改为使用单独的待处理数据表，或者另一个模式。
- 会话状态纯粹是表现性的，例如所选的标签页或排序顺序。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 应用服务器不持有任何状态，可以自由地扩展 | 每一个请求都要付出数据库读取和写入的代价 |
| 草稿能在重启、部署和长时间的离开中幸存下来 | 待处理的数据必须在所有地方与已提交的数据隔离开来 |
| 进行中的工作对同事、支持人员和报表都是可见的 | 被放弃的会话需要一个收割器，并会增加数据表的膨胀 |
| 复用现有的模式、映射器和备份 | 编辑者之间的并发需要显式的加锁 |
| 持久并且是事务性的，就像任何其他业务数据一样 | 模式的变化必须考虑到以旧形态存在的草稿 |

核心矛盾在于持久性与代价之间。把会话状态放在数据库中，让它与你的业务数据一样安全和可见，而这恰恰是漫长的、共享的、有价值的工作所需要的。它也让数据库要为每一位访客的每一次按键付出代价，并模糊了“有人正在考虑这件事”与“这件事已经发生了”之间的界线。当会话数量少、时间长、价值高时，这个模式会带来回报；当会话数量多、时间短、可以随时丢弃时，它就会变成一种负担。

## 实现要点

- **让待处理数据的隔离难以被遗忘。** 把只针对已提交数据的查询放在视图或行级安全策略之后，或者使用单独的待处理数据表。一个被遗忘的 `WHERE status = 'submitted'` 终将会为一份草稿开具发票。
- **谨慎地为草稿放宽约束。** 草稿常常是不完整的。在草稿需要的地方允许 null，并在提交步骤中以及用以状态为依据的检查约束来强制保证完整性。
- **限定访问范围。** 同时按标识符和所有者来加载草稿，就像 `load` 用 `customerId` 所做的那样，使一个被猜到的 ID 无法打开别人的草稿。
- **使用乐观锁。** 一个版本列能捕获来自两个标签页或两个人的并发编辑。只有当冲突频繁并且代价高昂时，才使用一个[悲观离线锁](../悲观离线锁/)。
- **为收割器建立索引。** 一个 `(status, updated_at)` 上的索引让清理保持廉价。
- **不要无限期地预留稀缺资源。** 如果一份草稿持有库存或一个时段，就给这项预留设置它自己的短期过期时间。
- **在有帮助的地方混合使用模式。** 常见的做法是把小小的表现状态保存在客户端或服务器内存中，而只把有价值的草稿保存在数据库中。

## 已知应用

- 把邮件草稿存储在服务器端、使其出现在每一台设备上的电子邮件客户端和网页邮件服务。
- 诸如 WordPress 之类的内容管理系统，它们把未发布的文章和修订版本作为数据行存储在与已发布文章相同的数据表中，通过一个状态列来区分。
- 带有已保存购物车和等待审批的请购单的企业对企业订购和采购门户。
- Django 的数据库会话后端把会话数据存储在一张数据表中，尽管是作为一个序列化的大对象；它介于这个模式与[服务器会话状态](../服务器会话状态/)之间。

## 相关模式

- [服务器会话状态](../服务器会话状态/)：把会话作为一个不透明的对象保存在服务器上；当没有其他人需要查询这些数据时选择它。
- [客户端会话状态](../客户端会话状态/)：把会话保存在客户端；对于小型的、私有的状态，这是代价最低的选择。
- [乐观离线锁](../乐观离线锁/)：检测跨越多个请求对同一份草稿进行的相互冲突的编辑。
- [悲观离线锁](../悲观离线锁/)：通过让一位编辑者认领草稿来防止冲突。
- [工作单元](../工作单元/)：提交步骤常常在一个工作单元中运行，以原子的方式把一份草稿变成已提交的记录。
- [数据映射器](../数据映射器/)：像加载和保存任何其他领域对象那样加载和保存会话记录。
- [仓储](../仓储/)：那些必须区分待处理数据与已提交数据的查询的天然归宿。
- [无共享架构](../无共享架构/)：这个模式所促成的无状态应用层，以数据库作为共享的组件。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 6 章，“Session State”，以及第 17 章，“Session State Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Database Session State”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/databaseSessionState.html>
- Martin Fowler，“Server Session State”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/serverSessionState.html>
- Martin Fowler，“Client Session State”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/clientSessionState.html>
- OWASP，“Session Management Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Django 文档，“How to use sessions”。<https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- Wikipedia，“Session (computer science)”。<https://en.wikipedia.org/wiki/Session_(computer_science)>
