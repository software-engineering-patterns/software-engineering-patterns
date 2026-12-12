---
title: 单表设计
slug: 单表设计
category: data
kind: pattern
summary: 把多种实体类型存储在一张 NoSQL 表中，使用通用的、重载的键，其形态使得每一种访问模式都是一个单一的查询。
aliases:
  - 单表建模
  - 重载表
  - Single-Table Modeling
  - Overloaded Table
tags:
  - nosql
  - dynamodb
  - key-value-store
  - schema-design
related:
  - 反规范化
  - 单表继承
  - 邻接表
  - 索引表
  - 键范围分区
  - 物化视图
  - 多语言持久化
  - 每服务一个数据库
---
# 单表设计

## 概要

单表设计把一个服务的每一种实体类型（客户、订单、订单行）都放进一张宽列表或键值表中，并给这些行通用的键属性，例如 `PK` 和 `SK`，其值编码了实体类型以及它的关系。被一起读取的条目共享一个分区键，所以一个单一的查询就能返回一位客户及其最新的订单，并且已经“连接”好了。你根据访问模式而不是实体来设计键，这与关系型建模恰好相反。

## 别名

单表建模（single-table modeling）、重载表（overloaded table）、重载键（overloaded keys）。不要把它与[单表继承](../单表继承/)混淆，后者是一种把一个类层次结构存储在一张关系型表中的对象关系映射模式。名字很相似；问题毫不相干。

## 意图

通过在共享的分区键之下把相关的条目放在一起，并把排序顺序编码到组合排序键之中，用对一个没有连接的、水平分区的存储的一次请求来服务一个服务的每一条已知的读取路径。

## 问题

