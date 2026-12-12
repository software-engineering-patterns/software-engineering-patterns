---
title: 多租户
slug: 多租户
category: architecture
kind: pattern
summary: 用一个应用程序的一次部署来服务许多个客户组织，共享基础设施，同时让每一个租户的数据、配置和性能保持隔离。
aliases:
  - 多租户架构
  - Multi-tenant architecture
  - Multi-tenancy
tags:
  - saas
  - isolation
  - data
  - cloud
related:
  - 部署标记
  - 分片
  - 基于单元的架构
  - 吵闹的邻居
  - 节流
  - 舱壁
  - 联合身份
  - 混洗分片
---
# 多租户

## 概要

一个多租户应用程序用共享的代码和共享的基础设施来服务许多个客户，称为租户，同时让每一个租户都感觉好像自己独占了整个系统。核心的设计决策在于共享*多少*：从一个在每一行上都带有租户列的数据库，到每个租户一个数据库，再到每个租户一整套技术栈。每朝共享的方向迈进一步，都会降低成本和运维工作量；每朝分离的方向迈进一步，都会加强隔离以及按租户的灵活性。

## 别名

多租户架构（Multi-tenant architecture）、多租户（Multi-tenancy）。与之相反的情况，即每个客户一次部署，通常被称为单租户。

## 意图

用一个代码库和一套运维流程，经济地为许多组织运行同一个产品，同时不让任何一个租户看到、拖慢或破坏另一个租户的数据和体验。

## 问题

一家小公司向会计师事务所销售发票软件。它的头十个客户每一个都有自己的服务器、自己的数据库以及一份应用程序的副本，全都是手工配置的。这行得通，而且推理起来很简单。

到了 400 个客户时，这就行不通了。一次安全修复意味着 400 次部署，其中有些会以因客户而异的方式失败，因为各个副本已经出现了偏差。大多数服务器的利用率只有 3%，但每一台仍然要花钱。接纳一家新的事务所需要一位支持工程师花上半天时间。跨客户的报表，无论是为了计费还是产品分析，都意味着要查询 400 个数据库。

显而易见的修正方法，即一个共享的部署，提出了团队从未需要回答过的新问题。每一个查询如何知道它可以返回哪一家事务所的发票，而当一位开发者第一次忘记加上筛选条件时会发生什么？是什么阻止一家事务所的年终批量导入让应用程序对其他所有人都变慢？你如何为一个合同要求有自己数据库的大型企业客户提供这样的数据库，而又不必维护两个产品？当一家事务所误删了某些东西之后，你如何恢复它的数据，而又不必让所有人都回滚？

## 背景与制约因素

