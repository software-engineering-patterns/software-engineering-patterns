---
title: 烟囱系统
slug: 烟囱系统
category: anti-patterns
kind: anti-pattern
summary: 各个子系统是一次一个地构建和集成的，使用临时的、点对点的连接，于是整体变得脆弱、难以扩展，并且无法推理。
aliases:
  - 烟囱式系统
  - 临时集成
  - 点对点面条
  - 集成面条
  - Ad hoc integration
  - Point-to-point spaghetti
  - Integration spaghetti
tags:
  - architecture
  - integration
  - interoperability
  - coupling
related:
  - 规范数据模型
  - 防腐层
  - 消息代理
  - 发布语言
  - 开放主机服务
  - 大泥球
  - 供应商锁定
  - 分布式单体
---
# 烟囱系统

## 概要

烟囱式系统是这样一组子系统：每一个都是为了一个目的而构建的，然后一次一个连接地被连接在一起，没有共享的接口，没有共享的词汇，也没有关于它们如何交流的架构。每一次新的集成都是定制的工作：这里是一个定制的文件导出，那里是一次直接的数据库读取，中间是一个手写的映射。结果大体上能工作，但它很脆弱，修改起来代价高昂，而添加下一个子系统的成本比添加上一个更高。

这个术语来自一根竖直管道的形象：每一个子系统都是一根高而窄的柱子，做着自己的工作，与它的邻居之间除了某人手工凿穿的那些连接之外，没有任何横向的连接。Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中使它成为一个具名的反模式，而 [Wikipedia 上关于烟囱式系统的条目](https://en.wikipedia.org/wiki/Stovepipe_system)追溯了它在政府和军事采购中同样的用法。

## 别名

人们把它描述为“临时集成”（ad hoc integration）、“点对点面条”（point-to-point spaghetti）或者“集成面条”（integration spaghetti）。Brown 等人还描述了一个更大的亲戚，即烟囱式企业（Stovepipe Enterprise），其中整个部门构建了互不兼容的系统，因为没有人在整个组织范围内协调技术选择；那个版本常常被称为“自动化孤岛”，而它在组织上的成因是一个[信息孤岛](https://en.wikipedia.org/wiki/Information_silo)。本页涵盖的是系统层面：一个其内部各个部分是手工集成起来的产品或平台。

把它与两个邻居区分开来。[大泥球](../大泥球/)在一个代码库*内部*没有可辨认的结构；一个烟囱式系统可能有着非常干净的子系统，而它们*之间*的连接却纠缠在一起。[分布式单体](../分布式单体/)是一组耦合得如此紧密、以至于必须一起部署的服务；一个烟囱式系统的各个部分常常可以独立部署，但每一次集成都是一次性的，当任何一端发生变化时就会断裂。

## 症状

- **集成图是一张网。** 当 *n* 个子系统点对点地连接时，你可能需要多达 *n(n-1)/2* 个连接。五个系统，十个集成；十个系统，四十五个。图上的每一条线都是它自己的代码、它自己的格式以及它自己的失败模式。
- **同一个概念有许多种形态。** “顾客”在账单中是 `cust_no`，在订单中是 `customerId`，在仓库中是 `ACCOUNT_REF`。每一次集成都在其中两者之间进行手工映射，而这些映射在边界情况上意见不一。
- **集成使用的是手边任何方便的东西。** 一个每晚生成的 CSV（逗号分隔值）文件，一次针对另一个团队数据库的直接查询，一次 SOAP 调用，一个共享文件夹。没有统一的内部风格，因为没有人决定过。
- **小的修改会导致远处的破坏。** 在仓库数据库中重命名一个列，破坏了财务部门的一份报表，而没有人知道它读取了这个列。
- **知识存在于人的身上。** 只有一位工程师了解订单是如何到达账单的，而文档是一张三年前的白板照片。
- **“只是把 X 连接到 Y”的估算又大又不可预测。** 每一次新的集成都要重新发现两端的怪癖。
- **接缝处的重复逻辑。** 验证、货币换算和标识符查找在好几个集成脚本中被实现，每一次都略有不同。

## 成因

- **没有集成架构的增量交付。** 每一个子系统都按照它自己的时间表交付，而集成被当作每一个项目结束时的一项任务，而不是整体的一个设计关注点。
- **没有共享的数据模型或接口标准。** 没有一个商定的[规范模型](https://en.wikipedia.org/wiki/Canonical_model)或协议，每一对系统都要自己协商。
- **独立的团队，独立的预算。** 根据[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，由不相互协调的群体所拥有的系统，最终会得到同样不相互协调的接口。
- **收购和套装软件。** 一个购买的产品和一家被收购公司的平台带着它们自己的模型到来，而连接它们最快的方式是一座直接的、定制的桥梁。
- **短期的激励。** 一次直接的数据库读取只需要一个下午。一个合适的接口则需要一次设计评审。在截止日期的压力之下，一个下午的方案胜出，而债务会不断累积。
- **缺乏抽象。** Brown 等人指出，缺失的部分是一个在各个子系统之间定义通用的、抽象的接口的架构，使每一个子系统暴露的是同一种服务，而不是它的内部实现。

## 后果

- **修改缓慢而有风险。** 每一个集成点都是一份没有人写下来的契约。修改一个子系统意味着首先要找到它所有看不见的使用者。
- **集成成本的增长快于系统的增长。** 每一个新的子系统都必须与好几个现有的子系统连接，而每一个连接都是定制的工作。
- **数据质量受损。** 不一致的映射意味着同一位顾客在不同的地方有着不同的地址，而对账成了一项经常性的工作。
- **运维很脆弱。** 批处理文件迟迟才到或者只写了一半，直接的查询锁住了表，而故障在几个小时之后，在一个远离原因的系统中才浮现出来。
- **替换非常困难。** 淘汰一个子系统意味着要重建它所拥有的每一个定制集成。即使没有任何供应商参与，一个烟囱式系统也会以这种方式变成[供应商锁定](../供应商锁定/)。
- **与外部合作伙伴的[互操作性](https://en.wikipedia.org/wiki/Interoperability)很差。** 如果你无法一致地集成你自己的系统，那么向顾客或合作伙伴暴露一个干净的接口就意味着要构建又一个定制的适配器。

## 示例

一家网上零售商有三个子系统：一个订单服务，一个从供应商处购买的账单系统，以及一个多年前在内部构建的仓库系统。每一个集成都是在需要的时候编写的。

```typescript
// Order service: its own model.
interface Order {
  orderId: string;
  customerId: string;
  lines: { sku: string; qty: number; priceCents: number }[];
  placedAt: Date;
}

// Integration 1: orders -> billing, hand-written CSV export dropped on a share.
export function exportOrdersForBilling(orders: Order[]): string {
  const rows = orders.flatMap((o) =>
    o.lines.map((l) =>
      // Billing wants dollars with two decimals and a "CUST-" prefix.
      [`CUST-${o.customerId}`, o.orderId, l.sku, l.qty, (l.priceCents / 100).toFixed(2)].join(","),
    ),
  );
  return ["cust_no,order_ref,item,quantity,amount", ...rows].join("\n");
}

// Integration 2: orders -> warehouse, direct insert into the warehouse database.
export async function pushOrderToWarehouse(db: SqlClient, order: Order): Promise<void> {
  for (const line of order.lines) {
    await db.query(
      "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
      // Warehouse item codes are upper case and padded to 12 characters.
      [order.customerId.padStart(10, "0"), order.orderId, line.sku.toUpperCase().padEnd(12), line.qty, order.placedAt],
    );
  }
}

// Integration 3: warehouse -> billing, a script that reads warehouse tables
// to bill for shipping, with its own copy of the identifier rules.
export async function billShipping(warehouseDb: SqlClient, billingApi: BillingApi): Promise<void> {
  const shipped = await warehouseDb.query<{ ACCOUNT_REF: string; ORD: string; WEIGHT_KG: number }>(
    "SELECT ACCOUNT_REF, ORD, WEIGHT_KG FROM SHIPMENTS WHERE BILLED = 'N'",
  );
  for (const s of shipped) {
    const custNo = `CUST-${s.ACCOUNT_REF.replace(/^0+/, "")}`;
    await billingApi.addCharge(custNo, s.ORD, "SHIPPING", s.WEIGHT_KG * 1.25);
    await warehouseDb.query("UPDATE SHIPMENTS SET BILLED = 'Y' WHERE ORD = ?", [s.ORD]);
  }
}

interface SqlClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface BillingApi {
  addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void>;
}
```

每一个函数都很小，并且在它被编写的那一天是合理的。合在一起，它们形成了一个烟囱：

- 对顾客身份的三种不同编码，转换规则在两个地方重复。一个合理地以零开头的顾客 ID 会被集成 3 中的 `replace(/^0+/, "")` 悄悄地破坏掉。
- 仓库的表结构现在成了一个被另外两个系统所使用的公共接口，所以仓库团队无法重命名一个列。
- 根据路径的不同，金额以分、以字符串表示的美元或以浮点数表示的美元的形式流动。
- 添加第四个子系统，比如说一个退货服务，意味着要编写与所有三个子系统的集成，每一个都带有这些规则的一份副本。

## 重构后的方案

治疗的方法是引入那个缺失的架构：少数几个定义明确的、共享的接口，每一个子系统都使用它们，并在每一个子系统的边缘进行转换。Brown 等人把这表述为在各个子系统之间定义通用的抽象接口；集成方面的文献则给了你具体的工具。Hohpe 和 Woolf 的 *Enterprise Integration Patterns* 推荐使用一个[规范数据模型](../规范数据模型/)，使每一个系统只转换一次，转换为一种共享的格式，而不是转换为其他每一种格式；并推荐使用一个[消息代理](../消息代理/)，使系统进行发布和订阅，而不是点对点地相互调用。用领域驱动设计的术语来说，每一个子系统都提供一个带有[发布语言](../发布语言/)的[开放主机服务](../开放主机服务/)，而遗留系统或供应商系统则位于一个[防腐层](../防腐层/)之后。

```typescript
// The published language: one shape for each shared concept.
export interface CustomerRef { readonly id: string } // opaque, never reformatted
export interface Money { readonly amountMinor: number; readonly currency: "USD" | "EUR" }

export type IntegrationEvent =
  | { type: "order.placed"; orderId: string; customer: CustomerRef; lines: { sku: string; qty: number; price: Money }[]; at: string }
  | { type: "shipment.dispatched"; orderId: string; customer: CustomerRef; weightKg: number; at: string };

export interface EventBus {
  publish(event: IntegrationEvent): Promise<void>;
  subscribe<T extends IntegrationEvent["type"]>(
    type: T,
    handler: (event: Extract<IntegrationEvent, { type: T }>) => Promise<void>,
  ): void;
}

// Each legacy or vendor system gets exactly one translator at its edge.
export class WarehouseAdapter {
  constructor(private readonly db: SqlClient, private readonly bus: EventBus) {
    bus.subscribe("order.placed", (e) => this.createPickRequest(e));
  }

  private async createPickRequest(e: Extract<IntegrationEvent, { type: "order.placed" }>): Promise<void> {
    for (const line of e.lines) {
      await this.db.query(
        "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
        [toWarehouseAccount(e.customer), e.orderId, line.sku.toUpperCase().padEnd(12), line.qty, new Date(e.at)],
      );
    }
  }

  // Called by the warehouse's own dispatch job, which owns its tables.
  async onDispatched(row: { ORD: string; ACCOUNT_REF: string; WEIGHT_KG: number }): Promise<void> {
    await this.bus.publish({
      type: "shipment.dispatched",
      orderId: row.ORD,
      customer: fromWarehouseAccount(row.ACCOUNT_REF),
      weightKg: row.WEIGHT_KG,
      at: new Date().toISOString(),
    });
  }
}

// Identifier translation lives in one place per system, and is reversible.
const accountMap = new Map<string, string>(); // warehouse ref -> canonical id
function toWarehouseAccount(c: CustomerRef): string {
  const ref = c.id.padStart(10, "0");
  accountMap.set(ref, c.id);
  return ref;
}
function fromWarehouseAccount(ref: string): CustomerRef {
  const id = accountMap.get(ref);
  if (!id) throw new Error(`Unknown warehouse account ${ref}`);
  return { id };
}

export class BillingAdapter {
  constructor(private readonly api: BillingApi, bus: EventBus) {
    bus.subscribe("shipment.dispatched", async (e) => {
      const cents = Math.round(e.weightKg * 125);
      await this.api.addCharge(`CUST-${e.customer.id}`, e.orderId, "SHIPPING", cents / 100);
    });
  }
}

interface SqlClient { query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> }
interface BillingApi { addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void> }
```

订单服务现在发布 `order.placed`，而对仓库或账单一无所知。每一个供应商或遗留系统的怪癖（零填充、`CUST-` 前缀、以小数表示的美元）都恰好只出现一次，在那个系统的适配器之内。一个退货服务通过订阅它所需要的事件并发布它自己的事件来加入进来；它只需编写一个适配器，而不是三个集成。在生产环境中，标识符映射会是一张持久化的查找表，而不是一个内存中的 `Map`。

你不需要一步完成这件事。一种可行的迁移方式：

1. **清点集成。** 画出实际的网，包括那些没有人承认的直接数据库读取。
2. **为跨越边界最多的两三个概念定义发布语言**，通常是顾客、订单和金额。
3. **把一个子系统包裹在一个使用新语言的适配器之后**，并使用一次[并行运行](../并行运行/)让旧路径和新路径并排运行，直到它们结果一致。
4. **一次一个地把使用者从直接访问迁移到发布的接口上**，使用[绞杀者无花果应用](../绞杀者无花果应用/)方法。
5. **关闭后门。** 一旦没有任何东西再使用跨系统的数据库凭据，就撤销它们。

小心不要用一个如此庞大而抽象、以至于每个团队都要为之争斗的“企业模型”来替换烟囱。一个规范模型应当覆盖那些跨越边界的东西，而不是每一个系统在内部存储的所有东西。

## 何时使用

一个点对点的临时连接有时候是正确的选择：

- **两个系统，一个集成，没有更多的计划。** 当图上只有一条线时，一个用于集成的架构就是开销。
- **迁移期间的一座短期桥梁。** 一个旧系统与它的替代者之间的直接同步，计划在之后被删除，不需要一个规范模型。
- **原型和概念验证。** 你是在测试这个集成是否有价值，而不是要把它构建得经久耐用。
- **一个即将退役的系统。** 为一个只剩六个月寿命的系统投资干净的接口是一种浪费；改为遏制它。

## 何时不使用

- **当三个或更多的系统共享同样的概念时。** 这张网会以平方级的速度增长，而转换逻辑开始重复。
- **当子系统由不同的团队拥有时。** 跨越团队边界的、没有文档记录的临时契约会悄无声息地断裂，而协调会成为瓶颈。
- **当你预计要添加、替换或外包子系统时。** 干净的接口正是让替换成为可能的东西。
- **当集成直接读取另一个系统的数据库时。** 这会把私有的模式变成公共的契约。优先选择带有一个显式接口的[每服务一个数据库](../每服务一个数据库/)。
- **当数据一致性对顾客或审计人员很重要时。** 许多集成之间不一致的映射，是账单和报表错误的一个可靠来源。

## 相关模式

- [规范数据模型](../规范数据模型/)：把许多两两之间的映射压缩为每个系统一个映射的共享格式。
- [消息代理](../消息代理/)：通过一个中心枢纽，用发布和订阅取代点对点的调用。
- [防腐层](../防腐层/)：把一个遗留或供应商子系统的模型与其余部分隔离开来。
- [发布语言](../发布语言/)和[开放主机服务](../开放主机服务/)：领域驱动设计中对一个共享的、有文档记录的集成接口的称呼。
- [大泥球](../大泥球/)：同样的结构缺失，只不过是在一个代码库内部，而不是在系统之间。
- [分布式单体](../分布式单体/)：看起来彼此独立、却无法独立修改的服务，是同一种耦合的现代形式。
- [供应商锁定](../供应商锁定/)：针对一个供应商专有接口的烟囱式集成，是锁定发生的主要方式之一。
- [绞杀者无花果应用](../绞杀者无花果应用/)：增量式的出路。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。Stovepipe System 和 Stovepipe Enterprise 的原始条目。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe 和 Bobby Woolf，“Canonical Data Model”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。上下文映射、开放主机服务、发布语言和防腐层。
- Microsoft，“Anti-corruption Layer pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Martin Fowler，“StranglerFigApplication”，martinfowler.com。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Martin Fowler，“ConwaysLaw”，martinfowler.com。<https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia，“Stovepipe system”。<https://en.wikipedia.org/wiki/Stovepipe_system>
- Wikipedia，“Enterprise application integration”。<https://en.wikipedia.org/wiki/Enterprise_application_integration>