你正在把一家网上商店的订单服务从 PostgreSQL 迁移到 Amazon DynamoDB，这是一个通过把每一个条目的分区键哈希到存储节点上来进行扩展的 [NoSQL](https://en.wikipedia.org/wiki/NoSQL) 数据库。关系型模式有三张表（customers、orders、order_items），而客户页面运行一个带有两次连接的查询。

第一次移植照搬了那个模式：三张 DynamoDB 表。现在客户页面需要对 Customers 进行一次 `GetItem`，按客户对 Orders 进行一次 `Query`，然后为显示的每一个订单对 OrderItems 进行一次 `BatchGetItem`。那是三次顺序的往返，每一次都单独计费，每一次都有它自己的延迟长尾。页面的 p99 延迟翻了一倍。更糟糕的是，没有不使用事务就能让三张表保持一致的方法，而“没有条目的订单”变成了一种用户实际上可以看到的状态。

DynamoDB 在设计上就没有连接运算符：连接无法跨越分区以可预测的方式扩展，而在任何规模下的可预测延迟正是这个产品的全部承诺。如果你想要一次往返，数据就必须以它被读取的方式存储。

## 背景与制约因素

- **在设计上就没有连接。** 存储提供键查找、一个分区之内的范围查询以及二级索引。其他任何东西都是一次扫描。
- **往返会耗费延迟和金钱。** 每一次请求都有网络开销，并按读取或写入容量单位计费。
- **访问模式大多是已知的。** 一个事务性服务通常有一个短小而稳定的查询列表：获取客户、按从新到旧列出一位客户的订单、获取一个带有其条目的订单、按状态查找订单。
- **分区有吞吐量限制。** 键必须分散负载；一个每个人都写入的键会变成一个热点分区。
- **条目集合是局部性的单位。** 共享一个分区键的条目被存储在一起，按排序键排序，并且可以在一次 `Query` 中被读取。
- **以后再要灵活性是昂贵的。** 一个键所不支持的新访问模式可能需要一次回填或者一个新的索引。

## 解决方案

首先列出每一种访问模式，以及它的输入和它预期的结果大小。然后设计一张其键能回答所有这些模式的表。

- **通用的键名称。** 表的键被称为 `PK` 和 `SK`（对于第一个全局二级索引则是 `GSI1PK`、`GSI1SK`），因为每一种实体类型都会在其中放入不同的东西。
- **带前缀的键值。** 值携带着实体类型：`CUSTOMER#c-42`、`ORDER#o-981`。这让不同的类型不会发生冲突，并让条目能够自我描述。
- **用于一对多关系的条目集合。** 一位客户和其订单共享 `PK = CUSTOMER#c-42`。对那个键的一次 `Query` 会在一次请求中返回两者。
- **用于排序和过滤的排序键。** 订单使用 `SK = #ORDER#2026-12-01T10:15:00Z#o-981`，所以集合按时间排序，而一个 `begins_with` 或范围条件可以选择一个窗口。
- **倒置的或重载的二级索引。** 一个全局二级索引（GSI）按不同的属性对同样的条目重新分区，提供第二条访问路径，例如“按订单 id 获取带有其条目的订单”。
- **重复的属性。** 在一次读取需要来自一个相关实体的值的地方，复制它，就像在任何有意的[反规范化](../反规范化/)中一样。
- **在边缘使用事务。** 必须一起成功的多条目写入，例如一个订单及其订单行，使用存储的事务性写入 API。

参与者有带有通用键的**表**、把领域对象与条目相互转换的**实体映射器**、**访问模式函数**（每个已知查询一个），以及服务于主键无法服务的那些模式的**二级索引**。

## 结构

```mermaid
flowchart LR
    subgraph P1["Partition CUSTOMER#c-42"]
        C["SK CUSTOMER#c-42<br/>Customer profile"]
        O1["SK #ORDER#2026-12-01...#o-981<br/>Order"]
        O2["SK #ORDER#2026-11-14...#o-950<br/>Order"]
    end
    subgraph P2["Partition ORDER#o-981"]
        I1["SK ITEM#SKU-1<br/>Order line"]
        I2["SK ITEM#SKU-7<br/>Order line"]
    end
    O1 -. "GSI1PK ORDER#o-981" .-> P2
```

客户分区持有资料及其订单。因为 `#` 排在字母之前，一次降序查询会首先返回资料，然后从新到旧返回订单，所以“客户页面”是一个带有限制的单一 `Query`。订单行存在于它们自己的、以订单 id 为键的分区中。订单条目还携带着 `GSI1PK = ORDER#o-981`，它的订单行也是如此，所以对 GSI 的一次查询会返回一个订单及其所有的订单行。

## 示例

这个仓储使用 AWS SDK for JavaScript v3 的文档客户端。每一种访问模式都是一个方法，而每一个方法都是一次请求。

```typescript
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Customer { customerId: string; name: string; email: string }
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order {
  orderId: string;
  customerId: string;
  createdAt: string; // ISO 8601, sorts chronologically as a string
  status: "placed" | "shipped" | "delivered";
  totalCents: number;
}

const TABLE = process.env.ORDERS_TABLE ?? "orders";

const keys = {
  customer: (id: string) => ({ PK: `CUSTOMER#${id}`, SK: `CUSTOMER#${id}` }),
  email: (email: string) => ({ PK: `EMAIL#${email.toLowerCase()}`, SK: "EMAIL" }),
  order: (o: Pick<Order, "customerId" | "createdAt" | "orderId">) => ({
    PK: `CUSTOMER#${o.customerId}`,
    SK: `#ORDER#${o.createdAt}#${o.orderId}`,
    GSI1PK: `ORDER#${o.orderId}`,
    GSI1SK: `ORDER#${o.orderId}`,
  }),
  line: (orderId: string, sku: string) => ({
    PK: `ORDER#${orderId}`,
    SK: `ITEM#${sku}`,
    GSI1PK: `ORDER#${orderId}`,
    GSI1SK: `ITEM#${sku}`,
  }),
};

export class OrderStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(client = new DynamoDBClient({})) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  // Access pattern 1: register a customer with a unique email.
  async createCustomer(c: Customer): Promise<void> {
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.customer(c.customerId), Type: "Customer", ...c },
                 ConditionExpression: "attribute_not_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.email(c.email), Type: "EmailClaim", customerId: c.customerId },
                 ConditionExpression: "attribute_not_exists(PK)" } },
      ],
    }));
  }

  // Access pattern 2: place an order and its lines atomically.
  async placeOrder(order: Order, lines: OrderLine[]): Promise<void> {
    if (lines.length > 98) throw new Error("Order too large for a single transaction");
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { ConditionCheck: { TableName: TABLE, Key: keys.customer(order.customerId),
                            ConditionExpression: "attribute_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.order(order), Type: "Order", ...order } } },
        ...lines.map((l) => ({
          Put: { TableName: TABLE, Item: { ...keys.line(order.orderId, l.sku), Type: "OrderLine", ...l } },
        })),
      ],
    }));
  }

  // Access pattern 3: customer page, profile plus the latest orders, one request.
  async customerWithRecentOrders(customerId: string, limit = 10): Promise<{ customer?: Customer; orders: Order[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `CUSTOMER#${customerId}` },
      ScanIndexForward: false, // CUSTOMER# sorts after #ORDER#, so the profile comes first
      Limit: limit + 1,
    }));
    const customer = Items.find((i) => i.Type === "Customer") as Customer | undefined;
    const orders = Items.filter((i) => i.Type === "Order") as Order[];
    return { customer, orders };
  }

  // Access pattern 4: an order with all its lines, via the inverted index.
  async orderWithLines(orderId: string): Promise<{ order?: Order; lines: OrderLine[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `ORDER#${orderId}` },
    }));
    return {
      order: Items.find((i) => i.Type === "Order") as Order | undefined,
      lines: Items.filter((i) => i.Type === "OrderLine") as OrderLine[],
    };
  }
}
```

以及在一个结账处理器和一个客户页面中的使用：

```typescript
const store = new OrderStore();