- **成本和运维偏向于共享。** 一次部署、一次模式迁移以及汇集起来的容量，比数百份副本便宜得多。
- **安全和合规偏向于分离。** 租户之间的数据泄露，是一个[软件即服务](https://en.wikipedia.org/wiki/Software_as_a_service)（SaaS）产品可能遭遇的最严重的失败之一，而且有些客户在合同中要求专用的资源或数据驻留。
- **在共享的资源上实现性能隔离很困难。** 一个繁忙的租户可能会让其他租户陷入饥饿，即[吵闹的邻居](../吵闹的邻居/)反模式。
- **租户各不相同。** 一家五人的事务所与一家五千人的企业想要的是不同的限额、特性，有时还有不同的隔离。
- **按租户的运维仍然会发生。** 备份、恢复、导出、在不同层级之间迁移以及下线，全都需要能够一次针对一个租户进行。
- **每一层都必须就租户是谁达成一致。** 身份、路由、数据访问、缓存、日志记录和计费，全都需要同一个租户上下文。

## 解决方案

把租户变成一个贯穿整个系统的一等概念，并为每一层有意识地选择一种租户模型。

数据的常见模型有：

- **池化（共享模式）。** 所有的租户共享数据表；每一行都带有一个 `tenant_id`，并且每一个查询都按它进行筛选。运维起来最便宜、最简单，隔离最弱。
- **桥接（在共享服务器上每个租户一个模式或数据库）。** 每一个租户都有它自己的模式或数据库，托管在共享的数据库服务器上。隔离更强，并且很容易按租户进行恢复，代价是有多得多的对象需要迁移。
- **筒仓（专用的技术栈）。** 一个租户拥有它自己的数据库或它的整套技术栈。隔离和灵活性最强，成本最高。常常保留给高级层级。

大多数成熟的产品会混合使用这些模型：长尾客户使用池化，最大的或受监管最严的租户使用筒仓，全部运行着同样的代码。

参与者有：

- **租户目录**：关于租户、它们的套餐、它们的隔离模型、它们的地区以及它们的数据住在哪里的权威记录。
- **租户解析**：从一个可信的来源为每一个请求确定租户，通常是一个经过验证的身份令牌中的一项声明，这个令牌常常是通过[联合身份](../联合身份/)签发的。
- **租户上下文**：在请求中携带解析出来的租户，使每一层都使用同一个值。
- **数据访问层**：路由到租户的数据库，并执行租户筛选，最好有数据库的[行级安全](https://en.wikipedia.org/wiki/Row-level_security)作为后盾，使一个被遗忘的筛选条件会以关闭的方式失败。
- **按租户的限额**：阻止一个租户耗尽共享容量的配额和[节流](../节流/)。

多租户是架构上的目标；本目录中有好几个模式有助于实现它。[分片](../分片/)把数据分区到多个数据库上，而租户 ID 是一个天然的分片键。[部署标记](../部署标记/)运行整个技术栈的好几个独立副本，每一个副本托管一组租户，这限制了爆炸半径并实现了横向扩展。[基于单元的架构](../基于单元的架构/)以更严格的隔离和路由应用同样的思想。[舱壁](../舱壁/)和[混洗分片](../混洗分片/)遏制一个行为不端的租户所造成的影响。

## 结构

```mermaid
flowchart LR
    U[User of tenant Acme] -->|token with tenant claim| API[Application]
    API --> RES[Tenant resolution]
    RES --> CAT[(Tenant catalog)]
    RES --> CTX[Tenant context]
    CTX --> Q[Per-tenant quota]
    CTX --> ROUTER[Data router]
    ROUTER -->|pooled tenants| POOL[(Shared database, row-level security)]
    ROUTER -->|enterprise tenant| DED[(Dedicated database)]
```

一个请求带着一个身份令牌到达。租户解析读取租户声明，在目录中查找该租户，并构建一个供请求其余部分使用的上下文。配额检查应用该租户的套餐限额。数据路由器挑选租户的数据库，无论是池化的还是专用的，并在连接上设置租户，使行级安全对每一个查询进行筛选。位于路由器之上的应用代码对每一个租户都是相同的。

## 示例

一个发票服务从一个经过验证的令牌中解析租户，执行套餐限额，并在一个告诉 PostgreSQL 哪个租户处于活动状态的事务中运行每一个查询。数据库中的一条行级安全策略（显示在代码之后）让租户筛选成为一项保证，而不是一种惯例。

```typescript
type IsolationModel = "pooled" | "dedicated";
type Plan = "starter" | "business" | "enterprise";

interface TenantRecord {
  id: string;
  name: string;
  isolation: IsolationModel;
  databaseKey: string; // for example "pool-eu-1" or "dedicated-acme"
  plan: Plan;
  status: "active" | "suspended";
}

interface VerifiedToken {
  subject: string;
  tenantId: string; // claim set by the identity provider, never by the client
}

interface SqlClient {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}

class TenantAccessError extends Error {}
class QuotaExceededError extends Error {}

interface TenantContext {
  readonly tenant: TenantRecord;
  readonly userId: string;
}

class TenantCatalog {
  constructor(private readonly records: ReadonlyMap<string, TenantRecord>) {}

  resolve(token: VerifiedToken): TenantContext {
    const tenant = this.records.get(token.tenantId);
    if (!tenant) throw new TenantAccessError(`Unknown tenant ${token.tenantId}`);
    if (tenant.status !== "active") throw new TenantAccessError(`Tenant ${tenant.id} is suspended`);
    return { tenant, userId: token.subject };
  }
}

class TenantQuota {
  private static readonly perMinute: Record<Plan, number> = { starter: 60, business: 600, enterprise: 6_000 };
  private readonly windows = new Map<string, { windowStart: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  consume(ctx: TenantContext): void {
    const minute = Math.floor(this.now() / 60_000);
    const current = this.windows.get(ctx.tenant.id);
    const window = current && current.windowStart === minute ? current : { windowStart: minute, count: 0 };
    if (window.count >= TenantQuota.perMinute[ctx.tenant.plan]) {
      throw new QuotaExceededError(`Tenant ${ctx.tenant.id} exceeded its ${ctx.tenant.plan} plan limit`);
    }
    window.count++;
    this.windows.set(ctx.tenant.id, window);
  }
}

class TenantDataRouter {
  constructor(private readonly databases: ReadonlyMap<string, SqlClient>) {}

  // Every unit of work runs in a transaction scoped to exactly one tenant.
  withTenant<R>(ctx: TenantContext, work: (tx: SqlClient) => Promise<R>): Promise<R> {
    const db = this.databases.get(ctx.tenant.databaseKey);
    if (!db) throw new Error(`No database configured for key ${ctx.tenant.databaseKey}`);
    return db.transaction(async (tx) => {
      // "true" makes the setting local to this transaction, so pooled connections never leak it.
      await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenant.id]);
      return work(tx);
    });
  }
}

interface OverdueInvoice {
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
  dueDate: string;
}

class InvoiceRepository {
  constructor(private readonly router: TenantDataRouter) {}

  listOverdue(ctx: TenantContext, asOf: Date): Promise<OverdueInvoice[]> {
    return this.router.withTenant(ctx, (tx) =>
      tx.query<OverdueInvoice>(
        `select invoice_number as "invoiceNumber", client_name as "clientName",
                amount_cents as "amountCents", due_date as "dueDate"
           from invoices
          where tenant_id = $1 and paid_at is null and due_date < $2
          order by due_date`,
        [ctx.tenant.id, asOf.toISOString()],
      ),
    );
  }
}

// Usage inside a request handler
declare const catalog: TenantCatalog;
declare const router: TenantDataRouter;
const quota = new TenantQuota();
const invoices = new InvoiceRepository(router);

async function getOverdueInvoices(token: VerifiedToken): Promise<OverdueInvoice[]> {
  const ctx = catalog.resolve(token);
  quota.consume(ctx);
  return invoices.listOverdue(ctx, new Date());
}
```

池化的数据库带有一条像这样的策略，所以一个忘记了 `where tenant_id = $1` 的查询什么也不会返回，而不是返回所有人的发票：

```sql
alter table invoices enable row level security;
alter table invoices force row level security;
create policy tenant_isolation on invoices
  using (tenant_id = current_setting('app.tenant_id', true));
```

查询中显式的 `tenant_id` 筛选条件仍然值得保留：它让数据库可以使用以 `tenant_id` 开头的复合索引，并且记录了意图。策略是安全网，而应用程序必须以一个受该策略约束的角色进行连接，而不是以表的所有者或超级用户的身份。把一个租户从池化迁移到专用，就是一次数据迁移外加一次目录更新；不需要修改任何应用代码。

## 何时使用

- 你把同一个产品卖给许多组织，并希望有一个代码库、一个发布流程和汇集起来的基础设施。
- 大多数租户都很小，它们各自的负载很低或者是突发性的，所以共享容量可以节省大量的金钱。
- 你需要快速的、自助式的接纳，创建一个租户只是一条目录记录，而不是一个项目。
- 有些客户需要比其他客户更强的隔离，而你想要的是分层，而不是分开的产品。
- 你需要跨租户的操作，例如计费、分析和覆盖整个机群的升级。

## 何时不使用

- 你只有少数几个非常大的客户，每一个都有大量独特的定制。分开的单租户部署可能更简单，也更容易销售。
- 法规或合同禁止你的整个市场使用任何共享的基础设施。那样你就需要处处都是筒仓，而池化的机制就成了开销。
- 一个只有一个组织作为唯一用户的内部应用程序。多租户解决的是一个你并没有的问题。
- 当“租户”实际上只是一个客户内部的一个用户或一个团队时。普通的授权就足够了；租户关乎的是客户之间的隔离。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过共享容量大大降低了每个租户的成本 | 如果隔离只靠惯例来执行，就有跨租户数据泄露的风险 |
| 所有人共用一次部署和一条迁移路径 | 吵闹的邻居可能会降低共享资源上所有租户的性能 |
| 快速的、自动化的接纳 | 在池化模型中，按租户的备份、恢复和导出更加困难 |
| 跨租户的分析和计费直截了当 | 每一层（缓存键、日志、队列、搜索）都必须携带租户上下文 |
| 分层可以在同样的代码上混合池化和专用的隔离 | 更大的爆炸半径：一次糟糕的发布或停机会击中每一个租户 |

核心矛盾在于共享的经济性与隔离的强度之间。每一项共享的资源，既是一笔节省，也是一个租户可以影响另一个租户的通道。按层和按层级来决定，而不是为整个系统一次性决定：池化的计算加上按租户的配额，对小租户使用带有行级安全的池化数据，对受监管的租户使用专用的数据库，并使用[部署标记](../部署标记/)来限制任何单次失败能够波及的租户数量。

## 实现要点

- **从经过身份认证的身份中得出租户。** 永远不要仅仅信任来自一个请求头、查询字符串或请求体的租户 ID。一个子域名可以用来选择一个登录页面，但决定访问权限的是令牌。
- **以关闭的方式失败。** 使用行级安全或分离的数据库，使缺失的租户上下文什么也不返回或者报错，而永远不会返回所有的数据行。
- **在池化的数据表中，把 `tenant_id` 放在复合键和索引的首位**，并把它包含在每一个唯一约束中。
- **其他一切也要限定范围。** 缓存键、对象存储前缀、搜索索引、消息元数据、日志字段和指标标签都需要带上租户。
- **显式地测试隔离。** 编写创建两个租户的测试，并断言一个租户的每一个 API、报表和导出永远不会返回另一个租户的数据。
- **为租户的迁移做好规划。** 在目录中保存租户到数据库的映射，使你可以在分片之间对租户进行再平衡，或者把一个租户提升到一个专用的数据库。
- **应用按租户的限额**，在边缘以及诸如导入和报表之类的昂贵操作上进行，并按租户测量资源的使用情况，以便为套餐定价并发现吵闹的邻居。

## 已知应用

- Salesforce 把它的平台建立在一个共享的、元数据驱动的多租户数据库之上，它曾公开描述过这一设计。
- PostgreSQL 的行级安全和 Citus 扩展常被用来实现以租户 ID 作为分布键的池化租户模型。
- Microsoft 的 Azure Architecture Center 发布了大量关于多租户的指导，包括租户模型和部署标记。
- AWS 发布了 SaaS 指导，描述了筒仓、池化和桥接三种隔离模型。

## 相关模式

- [部署标记](../部署标记/)：整个技术栈的副本，每一个服务一组租户，用于扩展并限制爆炸半径。
- [分片](../分片/)：把数据分区到多个数据库上；租户 ID 常常就是分片键。
- [基于单元的架构](../基于单元的架构/)：带有一个路由层的强隔离单元，是标记的一种更严格的形式。
- [吵闹的邻居](../吵闹的邻居/)：一个租户在共享资源上降低其他租户体验的反模式。
- [节流](../节流/)：对共享容量执行按租户的限额。
- [舱壁](../舱壁/)：对资源进行分区，使一个租户的失败或负载无法将它们全部耗尽。
- [联合身份](../联合身份/)：让租户可以带来它们自己的身份提供者，而应用程序收到一个可信的租户声明。
- [混洗分片](../混洗分片/)：把租户分配给相互重叠的资源子集，以缩小一个糟糕租户的影响。

## 参考文献与延伸阅读

- Microsoft，“Architect multitenant solutions on Azure”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft，“Tenancy models to consider for a multitenant solution”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models>
- Microsoft，“Multitenant SaaS database tenancy patterns”，Azure SQL 文档。<https://learn.microsoft.com/en-us/azure/azure-sql/database/saas-tenancy-app-design-patterns>
- Amazon Web Services，“SaaS Tenant Isolation Strategies”，AWS 白皮书。<https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html>
- Tod Golding，*Building Multi-Tenant SaaS Architectures*，O'Reilly，2024 年。
- Frederick Chong、Gianpaolo Carraro 和 Roger Wolter，“Multi-Tenant Data Architecture”，Microsoft，2006 年。
- PostgreSQL 文档，“Row Security Policies”。<https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Wikipedia，“Multitenancy”。<https://en.wikipedia.org/wiki/Multitenancy>