await store.createCustomer({ customerId: "c-42", name: "Ada Park", email: "ada@example.com" });

await store.placeOrder(
  { orderId: "o-981", customerId: "c-42", createdAt: new Date().toISOString(), status: "placed", totalCents: 5_998 },
  [{ sku: "SKU-1", quantity: 2, unitPriceCents: 2_999 }],
);

const page = await store.customerWithRecentOrders("c-42");
console.log(page.customer?.name, page.orders.map((o) => o.orderId));

const detail = await store.orderWithLines("o-981");
console.log(detail.order?.status, detail.lines.length);
```

注意，告诉映射器每一个条目是什么的是 `Type` 属性，而不是键的布局，所以读者永远不必解析键。电子邮件占用条目是一个在非键属性上强制唯一性的常见技巧。大小防护之所以存在，是因为 DynamoDB 事务能触及的条目数量是有限的（在撰写本文时为 100 个）；更大的订单需要一种不同的写入策略。

## 何时使用

- 你选择了一个分区的键值或宽列存储（DynamoDB、Cassandra 风格的存储、带有共享容器的 Azure Cosmos DB），因为它在大规模下有可预测的延迟。
- 服务的访问模式是已知的、少量的、稳定的，就像在大多数事务性微服务中那样。
- 页面或 API 调用一次需要好几种相关的实体类型，而延迟很重要。
- 你想要多实体事务，而在某些存储上，它们只在一张表之内可用。
- 运维的简单性很重要：一张表意味着一套容量设置、备份、告警和流。

## 何时不使用

- 访问模式仍在被发现之中，就像在一个早期产品或者一个分析工作负载中那样。一个关系型数据库或者一个支持临时查询的存储会让你免于痛苦的回填。
- 分析人员需要探索数据。重载的键和混合的条目类型对基于导出数据的 SQL 工具很不友好；改为通过[变更数据捕获](../变更数据捕获/)为一个数据仓库提供数据。
- 不同的实体类型有着截然不同的吞吐量、保留期或备份需求。单独的表让你可以分别调优每一张。
- 你的团队对这个存储还很陌生。带有几次额外往返的多张简单的表更容易学习，而许多团队发现它们已经足够了，尤其是在无论如何都会按类型获取数据的 GraphQL 解析器中。
- 你实际上需要跨越任意维度的连接和聚合。根据[多语言持久化](../多语言持久化/)，使用合适的工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一种访问模式都是一次请求，有可预测的延迟 | 模式是不透明的：键值编码的含义存在于代码之中 |
| 没有应用程序端的连接；更少的往返和更低的代价 | 新的访问模式可能需要新的索引或一次完整的回填 |
| 相关的条目可以在一个事务中被写入 | 需要预先进行有纪律的访问模式分析 |
| 只需要为一张表进行预置、监控、备份和流式传输 | 混合的条目类型让导出、分析和临时调试变得复杂 |
| 水平扩展，没有查询规划器带来的意外 | 糟糕的键选择会造成任何容量设置都无法解决的热点分区 |

核心矛盾在于针对今天的查询调优的性能与针对明天的查询的灵活性之间。一个关系型模式对领域进行建模，并让查询规划器适应新的问题；一个单表设计对问题进行建模，并让答案变得廉价，但每一个新的问题都是一次设计变更。当问题的列表短小而稳定时，这种方法会带来回报，而当它不是这样时，它就变成了一种负担。为推广这种方法做了很多工作的 Alex DeBrie 明确表示，对于许多团队来说，多张表仍然是一个合理的选择。

## 实现要点

- **首先编写访问模式表。** 为每一种模式列出实体、输入、键条件、索引以及任何过滤条件。在编写代码之前审查它。
- **让键保持通用，让数据保持显式。** 也把 `customerId`、`createdAt` 和 `Type` 存储为普通的属性，使你可以在一次迁移期间重建键。
- **在排序键中使用可排序的值。** ISO 8601 时间戳和 [ULID](https://github.com/ulid/spec) 按字典序排序时就是按时间顺序排列的；普通的整数除非经过填充，否则不是。
- **当心热点分区。** 一个像 `STATUS#placed` 这样的分区键会把每一个新订单都集中在一个键上。对它进行分片（`STATUS#placed#3`），或者选择一种不同的索引设计；关于底层的权衡，参见[键范围分区](../键范围分区/)。
- **稀疏索引是一个特性。** 只有具有 GSI 键属性的条目才会出现在索引中，所以只在未完成的订单上设置 `GSI2PK` 就能得到一个廉价的“未完成订单”索引。
- **把迁移规划为回填。** 添加一种模式通常意味着编写一个脚本，扫描表并添加新的键属性，然后切换读取，采用[扩展与收缩](../扩展与收缩/)的风格。
- **针对真实的引擎进行测试。** DynamoDB Local 或者一个容器模拟器可以捕获模拟对象所掩盖的键条件和限制方面的错误。
- **邻接表可以自然地适应。** 多对多关系被建模为两个方向上的边条目，这是关系型[邻接表](../邻接表/)在 NoSQL 中的一个亲戚。

## 已知应用

- Amazon 的 DynamoDB 开发者指南记录了基于这种方法构建的重载全局二级索引和邻接表设计。
- Alex DeBrie 的 *The DynamoDB Book* 是围绕单表设计构建的，并介绍了好几个完整的数据模型。
- Rick Houlihan 在 AWS re:Invent 上关于高级 DynamoDB 设计模式的演讲把单表建模介绍给了广大受众。
- 诸如 ElectroDB 和 DynamoDB Toolbox 之类的库的存在，很大程度上是为了管理单表设计中的实体映射和组合键。

## 相关模式

- [反规范化](../反规范化/)：以数据被读取的方式存储它的一般做法；单表设计把它应用于键的布局。
- [单表继承](../单表继承/)：一个名字相似但毫不相干的 ORM 模式，用于关系型表中的类层次结构。
- [索引表](../索引表/)：GSI 所自动化的那种手工构建的二级索引。
- [键范围分区](../键范围分区/)：存储如何按键拆分数据，这决定了热点分区的风险。
- [物化视图](../物化视图/)：预先计算适合读取形态的数据的一种替代方式，常常由来自表的流提供数据。
- [邻接表](../邻接表/)：DynamoDB 用邻接表对图进行建模的做法在关系型中的祖先。
- [多语言持久化](../多语言持久化/)：把一个单表的运营存储与一个数据仓库或搜索引擎配对使用，以支持灵活的查询。
- [每服务一个数据库](../每服务一个数据库/)：每个服务一张表是划定那条边界的一种常见方式。

## 参考文献与延伸阅读

- Alex DeBrie，*The DynamoDB Book*，自出版，2020 年。<https://www.dynamodbbook.com/>
- Alex DeBrie，“The What, Why, and When of Single-Table Design with DynamoDB”。<https://www.alexdebrie.com/posts/dynamodb-single-table/>
- Amazon Web Services，“Best practices for designing and architecting with DynamoDB”，Amazon DynamoDB 开发者指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html>
- Amazon Web Services，“Best practices for managing many-to-many relationships in DynamoDB tables”（邻接表设计模式），Amazon DynamoDB 开发者指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html>
- Rick Houlihan，“Amazon DynamoDB Deep Dive: Advanced Design Patterns for DynamoDB”（DAT401），AWS re:Invent 2018。
- Mostafa Elhemali 等，“Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service”，USENIX Annual Technical Conference，2022 年。<https://www.usenix.org/conference/atc22/presentation/elhemali>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 2 章和第 6 章关于数据模型和分区。
- Wikipedia，“Amazon DynamoDB”。<https://en.wikipedia.org/wiki/Amazon_DynamoDB>
